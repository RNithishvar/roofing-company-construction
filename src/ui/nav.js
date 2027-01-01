export function initNav() {
  const header = document.querySelector('.site-header')
  const button = document.querySelector('.menu-button')
  const menu = document.querySelector('#menu')
  const days = document.querySelector('.days')
  let last = scrollY

  const set = (open) => {
    menu.hidden = !open
    header.classList.toggle('open', open)
    button.setAttribute('aria-expanded', String(open))
    button.querySelector('.sr').textContent = open ? 'Close menu' : 'Open menu'
  }
  button.addEventListener('click', () => set(menu.hidden))
  menu.addEventListener('click', (e) => e.target.closest('a') && set(false))
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      set(false)
      button.focus()
    }
  })
  document.addEventListener('click', (e) => !menu.hidden && !header.contains(e.target) && set(false))

  // Gets out of the way going down, comes back going up, and stays off the pinned build.
  const onScroll = () => {
    const y = scrollY
    const r = days?.getBoundingClientRect()
    const pinned = r && r.top <= 0 && r.bottom > innerHeight * 0.6
    header.classList.toggle('solid', y > 24)
    if (menu.hidden && !header.contains(document.activeElement)) header.classList.toggle('away', pinned || (y > last && y > 200))
    else header.classList.remove('away')
    if (Math.abs(y - last) > 4) last = y
  }
  addEventListener('scroll', onScroll, { passive: true })
  header.addEventListener('focusin', () => header.classList.remove('away'))
  onScroll()

  const links = [...document.querySelectorAll('.site-nav a[href*="#"]')]
  if (!days) return
  const seen = new IntersectionObserver((list) => {
    for (const e of list)
      if (e.isIntersecting) links.forEach((a) => (a.hash === `#${e.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
  }, { rootMargin: '-45% 0px -50% 0px' })
  document.querySelectorAll('main > section[id]').forEach((s) => seen.observe(s))
}
