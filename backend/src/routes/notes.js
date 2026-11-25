import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { ApiError, page, parse, uuid } from '../utils/validation.js'
import { first } from '../services/store.js'

const fields = 'id, title_encrypted, body_encrypted, created_at, updated_at'
const input = z.strictObject({ title: z.string().trim().min(1).max(160), body: z.string().max(20000) })
const listQuery = z.strictObject({
  page, q: z.string().trim().max(100).default(''), order: z.enum(['recent', 'oldest']).default('recent'),
})
const pageSize = 20
const maxNotes = 200
const missing = () => new ApiError(404, 'No encontramos esa nota.')

export function createNoteRoutes({ session, encryption }) {
  const router = Router()
  function decode(row, owner) {
    return {
      id: row.id, created_at: row.created_at, updated_at: row.updated_at,
      title: encryption.decrypt(row.title_encrypted, 'note:title:' + owner + ':' + row.id),
      body: encryption.decrypt(row.body_encrypted, 'note:body:' + owner + ':' + row.id),
    }
  }
  function encode(note, owner, id) {
    return [encryption.encrypt(note.title, 'note:title:' + owner + ':' + id),
      encryption.encrypt(note.body, 'note:body:' + owner + ':' + id)]
  }

  router.get('/', async (req, res) => {
    const query = parse(listQuery, req.query)
    const result = await session.active(req, async (client, user) => {
      const offset = (query.page - 1) * pageSize
      const sort = query.order === 'oldest' ? 'ASC' : 'DESC'
      const term = query.q.toLocaleLowerCase('es')
      if (!term) {
        const total = (await first(client, 'SELECT count(*)::int AS total FROM securevault.notes WHERE owner_id = $1', [user.id])).total
        const { rows } = await client.query(
          `SELECT ${fields} FROM securevault.notes WHERE owner_id = $1
           ORDER BY updated_at ${sort}, id ${sort} LIMIT $2 OFFSET $3`, [user.id, pageSize, offset])
        return { total, notes: rows.map((row) => summarize(decode(row, user.id))) }
      }
      const { rows } = await client.query(
        `SELECT ${fields} FROM securevault.notes WHERE owner_id = $1 ORDER BY updated_at ${sort}, id ${sort} LIMIT $2`,
        [user.id, maxNotes])
      const matches = rows.map((row) => decode(row, user.id))
        .filter(({ title, body }) => title.toLocaleLowerCase('es').includes(term) || body.toLocaleLowerCase('es').includes(term))
      return { total: matches.length, notes: matches.slice(offset, offset + pageSize).map(summarize) }
    })
    res.json(result)
  })

  router.post('/', async (req, res) => {
    const note = parse(input, req.body)
    const saved = await session.active(req, async (client, user) => {
      await client.query('SELECT pg_advisory_xact_lock(727103, hashtext($1))', [user.id])
      const { count } = await first(client, 'SELECT count(*)::int AS count FROM securevault.notes WHERE owner_id = $1', [user.id])
      if (count >= maxNotes) throw new ApiError(409, 'Llegaste al límite de 200 notas.')
      const id = randomUUID()
      const row = await first(client,
        `INSERT INTO securevault.notes (id, owner_id, title_encrypted, body_encrypted)
         VALUES ($1, $2, $3, $4) RETURNING ${fields}`, [id, user.id, ...encode(note, user.id, id)])
      return decode(row, user.id)
    })
    res.status(201).json({ note: saved })
  })

  router.get('/:id', async (req, res) => {
    const id = parse(uuid, req.params.id)
    const note = await session.active(req, async (client, user) => {
      const row = await first(client, `SELECT ${fields} FROM securevault.notes WHERE id = $1 AND owner_id = $2`, [id, user.id])
      if (!row) throw missing()
      return decode(row, user.id)
    })
    res.json({ note })
  })

  router.put('/:id', async (req, res) => {
    const id = parse(uuid, req.params.id)
    const inputNote = parse(input, req.body)
    const note = await session.active(req, async (client, user) => {
      const row = await first(client,
        `UPDATE securevault.notes SET title_encrypted = $3, body_encrypted = $4, updated_at = greatest(now(), updated_at)
         WHERE id = $1 AND owner_id = $2 RETURNING ${fields}`, [id, user.id, ...encode(inputNote, user.id, id)])
      if (!row) throw missing()
      return decode(row, user.id)
    })
    res.json({ note })
  })

  router.delete('/:id', async (req, res) => {
    const id = parse(uuid, req.params.id)
    await session.active(req, async (client, user) => {
      const result = await client.query('DELETE FROM securevault.notes WHERE id = $1 AND owner_id = $2', [id, user.id])
      if (!result.rowCount) throw missing()
    })
    res.status(204).end()
  })
  return router
}

function summarize({ body, ...metadata }) {
  return { ...metadata, excerpt: body.slice(0, 160) }
}
