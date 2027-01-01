import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { fill, robots, sitemap } from './build/html.js'
import { handleEnquiry } from './build/enquiries.js'

const site = {
  name: 'site',
  transformIndexHtml: { order: 'pre', handler: (html) => fill(html) },
  configureServer(server) {
    server.middlewares.use((req, res, next) => (req.method === 'POST' && req.url === '/' ? handleEnquiry(req, res) : next()))
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots() })
    const map = sitemap()
    if (map) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: map })
  },
}

const page = (f) => resolve(import.meta.dirname, f)
export default defineConfig({
  appType: 'mpa',
  plugins: [site],
  build: { target: 'es2022', rollupOptions: { input: ['index.html', 'privacy.html', 'terms.html', '404.html'].map(page) } },
})
