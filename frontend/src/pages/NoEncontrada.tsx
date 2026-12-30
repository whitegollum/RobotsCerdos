import { Link } from 'react-router'
import { Titulo } from '../components/Titulo'

interface Props {
  que?: string
  volver?: { a: string; texto: string }
}

export default function NoEncontrada({
  que = 'esta página',
  volver = { a: '/', texto: 'Ir al inicio' },
}: Props) {
  return (
    <section className="tarjeta">
      <Titulo texto={`No encontramos ${que}`} />
      <p className="tenue">Puede que el enlace esté mal escrito o que ya no exista.</p>
      <Link className="boton" to={volver.a}>
        {volver.texto}
      </Link>
    </section>
  )
}
