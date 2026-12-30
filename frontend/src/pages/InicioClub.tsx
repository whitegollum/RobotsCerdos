import { Link } from 'react-router'
import { ResumenTorneo } from '../components/ListaTorneos'
import { Titulo } from '../components/Titulo'
import { TorneoDelClub } from '../components/TorneoDelClub'
import { Carga } from '../components/ui'
import { VistaTorneo } from '../components/VistaTorneo'
import { useClub } from '../lib/club'
import type { TorneoResumen } from '../lib/cuadro'
import { useApi } from '../lib/useApi'

/** El torneo en directo del club: es la pantalla del QR. */
export default function InicioClub() {
  return (
    <TorneoDelClub
      ver={(torneo) => <VistaTorneo torneo={torneo} />}
      sin={(aviso) => <SinDirecto aviso={aviso} />}
    />
  )
}

function SinDirecto({ aviso }: { aviso: string | undefined }) {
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
