import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SignatureModal from '../components/SignatureModal'

// jsdom has no canvas; a fake pad that is "signed" after one stroke is enough to test the flow.
vi.mock('signature_pad', () => ({
  default: class {
    private listener: (() => void) | null = null
    private signed = false
    constructor(public canvas: HTMLCanvasElement) {
      canvas.addEventListener('pointerup', () => { this.signed = true; this.listener?.() })
    }
    addEventListener(_event: string, listener: () => void) { this.listener = listener }
    isEmpty() { return !this.signed }
    clear() { this.signed = false }
    toDataURL() { return `data:image/png;base64,${this.canvas.getAttribute('aria-label')}` }
    off() {}
  },
}))

describe('SignatureModal', () => {
  it('vraagt bij een dubbele kamer een handtekening van verhuurder en van beide huurders', () => {
    const onConfirm = vi.fn()
    render(
      <SignatureModal
        tenantLabels={['Handtekening huurder (Jan Jans)', 'Handtekening wettelijke vertegenwoordiger van Senne Grobben (Inge Grobben)']}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    )

    const pads = screen.getAllByLabelText(/^Tekenvak:/)
    expect(pads).toHaveLength(3)
    const save = screen.getByRole('button', { name: 'Handtekeningen opslaan' })

    fireEvent.pointerUp(pads[0])
    fireEvent.pointerUp(pads[1])
    expect(save).toBeDisabled()

    fireEvent.pointerUp(pads[2])
    expect(save).toBeEnabled()
    fireEvent.click(save)

    expect(onConfirm).toHaveBeenCalledWith({
      landlord: 'data:image/png;base64,Tekenvak: Handtekening verhuurder',
      student: 'data:image/png;base64,Tekenvak: Handtekening huurder (Jan Jans)',
      secondStudent: 'data:image/png;base64,Tekenvak: Handtekening wettelijke vertegenwoordiger van Senne Grobben (Inge Grobben)',
    })
  })

  it('toont twee tekenvakken voor een enkele kamer', () => {
    render(<SignatureModal tenantLabels={['Handtekening huurder (Jan Jans)']} onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getAllByLabelText(/^Tekenvak:/)).toHaveLength(2)
  })
})
