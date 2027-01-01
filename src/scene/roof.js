import {
  BoxGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, Plane, Quaternion, Shape, Vector3,
} from 'three'
import { COVERS } from './materials.js'
import { clamp01, easeBack, easeOut, lerp, rng, solid, span } from './util.js'

export const HOUSE = { depth: 5.4, eaves: 4.5, pitch: (43 * Math.PI) / 180, over: 0.35, verge: 0.28 }
const SIN = Math.sin(HOUSE.pitch)
const COS = Math.cos(HOUSE.pitch)
const TAN = Math.tan(HOUSE.pitch)
const DECK = 0.07 // thickness of the boards, measured square to the slope
const TILE_BASE = 0.15 // where tiles sit, above membrane and battens

const v3 = (x, y, z) => new Vector3(x, y, z)

/** One sloping face: origin at the middle of the eaves, u along the eaves, v up the slope, n outwards. */
class Slope {
  constructor(origin, u, v, length, halfWidth, clip) {
    Object.assign(this, { origin, u, v, length, halfWidth, clip })
    this.n = new Vector3().crossVectors(u, v)
  }
  at(u, v, n = 0, out = new Vector3()) {
    return out.copy(this.origin).addScaledVector(this.u, u).addScaledVector(this.v, v).addScaledVector(this.n, n)
  }
  /** Rotation that lays an object flat on the slope: x along eaves, y outwards, z down the slope. */
  get basis() {
    return new Matrix4().makeBasis(this.u, this.n, this.v.clone().negate())
  }
  slab(v0, v1, n0, n1, from = -1, to = 1) {
    const c = []
    for (const n of [n0, n1]) {
      c.push(this.at(from * this.halfWidth(v0), v0, n), this.at(to * this.halfWidth(v0), v0, n))
      c.push(this.at(to * this.halfWidth(v1), v1, n), this.at(from * this.halfWidth(v1), v1, n))
    }
    return solid(c)
  }
}

/** Geometry of the roof planes for a given shape and house width. */
export function roofPlan(shape, W) {
  const { depth: D, eaves: H, over, verge } = HOUSE
  const y = H - over * TAN
  const length = (D / 2 + over) / COS
  const peak = H + (D / 2) * TAN
  const s = (x, z, ux, uz, hw, clip) => {
    const u = v3(ux, 0, uz)
    const inward = v3(-Math.sign(x) * (x ? 1 : 0), 0, -Math.sign(z) * (z ? 1 : 0))
    return new Slope(v3(x, y, z), u, inward.multiplyScalar(COS).setY(SIN), length, hw, clip)
  }
  const zo = D / 2 + over
  if (shape === 'pitched') {
    const hw = () => W / 2 + verge
    const r = W / 2 + verge
    return {
      slopes: [s(0, zo, 1, 0, hw), s(0, -zo, -1, 0, hw)],
      ridges: [[v3(-r, peak, 0), v3(r, peak, 0)]],
      peak, ridgeHalf: W / 2,
    }
  }
  const xo = W / 2 + over
  const k = (W - D) / 2
  const q = Math.SQRT1_2
  const cut = (x, z, c) => new Plane(v3(x * q, 0, z * q), c * q)
  const front = (v) => Math.max(0.02, xo - v * COS)
  const side = (v) => Math.max(0.02, zo - v * COS)
  const r = Math.max(0.05, k)
  return {
    slopes: [
      s(0, zo, 1, 0, front, [cut(-1, 1, k), cut(1, 1, k)]),
      s(0, -zo, -1, 0, front, [cut(-1, -1, k), cut(1, -1, k)]),
      s(xo, 0, 0, -1, side, [cut(1, -1, -k), cut(1, 1, -k)]),
      s(-xo, 0, 0, 1, side, [cut(-1, -1, -k), cut(-1, 1, -k)]),
    ],
    ridges: [
      [v3(-r, peak, 0), v3(r, peak, 0)],
      [v3(xo, y, zo), v3(r, peak, 0)], [v3(-xo, y, zo), v3(-r, peak, 0)],
      [v3(xo, y, -zo), v3(r, peak, 0)], [v3(-xo, y, -zo), v3(-r, peak, 0)],
    ],
    peak, ridgeHalf: k,
  }
}

