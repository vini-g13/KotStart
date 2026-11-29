import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from '../pages/DashboardPage'

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  )
}

describe('DashboardPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('toont studentennamen', async () => {
    renderDashboard()
    expect(await screen.findByText('Emma Janssen')).toBeInTheDocument()
    expect(screen.getByText('Liam Pieters')).toBeInTheDocument()
    expect(screen.getByText('Sara Bogaert')).toBeInTheDocument()
    expect(screen.getByText(/^Vincent Grobben/)).toBeInTheDocument()
  })

  it('sorteert standaard op kamernummer oplopend', async () => {
    renderDashboard()
    await screen.findByText('Emma Janssen')
    const rows = screen.getAllByText(/Janssen|Pieters|Bogaert|De Smedt|Vandenberghe|Grobben/)
    expect(rows[0].textContent).toContain('Janssen')
  })

  it('wisselt naar studentsortering bij klik op Student header', async () => {
    renderDashboard()
    await screen.findByText('Emma Janssen')
    fireEvent.click(screen.getByRole('button', { name: /^student$/i }))
    const rows = screen.getAllByText(/Janssen|Pieters|Bogaert|De Smedt|Vandenberghe|Grobben/)
    expect(rows[0].textContent).toContain('Bogaert')
  })

  it('geeft Vincent Grobben alle dashboardacties', async () => {
    renderDashboard()

    await screen.findByText(/^Vincent Grobben/)

    expect(screen.getAllByRole('button', { name: /startplaatsbeschrijving/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /contract verlengen/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /eindplaatsbeschrijving/i }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /contract openen voor vincent grobben/i })).toBeInTheDocument()
  })

  it('toont lege staat als er geen data is voor de selectie', async () => {
    renderDashboard()
    const propertyButton = await screen.findByText('Residentie De Linde')
    fireEvent.click(propertyButton)
    const option = await screen.findByText('Kot Guldensporenstraat')
    fireEvent.click(option)
    expect(await screen.findByText(/^Nog geen studenten in /)).toBeInTheDocument()
  })

  it('onthoudt het laatst geselecteerde pand na een herlaad', async () => {
    const { unmount } = renderDashboard()
    const propertyButton = await screen.findByText('Residentie De Linde')
    fireEvent.click(propertyButton)
    const option = await screen.findByText('Kot Guldensporenstraat')
    fireEvent.click(option)
    await screen.findByText('Kot Guldensporenstraat')
    unmount()

    renderDashboard()
    expect(await screen.findByText('Kot Guldensporenstraat')).toBeInTheDocument()
  })
})
