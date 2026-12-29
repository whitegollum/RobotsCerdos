import { Link } from 'react-router'

export default function NoEncontrada() {
  return (
    <section className="tarjeta">
      <h1>No encontramos esta página</h1>
      <p className="tenue">Puede que el enlace esté mal escrito o que ya no exista.</p>
      <Link className="boton" to="/">
        Ir al inicio
      </Link>
    </section>
  )
}
