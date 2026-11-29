import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import InspectionNewPage from '../pages/InspectionNewPage'
import { saveInspectionData } from '../lib/data'

// jsdom cannot decode images, so stand in for the canvas resize.
vi.mock('../lib/image', () => ({ resizeImage: vi.fn(async () => 'data:image/jpeg;base64,AAAA') }))

vi.mock('../lib/data', async () => {
  const actual = await vi.importActual<typeof import('../lib/data')>('../lib/data')
  return {
    ...actual,
    saveInspectionData: vi.fn().mockResolvedValue(null),
  }
})

function renderPage() {
  return render(
    <MemoryRouter>
      <InspectionNewPage />
    </MemoryRouter>,
  )
}

async function selectAllGoodInCurrentCategory(expectedItems: number) {
  await waitFor(() => {
    expect(screen.getAllByRole('button', { name: 'Goed' })).toHaveLength(expectedItems)
  })

  screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))
}

async function setSleutelsCount(times: number) {
  const plusButton = await screen.findByRole('button', { name: /aantal sleutels vermeerderen/i })
  for (let i = 0; i < times; i += 1) {
    fireEvent.click(plusButton)
  }
}

async function fillMeterValues(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    const input = await screen.findByLabelText(new RegExp(`meterstand voor ${label}`, 'i'))
    fireEvent.change(input, { target: { value } })
  }
}

