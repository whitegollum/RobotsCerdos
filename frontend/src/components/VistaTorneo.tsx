import { Trophy } from 'lucide-react'
import { campeonDe, combateEn, enCurso, participante, type Torneo } from '../lib/cuadro'
import { fecha } from '../lib/fechas'
import { Cuadro } from './Cuadro'
import { FotoRobot } from './FotoRobot'
import { Titulo } from './Titulo'

/** Un torneo para quien lo sigue: lo importante arriba y el cuadro debajo. */
export function VistaTorneo({ torneo }: { torneo: Torneo }) {
  return (
    <section className="apartado">
      <div className="titulo-torneo">
        <Titulo texto={torneo.nombre} />
        {/* En dos líneas también en directo: al terminar, el cuadro no se mueve */}
        <div className="tenue">
          <p>{enCurso(torneo) ? 'En directo' : `Finalizado, ${fecha(torneo.fecha_creacion)}`}</p>
          <p>
            {torneo.disputados} de {torneo.total} combates
          </p>
        </div>
      </div>
      <Destacado torneo={torneo} />
      <Cuadro torneo={torneo} />
    </section>
  )
}

/** Mide siempre lo mismo: al cambiar no mueve el cuadro que se está leyendo (RF-403). */
function Destacado({ torneo }: { torneo: Torneo }) {
  const campeon = campeonDe(torneo)
  const siguiente = combateEn(torneo, torneo.siguiente)
  const rivales = [siguiente?.rival_1_id, siguiente?.rival_2_id].map((id) =>
    participante(torneo, id ?? null),
  )
  return (
    <div className="destacado" role="status">
      {campeon ? (
        <>
          <p className="destacado-titulo">
            <Trophy aria-hidden="true" /> Campeón
          </p>
          <div className="destacado-robot">
            <FotoRobot url={campeon.foto_url} urgente />
            <span className="nombre" title={campeon.nombre}>
              {campeon.nombre}
            </span>
          </div>
        </>
      ) : siguiente ? (
        <>
          <p className="destacado-titulo">Siguiente combate</p>
          <div className="duelo">
            {rivales.map((robot, i) => (
              <div key={i} className="destacado-robot">
                {i > 0 && <span className="solo-lectores">contra</span>}
                <FotoRobot url={robot?.foto_mini_url ?? null} urgente />
                <span className="nombre" title={robot?.nombre}>
                  {robot?.nombre}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="destacado-vacio tenue">Se finalizó sin campeón</p>
      )}
    </div>
  )
}
