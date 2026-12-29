import { Link } from 'react-router'

/** Los torneos llegan con 003. */
export default function GestionClub() {
  return (
    <section className="tarjeta">
      <h1>Gestión</h1>
      <ul className="lista">
        <li>
          <Link to="robots">Robots</Link>
        </li>
      </ul>
    </section>
  )
}
