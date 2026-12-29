import { Link, Navigate } from 'react-router'
import { LogoClub } from '../components/LogoClub'
import { Titulo } from '../components/Titulo'
import { Carga } from '../components/ui'
import type { components } from '../lib/api-tipos'
import { useApi } from '../lib/useApi'

type ClubConActividad = components['schemas']['ClubConActividad']

/** Los clubes con actividad. Con uno solo no hay nada que elegir. */
export default function Portada() {
  const clubes = useApi<ClubConActividad[]>('/clubes')
  return (
    <Carga recurso={clubes}>
      {(lista) => {
        const [unico] = lista
        if (unico && lista.length === 1) return <Navigate to={`/clubes/${unico.id}`} replace />
        return (
          <section className="apartado">
            <Titulo texto="Torneos de robots" />
            {lista.length === 0 && (
              <p className="tenue">Aún no hay ningún club con torneos publicados.</p>
            )}
            <ul className="lista">
              {lista.map((club) => (
                <li key={club.id}>
                  <Link to={`/clubes/${club.id}`} className="club-de-lista">
                    <LogoClub url={club.logo_url} />
                    <span className="nombre">{club.nombre}</span>
                    {club.en_directo && <span className="marca-directo">En directo</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      }}
    </Carga>
  )
}
