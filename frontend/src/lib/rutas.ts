/** La ruta si es de esta aplicación; si no, el inicio. El mismo criterio que la API. */
export function rutaInterna(ruta: string | null): string {
  // eslint-disable-next-line no-control-regex -- los navegadores los eliminan: «/\t/otra.com»
  if (!ruta || !/^\/(?!\/)[^\\\s\x00-\x1f\x7f]*$/.test(ruta) || /^\/api(?:[/?#]|$)/i.test(ruta)) {
    return '/'
  }
  return ruta
}

export const rutaParaEntrar = (volver: string) =>
  `/api/auth/entrar?volver=${encodeURIComponent(volver)}`

/** Los clubes se identifican con un entero positivo, como en PiarApp. */
export const idDeClub = (texto: string | undefined): number | null =>
  /^[1-9]\d{0,9}$/.test(texto ?? '') && Number(texto) <= 2_147_483_647 ? Number(texto) : null
