import { useEffect, useRef } from 'react'

/**
 * Makes the phone's back gesture (and the browser back button) behave like the wizard's own "Terug":
 * one step back, and on the first step leave only after confirming when something was filled in.
 * Without this, back left the wizard at once and threw away every answer and photo.
 *
 * `decide` runs on back: go a step back and return false to stay, or return true to leave the wizard.
 * The wizard's own back button on step 1 should call `window.history.back()`, so both paths ask the same.
 */
export function useWizardBack(decide: () => boolean, fallback: () => void) {
  const decideRef = useRef(decide)
  decideRef.current = decide
  const fallbackRef = useRef(fallback)
  fallbackRef.current = fallback

  useEffect(() => {
    const guard = () => window.history.pushState({ ...window.history.state, kotstartWizard: true }, '')
    guard()
    let leaving = false
    let fallbackTimer: number | undefined
    const onPop = () => {
      if (leaving) return
      if (decideRef.current()) {
        leaving = true
        window.history.back() // the guard entry is already gone; this leaves the wizard
        // Opened straight from a link (nothing to go back to): go to the overview instead of getting stuck.
        fallbackTimer = window.setTimeout(() => fallbackRef.current(), 400)
      } else {
        guard()
      }
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.clearTimeout(fallbackTimer)
    }
  }, [])
}
