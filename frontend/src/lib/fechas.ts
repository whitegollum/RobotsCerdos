const dia = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Madrid',
})

export const fecha = (instante: string): string => dia.format(new Date(instante))

const reloj = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })

/** La del móvil de quien mira. */
export const hora = (instante: number): string => reloj.format(instante)
