import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/Auth.jsx'

export default function Home() {
  const { user } = useAuth()
  return (
    <div className="landing shell">
      <header className="top">
        <Link to="/" className="wordmark" aria-label="SecureVault, inicio"><Brand /></Link>
        <nav className="landing-nav" aria-label="Principal">
          {user ? <Link className="button primary" to="/app">Abrir mi bóveda <Icon name="arrow" size={16} /></Link>
            : <><Link className="text-link" to="/entrar">Iniciar sesión</Link><Link className="button primary" to="/registro">Crear cuenta <Icon name="arrow" size={16} /></Link></>}
        </nav>
      </header>
      <main>
        <section className="hero">
          <div className="intro">
            <p className="eyebrow"><Icon name="lock" size={16} /> Tu bóveda personal</p>
            <h1>Un lugar para lo que solo tú debes ver.</h1>
            <p className="summary">Guarda notas e información personal en un espacio privado, organizado y fácil de consultar.</p>
            <Link className="button primary hero-action" to={user ? '/app' : '/registro'}>
              {user ? 'Abrir mi bóveda' : 'Crear mi cuenta'} <Icon name="arrow" size={18} />
            </Link>
          </div>
          <div className="vault-panel" aria-hidden="true">
            <div className="vault">
              <div className="vault-door"><div className="vault-center"><span className="lock" /></div></div>
            </div>
          </div>
        </section>
        <section className="landing-features" aria-label="Funciones de SecureVault">
          <div><Icon name="note" /><h2>Notas privadas</h2><p>Escribe, organiza y encuentra tus notas personales.</p></div>
          <div><Icon name="lock" /><h2>Cifrado al guardar</h2><p>Tus notas y tu teléfono se guardan cifrados.</p></div>
          <div><Icon name="shield" /><h2>Control de acceso</h2><p>Tu sesión protege el acceso a tu espacio personal.</p></div>
        </section>
      </main>
      <footer className="bottom">SecureVault</footer>
    </div>
  )
}
