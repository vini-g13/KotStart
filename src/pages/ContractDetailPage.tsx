import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Building2, CalendarPlus, Check, ClipboardList, Download, Home, Trash2, User } from 'lucide-react'
import { deleteContractBundleData, getContractBundleData, getContracts, isLandlordProfileComplete, unreferencedStudentIds, saveConceptSentAt, sendContractEmail, signContract, updateContractStatus } from '../lib/data'
import { cn } from '../lib/cn'
import { useDialog } from '../lib/useDialog'
import { formatAddress } from '../lib/residence'
import type { Contract, Inspection, InspectionItem, LandlordProfile, Property, Room, Student } from '../types'
import { generateContractHtml, generateContractPdfBase64, signatoryFor } from '../lib/pdfDocuments'
import DocumentPreview, { pdfFilename } from '../components/DocumentPreview'
import SignatureModal from '../components/SignatureModal'
import { isMinor } from './wizard/types'
import { formatEuro } from '../lib/format'
import { SkeletonDetail } from '../components/ui/Skeleton'

const ROOM_TYPE_LABEL = {
  studio: 'Studio',
  single: 'Enkel',
  double: 'Dubbel',
}

function signatureProgressLabelFor(tenants: Student[]): string {
  const roles = tenants.map(person => (signatoryFor(person).isGuardian ? 'wettelijke vertegenwoordiger' : 'student'))
  if (roles.length === 1) return `Handtekeningen verhuurder en ${roles[0]}`
  if (roles[0] === roles[1]) return `Handtekeningen verhuurder en beide ${roles[0] === 'student' ? 'studenten' : 'wettelijke vertegenwoordigers'}`
  return `Handtekeningen verhuurder, ${roles.join(' en ')}`
}

