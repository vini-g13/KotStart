import { describe, expect, it } from 'vitest'
import { DEFAULT_INSPECTION_CATEGORIES } from '../lib/mockData'
import source from '../../supabase/functions/inspection-token-validate/index.ts?raw'

// The edge function cannot import app code, so it keeps its own copy of the default template.
// A drifted copy once dropped "Rookmelder" from every delegated plaatsbeschrijving.
describe('standaard plaatsbeschrijving in de edge function', () => {
  it('bevat dezelfde items als de app', () => {
    const block = source.slice(source.indexOf('const defaultCategories'), source.indexOf('const allCategories'))
    const functionItems = [...block.matchAll(/name: '([^']+)'/g)].map(match => match[1]).sort()
    const appItems = DEFAULT_INSPECTION_CATEGORIES.flatMap(category => category.items.map(item => item.name)).sort()

    expect(functionItems).toEqual(appItems)
  })
})
