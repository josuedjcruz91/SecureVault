import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { test } from 'node:test'
import { createApp } from '../src/app.js'
import { readServerConfig } from '../src/config/env.js'

const render = {
  RENDER: 'true',
  PORT: '18473',
  FRONTEND_URL: 'https://securevault.example.invalid',
}

test('Render activa producción, conserva el puerto asignado y exige un origen HTTPS', () => {
  for (const mode of [undefined, 'development', 'production']) {
    const config = readServerConfig({ ...render, NODE_ENV: mode })
    assert.equal(config.production, true)
    assert.equal(config.host, '0.0.0.0')
    assert.equal(config.port, 18473)
    assert.equal(config.allowHealthProbe, true)
  }
  assert.throws(() => readServerConfig({ ...render, PORT: undefined }), /Configuración HTTP inválida/)
  assert.throws(() => readServerConfig({ ...render, FRONTEND_URL: 'http://localhost:5173' }), /Configuración HTTP inválida/)
  assert.throws(() => readServerConfig({ ...render, PORT: '0' }), /Configuración HTTP inválida/)
})

test('El desarrollo conserva el puerto por defecto y localhost', () => {
  const config = readServerConfig({})
  assert.equal(config.host, '127.0.0.1')
  assert.equal(config.port, 3000)
  assert.equal(config.production, false)
  assert.equal(config.allowHealthProbe, false)
})

test('El listener de Render expone /health en una interfaz distinta de loopback', async (t) => {
  const config = readServerConfig(render)
  const server = createServer(createApp({ ...config, trustProxy: 1 }))
  server.listen(0, config.host)
  await once(server, 'listening')
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  const { address, port } = server.address()
  assert.equal(address, '0.0.0.0')
  const endpoint = Object.values(networkInterfaces()).flat()
    .find((entry) => entry.family === 'IPv4' && !entry.internal)
  assert.ok(endpoint, 'La prueba requiere una interfaz IPv4 distinta de loopback')
  const response = await fetch('http://' + endpoint.address + ':' + port + '/health')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})
