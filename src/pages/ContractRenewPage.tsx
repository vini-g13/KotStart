import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronDown, Info, Loader2, Send } from 'lucide-react'
import StepIndicator from './wizard/StepIndicator'
import { createContractRenewal, getAvailableRoomsForRenewal, getContractBundleData, getPropertyIndexation, getRoomIndexation, nextSchoolYear, updateStudentData } from '../lib/data'
import { cn } from '../lib/cn'
import { isValidEmail } from './wizard/types'
import type { Contract, Property, Room, Student } from '../types'
import { formatEuro } from '../lib/format'
import { SkeletonDetail } from '../components/ui/Skeleton'

interface RenewForm {
  roomId: string
  monthlyRent: string
  fixedCosts: string
  studentTax: string
}

const STEPS = ['Gegevens', 'Overzicht']

export default function ContractRenewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [bundle, setBundle] = useState<{
    contract: Contract
    room: Room
    student: Student
    secondStudent?: Student
    property: Property
  } | null>(null)
  const [availableRooms, setAvailableRooms] = useState<Room[]>([])
  const [step, setStep] = useState<1 | 2>(1)
  const [isSending, setIsSending] = useState(false)
  const [form, setForm] = useState<RenewForm>({
    roomId: '',
    monthlyRent: '',
    fixedCosts: '',
    studentTax: '',
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // A save error stays inside the form, so what was filled in is not lost.
  const [saveError, setSaveError] = useState<string | null>(null)
  const [indexationEnabled, setIndexationEnabled] = useState(false)
  const [indexationInfo, setIndexationInfo] = useState<{
    baseRent: number
    startIndex: number
    currentIndex: number
    indexedRent: number
  } | null>(null)
  const [showIndexInfo, setShowIndexInfo] = useState(false)
  const [showStudentEdit, setShowStudentEdit] = useState(false)
  const [studentForm, setStudentForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
  })

  useEffect(() => {
    let cancelled = false

    async function loadContract() {
      setLoading(true)
      setError(null)
      try {
        const nextBundle = await getContractBundleData(id)
        if (cancelled) return
        setBundle(nextBundle)
        if (nextBundle) {
          setStudentForm({
            firstName: nextBundle.student.firstName,
            lastName: nextBundle.student.lastName,
            email: nextBundle.student.email,
            phone: nextBundle.student.phone,
            dateOfBirth: nextBundle.student.dateOfBirth,
          })
          const upcomingSchoolYear = nextSchoolYear(nextBundle.contract.schoolYear)
          const rooms = await getAvailableRoomsForRenewal(nextBundle.property.id, upcomingSchoolYear, nextBundle.contract.id)
          if (cancelled) return
          setAvailableRooms(rooms)
          const defaultRoom = rooms.find(room => room.id === nextBundle.room.id) ?? rooms[0]
          setForm({
            roomId: defaultRoom?.id ?? '',
            monthlyRent: String(defaultRoom?.monthlyRent ?? nextBundle.room.monthlyRent),
            fixedCosts: String(defaultRoom?.fixedCosts ?? nextBundle.room.fixedCosts),
            studentTax: String(defaultRoom?.studentTax ?? nextBundle.room.studentTax),
          })

          const indexEnabled = await getPropertyIndexation(nextBundle.property.id)
          if (cancelled) return
          setIndexationEnabled(indexEnabled)

          if (indexEnabled && defaultRoom) {
            const indexation = await getRoomIndexation(defaultRoom, upcomingSchoolYear)
            if (indexation && !cancelled) {
              setIndexationInfo(indexation)
              setForm(prev => ({ ...prev, monthlyRent: String(indexation.indexedRent) }))
            }
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Contract kon niet geladen worden')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadContract()
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return <SkeletonDetail label="Contract laden" />
  }

  if (error) {
    return (
      <div className="p-8">
        <p className="text-sm font-semibold text-red-600">{error}</p>
        <button type="button" onClick={() => navigate('/')} className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white">Terug naar overzicht</button>
      </div>
    )
  }

  if (!bundle) return <Navigate to="/" replace />

  const { contract, room, student, secondStudent, property } = bundle
  const tenantNames = `${studentForm.firstName} ${studentForm.lastName}` + (secondStudent ? ` & ${secondStudent.firstName} ${secondStudent.lastName}` : '')
  const upcomingSchoolYear = nextSchoolYear(contract.schoolYear)
  const selectedRoom = availableRooms.find(availableRoom => availableRoom.id === form.roomId)

  function updateField<K extends keyof RenewForm>(field: K, value: RenewForm[K]) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  async function handleRoomChange(roomId: string) {
    const selected = availableRooms.find(availableRoom => availableRoom.id === roomId)
    if (!selected) return
    setForm({
      roomId: selected.id,
      monthlyRent: String(selected.monthlyRent),
      fixedCosts: String(selected.fixedCosts),
      studentTax: String(selected.studentTax),
    })

    if (indexationEnabled) {
      const indexation = await getRoomIndexation(selected, upcomingSchoolYear)
      setIndexationInfo(indexation)
      if (indexation) setForm(prev => ({ ...prev, monthlyRent: String(indexation.indexedRent) }))
    }
  }

  function canProceed() {
    const amountsOk = [form.monthlyRent, form.fixedCosts, form.studentTax].every(value => value !== '' && Number(value) >= 0)
    return Boolean(form.roomId && Number(form.monthlyRent) > 0 && amountsOk && isValidEmail(studentForm.email))
  }

  async function handleNext() {
    if (!canProceed()) return
    if (step === 1) {
      setStep(2)
      return
    }

    setIsSending(true)
    setSaveError(null)
    try {
      const studentChanged =
        studentForm.firstName !== student.firstName ||
        studentForm.lastName !== student.lastName ||
        studentForm.email !== student.email ||
        studentForm.phone !== student.phone ||
        studentForm.dateOfBirth !== student.dateOfBirth

      const newContractId = await createContractRenewal({
        previousContractId: contract.id,
        roomId: form.roomId,
        schoolYear: upcomingSchoolYear,
        monthlyRent: Number(form.monthlyRent),
        fixedCosts: Number(form.fixedCosts),
        studentTax: Number(form.studentTax),
      })
      // Only once the renewal exists: a failed renewal must not change the student's details.
      if (studentChanged) {
        await updateStudentData(student.id, studentForm)
      }
      if (newContractId) {
        navigate(`/contracts/${newContractId}`, { state: { savedDraft: true } })
      } else {
        window.setTimeout(() => navigate('/'), 1200)
      }
    } catch (err) {
      setIsSending(false)
      setSaveError(err instanceof Error ? err.message : 'Verlenging opslaan mislukt')
    }
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
      <div className="border-b border-white/65 bg-white/38 backdrop-blur-xl">
        <StepIndicator steps={STEPS} currentStep={step} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {saveError && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {saveError}
          </div>
        )}
        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Contract verlengen</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                {tenantNames}
              </h1>
              <p className="mt-1 text-sm font-medium text-slate-500">
                Kamer {room.roomNumber}, {property.name}
              </p>
            </div>

            <div className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
              <div className="grid gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <ReadonlyField label="Huidig schooljaar" value={contract.schoolYear} />
                  <ReadonlyField label="Nieuw schooljaar" value={upcomingSchoolYear} />
                </div>
                <button
                  type="button"
                  onClick={() => setShowStudentEdit(!showStudentEdit)}
                  className="flex items-center gap-2 text-left"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Studentgegevens</span>
                  <ChevronDown size={12} className={cn('text-slate-400 transition-transform', showStudentEdit && 'rotate-180')} />
                  <span className="ml-auto text-xs font-semibold text-accent">{showStudentEdit ? 'Inklappen' : 'Bewerken'}</span>
                </button>
                {showStudentEdit ? (
                  <div className="grid gap-3">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="grid gap-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Voornaam</span>
                        <input
                          value={studentForm.firstName}
                          onChange={e => setStudentForm(prev => ({ ...prev, firstName: e.target.value }))}
                          className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Achternaam</span>
                        <input
                          value={studentForm.lastName}
                          onChange={e => setStudentForm(prev => ({ ...prev, lastName: e.target.value }))}
                          className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                        />
                      </label>
                    </div>
                    <label className="grid gap-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">E-mail</span>
                      <input
                        type="email"
                        value={studentForm.email}
                        onChange={e => setStudentForm(prev => ({ ...prev, email: e.target.value }))}
                        className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="grid gap-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Telefoon</span>
                        <input
                          type="tel"
                          value={studentForm.phone}
                          onChange={e => setStudentForm(prev => ({ ...prev, phone: e.target.value }))}
                          className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Geboortedatum</span>
                        <input
                          type="date"
                          value={studentForm.dateOfBirth}
                          onChange={e => setStudentForm(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                          className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <ReadonlyField label="Student" value={`${studentForm.firstName} ${studentForm.lastName}`} />
                )}
                {secondStudent ? (
                  <ReadonlyField label="Tweede student" value={`${secondStudent.firstName} ${secondStudent.lastName}`} />
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
              <div className="grid gap-3">
                {availableRooms.length === 0 ? (
                  <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-700">
                    Geen beschikbare kamers voor het volgende schooljaar.
                  </p>
                ) : (
                  <label className="grid gap-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Kamer</span>
                    <select
                      aria-label="Kamer"
                      value={form.roomId}
                      onChange={event => handleRoomChange(event.target.value)}
                      className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                    >
                      {availableRooms.map(availableRoom => (
                        <option key={availableRoom.id} value={availableRoom.id}>
                          Kamer {availableRoom.roomNumber}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {indexationInfo && showIndexInfo && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-slate-700">
                    <p className="font-semibold">
                      {formatEuro(indexationInfo.baseRent)} × ({indexationInfo.currentIndex.toLocaleString('nl-BE')} / {indexationInfo.startIndex.toLocaleString('nl-BE')}) = {formatEuro(indexationInfo.indexedRent)}
                    </p>
                    <p className="mt-1 text-slate-500">
                      Aanvangsindex: aug {indexationInfo.startIndex} • Huidige index: aug {indexationInfo.currentIndex}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="grid gap-1">
                    <span className="flex items-center gap-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Huurprijs</span>
                      {indexationInfo && (
                        <>
                          <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-blue-700">Geïndexeerd</span>
                          <button
                            type="button"
                            onClick={() => setShowIndexInfo(!showIndexInfo)}
                            className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-blue-100 text-blue-600 hover:bg-blue-200"
                          >
                            <Info size={8} />
                          </button>
                        </>
                      )}
                    </span>
                    <input
                      aria-label="Huurprijs"
                      type="number"
                      min="0"
                      value={form.monthlyRent}
                      onChange={event => updateField('monthlyRent', event.target.value)}
                      className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                  </label>
                  <MoneyField
                    label="Vaste kosten"
                    value={form.fixedCosts}
                    onChange={value => updateField('fixedCosts', value)}
                  />
                  <MoneyField
                    label="Studentenbelasting"
                    value={form.studentTax}
                    onChange={value => updateField('studentTax', value)}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Overzicht</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">Nieuwe verlenging</h1>
            </div>

            <SummaryCard
              rows={[
                ['Student', tenantNames],
                ['Pand', property.name],
                ['Kamer', selectedRoom?.roomNumber ?? room.roomNumber],
                ['Schooljaar', upcomingSchoolYear],
                ['Huurprijs', `${formatEuro(Number(form.monthlyRent))}/maand`],
                ['Vaste kosten', `${formatEuro(Number(form.fixedCosts))}/maand`],
                ['Studentenbelasting', `${formatEuro(Number(form.studentTax))}/maand`],
              ]}
            />
          </div>
        )}
      </div>

      <div className="flex gap-3 border-t border-white/65 bg-white/38 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          aria-label="Terug"
          onClick={() => (step === 1 ? navigate(-1) : setStep(1))}
          disabled={isSending}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/90 bg-white/60 py-3 text-sm font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowLeft size={15} />
          Terug
        </button>
        <button
          type="button"
          aria-label={step === 2 ? 'Verlenging versturen' : 'Volgende'}
          onClick={handleNext}
          disabled={!canProceed() || isSending}
          className={cn(
            'btn-primary flex flex-[2] items-center justify-center gap-2 py-3 text-sm transition-opacity',
            (!canProceed() || isSending) && 'cursor-not-allowed opacity-50',
          )}
        >
          {isSending ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Wordt verstuurd...
            </>
          ) : step === 2 ? (
            <>
              Verlenging versturen
              <Send size={15} />
            </>
          ) : (
            <>
              Volgende
              <ArrowRight size={15} />
            </>
          )}
        </button>
      </div>
    </div>
  )
}

function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/45 p-3">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-bold text-slate-800">{value}</p>
    </div>
  )
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</span>
      <input
        aria-label={label}
        type="number"
        min="0"
        value={value}
        onChange={event => onChange(event.target.value)}
        className="rounded-xl border border-white/90 bg-white/65 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20"
      />
    </label>
  )
}

function SummaryCard({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-slate-100/70 py-2 last:border-0">
          <span className="text-xs font-semibold text-slate-500">{label}</span>
          <span className="text-right text-sm font-bold text-slate-800">{value}</span>
        </div>
      ))}
    </div>
  )
}
