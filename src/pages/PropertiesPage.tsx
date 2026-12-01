import { isValidBelgianPostalCode } from '../lib/residence'
import { useEffect, useMemo, useState } from 'react'
import { Building2, Check, ChevronLeft, DoorOpen, Edit3, FileText, Home, Info, MapPin, Plus, Trash2, User, X } from 'lucide-react'
import FilterDropdown from '../components/ui/FilterDropdown'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import { CONTRACTS, PROPERTIES, ROOMS, SCHOOL_YEARS, STUDENTS } from '../lib/mockData'
import {
  addSchoolYear,
  createPropertyData,
  createRoomData,
  deleteRoomData,
  getContracts,
  getRoomIndexation,
  getProperties,
  getRooms,
  getSchoolYears,
  currentSchoolYear,
  pickSchoolYear,
  getStudents,
  nextSchoolYear,
  updatePropertyData,
  updateRoomData,
} from '../lib/data'
import { formatAddress } from '../lib/residence'
import type { Contract, Property, Room, Student } from '../types'
import { formatEuro } from '../lib/format'
import { SkeletonCards } from '../components/ui/Skeleton'

const ROOM_TYPE_LABEL: Record<Room['roomType'], string> = {
  studio: 'Studio',
  single: 'Enkel',
  double: 'Dubbel',
}

const CONTRACT_STATUS_LABEL: Record<Contract['status'], string> = {
  draft: 'Concept',
  sent: 'Verstuurd',
  signed: 'Ondertekend',
}

interface EditableRoom {
  roomNumber: string
  roomType: Room['roomType']
  monthlyRent: string
  fixedCosts: string
  studentTax: string
  deposit: string
}

interface EditableProperty {
  name: string
  street: string
  number: string
  postalCode: string
  city: string
}

function toEditableProperty(property?: Property): EditableProperty {
  return {
    name: property?.name ?? '',
    street: property?.street ?? '',
    number: property?.number ?? '',
    postalCode: property?.postalCode ?? '',
    city: property?.city ?? '',
  }
}

function toEditableRoom(room: Room): EditableRoom {
  return {
    roomNumber: room.roomNumber,
    roomType: room.roomType,
    monthlyRent: String(room.monthlyRent),
    fixedCosts: String(room.fixedCosts),
    studentTax: String(room.studentTax),
    deposit: String(room.deposit),
  }
}

function newEditableRoom(): EditableRoom {
  return {
    roomNumber: '',
    roomType: 'single',
    monthlyRent: '0',
    fixedCosts: '0',
    studentTax: '0',
    deposit: '0',
  }
}

