import type { CitySlots } from './cities'
import { templates as batchD } from './card/designs-d'
import { templates as batchE } from './card/designs-e'
import { templates as batchF } from './card/designs-f'
import { templates as batchG } from './card/designs-g'
import { templates as batchH } from './card/designs-h'
import { templates as batchI } from './card/designs-i'
import { templates as batchJ } from './card/designs-j'
import { templates as batchK } from './card/designs-k'
import { templates as batchL } from './card/designs-l'
import { templates as batchM } from './card/designs-m'
import { templates as batchN } from './card/designs-n'
import { templates as batchO } from './card/designs-o'
import { templates as batchP } from './card/designs-p'
import { templates as batchQ } from './card/designs-q'
import { templates as batchR } from './card/designs-r'
import { templates as batchS } from './card/designs-s'
import { templates as batchT } from './card/designs-t'
import { templates as batchU } from './card/designs-u'
import { templates as batchV1 } from './card/designs-v1'
import { templates as batchV2 } from './card/designs-v2'
import { templates as batchV3 } from './card/designs-v3'
import { templates as batchV4 } from './card/designs-v4'
import { templates as batchV5 } from './card/designs-v5'
import { templates as batchV6 } from './card/designs-v6'
import { templates as batchV7 } from './card/designs-v7'
import { templates as batchV8 } from './card/designs-v8'
import { templates as batchV9 } from './card/designs-v9'
import { templates as batchW1 } from './card/designs-w1'
import { templates as batchW2 } from './card/designs-w2'
import { templates as batchW3 } from './card/designs-w3'
import { templates as batchW5 } from './card/designs-w5'
import { templates as batchW4 } from './card/designs-w4'
import { fromPlain, toPlain } from './card/plain'
import { formatDate } from './dates'
import { SITE_DRAFT } from './site/api'
import type { Content } from './site/designs'
import { SAMPLES } from './i18n'
import type { CoverPage, EventType, Invite, Lang, Page, Section, SampleText, SectionsPage, SymbolId } from './types'

export interface Template {
  id: string
  name: string
  design: string // key in DESIGNS
  lang: Lang
  symbol: SymbolId
  event: EventType
  also?: SymbolId[] // other sacred figures in the artwork, so the symbol filter finds the card under each
  cities?: CitySlots // the bride's and the groom's city, picked from a list in the editor (cities.ts)
  featured?: true // starred: shown first in the gallery with a badge
  // Replaces sample fields when the card is in the template's own language (e.g. a Nikkah couple, a church wedding).
  override?: Partial<Pick<CoverPage, 'title' | 'hostLine' | 'joiner' | 'time' | 'venue' | 'address' | 'rsvp'>> &
    Partial<Pick<SampleText, 'functions' | 'ceremonies' | 'letter' | 'family' | 'message'>> & { bride?: [string, string]; groom?: [string, string] }
  // The printed card's own words, page by page, used as is when the card is in the template's language.
  pages?: { title: string; sections: Section[] }[]
  // The same pages in every other language: the same pages and sections in the same order, only the words change
  // (sizes come from pages). scripts/languages-check.mjs fails CI when a language is missing or its shape differs.
  tr?: Partial<Record<Lang, { title: string; sections: Pick<Section, 'heading' | 'body'>[] }[]>>
}

export const TEMPLATES: Template[] = [...batchD, ...batchE, ...batchF, ...batchG, ...batchH, ...batchI, ...batchJ, ...batchK, ...batchL, ...batchM, ...batchN, ...batchO, ...batchP, ...batchQ, ...batchR, ...batchS, ...batchT, ...batchU, ...batchV1, ...batchV2, ...batchV3, ...batchV4, ...batchV5, ...batchV6, ...batchV7, ...batchV8, ...batchV9, ...batchW1, ...batchW2, ...batchW3, ...batchW4, ...batchW5]

