import { Link, Navigate } from 'react-router'
import { Titulo } from '../components/Titulo'
import { Carga } from '../components/ui'
import { clubesQueAdministra } from '../lib/permisos'
import { useSesion } from '../lib/sesion'

/** Elegir qué club gestionar; si solo hay uno, se va directo. */
export default function Gestion() {
  const { recurso, usuario, haSalido } = useSesion()
  return (
    <Carga recurso={recurso}>
      {() => {
        if (!usuario) return <Navigate to={haSalido ? '/' : '/entrar?volver=/gestion'} replace />
        const clubes = clubesQueAdministra(usuario)
        const [unico] = clubes
        if (unico && clubes.length === 1) {
          return <Navigate to={`/clubes/${unico.club_id}/gestion`} replace />
        }
        const lista = unico ? clubes : usuario.clubes
        return (
          <section className="tarjeta">
            <Titulo texto={unico ? '¿Qué club quieres gestionar?' : 'No administras ningún club'} />
            {!unico && (
              <p className="tenue">
                Para gestionar uno, pide a quien lo administra que te haga administrador desde
                PiarApp.
              </p>
            )}
            <ul className="lista">
              {lista.map((c) => (
                <li key={c.club_id}>
                  <Link to={`/clubes/${c.club_id}${unico ? '/gestion' : ''}`}>{c.nombre}</Link>
                </li>
              ))}
            </ul>
            {lista.length === 0 && (
              <Link className="boton" to="/">
                Ir al inicio
              </Link>
            )}
          </section>
        )
      }}
    </Carga>
  )
}
