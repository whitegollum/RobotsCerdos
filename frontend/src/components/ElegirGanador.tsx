import { Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  campeonDe,
  combateEn,
  nombreDeRonda,
  participante,
  type Combate,
  type Participante,
  type Torneo,
} from '../lib/cuadro'
import { FotoRobot } from './FotoRobot'

/** Lo que se tarda en poder marcar el combate siguiente, para que una doble pulsación no lo haga. */
export const PAUSA_MS = 800

interface Props {
  torneo: Torneo
  alElegir: (combate: Combate, robot: Participante) => void
}

/** Qué combate se está enseñando. También cambia si una corrección cambia a sus rivales. */
const claveDe = (combate: Combate | undefined) =>
  combate
    ? [combate.ronda, combate.posicion, combate.rival_1_id, combate.rival_2_id].join('-')
    : 'ninguno'

/** Dos botones grandes, uno por rival del combate que toca (HU-6.3). */
export function ElegirGanador({ torneo, alElegir }: Props) {
  const siguiente = combateEn(torneo, torneo.siguiente)
  const [visto, setVisto] = useState(siguiente)
  const cambiando = claveDe(visto) !== claveDe(siguiente)

  // El siguiente aparece en el mismo sitio: sin esta pausa, quien pulse dos veces, o justo cuando
  // marca otra persona, daría por ganador a un robot que no ha mirado
  const clave = claveDe(siguiente)
  useEffect(() => {
    if (!cambiando) return
    const espera = setTimeout(() => {
      setVisto(siguiente)
    }, PAUSA_MS)
    return () => {
      clearTimeout(espera)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cada lectura trae otro objeto igual: no vuelve a contar
  }, [clave, cambiando])

  // Tal como ha quedado, con su ganador
  const mostrado = cambiando && visto ? combateEn(torneo, visto) : siguiente
  if (cambiando && (!mostrado || claveDe(mostrado) !== claveDe(visto))) {
    return (
      <div className="elige">
        <p className="espera tenue">El cuadro ha cambiado…</p>
      </div>
    )
  }
  if (!mostrado) {
    const campeon = campeonDe(torneo)
    return (
      <div className="elige">
        <div className="campeon gana">
          <span className="marca marca-directo">
            <Trophy aria-hidden="true" size="16" /> Campeón
          </span>
          <FotoRobot url={campeon?.foto_mini_url ?? null} dibujo={campeon?.dibujo ?? 0} />
          <span className="nombre">{campeon?.nombre}</span>
        </div>
      </div>
    )
  }
  return (
    <div className="elige" role="group" aria-label="Combate que toca">
      {[mostrado.rival_1_id, mostrado.rival_2_id].map((id, i) => {
        const robot = participante(torneo, id)
        if (!robot) return null
        const gana = cambiando && mostrado.ganador_id === id
        const pierde = cambiando && mostrado.ganador_id !== null && !gana
        return (
          <button
            // El mismo botón de un combate a otro: quien usa el teclado no pierde el sitio
            key={i}
            type="button"
            className={gana ? 'gana' : pierde ? 'pierde' : undefined}
            aria-disabled={cambiando}
            onClick={() => {
              if (!cambiando) alElegir(mostrado, robot)
            }}
          >
            {gana && (
              <span className="marca marca-directo">
                <Trophy aria-hidden="true" size="16" /> Gana
              </span>
            )}
            <FotoRobot url={robot.foto_mini_url} dibujo={robot.dibujo} />
            <span className="nombre" title={robot.nombre}>
              {robot.nombre}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export const queToca = (torneo: Torneo): string => {
  const siguiente = combateEn(torneo, torneo.siguiente)
  return siguiente
    ? `Toca al ganador, ${nombreDeRonda(torneo, siguiente).toLowerCase()}`
    : 'Ya no quedan combates'
}