/** Tile with x across, y outwards, z from 0 (lower edge) to -1 (top edge). Width and length are unit sized. */
function tileGeometry({ profile, th, w }) {
  if (profile === 'flat') return new BoxGeometry(0.965, th, 1).translate(0, th / 2, -0.5)
  const top = []
  const N = 10
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const wave = profile === 'wave' ? Math.sin(t * Math.PI * 2) * 0.032 + 0.032 : Math.max(0, Math.sin((t - 0.68) * Math.PI * 3.1)) * 0.045 * (t > 0.68 ? 1 : 0)
    top.push([(t - 0.5) * (profile === 'wave' ? 1.03 : 0.985), wave + th])
  }
  const shape = new Shape()
  shape.moveTo(top[0][0], top[0][1])
  top.slice(1).forEach(([x, y]) => shape.lineTo(x, y))
  top.reverse().forEach(([x, y]) => shape.lineTo(x, y - th))
  void w
  return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -1)
}

const ONE = v3(1, 1, 1)
const _m = new Matrix4()
const _p = v3()
const _s = v3()
const _q = new Quaternion()
const _e = new Euler()

/** A full covering of tiles plus its ridge. Every tile can be laid, lifted or thrown in the skip. */
export class TileCover {
  constructor(plan, cover, { seed = 1, slipped = false } = {}) {
    const spec = COVERS[cover]
    const r = rng(seed)
    this.group = new Group()
    this.tiles = []
    this.meshes = []
    const geo = tileGeometry(spec)
    const palette = spec.colors.map((c) => new Color(c))
    const tint = new Color()
    const length = plan.slopes[0].length
    const rows = Math.round(length / spec.show)
    const show = length / rows

    for (const slope of plan.slopes) {
      const mat = new MeshStandardMaterial({ color: '#fff', roughness: spec.rough, clippingPlanes: slope.clip ?? null, clipShadows: !!slope.clip })
      const list = []
      const tilt = -Math.asin(Math.min(0.5, (spec.th * 1.15) / show))
      const basis = new Quaternion().setFromRotationMatrix(slope.basis)
      const quat = basis.clone().multiply(new Quaternion().setFromEuler(new Euler(tilt, 0, 0)))
      for (let j = 0; j < rows; j++) {
        const v = j * show - (j === 0 ? 0.06 : 0)
        const hw = slope.halfWidth(Math.max(0, j * show))
        const cols = slope.clip ? 0 : Math.round((2 * hw) / spec.w)
        const w = slope.clip ? spec.w : (2 * hw) / cols
        const shift = spec.stagger && j % 2 ? 0.5 : 0
        const first = slope.clip ? -Math.ceil(hw / w) - 1 : 0
        const last = slope.clip ? Math.ceil(hw / w) + 1 : cols - (shift ? 0 : 1)
        for (let i = first; i <= last; i++) {
          let u = slope.clip ? (i + shift) * w : -hw + (i + 0.5 - shift) * w
          let sx = w
          if (!slope.clip && shift && (i === 0 || i === last)) {
            sx = w / 2
            u = i === 0 ? -hw + w / 4 : hw - w / 4
          }
          const len = Math.min(spec.len, length - v + 0.02)
          const t = {
            pos: slope.at(u, v, TILE_BASE + spec.th * 1.1),
            quat: quat.clone(), scale: v3(sx, 1, len), n: slope.n, down: slope.v,
            f: j / rows, x: u / (hw || 1), r: r(), r2: r(), r3: r(), front: slope === plan.slopes[0],
          }
          if (slipped) {
            t.quat.multiply(_q.setFromEuler(_e.set((r() - 0.5) * 0.05, (r() - 0.5) * 0.05, 0)))
            if (r() < 0.05 && j > 1) {
              t.pos.addScaledVector(slope.v, -0.1 - r() * 0.14).addScaledVector(slope.n, 0.03)
              t.quat.multiply(_q.setFromEuler(_e.set(0, (r() - 0.5) * 0.5, 0)))
            }
          }
          tint.copy(palette[(r() * palette.length) | 0]).offsetHSL((r() - 0.5) * 0.012, 0, (r() - 0.5) * 0.045)
          t.color = tint.clone()
          list.push(t)
        }
      }
      this.#mesh(geo, mat, list)
    }
    this.#ridge(plan, spec, r)
    this.lay(1)
  }

