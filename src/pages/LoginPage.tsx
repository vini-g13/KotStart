import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { authErrorMessage } from '../lib/authErrors'
import { createNonce, GOOGLE_CLIENT_ID, loadGoogleIdentity } from '../lib/googleSignIn'

export default function LoginPage() {
  const { user, loading, signIn, signUp, signInWithGoogle, resetPassword } = useAuth()
  const from = (useLocation().state as { from?: unknown } | null)?.from
  const [lastUsed] = useState(() => localStorage.getItem(LAST_AUTH_KEY))
  const [emailOpen, setEmailOpen] = useState(lastUsed === 'email')
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-sm font-semibold text-slate-500">Laden...</p>
      </div>
    )
  }

  // Back to where ProtectedRoute sent us from (e.g. /admin); only same-app paths, '//host' would leave the site.
  if (user) return <Navigate to={typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'} replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      if (mode === 'forgot') {
        await resetPassword!(email)
        setSuccess('Check je inbox voor een link om je wachtwoord te resetten.')
      } else if (mode === 'login') {
        await signIn(email, password)
        localStorage.setItem(LAST_AUTH_KEY, 'email')
      } else {
        await signUp(email, password)
        setSuccess('We hebben een verificatiemail gestuurd naar ' + email + '. Klik op de link in de mail om je account te activeren.')
      }
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogle(idToken: string, nonce: string) {
    setError(null)
    try {
      localStorage.setItem(LAST_AUTH_KEY, 'google')
      await signInWithGoogle(idToken, nonce)
    } catch (err) {
      setError(authErrorMessage(err))
    }
  }

  const heading = mode === 'forgot' ? 'Wachtwoord resetten' : mode === 'login' ? 'Welkom terug' : 'Maak je account aan'
  const showGoogle = GOOGLE_ENABLED && mode !== 'forgot'
  // With Google on, e-mail sits behind one button; without it, e-mail is the only method, so show it at once.
  const showForm = !showGoogle || emailOpen

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      {/* Wide screens: a blurred copy of the room fills the whole viewport, so the portrait art never leaves bare edges. */}
      <img
        src="/art/login-room.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover object-[50%_30%] opacity-70 blur-2xl sm:block [mask-image:linear-gradient(to_bottom,#000_55%,transparent)]"
      />
      {/* Full-bleed artwork that fades into the app gradient; on wide screens the sides fade too. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[68dvh] max-w-xl sm:h-[88dvh] sm:max-w-3xl sm:[mask-image:linear-gradient(to_right,transparent,#000_22%,#000_78%,transparent)] sm:portrait:h-full sm:portrait:max-w-none sm:portrait:[mask-image:none]">
        <img
          src="/art/login-room.webp"
          alt=""
          width={720}
          height={964}
          className="h-full w-full object-cover object-[50%_35%] [mask-image:linear-gradient(to_bottom,#000_45%,transparent_96%)] sm:portrait:[mask-image:linear-gradient(to_bottom,#000_62%,transparent)]"
        />
      </div>

    <main
      className="relative mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5"
      style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))', paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
    >

      {/* Every control sits low, in thumb reach. */}
      <div className="flex-1" />

      <section className="glass rounded-3xl p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-1.5">
            <img src="/favicon.svg" alt="" width={20} height={20} className="h-5 w-5" />
            <span className="text-sm font-bold tracking-tight text-slate-700">KotStart</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{heading}</h1>

          {success ? (
            <div className="mt-5 flex flex-col gap-4">
              <p role="status" className="rounded-xl bg-green-50 px-3 py-2.5 text-sm font-semibold text-green-800">{success}</p>
              <button
                type="button"
                onClick={() => { setMode('login'); setSuccess(null) }}
                className="min-h-11 rounded-xl text-sm font-semibold text-accent-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                Terug naar inloggen
              </button>
            </div>
          ) : (
            <>
              {showGoogle && (
                <div className="relative mt-5">
                  <GoogleButton
                    onToken={handleGoogle}
                    onLoadError={() => setError('Aanmelden met Google lukt nu niet. Probeer het later opnieuw of meld je aan met e-mail.')}
                  />
                  {lastUsed === 'google' && <LastUsedBadge />}
                </div>
              )}
              {showGoogle && (
                <p className="mt-2 text-center text-xs text-slate-500">
                  Met Google verdergaan betekent dat je de <Link to="/voorwaarden" className="underline">voorwaarden</Link> en de <Link to="/privacy" className="underline">privacyverklaring</Link> aanvaardt.
                </p>
              )}

              {!showForm && (
                <button
                  type="button"
                  onClick={() => setEmailOpen(true)}
                  className="relative mt-3 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-white/50 text-[15px] font-semibold text-slate-800 ring-1 ring-inset ring-slate-300/70 transition hover:bg-white/80 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <Mail size={18} aria-hidden="true" />
                  Verder met e-mail
                  {lastUsed === 'email' && <LastUsedBadge />}
                </button>
              )}

              {showForm && (
              <form onSubmit={handleSubmit} className={`flex flex-col gap-4 ${showGoogle ? 'mt-5 border-t border-slate-300/60 pt-5' : 'mt-5'}`}>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="text-sm font-semibold text-slate-700">
                    E-mail
                  </label>
                  <input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                {mode !== 'forgot' && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="password" className="text-sm font-semibold text-slate-700">
                        Wachtwoord
                      </label>
                      {mode === 'login' && resetPassword && (
                        <button
                          type="button"
                          onClick={() => { setMode('forgot'); setError(null) }}
                          className="-my-2 py-2 text-sm text-slate-600 hover:text-accent-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          Wachtwoord vergeten?
                        </button>
                      )}
                    </div>
                    <input
                      id="password"
                      type="password"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      minLength={mode === 'register' ? 8 : undefined}
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className={INPUT_CLASS}
                    />
                    {mode === 'register' && <p className="text-xs text-slate-600">Minstens 8 tekens.</p>}
                  </div>
                )}

                {mode === 'register' && (
                  <label className="flex min-h-11 items-start gap-3 text-sm text-slate-700">
                    <input type="checkbox" required className="mt-0.5 h-5 w-5 shrink-0 accent-accent" />
                    <span>
                      Ik aanvaard de <Link to="/voorwaarden" className="font-semibold text-accent-dark underline">voorwaarden</Link>, met de verwerkersovereenkomst voor de gegevens van mijn huurders, en heb de <Link to="/privacy" className="font-semibold text-accent-dark underline">privacyverklaring</Link> gelezen.
                    </span>
                  </label>
                )}

                {error && (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="relative mt-1 min-h-12 rounded-xl bg-gradient-to-b from-accent to-accent-dark text-sm font-bold text-white shadow-[0_6px_20px_-6px_rgba(79,70,229,0.6)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {submitting ? 'Even geduld...' : mode === 'forgot' ? 'Verstuur reset-link' : mode === 'login' ? 'Inloggen' : 'Registreren'}
                </button>
              </form>
              )}

              {error && !showForm && (
                <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">{error}</p>
              )}
            </>
          )}
      </section>

      {!success && (
        <p className="mt-4 text-center text-sm text-slate-600">
          {mode === 'login' ? 'Nog geen account?' : mode === 'register' ? 'Al een account?' : 'Toch weer weten?'}{' '}
          <button
            type="button"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null) }}
            className="-my-3 py-3 font-semibold text-accent-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            {mode === 'login' ? 'Account aanmaken' : 'Inloggen'}
          </button>
        </p>
      )}

      <p className="mt-3 text-center text-xs text-slate-500">
        <Link to="/voorwaarden" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Voorwaarden</Link>
        <span aria-hidden="true" className="mx-2">·</span>
        <Link to="/privacy" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Privacyverklaring</Link>
      </p>
    </main>
    </div>
  )
}

