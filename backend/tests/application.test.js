import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { test } from 'node:test'
import pg from 'pg'
import nodemailer from 'nodemailer'
import { createApp } from '../src/app.js'
import { transportResetMailer } from '../src/services/mail.js'
import { createEncryption, decodeKey, hashPassword, randomToken, tokenHash } from '../src/utils/crypto.js'

const frontendOrigin = 'http://127.0.0.1:5173'
const localSocket = process.env.TEST_PG_SOCKET

test('Producto HTTP con PostgreSQL y cuentas sintéticas', { skip: !localSocket }, async (t) => {
  assert.match(localSocket, /^\/tmp\/sv-pg\.[A-Za-z0-9]+$/)
  const connection = { host: localSocket, port: 55432, database: 'postgres', max: 2, connectionTimeoutMillis: 2000 }
  const owner = new pg.Pool({ ...connection, user: 'postgres' })
  const pool = new pg.Pool({ ...connection, user: 'securevault_app' })
  const sessionKey = decodeKey(randomToken())
  const sent = []
  const delivery = new EventEmitter()
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true })
  const sendMail = transportResetMailer(transport, 'vault@example.invalid', frontendOrigin)
  const app = createApp({
    production: false, frontendOrigin,
    api: {
      pool, sessionKey, encryption: createEncryption(new Map([[1, decodeKey(randomToken())]]), 1),
      dummyHash: await hashPassword(randomToken()),
      sendReset: async (to, token) => {
        const message = await sendMail(to, token)
        sent.push({ to, token, message })
        delivery.emit('mail')
      },
    },
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise((done) => server.close(done))
    await Promise.all([pool.end(), owner.end()])
  })
  const base = 'http://127.0.0.1:' + server.address().port
  function browser() {
    const cookies = new Map()
    let csrfToken
    return {
      cookies,
      async request(method, path, input, { csrf = true, origin = frontendOrigin } = {}) {
        const headers = { Cookie: [...cookies].map(([key, value]) => key + '=' + value).join('; ') }
        if (method !== 'GET') {
          headers.Origin = origin
          headers['Content-Type'] = 'application/json'
          if (csrf) headers['X-CSRF-Token'] = csrfToken ?? ''
        }
        const response = await fetch(base + '/api' + path, {
          method, headers, body: method === 'GET' ? undefined : JSON.stringify(input ?? {}),
        })
        for (const cookie of response.headers.getSetCookie()) {
          const [name, value] = cookie.split(';')[0].split('=')
          if (value) cookies.set(name, value)
          else cookies.delete(name)
        }
        return { status: response.status, body: response.status === 204 ? null : await response.json(), response }
      },
      async init() {
        const result = await this.request('GET', '/auth/csrf')
        assert.equal(result.status, 200)
        assert(/HttpOnly; SameSite=Strict/.test(result.response.headers.get('set-cookie')))
        csrfToken = result.body.csrfToken
      },
    }
  }
  const a = browser()
  const b = browser()
  const admin = browser()
  const unknown = browser()
  const password = randomToken()
  const aEmail = 'ada@example.invalid'
  const bEmail = 'bruno@example.invalid'
  const adminEmail = 'admin@example.invalid'
  let id
  let aId
  let adminId

  await t.test('Registro validado, cookies, CSRF y renovación de sesión', async () => {
    for (const client of [a, b, admin, unknown]) await client.init()
    const payload = { name: 'Ada Prueba', email: aEmail, password }
    assert.equal((await a.request('POST', '/auth/register', payload, { csrf: false })).status, 403)
    assert.equal((await a.request('POST', '/auth/register', payload, { origin: 'https://example.invalid' })).status, 403)
    assert.equal((await a.request('POST', '/auth/register', { ...payload, role: 'admin' })).status, 400)
    assert.equal((await a.request('POST', '/auth/register', payload)).status, 201)
    assert.equal((await a.request('POST', '/auth/register', payload)).status, 409)
    assert.equal((await b.request('POST', '/auth/register', { ...payload, name: 'Bruno Prueba', email: bEmail })).status, 201)
    const initial = await a.request('POST', '/auth/login', { email: aEmail, password })
    assert.equal(initial.status, 200)
    assert.equal(initial.body.user.role, 'user')
    aId = initial.body.user.id
    const original = a.cookies.get('sv-session')
    assert(/HttpOnly; SameSite=Strict/.test(initial.response.headers.get('set-cookie')))
    const login = await a.request('POST', '/auth/login', { email: aEmail, password })
    assert.equal(login.status, 200)
    assert(a.cookies.get('sv-session') !== original)
    unknown.cookies.set('sv-session', original)
    assert.equal((await unknown.request('GET', '/auth/session')).status, 401)
    assert.equal((await b.request('POST', '/auth/login', { email: bEmail, password })).status, 200)
    assert.equal((await a.request('GET', '/auth/session')).body.user.id, aId)
    const stored = await owner.query('SELECT password_hash FROM securevault.users WHERE id = $1', [aId])
    assert.match(stored.rows[0].password_hash, /^\$argon2id\$/)
    assert.notEqual(stored.rows[0].password_hash, password)
  })

  await t.test('CRUD y búsqueda propios, acceso cruzado denegado y cifrado persistente', async () => {
    const value = { title: 'Agenda sintética', body: 'Contenido de verificación de notas' }
    const created = await a.request('POST', '/notes', value)
    assert.equal(created.status, 201)
    id = created.body.note.id
    assert.equal((await a.request('GET', '/notes/' + id)).body.note.body, value.body)
    assert.equal((await a.request('GET', '/notes?q=verificaci%C3%B3n')).body.total, 1)
    for (const method of ['GET', 'PUT', 'DELETE']) {
      assert.equal((await b.request(method, '/notes/' + id, value)).status, 404)
    }
    assert.equal((await b.request('GET', '/notes')).body.total, 0)
    assert.equal((await a.request('POST', '/notes', { ...value, owner_id: aId })).status, 400)
    const updated = await a.request('PUT', '/notes/' + id, { ...value, title: 'Agenda actualizada' })
    assert.equal(updated.body.note.title, 'Agenda actualizada')
    const stored = await owner.query('SELECT title_encrypted, body_encrypted FROM securevault.notes WHERE id=$1', [id])
    assert.equal(stored.rows[0].title_encrypted.includes(Buffer.from(updated.body.note.title)), false)
    assert.equal(stored.rows[0].body_encrypted.includes(Buffer.from(value.body)), false)
    assert.equal((await pool.query('SELECT id FROM securevault.notes')).rowCount, 0)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query("SELECT set_config('securevault.actor', $1, true)", [aId])
      assert.equal((await client.query('SELECT id FROM securevault.notes WHERE id = $1', [id])).rowCount, 1)
      await client.query('COMMIT')
      assert.equal((await client.query('SELECT id FROM securevault.notes WHERE id = $1', [id])).rowCount, 0)
    } finally { client.release() }

    for (const sql of [
      'CREATE SCHEMA futile', 'CREATE TABLE securevault.forbidden (id int)', 'CREATE TABLE public.forbidden (id int)',
      'DROP TABLE securevault.notes', 'DROP SCHEMA securevault CASCADE', 'ALTER ROLE securevault_app CREATEROLE',
      'DELETE FROM securevault.security_events', 'UPDATE securevault.users SET role = role',
    ]) await assert.rejects(pool.query(sql), { code: '42501' })
    const syntheticHtml = '<em>Texto literal</em>'
    assert.equal((await a.request('GET', '/notes?q=' + encodeURIComponent("O'Hara"))).body.total, 0)
    assert.equal((await a.request('PUT', '/notes/' + id, { ...value, body: syntheticHtml })).body.note.body, syntheticHtml)
    assert.equal((await a.request('DELETE', '/notes/' + id)).status, 204)
    assert.equal((await a.request('GET', '/notes/' + id)).status, 404)
  })

  await t.test('Perfil enmascarado y expiración de sesiones', async () => {
    const data = { name: 'Ada Actualizada', phone: '+506 5555 0100' }
    assert.equal((await a.request('PATCH', '/profile', data)).status, 403)
    assert.equal((await a.request('PATCH', '/profile', { ...data, currentPassword: password })).body.phone, '•••• 0100')
    const profile = await a.request('GET', '/profile')
    assert.equal(profile.body.user.name, data.name)
    assert.equal(profile.body.phone, '•••• 0100')
    const { rows } = await owner.query('SELECT phone_encrypted FROM securevault.users WHERE id=$1', [aId])
    assert.equal(rows[0].phone_encrypted.includes(Buffer.from('55550100')), false)
    await owner.query("UPDATE securevault.sessions SET created_at=now()-interval '2 hours', expires_at=now()-interval '1 hour' WHERE user_id=$1", [aId])
    assert.equal((await a.request('GET', '/auth/session')).status, 401)
    assert.equal((await a.request('POST', '/auth/login', { email: aEmail, password })).status, 200)
  })

  await t.test('Recuperación aislada, caducidad, consumo concurrente único y revocación', async () => {
    const firstMail = once(delivery, 'mail', { signal: AbortSignal.timeout(3000) })
    const valid = await a.request('POST', '/auth/forgot', { email: aEmail })
    const absent = await a.request('POST', '/auth/forgot', { email: 'absent@example.invalid' })
    assert.equal(valid.status, 202)
    assert.deepEqual(valid.body, absent.body)
    await firstMail
    assert.equal(sent.length, 1)
    assert(sent[0].message.message.toString().includes('Restablece_tu_contrase'))
    assert.equal(sent[0].to, aEmail)
    const expired = sent[0].token
    assert.equal(JSON.stringify(valid.body).includes(expired), false)
    assert(sent[0].message.message.toString().replaceAll('=\r\n', '').includes('/restablecer#' + expired))
    await owner.query(`UPDATE securevault.password_reset_tokens SET
      created_at=now()-interval '2 hours', expires_at=now()-interval '1 hour' WHERE digest=$1`, [tokenHash(expired)])
    assert.equal((await a.request('POST', '/auth/reset', { token: expired, password: randomToken() })).status, 400)
    const nextMail = once(delivery, 'mail', { signal: AbortSignal.timeout(3000) })
    assert.equal((await a.request('POST', '/auth/forgot', { email: aEmail })).status, 202)
    await nextMail
    assert.equal(sent.length, 2)
    const token = sent[1].token
    const newPassword = randomToken()
    const results = await Promise.all([a, unknown].map((client) =>
      client.request('POST', '/auth/reset', { token, password: newPassword })))
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 400])
    assert.equal((await a.request('GET', '/auth/session')).status, 401)
    assert.equal((await a.request('POST', '/auth/login', { email: aEmail, password })).status, 401)
    assert.equal((await a.request('POST', '/auth/login', { email: aEmail, password: newPassword })).status, 200)
    const finalPassword = randomToken()
    assert.equal((await a.request('POST', '/profile/password', { currentPassword: newPassword, password: finalPassword })).status, 200)
    assert.equal((await a.request('GET', '/auth/session')).status, 401)
    assert.equal((await a.request('POST', '/auth/login', { email: aEmail, password: finalPassword })).status, 200)
  })

  await t.test('Administración, bitácora, bloqueo progresivo, cuota y cierre', async () => {
    const { rows } = await owner.query("INSERT INTO securevault.users (name,email,password_hash,role) VALUES ('Admin Prueba',$1,$2,'admin') RETURNING id",
      [adminEmail, await hashPassword(password)])
    adminId = rows[0].id
    assert.equal((await admin.request('POST', '/auth/login', { email: adminEmail, password })).status, 200)
    assert.equal((await a.request('GET', '/admin/users')).status, 403)
    assert.equal((await admin.request('GET', '/admin/users')).body.users.length, 3)
    assert.equal((await admin.request('PATCH', '/admin/users/' + adminId + '/role', { role: 'user' })).status, 409)
    assert.equal((await admin.request('PATCH', '/admin/users/' + aId + '/role', { role: 'admin' })).status, 204)
    assert.equal((await a.request('GET', '/admin/users')).status, 200)
    const note = await b.request('POST', '/notes', { title: 'Privada', body: 'De otra cuenta' })
    assert.equal(note.status, 201)
    assert.equal((await admin.request('GET', '/notes/' + note.body.note.id)).status, 404)
    for (let attempt = 0; attempt < 3; attempt++) {
      assert.equal((await b.request('POST', '/auth/login', { email: bEmail, password: randomToken() })).status, 401)
    }
    assert.equal((await b.request('POST', '/auth/login', { email: bEmail, password })).status, 401)
    const alerts = await admin.request('GET', '/admin/events?type=login_alert')
    assert.equal(alerts.body.events.length, 1)
    const absent = { email: 'quota@example.invalid', password }
    for (let attempt = 0; attempt < 12; attempt++) assert.equal((await b.request('POST', '/auth/login', absent)).status, 401)
    assert.equal((await b.request('POST', '/auth/login', absent)).status, 429)
    const revoked = b.cookies.get('sv-session')
    assert.equal((await b.request('POST', '/auth/logout')).status, 204)
    b.cookies.set('sv-session', revoked)
    assert.equal((await b.request('GET', '/auth/session')).status, 401)
  })
})
