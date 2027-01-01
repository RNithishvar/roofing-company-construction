import config from '../../site.config.js'
import { coversFor, estimate, familyOf, money } from '../lib/pricing.js'

const { pricing } = config
const $ = (s, root = document) => root.querySelector(s)
const $$ = (s, root = document) => [...root.querySelectorAll(s)]
const LAST = 4

const fresh = () => ({ shape: 'pitched', size: pricing.size.start, cover: 'slate', extras: [] })

/** Read a roof back from a shared link such as #roof=hipped-120-clay-skylights.gutters */
function fromHash() {
  const m = /^#roof=([a-z]+)-(\d+)-([a-z]+)(?:-([a-z.]+))?$/.exec(location.hash)
  if (!m) return null
  const [, shape, size, cover, extras] = m
  if (!pricing.shapes[shape] || !coversFor(shape, pricing).includes(cover)) return null
  const n = Math.min(pricing.size.max, Math.max(pricing.size.min, +size))
  return { shape, size: n, cover, extras: (extras ?? '').split('.').filter((x) => pricing.extras[x]) }
}

/** The price card: owns the state, keeps the form, the price and the 3D house in step. */
export function initConfigurator() {
  const form = $('#quote')
  const hero = $('.hero')
  const canvas = $('#house')
  const sent = $('#sent')
  const price = $('#price')
  const steps = $$('.step', form)
  const bars = $$('.progress li', form)
  const next = $('#next')
  const back = $('#back')
  const send = $('#send')
  const state = fromHash() ?? fresh()
  const remembered = { tiled: 'slate', flat: 'rubber', [familyOf(state.shape)]: state.cover }
  let step = 0
  let scene = null
  let shown = null
  let raf = 0

  function paintPrice(instant) {
    const goal = estimate(state, pricing)
    const write = (lo, hi) => (price.textContent = `${money(lo, config)} – ${money(hi, config)}`)
    cancelAnimationFrame(raf)
    if (instant || !shown || matchMedia('(prefers-reduced-motion: reduce)').matches) write(goal.low, goal.high)
    else {
      const from = { ...shown }
      const t0 = performance.now()
      const run = (now) => {
        const k = Math.min(1, (now - t0) / 420)
        const e = 1 - (1 - k) ** 3
        const mix = (a, b) => Math.round((a + (b - a) * e) / 100) * 100
        write(mix(from.low, goal.low), mix(from.high, goal.high))
        if (k < 1) raf = requestAnimationFrame(run)
      }
      raf = requestAnimationFrame(run)
    }
    shown = goal
  }

  function paintForm() {
    for (const el of form.elements) {
      if (el.name === 'shape') el.checked = el.value === state.shape
      if (el.name === 'cover') {
        el.checked = el.value === state.cover
        el.closest('.choice').hidden = pricing.covers[el.value].for !== familyOf(state.shape)
      }
      if (el.name === 'extras') el.checked = state.extras.includes(el.value)
    }
    const s = form.elements.size
    s.value = state.size
    s.style.setProperty('--fill', `${((state.size - s.min) / (s.max - s.min)) * 100}%`)
    s.setAttribute('aria-valuetext', `${state.size} square metres`)
    $('#size-out').textContent = `${state.size} m²`
  }

  function paintLink() {
    const extras = state.extras.length ? `-${state.extras.join('.')}` : ''
    const hash = `#roof=${state.shape}-${state.size}-${state.cover}${extras}`
    history.replaceState(null, '', hash)
    form.elements.estimate.value = price.dataset.final = `${money(shown.low, config)} to ${money(shown.high, config)}`
    form.elements.link.value = location.href
  }

  function sync(what, { touched = true } = {}) {
    paintForm()
    paintPrice(what === 'size')
    if (touched) paintLink()
    if (!scene) return
    scene.setExtras(state.extras)
    if (!scene.build(state, what !== 'size')) scene.setCover(state.cover)
  }

  function setShape(shape) {
    state.shape = shape
    state.cover = remembered[familyOf(shape)]
  }

  function go(to, { focus = true } = {}) {
    step = Math.max(0, Math.min(LAST, to))
    steps.forEach((s, i) => (s.hidden = i !== step))
    bars.forEach((b, i) => {
      b.classList.toggle('done', i <= step)
      b.toggleAttribute('aria-current', i === step)
    })
    back.hidden = step === 0
    next.hidden = step === LAST
    send.hidden = step !== LAST
    hero.classList.toggle('started', step > 0)
    if (focus) $('.q', steps[step]).focus({ preventScroll: true })
    scene?.look(step)
    layout()
  }

  /** Tell the camera which part of the hero is free for the house. */
  function layout(instant = false) {
    if (!scene) return
    const box = hero.getBoundingClientRect()
    const card = (form.hidden ? sent : form).getBoundingClientRect()
    const head = $('.hero h1').getBoundingClientRect()
    const bar = $('.site-header').offsetHeight
    const wide = matchMedia('(min-width: 60rem)').matches
    const top = step > 0 && !wide ? bar : head.bottom - box.top
    let rect = { x: 8, y: top + 4, w: box.width - 16, h: card.top - box.top - top - (step ? 12 : 34) }
    if (wide) {
      // Beside the headline or below it, whichever lets the house be bigger.
      const right = card.left - box.left - 8
      const x = head.right - box.left - 70
      const beside = { x, y: bar + 4, w: right - x, h: box.height - bar - 20 }
      const below = { x: 16, y: top, w: right - 16, h: box.height - top - 20 }
      const { r, h } = scene.stage.goal
      const scale = (f) => Math.min(f.w / (2 * r), f.h / h)
      rect = scale(beside) >= scale(below) ? beside : below
    }
    scene.stage.setFocus(rect, instant)
  }

  form.addEventListener('input', (e) => {
    const { name, value } = e.target
    if (name === 'shape') setShape(value)
    else if (name === 'size') state.size = +value
    else if (name === 'cover') state.cover = remembered[familyOf(state.shape)] = value
    else if (name === 'extras') state.extras = $$('[name=extras]:checked', form).map((x) => x.value)
    else return
    sync(name)
  })
  next.addEventListener('click', () => go(step + 1))
  back.addEventListener('click', () => go(step - 1))
  form.addEventListener('keydown', (e) => {
    // Enter moves on through the questions rather than submitting a half-finished form
    if (e.key === 'Enter' && step < LAST && e.target.tagName === 'INPUT') {
      e.preventDefault()
      go(step + 1)
    }
  })
  canvas.addEventListener('turned', () => hero.classList.add('turned'), { once: true })

  // "Show me" buttons and example roofs elsewhere on the page
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-roof]')
    if (!link) return
    e.preventDefault()
    const want = JSON.parse(link.dataset.roof)
    if (want.shape) setShape(want.shape)
    if (want.size) state.size = want.size
    if (want.cover) state.cover = remembered[familyOf(state.shape)] = want.cover
    if (want.extras) state.extras = want.replace ? [...want.extras] : [...new Set([...state.extras, ...want.extras])]
    hero.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    sync('link')
    go(want.step ?? 0)
  })

  sync('start', { touched: false })
  form.elements.estimate.value = `${money(shown.low, config)} to ${money(shown.high, config)}`
  form.elements.link.value = location.href
  const watch = new ResizeObserver(() => layout())
  watch.observe(form)
  watch.observe(sent)
  addEventListener('resize', () => layout(true))

  return {
    state,
    reset: () => go(0, { focus: false }),
    attach(s) {
      scene = s
      scene.build(state, true)
      scene.setExtras(state.extras)
      layout(true)
      scene.look(step)
      scene.stage.snap()
      hero.classList.add('ready')
    },
  }
}
