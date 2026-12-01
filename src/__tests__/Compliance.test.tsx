import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from '../contexts/AuthContext'
import LegalPage from '../pages/LegalPage'
import AdminPage from '../pages/AdminPage'
import PrivacySection from '../pages/components/PrivacySection'
import LoginPage from '../pages/LoginPage'

const auth = {
  user: { id: 'u1', email: 'verhuurder@test.be' } as User,
  loading: false,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signInWithGoogle: vi.fn(), signInWithGoogleIdToken: vi.fn(),
  signOut: vi.fn(),
}

function renderWith(ui: React.ReactNode, user: User | null = auth.user) {
  return render(
    <AuthContext.Provider value={{ ...auth, user }}>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('AVG en beheer', () => {
  it('privacyverklaring noemt de GBA en de verwerkersrol', () => {
    renderWith(<LegalPage doc="privacy" />)
    expect(screen.getByRole('heading', { name: 'Privacyverklaring' })).toBeInTheDocument()
    expect(screen.getByText(/Gegevensbeschermingsautoriteit, Drukpersstraat 35/)).toBeInTheDocument()
    expect(screen.getByText(/als verwerker/)).toBeInTheDocument()
  })

  it('voorwaarden bevatten de verwerkersovereenkomst', () => {
    renderWith(<LegalPage doc="voorwaarden" />)
    expect(screen.getByRole('heading', { name: /Verwerkersovereenkomst/ })).toBeInTheDocument()
  })

  it('registreren vraagt een verplicht akkoord', () => {
    renderWith(<Routes><Route path="/" element={<LoginPage />} /></Routes>, null)
    fireEvent.click(screen.getByRole('button', { name: 'Account aanmaken' }))
    expect(screen.getByRole('checkbox')).toBeRequired()
  })

  it('account verwijderen kan pas na VERWIJDER typen', () => {
    renderWith(<PrivacySection />)
    fireEvent.click(screen.getByRole('button', { name: /Account verwijderen/ }))
    const submit = screen.getByRole('button', { name: 'Account definitief verwijderen' })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Typ VERWIJDER/), { target: { value: 'VERWIJDER' } })
    expect(submit).toBeEnabled()
  })

  it('beheerdashboard toont alleen totalen', async () => {
    renderWith(<AdminPage />)
    expect(await screen.findByText('Verhuurders')).toBeInTheDocument()
    expect(screen.queryByText('verhuurder@test.be')).not.toBeInTheDocument()
  })
})
