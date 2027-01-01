import {
  BoxGeometry, CylinderGeometry, Group, Matrix4, Mesh, Quaternion, Shape, ShapeGeometry, SphereGeometry, Vector3,
} from 'three'
import { Batch, disposeGroup, lerp, metreBox, rng } from './util.js'
import { HOUSE, COS, SheetCover, TileCover, TILE_BASE, UnderRoof, pop, roofPlan } from './roof.js'

const { depth: D, eaves: H, over } = HOUSE
const at = (x, y, z, ry = 0) => new Matrix4().makeRotationY(ry).setPosition(x, y, z)

export const widthFor = (size, { min, max }) => lerp(6.2, 10.4, (size - min) / (max - min))

/** A sash window on a wall. `face` maps local x/y/z to the wall, z pointing out. */
function windowOn(b, m, face, x, y, w, h, cols = 2, rows = 2) {
  const t = 0.085
  b.box(m.glass, w, h, 0.05, x, y, 0.02, face)
  b.box(m.trim, w + t * 2, t, 0.13, x, y + h / 2 + t / 2, 0.04, face)
  b.box(m.trim, w + t * 2, t, 0.13, x, y - h / 2 - t / 2, 0.04, face)
  for (const s of [-1, 1]) b.box(m.trim, t, h, 0.13, x + (s * (w + t)) / 2, y, 0.04, face)
  for (let i = 1; i < cols; i++) b.box(m.trim, 0.045, h, 0.05, x - w / 2 + (w * i) / cols, y, 0.045, face)
  for (let j = 1; j < rows; j++) b.box(m.trim, w, j * 2 === rows ? 0.07 : 0.04, 0.06, x, y - h / 2 + (h * j) / rows, 0.045, face)
  b.box(m.stone, w + 0.42, 0.1, 0.26, x, y - h / 2 - t - 0.05, 0.08, face)
  b.box(m.stone, w + 0.36, 0.17, 0.08, x, y + h / 2 + t + 0.085, 0.02, face)
}

function walls(b, m, shape, W) {
  const rect = (w) => {
    const s = new Shape()
    s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, H).lineTo(-w / 2, H).closePath()
    return new ShapeGeometry(s)
  }
  b.add(m.brick, rect(W), at(0, 0, D / 2)).add(m.brick, rect(W), at(0, 0, -D / 2, Math.PI))
  for (const s of [-1, 1]) {
    const g = new Shape()
    g.moveTo(-D / 2, 0).lineTo(D / 2, 0).lineTo(D / 2, H)
    if (shape === 'pitched') g.lineTo(0, H + (D / 2) * Math.tan(HOUSE.pitch))
    g.lineTo(-D / 2, H).closePath()
    b.add(m.brick, new ShapeGeometry(g), at((s * W) / 2, 0, 0, (s * Math.PI) / 2))
  }
  b.box(m.stone, W + 0.12, 0.26, D + 0.12, 0, 0.13, 0)
}

