import { expect, it } from 'vitest'
import { fecha } from './fechas'

it('da el día de Madrid, no el de UTC', () => {
  expect(fecha('2026-12-29T23:30:00Z')).toBe('30 de diciembre de 2026')
  expect(fecha('2026-07-01T21:59:00Z')).toBe('1 de julio de 2026')
})
