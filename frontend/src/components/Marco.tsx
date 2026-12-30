import { X } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, NavigationType, Outlet, useLocation, useNavigationType } from 'react-router'
import { rutaInterna, rutaParaEntrar } from '../lib/rutas'
import { useSesion } from '../lib/sesion'
import { LogoClub } from './LogoClub'
import { Persona } from './Persona'

interface Props {
  /** De quién es la pantalla. Sin club, de la web. */
  club?: { id: number; nombre: string; logo_url: string | null } | undefined
  menu?: ReactNode
  children: ReactNode
}

/** Lo que rodea a todas las pantallas. */
export function Marco({ club, menu, children }: Props) {
  const { terminada, haSalido, piarappUrl, olvidarAviso } = useSesion()
  const { pathname, search, hash } = useLocation()
  const tipo = useNavigationType()

  // Al volver atrás, el navegador recupera el sitio donde se estaba
  useEffect(() => {
    if (tipo !== NavigationType.Pop) window.scrollTo(0, 0)
  }, [pathname, tipo])

  return (
    <div className="marco">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <Link to={club ? `/clubes/${club.id}` : '/'}>
          <LogoClub url={club?.logo_url ?? null} />
          <span>{club?.nombre ?? 'Robots Cerdos Voladores'}</span>
        </Link>
        <Persona />
      </header>
      {menu}
      <div>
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
              Has salido. Tu sesión de PiarApp sigue abierta: si este móvil no es tuyo, sal también
              de <a href={piarappUrl}>PiarApp</a>.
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
      </div>
      <main id="contenido" tabIndex={-1}>
        {children}
      </main>
      {club && (
        <footer className="pie">
          <Link to="/">Robots Cerdos Voladores</Link>
        </footer>
      )}
    </div>
  )
}

/** Para lo que no es de ningún club. */
export function MarcoGeneral() {
  return (
    <Marco>
      <Outlet />
    </Marco>
  )
}