// Designs retired in the luxury restyle, mapped to the nearest live card (same event, then the same god or
// sacred symbol, then language), so a saved draft or an old #template/ link keeps its occasion.
const RETIRED: Record<string, string> = {
  'gulabi-kankotri': 'sandhya-kankotri', // gu/ganesha/wedding to gu/ganesha/wedding
  'royal-udaipur': 'sandhya-kankotri', // en/ganesha/wedding to gu/ganesha/wedding
  'shubh-vivah': 'gota-patti', // hi/ganesha/wedding to hi/ganesha/wedding
  'haldi-sunshine': 'genda-haldi', // en/floral/haldi to en/floral/haldi
  'henna-courtyard': 'mehndi-jaal', // en/floral/mehendi to en/floral/mehendi
  'vrindavan': 'pichhwai-lotus', // hi/radha-krishna/sangeet to hi/radha-krishna/sangeet
  'anand-karaj': 'harmandir-gold-leaf', // pa/ek-onkar/wedding to pa/ek-onkar/wedding
  'kanchipuram': 'korvai-silk', // ta/balaji/wedding to ta/balaji/wedding
  'nikkah-walima': 'pietra-dura-walima', // en/bismillah/reception to en/bismillah/reception
  'mangalashtak': 'patola-sagai', // mr/ganesha/ring to gu/ganesha/ring
  'bandhani': 'choodi-save-the-date', // gu/ganesha/save-the-date to hi/ganesha/save-the-date
  'ivory-monogram': 'deco-black-tie', // en/floral/save-the-date to en/floral/save-the-date
  'nischayathartham': 'kolam-nischayathartham', // ta/balaji/ring to ta/balaji/ring
  'peacock-mehfil': 'mehndi-jaal', // en/floral/mehendi to en/floral/mehendi
  'palace-night': 'aaina-mahal', // hi/ganesha/reception to hi/ganesha/reception
  'mangala-snanam': 'thipka-rangoli', // ta/balaji/haldi to mr/ganesha/haldi
  'monsoon-postcard': 'deco-black-tie', // en/floral/save-the-date to en/floral/save-the-date
  'kite-festival': 'choodi-save-the-date', // gu/ganesha/save-the-date to hi/ganesha/save-the-date
  'calendar-circle': 'choodi-save-the-date', // hi/ganesha/save-the-date to hi/ganesha/save-the-date
  'celestial-moon': 'deco-black-tie', // en/floral/save-the-date to en/floral/save-the-date
  'rose-gold-solitaire': 'patola-sagai', // en/floral/ring to gu/ganesha/ring
  'gol-dhana': 'patola-sagai', // gu/ganesha/ring to gu/ganesha/ring
  'misri-roka': 'kalire-chunni', // pa/ek-onkar/ring to pa/ek-onkar/ring
  'turmeric-splash': 'genda-haldi', // en/floral/haldi to en/floral/haldi
  'haldi-kalash': 'thipka-rangoli', // hi/ganesha/haldi to mr/ganesha/haldi
  'pithi-mirror-work': 'pithi-bandhani', // gu/ganesha/haldi to gu/ganesha/haldi
  'rangoli-haldi': 'thipka-rangoli', // mr/ganesha/haldi to mr/ganesha/haldi
  'mehendi-hands': 'mehndi-jaal', // en/floral/mehendi to en/floral/mehendi
  'jharokha-jaal': 'mehndi-jaal', // hi/floral/mehendi to en/floral/mehendi
  'mayun-night': 'phulkari-bagh', // pa/ek-onkar/mehendi to pa/floral/mehendi
  'bollywood-marquee': 'garbo-navratri', // en/floral/sangeet to gu/ganesha/sangeet
  'garba-raas-night': 'garbo-navratri', // gu/ganesha/sangeet to gu/ganesha/sangeet
  'dhol-jaago': 'garbo-navratri', // pa/ek-onkar/sangeet to gu/ganesha/sangeet
  'qawwali-mehfil': 'pietra-dura-walima', // en/bismillah/sangeet to en/bismillah/reception
  'black-tie-emerald': 'aaina-mahal', // en/floral/reception to hi/ganesha/reception
  'garden-fairy-lights': 'aaina-mahal', // en/floral/reception to hi/ganesha/reception
  'champagne-minimal': 'aaina-mahal', // en/floral/reception to hi/ganesha/reception
  'sheesh-mahal': 'aaina-mahal', // hi/ganesha/reception to hi/ganesha/reception
  'shubho-bibaho': 'sandhya-kankotri', // en/ganesha/wedding to gu/ganesha/wedding
  'kerala-kasavu': 'sandhya-kankotri', // en/floral/wedding to gu/ganesha/wedding
  'pelli-patrika': 'korvai-silk', // en/balaji/wedding to ta/balaji/wedding
  'jain-lagna-patrika': 'jain-kalpasutra', // gu/jain/wedding to gu/jain/wedding
  'white-chapel': 'rose-window-wedding', // en/christian/wedding to en/christian/wedding
  'parsi-lagan': 'sandhya-kankotri', // gu/floral/wedding to gu/ganesha/wedding
  'kashmiri-chinar': 'gota-patti', // hi/ganesha/wedding to hi/ganesha/wedding
}
export const liveId = (id: string) => RETIRED[id] ?? id
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]

