// Google's own sign-in button (Google Identity Services). Unlike the Supabase redirect flow, the Google
// dialog opens from our own domain, so users see "app.kotstart.be" instead of "<project>.supabase.co".
// The ID token Google returns is handed to Supabase via signInWithIdToken.

export const GOOGLE_CLIENT_ID: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID || undefined

interface GoogleId {
  initialize(config: {
    client_id: string
    callback: (response: { credential: string }) => void
    nonce: string
    use_fedcm_for_button?: boolean
  }): void
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let scriptPromise: Promise<GoogleId> | null = null

export function loadGoogleIdentity(): Promise<GoogleId> {
  scriptPromise ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => (window.google ? resolve(window.google.accounts.id) : reject(new Error('Google Identity niet geladen')))
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Google Identity niet geladen'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

/** Google gets the SHA-256 of the nonce; Supabase gets the raw nonce and checks the hash inside the ID token. */
export async function createNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return { raw, hashed }
}
