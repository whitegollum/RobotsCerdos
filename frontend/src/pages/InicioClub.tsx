import { useState } from 'react'
import { Link } from 'react-router'
import { EnVivo } from '../components/EnVivo'
import { ResumenTorneo } from '../components/ListaTorneos'
import { Titulo } from '../components/Titulo'
import { Carga } from '../components/ui'
import { VistaTorneo } from '../components/VistaTorneo'
import { useClub } from '../lib/club'
import type { Torneo, TorneoResumen } from '../lib/cuadro'
import { useDirecto } from '../lib/directo'
import { useApi } from '../lib/useApi'

/** El torneo en directo del club: es la pantalla del QR. */
export default function InicioClub() {
  const recurso = useDirecto(useClub().id)
  // El último que se vio en directo: si termina con la página abierta, se sigue viendo
  const [visto, setVisto] = useState<Torneo>()
  if (recurso.datos && recurso.datos !== visto) setVisto(recurso.datos)
  return (
    <EnVivo recurso={recurso}>
      {(torneo) =>
        torneo ? (
          <VistaTorneo torneo={torneo} />
        ) : visto ? (
          <Terminado visto={visto} />
        ) : (
          <SinDirecto />
        )
      }
    </EnVivo>
  )
}

function Terminado({ visto }: { visto: Torneo }) {
  const club = useClub()
  const recurso = useApi<Torneo>(`/clubes/${club.id}/torneos/${visto.id}`, { cadaMs: 30_000 })
  if (recurso.error?.estado === 404)
    return <SinDirecto aviso={`«${visto.nombre}» se ha borrado.`} />
  return <VistaTorneo torneo={recurso.datos ?? visto} />
}

function SinDirecto({ aviso }: { aviso?: string }) {
  const club = useClub()
  const ultimos = useApi<TorneoResumen[]>(`/clubes/${club.id}/torneos?limite=1`)
  return (
    <Carga recurso={ultimos}>
      {([ultimo]) => (
        <section className="apartado">
          {aviso && <p role="status">{aviso}</p>}
          <Titulo
            texto={ultimo ? 'Ahora no hay torneo' : 'Este club aún no ha publicado torneos'}
          />
          {ultimo && (
            <>
              <p className="tenue">
                Cuando empiece el próximo, aparecerá aquí solo. El último fue:
              </p>
              <div className="fila">
                <ResumenTorneo torneo={ultimo} />
              </div>
              <Link to="historico">Ver todos los torneos</Link>
            </>
          )}
        </section>
      )}
    </Carga>
  )
}
