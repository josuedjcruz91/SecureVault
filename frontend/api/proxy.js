import { isIP } from 'node:net'

const methods = new Set(['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'])
const passthrough = ['accept', 'content-type', 'cookie', 'origin', 'x-csrf-token']
const maximum = 128 * 1024
const errorResponse = (status) => Response.json(
  { error: 'No pudimos procesar esta solicitud.' }, { status, headers: { 'cache-control': 'no-store' } },
)

export default {
  async fetch(request) {
    const target = URL.parse(process.env.RENDER_API_ORIGIN ?? '')
    const secret = process.env.PROXY_SHARED_SECRET
    if (!target || !/^https:\/\/[a-z0-9-]+\.onrender\.com\/$/.test(target.href)
        || !secret || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return errorResponse(503)

    const incoming = new URL(request.url)
    const [route, ...duplicate] = incoming.searchParams.getAll('sv_path')
    if (duplicate.length || !/^(auth|notes|profile|admin)(\/[a-zA-Z0-9-]+)*\/?$/.test(route ?? '')) {
      return errorResponse(404)
    }
    if (!methods.has(request.method)) return errorResponse(405)
    incoming.searchParams.delete('sv_path')
    // Vercel also appends the named rewrite capture to the request query.
    incoming.searchParams.delete('path')
    target.pathname = '/api/' + route
    target.search = incoming.searchParams.toString()

    const ip = request.headers.get('x-vercel-forwarded-for')
    if (!isIP(ip ?? '')) return errorResponse(400)
    const headers = new Headers({ 'x-sv-proxy': secret, 'x-sv-client-ip': ip })
    for (const name of passthrough) {
      const value = request.headers.get(name)
      if (value) headers.set(name, value)
    }

    try {
      if (Number(request.headers.get('content-length')) > maximum) return errorResponse(413)
      const body = request.body ? await request.arrayBuffer() : undefined
      if (body?.byteLength > maximum) return errorResponse(413)
      const upstream = await fetch(target, {
        method: request.method, headers, body, redirect: 'error', signal: AbortSignal.timeout(15000),
      })
      const resultHeaders = new Headers({ 'cache-control': 'no-store' })
      for (const name of ['content-type', 'content-security-policy', 'x-content-type-options', 'referrer-policy']) {
        const value = upstream.headers.get(name)
        if (value) resultHeaders.set(name, value)
      }
      for (const cookie of upstream.headers.getSetCookie()) resultHeaders.append('set-cookie', cookie)
      return new Response(upstream.body, { status: upstream.status, headers: resultHeaders })
    } catch {
      return errorResponse(502)
    }
  },
}
