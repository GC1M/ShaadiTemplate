import { nativeName } from './transliterate'
import { fromPlain, toPlain } from './card/plain'
import { SAMPLE_NAMES } from './card/sampleNames'
import { NAMES } from './price'
import { pairOf } from './templates'
import type { Invite, Lang } from './types'

// The names typed above the gallery ("Neha Shivam", "Neha & Shivam"): two names, or one word for a card for one person.
export const namesOf = (typed: string) => {
  const p = pairOf(typed)
  return p.length === 2 ? p : /^\S+$/.test(typed.trim()) ? [typed.trim()] : []
}

// The names in the card's own script: Latin letters are typed out phonetically (once per script and pair), words already
// in a script stay. Rejects when the endpoint fails, so the card keeps its still instead of showing Latin on a Gujarati card.
const done = new Map<string, Promise<string[]>>()
export function localNames(typed: string, lang: Lang): Promise<string[]> {
  const key = `${lang}:${typed}`
  if (!done.has(key)) done.set(key, Promise.all(namesOf(typed).map((n) => nativeName(n, lang))).catch((e) => (done.delete(key), Promise.reject(e))))
  return done.get(key)!
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const initial = (s: string) => [...s.trim()][0]?.toUpperCase() ?? ''

// Walks every word of the card's pages (not the ids), so a name in a heading, a cut-out's words or a monogram changes too.
function mapText<T>(v: T, f: (s: string) => string): T {
  if (typeof v === 'string') return (/^(https?:|\/)|\.(jpe?g|png|webp|svg|mp3|mp4)$/i.test(v) ? v : f(v)) as T // never a link or a file name
  if (Array.isArray(v)) return v.map((x) => mapText(x, f)) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' || k === 'kind' ? x : mapText(x, f)])) as T
  return v
}

// `names` are the typed names in the card's script (localNames), written over the sample's own given names. Honorifics,
// surnames, family names and every formatting mark stay, since only the name words are swapped. Returns the same invite
// when the design shows no couple's names (or it needs two names and one was typed), so the caller keeps its still.
export function withNames(inv: Invite, names: string[]): Invite {
  const sample = SAMPLE_NAMES[inv.templateId]?.[inv.lang]
  if (sample && names.length >= sample.length) {
    // A card in another script can still hold the sample's names in Latin letters (Soneri Jharokha's cover).
    const both = [...sample.map((s, i) => [s, i] as const), ...(inv.lang === 'en' ? [] : (SAMPLE_NAMES[inv.templateId]?.en ?? []).map((s, i) => [s, i] as const))]
    const to = new Map(both.map(([s, i]) => [s.toLowerCase(), names[i]]))
    const latin = (s: string) => /^[A-Za-z]/.test(s)
    // Latin names match whole words in any case (TANMAY); a name in another script must not be cut out of a longer word (Tamil adds its endings with a sign, so it is matched as a stem).
    const re = new RegExp(
      both.map(([s]) => s).sort((a, b) => b.length - a.length).map((s) => (latin(s) ? `\\b${esc(s)}\\b` : inv.lang === 'ta' ? esc(s) : `${esc(s)}(?!\\p{M})`)).join('|') + (sample.length === 2 ? `|~${esc(initial(sample[0]) + initial(sample[1]))}~|~${esc(initial(sample[1]) + initial(sample[0]))}~` : ''),
      'giu',
    )
    const ini = names.length > 1 ? initial(names[0]) + initial(names[1]) : ''
    const swap = (s: string) =>
      s
        .replace(re, (m) => (m.startsWith('~') ? `~${ini}~` : ((r) => (m.length > 1 && m === m.toUpperCase() && latin(m) ? r.toUpperCase() : r))(to.get(m.toLowerCase()) ?? m)))
        .replace(/\[\[mono\|[^\]]*\]\]/g, (m) => (ini ? `[[mono|${ini}]]` : m))
    return { ...inv, pages: mapText(inv.pages, swap) }
  }
  const at = NAMES[inv.templateId]
  const [cover, ...rest] = inv.pages
  // A cover design: the names go on its two name lines, after any honorific ("Chi. ").
  if ((!at || at === 'cover') && cover?.kind === 'cover' && cover.bride.name && cover.groom.name && names.length === 2) {
    const put = (slot: string, v: string) => fromPlain((toPlain(slot).match(/^.*\.\s+/)?.[0] ?? '') + v, slot)
    return { ...inv, pages: [{ ...cover, bride: { ...cover.bride, name: put(cover.bride.name, names[0]) }, groom: { ...cover.groom, name: put(cover.groom.name, names[1]) } }, ...rest] }
  }
  // A one-box design with no sample names to find (a monogram): the box takes both names.
  if (at && at !== 'cover' && at.length === 1 && names.length === 2) {
    const [i, j] = at[0]
    const page = inv.pages[i]
    if (page?.kind !== 'sections' || !page.sections[j]) return inv
    const sections = page.sections.map((x, k) => (k === j ? { ...x, body: fromPlain(`${names[0]} & ${names[1]}`, x.body) } : x))
    return { ...inv, pages: inv.pages.map((p, k) => (k === i ? { ...page, sections } : p)) }
  }
  return inv
}