let n = 0
const uid = () => `p${Date.now().toString(36)}${(n++).toString(36)}`

export function sectionsPage(title: string, sections: [string, string][]): SectionsPage {
  return { id: uid(), kind: 'sections', title, sections: sections.map(([heading, body]) => ({ heading, body })) }
}

// Sample pages for a template in a language. Weddings get the full kankotri set; other events are one card.
export function samplePages(t: Template, lang: Lang): Page[] {
  if (t.pages) {
    const words = lang === t.lang ? t.pages : (t.tr?.[lang] ?? t.pages)
    return t.pages.map((p, i) => ({
      id: uid(),
      kind: 'sections',
      title: words[i].title,
      sections: p.sections.map((x, j) => ({ ...x, heading: words[i].sections[j].heading, body: words[i].sections[j].body })),
    }))
  }
  const s = SAMPLES[lang]
  const e = t.event
  const o = lang === t.lang ? (t.override ?? {}) : {}
  const lineage = e === 'wedding' || e === 'ring' || e === 'reception'
  const bride = o.bride ?? s.bride
  const groom = o.groom ?? s.groom
  const cover: CoverPage = {
    id: uid(),
    kind: 'cover',
    invocation: s.invocation[t.symbol],
    shlok: t.symbol === 'ganesha' && e === 'wedding' ? s.shlok : '',
    title: o.title ?? s.titles[e],
    hostLine: o.hostLine ?? s.hostLine[e],
    bride: { name: bride[0], parents: lineage ? bride[1] : '' },
    groom: { name: groom[0], parents: lineage ? groom[1] : '' },
    joiner: o.joiner ?? s.joiner,
    date: s.date[e],
    time: o.time ?? s.time[e],
    venue: e === 'save-the-date' ? '' : (o.venue ?? s.venue),
    address: o.address ?? s.address,
    rsvpTitle: s.rsvpTitle,
    rsvp: o.rsvp ?? s.rsvp,
  }
  if (e !== 'wedding') return [cover]
  const { functions, ceremonies, letter, family, message } = { ...s, ...o }
  return [
    cover,
    sectionsPage(functions.title, functions.sections),
    sectionsPage(ceremonies.title, ceremonies.sections),
    sectionsPage(letter.title, [['', letter.body]]),
    sectionsPage(family.title, family.sections),
    sectionsPage(message.title, [['', message.body]]),
  ]
}

export function newInvite(t: Template, lang: Lang = t.lang): Invite {
  return { version: 2, templateId: t.id, lang, format: 'story', scale: 'm', pages: samplePages(t, lang) }
}

// One draft per design, the one being edited first, so a family can make the haldi, mehendi and wedding cards side by side.
const KEY = 'shaadidraft:drafts:v1'
const OLD_KEY = 'shaadidraft:invite:v2' // the single draft kept before drafts were per design

export function loadDrafts(): Invite[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? [JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null')]
    const seen = new Set<string>()
    return (v as (Invite | null)[])
      .filter((i): i is Invite => i?.version === 2)
      .map((i) => ({ ...i, templateId: liveId(i.templateId) }))
      .filter((i) => !seen.has(i.templateId) && !!seen.add(i.templateId)) // two retired designs can map to one live card
  } catch {
    return [] // corrupt or unavailable storage: start fresh
  }
}

export function saveDrafts(drafts: Invite[]) {
  // Untouched sample cards aren't worth keeping, except the one open now.
  const keep = drafts.filter((d, i) => i === 0 || isEdited(d))
  // Photos make drafts large: when storage is full, drop the least recently opened cards rather than stop saving
  // the one being edited.
  for (let n = keep.length; n > 0; n--) {
    try {
      return localStorage.setItem(KEY, JSON.stringify(keep.slice(0, n)))
    } catch {
      // quota: try with one card fewer; private mode: editing still works, just not persisted
    }
  }
}

