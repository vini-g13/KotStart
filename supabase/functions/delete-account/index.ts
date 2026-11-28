// AVG art. 17: a landlord deletes their own account. Removes every file under the owner's folder in
// each private bucket, then the auth user; all public tables cascade on auth.users (verified 2026-11-28).
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { jsonResponse, preflight, readJson } from '../_shared/http.ts'

const BUCKETS = ['student-photos', 'inspection-photos', 'contract-signatures']
const CONFIRM_WORD = 'VERWIJDER'

async function listAll(admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const paths: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset })
    if (error) throw error
    for (const entry of data ?? []) {
      const path = `${prefix}/${entry.name}`
      // Folders have no id in the Storage list API.
      if (entry.id) paths.push(path)
      else paths.push(...(await listAll(admin, bucket, path)))
    }
    if (!data || data.length < 1000) return paths
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req)
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Methode niet toegestaan.' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !anonKey || !serviceKey) throw new Error('Env niet geconfigureerd')

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) return jsonResponse(req, { error: 'Je bent niet aangemeld.' }, 401)

    const body = await readJson(req, 1024) as { confirm?: unknown } | undefined
    if (body?.confirm !== CONFIRM_WORD) {
      return jsonResponse(req, { error: `Typ ${CONFIRM_WORD} om te bevestigen.` }, 400)
    }

    const admin = createClient(supabaseUrl, serviceKey)
    for (const bucket of BUCKETS) {
      const paths = await listAll(admin, bucket, user.id)
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100))
        if (error) throw error
      }
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id)
    if (deleteError) throw deleteError

    return jsonResponse(req, { deleted: true })
  } catch (error) {
    console.error('delete-account', error instanceof Error ? error.message : error)
    return jsonResponse(req, { error: 'Account verwijderen is mislukt. Probeer het later opnieuw of mail ons.' }, 500)
  }
})
