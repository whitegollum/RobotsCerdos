import { Carga } from '../components/ui'
import { FotoRobot } from '../components/FotoRobot'
import { useClub } from '../lib/club'
import { enOrden, type Robot } from '../lib/robots'
import { useApi } from '../lib/useApi'

/** Los robots del club, para cualquiera. Versión sencilla: 004 la termina. */
export default function Robots() {
  const club = useClub()
  const robots = useApi<Robot[]>(`/clubes/${club.id}/robots`)
  return (
    <section className="apartado">
      <h1>Robots</h1>
      <Carga recurso={robots} vacio="Este club aún no tiene robots.">
        {(lista) => (
          <ul className="robots">
            {enOrden(lista).map((robot) => (
              <li key={robot.id}>
                <FotoRobot url={robot.foto_url} />
                <span className="nombre">{robot.nombre}</span>
              </li>
            ))}
          </ul>
        )}
      </Carga>
    </section>
  )
}
