// The visitor's time zone decides the currency of our prices: rupees in India and its neighbours (Pakistan, Nepal,
// Bangladesh, Sri Lanka, Bhutan, Maldives), dollars elsewhere. public/made-for-you.html uses the same list, and the
// worker's emails go by the same countries (richMail in worker/src/index.ts).
// While developing, ?tz=Asia/Kolkata on any link (kept in localStorage.tz until another ?tz=) stands in for this
// computer's zone, to try both prices. Production ignores both.
import { api } from './site/api'

const devZone = () => {
  try {
    if (!import.meta.env.DEV) return null
    const asked = new URLSearchParams(location.search).get('tz')
    if (asked) localStorage.setItem('tz', asked)
    return localStorage.getItem('tz')
  } catch {
    return null
  }
}
export const TZ = devZone() || (Intl.DateTimeFormat().resolvedOptions().timeZone ?? '')
export const RUPEES = /^(Asia\/(Kolkata|Calcutta|Karachi|Kathmandu|Katmandu|Dhaka|Dacca|Colombo|Thimphu|Thimbu)|Indian\/Maldives)$/.test(TZ)
export const price = (inr: string, usd: string) => (RUPEES ? inr : usd)

// Designs that cost money to download: a static card (PDF, PNG and Send) is ₹9 or $4, the animated ones' MP4 ₹19 or
// $9 (an animated card's image and PDF stay free). The gallery shows them first (see CLAUDE.md). The worker holds the same rupee
// amounts (CARD_PAISE in worker/src/index.ts) and is the one that checks a payment.
export type PaidKind = 'static' | 'video'
export const CARD_PRICE: Record<PaidKind, [number, number]> = { static: [9, 4], video: [19, 9] }
export const PAID: Record<string, PaidKind> = {
  'van-utsav-kankotri': 'static', 'sandhya-kankotri': 'static', 'raj-mahel-kankotri': 'static',
  'shehar-sketch-save-the-date': 'video', 'gulabi-haveli-save-the-date': 'video', 'safar-save-the-date': 'video',
  'peeli-gaadi-save-the-date': 'video', 'garden-terrace-mehndi': 'video',
}
export const cardPrice = (k: PaidKind) => price(`₹${CARD_PRICE[k][0]}`, `$${CARD_PRICE[k][1]}`)

// What a download of this design costs: the paid kind it needs, or null when it is free (every other design). Paid downloads stay unlocked in this browser once Razorpay confirmed the payment.
export const owes = (id: string, download: 'png' | 'pdf' | 'share' | 'video'): PaidKind | null => {
  const k = PAID[id]
  return k && (k === 'video') === (download === 'video') && !unlocked(id, k) ? k : null
}
const slot = (id: string, k: PaidKind) => `paid:${id}:${k}`
export function unlocked(id: string, k: PaidKind) {
  try {
    return localStorage.getItem('paid:team') === '1' || !!localStorage.getItem(slot(id, k))
  } catch {
    return false
  }
}
// Kept as the Razorpay link id that paid for it (older unlocks kept '1'), so the card's edit link can carry the payment
// to another device (draftLink.ts), which asks the worker again before unlocking.
export const unlock = (id: string, k: PaidKind, paidBy = '1') => {
  try {
    localStorage.setItem(slot(id, k), paidBy)
  } catch {
    /* storage off: the payment is asked again next time */
  }
}
export function paidBy(id: string) {
  try {
    const v = PAID[id] && localStorage.getItem(slot(id, PAID[id]))
    return v && /^plink_[A-Za-z0-9]+$/.test(v) ? v : undefined
  } catch {
    return undefined
  }
}
// The team's free downloads: a link with ?unlock=<key> sends the key to the Worker (TEAM_UNLOCK) and, if it is right,
// unlocks every paid design in this browser. The key is taken off the address first, so it is not kept in history or sent on.
export function teamUnlock() {
  const q = new URLSearchParams(location.search)
  const key = q.get('unlock')
  if (!key) return
  q.delete('unlock')
  history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash)
  api<{ ok: boolean }>('cards/unlock', { method: 'POST', body: { key } }).then(
    (r) => {
      if (!r.ok) return alert('That unlock key is not right.')
      try {
        localStorage.setItem('paid:team', '1') // every paid design, including ones added later (unlocked)
      } catch {
        return alert('This browser blocks storage, so the unlock cannot be kept.')
      }
      alert('Paid downloads are unlocked in this browser.')
    },
    () => alert('Could not check the unlock key just now. Please try again.'),
  )
}
// The payment sent to Razorpay and not yet confirmed, kept to ask Razorpay about when the family comes back.
export const PENDING = 'paying'
export const WHATSAPP = '13145272428' // the business WhatsApp, as in public/made-for-you.html
