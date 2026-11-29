import { describe, expect, it } from 'vitest'
import { addSchoolYear, createContractRenewal, getAvailableRoomsForNewContract, getAvailableRoomsForRenewal, getContractBundleData, getContracts, getDashboardRowsData, getInspectionCategories, getSchoolYears, isAlreadyRenewed, nextSchoolYear, saveInspectionCategories } from '../lib/data'
import { DEFAULT_INSPECTION_CATEGORIES } from '../lib/mockData'

describe('isAlreadyRenewed', () => {
  const base = { roomId: 'r1', status: 'draft' as const, createdAt: '2026-01-01' }
  const previous = { ...base, id: 'c1', schoolYear: '2026–2027', studentId: 's1', secondStudentId: 's2' }

  it('ziet een bestaande verlenging van een van beide huurders', () => {
    const renewal = { ...base, id: 'c2', schoolYear: '2027–2028', studentId: 's2' }
    expect(isAlreadyRenewed([previous, renewal], previous, '2027–2028')).toBe(true)
  })

  it('laat verlengen toe als er voor dat schooljaar nog niets is', () => {
    const other = { ...base, id: 'c3', schoolYear: '2027–2028', studentId: 's9' }
    expect(isAlreadyRenewed([previous, other], previous, '2027–2028')).toBe(false)
  })
})

describe('getContractBundleData', () => {
  it('lost de tweede student op wanneer secondStudentId gezet is', async () => {
    const bundle = await getContractBundleData('c-demo-student')

    expect(bundle?.secondStudent?.firstName).toBe('Senne')
    expect(bundle?.secondStudent?.lastName).toBe('Grobben')
  })

  it('laat secondStudent ongedefinieerd wanneer er geen tweede student is', async () => {
    const bundle = await getContractBundleData('c1')

    expect(bundle?.secondStudent).toBeUndefined()
  })
})

describe('getDashboardRowsData', () => {
  it('combineert de namen van beide studenten in de rij', async () => {
    const rows = await getDashboardRowsData('p1', '2025–2026')
    const row = rows.find(r => r.contractId === 'c-demo-student')

    expect(row?.secondFirstName).toBe('Senne')
    expect(row?.secondLastName).toBe('Grobben')
  })

  it('laat secondFirstName/secondLastName ongedefinieerd zonder tweede student', async () => {
    const rows = await getDashboardRowsData('p1', '2025–2026')
    const row = rows.find(r => r.contractId === 'c1')

    expect(row?.secondFirstName).toBeUndefined()
    expect(row?.secondLastName).toBeUndefined()
  })
})

describe('getInspectionCategories', () => {
  it('geeft DEFAULT_INSPECTION_CATEGORIES terug in demo-modus', async () => {
    const categories = await getInspectionCategories('p1')
    expect(categories).toEqual(DEFAULT_INSPECTION_CATEGORIES)
  })
})

describe('saveInspectionCategories', () => {
  it('doet niets in demo-modus (geen Supabase)', async () => {
    await expect(saveInspectionCategories('p1', DEFAULT_INSPECTION_CATEGORIES)).resolves.toBeUndefined()
  })
})

describe('getContracts', () => {
  it('geeft de prijssnapshot van elk contract door', async () => {
    const contracts = await getContracts()
    const c1 = contracts.find(c => c.id === 'c1')

    expect(c1?.monthlyRent).toBe(450)
    expect(c1?.fixedCosts).toBe(60)
    expect(c1?.studentTax).toBe(12)
  })
})

describe('nextSchoolYear', () => {
  it('telt beide jaartallen op met 1', () => {
    expect(nextSchoolYear('2025–2026')).toBe('2026–2027')
  })

  it('geeft de input ongewijzigd terug bij een onverwacht formaat', () => {
    expect(nextSchoolYear('onbekend')).toBe('onbekend')
  })
})

describe('getAvailableRoomsForRenewal', () => {
  it('geeft alle kamers van het pand terug voor een schooljaar zonder contracten', async () => {
    const rooms = await getAvailableRoomsForRenewal('p1', '2026–2027', 'c1')

    expect(rooms.map(r => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'])
  })

  it('sluit volle kamers uit, telt het te verlengen contract zelf niet mee', async () => {
    const rooms = await getAvailableRoomsForRenewal('p1', '2025–2026', 'c1')

    expect(rooms.map(r => r.id)).toEqual(['r1', 'r3'])
  })

  it('telt concepten en beide studenten van een dubbele kamer mee, behalve het eigen contract', async () => {
    const rooms = await getAvailableRoomsForRenewal('p1', '2025–2026', 'c-demo-student')

    expect(rooms.map(r => r.id)).toEqual(['r3', 'r6'])
  })
})

describe('getAvailableRoomsForNewContract', () => {
  it('geeft alle kamers van het pand terug voor een schooljaar zonder contracten', async () => {
    const rooms = await getAvailableRoomsForNewContract('p1', '2026–2027')

    expect(rooms.map(r => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'])
  })

  it('sluit volle kamers uit voor een schooljaar met contracten', async () => {
    const rooms = await getAvailableRoomsForNewContract('p1', '2025–2026')

    expect(rooms.map(r => r.id)).toEqual(['r3'])
  })

  it('geeft geen kamers van andere panden terug', async () => {
    const rooms = await getAvailableRoomsForNewContract('p2', '2025–2026')

    expect(rooms).toEqual([])
  })
})

describe('createContractRenewal', () => {
  it('doet niets en geeft null terug in demo-modus', async () => {
    await expect(createContractRenewal({
      previousContractId: 'c1',
      roomId: 'r1',
      schoolYear: '2026–2027',
      monthlyRent: 450,
      fixedCosts: 60,
      studentTax: 12,
    })).resolves.toBeNull()
  })
})

describe('getSchoolYears', () => {
  it('geeft de schooljaren met contracten plus het huidige schooljaar terug in demo-modus', async () => {
    const years = await getSchoolYears()

    expect(years).toEqual(['2025–2026'])
  })
})

describe('addSchoolYear', () => {
  it('geeft null terug in demo-modus', async () => {
    await expect(addSchoolYear('2028–2029')).resolves.toBeNull()
  })
})
