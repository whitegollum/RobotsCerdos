import { Navigate, useParams } from 'react-router'
import { Carga } from '../components/ui'
import { VistaCuadro } from '../components/VistaTorneo'
import { useClub } from '../lib/club'
import { enCurso, type Torneo } from '../lib/cuadro'
import { idDeRuta } from '../lib/rutas'
import { useApi } from '../lib/useApi'
import NoEncontrada from './NoEncontrada'

export default function TorneoFinalizado() {
  const id = idDeRuta(useParams().torneoId)
  return id === null ? <NoEsta /> : <Finalizado key={id} id={id} />
}

function Finalizado({ id }: { id: number }) {
  const club = useClub()
  const recurso = useApi<Torneo>(`/clubes/${club.id}/torneos/${id}`)
  if (recurso.error?.estado === 404) return <NoEsta />
  return (
    <Carga recurso={recurso}>
      {(torneo) =>
        // Aquí no se actualizaría solo
        enCurso(torneo) ? (
          <Navigate to={`/clubes/${club.id}`} replace />
        ) : (
          <VistaCuadro torneo={torneo} />
        )
      }
    </Carga>
  )
}

function NoEsta() {
  const club = useClub()
  return (
    <NoEncontrada
      que="este torneo"
      volver={{ a: `/clubes/${club.id}/historico`, texto: 'Ver el histórico' }}
    />
  )
}
