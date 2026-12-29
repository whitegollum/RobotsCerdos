import { Carga } from '../components/ui'
import type { components } from '../lib/api-tipos'
import { useApi } from '../lib/useApi'

type Salud = components['schemas']['SaludResponse']

/** Provisional: comprueba que frontal, API y base de datos se entienden. La definitiva es de 004. */
export default function Portada() {
  const salud = useApi<Salud>('/health')
  return (
    <section className="tarjeta">
      <h1>Torneos de robots</h1>
      <p className="tenue">Estamos construyendo la nueva web de los torneos.</p>
      <Carga recurso={salud}>
        {({ base_de_datos }) => (
          <p>{base_de_datos ? 'Todo funciona.' : 'La web no está disponible ahora mismo.'}</p>
        )}
      </Carga>
    </section>
  )
}
