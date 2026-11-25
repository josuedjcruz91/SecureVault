import { z } from 'zod'

const origin = z.url().refine((value) => {
  const url = new URL(value)
  return ['http:', 'https:'].includes(url.protocol) && url.origin === value
})

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_URL: origin.optional(),
}).refine(({ NODE_ENV, FRONTEND_URL }) =>
  NODE_ENV !== 'production' || FRONTEND_URL?.startsWith('https://'),
)

export function readServerConfig(env = process.env) {
  const config = schema.safeParse(env)
  if (!config.success) throw new Error('Configuración HTTP inválida.')
  return {
    production: config.data.NODE_ENV === 'production',
    port: config.data.PORT,
    frontendOrigin: config.data.FRONTEND_URL ?? 'http://127.0.0.1:5173',
  }
}
