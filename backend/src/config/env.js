import { z } from 'zod'

const origin = z.url().refine((value) => {
  const url = URL.parse(value)
  return url && ['http:', 'https:'].includes(url.protocol) && url.origin === value
})

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  RENDER: z.string().optional(),
  FRONTEND_URL: origin.optional(),
}).superRefine(({ NODE_ENV, FRONTEND_URL, RENDER, PORT }, ctx) => {
  if (RENDER === 'true' && PORT === undefined) {
    ctx.addIssue({ code: 'custom', path: ['PORT'], message: 'Render necesita un puerto.' })
  }
  if ((NODE_ENV === 'production' || RENDER === 'true') && !FRONTEND_URL?.startsWith('https://')) {
    ctx.addIssue({ code: 'custom', path: ['FRONTEND_URL'], message: 'Producción necesita un origen HTTPS.' })
  }
})

export function readServerConfig(env = process.env) {
  const config = schema.safeParse(env)
  if (!config.success) {
    const error = new Error('Configuración HTTP inválida.')
    error.variables = [...new Set(config.error.issues.map(({ path }) => path[0]))]
    throw error
  }
  const onRender = config.data.RENDER === 'true'
  const production = config.data.NODE_ENV === 'production' || onRender
  return {
    production,
    host: production ? '0.0.0.0' : '127.0.0.1',
    port: config.data.PORT ?? 3000,
    allowHealthProbe: onRender,
    frontendOrigin: config.data.FRONTEND_URL ?? 'http://127.0.0.1:5173',
  }
}
