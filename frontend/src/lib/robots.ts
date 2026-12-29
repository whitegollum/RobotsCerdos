import type { components } from './api-tipos'

export type Robot = components['schemas']['RobotResponse']

const espanol = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })

/** Orden alfabético español: «Álvaro» va con la A, y «Babe2» antes que «Babe10». */
export const enOrden = (robots: Robot[]): Robot[] =>
  robots.toSorted((a, b) => espanol.compare(a.nombre, b.nombre))

const TIPOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp']
const PESO_MAXIMO = 10 * 1024 * 1024

/** Para el selector de archivos. Con esta lista, el iPhone convierte sus fotos a JPEG. */
export const ACEPTA = TIPOS_DE_FOTO.join(',')

/** Por qué no vale una foto, antes de gastar tiempo en subirla. La API lo vuelve a comprobar. */
export function motivoDeRechazo({ type, size }: { type: string; size: number }): string | null {
  // Algunos móviles no dicen el tipo: que decida la API
  if (type && !TIPOS_DE_FOTO.includes(type)) {
    return 'Este archivo no es una foto JPEG, PNG o WebP'
  }
  if (size > PESO_MAXIMO) return 'La foto pesa más de 10 MB. Elige una más pequeña.'
  return null
}
