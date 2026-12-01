import { describe, expect, it } from 'vitest'
import { generateContractHtml, generateInspectionHtml } from '../lib/pdfDocuments'
import { CONTRACTS, PROPERTIES, ROOMS, STUDENTS, MOCK_LANDLORD_PROFILE } from '../lib/mockData'

const mockBundle = {
  contract: CONTRACTS[0],
  room: ROOMS[0],
  property: PROPERTIES[0],
  student: STUDENTS[0],
}

describe('generateContractHtml', () => {
  it('geeft een string terug', () => {
    expect(typeof generateContractHtml(mockBundle)).toBe('string')
  })

  it('gebruikt een witte documentachtergrond los van de app-styling', () => {
    const html = generateContractHtml(mockBundle)

    expect(html).toContain('html, body { background: #fff !important; }')
  })

  it('bevat de naam van de student', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('Emma Janssen')
  })

  it('bevat het adres van het pand', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('Lindestraat 12, 9000 Gent')
  })

  it('gebruikt de gemeente van het pand voor locatie-specifieke contractvelden', () => {
    const html = generateContractHtml({
      ...mockBundle,
      property: {
        ...PROPERTIES[0],
        street: 'Markt',
        number: '1',
        postalCode: '3000',
        city: 'Leuven',
      },
    })

    expect(html).toContain('Opgemaakt te Leuven')
    expect(html).toContain('Studentenbelasting (Stad Leuven)')
  })

  it('bevat de huurprijs', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('450')
  })

  it('laat de verhuurdersnaam leeg wanneer die nog niet is ingevuld', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('<span></span>')
  })

  it('verwijst naar een afzonderlijke plaatsbeschrijving zonder inspectietabel', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('afzonderlijke, tegensprekelijke')
    expect(html).toContain('maakt geen inline onderdeel uit van dit contract-PDF')
    expect(html).not.toContain('Aanrecht')
    expect(html).not.toContain('Rookmelder')
  })

  it('bevat de onderwijsinstelling van de student', () => {
    const html = generateContractHtml({
      ...mockBundle,
      student: { ...STUDENTS[0], institution: 'Universiteit Gent' },
    })
    expect(html).toContain('Universiteit Gent')
  })

  it('bevat het IBAN van de verhuurder in art. 5', () => {
    const html = generateContractHtml({
      ...mockBundle,
      landlord: {
        firstName: 'Geert',
        lastName: 'Vandenberghe',
        street: 'Veldstraat',
        number: '89',
        postalCode: '9000',
        city: 'Gent',
        phone: '0498 12 34 56',
        email: 'geert@test.be',
        ibanCountry: 'BE',
        iban: '12 3456 7890 1234',
      },
    })
    expect(html).toContain('BE12 3456 7890 1234')
    expect(html).toContain('Bankrekeningnummer')
    expect(html).not.toContain('BIC-nummer')
  })

  it('bevat de handtekening als data URL wanneer opgegeven', () => {
    const html = generateContractHtml({
      ...mockBundle,
      signatureDataUrl: 'data:image/png;base64,abc123',
    })
    expect(html).toContain('data:image/png;base64,abc123')
  })

  it('bevat handtekeningen van verhuurder en huurder wanneer opgegeven', () => {
    const html = generateContractHtml({
      ...mockBundle,
      landlordSignatureDataUrl: 'data:image/png;base64,landlord',
      studentSignatureDataUrl: 'data:image/png;base64,student',
    })

    expect(html).toContain('data:image/png;base64,landlord')
    expect(html).toContain('data:image/png;base64,student')
    expect(html).toContain('alt="Handtekening huurder"')
  })

  it('vult de verhuurder-datum in op dezelfde datum als de huurder wanneer het contract getekend is', () => {
    const html = generateContractHtml({
      ...mockBundle,
      contract: { ...CONTRACTS[0], signedAt: '2025-09-12T10:00:00.000Z' },
    })
    const matches = [...html.matchAll(/Datum: 12\/09\/2025/g)]
    expect(matches).toHaveLength(2)
  })

  it('laat beide datumvelden leeg wanneer het contract nog niet getekend is', () => {
    const html = generateContractHtml({
      ...mockBundle,
      contract: { ...CONTRACTS[0], signedAt: undefined },
    })
    const matches = [...html.matchAll(/Datum: _____ \/ _____ \/ _____/g)]
    expect(matches).toHaveLength(2)
  })

  it('voegt CONCEPT toe aan de documenttitel wanneer isConcept true is', () => {
    const html = generateContractHtml(mockBundle, { isConcept: true })
    expect(html).toContain('CONCEPT HUUROVEREENKOMST STUDENTENKAMER')
  })

  it('bevat geen CONCEPT prefix in de documenttitel zonder isConcept optie', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('HUUROVEREENKOMST STUDENTENKAMER')
    expect(html).not.toContain('CONCEPT HUUROVEREENKOMST')
  })

  it('toont wettelijke vertegenwoordiger als ondertekenaar bij een minderjarige student', () => {
    const html = generateContractHtml({
      ...mockBundle,
      student: STUDENTS.find(student => student.id === 's-demo-second-student')!,
      contract: { ...CONTRACTS[0], signedAt: '2025-09-14T10:00:00.000Z' },
    })

    expect(html).toContain('Handtekening wettelijke vertegenwoordiger van Senne Grobben')
    expect(html).toContain('Inge Grobben')
    expect(html).toContain('14/09/2025')
  })

  it('geeft elke huurder van een dubbele kamer een eigen handtekening (voogd voor de minderjarige)', () => {
    const html = generateContractHtml({
      ...mockBundle,
      student: STUDENTS.find(student => student.id === 's-demo-student')!,
      secondStudent: STUDENTS.find(student => student.id === 's-demo-second-student')!,
      studentSignatureDataUrl: 'data:image/png;base64,eerste',
      secondStudentSignatureDataUrl: 'data:image/png;base64,tweede',
    })

    expect(html).toContain('data:image/png;base64,eerste')
    expect(html).toContain('data:image/png;base64,tweede')
    expect(html).toContain('alt="Handtekening huurder"')
    expect(html).toContain('alt="Handtekening wettelijke vertegenwoordiger van Senne Grobben"')
    expect(html.match(/class="sign-line"/g)).toHaveLength(3)
  })

  it('vermeldt de wettelijke vertegenwoordiger bij de partijen en toont geboortedata als dd-mm-jjjj', () => {
    const minor = STUDENTS.find(student => student.id === 's-demo-second-student')!
    const html = generateContractHtml({ ...mockBundle, student: minor })
    const [year, month, day] = minor.dateOfBirth.split('-')

    expect(html).toContain('Minderjarig, vertegenwoordigd door:')
    expect(html).toContain(`${minor.guardianName} (wettelijke vertegenwoordiger)`)
    expect(html).toContain(`${day}-${month}-${year}`)
    expect(html).not.toContain(minor.dateOfBirth)
  })

  it('laat inspectietoestanden uit het contractdocument wanneer er items zijn', () => {
    const bundleWithInspection = {
      ...mockBundle,
      inspection: {
        id: 'i1',
        contractId: 'c1',
        type: 'start' as const,
        overviewPhotoUrls: [],
        createdAt: '2025-09-23',
      },
      inspectionItems: [
        {
          id: 'ii1',
          inspectionId: 'i1',
          category: 'Keuken',
          itemName: 'Aanrecht',
          condition: 'good' as const,
          photoUrl: undefined,
        },
        {
          id: 'ii2',
          inspectionId: 'i1',
          category: 'Badkamer',
          itemName: 'Douche',
          condition: 'moderate' as const,
          photoUrl: undefined,
        },
      ],
    }
    const html = generateContractHtml(bundleWithInspection)
    expect(html).not.toContain('Goed')
    expect(html).not.toContain('Matig')
    expect(html).not.toContain('Aanrecht')
    expect(html).not.toContain('Douche')
  })

  it('neemt inspectie-items niet meer inline op in het contractdocument', () => {
    const bundleWithKeys = {
      ...mockBundle,
      inspection: {
        id: 'i1',
        contractId: 'c1',
        type: 'start' as const,
        overviewPhotoUrls: [],
        createdAt: '2025-09-23',
      },
      inspectionItems: [
        {
          id: 'ii1',
          inspectionId: 'i1',
          category: 'Algemeen',
          itemName: 'Sleutels',
          condition: null,
          keyCount: 2,
          photoUrl: undefined,
        },
      ],
    }
    const html = generateContractHtml(bundleWithKeys)
    expect(html).not.toContain('2 stuks')
    expect(html).not.toContain('Sleutels')
  })

  it('toont "ANDERZIJDS, de HUURDER:" en één infoblok zonder tweede student', () => {
    const html = generateContractHtml(mockBundle)
    expect(html).toContain('ANDERZIJDS, de HUURDER:')
    expect(html).not.toContain('ANDERZIJDS, de HUURDERS:')
    expect(html).not.toContain('Huurder 1')
  })

  it('toont "ANDERZIJDS, de HUURDERS:" en twee volledige infoblokken met tweede student', () => {
    const html = generateContractHtml({
      ...mockBundle,
      secondStudent: STUDENTS[1],
    })
    expect(html).toContain('ANDERZIJDS, de HUURDERS:')
    expect(html).toContain('Huurder 1')
    expect(html).toContain('Huurder 2')
    expect(html).toContain('Janssen, Emma')
    expect(html).toContain('Pieters, Liam')
    expect(html).toContain('liam.pieters@student.ugent.be')
  })
})

