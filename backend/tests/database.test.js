import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROJECT_REF, readDatabaseConfig } from '../src/config/database.js'

const domain = 'fixture.pooler.supabase.com'
const sample = (username, port = 5432, suffix = '') =>
  'postgresql://' + username + ':example@' + domain + ':' + port + '/postgres' + suffix

test('El destino solo admite el pooler Session de SecureVault y el rol limitado', () => {
  assert.equal(readDatabaseConfig({ DATABASE_URL: sample('securevault_app.' + PROJECT_REF) }).role, 'securevault_app')
  for (const DATABASE_URL of [
    sample('securevault_app.invalid'), sample('postgres.' + PROJECT_REF),
    sample('securevault_app.' + PROJECT_REF, 6543),
    sample('securevault_app.' + PROJECT_REF, 5432, '?sslmode=disable'),
    sample('securevault_app.' + PROJECT_REF, 5432, '#other'),
    sample('securevault_app.' + PROJECT_REF).replace(domain, domain + '.invalid'),
  ]) assert.throws(() => readDatabaseConfig({ DATABASE_URL }), /db_target_rejected/)
  assert.equal(readDatabaseConfig({ DATABASE_URL: sample('postgres.' + PROJECT_REF) }, { allowAdmin: true }).role, 'postgres')
})
