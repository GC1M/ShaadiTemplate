// One-time codes for a family who had trouble paying (worker cardCoupon): each unlocks one paid design's download once.
//   TEAM_UNLOCK=<team key> node scripts/coupon.mjs [count] [api]
// count: 1 to 20 (default 1). api: the Worker's address (default VITE_SITES_API in .env.production; for local dev,
// http://localhost:8787). Send the family the code; they tap "Have a code?" in the pay dialog.
import { readFileSync } from 'node:fs'

const key = process.env.TEAM_UNLOCK
if (!key) throw new Error('Set TEAM_UNLOCK to the team key (the same as the ?unlock= link).')
const n = Number(process.argv[2] ?? 1)
const api = process.argv[3] ?? readFileSync(new URL('../.env.production', import.meta.url), 'utf8').match(/^VITE_SITES_API=(.+)$/m)?.[1].trim()
const r = await fetch(`${api}/api/cards/coupons`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, n }) })
const data = await r.json().catch(() => ({}))
if (!r.ok) throw new Error(data.error ?? `The Worker answered ${r.status}.`)
console.log(data.codes.join('\n'))
