import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, Trash2 } from 'lucide-react'
import { deleteAccount, exportMyData } from '../../lib/data'
import { useAuth } from '../../contexts/AuthContext'
import { formatIsoDate } from '../../lib/format'

const CONFIRM_WORD = 'VERWIJDER'

/** AVG rights in the app: access/portability (art. 15, 20) and erasure (art. 17). */
export default function PrivacySection() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  async function handleExport() {
    setError(null)
    setBusy('export')
    try {
      const data = await exportMyData()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `kotstart-gegevens-${formatIsoDate(new Date().toISOString())}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('Downloaden is mislukt. Probeer het opnieuw.')
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy('delete')
    try {
      await deleteAccount(confirmText.trim())
      await signOut().catch(() => undefined) // the session is already gone with the user
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account verwijderen is mislukt.')
      setBusy(null)
    }
  }

  return (
    <section className="glass rounded-2xl p-5">
      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Privacy en gegevens</h2>
      <p className="mt-1 text-sm text-slate-600">
        Lees de <Link to="/privacy" className="font-semibold text-accent-dark underline">privacyverklaring</Link> en
        de <Link to="/voorwaarden" className="font-semibold text-accent-dark underline">voorwaarden</Link>.
      </p>

      <button
        type="button"
        onClick={handleExport}
        disabled={busy !== null}
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:border-slate-300 disabled:opacity-60"
      >
        <Download size={16} aria-hidden="true" />
        {busy === 'export' ? 'Even geduld...' : 'Mijn gegevens downloaden'}
      </button>

      <div className="mt-5 border-t border-slate-200/70 pt-4">
        {!confirmOpen ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-red-700 hover:underline"
          >
            <Trash2 size={16} aria-hidden="true" />
            Account verwijderen
          </button>
        ) : (
          <form onSubmit={handleDelete} className="flex flex-col gap-3">
            <p className="text-sm text-slate-700">
              Dit wist je account, panden, contracten, plaatsbeschrijvingen, foto’s en handtekeningen voorgoed. Download eerst je gegevens als je ze wilt bewaren.
            </p>
            <label htmlFor="delete-confirm" className="text-sm font-semibold text-slate-700">
              Typ {CONFIRM_WORD} om te bevestigen
            </label>
            <input
              id="delete-confirm"
              value={confirmText}
              onChange={e => setConfirmText(e.target.value)}
              autoComplete="off"
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-base"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={confirmText.trim() !== CONFIRM_WORD || busy !== null}
                className="min-h-11 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {busy === 'delete' ? 'Bezig met verwijderen...' : 'Account definitief verwijderen'}
              </button>
              <button
                type="button"
                onClick={() => { setConfirmOpen(false); setConfirmText('') }}
                className="min-h-11 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-white/60"
              >
                Annuleren
              </button>
            </div>
          </form>
        )}
      </div>

      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  )
}
