/** Checks, sends and reports on the enquiry form. Works with server.mjs and with Netlify Forms. */
const RULES = {
  name: (v) => (v.trim().length > 1 ? '' : 'Tell us who to ask for.'),
  phone: (v) => (/^[+()\d\s-]{9,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 9 ? '' : 'Add a phone number we can ring, with the area code.'),
  town: (v) => (v.trim().length > 1 ? '' : 'Add a town or postcode so we know where the roof is.'),
}

export function initForm() {
  const form = document.querySelector('#quote')
  const send = document.querySelector('#send')
  const status = document.querySelector('#form-status')
  const done = document.querySelector('#sent')

  const check = (name) => {
    const el = form.elements[name]
    const message = RULES[name](el.value)
    const out = document.getElementById(`${name}-error`)
    out.textContent = message
    el.setAttribute('aria-invalid', String(!!message))
    return !message
  }
  for (const name in RULES) {
    form.elements[name].addEventListener('blur', (e) => e.target.value && check(name))
    form.elements[name].addEventListener('input', (e) => e.target.getAttribute('aria-invalid') === 'true' && check(name))
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    status.textContent = ''
    const bad = Object.keys(RULES).filter((n) => !check(n))
    if (bad.length) return form.elements[bad[0]].focus()
    send.disabled = true
    send.dataset.busy = ''
    send.firstElementChild.textContent = 'Sending'
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
        signal: AbortSignal.timeout(15000),
      })
      // A plain static host can answer 200 without storing anything, so only trust hosts we know keep the message.
      const stored = res.headers.has('x-nf-request-id') || (res.headers.get('content-type') ?? '').includes('json')
      if (!res.ok || !stored) throw new Error(`Form not stored (${res.status})`)
      document.querySelector('#sent-price').textContent = form.elements.estimate.value
      form.hidden = true
      done.hidden = false
      done.focus({ preventScroll: true })
    } catch {
      status.textContent = navigator.onLine
        ? 'That did not send. Your details are still here, so try again or ring us.'
        : 'You look to be offline. Your details are still here, so try again when you have signal.'
    } finally {
      send.disabled = false
      delete send.dataset.busy
      send.firstElementChild.textContent = 'Send this roof'
    }
  })
  document.querySelector('#again').addEventListener('click', () => {
    done.hidden = true
    form.hidden = false
  })
}
