import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { getCACertificates } from 'node:tls'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { readDatabaseConfig } from '../src/config/database.js'
import { startupDiagnostic } from '../src/config/startup.js'

const server = fileURLToPath(new URL('../src/server.js', import.meta.url))
const keys = Object.fromEntries(['DATA_ENCRYPTION_KEY', 'SESSION_SECRET', 'PROXY_SHARED_SECRET']
  .map((field) => [field, randomBytes(32).toString('base64url')]))
const dsn = 'postgresql://securevault_app.jrblpialcgmdicmlsnoj:fixture@example.pooler.supabase.com:5432/postgres'

test('El arranque con variables de proceso falla sin escuchar y registra solo diagnóstico seguro', () => {
  const base = {
    NODE_ENV: 'production', RENDER: 'true', PORT: '18473',
    FRONTEND_URL: 'https://securevault.example.invalid',
    DATABASE_URL: dsn, ...keys,
  }
  const cases = [
    ['FRONTEND_URL', 'valor-no-publico', 'http_config', 'http_config_invalid'],
    ['DATA_ENCRYPTION_KEY', 'valor-no-publico', 'encryption_config', 'encryption_config_invalid'],
    ['SESSION_SECRET', '', 'session_config', 'session_secret_invalid'],
    ['PROXY_SHARED_SECRET', '', 'proxy_config', 'proxy_secret_invalid'],
    ['BREVO_API_KEY', 'valor-no-publico', 'mail_config', 'invalid_brevo_config'],
    ['DATABASE_URL', 'valor-no-publico', 'db_config', 'db_target_rejected'],
    ['DATABASE_CA_CERT', '', 'db_config', 'db_ca_required'],
    ['DATABASE_CA_CERT', 'valor-no-publico', 'db_config', 'db_ca_invalid'],
  ]
  for (const [variable, value, stage, reason] of cases) {
    const output = spawnSync(process.execPath, [server], {
      env: { ...base, [variable]: value },
      encoding: 'utf8', timeout: 5000,
    })
    assert.equal(output.status, 1)
    const log = JSON.parse(output.stdout)
    assert.equal(log.event, 'http_startup_error')
    assert.equal(log.category, 'configuration')
    assert.equal(log.stage, stage)
    assert.equal(log.reason, reason)
    assert.ok(log.variables.includes(variable))
    for (const secret of [...Object.values(keys), dsn, 'valor-no-publico']) {
      assert.ok(!output.stdout.includes(secret) && !output.stderr.includes(secret))
    }
  }
})

test('El PEM conserva la CA con saltos reales o escapados y rechaza texto adicional', () => {
  const pem = getCACertificates('bundled')[0].trim()
  for (const value of [pem, pem.replaceAll('\n', '\\n'), pem.replaceAll('\n', '\\r\\n')]) {
    assert.equal(readDatabaseConfig({ DATABASE_URL: dsn, DATABASE_CA_CERT: value }, { requireCa: true }).ca, pem)
  }
  assert.throws(() => readDatabaseConfig({ DATABASE_URL: dsn, DATABASE_CA_CERT: pem + 'extra' }), /db_ca_invalid/)
})

test('Los diagnósticos distinguen fallos DNS, red, tiempo, TLS, autenticación y permisos', () => {
  const cases = [
    ['db_connect', { code: 'ENOTFOUND' }, 'dns', 'ENOTFOUND'],
    ['db_connect', { code: 'ECONNREFUSED' }, 'network', 'ECONNREFUSED'],
    ['db_connect', new Error('Connection terminated due to connection timeout'), 'timeout', 'db_connect_timeout'],
    ['db_identity', new Error('Query read timeout'), 'timeout', 'db_query_timeout'],
    ['db_connect', { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }, 'tls', 'ERR_TLS_CERT_ALTNAME_INVALID'],
    ['db_connect', { code: '28P01' }, 'authentication', '28P01'],
    ['db_schema', { code: '42501' }, 'permissions', 'db_schema_unavailable'],
    ['http_listener', { code: 'EADDRINUSE' }, 'listener', 'EADDRINUSE'],
  ]
  for (const [stage, error, category, reason] of cases) {
    assert.deepEqual(startupDiagnostic(stage, error), { stage, reason, category })
  }
  assert.deepEqual(startupDiagnostic('db_connect', new Error('valor-no-publico')), {
    stage: 'db_connect', reason: 'db_check_failed', category: 'database',
  })
})
