// The visitor's time zone decides the currency of our prices: rupees in India and its neighbours (Pakistan, Nepal,
// Bangladesh, Sri Lanka, Bhutan, Maldives), dollars elsewhere. public/made-for-you.html uses the same list, and the
// worker's emails go by the same countries (richMail in worker/src/index.ts).
// While developing, ?tz=Asia/Kolkata on any link (kept in localStorage.tz until another ?tz=) stands in for this
// computer's zone, to try both prices. Production ignores both.
import { say } from './ui'
import { toPlain } from './card/plain'
import { api } from './site/api'
import { samplePages, templateById, typedCover, type TypedCover } from './templates'
import type { Invite } from './types'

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
// A phone with the wrong time zone, or a privacy browser that reports UTC, still gets rupees in India: the server's
// view of the visitor's country is asked once and kept in localStorage.rupees ('1' or '0'); the page reloads once
// if that turns the prices to rupees. public/made-for-you.html reads the same key.
const rupeeZone = /^(Asia\/(Kolkata|Calcutta|Karachi|Kathmandu|Katmandu|Dhaka|Dacca|Colombo|Thimphu|Thimbu)|Indian\/Maldives)$/.test(TZ)
const kept = () => {
  try {
    return localStorage.getItem('rupees')
  } catch {
    return null
  }
}
export const RUPEES = rupeeZone || kept() === '1'
if (!rupeeZone && kept() === null && !import.meta.env.DEV)
  api<{ country: string }>('country')
    .then(({ country }) => {
      const inr = ['IN', 'PK', 'NP', 'BD', 'LK', 'BT', 'MV'].includes(country)
      localStorage.setItem('rupees', inr ? '1' : '0')
      if (inr) location.reload()
    })
    .catch(() => {})
export const price = (inr: string, usd: string) => (RUPEES ? inr : usd)

type Checkout = { open(): void; on(event: string, fn: (r: never) => void): void }
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => Checkout
  }
}
// Razorpay's Checkout script, loaded when Pay is tapped (not before, so the page stays light). False if it can't load
// within 8 seconds: Pay then falls back to Razorpay's own payment page.
export const checkoutJs = () =>
  window.Razorpay
    ? Promise.resolve(true)
    : new Promise<boolean>((done) => {
        document.head.appendChild(Object.assign(document.createElement('script'), { src: 'https://checkout.razorpay.com/v1/checkout.js', async: true, onload: () => done(!!window.Razorpay), onerror: () => done(false) }))
        setTimeout(() => done(false), 8000)
      })

// Wedding website designs that cost DESIGN_PRICE (THEME_PRICE with Premium, for a set): publishing and editing are free, guests can open the
// site once it is paid. The Worker's PAID_SITES and THEME_PAISE say the same (keep them in step); sites made before
// 19 Dec 2026 keep these designs free. Dollars go by WhatsApp, as Premium does.
export { PAID_SITES } from './site/designs'
export const THEME_PRICE = price('₹199', '$12')
// The design alone (no Premium): guests can open the site once this is paid (worker DESIGN_PAISE, plan "design"). Premium is
// a separate upgrade after it. THEME_PRICE stays the price of the design with Premium (a set, or both at once).
export const DESIGN_PRICE = price('₹49', '$4')

