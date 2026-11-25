import { Router } from 'express'
import { z } from 'zod'
import { eventTypes } from '../services/audit.js'
import { first } from '../services/store.js'
import { ApiError, page, parse, role, uuid } from '../utils/validation.js'
import { logger } from '../config/logger.js'

const roleShape = z.strictObject({ role })
const adminPage = z.strictObject({ page })
const eventPage = z.strictObject({ page, type: z.enum(eventTypes).optional() })
const size = 30

export function createAdminRoutes({ session }) {
  const router = Router()
  const admin = (req, task) => session.active(req, task, { admin: true })

  router.get('/users', async (req, res) => {
    const query = parse(adminPage, req.query)
    res.json(await admin(req, async (client) => {
      const { rows } = await client.query(
        `SELECT id, name, email, role, status, created_at FROM securevault.users
         ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2`, [size + 1, (query.page - 1) * size])
      return { users: rows.slice(0, size), more: rows.length > size }
    }))
  })

  router.patch('/users/:id/role', async (req, res) => {
    const id = parse(uuid, req.params.id)
    const { role: nextRole } = parse(roleShape, req.body)
    const result = await admin(req, async (client) =>
      (await first(client, 'SELECT securevault.change_role($1, $2) AS result', [id, nextRole])).result)
    if (result === 'missing') throw new ApiError(404, 'No encontramos esa cuenta activa.')
    if (result === 'last_admin') throw new ApiError(409, 'Debe permanecer al menos un administrador activo.')
    if (!['unchanged', 'changed'].includes(result)) throw new ApiError(403, 'No tienes permiso para cambiar ese rol.')
    if (result === 'changed') logger.info({ event: 'role_changed' }, 'Evento de seguridad')
    res.status(204).end()
  })

  router.get('/events', async (req, res) => {
    const query = parse(eventPage, req.query)
    res.json(await admin(req, async (client) => {
      const filter = query.type ? 'WHERE event_type = $3' : ''
      const values = [size + 1, (query.page - 1) * size]
      if (query.type) values.push(query.type)
      const { rows } = await client.query(
        `SELECT e.id, e.event_type, e.occurred_at, actor.name AS actor, subject.name AS subject
         FROM securevault.security_events e
         LEFT JOIN securevault.users actor ON actor.id = e.actor_id
         LEFT JOIN securevault.users subject ON subject.id = e.subject_id
         ${filter} ORDER BY e.occurred_at DESC, e.id DESC LIMIT $1 OFFSET $2`, values)
      return { events: rows.slice(0, size), more: rows.length > size }
    }))
  })

  return router
}
