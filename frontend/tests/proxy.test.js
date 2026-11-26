import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import proxy from '../api/proxy.js'

test('El proxy conserva cookies, restringe rutas y requiere un origen HTTPS de Render', async (t) => {
  const priorOrigin = process.env.RENDER_API_ORIGIN
  const priorSecret = process.env.PROXY_SHARED_SECRET
  const secret = randomBytes(32).toString('base64url')
  process.env.RENDER_API_ORIGIN = 'https://securevault-fixture.onrender.com'
  process.env.PROXY_SHARED_SECRET = secret
  t.after(() => {
    if (priorOrigin === undefined) delete process.env.RENDER_API_ORIGIN
    else process.env.RENDER_API_ORIGIN = priorOrigin
    if (priorSecret === undefined) delete process.env.PROXY_SHARED_SECRET
    else process.env.PROXY_SHARED_SECRET = priorSecret
  })

  const upstream = t.mock.method(globalThis, 'fetch', async (target, options) => {
    assert.equal(target.href, 'https://securevault-fixture.onrender.com/api/notes?q=registro')
    assert(options.headers.get('x-sv-proxy') === secret)
    assert.equal(options.headers.get('x-sv-client-ip'), '192.0.2.24')
    assert.equal(options.headers.get('authorization'), null)
    assert.equal(options.redirect, 'error')
    const headers = new Headers({ 'content-type': 'application/json' })
    headers.append('set-cookie', 'fixture-one=1; Secure; HttpOnly')
    headers.append('set-cookie', 'fixture-two=2; Secure; HttpOnly')
    return new Response('{"notes":[]}', { headers })
  })
  const send = (path) => proxy.fetch(new Request('https://frontend.example.invalid/api/proxy?' + path, {
    headers: { 'x-vercel-forwarded-for': '192.0.2.24', authorization: 'fixture-discard' },
  }))
  assert.equal((await send('sv_path=notes&sv_path=auth')).status, 404)
  assert.equal((await send('sv_path=notes%2F..%2Fhealth')).status, 404)
  const result = await send('sv_path=notes&path=notes&q=registro')
  assert.equal(result.status, 200)
  assert.equal(result.headers.getSetCookie().length, 2)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  process.env.RENDER_API_ORIGIN = 'http://securevault-fixture.onrender.com'
  assert.equal((await send('sv_path=notes')).status, 503)
  assert.equal(upstream.mock.callCount(), 1)
})
