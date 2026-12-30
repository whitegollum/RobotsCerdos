import {
  mismoSitio,
  nombreDeRonda,
  participante,
  type Combate,
  type Sitio,
  type Torneo,
} from './cuadro'
import { novedades } from './novedades'

/** Sin noticias durante más tiempo, lo ocurrido se da por perdido y no se anima. */
const PERDIDO_MS = 10_000
/** Con más victorias de golpe, se aplican todas sin animación. */
const SEGUIDAS = 2

export interface Anuncio {
  texto: string
  /** El combate del que habla, para poder ir a verlo. */
  sitio?: Sitio
}

/**
 * Lo que se enseña encima del árbol. El árbol sale siempre del torneo: con la cola vacía, lo que se
 * ve es el estado real (RF-710).
 */
export interface Escena {
  torneo: Torneo
  recibido: number | undefined
  /** Victorias por animar. La primera está en marcha. */
  cola: Combate[]
  /** `antes`: se embisten y aún no se ve el resultado. `baja`: el ganador va de camino. */
  fase: 'antes' | 'baja'
  anuncio?: Anuncio | undefined
  /** La página se ocultó: lo que haya pasado mientras tanto no se anima. */
  ausente: 'no' | 'oculta' | 'de vuelta'
}

export type Suceso =
  | {
      tipo: 'leer'
      torneo: Torneo
      recibido: number | undefined
      seAnima: (combate: Combate) => boolean
    }
  | { tipo: 'explota' | 'llega' | 'corta' | 'calla' | 'oculta' | 'vuelve' }

export const escenaDe = (torneo: Torneo, recibido?: number): Escena => ({
  torneo,
  recibido,
  cola: [],
  fase: 'antes',
  ausente: 'no',
})

const anuncioDe = (torneo: Torneo, combate: Combate): Anuncio => {
  const nombre = participante(torneo, combate.ganador_id)?.nombre ?? ''
  const esLaFinal = nombreDeRonda(torneo, combate) === 'Final'
  return {
    texto: esLaFinal ? `¡${nombre} gana el torneo!` : `Gana ${nombre}`,
    sitio: { ronda: combate.ronda, posicion: combate.posicion },
  }
}

export function alSuceder(escena: Escena, suceso: Suceso): Escena {
  switch (suceso.tipo) {
    case 'leer':
      return alLeer(escena, suceso)
    case 'explota':
      return { ...escena, fase: 'baja' }
    case 'llega': {
      const [siguiente, ...resto] = escena.cola.slice(1)
      if (!siguiente) return { ...escena, cola: [], fase: 'antes' }
      return {
        ...escena,
        cola: [siguiente, ...resto],
        fase: 'antes',
        anuncio: anuncioDe(escena.torneo, siguiente),
      }
    }
    case 'corta':
      return escena.cola.length > 0 ? { ...escena, cola: [], fase: 'antes' } : escena
    case 'calla':
      return { ...escena, anuncio: undefined }
    case 'oculta':
      return { ...escena, cola: [], fase: 'antes', ausente: 'oculta' }
    case 'vuelve':
      return escena.ausente === 'oculta' ? { ...escena, ausente: 'de vuelta' } : escena
  }
}

function alLeer(
  escena: Escena,
  { torneo, recibido, seAnima }: Extract<Suceso, { tipo: 'leer' }>,
): Escena {
  const novedad = novedades(escena.torneo, torneo)
  const leida: Escena = {
    ...escena,
    torneo,
    recibido,
    ausente: escena.ausente === 'de vuelta' ? 'no' : escena.ausente,
  }
  const parada: Escena = { ...leida, cola: [], fase: 'antes', anuncio: undefined }
  if (escena.torneo.id !== torneo.id) return parada
  if (novedad.que === 'nada') return leida
  const seHaPerdido =
    escena.ausente !== 'no' || (recibido ?? 0) - (escena.recibido ?? 0) > PERDIDO_MS
  if (seHaPerdido) return parada
  if (novedad.que === 'correccion') {
    return { ...parada, anuncio: { texto: 'Se ha corregido un resultado' } }
  }

  const { combates } = novedad
  if (combates.length > SEGUIDAS) {
    return { ...parada, anuncio: { texto: `Hay ${combates.length} resultados nuevos` } }
  }
  const cola = combates.filter(seAnima)
  // Los que no se animan se cuentan ya, con el primero que sí. El resto, cuando les toque
  const [primero] = cola
  const contados = combates
    .filter((c) => c === primero || !cola.includes(c))
    .map((c) => anuncioDe(torneo, c))
  return {
    ...parada,
    cola,
    anuncio: { ...contados.at(-1), texto: contados.map((a) => a.texto).join('. ') },
  }
}

/** En qué punto está un combate que todavía no se enseña como ha quedado. */
export const pendienteDe = ({ cola, fase }: Escena, sitio: Sitio): Escena['fase'] | undefined => {
  const puesto = cola.findIndex((c) => mismoSitio(c, sitio))
  return puesto < 0 ? undefined : puesto === 0 ? fase : 'antes'
}
