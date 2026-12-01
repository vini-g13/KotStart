import { useEffect, useRef } from 'react'

// Google Identity Services: Google's own sign-in button. The account chooser then names our domain
// (app.kotstart.be) instead of the Supabase project, because the sign-in never leaves this page.
const GSI_SRC = 'https://accounts.google.com/gsi/client'

interface GsiCredentialResponse { credential: string }
interface GsiApi {
  accounts: {
    id: {
      initialize: (config: Record<string, unknown>) => void
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
    }
  }
}

let scriptPromise: Promise<GsiApi> | null = null

function loadGsi(): Promise<GsiApi> {
  const w = window as unknown as { google?: GsiApi }
  if (w.google?.accounts?.id) return Promise.resolve(w.google)
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.onload = () => (w.google ? resolve(w.google) : reject(new Error('Google sign-in did not load')))
    script.onerror = () => { scriptPromise = null; reject(new Error('Google sign-in did not load')) }
    document.head.appendChild(script)
  })
  return scriptPromise
}

// Supabase checks the raw nonce against the SHA-256 hash that Google puts in the ID token.
async function makeNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const hashed = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  return { raw, hashed }
}

export default function GoogleSignInButton({ clientId, onCredential, onUnavailable }: {
  clientId: string
  onCredential: (token: string, nonce: string) => void
  // Google's script could not load (blocked, offline); the caller falls back to the redirect flow.
  onUnavailable: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // Kept in a ref so a parent re-render does not re-initialise Google's button.
  const callbacks = useRef({ onCredential, onUnavailable })
  callbacks.current = { onCredential, onUnavailable }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [google, nonce] = await Promise.all([loadGsi(), makeNonce()])
        const el = ref.current
        if (cancelled || !el) return
        google.accounts.id.initialize({
          client_id: clientId,
          nonce: nonce.hashed,
          use_fedcm_for_button: true,
          callback: (res: GsiCredentialResponse) => callbacks.current.onCredential(res.credential, nonce.raw),
        })
        google.accounts.id.renderButton(el, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'center',
          locale: 'nl',
          // Google caps the button at 400px; match our full-width pills below it.
          width: Math.min(400, Math.round(el.getBoundingClientRect().width)) || 320,
        })
      } catch {
        if (!cancelled) callbacks.current.onUnavailable()
      }
    })()
    return () => { cancelled = true }
  }, [clientId])

  // Fixed height while Google's iframe loads, so the buttons below do not jump.
  return <div ref={ref} className="flex min-h-[44px] w-full justify-center" />
}
