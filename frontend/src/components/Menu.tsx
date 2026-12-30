import { Bot, Gavel, History, Network, Trophy } from 'lucide-react'
import { NavLink } from 'react-router'
import type { Club } from '../lib/club'
import { rolEnClub } from '../lib/permisos'
import { useSesion } from '../lib/sesion'

const APARTADOS = [
  { ruta: '', texto: 'Torneo', Icono: Trophy },
  { ruta: '/liga', texto: 'Combates', Icono: Network },
  { ruta: '/robots', texto: 'Robots', Icono: Bot },
  { ruta: '/historico', texto: 'Histórico', Icono: History },
]
const DIRIGIR = { ruta: '/gestion', texto: 'Dirigir', Icono: Gavel }

/** El único menú de la zona de un club (RF-605). Abajo en el móvil y a la izquierda en el monitor. */
export function Menu({ club }: { club: Club }) {
  const { usuario } = useSesion()
  const dirige = rolEnClub(usuario, club.id) === 'administrador'
  return (
    <nav className="navegacion" aria-label="Club">
      <span className="navegacion-marca" aria-hidden="true">
        Robots Cerdos
      </span>
      {[...APARTADOS, ...(dirige ? [DIRIGIR] : [])].map(({ ruta, texto, Icono }) => (
        <NavLink key={ruta} to={`/clubes/${club.id}${ruta}`} end={ruta === ''}>
          <Icono aria-hidden="true" />
          {texto}
        </NavLink>
      ))}
    </nav>
  )
}
