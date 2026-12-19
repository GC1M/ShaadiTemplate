import { paid as gaPaid, track } from './analytics'
import { api } from './site/api'
import { checkoutJs, keepPremiumCode, SET_PRICE, unlock, type PaidKind } from './price'

// Buying a matching set (SETS, price.ts) together, in rupees: one Razorpay order for SET_PRICE (worker kind "set"). The
// confirmed payment answers with an ST- code for each card (already used for its design) and a PR- code for the website;
// this browser keeps them like any card payment, so the cards open unlocked (the names are tied on first open) and the
// site editor's Premium box already holds the website code.
type Done = { paid: boolean; set?: { cards: { template: string; kind: string; code: string }[]; site: string } }
const KEY = 'setorder'
const mine = (id: string, v: Done['set'], value: number) => {
  for (const c of v!.cards) unlock(c.template, c.kind as PaidKind, c.code)
  keepPremiumCode(v!.site)
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* storage off */
  }
  gaPaid(id, 'set', 'set', value, 'INR', {})
}
const confirm = async (set: string, id: string, sig?: string) => {
  let v: Done | undefined
  for (let i = 0; i < 3 && !v?.paid; i++) {
    if (i) await new Promise((d) => setTimeout(d, 1500 * i))
    v = await api<Done>('cards/paid', { method: 'POST', body: { id, ...(sig && { sig }), template: set, kind: 'set' } }).catch(() => undefined)
  }
  if (!v?.paid || !v.set) throw new Error('Your payment was received but could not be confirmed just now. Open this page again in a minute and the set unlocks.')
  mine(id, v.set, SET_PRICE)
}
// A set order the page lost the answer to (UPI app switch, closed tab): asked again when the gallery opens.
export async function resumeSet() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { set: string; id: string } | null
    if (!o) return false
    await confirm(o.set, o.id)
    return true
  } catch {
    return false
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
