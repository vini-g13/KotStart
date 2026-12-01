import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentType } from 'react'

// Google sign-in with Google's own button (GIS) on, and the fallbacks around it.
const auth = {
  user: null,
  loading: false,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signInWithGoogle: vi.fn(),
  signInWithGoogleIdToken: vi.fn(),
  signOut: vi.fn(),
}

const SAFARI_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const WHATSAPP_UA = SAFARI_UA + ' WhatsApp/2.24'
const GMAIL_IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 GSA/300.0'

let initialize: ReturnType<typeof vi.fn>
let renderButton: ReturnType<typeof vi.fn>

async function renderLogin(ua: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
  vi.resetModules()
  // Fresh modules, so LoginPage reads the stubbed env; the context must come from the same fresh module graph.
  const { default: LoginPage } = await import('../pages/LoginPage') as { default: ComponentType }
  const { AuthContext } = await import('../contexts/AuthContext')
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter><LoginPage /></MemoryRouter>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_AUTH', 'true')
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client.apps.googleusercontent.com')
  initialize = vi.fn()
  renderButton = vi.fn()
  ;(window as unknown as { google: unknown }).google = { accounts: { id: { initialize, renderButton } } }
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  delete (window as unknown as { google?: unknown }).google
})

describe('Google-login', () => {
  it('toont in Safari de knop van Google en geeft token en nonce door aan Supabase', async () => {
    await renderLogin(SAFARI_UA)
    await waitFor(() => expect(renderButton).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: /verder met google/i })).not.toBeInTheDocument()

    const config = initialize.mock.calls[0][0] as { client_id: string; nonce: string; callback: (r: { credential: string }) => void }
    expect(config.client_id).toBe('test-client.apps.googleusercontent.com')
    config.callback({ credential: 'id-token' })
    await waitFor(() => expect(auth.signInWithGoogleIdToken).toHaveBeenCalled())
    const [token, rawNonce] = auth.signInWithGoogleIdToken.mock.calls[0] as [string, string]
    expect(token).toBe('id-token')
    // Google gets the SHA-256 of the nonce, Supabase the raw value.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce))
    const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
    expect(config.nonce).toBe(hex)
  })

  it.each([['WhatsApp', WHATSAPP_UA], ['Gmail-app op iPhone', GMAIL_IOS_UA]])(
    'valt in %s terug op de redirect-login met een hint naar Safari/Chrome',
    async (_name, ua) => {
      await renderLogin(ua)
      expect(screen.getByRole('button', { name: /verder met google/i })).toBeInTheDocument()
      expect(screen.getByText(/open deze pagina in safari of chrome/i)).toBeInTheDocument()
      expect(renderButton).not.toHaveBeenCalled()
    },
  )

  it('valt terug op de redirect-login als het script van Google niet laadt', async () => {
    delete (window as unknown as { google?: unknown }).google
    const append = vi.spyOn(document.head, 'appendChild').mockImplementation(node => {
      setTimeout(() => (node as HTMLScriptElement).onerror?.(new Event('error')), 0)
      return node
    })
    await renderLogin(SAFARI_UA)
    expect(await screen.findByRole('button', { name: /verder met google/i })).toBeInTheDocument()
    expect(append).toHaveBeenCalled()
  })
})
