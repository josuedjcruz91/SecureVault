import { Router } from 'express'
import { z } from 'zod'
import { hashPassword, randomToken, tokenHash, verifyPassword } from '../utils/crypto.js'
import { ApiError, currentPassword, email, name, parse, password, token } from '../utils/validation.js'
import { first, setContext, transaction } from '../services/store.js'
import { sessionHours } from '../middleware/session.js'
import { logger } from '../config/logger.js'

const registerShape = z.strictObject({ name, email, password })
const loginShape = z.strictObject({ email, password: currentPassword })
const emailShape = z.strictObject({ email })
const resetShape = z.strictObject({ token, password })
const invalidCredentials = 'El correo o la contraseña no son válidos.'
const invalidReset = 'El enlace ha caducado o ya se utilizó.'

export function createAuthRoutes({ pool, session, audit, limit, sendReset, dummyHash }) {
  const router = Router()
  router.get('/csrf', session.csrf)
  router.get('/session', async (req, res) => {
    res.json({ user: await session.active(req, (_client, user) => user) })
  })

  router.post('/register', async (req, res) => {
    const input = parse(registerShape, req.body)
    await limit('register', req.clientIp, 12, 3600)
    const hash = await hashPassword(input.password)
    try {
      await transaction(pool, async (client) => {
        await setContext(client, 'email', input.email)
        const user = await first(client,
          'INSERT INTO securevault.users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
          [input.name, input.email, hash])
        await setContext(client, 'actor', user.id)
        await audit(client, 'account_registered', user.id)
      })
    } catch (error) {
      if (error.code === '23505') throw new ApiError(409, 'No se pudo crear la cuenta con ese correo.')
      throw error
    }
    res.status(201).json({ message: 'Cuenta creada. Ya puedes iniciar sesión.' })
  })

  router.post('/login', async (req, res) => {
    const input = parse(loginShape, req.body)
    await limit('login-origin', req.clientIp, 35, 60)
    await limit('login-account', input.email, 12, 900)
    const existing = session.read(req)
    const result = await transaction(pool, async (client) => {
      await setContext(client, 'email', input.email)
      const user = await first(client,
        `SELECT id, name, email, role, status, password_hash, failed_attempts,
           coalesce(locked_until > now(), false) AS locked
         FROM securevault.users WHERE email = $1 FOR UPDATE`, [input.email])
      const matches = await verifyPassword(user && !user.locked ? user.password_hash : dummyHash, input.password)
      if (user) await setContext(client, 'actor', user.id)
      if (!user || !matches || user.locked || user.status !== 'active') {
        if (user?.status === 'active' && !user.locked) {
          const attempts = Math.min(1000, user.failed_attempts + 1)
          const delay = attempts < 3 ? 0 : Math.min(900, 15 * 2 ** Math.min(6, attempts - 3))
          await client.query(
            `UPDATE securevault.users SET failed_attempts = $2,
               locked_until = CASE WHEN $3::int = 0 THEN NULL ELSE now() + $3::int * interval '1 second' END
             WHERE id = $1`, [user.id, attempts, delay])
          if (attempts === 3 || attempts === 6) await audit(client, 'login_alert', user.id)
        }
        await audit(client, 'login_failure', user?.id)
        return null
      }
      await client.query('UPDATE securevault.users SET failed_attempts = 0, locked_until = NULL WHERE id = $1', [user.id])
      if (existing) {
        const previous = session.digest(existing)
        await setContext(client, 'session', previous.toString('hex'))
        const priorSession = await first(client, 'SELECT user_id FROM securevault.sessions WHERE digest = $1', [previous])
        if (priorSession) {
          await setContext(client, 'actor', priorSession.user_id)
          await client.query('DELETE FROM securevault.sessions WHERE digest = $1', [previous])
          await setContext(client, 'actor', user.id)
        }
      }
      const fresh = randomToken()
      await client.query(
        "INSERT INTO securevault.sessions (digest, user_id, expires_at) VALUES ($1, $2, now() + $3::int * interval '1 hour')",
        [session.digest(fresh), user.id, sessionHours])
      await audit(client, 'login_success', user.id)
      return { token: fresh, user: { id: user.id, name: user.name, email: user.email, role: user.role, status: user.status } }
    })
    if (!result) throw new ApiError(401, invalidCredentials)
    session.set(res, result.token)
    res.json({ user: result.user })
  })

  router.post('/logout', async (req, res) => {
    try {
      await session.active(req, async (client, user, hash) => {
        await client.query('DELETE FROM securevault.sessions WHERE digest = $1', [hash])
        await audit(client, 'logout', user.id)
      })
    } catch (error) {
      if (error.status !== 401) throw error
    }
    session.clear(res)
    res.status(204).end()
  })

  router.post('/forgot', async (req, res) => {
    const input = parse(emailShape, req.body)
    await limit('forgot-origin', req.clientIp, 12, 3600)
    await limit('forgot-account', input.email, 4, 3600)
    if (!sendReset) throw new ApiError(503, 'La recuperación por correo se encuentra temporalmente indisponible.')
    const generated = randomToken()
    const recipient = await transaction(pool, async (client) => {
      await setContext(client, 'email', input.email)
      const user = await first(client, "SELECT id FROM securevault.users WHERE email = $1 AND status = 'active' FOR UPDATE", [input.email])
      if (!user) {
        await audit(client, 'reset_requested')
        return null
      }
      await setContext(client, 'actor', user.id)
      await client.query('UPDATE securevault.password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [user.id])
      await client.query(
        "INSERT INTO securevault.password_reset_tokens (digest, user_id, expires_at) VALUES ($1, $2, now() + interval '20 minutes')",
        [tokenHash(generated), user.id])
      await audit(client, 'reset_requested', user.id)
      return input.email
    })
    res.status(202).json({ message: 'Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.' })
    if (recipient) void Promise.resolve().then(() => sendReset(recipient, generated)).catch(() => {
      logger.error({ event: 'reset_delivery_failed' }, 'No se pudo enviar el correo de recuperación')
    })
  })

  router.post('/reset', async (req, res) => {
    const input = parse(resetShape, req.body)
    await limit('reset-origin', req.clientIp, 20, 3600)
    const digest = tokenHash(input.token)
    const hash = await hashPassword(input.password)
    await transaction(pool, async (client) => {
      await setContext(client, 'reset', digest.toString('hex'))
      const candidate = await first(client,
        'SELECT user_id FROM securevault.password_reset_tokens WHERE digest = $1 AND expires_at > now() AND used_at IS NULL', [digest])
      if (!candidate) throw new ApiError(400, invalidReset)
      await setContext(client, 'actor', candidate.user_id)
      const user = await first(client, "SELECT id FROM securevault.users WHERE id = $1 AND status = 'active' FOR UPDATE", [candidate.user_id])
      if (!user) throw new ApiError(400, invalidReset)
      const consumed = await first(client,
        `UPDATE securevault.password_reset_tokens SET used_at = now()
         WHERE digest = $1 AND expires_at > now() AND used_at IS NULL RETURNING user_id`, [digest])
      if (!consumed) throw new ApiError(400, invalidReset)
      await savePassword(client, user.id, hash)
      await audit(client, 'password_reset', user.id)
    })
    session.clear(res)
    res.json({ message: 'Contraseña actualizada. Inicia sesión con tu nueva contraseña.' })
  })
  return router
}

export async function savePassword(client, id, hash) {
  await client.query(
    'UPDATE securevault.users SET password_hash = $2, failed_attempts = 0, locked_until = NULL, updated_at = greatest(now(), updated_at) WHERE id = $1',
    [id, hash])
  await client.query('DELETE FROM securevault.sessions WHERE user_id = $1', [id])
  await client.query('UPDATE securevault.password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [id])
}
