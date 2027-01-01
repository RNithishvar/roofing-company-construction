import { BoxGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { House } from './house.js'
import { Roofer, Scaffold, Skip } from './sitekit.js'
import { HOUSE, TILE_BASE, pop } from './roof.js'
import { easeInOut, lerp, span } from './util.js'

const W = 7.2

/** The whole six-day job as a function of one number: 0 (before) to 8 (finished). */
export class RoofBuild {
  constructor(scene, m) {
    const house = (this.house = new House(m, { shape: 'pitched', W, cover: 'slate', lawn: [7.4, 7.6], tree: false }))
    this.oldTiles = house.makeCover('old', { seed: 9, slipped: true })
    house.group.add(this.oldTiles.group)
    this.scaffold = new Scaffold(m, W)
    this.skip = new Skip(m, new Vector3(-2.35, 0, D2 + 3.15))
    scene.add(house.group, this.scaffold.group, this.skip.group)

    // Packs of slate waiting on the top lift
    const r = new Quaternion()
    this.packs = new InstancedMesh(new BoxGeometry(0.42, 0.26, 0.32), m.slateStack, 5)
    this.packs.castShadow = true
    this.packs.frustumCulled = false
    this.packAt = (i, k) => this.packs.setMatrixAt(i, new Matrix4().compose(
      new Vector3(-2.9 + i * 1.5, this.scaffold.walk.y + 0.13 * k + (1 - k) * 0.01, this.scaffold.walk.z + 0.28), r, new Vector3(1, 1, 1).multiplyScalar(Math.max(0.0001, k)),
    ))
    scene.add(this.packs)

    const slope = house.plan.slopes[0]
    const on = (u, v) => slope.at(u, v, TILE_BASE + 0.02).toArray()
    const lift = (x) => [x, this.scaffold.walk.y, this.scaffold.walk.z]
    const grass = (x, z) => [x, 0, z]
    const F = Math.PI // facing the house
    // Keyframes: [time, position, heading, pose]. A null pose means off site.
    this.crew = [
      {
        who: new Roofer(m, m.vestB),
        keys: [
          [1.45, grass(1.2, 6.3), 2.2, 'walk'], [1.95, grass(-0.6, 5.4), F, null],
          [2.0, on(0.9, 2.3), F, 'work'], [2.45, on(0.9, 2.3), F, 'walk'], [2.6, on(-0.7, 1.5), F, 'work'], [2.95, on(-0.7, 1.5), F, 'walk'],
          [3.1, on(-0.4, 0.9), F, 'work'], [3.45, on(-0.4, 0.9), F, 'walk'], [3.7, on(1.3, 2.6), F, 'work'], [4.0, on(1.3, 2.6), F, 'work'],
          [4.5, on(0.5, 2.2), F, 'work'], [4.9, on(0.5, 2.2), F, 'walk'], [5.1, on(-0.5, 2.9), F, 'work'], [5.5, on(-0.5, 2.9), F, 'walk'],
          [5.75, on(0.9, 3.4), F, 'work'], [6.0, on(0.9, 3.4), F, 'walk'], [6.2, on(-1.0, 3.35), F + 0.6, 'work'], [6.9, on(-1.0, 3.35), F + 0.6, null],
          [7.05, grass(1.5, 5.6), 0.5, 'walk'], [7.5, grass(2.6, 6.2), 0.5, null],
        ],
      },
      {
        who: new Roofer(m, m.vestA),
        keys: [
          [1.55, grass(2.6, 5.9), -1.6, 'walk'], [1.95, grass(0.9, 5.3), -1.6, null],
          [2.05, lift(-1.9), F, 'work'], [2.5, lift(-1.9), 1.57, 'walk'], [2.8, lift(0.2), F, 'work'], [3.1, lift(0.2), 1.57, 'walk'],
          [3.3, lift(1.8), F, 'work'], [3.8, lift(1.8), -1.57, 'walk'], [4.1, lift(-0.6), F, 'work'], [4.6, lift(-0.6), 1.57, 'walk'],
          [4.9, lift(1.2), F, 'work'], [5.5, lift(1.2), -1.57, 'walk'], [5.9, lift(-1.6), F, 'stand'], [6.5, lift(-1.6), F, 'work'], [6.9, lift(-1.6), F, null],
        ],
      },
      {
        who: new Roofer(m, m.vestA),
        keys: [
          [1.35, grass(1.9, 6.4), -1.57, 'walk'], [1.8, grass(-0.4, 6.5), -1.3, 'stand'], [2.3, grass(-0.4, 6.5), -1.3, 'stand'],
          [3.0, grass(-0.4, 6.5), 1.4, 'walk'], [3.6, grass(1.1, 6.1), 2.6, 'stand'], [4.1, grass(1.1, 6.1), -1.5, 'walk'],
          [4.8, grass(-0.3, 6.5), F, 'stand'], [5.4, grass(-0.3, 6.5), 1.5, 'walk'], [6.1, grass(1.6, 6.0), F - 0.3, 'stand'],
          [7.0, grass(1.6, 6.0), -1.5, 'walk'], [7.55, grass(0.1, 6.6), -1.5, null],
        ],
      },
    ]
    this.crew.forEach((c) => scene.add(c.who.group))
    this.set(0, 0)
  }

  /** d is the day (0 to 8), t is seconds, swing 0 stills the crew for reduced motion. */
  set(d, t, swing = 1) {
    const h = this.house
    this.scaffold.raise(span(d, 1.0, 1.8) * (1 - span(d, 7.0, 7.6)))
    this.skip.place(span(d, 1.2, 1.7) * (1 - span(d, 7.1, 7.65)))

    const strip = span(d, 2.05, 2.97)
    this.oldTiles.toss(strip, TARGET)
    this.skip.fill(span(strip, 0.15, 0.95))

    h.under.membrane(span(d, 3.02, 3.5))
    h.under.batten(span(d, 3.45, 3.95))
    h.tiles.lay(span(d, 4.05, 5.85))

    for (let i = 0; i < 5; i++) this.packAt(i, Math.min(pop(span(d, 3.9 + i * 0.03, 4.05 + i * 0.03)), 1) * (1 - span(d, 4.9 + i * 0.16, 5.05 + i * 0.16)))
    this.packs.instanceMatrix.needsUpdate = true
    this.packs.visible = d > 3.9 && d < 5.9

    h.setExtra('chimney', span(d, 6.05, 6.5))
    h.setExtra('gutters', easeInOut(span(d, 6.55, 6.92)))
    for (const c of this.crew) this.#move(c, d, t, swing)
  }

  #move({ who, keys }, d, t, swing) {
    const g = who.group
    let i = -1
    while (i + 1 < keys.length && keys[i + 1][0] <= d) i++
    const fade = 0.07
    let size = 0
    if (i >= 0 && keys[i][3]) {
      const a = keys[i]
      const b = keys[i + 1] ?? a
      const k = b === a ? 0 : span(d, a[0], b[0])
      const e = a[3] === 'walk' ? k : 0
      const to = a[3] === 'walk' ? b[1] : a[1]
      g.position.set(lerp(a[1][0], to[0], e), lerp(a[1][1], to[1], e), lerp(a[1][2], to[2], e))
      g.rotation.y = a[2]
      const fresh = i === 0 || !keys[i - 1][3]
      size = Math.min(fresh ? span(d, a[0], a[0] + fade) : 1, b[3] === null ? 1 - span(d, b[0] - fade, b[0]) : 1)
      who.pose(a[3], t + keys.length, swing)
    }
    g.visible = size > 0
    g.scale.setScalar(Math.max(0.001, size * 1.12))
  }
}
const D2 = HOUSE.depth / 2
const TARGET = new Vector3(-2.35, 0.9, D2 + 3.15)