describe('generateContractHtml — prijssnapshot per contract', () => {
  it('gebruikt de eigen contractwaarden i.p.v. de huidige kamerprijzen wanneer aanwezig', () => {
    const html = generateContractHtml({
      ...mockBundle,
      contract: { ...CONTRACTS[0], monthlyRent: 500, fixedCosts: 75, studentTax: 15 },
    })
    const text = html.replace(/\u00a0/g, ' ')
    expect(text).toContain('€ 500,00 per maand')
    expect(text).toContain('Vaste kosten per maand: € 75,00')
    expect(text).toContain('Studentenbelasting (Stad Gent): € 15,00 per maand')
    // The room's deposit (€ 900) is not 2 × the contract rent, so the contract must not claim it is.
    expect(text).toContain('De huurwaarborg bedraagt <strong>€ 900,00</strong>')
    expect(text).not.toContain('2 × € 500,00')
  })

  it('noemt "twee maanden huurprijs" alleen als de waarborg precies twee maanden huur is', () => {
    const html = generateContractHtml({
      ...mockBundle,
      contract: { ...CONTRACTS[0], monthlyRent: 450 },
    })
    expect(html.replace(/\u00a0/g, ' ')).toContain('(twee maanden huurprijs: 2 × € 450,00)')
  })

  it('valt terug op de huidige kamerprijzen wanneer het contract geen snapshot heeft', () => {
    const html = generateContractHtml({
      ...mockBundle,
      contract: { ...CONTRACTS[0], monthlyRent: undefined, fixedCosts: undefined, studentTax: undefined },
    })
    expect(html.replace(/\u00a0/g, ' ')).toContain(`€ ${ROOMS[0].monthlyRent},00 per maand`)
  })
})