// Page ids are random, so they're ignored when comparing text.
export const stripIds = (x: unknown) => JSON.stringify(x, (k, v) => (k === 'id' ? undefined : v))
export const isEdited = (i: Invite) => stripIds(i) !== stripIds(newInvite(templateById(i.templateId), i.lang))

// The text the family typed, kept field by field: anything still equal to the old sample is swapped for the new
// sample, anything they changed (names, venue, phone) stays. Used when a card changes language.
export function keepEdits(pages: Page[], oldSample: Page[], newSample: Page[]): Page[] {
  const swap = (mine: string, was?: string, now?: string) => (mine === was && now !== undefined ? now : mine)
  return pages.map((p, i) => {
    // Pages can be deleted or moved, so find the sample page this one came from by its title, else by position.
    const same = (o?: Page) => o?.kind === p.kind && o.title === p.title
    const j = oldSample.findIndex(same)
    const k = same(oldSample[i]) || j < 0 ? i : j
    const was = oldSample[k]
    const now = newSample[k]
    if (!was || !now || was.kind !== p.kind || now.kind !== p.kind) return p
    if (p.kind === 'cover') {
      const w = was as CoverPage
      const n = now as CoverPage
      const out = { ...p }
      for (const f of ['invocation', 'shlok', 'title', 'hostLine', 'joiner', 'date', 'time', 'venue', 'address', 'rsvpTitle', 'rsvp'] as const) out[f] = swap(p[f], w[f], n[f])
      for (const who of ['bride', 'groom'] as const)
        out[who] = { name: swap(p[who].name, w[who].name, n[who].name), parents: swap(p[who].parents, w[who].parents, n[who].parents) }
      return out
    }
    const w = was as SectionsPage
    const n = now as SectionsPage
    return {
      ...p,
      title: swap(p.title, w.title, n.title),
      sections: p.sections.map((x, s) => ({ ...x, heading: swap(x.heading, w.sections[s]?.heading, n.sections[s]?.heading), body: swap(x.body, w.sections[s]?.body, n.sections[s]?.body) })),
    }
  })
}

// Names, parents, venue and phone the family typed on one card's cover, copied onto another design's cover, so the
// next card of the set starts filled in. Null when there's nothing to carry (designs with their own printed pages
// have no shared fields).
export function carryDetails(from: Invite, to: Invite): Invite | null {
  const was = samplePages(templateById(from.templateId), from.lang)[0]
  const mine = from.pages.find((p) => p.kind === 'cover')
  const [cover, ...rest] = to.pages
  if (was?.kind !== 'cover' || !mine || mine.kind !== 'cover' || cover?.kind !== 'cover') return null
  const out = { ...cover, bride: { ...cover.bride }, groom: { ...cover.groom } }
  let carried = false
  const take = (mineV: string, wasV: string, set: (v: string) => void, slot: string) => {
    // Only what was typed, and only into a slot this design shows (a haldi card has no parents' line).
    if (mineV !== wasV && mineV.trim() && slot) {
      set(mineV)
      carried = true
    }
  }
  for (const who of ['bride', 'groom'] as const) {
    take(mine[who].name, was[who].name, (v) => (out[who].name = v), cover[who].name)
    take(mine[who].parents, was[who].parents, (v) => (out[who].parents = v), cover[who].parents)
  }
  for (const f of ['venue', 'address', 'rsvp'] as const) take(mine[f], was[f], (v) => (out[f] = v), cover[f])
  return carried ? { ...to, pages: [out, ...rest] } : null
}

// A card's cover as the family filled it in, for starting a wedding website from the card: the names, parents,
// venue, date and time they typed (blank where the sample is untouched) and the card's invocation. Null for a card
// without a cover (printed-page designs) or with no names typed yet.
export function typedCover(i: Invite) {
  const was = samplePages(templateById(i.templateId), i.lang)[0]
  const mine = i.pages.find((p) => p.kind === 'cover')
  if (was?.kind !== 'cover' || mine?.kind !== 'cover') return null
  // Plain words only: the website shows text as typed, so a card's formatting marks must not travel with it.
  const typed = (v: string, sample: string) => (v.trim() && v !== sample ? toPlain(v).trim() : '')
  const out = {
    bride: typed(mine.bride.name, was.bride.name),
    groom: typed(mine.groom.name, was.groom.name),
    brideParents: typed(mine.bride.parents, was.bride.parents),
    groomParents: typed(mine.groom.parents, was.groom.parents),
    joiner: toPlain(mine.joiner).trim(),
    invocation: toPlain(mine.invocation).trim(),
    venue: typed(mine.venue, was.venue),
    date: typed(mine.date, was.date),
    time: typed(mine.time, was.time),
  }
  return out.bride || out.groom ? out : null
}
export type TypedCover = NonNullable<ReturnType<typeof typedCover>>

