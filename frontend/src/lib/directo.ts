import type { Torneo } from './cuadro'
import { useApi } from './useApi'

/** Con lo que nginx guarda la respuesta, 2 segundos como mucho, un cambio se ve en menos de 5 (RF-402). */
const CADA_MS = 2_500

/** Una respuesta que salió antes de marcar un ganador puede llegar después. */
export const esAnterior = (recibido: Torneo | null, actual: Torneo | null): boolean =>
  recibido !== null && recibido.id === actual?.id && recibido.version < actual.version

/** El torneo en directo del club, que se actualiza solo. */
export const useDirecto = (clubId: number) =>
  useApi<Torneo | null>(`/clubes/${clubId}/torneos/en-directo`, { cadaMs: CADA_MS, esAnterior })
