import type { Contract, Inspection, InspectionItem, InspectionTemplateCategory, LandlordProfile, Property, Room, Student, StudentDashboardRow } from '../types'

export const SCHOOL_YEARS = ['2025–2026']

export const PROPERTIES: Property[] = [
  { id: 'p1', name: 'Residentie De Linde', street: 'Lindestraat', number: '12', postalCode: '9000', city: 'Gent', createdAt: '2024-08-01', indexationEnabled: true },
  { id: 'p2', name: 'Kot Guldensporenstraat', street: 'Guldensporenstraat', number: '45', postalCode: '9000', city: 'Gent', createdAt: '2024-08-01', indexationEnabled: true },
]

export const ROOMS: Room[] = [
  { id: 'r1', propertyId: 'p1', roomNumber: '01', roomType: 'single', monthlyRent: 450, studentTax: 12, fixedCosts: 60, deposit: 900, baseRent: 450, baseRentYear: 2024 },
  { id: 'r2', propertyId: 'p1', roomNumber: '02', roomType: 'single', monthlyRent: 470, studentTax: 12, fixedCosts: 60, deposit: 940, baseRent: 470, baseRentYear: 2024 },
  { id: 'r3', propertyId: 'p1', roomNumber: '03', roomType: 'studio', monthlyRent: 550, studentTax: 12, fixedCosts: 80, deposit: 1100, baseRent: 550, baseRentYear: 2024 },
  { id: 'r4', propertyId: 'p1', roomNumber: '04', roomType: 'single', monthlyRent: 450, studentTax: 12, fixedCosts: 60, deposit: 900, baseRent: 450, baseRentYear: 2024 },
  { id: 'r5', propertyId: 'p1', roomNumber: '05', roomType: 'single', monthlyRent: 460, studentTax: 12, fixedCosts: 60, deposit: 920, baseRent: 460, baseRentYear: 2024 },
  { id: 'r6', propertyId: 'p1', roomNumber: '06', roomType: 'double', monthlyRent: 600, studentTax: 24, fixedCosts: 80, deposit: 1200, baseRent: 600, baseRentYear: 2024 },
  { id: 'r7', propertyId: 'p1', roomNumber: '07', roomType: 'single', monthlyRent: 450, studentTax: 12, fixedCosts: 60, deposit: 900, baseRent: 450, baseRentYear: 2024 },
]

export const STUDENTS: Student[] = [
  { id: 's1', firstName: 'Emma', lastName: 'Janssen', email: 'emma.janssen@student.ugent.be', phone: '0470 11 22 33', dateOfBirth: '2005-03-14', institution: 'Universiteit Gent', faculty: 'Faculteit Ingenieurswetenschappen', studentNumber: '202401234', residenceStreet: 'Kerkstraat', residenceNumber: '22', residencePostalCode: '9200', residenceCity: 'Dendermonde', createdAt: '2025-08-15' },
  { id: 's2', firstName: 'Liam', lastName: 'Pieters', email: 'liam.pieters@student.ugent.be', phone: '0471 44 55 66', dateOfBirth: '2004-07-22', institution: 'Universiteit Gent', faculty: 'Faculteit Economie', studentNumber: '202401235', residenceStreet: 'Molenstraat', residenceNumber: '5', residencePostalCode: '9000', residenceCity: 'Gent', createdAt: '2025-08-16' },
  { id: 's3', firstName: 'Sara', lastName: 'Bogaert', email: 'sara.bogaert@student.ugent.be', phone: '0472 77 88 99', dateOfBirth: '2005-11-03', institution: 'Hogeschool Gent', faculty: 'Faculteit Gezondheid', studentNumber: '202401236', residenceStreet: 'Gentstraat', residenceNumber: '88', residencePostalCode: '9800', residenceCity: 'Deinze', createdAt: '2025-08-17' },
  { id: 's4', firstName: 'Noah', lastName: 'De Smedt', email: 'noah.desmedt@student.ugent.be', phone: '0473 00 11 22', dateOfBirth: '2004-05-18', institution: 'Universiteit Gent', faculty: 'Faculteit Recht', studentNumber: '202401237', residenceStreet: 'Stationslaan', residenceNumber: '12', residencePostalCode: '9300', residenceCity: 'Aalst', createdAt: '2025-08-18' },
  { id: 's5', firstName: 'Fien', lastName: 'Vandenberghe', email: 'fien.vandenberghe@student.ugent.be', phone: '0474 33 44 55', dateOfBirth: '2005-09-27', institution: 'Universiteit Gent', faculty: 'Faculteit Wetenschappen', studentNumber: '202401238', residenceStreet: 'Dorpsstraat', residenceNumber: '3', residencePostalCode: '9830', residenceCity: 'Sint-Martens-Latem', createdAt: '2025-08-19' },
  { id: 's-demo-student', firstName: 'Vincent', lastName: 'Grobben', email: 'vincent.grobben@example.com', phone: '0470 00 00 00', dateOfBirth: '2005-01-01', institution: 'Hogeschool Gent', faculty: '', studentNumber: 'DEMO-001', residenceStreet: 'Teststraat', residenceNumber: '1', residencePostalCode: '9000', residenceCity: 'Gent', createdAt: '2025-08-23' },
  { id: 's-demo-second-student', firstName: 'Senne', lastName: 'Grobben', email: 'senne.grobben@example.com', phone: '0470 00 00 01', dateOfBirth: '2010-02-15', institution: 'Hogeschool Gent', faculty: '', studentNumber: 'DEMO-002', residenceStreet: 'Teststraat', residenceNumber: '1', residencePostalCode: '9000', residenceCity: 'Gent', guardianName: 'Inge Grobben', guardianEmail: 'inge.grobben@example.com', guardianPhone: '0470 00 00 02', createdAt: '2025-08-23' },
]