  #mesh(geo, mat, list) {
    const mesh = new InstancedMesh(geo, mat, list.length)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    list.forEach((t, i) => {
      t.mesh = mesh
      t.i = i
      mesh.setColorAt(i, t.color)
      this.tiles.push(t)
    })
    this.meshes.push(mesh)
    this.group.add(mesh)
  }

  #ridge(plan, spec, r) {
    const list = []
    const color = new Color(spec.ridge)
    plan.ridges.forEach(([a, b], k) => {
      const dir = b.clone().sub(a)
      const L = dir.length()
      if (L < 0.15) return
      dir.normalize()
      const n = Math.max(1, Math.round(L / 0.45))
      const quat = new Quaternion().setFromUnitVectors(v3(0, 1, 0), dir)
      const lift = k === 0 ? 0.19 : 0.17
      for (let i = 0; i < n; i++) {
        list.push({
          pos: a.clone().addScaledVector(dir, ((i + 0.5) * L) / n).add(v3(0, lift, 0)),
          quat: quat.clone(), scale: v3(1, (L / n) * 0.97, 1), n: v3(0, 1, 0), down: v3(0, 1, 0),
          f: k === 0 ? 1.02 : 0.1 + (0.9 * i) / n, x: 0, r: r(), r2: r(), r3: r(), front: true,
          color: color.clone().offsetHSL(0, 0, (r() - 0.5) * 0.05),
        })
      }
    })
    this.#mesh(new CylinderGeometry(0.135, 0.15, 1, 10), new MeshStandardMaterial({ color: '#fff', roughness: 0.85 }), list)
  }

  #write(fn) {
    for (const t of this.tiles) {
      _p.copy(t.pos)
      _q.copy(t.quat)
      _s.copy(t.scale)
      const k = fn(t)
      if (k <= 0) _s.setScalar(0)
      else if (k < 1) _s.multiplyScalar(k)
      t.mesh.setMatrixAt(t.i, _m.compose(_p, _q, _s))
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true
  }

  /** Laid from the gutter up. 0 is bare battens, 1 is finished. */
  lay(p) {
    if (this.state === `l${p}`) return
    this.state = `l${p}`
    this.#write((t) => {
      const k = span(p, t.f * 0.8 + t.r * 0.045 + (t.x + 1) * 0.02, t.f * 0.8 + t.r * 0.045 + (t.x + 1) * 0.02 + 0.13)
      if (k <= 0) return 0
      if (k < 1) {
        const e = 1 - easeOut(k)
        _p.addScaledVector(t.n, e * (0.9 + t.r2 * 0.9))
        _p.y += e * 0.7
        _q.multiply(_rot.setFromEuler(_e.set(e * (t.r2 - 0.5) * 2, e * (t.r3 - 0.5) * 2, 0)))
      }
      return Math.min(1, k * 3)
    })
    this.group.visible = p > 0
  }

  /** Lifted off from the ridge down, out and away. 0 is untouched, 1 is gone. */
  lift(p) {
    this.state = `u${p}`
    this.#write((t) => {
      const a = (1 - Math.min(1, t.f)) * 0.6 + t.r * 0.08
      const k = span(p, a, a + 0.3)
      if (k >= 1) return 0
      _p.addScaledVector(t.n, k * (1 + t.r2))
      _p.y += k * 0.5
      _q.multiply(_rot.setFromEuler(_e.set(k * (t.r2 - 0.5) * 3, k * (t.r3 - 0.5) * 3, 0)))
      return 1 - k * k
    })
    this.group.visible = p < 1
  }

  /** Thrown in an arc to `target`, ridge first. */
  toss(p, target) {
    if (this.state === `t${p}`) return
    this.state = `t${p}`
    this.#write((t) => {
      const a = (1 - Math.min(1, t.f)) * 0.74 + t.r * 0.07
      const k = span(p, a, a + 0.19)
      if (k >= 1) return 0
      if (k > 0) {
        const e = k * k * (3 - 2 * k)
        _p.x = lerp(t.pos.x, target.x + (t.r2 - 0.5) * 1.3, e)
        _p.z = lerp(t.pos.z, target.z + (t.r3 - 0.5) * 0.7, e)
        _p.y = lerp(t.pos.y, target.y, k * k) + Math.sin(k * Math.PI) * (1.1 + t.r * 1.1)
        _q.multiply(_rot.setFromEuler(_e.set(k * 7 * (t.r2 - 0.5), k * 5 * (t.r3 - 0.5), k * 6 * (t.r - 0.5))))
      }
      return 1
    })
    this.group.visible = p < 1
  }
}
const _rot = new Quaternion()

