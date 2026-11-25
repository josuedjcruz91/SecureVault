import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { createApi } from './routes/api.js'
import { ApiError } from './utils/validation.js'
import { logger } from './config/logger.js'

export function createApp({ production, frontendOrigin, trustProxy = false, allowHealthProbe = false, api }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', trustProxy)

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'none'"],
      },
    },
    strictTransportSecurity: production ? undefined : false,
  }))
  app.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })
  app.use((request, response, next) => {
    const healthProbe = allowHealthProbe
      && ['GET', 'HEAD'].includes(request.method) && request.path === '/health'
    if (production && !request.secure && !healthProbe) {
      return response.status(403).json({ error: 'Se requiere HTTPS.' })
    }
    next()
  })
  app.use(cors({
    origin: (origin, done) => done(null, origin === frontendOrigin),
    methods: ['GET', 'HEAD'],
  }))

  app.get('/health', (_request, response) => response.json({ status: 'ok' }))
  if (api) app.use('/api', createApi({ ...api, production, frontendOrigin }))
  app.use((_request, response) => response.status(404).json({ error: 'Recurso no encontrado.' }))
  app.use((error, _request, response, _next) => {
    if (response.headersSent) {
      response.destroy()
      return
    }
    if (error instanceof ApiError) return response.status(error.status).json({ error: error.message })
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'La solicitud supera el tamaño permitido.' })
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'El contenido de la solicitud no es válido.' })
    logger.error({ event: 'http_error' }, 'Error al procesar la solicitud')
    response.status(500).json({ error: 'No se pudo procesar la solicitud.' })
  })
  return app
}
