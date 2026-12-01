import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, Save } from 'lucide-react'
import AppShell from '../components/layout/AppShell'
import FilterDropdown from '../components/ui/FilterDropdown'
import PrivacySection from './components/PrivacySection'
import RetentionSection from './components/RetentionSection'
import { getLandlordProfile, saveLandlordProfile, isLandlordProfileComplete } from '../lib/data'
import { MOCK_LANDLORD_PROFILE, PROPERTIES, SCHOOL_YEARS } from '../lib/mockData'
import { useAuth } from '../contexts/AuthContext'
import { cn } from '../lib/cn'
import type { LandlordProfile } from '../types'
import { authErrorMessage } from '../lib/authErrors'
import { isValidBelgianPostalCode } from '../lib/residence'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** IBAN mod-97 check on the stored digits (check digits + BBAN), country letters as A=10..Z=35. */
function isValidIban(country: string, digits: string): boolean {
  if (!/^\d{14}$/.test(digits)) return false
  const letters = [...country].map(char => char.charCodeAt(0) - 55).join('')
  const numeric = digits.slice(2) + letters + digits.slice(0, 2)
  return [...numeric].reduce((rest, char) => (rest * 10 + Number(char)) % 97, 0) === 1
}

const PHONE_REGEX = /^\+?[\d\s()./-]{8,20}$/

const ACCOUNT_NAME_FIELDS: Array<{ key: 'firstName' | 'lastName'; label: string; placeholder: string }> = [
  { key: 'firstName', label: 'Voornaam', placeholder: 'Voornaam' },
  { key: 'lastName', label: 'Naam', placeholder: 'Naam' },
]

const PROFILE_FIELDS: Array<{ key: 'phone' | 'email'; label: string; placeholder: string }> = [
  { key: 'phone', label: 'Telefoonnummer', placeholder: 'Telefoonnummer' },
  { key: 'email', label: 'E-mailadres', placeholder: 'E-mailadres' },
]

const IBAN_COUNTRIES = ['BE'] as const
const IBAN_LENGTH: Record<string, number> = { BE: 14 }

function formatIbanInput(raw: string): string {
  const digits = raw.replace(/\s/g, '')
  if (digits.length <= 2) return digits
  const first = digits.slice(0, 2)
  const rest = digits.slice(2).replace(/(.{4})/g, '$1 ').trim()
  return `${first} ${rest}`
}

function getIbanDigits(formatted: string): string {
  return formatted.replace(/\s/g, '')
}

const INPUT_CLASS =
  'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100'

const READONLY_INPUT_CLASS =
  'rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-sm text-slate-400'

const DISABLED_BUTTON_CLASS =
  'shrink-0 cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400'

const ACTION_BUTTON_CLASS =
  'shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100'

const CANCEL_BUTTON_CLASS =
  'shrink-0 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-200'

const FIELD_LABEL_CLASS = 'text-xs font-semibold text-slate-600'

