import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import ActionBar from './components/ActionBar'
import StudentRow from './components/StudentRow'
import EmptyState from './components/EmptyState'
import { PROPERTIES } from '../lib/mockData'
import { isSupabaseConfigured } from '../lib/supabase'
import { currentSchoolYear, getContracts, getDashboardRowsData, getLandlordProfile, getProperties, getPropertyDelegation, getSchoolYears, isLandlordProfileComplete, pickSchoolYear } from '../lib/data'
import type { Property, StudentDashboardRow } from '../types'
import { SkeletonRows } from '../components/ui/Skeleton'
import { contractsPastRetention } from '../lib/retention'

type SortKey = 'student' | 'room'
type SortDir = 'asc' | 'desc'

const PROPERTY_STORAGE_KEY = 'kotstart_dashboard_property_id'
const YEAR_STORAGE_KEY = 'kotstart_dashboard_school_year'
// Demo mode shows the sample building; a real account starts empty instead of flashing someone else's data.
const INITIAL_PROPERTIES = isSupabaseConfigured ? [] : PROPERTIES

function getStoredPropertyId(): string | null {
  try {
    return localStorage.getItem(PROPERTY_STORAGE_KEY)
  } catch {
    return null
  }
}

function storePropertyId(id: string): void {
  try {
    localStorage.setItem(PROPERTY_STORAGE_KEY, id)
  } catch {
    // ignore
  }
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const [schoolYear, setSchoolYear] = useState(() => {
    try { return localStorage.getItem(YEAR_STORAGE_KEY) ?? currentSchoolYear() } catch { return currentSchoolYear() }
  })
  const [schoolYears, setSchoolYears] = useState<string[]>([])
  const [propertyId, setPropertyId] = useState(() => getStoredPropertyId() ?? INITIAL_PROPERTIES[0]?.id ?? '')
  const [propertiesLoaded, setPropertiesLoaded] = useState(false)
  const [sortKey, setSortKey] = useState<SortKey>('room')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [properties, setProperties] = useState<Property[]>(INITIAL_PROPERTIES)
  const [baseRows, setBaseRows] = useState<StudentDashboardRow[]>([])
  const [delegationMode, setDelegationMode] = useState<'together' | 'delegate'>('together')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [profileComplete, setProfileComplete] = useState(true)
  const [showProfileWarning, setShowProfileWarning] = useState(false)

  useEffect(() => {
    getLandlordProfile()
      .then(profile => {
        const complete = isLandlordProfileComplete(profile)
        setProfileComplete(complete)
        // First visit with an empty profile: say up front what is needed before the first contract.
        if (!complete) setShowProfileWarning(true)
      })
      .catch(() => setProfileComplete(true))
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadProperties() {
      try {
        const nextProperties = await getProperties()
        if (cancelled) return
        setProperties(nextProperties)
        setPropertiesLoaded(true)
        if (!nextProperties.some(property => property.id === propertyId)) {
          const fallbackId = nextProperties[0]?.id ?? ''
          setPropertyId(fallbackId)
          if (fallbackId) storePropertyId(fallbackId)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Panden konden niet geladen worden')
      }
    }

    loadProperties()
    return () => {
      cancelled = true
    }
  }, [propertyId])

  useEffect(() => {
    let cancelled = false
    getSchoolYears()
      .then(years => {
        if (cancelled) return
        setSchoolYears(years)
        setSchoolYear(previous => pickSchoolYear(years, previous))
      })
      .catch(() => { /* keep the current year */ })
    return () => { cancelled = true }
  }, [])

  function handleSchoolYearChange(year: string) {
    setSchoolYear(year)
    try { localStorage.setItem(YEAR_STORAGE_KEY, year) } catch { /* private mode */ }
  }

  useEffect(() => {
    if (!propertyId) return
    let cancelled = false

    async function loadDelegation() {
      try {
        const mode = await getPropertyDelegation(propertyId)
        if (!cancelled) setDelegationMode(mode)
      } catch {
        if (!cancelled) setDelegationMode('together')
      }
    }

    loadDelegation()
    return () => { cancelled = true }
  }, [propertyId])

  useEffect(() => {
    if (!propertyId) {
      setBaseRows([])
      setLoading(!propertiesLoaded)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)

    async function loadRows() {
      try {
        const nextRows = await getDashboardRowsData(propertyId, schoolYear)
        if (!cancelled) setBaseRows(nextRows)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Dashboard kon niet geladen worden')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadRows()
    return () => {
      cancelled = true
    }
  }, [propertyId, schoolYear, propertiesLoaded])

  const rows = useMemo((): StudentDashboardRow[] => {
    return [...baseRows].sort((a, b) => {
      const valA = sortKey === 'student' ? `${a.lastName} ${a.firstName}` : a.roomNumber
      const valB = sortKey === 'student' ? `${b.lastName} ${b.firstName}` : b.roomNumber
      const cmp = valA.localeCompare(valB, 'nl')
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [baseRows, sortKey, sortDir])

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  function handlePropertyChange(id: string) {
    setPropertyId(id)
    storePropertyId(id)
  }

  // Storage limitation reminder; the cleanup itself lives on /account.
  const [pastRetention, setPastRetention] = useState(0)
  useEffect(() => {
    let cancelled = false
    getContracts().then(c => { if (!cancelled) setPastRetention(contractsPastRetention(c).length) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [])

  return (
    <AppShell
      schoolYear={schoolYear}
      propertyId={propertyId}
      onSchoolYearChange={handleSchoolYearChange}
      onPropertyChange={handlePropertyChange}
      properties={properties}
      schoolYears={schoolYears.length ? schoolYears : [schoolYear]}
    >
      <div className="flex flex-col h-full">
        <ActionBar
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onNewContract={() => {
            if (!profileComplete) {
              setShowProfileWarning(true)
              return
            }
            if (!propertyId) {
              navigate('/properties')
              return
            }
            navigate('/contracts/new', { state: { propertyId, schoolYear } })
          }}
        />

        {showProfileWarning && (
          <div className="mx-4 mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-amber-900">Vul je verhuurdersprofiel aan om contracten aan te maken.</span>
            <button
              type="button"
              onClick={() => navigate('/account', { state: { from: 'dashboard' } })}
              className="shrink-0 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200 transition-colors"
            >
              Profiel invullen
            </button>
          </div>
        )}

        {pastRetention > 0 && (
          <div className="mx-4 mt-3 rounded-xl border border-slate-200 bg-white/70 px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-700">
              {pastRetention === 1 ? '1 oud contract is' : `${pastRetention} oude contracten zijn`} de bewaartermijn voorbij.
            </span>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200 transition-colors"
            >
              Opruimen
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <SkeletonRows label="Studenten laden" />
          ) : error ? (
            <div className="p-6 text-sm font-semibold text-red-600">{error}</div>
          ) : propertiesLoaded && properties.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
              <h3 className="mb-1.5 text-base font-bold text-slate-700">Voeg eerst een pand toe</h3>
              <p className="mb-5 max-w-[260px] text-sm leading-relaxed text-slate-600">Met je pand en kamers erin kun je meteen een contract opmaken.</p>
              <button type="button" onClick={() => navigate('/properties')} className="btn-primary px-5 py-2.5 text-sm">Pand toevoegen</button>
            </div>
          ) : rows.length === 0 ? (
            <EmptyState schoolYear={schoolYear} />
          ) : (
            rows.map((row, idx) => (
              <StudentRow
                key={row.studentId}
                row={row}
                isEven={idx % 2 === 1}
                onStartInspection={(contractId) => {
                  const matchedRow = rows.find(r => r.contractId === contractId)
                  if (matchedRow?.startInspectionDone) {
                    navigate(`/contracts/${contractId}`)
                  } else if (matchedRow?.inspectionTokenStatus === 'submitted') {
                    navigate(`/inspections/review/${contractId}`)
                  } else if (matchedRow?.inspectionTokenStatus === 'pending') {
                    navigate('/inspections/delegate', { state: { contractId } })
                  } else if (delegationMode === 'delegate') {
                    navigate('/inspections/delegate', { state: { contractId } })
                  } else {
                    navigate('/inspections/new', { state: { contractId, type: 'start' } })
                  }
                }}
                // Already done: open the contract (with its inspection passport) instead of a second, duplicate form.
                onRenew={(contractId) => {
                  const matchedRow = rows.find(r => r.contractId === contractId)
                  navigate(matchedRow?.renewDone ? `/contracts/${contractId}` : `/contracts/${contractId}/renew`)
                }}
                onEndInspection={(contractId) => {
                  const matchedRow = rows.find(r => r.contractId === contractId)
                  if (matchedRow?.endInspectionDone) navigate(`/contracts/${contractId}`)
                  else navigate('/inspections/new', { state: { contractId, type: 'end' } })
                }}
                onOpenContract={(contractId) =>
                  navigate(`/contracts/${contractId}`)
                }
              />
            ))
          )}
        </div>
      </div>
    </AppShell>
  )
}
