import type { Contract } from '../types'
import { TENANT_RETENTION_YEARS } from './legal'

/** A student lease ends on 30 June of the second year in "2024–2025". Null when the label is not parseable. */
export function contractEndDate(schoolYear: string): Date | null {
  const endYear = parseInt(schoolYear.split(/[–-]/)[1]?.trim() ?? '', 10)
  return Number.isNaN(endYear) ? null : new Date(endYear, 5, 30)
}

/** Contracts whose lease ended more than TENANT_RETENTION_YEARS ago: the landlord should clean them up (AVG art. 5.1.e). */
export function contractsPastRetention(contracts: Contract[], today = new Date(), years = TENANT_RETENTION_YEARS): Contract[] {
  return contracts.filter(contract => {
    const end = contractEndDate(contract.schoolYear)
    if (!end) return false
    const limit = new Date(end)
    limit.setFullYear(limit.getFullYear() + years)
    return today > limit
  })
}