// Designs that cost money to download. INR intro prices run until OFFER_ENDS (midnight India time): ₹19 / ₹9 while
// the offer is live, then ₹79 (video MP4) / ₹39 (static PDF, PNG, Send). USD stays $9 / $4 either way (decision pending).
// An animated card's image and PDF stay free. The gallery shows paid designs first (see CLAUDE.md). The worker holds the
// same rupee amounts (CARD_PAISE in worker/src/index.ts) and is the one that checks a payment.
// 'mark' is not a design's download: it is the ₹9 that removes the small "shaaditemplate.com" mark from a free design's card (rupees only).
export type PaidKind = 'static' | 'video' | 'mark'
// Keep in sync with worker/src/index.ts (OFFER_ENDS + CARD_PAISE). Midnight IST tonight.
export const OFFER_ENDS = '2026-12-09T00:00:00+05:30'
export const offerLive = (at = Date.now()) => at < Date.parse(OFFER_ENDS)
const LIVE: Record<PaidKind, [number, number]> = { static: [9, 4], video: [19, 9], mark: [9, 0] }
const AFTER: Record<PaidKind, [number, number]> = { static: [39, 4], video: [79, 9], mark: [9, 0] }
export const CARD_PRICE: Record<PaidKind, [number, number]> = LIVE
export const afterPrice = (k: PaidKind) => price(`₹${AFTER[k][0]}`, `$${AFTER[k][1]}`)
// No prototype, so an id like __proto__ from a made-up link finds nothing.
export const PAID: Record<string, PaidKind> = Object.assign(Object.create(null), {
  'van-utsav-kankotri': 'static', 'sandhya-kankotri': 'static', 'raj-mahel-kankotri': 'static', 'peeli-gaadi-wedding': 'static',
  'shehar-sketch-save-the-date': 'video', 'gulabi-haveli-save-the-date': 'video',
  'peeli-gaadi-save-the-date': 'video', 'garden-terrace-mehndi': 'video', 'missing-puzzle-save-the-date': 'video',
  'lake-palace-save-the-date': 'video', 'meet-the-couple-save-the-date': 'video', 'tic-tac-toe-save-the-date': 'video', 'two-cities-save-the-date': 'video',
  'power-couple-save-the-date': 'video', 'we-are-next-save-the-date': 'video', 'phoolon-ki-haldi-invitation': 'video',
  'marigold-haldi-invitation': 'video', 'meadow-haldi-invitation': 'video', 'archway-haldi-invitation': 'video', 'yellow-lawn-haldi-invitation': 'video',
  'mehendi-mehfil': 'video', 'two-cities-line-art-save-the-date': 'video', 'two-cities-diagonal-save-the-date': 'video',
  'shehar-sketch-wedding': 'static',
})
// A video paid in rupees can opt in to keeping the small "shaaditemplate.com" mark on every frame for CREDIT_OFF rupees less
// (CREDIT_PAISE in worker/src/index.ts). The worker confirms the choice with the payment; the browser keeps it per design.
export const CREDIT_OFF = 9
// A free design's card carries the small "shaaditemplate.com" mark until the family pays MARK_PRICE (worker CARD_PAISE.mark) to
// remove it, per design, in rupees only (elsewhere the checkbox stays free). Paid designs are not asked: their ending is the
// opt-in above. unlocked(inv, 'mark') is true once paid here (or by the team key).
export const MARK_PRICE = 9
export const markLocked = (inv: Invite) => RUPEES && !PAID[inv.templateId] && !unlocked(inv, 'mark')
const creditSlot = (id: string) => `credit:${id}`
export const hasCredit = (id: string) => {
  try {
    return localStorage.getItem(creditSlot(id)) === '1' && localStorage.getItem('paid:team') !== '1'
  } catch {
    return false
  }
}
// Kept or cleared by each confirmed payment: a later payment without the mark (new names) gives a clean video.
export const setCredit = (id: string, on: boolean) => {
  try {
    if (on) localStorage.setItem(creditSlot(id), '1')
    else localStorage.removeItem(creditSlot(id))
  } catch {
    /* storage off: nothing kept, the video comes out clean */
  }
}
// Premium for the couple's wedding website added at the card pay step, in rupees only, instead of the full Premium price
// (BUNDLE_PAISE in worker/src/index.ts). The confirmed payment answers with a one-time PR- code, which this browser keeps
// until the site editor's Premium section redeems it.
export const BUNDLE_PRICE = 99
const BUNDLE_SLOT = 'premiumcode'
export const premiumCode = () => {
  try {
    return localStorage.getItem(BUNDLE_SLOT) ?? ''
  } catch {
    return ''
  }
}
export const keepPremiumCode = (code?: string) => {
  try {
    if (code) localStorage.setItem(BUNDLE_SLOT, code)
  } catch {
    /* storage off: the code is also shown and emailed */
  }
}
export const forgetPremiumCode = () => {
  try {
    localStorage.removeItem(BUNDLE_SLOT)
  } catch {
    /* storage off */
  }
}
export const CURRENCY = RUPEES ? 'INR' : 'USD'
// The number behind cardPrice, for analytics (main currency unit, intro offer included).
export const cardValue = (k: PaidKind) => (offerLive() ? LIVE[k] : AFTER[k])[RUPEES ? 0 : 1]
export const cardPrice = (k: PaidKind) => {
  const [inr, usd] = offerLive() ? LIVE[k] : AFTER[k]
  return price(`₹${inr}`, `$${usd}`)
}