function facade(b, m, shape, W) {
  const front = at(0, 0, D / 2)
  const bays = W < 8 ? [W * 0.31] : [W * 0.19, W * 0.385]
  const ww = W < 8 ? 1.3 : 1.12
  for (const bx of bays)
    for (const s of [-1, 1]) {
      windowOn(b, m, front, s * bx, 1.45, ww, 1.35)
      windowOn(b, m, front, s * bx, 3.42, ww, 1.0)
    }
  windowOn(b, m, front, 0, 3.42, 0.8, 1.0, 2, 2)

  const back = at(0, 0, -D / 2, Math.PI)
  for (const s of [-1, 1]) {
    windowOn(b, m, back, s * W * 0.3, 1.45, 1.3, 1.35)
    windowOn(b, m, back, s * W * 0.3, 3.42, 1.1, 1.0)
  }

  // Front door with its step, fanlight and a small lead-topped canopy
  b.box(m.door, 0.98, 1.95, 0.08, 0, 1.2, 0.05, front)
  for (const [px, py, ph] of [[-0.22, 0.78, 0.62], [0.22, 0.78, 0.62], [-0.22, 1.62, 0.72], [0.22, 1.62, 0.72]])
    b.box(m.door, 0.3, ph, 0.04, px, py, 0.1, front)
  b.box(m.brass, 0.06, 0.06, 0.06, 0.38, 1.18, 0.13, front).box(m.brass, 0.24, 0.05, 0.03, 0, 1.18, 0.1, front)
  b.box(m.glass, 0.98, 0.26, 0.05, 0, 2.33, 0.03, front)
  b.box(m.trim, 1.18, 0.09, 0.14, 0, 2.5, 0.05, front).box(m.trim, 1.0, 0.06, 0.1, 0, 2.18, 0.05, front)
  for (const s of [-1, 1]) {
    b.box(m.trim, 0.1, 2.3, 0.14, s * 0.54, 1.35, 0.05, front)
    b.box(m.trim, 0.08, 0.34, 0.5, s * 0.62, 2.48, 0.25, front)
  }
  b.box(m.trim, 1.6, 0.1, 0.78, 0, 2.69, 0.36, front).box(m.lead, 1.66, 0.05, 0.84, 0, 2.76, 0.37, front)
  b.box(m.stone, 1.5, 0.2, 0.7, 0, 0.1, 0.36, front)

  for (const s of [-1, 1]) {
    const side = at((s * W) / 2, 0, 0, (s * Math.PI) / 2)
    for (const z of [-1.25, 1.25]) windowOn(b, m, side, z, 1.45, 0.95, 1.35)
    windowOn(b, m, side, 0, 3.55, 1.05, 1.05)
    if (shape === 'pitched') {
      b.box(m.trim, 0.5, 0.62, 0.08, 0, 5.55, 0.02, side)
      for (let i = 0; i < 4; i++) b.box(m.frame, 0.38, 0.07, 0.05, 0, 5.35 + i * 0.135, 0.05, side)
    }
  }
}

function roofEdges(b, m, shape, W, plan) {
  if (shape === 'flat') {
    b.box(m.trim, W + 2 * over, 0.32, D + 2 * over, 0, H + 0.16, 0)
    b.box(m.frame, W + 2 * over + 0.05, 0.07, D + 2 * over + 0.05, 0, H + 0.31, 0)
    return
  }
  const yE = plan.slopes[0].origin.y
  const hx = shape === 'pitched' ? W / 2 + HOUSE.verge : W / 2 + over
  for (const s of [-1, 1]) {
    b.box(m.trim, 2 * hx, 0.24, 0.05, 0, yE - 0.06, s * (D / 2 + over - 0.03))
    b.box(m.soffit, 2 * hx, 0.04, over, 0, yE - 0.16, s * (D / 2 + over / 2))
    if (shape === 'hipped') {
      b.box(m.trim, 0.05, 0.24, D + 2 * over, s * (hx - 0.03), yE - 0.06, 0)
      b.box(m.soffit, over, 0.04, D + 2 * over, s * (W / 2 + over / 2), yE - 0.16, 0)
    }
  }
  if (shape === 'pitched')
    for (const slope of plan.slopes)
      for (const s of [-1, 1]) {
        const e = HOUSE.verge + W / 2
        const a = (e - 0.07) / e
        b.add(m.trim, slope.slab(-0.03, slope.length + 0.02, -0.2, TILE_BASE + 0.01, s < 0 ? -1 : a, s < 0 ? -a : 1))
      }
}

