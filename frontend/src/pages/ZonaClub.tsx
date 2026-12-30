import { Outlet, useParams } from 'react-router'
import { Marco } from '../components/Marco'
import { Menu } from '../components/Menu'
import { Carga } from '../components/ui'
import type { Club } from '../lib/club'
import { rolEnClub } from '../lib/permisos'
import { idDeRuta } from '../lib/rutas'
import { useSesion } from '../lib/sesion'
import { useApi } from '../lib/useApi'
import NoEncontrada from './NoEncontrada'

/** Marco de todo lo que cuelga de /clubes/:clubId. */
export default function ZonaClub() {
  const clubId = idDeRuta(useParams().clubId)
  if (clubId !== null) return <Zona clubId={clubId} />
  return (
    <Marco>
      <NoEncontrada que="este club" />
    </Marco>
  )
}

function Zona({ clubId }: { clubId: number }) {
  const recurso = useApi<Club>(`/clubes/${clubId}`)
  const { usuario } = useSesion()
  const club = recurso.datos
  return (
    <Marco club={club} menu={club && <Menu club={club} />}>
      {recurso.error?.estado === 404 ? (
        <NoEncontrada que="este club" />
      ) : (
        <Carga recurso={recurso}>
          {(club) => (
            <>
              {usuario && rolEnClub(usuario, club.id) === null && (
                <p className="aviso">
                  No perteneces a este club. Para gestionarlo, pide a un administrador que te invite
                  desde PiarApp.
                </p>
              )}
              {/* Con otro club se empieza de nuevo */}
              <Outlet key={club.id} context={club} />
            </>
          )}
        </Carga>
      )}
    </Marco>
  )
}
