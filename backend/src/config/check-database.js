import { createDatabasePool, databaseDiagnostic, PROJECT_REF, readDatabaseConfig, verifyConnection } from './database.js'
import { logger } from './logger.js'

let pool
let client
try {
  const options = { allowAdmin: true }
  const { role, ca } = readDatabaseConfig(process.env, options)
  pool = createDatabasePool(process.env, options)
  client = await pool.connect()
  const tls = await verifyConnection(client, role)
  logger.info({
    event: 'db_connected', project: PROJECT_REF, mode: 'session', tls,
    authorized: true, trust: ca ? 'configured' : 'node-bundled',
    databaseVerified: true, roleVerified: true, restrictedRole: role !== 'postgres',
  }, 'SELECT 1 AS connected verificado')
} catch (error) {
  const diagnostic = databaseDiagnostic(error)
  logger.error({ event: 'db_check_failed', ...diagnostic }, 'No se pudo verificar PostgreSQL')
  process.exitCode = diagnostic.reason === 'db_unconfigured' ? 2 : 1
} finally {
  client?.release()
  await pool?.end()
}
