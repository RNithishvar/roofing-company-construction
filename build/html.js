// Fills {{placeholders}} in the HTML files from site.config.js, so the page is complete before any script runs.
import config from '../site.config.js'
import { coversFor, estimate, familyOf, money } from '../src/lib/pricing.js'

const { pricing } = config
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const attr = (o) => esc(JSON.stringify(o))
const cash = (n) => money(n, config)
const year = new Date().getFullYear()

const mark = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#213f6b"/><path d="M7 7.5h10.5v13H7z" fill="#8fa9cb"/><path d="M13 11.5h13v14H13z" fill="#213f6b"/><path d="M14.5 13H25v12H14.5z" fill="#fbf7f2"/></svg>`
const brand = `<a class="brand" href="/">${mark}<span>${esc(config.name)}</span></a>`
const phone = (cls, label = config.phone) => `<a class="${cls}" href="tel:${config.phoneHref}">${esc(label)}</a>`

const links = [['#services', 'Services and prices'], ['#days', 'Day by day'], ['#examples', 'Example roofs'], ['#questions', 'Questions']]
const navLinks = (base) => links.map(([h, t]) => `<li><a href="${base}${h}">${t}</a></li>`).join('')

const header = (base = '') => `
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  ${brand}
  <nav class="site-nav" aria-label="Main"><ul>${navLinks(base)}</ul></nav>
  <div class="header-actions">
    <a class="call" href="tel:${config.phoneHref}" aria-label="Call ${esc(config.phone)}"><span class="call-short">Call</span><span class="call-long">${esc(config.phone)}</span></a>
    <button class="menu-button" type="button" aria-expanded="false" aria-controls="menu"><span class="sr">Open menu</span><svg viewBox="0 0 20 20" aria-hidden="true"><path class="l1" d="M4 7.5h12"/><path class="l2" d="M4 12.5h12"/></svg></button>
  </div>
  <nav id="menu" class="site-nav menu" aria-label="Menu" hidden>
    <ul><li><a href="${base || '#top'}">Price a roof</a></li>${navLinks(base)}</ul>
    ${phone('menu-phone')}
    <p>${esc(config.hours)}</p>
  </nav>
</header>`

const footer = (base = '') => `
<footer class="site-footer">
  <div class="wrap">
    <div>${brand}<p>${esc(config.hours)}</p>${config.address ? `<p>${esc(config.address)}</p>` : ''}</div>
    <ul>${navLinks(base)}</ul>
    <ul>
      <li>${phone('')}</li>
      ${config.email ? `<li><a href="mailto:${esc(config.email)}">${esc(config.email)}</a></li>` : ''}
      ${config.social.map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a></li>`).join('')}
      <li><a href="/privacy.html">Privacy</a></li>
      <li><a href="/terms.html">Terms and estimates</a></li>
    </ul>
    <p class="small">© ${year} ${esc(config.legalName || config.name)}</p>
  </div>
</footer>`

const head = (title, description, path = '/') => {
  const abs = (p) => (config.url ? config.url + p : p)
  return `
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#e8e7ec">
${config.live ? '' : '<meta name="robots" content="noindex">'}
${config.url ? `<link rel="canonical" href="${abs(path)}">\n<meta property="og:url" content="${abs(path)}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(config.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${abs('/img/share.jpg')}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A brick house with a new slate roof, next to the words Try on a new roof">
<meta name="twitter:card" content="summary_large_image">`
}

