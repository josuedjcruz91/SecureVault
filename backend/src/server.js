import { createServer } from 'node:http'
import { createApp } from './app.js'
import { readServerConfig } from './config/env.js'
import { createDatabasePool, APP_ROLE, PROJECT_REF, verifyConnection } from './config/database.js'
import { startupDiagnostic } from './config/startup.js'
import { logger } from './config/logger.js'
import { createResetMailer } from './services/mail.js'
import { decodeKey, hashPassword, randomToken, readEncryption } from './utils/crypto.js'

let pool
let stage = 'http_config'
try {
  const config = readServerConfig()
  stage = 'encryption_config'
  const encryption = readEncryption(process.env)
  stage = 'session_config'
  const sessionKey = decodeKey(process.env.SESSION_SECRET)
  stage = 'proxy_config'
  if (config.production) decodeKey(process.env.PROXY_SHARED_SECRET)
  const proxySecret = process.env.PROXY_SHARED_SECRET
  stage = 'mail_config'
  const sendReset = createResetMailer(process.env, config.frontendOrigin)
  stage = 'db_config'
  pool = createDatabasePool(process.env, { requireCa: config.production })
  stage = 'db_connect'
  const client = await pool.connect()
  try {
    stage = 'db_identity'
    const tls = await verifyConnection(client, APP_ROLE)
    stage = 'db_schema'
    const { rows: [row] } = await client.query(
      "SELECT has_schema_privilege(current_user, 'securevault', 'USAGE') AS ready")
    if (!row.ready) throw new Error('database_not_ready')
    logger.info({ event: 'db_ready', project: PROJECT_REF, tls, restrictedRole: true }, 'PostgreSQL listo')
  } finally {
    client.release()
  }
  stage = 'runtime_init'
  const dummyHash = await hashPassword(randomToken())
  const app = createApp({
    ...config, trustProxy: config.production ? 1 : false,
    api: { pool, encryption, sessionKey, sendReset, dummyHash, proxySecret },
  })
  const server = createServer({
    requestTimeout: 15000, headersTimeout: 10000, keepAliveTimeout: 5000,
  }, app)
  server.on('error', (error) => {
    logger.error({ event: 'http_listener_error', ...startupDiagnostic('http_listener', error) }, 'Error del servidor HTTP')
    process.exitCode = 1
    void pool.end()
  })
  stage = 'http_listener'
  server.listen(config.port, config.host, () => {
    const { address: host, port } = server.address()
    logger.info({ event: 'http_listening', host, port, production: config.production }, 'Servidor iniciado')
  })
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      const timer = setTimeout(() => server.closeAllConnections(), 8000)
      timer.unref()
      server.close(() => {
        clearTimeout(timer)
        void pool.end()
      })
    })
  }
} catch (error) {
  logger.error({ event: 'http_startup_error', ...startupDiagnostic(stage, error) }, 'No se pudo iniciar el servidor')
  await pool?.end()
  process.exitCode = 1
}
