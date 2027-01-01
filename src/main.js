import './styles.css'
import config from '../site.config.js'
import { initNav } from './ui/nav.js'
import { initConfigurator } from './ui/configurator.js'
import { initDays } from './ui/days.js'
import { initForm } from './ui/form.js'

initNav()

if (document.querySelector('#quote')) {
  const card = initConfigurator()
  const days = initDays()
  initForm()

  const hasWebGL = (() => {
    try {
      return !!document.createElement('canvas').getContext('webgl2')
    } catch {
      return false
    }
  })()

  // The card and prices work straight away. The 3D arrives after, and the still picture stays if it cannot.
  const noScene = () => document.documentElement.classList.add('no-3d')
  if (!hasWebGL) noScene()
  else
    Promise.all([import('./scene/hero.js'), import('./scene/materials.js')])
      .then(([{ HeroScene }, { makeMaterials }]) => {
        const materials = makeMaterials()
        const hero = new HeroScene(document.querySelector('#house'), materials, config.pricing.size)
        card.attach(hero)
        addEventListener('stage:wake', () => hero.stage.start())

        let started = false
        const startDays = async () => {
          if (started) return
          started = true
          const [{ Stage }, { RoofBuild }] = await Promise.all([import('./scene/stage.js'), import('./scene/build.js')])
          const stage = new Stage(document.querySelector('#build'), { shadow: 12 })
          const build = new RoofBuild(stage.scene, materials)
          // Draw a frame from each busy stage now, in separate idle moments, so nothing stalls mid-scroll.
          for (const d of [1.5, 2.5, 3.3, 4.5, 6.6]) {
            await new Promise((r) => (window.requestIdleCallback ?? setTimeout)(r, { timeout: 400 }))
            build.set(d, 0)
            stage.render()
          }
          days.attach({ stage, build })
          addEventListener('stage:wake', () => stage.start())
        }
        // Build the second scene once the first has settled, or as soon as the visitor scrolls towards it.
        setTimeout(() => (window.requestIdleCallback ?? setTimeout)(startDays), 3200)
        new IntersectionObserver(([e], io) => e.isIntersecting && (io.disconnect(), startDays()), { rootMargin: '900px' }).observe(document.querySelector('.days'))
      })
      .catch((err) => {
        console.warn('3D view unavailable', err)
        noScene()
      })
}
