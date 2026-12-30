import { Trophy, X } from 'lucide-react'
import {
  enfrentamiento,
  mismoSitio,
  nombreDeRonda,
  participante,
  type Combate,
  type Participante,
  type Torneo,
} from '../lib/cuadro'
import { Dialogo } from './Dialogo'
import { FotoRobot } from './FotoRobot'

interface Props {
  torneo: Torneo
  combate: Combate
  /** Quien administra marca o corrige desde aquí (HU-7.4). */
  alElegir?: ((combate: Combate, robot: Participante) => void) | undefined
  alCerrar: () => void
}

/** Quiénes son y qué ha pasado, para cuando en el árbol no caben los nombres. */
export function FichaCombate({ torneo, combate, alElegir, alCerrar }: Props) {
  const { ganador_id, es_pase } = combate
  const ids = es_pase ? [combate.rival_1_id] : [combate.rival_1_id, combate.rival_2_id]
  const robots = ids.map((id) => participante(torneo, id))
  const marcable = alElegir && !es_pase && robots.every((r) => r !== undefined)
  const ganador = participante(torneo, ganador_id)
  return (
    <Dialogo titulo={nombreDeRonda(torneo, combate)} alCerrar={alCerrar}>
      <p className="tenue">
        {es_pase
          ? 'Pasa de ronda sin combatir'
          : ganador
            ? marcable
              ? `Ganó ${ganador.nombre}. Toca al otro para corregirlo.`
              : `Ganó ${ganador.nombre}`
            : marcable
              ? 'Toca al ganador'
              : mismoSitio(combate, torneo.siguiente)
                ? 'Es el siguiente combate'
                : robots.every((r) => r !== undefined)
                  ? 'Aún no se ha disputado'
                  : 'Aún no se sabe quiénes serán los rivales'}
      </p>
      <div
        className="elige"
        role="group"
        aria-label={es_pase ? undefined : enfrentamiento(torneo, combate)}
      >
        {robots.map((robot, i) => {
          const resultado =
            !robot || ganador_id === null || es_pase
              ? undefined
              : robot.id === ganador_id
                ? 'gana'
                : 'pierde'
          const contenido = (
            <>
              {resultado && (
                <span className={resultado === 'gana' ? 'marca marca-directo' : 'marca'}>
                  {resultado === 'gana' ? (
                    <>
                      <Trophy aria-hidden="true" size="16" /> Ganador
                    </>
                  ) : (
                    <>
                      <X aria-hidden="true" size="16" /> Eliminado
                    </>
                  )}
                </span>
              )}
              {robot ? (
                <FotoRobot url={robot.foto_mini_url} dibujo={robot.dibujo} />
              ) : (
                <span className="foto hueco" aria-hidden="true">
                  ?
                </span>
              )}
              <span className="nombre">{robot?.nombre ?? 'Por decidir'}</span>
            </>
          )
          const clase = [resultado, es_pase && 'solo'].filter(Boolean).join(' ')
          return marcable && robot ? (
            <button
              key={i}
              type="button"
              className={clase}
              aria-pressed={resultado === 'gana'}
              onClick={() => {
                alCerrar()
                alElegir(combate, robot)
              }}
            >
              {contenido}
            </button>
          ) : (
            <div key={i} className={clase}>
              {contenido}
            </div>
          )
        })}
      </div>
    </Dialogo>
  )
}
