import { Link, Outlet } from 'react-router'

export function Marco() {
  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <Link to="/">
          <img src="/logo.webp" alt="" width="48" height="48" />
          <span>Robots Cerdos Voladores</span>
        </Link>
      </header>
      <main id="contenido" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}
