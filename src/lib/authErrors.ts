// Supabase Auth answers in English; landlords get Flemish. Unknown messages fall back to the caller's text.
export function authErrorMessage(error: unknown, fallback = 'Er is iets misgegaan. Probeer het opnieuw.') {
  if (!(error instanceof Error)) return fallback

  const message = error.message.toLowerCase()
  if (message.includes('load failed') || message.includes('failed to fetch')) {
    return 'Geen verbinding. Controleer je internetverbinding en probeer opnieuw.'
  }
  if (message.includes('invalid login credentials')) return 'E-mailadres of wachtwoord klopt niet.'
  if (message.includes('email not confirmed')) return 'Bevestig eerst je e-mailadres via de link in je mailbox.'
  if (message.includes('rate limit') || message.includes('too many') || message.includes('security purposes')) {
    return 'Te veel pogingen na elkaar. Wacht even en probeer opnieuw.'
  }
  if (message.includes('invalid') && message.includes('email')) {
    return 'Gebruik een geldig e-mailadres, bijvoorbeeld naam@voorbeeld.be.'
  }
  if (message.includes('already registered') || message.includes('already been registered')) {
    return 'Dit e-mailadres is al geregistreerd. Log in of gebruik wachtwoordherstel.'
  }
  if (message.includes('should be different')) return 'Kies een ander wachtwoord dan je huidige.'
  if (message.includes('at least')) return 'Je wachtwoord moet minstens 8 tekens hebben.'
  if (message.includes('weak') || message.includes('pwned')) return 'Dit wachtwoord is te zwak of uitgelekt. Kies een ander.'
  if (message.includes('reauthentication') || message.includes('session') || message.includes('jwt')) {
    return 'Je sessie is verlopen. Log opnieuw in en probeer het nog eens.'
  }
  if (message.includes('database error')) return 'Er is een fout opgetreden. Neem contact op met contact@kotstart.be.'
  return fallback
}
