import { describe, expect, it } from 'vitest'
import { calculateIndexedRentPure } from '../lib/indexation'
import { getRoomIndexation } from '../lib/data'

describe('calculateIndexedRentPure', () => {
  it('indexes rent correctly with known values', () => {
    // €500 base, startIndex 107.89, currentIndex 129.42
    const result = calculateIndexedRentPure(500, 107.89, 129.42)
    expect(result).toBeCloseTo(599.81, 1)
  })

  it('returns base rent when indices are equal', () => {
    const result = calculateIndexedRentPure(450, 120.5, 120.5)
    expect(result).toBe(450)
  })

  it('rounds to 2 decimal places', () => {
    const result = calculateIndexedRentPure(500, 100, 103.33)
    expect(result).toBe(516.65)
  })
})

describe('getRoomIndexation', () => {
  const room = { baseRent: 450, baseRentYear: 2024, monthlyRent: 500 }

  it('indexeert de basishuur vooruit met de officiële augustuscijfers', async () => {
    expect((await getRoomIndexation(room, '2026-2027'))?.indexedRent).toBe(474.91)
  })

  it('indexeert niet voor een schooljaar vóór of gelijk aan het basisjaar, of zonder basisjaar', async () => {
    expect(await getRoomIndexation({ ...room, baseRentYear: 2026 }, '2025-2026')).toBeNull()
    expect(await getRoomIndexation({ ...room, baseRentYear: 2026 }, '2026-2027')).toBeNull()
    expect(await getRoomIndexation({ ...room, baseRentYear: undefined }, '2026-2027')).toBeNull()
  })
})
