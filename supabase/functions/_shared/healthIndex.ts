// Pure parser for the Statbel CPI CSV, without Deno imports, so vitest can check it.

const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

export interface HealthIndexRow { year: number; month: number; value: number }

/** Gezondheidsindex rows (base 2013 = 100) from the CSV. A different column count or a value outside 100-300 means the format changed: skip the row. */
export function parseHealthIndexCsv(text: string): HealthIndexRow[] {
  const rows: HealthIndexRow[] = []
  for (const line of text.split('\n').slice(1)) {
    // Columns: Jaar, Maand, Niveau 1, Basisjaar, Consumptieprijsindex
    const cols = line.split(',').map(c => c.replace(/"/g, '').trim())
    if (cols.length !== 5) continue
    if (!(cols[3] ?? '').includes('2013') || !(cols[2] ?? '').toLowerCase().includes('gezondheidsindex')) continue
    const monthText = (cols[1] ?? '').toLowerCase()
    const month = MONTHS.findIndex(name => monthText.startsWith(name)) + 1
    const year = Number(/(\d{4})/.exec(monthText)?.[1] ?? cols[0])
    const value = Number(cols[4])
    if (month > 0 && Number.isInteger(year) && year > 2000 && value >= 100 && value <= 300) rows.push({ year, month, value })
  }
  return rows
}
