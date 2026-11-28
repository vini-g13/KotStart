import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import PropertiesPage from '../pages/PropertiesPage'

function renderPage() {
  return render(
    <MemoryRouter>
      <PropertiesPage />
    </MemoryRouter>,
  )
}

describe('PropertiesPage', () => {
  it('toont panden en de knop om een nieuw pand toe te voegen', async () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Panden' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /nieuw pand/i })).toBeInTheDocument()
    expect(await screen.findByText('Residentie De Linde')).toBeInTheDocument()
  })

  it('opent de modal voor een nieuw pand', async () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: /nieuw pand/i }))

    expect(await screen.findByRole('heading', { name: 'Pand toevoegen' })).toBeInTheDocument()
    expect(screen.getByLabelText('Pandnaam')).toBeInTheDocument()
    expect(screen.getByLabelText('Straat')).toBeInTheDocument()
    expect(screen.getByLabelText('Nummer')).toBeInTheDocument()
    expect(screen.getByLabelText('Postcode')).toBeInTheDocument()
    expect(screen.getByLabelText('Gemeente')).toBeInTheDocument()
  })

  it('voegt een pand toe in demo mode', async () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: /nieuw pand/i }))
    fireEvent.change(await screen.findByLabelText('Pandnaam'), { target: { value: 'Testpand' } })
    fireEvent.change(screen.getByLabelText('Straat'), { target: { value: 'Teststraat' } })
    fireEvent.change(screen.getByLabelText('Nummer'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Postcode'), { target: { value: '9000' } })
    fireEvent.change(screen.getByLabelText('Gemeente'), { target: { value: 'Gent' } })
    fireEvent.click(screen.getByRole('button', { name: 'Opslaan' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Testpand' })).toBeInTheDocument()
    })
  })

  it('voegt een kamer toe aan een bestaand pand', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Open Residentie De Linde' }))
    fireEvent.click(screen.getByRole('button', { name: 'Kamer' }))
    fireEvent.change(await screen.findByLabelText('Kamernummer'), { target: { value: '08' } })
    fireEvent.change(screen.getByLabelText('Huurprijs'), { target: { value: '510' } })
    fireEvent.click(screen.getByRole('button', { name: 'Opslaan' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kamer 08' })).toBeInTheDocument()
    })
  })

  it('verwijdert een vrije kamer', async () => {
    renderPage()
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    fireEvent.click(await screen.findByRole('button', { name: 'Open Residentie De Linde' }))
    fireEvent.click(screen.getByRole('button', { name: 'Kamer 03 verwijderen' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Kamer 03' })).not.toBeInTheDocument()
    })
  })
})
