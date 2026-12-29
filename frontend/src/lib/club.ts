import { useOutletContext } from 'react-router'
import type { components } from './api-tipos'

export type Club = components['schemas']['ClubResponse']

/** El club de la zona en la que está la pantalla. */
export const useClub = () => useOutletContext<Club>()
