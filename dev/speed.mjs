// Load and smoothness on a phone-sized screen, with the processor slowed 4x. Runs alone so nothing else skews it.
import { open } from './shoot.mjs'
const { browser, ctx, page } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const c = await ctx.newCDPSession(page)
await c.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await page.addInitScript(() => { window.lcp = 0; window.cls = 0; window.long = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.cls += e.value))).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }) })
const t = Date.now(); await page.goto('http://localhost:4173'); await page.waitForSelector('.hero.ready', { timeout: 20000 }); const ready = Date.now() - t
await page.waitForSelector('.days.ready', { timeout: 20000, state: 'attached' }); await page.waitForTimeout(500)
const lcp = await page.evaluate(() => window.lcp | 0)
await page.evaluate(() => (window.long.length = 0))
const fps = await page.evaluate(async () => { const s = document.querySelector('.days'); const h = s.offsetHeight - innerHeight; const f = []; let a = performance.now(); const t0 = a
  await new Promise((r) => { const go = (n) => { f.push(n - a); a = n; const k = (n - t0) / 6000; scrollTo(0, s.offsetTop + h * k); k < 1 ? requestAnimationFrame(go) : r() }; requestAnimationFrame(go) })
  f.sort((x, y) => x - y); return { median: f[f.length >> 1].toFixed(1), p95: f[(f.length * 0.95) | 0].toFixed(1), worst: f.at(-1).toFixed(0) } })
const gl = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL) })
console.log({ houseReadyMs: ready, lcpMs: lcp, scrollFrameMs: fps, gl, ...(await page.evaluate(() => ({ cls: +cls.toFixed(3), longTasksWhileScrolling: long }))) })
await browser.close()
