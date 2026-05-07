# Store-finder

Find your local Tele2 store. A small Next.js (App Router) + react-leaflet
application that lists Tele2 retail stores in Sweden and shows them on an
OpenStreetMap basemap.

## Quick start

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

## Store data

Stores are read from `data/stores.json` at build/render time.

### Refreshing data

```bash
npm run fetch-stores
```

This runs `scripts/fetch-stores.mjs`, which:

1. Fetches `https://www.tele2.se/butiker`, parses the embedded
   `__NEXT_DATA__` JSON and walks `props.pageProps` looking for an array
   of store objects.
2. Falls back to `https://www.tele2.se/sitemap.xml`, enumerates every
   `/butiker/<slug>` URL, fetches each one (rate-limited to ~3 req/sec)
   and extracts the `application/ld+json` `Store` / `LocalBusiness` block.
3. Normalizes records to a common schema and writes
   `data/stores.json`.

If the network can't reach tele2.se (geo-blocked, offline, etc.) the
script logs a clear message and **does not overwrite** the existing
seed file.

### Seed data is approximate

The committed `data/stores.json` contains **~8 hand-curated stores** with
**approximate** coordinates and placeholder street addresses, postal codes
and opening hours. The slugs are real (they correspond to live
`/butiker/<slug>` pages on tele2.se), but the address/hours fields should
not be considered authoritative. Re-run `npm run fetch-stores` from a
network egress that isn't geo-blocked (any EU IP) to get the canonical
data.

## Project layout

```
src/
  app/
    layout.tsx        # root layout, page title "Tele2 Butiker"
    page.tsx          # server component, imports data/stores.json
    globals.css
  components/
    StoreFinder.tsx   # client root, search + selection state
    StoreList.tsx     # filtered list with selected-card highlight
    StoreDetails.tsx  # name, address, phone, opening-hours table
    StoreMap.tsx      # react-leaflet map (loaded via next/dynamic, ssr:false)
  lib/
    store.ts          # Store TypeScript type
data/
  stores.json
scripts/
  fetch-stores.mjs    # scraper, see above
```

## Deploy

Targets Vercel out of the box — no extra configuration required.
