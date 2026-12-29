import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { alPerderLaSesion, api } from './api'
import type { components } from './api-tipos'
import type { Usuario } from './permisos'
import { useApi, type Recurso } from './useApi'

type SesionResponse = components['schemas']['SesionResponse']

interface Sesion {
  recurso: Recurso<SesionResponse>
  /** Quien ha entrado. Se conserva si la sesión termina, para no perder la pantalla (WEB-3). */
  usuario: Usuario | null
  piarappUrl: string | undefined
  terminada: boolean
  /** Acaba de pulsar «Salir». */
  haSalido: boolean
  salir: () => Promise<void>
  olvidarAviso: () => void
}

const Contexto = createContext<Sesion | null>(null)

export function SesionProvider({ children }: { children: ReactNode }) {
  const recurso = useApi<SesionResponse>('/auth/sesion')
  const { datos, recargar } = recurso
  const [terminada, setTerminada] = useState(false)
  const [haSalido, setHaSalido] = useState(false)

  useEffect(
    () =>
      alPerderLaSesion(() => {
        setTerminada(true)
      }),
    [],
  )

  const salir = useCallback(async () => {
    await api.post('/auth/salir')
    setTerminada(false)
    setHaSalido(true)
    recargar()
  }, [recargar])

  const olvidarAviso = useCallback(() => {
    setHaSalido(false)
  }, [])

  const valor = useMemo(
    () => ({
      recurso,
      usuario: haSalido ? null : (datos?.usuario ?? null),
      piarappUrl: datos?.piarapp_url,
      terminada,
      haSalido,
      salir,
      olvidarAviso,
    }),
    // recurso es un objeto nuevo en cada pintado: cuentan sus partes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [datos, recurso.error, recurso.cargando, terminada, haSalido, salir, olvidarAviso],
  )
  return <Contexto value={valor}>{children}</Contexto>
}

export function useSesion(): Sesion {
  const sesion = use(Contexto)
  if (!sesion) throw new Error('useSesion necesita SesionProvider')
  return sesion
}
