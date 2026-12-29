import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from './api'

export interface Recurso<T> {
  /** Se conservan mientras se recarga la misma ruta, para que la pantalla no parpadee. */
  datos: T | undefined
  error: ApiError | undefined
  cargando: boolean
  /** Cuándo llegaron los datos, en milisegundos. */
  recibido: number | undefined
  recargar: () => void
  /** Para lo que devuelve una operación: ahorra volver a pedirlo. */
  poner: (datos: T) => void
}

/** Al repetir ya hay algo en pantalla: mejor intentarlo otra vez que esperar a una petición atascada. */
const ESPERA_AL_REPETIR_MS = 8_000

interface Opciones<T> {
  /** Vuelve a preguntar este tiempo después de cada respuesta, solo con la página visible (WEB-12). */
  cadaMs?: number
  /** Si lo recibido es más antiguo que lo que ya se ve, se descarta. */
  esAnterior?: (recibido: T, actual: T) => boolean
}

interface Resultado<T> {
  ruta: string
  intento: number
  datos?: T
  recibido?: number
  error?: ApiError
}

/** Única forma de leer de la API en una pantalla (WEB-5). */
export function useApi<T>(ruta: string, { cadaMs, esAnterior }: Opciones<T> = {}): Recurso<T> {
  const [intento, setIntento] = useState(0)
  const [resultado, setResultado] = useState<Resultado<T>>()
  const comparar = useRef(esAnterior)
  useEffect(() => {
    comparar.current = esAnterior
  })

  useEffect(() => {
    // Al cambiar de ruta o recargar se cancela la petición anterior: su respuesta ya no cuenta
    const control = new AbortController()
    api
      .get<T>(ruta, control.signal, cadaMs && intento > 0 ? ESPERA_AL_REPETIR_MS : undefined)
      .then((datos) => {
        if (control.signal.aborted) return
        setResultado((previo) => {
          const actual = previo?.ruta === ruta ? previo.datos : undefined
          const seQueda = actual !== undefined && comparar.current?.(datos, actual)
          return { ruta, intento, datos: seQueda ? actual : datos, recibido: Date.now() }
        })
      })
      .catch((error: unknown) => {
        if (control.signal.aborted) return
        const visible = error instanceof ApiError ? error : new ApiError('Ha ocurrido un error.', 0)
        setResultado((previo) => ({
          ...(previo?.ruta === ruta && previo),
          ruta,
          intento,
          error: visible,
        }))
      })
    return () => {
      control.abort()
    }
  }, [ruta, intento, cadaMs])

  const recargar = useCallback(() => {
    setIntento((n) => n + 1)
  }, [])

  const poner = useCallback(
    (datos: T) => {
      setResultado({ ruta, intento, datos, recibido: Date.now() })
    },
    [ruta, intento],
  )

  const deEstaRuta = resultado?.ruta === ruta ? resultado : undefined
  const cargando = deEstaRuta?.intento !== intento

  useEffect(() => {
    if (!cadaMs || cargando) return
    const espera = setTimeout(() => {
      if (document.visibilityState === 'visible') recargar()
    }, cadaMs)
    return () => {
      clearTimeout(espera)
    }
  }, [cadaMs, cargando, intento, recargar])

  useEffect(() => {
    if (!cadaMs) return
    // Aunque haya una petición en marcha: la de antes de bloquear el móvil puede no contestar nunca
    const alVolver = () => {
      if (document.visibilityState === 'visible') recargar()
    }
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('online', alVolver)
    return () => {
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('online', alVolver)
    }
  }, [cadaMs, recargar])

  return {
    datos: deEstaRuta?.datos,
    error: cargando ? undefined : deEstaRuta.error,
    cargando,
    recibido: deEstaRuta?.recibido,
    recargar,
    poner,
  }
}
