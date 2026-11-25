import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Empty, Message, Pager, Resource } from '../components/Feedback.jsx'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/Auth.jsx'
import { useResource } from '../hooks/useResource.js'
import { api } from '../services/api.js'

const shortDate = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' })
const newNote = <Link className="button primary" to="/app/notas/nueva"><Icon name="plus" size={18} /> Nueva nota</Link>

function NoteList({ notes }) {
  return <ul className="note-list">
    {notes.map((note) => <li key={note.id}>
      <Link to={'/app/notas/' + note.id} className="note-row">
        <span className="note-icon"><Icon name="note" /></span>
        <span className="note-content"><strong>{note.title}</strong><span>{note.excerpt || 'Sin contenido'}</span></span>
        <time dateTime={note.updated_at}>{shortDate.format(new Date(note.updated_at))}</time><Icon name="arrow" size={17} />
      </Link>
    </li>)}
  </ul>
}

export function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const state = useResource('/notes')
  return <><header className="workspace-title"><div><h1>Hola, {user.name}</h1><p>Organiza y consulta tus notas privadas.</p></div>{newNote}</header>
    <div className="toolbar"><form className="search" role="search" onSubmit={(event) => {
      event.preventDefault()
      navigate('/app/notas?' + new URLSearchParams({ q: new FormData(event.currentTarget).get('q').trim() }))
    }}>
      <Icon name="search" size={19} /><label className="sr-only" htmlFor="dashboard-search">Buscar en la bóveda</label>
      <input type="search" name="q" id="dashboard-search" placeholder="Buscar en tus notas…" maxLength={100} />
      <button className="secondary">Buscar</button>
    </form></div>
    <Resource state={state}>{({ notes, total }) => <>
      <div className="summary-grid">
        <section className="summary-card"><span className="note-icon"><Icon name="note" /></span><div><h2>Mis notas</h2><p className="metric">{total} <span>de 200</span></p></div><Link to="/app/notas" aria-label="Ver todas las notas"><Icon name="arrow" /></Link></section>
        <section className="summary-card"><span className="note-icon"><Icon name="shield" /></span><div><h2>Estado de mi cuenta</h2><p>{user.status === 'active' ? 'Activa' : 'Deshabilitada'}</p></div><Link to="/app/perfil" aria-label="Ver perfil y seguridad"><Icon name="arrow" /></Link></section>
      </div>
      <section className="content-panel"><div className="panel-heading"><h2>Notas recientes</h2><Link to="/app/notas" className="text-link">Ver todas <Icon name="arrow" size={15} /></Link></div>
        {notes.length ? <NoteList notes={notes.slice(0, 5)} /> : <Empty title="Tu bóveda está lista" text="Crea tu primera nota para empezar." action={newNote} />}
      </section>
    </>}</Resource>
  </>
}

export function Notes() {
  const { state: navigationState } = useLocation()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const term = params.get('q') ?? ''
  const order = params.get('order') === 'oldest' ? 'oldest' : 'recent'
  const state = useResource('/notes?' + new URLSearchParams({ page, q: term, order }))
  function search(event) {
    event.preventDefault()
    setParams({ q: new FormData(event.currentTarget).get('q').trim(), order, page: 1 })
  }
  return <>
    <header className="workspace-title"><div><h1>Mis notas</h1><p>Encuentra lo que guardaste en tu bóveda.</p></div>{newNote}</header>
    <Message kind="success">{navigationState?.message}</Message>
    <div className="toolbar">
      <form className="search" onSubmit={search} role="search" key={term}>
        <Icon name="search" size={19} /><label className="sr-only" htmlFor="note-search">Buscar notas</label>
        <input name="q" id="note-search" type="search" placeholder="Buscar en tus notas…" defaultValue={term} maxLength={100} enterKeyHint="search" />
        <button className="secondary">Buscar</button>
      </form>
      <div className="sort"><label htmlFor="note-order">Orden</label><select id="note-order" value={order} onChange={(event) => setParams({ q: term, order: event.target.value, page: 1 })}>
        <option value="recent">Más recientes</option><option value="oldest">Más antiguas</option>
      </select></div>
    </div>
    <Resource state={state}>{({ notes, total }) => <>
      <section className="content-panel" aria-label="Resultados">
        <div className="panel-heading"><h2>{term ? 'Resultados' : 'Todas las notas'}</h2><span className="muted">{total} {total === 1 ? 'nota' : 'notas'}</span></div>
        {notes.length ? <NoteList notes={notes} /> : <Empty title={term ? 'No encontramos coincidencias' : 'Aquí vivirán tus notas'}
          text={term ? 'Prueba con otra palabra o revisa todas tus notas.' : 'Añade tu primera nota privada.'}
          action={term ? <button className="secondary" onClick={() => setParams({ order })}>Limpiar búsqueda</button> : newNote} />}
      </section>
      <Pager page={page} more={page * 20 < total} setPage={(value) => setParams({ q: term, order, page: value })} />
    </>}</Resource>
  </>
}

export function NoteEditorPage() {
  const { id } = useParams()
  const state = useResource(id ? '/notes/' + encodeURIComponent(id) : null)
  return <>
    <header className="workspace-title"><div><Link className="back-link" to="/app/notas"><Icon name="back" size={16} /> Mis notas</Link><h1>{id ? 'Editar nota' : 'Nueva nota'}</h1></div></header>
    {id ? <Resource state={state}>{({ note }) => <NoteEditor note={note} />}</Resource> : <NoteEditor />}
  </>
}

function NoteEditor({ note }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const dialog = useRef(null)
  async function save(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    await update(note ? 'PUT' : 'POST', data, note ? 'Nota actualizada.' : 'Nota creada.')
  }
  async function update(method, data, message) {
    setBusy(true)
    setError('')
    try {
      await api(note ? '/notes/' + note.id : '/notes', method, data)
      navigate('/app/notas', { state: { message }, replace: true })
    } catch (error) {
      if (error.status === 401) setUser(null)
      else setError(error.message)
    } finally { setBusy(false) }
  }
  return <div className="content-panel editor">
    <Message>{error}</Message>
    <form className="form" onSubmit={save} aria-busy={busy}>
      <div className="field"><label htmlFor="title">Título</label><input id="title" name="title" defaultValue={note?.title} placeholder="Título de tu nota" maxLength={160} required /></div>
      <div className="field"><label htmlFor="body">Contenido</label><textarea id="body" name="body" defaultValue={note?.body} placeholder="Escribe tu nota…" maxLength={20000} rows={12} /></div>
      <div className="editor-actions"><Link className="button secondary" to="/app/notas">Cancelar</Link><button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar nota'}</button>
        {note && <button className="danger editor-delete" type="button" disabled={busy} onClick={() => dialog.current.showModal()}><Icon name="trash" size={17} /> Eliminar</button>}
      </div>
    </form>
    {note && <dialog ref={dialog} aria-labelledby="delete-title">
      <h2 id="delete-title">¿Eliminar esta nota?</h2><p className="muted">La nota se eliminará permanentemente.</p>
      <div className="editor-actions"><form method="dialog"><button className="secondary" autoFocus>Cancelar</button></form>
        <button className="danger" onClick={() => { dialog.current.close(); void update('DELETE', null, 'Nota eliminada.') }}>Eliminar nota</button>
      </div>
    </dialog>}
  </div>
}
