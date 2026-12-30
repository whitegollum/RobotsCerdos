import type { components } from '../lib/api-tipos'
import { useClub } from '../lib/club'
import type { Robot } from '../lib/robots'
import { useApi } from '../lib/useApi'
import { Dialogo } from './Dialogo'
import { FotoRobot } from './FotoRobot'
import { Carga } from './ui'

type Marcador = components['schemas']['MarcadorResponse']

/** La ficha de un robot para cualquiera: su foto y lo que ha hecho en el club (HU-6.4). */
export function MarcadorRobot({ robot, alCerrar }: { robot: Robot; alCerrar: () => void }) {
  const club = useClub()
  const recurso = useApi<Marcador>(`/clubes/${club.id}/robots/${robot.id}/marcador`)
  return (
    <Dialogo titulo={robot.nombre} alCerrar={alCerrar}>
      <div className="ficha-foto">
        <FotoRobot url={robot.foto_url} dibujo={robot.id} />
      </div>
      <Carga recurso={recurso}>
        {({ victorias, derrotas, titulos }) =>
          victorias + derrotas === 0 ? (
            <p className="tenue">Todavía no ha disputado ningún combate.</p>
          ) : (
            <dl className="marcador">
              {[
                [victorias === 1 ? 'Victoria' : 'Victorias', victorias],
                [derrotas === 1 ? 'Derrota' : 'Derrotas', derrotas],
                [titulos === 1 ? 'Título' : 'Títulos', titulos],
              ].map(([que, cuantas]) => (
                <div key={que}>
                  <dt>{que}</dt>
                  <dd>{cuantas}</dd>
                </div>
              ))}
            </dl>
          )
        }
      </Carga>
    </Dialogo>
  )
}
