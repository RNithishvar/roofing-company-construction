// Dev helper: open a page in a real browser, run a snippet, save a screenshot.
import { chromium } from 'playwright-core'
export async function open(opts = {}) {
  const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.type() + ' ' + m.text()))
  return { browser, ctx, page, errors }
}
