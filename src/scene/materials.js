import { CanvasTexture, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, DoubleSide } from 'three'
import { rng } from './util.js'

function canvasTexture(size, metres, draw, color = true) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1 / metres, 1 / metres)
  t.anisotropy = 8
  if (color) t.colorSpace = SRGBColorSpace
  return t
}

function bricks(palette, mortar) {
  return (x, s) => {
    const r = rng(7)
    const rows = 22
    const cols = 8
    const h = s / rows
    const w = s / cols
    x.fillStyle = mortar
    x.fillRect(0, 0, s, s)
    for (let j = 0; j < rows; j++)
      for (let i = -1; i < cols; i++) {
        // wrap the half brick so the texture tiles cleanly
        const seed = rng(j * 97 + ((i + cols) % cols) * 13)
        x.fillStyle = palette[(seed() * palette.length) | 0]
        x.fillRect((i + (j % 2) / 2) * w + 1.6, j * h + 1.6, w - 3.2, h - 3.2)
        x.fillStyle = `rgba(0,0,0,${r() * 0.07})`
        x.fillRect((i + (j % 2) / 2) * w + 1.6, j * h + h * 0.6, w - 3.2, h * 0.4 - 1.6)
      }
  }
}

function planks(x, s) {
  const r = rng(3)
  const rows = 8
  for (let j = 0; j < rows; j++) {
    x.fillStyle = `hsl(${34 + r() * 5} ${48 + r() * 10}% ${58 + r() * 9}%)`
    x.fillRect(0, (j * s) / rows, s, s / rows)
    x.fillStyle = 'rgba(70,40,10,.5)'
    x.fillRect(0, (j * s) / rows, s, 3)
    for (let k = 0; k < 9; k++) {
      x.fillStyle = `rgba(110,70,25,${r() * 0.16})`
      x.fillRect(r() * s, ((j + r()) * s) / rows, s * r() * 0.6, 2)
    }
  }
}

function lawn(x, s) {
  const r = rng(11)
  x.fillStyle = '#9fa95a'
  x.fillRect(0, 0, s, s)
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = r() > 0.5 ? 'rgba(88,112,40,.13)' : 'rgba(214,218,140,.15)'
    x.fillRect(r() * s, r() * s, 2 + r() * 4, 2 + r() * 4)
  }
}

function glassSheen(x, s) {
  const g = x.createLinearGradient(0, s, s, 0)
  g.addColorStop(0, '#2c4258')
  g.addColorStop(0.5, '#3d566e')
  g.addColorStop(0.52, '#5b7890')
  g.addColorStop(0.72, '#5b7890')
  g.addColorStop(0.74, '#415b73')
  g.addColorStop(1, '#4b667e')
  x.fillStyle = g
  x.fillRect(0, 0, s, s)
}

export function makeMaterials() {
  const std = (color, roughness = 0.85, extra = {}) => new MeshStandardMaterial({ color, roughness, ...extra })
  const brickTex = canvasTexture(1024, 2.5, bricks(['#bd5c34', '#c4653b', '#b3522e', '#c86d42', '#ab4c2b'], '#d9b193'))
  const sootTex = canvasTexture(512, 2.5, bricks(['#8c4630', '#7d3c2a', '#96503a', '#6f3728', '#85442f'], '#9a7f6e'))
  return {
    brick: std('#fff', 0.92, { map: brickTex }),
    brickOld: std('#fff', 0.95, { map: sootTex }),
    trim: std('#f4efe8', 0.7),
    stone: std('#dccfbd', 0.9),
    soffit: std('#cfc8bf', 0.95),
    glass: std('#fff', 0.18, { map: canvasTexture(128, 1.1, glassSheen) }),
    skyGlass: std('#c3d2dc', 0.12),
    frame: std('#3b4350', 0.55),
    door: std('#24476f', 0.5),
    brass: std('#d9ae55', 0.35, { metalness: 0.5 }),
    lawn: std('#fff', 1, { map: canvasTexture(512, 5, lawn) }),
    lawnEdge: std('#85904a', 1),
    hedge: std('#77913f', 0.95),
    hedgeDark: std('#688834', 0.95),
    bark: std('#7f5f46', 1),
    path: std('#e2d3c2', 0.95),
    planks: std('#fff', 0.9, { map: canvasTexture(512, 1.6, planks) }),
    membrane: std('#74869a', 0.8),
    batten: std('#d9b473', 0.85),
    lead: std('#7d838c', 0.6),
    gutter: std('#2f3640', 0.45, { side: DoubleSide }),
    pot: std('#c96b3c', 0.8),
    potOld: std('#a58a72', 0.95),
    capOld: std('#9d9382', 1),
    steel: std('#b3b7bd', 0.4, { metalness: 0.45 }),
    board: std('#e2b75f', 0.85),
    skip: std('#eba51e', 0.6, { side: DoubleSide }),
    skipRim: std('#cf8b12', 0.6),
    vestA: std('#ef7a22', 0.75),
    vestB: std('#e3d32b', 0.75),
    stripe: std('#f2f2ea', 0.5),
    helmet: std('#fbfaf5', 0.4),
    skin: std('#d8a27c', 0.8),
    trousers: std('#2f3a4f', 0.9),
    boots: std('#3b2f28', 0.9),
    slateStack: std('#5b6270', 0.8),
  }
}

/** What each covering looks like. Widths and lengths in metres; `show` is the visible part of each row. */
export const COVERS = {
  slate: { w: 0.36, len: 0.56, show: 0.31, th: 0.034, profile: 'flat', stagger: true, colors: ['#656c78', '#717885', '#5a616d', '#7b828e', '#525964', '#6a6f80'], ridge: '#4a515d', rough: 0.72 },
  clay: { w: 0.34, len: 0.52, show: 0.4, th: 0.035, profile: 'wave', stagger: false, colors: ['#ab4f31', '#a2482c', '#b45838', '#984229', '#bb6242'], ridge: '#96432b', rough: 0.78 },
  concrete: { w: 0.46, len: 0.6, show: 0.45, th: 0.045, profile: 'roll', stagger: false, colors: ['#ab8765', '#a27e5d', '#b28f6e', '#9a7656'], ridge: '#8d6c4e', rough: 0.95 },
  old: { w: 0.34, len: 0.5, show: 0.31, th: 0.036, profile: 'flat', stagger: true, colors: ['#9a7653', '#8a6a4a', '#a98560', '#7c6247', '#87814c', '#96904f', '#b08f6a', '#6f5b45'], ridge: '#7d7350', rough: 1 },
  rubber: { color: '#434954', rough: 0.85 },
  fibreglass: { color: '#98a1aa', rough: 0.35 },
  felt: { color: '#6c7a66', rough: 1 },
}
