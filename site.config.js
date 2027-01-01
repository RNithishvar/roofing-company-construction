// Everything the business owner would want to change lives in this file.
// Items marked CONFIRM are working placeholders and must be checked before launch.

export default {
  // Set to true once the details below are real. While false, search engines are told not to index the site.
  live: false,
  url: '', // e.g. 'https://www.yourdomain.co.uk' (no trailing slash). Enables canonical, sitemap and social URLs.

  name: 'Overlap Roofing', // CONFIRM: working name
  legalName: '', // registered company name, shown on the legal pages when set
  phone: '01632 960 187', // CONFIRM: reserved example number, it does not ring anyone
  phoneHref: '+441632960187',
  email: '', // shown in the footer and form fallback when set
  address: '', // shown in the footer when set
  hours: 'Monday to Friday, 8 till 5', // CONFIRM
  social: [], // [{ label: 'Instagram', url: 'https://...' }]

  currency: '£',
  locale: 'en-GB',

  // CONFIRM: example rates. Replace with the company's own.
  pricing: {
    size: { min: 45, max: 170, start: 80, step: 1 }, // house floor area in m²
    spread: 0.075, // the range shown is the estimate plus or minus this
    shapes: {
      // area: m² of roof for each m² of footprint. base: scaffold, skip and set-up. labour: multiplier.
      pitched: { area: 1.6, base: 2200, labour: 1 },
      hipped: { area: 1.6, base: 2300, labour: 1.12 },
      flat: { area: 1.15, base: 900, labour: 1 },
    },
    covers: {
      slate: { rate: 165, for: 'tiled' },
      clay: { rate: 148, for: 'tiled' },
      concrete: { rate: 108, for: 'tiled' },
      rubber: { rate: 95, for: 'flat' },
      fibreglass: { rate: 118, for: 'flat' },
      felt: { rate: 78, for: 'flat' },
    },
    extras: {
      skylights: { fixed: 1900, perM2: 0 },
      chimney: { fixed: 950, perM2: 0 },
      gutters: { fixed: 300, perM2: 7 },
    },
    slippedTiles: 140,
  },

  // The pinned, scroll-driven build. One entry per stage, in order.
  stages: [
    { tab: 'Before', title: 'Before', text: 'Moss, slipped tiles, and felt that has had its day.' },
    { tab: '1', title: 'Day 1', text: 'Scaffold up, skip on the grass. Nothing comes off yet.' },
    { tab: '2', title: 'Day 2', text: 'Old tiles off and straight into the skip.' },
    { tab: '3', title: 'Day 3', text: 'New membrane and battens on, so rain stays out from tonight.' },
    { tab: '4', title: 'Day 4', text: 'Slates start at the gutter and work up.' },
    { tab: '5', title: 'Day 5', text: 'Last rows, then the ridge. That is the roof watertight.' },
    { tab: '6', title: 'Day 6', text: 'New top on the chimney, then the gutters.' },
    { tab: 'Done', title: 'Finished', text: 'Scaffold down, garden swept.' },
  ],

  // Starting points, not past jobs. Prices are worked out live from the rates above.
  examples: [
    { id: 'clay-hip', title: 'Clay pantiles on a hipped roof', note: 'Skylights and new gutters', shape: 'hipped', size: 120, cover: 'clay', extras: ['skylights', 'gutters'] },
    { id: 'flat-rubber', title: 'Flat roof in one rubber sheet', note: 'With a pair of rooflights', shape: 'flat', size: 50, cover: 'rubber', extras: ['skylights'] },
    { id: 'concrete-chimney', title: 'Concrete tiles, chimney rebuilt', note: 'The lowest-cost pitched roof', shape: 'pitched', size: 95, cover: 'concrete', extras: ['chimney'] },
  ],

  // Only real, published reviews belong here. The section stays hidden while this is empty.
  // { quote: '', name: '', detail: '', url: '' }
  reviews: [],

  faq: [
    { q: 'Is the price on here final?', a: 'No, it is a rough range. We measure the roof, look at what is underneath, then give you one written price.' },
    { q: 'What happens if it rains halfway through?', a: 'The membrane goes on soon after the old tiles come off, and that keeps the house dry. We only strip what we can cover, and we hold off if the forecast is bad.' },
    { q: 'Can we stay in the house?', a: 'Yes. It is noisy between eight and five, and it is worth covering anything you keep in the loft because dust comes through.' },
    { q: 'Slate, clay or concrete?', a: 'Slate is thin, light and usually lasts longest. Clay keeps its colour. Concrete costs the least but is heavier, so the timbers need checking first. If you live in a conservation area, the choice may be made for you.' },
    { q: 'Do I need permission for a new roof?', a: 'Swapping like for like does not usually need planning permission, but listed buildings and conservation areas have their own rules. Re-covering half the roof or more normally needs Building Regulations approval. Ask your council if you are not sure.' },
  ],
}
