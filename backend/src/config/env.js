import { z } from 'zod'

const origin = z.url().refine((value) => {
  const url = new URL(value)
  return ['http:', 'https:'].includes(url.protocol) && url.origin === value
})

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  RENDER: z.string().optional(),
  FRONTEND_URL: origin.optional(),
}).refine(({ NODE_ENV, FRONTEND_URL, RENDER, PORT }) => {
  if (RENDER === 'true' && PORT === undefined) return false
  const production = NODE_ENV === 'production' || RENDER === 'true'
  return !production || FRONTEND_URL?.startsWith('https://')
})

export function readServerConfig(env = process.env) {
  const config = schema.safeParse(env)
  if (!config.success) throw new Error('Configuración HTTP inválida.')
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
