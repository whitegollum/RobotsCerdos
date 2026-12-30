export const PIEZAS = { fondo: 8, metal: 5, cuerpo: 5, techo: 6, ojos: 5, caja: 3 }

export type Piezas = Record<keyof typeof PIEZAS, number>

const TOTAL = Object.values(PIEZAS).reduce((a, b) => a * b, 1)
/** Sin divisores comunes con el total, así no se repite hasta el 18.000, y el que más varía entre robots seguidos. */
const SALTO = 1091

/** Qué piezas lleva el dibujo de un número. Cambiar algo aquí cambia la cara a todos los robots (RF-611). */
export function piezasDe(numero: number): Piezas {
  let resto = ((numero % TOTAL) * SALTO) % TOTAL
  const elegir = (cuantas: number) => {
    const cual = resto % cuantas
    resto = Math.floor(resto / cuantas)
    return cual
  }
  return {
    fondo: elegir(PIEZAS.fondo),
    metal: elegir(PIEZAS.metal),
    cuerpo: elegir(PIEZAS.cuerpo),
    techo: elegir(PIEZAS.techo),
    ojos: elegir(PIEZAS.ojos),
    caja: elegir(PIEZAS.caja),
  }
}
