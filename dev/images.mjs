// Renders the example-roof pictures, still, share card and touch icon from our own 3D model. Needs `npm run dev -- --port 5199`.
import { writeFile } from 'node:fs/promises'
import { open } from './shoot.mjs'
const base = 'http://localhost:5199'
const { browser, page, errors } = await open({ viewport: { width: 1200, height: 630 } })
await page.goto(base + '/dev/preview.html')
await page.waitForFunction('window.ready')
const shots = await page.evaluate(async () => {
  const cfg = (await import('/site.config.js')).default
  const { widthFor } = await import('/src/scene/house.js')
  const out = {}
  const grab = (w, h, o, view, type, q, bg, small) => {
    const [, s] = window.shot(o, w / 2, h / 2, view)
    s.renderer.setPixelRatio(2)
    s.renderer.setSize(w / 2, h / 2, false)
    s.place(); s.render()
    const draw = (W, H) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
      if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H) }
      x.drawImage(s.canvas, 0, 0, W, H)
      return c.toDataURL(type, q)
    }
    const r = [draw(w, h), small && draw(small, (small * h) / w)]
    s.renderer.dispose(); s.canvas.remove()
    return r
  }
  const views = [{ az: 0.5, el: 0.5, r: 5.5, h: 8.4, y: 4.7, x: 0.1 }, { az: 0.75, el: 0.62, r: 5.6, h: 8.4, y: 3.3 }, { az: 0.85, el: 0.32, r: 5.6, h: 8.2, y: 5.1 }]
  cfg.examples.forEach((x, i) => {
    const [a, b] = grab(1280, i ? 800 : 960, { shape: x.shape, W: widthFor(x.size, cfg.pricing.size), cover: x.cover, extras: x.extras }, views[i], 'image/webp', 0.82, '#e8e7ec', 640)
    out[`img/${x.id}.webp`] = a; out[`img/${x.id}-small.webp`] = b
  })
  out['img/still.webp'] = grab(1280, 960, { shape: 'pitched', W: 7.4, cover: 'slate' }, { r: 5.6, h: 9.3, y: 3.4 }, 'image/webp', 0.82)[0]
  out.share = grab(1240, 1260, { shape: 'pitched', W: 7.6, cover: 'slate', extras: ['skylights', 'chimney'] }, { r: 5.7, h: 9.8, y: 3.7 }, 'image/png')[0]
  return out
})
const { share, ...files } = shots
for (const [f, d] of Object.entries(files)) await writeFile('public/' + f, Buffer.from(d.split(',')[1], 'base64'))
await page.goto(base + '/404.html')
await page.evaluate(async (src) => {
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:#e8e7ec;display:flex;align-items:center"><div style="padding-left:70px;width:600px"><p style="font:500 30px Geist;display:flex;gap:14px;align-items:center;margin:0 0 40px"><img src="/favicon.svg" width="52">Overlap Roofing</p><p style="font:500 78px/1.04 Geist;letter-spacing:-.045em;margin:0;text-wrap:balance">Try on a new roof. <span style="color:#6a7080">See what it costs.</span></p></div><img src="${src}" style="position:absolute;right:-10px;top:0;height:630px"></div>`
  await document.fonts.ready
  await Promise.all([...document.images].map((i) => i.decode()))
}, share)
await page.screenshot({ path: 'public/img/share.jpg', type: 'jpeg', quality: 84 })
await page.setViewportSize({ width: 180, height: 180 })
await page.evaluate(async () => { document.body.innerHTML = '<img src="/favicon.svg" style="position:fixed;inset:0;width:180px;height:180px;background:#213f6b">'; await document.images[0].decode() })
await page.screenshot({ path: 'public/apple-touch-icon.png' })
console.log(errors)
await browser.close()
