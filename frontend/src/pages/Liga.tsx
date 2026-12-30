import { Titulo } from '../components/Titulo'
import { TorneoDelClub } from '../components/TorneoDelClub'
import { Carga } from '../components/ui'
import { VistaCuadro } from '../components/VistaTorneo'
import { useClub } from '../lib/club'
import type { Torneo, TorneoResumen } from '../lib/cuadro'
import { useApi } from '../lib/useApi'

/** El torneo entero: el que está en directo o, si no hay, el último (D-13). */
export default function Liga() {
  return (
    <TorneoDelClub
      ver={(torneo, recibido) => (
        <VistaCuadro torneo={torneo} recibido={recibido} titulo="Combates" />
      )}
      sin={(aviso) => <Ultimo aviso={aviso} />}
    />
  )
}

function Ultimo({ aviso }: { aviso: string | undefined }) {
  const club = useClub()
  const ultimos = useApi<TorneoResumen[]>(`/clubes/${club.id}/torneos?limite=1`)
  return (
    <>
      {aviso && (
        <p className="aviso" role="status">
          {aviso}
        </p>
      )}
      <Carga recurso={ultimos}>
        {([ultimo]) =>
          ultimo ? (
            <Finalizado id={ultimo.id} />
          ) : (
            <section className="tarjeta">
              <Titulo texto="Combates" />
              <p className="tenue">
                Este club aún no ha celebrado ningún torneo. Cuando empiece, verás aquí su cuadro.
              </p>
            </section>
          )
        }
      </Carga>
    </>
  )
}

function Finalizado({ id }: { id: number }) {
  const recurso = useApi<Torneo>(`/clubes/${useClub().id}/torneos/${id}`)
  return (
    <Carga recurso={recurso}>{(torneo) => <VistaCuadro torneo={torneo} titulo="Combates" />}</Carga>
  )
}
