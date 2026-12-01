import { describe, expect, it } from 'vitest'
import { createNonce } from '../lib/googleSignIn'

describe('createNonce', () => {
  it('geeft Google de SHA-256 van de nonce die Supabase krijgt', async () => {
    const { raw, hashed } = await createNonce()
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
    const expected = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
    expect(raw).toMatch(/^[0-9a-f]{64}$/)
    expect(hashed).toBe(expected)
    expect((await createNonce()).raw).not.toBe(raw)
  })
})
