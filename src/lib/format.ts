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

/** Stored as ISO yyyy-mm-dd; Belgian users read dd-mm-jjjj. Anything else is returned unchanged. */
export function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value
}

/** Birth dates follow the same dd-mm-jjjj display. */
export const formatBirthDate = formatIsoDate
