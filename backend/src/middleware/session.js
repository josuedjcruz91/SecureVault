import { randomToken, safeTokenEqual, signedDigest, validToken } from '../utils/crypto.js'
import { ApiError } from '../utils/validation.js'
import { first, setContext, transaction } from '../services/store.js'

export const sessionHours = 12

function cookieValue(request, name) {
  for (const cookie of (request.headers.cookie ?? '').split(';')) {
    const [key, value] = cookie.trim().split('=')
    if (key === name && validToken(value)) return value
  }
}

export function createSessionSecurity({ pool, sessionKey, production, frontendOrigin, audit }) {
  const sessionCookie = production ? '__Host-sv-session' : 'sv-session'
  const csrfCookie = production ? '__Host-sv-csrf' : 'sv-csrf'
  const baseCookie = { httpOnly: true, secure: production, sameSite: 'strict', path: '/' }
  const digest = (token) => signedDigest(sessionKey, 'session', token)

  return {
    csrf(request, response) {
      const token = cookieValue(request, csrfCookie) ?? randomToken()
      response.cookie(csrfCookie, token, { ...baseCookie, maxAge: 86400000 })
      response.json({ csrfToken: token })
    },
    verifyCsrf(request, _response, next) {
      if (['GET', 'HEAD'].includes(request.method)) return next()
      if (request.get('origin') !== frontendOrigin
          || !safeTokenEqual(cookieValue(request, csrfCookie), request.get('x-csrf-token'))) {
        return next(new ApiError(403, 'La solicitud no pudo verificarse. Recarga la página e inténtalo de nuevo.'))
      }
      if (!request.is('application/json')) return next(new ApiError(415, 'Envía los datos como JSON.'))
      next()
    },
    set(response, token) {
      response.cookie(sessionCookie, token, { ...baseCookie, maxAge: sessionHours * 3600000 })
    },
    clear(response) {
      response.clearCookie(sessionCookie, baseCookie)
    },
    digest,
    read: (request) => cookieValue(request, sessionCookie),
    active(request, task, { admin = false } = {}) {
      const token = cookieValue(request, sessionCookie)
      if (!token) throw new ApiError(401, 'Inicia sesión para continuar.')
      const hash = digest(token)
      return transaction(pool, async (client) => {
        await setContext(client, 'session', hash.toString('hex'))
        const session = await first(client,
          'SELECT user_id FROM securevault.sessions WHERE digest = $1 AND expires_at > now()', [hash])
        if (!session) return { error: new ApiError(401, 'La sesión ha caducado. Inicia sesión de nuevo.') }
        await setContext(client, 'actor', session.user_id)
        const user = await first(client,
          'SELECT id, name, email, role, status, created_at FROM securevault.users WHERE id = $1', [session.user_id])
        if (user?.status !== 'active') return { error: new ApiError(401, 'Inicia sesión para continuar.') }
        if (admin && user.role !== 'admin') {
          await audit(client, 'access_denied', user.id)
          return { error: new ApiError(403, 'No tienes permiso para acceder a esta área.') }
        }
        if (admin) await setContext(client, 'admin', 'yes')
        return { result: await task(client, user, hash) }
      }).then(({ result, error }) => {
        if (error) throw error
        return result
      })
    },
  }
}
