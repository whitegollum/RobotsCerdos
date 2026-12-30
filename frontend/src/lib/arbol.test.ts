import { describe, expect, it } from 'vitest'
import { torneoDe } from '../torneos-de-prueba'
import { colocar, estaEn, ramasDe, sitiosQueCaben, type Disposicion } from './arbol'

const clave = ({ ronda, posicion }: { ronda: number; posicion: number }) => `${ronda}-${posicion}`
/** Lo que mide el árbol en una pantalla de 320, 375, 768, 1280 y 1920 píxeles. */
const ANCHOS = [292, 347, 712, 932, 1530]
const TAMANOS = Array.from({ length: 62 }, (_, i) => i + 3)

const arboles = (robots: number, ancho: number, mas = {}) => {
  const rondas = Math.max(...torneoDe(robots).combates.map((c) => c.ronda))
  return ramasDe(rondas, sitiosQueCaben(ancho)).map((r) => colocar(r, { ancho, ...mas }))
}

const sePisan = ({ combates, meta }: Disposicion) => {
  const cajas = [...combates, meta]
  return cajas.some((a, i) =>
    cajas
      .slice(i + 1)
      .some(
        (b) =>
          a.x < b.x + b.ancho - 0.01 &&
          b.x < a.x + a.ancho - 0.01 &&
          a.y < b.y + b.alto &&
          b.y < a.y + a.alto,
      ),
  )
}

describe('el árbol', () => {
  it('tiene todos los combates una sola vez, de 3 a 64 robots (RF-701)', () => {
    for (const robots of TAMANOS) {
      const esperados = torneoDe(robots).combates.map(clave).toSorted()
      for (const ancho of ANCHOS) {
        const puestos = arboles(robots, ancho).flatMap((a) => a.combates.map(clave))
        expect(puestos.toSorted(), `${robots} a ${ancho}`).toEqual(esperados)
      }
    }
  })

  it.each([
    ['normal', {}],
    ['con la letra al doble', { letra: 2 }],
    ['en pantalla completa', { alto: 620 }],
  ])('nada se sale ni se pisa, %s (RF-702)', (_, mas) => {
    for (const robots of TAMANOS) {
      for (const ancho of ANCHOS) {
        for (const arbol of arboles(robots, ancho, mas)) {
          expect(arbol.ancho).toBe(ancho)
          for (const caja of [...arbol.combates, arbol.meta]) {
            expect(caja.x).toBeGreaterThanOrEqual(-0.01)
            expect(caja.x + caja.ancho).toBeLessThanOrEqual(ancho + 0.01)
            expect(caja.y + caja.alto).toBeLessThanOrEqual(arbol.alto)
          }
          expect(sePisan(arbol), `${robots} a ${ancho}`).toBe(false)
        }
      }
    }
  })

  it('las fotos caben en su combate sin tocarse', () => {
    for (const ancho of ANCHOS) {
      for (const { combates } of arboles(64, ancho)) {
        for (const c of combates) {
          const [a, b] = c.rivales
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(c.foto)
          for (const p of c.rivales) {
            expect(p.x - c.foto / 2).toBeGreaterThanOrEqual(c.x)
            expect(p.y + c.foto / 2).toBeLessThanOrEqual(c.y + c.alto)
          }
        }
      }
    }
  })

  it('cada vía acaba en el sitio del ganador, siempre hacia abajo (RF-701)', () => {
    for (const robots of TAMANOS) {
      for (const arbol of arboles(robots, 347)) {
        expect(arbol.vias).toHaveLength(arbol.combates.length)
        for (const via of arbol.vias) {
          const siguiente = arbol.combates.find(
            (c) => c.ronda === via.ronda + 1 && c.posicion === Math.floor(via.posicion / 2),
          )
          expect(via.llega).toEqual(
            siguiente ? siguiente.rivales[via.posicion % 2] : arbol.meta.centro,
          )
          expect(via.llega.y).toBeGreaterThan(via.sale.y)
          expect(via.d.startsWith(`M${via.sale.x} ${via.sale.y}`)).toBe(true)
          expect(via.d).toMatch(new RegExp(`${siguiente?.y ?? arbol.meta.y}$`))
        }
      }
    }
  })

  it('«De cerca» se leen todos los nombres', () => {
    const [todo] = arboles(16, 347, { cerca: true })
    expect(todo?.ancho).toBe(8 * 176)
    expect(todo?.combates.every((c) => c.tamano === 'nombre')).toBe(true)
  })

  it('con la letra más grande, los nombres piden más sitio', () => {
    const tamanos = (letra: number) => arboles(8, 700, { letra })[0]?.combates.map((c) => c.tamano)
    expect(tamanos(1)?.[0]).toBe('nombre')
    expect(tamanos(2)?.[0]).toBe('caras')
  })

  it('32 sitios caben de alto en un proyector de 720 píxeles', () => {
    expect(arboles(32, 1216, { alto: 620 })[0]?.alto).toBeLessThanOrEqual(620)
  })
})

describe('las ramas (RF-703)', () => {
  const nombres = (rondas: number, ancho: number) =>
    ramasDe(rondas, sitiosQueCaben(ancho)).map((r) => r.nombre)

  it('en el móvil, a partir de 17 robots', () => {
    expect(nombres(4, 347)).toEqual(['Todo'])
    expect(nombres(5, 347)).toEqual(['Rama 1', 'Rama 2', 'Fase final'])
    expect(nombres(6, 347)).toEqual(['Rama 1', 'Rama 2', 'Rama 3', 'Rama 4', 'Fase final'])
  })

  it('en el monitor, a partir de 33', () => {
    expect(nombres(5, 932)).toEqual(['Todo'])
    expect(nombres(6, 932)).toEqual(['Rama 1', 'Rama 2', 'Fase final'])
  })

  it('cada combate está en una sola', () => {
    const ramas = ramasDe(6, 16)
    for (const combate of torneoDe(64).combates) {
      expect(ramas.filter((r) => estaEn(r, combate))).toHaveLength(1)
    }
    const de = (ronda: number, posicion: number) =>
      ramas.find((r) => estaEn(r, { ronda, posicion }))?.nombre
    expect([de(1, 8), de(4, 3), de(5, 0), de(6, 0)]).toEqual([
      'Rama 2',
      'Rama 4',
      'Fase final',
      'Fase final',
    ])
  })
})