describe('generateInspectionHtml', () => {
  it('maakt een apart plaatsbeschrijvingsdocument met sleutelaantal', () => {
    const html = generateInspectionHtml({
      title: 'Startplaatsbeschrijving',
      type: 'start',
      createdAt: '2025-09-15T10:00:00.000Z',
      overviewPhotoUrls: ['data:image/png;base64,overview'],
      items: [
        {
          category: 'Algemeen',
          itemName: 'Sleutels',
          condition: null,
          keyCount: 3,
          meterValue: null,
          meterUnit: null,
          photoUrl: null,
        },
      ],
    })

    expect(html).toContain('<title>Startplaatsbeschrijving</title>')
    expect(html).toContain('Startplaatsbeschrijving')
    expect(html).toContain('15/9/2025')
    expect(html).toContain('Sleutels')
    expect(html).toContain('3 stuks')
    expect(html).toContain('data:image/png;base64,overview')
  })

  it('toont meterstand met eenheid in plaats van conditie of stuks', () => {
    const html = generateInspectionHtml({
      title: 'Startplaatsbeschrijving',
      type: 'start',
      createdAt: '2025-09-15T10:00:00.000Z',
      overviewPhotoUrls: [],
      items: [
        {
          category: 'Algemeen',
          itemName: 'Elektriciteitsmeter',
          condition: null,
          keyCount: null,
          meterValue: 1234,
          meterUnit: 'kWh',
          photoUrl: null,
        },
      ],
    })

    expect(html).toContain('Elektriciteitsmeter')
    expect(html).toContain('1.234 kWh')
  })

  it('identificeert het gehuurde goed en de partijen, met de voogd als ondertekenaar voor een minderjarige', () => {
    const minor = STUDENTS.find(student => student.id === 's-demo-second-student')!
    const html = generateInspectionHtml({
      title: 'Startplaatsbeschrijving',
      type: 'start',
      overviewPhotoUrls: [],
      items: [{ category: 'Algemeen', itemName: 'Watermeter', condition: null, keyCount: null, meterValue: 87.25, meterUnit: 'm³', photoUrl: null }],
      parties: { property: mockBundle.property, room: mockBundle.room, landlord: MOCK_LANDLORD_PROFILE, tenants: [minor] },
    })

    expect(html).toContain(`kamer ${mockBundle.room.roomNumber}`)
    expect(html).toContain(mockBundle.property.city)
    expect(html).toContain(MOCK_LANDLORD_PROFILE.lastName)
    expect(html).toContain(`vertegenwoordigd door ${minor.guardianName}`)
    expect(html).toContain('Handtekening wettelijke vertegenwoordiger van')
    expect(html).toContain('87,25 m³')
  })
})

