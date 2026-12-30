import { piezasDe } from '../lib/dibujo'

const TINTA = '#1b1230'
const ROSA = '#e8568c'
const ROJO = '#ff3b4e'
const CLARO = '#e8ecf4'

const FONDOS = [
  '#ffd34d',
  '#58c7ff',
  '#ffffff',
  '#ff9ccb',
  '#7ce3b4',
  '#ff8a5c',
  '#b9a4ff',
  '#d94f5c',
]
const METALES = ['#aeb8c9', '#8d97b0', '#d3d9e4', '#77809a', '#c4b48c']
const CUERPOS = ['#4c38d6', '#1b1230', '#e23b5a', '#1c8a6a', '#f07c1f']
const CAJAS = [20, 12, 25]

const TECHOS = [
  <>
    <path d="M50 28V14" stroke={TINTA} strokeWidth="4" />
    <circle cx="50" cy="11" r="5" fill={ROJO} />
  </>,
  <>
    <path d="M50 3l4 6 7-2 1 7 7 2-3 6 3 5H31l3-5-3-6 7-2 1-7 7 2z" fill={CLARO} />
    <circle cx="50" cy="20" r="4" fill={TINTA} />
  </>,
  <>
    <path d="M50 28V16" stroke={TINTA} strokeWidth="4" />
    <ellipse cx="36" cy="15" rx="14" ry="4" fill="#ec2d74" />
    <ellipse cx="64" cy="15" rx="14" ry="4" fill="#ec2d74" />
    <circle cx="50" cy="15" r="4" fill={TINTA} />
  </>,
  <path d="M36 28l4-15 5 15zM46 28l4-20 4 20zM55 28l5-15 4 15z" fill={CLARO} />,
  <>
    <path d="M32 28q18-22 36 0z" fill="#e23b5a" />
    <path d="M50 17v11" stroke="#fff" strokeWidth="4" />
  </>,
  null,
]

const OJOS = [
  <>
    <rect x="27" y="39" width="46" height="15" rx="7" fill={TINTA} />
    <rect x="33" y="43" width="12" height="7" rx="3" fill="#58e0ff" />
    <rect x="55" y="43" width="12" height="7" rx="3" fill="#58e0ff" />
  </>,
  <>
    <circle cx="38" cy="46" r="9" fill={TINTA} />
    <circle cx="62" cy="46" r="9" fill={TINTA} />
    <circle cx="38" cy="46" r="4.5" fill="#ffd34d" />
    <circle cx="62" cy="46" r="4.5" fill="#ffd34d" />
  </>,
  <>
    <path d="M26 38l21 8v8H31zM74 38l-21 8v8h16z" fill={TINTA} />
    <circle cx="39" cy="49" r="3.4" fill={ROJO} />
    <circle cx="61" cy="49" r="3.4" fill={ROJO} />
  </>,
  <>
    <circle cx="50" cy="45" r="12" fill={TINTA} />
    <circle cx="50" cy="45" r="7" fill={ROJO} />
    <circle cx="53" cy="42" r="2.2" fill="#fff" />
  </>,
  <>
    <rect x="28" y="38" width="17" height="15" rx="3" fill={TINTA} />
    <rect x="55" y="38" width="17" height="15" rx="3" fill={TINTA} />
    <path d="M32 46h9M59 46h9" stroke="#86f0bd" strokeWidth="4" />
  </>,
]

/** El robot-cerdo de quien no tiene foto. El mismo número da siempre el mismo (RF-611). */
export function DibujoRobot({ numero }: { numero: number }) {
  const { fondo, metal, cuerpo, techo, ojos, caja } = piezasDe(numero)
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill={FONDOS[fondo]} />
      <path d="M14 104q0-22 20-22h32q20 0 20 22z" fill={CUERPOS[cuerpo]} />
      <path d="M40 78h20v8H40z" fill={TINTA} />
      <path d="M24 40 17 17l22 11zM76 40l7-23-22 11z" fill={METALES[metal]} />
      <path d="M25 32l-3-9 9 4zM75 32l3-9-9 4z" fill={ROSA} />
      {TECHOS[techo]}
      <rect x="20" y="28" width="60" height="53" rx={CAJAS[caja]} fill={METALES[metal]} />
      <path d="M66 28q14 3 14 20v13q0 18-16 20 8-24 2-53z" fill={TINTA} opacity=".16" />
      <circle cx="26.5" cy="62" r="2.3" fill={TINTA} />
      <circle cx="73.5" cy="62" r="2.3" fill={TINTA} />
      {OJOS[ojos]}
      <ellipse cx="50" cy="65" rx="14" ry="9" fill={ROSA} />
      <ellipse cx="45" cy="65" rx="2.6" ry="4" fill={TINTA} />
      <ellipse cx="55" cy="65" rx="2.6" ry="4" fill={TINTA} />
      <path d="M38 77h24M44 75v4M50 75v4M56 75v4" stroke={TINTA} strokeWidth="2.2" />
    </svg>
  )
}