// The wedding website this browser published (src/site/SiteEditor.tsx keeps it as "sitedraft"), for starting a card
// from it: the reverse of typedCover. Null when none was published (an unpublished draft may still hold sample names).
export function publishedSite(): Content | null {
  try {
    const d = JSON.parse(localStorage.getItem(SITE_DRAFT) ?? 'null')
    return d?.key && d.content?.couple?.[0]?.trim() && d.content.couple[1]?.trim() ? d.content : null
  } catch {
    return null
  }
}

// The site's function a card is for, by its name ("Haldi", "Sagai"...); a wedding or save-the-date card falls back to
// the site's main function.
const FUNCTION_NAMES: Partial<Record<EventType, RegExp>> = {
  ring: /\b(ring|rings|engagement|sagai|sagaai|roka|chandla|gol ?dhana|misri)\b/i,
  haldi: /\b(haldi|pithi|mayian|maiyan|vatna)\b/i,
  mehendi: /\b(mehe?ndi|mehandi|mendi)\b/i,
  sangeet: /\b(sangeet|garba|dandiya)\b/i,
  wedding: /\b(wedding|shaadi|shadi|vivah|lagna|lagan|pheras?|anand karaj|nikah)\b/i,
  reception: /\breception\b/i,
}
// A name that only this function's words fit ("Pre-wedding Haldi" is the haldi, not the wedding), else any that fits.
const functionFor = (event: EventType, events: Content['events']) => {
  const fits = (name: string, e: EventType) => !!FUNCTION_NAMES[e]?.test(name)
  const others = (Object.keys(FUNCTION_NAMES) as EventType[]).filter((e) => e !== event)
  return events.find((x) => fits(x.name, event) && !others.some((o) => fits(x.name, o))) ?? events.find((x) => fits(x.name, event))
}
const time12 = (t: string) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'} onwards`
}
const SCRIPT_OF: Partial<Record<Lang, RegExp>> = { hi: /\p{Script=Devanagari}/u, mr: /\p{Script=Devanagari}/u, gu: /\p{Script=Gujarati}/u, pa: /\p{Script=Gurmukhi}/u, ta: /\p{Script=Tamil}/u }
// "सुरभि संग अनुभव" as its two names: split on the joining word (or &, +), else two single words. Anything else is
// not trusted (a name of two words can't be told from two names).
const JOINERS = /\s+(?:संग|समवेत|सह|और|एवं|व|weds|અને|સંગ|સાથે|ਸੰਗ|ਅਤੇ|ਤੇ|உடன்|மற்றும்)\s+|\s*[&+]\s*/
export const pairOf = (v: string) => {
  const parts = v.trim().split(JOINERS).map((x) => x.trim()).filter(Boolean)
  return parts.length === 2 ? parts : parts.length === 1 && v.trim().split(/\s+/).length === 2 ? v.trim().split(/\s+/) : []
}
// A design's honorific before a name ("चि. ", "ચિ. ", "Chi. ") stays in front of the couple's own name.
const named = (v: string, slot: string) => {
  const pre = toPlain(slot).match(/^[^\s.]{1,4}\.\s*/)?.[0]
  return pre && !v.startsWith(pre.trim()) ? fromPlain(pre + toPlain(v), slot) : v
}
// The sample's host line names its families ("Mrs. Sunita & Mr. Rajesh Sharma cordially invite...") when it shares a
// name with the sample parents' lines; a general line ("Request the pleasure of your company") is the design's own.
const namesFamilies = (cover: CoverPage) => {
  const words = (v: string) => toPlain(v).split(/[\s.,&]+/).filter((w) => w.length > 2)
  const parents = new Set([...words(cover.bride.parents), ...words(cover.groom.parents), ...words(cover.rsvp)])
  return words(cover.hostLine).some((w) => parents.has(w))
}
// A real calendar day as "YYYY-MM-DD" (formatDate throws on anything else).
const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d)

