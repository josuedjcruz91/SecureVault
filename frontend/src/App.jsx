import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/Auth.jsx'
import Home from './pages/Home.jsx'
import AuthPage from './pages/AuthPage.jsx'
import Workspace, { Protected } from './routes/Workspace.jsx'
import { Dashboard, NoteEditorPage, Notes } from './pages/Notes.jsx'
import Profile from './pages/Profile.jsx'
import { Admin, AuditLog } from './pages/Admin.jsx'
import Brand from './components/Brand.jsx'

function StatusPage({ denied = false }) {
  return <div className="auth-shell"><header className="auth-top"><Link className="wordmark" to="/"><Brand /></Link></header>
    <main className="auth-main"><h1>{denied ? 'Acceso denegado' : 'Página no encontrada'}</h1>
      <p className="muted">{denied ? 'Tu cuenta no tiene permiso para acceder a esta área.' : 'Es posible que el enlace haya cambiado o que la página ya no esté disponible.'}</p>
      <Link className="button primary" to={denied ? '/app' : '/'}>{denied ? 'Volver a mi bóveda' : 'Volver al inicio'}</Link>
    </main></div>
}

export default function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/entrar" element={<AuthPage key="login" mode="login" />} />
    <Route path="/registro" element={<AuthPage key="register" mode="register" />} />
    <Route path="/recuperar" element={<AuthPage key="forgot" mode="forgot" />} />
    <Route path="/restablecer" element={<AuthPage key="reset" mode="reset" />} />
    <Route path="/acceso-denegado" element={<StatusPage denied />} />
    <Route element={<Protected />}>
      <Route path="/app" element={<Workspace />}>
        <Route index element={<Dashboard />} />
        <Route path="notas" element={<Notes />} />
        <Route path="notas/nueva" element={<NoteEditorPage key="new" />} />
        <Route path="notas/:id" element={<NoteEditorPage />} />
        <Route path="perfil" element={<Profile />} />
        <Route element={<Protected admin />}>
          <Route path="admin" element={<Admin />} />
          <Route path="admin/bitacora" element={<AuditLog />} />
        </Route>
      </Route>
    </Route>
    <Route path="*" element={<StatusPage />} />
  </Routes></AuthProvider></BrowserRouter>
}
