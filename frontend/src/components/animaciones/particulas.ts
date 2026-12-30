type Forma = 'chispa' | 'humo' | 'pieza' | 'confeti' | 'onda'

interface Particula {
  forma: Forma
  x: number
  y: number
  vx: number
  vy: number
  radio: number
  color: string
  giro: number
  vGiro: number
  /** De 1 a 0. */
  vida: number
  gasto: number
}

const azar = (de: number, a: number) => de + Math.random() * (a - de)

/** Cuánto pesa cada forma: el humo y la onda no caen. */
const CAIDA: Record<Forma, number> = { chispa: 560, pieza: 560, confeti: 260, humo: 0, onda: 0 }

/**
 * Lo que salta por los aires. Se pinta en un lienzo del tamaño de la ventana y no del árbol: el de 64
 * robots sería enorme en un móvil.
 */
export class Particulas {
  private vivas: Particula[] = []
  private cuadro = 0
  private readonly pincel: CanvasRenderingContext2D | null

  constructor(
    private readonly lienzo: HTMLCanvasElement,
    private readonly arbol: HTMLElement,
  ) {
    this.pincel = lienzo.getContext('2d')
  }

  borrar() {
    this.vivas = []
  }

  onda(x: number, y: number, radio: number, color: string) {
    this.poner({
      forma: 'onda',
      x,
      y,
      vx: 0,
      vy: 0,
      radio,
      color,
      giro: 0,
      vGiro: 0,
      vida: 1,
      gasto: 2.4,
    })
  }

  estela(x: number, y: number, color: string) {
    this.poner({
      forma: 'chispa',
      x,
      y,
      vx: azar(-20, 20),
      vy: azar(-120, -40),
      radio: azar(2, 3.5),
      color,
      giro: 0,
      vGiro: 0,
      vida: 1,
      gasto: 2.4,
    })
  }

  soltar(
    forma: 'chispa' | 'humo' | 'pieza' | 'confeti',
    { x, y }: { x: number; y: number },
    cuantas: number,
    fuerza: number,
    colores: string[],
  ) {
    for (let i = 0; i < cuantas; i++) {
      const giro = azar(0, 2 * Math.PI)
      const v = azar(0.25, 1) * fuerza
      this.poner({
        forma,
        x,
        y,
        vx: Math.cos(giro) * v,
        vy: Math.sin(giro) * v - (forma === 'humo' ? 20 : fuerza * 0.25),
        radio: forma === 'chispa' ? azar(1.5, 3) : forma === 'humo' ? azar(8, 20) : azar(4, 10),
        color: colores[i % colores.length] ?? '',
        giro,
        vGiro: azar(-12, 12),
        vida: 1,
        gasto: 1 / azar(0.5, forma === 'confeti' ? 2.2 : 1.05),
      })
    }
  }

  private poner(particula: Particula) {
    this.vivas.push(particula)
    if (this.cuadro === 0) {
      this.ajustar()
      this.cuadro = requestAnimationFrame(this.primero)
    }
  }

  private ajustar() {
    const densidad = Math.min(2, window.devicePixelRatio || 1)
    this.lienzo.width = window.innerWidth * densidad
    this.lienzo.height = window.innerHeight * densidad
    this.pincel?.scale(densidad, densidad)
  }

  private readonly primero = (ahora: number) => {
    this.pintar(ahora, ahora)
  }

  private pintar(antes: number, ahora: number) {
    const g = this.pincel
    if (!g || !this.lienzo.isConnected) {
      this.vivas = []
      this.cuadro = 0
      return
    }
    // Tras un parón no dan un salto
    const s = Math.min(0.04, (ahora - antes) / 1000)
    g.clearRect(0, 0, this.lienzo.width, this.lienzo.height)
    this.vivas = this.vivas.filter((p) => (p.vida -= p.gasto * s) > 0)
    // El árbol se mueve con la página, y el lienzo no
    const { left, top } = this.arbol.getBoundingClientRect()
    g.save()
    g.translate(left, top)
    for (const p of this.vivas) {
      p.x += p.vx * s
      p.y += p.vy * s
      p.giro += p.vGiro * s
      p.vy += CAIDA[p.forma] * s
      p.vx *= 1 - 1.6 * s
      dibujar(g, p)
    }
    g.restore()
    this.cuadro =
      this.vivas.length > 0
        ? requestAnimationFrame((luego) => {
            this.pintar(ahora, luego)
          })
        : 0
  }
}

function dibujar(g: CanvasRenderingContext2D, p: Particula) {
  g.globalAlpha = Math.min(1, p.vida * (p.forma === 'humo' ? 0.55 : 1.8))
  g.fillStyle = g.strokeStyle = p.color
  g.beginPath()
  switch (p.forma) {
    case 'onda':
      g.lineWidth = 10 * p.vida + 1
      g.arc(p.x, p.y, p.radio * (1 - p.vida ** 2), 0, 2 * Math.PI)
      g.stroke()
      return
    case 'chispa':
      g.lineWidth = p.radio
      g.lineCap = 'round'
      g.moveTo(p.x, p.y)
      g.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045)
      g.stroke()
      return
    case 'humo':
      g.arc(p.x, p.y, p.radio * (1.7 - p.vida), 0, 2 * Math.PI)
      g.fill()
      return
    case 'pieza':
    case 'confeti':
      g.save()
      g.translate(p.x, p.y)
      g.rotate(p.giro)
      if (p.forma === 'confeti') g.rect(-p.radio / 2, -p.radio / 4, p.radio, p.radio / 2)
      else if (p.radio > 8) tuerca(g, p.radio)
      else {
        g.moveTo(-p.radio, p.radio * 0.6)
        g.lineTo(p.radio, p.radio * 0.3)
        g.lineTo(0, -p.radio)
      }
      g.fill()
      g.restore()
  }
}

function tuerca(g: CanvasRenderingContext2D, radio: number) {
  for (let i = 0; i < 6; i++) {
    const giro = (i * Math.PI) / 3
    g.lineTo(Math.cos(giro) * radio * 0.7, Math.sin(giro) * radio * 0.7)
  }
  g.closePath()
  g.arc(0, 0, radio * 0.3, 0, 2 * Math.PI, true)
}
