import { describe, expect, it } from 'vitest'
import { PIEZAS, piezasDe } from './dibujo'

describe('dibujo de un robot (RF-611)', () => {
  it('un número da siempre las mismas piezas', () => {
    // Si esto cambia, cambia la cara de los robots que ya la tienen
    expect(piezasDe(1)).toEqual({ fondo: 3, metal: 1, cuerpo: 2, techo: 5, ojos: 0, caja: 0 })
    expect(piezasDe(500)).toEqual(piezasDe(500))
  })

  it('no se repite en los 18.000 primeros', () => {
    const vistos = new Set(Array.from({ length: 18_000 }, (_, i) => JSON.stringify(piezasDe(i))))
    expect(vistos.size).toBe(18_000)
  })

  it('admite cualquier identificador', () => {
    for (const numero of [0, 1, 2_147_483_647]) {
      for (const [pieza, cual] of Object.entries(piezasDe(numero))) {
        expect(cual).toBeGreaterThanOrEqual(0)
        expect(cual).toBeLessThan(PIEZAS[pieza as keyof typeof PIEZAS])
      }
    }
  })
})
