import { describe, expect, it } from 'vitest'
import { formatEuro, formatEuroCents, formatSchoolYear } from '../lib/format'

describe('formatEuro', () => {
  it('toont gehele bedragen zonder centen', () => {
    expect(formatEuro(450).replace(/\s/g, ' ')).toBe('€ 450')
  })

  it('toont centen met komma en duizendtallen met punt', () => {
    expect(formatEuro(1234.5).replace(/\s/g, ' ')).toBe('€ 1.234,50')
  })
})

describe('formatEuroCents', () => {
  it('toont altijd twee decimalen met komma', () => {
    expect(formatEuroCents(450).replace(/\s/g, ' ')).toBe('€ 450,00')
    expect(formatEuroCents(463.47).replace(/\s/g, ' ')).toBe('€ 463,47')
  })

  it('rondt float-ruis af', () => {
    expect(formatEuroCents(463.47 + 30.1).replace(/\s/g, ' ')).toBe('€ 493,57')
  })
})

describe('formatSchoolYear', () => {
  it('toont een schooljaar met een gewoon koppelteken', () => {
    expect(formatSchoolYear('2025–2026')).toBe('2025-2026')
    expect(formatSchoolYear('2025-2026')).toBe('2025-2026')
  })
})
