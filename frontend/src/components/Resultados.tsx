import { Trophy } from 'lucide-react'
import { participante, perdedorDe, resultadosDe, type Torneo } from '../lib/cuadro'
import { FotoRobot } from './FotoRobot'
import { SinSaltos } from './SinSaltos'

/** Quién venció a quién, por rondas y con lo último arriba. */
export function Resultados({ torneo }: { torneo: Torneo }) {
  const rondas = resultadosDe(torneo)
  return (
    <section className="apartado">
      <h2>Resultados</h2>
      {rondas.length === 0 && <p className="tenue">Aún no se ha disputado ningún combate.</p>}
      <SinSaltos className="resultados">
        {rondas.map(({ nombre, combates }) => (
          <section key={nombre}>
            <h3>{nombre}</h3>
            <ul>
              {combates.map((combate) => {
                const ganador = participante(torneo, combate.ganador_id)
                const perdedor = perdedorDe(torneo, combate)
                return (
                  <li key={combate.posicion} className="resultado-fila">
                    <FotoRobot url={ganador?.foto_mini_url ?? null} dibujo={ganador?.dibujo ?? 0} />
                    <div>
                      <p className="nombre" title={ganador?.nombre}>
                        {ganador?.nombre}
                      </p>
                      <p className="tenue" title={perdedor?.nombre}>
                        Venció a {perdedor?.nombre}
                      </p>
                    </div>
                    <Trophy aria-hidden="true" />
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </SinSaltos>
    </section>
  )
}
