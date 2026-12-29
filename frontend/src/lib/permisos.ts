import type { components } from './api-tipos'

export type Usuario = components['schemas']['UsuarioDeSesion']
export type Rol = components['schemas']['Rol']

/**
 * Solo decide qué se enseña: quien permite o rechaza es la API (ORG-10).
 * Un superadministrador es administrador también de un club que aún no esté en su lista.
 */
export function rolEnClub(usuario: Usuario | null, clubId: number): Rol | null {
  if (!usuario) return null
  if (usuario.es_superadmin) return 'administrador'
  return usuario.clubes.find((c) => c.club_id === clubId)?.rol ?? null
}

export const clubesQueAdministra = (usuario: Usuario) =>
  usuario.clubes.filter((c) => c.rol === 'administrador')