function garden(b, m, rx, rz, W, full) {
  const r = rng(5)
  b.add(m.lawnEdge, new CylinderGeometry(1, 0.985, 0.26, 96).scale(rx, 1, rz), at(0, -0.15, 0))
  const top = new CylinderGeometry(0.992, 0.992, 0.03, 96)
  const uv = top.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * rx, uv.getY(i) * 2 * rz)
  b.add(m.lawn, top.scale(rx, 1, rz), at(0, -0.015, 0))

  // Path from the door to the edge of the lawn
  const n = Math.max(2, Math.floor((rz - D / 2 - 0.7) / 0.72))
  for (let i = 0; i < n; i++) b.box(m.path, 1.25, 0.07, 0.62, 0, 0.02, D / 2 + 1.1 + i * 0.72)

  const ball = (mat, x, y, z, s, sy = 1) => b.add(mat, new SphereGeometry(1, 14, 10).scale(s, s * sy, s), at(x, y, z))
  for (const s of [-1, 1]) {
    const len = W / 2 - 1.1
    const count = Math.round(len / 0.42)
    for (let i = 0; i < count; i++)
      ball(i % 2 ? m.hedge : m.hedgeDark, s * (1.15 + ((i + 0.5) * len) / count), 0.3, D / 2 + 0.55, 0.33 + r() * 0.05, 1.05)
  }
  if (full) {
    // One small tree, back left, to give the roof some scale
    const tx = -W / 2 - 1.1
    const tz = -D / 2 + 0.2
    b.add(m.bark, new CylinderGeometry(0.09, 0.14, 1.8, 8), at(tx, 0.9, tz))
    for (const [x, y, z, s] of [[0, 2.5, 0, 0.85], [0.45, 2.1, 0.3, 0.55], [-0.45, 2.15, 0.1, 0.6], [0.1, 3.1, -0.1, 0.55]])
      ball(y > 2.4 ? m.hedge : m.hedgeDark, tx + x, y, tz + z, s)
  }
}

function chimneyStack(m, base, top, fixed) {
  const g = new Group()
  const b = new Batch()
  const h = top - base
  b.box(fixed ? m.brick : m.brickOld, 0.95, h, 0.8, 0, base + h / 2, 0)
  if (fixed) {
    b.box(m.brick, 1.07, 0.16, 0.92, 0, top - 0.3, 0).box(m.brick, 1.17, 0.14, 1.02, 0, top - 0.06, 0)
    b.box(m.stone, 1.24, 0.1, 1.09, 0, top + 0.06, 0)
    for (const x of [-0.25, 0.25]) {
      b.add(m.pot, new CylinderGeometry(0.13, 0.17, 0.5, 16), at(x, top + 0.34, 0))
      b.add(m.pot, new CylinderGeometry(0.17, 0.17, 0.08, 16), at(x, top + 0.57, 0))
    }
  } else {
    b.box(m.capOld, 1.1, 0.1, 0.95, 0, top + 0.03, 0)
    b.add(m.potOld, new CylinderGeometry(0.12, 0.15, 0.45, 12).rotateZ(0.13), at(0.1, top + 0.28, 0))
  }
  return b.into(g)
}

