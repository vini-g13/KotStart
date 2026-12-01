import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAdminStats, type AdminStats } from '../lib/data'
import { useAuth } from '../contexts/AuthContext'
import { formatIsoDate } from '../lib/format'
import { SkeletonDetail } from '../components/ui/Skeleton'

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–')
const sum = (record: Partial<Record<string, number>>) => Object.values(record).reduce<number>((a, b) => a + (b ?? 0), 0)

function Tile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
    </div>
  )
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <section className="glass rounded-2xl p-4">
      <h2 className="text-sm font-bold text-slate-900">{title}</h2>
      <dl className="mt-2 divide-y divide-slate-200/70">
        {rows.map(([label, n]) => (
          <div key={label} className="flex justify-between py-1.5 text-sm">
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Owner dashboard: aggregate usage only (no names, e-mails or contract contents). Access: admin_users. */
export default function AdminPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [denied, setDenied] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    getAdminStats()
      .then(setStats)
      .catch((err: { code?: string }) => (err?.code === '42501' ? setDenied(true) : setFailed(true)))
  }, [])

  if (denied || failed) {
    return (
      <main className="mx-auto max-w-md px-5 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{denied ? 'Geen toegang' : 'Cijfers laden mislukt'}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {denied ? `Het account ${user?.email ?? ''} is geen beheerder.` : 'Probeer het straks opnieuw.'}
        </p>
        <Link to="/" className="mt-6 inline-flex min-h-11 items-center font-semibold text-accent-dark hover:underline">Naar de app</Link>
      </main>
    )
  }

  if (!stats) {
    return <SkeletonDetail label="Laden" />
  }

  const contracts = sum(stats.contractsByStatus)
  const maxWeek = Math.max(1, ...stats.signupsPerWeek.map(w => w.count))

  return (
    <main className="mx-auto max-w-5xl px-5 pb-16 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-accent-dark">KotStart beheer</p>
          <h1 className="text-3xl font-bold text-slate-900">Hoe het gaat</h1>
        </div>
        <p className="text-sm text-slate-500">Bijgewerkt {new Date(stats.generatedAt).toLocaleString('nl-BE')}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Verhuurders" value={stats.landlords} hint={`${stats.landlordsConfirmed} bevestigd`} />
        <Tile label="Actief, 7 dagen" value={stats.active7d} hint={`${stats.active30d} in 30 dagen`} />
        <Tile label="Nieuw, 30 dagen" value={stats.signups30d} hint={`${stats.signups7d} deze week`} />
        <Tile label="Met een contract" value={pct(stats.landlordsWithContract, stats.landlords)} hint={`${stats.landlordsWithContract} ${stats.landlordsWithContract === 1 ? 'verhuurder' : 'verhuurders'}`} />
      </div>

      <section className="glass mt-3 rounded-2xl p-4">
        <h2 className="text-sm font-bold text-slate-900">Registraties per week (12 weken)</h2>
        <div className="mt-4 flex h-32 items-end gap-1.5" role="img" aria-label={`Registraties per week: ${stats.signupsPerWeek.map(w => w.count).join(', ')}`}>
          {stats.signupsPerWeek.map(w => (
            <div key={w.week} className="flex flex-1 flex-col items-center justify-end gap-1" title={`Week van ${formatIsoDate(w.week)}: ${w.count}`}>
              <span className="text-xs tabular-nums text-slate-500">{w.count || ''}</span>
              <div className="w-full rounded-t-md bg-accent" style={{ height: `${(w.count / maxWeek) * 100}%`, minHeight: w.count ? 4 : 1 }} />
            </div>
          ))}
        </div>
      </section>

      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Breakdown title={`Contracten (${contracts})`} rows={[
          ['Concept', stats.contractsByStatus.draft ?? 0],
          ['Ondertekend', stats.contractsByStatus.signed ?? 0],
          ['Verstuurd', stats.contractsByStatus.sent ?? 0],
          ['Nieuw in 30 dagen', stats.contracts30d],
        ]} />
        <Breakdown title="Plaatsbeschrijvingen" rows={[
          ['Start', stats.inspectionsByType.start ?? 0],
          ['Einde', stats.inspectionsByType.end ?? 0],
          ['Links open', stats.delegationByStatus.pending ?? 0],
          ['Wacht op nazicht', stats.delegationByStatus.submitted ?? 0],
        ]} />
        <Breakdown title="Gebruik" rows={[
          ['Panden', stats.properties],
          ['Kamers', stats.rooms],
          ['Huurders', stats.students],
          ['Profiel ingevuld', stats.landlordsWithProfile],
          ['E-mails, 24 uur', stats.emails24h],
        ]} />
      </div>

      <p className="mt-6 text-sm text-slate-500">
        Alleen totalen. Namen, e-mailadressen en de inhoud van contracten zijn hier niet zichtbaar.
      </p>
    </main>
  )
}
