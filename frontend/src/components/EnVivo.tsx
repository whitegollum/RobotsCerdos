import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { hora } from '../lib/fechas'
import type { Recurso } from '../lib/useApi'
import { Carga } from './ui'

/** Sin noticias durante este tiempo, los datos ya no se dan por actuales. */
const VIEJO_MS = 15_000

interface Props<T> {
  recurso: Recurso<T>
  children: (datos: T) => ReactNode
}

/** Como Carga, para lo que se actualiza solo: si falla, lo que se está leyendo no se mueve (RF-407). */
export function EnVivo<T>({ recurso, children }: Props<T>) {
  const { datos, recibido, error } = recurso
  const [caducado, setCaducado] = useState<number>()

  useEffect(() => {
    if (recibido === undefined) return
    const espera = setTimeout(
      () => {
        setCaducado(recibido)
      },
      recibido + VIEJO_MS - Date.now(),
    )
    return () => {
      clearTimeout(espera)
    }
  }, [recibido])

  const desfasado = recibido !== undefined && (caducado === recibido || error !== undefined)
  return (
    <>
      <Carga recurso={datos === undefined ? recurso : { ...recurso, error: undefined }}>
        {children}
      </Carga>
      <div className="desfase" role="status">
        {desfasado && (
          <p>
            <WifiOff aria-hidden="true" /> {error?.estado ? 'Sin respuesta' : 'Sin conexión'}, datos
            de las {hora(recibido)}
          </p>
        )}
      </div>
    </>
  )
}
