import { Matrix4, Mesh, BufferGeometry, Float32BufferAttribute, BoxGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export * from '../lib/ease.js'

/** Box whose UVs are in metres, so brick courses stay the same size on every piece. */
export function metreBox(w, h, d) {
  const g = new BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let i = 0; i < 24; i++) {
    const [a, b] = dims[(i / 4) | 0]
    uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b)
  }
  return g
}

/** Collects static pieces and merges them into one mesh per material. */
export class Batch {
  constructor() {
    this.parts = new Map()
  }
  add(material, geometry, matrix) {
    if (matrix) geometry.applyMatrix4(matrix)
    if (!this.parts.has(material)) this.parts.set(material, [])
    this.parts.get(material).push(geometry)
    return this
  }
  box(material, w, h, d, x, y, z, parent) {
    const m = new Matrix4().makeTranslation(x, y, z)
    return this.add(material, metreBox(w, h, d), parent ? m.premultiply(parent) : m)
  }
  into(group) {
    for (const [material, geos] of this.parts) {
      const mesh = new Mesh(mergeGeometries(geos), material)
      geos.forEach((g) => g.dispose())
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

/** Solid from eight corners: [bottom a,b,c,d, top a,b,c,d], both wound anticlockwise from outside the top. */
export function solid(c) {
  const faces = [[4, 5, 6, 7], [3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
  const pos = []
  const uv = []
  const index = []
  faces.forEach((f, i) => {
    const w = c[f[0]].distanceTo(c[f[1]])
    const h = c[f[1]].distanceTo(c[f[2]])
    f.forEach((k) => pos.push(c[k].x, c[k].y, c[k].z))
    uv.push(0, 0, w, 0, w, h, 0, h)
    const o = i * 4
    index.push(o, o + 1, o + 2, o, o + 2, o + 3)
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose()
    if (o.isInstancedMesh) o.dispose()
  })
  group.removeFromParent()
}
