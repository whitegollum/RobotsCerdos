import { Link, Outlet, useMatch, useParams } from 'react-router'
import { Apartados } from '../components/Apartados'
import { LogoClub } from '../components/LogoClub'
import { Carga } from '../components/ui'
import type { Club } from '../lib/club'
import { rolEnClub } from '../lib/permisos'
import { idDeRuta } from '../lib/rutas'
import { useSesion } from '../lib/sesion'
import { useApi } from '../lib/useApi'
import NoEncontrada from './NoEncontrada'

const APARTADOS = [
  ['', 'Torneo', true],
  ['/robots', 'Robots'],
  ['/liga', 'Liga'],
  ['/historico', 'Histórico'],
] as const

/** Marco de todo lo que cuelga de /clubes/:clubId. */
export default function ZonaClub() {
  const clubId = idDeRuta(useParams().clubId)
  return clubId === null ? <NoEncontrada que="este club" /> : <Zona clubId={clubId} />
}

function Zona({ clubId }: { clubId: number }) {
  const recurso = useApi<Club>(`/clubes/${clubId}`)
  if (recurso.error?.estado === 404) return <NoEncontrada que="este club" />
  return (
    <Carga recurso={recurso}>
      {(club) => (
        <>
          <Cabecera key={club.id} club={club} />
          <Outlet context={club} />
        </>
      )}
    </Carga>
  )
}

function Cabecera({ club }: { club: Club }) {
  const { usuario } = useSesion()
  const enGestion = useMatch('/clubes/:clubId/gestion/*') !== null
  const rol = rolEnClub(usuario, club.id)
  return (
    <>
      <div className="club">
        <LogoClub url={club.logo_url} />
        <Link to={`/clubes/${club.id}`}>{club.nombre}</Link>
        {rol === 'administrador' && !enGestion && (
          <Link className="boton" to={`/clubes/${club.id}/gestion`}>
            Gestionar
          </Link>
        )}
      </div>
      {usuario && rol === null && (
        <p className="nota">
          No perteneces a este club. Para gestionarlo, pide a un administrador que te invite desde
          PiarApp.
        </p>
      )}
      {!enGestion && <Apartados nombre="Club" base={`/clubes/${club.id}`} apartados={APARTADOS} />}
    </>
  )
}
