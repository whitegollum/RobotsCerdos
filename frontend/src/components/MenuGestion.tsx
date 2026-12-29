import { Suspense } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useClub } from '../lib/club'
import { Cargando } from './ui'

const APARTADOS = [
  ['torneo', 'Torneo'],
  ['torneo/nuevo', 'Nuevo'],
  ['torneos', 'Finalizados'],
  ['robots', 'Robots'],
] as const

/** Marco de la gestión de un club, que se descarga aparte de lo público (WEB-10). */
export function MenuGestion() {
  const club = useClub()
  return (
    <>
      <nav className="apartados" aria-label="Gestión">
        {APARTADOS.map(([ruta, texto]) => (
          <NavLink key={ruta} to={`/clubes/${club.id}/gestion/${ruta}`} end>
            {texto}
          </NavLink>
        ))}
      </nav>
      <Suspense fallback={<Cargando />}>
        <Outlet context={club} />
      </Suspense>
    </>
  )
}