export const DEFAULT_INSPECTION_CATEGORIES: InspectionTemplateCategory[] = [
  {
    id: 'kitchen',
    label: 'Keuken',
    items: [
      { name: 'Aanrecht', type: 'condition' },
      { name: 'Gootsteen & kraan', type: 'condition' },
      { name: 'Oven/kookplaat', type: 'condition' },
      { name: 'Koelkast', type: 'condition' },
      { name: 'Microgolf', type: 'condition' },
      { name: 'Kasten', type: 'condition' },
      { name: 'Vloer', type: 'condition' },
    ],
  },
  {
    id: 'bathroom',
    label: 'Badkamer',
    items: [
      { name: 'Wastafel & kraan', type: 'condition' },
      { name: 'Douche/bad', type: 'condition' },
      { name: 'Toilet', type: 'condition' },
      { name: 'Toiletbril', type: 'condition' },
      { name: 'Spiegel', type: 'condition' },
      { name: 'Afvoer', type: 'condition' },
      { name: 'Vloer', type: 'condition' },
    ],
  },
  {
    id: 'living',
    label: 'Kamer',
    items: [
      { name: 'Vloer', type: 'condition' },
      { name: 'Muren', type: 'condition' },
      { name: 'Plafond', type: 'condition' },
      { name: 'Raam/ramen', type: 'condition' },
      { name: 'Gordijnen/rolgordijnen', type: 'condition' },
      { name: 'Deur', type: 'condition' },
      { name: 'Kledingkast', type: 'condition' },
    ],
  },
  {
    id: 'hall',
    label: 'Inkom',
    items: [
      { name: 'Vloer', type: 'condition' },
      { name: 'Muren', type: 'condition' },
      { name: 'Voordeur', type: 'condition' },
      { name: 'Brievenbus', type: 'condition' },
      { name: 'Deurbel', type: 'condition' },
    ],
  },
  {
    id: 'general',
    label: 'Algemeen',
    items: [
      { name: 'Verwarming', type: 'condition' },
      { name: 'Elektriciteitsmeter', type: 'meter', unit: 'kWh' },
      { name: 'Gasmeter', type: 'meter', unit: 'm³' },
      { name: 'Watermeter', type: 'meter', unit: 'm³' },
      { name: 'Rookmelder', type: 'condition' },
      { name: 'Sleutels', type: 'count' },
    ],
  },
]

export const MOCK_LANDLORD_PROFILE: LandlordProfile = {
  firstName: '',
  lastName: '',
  street: '',
  number: '',
  postalCode: '',
  city: '',
  phone: '',
  email: '',
  ibanCountry: 'BE',
  iban: '',
}

