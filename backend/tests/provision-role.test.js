import assert from 'node:assert/strict'
import { test } from 'node:test'
import pg from 'pg'
import { transaction } from '../src/services/store.js'
import { provisionApplicationRole } from '../src/services/provision-role.js'
import { randomToken } from '../src/utils/crypto.js'

function database(logging) {
  const calls = []
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values })
      return { rows: [logging] }
    },
  }
}

test('La provisión admite DDL auditado sin requerir acceso a parámetros de superusuario', async () => {
  const db = database({ can_limit: false, limited: false, logs_select_parameters: false, audit_parameters: false })
  const password = randomToken()
  await provisionApplicationRole(db, password)
  assert.equal(db.calls.length, 4)
  assert(db.calls.every(({ sql }) => !sql.includes(password)))
  assert(db.calls.every(({ sql }) => !sql.includes('SET LOCAL log_parameter_max_length = 0')))
  assert.equal(db.calls[1].sql, 'SET LOCAL log_parameter_max_length_on_error = 0')
  const [verifier] = db.calls[2].values
  assert(verifier.startsWith('SCRAM-SHA-256$65536:'))
  assert(!verifier.includes(password))
  assert(db.calls.every(({ sql }) => !sql.includes(verifier)))
})

test('La provisión se detiene antes de enviar el verificador cuando podrían registrarse parámetros', async () => {
  for (const flags of [{ logs_select_parameters: true }, { audit_parameters: true }]) {
    const db = database({ can_limit: false, limited: false, ...flags })
    await assert.rejects(provisionApplicationRole(db, randomToken()), /db_unsafe_provision_logging/)
    assert.equal(db.calls.length, 1)
  }
})

const socket = process.env.TEST_PG_SOCKET
test('PostgreSQL aplica SCRAM desde un CREATEROLE sin privilegios de superusuario', { skip: !socket }, async () => {
  assert(socket.startsWith('/tmp/sv-pg.'))
  const connection = { host: socket, port: 55432, database: 'postgres', connectionTimeoutMillis: 2000 }
  const owner = new pg.Pool({ ...connection, user: 'postgres' })
  const provisioner = new pg.Pool({ ...connection, user: 'securevault_test_provisioner' })
  try {
    await owner.query('CREATE ROLE securevault_test_provisioner LOGIN CREATEROLE')
    await owner.query('GRANT securevault_app TO securevault_test_provisioner WITH ADMIN OPTION')
    await owner.query("ALTER ROLE securevault_test_provisioner SET log_statement = 'ddl'")
    await transaction(provisioner, async (client) => {
      const { rows: [row] } = await client.query("SELECT has_parameter_privilege(current_user, 'log_parameter_max_length', 'SET') AS allowed")
      assert.equal(row.allowed, false)
      await provisionApplicationRole(client, randomToken())
    })
    const { rows: [role] } = await owner.query(
      "SELECT rolcanlogin AND rolpassword LIKE 'SCRAM-SHA-256$%' AS ready FROM pg_authid WHERE rolname = 'securevault_app'",
    )
    assert.equal(role.ready, true)
  } finally {
    await Promise.all([provisioner.end(), owner.end()])
  }
})
