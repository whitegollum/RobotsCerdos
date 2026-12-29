/** Único archivo que llama a la API (WEB-1). */

const ESPERA_MS = 15_000
// Una foto de varios megas con mala cobertura. Traefik también corta a los 60 segundos
const ESPERA_AL_SUBIR_MS = 60_000

/** `estado` es el código HTTP, o 0 si no hubo respuesta. El mensaje se puede enseñar tal cual. */
export class ApiError extends Error {
  readonly estado: number

  constructor(mensaje: string, estado: number) {
    super(mensaje)
    this.name = 'ApiError'
    this.estado = estado
  }
}

interface ErrorDeCampo {
  loc: (string | number)[]
  type: string
}

// Los nombres de campo que ve la persona. Se amplía con cada formulario
const CAMPOS: Record<string, string> = { nombre: 'Nombre', nuevos: 'Robot nuevo' }

// Pydantic explica los errores en inglés: se traducen por su tipo
const MOTIVOS: Record<string, string> = {
  missing: 'es obligatorio',
  string_too_short: 'es demasiado corto',
  string_too_long: 'es demasiado largo',
  caracter_no_valido: 'tiene caracteres que no se pueden usar',
}

export function mensajeDeError(cuerpo: unknown, estado: number): string {
  const detalle = (cuerpo as { detail?: unknown } | null)?.detail
  if (typeof detalle === 'string') return detalle
  if (Array.isArray(detalle) && detalle.length > 0) {
    return (detalle as ErrorDeCampo[])
      .map(({ loc, type }) => {
        const ultimo = loc.at(-1) ?? ''
        // En una lista, lo último es el lugar que ocupa
        const campo = String(typeof ultimo === 'number' ? loc.at(-2) : ultimo)
        const lugar = typeof ultimo === 'number' ? ` ${ultimo + 1}` : ''
        return `${CAMPOS[campo] ?? campo}${lugar}: ${MOTIVOS[type] ?? 'no es válido'}`
      })
      .join('. ')
  }
  return estado >= 500
    ? 'El servidor ha tenido un problema. Inténtalo de nuevo.'
    : 'No se ha podido completar. Inténtalo de nuevo.'
}

/** Lo que se enseña de un error capturado al hacer algo. */
export const mensajeDe = (error: unknown): string =>
  error instanceof ApiError ? error.message : 'Ha ocurrido un error. Inténtalo de nuevo.'

/** Un 400 o un 413 dicen que lo enviado no vale: repetirlo daría lo mismo. */
export const esPasajero = (error: unknown): boolean =>
  !(error instanceof ApiError && [400, 413].includes(error.estado))

let avisarSinSesion = () => {
  // Hasta que alguien se suscriba no hay a quién avisar
}

/** La sesión se entera así de que la API ya no la reconoce, sea cual sea la pantalla que preguntó. */
export function alPerderLaSesion(aviso: () => void): () => void {
  const anterior = avisarSinSesion
  avisarSinSesion = aviso
  return () => {
    avisarSinSesion = anterior
  }
}

async function pedir<T>(
  metodo: string,
  ruta: string,
  envio?: { tipo: string; cuerpo: string | Blob },
  cancelar?: AbortSignal,
  espera = ESPERA_MS,
): Promise<T> {
  const limite = AbortSignal.timeout(espera)
  let respuesta: Response
  let texto: string
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      signal: cancelar ? AbortSignal.any([cancelar, limite]) : limite,
      ...(envio && { headers: { 'Content-Type': envio.tipo }, body: envio.cuerpo }),
    })
    texto = await respuesta.text()
  } catch (error) {
    if (cancelar?.aborted) throw error
    throw new ApiError(
      limite.aborted
        ? 'El servidor tarda demasiado en responder. Inténtalo de nuevo.'
        : 'No hay conexión con el servidor.',
      0,
    )
  }

  let cuerpo: unknown
  try {
    cuerpo = texto ? JSON.parse(texto) : undefined
  } catch {
    // Por ejemplo, la página de error de un proxy
    throw new ApiError(mensajeDeError(null, 500), respuesta.ok ? 0 : respuesta.status)
  }
  if (respuesta.status === 401) avisarSinSesion()
  if (!respuesta.ok) throw new ApiError(mensajeDeError(cuerpo, respuesta.status), respuesta.status)
  return cuerpo as T
}

const json = (datos: unknown) => ({ tipo: 'application/json', cuerpo: JSON.stringify(datos) })

export const api = {
  get: <T>(ruta: string, cancelar?: AbortSignal, espera?: number) =>
    pedir<T>('GET', ruta, undefined, cancelar, espera),
  post: <T = void>(ruta: string, datos?: unknown) =>
    pedir<T>('POST', ruta, datos === undefined ? undefined : json(datos)),
  patch: <T>(ruta: string, datos: unknown) => pedir<T>('PATCH', ruta, json(datos)),
  subir: <T>(ruta: string, archivo: File) =>
    pedir<T>(
      'PUT',
      ruta,
      { tipo: archivo.type || 'application/octet-stream', cuerpo: archivo },
      undefined,
      ESPERA_AL_SUBIR_MS,
    ),
  delete: (ruta: string) => pedir<undefined>('DELETE', ruta),
}
