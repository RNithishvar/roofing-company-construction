import {
  DirectionalLight, HemisphereLight, MathUtils, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { damp } from './util.js'

const FOV = 24

/** Renderer, light and camera for one canvas. Draws only while it is on screen and something has changed. */
export class Stage {
  constructor(canvas, { shadow = 11, preserve = false } = {}) {
    this.canvas = canvas
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: preserve }))
    r.toneMapping = NeutralToneMapping
    r.toneMappingExposure = 0.84
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    r.localClippingEnabled = true
    this.scene = new Scene()
    const pm = new PMREMGenerator(r)
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.42
    pm.dispose()
    this.scene.add(new HemisphereLight('#f5f3ff', '#c9b88f', 0.95))
    const sun = new DirectionalLight('#fff0dd', 2.7)
    sun.position.set(9, 15, 11)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(2048)
    Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 45 })
    sun.shadow.normalBias = 0.035
    sun.shadow.bias = -0.0004
    sun.shadow.radius = 3
    this.scene.add(sun)

    this.camera = new PerspectiveCamera(FOV, 1, 1, 200)
    this.view = { az: 0.62, el: 0.36, y: 3.1, x: 0, r: 5.4, h: 8.6 }
    this.goal = { ...this.view }
    this.focus = null // free area of the canvas, in CSS pixels
    this.focusGoal = null
    this.dirty = true
    this.visible = false
    this.onTick = null
    this.target = new Vector3()
    new ResizeObserver(() => this.resize()).observe(canvas)
    new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
      if (this.visible) this.start()
    }, { rootMargin: '80px' }).observe(canvas)
    this.resize()
  }

  resize() {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (!w || !h || (w === this.w && h === this.h)) return
    this.w = w
    this.h = h
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(w, h, false)
    this.onResize?.()
    this.place()
    this.render()
  }

  setFocus(rect, instant = false) {
    this.focusGoal = rect
    if (instant || !this.focus) this.focus = { ...rect }
    this.dirty = true
    this.start()
  }

  snap() {
    Object.assign(this.view, this.goal)
    if (this.focusGoal) this.focus = { ...this.focusGoal }
    this.dirty = true
  }

  place() {
    const f = this.focus ?? { x: 0, y: 0, w: this.w, h: this.h }
    const v = this.view
    // Scale so the subject (radius r, height h) fits the free area, then shift the frame to centre it there.
    const ppu = Math.min(f.w / (2 * v.r), f.h / v.h)
    const tan = Math.tan(MathUtils.degToRad(FOV / 2))
    const dist = this.h / (2 * tan * Math.max(1, ppu))
    this.target.set(v.x, v.y, 0)
    this.camera.position.set(
      v.x + dist * Math.cos(v.el) * Math.sin(v.az), v.y + dist * Math.sin(v.el), dist * Math.cos(v.el) * Math.cos(v.az),
    )
    this.camera.near = Math.max(1, dist - 30)
    this.camera.far = dist + 40
    this.camera.lookAt(this.target)
    this.camera.aspect = this.w / this.h
    this.camera.setViewOffset(this.w, this.h, this.w / 2 - (f.x + f.w / 2), this.h / 2 - (f.y + f.h / 2), this.w, this.h)
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }

  start() {
    if (this.raf || !this.visible) return
    this.last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.1, (now - this.last) / 1000)
      this.last = now
      const moving = this.#ease(dt)
      const busy = this.onTick?.(dt, now / 1000)
      if (moving || busy || this.dirty) {
        this.dirty = false
        this.place()
        this.render()
      }
      // Idle frames are cheap, and the loop stops altogether once the canvas leaves the screen.
      this.raf = this.visible && !document.hidden ? requestAnimationFrame(loop) : 0
    }
    this.raf = requestAnimationFrame(loop)
  }

  #ease(dt) {
    let moving = false
    const step = (from, to, rate) => {
      for (const k in to) {
        const d = to[k] - from[k]
        if (Math.abs(d) < 0.0006) from[k] = to[k]
        else {
          from[k] = damp(from[k], to[k], rate, dt)
          moving = true
        }
      }
    }
    step(this.view, this.goal, 4.2)
    if (this.focusGoal) step(this.focus, this.focusGoal, 6)
    return moving
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) window.dispatchEvent(new Event('stage:wake'))
})
