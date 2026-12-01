import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import GoogleSignInButton from '../components/GoogleSignInButton'
import { authErrorMessage } from '../lib/authErrors'
import AuthLayout, { AUTH_ERROR, AUTH_INPUT, AUTH_PRIMARY_BUTTON, AUTH_SOFT_BUTTON, AUTH_SUCCESS, AUTH_WHITE_BUTTON } from '../components/AuthLayout'

export default function LoginPage() {
  const { user, loading, signIn, signUp, signInWithGoogle, signInWithGoogleIdToken, resetPassword } = useAuth()
  const locationState = useLocation().state as { from?: unknown; mode?: unknown } | null
  const from = locationState?.from
  const [lastUsed] = useState(() => localStorage.getItem(LAST_AUTH_KEY))
  const [emailOpen, setEmailOpen] = useState(lastUsed === 'email')
  // An expired reset link sends people here with mode 'forgot', straight to requesting a new one.
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(() =>
    locationState?.mode === 'forgot' && resetPassword ? 'forgot' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Google's own button (our domain on the account chooser) unless its script cannot load.
  const [gsiUnavailable, setGsiUnavailable] = useState(false)

  if (loading) {
    return (
      <AuthLayout heading="Inloggen" showHeading={false}>
        <p role="status" className="text-center text-sm font-semibold text-slate-600">Laden...</p>
      </AuthLayout>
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

  async function handleGoogleCredential(token: string, nonce: string) {
    setError(null)
    try {
      localStorage.setItem(LAST_AUTH_KEY, 'google')
      await signInWithGoogleIdToken(token, nonce)
    } catch (err) {
      setError(authErrorMessage(err))
    }
  }

  const heading = mode === 'forgot' ? 'Wachtwoord resetten' : mode === 'login' ? 'Welkom terug' : 'Maak je account aan'
  const showGoogle = GOOGLE_ENABLED && mode !== 'forgot'
  // With Google on, e-mail sits behind one button; without it, e-mail is the only method, so show it at once.
  const showForm = !showGoogle || emailOpen

  const footer = (
    <>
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

      {/* Google signs people up without the registration checkbox, so the consent line stays whenever Google is offered. */}
      {showGoogle ? (
        <p className="mt-3 text-center text-xs leading-6 text-slate-500">
          Door verder te gaan aanvaard je de{' '}
          <Link to="/voorwaarden" className="py-1 underline underline-offset-2">voorwaarden</Link> en de{' '}
          <Link to="/privacy" className="py-1 underline underline-offset-2">privacyverklaring</Link>.
        </p>
      ) : (
        <p className="mt-3 text-center text-xs text-slate-500">
          <Link to="/voorwaarden" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Voorwaarden</Link>
          <span aria-hidden="true" className="mx-2">·</span>
          <Link to="/privacy" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Privacyverklaring</Link>
        </p>
      )}
    </>
  )

  return (
    <AuthLayout heading={heading} showHeading={showForm || !!success} footer={footer}>
      {success ? (
        <div className="mt-4 flex flex-col gap-4">
          <p role="status" className={AUTH_SUCCESS}>{success}</p>
          <button
            type="button"
            onClick={() => { setMode('login'); setSuccess(null) }}
            className={AUTH_SOFT_BUTTON}
          >
            Terug naar inloggen
          </button>
        </div>
      ) : (
        <>
          {showGoogle && (GOOGLE_CLIENT_ID && !gsiUnavailable && !inAppContext() ? (
            <div className="relative">
              <GoogleSignInButton
                clientId={GOOGLE_CLIENT_ID}
                onCredential={(token, nonce) => { void handleGoogleCredential(token, nonce) }}
                onUnavailable={() => setGsiUnavailable(true)}
              />
              {lastUsed === 'google' && <LastUsedBadge />}
            </div>
          ) : (
            <button type="button" onClick={handleGoogle} className={AUTH_WHITE_BUTTON}>
              <GoogleMark />
              Verder met Google
              {lastUsed === 'google' && <LastUsedBadge />}
            </button>
          ))}
          {showGoogle && inAppBrowser() && <OpenInBrowserHint />}
          {!showForm && (
            <button type="button" onClick={() => setEmailOpen(true)} className={`${AUTH_SOFT_BUTTON} mt-3`}>
              <Mail size={18} aria-hidden="true" />
              Verder met e-mail
              {lastUsed === 'email' && <LastUsedBadge />}
            </button>
          )}

          {showForm && (
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
              {mode === 'forgot' && (
                <p className="-mt-2 text-sm text-slate-600">Vul je e-mailadres in, dan sturen we je een link om een nieuw wachtwoord te kiezen.</p>
              )}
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
                  className={AUTH_INPUT}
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
                    className={AUTH_INPUT}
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

              {error && <p role="alert" className={AUTH_ERROR}>{error}</p>}

              <button type="submit" disabled={submitting} className={`${AUTH_PRIMARY_BUTTON} mt-1`}>
                {submitting ? 'Even geduld...' : mode === 'forgot' ? 'Verstuur reset-link' : mode === 'login' ? 'Inloggen' : 'Registreren'}
              </button>
            </form>
          )}

          {error && !showForm && <p role="alert" className={`mt-4 ${AUTH_ERROR}`}>{error}</p>}
        </>
      )}
    </AuthLayout>
  )
}

const LAST_AUTH_KEY = 'kotstart_last_auth'
// Hidden until the Google provider is configured in Supabase, so customers never hit a provider error.
const GOOGLE_ENABLED = import.meta.env.VITE_GOOGLE_AUTH === 'true'
// With a client ID, Google's own button runs on our domain, so the account chooser names kotstart.be, not Supabase.
const GOOGLE_CLIENT_ID: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID || undefined

// Google's button signs in through a popup, and Google refuses that popup ("deze browser of app is mogelijk
// niet veilig") inside the installed PWA and the built-in browsers of apps (Gmail, Outlook, WhatsApp, ...).
// There the full-page redirect still works, so those visitors get the redirect login instead.
function inAppContext() {
  if (typeof window === 'undefined') return false
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || inAppBrowser()
}

// The built-in browser of another app. Google may refuse even the redirect login there, so we also point to Safari/Chrome.
function inAppBrowser() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  // iPadOS reports itself as a Mac; touch support gives it away.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  return /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|WhatsApp|Line\/|Snapchat|Twitter|GSA\/|Outlook|; wv\)|Claude/i.test(ua)
    // iOS apps embed WebKit without the "Safari/" token that real Safari and Chrome on iOS send.
    || (ios && !/Safari\//.test(ua))
}

function OpenInBrowserHint() {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/login')
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <p className="mt-2 text-center text-xs leading-5 text-slate-600">
      Lukt inloggen met Google niet? Open deze pagina in Safari of Chrome.{' '}
      <button type="button" onClick={() => { void copy() }} className="-my-2 py-2 font-semibold text-accent-dark underline underline-offset-2">
        {copied ? 'Link gekopieerd' : 'Kopieer link'}
      </button>
    </p>
  )
}

function LastUsedBadge() {
  return (
    <span className="pointer-events-none absolute -top-2 right-6 z-10 rounded-full bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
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
