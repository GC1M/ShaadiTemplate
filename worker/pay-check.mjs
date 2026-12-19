// Razorpay payment checks (websites and cards) against a fake Razorpay: auto-capture racing ours, late UPI payments on an
// older order, upgrades after Keep or the design, other sites' orders, underpaid and refunded payments. Run from worker/:
//   npx wrangler d1 migrations apply shaaditemplate-sites --local
//   npx wrangler dev --port 8787 --var RAZORPAY_API:http://127.0.0.1:9911 --var RAZORPAY_KEY_ID:rzp_test_x --var RAZORPAY_KEY_SECRET:y
//   node pay-check.mjs
import http from 'node:http'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes, createHash } from 'node:crypto'

const W = new URL('.', import.meta.url).pathname
const sql = (q) => execFileSync(`${W}node_modules/.bin/wrangler`, ['d1', 'execute', 'shaaditemplate-sites', '--local', '--command', q], { cwd: W, stdio: 'pipe' })
const site = (slug, extra = {}) => {
  const key = randomBytes(24).toString('hex')
  const h = createHash('sha256').update(key).digest('hex')
  const now = Date.now()
  const cols = { premium: 0, keep_days: 5, design_paid: 0, paylink: '', ...extra }
  sql(`DELETE FROM sites WHERE slug='${slug}'`)
  sql(`INSERT INTO sites (slug, data, key_hash, ip, created, updated, premium, keep_days, design_paid, paylink) VALUES ('${slug}', '{"look":"seal","content":{}}', '${h}', '', ${now}, ${now}, ${cols.premium}, ${cols.keep_days}, ${cols.design_paid}, '${cols.paylink}')`)
  return key
}
const api = async (path, key, body) => {
  const r = await fetch(`http://127.0.0.1:8787/api/${path}`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) })
  return { status: r.status, j: await r.json() }
}

// Fake Razorpay: orders and payments by id.
const orders = {}
const pays = {}
let refuseCapture = true
const created = []
const srv = http.createServer(async (req, res) => {
  let b = ''
  for await (const c of req) b += c
  const send = (s, x) => (res.writeHead(s, { 'Content-Type': 'application/json' }), res.end(JSON.stringify(x)))
  let m
  if (req.method === 'POST' && req.url === '/v1/orders') {
    const o = { id: `order_NEW${created.length}`, status: 'created', ...JSON.parse(b) }
    orders[o.id] = o
    created.push(o)
    return send(200, o)
  }
  if ((m = /^\/v1\/orders\/(\w+)\/payments$/.exec(req.url))) return orders[m[1]] ? send(200, { items: Object.values(pays).filter((p) => p.order_id === m[1]) }) : send(400, { error: {} })
  if ((m = /^\/v1\/orders\/(\w+)$/.exec(req.url))) return orders[m[1]] ? send(200, orders[m[1]]) : send(400, { error: {} })
  if ((m = /^\/v1\/payments\/(\w+)\/capture$/.exec(req.url))) {
    const p = pays[m[1]]
    if (refuseCapture) return (p.status = 'captured'), send(400, { error: { description: 'already captured' } })
    return (p.status = 'captured'), send(200, p)
  }
  if ((m = /^\/v1\/payments\/(\w+)$/.exec(req.url))) return pays[m[1]] ? send(200, pays[m[1]]) : send(400, {})
  send(404, {})
})
await new Promise((r) => srv.listen(9911, r))
const order = (id, slug, plan, amount, payStatus, extra = {}) => {
  orders[id] = { id, amount, status: payStatus ? 'paid' : 'created', notes: { slug, plan, ...extra } }
  if (payStatus) pays[`pay_${id}`] = { id: `pay_${id}`, order_id: id, status: payStatus, amount, currency: 'INR' }
}

