import type { Robot } from './robots'

export const lineas = (texto: string): string[] =>
  texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

// Aproximada: quien decide si dos nombres son el mismo es la API
const clave = (nombre: string) => nombre.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase()

/** Cuántos robots entrarán y de dónde salen. Un nombre repetido cuenta una sola vez. */
export function contar(robots: Robot[], marcados: ReadonlySet<number>, nuevos: string[]) {
  const fichas = new Map(robots.map((r) => [clave(r.nombre), r.id]))
  const claves = new Set(nuevos.map(clave))
  const deLaLista = new Set(robots.filter((r) => marcados.has(r.id)).map((r) => r.id))
  let sinFicha = 0
  for (const c of claves) {
    const id = fichas.get(c)
    if (id === undefined) sinFicha += 1
    else deLaLista.add(id)
  }
  return { total: deLaLista.size + sinFicha, deLaLista: deLaLista.size, nuevos: sinFicha }
}

export function textoDeCuenta({ total, deLaLista, nuevos }: ReturnType<typeof contar>): string {
  const robots = total === 1 ? '1 robot' : `${total} robots`
  if (total === 0 || nuevos === 0) return robots
  return `${robots}: ${deLaLista} de la lista y ${nuevos} ${nuevos === 1 ? 'nuevo' : 'nuevos'}`
}

/** Para buscar sin fijarse en tildes ni mayúsculas. */
export const contiene = (nombre: string, busqueda: string): boolean => {
  const simple = (t: string) => clave(t).normalize('NFD').replace(/\p{M}/gu, '')
  return simple(nombre).includes(simple(busqueda))
}
