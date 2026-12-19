import { nativeName } from './transliterate'
import { fromPlain, toPlain } from './card/plain'
import { SAMPLE_NAMES } from './card/sampleNames'
import { NAMES } from './price'
import type { Invite, Lang } from './types'

// The names typed above the gallery, kept as "bride\ngroom" (either may be empty): [bride, groom].
export const namesOf = (typed: string) => {
  const [bride = '', groom = ''] = typed.includes('\n') ? typed.split('\n').map((x) => x.trim()) : (splitPair(typed) ?? [typed.trim(), ''])
  return [bride, groom]
}
// "Neha & Shivam" typed or pasted into one box fills both; a plain space never splits ("Neha Patel" is one name).
export const splitPair = (v: string) => {
  const p = v.split(/\s*(?:&|\+|\s(?:and|weds)\s|\s(?:और|અને|आणि|ਅਤੇ|மற்றும்)\s)\s*/i).map((x) => x.trim())
  return p.length === 2 && p[0] && p[1] ? p : null
}

// The names in the card's own script: Latin letters are typed out phonetically (once per script and pair), words already
// in a script stay. Rejects when the endpoint fails, so the card keeps its still instead of showing Latin on a Gujarati card.
const done = new Map<string, Promise<string[]>>()
export function localNames(typed: string, lang: Lang): Promise<string[]> {
  const key = `${lang}:${typed}`
  if (!done.has(key)) done.set(key, Promise.all(namesOf(typed).map((n) => (n ? nativeName(n, lang) : ''))).catch((e) => (done.delete(key), Promise.reject(e))))
  return done.get(key)!
}

// Designs whose sample shows the groom before the bride (SAMPLE_NAMES lists names in the order they appear on the card).
// Every other two-name design shows the bride (or, on a simant, the wife) first; a one-name design is the bride's.
const GROOM_FIRST = new Set([
  'mor-bagh-kankotri', 'van-utsav-kankotri', 'neel-gulab-kankotri', 'soneri-jharokha-kankotri', 'lal-soneri-kankotri',
  'bagh-chhatri-chandla', 'jhoomar-chandla', 'toran-kamal-chandla', 'kamal-saath-chandla', 'siyaram-toran-chandla',
  'lal-gulab-chandla', 'meadow-vows-engagement', 'rose-arch-engagement', 'eucalyptus-ring-engagement', 'sage-script-engagement',
  'lantern-canopy-engagement', 'chandelier-night-engagement', 'blush-watercolour-engagement', 'marigold-arch-mehndi',
  'rose-lantern-haldi', 'missing-puzzle-save-the-date', 'lal-lehenga-save-the-date', 'power-couple-save-the-date',
  'meet-the-couple-save-the-date', 'marigold-haldi-invitation', 'meadow-haldi-invitation', 'archway-haldi-invitation',
  'yellow-lawn-haldi-invitation', 'watercolor-haldi-invitation', 'gulabi-haveli-save-the-date', 'peeli-gaadi-save-the-date', 'peeli-gaadi-wedding',
])

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const initial = (s: string) => [...s.trim()][0]?.toUpperCase() ?? ''

// Walks every word of the card's pages (not the ids), so a name in a heading, a cut-out's words or a monogram changes too.
function mapText<T>(v: T, f: (s: string) => string): T {
  if (typeof v === 'string') return (/^(https?:|\/)|\.(jpe?g|png|webp|svg|mp3|mp4)$/i.test(v) ? v : f(v)) as T // never a link or a file name
  if (Array.isArray(v)) return v.map((x) => mapText(x, f)) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' || k === 'kind' ? x : mapText(x, f)])) as T
  return v
}

// `names` are [bride, groom] in the card's script (localNames), either possibly empty, written over the sample's own given
// names in the order the card shows them. Honorifics, surnames, family names and every formatting mark stay, since only
// the name words are swapped. Returns the same invite when nothing could change, so the caller keeps its still.
export function withNames(inv: Invite, [bride = '', groom = '']: string[]): Invite {
  const order = GROOM_FIRST.has(inv.templateId) ? [groom, bride] : [bride, groom] // the names in the card's own order
  const sample = SAMPLE_NAMES[inv.templateId]?.[inv.lang]
  if (sample) {
    const names = sample.length === 1 ? [bride || groom] : order
    if (!names.some(Boolean)) return inv
    // A card in another script can still hold the sample's names in Latin letters (Soneri Jharokha's cover).
    const both = [...sample.map((s, i) => [s, i] as const), ...(inv.lang === 'en' ? [] : (SAMPLE_NAMES[inv.templateId]?.en ?? []).map((s, i) => [s, i] as const))].filter(([, i]) => names[i])
    const to = new Map(both.map(([s, i]) => [s.toLowerCase(), names[i]]))
    const latin = (s: string) => /^[A-Za-z]/.test(s)
    const ini = names.length > 1 && names[0] && names[1] ? initial(names[0]) + initial(names[1]) : ''
    // Latin names match whole words in any case (TANMAY); a name in another script must not be cut out of a longer word (Tamil adds its endings with a sign, so it is matched as a stem).
    const re = new RegExp(
      both.map(([s]) => s).sort((a, b) => b.length - a.length).map((s) => (latin(s) ? `\\b${esc(s)}\\b` : inv.lang === 'ta' ? esc(s) : `${esc(s)}(?!\\p{M})`)).join('|') + (ini && sample.length === 2 ? `|~${esc(initial(sample[0]) + initial(sample[1]))}~|~${esc(initial(sample[1]) + initial(sample[0]))}~` : ''),
      'giu',
    )
    const swap = (s: string) =>
      s
        .replace(re, (m) => (m.startsWith('~') ? `~${ini}~` : ((r) => (m.length > 1 && m === m.toUpperCase() && latin(m) ? r.toUpperCase() : r))(to.get(m.toLowerCase()) ?? m)))
        .replace(/\[\[mono\|[^\]]*\]\]/g, (m) => (ini ? `[[mono|${ini}]]` : m))
    return { ...inv, pages: mapText(inv.pages, swap) }
  }
  const at = NAMES[inv.templateId]
  const [cover, ...rest] = inv.pages
  // A cover design: the names go on its bride's and groom's name lines, after any honorific ("Chi. ").
  if ((!at || at === 'cover') && cover?.kind === 'cover' && cover.bride.name && cover.groom.name && (bride || groom)) {
    const put = (slot: string, v: string) => (v ? fromPlain((toPlain(slot).match(/^.*\.\s+/)?.[0] ?? '') + v, slot) : slot)
    return { ...inv, pages: [{ ...cover, bride: { ...cover.bride, name: put(cover.bride.name, bride) }, groom: { ...cover.groom, name: put(cover.groom.name, groom) } }, ...rest] }
  }
  // A one-box design with no sample names to find (a monogram): the box takes both names, in the card's order.
  if (at && at !== 'cover' && at.length === 1 && bride && groom) {
    const [i, j] = at[0]
    const page = inv.pages[i]
    if (page?.kind !== 'sections' || !page.sections[j]) return inv
    const sections = page.sections.map((x, k) => (k === j ? { ...x, body: fromPlain(`${order[0]} & ${order[1]}`, x.body) } : x))
    return { ...inv, pages: inv.pages.map((p, k) => (k === i ? { ...page, sections } : p)) }
  }
  return inv
}