function toNumber(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function RoomEditModal({
  room,
  propertyName,
  takenNumbers,
  onClose,
  onSave,
}: {
  room?: Room
  propertyName: string
  takenNumbers: string[]
  onClose: () => void
  // Resolves to an error message when saving failed, so the modal stays open and says why.
  onSave: (input: EditableRoom) => Promise<string | null>
}) {
  const [form, setForm] = useState(() => (room ? toEditableRoom(room) : newEditableRoom()))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const isEditing = Boolean(room)

  function updateField<K extends keyof EditableRoom>(field: K, value: EditableRoom[K]) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  const numberTaken = takenNumbers.includes(form.roomNumber.trim().toLowerCase())
  const amountsValid = Number(form.monthlyRent) > 0
    && [form.fixedCosts, form.studentTax, form.deposit].every(value => value === '' || Number(value) >= 0)
  const formError = numberTaken
    ? 'Dit pand heeft al een kamer met dit nummer.'
    : !amountsValid ? 'Vul een huurprijs boven € 0 in. Andere bedragen mogen niet negatief zijn.' : null

  async function handleSave() {
    if (formError || saving) return
    setSaving(true)
    setSaveError(null)
    const message = await onSave({
      roomNumber: form.roomNumber.trim(),
      roomType: form.roomType,
      monthlyRent: form.monthlyRent,
      fixedCosts: form.fixedCosts,
      studentTax: form.studentTax,
      deposit: form.deposit,
    })
    if (message) {
      setSaveError(message)
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-900/25 backdrop-blur-sm sm:items-center sm:justify-center">
      <div className="w-full rounded-t-3xl border border-white/80 bg-white/80 p-4 shadow-2xl backdrop-blur-3xl sm:max-w-md sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isEditing ? 'Kamer bewerken' : propertyName}
            </p>
            <h2 className="text-xl font-bold text-slate-900">
              {isEditing ? `Kamer ${room?.roomNumber}` : 'Kamer toevoegen'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Sluiten"
            onClick={onClose}
            className="glass-chip flex h-9 w-9 items-center justify-center rounded-xl"
          >
            <X size={16} className="text-slate-500" />
          </button>
        </div>

        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Kamernummer</span>
            <input
              aria-label="Kamernummer"
              value={form.roomNumber}
              onChange={event => updateField('roomNumber', event.target.value)}
              placeholder="Bijv. 1.01"
              className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </label>

          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Type</span>
            <select
              aria-label="Kamertype"
              value={form.roomType}
              onChange={event => updateField('roomType', event.target.value as Room['roomType'])}
              className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="single">Enkel</option>
              <option value="studio">Studio</option>
              <option value="double">Dubbel</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            {[
              ['monthlyRent', 'Huurprijs'],
              ['fixedCosts', 'Vaste kosten'],
              ['studentTax', 'Studentenbelasting'],
              ['deposit', 'Waarborg'],
            ].map(([field, label]) => (
              <label key={field} className="grid min-w-0 gap-1">
                <span className="truncate text-xs font-bold uppercase tracking-wider text-slate-500">{label}</span>
                <input
                  aria-label={label}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={form[field as keyof EditableRoom]}
                  onChange={event => updateField(field as keyof EditableRoom, event.target.value)}
                  className="w-full min-w-0 rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </label>
            ))}
          </div>
        </div>

        {formError && form.roomNumber.trim() ? <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{formError}</p> : null}
        {saveError && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{saveError}</p>}
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/90 bg-white/60 py-3 text-sm font-bold text-slate-600"
          >
            Annuleren
          </button>
          <button
            type="button"
            onClick={() => { void handleSave() }}
            disabled={!form.roomNumber.trim() || Boolean(formError) || saving}
            className="btn-primary flex-[2] py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Opslaan...' : 'Opslaan'}
          </button>
        </div>
      </div>
    </div>
  )
}

function PropertyEditModal({
  property,
  onClose,
  onSave,
}: {
  property?: Property
  onClose: () => void
  // Resolves to an error message when saving failed, so the modal stays open and says why.
  onSave: (input: EditableProperty) => Promise<string | null>
}) {
  const [form, setForm] = useState(() => toEditableProperty(property))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const isEditing = Boolean(property)

  function updateField<K extends keyof EditableProperty>(field: K, value: EditableProperty[K]) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  // The address is printed in every contract (Art. 1 "gelegen te ..."), so it has to be complete.
  const addressError = !form.street.trim() || !form.number.trim() || !form.city.trim()
    ? 'Vul straat, nummer, postcode en gemeente in: het adres komt in elk contract.'
    : !isValidBelgianPostalCode(form.postalCode.trim()) ? 'Vul een Belgische postcode van 4 cijfers in.' : null

  async function handleSave() {
    if (saving || addressError) return
    setSaving(true)
    setSaveError(null)
    const message = await onSave({
      name: form.name.trim(),
      street: form.street.trim(),
      number: form.number.trim(),
      postalCode: form.postalCode.trim(),
      city: form.city.trim(),
    })
    if (message) {
      setSaveError(message)
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-900/25 backdrop-blur-sm sm:items-center sm:justify-center">
      <div className="w-full rounded-t-3xl border border-white/80 bg-white/80 p-4 shadow-2xl backdrop-blur-3xl sm:max-w-md sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isEditing ? 'Pand bewerken' : 'Nieuw pand'}
            </p>
            <h2 className="text-xl font-bold text-slate-900">
              {isEditing ? property?.name : 'Pand toevoegen'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Sluiten"
            onClick={onClose}
            className="glass-chip flex h-9 w-9 items-center justify-center rounded-xl"
          >
            <X size={16} className="text-slate-500" />
          </button>
        </div>

        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Naam</span>
            <input
              aria-label="Pandnaam"
              value={form.name}
              onChange={event => updateField('name', event.target.value)}
              placeholder="Naam van het pand"
              className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Straat</span>
              <input
                aria-label="Straat"
                value={form.street}
                onChange={event => updateField('street', event.target.value)}
                placeholder="Straatnaam"
                className="w-full min-w-0 rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Nummer</span>
              <input
                aria-label="Nummer"
                value={form.number}
                onChange={event => updateField('number', event.target.value)}
                placeholder="Nr."
                className="w-full min-w-0 rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Postcode</span>
              <input
                aria-label="Postcode"
                value={form.postalCode}
                onChange={event => updateField('postalCode', event.target.value)}
                placeholder="Postcode"
                className="w-full min-w-0 rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>

            <label className="grid min-w-0 gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Gemeente</span>
              <input
                aria-label="Gemeente"
                value={form.city}
                onChange={event => updateField('city', event.target.value)}
                placeholder="Bijv. Gent"
                className="w-full min-w-0 rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>
          </div>
        </div>

        {addressError && <p className="mt-4 text-sm font-semibold text-slate-600">{addressError}</p>}
        {saveError && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{saveError}</p>}
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/90 bg-white/60 py-3 text-sm font-bold text-slate-600"
          >
            Annuleren
          </button>
          <button
            type="button"
            onClick={() => { void handleSave() }}
            disabled={!form.name.trim() || Boolean(addressError) || saving}
            className="btn-primary flex-[2] py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Opslaan...' : 'Opslaan'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function PropertiesPage() {
  const navigate = useNavigate()
  const [schoolYear, setSchoolYear] = useState(() => currentSchoolYear())
  const [propertyId, setPropertyId] = useState(PROPERTIES[0].id)
  const [properties, setProperties] = useState<Property[]>(PROPERTIES)
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null)
  const [rooms, setRooms] = useState<Room[]>(ROOMS)
  const [contracts, setContracts] = useState<Contract[]>(CONTRACTS)
  const [students, setStudents] = useState<Student[]>(STUDENTS)
  const [editingProperty, setEditingProperty] = useState<Property | null>(null)
  const [showPropertyModal, setShowPropertyModal] = useState(false)
  const [editingRoom, setEditingRoom] = useState<Room | null>(null)
  const [showRoomModal, setShowRoomModal] = useState(false)
  const [indexationStates, setIndexationStates] = useState<Record<string, boolean>>({})
  const [indexationData, setIndexationData] = useState<Record<string, { baseRent: number; startIndex: number; currentIndex: number; indexedRent: number; baseYear: number; targetYear: number }>>({})
  const [activeTooltipRoom, setActiveTooltipRoom] = useState<string | null>(null)
  const [roomSchoolYear, setRoomSchoolYear] = useState(() => currentSchoolYear())
  const [dynamicSchoolYears, setDynamicSchoolYears] = useState<string[]>(SCHOOL_YEARS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const selectedProperty = selectedPropertyId
    ? properties.find(property => property.id === selectedPropertyId) ?? null
    : null

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      setLoading(true)
      setError(null)
      try {
        const [nextProperties, nextRooms, nextContracts, nextStudents, nextSchoolYears] = await Promise.all([
          getProperties(),
          getRooms(),
          getContracts(),
          getStudents(),
          getSchoolYears(),
        ])
        if (cancelled) return
        setDynamicSchoolYears(nextSchoolYears)
        // The year that is running now (or the latest one with contracts), not a fixed year.
        const year = pickSchoolYear(nextSchoolYears)
        setSchoolYear(year)
        setRoomSchoolYear(year)
        setProperties(nextProperties)
        const indexStates: Record<string, boolean> = {}
        for (const prop of nextProperties) {
          indexStates[prop.id] = prop.indexationEnabled ?? false
        }
        setIndexationStates(indexStates)
        setRooms(nextRooms)
        setContracts(nextContracts)
        setStudents(nextStudents)
        if (!nextProperties.some(property => property.id === propertyId)) {
          setPropertyId(nextProperties[0]?.id ?? PROPERTIES[0].id)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Panden konden niet geladen worden')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadData()
    return () => {
      cancelled = true
    }
  }, [propertyId])

  useEffect(() => {
    if (!selectedPropertyId || !indexationStates[selectedPropertyId]) {
      setIndexationData({})
      return
    }

    let cancelled = false
    const propRooms = rooms.filter(r => r.propertyId === selectedPropertyId)

    async function loadIndexation() {
      const data: typeof indexationData = {}
      await Promise.all(propRooms.map(async room => {
        const indexation = await getRoomIndexation(room, roomSchoolYear)
        if (indexation) data[room.id] = indexation
      }))
      if (!cancelled) setIndexationData(data)
    }

    loadIndexation()
    return () => { cancelled = true }
  }, [selectedPropertyId, indexationStates, rooms, roomSchoolYear])

  const selectedRooms = useMemo(
    () => rooms.filter(room => room.propertyId === selectedPropertyId).sort((a, b) => a.roomNumber.localeCompare(b.roomNumber)),
    [rooms, selectedPropertyId],
  )

  function getRoomOccupancy(room: Room) {
    const contract = contracts.find(item => item.roomId === room.id && item.schoolYear === roomSchoolYear)
    if (!contract) return null

    const primaryStudent = students.find(student => student.id === contract.studentId)
    const secondStudent = contract.secondStudentId
      ? students.find(student => student.id === contract.secondStudentId)
      : null

    const studentNames = [primaryStudent, secondStudent]
      .filter((student): student is Student => Boolean(student))
      .map(student => `${student.firstName} ${student.lastName}`)

    return {
      contract,
      studentName: studentNames.join(' & ') || 'Student onbekend',
    }
  }

  async function handleSaveRoom(input: EditableRoom): Promise<string | null> {
    if (!selectedProperty) return 'Geen pand geselecteerd.'

    try {
      const roomInput = {
        propertyId: selectedProperty.id,
        roomNumber: input.roomNumber,
        roomType: input.roomType,
        monthlyRent: toNumber(input.monthlyRent),
        fixedCosts: toNumber(input.fixedCosts),
        studentTax: toNumber(input.studentTax),
        deposit: toNumber(input.deposit),
      }

      if (editingRoom) {
        const savedRoom = await updateRoomData({
          ...editingRoom,
          ...roomInput,
        })
        setRooms(previous => previous.map(room => (room.id === savedRoom.id ? savedRoom : room)))
      } else {
        const savedRoom = await createRoomData(roomInput)
        setRooms(previous => [...previous, savedRoom])
      }

      setEditingRoom(null)
      setShowRoomModal(false)
      return null
    } catch (err) {
      const message = err instanceof Error ? err.message : ''
      // A double tap or a number that already exists ends in Postgres' unique-key error; say it plainly.
      return /duplicate key|rooms_property_room_number_key/i.test(message)
        ? 'Dit pand heeft al een kamer met dit nummer.'
        : message || 'Kamer kon niet opgeslagen worden.'
    }
  }

  async function handleDeleteRoom(room: Room) {
    const hasContract = contracts.some(contract => contract.roomId === room.id)
    if (hasContract) {
      setError('Deze kamer heeft een contract en kan daarom niet verwijderd worden')
      return
    }

    if (!window.confirm(`Kamer ${room.roomNumber} verwijderen? Dit kan je niet ongedaan maken.`)) return

    try {
      await deleteRoomData(room.id)
      setRooms(previous => previous.filter(item => item.id !== room.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kamer kon niet verwijderd worden')
    }
  }

  async function handleSaveProperty(input: EditableProperty): Promise<string | null> {
    try {
      if (editingProperty) {
        const savedProperty = await updatePropertyData({
          ...editingProperty,
          name: input.name,
          street: input.street,
          number: input.number,
          postalCode: input.postalCode,
          city: input.city,
        })
        setProperties(previous => previous.map(property => (
          property.id === savedProperty.id ? savedProperty : property
        )))
      } else {
        const savedProperty = await createPropertyData(input)
        setProperties(previous => [...previous, savedProperty].sort((a, b) => a.name.localeCompare(b.name)))
        setPropertyId(savedProperty.id)
        setSelectedPropertyId(savedProperty.id)
      }
      setEditingProperty(null)
      setShowPropertyModal(false)
      return null
    } catch (err) {
      return err instanceof Error ? err.message : 'Pand kon niet opgeslagen worden.'
    }
  }


  function openNewPropertyModal() {
    setEditingProperty(null)
    setShowPropertyModal(true)
  }

  function openEditPropertyModal(property: Property) {
    setEditingProperty(property)
    setShowPropertyModal(true)
  }

  function openNewRoomModal() {
    setEditingRoom(null)
    setShowRoomModal(true)
  }

  function openEditRoomModal(room: Room) {
    setEditingRoom(room)
    setShowRoomModal(true)
  }

  return (
    <AppShell
      schoolYear={schoolYear}
      propertyId={propertyId}
      onSchoolYearChange={setSchoolYear}
      onPropertyChange={setPropertyId}
      properties={properties}
      schoolYears={SCHOOL_YEARS}
      showSchoolYearFilter={false}
      showPropertyFilter={false}
    >
      <div className="flex h-full flex-col">
        <div className="border-b border-slate-200/45 bg-white/22 px-4 py-3">
          {selectedProperty ? (
            <button
              type="button"
              onClick={() => setSelectedPropertyId(null)}
              className="inline-flex items-center gap-2 text-sm font-bold text-accent"
            >
              <ChevronLeft size={16} />
              Panden
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Beheer</p>
                <h1 className="text-2xl font-bold text-slate-900">Panden</h1>
              </div>
              <button
                type="button"
                onClick={openNewPropertyModal}
                className="btn-primary inline-flex min-h-11 items-center gap-2 px-3 text-sm"
              >
                <Plus size={16} />
                Nieuw pand
              </button>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {loading && <SkeletonCards label="Panden laden" />}
          {error && <div className="mb-3 text-sm font-semibold text-red-600">{error}</div>}

          {!loading && !selectedProperty && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {properties.map((property: Property) => {
                const propertyRooms = rooms.filter(room => room.propertyId === property.id)
                const occupiedRooms = propertyRooms.filter(room =>
                  contracts.some(contract => contract.roomId === room.id && contract.schoolYear === schoolYear),
                )

                return (
                  <div key={property.id} className="glass rounded-2xl p-4 text-left transition-transform active:scale-[0.99]">
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
                        <Building2 size={18} className="text-accent" />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-white/80 bg-white/60 px-2.5 py-1 text-xs font-bold text-slate-500">
                          {propertyRooms.length} kamers
                        </span>
                        {indexationStates[property.id] && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">Indexatie</span>
                        )}
                        <button
                          type="button"
                          aria-label={`${property.name} bewerken`}
                          onClick={() => openEditPropertyModal(property)}
                          className="glass-chip flex h-8 w-8 items-center justify-center rounded-xl"
                        >
                          <Edit3 size={14} className="text-slate-500" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Open ${property.name}`}
                      onClick={() => setSelectedPropertyId(property.id)}
                      className="w-full text-left"
                    >
                      <h2 className="text-lg font-bold text-slate-900">{property.name}</h2>
                      <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-slate-500">
                        <MapPin size={14} className="mt-0.5 shrink-0" />
                        {formatAddress(property) || 'Geen adres ingevuld'}
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-white/45 p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Bezet</p>
                          <p className="mt-1 text-sm font-bold text-slate-800">{occupiedRooms.length}</p>
                        </div>
                        <div className="rounded-xl bg-emerald-50/80 p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">Vrij</p>
                          <p className="mt-1 text-sm font-bold text-emerald-700">
                            {propertyRooms.length - occupiedRooms.length}
                          </p>
                        </div>
                      </div>
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {!loading && selectedProperty && (
            <div className="flex flex-col gap-4">
              <div className="relative z-10 glass rounded-2xl">
                <div className="flex items-start gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
                    <Home size={18} className="text-accent" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-xl font-bold text-slate-900">{selectedProperty.name}</h1>
                    <p className="mt-1 text-sm font-medium text-slate-500">
                      {formatAddress(selectedProperty) || 'Geen adres ingevuld'}
                    </p>
                  </div>
                  <div className="ml-auto flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={openNewRoomModal}
                      className="btn-primary inline-flex min-h-9 items-center gap-2 px-3 text-sm"
                    >
                      <Plus size={15} />
                      Kamer
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditPropertyModal(selectedProperty)}
                      className="glass-chip flex h-9 w-9 items-center justify-center rounded-xl"
                      aria-label={`${selectedProperty.name} bewerken`}
                    >
                      <Edit3 size={15} className="text-slate-500" />
                    </button>
                  </div>
                </div>
                <div className="border-t border-slate-200/50 px-4 py-3 flex items-center gap-3">
                  <FilterDropdown
                    label={roomSchoolYear}
                    options={dynamicSchoolYears}
                    onSelect={setRoomSchoolYear}
                    extraAction={{
                      label: `+ Volgend schooljaar (${nextSchoolYear(dynamicSchoolYears[dynamicSchoolYears.length - 1] ?? roomSchoolYear)})`,
                      onClick: async () => {
                        const last = dynamicSchoolYears[dynamicSchoolYears.length - 1] ?? roomSchoolYear
                        const newYear = nextSchoolYear(last)
                        const updated = await addSchoolYear(newYear)
                        if (updated) {
                          setDynamicSchoolYears(updated)
                        } else {
                          setDynamicSchoolYears(prev => (prev.includes(newYear) ? prev : [...prev, newYear]))
                        }
                        setRoomSchoolYear(newYear)
                      },
                    }}
                    className="max-w-[150px]"
                  />
                  <span className="ml-auto text-xs font-semibold text-slate-500">
                    {selectedRooms.filter(r => !contracts.some(c => c.roomId === r.id && c.schoolYear === roomSchoolYear)).length}/{selectedRooms.length} vrij
                  </span>
                </div>
              </div>

              <div className="grid gap-3">
                {selectedRooms.map(room => {
                  const occupancy = getRoomOccupancy(room)

                  return (
                    <div key={room.id} className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                            <DoorOpen size={16} className="text-slate-500" />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-base font-bold text-slate-900">Kamer {room.roomNumber}</h2>
                              {occupancy ? (
                                occupancy.contract.status === 'sent' ? (
                                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                                    Bezet
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                                    {CONTRACT_STATUS_LABEL[occupancy.contract.status]}
                                  </span>
                                )
                              ) : (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">
                                  Vrij
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-slate-500">{ROOM_TYPE_LABEL[room.roomType]}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Kamer ${room.roomNumber} bewerken`}
                            onClick={() => openEditRoomModal(room)}
                            className="glass-chip flex h-9 w-9 items-center justify-center rounded-xl"
                          >
                            <Edit3 size={15} className="text-slate-500" />
                          </button>
                          <button
                            type="button"
                            aria-label={contracts.some(contract => contract.roomId === room.id)
                              ? `Kamer ${room.roomNumber} heeft een contract en kan niet verwijderd worden`
                              : `Kamer ${room.roomNumber} verwijderen`}
                            title={contracts.some(contract => contract.roomId === room.id) ? 'Kamer met contract kan je niet verwijderen' : undefined}
                            onClick={() => handleDeleteRoom(room)}
                            disabled={contracts.some(contract => contract.roomId === room.id)}
                            className="glass-chip flex h-9 w-9 items-center justify-center rounded-xl disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 size={15} className="text-red-500" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 rounded-xl bg-white/45 p-3">
                        {occupancy ? (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-center gap-2">
                              <User size={15} className="shrink-0 text-accent" />
                              <div className="min-w-0">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Naam</p>
                                <p className="truncate text-sm font-bold text-slate-900">{occupancy.studentName}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => navigate(`/contracts/${occupancy.contract.id}`)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs font-bold text-accent"
                            >
                              <FileText size={14} />
                              Koppeling openen
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                            <DoorOpen size={16} />
                            Deze kamer is vrij in {roomSchoolYear}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="relative rounded-xl bg-white/45 p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Huurprijs</p>
                          <p className="mt-1 text-sm font-bold text-slate-800">{formatEuro(indexationData[room.id]?.indexedRent ?? room.monthlyRent)}/maand</p>
                          {selectedPropertyId && indexationStates[selectedPropertyId] && (
                            <div className="mt-1.5 flex items-center gap-1">
                              <Check size={12} className="text-emerald-600" />
                              <span className="text-xs font-bold text-emerald-600">
                                {indexationData[room.id] && indexationData[room.id].baseYear !== indexationData[room.id].targetYear ? 'Geïndexeerd' : 'Indexatie actief'}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setActiveTooltipRoom(activeTooltipRoom === room.id ? null : room.id) }}
                                className="ml-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 hover:bg-emerald-200"
                              >
                                <Info size={9} />
                              </button>
                              {activeTooltipRoom === room.id && (
                                <div className="absolute bottom-full left-0 z-20 mb-2 w-56 rounded-xl border border-emerald-200 bg-white p-3 text-xs text-slate-700 shadow-lg">
                                  {indexationData[room.id] && indexationData[room.id].baseYear !== indexationData[room.id].targetYear ? (
                                    <>
                                      <p className="font-bold text-slate-900">Indexatieberekening</p>
                                      <p className="mt-1">Basishuur: {formatEuro(indexationData[room.id].baseRent)}</p>
                                      <p>Index aug {indexationData[room.id].baseYear}: {indexationData[room.id].startIndex}</p>
                                      <p>Index aug {indexationData[room.id].targetYear}: {indexationData[room.id].currentIndex}</p>
                                      <p className="mt-1 font-bold text-emerald-700">
                                        {formatEuro(indexationData[room.id].baseRent)} × ({indexationData[room.id].currentIndex.toLocaleString('nl-BE')} / {indexationData[room.id].startIndex.toLocaleString('nl-BE')}) = {formatEuro(indexationData[room.id].indexedRent)}
                                      </p>
                                    </>
                                  ) : (
                                    <>
                                      <p className="font-bold text-slate-900">Indexatie actief</p>
                                      <p className="mt-1">Basishuur: {formatEuro(room.baseRent ?? room.monthlyRent)} ({room.baseRentYear ?? new Date().getFullYear()})</p>
                                      <p className="mt-1 text-slate-500">De huurprijs wordt automatisch geïndexeerd bij contractverlenging.</p>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        {[
                          ['Vaste kosten', `${formatEuro(room.fixedCosts)}/maand`],
                          ['Studentenbelasting', `${formatEuro(room.studentTax)}/maand`],
                          ['Waarborg', formatEuro(room.deposit)],
                        ].map(([label, value]) => (
                          <div key={label} className="rounded-xl bg-white/45 p-3">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
                            <p className="mt-1 text-sm font-bold text-slate-800">{value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
                        </div>
            </div>
          )}
        </div>
      </div>

      {showRoomModal && selectedProperty && (
        <RoomEditModal
          room={editingRoom ?? undefined}
          propertyName={selectedProperty.name}
          takenNumbers={rooms
            .filter(item => item.propertyId === selectedProperty.id && item.id !== editingRoom?.id)
            .map(item => item.roomNumber.trim().toLowerCase())}
          onClose={() => {
            setEditingRoom(null)
            setShowRoomModal(false)
          }}
          onSave={handleSaveRoom}
        />
      )}
      {showPropertyModal && (
        <PropertyEditModal
          property={editingProperty ?? undefined}
          onClose={() => {
            setEditingProperty(null)
            setShowPropertyModal(false)
          }}
          onSave={handleSaveProperty}
        />
      )}
    </AppShell>
  )
}
