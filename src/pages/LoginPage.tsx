import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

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

  async function handleGoogle() {
    setError(null)
    try {
      localStorage.setItem(LAST_AUTH_KEY, 'google')
      await signInWithGoogle()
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
      {/* Full-bleed artwork that fades into the app gradient; on wide screens the sides fade too. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[68dvh] max-w-xl sm:[mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)]">
        <img
          src="/art/login-room.webp"
          alt=""
          width={720}
          height={964}
          className="h-full w-full object-cover object-[50%_35%] [mask-image:linear-gradient(to_bottom,#000_45%,transparent_96%)]"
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
                <button
                  type="button"
                  onClick={handleGoogle}
                  className="relative mt-5 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white text-[15px] font-semibold text-slate-900 shadow-sm transition hover:border-slate-300 hover:shadow active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <GoogleMark />
                  Verder met Google
                  {lastUsed === 'google' && <LastUsedBadge />}
                </button>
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
// Hidden until the Google provider is configured in Supabase, so customers never hit a provider error.
const GOOGLE_ENABLED = import.meta.env.VITE_GOOGLE_AUTH === 'true'
// text-base (16px) keeps iOS from zooming in on focus.
const INPUT_CLASS =
  'min-h-12 rounded-xl border border-slate-200 bg-white/90 px-3.5 text-base text-slate-900 outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/25'

function LastUsedBadge() {
  return (
    <span className="absolute -top-2 right-3 rounded-full bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
      Laatst gebruikt
    </span>
  )
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  )
}

function authErrorMessage(error: unknown) {
  if (!(error instanceof Error)) return 'Er is iets misgegaan'

  const message = error.message.toLowerCase()
  if (message.includes('load failed') || message.includes('failed to fetch')) {
    return 'Verbinding met Supabase mislukt. Controleer je internetverbinding en probeer opnieuw.'
  }
  if (message.includes('email rate limit')) {
    return 'Er zijn te veel registratiemails verstuurd. Wacht even en probeer opnieuw.'
  }
  if (message.includes('invalid') && message.includes('email')) {
    return 'Gebruik een geldig e-mailadres, bijvoorbeeld naam@voorbeeld.be.'
  }
  if (message.includes('already registered') || message.includes('already been registered')) {
    return 'Dit e-mailadres is al geregistreerd. Log in of gebruik wachtwoordherstel.'
  }
  if (message.includes('password')) {
    return 'Gebruik een sterker wachtwoord.'
  }
  if (message.includes('database error')) {
    return 'Er is een databasefout opgetreden. Neem contact op met de beheerder.'
  }

  return error.message
}
