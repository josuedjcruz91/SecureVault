import { isIP } from 'node:net'
import express, { Router } from 'express'
import { createAuthRoutes } from './auth.js'
import { createNoteRoutes } from './notes.js'
import { createProfileRoutes } from './profile.js'
import { createAdminRoutes } from './admin.js'
import { createSessionSecurity } from '../middleware/session.js'
import { createRateLimiter } from '../middleware/rate.js'
import { safeTokenEqual } from '../utils/crypto.js'
import { ApiError } from '../utils/validation.js'
import { audit } from '../services/audit.js'

export function createApi(config) {
  const router = Router()
  const session = createSessionSecurity({ ...config, audit })
  const limit = createRateLimiter(config.pool, config.sessionKey)
  const dependencies = { ...config, session, limit, audit }
  router.use((req, _res, next) => {
    if (!config.production) {
      req.clientIp = req.ip
      return next()
    }
    const ip = req.get('x-sv-client-ip')
    if (!safeTokenEqual(config.proxySecret, req.get('x-sv-proxy')) || !isIP(ip ?? '')) {
      throw new ApiError(403, 'No se pudo verificar el origen de la solicitud.')
    }
    req.clientIp = ip
    next()
  })
  router.use(session.verifyCsrf)
  router.use(express.json({ limit: '128kb', strict: true }))
  router.use(async (req, _res, next) => {
    await limit('api-origin', req.clientIp, 600, 60)
    next()
  })
  router.use('/auth', createAuthRoutes(dependencies))
  router.use('/notes', createNoteRoutes(dependencies))
  router.use('/profile', createProfileRoutes(dependencies))
  router.use('/admin', createAdminRoutes(dependencies))
  return router
}
