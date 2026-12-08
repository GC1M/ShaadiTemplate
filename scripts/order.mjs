// Record a made-for-you order closed on WhatsApp (worker mfyOrders), or list the recorded ones:
//   TEAM_UNLOCK=<team key> node scripts/order.mjs <design id> <card|set|check> <amount> <INR|USD> ["note"] [api]
//   TEAM_UNLOCK=<team key> node scripts/order.mjs --list [api]
// api: the Worker's address (default VITE_SITES_API in .env.production; for local dev, http://localhost:8787).
import { readFileSync } from 'node:fs'

const key = process.env.TEAM_UNLOCK
if (!key) throw new Error('Set TEAM_UNLOCK to the team key (the same as the ?unlock= link).')
const [a, plan, amount, currency, note = '', apiArg] = process.argv.slice(2)
const list = a === '--list'
const api = (list ? plan : apiArg) ?? readFileSync(new URL('../.env.production', import.meta.url), 'utf8').match(/^VITE_SITES_API=(.+)$/m)?.[1].trim()
const body = list ? { key, list: true } : { key, design: a, plan, amount: Number(amount), currency, note }
const r = await fetch(`${api}/api/cards/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const data = await r.json().catch(() => ({}))
if (!r.ok) throw new Error(data.error ?? `The Worker answered ${r.status}.`)
if (list) for (const o of data.orders) console.log(`${new Date(o.at).toISOString().slice(0, 10)}  ${o.design}  ${o.plan}  ${o.amount} ${o.currency}  ${o.note}`)
else console.log('Recorded.')
