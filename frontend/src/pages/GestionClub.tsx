import { Navigate } from 'react-router'
import { Carga } from '../components/ui'
import { useClub } from '../lib/club'
import type { Torneo } from '../lib/cuadro'
import { useApi } from '../lib/useApi'

/** Empieza donde toca: el cuadro, o un torneo nuevo si no hay ninguno (HU-3.5). */
export default function GestionClub() {
  const club = useClub()
  const enDirecto = useApi<Torneo | null>(`/clubes/${club.id}/torneos/en-directo`)
  return (
    <Carga recurso={enDirecto}>
      {(torneo) => <Navigate to={torneo ? 'torneo' : 'torneo/nuevo'} replace />}
    </Carga>
  )
}
