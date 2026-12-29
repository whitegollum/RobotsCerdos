/** Único archivo que llama a la API (WEB-1). */

const ESPERA_MS = 15_000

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
const CAMPOS: Record<string, string> = { nombre: 'Nombre' }

// Pydantic explica los errores en inglés: se traducen por su tipo
const MOTIVOS: Record<string, string> = {
  missing: 'es obligatorio',
  string_too_short: 'es demasiado corto',
  string_too_long: 'es demasiado largo',
}

export function mensajeDeError(cuerpo: unknown, estado: number): string {
  const detalle = (cuerpo as { detail?: unknown } | null)?.detail
  if (typeof detalle === 'string') return detalle
  if (Array.isArray(detalle) && detalle.length > 0) {
    return (detalle as ErrorDeCampo[])
      .map(({ loc, type }) => {
        const campo = String(loc.at(-1) ?? '')
        return `${CAMPOS[campo] ?? campo}: ${MOTIVOS[type] ?? 'no es válido'}`
      })
      .join('. ')
  }
  return estado >= 500
    ? 'El servidor ha tenido un problema. Inténtalo de nuevo.'
    : 'No se ha podido completar. Inténtalo de nuevo.'
}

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
  datos?: unknown,
  cancelar?: AbortSignal,
): Promise<T> {
  const limite = AbortSignal.timeout(ESPERA_MS)
  let respuesta: Response
  let texto: string
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      signal: cancelar ? AbortSignal.any([cancelar, limite]) : limite,
      ...(datos !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      }),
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

export const api = {
  get: <T>(ruta: string, cancelar?: AbortSignal) => pedir<T>('GET', ruta, undefined, cancelar),
  post: <T = void>(ruta: string, datos?: unknown) => pedir<T>('POST', ruta, datos),
  patch: <T>(ruta: string, datos: unknown) => pedir<T>('PATCH', ruta, datos),
  delete: (ruta: string) => pedir<undefined>('DELETE', ruta),
}