/** Boards, breathable membrane and battens: everything under the tiles. */
export class UnderRoof {
  constructor(plan, mats, rowsFor = 'slate') {
    this.group = new Group()
    this.courses = []
    this.plan = plan
    const spec = COVERS[rowsFor]
    for (const slope of plan.slopes) {
      const deck = new Mesh(slope.slab(0, slope.length, 0, DECK), mats.planks)
      deck.castShadow = deck.receiveShadow = true
      this.group.add(deck)
      const N = 4
      for (let i = 0; i < N; i++) {
        const v0 = (i / N) * slope.length
        const v1 = ((i + 1) / N) * slope.length
        const mesh = new Mesh(slope.slab(v0, v1, DECK, DECK + 0.014 + i * 0.002), mats.membrane)
        mesh.receiveShadow = true
        // Scale along the eaves from one end, so each course unrolls across the roof.
        const pivot = new Group()
        const axis = Math.abs(slope.u.x) > 0.5 ? 'x' : 'z'
        const start = slope.at(-slope.halfWidth(v0), v0)[axis]
        mesh.geometry.translate(axis === 'x' ? -start : 0, 0, axis === 'z' ? -start : 0)
        pivot.position[axis] = start
        pivot.add(mesh)
        const roll = new Mesh(new CylinderGeometry(0.13, 0.13, v1 - v0, 14), mats.membrane)
        roll.quaternion.setFromUnitVectors(v3(0, 1, 0), slope.v)
        roll.castShadow = true
        this.group.add(pivot, roll)
        this.courses.push({ slope, i, N, pivot, axis, roll, v0, v1 })
      }
    }
    const rows = Math.round(plan.slopes[0].length / spec.show)
    const show = plan.slopes[0].length / rows
    this.battens = []
    plan.slopes.forEach((slope) => {
      const quat = new Quaternion().setFromRotationMatrix(slope.basis)
      for (let j = 0; j <= rows; j++) {
        const v = Math.min(j * show + 0.06, slope.length - 0.04)
        const hw = slope.halfWidth(v)
        if (hw > 0.1) this.battens.push({ slope, v, hw, quat, f: j / rows })
      }
    })
    this.battenMesh = new InstancedMesh(new BoxGeometry(1, 0.045, 0.06), mats.batten, this.battens.length)
    this.battenMesh.castShadow = this.battenMesh.receiveShadow = true
    this.battenMesh.frustumCulled = false
    this.group.add(this.battenMesh)
    this.membrane(1)
    this.batten(1)
  }
  membrane(p) {
    if (this.pm === p) return
    this.pm = p
    for (const c of this.courses) {
      const k = span(p, (c.i / c.N) * 0.8, (c.i / c.N) * 0.8 + 0.3)
      c.pivot.visible = k > 0
      c.pivot.scale[c.axis] = Math.max(0.001, k)
      c.roll.visible = k > 0 && k < 1
      if (c.roll.visible) {
        const size = 1.15 - k * 0.75
        c.roll.scale.set(size, 1, size)
        c.slope.at(-c.slope.halfWidth(c.v0) * (1 - 2 * k), (c.v0 + c.v1) / 2, DECK + 0.13 * size, c.roll.position)
      }
    }
  }
  batten(p) {
    if (this.pb === p) return
    this.pb = p
    this.battens.forEach((b, i) => {
      const k = easeOut(span(p, b.f * 0.8, b.f * 0.8 + 0.2))
      b.slope.at(-b.hw * (1 - k), b.v, DECK + 0.04, _p)
      _s.set(Math.max(0, 2 * b.hw * k - 0.04), k > 0 ? 1 : 0, k > 0 ? 1 : 0)
      this.battenMesh.setMatrixAt(i, _m.compose(_p, b.quat, _s))
    })
    this.battenMesh.instanceMatrix.needsUpdate = true
  }
}

/** Flat roof sheet that unrolls in one piece. Shares lay/lift with TileCover. */
export class SheetCover {
  constructor(W, cover) {
    const spec = COVERS[cover]
    this.w = W + 2 * HOUSE.over - 0.1
    const d = HOUSE.depth + 2 * HOUSE.over - 0.1
    this.y = HOUSE.eaves + 0.36
    this.group = new Group()
    const mat = new MeshStandardMaterial({ color: spec.color, roughness: spec.rough })
    this.sheet = new Mesh(new BoxGeometry(1, 0.05, d).translate(0.5, 0, 0), mat)
    this.sheet.position.set(-this.w / 2, this.y, 0)
    this.roll = new Mesh(new CylinderGeometry(0.28, 0.28, d, 24).rotateX(Math.PI / 2), mat)
    for (const m of [this.sheet, this.roll]) m.castShadow = m.receiveShadow = true
    this.group.add(this.sheet, this.roll)
    this.lay(1)
  }
  lay(p) {
    const k = clamp01(p)
    this.group.visible = k > 0
    this.sheet.scale.x = Math.max(0.001, k * this.w)
    this.roll.visible = k > 0 && k < 1
    const size = 1.1 - k * 0.7
    this.roll.scale.set(size, size, 1)
    this.roll.position.set(-this.w / 2 + k * this.w, this.y + 0.28 * size, 0)
    this.roll.rotation.z = -k * this.w * 2
  }
  lift(p) {
    this.lay(1 - p)
  }
}

export const pop = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : easeBack(k))
export { ONE, SIN, COS, TAN, TILE_BASE }
