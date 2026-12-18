// Fails when a value copied across files that can't import each other (app, static pages, Worker, themed sites)
// drifts: the copy-protection host check, the GA and Clarity IDs, the rupee countries and the days a website is kept.
//
//   node scripts/constants-check.mjs        (CI runs this)
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = (f) => readFileSync(f, 'utf8')
const one = (f, re) => {
  const m = read(f).match(re)
  assert(m, `${f}: ${re} not found`)
  return m[1]
}

// Copy-protection host check: the app and the themed websites.
assert.equal(
  one('public/microsites/fill.js', /if \((\/.*?\/)\.test\(h\)\)/),
  one('src/main.tsx', /if \(!(\/.*?\/)\.test\(location\.hostname\)\)/),
  'host check differs between src/main.tsx and public/microsites/fill.js',
)

// Analytics IDs: static pages (public/analytics.js) and the app build (.env.production). Values are not printed.
assert(one('.env.production', /^VITE_GA_ID=(.+)$/m) === one('public/analytics.js', /var GA = '([^']+)'/), 'GA ID differs between .env.production and public/analytics.js')
assert(one('.env.production', /^VITE_CLARITY_ID=(.+)$/m) === one('public/analytics.js', /var CLARITY = '([^']+)'/), 'Clarity ID differs between .env.production and public/analytics.js')

// Rupee prices: time zones in the app (src/price.ts) and made-for-you page, countries in the Worker's email.
const zones = one('src/price.ts', /const rupeeZone = (\/.*?\/)\.test\(TZ\)/)
assert.equal(one('public/made-for-you.html', /var rupees = (\/.*?\/)\.test\(tz\)/), zones, 'rupee time zones differ between src/price.ts and public/made-for-you.html')
const COUNTRY = { Kolkata: 'IN', Calcutta: 'IN', Karachi: 'PK', Kathmandu: 'NP', Katmandu: 'NP', Dhaka: 'BD', Dacca: 'BD', Colombo: 'LK', Thimphu: 'BT', Thimbu: 'BT', Maldives: 'MV' }
const fromZones = [...new Set(zones.match(/[A-Z][a-z]+/g).filter((z) => z !== 'Asia' && z !== 'Indian').map((z) => COUNTRY[z] ?? z))].sort()
const worker = one('worker/src/index.ts', /\[([^\]]+)\]\.includes\(m\.country\)/).match(/[A-Z]{2}/g).sort()
assert.deepEqual(worker, fromZones, 'rupee countries in worker/src/index.ts differ from the time zones in src/price.ts')
assert.deepEqual(one('src/price.ts', /\[([^\]]+)\]\.includes\(country\)/).match(/[A-Z]{2}/g).sort(), worker, 'rupee countries in src/price.ts (the IP-country fallback) differ from worker/src/index.ts')

// Days a website is kept after its last event: the Worker deletes, everything else says when. A free site is kept
// FREE_DAYS, one with the Keep plan KEEP_PAID_DAYS, so a page may name either.
const free = one('worker/src/index.ts', /const FREE_DAYS = (\d+)/)
const paid = one('worker/src/index.ts', /const KEEP_PAID_DAYS = (\d+)/)
assert.equal(one('src/site/SiteEditor.tsx', /const keepUntil = \(events: Content\['events'\], days = (\d+)\)/), free, 'keepUntil in src/site/SiteEditor.tsx differs from FREE_DAYS')
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
for (const f of [...walk('src'), ...walk('public')].filter((f) => /\.(tsx?|html|txt)$/.test(f)))
  for (const [, n] of read(f).matchAll(/(\d+) days after (?:your|the|its|their) (?:last|final|walima)/g))
    assert(n === free || n === paid, `${f} says ${n} days, FREE_DAYS is ${free} and KEEP_PAID_DAYS is ${paid}`)

console.log('Shared constants match across the app, static pages, themed sites and the Worker')

// Card download prices: both tiers in the app (LIVE then AFTER in src/price.ts) and Worker (OFFER_PAISE then FULL_PAISE).
for (const kind of ['static', 'video']) {
  const apps = [...read('src/price.ts').matchAll(new RegExp(`${kind}: \\[(\\d+), \\d+\\]`, 'g'))].map((m) => Number(m[1]))
  const workers = [...read('worker/src/index.ts').matchAll(new RegExp(`${kind}: (\\d+)00[,\\s}]`, 'g'))].map((m) => Number(m[1]))
  assert.equal(apps.length, 2, `src/price.ts should list offer then full rupees for ${kind}`)
  assert.equal(workers.length, 2, `worker/src/index.ts should list offer then full paise for ${kind}`)
  assert.equal(workers[0], apps[0], `${kind} offer price differs between src/price.ts and worker/src/index.ts`)
  assert.equal(workers[1], apps[1], `${kind} full price differs between src/price.ts and worker/src/index.ts`)
}
assert.equal(one('src/price.ts', /export const OFFER_ENDS = '([^']+)'/), one('worker/src/index.ts', /const OFFER_ENDS = Date\.parse\('([^']+)'\)/), 'OFFER_ENDS differs between src/price.ts and worker/src/index.ts')
