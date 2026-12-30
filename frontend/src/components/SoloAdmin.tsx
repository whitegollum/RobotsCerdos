import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useClub } from '../lib/club'
import { rolEnClub } from '../lib/permisos'
import { useSesion } from '../lib/sesion'
import { Titulo } from './Titulo'
import { Cargando, Fallo } from './ui'

/** Ruta padre de toda la gestión de un club. La API vuelve a comprobar cada operación. */
export function SoloAdmin() {
  const club = useClub()
  const { usuario, recurso, haSalido } = useSesion()
  const { pathname, search } = useLocation()

  if (recurso.datos === undefined) {
    return recurso.error ? (
      <Fallo mensaje={recurso.error.message} reintentar={recurso.recargar} />
    ) : (
      <Cargando />
    )
  }
  if (!usuario) {
    if (haSalido) return <Navigate to={`/clubes/${club.id}`} replace />
    return <Navigate to={`/entrar?volver=${encodeURIComponent(pathname + search)}`} replace />
  }
  if (rolEnClub(usuario, club.id) !== 'administrador') {
    return (
      <section className="tarjeta">
        <Titulo texto="No puedes gestionar este club" />
        <p className="tenue">
          Hace falta ser administrador de {club.nombre}. Pídeselo a quien lo administra, desde
          PiarApp.
        </p>
        <Link className="boton" to={`/clubes/${club.id}`}>
          Ver el club
        </Link>
      </section>
    )
  }
  return <Outlet context={club} />
}