const svg = (d) => `<svg viewBox="0 0 48 36" aria-hidden="true">${d}</svg>`
const SHAPES = {
  pitched: ['Pitched', svg('<path class="f" d="M15 6h19l8 12H23z"/><path d="M15 6h19l8 12H23zM15 6 7 18M9 15.500V31h14V18M23 31h16V18M29 31v-7h5v7"/>')],
  hipped: ['Hipped', svg('<path class="f" d="M19 7h10l12 13H7z"/><path d="M19 7h10l12 13H7zM10 20v11h28V20M21 31v-7h6v7"/>')],
  flat: ['Flat', svg('<path class="f" d="M7 11h34v5H7z"/><path d="M7 11h34v5H7zM10 16v15h28V16M21 31v-8h6v8"/>')],
}
const COVER_NAMES = { slate: 'Slate', clay: 'Clay tile', concrete: 'Concrete', rubber: 'Rubber', fibreglass: 'Fibreglass', felt: 'Felt' }
const EXTRAS = {
  skylights: ['Skylights', svg('<path class="f" d="M12 6h9l-3 24H8zM27 6h9l4 24H30z"/><path d="M12 6h9l-3 24H8zM27 6h9l4 24H30zM10 18h9.500M28.500 18H38"/>')],
  chimney: ['Chimney', svg('<path class="f" d="M17 13h14v14l-14 5z"/><path d="M15 9h18v4H15zM19 9V4h4v5M25 9V4h4v5M17 13v19M31 13v13M6 35l36-13M17 19h14M24 13v6M17 25h14M21 19v6M28 19v6"/>')],
  gutters: ['Gutters', svg('<path class="f" d="M6 9h30v3a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z"/><path d="M4 9h34M6 9v3a5 5 0 0 0 5 5h20a5 5 0 0 0 5-5V9M29 17v3l8 5v8"/>')],
}
const choice = (type, name, value, label, art, extra = '') =>
  `<label class="choice"${extra}><input type="${type}" name="${name}" value="${value}"><span class="face">${art}<span>${label}</span></span></label>`

const shapes = Object.entries(SHAPES).map(([id, [label, art]]) => choice('radio', 'shape', id, label, art)).join('')
const covers = Object.keys(pricing.covers).map((id) =>
  choice('radio', 'cover', id, COVER_NAMES[id], `<span class="swatch ${id}"></span>`, pricing.covers[id].for === 'flat' ? ' hidden' : '')).join('')
const extras = Object.entries(EXTRAS).map(([id, [label, art]]) => choice('checkbox', 'extras', id, label, art)).join('')

const least = (shape) => Math.min(...coversFor(shape, pricing).map((cover) => estimate({ shape, cover, size: pricing.size.min }, pricing).low))
const extraFrom = (id) => pricing.extras[id].fixed + pricing.extras[id].perM2 * pricing.size.min
const SERVICES = [
  ['New pitched roof', 'Old covering off, new membrane and battens, then slate or tile.', least('pitched'), true, { shape: 'pitched', step: 0 }, 'Price mine'],
  ['New flat roof', 'Rubber, fibreglass or felt, for a whole house or an extension.', least('flat'), true, { shape: 'flat', step: 2 }, 'Price mine'],
  ['Skylights', 'A pair of roof windows, fitted while the scaffold is already up.', extraFrom('skylights'), false, { extras: ['skylights'], step: 3 }, 'See them'],
  ['Chimney', 'Brickwork repointed, a new cap and two new pots.', extraFrom('chimney'), false, { extras: ['chimney'], step: 3 }, 'See it'],
  ['Gutters', 'New gutters and downpipes, front and back.', extraFrom('gutters'), true, { extras: ['gutters'], step: 3 }, 'See them'],
]
const services = SERVICES.map(([t, d, p, from, roof, cta]) => `
<li><h3>${t}</h3><p>${d}</p><p class="cost">${from ? '<span>from</span> ' : ''}${cash(p)}</p><a href="#top" data-roof="${attr(roof)}">${cta}<span class="sr">: ${t}</span></a></li>`).join('') + `
<li><h3>Slipped tiles</h3><p>A few tiles back where they belong, with photos of what we found.</p><p class="cost"><span>from</span> ${cash(pricing.slippedTiles)}</p>${phone('', 'Ring us')}</li>`

const last = config.stages.length - 1
const dayRange = estimate({ shape: 'pitched', size: pricing.size.start, cover: 'slate', extras: ['chimney', 'gutters'] }, pricing)
const stages = config.stages.map((s, i) => `<li${i ? '' : ' class="on"'}><h3>${esc(s.title)}</h3><p>${esc(s.text)}${i === last ? ` This one comes to ${cash(dayRange.low)} to ${cash(dayRange.high)}.` : ''}</p></li>`).join('')
const tabs = config.stages.map((s) => `<button type="button" aria-label="${s.tab === 'Done' ? 'Done: finished roof' : esc(s.title)}"><i></i><span>${esc(s.tab)}</span></button>`).join('')

