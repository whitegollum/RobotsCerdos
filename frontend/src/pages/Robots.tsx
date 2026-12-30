import { Titulo } from '../components/Titulo'
import { Carga } from '../components/ui'
import { FotoRobot } from '../components/FotoRobot'
import { useClub } from '../lib/club'
import { enOrden, type Robot } from '../lib/robots'
import { useApi } from '../lib/useApi'

/** Los robots del club, para cualquiera. */
export default function Robots() {
  const club = useClub()
  const robots = useApi<Robot[]>(`/clubes/${club.id}/robots`)
  return (
    <section className="apartado">
      <Titulo texto="Robots" />
      <Carga recurso={robots} vacio="Este club aún no tiene robots.">
        {(lista) => (
          <ul className="robots">
            {enOrden(lista).map((robot) => (
              <li key={robot.id}>
                <FotoRobot url={robot.foto_mini_url} />
                <span className="nombre">{robot.nombre}</span>
              </li>
            ))}
          </ul>
        )}
      </Carga>
    </section>
  )
}
