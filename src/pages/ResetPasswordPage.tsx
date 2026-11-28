import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { authErrorMessage } from '../lib/authErrors'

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
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 px-4">
        <div className="w-full max-w-sm rounded-3xl border border-white/70 bg-white/60 p-8 shadow-xl backdrop-blur-xl text-center">
          <h1 className="text-2xl font-bold text-slate-900">KotStart</h1>
          <p className="mt-4 text-sm text-slate-500">
            {sessionError
              ? 'De reset-link is ongeldig of verlopen. Vraag een nieuwe aan.'
              : 'Wachtwoord resetten is niet beschikbaar in demo-modus.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-6 text-xs font-semibold text-blue-600 hover:underline"
          >
            Terug naar inloggen
          </button>
        </div>
      </div>
    )
  }

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <p className="text-sm font-semibold text-slate-500">Sessie verifiëren...</p>
      </div>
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 px-4">
      <div className="w-full max-w-sm rounded-3xl border border-white/70 bg-white/60 p-8 shadow-xl backdrop-blur-xl">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900">KotStart</h1>
          <p className="mt-1 text-sm text-slate-500">Nieuw wachtwoord instellen</p>
        </div>

        {success ? (
          <div className="flex flex-col gap-4 text-center">
            <p className="rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">
              Wachtwoord succesvol gewijzigd. Je wordt doorgestuurd...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="new-password" className="text-xs font-semibold text-slate-600">
                Nieuw wachtwoord
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="confirm-password" className="text-xs font-semibold text-slate-600">
                Bevestig wachtwoord
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Even geduld...' : 'Wachtwoord opslaan'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
