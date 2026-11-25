import { logger } from '../config/logger.js'

export const eventTypes = [
  'account_registered', 'login_success', 'login_failure', 'logout', 'access_denied',
  'role_changed', 'reset_requested', 'password_reset', 'password_changed', 'login_alert',
]

export async function audit(client, type, actorId = null, subjectId = null) {
  await client.query(
    'INSERT INTO securevault.security_events (event_type, actor_id, subject_id) VALUES ($1, $2, $3)',
    [type, actorId, subjectId],
  )
  const level = type === 'login_alert' || type === 'access_denied' ? 'warn' : 'info'
  logger[level]({ event: type }, 'Evento de seguridad')
}
