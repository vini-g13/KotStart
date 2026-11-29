import { describe, expect, it } from 'vitest'
import { parseHealthIndexCsv } from '../../supabase/functions/_shared/healthIndex.ts'

const header = 'Jaar,Maand,Niveau 1,Basisjaar,Consumptieprijsindex\n'

describe('parseHealthIndexCsv', () => {
  it('leest alleen de gezondheidsindex met basisjaar 2013', () => {
    const csv = header
      + '2026,"Augustus 2026",Gezondheidsindex,2013,140.31\n'
      + '2026,"Augustus 2026",Consumptieprijsindex,2013,141.02\n'
      + '2026,"Augustus 2026",Gezondheidsindex,2004,170.5\n'
    expect(parseHealthIndexCsv(csv)).toEqual([{ year: 2026, month: 8, value: 140.31 }])
  })

  it('slaat waarden over die op een gewijzigd formaat wijzen', () => {
    // A decimal comma would split "140,31" into 140 and 31; a value without a decimal point is 100x too big.
    const csv = header
      + '2026,"Augustus 2026",Gezondheidsindex,2013,"140,31"\n'
      + '2026,"Juli 2026",Gezondheidsindex,2013,14031\n'
    expect(parseHealthIndexCsv(csv)).toEqual([])
  })
})
