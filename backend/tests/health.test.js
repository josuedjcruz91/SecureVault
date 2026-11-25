import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { createApp } from '../src/app.js'

const frontendOrigin = 'http://127.0.0.1:5173'

async function start(t, production = false, allowHealthProbe = false) {
  const server = createApp({ production, frontendOrigin, allowHealthProbe }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  return 'http://127.0.0.1:' + server.address().port
}

test('GET /health devuelve un estado mínimo con cabeceras de seguridad', async (t) => {
  const base = await start(t)
  const response = await fetch(base + '/health')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
  assert.equal(response.headers.get('x-powered-by'), null)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
})

test('CORS permite solo el origen configurado', async (t) => {
  const base = await start(t)
  for (const origin of [frontendOrigin, 'https://example.invalid']) {
    const response = await fetch(base + '/health', { headers: { Origin: origin } })
    assert.equal(response.headers.get('access-control-allow-origin'), origin === frontendOrigin ? origin : null)
    await response.text()
  }
})

test('Una ruta desconocida devuelve un 404 genérico', async (t) => {
  const base = await start(t)
  const response = await fetch(base + '/desconocida')
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { error: 'Recurso no encontrado.' })
})

test('Producción rechaza HTTP y encabezados de proxy no confiables', async (t) => {
  const base = await start(t, true)
  const response = await fetch(base + '/health', { headers: { 'X-Forwarded-Proto': 'https' } })
  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: 'Se requiere HTTPS.' })
})

test('La sonda interna de Render solo permite leer /health', async (t) => {
  const base = await start(t, true, true)
  const status = await fetch(base + '/health')
  assert.equal(status.status, 200)
  assert.deepEqual(await status.json(), { status: 'ok' })
  for (const [method, path] of [['GET', '/api/notes'], ['POST', '/health']]) {
    const denied = await fetch(base + path, { method })
    assert.equal(denied.status, 403)
    await denied.text()
  }
})
