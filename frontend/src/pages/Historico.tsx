import { ListaTorneos } from '../components/ListaTorneos'
import { Titulo } from '../components/Titulo'

export default function Historico() {
  return (
    <section className="apartado">
      <Titulo texto="Histórico" />
      <ListaTorneos />
    </section>
  )
}
