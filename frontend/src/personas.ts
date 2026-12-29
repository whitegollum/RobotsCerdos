/** Personas de ejemplo para las pruebas: las del PiarApp simulado. */
import type { Usuario } from './lib/permisos'

export const ana: Usuario = {
  nombre: 'Ana García',
  es_superadmin: false,
  clubes: [
    { club_id: 1, nombre: 'Cerdos Voladores', rol: 'administrador' },
    { club_id: 4, nombre: 'Club de ejemplo', rol: 'socio' },
  ],
}

export const luis: Usuario = {
  nombre: 'Luis Ortega',
  es_superadmin: false,
  clubes: [{ club_id: 1, nombre: 'Cerdos Voladores', rol: 'socio' }],
}

export const marta: Usuario = {
  nombre: 'Marta Soler',
  es_superadmin: true,
  clubes: [
    { club_id: 1, nombre: 'Cerdos Voladores', rol: 'administrador' },
    { club_id: 4, nombre: 'Club de ejemplo', rol: 'administrador' },
  ],
}
