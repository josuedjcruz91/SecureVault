import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, Message, Pager, Resource } from '../components/Feedback.jsx'
import { useAuth } from '../context/Auth.jsx'
import { useResource } from '../hooks/useResource.js'
import { api } from '../services/api.js'
import { dateTime, eventNames } from './Profile.jsx'

export function Admin() {
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState(null)
  const [message, setMessage] = useState({})
  const [pending, setPending] = useState(false)
  const dialog = useRef(null)
  const { setUser, user } = useAuth()
  const state = useResource('/admin/users?page=' + page)

  async function changeRole() {
    dialog.current.close()
    setPending(true)
    setMessage({})
    const role = target.role === 'admin' ? 'user' : 'admin'
    try {
      await api('/admin/users/' + target.id + '/role', 'PATCH', { role })
      if (target.id === user.id) setUser({ ...user, role })
      setMessage({ text: 'Rol actualizado.' })
      state.reload()
    } catch (error) {
      if (error.status === 401) setUser(null)
      setMessage({ error: error.message })
    } finally { setPending(false) }
  }

  return <>
    <header className="workspace-title"><div><h1>Administración</h1><p>Consulta las cuentas y gestiona sus roles.</p></div><Link className="button secondary" to="/app/admin/bitacora">Ver bitácora</Link></header>
    <Message>{message.error}</Message><Message kind="success">{message.text}</Message>
    <Resource state={state}>{({ users, more }) => <>
      <div className="table-wrap content-panel"><table><caption>Usuarios</caption>
        <thead><tr><th scope="col">Nombre</th><th scope="col">Correo</th><th scope="col">Estado</th><th scope="col">Rol</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{users.map((account) => <tr key={account.id}>
          <th scope="row">{account.name}</th><td>{account.email}</td><td>{account.status === 'active' ? 'Activa' : 'Deshabilitada'}</td><td>{account.role === 'admin' ? 'Administrador' : 'Usuario'}</td>
          <td><button className="secondary" disabled={pending || account.status !== 'active'} onClick={() => { setTarget(account); dialog.current.showModal() }} aria-label={'Cambiar rol de ' + account.name}>Cambiar rol</button></td>
        </tr>)}</tbody>
      </table></div>
      <Pager page={page} more={more} setPage={setPage} />
    </>}</Resource>
    <dialog ref={dialog} aria-labelledby="role-title"><h2 id="role-title">¿Cambiar el rol?</h2>
      <p className="muted">{target?.name} pasará a tener el rol de {target?.role === 'admin' ? 'usuario' : 'administrador'}.</p>
      <div className="editor-actions"><form method="dialog"><button className="secondary" autoFocus>Cancelar</button></form>
        <button className="primary" onClick={changeRole}>Confirmar cambio</button></div>
    </dialog>
  </>
}

export function AuditLog() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('')
  const state = useResource('/admin/events?' + new URLSearchParams({ page, ...(filter && { type: filter }) }))
  return <>
    <header className="workspace-title"><div><h1>Bitácora de seguridad</h1><p>Consulta los eventos registrados en SecureVault.</p></div></header>
    <div className="toolbar"><div className="sort"><label htmlFor="event-select">Tipo de evento</label><select id="event-select" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}>
      <option value="">Todos</option>{Object.entries(eventNames).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
    </select></div></div>
    <Resource state={state}>{({ events, more }) => <>
      <div className="table-wrap content-panel">{events.length ? <table><caption>Eventos de seguridad</caption>
        <thead><tr><th scope="col">Evento</th><th scope="col">Fecha</th><th scope="col">Cuenta</th><th scope="col">Cuenta afectada</th></tr></thead>
        <tbody>{events.map((event) => <tr key={event.id}><th scope="row">{eventNames[event.event_type]}</th>
          <td><time dateTime={event.occurred_at}>{dateTime.format(new Date(event.occurred_at))}</time></td><td>{event.actor || '—'}</td><td>{event.subject || '—'}</td></tr>)}</tbody>
      </table> : <Empty icon="activity" title="Sin eventos" text="No hay eventos que coincidan con el filtro." />}</div>
      <Pager page={page} more={more} setPage={setPage} />
    </>}</Resource>
  </>
}
