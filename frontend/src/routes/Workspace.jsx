import { useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { Loading, Message } from '../components/Feedback.jsx'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/Auth.jsx'

const personal = [
  { path: '/app', label: 'Resumen', icon: 'grid', end: true },
  { path: '/app/notas', label: 'Mis notas', icon: 'note' },
  { path: '/app/perfil', label: 'Perfil y seguridad', icon: 'user' },
]
const management = [
  { path: '/app/admin', label: 'Administración', icon: 'shield', end: true },
  { path: '/app/admin/bitacora', label: 'Bitácora', icon: 'activity' },
]

export function Protected({ admin = false }) {
  const auth = useAuth()
  if (auth.loading) return <main className="route-status"><Loading /></main>
  if (auth.error) return <main className="route-status"><h1>No pudimos verificar tu sesión</h1><Message>{auth.error}</Message><button className="primary" onClick={auth.refresh}>Reintentar</button> <Link to="/">Volver al inicio</Link></main>
  if (!auth.user) return <Navigate to="/entrar" replace />
  if (admin && auth.user.role !== 'admin') return <Navigate to="/acceso-denegado" replace />
  return <Outlet />
}

export default function Workspace() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState({ pending: false, error: '' })

  async function exit() {
    setStatus({ pending: true, error: '' })
    try {
      await signOut()
      navigate('/entrar', { replace: true })
    } catch (error) {
      setStatus({ pending: false, error: error.message })
    }
  }

  return <div className="workspace">
    <a className="skip-link" href="#workspace-content">Saltar al contenido</a>
    <aside className="sidebar">
      <header className="sidebar-top">
        <Link to="/app" className="wordmark"><Brand /></Link>
        <button className="menu-toggle secondary" type="button" onClick={() => setOpen(!open)}
          aria-expanded={open} aria-controls="workspace-menu"><Icon name="menu" size={17} /> Menú</button>
      </header>
      <div id="workspace-menu" className={open ? 'workspace-menu is-open' : 'workspace-menu'}>
        <nav aria-label="Mi bóveda">
          <p className="nav-label">Mi bóveda</p>
          {personal.map(({ path, label, icon, end }) => <NavLink end={end} key={path} to={path} onClick={() => setOpen(false)}><Icon name={icon} />{label}</NavLink>)}
          {user.role === 'admin' && <><p className="nav-label management-label">Administración</p>
            {management.map(({ path, label, icon, end }) => <NavLink end={end} key={path} to={path} onClick={() => setOpen(false)}><Icon name={icon} />{label}</NavLink>)}</>}
        </nav>
        <div className="account-block">
          <div className="avatar" aria-hidden="true">{Array.from(user.name)[0]?.toUpperCase()}</div>
          <div className="account-name"><strong>{user.name}</strong><small>{user.role === 'admin' ? 'Administrador' : 'Cuenta personal'}</small></div>
        </div>
        <button className="sign-out" type="button" disabled={status.pending} onClick={exit}><Icon name="out" size={18} />{status.pending ? 'Cerrando…' : 'Cerrar sesión'}</button>
        <Message>{status.error}</Message>
      </div>
    </aside>
    <main id="workspace-content" className="workspace-main" tabIndex={-1}><Outlet /></main>
  </div>
}
