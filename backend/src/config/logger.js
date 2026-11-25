import pino from 'pino'

export const logger = pino({
  redact: {
    paths: [
      'password', 'currentPassword', 'token', 'cookie', 'authorization',
      'DATABASE_URL', 'DATA_ENCRYPTION_KEY', 'SESSION_SECRET', 'PROXY_SHARED_SECRET', 'BREVO_API_KEY',
      'req.headers.cookie', 'req.headers.authorization', 'req.headers["x-sv-proxy"]',
      'req.headers["x-csrf-token"]', 'req.body', 'request.body',
    ],
    remove: true,
  },
})