// A matching set: one painted look across a save the date, a wedding invitation and a wedding website. Each piece can be
// bought on its own at its own price, or all three together for SET_PRICE (rupees only, worker kind "set", src/setPay.ts). site is a
// website design id (src/site/designs.ts), cover its opening screen, shots screenshots further down the site
// (public/site-art/<site>/reel-N.webp) that the gallery's website tile scrolls through below the cover.
export const SETS = [
  { id: 'shehar-sketch', name: 'Shehar Sketch', cards: ['shehar-sketch-save-the-date', 'shehar-sketch-wedding'], site: 'shehar-sketch', cover: '/microsites/shehar-sketch/cover.webp', shots: ['reel-1', 'reel-2', 'reel-3'] },
  { id: 'peeli-gaadi', name: 'Peeli Gaadi', cards: ['peeli-gaadi-save-the-date', 'peeli-gaadi-wedding'], site: 'peeli-gaadi', cover: '/microsites/peeli-gaadi/cover.webp', shots: ['reel-1', 'reel-2', 'reel-3'] },
] as const
export const SET_PRICE = 199 // keep equal to the Worker's FULL_PAISE.set
// What the three pieces cost apart less SET_PRICE (video + invitation + website at their full prices), in rupees.
export const setSaving = (set: (typeof SETS)[number]) => set.cards.reduce((n, id) => n + cardValue(PAID[id]), 0) + 199 - SET_PRICE
// A set bought together (src/setPay.ts): this browser keeps its link token and, once fixed, the couple's names ("a|b",
// as setPair gives them, the Worker's pairKey) under setlock:<set id>. Each of its cards holds "<ST- code>|set" until
// its first download, which fixes the names for the whole set (on the Worker too, so every device and the website
// follow) and turns the card's own unlock into the usual "<code>|<names>".
export const setPair = (n: [string, string] | null) => {
  const v = n?.map((x) => x.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim())
  return v && v[0] && v[1] ? v.sort().join('|') : ''
}
type SetLock = { token: string; names: string | null }
export const setLock = (id: string): SetLock | null => {
  try {
    return JSON.parse(localStorage.getItem(`setlock:${id}`) ?? 'null')
  } catch {
    return null
  }
}
export const keepSetLock = (id: string, lock: SetLock) => {
  try {
    localStorage.setItem(`setlock:${id}`, JSON.stringify(lock))
  } catch {
    /* storage off: the set link opens it again */
  }
}
// A set card still waiting for the set's names: unlocked once the family's own names are on it and they are the set's
// (or the set has none fixed yet). Sample names never count.
const setOk = (inv: Invite) => {
  const lock = setLock(setOf(inv.templateId)?.id ?? '')
  const pair = setPair(cardCouple(inv))
  return !!lock && !!pair && (!lock.names || lock.names === pair)
}
// This card's set already has other names fixed: the editor says so instead of only asking to pay.
export const setOther = (inv: Invite) => {
  const k = PAID[inv.templateId]
  const lock = setLock(setOf(inv.templateId)?.id ?? '')
  try {
    return !!k && !!lock?.names && (localStorage.getItem(slot(inv.templateId, k)) ?? '').endsWith('|set') && setPair(cardCouple(inv)) !== lock.names ? lock.names.split('|').map((n) => n.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())).join(' & ') : ''
  } catch {
    return ''
  }
}
// The first download of a set card: fixes the set's names on the Worker (the first device wins; the answer is the names
// fixed) and this card's unlock to them. False when the set already holds other names.
export async function fixSet(inv: Invite) {
  const set = setOf(inv.templateId)
  const lock = set && setLock(set.id)
  const k = PAID[inv.templateId]
  const v = k && localStorage.getItem(slot(inv.templateId, k))
  if (!set || !lock || !k || !v?.endsWith('|set')) return true
  const couple = cardCouple(inv)
  const pair = setPair(couple)
  if (!pair) return false
  if (!lock.names) {
    const r = await api<{ names: string | null }>('sets/open', { method: 'POST', body: { token: lock.token, names: couple } })
    lock.names = r.names
    keepSetLock(set.id, lock)
  }
  if (lock.names !== pair) return false
  localStorage.setItem(slot(inv.templateId, k), `${v.split('|')[0]}|${coupleNames(inv)}`)
  return true
}
export const setWaits = (inv: Invite) => {
  const k = PAID[inv.templateId]
  try {
    return !!k && (localStorage.getItem(slot(inv.templateId, k)) ?? '').endsWith('|set')
  } catch {
    return false
  }
}
export const setOf = (templateId: string) => SETS.find((s) => (s.cards as readonly string[]).includes(templateId))

