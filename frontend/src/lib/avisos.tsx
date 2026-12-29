import { createContext, use, useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'

const DURACION_MS = 6_000

const Contexto = createContext<((texto: string) => void) | null>(null)

/** Un mensaje breve con el resultado de lo que se acaba de hacer (WEB-7). */
export function AvisosProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ texto: string }>()

  // Un objeto nuevo cada vez: el mismo texto repetido vuelve a contar el tiempo
  const avisar = useCallback((texto: string) => {
    setAviso({ texto })
  }, [])

  useEffect(() => {
    if (!aviso) return
    const espera = setTimeout(() => {
      setAviso(undefined)
    }, DURACION_MS)
    return () => {
      clearTimeout(espera)
    }
  }, [aviso])

  return (
    <Contexto value={avisar}>
      {children}
      {/* Siempre presente: un lector de pantalla solo anuncia los cambios de lo que ya estaba */}
      <div className="resultado" role="status">
        {aviso && <p>{aviso.texto}</p>}
      </div>
    </Contexto>
  )
}

export function useAvisar(): (texto: string) => void {
  const avisar = use(Contexto)
  if (!avisar) throw new Error('useAvisar necesita AvisosProvider')
  return avisar
}
