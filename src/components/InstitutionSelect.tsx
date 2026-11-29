import { useState } from 'react'
import { VLAAMSE_INSTELLINGEN } from '../lib/institutions'
import { cn } from '../lib/cn'

interface InstitutionSelectProps {
  value: string
  onChange: (value: string) => void
  id?: string
  ariaLabel?: string
}

const inputClass =
  'w-full rounded-xl border border-white/90 bg-white/60 px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/20'

export default function InstitutionSelect({ value, onChange, id, ariaLabel }: InstitutionSelectProps) {
  const [mode, setMode] = useState<'list' | 'other'>(
    value && !VLAAMSE_INSTELLINGEN.includes(value) ? 'other' : 'list',
  )
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  if (mode === 'other') {
    return (
      <div className="flex flex-col gap-1">
        <input
          id={id}
          aria-label="Andere onderwijsinstelling"
          autoFocus
          type="text"
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder="Naam onderwijsinstelling"
          className={cn(inputClass)}
        />
        <button
          type="button"
          onClick={() => {
            setMode('list')
            setQuery('')
            onChange('')
          }}
          className="self-start text-xs font-semibold text-accent"
        >
          ← Kies uit lijst
        </button>
      </div>
    )
  }

  const filtered = query
    ? VLAAMSE_INSTELLINGEN.filter(name => name.toLowerCase().includes(query.toLowerCase()))
    : VLAAMSE_INSTELLINGEN

  return (
    <div className="relative">
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        autoComplete="off"
        value={open ? query : value}
        onFocus={() => {
          setQuery('')
          setOpen(true)
        }}
        onChange={event => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') setOpen(false)
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            ;(event.currentTarget.parentElement?.querySelector('ul button') as HTMLButtonElement | null)?.focus()
          }
        }}
        onBlur={event => {
          // Tabbing into the list keeps it open; only leaving the whole control closes it.
          if (event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) return
          window.setTimeout(() => setOpen(false), 120)
        }}
        placeholder="Zoek je onderwijsinstelling"
        className={cn(inputClass)}
      />
      {open && (
        <ul
          onKeyDown={event => {
            if (event.key === 'Escape') setOpen(false)
            const buttons = [...event.currentTarget.querySelectorAll('button')]
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
            if (event.key === 'ArrowDown') { event.preventDefault(); buttons[Math.min(index + 1, buttons.length - 1)]?.focus() }
            if (event.key === 'ArrowUp') { event.preventDefault(); buttons[Math.max(index - 1, 0)]?.focus() }
          }}
          onBlur={event => {
            if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setOpen(false)
          }}
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-white/90 bg-white shadow-xl">
          {filtered.map(name => (
            <li key={name}>
              <button
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => {
                  onChange(name)
                  setOpen(false)
                  setQuery('')
                }}
                className="block w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-accent/10 focus-visible:bg-accent/10 focus-visible:outline-none"
              >
                {name}
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onMouseDown={event => event.preventDefault()}
              onClick={() => {
                // Keep what the user already typed: it is usually the name of the missing institution.
                setMode('other')
                setOpen(false)
                onChange(query.trim())
              }}
              className="block w-full border-t border-slate-100 px-3 py-2 text-left text-sm font-semibold text-accent hover:bg-accent/10 focus-visible:bg-accent/10 focus-visible:outline-none"
            >
              Andere…
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