const LAST_AUTH_KEY = 'kotstart_last_auth'
// Hidden until a Google client ID is configured, so customers never hit a provider error.
const GOOGLE_ENABLED = Boolean(GOOGLE_CLIENT_ID)
// text-base (16px) keeps iOS from zooming in on focus.
const INPUT_CLASS =
  'min-h-12 rounded-xl border border-slate-200 bg-white/90 px-3.5 text-base text-slate-900 outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/25'

function LastUsedBadge() {
  return (
    <span className="absolute -top-2 right-3 z-10 rounded-full bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
      Laatst gebruikt
    </span>
  )
}

// Google draws this button itself (in an iframe), so its look follows Google's guidelines, not our own button styles.
function GoogleButton({ onToken, onLoadError }: { onToken: (idToken: string, nonce: string) => void; onLoadError: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([loadGoogleIdentity(), createNonce()])
      .then(([google, nonce]) => {
        if (cancelled || !ref.current) return
        google.initialize({
          client_id: GOOGLE_CLIENT_ID!,
          nonce: nonce.hashed,
          callback: (response) => onToken(response.credential, nonce.raw),
          use_fedcm_for_button: true,
        })
        google.renderButton(ref.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          locale: 'nl',
          width: Math.min(400, ref.current.offsetWidth),
        })
      })
      .catch(() => !cancelled && onLoadError())
    return () => { cancelled = true }
    // Render once: the handlers only call stable state setters and the auth context.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <div ref={ref} className="flex min-h-11 w-full justify-center" />
}

