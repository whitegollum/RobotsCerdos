import { Trophy } from 'lucide-react'
import {
  mismoSitio,
  participante,
  rondasDe,
  type Combate,
  type Participante,
  type Torneo,
} from '../lib/cuadro'
import { FotoRobot } from './FotoRobot'

type AlElegir = (combate: Combate, robot: Participante) => void

interface Props {
  torneo: Torneo
  /** Sin esto, el cuadro solo se mira. */
  alElegir?: AlElegir | undefined
}

export const idDeCombate = ({ ronda, posicion }: Pick<Combate, 'ronda' | 'posicion'>) =>
  `combate-${ronda}-${posicion}`

/** Las rondas, una debajo de otra o, en pantalla grande, en columnas. */
export function Cuadro({ torneo, alElegir }: Props) {
  return (
    <div className="cuadro">
      {rondasDe(torneo).map(({ nombre, combates }) => (
        <section key={nombre} className="ronda">
          <h2>{nombre}</h2>
          <ul className="combates">
            {combates.map((combate) => (
              <li
                key={combate.posicion}
                id={idDeCombate(combate)}
                className={mismoSitio(combate, torneo.siguiente) ? 'combate siguiente' : 'combate'}
                tabIndex={-1}
              >
                <EnCombate torneo={torneo} combate={combate} alElegir={alElegir} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function EnCombate({ torneo, combate, alElegir }: Props & { combate: Combate }) {
  const rivales = [combate.rival_1_id, combate.rival_2_id].map((id) => participante(torneo, id))
  const [primero] = rivales
  if (combate.es_pase && primero) {
    return (
      <>
        <Rival robot={primero} />
        <p className="tenue">Pasa de ronda sin combatir</p>
      </>
    )
  }
  const completo = rivales.every((r) => r !== undefined)
  return (
    <>
      {mismoSitio(combate, torneo.siguiente) && <p className="etiqueta">Siguiente combate</p>}
      {rivales.map((robot, i) => (
        <Rival
          key={i}
          robot={robot}
          gana={robot !== undefined && robot.id === combate.ganador_id}
          alElegir={
            completo && robot && alElegir
              ? () => {
                  alElegir(combate, robot)
                }
              : undefined
          }
        />
      ))}
    </>
  )
}

interface PropsRival {
  robot: Participante | undefined
  gana?: boolean
  alElegir?: (() => void) | undefined
}

function Rival({ robot, gana = false, alElegir }: PropsRival) {
  if (!robot) return <div className="rival tenue">Por decidir</div>
  const contenido = (
    <>
      <FotoRobot url={robot.foto_mini_url} />
      <span className="nombre" title={robot.nombre}>
        {robot.nombre}
      </span>
      {gana && (
        <span className="ganador">
          <Trophy aria-hidden="true" /> <span className="solo-lectores">Ganador</span>
        </span>
      )}
    </>
  )
  const clase = gana ? 'rival gana' : 'rival'
  if (!alElegir) return <div className={clase}>{contenido}</div>
  return (
    <button type="button" className={clase} aria-pressed={gana} onClick={alElegir}>
      {contenido}
    </button>
  )
}
