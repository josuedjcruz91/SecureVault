import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Message, Resource } from '../components/Feedback.jsx'
import { useAuth } from '../context/Auth.jsx'
import { useResource } from '../hooks/useResource.js'
import { api } from '../services/api.js'
import { PasswordField } from './AuthPage.jsx'

export const eventNames = {
  account_registered: 'Cuenta creada', login_success: 'Inicio de sesión',
  login_failure: 'Intento fallido', logout: 'Cierre de sesión', access_denied: 'Acceso denegado',
  role_changed: 'Cambio de rol', reset_requested: 'Recuperación solicitada',
  password_reset: 'Contraseña restablecida', password_changed: 'Contraseña actualizada', login_alert: 'Alerta de inicio de sesión',
}
export const dateTime = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' })

export default function Profile() {
  const state = useResource('/profile')
  return <>
    <header className="workspace-title"><div><h1>Perfil y seguridad</h1><p>Administra tus datos de cuenta y tu contraseña.</p></div></header>
    <Resource state={state}>{(data) => <ProfileForms data={data} />}</Resource>
  </>
}

function ProfileForms({ data }) {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [masked, setMasked] = useState(data.phone)
  const [feedback, setFeedback] = useState({ busy: false })
  const [passwordFeedback, setPasswordFeedback] = useState({ busy: false })
  async function profile(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const input = editing ? { ...fields, phone: fields.phone.trim() || null } : fields
    setFeedback({ busy: true })
    try {
      const result = await api('/profile', 'PATCH', input)
      setUser(result.user)
      if (editing) setMasked(result.phone)
      setEditing(false)
      setFeedback({ busy: false, message: 'Perfil actualizado.' })
    } catch (error) {
      if (error.status === 401) setUser(null)
      setFeedback({ busy: false, error: error.message })
    }
  }
  async function password(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (values.password !== values.confirmation) {
      setPasswordFeedback({ error: 'Las contraseñas deben coincidir.' })
      return
    }
    delete values.confirmation
    setPasswordFeedback({ busy: true })
    try {
      const data = await api('/profile/password', 'POST', values)
      setUser(null)
      navigate('/entrar', { state: { message: data.message }, replace: true })
    } catch (error) {
      if (error.status === 401) setUser(null)
      setPasswordFeedback({ busy: false, error: error.message })
    }
  }
  return <div className="profile-layout">
    <section className="content-panel panel-body"><h2>Datos personales</h2>
      <Message>{feedback.error}</Message><Message kind="success">{feedback.message}</Message>
      <form className="form" onSubmit={profile} aria-busy={feedback.busy}>
        <div className="field"><label htmlFor="profile-name">Nombre</label><input id="profile-name" name="name" required maxLength={100} autoComplete="name" defaultValue={data.user.name} /></div>
        <div className="field"><label htmlFor="profile-email">Correo electrónico</label><input id="profile-email" type="email" value={data.user.email} readOnly /></div>
        {editing ? <>
          <div className="field"><label htmlFor="phone">Nuevo teléfono</label><input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={25} aria-describedby="phone-hint" />
            <p className="field-hint" id="phone-hint">Deja el campo vacío para eliminar el teléfono guardado.</p></div>
          <PasswordField name="currentPassword" label="Contraseña actual" />
          <button type="button" className="secondary" onClick={() => setEditing(false)}>Cancelar cambio de teléfono</button>
        </> : <div className="phone-summary"><div><strong>Teléfono</strong><p className="muted">{masked || 'Sin teléfono guardado'}</p></div>
          <button type="button" className="secondary" onClick={() => setEditing(true)}>{masked ? 'Cambiar' : 'Añadir'}</button></div>}
        <button className="primary" disabled={feedback.busy}>{feedback.busy ? 'Guardando…' : 'Guardar cambios'}</button>
      </form>
    </section>
    <section className="content-panel panel-body"><h2>Cambiar contraseña</h2><p className="muted">Al actualizarla se cerrarán tus sesiones activas.</p>
      <Message>{passwordFeedback.error}</Message>
      <form className="form" onSubmit={password} aria-busy={passwordFeedback.busy}>
        <PasswordField name="profile-current" label="Contraseña actual" fieldName="currentPassword" />
        <PasswordField name="profile-new" label="Nueva contraseña" fieldName="password" fresh />
        <PasswordField name="profile-confirm" label="Confirma la contraseña" fieldName="confirmation" fresh />
        <button className="primary" disabled={passwordFeedback.busy}>{passwordFeedback.busy ? 'Guardando…' : 'Actualizar contraseña'}</button>
      </form>
    </section>
    <section className="content-panel panel-body profile-activity"><h2>Actividad reciente</h2><ul className="event-list">
      {data.activity.map((item, index) => <li key={item.occurred_at + item.event_type + index}><span>{eventNames[item.event_type]}</span><time dateTime={item.occurred_at}>{dateTime.format(new Date(item.occurred_at))}</time></li>)}
    </ul></section>
  </div>
}
