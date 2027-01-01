import {
  BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3,
} from 'three'
import { Batch, easeInOut, easeOut, lerp, rng, span } from './util.js'
import { HOUSE, pop } from './roof.js'

const { depth: D, over } = HOUSE
const UP = new Vector3(0, 1, 0)
const _m = new Matrix4()
const _p = new Vector3()
const _s = new Vector3()

/** Tube-and-board scaffold round the front and right-hand side. */
export class Scaffold {
  constructor(m, W) {
    this.group = new Group()
    this.lift = [1.95, 3.95]
    const tubes = []
    const boards = []
    const inner = D / 2 + over + 0.28
    const outer = inner + 1.15
    const xi = W / 2 + HOUSE.verge + 0.3
    const xo = xi + 1.15
    const top = this.lift[1] + 1.75
    const tube = (a, b, t) => tubes.push({ a, dir: b.clone().sub(a).normalize(), len: a.distanceTo(b), t })
    const v = (x, y, z) => new Vector3(x, y, z)
    this.walk = { z: (inner + outer) / 2, y: this.lift[1] + 0.06 }

    const left = -W / 2 - 0.55
    const xs = Array.from({ length: 5 }, (_, i) => lerp(left, xo, i / 4))
    const back = -D / 2 - 0.3
    const zs = Array.from({ length: 4 }, (_, i) => lerp(inner - 0.2, back, (i + 1) / 4))
    xs.forEach((x, i) => {
      tube(v(x, 0, inner), v(x, this.lift[1] + 0.25, inner), i * 0.05)
      tube(v(x, 0, outer), v(x, top, outer), i * 0.05)
      for (const y of this.lift) tube(v(x, y - 0.06, inner - 0.15), v(x, y - 0.06, outer + 0.15), 0.3 + y * 0.05 + i * 0.03)
    })
    zs.forEach((z, i) => {
      tube(v(xi, 0, z), v(xi, this.lift[1] + 0.25, z), 0.2 + i * 0.05)
      tube(v(xo, 0, z), v(xo, top, z), 0.2 + i * 0.05)
      for (const y of this.lift) tube(v(xi - 0.15, y - 0.06, z), v(xo + 0.15, y - 0.06, z), 0.35 + y * 0.05 + i * 0.03)
    })
    for (const y of this.lift) {
      const t = 0.36 + y * 0.06
      for (const z of [inner, outer]) tube(v(left - 0.2, y - 0.14, z), v(xo + 0.2, y - 0.14, z), t)
      for (const x of [xi, xo]) tube(v(x, y - 0.14, outer + 0.2), v(x, y - 0.14, back - 0.2), t + 0.05)
      for (const h of [0.55, 1.05]) {
        tube(v(left - 0.2, y + h, outer), v(xo + 0.2, y + h, outer), t + 0.18)
        tube(v(xo, y + h, outer + 0.2), v(xo, y + h, back - 0.2), t + 0.22)
      }
      for (let k = 0; k < 4; k++) {
        const o = (k + 0.5) * 0.27 + 0.03
        boards.push({ a: v(left - 0.1, y, inner + o), dir: v(1, 0, 0), len: xo - left + 0.15, t: t + 0.06 + k * 0.03 })
        boards.push({ a: v(xi + o, y + 0.01, inner), dir: v(0, 0, -1), len: inner - back + 0.1, t: t + 0.12 + k * 0.03 })
      }
    }
    tube(v(xs[0], 0.1, outer), v(xs[1], this.lift[0], outer), 0.5)
    tube(v(xs[3], this.lift[0], outer), v(xs[4], 0.1, outer), 0.55)
    // Ladder, leaning on the left-hand end
    for (const z of [-0.2, 0.2]) tube(v(left - 1.15, 0, inner + 0.6 + z), v(left - 0.15, this.lift[1] + 0.9, inner + 0.6 + z), 0.75)
    for (let i = 1; i < 15; i++) {
      const k = i / 15
      const x = lerp(left - 1.15, left - 0.15, k)
      tube(v(x, k * (this.lift[1] + 0.9), inner + 0.4), v(x, k * (this.lift[1] + 0.9), inner + 0.8), 0.8 + k * 0.08)
    }
    for (const t of tubes) t.q = new Quaternion().setFromUnitVectors(UP, t.dir)
    for (const b of boards) b.q = new Quaternion().setFromUnitVectors(UP, b.dir)
    const inst = (geo, mat, list) => {
      const mesh = new InstancedMesh(geo.translate(0, 0.5, 0), mat, list.length)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      this.group.add(mesh)
      return { mesh, list }
    }
    this.sets = [
      inst(new CylinderGeometry(0.036, 0.036, 1, 7), m.steel, tubes),
      // Board cross-section: local x is vertical for boards along x, so keep it thin both ways round
      inst(new BoxGeometry(0.05, 1, 0.255), m.board, boards.filter((b) => b.dir.x)),
      inst(new BoxGeometry(0.255, 1, 0.05), m.board, boards.filter((b) => !b.dir.x)),
    ]
    this.raise(0)
  }
  /** 0 is not there, 1 is fully up. */
  raise(p) {
    if (this.p === p) return
    this.p = p
    this.group.visible = p > 0
    for (const { mesh, list } of this.sets) {
      list.forEach((t, i) => {
        const k = easeOut(span(p, t.t * 0.85, t.t * 0.85 + 0.22))
        _s.set(k > 0 ? 1 : 0, Math.max(0, t.len * k), k > 0 ? 1 : 0)
        _p.copy(t.a)
        mesh.setMatrixAt(i, _m.compose(_p, t.q, _s))
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}

/** Builder's skip that fills up as the old roof comes off. */
export class Skip {
  constructor(m, at) {
    this.group = new Group()
    this.at = at
    const b = new Batch()
    const body = (rt, rb, h, open) => new CylinderGeometry(rt, rb, h, 4, 1, open).rotateY(Math.PI / 4).scale(1.35, 1, 0.85).toNonIndexed()
    const shell = new Mesh(body(1.32, 0.98, 1.05, true), m.skip)
    shell.geometry.computeVertexNormals()
    shell.position.y = 0.58
    shell.castShadow = shell.receiveShadow = true
    const w = 1.32 * Math.SQRT1_2 * 1.35
    const d = 1.32 * Math.SQRT1_2 * 0.85
    for (const s of [-1, 1]) {
      b.box(m.skipRim, 2 * w + 0.1, 0.09, 0.09, 0, 1.1, s * d).box(m.skipRim, 0.09, 0.09, 2 * d + 0.1, s * w, 1.1, 0)
      for (const x of [-0.7, 0, 0.7]) b.box(m.skipRim, 0.07, 0.85, 0.06, x, 0.62, s * (d - 0.09))
      b.add(m.skipRim, new CylinderGeometry(0.07, 0.07, 0.3, 10).rotateX(Math.PI / 2), new Matrix4().setPosition(s * 0.95, 0.85, d + 0.02))
    }
    b.box(m.skipRim, 1.75, 0.06, 1.1, 0, 0.08, 0)
    b.into(this.group)
    this.group.add(shell)
    const r = rng(21)
    this.bits = Array.from({ length: 90 }, () => {
      const x = (r() - 0.5) * 1.9
      const z = (r() - 0.5) * 1.1
      const mound = 0.42 * (1 - Math.abs(x) / 1.3) * (1 - Math.abs(z) / 0.9)
      return {
        p: new Vector3(x, 0.72 + mound + r() * 0.1, z),
        q: new Quaternion().setFromAxisAngle(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 2.4), t: r(),
      }
    })
    this.pile = new InstancedMesh(new BoxGeometry(0.34, 0.04, 0.42), new m.vestA.constructor({ color: '#8d7150', roughness: 1 }), this.bits.length)
    this.pile.castShadow = this.pile.receiveShadow = true
    this.pile.frustumCulled = false
    this.group.add(this.pile)
    this.fill(0)
    this.place(0)
  }
  fill(k) {
    if (this.k === k) return
    this.k = k
    this.bits.forEach((b, i) => {
      _p.copy(b.p)
      _p.y = lerp(0.2, b.p.y, Math.min(1, k * 1.15))
      _s.setScalar(k > b.t * 0.8 ? 1 : 0)
      this.pile.setMatrixAt(i, _m.compose(_p, b.q, _s))
    })
    this.pile.instanceMatrix.needsUpdate = true
  }
  /** 1 is on the ground, 0 is out of sight above. */
  place(k) {
    this.group.visible = k > 0
    const e = easeInOut(k)
    this.group.position.set(this.at.x, this.at.y + (1 - e) * 9, this.at.z)
    this.group.scale.setScalar(Math.min(1, 0.3 + e))
    this.group.rotation.y = 0.16 + (1 - e) * 0.8
  }
}

/** A small roofer with hard hat and hi-vis. */
export class Roofer {
  constructor(m, vest) {
    this.group = new Group()
    const part = (geo, mat, parent, x, y, z) => {
      const mesh = new Mesh(geo, mat)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }
    const joint = (parent, x, y, z) => {
      const g = new Group()
      g.position.set(x, y, z)
      parent.add(g)
      return g
    }
    this.hips = joint(this.group, 0, 0.66, 0)
    this.legs = [-1, 1].map((s) => {
      const hip = joint(this.group, s * 0.1, 0.66, 0)
      part(new CapsuleGeometry(0.085, 0.24, 3, 8), m.trousers, hip, 0, -0.17, 0)
      const knee = joint(hip, 0, -0.33, 0)
      part(new CapsuleGeometry(0.075, 0.2, 3, 8), m.trousers, knee, 0, -0.14, 0)
      part(new BoxGeometry(0.14, 0.1, 0.26), m.boots, knee, 0, -0.29, 0.05)
      return { hip, knee }
    })
    part(new CapsuleGeometry(0.19, 0.26, 4, 12).scale(1, 1, 0.78), vest, this.hips, 0, 0.3, 0)
    for (const y of [0.2, 0.36]) part(new CylinderGeometry(0.197, 0.197, 0.045, 14).scale(1, 1, 0.8), m.stripe, this.hips, 0, y, 0)
    this.head = joint(this.hips, 0, 0.68, 0)
    part(new SphereGeometry(0.15, 14, 12), m.skin, this.head, 0, 0.05, 0)
    part(new SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.helmet, this.head, 0, 0.1, 0)
    part(new CylinderGeometry(0.21, 0.21, 0.025, 16).scale(1, 1, 1.15), m.helmet, this.head, 0, 0.105, 0.03)
    this.arms = [-1, 1].map((s) => {
      const arm = joint(this.hips, s * 0.24, 0.5, 0)
      part(new CapsuleGeometry(0.06, 0.18, 3, 8), vest, arm, 0, -0.11, 0)
      const elbow = joint(arm, 0, -0.24, 0)
      part(new CapsuleGeometry(0.05, 0.16, 3, 8), m.skin, elbow, 0, -0.11, 0)
      if (s > 0) {
        this.hammer = joint(elbow, 0, -0.24, 0.04)
        part(new CylinderGeometry(0.018, 0.018, 0.3, 6).rotateX(Math.PI / 2), m.bark, this.hammer, 0, 0, 0.1)
        part(new BoxGeometry(0.06, 0.13, 0.06), m.trousers, this.hammer, 0, 0, 0.25)
      }
      return { arm, elbow }
    })
    this.group.scale.setScalar(0.001)
  }

  /** pose: 'walk' | 'work' (kneeling, hammering) | 'stand' */
  pose(pose, t, swing = 1) {
    const [l, r] = this.legs
    const [al, ar] = this.arms
    const s = Math.sin(t * 7) * swing
    const kneel = pose === 'work'
    const drop = kneel ? 0.3 : 0
    this.hips.position.y = 0.66 - drop + (pose === 'walk' ? Math.abs(s) * 0.03 : 0)
    for (const g of [l, r]) g.hip.position.y = 0.66 - drop
    this.hammer.visible = kneel
    if (kneel) {
      const hit = Math.max(0, Math.sin(t * 6)) * swing
      l.hip.rotation.x = -1.45
      l.knee.rotation.x = 1.5
      r.hip.rotation.x = -0.1
      r.knee.rotation.x = 1.6
      this.hips.rotation.x = 0.55
      al.arm.rotation.x = -1.0
      al.elbow.rotation.x = -0.3
      ar.arm.rotation.x = -0.8 - hit * 1.1
      ar.elbow.rotation.x = -0.7
      this.head.rotation.x = 0.2
    } else {
      const k = pose === 'walk' ? 1 : 0
      l.hip.rotation.x = s * 0.6 * k
      r.hip.rotation.x = -s * 0.6 * k
      l.knee.rotation.x = Math.max(0, -s) * 0.7 * k
      r.knee.rotation.x = Math.max(0, s) * 0.7 * k
      this.hips.rotation.x = 0.04
      al.arm.rotation.x = -s * 0.5 * k - 0.05
      ar.arm.rotation.x = s * 0.5 * k - 0.05
      al.elbow.rotation.x = ar.elbow.rotation.x = -0.35
      this.head.rotation.x = pose === 'stand' ? -0.25 : 0
    }
  }
}
export { pop, easeInOut }
