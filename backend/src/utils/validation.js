import { z } from 'zod'

export const name = z.string().trim().min(1).max(100)
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254))
export const password = z.string().min(15).max(128).refine((value) => value.trim().length > 0)
export const currentPassword = z.string().min(1).max(128)
export const uuid = z.uuid()
export const role = z.enum(['admin', 'user'])
export const page = z.coerce.number().int().min(1).max(10000).default(1)
export const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
export const phone = z.string().trim().regex(/^\+?[0-9 ()-]{7,25}$/)
  .transform((value) => value.replace(/[ ()-]/g, ''))
  .pipe(z.string().regex(/^\+?[0-9]{7,15}$/))
  .nullable()

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function parse(schema, value) {
  const result = schema.safeParse(value)
  if (!result.success) throw new ApiError(400, 'Revisa los datos enviados.')
  return result.data
}
