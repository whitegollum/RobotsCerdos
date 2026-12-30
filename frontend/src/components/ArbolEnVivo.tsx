import { Maximize, Minimize, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { colocar, estaEn, ramasDe, sitiosQueCaben } from '../lib/arbol'
import {
  campeonDe,
  combateEn,
  enCurso,
  enfrentamiento,
  nombreDeRonda,
  type Combate,
  type Participante,
  type Sitio,
  type Torneo,
} from '../lib/cuadro'
import { alSuceder, escenaDe } from '../lib/escena'
import { useMenosMovimiento, usePantallaCompleta } from '../lib/navegador'
import type { animarVictoria } from './animaciones/victoria'
import { Arbol, idDeCombate } from './Arbol'
import { FichaCombate } from './FichaCombate'

const ANUNCIO_MS = 6_000

interface Props {
  torneo: Torneo
  /** Cuándo llegó esta lectura, si se actualiza solo. */
  recibido?: number | undefined
  /** Dice encima quién combate ahora, y se puede ver a pantalla completa. */
  conCabecera?: boolean
  alElegir?: ((combate: Combate, robot: Participante) => void) | undefined
}

interface Medida {
  ancho: number
  /** De la ventana menos lo que hay encima del árbol. Solo cuenta en pantalla completa. */
  alto: number
  letra: number
}

/** La misma mientras no cambie nada de lo que depende: si cambia, se corta la animación. */
function useDisposicion(
  rondas: number,
  cual: number,
  cerca: boolean,
  alto: number | undefined,
  { ancho, letra }: Partial<Medida> = {},
) {
  return useMemo(() => {
    if (ancho === undefined) return undefined
    const rama = ramasDe(rondas, sitiosQueCaben(ancho))[cual]
    return rama && colocar(rama, { ancho, alto, letra, cerca })
  }, [rondas, ancho, alto, letra, cerca, cual])
}

/** El árbol, por ramas si no cabe, con cada victoria según llega (HU-7.1, HU-7.2, HU-7.3). */
export function ArbolEnVivo({ torneo, recibido, conCabecera = false, alElegir }: Props) {
  const quieto = useMenosMovimiento()
  const { sePuede, completa: aPantallaCompleta, entrar, salir } = usePantallaCompleta()
  const completa = conCabecera && aPantallaCompleta
  const [animar, setAnimar] = useState<typeof animarVictoria>()
  const [medida, setMedida] = useState<Medida>()
  const [cerca, setCerca] = useState(false)
  const [abierto, setAbierto] = useState<Sitio>()
  const rondas = Math.max(...torneo.combates.map((c) => c.ronda))
  const final = { ronda: rondas, posicion: 0 }
  // La rama se recuerda por uno de sus combates: si se gira el móvil y cambia el reparto, se sigue en él
  const [mirando, setMirando] = useState<Sitio>(torneo.siguiente ?? final)
  const [escena, suceder] = useReducer(alSuceder, undefined, () => escenaDe(torneo, recibido))
  const lona = useRef<HTMLDivElement>(null)
  const arbol = useRef<HTMLDivElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)

  const [enMarcha] = escena.cola
  // Proyectado no hay nadie que elija: se va solo a donde pasa algo, y espera a que se haya visto
  // Con el torneo de la escena: el recién recibido llevaría al siguiente antes de animar este
  const foco = completa
    ? (enMarcha ?? escena.anuncio?.sitio ?? escena.torneo.siguiente ?? final)
    : mirando
  const ramas = ramasDe(rondas, sitiosQueCaben(medida?.ancho ?? 0))
  const cual = ramas.findIndex((r) => estaEn(r, foco))
  const alto = completa ? medida?.alto : undefined
  const disposicion = useDisposicion(rondas, cual, cerca, alto, medida)

  // Al pintar y no después: el resultado no llega a verse antes de su animación
  if (torneo !== escena.torneo || recibido !== escena.recibido) {
    suceder({
      tipo: 'leer',
      torneo,
      recibido,
      seAnima: (combate) =>
        animar !== undefined &&
        !quieto &&
        disposicion !== undefined &&
        (completa || estaEn(disposicion.rama, combate)),
    })
  }

  useLayoutEffect(() => {
    const elemento = lona.current
    if (!elemento) return
    const medir = () => {
      const nueva = {
        ancho: elemento.clientWidth,
        alto: window.innerHeight - elemento.offsetTop - 20,
        letra: parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1,
      }
      setMedida((previa) => {
        const igual =
          previa?.ancho === nueva.ancho &&
          previa.alto === nueva.alto &&
          previa.letra === nueva.letra
        return igual ? previa : nueva
      })
    }
    // Ya, y no cuando avise el navegador: si no, los mandos aparecen después y empujan el árbol
    medir()
    const vigia = new ResizeObserver(medir)
    vigia.observe(elemento)
    window.addEventListener('resize', medir)
    return () => {
      vigia.disconnect()
      window.removeEventListener('resize', medir)
    }
  }, [])

  const enDirecto = recibido !== undefined
  useEffect(() => {
    if (!enDirecto || quieto) return
    import('./animaciones/victoria')
      .then((modulo) => {
        setAnimar(() => modulo.animarVictoria)
      })
      // Sin ellas todo sigue funcionando
      .catch(() => undefined)
  }, [enDirecto, quieto])

  useEffect(() => {
    const alCambiar = () => {
      suceder({ tipo: document.visibilityState === 'hidden' ? 'oculta' : 'vuelve' })
    }
    document.addEventListener('visibilitychange', alCambiar)
    return () => {
      document.removeEventListener('visibilitychange', alCambiar)
    }
  }, [])

  useEffect(() => {
    if (!escena.anuncio) return
    const espera = setTimeout(() => {
      suceder({ tipo: 'calla' })
    }, ANUNCIO_MS)
    return () => {
      clearTimeout(espera)
    }
  }, [escena.anuncio])

  const ronda = enMarcha?.ronda
  const posicion = enMarcha?.posicion
  const gana = enMarcha && enMarcha.ganador_id === enMarcha.rival_2_id ? 1 : 0
  const seguir = cerca || completa
  // Lo que ya se está moviendo, y dónde. Si cambia el dibujo, se corta y se ve el estado real
  const [dibujado, setDibujado] = useState(disposicion)
  if (dibujado !== disposicion) {
    setDibujado(disposicion)
    if (!(completa && enMarcha && escena.fase === 'antes')) suceder({ tipo: 'corta' })
  }
  useEffect(() => {
    if (ronda === undefined || posicion === undefined) return
    if (!animar || !disposicion || !arbol.current || !lienzo.current) return
    const corte = new AbortController()
    animar({
      arbol: arbol.current,
      lienzo: lienzo.current,
      disposicion,
      sitio: { ronda, posicion },
      gana,
      esLaFinal: ronda === rondas,
      seguir,
      alExplotar: () => {
        suceder({ tipo: 'explota' })
      },
      alLlegar: () => {
        suceder({ tipo: 'llega' })
      },
      corte: corte.signal,
    }).catch(() => {
      suceder({ tipo: 'corta' })
    })
    return () => {
      corte.abort()
    }
  }, [animar, disposicion, ronda, posicion, gana, rondas, seguir])

  /** Con la letra o las fotos ampliadas, el combate que toca queda a la vista. */
  const centrar = () => {
    const caben = lona.current
    const toca = arbol.current?.querySelector<HTMLElement>('.siguiente')
    if (caben && toca) {
      caben.scrollLeft = toca.offsetLeft + toca.offsetWidth / 2 - caben.clientWidth / 2
    }
  }
  const ir = (sitio: Sitio) => {
    flushSync(() => {
      setMirando(sitio)
    })
    centrar()
  }

  const { anuncio } = escena
  const enOtraRama =
    anuncio?.sitio && disposicion && !estaEn(disposicion.rama, anuncio.sitio)
      ? anuncio.sitio
      : undefined
  const ganaSuRama =
    anuncio?.sitio &&
    disposicion?.rama.acaba === 'fase final' &&
    anuncio.sitio.ronda === disposicion.rama.hasta
  const hayMasCerca = cerca || disposicion?.combates[0]?.tamano !== 'nombre'
  const enFicha = abierto && combateEn(torneo, abierto)

  return (
    <div className={completa ? 'en-vivo proyectado' : 'en-vivo'}>
      {conCabecera && (completa || enCurso(torneo)) && (
        <Ahora torneo={torneo} proyectado={completa} />
      )}
      <div className="mandos">
        {!completa && ramas.length > 1 && medida && (
          <div className="pestanas" role="group" aria-label="Partes del árbol">
            {ramas.map((rama, i) => (
              <button
                key={rama.nombre}
                type="button"
                aria-pressed={i === cual}
                onClick={() => {
                  const suSiguiente = torneo.siguiente && estaEn(rama, torneo.siguiente)
                  ir(
                    suSiguiente && torneo.siguiente
                      ? torneo.siguiente
                      : { ronda: rama.hasta, posicion: rama.indice },
                  )
                }}
              >
                {rama.nombre}
              </button>
            ))}
          </div>
        )}
        {hayMasCerca && !completa && (
          <button
            type="button"
            className="boton boton-suave"
            onClick={() => {
              flushSync(() => {
                setCerca(!cerca)
              })
              centrar()
            }}
          >
            {cerca ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />}
            {cerca ? 'Entero' : 'De cerca'}
          </button>
        )}
        {conCabecera && (sePuede || completa) && (
          <button
            type="button"
            className="boton boton-suave solo-monitor"
            onClick={completa ? salir : entrar}
          >
            {completa ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
            {completa ? 'Salir' : 'Pantalla completa'}
          </button>
        )}
      </div>
      <div ref={lona} className={cerca ? 'lona cerca' : 'lona'}>
        {disposicion && (
          <Arbol
            ref={arbol}
            torneo={torneo}
            disposicion={disposicion}
            escena={escena}
            alAbrir={setAbierto}
          />
        )}
      </div>
      <canvas ref={lienzo} className="lienzo" aria-hidden="true" />
      {/* Fijo: no mueve nada, y se ve aunque el combate quede fuera de la pantalla (RF-708) */}
      <div className="anuncio" role="status">
        {anuncio && (
          <div>
            <p>
              {anuncio.texto}
              {ganaSuRama && ' y pasa a la fase final'}
            </p>
            {enOtraRama && !completa && (
              <button
                type="button"
                className="boton"
                onClick={() => {
                  ir(enOtraRama)
                  document.getElementById(idDeCombate(enOtraRama))?.querySelector('button')?.focus()
                }}
              >
                Ver
              </button>
            )}
          </div>
        )}
      </div>
      {enFicha && (
        <FichaCombate
          torneo={torneo}
          combate={enFicha}
          alElegir={alElegir}
          alCerrar={() => {
            setAbierto(undefined)
          }}
        />
      )}
    </div>
  )
}

/** Quién combate ahora, con texto: en el árbol de un móvil no caben los nombres. */
function Ahora({ torneo, proyectado }: { torneo: Torneo; proyectado: boolean }) {
  const siguiente = combateEn(torneo, torneo.siguiente)
  const campeon = campeonDe(torneo)
  return (
    <div className="ahora">
      {proyectado && <p className="ahora-torneo">{torneo.nombre}</p>}
      <div>
        <p className="nombre">
          {siguiente ? enfrentamiento(torneo, siguiente) : (campeon?.nombre ?? 'Sin campeón')}
        </p>
        <p>
          {siguiente
            ? `Siguiente combate, ${nombreDeRonda(torneo, siguiente).toLowerCase()}`
            : enCurso(torneo) || campeon
              ? 'Campeón del torneo'
              : 'Se finalizó sin acabar'}
        </p>
      </div>
      {proyectado && (
        <p>
          {torneo.disputados} de {torneo.total}
        </p>
      )}
    </div>
  )
}
