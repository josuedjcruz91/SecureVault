import { randomInt } from 'node:crypto'
import { signedDigest } from '../utils/crypto.js'
import { ApiError } from '../utils/validation.js'

export function createRateLimiter(pool, sessionKey) {
  return async (scope, subject, limit, seconds) => {
    const key = signedDigest(sessionKey, 'rate.' + scope, subject)
    const { rows: [row] } = await pool.query(
      `INSERT INTO securevault.rate_limits AS limits (digest, window_start, attempts)
       VALUES ($1, to_timestamp(floor(extract(epoch FROM now()) / $2::int) * $2::int), 1)
       ON CONFLICT (digest, window_start) DO UPDATE SET attempts = least(limits.attempts + 1, $3::int + 1)
       RETURNING attempts`, [key, seconds, limit],
    )
    if (randomInt(32) === 0) {
      await pool.query("DELETE FROM securevault.rate_limits WHERE window_start < now() - interval '1 day'")
    }
    if (row.attempts > limit) throw new ApiError(429, 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.')
  }
}