// Where each paid design keeps the couple's names: the cover, or [page, section] boxes (the same in every language, see
// CLAUDE.md). A card unlocked through its edit link on another device stays unlocked only while these names match the
// paid card's, so a forwarded link is no free card for another wedding. We Are Next shows no names, so all its words are
// fixed instead (WORDS): a forwarded link gives only the same card the family already sends.
export const NAMES: Record<string, 'cover' | [number, number][]> = Object.assign(Object.create(null), {
  'sandhya-kankotri': 'cover', 'van-utsav-kankotri': [[0, 1], [1, 4], [3, 4]], 'raj-mahel-kankotri': [[0, 4], [1, 4]],
  'shehar-sketch-save-the-date': [[0, 0]], 'gulabi-haveli-save-the-date': [[0, 2]], 'peeli-gaadi-save-the-date': [[0, 3]], 'peeli-gaadi-wedding': [[0, 1]],
  'garden-terrace-mehndi': [[1, 0]], 'missing-puzzle-save-the-date': [[1, 3]],
  'lake-palace-save-the-date': [[0, 3]], 'meet-the-couple-save-the-date': [[0, 14], [0, 16], [0, 17]], 'tic-tac-toe-save-the-date': [[0, 3]],
  'two-cities-save-the-date': [[0, 7], [0, 9]], 'power-couple-save-the-date': [[0, 3], [0, 12]], 'we-are-next-save-the-date': [[0, 0], [0, 1], [0, 2]],
  'phoolon-ki-haldi-invitation': [[0, 4]],
  'marigold-haldi-invitation': [[0, 1]], 'meadow-haldi-invitation': [[0, 1]], 'archway-haldi-invitation': [[0, 1]], 'yellow-lawn-haldi-invitation': [[0, 1]],
  'mehendi-mehfil': [[0, 4]],
  'two-cities-line-art-save-the-date': [[0, 1], [0, 3]], 'two-cities-diagonal-save-the-date': [[0, 1], [0, 3]],
  'shehar-sketch-wedding': [[0, 0], [0, 2]],
})
// Designs whose fixed boxes hold the card's words rather than names, for what the editor calls them. Their own sample
// words count as one value ("sample") in every language, so a paid card keeps switching language (CLAUDE.md).
export const WORDS = new Set(['we-are-next-save-the-date'])
// `faces` false leaves out the face digest (a card opened from its edit link, which carries no faces).
// The sample's own words per design and language (samplePages builds new pages each call; renders ask often).
const samples = new Map<string, string | null>()
const sampleWords = (inv: Invite) => {
  const key = `${inv.templateId}:${inv.lang}`
  if (!samples.has(key)) samples.set(key, read({ ...inv, pages: samplePages(templateById(inv.templateId), inv.lang) }))
  return samples.get(key)
}
const read = (inv: Invite): string | null => {
  const at = NAMES[inv.templateId]
  const cover = inv.pages.find((p) => p.kind === 'cover')
  const text = at === 'cover' ? cover && [cover.bride.name, cover.groom.name] : at?.map(([i, j]) => { const p = inv.pages[i]; return p?.kind === 'sections' ? p.sections[j]?.body : '' })
  return text ? text.map((t) => toPlain(t ?? '').toLowerCase().replace(/\s+/g, ' ').trim()).join('|') : null
}
export function coupleNames(inv: Invite, faces = true) {
  const names = read(inv)
  if (names === null) return null
  if (WORDS.has(inv.templateId) && names === sampleWords(inv)) return 'sample'
  // The family's own faces (Shehar Sketch) are fixed with the names: a short digest of them, kept per faces object.
  // The photos in a design's photo windows (Missing Puzzle) are fixed the same way: pan and zoom count too.
  const ph = inv.photos && Object.keys(inv.photos).length ? inv.photos : null
  const f = faces ? [inv.faces && Object.keys(inv.faces).length ? faceSig(inv.faces) : '', ph ? photoSig(ph) : ''].filter(Boolean).join('+') : ''
  return f ? `${names}|f:${f}` : names
}
// The two names the family typed, for showing on a website preview (Editor.tsx SitePeek); null until both differ from the
// sample's (one sample name next to the family's own would be a stranger's). A cover gives them as typed; other designs keep
// them in the NAMES boxes, where one box often holds both ("~Riya~ & ~Arjun~", "Chi. Nirali with Chi. Satish", an ornament
// between) and some designs give each its own box. A design's own grammar after a name (English 's, Gujarati ની, Hindi की)
// is dropped where the sample has it too, so a name that merely ends the same way (ભાવના) is kept.
export function cardCouple(inv: Invite): [string, string] | null {
  const tidy = (v: string) => v.replace(/^(chi|ચિ|चि)\.\s*/i, '').trim()
  const names = (pages: Invite['pages']): string[] => {
    const cover = pages.find((p) => p.kind === 'cover')
    const at = NAMES[inv.templateId]
    if (at === undefined || at === 'cover') return cover ? [cover.bride.name, cover.groom.name].map((n) => tidy(toPlain(n))) : []
    if (WORDS.has(inv.templateId)) return []
    const parts = ([i, j]: [number, number]) => {
      const p = pages[i]
      const body = p?.kind === 'sections' ? (p.sections[j]?.body ?? '') : ''
      return toPlain(body.replace(/\[\[[^\]]*\]\]/g, '\n')).split(/\s*(?:\n|&|\s(?:with|weds|and|संग|और|સંગ|અને)\s)\s*/i).map(tidy).filter(Boolean)
    }
    return [...parts(at[0]), ...(at[1] ? parts(at[1]) : [])].slice(0, 2)
  }
  const mine = names(inv.pages)
  const was = names(samplePages(templateById(inv.templateId), inv.lang))
  if (mine.length < 2 || !mine[0] || !mine[1]) return null
  const out = mine.map((n, i) => {
    // Hindi's possessive is its own word (अंकिता की), so it needs the space: a name ending in का (ऋतिका) is no possessive.
    const tail = was[i]?.match(/(['’]s|\s(?:की|का|के)|ની)$/)?.[0]
    return tail && n.endsWith(tail) ? n.slice(0, -tail.length).trim() : n
  })
  return out.every((n, i) => n && n.toLowerCase() !== (was[i] ?? '').toLowerCase()) ? (out as [string, string]) : null
}
// A card's names as a cover for starting a website (SiteEditor.tsx fromCard): the typed cover, or for designs without one
// just the two names.
export const cardCover = (inv: Invite): TypedCover | null => {
  const t = typedCover(inv)
  if (t) return t
  // Names in capitals on the card (as several designs set them) go to the website in normal case.
  const c = cardCouple(inv)?.map((n) => (/^[A-Z\s.'’-]+$/.test(n) ? n.toLowerCase().replace(/(^|[\s.'’-])\p{L}/gu, (m) => m.toUpperCase()).replace(/(['’])S$/, '$1s') : n))
  return c ? { bride: c[0], groom: c[1], brideParents: '', groomParents: '', joiner: '&', invocation: '', venue: '', date: '', time: '' } : null
}
const photoSigs = new WeakMap<object, string>()
function photoSig(photos: NonNullable<Invite['photos']>) {
  let sig = photoSigs.get(photos)
  if (sig === undefined) {
    let h = 5381
    for (const k of Object.keys(photos).sort()) for (const c of JSON.stringify(photos[+k])) h = (h * 33 + c.charCodeAt(0)) | 0
    photoSigs.set(photos, (sig = (h >>> 0).toString(36)))
  }
  return sig
}
const sigs = new WeakMap<object, string>()
function faceSig(faces: Record<number, string>) {
  let sig = sigs.get(faces)
  if (sig === undefined) {
    let h = 5381
    for (const k of Object.keys(faces).sort()) for (const c of `${k}:${faces[+k]}`) h = (h * 33 + c.charCodeAt(0)) | 0
    sigs.set(faces, (sig = (h >>> 0).toString(36)))
  }
  return sig
}

// What a download of this card costs: the paid kind it needs, or null when it is free (every other design). Paid downloads stay unlocked in this browser once Razorpay confirmed the payment.
export const owes = (inv: Invite, download: 'png' | 'pdf' | 'share' | 'video'): PaidKind | null => {
  const k = PAID[inv.templateId]
  return k && (k === 'video') === (download === 'video') && !unlocked(inv, k) ? k : null
}
const slot = (id: string, k: PaidKind) => `paid:${id}:${k}`
// The slot holds '1' (older unlocks, any names), "<link id>|<names>" (or a one-time code, ST-XXXX-XXXX, in place of the link id) for a payment (only a card with those names), or
// "<link id>|*" after a payment to change the names (any names until the next download, fixNames). A bare link id is
// from before names were kept, and fixNames ties it to the card's names when the card opens. "<link id>|<names>|f:*" is
// a card with faces opened from its edit link (no faces in it): the names are fixed, the faces open until a download
// with faces fixes them (fixNames).
export function unlocked(inv: Invite, k: PaidKind) {
  try {
    if (localStorage.getItem('paid:team') === '1') return true
    const v = localStorage.getItem(slot(inv.templateId, k))
    if (v?.endsWith('|set')) return setOk(inv)
    const names = v?.includes('|') && v.slice(v.indexOf('|') + 1)
    if (names && names.endsWith('|f:*')) return names.slice(0, -4) === coupleNames(inv, false)
    return !!v && (!names || names === '*' || names === coupleNames(inv))
  } catch {
    return false
  }
}
// Ties this card's payment to the names on it now: a bare link id always, "<link id>|*" too when `open` (a download),
// and the faces of "<link id>|<names>|f:*" at a download with the family's faces on it.
export function fixNames(inv: Invite, open = false) {
  try {
    const k = PAID[inv.templateId]
    const names = k && coupleNames(inv)
    const v = names && localStorage.getItem(slot(inv.templateId, k))
    if (open && v && v.endsWith('|f:*') && names.includes('|f:') && unlocked(inv, k!)) return localStorage.setItem(slot(inv.templateId, k!), `${v.split('|')[0]}|${names}`)
    const id = v && (open ? /^((?:plink|pay)_[A-Za-z0-9]+|ST-[A-Z0-9-]{9})(\|\*)?$/ : /^((?:plink|pay)_[A-Za-z0-9]+|ST-[A-Z0-9-]{9})$/).exec(v)?.[1]
    if (id) localStorage.setItem(slot(inv.templateId, k!), `${id}|${names}`)
  } catch {
    /* storage off: nothing was kept to tie */
  }
}
// The name boxes on page i ("bride.name", "sections.3.body", as Editor's Field calls them) that a payment fixed: none
// for '1' or team unlocks, a card with other names (it owes again) or one just paid to change its names ('*').
export function fixedBoxes(inv: Invite, i: number) {
  try {
    const at = NAMES[inv.templateId]
    const k = PAID[inv.templateId]
    const v = k && localStorage.getItem('paid:team') !== '1' && localStorage.getItem(slot(inv.templateId, k))
    if (!at || !v || !v.includes('|') || v.endsWith('|*') || v.endsWith('|set') || !unlocked(inv, k)) return []
    return at === 'cover' ? (inv.pages[i]?.kind === 'cover' ? ['bride.name', 'groom.name'] : []) : at.filter(([a]) => a === i).map(([, j]) => `sections.${j}.body`)
  } catch {
    return []
  }
}
// The family's faces are fixed with the names, except on a card opened from its edit link until a download with faces.
export const facesFixed = (inv: Invite) =>
  inv.pages.some((_, i) => fixedBoxes(inv, i).length > 0) && !localStorage.getItem(slot(inv.templateId, PAID[inv.templateId]))?.endsWith('|f:*')
// Puts the fixed names back into a card's new pages (a language switch), so a paid card stays paid in every language.
export function keepNames(inv: Invite, pages: Invite['pages']): Invite['pages'] {
  if (coupleNames(inv) === 'sample') return pages // a design's own sample words, in the new language
  const fixed = pages.map((_, i) => fixedBoxes(inv, i))
  return pages.map((p, i) => {
    const was = inv.pages[i]
    if (!fixed[i].length || p.kind !== was?.kind) return p
    if (p.kind === 'cover' && was.kind === 'cover') return { ...p, bride: { ...p.bride, name: was.bride.name }, groom: { ...p.groom, name: was.groom.name } }
    return p.kind === 'sections' && was.kind === 'sections' ? { ...p, sections: p.sections.map((s, j) => (fixed[i].includes(`sections.${j}.body`) ? { ...s, body: was.sections[j]?.body ?? s.body } : s)) } : p
  })
}
// The payment id or code this browser's unlock of a design holds, if any.
export function heldBy(id: string, k: PaidKind) {
  try {
    return localStorage.getItem(slot(id, k))?.split('|')[0]
  } catch {
    return undefined
  }
}
// A refunded payment locks the card again on the browser that paid too: opening the card asks the Worker again, at most
// once a day, whether its link is still paid. Only a clear "not paid" locks it (no answer keeps the unlock); true when it did.
export async function recheck(inv: Invite) {
  try {
    const k = PAID[inv.templateId]
    const id = k && heldBy(inv.templateId, k)
    const at = `checked:${inv.templateId}:${k}`
    if (!/^(plink|pay)_/.test(id ?? '') || Date.now() - Number(localStorage.getItem(at)) < 86400000) return false
    const r = await api<{ paid: boolean; credit?: boolean }>('cards/paid', { method: 'POST', body: { id, template: inv.templateId, kind: k } })
    if (r.paid) setCredit(inv.templateId, !!r.credit)
    if (r.paid) return (localStorage.setItem(at, String(Date.now())), false)
    if (heldBy(inv.templateId, k) !== id) return false // unlocked again meanwhile (another payment)
    localStorage.removeItem(slot(inv.templateId, k))
    return true
  } catch {
    return false
  }
}
export const unlock = (id: string, k: PaidKind, paidBy = '1') => {
  try {
    localStorage.setItem(slot(id, k), paidBy)
  } catch {
    /* storage off: the payment is asked again next time */
  }
}
// The Razorpay link id that paid for this card here, for its edit link to carry (draftLink.ts); none for a design
// without names, or one unlocked by the team key or before ids were kept. `faced` when the payment fixed faces too (or
// left them open, f:*), so the device the link opens on leaves the faces open instead of fixing the sample's.
export function paidBy(inv: Invite) {
  try {
    const k = PAID[inv.templateId]
    const all = k && NAMES[inv.templateId] && unlocked(inv, k) && localStorage.getItem(slot(inv.templateId, k))
    // Not while a payment to change names leaves them open ("|*"): the link would unlock any names. The next download fixes them.
    const v = all && !all.endsWith('|*') && !all.endsWith('|set') && all.split('|')[0]
    return v && /^((?:plink|pay)_[A-Za-z0-9]+|ST-[A-Z0-9-]{9})$/.test(v) ? v : undefined
  } catch {
    return undefined
  }
}
export function paidFaces(inv: Invite) {
  try {
    const k = PAID[inv.templateId]
    return !!k && !!paidBy(inv) && !!localStorage.getItem(slot(inv.templateId, k))?.includes('|f:')
  } catch {
    return false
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
      if (!r.ok) return say('Key not right', 'That unlock key is not right. Check the link you were sent.')
      try {
        localStorage.setItem('paid:team', '1') // every paid design, including ones added later (unlocked)
      } catch {
        return say('Could not unlock', 'This browser blocks storage, so the unlock cannot be kept.')
      }
      say('Unlocked', 'Paid downloads are unlocked in this browser.')
    },
    () => say('Could not check the key', 'Please try again in a moment.'),
  )
}
// The payment sent to Razorpay and not yet confirmed, kept to ask Razorpay about when the family comes back.
export const PENDING = 'paying'
// A friend's 10%-off code (FR-XXXX-XXXX) or a creator's code (PRIYA10, worker creatorOff) arrives as ?code= on the link it
// was shared with: kept here, then offered in the pay dialog's code box. The address is cleaned of it like ?unlock=.
export function keepFriendCode() {
  const q = new URLSearchParams(location.search)
  const code = q.get('code')
  if (!code) return
  q.delete('code')
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`)
  try {
    // A friend's code always replaces the kept one; a creator's code never replaces one already kept (first creator's
    // link wins the sale), so another link can't take a family a creator already brought.
    if (/^FR-[A-Z2-9]{4}-[A-Z2-9]{4}$/i.test(code) || (/^[A-Z][A-Z0-9]{3,14}$/i.test(code) && !localStorage.getItem('friendcode'))) localStorage.setItem('friendcode', code.toUpperCase())
  } catch {
    /* storage off: the friend types it */
  }
}
// Forgotten once used (or refused as used), so later pay dialogs don't try it again. A creator's code is kept: it works
// for every download, and keeps the next one theirs.
export const forgetFriendCode = () => {
  try {
    localStorage.removeItem('friendcode')
  } catch {
    /* storage off */
  }
}
export const friendCode = () => {
  try {
    return localStorage.getItem('friendcode') ?? ''
  } catch {
    return ''
  }
}
export const WHATSAPP = '13145272428' // the business WhatsApp, as in public/made-for-you.html
