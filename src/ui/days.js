import config from '../../site.config.js'
import { lerp, span, easeInOut, damp } from '../lib/ease.js'

const N = config.stages.length

/** The pinned section: scroll position drives the six-day build. */
export function initDays() {
  const section = document.querySelector('.days')
  const pin = section.querySelector('.pin')
  const items = [...section.querySelectorAll('.stage-text li')]
  const tabs = [...section.querySelectorAll('.stage-tabs button')]
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let scene = null
  let day = 0
  let shownDay = 0
  let current = -1

  const read = () => {
    const r = section.getBoundingClientRect()
    const run = r.height - pin.offsetHeight
    return Math.min(1, Math.max(0, -r.top / run)) * N
  }
  function paint() {
    day = read()
    const i = Math.min(N - 1, Math.floor(day))
    tabs.forEach((t, k) => t.style.setProperty('--fill', span(day, k, k + 1)))
    if (i !== current) {
      current = i
      items.forEach((el, k) => {
        el.classList.toggle('on', k === i)
        el.classList.toggle('past', k < i)
      })
      tabs.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'step') : t.removeAttribute('aria-current')))
    }
    scene?.stage.start()
  }
  addEventListener('scroll', paint, { passive: true })
  addEventListener('resize', paint)
  tabs.forEach((t, k) =>
    t.addEventListener('click', () => {
      const run = section.offsetHeight - pin.offsetHeight
      const top = section.getBoundingClientRect().top + scrollY + ((k + (k === N - 1 ? 0.95 : 0.62)) / N) * run
      scrollTo({ top, behavior: still.matches ? 'auto' : 'smooth' })
    }),
  )
  paint()

  return {
    attach({ stage, build }) {
      scene = { stage, build }
      const layout = () => {
        const wide = matchMedia('(min-width: 60rem)').matches
        const text = section.querySelector('.stage-copy').getBoundingClientRect()
        const nav = section.querySelector('.stage-tabs').getBoundingClientRect()
        const box = pin.getBoundingClientRect()
        const top = wide ? 40 : text.bottom - box.top
        const left = wide ? text.right - box.left : 0
        stage.setFocus({ x: left, y: top, w: box.width - left, h: nav.top - box.top - top - 8 }, true)
      }
      stage.onResize = layout
      layout()
      shownDay = day
      stage.onTick = (dt, t) => {
        // Ease towards the scroll position so the build glides rather than jumping with each wheel click.
        shownDay = still.matches ? day : Math.abs(day - shownDay) < 0.0008 ? day : damp(shownDay, day, 9, dt)
        build.set(shownDay, t, still.matches ? 0 : 1)
        const working = easeInOut(span(shownDay, 0.7, 1.3)) * (1 - easeInOut(span(shownDay, 7.35, 7.95)))
        const wide = matchMedia('(min-width: 60rem)').matches
        Object.assign(stage.goal, {
          az: 0.5 + Math.sin(shownDay * 0.55) * 0.2, el: 0.33 + working * 0.07,
          r: lerp(wide ? 6.3 : 5.3, wide ? 7.4 : 6.1, working), h: lerp(12, 13, working), y: lerp(3.1, 2.8, working), x: wide ? 0 : working * -0.75,
        })
        Object.assign(stage.view, stage.goal)
        // The crew move on their own, so keep drawing while the build is under way.
        return shownDay !== day || (shownDay > 1 && shownDay < 7.6 && !still.matches)
      }
      stage.dirty = true
      section.classList.add('ready')
      stage.start()
    },
  }
}
