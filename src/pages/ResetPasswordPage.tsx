import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { authErrorMessage } from '../lib/authErrors'
import AuthLayout, { AUTH_ERROR, AUTH_INPUT, AUTH_PRIMARY_BUTTON, AUTH_SOFT_BUTTON, AUTH_SUCCESS } from '../components/AuthLayout'

export default function ResetPasswordPage() {
  const { updatePassword } = useAuth()
  const navigate = useNavigate()
  const [sessionReady, setSessionReady] = useState(false)
  const [sessionError, setSessionError] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSessionError(true)
      return
    }

    let cancelled = false

    async function establishSession() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!cancelled && session) {
        setSessionReady(true)
        return
      }

      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (!cancelled) {
          if (error) {
            setSessionError(true)
          } else {
            setSessionReady(true)
          }
        }
        return
      }

      const hash = window.location.hash
      if (hash.includes('access_token')) {
        await new Promise(resolve => setTimeout(resolve, 500))
        const { data: { session: retrySession } } = await supabase.auth.getSession()
        if (!cancelled) {
          if (retrySession) {
            setSessionReady(true)
          } else {
            setSessionError(true)
          }
        }
        return
      }

      if (!cancelled) setSessionError(true)
    }

    establishSession()
    return () => { cancelled = true }
  }, [])

  if (!updatePassword || sessionError) {
    return (
      <AuthLayout heading={sessionError ? 'Link verlopen' : 'Demo-modus'} showHeading>
        <p className="mt-2 text-sm text-slate-600">
          {sessionError
            ? 'De reset-link is ongeldig of verlopen. Vraag een nieuwe aan.'
            : 'Wachtwoord resetten is niet beschikbaar in demo-modus.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/login', sessionError ? { state: { mode: 'forgot' } } : undefined)}
          className={`${sessionError ? AUTH_PRIMARY_BUTTON : AUTH_SOFT_BUTTON} mt-5`}
        >
          {sessionError ? 'Nieuwe link aanvragen' : 'Terug naar inloggen'}
        </button>
      </AuthLayout>
    )
  }

  if (!sessionReady) {
    return (
      <AuthLayout heading="Nieuw wachtwoord instellen" showHeading={false}>
        <p role="status" className="text-center text-sm font-semibold text-slate-600">Sessie verifiëren...</p>
      </AuthLayout>
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Wachtwoord moet minstens 8 tekens bevatten.')
      return
    }

    if (password !== confirmPassword) {
      setError('Wachtwoorden komen niet overeen.')
      return
    }

    setSubmitting(true)
    try {
      await updatePassword!(password)
      setSuccess(true)
      setTimeout(() => navigate('/'), 2000)
    } catch (err) {
      setError(authErrorMessage(err, 'Er is iets misgegaan.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout heading="Nieuw wachtwoord instellen" showHeading>
      {success ? (
        <p role="status" className={`mt-4 ${AUTH_SUCCESS}`}>
          Wachtwoord succesvol gewijzigd. Je wordt doorgestuurd...
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-password" className="text-sm font-semibold text-slate-700">
              Nieuw wachtwoord
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              className={AUTH_INPUT}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-password" className="text-sm font-semibold text-slate-700">
              Bevestig wachtwoord
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className={AUTH_INPUT}
            />
          </div>

          {error && <p role="alert" className={AUTH_ERROR}>{error}</p>}

          <button type="submit" disabled={submitting} className={`${AUTH_PRIMARY_BUTTON} mt-1`}>
            {submitting ? 'Even geduld...' : 'Wachtwoord opslaan'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