export default function AccountPage() {
  const [schoolYear, setSchoolYear] = useState('2025–2026')
  const [propertyId, setPropertyId] = useState(PROPERTIES[0].id)
  const [profile, setProfile] = useState<LandlordProfile>(MOCK_LANDLORD_PROFILE)
  const initialProfile = useRef<LandlordProfile>(MOCK_LANDLORD_PROFILE)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [profileLoaded, setProfileLoaded] = useState(false)

  const [emailEditMode, setEmailEditMode] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailStatus, setEmailStatus] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)

  const [passwordEditMode, setPasswordEditMode] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const { user, signOut, updateEmail, updatePassword } = useAuth()
  const navigate = useNavigate()
  const cameFromDashboard = (useLocation().state as { from?: string } | null)?.from === 'dashboard'

  useEffect(() => {
    let cancelled = false

    getLandlordProfile().then(loaded => {
      if (!cancelled) {
        setProfile(loaded)
        initialProfile.current = loaded
        setProfileLoaded(true)
      }
    }).catch(() => {
      // Never show an empty form after a failed load: saving it would overwrite the real profile.
      if (!cancelled) setError('Je profiel kon niet geladen worden. Herlaad de pagina en probeer opnieuw.')
    })

    return () => { cancelled = true }
  }, [])

  const dirty = JSON.stringify(profile) !== JSON.stringify(initialProfile.current)
  const ibanValid = profile.iban.length === 0 || isValidIban(profile.ibanCountry, profile.iban)
  const fieldErrors = {
    postalCode: profile.postalCode && !isValidBelgianPostalCode(profile.postalCode) ? 'Geen Belgische postcode (1000 tot 9999)' : null,
    email: profile.email && !EMAIL_REGEX.test(profile.email.trim()) ? 'Vul een geldig e-mailadres in' : null,
    phone: profile.phone && !PHONE_REGEX.test(profile.phone.trim()) ? 'Vul een geldig telefoonnummer in' : null,
  }
  const canSave = profileLoaded && dirty && ibanValid && !fieldErrors.postalCode && !fieldErrors.email && !fieldErrors.phone

  function handleProfileChange(key: Exclude<keyof LandlordProfile, 'ibanCountry'>, value: string) {
    setProfile(prev => ({ ...prev, [key]: value }))
    setSaved(false)
  }

  function handleIbanCountryChange(value: string) {
    if (IBAN_COUNTRIES.includes(value as typeof IBAN_COUNTRIES[number])) {
      setProfile(prev => ({ ...prev, ibanCountry: value as LandlordProfile['ibanCountry'] }))
      setSaved(false)
    }
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await saveLandlordProfile(profile)
      initialProfile.current = profile
      setSaved(true)
      // Came here to unlock contracts: go straight back once the profile is complete.
      if (cameFromDashboard && isLandlordProfileComplete(profile)) {
        setTimeout(() => navigate('/'), 700)
        return
      }
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profiel kon niet worden opgeslagen')
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  async function handleEmailSave() {
    if (!updateEmail) return
    setEmailError(null)
    if (!newEmail || !EMAIL_REGEX.test(newEmail)) {
      setEmailError('Voer een geldig e-mailadres in.')
      return
    }
    try {
      await updateEmail(newEmail)
      setEmailEditMode(false)
      setEmailStatus(`Bevestigingsmail verstuurd naar ${newEmail}. Bevestig de wijziging via de link in de mail.`)
    } catch (err) {
      setEmailError(authErrorMessage(err, 'E-mailadres kon niet worden gewijzigd.'))
    }
  }

  async function handlePasswordSave() {
    if (!updatePassword) return
    setPasswordError(null)
    if (newPassword !== confirmPassword) {
      setPasswordError('Wachtwoorden komen niet overeen.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('Wachtwoord moet minimaal 8 tekens bevatten.')
      return
    }
    try {
      await updatePassword(newPassword)
      setPasswordEditMode(false)
      setNewPassword('')
      setConfirmPassword('')
      setPasswordStatus('Wachtwoord gewijzigd.')
    } catch (err) {
      setPasswordError(authErrorMessage(err, 'Wachtwoord kon niet worden gewijzigd.'))
    }
  }

  return (
    <AppShell
      schoolYear={schoolYear}
      propertyId={propertyId}
      onSchoolYearChange={setSchoolYear}
      onPropertyChange={setPropertyId}
      properties={PROPERTIES}
      schoolYears={SCHOOL_YEARS}
      showSchoolYearFilter={false}
      showPropertyFilter={false}
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
        <section>
          <h1 className="text-2xl font-bold text-slate-900">Account</h1>
        </section>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleProfileSave} className="flex flex-col gap-6">
          <section className="rounded-2xl border border-white/70 bg-white/50 p-5 backdrop-blur-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Profiel verhuurder
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Deze gegevens worden gebruikt in het huurcontract.
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="grid grid-cols-2 gap-4 md:col-span-2">
                {ACCOUNT_NAME_FIELDS.map(({ key, label }) => (
                  <div key={key} className="flex min-w-0 flex-col gap-1">
                    <span className={FIELD_LABEL_CLASS}>{label}</span>
                    <p className={`w-full min-w-0 truncate ${READONLY_INPUT_CLASS}`}>
                      {profile[key] || '—'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4 md:col-span-2">
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor="street" className={FIELD_LABEL_CLASS}>
                    Straat
                  </label>
                  <input
                    id="street"
                    type="text"
                    value={profile.street}
                    onChange={event => handleProfileChange('street', event.target.value)}
                    placeholder="Straatnaam"
                    className={`w-full min-w-0 ${INPUT_CLASS}`}
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor="number" className={FIELD_LABEL_CLASS}>
                    Nummer
                  </label>
                  <input
                    id="number"
                    type="text"
                    value={profile.number}
                    onChange={event => handleProfileChange('number', event.target.value)}
                    placeholder="Huisnummer"
                    className={`w-full min-w-0 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 md:col-span-2">
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor="postalCode" className={FIELD_LABEL_CLASS}>
                    Postcode
                  </label>
                  <input
                    id="postalCode"
                    type="text"
                    value={profile.postalCode}
                    onChange={event => handleProfileChange('postalCode', event.target.value)}
                    placeholder="Postcode"
                    inputMode="numeric"
                    aria-invalid={Boolean(fieldErrors.postalCode)}
                    aria-describedby={fieldErrors.postalCode ? 'postalCode-error' : undefined}
                    className={`w-full min-w-0 ${INPUT_CLASS}`}
                  />
                  {fieldErrors.postalCode && <p id="postalCode-error" className="text-xs text-amber-600">{fieldErrors.postalCode}</p>}
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor="city" className={FIELD_LABEL_CLASS}>
                    Gemeente
                  </label>
                  <input
                    id="city"
                    type="text"
                    value={profile.city}
                    onChange={event => handleProfileChange('city', event.target.value)}
                    placeholder="Gemeente"
                    className={`w-full min-w-0 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              {PROFILE_FIELDS.map(({ key, label, placeholder }) => (
                <div key={key} className="flex flex-col gap-1">
                  <label htmlFor={key} className={FIELD_LABEL_CLASS}>
                    {label}
                  </label>
                  <input
                    id={key}
                    type={key === 'email' ? 'email' : 'tel'}
                    value={profile[key]}
                    onChange={event => handleProfileChange(key, event.target.value)}
                    placeholder={placeholder}
                    aria-invalid={Boolean(fieldErrors[key])}
                    aria-describedby={fieldErrors[key] ? `${key}-error` : undefined}
                    className={INPUT_CLASS}
                  />
                  {fieldErrors[key] && <p id={`${key}-error`} className="text-xs text-amber-600">{fieldErrors[key]}</p>}
                  {key === 'email' && (
                    <p className="text-xs text-slate-500">
                      Dit e-mailadres komt op het huurcontract te staan en kan afwijken van je inlog-e-mailadres.
                    </p>
                  )}
                </div>
              ))}

              <div className="flex flex-col gap-1 md:col-span-2">
                <label htmlFor="iban" className={FIELD_LABEL_CLASS}>
                  Bankrekeningnummer
                </label>
                <div className="flex gap-2">
                  <FilterDropdown
                    label={profile.ibanCountry}
                    options={[...IBAN_COUNTRIES]}
                    onSelect={handleIbanCountryChange}
                    className="shrink-0 w-[72px]"
                  />
                  <input
                    id="iban"
                    type="text"
                    inputMode="numeric"
                    value={formatIbanInput(profile.iban)}
                    onChange={event => {
                      const digits = getIbanDigits(event.target.value).replace(/\D/g, '').slice(0, IBAN_LENGTH[profile.ibanCountry] ?? 14)
                      handleProfileChange('iban', digits)
                    }}
                    placeholder="00 0000 0000 0000"
                    className={`w-full min-w-0 flex-1 ${INPUT_CLASS}`}
                  />
                </div>
                {profile.iban.length > 0 && profile.iban.length !== (IBAN_LENGTH[profile.ibanCountry] ?? 14) && (
                  <p className="text-xs text-amber-600">
                    {profile.ibanCountry} rekeningnummer moet {IBAN_LENGTH[profile.ibanCountry] ?? 14} cijfers bevatten ({profile.iban.length}/{IBAN_LENGTH[profile.ibanCountry] ?? 14})
                  </p>
                )}
                {profile.iban.length === (IBAN_LENGTH[profile.ibanCountry] ?? 14) && !ibanValid && (
                  <p className="text-xs text-amber-600">Dit rekeningnummer klopt niet. Controleer de cijfers.</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={!canSave && !saved}
              className={cn(
                'mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition',
                canSave
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700'
                  : saved
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed',
              )}
            >
              {saved ? <Check size={16} /> : <Save size={16} />}
              {saved ? 'Opgeslagen!' : 'Wijzigingen opslaan'}
            </button>
          </section>

          <section className="rounded-2xl border border-white/70 bg-white/50 p-5 backdrop-blur-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Accountgegevens
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Deze gegevens identificeren je account en worden overgenomen in je verhuurderprofiel.
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {ACCOUNT_NAME_FIELDS.map(({ key, label, placeholder }) => (
                <div key={key} className="flex flex-col gap-1">
                  <label htmlFor={`account-${key}`} className={FIELD_LABEL_CLASS}>
                    {label}
                  </label>
                  <input
                    id={`account-${key}`}
                    type="text"
                    value={profile[key]}
                    onChange={event => handleProfileChange(key, event.target.value)}
                    placeholder={placeholder}
                    className={INPUT_CLASS}
                  />
                </div>
              ))}

              <div className="flex flex-col gap-1 md:col-span-2">
                <label htmlFor={emailEditMode ? 'account-email-edit' : 'account-email'} className={FIELD_LABEL_CLASS}>
                  Inlog e-mailadres
                </label>
                {emailEditMode ? (
                  <div className="flex gap-2">
                    <input
                      id="account-email-edit"
                      type="email"
                      autoFocus
                      value={newEmail}
                      onChange={event => setNewEmail(event.target.value)}
                      placeholder="Nieuw e-mailadres"
                      aria-label="Nieuw e-mailadres"
                      className={`w-full min-w-0 flex-1 ${INPUT_CLASS}`}
                    />
                    <button type="button" onClick={handleEmailSave} className={ACTION_BUTTON_CLASS}>
                      Opslaan
                    </button>
                    <button type="button" onClick={() => { setEmailEditMode(false); setEmailError(null) }} className={CANCEL_BUTTON_CLASS}>
                      Annuleren
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      id="account-email"
                      type="email"
                      value={user?.email ?? ''}
                      disabled
                      className={`w-full min-w-0 flex-1 ${READONLY_INPUT_CLASS}`}
                    />
                    <button
                      type="button"
                      disabled={!updateEmail}
                      onClick={() => { setNewEmail(user?.email ?? ''); setEmailEditMode(true) }}
                      className={updateEmail ? ACTION_BUTTON_CLASS : DISABLED_BUTTON_CLASS}
                    >
                      Wijzigen
                    </button>
                  </div>
                )}
                {emailError && <p className="text-xs font-semibold text-red-600">{emailError}</p>}
                {emailStatus && <p className="text-xs font-semibold text-green-600">{emailStatus}</p>}
              </div>

              <div className="flex flex-col gap-1 md:col-span-2">
                <span className={FIELD_LABEL_CLASS}>Wachtwoord</span>
                {passwordEditMode ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <label htmlFor="new-password" className="sr-only">Nieuw wachtwoord</label>
                      <input
                        id="new-password"
                        type="password"
                        value={newPassword}
                        onChange={event => setNewPassword(event.target.value)}
                        placeholder="Nieuw wachtwoord"
                        aria-label="Nieuw wachtwoord"
                        className={INPUT_CLASS}
                      />
                      <label htmlFor="confirm-password" className="sr-only">Bevestig wachtwoord</label>
                      <input
                        id="confirm-password"
                        type="password"
                        value={confirmPassword}
                        onChange={event => setConfirmPassword(event.target.value)}
                        placeholder="Bevestig wachtwoord"
                        aria-label="Bevestig wachtwoord"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={handlePasswordSave} className={ACTION_BUTTON_CLASS}>
                        Opslaan
                      </button>
                      <button type="button" onClick={() => { setPasswordEditMode(false); setPasswordError(null); setNewPassword(''); setConfirmPassword('') }} className={CANCEL_BUTTON_CLASS}>
                        Annuleren
                      </button>
                    </div>
                    {passwordError && <p className="text-xs font-semibold text-red-600">{passwordError}</p>}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <button
                      type="button"
                      disabled={!updatePassword}
                      onClick={() => setPasswordEditMode(true)}
                      className={updatePassword ? `${ACTION_BUTTON_CLASS} w-full sm:w-auto` : `${DISABLED_BUTTON_CLASS} w-full sm:w-auto`}
                    >
                      Wachtwoord wijzigen
                    </button>
                    {passwordStatus && <span className="text-xs font-semibold text-green-600">{passwordStatus}</span>}
                  </div>
                )}
              </div>
            </div>
          </section>
        </form>

        <section className="rounded-2xl border border-white/70 bg-white/50 p-5 backdrop-blur-xl">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Sessie</h2>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-3 rounded-xl border border-slate-200 bg-white/80 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-white active:scale-[0.97]"
          >
            Uitloggen
          </button>
        </section>

        <RetentionSection />
        <PrivacySection />
      </div>
    </AppShell>
  )
}
