import nodemailer from 'nodemailer'

export function createResetMailer(env, frontendOrigin) {
  const { SMTP_HOST: host, SMTP_PORT, SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_FROM: from } = env
  if (![host, SMTP_PORT, user, pass, from].some(Boolean)) return null
  const port = Number(SMTP_PORT)
  if (!host || !user || !pass || !from || ![465, 587].includes(port)) {
    throw new Error('invalid_smtp_config')
  }
  const transport = nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: true, auth: { user, pass },
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    connectionTimeout: 6000, greetingTimeout: 6000, socketTimeout: 10000,
    disableFileAccess: true, disableUrlAccess: true,
  })
  return transportResetMailer(transport, from, frontendOrigin)
}

export function transportResetMailer(transport, from, frontendOrigin) {
  return (to, token) => {
    const url = new URL('/restablecer', frontendOrigin)
    url.hash = token
    return transport.sendMail({
      from, to, subject: 'Restablece tu contraseña de SecureVault',
      text: 'Abre este enlace en los próximos 20 minutos para restablecer tu contraseña. Si no lo solicitaste, puedes ignorar este correo.\n\n' + url.href,
    })
  }
}
