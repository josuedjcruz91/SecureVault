import {
  createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual,
} from 'node:crypto'
import argon2 from 'argon2'

const parameters = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }

export const hashPassword = (password) => argon2.hash(password, parameters)
export const verifyPassword = (hash, password) => argon2.verify(hash, password)
export const randomToken = () => randomBytes(32).toString('base64url')
export const tokenHash = (token) => createHash('sha256').update(token).digest()
export const signedDigest = (key, scope, value) =>
  createHmac('sha256', key).update(scope).update('\0').update(value).digest()
export const validToken = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)

export function decodeKey(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) throw new Error('invalid_key')
  const key = Buffer.from(value, 'base64url')
  if (key.length !== 32 || key.toString('base64url') !== value) throw new Error('invalid_key')
  return key
}

export function safeTokenEqual(left, right) {
  return validToken(left) && validToken(right) && timingSafeEqual(Buffer.from(left), Buffer.from(right))
}

export function createEncryption(keys, activeVersion) {
  if (!keys.has(activeVersion)) throw new Error('missing_active_key')
  return {
    encrypt(text, context) {
      const iv = randomBytes(12)
      const version = Buffer.from([activeVersion])
      const cipher = createCipheriv('aes-256-gcm', keys.get(activeVersion), iv, { authTagLength: 16 })
      cipher.setAAD(Buffer.concat([version, Buffer.from(context)]))
      const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
      return Buffer.concat([version, iv, cipher.getAuthTag(), encrypted])
    },
    decrypt(envelope, context) {
      if (!Buffer.isBuffer(envelope) || envelope.length < 29 || !keys.has(envelope[0])) {
        throw new Error('invalid_ciphertext')
      }
      const decipher = createDecipheriv('aes-256-gcm', keys.get(envelope[0]), envelope.subarray(1, 13), { authTagLength: 16 })
      decipher.setAAD(Buffer.concat([envelope.subarray(0, 1), Buffer.from(context)]))
      decipher.setAuthTag(envelope.subarray(13, 29))
      return Buffer.concat([decipher.update(envelope.subarray(29)), decipher.final()]).toString('utf8')
    },
  }
}

export function readEncryption(env) {
  const version = Number(env.DATA_ENCRYPTION_KEY_VERSION || 1)
  if (!Number.isInteger(version) || version < 1 || version > 255) throw new Error('invalid_key_version')
  const keys = new Map([[version, decodeKey(env.DATA_ENCRYPTION_KEY)]])
  for (const entry of (env.DATA_ENCRYPTION_PREVIOUS_KEYS ?? '').split(',').filter(Boolean)) {
    const [id, key, extra] = entry.split(':')
    const number = Number(id)
    if (extra !== undefined || !Number.isInteger(number) || number < 1 || number > 255 || keys.has(number)) {
      throw new Error('invalid_key_version')
    }
    keys.set(number, decodeKey(key))
  }
  return createEncryption(keys, version)
}
