import { type RefObject, useEffect, useRef, useState } from 'react'
import SignaturePad from 'signature_pad'
import { X } from 'lucide-react'
import { useDialog } from '../lib/useDialog'

type PadKey = 'landlord' | 'student' | 'secondStudent'

interface SignatureModalProps {
  /** One label per tenant, in order: the first student, then the second student of a double room. */
  tenantLabels: string[]
  onConfirm: (signatures: { landlord: string; student: string; secondStudent?: string }) => void
  onClose: () => void
}

export default function SignatureModal({ tenantLabels, onConfirm, onClose }: SignatureModalProps) {
  const pads: Array<{ key: PadKey; label: string }> = [
    { key: 'landlord', label: 'Handtekening verhuurder' },
    { key: 'student', label: tenantLabels[0] ?? 'Handtekening huurder' },
    ...(tenantLabels[1] ? [{ key: 'secondStudent' as const, label: tenantLabels[1] }] : []),
  ]
  const landlordCanvasRef = useRef<HTMLCanvasElement>(null)
  const studentCanvasRef = useRef<HTMLCanvasElement>(null)
  const secondStudentCanvasRef = useRef<HTMLCanvasElement>(null)
  const canvasRefs = { landlord: landlordCanvasRef, student: studentCanvasRef, secondStudent: secondStudentCanvasRef }
  const padRefs = useRef<Partial<Record<PadKey, SignaturePad>>>({})
  const [emptyState, setEmptyState] = useState<Record<PadKey, boolean>>({ landlord: true, student: true, secondStudent: true })
  const hasSecond = pads.length === 3

  useEffect(() => {
    const created: SignaturePad[] = []
    const entries: Array<[PadKey, HTMLCanvasElement | null]> = [
      ['landlord', landlordCanvasRef.current],
      ['student', studentCanvasRef.current],
      ['secondStudent', secondStudentCanvasRef.current],
    ]
    for (const [key, canvas] of entries) {
      if (!canvas) continue
      const ratio = Math.max(window.devicePixelRatio || 1, 1)
      canvas.width = canvas.offsetWidth * ratio
      canvas.height = canvas.offsetHeight * ratio
      canvas.getContext('2d')?.scale(ratio, ratio)

      const pad = new SignaturePad(canvas, { penColor: '#1e3a5f', backgroundColor: 'rgb(255,255,255)' })
      pad.addEventListener('endStroke', () => setEmptyState(previous => ({ ...previous, [key]: pad.isEmpty() })))
      padRefs.current[key] = pad
      created.push(pad)
    }

    // Turning the phone (often done to sign in landscape) changes the canvas size; without resizing the
    // drawing buffer, the line lands away from the finger and stretches. Keep what was drawn.
    function resize() {
      for (const [key, canvas] of entries) {
        const pad = padRefs.current[key]
        if (!canvas || !pad) continue
        const ratio = Math.max(window.devicePixelRatio || 1, 1)
        const width = canvas.offsetWidth * ratio
        const height = canvas.offsetHeight * ratio
        if (canvas.width === width && canvas.height === height) continue
        const strokes = pad.toData()
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d')?.scale(ratio, ratio)
        pad.clear()
        pad.fromData(strokes)
      }
    }
    window.addEventListener('resize', resize)
    window.addEventListener('orientationchange', resize)
    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('orientationchange', resize)
      created.forEach(pad => pad.off())
    }
  }, [hasSecond])

  function handleClear(key: PadKey) {
    padRefs.current[key]?.clear()
    setEmptyState(previous => ({ ...previous, [key]: true }))
  }

  const canConfirm = pads.every(pad => !emptyState[pad.key])

  function handleConfirm() {
    const images = pads.map(pad => {
      const signaturePad = padRefs.current[pad.key]
      return signaturePad && !signaturePad.isEmpty() ? signaturePad.toDataURL('image/png') : null
    })
    if (images.some(image => image === null)) return
    const [landlord, student, secondStudent] = images as string[]
    onConfirm({ landlord, student, ...(secondStudent ? { secondStudent } : {}) })
  }

  const dialogRef = useDialog<HTMLDivElement>(onClose)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="signature-title" className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-3xl border border-white/70 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="signature-title" className="text-lg font-bold text-slate-900">Handtekeningen opslaan</h2>
            <p className="text-xs text-slate-500">Teken hieronder met vinger of muis</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sluiten"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200"
          >
            <X size={16} />
          </button>
        </div>

        {pads.map(pad => (
          <SignatureBox
            key={pad.key}
            label={pad.label}
            canvasRef={canvasRefs[pad.key]}
            isEmpty={emptyState[pad.key]}
            onClear={() => handleClear(pad.key)}
          />
        ))}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!canConfirm}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-40"
          >
            Handtekeningen opslaan
          </button>
        </div>
      </div>
    </div>
  )
}

function SignatureBox({
  label,
  canvasRef,
  isEmpty,
  onClear,
}: {
  label: string
  canvasRef: RefObject<HTMLCanvasElement>
  isEmpty: boolean
  onClear: () => void
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
        <button
          type="button"
          onClick={onClear}
          aria-label={`${label} wissen`}
          className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          Wissen
        </button>
      </div>
      <div className="relative rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
        <canvas
          ref={canvasRef}
          aria-label={`Tekenvak: ${label}`}
          className="h-36 w-full touch-none rounded-2xl"
          style={{ cursor: 'crosshair' }}
        />
        {isEmpty && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-300">
            Teken hier
          </p>
        )}
      </div>
    </div>
  )
}
