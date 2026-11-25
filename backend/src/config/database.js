import { getCACertificates } from 'node:tls'
import pg from 'pg'
import { logger } from './logger.js'

export const PROJECT_REF = 'jrblpialcgmdicmlsnoj'
export const APP_ROLE = 'securevault_app'

export function readDatabaseConfig({ DATABASE_URL, DATABASE_CA_CERT } = process.env, { allowAdmin = false } = {}) {
  if (!DATABASE_URL) throw new Error('db_unconfigured')
  const url = URL.parse(DATABASE_URL)
  const appUser = APP_ROLE + '.' + PROJECT_REF
  const adminUser = 'postgres.' + PROJECT_REF
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol)
      || !/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname)
      || url.port !== '5432' || url.pathname !== '/postgres'
      || !url.password || url.href.includes('?') || url.href.includes('#')
      || (url.username !== appUser && !(allowAdmin && url.username === adminUser))) {
    throw new Error('db_target_rejected')
  }
  let password
  try {
    password = decodeURIComponent(url.password)
  } catch {
    throw new Error('db_password_encoding')
  }
  if (/^(?:\[?(?:YOUR[-_ ]*(?:DATABASE[-_ ]*)?PASSWORD|PASSWORD)\]?|CHANGE[-_ ]?ME|\.\.\.)$/i.test(password)) {
    throw new Error('db_password_placeholder')
  }

  return {
    url,
    password,
    role: url.username === appUser ? APP_ROLE : 'postgres',
    ca: DATABASE_CA_CERT?.replaceAll('\\n', '\n').trim(),
  }
}

export function createDatabasePool(env = process.env, options) {
  const { url, ca, password } = readDatabaseConfig(env, options)
  const pool = new pg.Pool({
    host: url.hostname,
    port: 5432,
    user: url.username,
    password,
    database: 'postgres',
    ssl: { rejectUnauthorized: true, minVersion: 'TLSv1.2', ca: ca || getCACertificates('bundled') },
    max: 5,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
    maxLifetimeSeconds: 300,
    statement_timeout: 5000,
    idle_in_transaction_session_timeout: 10000,
    query_timeout: 7000,
  })
  pool.on('error', () => logger.error({ event: 'db_idle_error' }, 'Conexión PostgreSQL interrumpida'))
  return pool
}

export async function verifyConnection(client, expectedRole) {
  const socket = client.connection.stream
  if (!socket.encrypted || !socket.authorized) throw new Error('db_tls_unverified')
  const { rows: [row] } = await client.query(
    'SELECT 1 AS connected, current_database() AS database, current_user AS role',
  )
  if (row.connected !== 1 || row.database !== 'postgres' || row.role !== expectedRole) {
    throw new Error('db_identity_mismatch')
  }
  return socket.getProtocol()
}

export function databaseFailure(error) {
  if (['db_unconfigured', 'db_target_rejected', 'db_tls_unverified', 'db_identity_mismatch', 'db_password_placeholder', 'db_password_encoding'].includes(error.message)) {
    return error.message
  }
  return /^[A-Z0-9_]{4,48}$/.test(error.code ?? '') ? error.code : 'db_check_failed'
}
