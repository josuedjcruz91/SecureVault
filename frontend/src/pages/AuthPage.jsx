import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import Icon from '../components/Icon.jsx'
import { Message } from '../components/Feedback.jsx'
import { useAuth } from '../context/Auth.jsx'
import { api } from '../services/api.js'

const copy = {
  login: ['Iniciar sesión', 'Accede a tus notas y a tu perfil.', 'Entrar'],
  register: ['Crea tu cuenta', 'Configura tu espacio privado en SecureVault.', 'Crear cuenta'],
  forgot: ['Recuperar contraseña', 'Indica el correo de tu cuenta para solicitar un enlace.', 'Enviar enlace'],
  reset: ['Restablecer contraseña', 'Elige una contraseña nueva para tu cuenta.', 'Guardar contraseña'],
}

export function PasswordField({ name = 'password', label = 'Contraseña', fieldName = name, fresh = false }) {
  const [visible, setVisible] = useState(false)
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    <div className="password-field">
      <input id={name} name={fieldName} type={visible ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'}
        required minLength={fresh ? 15 : undefined} maxLength={128} />
      <button type="button" className="password-toggle" aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLocaleLowerCase('es')}
        onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Mostrar'}</button>
    </div>
  </div>
}

export default function AuthPage({ mode }) {
  const { user, setUser, signIn } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [title, subtitle, label] = copy[mode]
  const [resetToken] = useState(() => mode === 'reset' ? window.location.hash.slice(1) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const newPassword = ['register', 'reset'].includes(mode)
  useEffect(() => {
    if (mode === 'reset' && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [mode])

  if (user && ['login', 'register'].includes(mode)) return <Navigate to="/app" replace />

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setMessage('')
    if (newPassword && values.password !== values.confirmation) {
      setError('Las contraseñas deben coincidir.')
      return
    }
    delete values.confirmation
    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(values)
        navigate('/app', { replace: true })
      } else if (mode === 'register') {
        const data = await api('/auth/register', 'POST', values)
        navigate('/entrar', { state: { message: data.message }, replace: true })
      } else if (mode === 'forgot') {
        const data = await api('/auth/forgot', 'POST', values)
        setMessage(data.message)
      } else {
        const data = await api('/auth/reset', 'POST', { ...values, token: resetToken })
        setUser(null)
        navigate('/entrar', { state: { message: data.message }, replace: true })
      }
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }

  const broken = mode === 'reset' && !/^[A-Za-z0-9_-]{43}$/.test(resetToken)
  return (
    <div className="auth-shell">
      <header className="auth-top"><Link className="wordmark" to="/"><Brand /></Link></header>
      <main className="auth-main">
        <Link to={mode === 'login' ? '/' : '/entrar'} className="back-link"><Icon name="back" size={17} /> {mode === 'login' ? 'Volver al inicio' : 'Volver a iniciar sesión'}</Link>
        <h1>{title}</h1><p className="muted">{subtitle}</p>
        <Message>{error}</Message><Message kind="success">{message || location.state?.message}</Message>
        {broken ? <><Message>El enlace no es válido. Solicita uno nuevo.</Message><Link className="button primary" to="/recuperar">Solicitar enlace</Link></> :
          <form className="form" onSubmit={submit} aria-busy={busy}>
            {mode === 'register' && <div className="field"><label htmlFor="name">Nombre</label><input id="name" name="name" autoComplete="name" required maxLength={100} /></div>}
            {mode !== 'reset' && <div className="field"><label htmlFor="email">Correo electrónico</label><input id="email" name="email" type="email" autoComplete={mode === 'forgot' ? 'email' : 'username'} spellCheck={false} required maxLength={254} /></div>}
            {mode !== 'forgot' && <PasswordField fresh={newPassword} />}
            {newPassword && <><p className="field-hint">Usa al menos 15 caracteres.</p><PasswordField label="Confirma la contraseña" name="confirmation" fresh /></>}
            {mode === 'login' && <Link className="text-link" to="/recuperar">¿Olvidaste tu contraseña?</Link>}
            <button className="primary" disabled={busy}>{busy ? 'Procesando…' : label}</button>
          </form>}
        {mode === 'login' && <p className="auth-alternative">¿Aún no tienes cuenta? <Link to="/registro">Regístrate</Link></p>}
      </main>
    </div>
  )
}
