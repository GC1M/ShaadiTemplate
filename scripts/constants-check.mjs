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
const zones = one('src/price.ts', /const RUPEES = (\/.*?\/)\.test\(TZ\)/)
assert.equal(one('public/made-for-you.html', /var rupees = (\/.*?\/)\.test\(tz\)/), zones, 'rupee time zones differ between src/price.ts and public/made-for-you.html')
const COUNTRY = { Kolkata: 'IN', Calcutta: 'IN', Karachi: 'PK', Kathmandu: 'NP', Katmandu: 'NP', Dhaka: 'BD', Dacca: 'BD', Colombo: 'LK', Thimphu: 'BT', Thimbu: 'BT', Maldives: 'MV' }
const fromZones = [...new Set(zones.match(/[A-Z][a-z]+/g).filter((z) => z !== 'Asia' && z !== 'Indian').map((z) => COUNTRY[z] ?? z))].sort()
const worker = one('worker/src/index.ts', /\[([^\]]+)\]\.includes\(m\.country\)/).match(/[A-Z]{2}/g).sort()
assert.deepEqual(worker, fromZones, 'rupee countries in worker/src/index.ts differ from the time zones in src/price.ts')

// Days a website is kept after its last event: the Worker deletes, everything else says when.
const keep = one('worker/src/index.ts', /const KEEP_DAYS = (\d+)/)
assert.equal(one('src/site/SiteEditor.tsx', /setUTCDate\(d\.getUTCDate\(\) \+ (\d+)\)/), keep, 'keepUntil in src/site/SiteEditor.tsx differs from KEEP_DAYS')
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
for (const f of [...walk('src'), ...walk('public')].filter((f) => /\.(tsx?|html|txt)$/.test(f)))
  for (const [, n] of read(f).matchAll(/(\d+) days after (?:your|the|its|their) (?:last|final|walima)/g))
    assert.equal(n, keep, `${f} says ${n} days, KEEP_DAYS is ${keep}`)

console.log('Shared constants match across the app, static pages, themed sites and the Worker')

// Card download prices: rupees in the app (CARD_PRICE in src/price.ts) and, in paise, in the Worker (CARD_PAISE), which sets the amount.
for (const kind of ['static', 'video']) {
  const app = one('src/price.ts', new RegExp(`${kind}: \\[(\\d+), \\d+\\]`))
  assert.equal(Number(one('worker/src/index.ts', new RegExp(`${kind}: (\\d+)00[,\\s}]`))), Number(app), `${kind} card price differs between src/price.ts and worker/src/index.ts`)
}
