import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { appOrigin, jsonResponse, preflight, readJson } from '../_shared/http.ts'
import { contractEmail, delegationEmail, matchRecipient, MAX_EMAIL_REQUEST_BYTES, parseEmailRequest, type RecipientCandidate } from '../_shared/validation.ts'

const RATE_LIMIT_PER_HOUR = Number(Deno.env.get('EMAIL_RATE_LIMIT_PER_HOUR') ?? 30)

serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req)
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Methode niet toegestaan.' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!supabaseUrl || !anonKey || !serviceKey || !apiKey) throw new Error('Env niet geconfigureerd')

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) return jsonResponse(req, { error: 'Je bent niet aangemeld.' }, 401)
    // Unconfirmed sign-ups cannot send mail from our domain (spam relay protection).
    if (!user.email_confirmed_at) return jsonResponse(req, { error: 'Bevestig eerst je e-mailadres via de link in je mailbox.' }, 403)

    const parsed = parseEmailRequest(await readJson(req, MAX_EMAIL_REQUEST_BYTES))
    if (typeof parsed === 'string') return jsonResponse(req, { error: parsed }, 400)

    const admin = createClient(supabaseUrl, serviceKey)

    // Simple per-user limit. shortcut: count-then-insert can race by a few mails, fine as abuse brake.
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { count, error: countError } = await admin
      .from('email_send_log')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', since)
    if (countError) throw countError
    if ((count ?? 0) >= RATE_LIMIT_PER_HOUR) {
      return jsonResponse(req, { error: 'Je hebt het maximum aantal e-mails per uur bereikt. Probeer het later opnieuw.' }, 429)
    }

    // Resolve the contract: directly, or through the inspection token for delegation mails.
    let contractId: string
    let token: { token: string; expires_at: string } | null = null
    if (parsed.kind === 'contract') {
      contractId = parsed.contractId
    } else {
      const { data, error } = await admin
        .from('inspection_tokens')
        .select('token, contract_id, owner_id, status, expires_at')
        .eq('token', parsed.token)
        .maybeSingle()
      if (error) throw error
      if (!data || data.owner_id !== user.id || data.status !== 'pending') {
        return jsonResponse(req, { error: 'Deze link is niet geldig.' }, 404)
      }
      contractId = data.contract_id
      token = data
    }

    const { data: contract, error: contractError } = await admin
      .from('contracts')
      .select('id, student_id, second_student_id, rooms!inner(room_number, properties!inner(name, owner_id))')
      .eq('id', contractId)
      .maybeSingle()
    if (contractError) throw contractError

    const room = contract?.rooms as unknown as { room_number: string; properties: { name: string; owner_id: string } } | undefined
    if (!contract || room?.properties.owner_id !== user.id) {
      return jsonResponse(req, { error: 'Contract niet gevonden.' }, 404)
    }

    const studentIds = [contract.student_id, contract.second_student_id].filter(Boolean)
    const { data: students, error: studentsError } = await admin
      .from('students')
      .select('first_name, last_name, email, guardian_name, guardian_email, owner_id')
      .in('id', studentIds)
    if (studentsError) throw studentsError

    const ownStudents = ((students ?? []) as Array<RecipientCandidate & { owner_id: string }>).filter(s => s.owner_id === user.id)
    const recipientName = matchRecipient(parsed.to, ownStudents)
    if (recipientName === null) {
      return jsonResponse(req, { error: 'Dit e-mailadres hoort niet bij dit contract.' }, 403)
    }

    const fromAddress = Deno.env.get('RESEND_FROM_EMAIL') ?? 'noreply@kotstart.be'
    const fromName = Deno.env.get('RESEND_FROM_NAME') ?? 'KotStart'

    let emailBody: Record<string, unknown>
    if (parsed.kind === 'contract') {
      const mail = contractEmail(recipientName, parsed.isConcept, fromName)
      emailBody = {
        subject: mail.subject,
        html: mail.html,
        attachments: [{ filename: mail.filename, content: parsed.pdfBase64 }],
      }
    } else {
      const origin = appOrigin(req)
      if (!origin || !token) throw new Error('ALLOWED_ORIGIN niet geconfigureerd')
      const mail = delegationEmail(recipientName, room.properties.name, room.room_number, `${origin}/inspection/student/${token.token}`, token.expires_at)
      emailBody = { subject: mail.subject, html: mail.html }
    }

    const { error: logError } = await admin.from('email_send_log').insert({ user_id: user.id, kind: parsed.kind })
    if (logError) throw logError
    // AVG data minimisation: the log only serves the hourly limit, so keep at most a day of it.
    await admin.from('email_send_log').delete().eq('user_id', user.id).lt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        from: `${fromName} <${fromAddress}>`,
        to: parsed.to,
        reply_to: user.email,
        ...emailBody,
      }),
    })

    if (!res.ok) {
      // The body can echo the recipient address: log the status only.
      console.error('Resend fout', res.status)
      await res.body?.cancel()
      return jsonResponse(req, { error: 'De e-mail kon niet verstuurd worden. Probeer het later opnieuw.' }, 502)
    }

    return jsonResponse(req, { ok: true })
  } catch (err) {
    console.error('send-contract-email', err)
    return jsonResponse(req, { error: 'Er ging iets mis bij het versturen.' }, 500)
  }
})
