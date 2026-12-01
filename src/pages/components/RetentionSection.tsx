import { useEffect, useState } from 'react'
import { Archive } from 'lucide-react'
import { deleteContractBundleData, getContracts, getStudents } from '../../lib/data'
import { TENANT_RETENTION_YEARS } from '../../lib/legal'
import { contractsPastRetention } from '../../lib/retention'

interface Expired { id: string; label: string }

/** Storage limitation (AVG art. 5.1.e): lists contracts past the retention term and lets the landlord remove them. */
export default function RetentionSection() {
  const [expired, setExpired] = useState<Expired[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([getContracts(), getStudents()])
      .then(([contracts, students]) => {
        if (cancelled) return
        const names = new Map(students.map(s => [s.id, `${s.firstName} ${s.lastName}`.trim()]))
        setExpired(contractsPastRetention(contracts).map(c => ({ id: c.id, label: `${names.get(c.studentId) ?? 'Onbekende huurder'} · ${c.schoolYear}` })))
      })
      .catch(() => { if (!cancelled) setExpired([]) })
    return () => { cancelled = true }
  }, [])

  if (!expired || expired.length === 0) return null

  async function handleDelete() {
    setBusy(true)
    setError(null)
    const left: Expired[] = []
    for (const item of expired!) {
      try {
        await deleteContractBundleData(item.id)
      } catch {
        left.push(item)
      }
    }
    setExpired(left)
    setBusy(false)
    setConfirming(false)
    if (left.length > 0) setError('Niet alle contracten konden verwijderd worden. Probeer het opnieuw.')
  }

  return (
    <section id="bewaartermijn" className="glass rounded-2xl p-5">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
        <Archive size={14} aria-hidden="true" />
        Bewaartermijn voorbij
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Deze huur is meer dan {TENANT_RETENTION_YEARS} jaar afgelopen. Zijn alle rechten en plichten afgehandeld, verwijder dan
        het contract met de plaatsbeschrijving, foto’s en handtekeningen.
      </p>
      <ul className="mt-3 flex flex-col gap-1 text-sm text-slate-800">
        {expired.map(item => <li key={item.id}>{item.label}</li>)}
      </ul>
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:border-slate-300"
        >
          {expired.length === 1 ? 'Dit contract verwijderen' : `Deze ${expired.length} contracten verwijderen`}
        </button>
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            className="min-h-11 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {busy ? 'Bezig met verwijderen...' : 'Definitief verwijderen'}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={busy}
            className="min-h-11 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-white/60"
          >
            Annuleren
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  )
}