const examples = config.examples.map((x, i) => {
  const { low, high } = estimate(x, pricing)
  const big = i === 0
  return `
<li><a href="#top" data-roof="${attr({ shape: x.shape, size: x.size, cover: x.cover, extras: x.extras, replace: true, step: familyOf(x.shape) === 'flat' ? 2 : 2 })}">
<img src="/img/${x.id}.webp" srcset="/img/${x.id}-small.webp 640w, /img/${x.id}.webp 1280w" sizes="${big ? '(min-width: 60rem) 56vw, 92vw' : '(min-width: 60rem) 32vw, 92vw'}" width="1280" height="${big ? 960 : 800}" loading="lazy" decoding="async" alt="3D model of a brick house: ${esc(x.title.toLowerCase())}">
<h3>${esc(x.title)}</h3><p class="cost">${cash(low)} – ${cash(high)}</p><p>${esc(x.note)}, ${x.size}&nbsp;m² house</p><span class="go">Start from this one</span></a></li>`
}).join('')

const reviews = config.reviews.length
  ? `<section class="reviews wrap" id="reviews"><h2>What customers say</h2><ul>${config.reviews.map((r) => `<li><blockquote>${esc(r.quote)}</blockquote><p>${r.url ? `<a href="${esc(r.url)}" rel="noopener">${esc(r.name)}</a>` : esc(r.name)}, ${esc(r.detail)}</p></li>`).join('')}</ul></section>`
  : ''

const faq = config.faq.map((f, i) => `<details name="faq"${i ? '' : ' open'}><summary>${esc(f.q)}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></summary><p>${esc(f.a)}</p></details>`).join('')

const jsonld = `<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'RoofingContractor', name: config.name, telephone: config.phoneHref, ...(config.url && { url: config.url }), ...(config.email && { email: config.email }), ...(config.address && { address: config.address }), ...(config.social.length && { sameAs: config.social.map((s) => s.url) }) },
    { '@type': 'FAQPage', mainEntity: config.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ],
}).replace(/</g, '\\u003c')}</script>`

const start = estimate({ shape: 'pitched', size: pricing.size.start, cover: 'slate' }, pricing)
const values = {
  'head:home': head(`New roof cost calculator | ${config.name}`, 'Pick a roof shape, size and covering, see it on a 3D house, and get a rough price range before you ring anyone.') + jsonld,
  'head:privacy': head(`Privacy | ${config.name}`, `What ${config.name} does with the details you send.`, '/privacy.html'),
  'head:terms': head(`Terms and estimates | ${config.name}`, 'How the rough prices on this site are worked out, and what they do and do not promise.', '/terms.html'),
  'head:404': head(`Page not found | ${config.name}`, 'That page is not here.', '/404.html').replace(/<link rel="canonical".*\n.*og:url.*/, '') + (config.live ? '<meta name="robots" content="noindex">' : ''),
  'header:home': header(), 'header:sub': header('/'), 'footer:home': footer(), 'footer:sub': footer('/'),
  shapes, covers, extras, services, stages, tabs, examples, reviews, faq,
  startPrice: `${cash(start.low)} – ${cash(start.high)}`,
  sizeMin: pricing.size.min, sizeMax: pricing.size.max, sizeStep: pricing.size.step, sizeStart: pricing.size.start,
  spread: `${pricing.spread * 100}%`,
  name: esc(config.name), legal: esc(config.legalName || config.name), phone: esc(config.phone), phoneHref: config.phoneHref, hours: esc(config.hours),
  contact: config.email ? `email <a href="mailto:${esc(config.email)}">${esc(config.email)}</a> or ring ${esc(config.phone)}` : `ring ${esc(config.phone)}`,
}

export function fill(html) {
  return html.replace(/\{\{([\w:]+)\}\}/g, (_, k) => {
    if (!(k in values)) throw new Error(`Unknown placeholder {{${k}}}`)
    return values[k]
  })
}
export const robots = () => (config.live && config.url ? `User-agent: *\nAllow: /\nSitemap: ${config.url}/sitemap.xml\n` : 'User-agent: *\nAllow: /\n')
export const sitemap = () => config.url && `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/privacy.html', '/terms.html'].map((p) => `<url><loc>${config.url}${p}</loc></url>`).join('')}</urlset>\n`
