import { Router } from 'express'
import { z } from 'zod'
import { first } from '../services/store.js'
import { ApiError, currentPassword, name, parse, password, phone } from '../utils/validation.js'
import { hashPassword, verifyPassword } from '../utils/crypto.js'
import { savePassword } from './auth.js'

const profileShape = z.strictObject({ name, phone: phone.optional(), currentPassword: currentPassword.optional() })
const passwordShape = z.strictObject({ currentPassword, password })
const denied = () => new ApiError(403, 'La contraseña actual no es válida.')

export function createProfileRoutes({ session, encryption, audit, limit }) {
  const router = Router()

  function masked(encrypted, id) {
    if (!encrypted) return null
    return '•••• ' + encryption.decrypt(encrypted, 'user:phone:' + id).slice(-4)
  }

  router.get('/', async (req, res) => {
    res.json(await session.active(req, async (client, user) => {
      const row = await first(client, 'SELECT phone_encrypted FROM securevault.users WHERE id = $1', [user.id])
      const { rows: activity } = await client.query(
        'SELECT event_type, occurred_at FROM securevault.security_events WHERE actor_id = $1 ORDER BY occurred_at DESC, id DESC LIMIT 5', [user.id])
      return { user, phone: masked(row.phone_encrypted, user.id), activity }
    }))
  })

  router.patch('/', async (req, res) => {
    const data = parse(profileShape, req.body)
    if (data.phone !== undefined) await limit('phone-origin', req.clientIp, 20, 3600)
    res.json(await session.active(req, async (client, user) => {
      if (data.phone === undefined) {
        await client.query('UPDATE securevault.users SET name = $2, updated_at = greatest(now(), updated_at) WHERE id = $1', [user.id, data.name])
        return { user: { ...user, name: data.name } }
      }
      if (!data.currentPassword) throw denied()
      const existing = await first(client, 'SELECT password_hash FROM securevault.users WHERE id = $1 FOR UPDATE', [user.id])
      if (!await verifyPassword(existing.password_hash, data.currentPassword)) throw denied()
      const encrypted = data.phone ? encryption.encrypt(data.phone, 'user:phone:' + user.id) : null
      await client.query(
        'UPDATE securevault.users SET name = $2, phone_encrypted = $3, updated_at = greatest(now(), updated_at) WHERE id = $1',
        [user.id, data.name, encrypted])
      return { user: { ...user, name: data.name }, phone: masked(encrypted, user.id) }
    }))
  })

  router.post('/password', async (req, res) => {
    const data = parse(passwordShape, req.body)
    await limit('password-origin', req.clientIp, 20, 3600)
    await session.active(req, async (client, user) => {
      const existing = await first(client, 'SELECT password_hash FROM securevault.users WHERE id = $1 FOR UPDATE', [user.id])
      if (!await verifyPassword(existing.password_hash, data.currentPassword)) throw denied()
      if (data.currentPassword === data.password) throw new ApiError(400, 'Elige una contraseña diferente.')
      await savePassword(client, user.id, await hashPassword(data.password))
      await audit(client, 'password_changed', user.id)
    })
    session.clear(res)
    res.json({ message: 'Contraseña actualizada. Vuelve a iniciar sesión.' })
  })

  return router
}