// The site's names, parents, venue, date and time written onto a fresh card's cover, keeping the card's formatting
// marks. A card in an Indian language takes the date, and the names when the site has them in its script (the rest is
// in English letters).
// Null when there's nothing to write (no cover, a baby-shower card, or no matching details).
export function fillFromSite(to: Invite, site: Content): Invite | null {
  const t = templateById(to.templateId)
  const [cover, ...rest] = to.pages
  const pattern = FUNCTION_NAMES[t.event]
  if (cover?.kind !== 'cover' || (!pattern && t.event !== 'save-the-date')) return null
  const main = site.events[site.mainEvent ?? Math.min(1, site.events.length - 1)]
  // A save-the-date is for the wedding day.
  const e = functionFor(t.event === 'save-the-date' ? 'wedding' : t.event, site.events) || (t.event === 'wedding' || t.event === 'save-the-date' ? main : undefined)
  const out = { ...cover, bride: { ...cover.bride }, groom: { ...cover.groom } }
  let filled = false
  const put = (v: string | undefined, slot: string, set: (v: string) => void) => {
    // Only into a slot this design shows (a haldi card has no parents' line).
    if (v?.trim() && slot) set(fromPlain(v.trim(), slot)), (filled = true)
  }
  const english = to.lang === 'en'
  // An Indian-language card takes the names the couple wrote in its script ("सुरभि संग अनुभव": first and last word).
  const native = !english && site.nativeNames?.trim() && SCRIPT_OF[to.lang]?.test(site.nativeNames) ? pairOf(site.nativeNames) : []
  if (native.length === 2) {
    put(native[0], cover.bride.name, (v) => (out.bride.name = named(v, cover.bride.name)))
    put(native[1], cover.groom.name, (v) => (out.groom.name = named(v, cover.groom.name)))
    // The sample's parents, host line, RSVP, venue and timings belong to the sample couple; the site's are in English letters.
    if (cover.bride.parents) out.bride.parents = ''
    if (cover.groom.parents) out.groom.parents = ''
    if (namesFamilies(cover)) out.hostLine = ''
    out.rsvp = ''
    if (cover.venue) out.venue = ''
    if (cover.address) out.address = ''
    if (t.event !== 'save-the-date' && cover.time) out.time = ''
  }
  if (english) {
    put(site.couple[0], cover.bride.name, (v) => (out.bride.name = named(v, cover.bride.name)))
    put(site.couple[1], cover.groom.name, (v) => (out.groom.name = named(v, cover.groom.name)))
    // The sample's parents are strangers: blank where the site has none.
    for (const [who, i] of [['bride', 0], ['groom', 1]] as const) if (cover[who].parents) out[who].parents = site.parents[i]?.trim() ? fromPlain(site.parents[i].trim(), cover[who].parents) : ''
    // The sample's venue, address, host line and RSVP name strangers, so each one goes when the site has nothing for it.
    const venue = (e?.where?.trim() || site.venue || '').trim()
    const city = site.city?.trim() ?? ''
    if (cover.venue) out.venue = venue ? fromPlain(venue, cover.venue) : ''
    // The city goes on the address line unless the venue already names it.
    if (cover.address) out.address = city && !venue.toLowerCase().includes(city.toLowerCase()) ? fromPlain(city, cover.address) : ''
    if (namesFamilies(cover)) out.hostLine = ''
    out.rsvp = ''
    // The sample's timings ("Baraat at 6:00 PM") go too when the site gives no time.
    if (t.event !== 'save-the-date' && cover.time) out.time = e?.time && time12(e.time) ? fromPlain(time12(e.time), cover.time) : ''
  }
  // A save-the-date shows the day alone in the design's spaced style ("21 . 11 . 2027"), the rest the day and its weekday.
  const day = e?.date && isDay(e.date) ? (t.event === 'save-the-date' ? formatDate(e.date, 'dd.mm.yyyy', to.lang).match(/\p{Nd}+\.\p{Nd}+\.\p{Nd}+/u)?.[0].replace(/\./g, ' . ') : formatDate(e.date, 'dd/mm/yyyy', to.lang)) : ''
  put(day, cover.date, (v) => (out.date = v))
  // With the couple's names on it, the sample's date ("22/11/2027") would read as theirs: blank it when the site has none.
  if (!day && (english || native.length === 2) && cover.date) out.date = ''
  return filled ? { ...to, pages: [out, ...rest] } : null
}
