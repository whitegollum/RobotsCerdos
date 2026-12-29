import { Link } from 'react-router'

/** Provisional: el torneo en directo y el histórico son de 004. */
export default function InicioClub() {
  return (
    <section className="tarjeta">
      <h1>Torneos</h1>
      <p className="tenue">Aquí se verán los torneos del club.</p>
      <Link to="robots">Ver los robots</Link>
    </section>
  )
}
