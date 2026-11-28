// Pure helpers without Deno or network imports, so the frontend (data.ts) and vitest can use them too.

export const MAX_PHOTO_CHARS = 2_500_000 // ~1.8 MB image; resized client photos are far smaller
export const MAX_OVERVIEW_PHOTOS = 12
export const MAX_ITEMS = 200
export const MAX_SUBMIT_BYTES = 15_000_000
export const MAX_PDF_CHARS = 7_000_000 // ~5 MB PDF
export const MAX_EMAIL_REQUEST_BYTES = 7_500_000

const CONDITIONS = ['good', 'moderate', 'bad', 'unusable'] as const
const DATA_IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

/** Only base64 images or https URLs into our own Supabase storage. */
export function isSafePhotoUrl(url: unknown, supabaseUrl: string | undefined): url is string {
  if (typeof url !== 'string' || url.length > MAX_PHOTO_CHARS) return false
  if (DATA_IMAGE.test(url)) return true
  if (!supabaseUrl) return false
  try {
    const parsed = new URL(url)
    const own = new URL(supabaseUrl)
    return parsed.protocol === 'https:' && parsed.host === own.host && parsed.pathname.startsWith('/storage/v1/')
  } catch {
    return false
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/** For subject lines and display names: no control characters, bounded length. */
export function cleanText(value: unknown, max = 120): string {
  return typeof value === 'string' ? value.replace(/\p{Cc}/gu, ' ').trim().slice(0, max) : ''
}

export interface StudentItem {
  category: string
  itemName: string
  condition: (typeof CONDITIONS)[number]
  photoUrl?: string
}

export type Submission = { token: string; studentItems: StudentItem[]; studentPhotoUrls: string[] }

/** Validates the anonymous student submission. Returns a Dutch error message on failure. */
export function parseSubmission(body: unknown, supabaseUrl: string | undefined): Submission | string {
  if (!body || typeof body !== 'object') return 'Ongeldige gegevens.'
  const { token, studentItems, studentPhotoUrls } = body as Record<string, unknown>
  if (!isUuid(token)) return 'Ongeldige link.'
  if (!Array.isArray(studentItems) || studentItems.length === 0 || studentItems.length > MAX_ITEMS) return 'Ongeldige gegevens.'
  const photos = studentPhotoUrls ?? []
  if (!Array.isArray(photos) || photos.length > MAX_OVERVIEW_PHOTOS) return 'Te veel foto\'s.'
  if (!photos.every(url => isSafePhotoUrl(url, supabaseUrl))) return 'Een foto heeft een ongeldig formaat.'

  const items: StudentItem[] = []
  for (const raw of studentItems) {
    if (!raw || typeof raw !== 'object') return 'Ongeldige gegevens.'
    const { category, itemName, condition, photoUrl } = raw as Record<string, unknown>
    const cleanCategory = cleanText(category, 100)
    const cleanName = cleanText(itemName, 100)
    if (!cleanCategory || !cleanName) return 'Ongeldige gegevens.'
    if (!CONDITIONS.includes(condition as StudentItem['condition'])) return 'Ongeldige gegevens.'
    if (photoUrl != null && !isSafePhotoUrl(photoUrl, supabaseUrl)) return 'Een foto heeft een ongeldig formaat.'
    items.push({
      category: cleanCategory,
      itemName: cleanName,
      condition: condition as StudentItem['condition'],
      ...(photoUrl != null ? { photoUrl: photoUrl as string } : {}),
    })
  }
  return { token, studentItems: items, studentPhotoUrls: photos as string[] }
}

export type EmailRequest =
  | { kind: 'contract'; contractId: string; to: string; pdfBase64: string; isConcept: boolean }
  | { kind: 'inspection_delegation'; token: string; to: string }

export function parseEmailRequest(body: unknown): EmailRequest | string {
  if (!body || typeof body !== 'object') return 'Ongeldige gegevens.'
  const b = body as Record<string, unknown>
  const to = typeof b.to === 'string' ? b.to.trim().toLowerCase() : ''
  if (!to || to.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(to)) return 'Ongeldig e-mailadres.'

  if (b.kind === 'contract') {
    if (!isUuid(b.contractId)) return 'Contract ontbreekt.'
    const pdf = b.pdfBase64
    // JVBERi0 is base64 for "%PDF-"
    if (typeof pdf !== 'string' || !pdf.startsWith('JVBERi0') || pdf.length > MAX_PDF_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(pdf)) {
      return 'De PDF ontbreekt of is te groot.'
    }
    return { kind: 'contract', contractId: b.contractId, to, pdfBase64: pdf, isConcept: b.isConcept === true }
  }
  if (b.kind === 'inspection_delegation') {
    if (!isUuid(b.token)) return 'Ongeldige link.'
    return { kind: 'inspection_delegation', token: b.token, to }
  }
  return 'Onbekend type e-mail.'
}

export interface RecipientCandidate {
  first_name: string | null
  last_name: string | null
  email: string | null
  guardian_name: string | null
  guardian_email: string | null
}

/** The recipient must be a student or guardian on the contract. Returns their display name, or null. */
export function matchRecipient(to: string, students: RecipientCandidate[]): string | null {
  const target = to.trim().toLowerCase()
  for (const s of students) {
    if (s.email?.trim().toLowerCase() === target) return cleanText(`${s.first_name ?? ''} ${s.last_name ?? ''}`)
  }
  for (const s of students) {
    if (s.guardian_email?.trim().toLowerCase() === target) return cleanText(s.guardian_name) || 'ouder of voogd'
  }
  return null
}

export function contractEmail(name: string, isConcept: boolean, fromName: string) {
  const safe = cleanText(name, 80)
  return {
    subject: isConcept ? `Concept huurovereenkomst voor ${safe}` : `Huurovereenkomst voor ${safe}`,
    html: `<p>Beste ${escapeHtml(safe)},</p>
<p>${isConcept ? 'In bijlage vind je een concept van de huurovereenkomst als PDF.' : 'In bijlage vind je de ondertekende huurovereenkomst als PDF.'}</p>
<p>Met vriendelijke groeten,<br>${escapeHtml(fromName)}</p>`,
    filename: `${isConcept ? 'concept_huurovereenkomst' : 'huurovereenkomst'}_${safe.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_')}.pdf`,
  }
}

export function delegationEmail(name: string, propertyName: string, roomNumber: string, link: string, expiresAt: string) {
  const until = new Date(expiresAt).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })
  const place = `${cleanText(propertyName, 100)}, kamer ${cleanText(roomNumber, 20)}`
  return {
    subject: `Vul je plaatsbeschrijving in: ${place}`,
    html: `<p>Hallo ${escapeHtml(cleanText(name, 80))},</p>
<p>Je verhuurder vraagt je om de plaatsbeschrijving in te vullen voor ${escapeHtml(place)}.</p>
<p><a href="${escapeHtml(link)}">Plaatsbeschrijving invullen</a></p>
<p>Deze link is geldig tot ${escapeHtml(until)}.</p>
<p>Met vriendelijke groeten,<br>KotStart</p>`,
  }
}
