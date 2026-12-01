import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { jsonResponse, preflight, readJson } from '../_shared/http.ts'
import { escapeHtml, MAX_SUBMIT_BYTES, parseSubmission } from '../_shared/validation.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req)
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Methode niet toegestaan.' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const body = await readJson(req, MAX_SUBMIT_BYTES)
    if (body === undefined) return jsonResponse(req, { error: 'Je inzending is te groot. Gebruik minder of kleinere foto\'s.' }, 413)
    const submission = parseSubmission(body, supabaseUrl)
    if (typeof submission === 'string') return jsonResponse(req, { error: submission }, 400)

    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const { data: tokenRow, error: tokenError } = await supabase
      .from('inspection_tokens')
      .select('id, status, expires_at, owner_id, contract_id')
      .eq('token', submission.token)
      .maybeSingle()

    if (tokenError) throw tokenError
    if (!tokenRow) return jsonResponse(req, { error: 'Ongeldige link.' }, 404)
    if (tokenRow.status !== 'pending') return jsonResponse(req, { error: 'Deze plaatsbeschrijving is al ingevuld.' }, 410)
    if (new Date(tokenRow.expires_at) < new Date()) return jsonResponse(req, { error: 'Deze link is verlopen.' }, 410)

    // status filter makes the transition atomic: a second submit updates nothing and sends no second mail.
    const { data: updated, error: updateError } = await supabase
      .from('inspection_tokens')
      .update({
        student_items: submission.studentItems,
        student_photo_urls: submission.studentPhotoUrls,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      })
      .eq('id', tokenRow.id)
      .eq('status', 'pending')
      .select('id')

    if (updateError) throw updateError
    if (!updated || updated.length === 0) return jsonResponse(req, { error: 'Deze plaatsbeschrijving is al ingevuld.' }, 410)

    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (apiKey) {
      try {
        await notifyLandlord(supabase, apiKey, tokenRow.contract_id, tokenRow.owner_id)
      } catch (mailError) {
        // The submission is saved; a failed notification must not make the student resubmit.
        console.error('Melding aan verhuurder mislukt', mailError)
      }
    }

    return jsonResponse(req, { ok: true })
  } catch (err) {
    console.error('inspection-token-submit', err)
    return jsonResponse(req, { error: 'Indienen mislukt. Probeer het later opnieuw.' }, 500)
  }
})

async function notifyLandlord(supabase: ReturnType<typeof createClient>,apiKey: string, contractId: string, ownerId: string) {
  const { data: contract } = await supabase
    .from('contracts')
    .select('student_id, room_id')
    .eq('id', contractId)
    .single()
  if (!contract) return

  const [studentResult, roomResult, ownerResult] = await Promise.all([
    supabase.from('students').select('first_name, last_name').eq('id', contract.student_id).single(),
    supabase.from('rooms').select('room_number').eq('id', contract.room_id).single(),
    supabase.auth.admin.getUserById(ownerId),
  ])

  const studentName = studentResult.data ? `${studentResult.data.first_name} ${studentResult.data.last_name}` : 'Een student'
  const roomNumber = roomResult.data?.room_number ?? ''
  const landlordEmail = ownerResult.data?.user?.email
  if (!landlordEmail) return

  const fromAddress = Deno.env.get('RESEND_FROM_EMAIL') ?? 'noreply@kotstart.be'
  const fromName = Deno.env.get('RESEND_FROM_NAME') ?? 'KotStart'

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      from: `${fromName} <${fromAddress}>`,
      to: landlordEmail,
      subject: `Plaatsbeschrijving ingevuld: ${studentName}, kamer ${roomNumber}`.replace(/\p{Cc}/gu, ' '),
      html: `<p>Beste verhuurder,</p>
<p>${escapeHtml(studentName)} heeft de plaatsbeschrijving voor kamer ${escapeHtml(roomNumber)} ingevuld.</p>
<p>Log in op KotStart om ze te bekijken en goed te keuren.</p>
<p>Met vriendelijke groeten,<br>${escapeHtml(fromName)}</p>`,
    }),
  })
  if (!res.ok) { console.error('Resend fout', res.status); await res.body?.cancel() } // the body can echo the recipient address: status only
}
