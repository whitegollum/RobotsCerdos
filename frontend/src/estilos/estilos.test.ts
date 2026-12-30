import { describe, expect, it } from 'vitest'

const hojas = import.meta.glob<string>('./*.css', { query: '?raw', import: 'default', eager: true })
const base = hojas['./base.css'] ?? ''

const color = (nombre: string): string => {
  const valor = new RegExp(`--${nombre}: (#[0-9a-f]{3,6});`).exec(base)?.[1]
  if (!valor) throw new Error(`Falta --${nombre}`)
  return valor.length === 4 ? valor.replace(/[0-9a-f]/g, '$&$&') : valor
}

const luz = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contraste = (a: string, b: string): number => {
  const [clara = 0, oscura = 0] = [luz(color(a)), luz(color(b))].toSorted((x, y) => y - x)
  return (clara + 0.05) / (oscura + 0.05)
}

describe('colores', () => {
  it('no hay ninguno suelto fuera de las variables, salvo en el cartel (RF-601)', () => {
    expect(Object.keys(hojas).length).toBeGreaterThan(5)
    for (const [archivo, texto] of Object.entries(hojas)) {
      if (['./base.css', './cartel.css'].includes(archivo)) continue
      expect(texto.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi), archivo).toBeNull()
    }
  })

  it.each([
    ['texto', 'fondo'],
    ['texto', 'tarjeta'],
    ['texto', 'realce'],
    ['texto', 'boton'],
    ['texto', 'accion'],
    ['texto', 'menu'],
    ['texto', 'menu-activo'],
    ['tenue', 'tarjeta'],
    ['tenue', 'realce'],
    ['tenue', 'boton'],
    ['enlace', 'tarjeta'],
    ['enlace', 'realce'],
    ['error', 'tarjeta'],
    ['error', 'realce'],
    ['toca', 'tarjeta'],
    ['sobre-claro', 'texto'],
    ['sobre-claro', 'ganador'],
    ['sobre-claro', 'toca'],
    ['sobre-claro', 'error'],
  ])('%s se lee sobre %s (RF-602)', (texto, fondo) => {
    expect(contraste(texto, fondo)).toBeGreaterThanOrEqual(4.5)
  })

  it.each([
    ['ganador', 'fondo'],
    ['ganador', 'tarjeta'],
    ['ganador', 'realce'],
    ['ganador', 'boton'],
    ['ganador', 'menu'],
    ['ganador', 'accion'],
    ['toca', 'tarjeta'],
    ['tenue', 'tarjeta'],
    ['via', 'tarjeta'],
    ['ganador', 'via'],
  ])('%s se distingue de %s (RF-602)', (senal, fondo) => {
    expect(contraste(senal, fondo)).toBeGreaterThanOrEqual(3)
  })
})
