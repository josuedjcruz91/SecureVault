import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/Auth.jsx'
import Icon from './Icon.jsx'

export function Message({ children, kind = 'error' }) {
  if (!children) return null
  return <p className={'message ' + kind} role={kind === 'error' ? 'alert' : 'status'}>{children}</p>
}

export function Loading() {
  return <div className="loading" role="status"><span className="sr-only">Cargando…</span><div /><div /><div /></div>
}

export function Resource({ state, children }) {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const status = state.error?.status
  useEffect(() => {
    if (status === 401) {
      setUser(null)
      navigate('/entrar', { replace: true })
    } else if (status === 403) {
      navigate('/acceso-denegado', { replace: true })
    }
  }, [status, setUser, navigate])
  if (state.loading) return <Loading />
  if (state.error) return <div><Message>{state.error.message}</Message><button className="secondary" onClick={state.reload}>Reintentar</button></div>
  return state.data === undefined ? null : children(state.data)
}

export function Empty({ icon = 'note', title, text, action }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={25} /></span><h2>{title}</h2><p>{text}</p>{action}</div>
}

export function Pager({ page, more, setPage }) {
  if (page === 1 && !more) return null
  return <nav className="pager" aria-label="Paginación">
    <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
    <span>Página {page}</span>
    <button className="secondary" disabled={!more} onClick={() => setPage(page + 1)}>Siguiente</button>
  </nav>
}
