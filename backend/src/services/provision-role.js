import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { first } from './store.js'

function scramVerifier(password) {
  const salt = randomBytes(16)
  // PostgreSQL default, compatible with hosted Supavisor.
  const iterations = 4096
  const salted = pbkdf2Sync(password, salt, iterations, 32, 'sha256')
  const client = createHmac('sha256', salted).update('Client Key').digest()
  const stored = createHash('sha256').update(client).digest('base64')
  const server = createHmac('sha256', salted).update('Server Key').digest('base64')
  return 'SCRAM-SHA-256$' + iterations + ':' + salt.toString('base64') + '$' + stored + ':' + server
}

export async function provisionApplicationRole(client, password) {
  const logging = await first(client, `
    SELECT has_parameter_privilege(current_user, 'log_parameter_max_length', 'SET') AS can_limit,
      current_setting('log_parameter_max_length') = '0' AS limited,
      current_setting('log_statement') = 'all'
        OR current_setting('log_min_duration_statement') <> '-1'
        OR current_setting('log_min_duration_sample') <> '-1'
        OR current_setting('log_transaction_sample_rate')::double precision > 0 AS logs_select_parameters,
      coalesce(current_setting('pgaudit.log_parameter', true) = 'on', false) AS audit_parameters
  `)

  if (logging.audit_parameters || (!logging.limited && logging.logs_select_parameters && !logging.can_limit)) {
    throw new Error('db_unsafe_provision_logging')
  }
  if (!logging.limited && logging.can_limit) await client.query('SET LOCAL log_parameter_max_length = 0')
  await client.query('SET LOCAL log_parameter_max_length_on_error = 0')

  // Use a bound parameter on a SELECT. The DDL text never contains the verifier.
  await client.query("SELECT set_config('securevault.provisioning_verifier', $1, true)", [scramVerifier(password)])
  await client.query(`DO $do$ BEGIN
    EXECUTE format('ALTER ROLE securevault_app LOGIN PASSWORD %L',
      current_setting('securevault.provisioning_verifier'));
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'SecureVault role provisioning failed';
  END $do$`)
}
