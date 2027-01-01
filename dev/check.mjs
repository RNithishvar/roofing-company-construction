// Full check of the production build. Run `npm run build`, `npm start`, then `node dev/check.mjs <folder for screenshots>`.
import { readFileSync } from 'node:fs'
import { open } from './shoot.mjs'
const out = process.argv[2], B = 'http://localhost:4173'
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const DESK = { viewport: { width: 1440, height: 900 } }
const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const only = process.argv[3]?.split(',')
const ok = (name, pass, more = '') => console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} ${more}`)
const ready = (p) => p.waitForSelector('.hero.ready')

const sections = async (name, opts) => {
  const { browser, page, errors } = await open(opts)
  await page.goto(B); await ready(page)
  for (const s of ['.services', '.examples', '.questions', '.leak']) {
    await page.evaluate((q) => document.querySelector(q).scrollIntoView(), s)
    await page.waitForTimeout(250)
    await page.evaluate(() => Promise.all([...document.querySelectorAll('.examples img')].map((i) => Promise.race([((i.loading = 'eager'), i.decode().catch(() => {})), new Promise((r) => setTimeout(r, 3000))]))).then(() => 1))
    await page.locator(s).screenshot({ path: `${out}/${name}${s}.png` })
  }
  ok(`${name} console clean`, !errors.length, errors.join(' | '))
  await browser.close()
}
const form = async () => {
  const { browser, page, errors } = await open(PHONE)
  await page.goto(B); await ready(page)
  await page.tap('.choice:has([value=hipped])'); await page.tap('#next')
  await page.locator('#size').evaluate((e) => { e.value = 120; e.dispatchEvent(new Event('input', { bubbles: true })) })
  await page.tap('#next'); await page.tap('.choice:has([value=concrete])'); await page.tap('#next'); await page.tap('.choice:has([value=chimney])'); await page.tap('#next')
  await page.tap('#send')
  ok('empty form blocked', (await page.locator('[aria-invalid=true]').count()) === 3)
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/form-error.png` })
  await page.fill('#f-name', 'Test Person'); await page.fill('#f-town', 'LN11'); await page.fill('#f-phone', '01632 960 000')
  await page.route(B + '/', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()))
  await page.tap('#send'); await page.waitForFunction(() => document.querySelector('#form-status').textContent)
  ok('failed send is explained, details kept', (await page.inputValue('#f-name')) === 'Test Person', await page.textContent('#form-status'))
  await page.unroute(B + '/')
  await page.tap('#send'); await page.waitForSelector('#sent:not([hidden])'); await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/form-sent.png` })
  const row = JSON.parse(readFileSync('enquiries/enquiries.jsonl', 'utf8').trim().split('\n').pop())
  ok('enquiry stored', row.shape === 'hipped' && row.size === '120' && row.cover === 'concrete' && row.extras[0] === 'chimney' && !!row.estimate, JSON.stringify(row))
  const p2 = await page.context().newPage(); await p2.goto(row.link); await p2.waitForSelector('.hero.ready')
  ok('shared link restores roof', await p2.evaluate(() => { const f = document.querySelector('#quote').elements; return f.shape.value === 'hipped' && f.size.value === '120' && f.cover.value === 'concrete' }))
  const real = errors.filter((e) => !/ERR_FAILED/.test(e)); ok('form console clean', !real.length, real.join(' | '))
  await browser.close()
}
const api = async () => {
  const post = (b, h = {}) => fetch(B + '/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...h }, body: b }).then((r) => r.status)
  ok('bad data refused', (await post('name=a')) === 422); ok('wrong type refused', (await post('{}', { 'Content-Type': 'application/json' })) === 415)
  ok('cross-site refused', (await post('name=ab&town=ab&phone=0123456789', { 'Sec-Fetch-Site': 'cross-site' })) === 403)
  ok('oversize refused', [413, 0].includes(await post('name=' + 'x'.repeat(20000)).catch(() => 0)))
  ok('path traversal refused', (await fetch(B + '/..%2f..%2fpackage.json')).status === 404); ok('enquiries not public', (await fetch(B + '/enquiries/enquiries.jsonl')).status === 404)
  ok('404 page', (await fetch(B + '/nope')).status === 404)
}
const widths = async () => {
  const { browser, page } = await open(DESK)
  const bad = []
  for (const path of ['/', '/privacy.html', '/terms.html', '/404.html']) for (const w of [320, 360, 430, 768, 960, 1024, 1280, 1920]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto(B + path)
    const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (o > 0) bad.push(`${path}@${w}:+${o}`)
  }
  ok('no sideways scroll, 320 to 1920', !bad.length, bad.join(' ')); await browser.close()
}
const a11y = async () => {
  const { browser, page } = await open({ ...DESK, bypassCSP: true })
  for (const path of ['/', '/privacy.html', '/404.html']) {
    await page.goto(B + path); await page.waitForTimeout(600); await page.addScriptTag({ content: axe })
    const settled = () => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))).then(() => 1))
    for (let step = 0; step < (path === '/' ? 5 : 1); step++) {
      await settled()
      const v = await page.evaluate(async () => (await axe.run()).violations.map((x) => `${x.id}(${x.impact}): ${x.nodes.map((n) => n.target + ' ' + (n.any[0]?.message ?? '')).slice(0, 3).join('; ')}`))
      ok(`axe ${path} step ${step}`, !v.length, '\n      ' + v.join('\n      '))
      if (path === '/') { await page.click('#next').catch(() => {}); await page.waitForTimeout(500) }
      if (step === 3) break
    }
  }
  await browser.close()
}
const misc = async () => {
  const { browser, page, errors } = await open(PHONE)
  await page.goto(B); await ready(page)
  await page.tap('.menu-button'); await page.waitForTimeout(350); ok('menu opens', await page.isVisible('#menu')); await page.screenshot({ path: `${out}/menu.png` })
  await page.keyboard.press('Escape'); ok('Escape closes menu', !(await page.isVisible('#menu')))
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter((a) => !document.querySelector(a.getAttribute('href'))).map((a) => a.href)); ok('in-page links resolve', !links.length, links)
  await page.locator('.examples a').nth(1).click(); await page.waitForTimeout(1500)
  ok('example loads into calculator', await page.evaluate(() => document.querySelector('#quote').elements.cover.value === 'rubber'), page.url()); await page.screenshot({ path: `${out}/flat.png` })
  const small = await page.evaluate(() => [...document.querySelectorAll('button,a,input:not([type=hidden])')].filter((e) => e.offsetParent && !e.closest('.trap') && !e.closest('p, dd')).map((e) => [e.textContent.trim().slice(0, 20), e.getBoundingClientRect()]).filter(([, r]) => r.height && r.height < 24).map(([t, r]) => t + ' ' + (r.height | 0))); ok('tap targets 24px or more', !small.length, small.join(', '))
  ok('misc console clean', !errors.length, errors.join(' | ')); await browser.close()
  const r = await open({ ...PHONE, reducedMotion: 'reduce' }); await r.page.goto(B); await ready(r.page); ok('reduced motion loads', !r.errors.length, r.errors.join()); await r.browser.close()
}
const suites = { api, form, widths, a11y, misc, phone: () => sections('m', PHONE), desktop: () => sections('d', DESK) }
const cap = (n, f) => {
  const t0 = Date.now()
  const limit = new Promise((_, no) => setTimeout(() => no(new Error('stalled after 40s')), 40_000).unref())
  return Promise.race([f(), limit]).then(() => console.log(`      ${n} took ${((Date.now() - t0) / 1000).toFixed(1)}s`)).catch((e) => ok(n, false, e.message.split('\n')[0]))
}
const list = Object.entries(suites).filter(([n]) => !only || only.includes(n))
// Four browsers at once at most, so the graphics card is not swamped.
for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(([n, f]) => cap(n, f)))
process.exit()
