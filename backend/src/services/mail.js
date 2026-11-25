import nodemailer from 'nodemailer'

export function createResetMailer(env, frontendOrigin) {
  if (env.BREVO_API_KEY || env.BREVO_FROM) {
    return createBrevoMailer(env, frontendOrigin)
  }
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

function resetMessage(frontendOrigin, token) {
  const url = new URL('/restablecer', frontendOrigin)
  url.hash = token
  return {
    subject: 'Restablece tu contraseña de SecureVault',
    text: 'Abre este enlace en los próximos 20 minutos para restablecer tu contraseña. Si no lo solicitaste, puedes ignorar este correo.\n\n' + url.href,
  }
}

export function transportResetMailer(transport, from, frontendOrigin) {
  return (to, token) => transport.sendMail({ from, to, ...resetMessage(frontendOrigin, token) })
}

function createBrevoMailer({ BREVO_API_KEY: key, BREVO_FROM: from }, frontendOrigin) {
  if (!key?.trim() || !from?.trim()) throw new Error('invalid_brevo_config')

  return async (email, token) => {
    const { subject, text } = resetMessage(frontendOrigin, token)
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': key },
      body: JSON.stringify({
        sender: { name: 'SecureVault', email: from },
        to: [{ email }],
        subject,
        textContent: text,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })
    await response.body?.cancel()
    if (!response.ok) throw new Error('reset_delivery_failed')
  }
}
