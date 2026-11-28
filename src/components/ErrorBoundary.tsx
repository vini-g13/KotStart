import { Component, type ErrorInfo, type ReactNode } from 'react'

const RELOAD_FLAG = 'kotstart_chunk_reload'

function isChunkError(error: Error) {
  return /dynamically imported module|Importing a module script failed|Loading chunk|Failed to fetch/i.test(error.message)
}

/**
 * After a deploy an open tab can ask for code files that no longer exist. Reload once for that case;
 * for any other crash show a way out instead of a white screen.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App-fout:', error, info.componentStack)
    if (isChunkError(error) && !sessionStorage.getItem(RELOAD_FLAG)) {
      sessionStorage.setItem(RELOAD_FLAG, '1')
      window.location.reload()
    }
  }

  componentDidMount() {
    // Clear the flag only once the app has run a while, so a chunk that stays missing cannot loop reloads.
    window.setTimeout(() => sessionStorage.removeItem(RELOAD_FLAG), 30000)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6">
        <div role="alert" className="glass max-w-sm rounded-3xl p-6 text-center">
          <h1 className="mb-2 text-lg font-bold text-slate-900">Er ging iets mis</h1>
          <p className="mb-5 text-sm text-slate-600">Laad de pagina opnieuw. Wat al opgeslagen was, blijft bewaard.</p>
          <button type="button" onClick={() => window.location.assign('/')} className="btn-primary px-5 py-2.5 text-sm">
            Opnieuw laden
          </button>
        </div>
      </div>
    )
  }
}
