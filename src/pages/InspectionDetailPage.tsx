import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ClipboardList, Download } from 'lucide-react'
import { getContractBundleData, getInspectionData } from '../lib/data'
import { formatMeterValue, generateInspectionHtml, type InspectionDocumentData } from '../lib/pdfDocuments'
import DocumentPreview, { pdfFilename } from '../components/DocumentPreview'
import { cn } from '../lib/cn'
import type { Inspection, InspectionItem } from '../types'
import { SkeletonDetail } from '../components/ui/Skeleton'

type Condition = NonNullable<InspectionItem['condition']>

const CONDITION_LABEL: Record<Condition, string> = {
  good: 'Goed',
  moderate: 'Matig',
  bad: 'Slecht',
  unusable: 'Onbruikbaar',
}

const CONDITION_COLOR: Record<Condition, string> = {
  good: 'bg-green-100 text-green-700',
  moderate: 'bg-yellow-100 text-yellow-700',
  bad: 'bg-orange-100 text-orange-700',
  unusable: 'bg-red-100 text-red-700',
}

function itemBadge(item: InspectionItem): { label: string; colorClass: string } {
  if (item.meterValue != null) {
    return { label: `${formatMeterValue(item.meterValue)} ${item.meterUnit ?? ''}`.trim(), colorClass: 'bg-blue-100 text-blue-700' }
  }

  // Any count item (keys, badges, remotes, ...), not only the default 'Sleutels'.
  if (item.keyCount != null || item.itemName === 'Sleutels') {
    const count = item.keyCount ?? 0
    return { label: `${count} ${count === 1 ? 'stuk' : 'stuks'}`, colorClass: 'bg-slate-100 text-slate-700' }
  }

  const condition = item.condition ?? 'good'
  return { label: CONDITION_LABEL[condition], colorClass: CONDITION_COLOR[condition] }
}

function inspectionHtml(inspection: Inspection, items: InspectionItem[], title: string, parties?: InspectionDocumentData['parties']) {
  return generateInspectionHtml({
    title,
    parties,
    type: inspection.type,
    createdAt: inspection.createdAt,
    overviewPhotoUrls: inspection.overviewPhotoUrls,
    items: items.map(item => ({
      category: item.category,
      itemName: item.itemName,
      condition: item.condition,
      keyCount: item.keyCount ?? null,
      meterValue: item.meterValue ?? null,
      meterUnit: item.meterUnit ?? null,
      photoUrl: item.photoUrl ?? null,
    })),
  })
}

export default function InspectionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [inspection, setInspection] = useState<Inspection | null>(null)
  const [items, setItems] = useState<InspectionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [parties, setParties] = useState<InspectionDocumentData['parties']>()
  const [preview, setPreview] = useState<{ html: string; title: string } | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const data = await getInspectionData(id)
        if (!cancelled) {
          if (data) {
            setInspection(data.inspection)
            setItems(data.items)
            const bundle = await getContractBundleData(data.inspection.contractId).catch(() => null)
            if (!cancelled && bundle) {
              setParties({
                property: bundle.property,
                room: bundle.room,
                landlord: bundle.landlord,
                tenants: bundle.secondStudent ? [bundle.student, bundle.secondStudent] : [bundle.student],
              })
            }
          } else {
            setError('Inspectie niet gevonden')
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Kon inspectie niet laden')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [id])

  if (loading) {
    return <SkeletonDetail label="Plaatsbeschrijving laden" />
  }

  if (error || !inspection) {
    return (
      <div className="p-8">
        <p className="text-sm font-semibold text-red-600">{error ?? 'Inspectie niet gevonden'}</p>
        <button type="button" onClick={() => navigate('/')} className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white">Terug naar overzicht</button>
      </div>
    )
  }

  const grouped = items.reduce<Record<string, InspectionItem[]>>((acc, item) => {
    acc[item.category] = [...(acc[item.category] ?? []), item]
    return acc
  }, {})

  const typeLabel = inspection.type === 'start' ? 'Startplaatsbeschrijving' : 'Eindplaatsbeschrijving'
  const dateLabel = new Date(inspection.createdAt).toLocaleDateString('nl-BE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
      <div className="border-b border-white/65 bg-white/38 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          onClick={() => navigate(`/contracts/${inspection.contractId}`)}
          className="text-sm font-bold text-accent"
        >
          ← Contract
        </button>
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <section className="glass rounded-2xl p-4">
            <div className="flex items-start gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardList size={18} className="text-accent" />
                  <h1 className="text-xl font-bold text-slate-900">{typeLabel}</h1>
                </div>
                <p className="mt-1 text-sm text-slate-500">{dateLabel}</p>
                {parties && (
                  <p className="mt-1 text-sm text-slate-600">
                    {parties.tenants.map(tenant => `${tenant.firstName} ${tenant.lastName}`).join(' en ')} · Kamer {parties.room.roomNumber}, {parties.property.name}
                  </p>
                )}
              </div>
            </div>

            {inspection.overviewPhotoUrls.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {inspection.overviewPhotoUrls.map((url, index) => (
                  <img
                    key={url}
                    src={url}
                    alt={`Overzichtsfoto ${index + 1}`}
                    className="aspect-[4/3] w-full rounded-xl bg-slate-100 object-contain"
                  />
                ))}
              </div>
            )}
          </section>

          {Object.entries(grouped).map(([category, categoryItems]) => (
            <section key={category} className="rounded-2xl border border-white/70 bg-white/45 p-4 backdrop-blur-xl">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">{category}</h2>
              <div className="flex flex-col gap-2">
                {categoryItems.map(item => {
                  const badge = itemBadge(item)
                  return (
                    <div key={item.id} className="rounded-xl border border-slate-100/70 bg-white/40 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{item.itemName}</span>
                        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-bold', badge.colorClass)}>
                          {badge.label}
                        </span>
                      </div>
                      {item.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt={item.itemName}
                          className="mt-2 h-32 w-full rounded-lg bg-slate-100 object-contain"
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}

          {items.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">Geen inspectiepunten gevonden.</p>
          )}

          <button
            type="button"
            onClick={() => setPreview({ html: inspectionHtml(inspection, items, typeLabel, parties), title: typeLabel })}
            className="btn-primary flex items-center justify-center gap-2 px-4 py-3 text-sm"
          >
            <Download size={16} />
            PDF opmaken
          </button>
        </div>
      </main>
      {preview && (
        <DocumentPreview
          html={preview.html}
          title={preview.title}
          filename={pdfFilename(preview.title)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
