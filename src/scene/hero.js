import { Stage } from './stage.js'
import { House, widthFor } from './house.js'
import { easeInOut, easeOut, span } from './util.js'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Where the camera sits for each question: shape, size, covering, extras, send
const VIEWS = [
  { az: 0.62, el: 0.36 }, { az: 0.34, el: 0.3 }, { az: 0.5, el: 0.52 }, { az: 0.36, el: 0.46 }, { az: 0.72, el: 0.36 },
]

/** The house at the top of the page. Mirrors the price card's choices. */
export class HeroScene {
  constructor(canvas, materials, sizes) {
    this.stage = new Stage(canvas)
    this.materials = materials
    this.sizes = sizes
    this.extras = { skylights: 0, chimney: 0, gutters: 0 }
    this.tweens = new Map()
    this.stage.onTick = (dt) => this.#tick(dt)
    this.#drag(canvas)
  }

  #tween(key, dur, fn, delay = 0) {
    if (reduced()) return fn(1)
    fn(0)
    this.tweens.set(key, { t: -delay, dur, fn })
    this.stage.start()
  }
  #tick(dt) {
    for (const [key, tw] of this.tweens) {
      tw.t += dt
      const k = span(tw.t, 0, tw.dur)
      if (tw.t >= 0) tw.fn(k)
      if (k >= 1) this.tweens.delete(key)
    }
    return this.tweens.size > 0
  }

  build(state, animate) {
    const W = Math.round(widthFor(state.size, this.sizes) * 12) / 12
    const key = `${state.shape}|${W}`
    if (this.key === key) return false
    this.key = key
    this.tweens.delete('lay')
    this.old?.()
    this.house?.dispose()
    this.house = new House(this.materials, { shape: state.shape, W, cover: state.cover })
    for (const id in this.extras) this.house.setExtra(id, this.extras[id])
    this.stage.scene.add(this.house.group)
    const low = state.shape === 'flat'
    Object.assign(this.stage.goal, { r: W / 2 + 2.05, h: low ? 9.9 : 11.7, y: low ? 2.4 : 3.3 })
    if (animate) this.#tween('lay', state.shape === 'flat' ? 1.5 : 2, (k) => this.house.tiles.lay(k))
    this.stage.dirty = true
    return true
  }

  setCover(cover) {
    if (this.house.cover === cover) return
    this.tweens.delete('lay')
    this.old?.()
    const prev = this.house.tiles
    this.house.tiles = null
    const next = this.house.setCover(cover)
    if (reduced()) return this.#drop(prev)
    next.lay(0)
    this.old = () => {
      this.tweens.delete('lift')
      this.#drop(prev)
      this.old = null
    }
    this.#tween('lift', 0.75, (k) => {
      prev.lift(k)
      if (k >= 1) this.old?.()
    })
    this.#tween('lay', 1.7, (k) => next.lay(k), 0.55)
  }
  #drop(cover) {
    cover.group.removeFromParent()
    cover.group.traverse((o) => o.geometry?.dispose())
    this.stage.dirty = true
  }

  setExtras(list) {
    for (const id in this.extras) {
      const on = list.includes(id) ? 1 : 0
      const from = this.extras[id]
      if (from === on && !this.tweens.has(id)) continue
      if (this.extras[id] === on) continue
      this.extras[id] = on
      this.#tween(id, id === 'gutters' ? 0.8 : 0.75, (k) => {
        const e = id === 'gutters' ? easeInOut(k) : on ? k : easeOut(k)
        this.house.setExtra(id, on ? e : 1 - e)
      })
      if (reduced()) this.stage.dirty = true
    }
  }

  look(step) {
    Object.assign(this.stage.goal, VIEWS[step])
    this.stage.start()
    if (reduced()) this.stage.snap()
  }

  #drag(el) {
    let last = null
    el.addEventListener('pointerdown', (e) => {
      last = e.clientX
      el.setPointerCapture(e.pointerId)
    })
    el.addEventListener('pointermove', (e) => {
      if (last === null) return
      const d = (e.clientX - last) * 0.0075
      last = e.clientX
      this.stage.goal.az -= d
      this.stage.view.az -= d * 0.6
      this.stage.dirty = true
      if (Math.abs(d) > 0.004) el.dispatchEvent(new CustomEvent('turned'))
    })
    const end = () => (last = null)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }
}
