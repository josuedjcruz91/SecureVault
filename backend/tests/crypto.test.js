import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEncryption, decodeKey, hashPassword, randomToken, tokenHash, verifyPassword } from '../src/utils/crypto.js'

test('Argon2id usa memoria, iteraciones y sal independientes', async () => {
  const password = randomToken()
  const a = await hashPassword(password)
  const b = await hashPassword(password)
  assert(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/.test(a))
  assert(a !== b)
  assert(await verifyPassword(a, password))
  assert(!(await verifyPassword(a, randomToken())))
})

test('AES-GCM valida contenido, contexto, versión y tamaños', () => {
  const key = decodeKey(randomToken())
  const crypto = createEncryption(new Map([[1, key]]), 1)
  const first = crypto.encrypt('contenido', 'note:a')
  const second = crypto.encrypt('contenido', 'note:a')
  assert.notDeepEqual(first.subarray(1, 13), second.subarray(1, 13))
  assert.equal(crypto.decrypt(first, 'note:a'), 'contenido')
  assert.throws(() => crypto.decrypt(first, 'note:b'))
  const corrupted = Buffer.from(first)
  corrupted[corrupted.length - 1] ^= 1
  assert.throws(() => crypto.decrypt(corrupted, 'note:a'))
  assert.throws(() => createEncryption(new Map(), 2))
  assert.throws(() => decodeKey('demasiado corta'))
  const rotated = createEncryption(new Map([[1, key], [2, decodeKey(randomToken())]]), 2)
  assert.equal(rotated.decrypt(first, 'note:a'), 'contenido')
  assert.equal(rotated.encrypt('nueva', 'note:a')[0], 2)
})

test('La huella SHA-256 conserva 32 bytes y no contiene el token', () => {
  const one = randomToken()
  assert.equal(tokenHash(one).length, 32)
  assert.notDeepEqual(tokenHash(one), tokenHash(randomToken()))
  assert.equal(tokenHash(one).includes(one), false)
})
