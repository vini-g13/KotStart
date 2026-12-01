import type { User } from '@supabase/supabase-js'
import { LEGAL_VERSION } from './legal'
import { supabase } from './supabase'

/** Google sign-ups skip the registration checkbox; the consent line under the Google button stands in for it. */
export function needsGoogleConsentRecord(user: User): boolean {
  const providers = (user.app_metadata?.providers as string[] | undefined) ?? [user.app_metadata?.provider]
  return providers.includes('google') && !user.user_metadata?.terms_version
}

/** Accountability (AVG art. 5.2): the same record signUp stores, stamped on the first Google sign-in. */
export async function recordGoogleConsent(): Promise<void> {
  const { error } = await supabase.auth.updateUser({
    data: { terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString(), terms_accepted_via: 'google' },
  })
  if (error) console.error('Akkoord voorwaarden vastleggen mislukt:', error.message)
}
