import { Suspense } from 'react'
import { Link, Outlet, useMatch } from 'react-router'
import { Cargando } from '../components/ui'
import { useClub } from '../lib/club'

/** Marco de la gestión de un club, que se descarga aparte de lo público (WEB-10). */
export default function Dirigir() {
  const club = useClub()
  const base = `/clubes/${club.id}/gestion`
  const enCurso = useMatch(`${base}/torneo`) !== null
  const preparando = useMatch(`${base}/preparar`) !== null
  return (
    <>
      <nav className="pestanas no-imprimir" aria-label="Dirigir">
        <Link to={`${base}/torneo`} aria-current={enCurso ? 'page' : undefined}>
          En curso
        </Link>
        {/* También cuando se está en algo que cuelga de ella */}
        <Link
          to={`${base}/preparar`}
          aria-current={preparando ? 'page' : enCurso ? undefined : 'true'}
        >
          Preparar
        </Link>
      </nav>
      <Suspense fallback={<Cargando />}>
        <Outlet context={club} />
      </Suspense>
    </>
  )
}