export default function ContractDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [bundle, setBundle] = useState<{
    contract: Contract
    room: Room
    student: Student
    secondStudent?: Student
    property: Property
    startInspection?: Inspection
    startInspectionItems?: InspectionItem[]
    endInspection?: Inspection
    endInspectionItems?: InspectionItem[]
    landlord?: LandlordProfile
    landlordSignatureDataUrl?: string
    studentSignatureDataUrl?: string
    secondStudentSignatureDataUrl?: string
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showSignatureModal, setShowSignatureModal] = useState(false)
  // The contract shown in the in-app preview (null = closed).
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  // Addresses already mailed in this visit, per kind, so a retry after a partial failure sends no duplicates.
  const mailedRef = useRef(new Set<string>())
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  // A renewal shares its student with the earlier contract: deleting it keeps the student.
  const [keepsStudent, setKeepsStudent] = useState(false)
  const [landlordSignatureDataUrl, setLandlordSignatureDataUrl] = useState<string | undefined>(undefined)
  const [studentSignatureDataUrl, setStudentSignatureDataUrl] = useState<string | undefined>(undefined)
  const [secondStudentSignatureDataUrl, setSecondStudentSignatureDataUrl] = useState<string | undefined>(undefined)
  const [signStatus, setSignStatus] = useState<'idle' | 'signing' | 'error'>('idle')
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [conceptSendStatus, setConceptSendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [deleteStatus, setDeleteStatus] = useState<'idle' | 'deleting' | 'error'>('idle')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadContract() {
      setLoading(true)
      setError(null)
      try {
        const nextBundle = await getContractBundleData(id)
        if (!cancelled) {
          setBundle(nextBundle)
          setLandlordSignatureDataUrl(nextBundle?.landlordSignatureDataUrl)
          setStudentSignatureDataUrl(nextBundle?.studentSignatureDataUrl)
          setSecondStudentSignatureDataUrl(nextBundle?.secondStudentSignatureDataUrl)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Contract kon niet geladen worden')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadContract()
    return () => { cancelled = true }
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

  const { contract, room, student, secondStudent, property, startInspection, startInspectionItems, endInspection, landlord } = bundle
  const effectiveMonthlyRent = contract.monthlyRent ?? room.monthlyRent
  const effectiveFixedCosts = contract.fixedCosts ?? room.fixedCosts
  const effectiveStudentTax = contract.studentTax ?? room.studentTax

  const signedDone = contract.status === 'signed' || contract.status === 'sent'
  const sentDone = contract.status === 'sent'
  const tenants = secondStudent ? [student, secondStudent] : [student]
  const signatureProgressLabel = signatureProgressLabelFor(tenants)
  const signatureParties = tenants.map(person => {
    const signatory = signatoryFor(person)
    return signatory.isGuardian ? `${signatory.title} (${signatory.name})` : `Handtekening huurder (${signatory.name})`
  })
  const savedDraft = (location.state as { savedDraft?: boolean } | null)?.savedDraft === true

  async function handleSignatureConfirm(signatures: { landlord: string; student: string; secondStudent?: string }) {
    setShowSignatureModal(false)
    setSignStatus('signing')
    try {
      await signContract(contract.id, signatures)
      setStatusMessage(null)
      setLandlordSignatureDataUrl(signatures.landlord)
      setStudentSignatureDataUrl(signatures.student)
      setSecondStudentSignatureDataUrl(signatures.secondStudent)
      setBundle(prev => prev ? { ...prev, contract: { ...prev.contract, status: 'signed', signedAt: new Date().toISOString() } } : null)
      setSignStatus('idle')
    } catch (err) {
      setSignStatus('error')
      setStatusMessage(err instanceof Error ? err.message : 'Handtekeningen opslaan mislukt.')
    }
  }

  // Every tenant gets the contract; for a minor also the guardian who signs. Same address only once.
  function contractRecipients(): Array<{ email: string; name: string }> {
    const list: Array<{ email: string; name: string }> = []
    for (const tenant of secondStudent ? [student, secondStudent] : [student]) {
      const parties = [{ email: tenant.email, name: `${tenant.firstName} ${tenant.lastName}` }]
      if (signatoryFor(tenant).isGuardian && tenant.guardianEmail) parties.push({ email: tenant.guardianEmail, name: tenant.guardianName ?? '' })
      for (const party of parties) {
        const email = party.email?.trim()
        if (!email || list.some(item => item.email.toLowerCase() === email.toLowerCase())) continue
        list.push({ email, name: party.name })
      }
    }
    return list
  }

  async function handleSendConcept() {
    if (conceptSendStatus === 'sending') return
    // A contract with an empty landlord block (name, address, IBAN) is not valid; send only once the profile is filled in.
    if (!landlord || !isLandlordProfileComplete(landlord)) {
      setStatusMessage('Vul eerst je verhuurdersprofiel aan (Account): naam, adres en rekeningnummer komen in het contract.')
      return
    }
    if (!student.email) {
      setConceptSendStatus('error')
      setStatusMessage('Geen e-mailadres gevonden voor deze student.')
      return
    }
    setConceptSendStatus('sending')
    setStatusMessage('Concept wordt verstuurd...')
    try {
      const conceptBundle = { contract, room, student, secondStudent, property, landlord }
      const html = generateContractHtml(conceptBundle, { isConcept: true })
      let pdfBase64: string | undefined
      try {
        pdfBase64 = await generateContractPdfBase64(conceptBundle, { isConcept: true })
      } catch (pdfError) {
        console.error('Concept PDF-generatie mislukt, verstuur HTML fallback:', pdfError)
      }
      // Same people as the signed contract: every tenant, and the guardian of a minor.
      for (const party of contractRecipients()) {
        const key = `concept:${party.email.toLowerCase()}`
        if (mailedRef.current.has(key)) continue // already got it before a later address failed
        await sendContractEmail(party.email, party.name, html, pdfBase64, true, contract.id)
        mailedRef.current.add(key)
      }
      await saveConceptSentAt(contract.id)
      const conceptSentAt = new Date().toISOString()
      setBundle(prev => prev ? { ...prev, contract: { ...prev.contract, conceptSentAt } } : null)
      setConceptSendStatus('sent')
      setStatusMessage(null)
    } catch (err) {
      setConceptSendStatus('error')
      setStatusMessage(err instanceof Error ? err.message : 'Concept kon niet verstuurd worden.')
    }
  }

  async function handleSend() {
    if (sendStatus === 'sending') return
    // A contract with an empty landlord block (name, address, IBAN) is not valid; send only once the profile is filled in.
    if (!landlord || !isLandlordProfileComplete(landlord)) {
      setStatusMessage('Vul eerst je verhuurdersprofiel aan (Account): naam, adres en rekeningnummer komen in het contract.')
      return
    }
    if (!student.email) {
      setSendStatus('error')
      setStatusMessage('Geen e-mailadres gevonden voor deze student.')
      return
    }
    // Never send a signed contract without the signature images (e.g. signed before signatures were stored).
    if (!landlordSignatureDataUrl || !studentSignatureDataUrl || (secondStudent && !secondStudentSignatureDataUrl)) {
      setStatusMessage('De handtekeningen van dit contract zijn niet bewaard. Teken opnieuw, daarna kun je versturen.')
      setShowSignatureModal(true)
      return
    }
    setSendStatus('sending')
    setStatusMessage('PDF wordt gegenereerd...')
    try {
      const bundle = {
        contract,
        room,
        student,
        secondStudent,
        property,
        inspection: startInspection,
        inspectionItems: startInspectionItems,
        landlord,
        landlordSignatureDataUrl,
        studentSignatureDataUrl,
        secondStudentSignatureDataUrl,
      }
      const html = generateContractHtml(bundle)
      setStatusMessage('PDF wordt gegenereerd...')
      let pdfBase64: string | undefined
      try {
        pdfBase64 = await generateContractPdfBase64(bundle)
      } catch (pdfError) {
        console.error('PDF-generatie mislukt, verstuur HTML fallback:', pdfError)
      }
      setStatusMessage('Contract wordt verstuurd...')
      const recipients: string[] = []
      for (const party of contractRecipients()) {
        const key = `signed:${party.email.toLowerCase()}`
        // A retry after one address failed does not mail the others a second time.
        if (!mailedRef.current.has(key)) {
          await sendContractEmail(party.email, party.name, html, pdfBase64, false, contract.id)
          mailedRef.current.add(key)
        }
        recipients.push(party.email)
      }
      await updateContractStatus(contract.id, 'sent')
      const sentAt = new Date().toISOString()
      setBundle(prev => prev ? { ...prev, contract: { ...prev.contract, status: 'sent', sentAt, signedAt: prev.contract.signedAt ?? sentAt } } : null)
      setSendStatus('sent')
      setStatusMessage(`Contract is verstuurd naar ${recipients.join(' en ')}.`)
    } catch (err) {
      setSendStatus('error')
      setStatusMessage(err instanceof Error ? err.message : 'Contract kon niet verstuurd worden.')
    }
  }

  async function openDeleteConfirm() {
    const tenantIds = [contract.studentId, contract.secondStudentId].filter((id): id is string => Boolean(id))
    const others = (await getContracts().catch(() => [])).filter(other => other.id !== contract.id)
    setKeepsStudent(unreferencedStudentIds(tenantIds, others).length < tenantIds.length)
    setShowDeleteConfirm(true)
  }

  async function handleDelete() {
    setDeleteStatus('deleting')
    setStatusMessage(null)
    try {
      await deleteContractBundleData(contract.id)
      navigate('/')
    } catch (err) {
      setDeleteStatus('error')
      setShowDeleteConfirm(false)
      setStatusMessage(err instanceof Error ? err.message : 'Student verwijderen mislukt.')
    }
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
      <div className="border-b border-white/65 bg-white/38 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-sm font-bold text-accent"
        >
          Contracten
        </button>
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">

          <section className="glass rounded-2xl p-4">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent/10">
                {student.photoUrl ? (
                  <img src={student.photoUrl} alt="Student" className="h-full w-full rounded-2xl object-cover" />
                ) : (
                  <User size={26} className="text-accent" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  {student.firstName} {student.lastName}
                </h1>
                <p className="mt-1 text-sm font-medium text-slate-500">
                  Kamer {room.roomNumber}, {property.name}
                </p>
                {isMinor(student.dateOfBirth) && student.guardianName && (
                  <p className="mt-1 text-xs font-semibold text-amber-600">
                    Minderjarig — voogd: {student.guardianName}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Student verwijderen"
                onClick={openDeleteConfirm}
                className="glass-chip flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              >
                <Trash2 size={15} className="text-red-500" />
              </button>
            </div>

            {secondStudent && (
              <div className="mt-4 flex items-start gap-4 border-t border-white/60 pt-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent/10">
                  {secondStudent.photoUrl ? (
                    <img src={secondStudent.photoUrl} alt="Student" className="h-full w-full rounded-2xl object-cover" />
                  ) : (
                    <User size={26} className="text-accent" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {secondStudent.firstName} {secondStudent.lastName}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-500">
                    Kamer {room.roomNumber}, {property.name}
                  </p>
                  {isMinor(secondStudent.dateOfBirth) && secondStudent.guardianName && (
                    <p className="mt-1 text-xs font-semibold text-amber-600">
                      Minderjarig — voogd: {secondStudent.guardianName}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <ActionButton
                label="Verlengen"
                icon={CalendarPlus}
                onClick={() => navigate(`/contracts/${contract.id}/renew`)}
              />
              <ActionButton
                label="PDF maken"
                icon={Download}
                onClick={() => setPreviewHtml(generateContractHtml({
                  contract,
                  room,
                  student,
                  secondStudent,
                  property,
                  inspection: startInspection,
                  inspectionItems: startInspectionItems,
                  landlord,
                  landlordSignatureDataUrl,
                  studentSignatureDataUrl,
                  secondStudentSignatureDataUrl,
                }))}
              />
            </div>
          </section>

          {savedDraft && (
            <section
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-800"
            >
              <p className="text-sm font-bold">Concept opgeslagen</p>
              <p className="mt-1 text-xs font-semibold text-emerald-700">
                Dit contract staat nu in je dashboard en is gekoppeld aan je account.
              </p>
            </section>
          )}

          <section className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
            <div className="mb-3 flex items-center gap-2">
              <Home size={16} className="text-accent" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Voortgang</h2>
            </div>
            <div className="flex flex-col gap-2">
              <ProgressRow
                label="Contract aangemaakt"
                done={true}
                date={contract.createdAt}
                datePrefix="Concept"
                secondaryAction={!signedDone && !contract.conceptSentAt && conceptSendStatus !== 'sending' ? handleSendConcept : undefined}
                secondaryLabel={!sentDone && !contract.conceptSentAt && conceptSendStatus !== 'sending' ? 'Concept sturen' : undefined}
                conceptSentAt={contract.conceptSentAt}
              />
              <ProgressRow
                label={signatureProgressLabel}
                done={signedDone}
                date={contract.signedAt}
                datePrefix="Definitief contract"
                primaryAction={!signedDone && signStatus !== 'signing' ? () => setShowSignatureModal(true) : undefined}
                primaryLabel={!signedDone ? (signStatus === 'signing' ? 'Opslaan...' : 'Handtekeningen opslaan') : undefined}
                primaryDisabled={signStatus === 'signing'}
              />
              <ProgressRow
                label="Versturen naar student"
                done={sentDone}
                blocked={!signedDone}
                date={contract.sentAt}
                datePrefix="Verstuurd"
                primaryAction={signedDone && !sentDone ? handleSend : undefined}
                primaryLabel={signedDone && !sentDone ? (sendStatus === 'sending' ? 'Versturen...' : 'Versturen') : undefined}
                primaryDisabled={sendStatus === 'sending'}
              />
            </div>
            {statusMessage && (
              <div
                role="status"
                className={cn(
                  'mt-3 rounded-xl border px-3 py-2 text-sm font-semibold',
                  sendStatus === 'sent'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : sendStatus === 'sending' || conceptSendStatus === 'sending'
                      ? 'border-slate-200 bg-white/65 text-slate-600'
                      : 'border-red-200 bg-red-50 text-red-700',
                )}
              >
                {statusMessage}
              </div>
            )}
          </section>

          <section className="grid gap-3 md:grid-cols-2">
            <InfoCard
              icon={Building2}
              title="Kamer"
              rows={[
                ['Pand', property.name],
                ['Adres', formatAddress(property)],
                ['Kamer', room.roomNumber],
                ['Type', ROOM_TYPE_LABEL[room.roomType]],
              ]}
            />
            <InfoCard
              icon={Home}
              title="Contract"
              rows={[
                ['Schooljaar', contract.schoolYear],
                ['Huurprijs', `${formatEuro(effectiveMonthlyRent)}/maand`],
                ['Vaste kosten', `${formatEuro(effectiveFixedCosts)}/maand`],
                ['Studentenbelasting', `${formatEuro(effectiveStudentTax)}/maand`],
                ['Waarborg', formatEuro(room.deposit)],
              ]}
            />
          </section>

          <section
            aria-labelledby="inspection-passport-heading"
            className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl"
          >
            <div className="mb-3 flex items-center gap-2">
              <ClipboardList size={16} className="text-accent" />
              <h2 id="inspection-passport-heading" className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Inspectiepaspoort
              </h2>
            </div>
            <div className="flex flex-col gap-2">
              <InspectionRow
                label="Startplaatsbeschrijving"
                inspection={startInspection}
                onStart={() => navigate('/inspections/new', { state: { contractId: contract.id, type: 'start' } })}
                onView={() => { if (startInspection) navigate(`/inspections/${startInspection.id}`) }}
              />
              <InspectionRow
                label="Eindplaatsbeschrijving"
                inspection={endInspection}
                secondary={!startInspection}
                onStart={() => navigate('/inspections/new', { state: { contractId: contract.id, type: 'end' } })}
                onView={() => { if (endInspection) navigate(`/inspections/${endInspection.id}`) }}
              />
            </div>
          </section>
        </div>
      </main>

      {previewHtml && (
        <DocumentPreview
          html={previewHtml}
          title={`Huurovereenkomst ${student.firstName} ${student.lastName}`}
          filename={pdfFilename('huurovereenkomst', student.firstName, student.lastName)}
          onClose={() => setPreviewHtml(null)}
        />
      )}
      {showSignatureModal && (
        <SignatureModal
          tenantLabels={signatureParties}
          onConfirm={handleSignatureConfirm}
          onClose={() => setShowSignatureModal(false)}
        />
      )}
      {showDeleteConfirm && (
        <ConfirmDeleteModal
          studentName={`${student.firstName} ${student.lastName}`}
          schoolYear={contract.schoolYear}
          keepsStudent={keepsStudent}
          isDeleting={deleteStatus === 'deleting'}
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}

function ActionButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string
  icon: React.ElementType
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="glass-chip flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-700"
    >
      <Icon size={16} className="text-accent" />
      {label}
    </button>
  )
}

function ConfirmDeleteModal({
  studentName,
  schoolYear,
  keepsStudent,
  isDeleting,
  onCancel,
  onConfirm,
}: {
  studentName: string
  schoolYear: string
  keepsStudent: boolean
  isDeleting: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const dialogRef = useDialog<HTMLDivElement>(onCancel)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby="delete-student-title" className="w-full max-w-md rounded-2xl border border-white/80 bg-white p-5 shadow-2xl">
        <h2 id="delete-student-title" className="text-lg font-bold text-slate-900">
          {keepsStudent ? 'Contract verwijderen?' : 'Student verwijderen?'}
        </h2>
        <p className="mt-2 text-sm font-medium text-slate-600">
          {keepsStudent
            ? `Het contract van ${studentName} voor ${schoolYear} en de plaatsbeschrijvingen ervan worden verwijderd. De student blijft bewaard, want die heeft nog een ander contract.`
            : `Weet je zeker dat je ${studentName} wilt verwijderen? Het contract en gekoppelde plaatsbeschrijvingen worden ook verwijderd.`}
        </p>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="flex-1 rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 disabled:opacity-50"
          >
            Nee, behouden
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {isDeleting ? 'Verwijderen...' : 'Ja, verwijderen'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ProgressRow({
  label,
  done,
  blocked,
  date,
  datePrefix,
  primaryAction,
  primaryLabel,
  primaryDisabled,
  secondaryAction,
  secondaryLabel,
  conceptSentAt,
}: {
  label: string
  done: boolean
  blocked?: boolean
  date?: string
  datePrefix?: string
  primaryAction?: () => void
  primaryLabel?: string
  primaryDisabled?: boolean
  secondaryAction?: () => void
  secondaryLabel?: string
  conceptSentAt?: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100/70 bg-white/40 px-4 py-3">
      <div className="flex items-center gap-3">
        {done ? (
          <Check size={15} className="shrink-0 text-green-500" />
        ) : (
          <div className={cn('h-4 w-4 shrink-0 rounded-full border-2', blocked ? 'border-slate-200' : 'border-accent')} />
        )}
        <div>
          <p className={cn('text-sm font-bold', blocked && !done ? 'text-slate-400' : 'text-slate-800')}>{label}</p>
          {done && date && (
            <p className="text-xs text-slate-500">
              {datePrefix ? `${datePrefix}: ` : ''}
              {new Date(date).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          )}
          {!done && blocked && <p className="text-xs text-slate-500">Wacht op vorige stap</p>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {conceptSentAt && (
          <span className="text-xs font-semibold text-accent">
            ✓ Verstuurd {new Date(conceptSentAt).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        )}
        {!conceptSentAt && secondaryAction && secondaryLabel && (
          <button
            type="button"
            onClick={secondaryAction}
            className="glass-chip rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700"
          >
            {secondaryLabel}
          </button>
        )}
        {primaryLabel && (primaryAction || primaryDisabled) && (
          <button type="button" onClick={primaryAction} disabled={primaryDisabled} className="btn-primary px-3 py-1.5 text-xs disabled:opacity-60">
            {primaryLabel}
          </button>
        )}
      </div>
    </div>
  )
}

function InfoCard({
  icon: Icon,
  title,
  rows,
}: {
  icon: React.ElementType
  title: string
  rows: Array<[string, string]>
}) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
      <div className="mb-3 flex items-center gap-2">
        <Icon size={16} className="text-accent" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">{title}</h2>
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-slate-100/70 py-2 last:border-0">
          <span className="text-xs font-semibold text-slate-500">{label}</span>
          <span className="text-right text-sm font-bold text-slate-800">{value}</span>
        </div>
      ))}
    </div>
  )
}

function InspectionRow({
  label,
  inspection,
  onStart,
  onView,
  secondary = false,
}: {
  label: string
  inspection?: { id: string; createdAt: string }
  secondary?: boolean
  onStart: () => void
  onView: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100/70 bg-white/40 px-4 py-3">
      <div className="flex items-center gap-3">
        {inspection ? (
          <Check size={15} className="shrink-0 text-green-500" />
        ) : (
          <div className="h-4 w-4 shrink-0 rounded-full border-2 border-slate-300" />
        )}
        <div>
          <p className="text-sm font-bold text-slate-800">{label}</p>
          {inspection ? (
            <p className="text-xs text-slate-500">
              {new Date(inspection.createdAt).toLocaleDateString('nl-BE', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          ) : (
            <p className="text-xs text-slate-500">Nog niet gedaan</p>
          )}
        </div>
      </div>
      {inspection ? (
        <button
          type="button"
          onClick={onView}
          className="glass-chip rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700"
        >
          Bekijken →
        </button>
      ) : (
        <button
          type="button"
          onClick={onStart}
          className={secondary ? 'glass-chip rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700' : 'btn-primary px-3 py-1.5 text-xs'}
        >
          Starten
        </button>
      )}
    </div>
  )
}
