import { NavLink } from 'react-router'

interface Props {
  nombre: string
  base: string
  /** Ruta dentro de la base, texto, y si solo cuenta la dirección exacta. */
  apartados: readonly (readonly [ruta: string, texto: string, exacta?: boolean])[]
}

export function Apartados({ nombre, base, apartados }: Props) {
  return (
    <nav className="apartados" aria-label={nombre}>
      {apartados.map(([ruta, texto, exacta = false]) => (
        <NavLink key={ruta} to={`${base}${ruta}`} end={exacta}>
          {texto}
        </NavLink>
      ))}
    </nav>
  )
}
