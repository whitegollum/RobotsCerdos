import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { useClub } from '../lib/club'
import { Apartados } from './Apartados'
import { Cargando } from './ui'

const APARTADOS = [
  ['/torneo', 'Torneo', true],
  ['/torneo/nuevo', 'Nuevo'],
  ['/torneos', 'Finalizados'],
  ['/robots', 'Robots'],
  ['/liga', 'Liga'],
  ['/cartel', 'Cartel con QR'],
] as const

/** Marco de la gestión de un club, que se descarga aparte de lo público (WEB-10). */
export function MenuGestion() {
  const club = useClub()
  return (
    <>
      <Apartados nombre="Gestión" base={`/clubes/${club.id}/gestion`} apartados={APARTADOS} />
      <Suspense fallback={<Cargando />}>
        <Outlet context={club} />
      </Suspense>
    </>
  )
}
