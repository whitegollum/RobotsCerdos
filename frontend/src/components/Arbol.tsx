import { Trophy, X } from 'lucide-react'
import type { CSSProperties, Ref } from 'react'
import type { CombateColocado, Disposicion } from '../lib/arbol'
import {
  combateEn,
  enfrentamiento,
  mismoSitio,
  nombreDeRonda,
  participante,
  type Combate,
  type Participante,
  type Sitio,
  type Torneo,
} from '../lib/cuadro'
import { pendienteDe, type Escena } from '../lib/escena'
import { FotoRobot } from './FotoRobot'
import { Volador } from './Volador'

interface Props {
  ref?: Ref<HTMLDivElement>
  torneo: Torneo
  disposicion: Disposicion
  escena: Escena
  /** Al tocar un combate. */
  alAbrir: (sitio: Sitio) => void
}

export const idDeCombate = ({ ronda, posicion }: Sitio) => `combate-${ronda}-${posicion}`

/** El torneo tal como está, menos lo que una animación va a enseñar enseguida. */
export function Arbol({ ref, torneo, disposicion, escena, alAbrir }: Props) {
  const { rama, ancho, alto, combates, vias } = disposicion
  const rondas = Array.from({ length: rama.hasta - rama.desde + 1 }, (_, i) => rama.desde + i)
  const [enMarcha] = escena.cola
  return (
    <div ref={ref} className="arbol" style={{ width: ancho, height: alto }}>
      <svg viewBox={`0 0 ${ancho} ${alto}`} width={ancho} height={alto} aria-hidden="true">
        {vias.map((via) => (
          <path key={idDeCombate(via)} className="via" d={via.d} />
        ))}
        {vias.map((via) => {
          const pendiente = pendienteDe(escena, via)
          const ganado = (combateEn(torneo, via)?.ganador_id ?? null) !== null
          if (!ganado || pendiente === 'antes') return null
          return (
            <path
              // Otro elemento al acabar: el de la animación conserva lo que esta le puso
              key={`${idDeCombate(via)}${pendiente ?? ''}`}
              className="via luz"
              d={via.d}
              {...(pendiente && { pathLength: 1, 'data-camino': '' })}
            />
          )
        })}
      </svg>
      {rondas.map((ronda) => (
        <section key={ronda}>
          <h2 className="solo-lectores">{nombreDeRonda(torneo, { ronda, posicion: 0 })}</h2>
          <ul>
            {combates
              .filter((c) => c.ronda === ronda)
              .map((sitio) => {
                const combate = combateEn(torneo, sitio)
                return (
                  combate && (
                    <li key={sitio.posicion} id={idDeCombate(sitio)}>
                      <EnElArbol
                        torneo={torneo}
                        combate={combate}
                        sitio={sitio}
                        escena={escena}
                        alAbrir={alAbrir}
                      />
                    </li>
                  )
                )
              })}
          </ul>
        </section>
      ))}
      <Meta torneo={torneo} disposicion={disposicion} escena={escena} />
      {enMarcha && <Volador robot={participante(torneo, enMarcha.ganador_id)} />}
    </div>
  )
}

/** Lo que dice un lector de pantalla (RF-705). */
export function describir(torneo: Torneo, combate: Combate): string {
  const ronda = nombreDeRonda(torneo, combate)
  const ganador = participante(torneo, combate.ganador_id)?.nombre
  if (combate.es_pase) return `${ronda}: ${ganador} pasa de ronda sin combatir`
  const resultado = ganador
    ? `, gana ${ganador}`
    : mismoSitio(combate, torneo.siguiente)
      ? ', siguiente combate'
      : ''
  return `${ronda}: ${enfrentamiento(torneo, combate)}${resultado}`
}

interface PropsCombate extends Pick<Props, 'torneo' | 'escena' | 'alAbrir'> {
  combate: Combate
  sitio: CombateColocado
}

