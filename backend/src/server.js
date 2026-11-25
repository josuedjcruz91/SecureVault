import { createServer } from 'node:http'
import { createApp } from './app.js'
import { readServerConfig } from './config/env.js'
import { createDatabasePool, databaseFailure, APP_ROLE, verifyConnection } from './config/database.js'
import { logger } from './config/logger.js'
import { createResetMailer } from './services/mail.js'
import { decodeKey, hashPassword, randomToken, readEncryption } from './utils/crypto.js'

let pool
try {
  const config = readServerConfig()
  const encryption = readEncryption(process.env)
  const sessionKey = decodeKey(process.env.SESSION_SECRET)
  if (config.production) decodeKey(process.env.PROXY_SHARED_SECRET)
  const proxySecret = process.env.PROXY_SHARED_SECRET
  const sendReset = createResetMailer(process.env, config.frontendOrigin)
  pool = createDatabasePool()
  const client = await pool.connect()
  try {
    await verifyConnection(client, APP_ROLE)
    const { rows: [row] } = await client.query(
      "SELECT has_schema_privilege(current_user, 'securevault', 'USAGE') AS ready")
    if (!row.ready) throw new Error('database_not_ready')
  } finally {
    client.release()
  }
  const dummyHash = await hashPassword(randomToken())
  const app = createApp({
    ...config, trustProxy: config.production ? 1 : false,
    allowHealthProbe: config.production && process.env.RENDER === 'true',
    api: { pool, encryption, sessionKey, sendReset, dummyHash, proxySecret },
  })
  const server = createServer({
    requestTimeout: 15000, headersTimeout: 10000, keepAliveTimeout: 5000,
  }, app)
  server.on('error', () => {
    logger.error({ event: 'http_listener_error' }, 'Error del servidor HTTP')
    process.exitCode = 1
    void pool.end()
  })
  server.listen(config.port, config.production ? '0.0.0.0' : '127.0.0.1', () => {
    logger.info({ port: config.port }, 'Servidor iniciado')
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
  logger.error({ event: 'http_startup_error', reason: databaseFailure(error) }, 'No se pudo iniciar el servidor')
  await pool?.end()
  process.exitCode = 1
}