try {
  // 1. The reported bug: authorized in the list, capture refused (auto-capture won), payment now captured.
  order('order_A', 't-race', 'premium', 14900, 'authorized')
  let k = site('t-race', { paylink: 'order_A' })
  let r = await api('sites/t-race/premium/check', k)
  assert.equal(r.j.premium, true, '1: captured payment switches Premium on')
  console.log('1 race capture: PASS')

  // 1b. Capture accepted (auto-capture off) still works.
  refuseCapture = false
  order('order_A2', 't-race2', 'premium', 14900, 'authorized')
  k = site('t-race2', { paylink: 'order_A2' })
  r = await api('sites/t-race2/premium/check', k)
  assert.equal(r.j.premium, true, '1b')
  refuseCapture = true
  console.log('1b capture accepted: PASS')

  // 2. Keep paid and switched on, then Premium tapped: a new order for the upgrade (₹100), not "already paid".
  order('order_K', 't-keep', 'keep', 4900, 'captured')
  k = site('t-keep', { paylink: 'order_K', keep_days: 90 })
  r = await api('sites/t-keep/premium', k, { plan: 'premium', flow: 'checkout' })
  assert.ok(r.j.order, `2: an order opens (got ${JSON.stringify(r.j)})`)
  assert.equal(r.j.amount, 10000, '2: upgrade price after Keep')
  console.log('2 keep then premium: PASS')

  // 2b. Keep paid but not yet switched on: tapping Premium switches Keep on first (no lost payment).
  order('order_K2', 't-keep2', 'keep', 4900, 'captured')
  k = site('t-keep2', { paylink: 'order_K2' })
  r = await api('sites/t-keep2/premium', k, { plan: 'premium', flow: 'checkout' })
  assert.equal(r.j.keepDays, 90, '2b: Keep goes on')
  r = await api('sites/t-keep2/premium', k, { plan: 'premium', flow: 'checkout' })
  assert.equal(r.j.amount, 10000, '2b: then the upgrade opens')
  console.log('2b keep unapplied then premium: PASS')

  // 3. A late UPI payment on an older order the site no longer points at: found through the browser's list.
  order('order_OLD', 't-late', 'premium', 14900, 'captured')
  order('order_CUR', 't-late', 'premium', 14900, null)
  k = site('t-late', { paylink: 'order_CUR' })
  r = await api('sites/t-late/premium/check', k)
  assert.equal(r.j.premium, false, '3: not found without the list')
  r = await api('sites/t-late/premium/check', k, { orders: ['order_BOGUS', 'order_OLD'] })
  assert.equal(r.j.premium, true, `3: found with the list (got ${JSON.stringify(r.j)})`)
  console.log('3 late payment on older order: PASS')

  // 4. Another site's paid order sent in the list never unlocks this one.
  order('order_OTHER', 'someone-else', 'premium', 14900, 'captured')
  k = site('t-steal', { paylink: '' })
  r = await api('sites/t-steal/premium/check', k, { orders: ['order_OTHER'] })
  assert.equal(r.j.premium, false, '4: another site\'s order is refused')
  console.log('4 other site order refused: PASS')

  // 5. Underpaid order never unlocks.
  order('order_LOW', 't-low', 'premium', 4900, 'captured')
  k = site('t-low', { paylink: 'order_LOW' })
  r = await api('sites/t-low/premium/check', k)
  assert.equal(r.j.premium, false, '5: underpaid')
  console.log('5 underpaid refused: PASS')

  // 6. Design paid then Premium: a new ₹149 order.
  order('order_D', 't-design', 'design', 4900, 'captured')
  k = site('t-design', { paylink: 'order_D', design_paid: 1 })
  r = await api('sites/t-design/premium', k, { plan: 'premium', flow: 'checkout' })
  assert.equal(r.j.amount, 14900, `6: Premium opens after design (got ${JSON.stringify(r.j)})`)
  console.log('6 design then premium: PASS')

  // 7. Card video: authorized, capture refused, captured: paid.
  order('order_C', undefined, undefined, 7900, 'authorized')
  orders.order_C.notes = { template: 'shehar-sketch-save-the-date', kind: 'video' }
  orders.order_C.created_at = Math.floor(Date.now() / 1000)
  const c = await fetch('http://127.0.0.1:8787/api/cards/paid', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.9.9.9' }, body: JSON.stringify({ id: 'order_C', template: 'shehar-sketch-save-the-date', kind: 'video' }) }).then((x) => x.json())
  assert.equal(c.paid, true, `7: card paid (got ${JSON.stringify(c)})`)
  console.log('7 card race capture: PASS')
  // 8. Keep paid and Premium paid late, both in one check: both go on, Premium answered.
  order('order_K8', 't-both', 'keep', 4900, 'captured')
  order('order_P8', 't-both', 'premium', 10000, 'captured', { up: '1' })
  k = site('t-both', { paylink: 'order_K8' })
  r = await api('sites/t-both/premium/check', k, { orders: ['order_P8'] })
  assert.equal(r.j.premium, true, `8: premium on (got ${JSON.stringify(r.j)})`)
  assert.equal(r.j.keepDays, 90, '8: keep on')
  console.log('8 keep and premium in one check: PASS')

  // 9. The site's own link can't be read, but a paid order in the browser's list still goes on.
  order('order_P9', 't-down', 'premium', 14900, 'captured')
  k = site('t-down', { paylink: 'plink_GONE' })
  r = await api('sites/t-down/premium/check', k, { orders: ['order_P9'] })
  assert.equal(r.j.premium, true, `9: (got ${JSON.stringify(r.j)})`)
  r = await api('sites/t-down2/premium/check', site('t-down2', { paylink: 'plink_GONE' }))
  assert.equal(r.status, 502, '9: nothing found and the link down: 502')
  console.log('9 link down, order found: PASS')

  // 10. Part refunded below the price: not switched on.
  order('order_R', 't-refund', 'premium', 14900, 'captured')
  pays.pay_order_R.amount_refunded = 5000
  k = site('t-refund', { paylink: 'order_R' })
  r = await api('sites/t-refund/premium/check', k)
  assert.equal(r.j.premium, false, '10: part refund')
  console.log('10 part refund refused: PASS')
  console.log('ALL PASS')
} finally {
  srv.close()
}
