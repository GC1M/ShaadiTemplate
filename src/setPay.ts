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
// The set orders this browser opened in the last two days, newest first (an older version kept one object). Each Pay opens
// a new order, so a UPI payment that finishes late on an earlier one is still found when the gallery opens.
type Opened = { set: string; id: string; at?: number }
const opened = (): Opened[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    // One from the older version has no time: it is stamped now, so it is asked about for two more days, then dropped.
    return (Array.isArray(v) ? v : [v]).filter((o): o is Opened => typeof o?.set === 'string' && typeof o?.id === 'string').map((o) => ({ ...o, at: o.at ?? Date.now() })).filter((o) => Date.now() - o.at < 2 * 864e5)
  } catch {
    return []
  }
}
const saveOpened = (list: Opened[]) => {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(0, 5)))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage off */
  }
}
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
// order: the order this payment was for, dropped from the ones kept to ask about (another paid order for the same set
// stays, so a double payment is still seen and can be refunded).
const mine = (set: string, id: string, order: string, v: NonNullable<Done['set']>, value: number) => {
  keep(set, v.token, v.cards, v.site, null)
  saveOpened(opened().filter((o) => o.id !== order))
  gaPaid(id, 'set', 'set', value, 'INR', {})
}
// tries: six over about 20 seconds right after paying (Razorpay can take a few to settle a UPI payment); one for an order
// asked again later, so an order left unpaid costs a single call per visit.
const confirm = async (set: string, id: string, order: string, sig?: string, tries = 6) => {
  let v: Done | undefined
  for (let i = 0; i < tries && !v?.paid; i++) {
    if (i) await new Promise((d) => setTimeout(d, 1500 * i))
    v = await api<Done>('cards/paid', { method: 'POST', body: { id, ...(sig && { sig }), template: set, kind: 'set' } }).catch(() => undefined)
  }
  if (!v?.paid || !v.set) throw new Error('Your payment was received but could not be confirmed just now. Open this page again in a minute and the set unlocks.')
  mine(set, id, order, v.set, SET_PRICE)
}
// A set order the page lost the answer to (UPI app switch, closed tab): asked again when the gallery opens.
export async function resumeSet() {
  const list = opened()
  saveOpened(list) // drops the ones over two days old
  for (const o of list) {
    try {
      await confirm(o.set, o.id, o.id, undefined, 1)
      return o.set
    } catch {
      /* not paid (yet) */
    }
  }
  return ''
}
export async function paySet(set: string): Promise<void> {
  track('pay_click', { kind: 'set', template: set, rupees: true, item_id: set, value: SET_PRICE, currency: 'INR' })
  if (!(await checkoutJs())) throw new Error('The payment could not open. Please try again, or message us on WhatsApp.')
  const r = await api<{ order: string; key: string }>('cards/pay', { method: 'POST', body: { template: set, kind: 'set', flow: 'checkout' } })
  saveOpened([{ set, id: r.order, at: Date.now() }, ...opened()])
  await new Promise<void>((done, fail) => {
    const rz = new window.Razorpay!({
      key: r.key,
      order_id: r.order,
      name: 'ShaadiTemplate',
      description: 'Matching set',
      theme: { color: '#5b1a2b' },
      handler: (res: { razorpay_payment_id: string; razorpay_signature: string }) => confirm(set, res.razorpay_payment_id, r.order, res.razorpay_signature).then(done, fail),
      modal: { ondismiss: () => (track('checkout_dismiss', { kind: 'set', template: set }), fail(new Error(''))) },
    })
    rz.on('payment.failed', () => track('pay_failed', { kind: 'set', template: set }))
    rz.open()
  })
}
