// Receives the enquiry form for local use and for Node hosting. Saves one JSON line per enquiry, outside the web root.
import { appendFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const FIELDS = { name: 80, phone: 24, town: 80, shape: 20, size: 4, cover: 20, estimate: 60, link: 300 }
const LIMIT = { count: 5, windowMs: 10 * 60_000 }
const hits = new Map()

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max)

function limited(ip, now = Date.now()) {
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.at > LIMIT.windowMs) hits.delete(k)
  const h = hits.get(ip)
  if (!h || now - h.at > LIMIT.windowMs) return hits.set(ip, { at: now, n: 1 }), false
  return ++h.n > LIMIT.count
}

const body = (req) =>
  new Promise((ok, fail) => {
    let s = ''
    req.setEncoding('utf8')
    req.on('data', (c) => {
      s += c
      if (s.length > 10_000) fail(Object.assign(new Error('Too large'), { status: 413 }))
    })
    req.on('end', () => ok(s))
    req.on('error', fail)
  })

export async function handleEnquiry(req, res, dir = resolve('enquiries')) {
  const reply = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  try {
    if (!/^application\/x-www-form-urlencoded/.test(req.headers['content-type'] ?? '')) return reply(415, { ok: false })
    const site = req.headers['sec-fetch-site']
    if (site && site !== 'same-origin') return reply(403, { ok: false })
    const form = new URLSearchParams(await body(req))
    if (form.get('company')) return reply(200, { ok: true }) // honeypot: let bots think it worked
    const row = Object.fromEntries(Object.entries(FIELDS).map(([k, max]) => [k, clean(form.get(k), max)]))
    row.extras = form.getAll('extras').map((x) => clean(x, 20)).slice(0, 5)
    if (row.name.length < 2 || row.town.length < 2 || !/^[+()\d\s-]{9,20}$/.test(row.phone)) return reply(422, { ok: false })
    if (limited(req.socket.remoteAddress)) return reply(429, { ok: false })
    await mkdir(dir, { recursive: true })
    await appendFile(resolve(dir, 'enquiries.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n')
    reply(200, { ok: true })
  } catch (e) {
    if (!e.status) console.error('Enquiry failed:', e.message)
    reply(e.status ?? 500, { ok: false })
  }
}
