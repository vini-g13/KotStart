import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Minus, Plus, Printer, Share2, X } from 'lucide-react'
import { useDialog } from '../lib/useDialog'
import { htmlToPdfBlob } from '../lib/pdfDocuments'

// eslint-disable-next-line react-refresh/only-export-components -- tiny helper that belongs with the preview
export function pdfFilename(...parts: string[]) {
  // Safe on every OS and share target: letters, digits, dashes, underscores.
  const name = parts.join('_').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/_+/g, '_')
  return `${name || 'document'}.pdf`
}

// The documents get their 2cm margins from @page when printed and from html2pdf in the PDF; on screen they
// would touch the edge, so the preview adds the same margin (screen only, the PDF is made from the original).
function withScreenMargins(html: string) {
  const style = '<style>@media screen{html,body{background:#fff;}body{box-sizing:border-box;padding:76px;margin:0;}}</style>'
  return html.includes('</head>') ? html.replace('</head>', `${style}</head>`) : style + html
}

// A4 at 96dpi: the documents are laid out for this width.
const PAGE_WIDTH = 794

/**
 * Full-screen preview of a contract or plaatsbeschrijving inside the app.
 * Replaces the old print window, which on a phone (and in the installed PWA) opened a page you could not
 * zoom out of or leave. Here the page fits the screen, zooms with + and −, and closes with the X or the
 * phone's back gesture. The PDF is made in the background so "Delen" can open the share sheet at once
 * (iOS only allows that straight from a tap).
 */
export default function DocumentPreview({ html, title, filename, onClose }: {
  html: string
  title: string
  filename: string
  onClose: () => void
}) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [docHeight, setDocHeight] = useState(1123)
  const [pdf, setPdf] = useState<File | null>(null)
  const [pdfFailed, setPdfFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  const canShareFiles = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] })

  // Back gesture / back button closes the preview instead of leaving the page.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    window.history.pushState({ ...window.history.state, kotstartPreview: true }, '')
    const onPop = () => closeRef.current()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const close = useCallback(() => {
    if (window.history.state?.kotstartPreview) window.history.back() // popstate then calls onClose
    else onClose()
  }, [onClose])
  // Esc closes the same way as the X, so the extra history entry is cleaned up too.
  const dialogRef = useDialog<HTMLDivElement>(close)

  // Keep the page body from scrolling behind the preview.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [])

  // Fit the A4 page to the available width, and refit on rotation/resize.
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const update = () => setFit(Math.min(1, (el.clientWidth - 16) / PAGE_WIDTH))
    update()
    // Older browsers (iOS < 13.4) have no ResizeObserver; rotation still fires a window resize.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Make the PDF in the background, so sharing or downloading is instant.
  useEffect(() => {
    let cancelled = false
    htmlToPdfBlob(html)
      .then(blob => { if (!cancelled) setPdf(new File([blob], filename, { type: 'application/pdf' })) })
      .catch(() => { if (!cancelled) setPdfFailed(true) })
    return () => { cancelled = true }
  }, [html, filename])

  function measure() {
    const doc = frameRef.current?.contentDocument
    if (doc) setDocHeight(Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0))
  }

  async function share() {
    if (!pdf) return
    setError(null)
    try {
      await navigator.share({ files: [pdf], title })
    } catch (err) {
      // Closing the share sheet is not an error.
      if ((err as DOMException)?.name !== 'AbortError') download()
    }
  }

  function download() {
    if (!pdf) return
    const url = URL.createObjectURL(pdf)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  function print() {
    const win = frameRef.current?.contentWindow
    if (!win) return
    try {
      win.focus()
      win.print()
    } catch {
      setError('Afdrukken lukt niet in deze browser. Download de PDF en druk die af.')
    }
  }

  const scale = fit * zoom
  const pdfLabel = pdfFailed ? 'PDF mislukt' : pdf ? null : 'PDF maken...'

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[60] flex flex-col bg-slate-200">
      <header
        className="flex items-center gap-2 border-b border-slate-300 bg-white px-3 pb-2 shadow-sm"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Sluiten"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
        >
          <X size={22} />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900">{title}</h2>
        <div className="flex shrink-0 items-center rounded-full bg-slate-100">
          <button type="button" aria-label="Uitzoomen" onClick={() => setZoom(z => Math.max(0.5, +(z - 0.25).toFixed(2)))} className="flex h-10 w-10 items-center justify-center text-slate-700">
            <Minus size={18} />
          </button>
          <button type="button" aria-label="Passend maken" onClick={() => setZoom(1)} className="min-w-[3rem] text-xs font-semibold tabular-nums text-slate-700">
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" aria-label="Inzoomen" onClick={() => setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))} className="flex h-10 w-10 items-center justify-center text-slate-700">
            <Plus size={18} />
          </button>
        </div>
      </header>

      <div ref={viewportRef} className="flex-1 overflow-auto overscroll-contain p-2">
        {/* The wrapper takes the scaled size, so scrolling covers exactly the visible page. */}
        <div className="mx-auto bg-white shadow-md" style={{ width: PAGE_WIDTH * scale, height: docHeight * scale }}>
          <iframe
            ref={frameRef}
            title={title}
            srcDoc={withScreenMargins(html)}
            onLoad={measure}
            scrolling="no"
            className="origin-top-left border-0"
            style={{ width: PAGE_WIDTH, height: docHeight, transform: `scale(${scale})` }}
          />
        </div>
      </div>

      <footer
        className="flex flex-col gap-2 border-t border-slate-300 bg-white px-3 pt-2"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        {pdfFailed && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">De PDF kon niet worden gemaakt. Probeer het opnieuw of gebruik Afdrukken op een computer.</p>}
        <div className="flex gap-2">
          {!touch && (
            <button type="button" onClick={print} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50">
              <Printer size={16} /> Afdrukken
            </button>
          )}
          {touch && canShareFiles ? (
            <button type="button" onClick={() => { void share() }} disabled={!pdf} className="btn-primary flex min-h-11 flex-1 items-center justify-center gap-2 text-sm disabled:opacity-60">
              <Share2 size={16} /> {pdfLabel ?? 'Delen of opslaan'}
            </button>
          ) : (
            <button type="button" onClick={download} disabled={!pdf} className="btn-primary flex min-h-11 flex-1 items-center justify-center gap-2 text-sm disabled:opacity-60">
              <Download size={16} /> {pdfLabel ?? 'PDF downloaden'}
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}
