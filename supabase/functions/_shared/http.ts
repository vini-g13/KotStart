// ALLOWED_ORIGIN: comma-separated list of app origins, e.g. "https://app.kotstart.be,http://localhost:5173".
// Unset means no browser origin is allowed (fail closed).
const ALLOWED = (Deno.env.get('ALLOWED_ORIGIN') ?? '').split(',').map(origin => origin.trim()).filter(Boolean)

export function allowedOrigin(req: Request): string | null {
  const origin = req.headers.get('Origin') ?? ''
  return ALLOWED.includes(origin) ? origin : null
}

/** App origin for links in e-mails: the caller's origin when allowed, else the first configured one. */
export function appOrigin(req: Request): string | null {
  return allowedOrigin(req) ?? ALLOWED[0] ?? null
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = allowedOrigin(req)
  return {
    ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(req) })
}

export function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  })
}

/** Reads a JSON body with a hard size limit. Returns undefined when too large or not JSON. */
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  if (Number(req.headers.get('Content-Length') ?? 0) > maxBytes) return undefined
  const text = await req.text()
  if (text.length > maxBytes) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
