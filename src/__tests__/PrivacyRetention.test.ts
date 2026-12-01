import { describe, expect, it } from 'vitest'
import type { User } from '@supabase/supabase-js'
import { contractEndDate, contractsPastRetention } from '../lib/retention'
import { needsGoogleConsentRecord } from '../lib/consent'
import { collectStorageReferences } from '../lib/data'
import { generateContractHtml } from '../lib/pdfDocuments'
import { TENANT_RETENTION_YEARS } from '../lib/legal'
import { CONTRACTS, MOCK_LANDLORD_PROFILE, PROPERTIES, ROOMS, STUDENTS } from '../lib/mockData'
import type { Contract } from '../types'

const contract = (schoolYear: string) => ({ ...CONTRACTS[0], id: schoolYear, schoolYear }) as Contract

describe('bewaartermijn huurdersgegevens', () => {
  it('een studentenhuur eindigt op 30 juni van het tweede jaar', () => {
    expect(contractEndDate('2024–2025')).toEqual(new Date(2025, 5, 30))
    expect(contractEndDate('2024-2025')).toEqual(new Date(2025, 5, 30))
    expect(contractEndDate('onzin')).toBeNull()
  })

  it('meldt enkel contracten die langer dan de termijn afgelopen zijn', () => {
    const today = new Date(2031, 0, 1) // 1 januari 2031
    const result = contractsPastRetention([contract('2024–2025'), contract('2025–2026'), contract('2030–2031')], today, 5)
    expect(result.map(c => c.schoolYear)).toEqual(['2024–2025'])
  })
})

describe('akkoord bij aanmelden met Google', () => {
  const user = (app: Record<string, unknown>, meta: Record<string, unknown> = {}) =>
    ({ id: 'u', app_metadata: app, user_metadata: meta }) as unknown as User

  it('legt het akkoord vast voor een Google-account zonder versie', () => {
    expect(needsGoogleConsentRecord(user({ provider: 'google', providers: ['google'] }))).toBe(true)
  })

  it('laat accounts met versie of zonder Google ongemoeid', () => {
    expect(needsGoogleConsentRecord(user({ providers: ['google'] }, { terms_version: '2026-11-28' }))).toBe(false)
    expect(needsGoogleConsentRecord(user({ provider: 'email', providers: ['email'] }))).toBe(false)
  })
})

describe('export', () => {
  it('vindt elke storage-verwijzing, ook genest', () => {
    const refs = collectStorageReferences({
      students: [{ photo_url: 'storage://student-photos/u/a.jpg' }],
      contracts: [{ landlord_signature_url: 'storage://contract-signatures/u/c/l.png', notes: 'gewone tekst' }],
      inspections: [{ overview_photo_urls: ['storage://inspection-photos/u/o.jpg', 'storage://inspection-photos/u/o.jpg'] }],
    })
    expect([...refs].sort()).toEqual([
      'storage://contract-signatures/u/c/l.png',
      'storage://inspection-photos/u/o.jpg',
      'storage://student-photos/u/a.jpg',
    ])
  })
})

describe('huurcontract informeert de huurder (art. 13 AVG)', () => {
  it('bevat een artikel over persoonsgegevens met bewaartermijn en GBA', () => {
    const html = generateContractHtml({
      contract: CONTRACTS[0], room: ROOMS[0], property: PROPERTIES[0], student: STUDENTS[0], landlord: MOCK_LANDLORD_PROFILE,
    })
    expect(html).toContain('Art. 19. PERSOONSGEGEVENS')
    expect(html).toContain(`${TENANT_RETENTION_YEARS} jaar na het einde van de huur`)
    expect(html).toContain('Gegevensbeschermingsautoriteit')
    expect(html).toContain('Art. 20. SLOTBEPALINGEN')
  })
})

describe('datumweergave', () => {
  it('toont ISO-datums als dag-maand-jaar', async () => {
    const { formatIsoDate } = await import('../lib/format')
    const { LEGAL_VERSION_LABEL } = await import('../lib/legal')
    expect(formatIsoDate('2026-12-01')).toBe('01-12-2026')
    expect(formatIsoDate('2026-12-01T10:00:00.000Z')).toBe('01-12-2026')
    expect(formatIsoDate('geen datum')).toBe('geen datum')
    expect(LEGAL_VERSION_LABEL).toMatch(/^\d{2}-\d{2}-\d{4}$/)
  })
})
