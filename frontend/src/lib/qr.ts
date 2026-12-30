import { generate } from 'lean-qr'

/** El QR de un texto como un trazo SVG: cada módulo mide 1 y no incluye el margen blanco. */
export function qr(texto: string): { lado: number; trazo: string } {
  const codigo = generate(texto)
  const lado = codigo.size
  let trazo = ''
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      if (codigo.get(x, y)) trazo += `M${x} ${y}h1v1h-1z`
    }
  }
  return { lado, trazo }
}
