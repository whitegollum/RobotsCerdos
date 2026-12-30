import type { components } from './api-tipos'

export type Torneo = components['schemas']['TorneoResponse']
export type TorneoResumen = components['schemas']['TorneoResumen']
export type Combate = components['schemas']['CombateResponse']
export type Participante = components['schemas']['ParticipanteResponse']
export type Sitio = components['schemas']['Sitio']

/** Desde el final. */
const RONDAS = ['Final', 'Semifinales', 'Cuartos', 'Octavos', 'Dieciseisavos', 'Treintaidosavos']

export interface Ronda {
  nombre: string
  combates: Combate[]
}

export function rondasDe({ combates }: Torneo): Ronda[] {
  const cuantas = Math.max(...combates.map((c) => c.ronda))
  return Array.from({ length: cuantas }, (_, i) => ({
    nombre: RONDAS[cuantas - 1 - i] ?? `Ronda ${i + 1}`,
    combates: combates.filter((c) => c.ronda === i + 1).toSorted((a, b) => a.posicion - b.posicion),
  }))
}

export const nombreDeRonda = (torneo: Torneo, { ronda }: Sitio): string =>
  rondasDe(torneo)[ronda - 1]?.nombre ?? ''

/** Lo ya disputado, de la ronda más avanzada a la primera. Un pase de ronda no es un resultado (RF-610). */
export const resultadosDe = (torneo: Torneo): Ronda[] =>
  rondasDe(torneo)
    .map(({ nombre, combates }) => ({
      nombre,
      combates: combates.filter((c) => c.ganador_id !== null && !c.es_pase),
    }))
    .filter(({ combates }) => combates.length > 0)
    .toReversed()

export const perdedorDe = (torneo: Torneo, combate: Combate): Participante | undefined =>
  participante(
    torneo,
    combate.ganador_id === combate.rival_1_id ? combate.rival_2_id : combate.rival_1_id,
  )

export const mismoSitio = (a: Sitio, b: Sitio | null): boolean =>
  a.ronda === b?.ronda && a.posicion === b.posicion

export const combateEn = (torneo: Torneo, sitio: Sitio | null): Combate | undefined =>
  torneo.combates.find((c) => mismoSitio(c, sitio))

export const participante = (torneo: Torneo, id: number | null): Participante | undefined =>
  torneo.participantes.find((p) => p.id === id)

const nombre = (torneo: Torneo, id: number | null) =>
  participante(torneo, id)?.nombre ?? 'Por decidir'

export const enfrentamiento = (torneo: Torneo, combate: Combate): string =>
  `${nombre(torneo, combate.rival_1_id)} contra ${nombre(torneo, combate.rival_2_id)}`

export const campeonDe = (torneo: Torneo): Participante | undefined =>
  participante(torneo, torneo.campeon_id)

export const enCurso = (torneo: Torneo): boolean => torneo.estado === 'en_directo'

/** Lo que se pierde al corregir un combate, para confirmarlo (RF-312). */
export const resultadosPerdidos = (torneo: Torneo, combate: Combate): string[] =>
  combate.se_perderian.flatMap((sitio) => {
    const perdido = combateEn(torneo, sitio)
    const ronda = rondasDe(torneo)[sitio.ronda - 1]
    if (!perdido || !ronda) return []
    const gano = nombre(torneo, perdido.ganador_id)
    return [`${ronda.nombre}: ${enfrentamiento(torneo, perdido)}, ganó ${gano}`]
  })

export const quedan = (cuantos: number): string =>
  cuantos === 1 ? 'Queda 1 combate por disputar' : `Quedan ${cuantos} combates por disputar`
