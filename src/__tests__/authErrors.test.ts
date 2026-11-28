import { describe, expect, it } from 'vitest'
import { authErrorMessage } from '../lib/authErrors'

describe('authErrorMessage', () => {
  it('vertaalt de Supabase-meldingen die verhuurders het vaakst zien', () => {
    expect(authErrorMessage(new Error('Invalid login credentials'))).toBe('E-mailadres of wachtwoord klopt niet.')
    expect(authErrorMessage(new Error('Email not confirmed'))).toMatch(/Bevestig eerst/)
    expect(authErrorMessage(new Error('New password should be different from the old password.'))).toMatch(/ander wachtwoord/)
    expect(authErrorMessage(new Error('Email rate limit exceeded'))).toMatch(/Te veel pogingen/)
  })
  it('toont nooit een onbekende Engelse melding', () => {
    expect(authErrorMessage(new Error('Something odd happened'), 'Mislukt.')).toBe('Mislukt.')
    expect(authErrorMessage('x')).toMatch(/Er is iets misgegaan/)
  })
})
