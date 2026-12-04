// The visitor's time zone decides the currency of our prices: rupees in India and its neighbours (Pakistan, Nepal,
// Bangladesh, Sri Lanka, Bhutan, Maldives), dollars elsewhere. public/made-for-you.html uses the same list, and the
// worker's emails go by the same countries (richMail in worker/src/index.ts).
// While developing, ?tz=Asia/Kolkata on any link (kept in localStorage.tz until another ?tz=) stands in for this
// computer's zone, to try both prices. Production ignores both.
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
// $9 (their PDF and PNG stay free). The gallery shows them first (see CLAUDE.md). The worker holds the same rupee
// amounts (CARD_PAISE in worker/src/index.ts) and is the one that checks a payment.
export type PaidKind = 'static' | 'video'
export const CARD_PRICE: Record<PaidKind, [number, number]> = { static: [9, 4], video: [19, 9] }
export const PAID: Record<string, PaidKind> = {
  'van-utsav-kankotri': 'static', 'sandhya-kankotri': 'static',
  'shehar-sketch-save-the-date': 'video', 'gulabi-haveli-save-the-date': 'video', 'safar-save-the-date': 'video',
  'peeli-gaadi-save-the-date': 'video', 'garden-terrace-mehndi': 'video',
}
export const cardPrice = (k: PaidKind) => price(`₹${CARD_PRICE[k][0]}`, `$${CARD_PRICE[k][1]}`)

// What a download of this design costs: the paid kind it needs, or null when it is free (every other design, and an
// animated design's PNG and PDF). Paid downloads stay unlocked in this browser once Razorpay confirmed the payment.
export const owes = (id: string, download: 'png' | 'pdf' | 'share' | 'video'): PaidKind | null => {
  const k = PAID[id]
  return k && (k === 'video') === (download === 'video') && !unlocked(id, k) ? k : null
}
const slot = (id: string, k: PaidKind) => `paid:${id}:${k}`
export function unlocked(id: string, k: PaidKind) {
  try {
    return localStorage.getItem(slot(id, k)) === '1'
  } catch {
    return false
  }
}
export const unlock = (id: string, k: PaidKind) => {
  try {
    localStorage.setItem(slot(id, k), '1')
  } catch {
    /* storage off: the payment is asked again next time */
  }
}
// The payment sent to Razorpay and not yet confirmed, kept to ask Razorpay about when the family comes back.
export const PENDING = 'paying'
export const WHATSAPP = '13145272428' // the business WhatsApp, as in public/made-for-you.html
