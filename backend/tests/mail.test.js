import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createResetMailer } from '../src/services/mail.js'
import { randomToken } from '../src/utils/crypto.js'

test('Brevo usa HTTPS con destino fijo y envía el enlace dentro del cuerpo del correo', async (t) => {
  const key = randomToken()
  const token = randomToken()
  const config = { BREVO_API_KEY: key, BREVO_FROM: 'vault@example.invalid' }
  const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email')
    assert.equal(options.redirect, 'error')
    assert(options.headers['api-key'] === key)
    const message = JSON.parse(options.body)
    assert.equal(message.sender.email, 'vault@example.invalid')
    assert.equal(message.to[0].email, 'test@example.invalid')
    assert(message.textContent.endsWith('https://securevault.example.invalid/restablecer#' + token))
    return new Response(null, { status: 201 })
  })
  const send = createResetMailer(config, 'https://securevault.example.invalid')
  await send('test@example.invalid', token)
  assert.equal(request.mock.callCount(), 1)
  request.mock.mockImplementation(async () => new Response(null, { status: 403 }))
  await assert.rejects(send('test@example.invalid', token), /reset_delivery_failed/)
})

test('El correo permanece inactivo sin proveedor y rechaza una configuración incompleta', () => {
  assert.equal(createResetMailer({}, 'https://securevault.example.invalid'), null)
  assert.throws(() => createResetMailer({ BREVO_FROM: 'test@example.invalid' }, 'https://securevault.example.invalid'), /invalid_brevo_config/)
})
