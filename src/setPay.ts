import { paid as gaPaid, track } from './analytics'
import { api } from './site/api'
import { checkoutJs, heldBy, keepPremiumCode, keepSetLock, SET_PRICE, setLock, unlock, type PaidKind } from './price'

// Buying a matching set (SETS, price.ts) together, in rupees: one Razorpay order for SET_PRICE (worker kind "set"). The
// confirmed payment answers with an ST- code for each card (already used for its design), a PR- code for the website and
// the set's link token (shaaditemplate.com/?set=<token>, also emailed), which opens the same set on any device
// (openSetLink). The couple's names are fixed for all three at the first download (price.ts fixSet) or the website code.
type Piece = { template: string; kind: string; code: string }
type Done = { paid: boolean; set?: { cards: Piece[]; site: string; token: string } }
const KEY = 'setorder'
// Keeps a set's unlocks in this browser: each card waits for the set's names ("<code>|set"), unless it already holds
// this code tied to names; the website code waits in the site editor's Premium box.
const keep = (set: string, token: string, cards: Piece[], site: string, names: string | null, siteUsed = false) => {
  for (const c of cards) if (heldBy(c.template, c.kind as PaidKind) !== c.code) unlock(c.template, c.kind as PaidKind, `${c.code}|set`)
  if (!siteUsed) keepPremiumCode(site)
  keepSetLock(set, { token, names: names ?? setLock(set)?.names ?? null })
}
// The set link opened (?set=<token>): asks the Worker for the set and keeps it here. Returns the set's id.
export async function openSetLink(token: string) {
  const r = await api<{ set: string; names: string | null; cards: Piece[]; site: string; siteUsed: boolean }>('sets/open', { method: 'POST', body: { token } })
  keep(r.set, token, r.cards, r.site, r.names, r.siteUsed)
  return r.set
}
const mine = (set: string, id: string, v: NonNullable<Done['set']>, value: number) => {
  keep(set, v.token, v.cards, v.site, null)
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* storage off */
  }
  gaPaid(id, 'set', 'set', value, 'INR', {})
}
const confirm = async (set: string, id: string, sig?: string) => {
  let v: Done | undefined
  for (let i = 0; i < 6 && !v?.paid; i++) {
    if (i) await new Promise((d) => setTimeout(d, 1500 * i))
    v = await api<Done>('cards/paid', { method: 'POST', body: { id, ...(sig && { sig }), template: set, kind: 'set' } }).catch(() => undefined)
  }
  if (!v?.paid || !v.set) throw new Error('Your payment was received but could not be confirmed just now. Open this page again in a minute and the set unlocks.')
  mine(set, id, v.set, SET_PRICE)
}
// A set order the page lost the answer to (UPI app switch, closed tab): asked again when the gallery opens.
export async function resumeSet() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { set: string; id: string } | null
    if (!o) return ''
    await confirm(o.set, o.id)
    return o.set
  } catch {
    return ''
  }
}
export async function paySet(set: string): Promise<void> {
  track('pay_click', { kind: 'set', template: set, rupees: true, item_id: set, value: SET_PRICE, currency: 'INR' })
  if (!(await checkoutJs())) throw new Error('The payment could not open. Please try again, or message us on WhatsApp.')
  const r = await api<{ order: string; key: string }>('cards/pay', { method: 'POST', body: { template: set, kind: 'set', flow: 'checkout' } })
  try {
    localStorage.setItem(KEY, JSON.stringify({ set, id: r.order }))
  } catch {
    /* storage off */
  }
  await new Promise<void>((done, fail) => {
    const rz = new window.Razorpay!({
      key: r.key,
      order_id: r.order,
      name: 'ShaadiTemplate',
      description: 'Matching set',
      theme: { color: '#5b1a2b' },
      handler: (res: { razorpay_payment_id: string; razorpay_signature: string }) => confirm(set, res.razorpay_payment_id, res.razorpay_signature).then(done, fail),
      modal: { ondismiss: () => (track('checkout_dismiss', { kind: 'set', template: set }), fail(new Error(''))) },
    })
    rz.on('payment.failed', () => track('pay_failed', { kind: 'set', template: set }))
    rz.open()
  })
}
