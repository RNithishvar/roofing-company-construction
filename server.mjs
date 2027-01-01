// Serves the built site and stores enquiries. Run `npm run build` first, then `npm start`.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { handleEnquiry } from './build/enquiries.js'

const root = resolve(import.meta.dirname, 'dist')
const port = Number(process.env.PORT) || 4173
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml' }
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

createServer(async (req, res) => {
  for (const k in SECURITY) res.setHeader(k, SECURITY[k])
  const path = req.url.split('?')[0]
  if (req.method === 'POST' && path === '/') return handleEnquiry(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  try {
    let file = normalize(join(root, decodeURIComponent(path)))
    if (file !== root && !file.startsWith(root + sep)) throw new Error('outside root')
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch {
    const page = await readFile(join(root, '404.html')).catch(() => 'Not found')
    res.writeHead(404, { 'Content-Type': TYPES['.html'] }).end(page)
  }
}).listen(port, () => console.log(`Open http://localhost:${port}`))
