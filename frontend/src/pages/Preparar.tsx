import { Bot, ChevronRight, History, Plus, QrCode } from 'lucide-react'
import { Link } from 'react-router'
import { Titulo } from '../components/Titulo'

const COSAS = [
  { a: 'torneo/nuevo', que: 'Torneo nuevo', texto: 'Elige los robots y sortea', Icono: Plus },
  { a: 'robots', que: 'Robots', texto: 'Añade, renombra o cambia la foto', Icono: Bot },
  { a: 'torneos', que: 'Finalizados', texto: 'Consulta o borra los anteriores', Icono: History },
  {
    a: 'cartel',
    que: 'Cartel con QR',
    texto: 'Para que el público lo siga desde el móvil',
    Icono: QrCode,
  },
]

/** Lo que se hace antes o después de un torneo. */
export default function Preparar() {
  return (
    <section className="apartado">
      <Titulo texto="Preparar" />
      <ul className="lista">
        {COSAS.map(({ a, que, texto, Icono }) => (
          <li key={a} className="fila">
            <span className="disco">
              <Icono aria-hidden="true" />
            </span>
            <div className="nombre">
              <Link to={`../${a}`}>{que}</Link>
              <p className="tenue">{texto}</p>
            </div>
            <ChevronRight aria-hidden="true" />
          </li>
        ))}
      </ul>
    </section>
  )
}
