# Overlap Roofing website

An interactive roofing site: visitors put a roof on a 3D house, see a rough price, and send it over.

This is a sample website. The company, phone number and prices are examples.

## Run it

- `npm install` once
- `npm run dev` to work on it
- `npm run build` then `npm start` to run the finished site at http://localhost:4173

Enquiries sent locally are saved in `enquiries/enquiries.jsonl`. That folder is never served or committed.

## Before launch

Everything here is in `site.config.js`.

1. Business name, phone, email, address and hours. The current name and number are stand-ins.
2. `pricing`: the rates are examples. The calculator, services list, example roofs and "Finished" price all follow them.
3. `stages` and `faq`: check that they match how the company really works.
4. `reviews`: add real ones and the section appears. It is hidden while empty.
5. `url`, then `live: true`. Until then search engines are told not to index the site.

If the name changes, also update `public/site.webmanifest`, then run `npm run dev -- --port 5199` and `node dev/images.mjs` to redraw the share image.

## Hosting

- **Netlify**: `netlify.toml` is ready. Turn on form detection in the site settings, then send a test enquiry.
- **Any Node host**: build, then `npm start`. Set `PORT` if needed.
- A plain static host will not store enquiries. The form says so to the visitor instead of pretending.

## Where things are

- `src/scene/`: the 3D house, roofs, scaffold, skip, crew and the day-by-day timeline (`build.js`)
- `src/ui/`: price card, scroll section, menu, form
- `build/html.js`: turns `site.config.js` into finished HTML
- `dev/`: image rendering (`images.mjs`), checks (`check.mjs`), speed test (`speed.mjs`)
