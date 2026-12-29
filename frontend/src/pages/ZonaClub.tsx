import { useState } from 'react'
import { Link, Outlet, useMatch, useParams } from 'react-router'
import { Carga } from '../components/ui'
import type { Club } from '../lib/club'
import { rolEnClub } from '../lib/permisos'
import { idDeClub } from '../lib/rutas'
import { useSesion } from '../lib/sesion'
import { useApi } from '../lib/useApi'
import NoEncontrada from './NoEncontrada'

/** Marco de todo lo que cuelga de /clubes/:clubId. */
export default function ZonaClub() {
  const clubId = idDeClub(useParams().clubId)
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
  const [sinLogo, setSinLogo] = useState(false)
  const rol = rolEnClub(usuario, club.id)
  return (
    <>
      <div className="club">
        <img
          src={sinLogo || !club.logo_url ? '/logo.webp' : club.logo_url}
          alt=""
          width="56"
          height="56"
          onError={() => {
            setSinLogo(true)
          }}
        />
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
    </>
  )
}
