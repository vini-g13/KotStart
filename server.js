import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function supabaseOrigins() {
  try {
    const { host } = new URL(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)
    return { https: `https://${host}`, wss: `wss://${host}` }
  } catch {
    return { https: 'https://*.supabase.co', wss: 'wss://*.supabase.co' }
  }
}

export function securityHeaders() {
  const sb = supabaseOrigins()
  // Google Identity Services (the Google sign-in button) per developers.google.com/identity/gsi/web/guides/get-google-api-clientid#content_security_policy
  const gsi = 'https://accounts.google.com/gsi/'
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${gsi}client`,
    `style-src 'self' 'unsafe-inline' ${gsi}style`,
    "font-src 'self'",
    `img-src 'self' data: blob: ${sb.https}`,
    `connect-src 'self' ${sb.https} ${sb.wss} ${gsi}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    `frame-src 'self' about: blob: ${gsi}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
  return {
    // CSP_REPORT_ONLY=true for a first rollout: the CSP is not yet checked in a real browser.
    [process.env.CSP_REPORT_ONLY === 'true' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy']: csp,
    'Strict-Transport-Security': 'max-age=15552000',
    'X-Content-Type-Options': 'nosniff',
    // Google's sign-in button checks the page origin; no-referrer would break it.
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=()',
    'X-Frame-Options': 'DENY',
    // The Google sign-in popup has to report back to this window.
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  }
}

export function createHandler(distDir = DIST) {
  const root = path.resolve(distDir)
  const headers = securityHeaders()

  function send(req, res, status, body, extra = {}) {
    res.writeHead(status, { ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra })
    res.end(req.method === 'HEAD' ? undefined : body)
  }

  function serveFile(req, res, filePath, size, cacheControl) {
    res.writeHead(200, {
      ...headers,
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': size,
      'Cache-Control': cacheControl,
    })
    if (req.method === 'HEAD') return res.end()
    const stream = fs.createReadStream(filePath)
    stream.on('error', err => {
      console.error('Leesfout', filePath, err.message)
      res.destroy()
    })
    stream.pipe(res)
  }

  function statFile(filePath) {
    try {
      const stat = fs.statSync(filePath)
      return stat.isFile() ? stat : null
    } catch {
      return null
    }
  }

  return function handler(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return send(req, res, 405, 'Method not allowed', { Allow: 'GET, HEAD' })
    }

    let pathname
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    } catch {
      return send(req, res, 400, 'Bad request')
    }
    if (pathname.includes('\0')) return send(req, res, 400, 'Bad request')
    // Railway only switches traffic to a new deploy once this answers 200, so a build without the app keeps the old one live.
    if (pathname === '/healthz') {
      return statFile(path.join(root, 'index.html')) ? send(req, res, 200, 'ok') : send(req, res, 503, 'index.html missing')
    }

    const filePath = path.resolve(root, '.' + pathname)
    if (filePath !== root && !filePath.startsWith(root + path.sep)) return send(req, res, 404, 'Not found')

    const stat = statFile(filePath)
    if (stat) {
      const immutable = pathname.startsWith('/assets/')
      return serveFile(req, res, filePath, stat.size, immutable ? 'public, max-age=31536000, immutable' : 'no-cache')
    }

    // Missing files (assets, icons, ...) get a real 404; only route-like paths fall back to the SPA.
    if (pathname.startsWith('/assets/') || path.extname(pathname)) return send(req, res, 404, 'Not found')

    const indexPath = path.join(root, 'index.html')
    const indexStat = statFile(indexPath)
    if (!indexStat) return send(req, res, 500, 'index.html ontbreekt')
    return serveFile(req, res, indexPath, indexStat.size, 'no-cache')
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const PORT = process.env.PORT || 3000
  const server = http.createServer(createHandler()).listen(PORT, '0.0.0.0', () => {
    console.log(`KotStart draait op poort ${PORT}`)
  })
  process.on('SIGTERM', () => server.close(() => process.exit(0)))
}