function EnElArbol({ torneo, combate, sitio, escena, alAbrir }: PropsCombate) {
  const { ronda, posicion, tamano, foto, x, y } = sitio
  const siguiente = mismoSitio(combate, torneo.siguiente)
  const sinResultado = pendienteDe(escena, sitio) === 'antes'
  const ids = [combate.rival_1_id, combate.rival_2_id]
  const clases = ['duo', tamano, siguiente && 'siguiente'].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      className={clases}
      style={{ left: x, top: y, width: sitio.ancho, height: sitio.alto }}
      aria-label={describir(torneo, combate)}
      onClick={() => {
        alAbrir({ ronda, posicion })
      }}
    >
      {siguiente && tamano === 'nombre' && <span className="toca">Siguiente</span>}
      {combate.es_pase ? (
        <span className="pasa" style={{ '--foto': `${foto}px` } as CSSProperties}>
          <Cara robot={participante(torneo, combate.rival_1_id)} />
          <span className="tenue">{tamano === 'nombre' ? 'Pasa de ronda' : 'Pasa'}</span>
        </span>
      ) : (
        ids.map((id, i) => {
          // Quien viene de camino aún no ha llegado
          const origen = { ronda: ronda - 1, posicion: posicion * 2 + i }
          const robot = pendienteDe(escena, origen) ? undefined : participante(torneo, id)
          const { ganador_id } = combate
          const resultado =
            !robot || ganador_id === null || sinResultado
              ? undefined
              : id === ganador_id
                ? 'gana'
                : 'pierde'
          const centro = sitio.rivales[i === 0 ? 0 : 1]
          const mitad = tamano === 'pila' ? sitio.ancho : sitio.ancho / 2
          return (
            <span
              key={i}
              className={resultado ? `rival ${resultado}` : 'rival'}
              style={
                {
                  '--foto': `${foto}px`,
                  left: centro.x - x - mitad / 2,
                  top: centro.y - y - foto / 2,
                  width: mitad,
                } as CSSProperties
              }
            >
              <Cara robot={robot} resultado={resultado} sitio={`${ronda}-${posicion}-${i}`} />
              {tamano === 'nombre' && (
                <span className={robot ? 'nombre' : 'nombre tenue'} title={robot?.nombre}>
                  {robot?.nombre ?? 'Por decidir'}
                </span>
              )}
            </span>
          )
        })
      )}
    </button>
  )
}

interface PropsCara {
  robot: Participante | undefined
  resultado?: 'gana' | 'pierde' | undefined
  sitio?: string
}

/** Una foto redonda, o el hueco de quien aún no se sabe. El resultado no depende del color (UX-8). */
function Cara({ robot, resultado, sitio }: PropsCara) {
  return (
    <span className="cara" data-sitio={sitio}>
      {robot ? (
        <FotoRobot url={robot.foto_mini_url} dibujo={robot.dibujo} />
      ) : (
        <span className="hueco" aria-hidden="true">
          ?
        </span>
      )}
      {resultado && (
        <span className="sello">
          {resultado === 'gana' ? <Trophy aria-hidden="true" /> : <X aria-hidden="true" />}
        </span>
      )}
    </span>
  )
}

/** Donde acaba el árbol: el campeón o, en una rama, quien pasa a la fase final. */
function Meta({ torneo, disposicion, escena }: Omit<Props, 'alAbrir' | 'ref'>) {
  const { rama, meta } = disposicion
  const ultimo = { ronda: rama.hasta, posicion: rama.indice }
  const ganador = pendienteDe(escena, ultimo)
    ? undefined
    : participante(torneo, combateEn(torneo, ultimo)?.ganador_id ?? null)
  const esCampeon = rama.acaba === 'campeon'
  return (
    <div
      className={ganador && esCampeon ? 'meta campeon' : 'meta'}
      style={
        {
          '--foto': `${meta.foto}px`,
          left: meta.x,
          top: meta.y,
          width: meta.ancho,
          height: meta.alto,
        } as CSSProperties
      }
    >
      <Cara robot={ganador} sitio="meta" />
      <p>
        {ganador && (
          <span className="nombre" title={ganador.nombre}>
            {ganador.nombre}
          </span>
        )}
        <span className="que">
          {esCampeon ? 'Campeón' : ganador ? 'Pasa a la fase final' : 'A la fase final'}
        </span>
      </p>
    </div>
  )
}
