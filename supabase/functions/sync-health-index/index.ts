// Monthly pg_cron job (migration 20261129100000) fetches the Statbel gezondheidsindex into health_index.
// Deployed with --no-verify-jwt: access is the shared secret below, not the public anon key.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { parseHealthIndexCsv } from '../_shared/healthIndex.ts'

const STATBEL_CSV_URL =
  'https://bestat.statbel.fgov.be/bestat/api/views/d9a303dc-d393-4686-8fe2-234e03a857b8/result/CSV'

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

serve(async (req) => {
  const secret = Deno.env.get('SYNC_HEALTH_INDEX_SECRET')
  // Fail closed: without a configured secret nobody can overwrite the index.
  if (!secret || req.headers.get('x-sync-secret') !== secret) return json({ error: 'Geen toegang' }, 401)

  try {
    const response = await fetch(STATBEL_CSV_URL)
    if (!response.ok) return json({ error: 'Statbel CSV fetch failed', status: response.status }, 502)

    const rows = parseHealthIndexCsv(await response.text())
    if (rows.length === 0) return json({ error: 'No valid rows parsed from CSV' }, 422)

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { error } = await supabase.from('health_index').upsert(rows, { onConflict: 'year,month' })
    if (error) throw error

    return json({ synced: rows.length }, 200)
  } catch (err) {
    console.error('sync-health-index', err)
    return json({ error: 'Synchronisatie mislukt' }, 500)
  }
})
