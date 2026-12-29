import { X } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router'
import { rutaInterna, rutaParaEntrar } from '../lib/rutas'
import { useSesion } from '../lib/sesion'
import { Persona } from './Persona'

export function Marco() {
  const { terminada, haSalido, piarappUrl, olvidarAviso } = useSesion()
  const { pathname, search, hash } = useLocation()
  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <Link to="/" className="marca">
          <img src="/logo.webp" alt="" width="48" height="48" />
          <span>Robots Cerdos Voladores</span>
        </Link>
        <Persona />
      </header>
      {terminada && (
        <div className="aviso" role="alert">
          <p>Tu sesión ha terminado. Vuelve a entrar para seguir donde estabas.</p>
          <a className="boton" href={rutaParaEntrar(rutaInterna(pathname + search + hash))}>
            Volver a entrar
          </a>
        </div>
      )}
      {haSalido && (
        <div className="aviso" role="status">
          <p>
            Has salido. Tu sesión de PiarApp sigue abierta: si este móvil no es tuyo, sal también de{' '}
            <a href={piarappUrl}>PiarApp</a>.
          </p>
          <button
            type="button"
            className="boton-icono"
            aria-label="Cerrar aviso"
            onClick={olvidarAviso}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}
      <main id="contenido" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}