export const CONTRACTS: Contract[] = [
  { id: 'c1', roomId: 'r1', schoolYear: '2025–2026', studentId: 's1', status: 'signed', createdAt: '2025-08-20', signedAt: '2025-09-12T10:00:00.000Z', monthlyRent: 450, fixedCosts: 60, studentTax: 12 },
  { id: 'c2', roomId: 'r2', schoolYear: '2025–2026', studentId: 's2', status: 'signed', createdAt: '2025-08-20', signedAt: '2025-09-12T10:00:00.000Z', monthlyRent: 470, fixedCosts: 60, studentTax: 12 },
  { id: 'c3', roomId: 'r4', schoolYear: '2025–2026', studentId: 's3', status: 'sent', createdAt: '2025-08-21', signedAt: '2025-09-13T10:00:00.000Z', sentAt: '2025-09-13T10:05:00.000Z', monthlyRent: 450, fixedCosts: 60, studentTax: 12 },
  { id: 'c4', roomId: 'r5', schoolYear: '2025–2026', studentId: 's4', status: 'draft', createdAt: '2025-08-22', monthlyRent: 460, fixedCosts: 60, studentTax: 12 },
  { id: 'c5', roomId: 'r7', schoolYear: '2025–2026', studentId: 's5', status: 'signed', createdAt: '2025-08-22', monthlyRent: 450, fixedCosts: 60, studentTax: 12 },
  { id: 'c-demo-student', roomId: 'r6', schoolYear: '2025–2026', studentId: 's-demo-student', secondStudentId: 's-demo-second-student', status: 'sent', createdAt: '2025-08-23', signedAt: '2025-09-14T10:00:00.000Z', sentAt: '2025-09-14T10:05:00.000Z', monthlyRent: 600, fixedCosts: 80, studentTax: 24 },
]

export function getDashboardRows(propertyId: string, schoolYear: string): StudentDashboardRow[] {
  const propertyRooms = ROOMS.filter(r => r.propertyId === propertyId)
  const roomIds = new Set(propertyRooms.map(r => r.id))
  const activeContracts = CONTRACTS.filter(c => roomIds.has(c.roomId) && c.schoolYear === schoolYear)

  return activeContracts.map(contract => {
    const student = STUDENTS.find(s => s.id === contract.studentId)!
    const secondStudent = contract.secondStudentId ? STUDENTS.find(s => s.id === contract.secondStudentId) : undefined
    const room = ROOMS.find(r => r.id === contract.roomId)!
    return {
      studentId: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      roomNumber: room.roomNumber,
      contractId: contract.id,
      secondFirstName: secondStudent?.firstName,
      secondLastName: secondStudent?.lastName,
    }
  }).sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))
}

// Official Statbel gezondheidsindex (2013 = 100), August values.
export const MOCK_HEALTH_INDEX = [
  { year: 2024, month: 8, value: 132.94 },
  { year: 2025, month: 8, value: 135.64 },
  { year: 2026, month: 8, value: 140.30 },
]

export const MOCK_INSPECTIONS: Inspection[] = [
  {
    id: 'i1',
    contractId: 'c1',
    type: 'start',
    overviewPhotoUrls: [],
    createdAt: '2025-09-15T10:00:00.000Z',
  },
  {
    id: 'i2',
    contractId: 'c4',
    type: 'start',
    overviewPhotoUrls: [],
    createdAt: '2025-09-16T10:00:00.000Z',
  },
]

export const MOCK_INSPECTION_ITEMS: InspectionItem[] = [
  { id: 'ii1', inspectionId: 'i1', category: 'Kamer', itemName: 'Vloer', condition: 'good', photoUrl: undefined },
  { id: 'ii2', inspectionId: 'i1', category: 'Kamer', itemName: 'Muren', condition: 'moderate', photoUrl: undefined },
  { id: 'ii3', inspectionId: 'i1', category: 'Badkamer', itemName: 'Douche', condition: 'good', photoUrl: undefined },
  { id: 'ii4', inspectionId: 'i1', category: 'Badkamer', itemName: 'Toilet & toiletbril', condition: 'good', photoUrl: undefined },
  { id: 'ii5', inspectionId: 'i1', category: 'Algemeen', itemName: 'Sleutels', condition: null, keyCount: 3, photoUrl: undefined },
  { id: 'ii6', inspectionId: 'i1', category: 'Algemeen', itemName: 'Elektriciteitsmeter', condition: null, meterValue: 1234, meterUnit: 'kWh', photoUrl: undefined },
]
