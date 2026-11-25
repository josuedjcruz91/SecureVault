import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { decodeKey, randomToken } from '../utils/crypto.js'
import { updateLocalEnv } from '../utils/env-file.js'

try {
  const original = readFileSync('.env', 'utf8')
  const env = parseEnv(original)
  const updates = {}
  for (const key of ['DATA_ENCRYPTION_KEY', 'SESSION_SECRET', 'PROXY_SHARED_SECRET']) {
    if (env[key]) decodeKey(env[key])
    else updates[key] = randomToken()
  }
  updateLocalEnv(original, updates)
  console.log('Secretos locales comprobados.')
} catch {
  console.error('No se pudieron preparar los secretos. Comprueba que .env existe y que sus llaves previas son válidas.')
  process.exitCode = 1
}
