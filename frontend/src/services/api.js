export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function request(path, { method = 'GET', data, csrf } = {}) {
  let response
  try {
    response = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(method !== 'GET' && { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }),
      },
      body: method === 'GET' ? undefined : JSON.stringify(data ?? {}),
    })
  } catch {
    throw new RequestError(0, 'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.')
  }
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload) {
    throw new RequestError(response.status, payload?.error ?? 'El servicio no está disponible temporalmente.')
  }
  return payload
}

let pendingCsrf
function csrfToken() {
  pendingCsrf ??= request('/auth/csrf').then((data) => data.csrfToken).finally(() => { pendingCsrf = undefined })
  return pendingCsrf
}

export async function api(path, method = 'GET', data) {
  if (method === 'GET') return request(path)
  return request(path, { method, data, csrf: await csrfToken() })
}
