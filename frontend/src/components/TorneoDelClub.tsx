import { useState } from 'react'
import type { ReactNode } from 'react'
import { useClub } from '../lib/club'
import type { Torneo } from '../lib/cuadro'
import { useDirecto } from '../lib/directo'
import { useApi } from '../lib/useApi'
import { EnVivo } from './EnVivo'

interface Props {
  /** El que está en directo, o el que lo estaba y terminó con la página abierta. */
  ver: (torneo: Torneo, recibido?: number) => ReactNode
  /** Cuando no hay ninguno que seguir. */
  sin: (aviso?: string) => ReactNode
}

/** El torneo que sigue el público, que se actualiza solo. */
export function TorneoDelClub({ ver, sin }: Props) {
  const recurso = useDirecto(useClub().id)
  // El último que se vio en directo: si termina con la página abierta, se sigue viendo
  const [visto, setVisto] = useState<Torneo>()
  if (recurso.datos && recurso.datos !== visto) setVisto(recurso.datos)
  return (
    <EnVivo recurso={recurso}>
      {(torneo) =>
        torneo ? (
          ver(torneo, recurso.recibido)
        ) : visto ? (
          <Terminado visto={visto} ver={ver} sin={sin} />
        ) : (
          sin()
        )
      }
    </EnVivo>
  )
}

function Terminado({ visto, ver, sin }: Props & { visto: Torneo }) {
  const club = useClub()
  const recurso = useApi<Torneo>(`/clubes/${club.id}/torneos/${visto.id}`, { cadaMs: 30_000 })
  return recurso.error?.estado === 404
    ? sin(`«${visto.nombre}» se ha borrado.`)
    : ver(recurso.datos ?? visto, recurso.recibido)
}
