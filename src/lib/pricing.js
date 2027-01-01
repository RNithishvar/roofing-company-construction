const round = (n) => Math.round(n / 100) * 100

/** Work out a rough price range. Pure, so the page, the build and the tests all share it. */
export function estimate({ shape, size, cover, extras = [] }, pricing) {
  const s = pricing.shapes[shape]
  const footprint = size / 2 // two storeys
  let mid = footprint * s.area * pricing.covers[cover].rate * s.labour + s.base
  for (const id of extras) mid += pricing.extras[id].fixed + pricing.extras[id].perM2 * size
  return { low: round(mid * (1 - pricing.spread)), high: round(mid * (1 + pricing.spread)) }
}

export const familyOf = (shape) => (shape === 'flat' ? 'flat' : 'tiled')

export const coversFor = (shape, pricing) =>
  Object.keys(pricing.covers).filter((id) => pricing.covers[id].for === familyOf(shape))

export const money = (n, { currency, locale }) => currency + n.toLocaleString(locale)
