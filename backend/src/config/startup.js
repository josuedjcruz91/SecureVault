import { databaseDiagnostic } from './database.js'

const configurations = {
  http_config: ['http_config_invalid', ['NODE_ENV', 'PORT', 'FRONTEND_URL']],
  encryption_config: ['encryption_config_invalid', ['DATA_ENCRYPTION_KEY', 'DATA_ENCRYPTION_KEY_VERSION', 'DATA_ENCRYPTION_PREVIOUS_KEYS']],
  session_config: ['session_secret_invalid', ['SESSION_SECRET']],
  proxy_config: ['proxy_secret_invalid', ['PROXY_SHARED_SECRET']],
  mail_config: ['mail_config_invalid', ['BREVO_API_KEY', 'BREVO_FROM', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM']],
}

export function startupDiagnostic(stage, error) {
  if (Object.hasOwn(configurations, stage)) {
    const [fallback, fields] = configurations[stage]
    const reason = stage === 'mail_config' && ['invalid_brevo_config', 'invalid_smtp_config'].includes(error?.message)
      ? error.message
      : fallback
    const variables = stage === 'http_config' && Array.isArray(error?.variables)
      ? fields.filter((field) => error.variables.includes(field))
      : fields
    return { stage, reason, category: 'configuration', variables }
  }
  if (stage === 'db_schema' && (error?.message === 'database_not_ready' || error?.code === '3F000' || error?.code === '42501')) {
    return { stage, reason: 'db_schema_unavailable', category: 'permissions' }
  }
  if (stage.startsWith('db_')) return { stage, ...databaseDiagnostic(error) }
  if (stage === 'http_listener') {
    const reason = ['EADDRINUSE', 'EADDRNOTAVAIL', 'EACCES'].includes(error?.code) ? error.code : 'http_bind_failed'
    return { stage, reason, category: 'listener' }
  }
  return { stage, reason: 'runtime_initialization_failed', category: 'runtime' }
}