describe('generateContractHtml — bedragformaat', () => {
  it('toont een geïndexeerde huur met komma en centen, zonder float-ruis', () => {
    const html = generateContractHtml({
      ...mockBundle,
      contract: { ...CONTRACTS[0], monthlyRent: 463.47, fixedCosts: 30.1, studentTax: 12 },
    }).replace(/\u00a0/g, ' ')
    expect(html).toContain('€ 463,47 per maand')
    expect(html).toContain('Totaal maandelijkse betaling: € 493,57')
    expect(html).toContain('(€ 926,94)')
    expect(html).not.toContain('463.47')
    expect(html).not.toMatch(/493\.5700/)
  })
})

describe("generateInspectionHtml — escaping van foto-URL's", () => {
  it("escapet aanhalingstekens in overzichts- en itemfoto's", () => {
    const evil = 'x" onerror="alert(1)'
    const html = generateInspectionHtml({
      title: 'Start',
      type: 'start',
      overviewPhotoUrls: [evil],
      items: [{ category: 'Keuken', itemName: 'Vloer', condition: 'good', keyCount: null, meterValue: null, meterUnit: null, photoUrl: evil }],
    })
    expect(html).not.toContain('onerror="alert(1)')
    expect(html.match(/x&quot; onerror=&quot;alert\(1\)/g)).toHaveLength(2)
  })
})

describe('generateContractHtml — escaping van handtekeningen', () => {
  it('escapet de src van beide handtekeningen', () => {
    const html = generateContractHtml({
      ...mockBundle,
      landlordSignatureDataUrl: 'a"><script>alert(1)</script>',
      studentSignatureDataUrl: 'b" onerror="alert(2)',
    })
    expect(html).not.toContain('<script>alert(1)')
    expect(html).not.toContain('onerror="alert(2)')
  })
})
