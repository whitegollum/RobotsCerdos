import jsQR from 'jsqr'
import { expect, it } from 'vitest'
import { qr } from './qr'

/** Dibuja el trazo a tamaño grande, como lo vería una cámara. */
function leer({ lado, trazo }: ReturnType<typeof qr>): string | undefined {
  const [escala, margen] = [4, 4]
  const ancho = (lado + 2 * margen) * escala
  const pixeles = new Uint8ClampedArray(ancho * ancho * 4).fill(255)
  for (const [, x, y] of trazo.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let i = 0; i < escala * escala; i++) {
      const px = (Number(x) + margen) * escala + (i % escala)
      const py = (Number(y) + margen) * escala + Math.floor(i / escala)
      pixeles.fill(0, (py * ancho + px) * 4, (py * ancho + px) * 4 + 3)
    }
  }
  return jsQR(pixeles, ancho, ancho)?.data
}

it.each(['https://robots.cerdosvoladores.org/clubes/1', 'http://localhost:5190/clubes/2147483647'])(
  'se lee %s (RF-411)',
  (direccion) => {
    expect(leer(qr(direccion))).toBe(direccion)
  },
)