function gutterRun(m, half, y, z) {
  const g = new Group()
  const b = new Batch()
  for (const s of [-1, 1]) {
    b.add(m.gutter, new CylinderGeometry(0.115, 0.115, 2 * half, 12, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(0), at(0, y, s * z))
    const x = half - 0.35
    b.add(m.gutter, new CylinderGeometry(0.055, 0.055, 0.5, 10).rotateX(s * 0.72), at(x, y - 0.25, s * (z - 0.19)))
    b.add(m.gutter, new CylinderGeometry(0.055, 0.055, y - 0.5, 10), at(x, (y - 0.5) / 2 + 0.12, s * (D / 2 + 0.1)))
  }
  return b.into(g)
}

function skylight(m) {
  const g = new Group()
  const b = new Batch()
  const w = 0.72
  const l = 1.1
  b.box(m.frame, w, 0.16, 0.07, 0, 0.08, l / 2).box(m.frame, w, 0.16, 0.07, 0, 0.08, -l / 2)
  for (const s of [-1, 1]) b.box(m.frame, 0.07, 0.16, l + 0.07, (s * (w - 0.07)) / 2, 0.08, 0)
  b.box(m.skyGlass, w - 0.1, 0.1, l, 0, 0.07, 0)
  return b.into(g)
}

/** The whole house for one shape and width, with parts that can be animated separately. */
export class House {
  constructor(m, { shape, W, cover, lawn, tree = true }) {
    Object.assign(this, { m, shape, W, cover })
    this.group = new Group()
    const flat = shape === 'flat'
    this.plan = flat ? null : roofPlan(shape, W)
    const b = new Batch()
    walls(b, m, shape, W)
    facade(b, m, shape, W)
    roofEdges(b, m, shape, W, this.plan)
    garden(b, m, lawn?.[0] ?? W / 2 + 2.1, lawn?.[1] ?? D / 2 + 2.5, W, tree)
    b.into(this.group)

    if (!flat) this.under = new UnderRoof(this.plan, m)
    if (this.under) this.group.add(this.under.group)
    if (cover) this.setCover(cover)

    // Chimney: old top and new top share the same spot
    const cx = shape === 'hipped' ? -Math.min(W * 0.26, this.plan.ridgeHalf + 0.15) : -W * 0.27
    const cz = flat ? -0.9 : 0
    const top = flat ? H + 1.45 : this.plan.peak + 1.05
    const base = flat ? H : H + 0.6
    this.chimneyOld = chimneyStack(m, base, top - 0.1, false)
    this.chimneyNew = chimneyStack(m, base, top, true)
    for (const c of [this.chimneyOld, this.chimneyNew]) c.position.set(cx, 0, cz)
    this.chimneyAt = new Vector3(cx, top, cz)

    // Two skylights on the front slope
    this.skylights = new Group()
    const sx = shape === 'hipped' ? Math.min(W * 0.16, 1.1) : W * 0.17
    for (const s of [-1, 1]) {
      const k = skylight(m)
      if (flat) k.position.set(W * 0.17 + s * 0.5, H + 0.38, 0.5)
      else {
        const slope = this.plan.slopes[0]
        slope.at(sx + s * 0.44, slope.length * 0.52, TILE_BASE + 0.05, k.position)
        k.quaternion.setFromRotationMatrix(slope.basis)
      }
      k.userData.home = k.position.clone()
      this.skylights.add(k)
    }
    const half = W / 2 + (shape === 'pitched' ? HOUSE.verge : over)
    const gy = flat ? H + 0.24 : this.plan.slopes[0].origin.y + 0.05
    this.gutters = gutterRun(m, half, gy, D / 2 + over + 0.1)
    this.group.add(this.chimneyOld, this.chimneyNew, this.skylights, this.gutters)
    this.setExtra('skylights', 0)
    this.setExtra('chimney', 0)
    this.setExtra('gutters', 0)
  }

  makeCover(cover, opts) {
    return this.shape === 'flat' ? new SheetCover(this.W, cover) : new TileCover(this.plan, cover, opts)
  }
  setCover(cover) {
    if (this.tiles) disposeGroup(this.tiles.group)
    this.cover = cover
    this.tiles = this.makeCover(cover)
    this.group.add(this.tiles.group)
    return this.tiles
  }

  /** k runs 0 to 1: absent to fully fitted. */
  setExtra(id, k) {
    if (id === 'skylights') {
      this.skylights.visible = k > 0
      this.skylights.children.forEach((s, i) => {
        const e = pop(Math.min(1, Math.max(0, k * 1.35 - i * 0.35)))
        s.scale.setScalar(Math.max(0.001, Math.min(1, e)))
        s.position.copy(s.userData.home)
        s.position.y += (1 - e) * 1.6
      })
    } else if (id === 'chimney') {
      this.chimneyOld.visible = k < 0.5
      this.chimneyOld.position.y = k < 0.5 ? k * 1.2 : 0
      this.chimneyOld.scale.setScalar(k < 0.5 ? 1 - k * 0.6 : 1)
      this.chimneyNew.visible = k >= 0.5
      this.chimneyNew.position.y = (1 - pop((k - 0.5) * 2)) * 0.9
    } else {
      this.gutters.visible = k > 0
      this.gutters.scale.x = Math.max(0.001, k)
      this.gutters.position.x = (-(1 - k) * this.W) / 2
    }
  }
  dispose() {
    disposeGroup(this.group)
  }
}
export { BoxGeometry, Mesh, Quaternion, metreBox, COS }
