import { Link } from 'react-router'

export default function NoEncontrada({ que = 'esta página' }: { que?: string }) {
  return (
    <section className="tarjeta">
      <h1>No encontramos {que}</h1>
      <p className="tenue">Puede que el enlace esté mal escrito o que ya no exista.</p>
      <Link className="boton" to="/">
        Ir al inicio
      </Link>
    </section>
  )
}
