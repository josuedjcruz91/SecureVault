import { X509Certificate } from 'node:crypto'
import { getCACertificates } from 'node:tls'
import pg from 'pg'
import { logger } from './logger.js'

export const PROJECT_REF = 'jrblpialcgmdicmlsnoj'
export const APP_ROLE = 'securevault_app'

function readCa(value, required) {
  const pem = value?.replaceAll('\\r\\n', '\n').replaceAll('\\n', '\n').trim()
  if (!pem) {
    if (required) throw new Error('db_ca_required')
    return undefined
  }

  const pattern = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g
  const certificates = pem.match(pattern)
  if (!certificates || pem.replace(pattern, '').trim()) throw new Error('db_ca_invalid')
  try {
    if (!certificates.every((certificate) => new X509Certificate(certificate).ca)) {
      throw new Error()
    }
  } catch {
    throw new Error('db_ca_invalid')
  }
  return pem
}

export function readDatabaseConfig({ DATABASE_URL, DATABASE_CA_CERT } = process.env, { allowAdmin = false, requireCa = false } = {}) {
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
    ca: readCa(DATABASE_CA_CERT, requireCa),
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

const knownErrors = new Set([
  'db_unconfigured', 'db_target_rejected', 'db_tls_unverified', 'db_identity_mismatch',
  'db_password_placeholder', 'db_password_encoding', 'db_ca_required', 'db_ca_invalid',
])
const timeoutMessages = new Map([
  ['timeout exceeded when trying to connect', 'db_connect_timeout'],
  ['Connection terminated due to connection timeout', 'db_connect_timeout'],
  ['Query read timeout', 'db_query_timeout'],
])

export function databaseFailure(error) {
  if (knownErrors.has(error?.message)) return error.message
  if (timeoutMessages.has(error?.message)) return timeoutMessages.get(error.message)
  return /^[A-Z0-9_]{4,48}$/.test(error?.code ?? '') ? error.code : 'db_check_failed'
}

export function databaseDiagnostic(error) {
  const reason = databaseFailure(error)
  if (['db_ca_required', 'db_ca_invalid'].includes(reason)) {
    return { reason, category: 'configuration', variables: ['DATABASE_CA_CERT'] }
  }
  if (reason === '28P01' || reason === '28000') return { reason, category: 'authentication' }
  if (['ENOTFOUND', 'EAI_AGAIN', 'ENODATA'].includes(reason)) return { reason, category: 'dns' }
  if (['db_connect_timeout', 'db_query_timeout', 'ETIMEDOUT', '57014'].includes(reason)) {
    return { reason, category: 'timeout' }
  }
  if (['ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', 'EPIPE'].includes(reason)) {
    return { reason, category: 'network' }
  }
  if (reason === 'db_tls_unverified' || /^(ERR_TLS_|ERR_SSL_|ERR_OSSL_|CERT_|SELF_SIGNED_|DEPTH_ZERO_|UNABLE_TO_)/.test(reason)) {
    return { reason, category: 'tls' }
  }
  if (['db_unconfigured', 'db_target_rejected', 'db_password_placeholder', 'db_password_encoding'].includes(reason)) {
    return { reason, category: 'configuration', variables: ['DATABASE_URL'] }
  }
  return { reason, category: reason === 'db_identity_mismatch' ? 'identity' : 'database' }
}
