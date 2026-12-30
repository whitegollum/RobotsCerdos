import { combateEn, type Combate, type Torneo } from './cuadro'

export type Novedad =
  | { que: 'nada' }
  | { que: 'correccion' }
  /** Los combates que acaban de tener ganador, en el orden en que se disputan. */
  | { que: 'victorias'; combates: Combate[] }

/** Qué ha pasado entre dos lecturas del mismo torneo (RF-707, RF-714). */
export function novedades(antes: Torneo, ahora: Torneo): Novedad {
  if (antes.id !== ahora.id) return { que: 'nada' }
  const combates: Combate[] = []
  for (const combate of ahora.combates) {
    const previo = combateEn(antes, combate)?.ganador_id ?? null
    if (previo === combate.ganador_id) continue
    if (previo !== null) return { que: 'correccion' }
    combates.push(combate)
  }
  return combates.length > 0
    ? {
        que: 'victorias',
        combates: combates.toSorted((a, b) => a.ronda - b.ronda || a.posicion - b.posicion),
      }
    : { que: 'nada' }
}
