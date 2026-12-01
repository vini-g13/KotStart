import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContractDetailPage from '../pages/ContractDetailPage'
import { getContractBundleData, sendContractEmail } from '../lib/data'

// jsdom has no canvas; the pad itself is not under test here.
vi.mock('../components/SignatureModal', () => ({ default: () => <div role="dialog" aria-label="Handtekeningen opslaan" /> }))
// html2canvas cannot run in jsdom; the HTML (with the signatures) is what we assert on.
vi.mock('../lib/pdfDocuments', async () => ({
  ...(await vi.importActual<typeof import('../lib/pdfDocuments')>('../lib/pdfDocuments')),
  generateContractPdfBase64: vi.fn(async () => 'JVBERi0='),
  htmlToPdfBlob: vi.fn(async () => new Blob(['%PDF'], { type: 'application/pdf' })),
}))

vi.mock('../lib/data', async () => {
  const actual = await vi.importActual<typeof import('../lib/data')>('../lib/data')
  return {
    ...actual,
    getContractBundleData: vi.fn(actual.getContractBundleData),
    sendContractEmail: vi.fn(actual.sendContractEmail),
  }
})

function renderPage(initialPath = '/contracts/c1', state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[state ? { pathname: initialPath, state } : initialPath]}>
      <Routes>
        <Route path="/contracts/:id" element={<ContractDetailPage />} />
        <Route path="/contracts/:id/renew" element={<div>Renew route</div>} />
        <Route path="/inspections/new" element={<div>Inspectie route</div>} />
        <Route path="/inspections/:id" element={<div>Inspectie detail route</div>} />
        <Route path="/" element={<div>Dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

const COMPLETE_LANDLORD = {
  firstName: 'Vincent', lastName: 'Verhuurder', street: 'Kerkstraat', number: '1', postalCode: '9000', city: 'Gent',
  phone: '0470000000', email: 'verhuurder@example.com', ibanCountry: 'BE', iban: 'BE68539007547034',
}

describe('ContractDetailPage', () => {
  beforeEach(() => {
    localStorage.setItem('kotstart_landlord_profile', JSON.stringify(COMPLETE_LANDLORD))
  })

  it('verstuurt geen contract zolang het verhuurdersprofiel leeg is', async () => {
    localStorage.removeItem('kotstart_landlord_profile')
    vi.mocked(sendContractEmail).mockClear()
    renderPage('/contracts/c4')
    fireEvent.click(await screen.findByRole('button', { name: /concept sturen/i }))
    expect(await screen.findByText(/vul eerst je verhuurdersprofiel aan/i)).toBeInTheDocument()
    expect(sendContractEmail).not.toHaveBeenCalled()
  })

  it('toont student, kamer en contractgegevens', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Emma Janssen' })).toBeInTheDocument()
    expect(screen.getByText(/kamer 01/i)).toBeInTheDocument()
    expect(screen.getByText('2025–2026')).toBeInTheDocument()
    expect(screen.getByText('€ 450/maand')).toBeInTheDocument()
  })

  it('toont voortgangschecklist met 3 stappen (plaatsbeschrijving staat los in Inspectiepaspoort)', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    expect(screen.getByText('Contract aangemaakt')).toBeInTheDocument()
    expect(screen.getByText(/Concept: 20 augustus 2025/i)).toBeInTheDocument()
    expect(screen.getByText('Handtekeningen verhuurder en student')).toBeInTheDocument()
    expect(screen.getByText(/Definitief contract: 12 september 2025/i)).toBeInTheDocument()
    expect(screen.getByText('Versturen naar student')).toBeInTheDocument()
  })

  it('toont Bekijken-knop voor start als inspectie klaar is (c1)', async () => {
    renderPage()

    expect(await screen.findByRole('button', { name: /bekijken/i })).toBeInTheDocument()
  })

  it('toont Versturen-knop als contract ondertekend is (c1 status signed)', async () => {
    renderPage()

    expect(await screen.findByRole('button', { name: /^versturen$/i })).toBeInTheDocument()
  })

  // F02: a reload after signing used to send the contract without signature images.
  it('verstuurt een ondertekend contract zonder bewaarde handtekeningen niet, maar vraagt opnieuw te tekenen', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /^versturen$/i }))

    expect(await screen.findByText(/handtekeningen van dit contract zijn niet bewaard/i)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Handtekeningen opslaan' })).toBeInTheDocument()
    expect(screen.queryByText(/Contract is verstuurd/)).not.toBeInTheDocument()
  })

  it('verstuurt met de bewaarde handtekeningen na het herladen van de pagina', async () => {
    const base = await getContractBundleData('c1')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      landlordSignatureDataUrl: 'data:image/png;base64,bGFuZGxvcmQ=',
      studentSignatureDataUrl: 'data:image/png;base64,c3R1ZGVudA==',
    })
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /^versturen$/i }))

    expect(await screen.findByText(/Contract is verstuurd naar/)).toBeInTheDocument()
    expect(vi.mocked(sendContractEmail).mock.calls[0][2]).toContain('data:image/png;base64,bGFuZGxvcmQ=')
  })

  it('vraagt opnieuw te tekenen als de tweede huurder van een dubbele kamer nog niet getekend heeft', async () => {
    const base = await getContractBundleData('c-demo-student')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      contract: { ...base!.contract, status: 'signed' },
      landlordSignatureDataUrl: 'data:image/png;base64,bGFuZGxvcmQ=',
      studentSignatureDataUrl: 'data:image/png;base64,c3R1ZGVudA==',
    })
    renderPage('/contracts/c-demo-student')
    const sendsBefore = vi.mocked(sendContractEmail).mock.calls.length

    fireEvent.click(await screen.findByRole('button', { name: /^versturen$/i }))

    expect(await screen.findByRole('dialog', { name: 'Handtekeningen opslaan' })).toBeInTheDocument()
    expect(vi.mocked(sendContractEmail).mock.calls).toHaveLength(sendsBefore)
  })

  it('mailt het contract ook naar de voogd die voor een minderjarige huurder tekende', async () => {
    const base = await getContractBundleData('c-demo-student')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      contract: { ...base!.contract, status: 'signed' },
      landlordSignatureDataUrl: 'data:image/png;base64,bGFuZGxvcmQ=',
      studentSignatureDataUrl: 'data:image/png;base64,c3R1ZGVudA==',
      secondStudentSignatureDataUrl: 'data:image/png;base64,dHdlZWRl',
    })
    renderPage('/contracts/c-demo-student')
    const sendsBefore = vi.mocked(sendContractEmail).mock.calls.length

    fireEvent.click(await screen.findByRole('button', { name: /^versturen$/i }))

    expect(await screen.findByText(/Contract is verstuurd naar/)).toBeInTheDocument()
    const sentTo = vi.mocked(sendContractEmail).mock.calls.slice(sendsBefore).map(call => call[0])
    expect(sentTo).toContain(base!.secondStudent!.guardianEmail)
    expect(sentTo).toContain(base!.secondStudent!.email)
    expect(new Set(sentTo).size).toBe(sentTo.length)
  })

  it('toont na opslaan als concept een status zonder dashboardknop', async () => {
    renderPage('/contracts/c1', { savedDraft: true })

    expect(await screen.findByText('Concept opgeslagen')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /naar dashboard/i })).not.toBeInTheDocument()
  })

  it('toont Handtekeningen opslaan-knop als start gedaan en status draft (c4)', async () => {
    renderPage('/contracts/c4')

    expect(await screen.findByRole('button', { name: /handtekeningen opslaan/i })).toBeInTheDocument()
  })

  it('toont Handtekeningen opslaan ook zonder startplaatsbeschrijving (plaatsbeschrijving blokkeert niet meer)', async () => {
    const base = await getContractBundleData('c4')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      startInspection: undefined,
      startInspectionItems: [],
    })

    renderPage('/contracts/c4')

    expect(await screen.findByRole('button', { name: /handtekeningen opslaan/i })).toBeInTheDocument()
  })

  it('toont Concept sturen-knop wanneer conceptSentAt niet gezet is en contract nog niet verstuurd is', async () => {
    renderPage('/contracts/c4')

    expect(await screen.findByRole('button', { name: /concept sturen/i })).toBeInTheDocument()
  })

  it('verbergt Concept sturen-knop en toont verstuurd-label wanneer conceptSentAt gezet is', async () => {
    const base = await getContractBundleData('c4')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      contract: { ...base!.contract, conceptSentAt: '2026-06-18T10:00:00.000Z' },
    })

    renderPage('/contracts/c4')

    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: /concept sturen/i })).not.toBeInTheDocument()
    expect(screen.getByText(/✓ Verstuurd/)).toBeInTheDocument()
  })

  it('toont geen Concept sturen-knop wanneer contract al verstuurd is (status sent)', async () => {
    renderPage('/contracts/c3')

    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: /concept sturen/i })).not.toBeInTheDocument()
  })

  it('toont geen "Ondertekenen & versturen" als één knop', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    expect(screen.queryByRole('button', { name: /ondertekenen & versturen/i })).not.toBeInTheDocument()
  })

  it('toont Start en Einde in Inspectiepaspoort met de juiste status', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    const passport = screen.getByRole('region', { name: /inspectiepaspoort/i })
    expect(within(passport).getByText('Startplaatsbeschrijving')).toBeInTheDocument()
    expect(within(passport).getByText('Eindplaatsbeschrijving')).toBeInTheDocument()
    expect(within(passport).getByText(/15 september 2025/i)).toBeInTheDocument()
    expect(within(passport).getByText('Nog niet gedaan')).toBeInTheDocument()
  })

  it('start een ontbrekende eindplaatsbeschrijving vanuit het inspectiepaspoort', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    const passport = screen.getByRole('region', { name: /inspectiepaspoort/i })
    fireEvent.click(within(passport).getByRole('button', { name: /starten/i }))

    expect(screen.getByText('Inspectie route')).toBeInTheDocument()
  })

  it('opent een bestaande startplaatsbeschrijving vanuit het inspectiepaspoort', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    const passport = screen.getByRole('region', { name: /inspectiepaspoort/i })
    fireEvent.click(within(passport).getByRole('button', { name: /bekijken/i }))

    expect(screen.getByText('Inspectie detail route')).toBeInTheDocument()
  })

  it('toont geen inspectieknoppen in de top action bar', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    expect(screen.getByText('Eindplaatsbeschrijving')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /starten/i })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /startplaatsbeschrijving/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /eindplaatsbeschrijving/i })).not.toBeInTheDocument()
  })

  it('navigeert naar contract verlengen', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /verlengen/i }))

    expect(screen.getByText('Renew route')).toBeInTheDocument()
  })

  it('toont het contract in een voorbeeldvenster binnen de app, dat sluit met de X', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /pdf maken/i }))

    const dialog = await screen.findByRole('dialog', { name: /huurovereenkomst/i })
    const frame = dialog.querySelector('iframe') as HTMLIFrameElement
    expect(frame.getAttribute('srcdoc')).toContain('HUUROVEREENKOMST STUDENTENKAMER')
    expect(screen.getByRole('button', { name: /inzoomen/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /sluiten/i }))
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /huurovereenkomst/i })).not.toBeInTheDocument())
  })

  it('redirect naar dashboard bij onbekend contract', async () => {
    renderPage('/contracts/onbekend')

    expect(await screen.findByText('Dashboard')).toBeInTheDocument()
  })

  it('vraagt bevestiging en verwijdert de student met contract', async () => {
    renderPage('/contracts/c2')

    fireEvent.click(await screen.findByRole('button', { name: /verwijderen/i }))

    expect(await screen.findByRole('alertdialog', { name: /student verwijderen/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /nee, behouden/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /ja, verwijderen/i }))

    expect(await screen.findByText('Dashboard')).toBeInTheDocument()
  })

  it('toont twee studentkoppen met voogdnotitie wanneer er een tweede (minderjarige) bewoner is', async () => {
    renderPage('/contracts/c-demo-student')

    expect(await screen.findByRole('heading', { name: 'Vincent Grobben' })).toBeInTheDocument()
    expect(screen.getByText('Senne Grobben')).toBeInTheDocument()
    expect(screen.getByText(/Minderjarig — voogd: Inge Grobben/)).toBeInTheDocument()
    expect(screen.getByText('Handtekeningen verhuurder, student en wettelijke vertegenwoordiger')).toBeInTheDocument()
  })

  it('toont één studentkop zonder voogdnotitie wanneer er geen tweede bewoner is (c1)', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Emma Janssen' })
    expect(screen.queryByText(/Minderjarig — voogd:/)).not.toBeInTheDocument()
  })

  it('valt terug op de huidige kamerprijzen wanneer het contract geen eigen snapshot heeft', async () => {
    const base = await getContractBundleData('c1')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      contract: { ...base!.contract, monthlyRent: undefined, fixedCosts: undefined, studentTax: undefined },
    })

    renderPage()

    expect(await screen.findByText('€ 450/maand')).toBeInTheDocument()
    expect(screen.getByText('€ 60/maand')).toBeInTheDocument()
    expect(screen.getByText('€ 12/maand')).toBeInTheDocument()
  })

  it('toont de eigen snapshotwaarden van het contract i.p.v. de huidige kamerprijzen', async () => {
    const base = await getContractBundleData('c1')
    vi.mocked(getContractBundleData).mockResolvedValueOnce({
      ...base!,
      contract: { ...base!.contract, monthlyRent: 500, fixedCosts: 75, studentTax: 15 },
    })

    renderPage()

    expect(await screen.findByText('€ 500/maand')).toBeInTheDocument()
    expect(screen.getByText('€ 75/maand')).toBeInTheDocument()
    expect(screen.getByText('€ 15/maand')).toBeInTheDocument()
    expect(screen.getByText('€ 900')).toBeInTheDocument()
  })
})
