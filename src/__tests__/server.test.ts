// @vitest-environment node
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

interface RawResponse {
  status: number
  headers: http.IncomingHttpHeaders
  body: string
}

let server: http.Server
let port = 0
let tmp = ''

// Raw request: no client-side normalisation of '..' (like curl --path-as-is).
function request(rawPath: string, method = 'GET'): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method }, res => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', chunk => { body += chunk })
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }))
    })
    req.on('error', reject)
    req.end()
  })
}

beforeAll(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kotstart-server-'))
  const dist = path.join(tmp, 'dist')
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>app</title>')
  fs.writeFileSync(path.join(dist, 'assets', 'app-123.js'), 'console.log(1)')
  fs.writeFileSync(path.join(dist, 'sw.js'), 'self')
  fs.writeFileSync(path.join(tmp, 'secret.txt'), 'GEHEIM')

  const serverUrl = pathToFileURL(path.resolve(__dirname, '../../server.js')).href
  const { createHandler } = await import(/* @vite-ignore */ serverUrl)
  server = http.createServer(createHandler(dist))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  port = (server.address() as { port: number }).port
})

afterAll(() => {
  server?.close()
  fs.rmSync(tmp, { recursive: true, force: true })
})

describe('server.js', () => {
  it.each([
    '/../secret.txt',
    '/%2e%2e/secret.txt',
    '/..%2fsecret.txt',
    '/..%5csecret.txt',
    '/assets/..%2f..%2fsecret.txt',
  ])('lekt geen bestanden buiten dist via %s', async rawPath => {
    const res = await request(rawPath)
    expect(res.body).not.toContain('GEHEIM')
    expect([400, 404]).toContain(res.status)
  })

  it('weigert null bytes en kapotte encoding', async () => {
    expect((await request('/index.html%00.js')).status).toBe(400)
    expect((await request('/%E0%A4%A')).status).toBe(400)
  })

  it('serveert assets met querystring en lange cache', async () => {
    const res = await request('/assets/app-123.js?v=1')
    expect(res.status).toBe(200)
    expect(res.body).toBe('console.log(1)')
    expect(res.headers['content-type']).toContain('text/javascript')
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable')
  })

  it('geeft 404 voor een ontbrekende asset in plaats van index.html', async () => {
    const res = await request('/assets/bestaat-niet.js')
    expect(res.status).toBe(404)
    expect(res.body).not.toContain('<title>app')
  })

  it('valt terug op index.html voor SPA-routes, zonder cache', async () => {
    const res = await request('/inspection/student/abc')
    expect(res.status).toBe(200)
    expect(res.body).toContain('<title>app')
    expect(res.headers['cache-control']).toBe('no-cache')
    expect((await request('/sw.js')).headers['cache-control']).toBe('no-cache')
  })

  it('zet security headers op elke response', async () => {
    for (const p of ['/', '/assets/bestaat-niet.js']) {
      const { headers } = await request(p)
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
      expect(headers['content-security-policy']).toContain("script-src 'self'")
      expect(headers['content-security-policy']).toContain('https://accounts.google.com/gsi/client')
      expect(headers['content-security-policy']).toContain('supabase.co')
      expect(headers['strict-transport-security']).toContain('max-age=')
      expect(headers['x-content-type-options']).toBe('nosniff')
      expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
      expect(headers['permissions-policy']).toContain('camera=(self)')
      expect(headers['x-frame-options']).toBe('DENY')
      expect(headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups')
    }
  })

  it('staat alleen GET en HEAD toe', async () => {
    const res = await request('/', 'POST')
    expect(res.status).toBe(405)
    expect(res.headers.allow).toBe('GET, HEAD')
    const head = await request('/', 'HEAD')
    expect(head.status).toBe(200)
    expect(head.body).toBe('')
  })

  it('heeft een /healthz', async () => {
    const res = await request('/healthz')
    expect(res.status).toBe(200)
    expect(res.body).toBe('ok')
  })

  it('/healthz faalt als de build geen index.html heeft, zodat Railway de oude deploy laat draaien', async () => {
    const serverUrl = pathToFileURL(path.resolve(__dirname, '../../server.js')).href
    const { createHandler } = await import(/* @vite-ignore */ serverUrl)
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'kotstart-empty-'))
    const res = await new Promise<{ status: number }>(resolve => {
      const req = { method: 'GET', url: '/healthz' } as http.IncomingMessage
      const out = { writeHead: (status: number) => resolve({ status }), end: () => {} } as unknown as http.ServerResponse
      createHandler(empty)(req, out)
    })
    fs.rmSync(empty, { recursive: true, force: true })
    expect(res.status).toBe(503)
  })
})