describe('InspectionNewPage', () => {
  it('toont de eerste categorie en onderdelen', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Keuken' })).toBeInTheDocument()
    expect(screen.getByText('Aanrecht')).toBeInTheDocument()
    expect(screen.getByText('Gootsteen & kraan')).toBeInTheDocument()
  })

  it('blokkeert Volgende tot alle onderdelen een toestand hebben', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Keuken' })
    expect(screen.getByRole('button', { name: /volgende/i })).toBeDisabled()

    screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))

    expect(screen.getByRole('button', { name: /volgende/i })).not.toBeDisabled()
  })

  it('toont foto-upload bij slechte toestand', async () => {
    renderPage()

    await screen.findByRole('heading', { name: 'Keuken' })
    const aanrecht = screen.getByText('Aanrecht').closest('div')?.parentElement
    const slecht = Array.from(aanrecht?.querySelectorAll('button') ?? []).find(button =>
      button.textContent?.includes('Slecht'),
    )

    if (!slecht) throw new Error('Slecht-knop niet gevonden')
    fireEvent.click(slecht)

    expect(screen.getByLabelText(/foto toevoegen voor aanrecht/i)).toBeInTheDocument()
  })

  it('toont een aantal-stepper voor Sleutels i.p.v. conditieknoppen', async () => {
    renderPage()

    const categories = ['Keuken', 'Badkamer', 'Kamer', 'Inkom']
    for (const title of categories) {
      await screen.findByRole('heading', { name: title })
      await selectAllGoodInCurrentCategory(title === 'Keuken' || title === 'Badkamer' || title === 'Kamer' ? 7 : 5)
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    await screen.findByRole('heading', { name: 'Algemeen' })
    const sleutelsCard = screen.getByText('Sleutels').closest('.rounded-2xl') as HTMLElement
    expect(within(sleutelsCard).queryByRole('button', { name: 'Goed' })).not.toBeInTheDocument()
    expect(within(sleutelsCard).queryByRole('button', { name: 'Onbruikbaar' })).not.toBeInTheDocument()

    const plusButton = screen.getByRole('button', { name: /aantal sleutels vermeerderen/i })
    const minusButton = screen.getByRole('button', { name: /aantal sleutels verminderen/i })
    expect(screen.getByText('Aantal?')).toBeInTheDocument()

    fireEvent.click(plusButton)
    fireEvent.click(plusButton)
    expect(screen.getByText('2 stuks')).toBeInTheDocument()

    fireEvent.click(minusButton)
    expect(screen.getByText('1 stuk')).toBeInTheDocument()
  })

  it('waarschuwt bij de eindplaatsbeschrijving als sleutels of meterstand lager zijn dan bij de start', async () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/inspections/new', state: { contractId: 'c1', type: 'end' } }]}>
        <InspectionNewPage />
      </MemoryRouter>,
    )

    for (const title of ['Keuken', 'Badkamer', 'Kamer', 'Inkom']) {
      await screen.findByRole('heading', { name: title })
      await selectAllGoodInCurrentCategory(title === 'Inkom' ? 5 : 7)
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    await screen.findByRole('heading', { name: 'Algemeen' })
    await setSleutelsCount(1)
    await fillMeterValues({ Elektriciteitsmeter: '1000' })
    expect(screen.getByText('Bij de start waren er 3. Er ontbreken er 2.')).toBeInTheDocument()
    expect(screen.getByText(/Lager dan bij de start \(1\.234 kWh\)/)).toBeInTheDocument()

    await setSleutelsCount(2)
    await fillMeterValues({ Elektriciteitsmeter: '1300' })
    expect(screen.queryByText(/Bij de start waren er/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Lager dan bij de start/)).not.toBeInTheDocument()
    // A warning never blocks: Volgende only waits for the remaining meters.
    await fillMeterValues({ Gasmeter: '56', Watermeter: '78' })
    screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))
    expect(screen.getByRole('button', { name: /volgende/i })).not.toBeDisabled()
  })

  it('gaat naar de laatste stap na alle categorieen', async () => {
    renderPage()

    const categories = [
      { title: 'Keuken', itemCount: 7 },
      { title: 'Badkamer', itemCount: 7 },
      { title: 'Kamer', itemCount: 7 },
      { title: 'Inkom', itemCount: 5 },
      { title: 'Algemeen', itemCount: 4 },
    ]

    for (const category of categories) {
      await screen.findByRole('heading', { name: category.title })
      if (category.title === 'Algemeen') {
        await waitFor(() => {
          expect(screen.getAllByRole('button', { name: 'Goed' })).toHaveLength(2)
        })
        screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))
        await fillMeterValues({ Elektriciteitsmeter: '1234', Gasmeter: '56', Watermeter: '78' })
        await setSleutelsCount(2)
      } else {
        await selectAllGoodInCurrentCategory(category.itemCount)
      }
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    expect(await screen.findByRole('heading', { name: /Overzichtsfoto/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /plaatsbeschrijving afronden/i })).toBeDisabled()
  })

  it('toont geen PDF voorbeeld knop op de laatste stap', async () => {
    renderPage()

    const categories = [
      { title: 'Keuken', itemCount: 7 },
      { title: 'Badkamer', itemCount: 7 },
      { title: 'Kamer', itemCount: 7 },
      { title: 'Inkom', itemCount: 5 },
      { title: 'Algemeen', itemCount: 4 },
    ]

    for (const category of categories) {
      await screen.findByRole('heading', { name: category.title })
      if (category.title === 'Algemeen') {
        await waitFor(() => {
          expect(screen.getAllByRole('button', { name: 'Goed' })).toHaveLength(2)
        })
        screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))
        await fillMeterValues({ Elektriciteitsmeter: '1234', Gasmeter: '56', Watermeter: '78' })
        await setSleutelsCount(2)
      } else {
        await selectAllGoodInCurrentCategory(category.itemCount)
      }
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    expect(screen.queryByRole('button', { name: /pdf voorbeeld maken/i })).not.toBeInTheDocument()

    expect(screen.queryByRole('button', { name: /pdf voorbeeld maken/i })).not.toBeInTheDocument()
  })

  it('laat een toegevoegde overzichtsfoto verwijderen', async () => {
    renderPage()

    const categories = [
      { title: 'Keuken', itemCount: 7 },
      { title: 'Badkamer', itemCount: 7 },
      { title: 'Kamer', itemCount: 7 },
      { title: 'Inkom', itemCount: 5 },
      { title: 'Algemeen', itemCount: 4 },
    ]

    for (const category of categories) {
      await screen.findByRole('heading', { name: category.title })
      if (category.title === 'Algemeen') {
        await waitFor(() => {
          expect(screen.getAllByRole('button', { name: 'Goed' })).toHaveLength(2)
        })
        screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))
        await fillMeterValues({ Elektriciteitsmeter: '1234', Gasmeter: '56', Watermeter: '78' })
        await setSleutelsCount(1)
      } else {
        await selectAllGoodInCurrentCategory(category.itemCount)
      }
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    await screen.findByRole('heading', { name: /Overzichtsfoto/ })
    const overviewPhotoInput = screen
      .getAllByLabelText(/overzichtsfoto's toevoegen/i)
      .find(element => element.tagName === 'INPUT')
    if (!overviewPhotoInput) throw new Error('Overzichtsfoto input niet gevonden')

    // Several photos can be picked at once.
    fireEvent.change(overviewPhotoInput, {
      target: { files: [new File(['foto'], 'foto.png', { type: 'image/png' }), new File(['foto2'], 'foto2.png', { type: 'image/png' })] },
    })
    await screen.findByAltText('Overzichtsfoto 2')

    fireEvent.click(screen.getByRole('button', { name: /overzichtsfoto 1 verwijderen/i }))

    await waitFor(() => {
      expect(screen.queryByAltText('Overzichtsfoto 2')).not.toBeInTheDocument()
      expect(screen.getByText(/1\/8 foto's/)).toBeInTheDocument()
    })
  })

  it('toont een foutmelding wanneer opslaan van de plaatsbeschrijving mislukt', async () => {
    vi.mocked(saveInspectionData).mockRejectedValueOnce(new Error('Opslaan mislukt: geen verbinding'))
    renderPage()

    const categories = [
      { title: 'Keuken', itemCount: 7 },
      { title: 'Badkamer', itemCount: 7 },
      { title: 'Kamer', itemCount: 7 },
      { title: 'Inkom', itemCount: 5 },
      { title: 'Algemeen', itemCount: 4 },
    ]

    for (const category of categories) {
      await screen.findByRole('heading', { name: category.title })
      if (category.title === 'Algemeen') {
        await waitFor(() => {
          expect(screen.getAllByRole('button', { name: 'Goed' })).toHaveLength(2)
        })
        screen.getAllByRole('button', { name: 'Goed' }).forEach(button => fireEvent.click(button))
        await fillMeterValues({ Elektriciteitsmeter: '1234', Gasmeter: '56', Watermeter: '78' })
        await setSleutelsCount(1)
      } else {
        await selectAllGoodInCurrentCategory(category.itemCount)
      }
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    await screen.findByRole('heading', { name: /Overzichtsfoto/ })
    for (let index = 0; index < 5; index += 1) {
      const overviewPhotoInput = screen
        .getAllByLabelText(/overzichtsfoto's toevoegen/i)
        .find(element => element.tagName === 'INPUT')
      if (!overviewPhotoInput) throw new Error('Overzichtsfoto input niet gevonden')

      fireEvent.change(overviewPhotoInput, {
        target: { files: [new File([`foto${index}`], `foto${index}.png`, { type: 'image/png' })] },
      })
      await waitFor(() => {
        expect(screen.getAllByAltText(/^overzichtsfoto \d+$/i)).toHaveLength(index + 1)
      })
    }

    fireEvent.click(screen.getByRole('button', { name: /plaatsbeschrijving afronden/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Opslaan mislukt: geen verbinding')
    expect(screen.getByRole('button', { name: /plaatsbeschrijving afronden/i })).not.toBeDisabled()
  })

  it('toont een meterstand-invoerveld met eenheid voor Elektriciteitsmeter en Gasmeter', async () => {
    renderPage()

    const categories = ['Keuken', 'Badkamer', 'Kamer', 'Inkom']
    for (const title of categories) {
      await screen.findByRole('heading', { name: title })
      await selectAllGoodInCurrentCategory(title === 'Inkom' ? 5 : 7)
      fireEvent.click(screen.getByRole('button', { name: /volgende/i }))
    }

    await screen.findByRole('heading', { name: 'Algemeen' })
    expect(screen.getByLabelText(/meterstand voor elektriciteitsmeter/i)).toBeInTheDocument()
    expect(screen.getByText('kWh')).toBeInTheDocument()
    expect(screen.getByLabelText(/meterstand voor gasmeter/i)).toBeInTheDocument()
    expect(screen.getAllByText('m³').length).toBeGreaterThanOrEqual(1)
  })
})
