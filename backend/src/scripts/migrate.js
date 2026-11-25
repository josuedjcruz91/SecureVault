import { readFileSync, readdirSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { APP_ROLE, createDatabasePool, databaseFailure, PROJECT_REF, readDatabaseConfig, verifyConnection } from '../config/database.js'
import { transaction, first } from '../services/store.js'
import { randomToken, validToken } from '../utils/crypto.js'
import { updateLocalEnv } from '../utils/env-file.js'

const directory = new URL('../../../database/migrations/', import.meta.url)
const migrations = readdirSync(directory).filter((file) => /^\d{14}_[a-z_]+\.sql$/.test(file)).sort()
const options = { allowAdmin: true }
let pool
let appPool

function scramVerifier(password) {
  const salt = randomBytes(16)
  const iterations = 65536
  const salted = pbkdf2Sync(password, salt, iterations, 32, 'sha256')
  const client = createHmac('sha256', salted).update('Client Key').digest()
  const stored = createHash('sha256').update(client).digest('base64')
  const server = createHmac('sha256', salted).update('Server Key').digest('base64')
  return 'SCRAM-SHA-256$' + iterations + ':' + salt.toString('base64') + '$' + stored + ':' + server
}

try {
  let original = readFileSync('.env', 'utf8')
  const env = parseEnv(original)
  let migrationEnv = env
  try {
    const migrationConfig = parseEnv(readFileSync('.env.migration', 'utf8'))
    migrationEnv = { ...env, ...migrationConfig }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const target = readDatabaseConfig(migrationEnv, options)
  if (target.role !== 'postgres' || !migrations.length) throw new Error('db_target_rejected')
  pool = createDatabasePool(migrationEnv, options)

  const bootstrap = readDatabaseConfig(env, options).role === 'postgres'
  let password = env.DATABASE_PROVISION_PASSWORD
  const tls = await transaction(pool, async (client) => {
    const protocol = await verifyConnection(client, target.role)
    await client.query('SELECT pg_advisory_xact_lock(727102, 2)')
    let { history } = await first(client, "SELECT to_regclass('securevault.schema_migrations')::text AS history")
    for (const file of migrations) {
      const sql = readFileSync(new URL(file, directory), 'utf8')
      const checksum = createHash('sha256').update(sql).digest('hex')
      const existing = history
        ? await first(client, 'SELECT checksum FROM securevault.schema_migrations WHERE version = $1', [file])
        : null
      if (existing) {
        if (existing.checksum !== checksum) throw new Error('migration_checksum_mismatch')
        continue
      }
      await client.query(sql)
      if (!history) {
        await client.query(`CREATE TABLE securevault.schema_migrations (
          version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
        )`)
        history = true
      }
      await client.query('INSERT INTO securevault.schema_migrations (version, checksum) VALUES ($1, $2)', [file, checksum])
    }

    if (bootstrap) {
      const { rolcanlogin: canLogin } = await first(client, "SELECT rolcanlogin FROM pg_roles WHERE rolname = 'securevault_app'")
      if (!password && canLogin) throw new Error('db_existing_app_password_required')
      if (!password) {
        password = randomToken()
        updateLocalEnv(original, { DATABASE_PROVISION_PASSWORD: password })
        original = readFileSync('.env', 'utf8')
      }
      if (!validToken(password)) throw new Error('db_invalid_pending_password')
      if (!canLogin) {
        // The SQL receives only a salted SCRAM verifier, never the generated password.
        // The extended protocol keeps the verifier out of the statement text.
        await client.query('SET LOCAL log_parameter_max_length = 0')
        await client.query('SET LOCAL log_parameter_max_length_on_error = 0')
        await client.query("SELECT set_config('securevault.provisioning_verifier', $1, true)", [scramVerifier(password)])
        await client.query(`DO $do$ BEGIN
          EXECUTE format('ALTER ROLE securevault_app LOGIN PASSWORD %L',
            current_setting('securevault.provisioning_verifier'));
        END $do$`)
      }
    }
    return protocol
  })
  if (bootstrap) {
    const appUrl = new URL(target.url)
    appUrl.username = APP_ROLE + '.' + PROJECT_REF
    appUrl.password = password
    appPool = createDatabasePool({ ...migrationEnv, DATABASE_URL: appUrl.href })
    const client = await appPool.connect()
    try {
      await verifyConnection(client, APP_ROLE)
      const privileges = await first(client, `SELECT rolcreaterole OR rolcreatedb OR rolbypassrls OR rolsuper
        OR has_database_privilege(current_user, current_database(), 'CREATE')
        OR EXISTS (SELECT 1 FROM pg_namespace WHERE has_schema_privilege(current_user, oid, 'CREATE'))
        AS elevated FROM pg_roles WHERE rolname = current_user`)
      if (privileges.elevated) throw new Error('db_excess_privileges')
    } finally {
      client.release()
    }
    updateLocalEnv(original, { DATABASE_URL: appUrl.href, DATABASE_PROVISION_PASSWORD: '' })
  }
  console.log('Migraciones verificadas para SecureVault. TLS ' + tls + '.')
} catch (error) {
  const known = ['migration_checksum_mismatch', 'db_existing_app_password_required', 'db_invalid_pending_password', 'db_excess_privileges']
  console.error('Migración detenida. Código: ' + (known.includes(error.message) ? error.message : databaseFailure(error)))
  process.exitCode = 1
} finally {
  await appPool?.end()
  await pool?.end()
}
