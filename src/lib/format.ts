const euroWhole = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const euroCents = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })

/** € 450 of € 463,27 (nl-BE). Centen alleen tonen als ze er zijn. */
export function formatEuro(value: number): string {
  return (Number.isInteger(value) ? euroWhole : euroCents).format(value)
}

/** Altijd met centen (€ 463,47), voor bedragen in contracten. */
export function formatEuroCents(value: number): string {
  return euroCents.format(value)
}

/** Schooljaar voor weergave met een gewoon koppelteken: "2025–2026" wordt "2025-2026". De opgeslagen waarde blijft ongewijzigd. */
export function formatSchoolYear(year: string): string {
  return year.replace(/[–—]/g, '-')
}
