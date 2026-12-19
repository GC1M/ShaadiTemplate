import { ArrowLeft, ArrowUp, Copy, Download, ExternalLink, Loader2, Lock, Mail, Plus, Trash2 } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { paid as gaPaid, track } from '../analytics'
import { Wordmark } from '../Hero'
import { api, editKey, editLink, forgetKey, keepKey, lean, liveLink, SITE_DRAFT, type Guest } from './api'
import { go, linkIds, LOOKS, lookById, MAX_GALLERY, MAX_GALLERY_PREMIUM, THEME, UPI_ID, type Content, type Look } from './designs'
import type { SiteData } from './HostedSite'
import type { Photo } from './photos'
import { FOODS, useTitle } from './shared'
import { TRACKS, SONGS, THEMES, PAUSE, onPreviewPlaying, ownSong, youTubeClip, youTubeId, clipLink, clock, unclock, useClipPlayer, type Track } from './music'
import { Segmented, useSplit } from '../ui'
import type { TypedCover } from '../templates'
import { TransliterateInput } from '../transliterate'
import { RICH, boxAt, lineBoxes, eventMaps, hasShagun, photoSlots, readSite, siteBoxes, storyMax, writeSite } from './boxes'
import type { Lang } from '../types'
import { IST, ZONES } from '../dates'
import { tag } from '../utm'
import { cardCover, checkoutJs, DESIGN_PRICE, forgetPremiumCode, PAID_SITES, premiumCode, price, RUPEES, THEME_PRICE } from '../price'
import { shrinkPhoto } from '../photo'
import { qrPath } from '../qr'
import { zip } from './zip'

// The Checkout orders this browser opened for a site, newest first. The Worker keeps only the latest, so a UPI payment
// that finishes late on an older one (Pay tapped again, or the other plan picked) is still found when the editor checks.
const siteOrders = (slug: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(`site-orders:${slug}`) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
// The wedding website editor: /websites/<design>/edit starts a new site from a design, /w/<slug>/edit#<key>
// edits a published one (the secret link from publishing; App.tsx keeps the key and takes it off the address). The form is on the left, and the live site on the
// right in an iframe (/websites/preview, HostedSite.tsx), so its full-screen sections behave as on a phone.
// A new site's draft is kept in localStorage until it is published, and after, so this browser can keep editing.

// key: the edit key, set once the site is published (so "published" throughout). pending: the key a first publish
// sends, made and saved before the request, so a publish whose reply was lost is sent again with it and gets its own
// site back (create in worker/src/index.ts). updated: the server's stamp of the copy this draft started from, sent
// with each save so an older copy can't overwrite a newer one from another device.
// keepDays: days the site stays after its last function (5 free, 90 with Keep). premium, pass, guests: a Premium site's own (read with the edit key; Premium below).
type Draft = SiteData & { slug: string; slugTouched?: boolean; key?: string; pending?: string; updated?: number; premium?: boolean; keepDays?: number; pass?: string; guests?: Guest[]; finishing?: boolean; due?: boolean }
// by: 'couple' for a reply the couple noted themselves (it came by phone or WhatsApp).
type Rsvp = { id: number; at: number; name: string; side: string; events: string[]; party: number; kids?: number; food?: string; note: string; guest?: string; by?: string }
type Blessing = { id: number; name: string; text: string; at: number }

const DRAFT = SITE_DRAFT
// Photos across the site and in the gallery; Premium gets more (the worker checks the same).
const maxPhotos = (premium?: boolean) => (premium ? 40 : 16)
const maxGallery = (premium?: boolean) => (premium ? MAX_GALLERY_PREMIUM : MAX_GALLERY)
const inputCls = 'mt-1.5 w-full rounded-md border border-wine/20 bg-paper px-3.5 py-2.5 text-base outline-none transition-colors hover:border-wine/40 focus:border-wine focus:ring-2 focus:ring-zari/40'
const btn = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium disabled:opacity-60 pointer-coarse:min-h-11'
const small = 'inline-flex items-center gap-1.5 rounded-full border border-wine/25 px-3 py-1.5 text-sm text-wine hover:bg-wine/5 pointer-coarse:min-h-11'

// A look's demo words, without its photos (anything left out shows the design's own photo) and without what
// nobody should publish by leaving the box alone: the demo couple's names in their script, their invocation (a
// god that may not be the couple's; not checked in leftovers, as couples type the same common lines themselves),
// their song and their bios. Its events start at the main venue (no `map`, so Directions go to the venue) until a couple
// gives one its own place.
const fresh = (l: Look): Content => ({
  ...l.demo,
  nativeNames: undefined,
  invocation: undefined,
  music: l.demo.music === THEME ? THEME : undefined, // a themed site starts with its own soundtrack
  families: ['', ''],
  story: l.demo.story.map(({ photo: _, ...s }) => s),
  meet: l.demo.meet?.map(() => ({ bio: '' })),
  events: l.demo.events.map(({ photo: _, map: __, ...e }, i) => ({ ...e, id: `e${i}` })),
  photos: { gallery: [] },
})
const ascii = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
// The bare names (mrinalini-advait). A random tail (mrinalini-advait-7qrn) goes on only when that address is taken
// (see slugState) or too short to be one.
const tail = () => Math.random().toString(36).slice(2, 6)
const suggest = (c: Content['couple']) => {
  const s = [ascii(c[0]), ascii(c[1])].filter(Boolean).join('-').slice(0, 30) || 'wedding'
  return s.length < 4 ? `${s}-${tail()}` : s
}

// Starting a site from a card (templates.ts typedCover): names written in English letters fill the site's names,
// names in an Indian script go to "your names in your own language", and a date and time the card writes in
// numbers (any script's digits) set the wedding day. Anything it can't read is left for the couple to type.
const latin = (v: string) => /^[\p{Script=Latin}\p{P}\p{Zs}]+$/u.test(v)
const asciiDigits = (v: string) => v.replace(/[\u0966-\u096f\u0a66-\u0a6f\u0ae6-\u0aef\u0be6-\u0bef]/g, (d) => String((d.charCodeAt(0) & 0xf) - 6))
export function cardDate(v: string) {
  const t = asciiDigits(v)
  const n = t.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/)
  const w = t.match(/\b(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]{3,}),? (\d{4})\b/)
  const iso = (y: number, m: number, d: number) => {
    const x = new Date(Date.UTC(y, m - 1, d))
    return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : ''
  }
  if (n) return iso(+n[3], +n[2], +n[1])
  const m = w && new Date(`${w[2]} 1, 2000`).getMonth()
  return w && m !== null && !isNaN(m) ? iso(+w[3], m + 1, +w[1]) : ''
}
// Only a time that says am or pm, or is clearly on a 24-hour clock: "7:30" alone could be morning or evening.
export function cardTime(v: string) {
  const t = asciiDigits(v).toLowerCase()
  const m = t.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?\s?m\b/) ?? t.match(/\b(1[3-9]|2[0-3]):(\d{2})\b/)
  if (!m) return ''
  const h = m[3] ? (+m[1] % 12) + (m[3] === 'p' ? 12 : 0) : +m[1]
  return h < 24 && +(m[2] ?? 0) < 60 ? `${String(h).padStart(2, '0')}:${m[2] ?? '00'}` : ''
}
function fromCard(c: Content, card: TypedCover): Partial<Content> {
  const named = card.bride && card.groom
  const english = named && latin(card.bride + card.groom)
  const main = c.mainEvent ?? Math.min(1, c.events.length - 1)
  const date = cardDate(card.date)
  const time = cardTime(card.time)
  return {
    ...(english && { couple: [card.bride, card.groom] as [string, string] }),
    ...(named && !english && { nativeNames: `${card.bride} ${card.joiner} ${card.groom}`.replace(/\s+/g, ' ').slice(0, 80) }),
    ...(card.brideParents && card.groomParents && latin(card.brideParents + card.groomParents) && { parents: [card.brideParents, card.groomParents] as [string, string] }),
    ...(card.invocation && { invocation: card.invocation.slice(0, 80) }),
    ...(card.venue && { venue: card.venue.slice(0, 160) }),
    ...((date || time) && { events: c.events.map((e, i) => (i === main ? { ...e, ...(date && { date }), ...(time && { time }) } : e)) }),
  }
}

// A draft brought to a design (switched to it, or saved before the design gained a part) gets that design's sample
// in every part it has nothing for, so the preview never shows the design with a section missing: the left-over
// check flags the sample words like any other. A part the couple emptied themselves (the design they came from had
// words there) stays empty, and a published site is never filled: its edits go live.
const blank = (v: unknown): boolean => v == null || v === '' || (Array.isArray(v) ? v.every(blank) : typeof v === 'object' && Object.values(v).every(blank))
function gapsFilled(c: Content, from: Look | undefined, to: Look): Content {
  const was = from && fresh(from)
  const now = fresh(to)
  const out = { ...c } as Record<string, unknown>
  for (const [k, v] of Object.entries(now)) {
    if (k === 'music' || k === 'events' || k === 'mainEvent') continue
    // A design's own words, box by box: one the draft has no word for yet gets the sample's.
    if (k === 'lines') {
      out.lines = { ...(v as object), ...(out.lines as object) }
      continue
    }
    if (out[k] === undefined || (!blank(v) && blank(out[k]) && (!was || blank((was as Record<string, unknown>)[k])))) out[k] = v
  }
  return out as Content
}

function startDraft(lookId: string): Draft {
  const look = lookById(lookId) ?? LOOKS[0]
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT) ?? 'null', (_, v) => (typeof v?.src === 'string' && !v.small ? { ...v, small: v.src } : v)) as Draft | null
    if (saved?.content) return { ...saved, look: look.id, content: saved.key ? saved.content : gapsFilled(saved.content, lookById(saved.look), look) }
  } catch {
    /* no draft */
  }
  const content = fresh(look)
  return { look: look.id, content, slug: suggest(content.couple) }
}

// The parts of a site still holding a design's sample words, named as the form names them. Every design is checked:
// switching design keeps the words typed (or not) so far.
const DEMOS = LOOKS.map((l) => l.demo)
const PARTS: [string, (d: Content) => (string | undefined)[]][] = [
  ['family names', (d) => [...d.families, ...d.parents]],
  ['invitation line', (d) => [d.invite]],
  // Not the city: a couple may really marry in Bengaluru or Udaipur (the cities are also kept out of SAMPLE below).
  ['venue', (d) => [d.venue]],
  // Its box is gone while the RSVP is off, so a sample there can't be changed (and isn't published, see prep).
  ['reply-by date', (d) => [d.hide?.includes('rsvp') ? undefined : d.rsvpBy]],
  ['travel and stay', (d) => [d.stay]],
  ['event dates', (d) => d.events.map((e) => e.date)],
  ['event places and notes', (d) => d.events.flatMap((e) => [e.where, e.note])],
  ['your story', (d) => d.story.flatMap((x) => [x.title, x.body])],
  ['note from the two of you', (d) => [d.note]],
  ['things to note', (d) => d.notes],
  ['about the two of you', (d) => d.meet?.map((m) => m.bio) ?? []],
  ['best compliments', (d) => d.compliments ?? []],
  ['what to wear', (d) => d.dress?.flatMap((x) => [x.event, x.look]) ?? []],
  ['people to call', (d) => [...(d.rsvpContact?.names ?? []), ...(d.rsvpContact?.phones ?? [])]],
  ['the design’s own words', (d) => Object.values(d.lines ?? {}).flatMap((v) => v.split('\n'))],
]
// Every sample sentence of every design, to tag a box still holding one while the couple edits. Not the cities:
// a couple may really marry in Udaipur.
const CITIES = new Set(DEMOS.map((d) => d.city))
const SAMPLE = new Set(DEMOS.flatMap((d) => PARTS.flatMap(([, f]) => f(d))).filter((v) => v?.trim() && !CITIES.has(v)).map((v) => v!.trim()))
const isSample = (v: string) => v.split('\n').some((l) => SAMPLE.has(l.trim()))
export function leftovers(c: Content): string[] {
  const found: [string, boolean][] = [
    ['your names', DEMOS.some((d) => d.couple[0] === c.couple[0].trim() && d.couple[1] === c.couple[1].trim())],
    ...PARTS.map(([name, f]): [string, boolean] => {
      const sample = new Set(DEMOS.flatMap(f).filter(Boolean))
      return [name, f(c).some((v) => v?.trim() && sample.has(v.trim()))]
    }),
  ]
  return found.filter(([, on]) => on).map(([name]) => name)
}

// Blank optional sections are left out, and blank lines dropped, so the site doesn't draw empty scrolls.
const prep = (c: Content, look?: Look): Content => ({
  ...c,
  notes: c.notes.map((n) => n.trim()).filter(Boolean),
  compliments: c.compliments?.map((n) => n.trim()).filter(Boolean).length ? c.compliments.map((n) => n.trim()).filter(Boolean) : undefined,
  meet: c.meet?.some((m) => m.bio.trim() || m.photo) ? c.meet : undefined,
  nativeNames: c.nativeNames?.trim() || undefined,
  invocation: c.invocation?.trim() || undefined,
  // Mahal and the themed sites draw the reply-by date on its own, so with the RSVP off it would show a hidden box's words.
  rsvpBy: c.hide?.includes('rsvp') ? '' : c.rsvpBy,
  note: c.note?.trim() || undefined,
  stay: c.stay?.trim() || undefined,
  shagun: c.shagun && hasShagun(look) ? { upi: c.shagun.upi.trim(), name: c.shagun.name.trim(), note: c.shagun.note?.trim() || undefined } : undefined,
  music: c.music?.trim() || undefined,
  dress: c.dress?.some((x) => x.event.trim() && x.look.trim()) ? c.dress.filter((x) => x.event.trim() && x.look.trim()) : undefined,
  rsvpContact: (() => {
    const names = c.rsvpContact?.names.map((n) => n.trim()).filter(Boolean) ?? []
    const phones = c.rsvpContact?.phones.map((n) => n.trim()).filter(Boolean) ?? []
    return names.length || phones.length ? { names, phones } : undefined
  })(),
})

// After a save: the server's copy (uploaded photos now have addresses), keeping the lines and bios as typed.
const stored = (mine: Content, server: Content): Content => ({
  ...server,
  notes: mine.notes,
  compliments: mine.compliments,
  meet: mine.meet?.map((m, i) => ({ ...m, photo: server.meet?.[i]?.photo ?? m.photo })),
  nativeNames: mine.nativeNames,
  invocation: mine.invocation,
  rsvpBy: mine.rsvpBy,
  note: mine.note,
  stay: mine.stay,
  shagun: mine.shagun,
  rsvpContact: mine.rsvpContact,
  dress: mine.dress,
  lines: mine.lines,
})

// Same rule as the Worker's clean() for the RSVP contact phones.
const PHONE = /^\+?[\d ()-]{7,20}$/

const photosIn = (c: Content) =>
  new Set([c.photos.hero, c.photos.venue, c.photos.rsvp, c.photos.bless, c.photos.finale, c.photos.symbol, ...c.photos.gallery, ...c.story.map((s) => s.photo), ...c.events.map((e) => e.photo), ...(c.meet ?? []).map((m) => m.photo)].filter((p): p is Photo => !!p).map((p) => p.src))
// Photos not yet sent (data URLs), which publish() sends one at a time; swap() points every use of one at its address.
const unsentIn = (c: Content) => [...photosIn(c)].filter((src) => src.startsWith('data:'))
const swap = (c: Content, from: string, to: string): Content => JSON.parse(JSON.stringify(c), (_, v) => (v?.src === from ? { ...v, src: to, small: to } : v))
const withoutUnsent = (c: Content): Content => JSON.parse(JSON.stringify(c, (_, v) => (typeof v?.src === 'string' && v.src.startsWith('data:') ? undefined : v)))

// Phone photos are large; each is shrunk (shrinkPhoto) before it goes anywhere.
let shrinking = 0 // photos still being shrunk: publish() waits for them
async function shrink(file: File, alt: string): Promise<Photo> {
  shrinking++
  try {
    const src = await shrinkPhoto(file)
    return { src, small: src, alt, pos: 'center' }
  } finally {
    shrinking--
  }
}

// For a draft too big to store: without the photos not yet published, so the words survive a reload.
const unsent = (k: string, v: any) => (k === 'gallery' ? v.filter((p: Photo) => !p.src.startsWith('data:')) : typeof v?.src === 'string' && v.src.startsWith('data:') ? undefined : v)
function saveDraft(draft: Draft) {
  try {
    localStorage.setItem(DRAFT, JSON.stringify(draft, lean))
  } catch {
    try {
      localStorage.setItem(DRAFT, JSON.stringify(draft, unsent))
    } catch {
      /* storage is off; the draft lasts as long as this page */
    }
  }
}
// An edit key, made as the server makes them: 24 random bytes as hex.
const newKey = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('')

export default function SiteEditor() {
  const linked = location.pathname.match(/^\/w\/([a-z0-9-]+)\/edit/)?.[1] // opened from an edit link
  const key = linked ? editKey(linked) : ''
  const [local] = useState(() => (linked ? null : startDraft(location.pathname.split('/')[2])))
  // A published site is read from the server first: this browser's copy may be older than the live one (edited
  // since from the emailed link), and saving it would undo those edits.
  const [draft, setDraft] = useState<Draft | null>(local?.key ? null : local)
  const [error, setError] = useState(linked && !key ? 'This edit link is missing its key. Open the full link from your email.' : '')
  useEffect(() => {
    const slug = linked ?? (local?.key ? local.slug : '')
    if (!slug || (linked && !key)) return
    // With the edit key: a Premium site's password and guest list come too, and a locked site opens.
    api<SiteData>(`sites/${slug}`, { key: key || local!.key }).then(
      (s) => {
        if (!linked) history.replaceState(null, '', `/websites/${s.look}/edit/`)
        setDraft({ ...s, look: lookById(s.look) ? s.look : LOOKS[0].id, slug, key: key || local!.key }) // a removed design opens as the first one
      },
      (e: Error & { status?: number }) => {
        if (linked) return setError(e.message)
        if (e.status !== 404 && e.status !== 410) return setDraft(local) // offline: this browser's copy
        // Deleted since (from the edit link), or taken down: this browser starts a new site.
        try {
          localStorage.removeItem(DRAFT)
        } catch {
          /* storage is off */
        }
        setDraft(startNew(local!.look))
      },
    )
  }, [])
  // Saved a beat after typing stops: with photos the draft is megabytes, too much to write on every key. A new edit
  // key (just published) is written at once, and leaving the page writes whatever is still waiting.
  const savedKey = useRef(local?.key)
  useEffect(() => {
    if (!draft || linked) return
    const save = () => {
      clearTimeout(t)
      removeEventListener('pagehide', save)
      savedKey.current = draft.key
      saveDraft(draft)
    }
    const t = setTimeout(save, draft.key !== savedKey.current ? 0 : 400)
    addEventListener('pagehide', save)
    return () => (clearTimeout(t), removeEventListener('pagehide', save))
  }, [draft])
  useTitle('Make your wedding website | ShaadiTemplate')
  if (error)
    return (
      <main className="velvet grid min-h-svh place-items-center px-6 text-center text-rose">
        <p>{error}</p>
      </main>
    )
  if (!draft) return <div className="velvet min-h-svh" aria-busy="true" />
  return <Workbench draft={draft} setDraft={setDraft as (f: (d: Draft) => Draft) => void} />
}

function Workbench({ draft, setDraft }: { draft: Draft; setDraft: (f: (d: Draft) => Draft) => void }) {
  const c = draft.content
  // Only the boxes whose words this design shows (boxes.ts, scripts/site-boxes-check.mjs).
  const shown = new Set(siteBoxes(lookById(draft.look), c))
  const formRef = useRef<HTMLFormElement>(null)
  const stories = storyMax(lookById(draft.look))
  const slots = photoSlots(lookById(draft.look), maxGallery(draft.premium))
  // Event dates may be at most a year ahead (the worker checks too, allowing a day more for time zones). Dates the
  // site already has on the server stay allowed: some were saved before the rule. The date box gets the limit, so
  // the browser points at the event before anything is sent, sample dates included.
  const [kept, setKept] = useState(() => new Set(draft.key ? c.events.map((e) => e.date) : []))
  const lastDay = new Date(Date.now() + 5.5 * 36e5 + 365 * 864e5).toISOString().slice(0, 10) // a year from today in India
  const tooFar = (date: string) => date > lastDay && !kept.has(date)
  // Edits apply to the latest draft, as photos finish shrinking after other edits.
  const up = (f: (c: Content) => Partial<Content>) => {
    setDirty(true)
    setDraft((d) => {
      const patch = f(d.content)
      return { ...d, content: { ...d.content, ...patch }, slug: !d.key && !d.slugTouched && patch.couple ? suggest(patch.couple) : d.slug }
    })
  }
  const pair = (k: 'couple' | 'families' | 'parents', i: number, v: string) => up((c) => ({ [k]: (i ? [c[k][0], v] : [v, c[k][1]]) as [string, string] }))
  const item = <K extends 'events' | 'story'>(k: K, i: number, patch: Partial<Content[K][number]>) => up((c) => ({ [k]: c[k].map((x, j) => (j === i ? { ...x, ...patch } : x)) }))
  const drop = (k: 'events' | 'story', i: number) =>
    up((c) => {
      // The wedding day stays the same event when one before it goes (when not picked, it is the second event).
      const main = c.mainEvent ?? Math.min(1, c.events.length - 1)
      return { [k]: c[k].filter((_, j) => j !== i), ...(k === 'events' && { mainEvent: main === i ? undefined : main > i ? main - 1 : main }) }
    })
  // An event moves one place earlier; the wedding day stays the same event, and each keeps the id replies point at.
  const raise = (i: number) =>
    up((c) => {
      const events = c.events.map((e, j) => ({ ...e, id: e.id ?? `e${j}` }))
      ;[events[i - 1], events[i]] = [events[i], events[i - 1]]
      const main = c.mainEvent ?? Math.min(1, c.events.length - 1)
      return { events, mainEvent: main === i ? i - 1 : main === i - 1 ? i : main }
    })
  const photo = (k: 'hero' | 'venue' | 'symbol' | 'rsvp' | 'bless' | 'finale') => (p: Photo | undefined) => up((c) => ({ photos: { ...c.photos, [k]: p } }))
  // A new site's address bar names its design, so a reload keeps the one picked here.
  // A new site can start from the card this browser made last. The card code loads only to look (it is large).
  // Coming from a card's "Make a website from this card" fills it in at once; otherwise the couple is offered it.
  const [card, setCard] = useState<{ name: string; cover: TypedCover; used: boolean } | null>(null)
  const looked = useRef(false)
  useEffect(() => {
    if (draft.key || looked.current) return
    looked.current = true
    import('../templates').then(({ loadDrafts, templateById }) => {
      const d = loadDrafts().find((i) => cardCover(i))
      if (!d) return
      const cover = cardCover(d)!
      let asked = false
      try {
        asked = sessionStorage.getItem('sitefromcard') === d.templateId
        sessionStorage.removeItem('sitefromcard')
      } catch {
        /* storage off */
      }
      if (asked) fillFromCard(cover)
      setCard({ name: templateById(d.templateId).name, cover, used: asked })
    }, () => {})
  }, [])
  const fillFromCard = (cover: TypedCover) => {
    up((c) => fromCard(c, cover))
    setCard((k) => k && { ...k, used: true })
    track('site_from_card')
  }
  const pickLook = (look: string) => {
    if (location.pathname.startsWith('/websites/')) history.replaceState(null, '', `/websites/${look}/edit/`)
    setDirty(true)
    // Coming to a themed design brings its own soundtrack unless a song is already picked (between two themed designs
    // the choice stays, "No music" too); other designs have none to keep.
    const themed = (id: string) => lookById(id)?.demo.music === THEME
    const to = lookById(look)
    setDraft((d) => ({ ...d, look, content: { ...(d.key || !to ? d.content : gapsFilled(d.content, lookById(d.look), to)), music: themed(look) ? (themed(d.look) ? d.content.music : (d.content.music ?? THEME)) : d.content.music === THEME ? undefined : d.content.music } }))
  }
  // Back to a blank site: after deleting one, or to make another. From an edit link this leaves for the new-site page.
  const restart = () => {
    try {
      localStorage.removeItem(DRAFT)
    } catch {
      /* nothing saved */
    }
    if (location.pathname.startsWith('/websites/')) {
      setKept(new Set())
      setDraft(() => startNew(draft.look))
    }
    else go(`/websites/${draft.look}/edit/`)
  }
  const count = photosIn(c).size
  const names = c.couple.filter(Boolean).join(' and ') || 'Your names'

  const [busy, setBusy] = useState(false)
  // What the publish button says while photos go up one at a time ("Adding photo 2 of 5").
  const [sending, setSending] = useState('')
  const [error, setError] = useState('')
  // A published site's edits live only on this page until saved (a reload opens the saved copy), so leaving asks first.
  const [dirty, setDirty] = useState(false)
  const unsaved = dirty && !!draft.key
  useEffect(() => {
    if (!unsaved) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', ask)
    return () => removeEventListener('beforeunload', ask)
  }, [unsaved])
  // Whether the address is free, asked a beat after typing stops ('' while unknown). A suggested address that is
  // taken gets a random tail instead, which is then checked in turn.
  const [slugState, setSlugState] = useState<'' | 'free' | 'taken'>('')
  const [slugLink, setSlugLink] = useState(false)
  useEffect(() => {
    setSlugState('')
    if (draft.key || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug) || draft.slug.length < 4) return
    let live = true
    const taken = () => (draft.slugTouched ? setSlugState('taken') : setDraft((d) => (d.slug === draft.slug && !d.slugTouched ? { ...d, slug: `${d.slug}-${tail()}` } : d)))
    const t = setTimeout(
      () =>
        api(`sites/${draft.slug}`).then(
          // With a publish already sent (pending), the site found may be its own: publishing again tells (200 or 409).
          () => live && (draft.pending ? setSlugState('') : taken()),
          (e: { status?: number }) => live && (e.status === 404 ? setSlugState('free') : e.status === 410 || e.status === 401 ? taken() : setSlugState('')),
        ),
      500,
    )
    return () => ((live = false), clearTimeout(t))
  }, [draft.slug, draft.key, draft.slugTouched, draft.pending])
  // How to reach the couple and how they found us, asked with a first publish (the email is required, see Reach).
  const [reach, setReach] = useState({ email: '', phone: '', marketing: false, heard: '' })
  // What a first publish stops for once (see publish): sample words guests would read as the couple's. (A missing email is a hard stop, checked first.)
  const [warned, setWarned] = useState(false)
  const left = leftovers(c)
  const checks = [
    ...(left.length ? [`These still have the design's sample words, which guests will read as yours: ${left.join(', ')}.`] : []),
  ]
  const [justPublished, setJustPublished] = useState(false)
  PREMIUM_PRICE = themeSite(draft) ? THEME_PRICE : BASE_PRICE
  const [saved, setSaved] = useState(false)
  // A save refused because another device saved since (409): the message offers a reload to that newer copy.
  const [stale, setStale] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  // "Preview with Premium": only the preview iframe is told (never part of the draft, so nothing of it is saved or published).
  const [tryPremium, setTryPremium] = useState(false)
  // Up to the links, once they are on the page (a scroll started before that is cut short as the page grows).
  useEffect(() => {
    if (justPublished) scrollTo(0, 0)
  }, [justPublished])
  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 4000)
    return () => clearTimeout(t)
  }, [saved])

  const publish = async (e: FormEvent) => {
    e.preventDefault()
    if (shrinking) return setError('A photo is still being added. Try again in a moment.')
    // The design's sample couple never goes live: that is someone trying the editor, not a wedding (no "publish anyway").
    // The edit link is emailed, so a first publish needs an email (the server insists too).
    if (!draft.key && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(reach.email.trim())) {
      setTimeout(() => document.getElementById('reach-email')?.focus(), 30)
      return setError('Add your email in step 7 so we can send you your edit link.')
    }
    if (c.shagun && hasShagun(lookById(draft.look)) && !UPI_ID.test(c.shagun.upi.trim())) {
      setTimeout(() => document.getElementById('shagun-upi')?.focus(), 30)
      return setError('Check the UPI ID in Shagun by UPI. It looks like name@bank, for example priya@okhdfcbank.')
    }
    if (!draft.key && left.includes('your names')) return setError("Type your own names in step 2 before you publish. The names there are the design's sample couple.")
    // A first publish with sample words still in stops once and lists them
    // above the button (an in-page step: some in-app browsers skip confirm() without showing it).
    if (!draft.key && checks.length && !warned) {
      setWarned(true)
      setTimeout(() => document.getElementById('before-publish')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30)
      return
    }
    setBusy(true)
    setError('')
    setStale(false)
    setSaved(false)
    // sample: the boxes still on the design's sample words; the Worker warns, then hides the site from guests (finishing in worker/src/index.ts).
    const body = { slug: draft.slug, look: draft.look, content: prep(c, lookById(draft.look)), sample: leftovers(prep(c, lookById(draft.look))) }
    // Set by a first publish below, so its photos and save go to the site it just made.
    let { key, updated } = draft
    try {
      if (!key) {
        // The key is made here and saved with the draft before anything is sent (see Draft).
        const pending = draft.pending ?? newKey()
        if (!draft.pending) {
          setDraft((d) => ({ ...d, pending }))
          saveDraft({ ...draft, pending })
        }
        // Only the words go with a first publish; its new photos follow one at a time, below.
        const { heard, ...contact } = reach
        let source = ''
        try {
          source = localStorage.getItem('source') ?? ''
        } catch {
          /* storage blocked */
        }
        const r = await api<SiteData & { key: string; updated: number; due?: boolean }>('sites', { method: 'POST', body: { ...body, content: withoutUnsent(body.content), key: pending, contact, source, heard } })
        ;({ key, updated } = r)
        const more = unsentIn(body.content).length > 0
        setKept(new Set(r.content.events.map((e) => e.date)))
        setDraft((d) => ({ ...d, content: more ? d.content : stored(d.content, r.content), key: r.key, pending: undefined, updated: r.updated, due: !!r.due }))
        setJustPublished(true)
        track('site_publish', { design: draft.look, heard })
        if (!more) return setDirty(false)
      }
      // New photos go one request each, and each is swapped into the draft as it lands: a dropped connection on a phone
      // loses one photo's upload, and the next try sends only the ones still missing.
      const unsent = unsentIn(body.content)
      for (const [i, src] of unsent.entries()) {
        setSending(`Adding photo ${i + 1} of ${unsent.length}`)
        const sent = await api<{ src: string }>(`sites/${draft.slug}/photos`, { method: 'POST', key, body: { src } }).catch((e: Error & { status?: number }) => {
          if (e.status === 404) return null // a Worker from before /photos: the save below carries the rest
          throw e
        })
        if (!sent) break
        body.content = swap(body.content, src, sent.src)
        setDraft((d) => ({ ...d, content: swap(d.content, src, sent.src) }))
      }
      setSending('')
      const s = await api<SiteData & { updated: number; finishing?: boolean; due?: boolean }>(`sites/${draft.slug}`, { method: 'PUT', key, body: { ...body, updated } })
      setKept(new Set(s.content.events.map((e) => e.date)))
      setDraft((d) => ({ ...d, content: stored(d.content, s.content), updated: s.updated, finishing: !!s.finishing, due: !!s.due }))
      if (draft.key) setSaved(true)
      setDirty(false)
    } catch (err) {
      const status = (err as { status?: number }).status
      // A first publish refused with 409: the address is someone else's, so this key made nothing and a new one is made
      // next time. A save refused with 409: another device saved since.
      if (status === 409 && !key) setDraft((d) => ({ ...d, pending: undefined }))
      setStale(status === 409 && !!key)
      // Published just now, but a photo or the save after it failed: the site is live, and Save changes sends the rest.
      const live = key && !draft.key && (unsentIn(body.content).length ? 'Your website is live, but some photos are not on it yet.' : 'Your website is live, but your photos are not saved on it yet.')
      setError(live ? `${live} ${(err as Error).message}` : (err as Error).message)
      // How often a publish or save fails, and how many new photos were still unsent when it did. No status means the
      // request never got an answer.
      track('site_publish_failed', {
        design: draft.look,
        first: !draft.key,
        status: status ?? 0,
        photos: unsentIn(body.content).length,
        error: String((err as Error).message).slice(0, 100),
      })
    } finally {
      setBusy(false)
      setSending('')
    }
  }

  // Live preview: the iframe asks for the site when it loads, and gets every edit after (a beat later, so typing
  // doesn't re-draw it on every key).
  const frame = useRef<HTMLIFrameElement>(null)
  const split = useSplit('site')
  const [view, setView] = useState<'phone' | 'computer'>('phone')
  const computer = view === 'computer'
  const stage = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(Math.max(0.1, Math.min(1, (e.contentRect.width - 12) / 1280, (e.contentRect.height - 12) / 800))))
    ro.observe(stage.current!)
    return () => ro.disconnect()
  }, [])
  const latest = useRef<SiteData & { premiumPreview?: boolean }>(null)
  const previewing = tryPremium && !draft.premium
  latest.current = { look: draft.look, content: prep(c, lookById(draft.look)), ...(previewing && { premiumPreview: true }) }
  useEffect(() => {
    const on = (e: MessageEvent) => e.origin === location.origin && e.data === 'preview-ready' && frame.current?.contentWindow?.postMessage(latest.current, location.origin)
    addEventListener('message', on)
    return () => removeEventListener('message', on)
  }, [])
  // A click on words in the preview puts the cursor in the box they come from, at the end of their line.
  const boxesNow = useRef({ c, shown })
  boxesNow.current = { c, shown }
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== 'site-text') return
      const { c, shown } = boxesNow.current
      const at = boxAt(c, [...shown], String(e.data.text))
      const box = at && formRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-field="${at.field}"] :is(input, textarea)`)
      if (!at || !box) return
      setShowPreview(false)
      const lines = box.value.split('\n')
      const end = lines.slice(0, at.line + 1).join('\n').length
      box.focus({ preventScroll: true })
      box.setSelectionRange(end, end)
      box.closest('[data-field]')!.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    addEventListener('message', on)
    return () => removeEventListener('message', on)
  }, [])
  useEffect(() => {
    const t = setTimeout(() => frame.current?.contentWindow?.postMessage(latest.current, location.origin), 150)
    return () => clearTimeout(t)
  }, [draft, previewing])

  const photoField = (label: string, photo: Photo | undefined, set: (p: Photo | undefined) => void, alt: string) => (
    <PhotoPick label={label} photo={photo} onChange={set} alt={alt} full={count >= maxPhotos(draft.premium)} onError={setError} />
  )

  return (
    // Couples' names and details never reach Clarity recordings.
    <div className="min-h-screen bg-rose text-ink" data-clarity-mask="true">
      <header className="velvet sticky top-0 z-20 text-rose shadow-[0_8px_24px_-12px_rgba(10,0,4,0.6)]">
        <div className="flex items-center gap-x-4 px-4 py-3 sm:px-6">
          <a href="/websites/" className="inline-flex shrink-0 items-center gap-1.5 py-2 text-[15px] text-rose/80 hover:text-rose pointer-coarse:min-h-11">
            <ArrowLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">All designs</span>
            <span className="sm:hidden">Back</span>
          </a>
          <span className="hidden lg:inline">
            <Wordmark />
          </span>
          <div className="ml-auto flex items-center gap-2">
            {unsaved && <span className="hidden text-[13px] text-rose/75 sm:inline">Unsaved changes</span>}
            <button type="button" onClick={() => setShowPreview(true)} className={`${btn} border border-zari/70 text-rose hover:bg-white/10 lg:hidden`}>
              Preview
            </button>
            <button type="submit" form="site-form" disabled={busy} className={`${btn} zari-button text-wine-deep`}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {sending || (draft.key ? 'Save changes' : themeSite(draft) ? 'Publish' : 'Publish free')}
            </button>
          </div>
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_min(var(--pane,450px),calc(100vw-420px))]" style={split.style}>
        <Boxes.Provider value={shown}>
        <form ref={formRef} id="site-form" onSubmit={publish} className="min-w-0 px-4 pb-24 pt-8 sm:px-8 lg:px-12">
          {/* Nothing can be typed while a save is on its way: the reply replaces the form's content. */}
          <div className="mx-auto max-w-2xl space-y-12" inert={busy}>
            {/* A long form: the steps stay in reach to jump between. */}
            <nav aria-label="Steps" className="sticky top-16 z-10 -mx-4 -mt-4 flex gap-2 overflow-x-auto bg-rose/95 px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
              {STEPS.slice(0, draft.key ? 6 : 7).map((t, i) => (
                <button key={t} type="button" onClick={() => document.getElementById(`step-${i + 1}`)?.scrollIntoView({ behavior: 'smooth' })} className={`${small} shrink-0 bg-paper/80`}>
                  <span className="font-display italic text-zari">{i + 1}</span> {t}
                </button>
              ))}
            </nav>
            <section className="space-y-4">
              <h1 className="font-display text-[34px] leading-tight tracking-[-0.015em] sm:text-[42px]">Your wedding website</h1>
              <p className="text-ink/70">{themeSite(draft) ? 'On shaaditemplate.com. Fill in your details and publish; you can keep editing after.' : 'Free, on shaaditemplate.com. Fill in your details and publish; you can keep editing after.'}</p>
              {draft.key && !hasOwnPhotos(draft) && <MadeForYou draft={draft} from="site_published" />}
              {draft.key && <Live draft={draft} fresh={justPublished} unsaved={unsaved} onKey={(key) => (keepKey(draft.slug, key), setDraft((d) => ({ ...d, key })))} />}
              {draft.key && <Premium draft={draft} setDraft={setDraft} fresh={justPublished} onCredit={(credit) => up(() => ({ credit: credit || undefined }))} onUpdate={(update) => up(() => ({ update: update || undefined }))} />}
            </section>

            {draft.key && <Replies slug={draft.slug} edit={draft.key} events={c.events} premium={draft.premium} guests={draft.guests} />}

            {draft.key && draft.due && !draft.premium && (
              <div role="alert" className="space-y-2 rounded-md bg-rose/40 p-4 ring-1 ring-maroon/25">
                <p className="font-medium text-maroon">Guests can’t open your website yet</p>
                <p className="text-[15px] text-ink/80">
                  {lookById(draft.look)?.name} is a paid design: {DESIGN_PRICE} one time. Until it is paid, guests see a “being finished” page.{' '}
                  <a href="#premium" className="text-wine underline underline-offset-2">
                    Pay and make it live
                  </a>
                </p>
              </div>
            )}

            {draft.finishing && (
              <div role="alert" className="space-y-2 rounded-md bg-rose/40 p-4 ring-1 ring-maroon/25">
                <p className="font-medium text-maroon">Your website is hidden from guests for now</p>
                <p className="text-[15px] text-ink/80">It still has the design's sample words, so guests see a "being finished" page instead. Change these below and press Save changes, and it goes back up at once:</p>
                <ul className="list-disc space-y-1 pl-5 text-[15px] text-ink/80">
                  {left.length ? left.map((x) => <li key={x}>{x}</li>) : <li>Nothing left to change. Press Save changes.</li>}
                </ul>
              </div>
            )}

            {draft.key && <GuestAlbum slug={draft.slug} edit={draft.key} premium={draft.premium} couple={c.couple} pass={draft.pass} />}

            {card && !draft.key && (
              <p role="status" className="rounded-md bg-zari/15 px-4 py-3 text-[15px] text-ink/85 ring-1 ring-zari/40">
                {card.used ? (
                  <>Filled in from your {card.name} card: {card.cover.venue || card.cover.date ? 'the names, venue and wedding date it had' : 'the names'}. Check them below.</>
                ) : (
                  <>
                    You made a {card.name} card.{' '}
                    <button type="button" onClick={() => fillFromCard(card.cover)} className="font-medium text-wine underline underline-offset-2 pointer-coarse:min-h-11">
                      Use its names, venue and date
                    </button>
                  </>
                )}
              </p>
            )}

            <section className="space-y-5">
              <Step n={1} title="Design, music and address" />
              <label className="block">
                <span className="text-[13px] text-ink/65">Design</span>
                <select value={draft.look} onChange={(e) => pickLook(e.target.value)} className={`${inputCls} select-chevron pr-10`}>
                  {LOOKS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.tradition}){PAID_SITES.includes(l.id) ? `, ${DESIGN_PRICE}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <MusicField theme={lookById(draft.look)?.demo.music === THEME ? draft.look : undefined} value={c.music} onChange={(music) => up(() => ({ music }))} songs={c.songs} onSongs={(songs) => up(() => ({ songs: songs.length ? songs : undefined }))} onSample={() => frame.current?.contentWindow?.postMessage(PAUSE, location.origin)} upload={draft.premium && draft.key ? (src) => api<{ src: string }>(`sites/${draft.slug}/song`, { method: 'POST', key: draft.key, body: { src } }).then((r) => r.src) : undefined} />
              {draft.premium && (
                <div>
                  <Text label="Your video (optional, a YouTube link), shown near the end of your site" value={c.video ?? ''} onChange={(v) => up(() => ({ video: v.trim() || undefined }))} placeholder="https://youtu.be/…" maxLength={200} />
                  {c.video && !youTubeId(c.video) && <p className="mt-1 text-[13px] text-wine">That doesn’t look like a YouTube video link. Copy it from Share on the video.</p>}
                </div>
              )}
              {!draft.premium && (
                <p className="text-[13px] text-ink/60">
                  Want your own song file, or your pre-wedding film on the site? Both come with <PremiumLink live={!!draft.key}>Premium</PremiumLink>.
                </p>
              )}
              <StyleField look={lookById(draft.look) ?? LOOKS[0]} value={c.style} onChange={(style) => up(() => ({ style: style.size || style.text || style.accent ? style : undefined }))} />
              {draft.key ? (
                <p className="text-[15px] text-ink/75">
                  Your address: <strong className="font-medium">shaaditemplate.com/w/{draft.slug}</strong>
                </p>
              ) : (
                <label className="block">
                  <span className="text-[13px] text-ink/65">Your address</span>
                  <span className="mt-1.5 flex items-stretch overflow-hidden rounded-md border border-wine/20 bg-paper focus-within:border-wine focus-within:ring-2 focus-within:ring-zari/40">
                    <span className="flex items-center bg-wine/5 px-3 text-[15px] text-ink/60">shaaditemplate.com/w/</span>
                    <input
                      value={draft.slug}
                      onChange={(e) => {
                        // A pasted link (often the venue's map link) would become https-maps-app-goo-gl-...: keep the
                        // address as it was and say what goes here.
                        const link = /^\s*(https?:|www\.)|:\/\//i.test(e.target.value)
                        setSlugLink(link)
                        if (!link) setDraft((d) => ({ ...d, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, ''), slugTouched: true }))
                      }}
                      required
                      minLength={4}
                      maxLength={40}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      title="Lowercase letters, numbers and single hyphens"
                      className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-base outline-none"
                    />
                  </span>
                  <span className="mt-1.5 block text-[13px] text-ink/55">
                    Lowercase letters, numbers and hyphens. You can't change it after publishing.{' '}
                    <span aria-live="polite" className={slugLink || slugState === 'taken' ? 'font-medium text-maroon' : 'font-medium text-wine'}>
                      {slugLink ? 'That looks like a link. Use your names, like priya-rahul; add the venue map under each event.' : slugState === 'free' ? 'This address is free.' : slugState === 'taken' ? 'This address is taken. Try another.' : ''}
                    </span>
                  </span>
                </label>
              )}
            </section>

            <section className="space-y-5">
              <Step n={2} title="The two of you" />
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="space-y-4">
                    <Text field={`couple.${i}`} label={i ? "Groom's first name" : "Bride's first name"} value={c.couple[i]} onChange={(v) => pair('couple', i, v)} required maxLength={40} />
                    <Text field={`families.${i}`} label="Family name guests pick in the RSVP (optional)" value={c.families[i]} onChange={(v) => pair('families', i, v)} placeholder={c.couple[i] ? `${c.couple[i]}’s family` : 'Sharma family'} maxLength={80} />
                    <Text field={`parents.${i}`} label="Son or daughter of" value={c.parents[i]} onChange={(v) => pair('parents', i, v)} multiline maxLength={300} />
                  </div>
                ))}
              </div>
              <Text field="invite" label="Invitation line (optional)" value={c.invite} onChange={(invite) => up(() => ({ invite }))} multiline maxLength={400} />
              <OwnScript>
                {(lang) => (
                  <>
                    <Script
                      field="nativeNames"
                      lang={lang}
                      label="Both your names in one line (optional)"
                      hint={`Shown under your names. Write the bride's and the groom's name together, like ${OWN[lang].names}.`}
                      value={c.nativeNames ?? ''}
                      onChange={(nativeNames) => up(() => ({ nativeNames }))}
                      placeholder={OWN[lang].names}
                      person
                    />
                    {/* A couple who read the two boxes as "bride, groom" typed one name here and the other as the prayer. */}
                    <OneName value={c.nativeNames ?? ''} couple={c.couple} example={OWN[lang].names} />
                    <Script
                      field="invocation"
                      lang={lang}
                      label="Prayer line above your names (optional)"
                      hint="A line for your god, not a name. Leave it empty for none."
                      value={c.invocation ?? ''}
                      onChange={(invocation) => up(() => ({ invocation }))}
                      placeholder={OWN[lang].prayers[0]}
                    />
                    <div className="-mt-1 flex flex-wrap gap-2">
                      {[...OWN[lang].prayers, 'ੴ ਸਤਿ ਨਾਮੁ'].map((p) => (
                        <button key={p} type="button" onClick={() => up(() => ({ invocation: p }))} aria-pressed={c.invocation === p} className={`${small} ${c.invocation === p ? 'bg-wine/10' : ''}`}>
                          {p}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </OwnScript>
            </section>

            <section className="space-y-5">
              <Step n={3} title="Where and when" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Text field="city" label="City (optional)" value={c.city} onChange={(city) => up(() => ({ city }))} maxLength={60} />
                {!c.hide?.includes('rsvp') && <Text field="rsvpBy" label="Reply by (optional)" value={c.rsvpBy} onChange={(rsvpBy) => up(() => ({ rsvpBy }))} placeholder="15 November" maxLength={40} />}
              </div>
              <fieldset className="space-y-2">
                <legend className="text-[13px] text-ink/65">Sections on your site</legend>
                {(
                  [
                    ['rsvp', 'RSVP form (“Will you join us?”)'],
                    ['blessings', 'Blessings from guests'],
                    // Only where the design draws them whatever the couple writes.
                    ...(lookById(draft.look)?.bespoke ? [] : [['date', 'Save-the-date countdown'] as const]),
                    ...(lookById(draft.look)?.bespoke === 'aangan' ? [['gallery', 'Photo gallery'] as const] : []),
                  ] as const
                ).map(([s, label]) => (
                  <label key={s} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                    <input
                      type="checkbox"
                      checked={!c.hide?.includes(s)}
                      onChange={(e) => {
                        const on = e.target.checked
                        up((c) => ({ hide: on ? c.hide?.filter((x) => x !== s) : [...(c.hide ?? []), s] }))
                      }}
                      className="size-4 accent-wine"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <Text field="venue" label="Main venue (optional, the map link searches for this)" value={c.venue} onChange={(venue) => up(() => ({ venue }))} maxLength={160} />
              <Text field="stay" label="Travel and stay, shown under the venue (optional)" value={c.stay ?? ''} onChange={(stay) => up(() => ({ stay }))} placeholder="Rooms are held at the hotel until 1 November. Mention our names when you book." multiline rows={2} maxLength={300} />
              {/* Function times are the venue's own clock: a wedding in New Jersey is typed in New Jersey time. */}
              <label className="block">
                <span className="text-[13px] text-ink/65">Time zone of the wedding (guests elsewhere also see their own time)</span>
                <select value={c.zone ?? IST} onChange={(e) => up(() => ({ zone: e.target.value === IST ? undefined : e.target.value }))} className={`${inputCls} select-chevron pr-10`}>
                  {zoneOptions(c.zone).map(([z, label]) => (
                    <option key={z} value={z}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="space-y-4">
                {c.events.map((e, i) => (
                  <fieldset key={i} className="space-y-3 rounded-md bg-paper/70 p-4 ring-1 ring-wine/10">
                    <legend className="sr-only">Event {i + 1}</legend>
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                      <Text field={`events.${i}.name`} label="Event" value={e.name} onChange={(name) => item('events', i, { name })} required maxLength={60} />
                      <label className="block">
                        <span className="text-[13px] text-ink/65">Date</span>
                        <input type="date" value={e.date} onChange={(x) => item('events', i, { date: x.target.value })} required max={kept.has(e.date) ? undefined : lastDay} className={inputCls} />
                      </label>
                      <label className="block">
                        <span className="text-[13px] text-ink/65">Starts ({zoneShort(c.zone)})</span>
                        <input type="time" value={e.time} onChange={(x) => item('events', i, { time: x.target.value })} required className={inputCls} />
                      </label>
                    </div>
                    {tooFar(e.date) && <p className="text-[13px] text-maroon">Choose a date up to a year from today, by {new Date(`${lastDay}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.</p>}
                    {RICH.has(lookById(draft.look)?.bespoke ?? '') && <Text field={`events.${i}.script`} label="Name in your own script, like నిశ్చితార్థం or আইবুড়ো ভাত (optional)" value={e.script ?? ''} onChange={(script) => item('events', i, { script })} maxLength={60} />}
                    <Text field={`events.${i}.where`} label="Place within the venue (optional)" value={e.where} onChange={(where) => item('events', i, { where })} placeholder="in the palace lawns" maxLength={120} />
                    <Text field={`events.${i}.note`} label={lookById(draft.look)?.bespoke === 'kailash-vivah' ? 'Place for this function, like Sharma Residence (optional)' : 'Note for guests (optional)'} value={e.note} onChange={(note) => item('events', i, { note })} maxLength={300} />
                    {eventMaps(lookById(draft.look)) && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                      <input type="checkbox" checked={e.map === undefined} onChange={(x) => item('events', i, { map: x.target.checked ? undefined : '' })} className="size-4 accent-wine" />
                      At the main venue (Directions take guests there)
                    </label>
                    )}
                    {e.map !== undefined && <Text field={`events.${i}.map`} label="Directions (optional): a Google Maps link or the address" value={e.map} onChange={(map) => item('events', i, { map })} placeholder="https://maps.app.goo.gl/…" maxLength={500} />}
                    <Text field={`events.${i}.live`} label="Livestream link (optional): for guests who can't come" value={e.live ?? ''} onChange={(live) => item('events', i, { live: live.trim() || undefined })} placeholder="https://youtube.com/live/…" maxLength={500} />
                    {e.live && !/^https:\/\/\S+$/i.test(e.live) && <p className="text-[13px] text-maroon">Paste the full link, starting with https://</p>}
                    {slots.events && photoField('Photo', e.photo, (photo) => item('events', i, { photo }), e.name)}
                    <div className="flex flex-wrap gap-2">
                      {i > 0 && (
                        <button type="button" onClick={() => raise(i)} className={small}>
                          <ArrowUp className="size-4" aria-hidden /> Move earlier
                        </button>
                      )}
                      {c.events.length > 1 && (
                        <button type="button" onClick={() => drop('events', i)} className={small}>
                          <Trash2 className="size-4" aria-hidden /> Remove {e.name || 'event'}
                        </button>
                      )}
                    </div>
                  </fieldset>
                ))}
                {c.events.length > 1 && (
                  <label className="block">
                    <span className="text-[13px] text-ink/65">The wedding day (for the countdown and save-the-date)</span>
                    <select value={c.mainEvent ?? Math.min(1, c.events.length - 1)} onChange={(e) => up(() => ({ mainEvent: Number(e.target.value) }))} className={`${inputCls} select-chevron pr-10`}>
                      {c.events.map((e, i) => (
                        <option key={i} value={i}>
                          {e.name || `Event ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {c.events.length < 8 && (
                  <button type="button" onClick={() => up((c) => ({ events: [...c.events, { id: Math.random().toString(36).slice(2, 8), name: '', date: '', time: '19:00', where: '', note: '' }] }))} className={small}>
                    <Plus className="size-4" aria-hidden /> Add an event
                  </button>
                )}
                {!draft.premium && (
                  <div className="-mx-3 divide-y divide-zari/25 border-y border-zari/25">
                    <Locked feature="headcount_events" title="Know how many are coming to each function">
                      Adults, children and food choice for each function, for the caterer.
                    </Locked>
                    <Locked feature="guest_links_events" title="A link for each guest">
                      Greets them by name and shows only the functions they are invited to.
                    </Locked>
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-5">
              <Step n={4} title="Photos" />
              <p className="text-[15px] text-ink/70">
                Up to {maxPhotos(draft.premium)} photos across the site ({count} used), counting the ones on your events and story. Any you leave out show the design's own photo.
                {!draft.premium && count >= maxPhotos() && (
                  <>
                    {' '}
                    Need more? <PremiumLink live={!!draft.key}>Premium allows 40</PremiumLink>.
                  </>
                )}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {slots.hero && photoField('Cover photo', c.photos.hero, photo('hero'), names)}
                {slots.hero && draft.look === 'shehar-sketch' && <SketchFaces onChange={photo('hero')} alt={names} onError={setError} set={!!c.photos.hero} />}
                {slots.venue && photoField('Venue photo', c.photos.venue, photo('venue'), c.venue)}
                {slots.extras && photoField('Photo behind the reply form (optional)', c.photos.rsvp, photo('rsvp'), names)}
                {slots.extras && photoField('Photo behind the blessings (optional)', c.photos.bless, photo('bless'), names)}
                {slots.extras && photoField('Photo for the closing (optional)', c.photos.finale, photo('finale'), names)}
              </div>
              {!slots.hero && !slots.gallery && <p className="text-[15px] text-ink/70">This design has no photos. Pick another design to show yours.</p>}
              {lookById(draft.look)?.bespoke === 'seal' &&
                (draft.premium ? (
                  photoField('Your monogram (in place of the initials)', c.photos.symbol, photo('symbol'), `${names} monogram`)
                ) : (
                  <p className="text-[13px] text-ink/65">
                    Have your own monogram or logo? Show it in place of the initials with <PremiumLink live={!!draft.key}>Premium</PremiumLink>.
                  </p>
                ))}
              {slots.gallery > 0 && (
              <div>
                <span className="text-[13px] text-ink/65">Gallery (up to {slots.gallery})</span>
                <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {c.photos.gallery.map((p, i) => (
                    <li key={p.src.slice(-40) + i} className="relative">
                      <img src={p.src} alt="" className="aspect-square w-full rounded-md object-cover" />
                      <button type="button" aria-label={`Remove gallery photo ${i + 1}`} onClick={() => up((c) => ({ photos: { ...c.photos, gallery: c.photos.gallery.filter((_, j) => j !== i) } }))} className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-wine-deep/80 text-rose pointer-coarse:size-11">
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </li>
                  ))}
                  {c.photos.gallery.length < slots.gallery && count < maxPhotos(draft.premium) && (
                    <li>
                      <label className="grid aspect-square w-full cursor-pointer place-items-center rounded-md border border-dashed border-wine/30 text-sm text-wine hover:bg-wine/5">
                        <span className="flex flex-col items-center gap-1">
                          <Plus className="size-5" aria-hidden /> Add photos
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          onChange={async (e) => {
                            const room = Math.min(slots.gallery - c.photos.gallery.length, maxPhotos(draft.premium) - count)
                            const files = [...(e.target.files ?? [])].slice(0, room)
                            e.target.value = ''
                            try {
                              const added: Photo[] = []
                              for (const f of files) added.push(await shrink(f, names)) // one at a time: each is ~200 MB decoded on a phone
                              up((c) => ({ photos: { ...c.photos, gallery: [...c.photos.gallery, ...added] } }))
                            } catch {
                              setError('One of those photos could not be opened (it may be a HEIC or a very large photo). Take a screenshot of it and add the screenshot.')
                            }
                          }}
                        />
                      </label>
                    </li>
                  )}
                </ul>
              </div>
              )}
            </section>

            <section className="space-y-5">
              <Step n={5} title="Your story" />
              {/* Three themed designs have no story section, and Comic Line has room for two chapters. */}
              {!stories && <p className="text-[15px] text-ink/70">This design has no story section. Pick another design to tell your story.</p>}
              {stories > 0 && stories < 6 && <p className="text-[15px] text-ink/70">This design has room for {stories} chapters.</p>}
              {c.story.slice(0, stories).map((s, i) => (
                <fieldset key={i} className="space-y-3 rounded-md bg-paper/70 p-4 ring-1 ring-wine/10">
                  <legend className="sr-only">Chapter {i + 1}</legend>
                  <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
                    <Text field={`story.${i}.year`} label="Year" value={s.year} onChange={(year) => item('story', i, { year })} maxLength={12} />
                    <Text field={`story.${i}.title`} label="Title" value={s.title} onChange={(title) => item('story', i, { title })} maxLength={80} />
                  </div>
                  <Text field={`story.${i}.body`} label="What happened" value={s.body} onChange={(body) => item('story', i, { body })} multiline maxLength={400} />
                  {photoField('Photo', s.photo, (photo) => item('story', i, { photo }), s.title)}
                  <button type="button" onClick={() => drop('story', i)} className={small}>
                    <Trash2 className="size-4" aria-hidden /> Remove this chapter
                  </button>
                </fieldset>
              ))}
              {c.story.length < stories && (
                <button type="button" onClick={() => up((c) => ({ story: [...c.story, { year: '', title: '', body: '' }] }))} className={small}>
                  <Plus className="size-4" aria-hidden /> Add a chapter
                </button>
              )}
              {shown.has('meet.0.bio') && (
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="space-y-3">
                  <Text
                    field={`meet.${i}.bio`}
                    label={`About ${c.couple[i] || (i ? 'the second of you' : 'the first of you')} (optional)`}
                    value={c.meet?.[i]?.bio ?? ''}
                    onChange={(bio) => up((c) => ({ meet: [0, 1].map((j) => (j === i ? { ...c.meet?.[j], bio } : (c.meet?.[j] ?? { bio: '' }))) }))}
                    multiline
                    maxLength={500}
                  />
                  {photoField('Photo beside it', c.meet?.[i]?.photo, (photo) => up((c) => ({ meet: [0, 1].map((j) => ({ bio: '', ...c.meet?.[j], ...(j === i && { photo }) })) })), c.couple[i])}
                  </div>
                ))}
              </div>
              )}
            </section>

            <section className="space-y-5">
              <Step n={6} title="Notes for guests" />
              <Text field="note" label="A note from the two of you (optional)" value={c.note ?? ''} onChange={(note) => up(() => ({ note }))} multiline maxLength={400} />
              <Text field="notes" label="Things to note, one per line (optional)" value={c.notes.join('\n')} onChange={(v) => up(() => ({ notes: v.split('\n').slice(0, 20) }))} multiline rows={4} />
              <Text field="compliments" label="With best compliments from, one per line (optional)" value={(c.compliments ?? []).join('\n')} onChange={(v) => up(() => ({ compliments: v.split('\n').slice(0, 20) }))} multiline rows={3} />
              {RICH.has(lookById(draft.look)?.bespoke ?? '') && (
                <Text field="dress" label="What to wear, one function per line, like Nikah: White or ivory #f6f1e6 #e9dcc4 (the # colours are the swatches; optional)" value={readSite(c, 'dress')} onChange={(v) => up((c) => writeSite(c, 'dress', v.split('\n').slice(0, 12).join('\n')))} multiline rows={4} />
              )}
              {lineBoxes(lookById(draft.look)).map((b) => (
                <Text key={b.key} field={`lines.${b.key}`} label={b.label} value={c.lines?.[b.key] ?? ''} onChange={(v) => up((c) => writeSite(c, `lines.${b.key}`, v))} multiline={!!b.rows} rows={b.rows} maxLength={b.max} />
              ))}
              {lookById(draft.look)?.bespoke === 'seal' && (
                <>
                  <Text field="dress" label="What to wear, one function per line, like Mehendi: Pastel greens (optional)" value={readSite(c, 'dress')} onChange={(v) => up((c) => writeSite(c, 'dress', v.split('\n').slice(0, 12).join('\n')))} multiline rows={3} />
                  <Text field="rsvpContact.names" label="Who guests can ask about the RSVP, one name per line (optional)" value={readSite(c, 'rsvpContact.names')} onChange={(v) => up((c) => writeSite(c, 'rsvpContact.names', v.split('\n').slice(0, 6).join('\n')))} multiline rows={2} />
                  <Text field="rsvpContact.phones" label="Their phone numbers, one per line (optional)" value={readSite(c, 'rsvpContact.phones')} onChange={(v) => up((c) => writeSite(c, 'rsvpContact.phones', v.split('\n').slice(0, 4).join('\n')))} multiline rows={2} placeholder="+91 98765 43210" />
                  {(c.rsvpContact?.phones ?? []).some((p) => p.trim() && !PHONE.test(p.trim())) && <p className="text-[13px] text-maroon">Use only digits, spaces, brackets and dashes, like +91 98765 43210. Anything else is left off your site.</p>}
                </>
              )}
            </section>

            {hasShagun(lookById(draft.look)) && <ShagunField value={c.shagun} couple={c.couple} onChange={(shagun) => up(() => ({ shagun }))} />}

            {!draft.key && <Reach value={reach} onChange={setReach} />}

            <section className="space-y-3 border-t border-zari/40 pt-8">
              {!draft.key && <MadeForYou draft={draft} from="site_start" />}
              {warned && !draft.key && checks.length > 0 && (
                <div id="before-publish" role="alert" className="space-y-2 rounded-md bg-rose/40 p-4 ring-1 ring-maroon/25">
                  <p className="font-medium text-maroon">Before you publish</p>
                  <ul className="list-disc space-y-1 pl-5 text-[15px] text-ink/80">
                    {checks.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <p className="text-[13px] text-ink/60">Fix them above, or publish as it is.</p>
                </div>
              )}
              <button type="submit" disabled={busy} className={`${btn} zari-button px-6 text-wine-deep`}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {sending || (draft.key ? 'Save changes' : warned && checks.length ? 'Publish anyway' : themeSite(draft) ? 'Publish' : 'Publish free')}
              </button>
              {!draft.key && themeSite(draft) && <p className="text-[14px] text-ink/70">Publishing is free. Guests can open it once you pay {DESIGN_PRICE}, one time.</p>}
              {!draft.key && !themeSite(draft) && <p className="text-[14px] text-ink/70">Publishing is free. Once it is live you can add Premium for {PREMIUM_PRICE}, one time, to keep it forever, remove our footer and give each guest their own link. <a href={`${GUIDE}#premium`} target="_blank" rel="noreferrer" onClick={() => track('premium_guide_click', { from: 'publish' })} className="underline underline-offset-2">What Premium adds</a>.</p>}
              <p className="text-[13px] text-ink/60">
                By publishing you agree to our{' '}
                <a href="/terms.html" className="underline underline-offset-2">
                  terms
                </a>
                . Your site can be seen by anyone with its link{draft.pass ? ' and password' : ''} and is not listed by search engines{draft.premium ? '' : `, and it is deleted ${draft.keepDays ?? 5} days after your last function`}. See our{' '}
                <a href="/privacy.html" className="underline underline-offset-2">
                  privacy policy
                </a>
                .
              </p>
              {draft.key && (
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <Ask
                    className="text-[13px] text-wine underline underline-offset-2 pointer-coarse:min-h-11"
                    question="Start a new website? Keep your edit link: it is the only way back to this one."
                    yes="Start a new one"
                    onYes={restart}
                  >
                    Start a new website instead
                  </Ask>
                  <Ask
                    className="text-[13px] text-wine underline underline-offset-2 pointer-coarse:min-h-11"
                    question="Forget this website on this device? It stays live. Keep your edit link: it is the only way back to it."
                    yes="Forget it here"
                    onYes={() => (forgetKey(draft.slug), restart())}
                  >
                    Forget this site on this device
                  </Ask>
                  <Ask
                    className="text-[13px] text-maroon underline underline-offset-2 pointer-coarse:min-h-11"
                    question="Delete your website for good? Its photos, replies and blessings go too. This cannot be undone."
                    yes="Delete it for good"
                    onYes={async () => {
                      try {
                        await api(`sites/${draft.slug}`, { method: 'DELETE', key: draft.key })
                        restart()
                      } catch (err) {
                        setError((err as Error).message)
                      }
                    }}
                  >
                    Delete this website
                  </Ask>
                </div>
              )}
            </section>
          </div>
        </form>
        </Boxes.Provider>

        {/* Fixed to the screen, so it is seen wherever in the long form the button was pressed. */}
        {(error || saved) && (
          <p role="alert" className={`fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-md px-4 py-3 text-[15px] shadow-xl ${error ? 'bg-maroon text-rose' : 'bg-paper text-wine ring-1 ring-zari'}`}>
            <span className="flex-1">{error || 'Saved. Your website is up to date.'}</span>
            {error && stale && (
              // Unsaved words are lost on reload, so the couple chooses: Close keeps this page to copy them first.
              <button type="button" onClick={() => location.reload()} className="font-medium underline underline-offset-2 pointer-coarse:min-h-11">
                Reload
              </button>
            )}
            <button type="button" onClick={() => (setError(''), setSaved(false))} className="underline underline-offset-2 pointer-coarse:min-h-11">
              Close
            </button>
          </p>
        )}

        {/* The live site: in a phone-sized frame, or as a computer shows it (a 1280 by 800 window, scaled to fit).
            On wide screens it sits beside the form; on phones it opens full screen behind "Preview". */}
        <aside className={`${showPreview ? 'fixed inset-0 z-30 flex' : 'hidden'} velvet flex-col lg:sticky lg:top-[64px] lg:z-auto lg:flex lg:h-[calc(100svh-64px)] lg:p-6`}>
          {split.handle}
          <div className="flex items-center justify-between px-4 py-2 text-rose lg:hidden">
            <span className="text-sm text-rose/75">Preview</span>
            <button type="button" onClick={() => setShowPreview(false)} className={`${btn} border border-zari/70`}>
              Back to editing
            </button>
          </div>
          {previewing && <PremiumPreviewBanner live={!!draft.key} onBack={() => setTryPremium(false)} />}
          <div ref={stage} className="grid min-h-0 w-full flex-1 place-items-center overflow-hidden">
            <div className={computer ? 'overflow-hidden rounded-lg border-[6px] border-[#120b0e] shadow-2xl' : 'h-full w-full lg:max-w-[402px]'} style={computer ? { width: 1280 * scale + 12, height: 800 * scale + 12 } : undefined}>
              <iframe
                ref={frame}
                src="/websites/preview/"
                title="Preview of your wedding website"
                className={`block border-0 bg-[#0e0a0c] ${computer ? 'origin-top-left' : 'h-full w-full lg:rounded-[1.6rem] lg:border-[6px] lg:border-[#120b0e] lg:shadow-2xl'}`}
                style={computer ? { width: 1280, height: 800, transform: `scale(${scale})` } : undefined}
              />
            </div>
          </div>
          <div className="mx-auto my-2 flex flex-wrap items-center justify-center gap-3 lg:mb-0 lg:mt-4">
            <Segmented
              dark
              label="Preview as seen on"
              value={view}
              onChange={(v) => {
                setView(v)
                // A computer's view needs room to be read: give the preview half the window if it has less.
                if (v === 'computer' && innerWidth >= 1024 && stage.current!.clientWidth < 600) split.set(innerWidth / 2)
              }}
              options={[
                { id: 'phone', label: 'Phone' },
                { id: 'computer', label: 'Computer' },
              ]}
            />
            <button type="button" onClick={() => frame.current?.contentWindow?.postMessage('preview-replay', location.origin)} className={`${btn} border border-zari/70 text-rose hover:bg-white/10`}>
              Replay the opening
            </button>
            {!draft.premium && !tryPremium && (
              <button
                type="button"
                onClick={() => (track('premium_preview', { design: draft.look, published: !!draft.key }), setTryPremium(true))}
                className={`${btn} border border-zari/70 text-rose hover:bg-white/10`}
              >
                <Lock className="size-3.5" aria-hidden /> Preview with Premium
              </button>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}

const startNew = (look: string): Draft => {
  const content = fresh(lookById(look) ?? LOOKS[0])
  return { look, content, slug: suggest(content.couple) }
}

const STEPS = ['Design', 'Names', 'Events', 'Photos', 'Story', 'Notes', 'Edit link']
const Step = ({ n, title }: { n: number; title: string }) => (
  <h2 id={`step-${n}`} className="scroll-mt-32 flex items-baseline gap-3 border-b border-zari/40 pb-3 font-display text-2xl">
    <span className="font-display text-xl italic text-zari">{n}</span>
    {title}
  </h2>
)

// Background music, next to the design because it sets the site's feel: off, one of the ready-picked film songs or
// any YouTube song (both play in YouTube's player when the guest taps "Play our song"). Each film song can be heard
// here before choosing it. The instrumentals are no longer offered; a site that already has one keeps it here.
// A themed design (theme: its id) also offers its own soundtrack, first.
// The couple's own YouTube loops, once named and added, join the list (kept with the site, so the edit link has them).
type Mine = NonNullable<Content['songs']>
// upload (Premium, once published): sends the couple's own song file (a data URL) and gives back its address.
function MusicField({ value, theme, onChange, songs = [], onSongs, onSample, upload }: { value?: string; theme?: string; onChange: (v: string | undefined) => void; songs?: Mine; onSongs: (s: Mine) => void; onSample: () => void; upload?: (src: string) => Promise<string> }) {
  const all = [...SONGS.map((s) => ({ ...s, mine: false })), ...songs.map((s, i) => ({ id: `mine-${i}`, name: s.name, link: s.link, mine: true }))]
  const [yt, setYt] = useState(!!value && !value.startsWith('track:') && value !== THEME && !ownSong(value) && !all.some((s) => s.link === value))
  const [sending, setSending] = useState('')
  const sendSong = async (f: File | undefined) => {
    if (!f || !upload) return
    if (!/^audio\/(mpeg|mp3|mp4|x-m4a|aac)$/.test(f.type)) return setSending('Use an MP3 or M4A file.')
    if (f.size > 8_000_000) return setSending('The song must be under 8 MB.')
    setSending('Adding your song…')
    try {
      const src = await new Promise<string>((ok, no) => Object.assign(new FileReader(), { onload: (e: ProgressEvent<FileReader>) => ok(String(e.target!.result)), onerror: no }).readAsDataURL(f))
      pick(await upload(src))
      setSending('Added. Press Save changes to put it on your site.')
    } catch (e) {
      setSending(e instanceof Error ? e.message : 'Could not add the song. Please try again.')
    }
  }
  const [naming, setNaming] = useState<string | null>(null) // the name being typed, once Add is tapped
  // Saves the YouTube loop being chosen under the couple's name for it, and selects it in the list.
  const add = () => {
    if (!naming?.trim() || !value) return
    onSongs([...songs, { name: naming.trim(), link: value }])
    setNaming(null)
    setYt(false)
  }
  const clip = yt && value ? youTubeClip(value) : undefined
  const id = clip?.id
  const sample = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [hearing, setHearing] = useState<string | null>(null)
  // One song at a time: a sample here pauses the preview's song, and the preview's song starting pauses the sample.
  useEffect(() => {
    if (playing || hearing) onSample()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, hearing])
  useEffect(
    () =>
      onPreviewPlaying(() => {
        sample.current?.pause()
        setHearing(null)
      }),
    [],
  )
  const listen = (t: Pick<Track, 'id' | 'src'>, restart = false) => {
    const a = sample.current
    if (!a) return
    setHearing(null)
    if (playing === t.id && !restart) return a.pause()
    a.src = t.src
    a.play().catch(() => setPlaying(null))
  }
  const hear = (id: string) => {
    sample.current?.pause()
    setHearing(hearing === id ? null : id)
  }
  const choice = yt ? 'youtube' : (value ?? '')
  // Choosing a song starts it at once; choosing no music or YouTube stops whatever plays.
  const pick = (v: string, start?: () => void) => {
    setYt(v === 'youtube')
    onChange(v === 'youtube' || !v ? undefined : v)
    sample.current?.pause()
    setHearing(null)
    start?.()
  }
  const toggle = (on: boolean, label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} aria-label={`${on ? 'Pause' : 'Play'} ${label}`} className="grid size-9 shrink-0 place-items-center rounded-full text-wine ring-1 ring-wine/20 hover:bg-wine/5 pointer-coarse:size-11">
      <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden>
        {on ? <path d="M4 2.5h2.6v11H4zM9.4 2.5H12v11H9.4z" /> : <path d="M4.5 2.2v11.6L13.5 8z" />}
      </svg>
    </button>
  )
  const row = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 ring-1 transition'
  const ring = (on: boolean) => (on ? 'bg-paper ring-wine/40' : 'ring-wine/10 hover:ring-wine/25')
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] text-ink/65">Background music (optional)</legend>
      <audio ref={sample} onPlay={() => setPlaying(TRACKS.find((t) => sample.current?.src === t.src)?.id ?? null)} onPause={() => setPlaying(null)} onEnded={() => setPlaying(null)} />
      {theme && (
        <div className={`${row} ${ring(choice === THEME)}`}>
          <label className="flex flex-1 cursor-pointer items-center gap-3">
            <input type="radio" name="music" checked={choice === THEME} onChange={() => pick(THEME, () => setHearing('theme'))} className="size-4 accent-wine" />
            The design’s theme music
          </label>
          {toggle(hearing === 'theme', 'the theme music', () => hear('theme'))}
        </div>
      )}
      <label className={`${row} ${ring(choice === '')}`}>
        <input type="radio" name="music" checked={choice === ''} onChange={() => pick('')} className="size-4 accent-wine" />
        No music
      </label>
      {all.map((s) => (
        <div key={s.id} className={`${row} ${ring(choice === s.link)}`}>
          <label className="flex flex-1 cursor-pointer items-center gap-3">
            <input type="radio" name="music" checked={choice === s.link} onChange={() => pick(s.link, () => setHearing(s.id))} className="size-4 accent-wine" />
            {s.name}
          </label>
          {toggle(hearing === s.id, s.name, () => hear(s.id))}
          {s.mine && (
            <button type="button" onClick={() => { setHearing(null); if (value === s.link) pick(''); onSongs(songs.filter((x) => x.link !== s.link || x.name !== s.name)) }} aria-label={`Remove ${s.name} from your list`} className="grid size-9 shrink-0 place-items-center rounded-full text-ink/50 hover:bg-wine/5 hover:text-wine pointer-coarse:size-11">
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
      ))}
      {hearing && <SongSample key={hearing} link={hearing === 'theme' ? THEMES[theme!].link : all.find((s) => s.id === hearing)!.link} />}
      {TRACKS.filter((t) => value === `track:${t.id}`).map((t) => (
        <div key={t.id} className={`${row} ${ring(choice === `track:${t.id}`)}`}>
          <label className="flex flex-1 cursor-pointer items-center gap-3">
            <input type="radio" name="music" checked={choice === `track:${t.id}`} onChange={() => pick(`track:${t.id}`, () => listen(t, true))} className="size-4 accent-wine" />
            {t.name}
          </label>
          {toggle(playing === t.id, t.name, () => listen(t))}
        </div>
      ))}
      {ownSong(value) && (
        <label className={`${row} ${ring(true)}`}>
          <input type="radio" name="music" checked readOnly className="size-4 accent-wine" />
          Your own song (uploaded)
        </label>
      )}
      {upload && (
        <label className={`${row} ring-wine/10 hover:ring-wine/25`}>
          <Plus className="size-4 text-wine" aria-hidden />
          <span>
            Upload your own song (MP3 or M4A, under 8 MB)
            {sending && <span className="block text-[13px] text-wine">{sending}</span>}
          </span>
          <input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a" className="sr-only" onChange={(e) => (sendSong(e.target.files?.[0]), (e.target.value = ''))} />
        </label>
      )}
      <label className={`${row} ${ring(yt)}`}>
        <input type="radio" name="music" checked={yt} onChange={() => pick('youtube')} className="size-4 accent-wine" />
        A song of your choice from YouTube
      </label>
      {yt && (
        <div className="space-y-4 rounded-md bg-paper/60 p-4 ring-1 ring-wine/15">
          <Text label="YouTube link" value={value ?? ''} onChange={(v) => onChange(v)} placeholder="https://youtu.be/…" maxLength={200} />
          <p className="text-[13px] text-ink/60">
            {value && !id
              ? 'That doesn’t look like a YouTube video link. Copy it from Share on the video.'
              : clip
                ? 'Some music labels block their videos on other sites. If this one won’t play, try another upload of the song.'
                : 'Paste a link, then choose the part that plays over and over on your site.'}
          </p>
          {clip && <ClipPicker key={clip.id} {...clip} onChange={(s, e) => onChange(clipLink(clip.id, s, e))} />}
          {clip && songs.length < 10 && (
            <div className="border-t border-wine/10 pt-4">
              {naming === null ? (
                <button type="button" onClick={() => setNaming('')} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-wine px-5 text-sm text-paper hover:bg-wine/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wine">
                  <Plus className="size-4" aria-hidden /> Add this song to your list
                </button>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="block min-w-48 flex-1">
                    <span className="text-[13px] text-ink/65">Name this song</span>
                    <input autoFocus value={naming} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' ? (e.preventDefault(), add()) : e.key === 'Escape' && setNaming(null))} maxLength={60} placeholder="Our first dance" className={inputCls} />
                  </label>
                  <button type="button" onClick={add} disabled={!naming.trim()} className="mb-px inline-flex min-h-11 items-center rounded-full bg-wine px-5 text-sm text-paper hover:bg-wine/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wine disabled:cursor-not-allowed disabled:bg-wine/30">
                    Save
                  </button>
                  <button type="button" onClick={() => setNaming(null)} className={`${small} mb-px`}>
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {all.some((s) => s.link === value) && <p className="text-[13px] text-ink/55">Plays from YouTube when a guest taps "Play our song", looping just this part of the song, with no video.</p>}
      {value === THEME && theme && <p className="text-[13px] text-ink/55">Picked for this design. Plays from YouTube, looping just this part, with no video. It starts as the site opens (or with the guest’s first tap, where the phone asks for one), with a small button to pause it.</p>}
      {value?.startsWith('track:') && value !== THEME && <p className="text-[13px] text-ink/55">Free to use, credited on your site. It starts as the site opens (or with the guest’s first tap, where the phone asks for one) and shows only a small pause button, no video.</p>}
    </fieldset>
  )
}

// A film song heard before choosing it: its part plays in an out-of-sight YouTube player, like on the site.
function SongSample({ link }: { link: string }) {
  const box = useRef<HTMLDivElement>(null)
  const { id, start, end } = youTubeClip(link)!
  useClipPlayer(box, id, start, end, { autoplay: true })
  return <div ref={box} aria-hidden className="pointer-events-none fixed bottom-0 left-0 -z-10 size-[200px] opacity-0" />
}

// Pick the part of the song that loops: play the video, tap "Starts here" and "Ends here" (or type the times).
function ClipPicker({ id, start, end, onChange }: { id: string; start: number; end?: number; onChange: (start: number, end?: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const player = useClipPlayer(box, id, start, end, { width: 280, height: 200 })
  const now = () => Math.floor(player.current?.getCurrentTime() ?? 0)
  const replay = () => player.current?.loadVideoById({ videoId: id, startSeconds: start, endSeconds: end })
  const time = (label: string, v: number | undefined, set: (n: number | undefined) => void, mark: () => void) => (
    <div className="flex items-end gap-2">
      <label className="block">
        <span className="text-[13px] text-ink/65">{label}</span>
        <input key={v} defaultValue={v === undefined ? '' : clock(v)} placeholder={v === undefined ? 'end of song' : '0:00'} inputMode="numeric" onBlur={(e) => set(e.target.value.trim() ? unclock(e.target.value) : undefined)} className={`${inputCls} w-28`} />
      </label>
      <button type="button" onClick={mark} className={`${small} mb-px`}>
        Set to now
      </button>
    </div>
  )
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-ink/65">Choose the part that loops. Play the video, then tap Set to now where the part should start and end.</p>
      <div className="flex flex-wrap items-start gap-4">
        <div ref={box} className="h-[200px] w-[280px] max-w-full shrink-0 overflow-hidden rounded bg-black" />
        <div className="space-y-3">
          {time('Starts at', start, (n) => onChange(n ?? 0, end && end > (n ?? 0) ? end : undefined), () => onChange(now(), end && end > now() ? end : undefined))}
          {time('Ends at', end, (n) => onChange(start, n && n > start ? n : undefined), () => onChange(start, now() > start ? now() : undefined))}
          <button type="button" onClick={replay} className={small}>
            Play the loop
          </button>
        </div>
      </div>
    </div>
  )
}

// The scripts the card maker types in. Kept here so the website editor doesn't load the cards' sample text.
const SCRIPTS: [Lang, string][] = [
  ['hi', 'Hindi (हिन्दी)'],
  ['gu', 'Gujarati (ગુજરાતી)'],
  ['mr', 'Marathi (मराठी)'],
  ['pa', 'Punjabi (ਪੰਜਾਬੀ)'],
  ['ta', 'Tamil (தமிழ்)'],
]
// The couple's own script, typed in English letters ("shri ganeshay namah" becomes श्री गणेशाय नमः) in the
// language they pick, or as typed with their own keyboard. The choice is remembered in this browser.
function OwnScript({ children }: { children: (lang: Lang | 'own') => ReactNode }) {
  const [lang, setLang] = useState<Lang | 'own'>(() => {
    try {
      return (localStorage.getItem('sitescript') as Lang | 'own' | null) ?? 'hi'
    } catch {
      return 'hi'
    }
  })
  const pick = (v: Lang | 'own') => {
    setLang(v)
    try {
      localStorage.setItem('sitescript', v)
    } catch {
      /* storage off */
    }
  }
  return (
    <div className="space-y-3 rounded-md bg-wine/[0.04] p-4 ring-1 ring-wine/10">
      <label className="block">
        <span className="text-[13px] text-ink/65">Script for your names and prayer line</span>
        <select value={lang} onChange={(e) => pick(e.target.value as Lang | 'own')} className={`${inputCls} select-chevron pr-10`}>
          {SCRIPTS.map(([id, name]) => (
            <option key={id} value={id}>
              {name}, from English letters
            </option>
          ))}
          <option value="own">My own keyboard</option>
        </select>
        {lang !== 'own' && <span className="mt-1 block text-[13px] text-ink/55">Type in English letters and press space. Each word you type is sent to Google's transliteration service.</span>}
      </label>
      {children(lang)}
    </div>
  )
}

// Each script's example names (joined as its cards join them) and common prayer lines (from src/samples, copied so
// the website editor doesn't load the cards' sample text). "own" (their own keyboard) shows the Hindi ones.
const OWN: Record<Lang | 'own', { names: string; prayers: string[] }> = {
  hi: { names: 'अदिति संग विहान', prayers: ['॥ श्री गणेशाय नमः ॥', '॥ ॐ नमः शिवाय ॥', '॥ श्री राधे कृष्ण ॥', '॥ जय सिया राम ॥'] },
  mr: { names: 'अदिती समवेत विहान', prayers: ['॥ श्री गणेशाय नमः ॥', '॥ ॐ नमः शिवाय ॥', '॥ श्री राधे कृष्ण ॥', '॥ जय सिया राम ॥'] },
  gu: { names: 'અદિતિ સંગ વિહાન', prayers: ['॥ શ્રી ગણેશાય નમઃ ॥', '॥ ૐ નમઃ શિવાય ॥', '॥ શ્રી રાધે કૃષ્ણ ॥', '॥ જય શ્રી સ્વામિનારાયણ ॥'] },
  pa: { names: 'ਅਦਿਤੀ ਸੰਗ ਵਿਹਾਨ', prayers: ['॥ ਸ਼੍ਰੀ ਗਣੇਸ਼ਾਯ ਨਮਃ ॥', '॥ ਓਮ ਨਮਃ ਸ਼ਿਵਾਯ ॥', '॥ ਸ਼੍ਰੀ ਰਾਧੇ ਕ੍ਰਿਸ਼ਨ ॥', '॥ ਜੈ ਸੀਆ ਰਾਮ ॥'] },
  ta: { names: 'அதிதி உடன் விஹான்', prayers: ['॥ ஸ்ரீ கணேசாய நமஃ ॥', 'ஓம் நமசிவாய', 'ஓம் நமோ வேங்கடேசாய', '॥ ஸ்ரீ ராதே கிருஷ்ணா ॥'] },
  en: { names: 'अदिति संग विहान', prayers: ['॥ श्री गणेशाय नमः ॥', '॥ ॐ नमः शिवाय ॥', '॥ श्री राधे कृष्ण ॥', '॥ जय सिया राम ॥'] },
  own: { names: 'अदिति संग विहान', prayers: ['॥ श्री गणेशाय नमः ॥', '॥ ॐ नमः शिवाय ॥', '॥ श्री राधे कृष्ण ॥', '॥ जय सिया राम ॥'] },
}

// Only where the design shows the names box; names joined by & + , - or · count as two.
function OneName({ value, couple, example }: { value: string; couple: [string, string]; example: string }) {
  const words = value.split(/[\s&+,·-]+/).filter(Boolean)
  if (!useBox('nativeNames') || words.length !== 1 || !couple[0].trim() || !couple[1].trim()) return null
  return <p className="-mt-1 text-[13px] text-maroon">Only one name here. Add the other too, like {example}.</p>
}

function Script({ field, label, hint, value, onChange, placeholder, person, lang }: { field: string; label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder: string; person?: boolean; lang: Lang | 'own' }) {
  if (!useBox(field)) return null
  return (
    <label className="block scroll-mt-24" data-field={field}>
      <span className="text-[13px] text-ink/65">{label}</span>
      {hint && <span className="block text-[13px] text-ink/55">{hint}</span>}
      <TransliterateInput lang={lang === 'own' ? 'en' : lang} enabled={lang !== 'own'} person={person} value={value} onChange={onChange} placeholder={placeholder} maxLength={80} className={inputCls} />
    </label>
  )
}

// The boxes the chosen design shows (boxes.ts); a box with a field it has no place for is left out. field: where the
// words live in the content, matching what the preview reports when a guest's view of them is clicked.
const Boxes = createContext<Set<string> | null>(null)
const useBox = (field?: string) => {
  const shown = useContext(Boxes)
  return !field || !shown || shown.has(field)
}

function Text({ field, label, value, onChange, multiline, rows = 3, ...rest }: { field?: string; label: string; value: string; onChange: (v: string) => void; multiline?: boolean; rows?: number; required?: boolean; maxLength?: number; placeholder?: string }) {
  if (!useBox(field)) return null
  return (
    <label className="block scroll-mt-24" data-field={field}>
      <span className="text-[13px] text-ink/65">{label}</span>
      {isSample(value) && <span className="ml-2 rounded-full bg-zari/25 px-2 py-0.5 text-[12px] text-wine">Sample, replace</span>}
      {multiline ? <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className={`${inputCls} resize-y`} {...rest} /> : <input value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} {...rest} />}
    </label>
  )
}

// Opt-in shagun by UPI: off unless ticked. The family's own UPI ID goes on the site as a QR and a button; nothing passes through us.
function ShagunField({ value, couple, onChange }: { value: Content['shagun']; couple: [string, string]; onChange: (v: Content['shagun']) => void }) {
  const bad = !!value?.upi.trim() && !UPI_ID.test(value.upi.trim())
  return (
    <section className="space-y-4 border-t border-zari/40 pt-8">
      <h3 className="font-display text-xl">Shagun by UPI (optional)</h3>
      <label className="flex items-start gap-3 text-[15px] text-ink/80">
        <input
          type="checkbox"
          checked={!!value}
          onChange={(e) => {
            if (e.target.checked) track('shagun_on')
            onChange(e.target.checked ? { upi: '', name: couple.filter(Boolean).join(' & '), note: '' } : undefined)
          }}
          className="mt-1 size-4 accent-wine"
        />
        <span>Let guests send shagun by UPI</span>
      </label>
      <p className="text-[14px] text-ink/70">Off unless you turn it on. Guests see a quiet Shagun section near the end of your site, never at the top. It shows a QR code and a button that open their UPI app on your own UPI ID, and they choose the amount. The money goes straight from them to you. ShaadiTemplate never takes, holds or sees any payment, and does not track amounts.</p>
      {value && (
        <div className="space-y-3">
          <label className="block">
            <span className="text-[13px] text-ink/65">Your UPI ID</span>
            <input id="shagun-upi" value={value.upi} onChange={(e) => onChange({ ...value, upi: e.target.value })} inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} placeholder="priya@okhdfcbank" aria-invalid={bad} className={inputCls} />
            {bad && <span className="mt-1 block text-[13px] text-maroon">That does not look like a UPI ID. It is a name, an @ and the bank, like priya@okhdfcbank.</span>}
          </label>
          <Text label="Name on the UPI account" value={value.name} onChange={(name) => onChange({ ...value, name })} maxLength={50} />
          <Text label="A short note (optional)" value={value.note ?? ''} onChange={(note) => onChange({ ...value, note })} maxLength={140} placeholder="Your blessings are enough. If you wish to send shagun, it is welcome." />
        </div>
      )}
    </section>
  )
}

// The photo whole, with a mark on the part that stays in view wherever the site crops it. A tap moves the mark.
function Focus({ photo, onChange }: { photo: Photo; onChange: (p: Photo) => void }) {
  const [x, y] = /^\d+% \d+%$/.test(photo.pos) ? photo.pos.split(' ').map(parseFloat) : [50, 50]
  return (
    <button
      type="button"
      aria-label="Tap the part of the photo to keep in view"
      className="relative block cursor-crosshair overflow-hidden rounded-md"
      onClick={(e) => {
        if (!e.detail) return // a key press has no place on the photo
        const r = e.currentTarget.getBoundingClientRect()
        const pct = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100)
        onChange({ ...photo, pos: `${pct((e.clientX - r.left) / r.width)}% ${pct((e.clientY - r.top) / r.height)}%` })
      }}
    >
      <img src={photo.small} alt="" className="block max-h-40 w-auto max-w-full" />
      <span className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_8px_rgb(0_0_0/0.6)]" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden />
    </button>
  )
}

function PhotoPick({ label, photo, onChange, alt, full, onError }: { label: string; photo?: Photo; onChange: (p: Photo | undefined) => void; alt: string; full: boolean; onError: (e: string) => void }) {
  return (
    <div>
      <span className="text-[13px] text-ink/65">{label}</span>
      <div className="mt-1.5 flex flex-wrap items-center gap-3">
        {photo ? <Focus photo={photo} onChange={onChange} /> : <span className="grid size-16 place-items-center rounded-md bg-wine/5 text-center text-[11px] leading-tight text-ink/50">Design photo</span>}
        <label className={`${small} ${full && !photo ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}>
          {photo ? 'Change' : 'Choose photo'}
          <input
            type="file"
            accept="image/*"
            disabled={full && !photo}
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) shrink(f, alt).then(onChange, () => onError('That photo could not be opened (it may be a HEIC or a very large photo). Take a screenshot of it and add the screenshot.'))
            }}
          />
        </label>
        {photo && (
          <button type="button" onClick={() => onChange(undefined)} className={small}>
            Remove
          </button>
        )}
      </div>
      {photo && <p className="mt-1.5 text-[13px] text-ink/55">Tap the part of the photo that should stay in view.</p>}
    </div>
  )
}

// Shehar Sketch: the family's faces drawn onto the cover drawing's couple (sketchFaces.ts, the same face fitting as the
// Shehar Sketch cards). The finished drawing is saved as the cover photo, so it is stored and shown like any photo of
// theirs. The faces added this visit are kept here, so changing one keeps the other; after a reload, add both again.
function SketchFaces({ onChange, alt, onError, set }: { onChange: (p: Photo | undefined) => void; alt: string; onError: (e: string) => void; set: boolean }) {
  const rows = useRef<(string | undefined)[]>([])
  const [busy, setBusy] = useState(-1)
  const [added, setAdded] = useState<boolean[]>([])
  const pick = async (who: 0 | 1, f?: File) => {
    if (!f) return
    setBusy(who)
    try {
      const m = await import('./sketchFaces')
      rows.current[who] = await m.faceRow(f, who)
      onChange(await shrink(await m.sketchCover(rows.current), alt))
      setAdded((a) => Object.assign([...a], { [who]: true }))
    } catch (e) {
      const why = String(e)
      onError(
        why.includes('no-face')
          ? 'No face was found in that photo. Use a clear photo of one person looking at the camera.'
          : why.includes('many-faces')
            ? 'There is more than one face in that photo. Use a photo of just one of you.'
            : 'That photo could not be used. Try another, or a screenshot of it.',
      )
    }
    setBusy(-1)
  }
  return (
    <div className="space-y-2 rounded-md bg-wine/[0.04] p-4 ring-1 ring-wine/10 sm:col-span-2">
      <p className="text-[15px] text-ink/85">Put your own faces on the couple in the cover drawing. Use a clear, well lit photo of each of you looking at the camera. Your face is drawn into the sketch; the veil and turban stay as drawn. It becomes your cover photo.</p>
      <div className="flex flex-wrap items-center gap-2">
        {(['Bride', 'Groom'] as const).map((who, i) => (
          <label key={who} className={`${small} ${busy >= 0 ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}>
            {busy === i && <Loader2 className="size-4 animate-spin" aria-hidden />} {busy === i ? 'Finding the face…' : added[i] ? `Change ${who.toLowerCase()}'s photo` : `${who}'s photo`}
            <input type="file" accept="image/*" className="sr-only" disabled={busy >= 0} onChange={(e) => (pick(i as 0 | 1, e.target.files?.[0]), (e.target.value = ''))} />
          </label>
        ))}
        {set && (
          <button type="button" disabled={busy >= 0} onClick={() => ((rows.current = []), setAdded([]), onChange(undefined))} className={small}>
            Use the sample drawing
          </button>
        )}
      </div>
      <p className="text-[13px] text-ink/55">The face is found and fitted on this device. Your photos are not uploaded anywhere. The first photo takes a few seconds while the face tools load.</p>
    </div>
  )
}

// The day a site is deleted: 5 days after its last event, 90 with Keep (keep_days in worker/src/index.ts). Empty with no dates.
const keepUntil = (events: Content['events'], days = 5) => {
  const last = events.map((e) => e.date).filter(Boolean).sort().at(-1)
  if (!last) return ''
  const d = new Date(`${last}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`
// Some in-app browsers have no navigator.clipboard: that is a "select it yourself", not an error.
const copy = (text: string, done: (s: string) => void) =>
  Promise.resolve()
    .then(() => navigator.clipboard.writeText(text))
    .then(() => done('Copied'), () => done('Select the link and copy it'))

// A link per guest that greets them by name, picks out the functions they are invited to and fills in their RSVP
// (bespoke/Themed.tsx on Vice Nights, WeddingSite.tsx Greeting on a Premium site). On Vice Nights it is made here and
// copied, nothing saved. On a Premium site the list is saved with the site (onSave), so "not replied yet" can use it,
// and each link carries the guest password (pass) so guests skip it.
function GuestPasses({ live, events, saved, onSave, pass = '' }: { live: string; events: { id: string; name: string }[]; saved?: Guest[]; onSave?: (g: Guest[]) => Promise<void>; pass?: string }) {
  const [names, setNames] = useState(() => (saved ?? []).map((g) => g.name).join('\n'))
  const [left, setLeft] = useState<Record<string, string[]>>(() => Object.fromEntries((saved ?? []).map((g) => [g.name, g.skip]))) // functions a guest is not invited to
  const [note, setNote] = useState('')
  const guests = [...new Set(names.split('\n').map((n) => n.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean))]
  const link = (g: string) => {
    const on = events.filter((e) => !left[g]?.includes(e.id))
    return `${live}?guest=${encodeURIComponent(g)}${on.length && on.length < events.length ? `&events=${on.map((e) => e.id).join(',')}` : ''}${pass ? `&p=${encodeURIComponent(pass)}` : ''}`
  }
  const toggle = (g: string, e: string) => setLeft((l) => ({ ...l, [g]: l[g]?.includes(e) ? l[g].filter((x) => x !== e) : [...(l[g] ?? []), e] }))
  const save = () =>
    onSave!(guests.map((name) => ({ name, skip: left[name] ?? [] }))).then(
      () => setNote('Guest list saved.'),
      (e: Error) => setNote(e.message),
    )
  const body = (
    <>
      <label className="mt-3 block text-[14px]">
        Guest names, one per line
        <textarea value={names} onChange={(e) => setNames(e.target.value)} rows={4} placeholder={onSave ? 'Patel Parivar\nSunita Masi\nRohan and Priya' : 'Rohan Shah\nPriya Nair'} className={inputCls} />
      </label>
      {onSave && (
        <button type="button" onClick={save} className={`${btn} zari-button mt-3 text-wine-deep`}>
          Save guest list
        </button>
      )}
      {onSave && (
        <p className="mt-2 text-[13px] text-ink/60" role="status">
          {note}
        </p>
      )}
      <ul className="mt-3 divide-y divide-wine/10">
        {guests.map((g) => (
          <li key={g} className="space-y-2 py-3">
            <p className="font-medium">{g}</p>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
              <legend className="sr-only">Functions {g} is invited to</legend>
              {events.map((e) => (
                <label key={e.id} className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={!left[g]?.includes(e.id)} onChange={() => toggle(g, e.id)} className="accent-wine" />
                  {e.name}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              {onSave && (
                <a href={`https://wa.me/?text=${encodeURIComponent(`Dear ${g}, you are invited to our wedding. Your invitation: ${link(g)}`)}`} target="_blank" rel="noreferrer" className={small}>
                  Send on WhatsApp
                </a>
              )}
              <button type="button" onClick={() => copy(link(g), (s) => setNote(`${g}: ${s}`))} className={small}>
                <Copy className="size-4" aria-hidden /> {onSave ? 'Copy link' : `Copy ${g.split(' ')[0]}'s link`}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!onSave && (
        <p className="mt-2 text-[13px] text-ink/60" role="status">
          {note}
        </p>
      )}
    </>
  )
  // Premium: always open, a section of the Premium card. Vice Nights: tucked away under the share links.
  if (onSave)
    return (
      <div>
        <h3 className="font-display text-xl leading-tight">A link for each guest</h3>
        <p className="mt-2 text-[14px] text-ink/70">Your site greets them by name, shows only the functions they are invited to and fills in their reply. Untick a function to leave it out of their link.</p>
        {body}
      </div>
    )
  return (
    <details className="rounded-md bg-paper/70 p-4 ring-1 ring-wine/10" open={!!saved?.length || undefined}>
      <summary className="cursor-pointer font-medium">Guest passes</summary>
      <p className="mt-2 text-[14px] text-ink/70">A link for each guest: the site greets them by name, shows which functions they are invited to and fills in their RSVP.</p>
      {body}
    </details>
  )
}

// Premium (₹149 or $9, one time), Keep (₹49 or $4: holds a free site 90 days instead of 5, nothing else) and the couple's own domain (₹999 or $49 the first year), in rupees in India and its
// neighbours, dollars elsewhere (price.ts). Rupees: one tap opens a Razorpay payment page (UPI, card, netbanking) made
// for this site, which sends the couple back here, and Premium switches on as soon as Razorpay confirms it
// (payPremium and checkPremium in worker/src/index.ts). Dollars, or before the worker has Razorpay keys: WhatsApp, and
// the owner switches it on by hand (worker/README.md "Premium"). The domain is set up by hand.
const BASE_PRICE = price('₹149', '$9')
// A paid design's site (src/price.ts PAID_SITES) pays THEME_PRICE for Premium instead: before publishing by its design,
// after by what the Worker says (due; a site made before the paid designs keeps the old price).
const themeSite = (d: Draft) => (d.key ? !!d.due : PAID_SITES.includes(d.look))
// The editor sets this each render, so the Premium tags and links show the price this site pays.
let PREMIUM_PRICE = BASE_PRICE
const KEEP_PRICE = price('₹49', '$4')
const UPGRADE_PRICE = price('₹100', '$5') // Premium for a site that already paid for Keep
const THEME_UPGRADE_PRICE = price('₹150', '$8') // a paid design for a site that already paid for Keep
const MADE_SITE_PRICE = price('₹999', '$49') // We build the website for them, Premium included (public/made-for-you.html#website)
const DOMAIN_PRICE = price('₹999', '$49')
const GUIDE = '/guides/wedding-website-guide.html' // what is free and what Premium adds, in plain words
const WHATSAPP = '13145272428' // the business WhatsApp (public/made-for-you.html)
// Points at the Premium card, which shows once the site is live; before that it only says so.
const PremiumLink = ({ live, children }: { live: boolean; children: ReactNode }) =>
  live ? (
    <a href="#premium" className="text-wine underline underline-offset-2">
      {children}
    </a>
  ) : (
    <>
      {children} ({PREMIUM_PRICE}, after you publish)
    </>
  )
// A free site's Premium controls show, locked: a tap opens the Premium popup (rendered by Premium below while the site
// is free) to pay and unlock.
// Premium (below) registers its pay function here while the site is free and has an edit key; a lock tapped before the
// site is published has nothing to pay for yet, so it says so.
let payNow: ((from: string) => void) | null = null
const openPremium = (feature: string) => {
  track('premium_locked_click', { feature })
  payNow?.(feature)
}
const PremiumTag = () => (
  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zari/20 px-2 py-0.5 text-[12px] font-medium text-wine">
    <Lock className="size-3" aria-hidden /> Premium {PREMIUM_PRICE}
  </span>
)
// Over the live preview while "Preview with Premium" is on: it says this is only a preview, and offers to pay (the pay
// source is 'premium_preview', so premium_on says the preview sold it) or to go back. A site not yet published has nothing to pay for.
function PremiumPreviewBanner({ live, onBack }: { live: boolean; onBack: () => void }) {
  return (
    <div role="status" className="mx-4 mb-2 mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-xl border border-zari/60 bg-white/10 px-4 py-2.5 text-center text-sm text-rose lg:mx-0 lg:mt-0">
      <span>Preview only: this is your site with Premium. Nothing is saved or published.</span>
      <span className="flex flex-wrap items-center justify-center gap-2">
        {live ? (
          <button type="button" onClick={() => openPremium('premium_preview')} className={`${btn} bg-zari text-ink`}>
            Get Premium ({PREMIUM_PRICE})
          </button>
        ) : (
          <span className="text-rose/80">Premium ({PREMIUM_PRICE}) can be added once you publish.</span>
        )}
        <button type="button" onClick={onBack} className={`${btn} border border-zari/70`}>
          Back to my site
        </button>
      </span>
    </div>
  )
}
// One locked control: its name and what it does, dimmed, with a faint copy of the box it unlocks (box).
function Locked({ feature, title, children, box }: { feature: string; title: string; children: ReactNode; box?: ReactNode }) {
  const [early, setEarly] = useState(false)
  return (
    <button type="button" onClick={() => (payNow ? openPremium(feature) : setEarly(true))} className="block w-full rounded-md px-3 py-3 text-left transition-colors hover:bg-zari/10 focus-visible:outline-2 focus-visible:outline-zari">
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-ink/80">{title}</span>
        <PremiumTag />
      </span>
      <span className="mt-0.5 block text-[13px] text-ink/60">{children}</span>
      {box && <span className="mt-2 block rounded-md border border-wine/15 bg-wine/[0.03] px-3 py-2 text-[14px] text-ink/40">{box}</span>}
      {early && <span role="status" className="mt-1.5 block text-[13px] text-wine">Publish your site first (it is free), then add Premium here.</span>}
    </button>
  )
}
// What the headcount looks like, with made-up numbers and the couple's own function names, clearly marked as a sample.
function ReplySample({ events }: { events: Content['events'] }) {
  const rows = events.filter((e) => e.name.trim()).slice(0, 3)
  const nums = [[86, 12, 'Veg 60, Jain 14, No onion or garlic 8, Non-veg 4'], [64, 8, 'Veg 44, Jain 12, Non-veg 8'], [41, 5, 'Veg 30, Jain 11']] as const
  return (
    <div id="premium-sample" className="mt-4 scroll-mt-32 rounded-md border border-dashed border-wine/30 p-3">
      <p className="text-[12px] font-medium uppercase tracking-wide text-wine">Sample, not your guests</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {(rows.length ? rows : [{ name: 'Sangeet' }, { name: 'Wedding' }]).map((e, i) => {
          const [n, kids, food] = nums[i]
          return (
            <li key={i} className="rounded-md bg-paper/70 px-3 py-2 ring-1 ring-wine/10">
              <span className="block text-[13px] text-ink/65">{e.name}</span>
              <span className="font-display text-2xl">{n}</span> <span className="text-[14px] text-ink/65">guests coming</span>
              <span className="mt-1 block text-[13px] text-ink/65">{n - kids} adults, {kids} children</span>
              <span className="block text-[13px] text-ink/65">{food}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[13px] text-ink/60">Plus who has not replied yet, and a sheet to forward to your caterer.</p>
    </div>
  )
}
const askOnWhatsApp = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`
// The made-for-you offer: at the start of a new site, and after publishing while it still has no photos of the couple's own
// (the sample's don't count). Paid only after they approve it, so the page and the message say so.
const hasOwnPhotos = (d: Draft) => {
  const sample = photosIn(lookById(d.look)?.demo ?? d.content)
  return [...photosIn(d.content)].some((src) => !sample.has(src))
}
function MadeForYou({ draft, from }: { draft: Draft; from: string }) {
  const asked = `Hi! Please build our wedding website for us. Design: ${lookById(draft.look)?.name ?? draft.look}.${draft.key ? ` Our site so far: ${liveLink(draft.slug)}` : ''}`
  return (
    <p className="text-[15px] text-ink/70">
      Stuck, or no time for photos? <strong className="font-medium text-ink">We make it for you.</strong> Send us your details and photos on WhatsApp and we build the whole website. {MADE_SITE_PRICE}, Premium for this site included, and you pay only after you approve it.{' '}
      <a href={askOnWhatsApp(asked)} target="_blank" rel="noreferrer" onClick={() => track('made_for_you_click', { kind: 'site', from })} className="text-wine underline underline-offset-2 pointer-coarse:inline-block pointer-coarse:min-h-11">
        Ask on WhatsApp
      </a>{' '}
      or <a href="/made-for-you.html#website" target="_blank" rel="noreferrer" className="text-wine underline underline-offset-2">see how it works</a>.
    </p>
  )
}
// The couple's names as a domain: Meera and Kabir -> meerawedskabir.com (the address when the names have no Latin letters).
const domainFor = (couple: Content['couple'], slug: string) => {
  const bare = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')
  const [a, b] = couple.map(bare)
  return `${a && b ? `${a}weds${b}` : slug.replace(/-/g, '')}.com`
}
const PERKS = [
  'No ShaadiTemplate box or "Made with" line at the foot of your site',
  'A password, so only your guests can open it',
  'A link for each guest that greets them by name and shows only their functions',
  'A link for each function, for guests invited to only some of them',
  'Headcount for each function, and who hasn’t replied yet',
  'Counts for the caterer: adults, children and food choice (veg, Jain, no onion or garlic, non-veg) for each function',
  'Updates on the wedding day, shown at the top of every guest’s site',
  'Kept forever as a memory, instead of deleted 5 days after your last function',
  '40 photos (24 in the gallery), your own song file and a video',
]

// A one-time Premium code from a card's pay step (the bundle, worker redeemPremium): kept in this browser by the card
// editor, and also shown and emailed there. Switches this site to Premium once.
function PremiumCode({ draft, setDraft }: { draft: Draft; setDraft: (f: (d: Draft) => Draft) => void }) {
  const [code, setCode] = useState<string | null>(() => premiumCode() || null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!RUPEES && code === null) return null
  const use = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(`sites/${draft.slug}/premium/redeem`, { method: 'POST', key: draft.key, body: { code } })
      forgetPremiumCode()
      track('premium_on', { design: draft.look, from: 'bundle_code', item_id: 'premium' })
      setDraft((d) => ({ ...d, premium: true }))
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return code === null ? (
    <button type="button" onClick={() => setCode('')} className="mt-3 text-[14px] text-ink/65 underline underline-offset-2 pointer-coarse:min-h-11">
      Have a Premium code?
    </button>
  ) : (
    <form onSubmit={use} className="mt-3 space-y-2">
      <label className="block text-[14px] text-ink/75" htmlFor="premium-code">
        Your Premium code (from your card or set payment)
      </label>
      <div className="flex gap-2">
        <input id="premium-code" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" className="min-w-0 flex-1 rounded-md px-3 py-2 uppercase ring-1 ring-wine/30" />
        <button type="submit" disabled={busy || !code.trim()} className={small}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Use code
        </button>
      </div>
      {error && <p role="alert" className="text-[14px] text-wine">{error}</p>}
    </form>
  )
}

function Premium({ draft, setDraft, fresh, onCredit, onUpdate }: { draft: Draft; setDraft: (f: (d: Draft) => Draft) => void; fresh: boolean; onCredit: (show: boolean) => void; onUpdate: (text: string) => void }) {
  const live = liveLink(draft.slug)
  const domain = domainFor(draft.content.couple, draft.slug)
  const [pass, setPass] = useState(draft.pass ?? '')
  const [note, setNote] = useState('')
  // idle; opening: on the way to Razorpay; checking: asking whether it was paid; waiting: not paid (yet); on: Premium just
  // switched on; kept: Keep just switched on.
  const [state, setState] = useState<'idle' | 'opening' | 'checking' | 'waiting' | 'on' | 'kept'>('idle')
  const links = linkIds(draft.content.events)
  const kept = (draft.keepDays ?? 5) >= 90 // Keep already paid: Premium costs the difference
  const theme = themeSite(draft) // a paid design: its price is Premium's, and guests wait for it
  const premiumCost = theme ? (kept ? THEME_UPGRADE_PRICE : THEME_PRICE) : kept ? UPGRADE_PRICE : BASE_PRICE
  const rupees = theme ? (kept ? 150 : 199) : kept ? 100 : 149
  const whatsApp = (plan: 'premium' | 'keep' | 'design') => askOnWhatsApp(plan === 'keep' ? `Hi! I'd like Keep (${KEEP_PRICE}) for our wedding website ${live}` : plan === 'design' ? `Hi! I'd like to open our ${lookById(draft.look)?.name} wedding website for guests (${DESIGN_PRICE}) ${live}` : `Hi! I'd like Premium (${premiumCost}) for our wedding website ${live}`)
  // Premium confirmed by the Worker (it asked Razorpay): premium_on, and pay_done + purchase once per payment link. The
  // Worker sends a link id only when that call verified a payment, so sites switched on for free (early couples, by hand)
  // or already on log nothing.
  const premiumPaid = (id?: string, plan: 'premium' | 'keep' | 'design' = 'premium') => {
    const value = plan === 'keep' || plan === 'design' ? 49 : rupees
    if (id && gaPaid(id, plan, plan, value, 'INR', { design: draft.look })) track('premium_on', { design: draft.look, from: sessionStorage.getItem('premium_from') ?? 'unknown', item_id: plan, value, currency: 'INR' })
  }
  // Asks whether a payment went through, and switches Premium on here if it did. Quietly on every visit (a couple who
  // paid and closed the tab), and with a message when they come back from Razorpay or press "Check again".
  const check = async (loud: boolean) => {
    if (loud) setState('checking')
    try {
      const r = await api<{ premium: boolean; keepDays: number; design?: boolean; id?: string; plan?: 'premium' | 'keep' | 'design' }>(`sites/${draft.slug}/premium/check`, { method: 'POST', key: draft.key, body: { orders: siteOrders(draft.slug) } })
      if (r.premium) localStorage.removeItem(`site-orders:${draft.slug}`)
      // The design alone paid (no Premium): guests can open the site now, and Premium stays on offer below.
      if (r.design && !r.premium && draft.due) {
        setDraft((d) => ({ ...d, due: false }))
        setState('idle')
        setNote('Your website is open for your guests. Thank you!')
        premiumPaid(r.id, 'design')
        return true
      }
      if (r.premium || r.keepDays > (draft.keepDays ?? 5)) {
        setDraft((d) => ({ ...d, premium: r.premium, keepDays: r.keepDays }))
        setState(r.premium ? 'on' : 'kept')
        premiumPaid(r.id, r.plan)
        return true
      } else if (loud) setState('waiting')
    } catch (e) {
      if (loud) (setState('waiting'), setNote((e as Error).message))
    }
    return false
  }
  useEffect(() => {
    if (draft.premium) return
    // Razorpay's Checkout script loads while the page is idle, so Pay opens it at once.
    if (RUPEES) (window.requestIdleCallback ?? setTimeout)(() => void checkoutJs())
    const q = new URLSearchParams(location.search)
    const back = q.has('razorpay_payment_link_status')
    // Razorpay's ids leave the address straight away; the worker asks Razorpay itself.
    if (back) history.replaceState(null, '', location.pathname)
    // Back from paying: show the answer, not the top of the editor.
    if (back) document.getElementById('premium')?.scrollIntoView({ block: 'start' })
    check(back)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // from: the lock, popup or card that was tapped. Kept for the day Razorpay sends them back, so premium_on says what sold it.
  const pay = async (from: string, plan: 'premium' | 'keep' | 'design' = 'premium') => {
    const value = plan === 'keep' || plan === 'design' ? (RUPEES ? 49 : 4) : RUPEES ? rupees : theme ? (kept ? 8 : 12) : kept ? 5 : 9
    track('premium_click', { design: draft.look, rupees: RUPEES, from, item_id: plan, value, currency: RUPEES ? 'INR' : 'USD' })
    sessionStorage.setItem('premium_from', from)
    setNote('')
    if (!RUPEES) return void (location.href = whatsApp(plan))
    setState('opening')
    try {
      // Standard Checkout in the page (UPI apps open directly on phones); Razorpay's own page when it can't load.
      const checkout = await checkoutJs()
      const r = await api<{ url?: string; order?: string; key?: string; prefill?: Record<string, string>; premium?: boolean; keepDays?: number; design?: boolean; id?: string }>(`sites/${draft.slug}/premium`, { method: 'POST', key: draft.key, body: { plan, ...(checkout && { flow: 'checkout' }) } })
      if (r.order && window.Razorpay) return openCheckout(r.order, r.key!, r.prefill ?? {}, plan)
      // Already paid (an earlier link, another tab, or switched on by hand): the plan goes on here, no payment page.
      if (!r.url) {
        popup.current?.close()
        if (plan === 'design') return void (setDraft((d) => ({ ...d, due: false })), setState('idle'), setNote('Your website is open for your guests. Thank you!'), premiumPaid(r.id, 'design'))
        setDraft((d) => ({ ...d, premium: !!r.premium, keepDays: r.keepDays ?? d.keepDays }))
        setState(r.premium ? 'on' : 'kept')
        return void premiumPaid(r.id, r.premium ? 'premium' : 'keep')
      }
      track('checkout_fallback', { design: draft.look, site: true, script: checkout })
      keepKey(draft.slug, draft.key!) // Razorpay sends them back to /w/<slug>/edit, which reads the key from this tab
      location.href = r.url
    } catch (e) {
      // Not set up yet (503): the WhatsApp way still works.
      if ((e as { status?: number }).status === 503) return void (location.href = whatsApp(plan))
      setState('idle')
      setNote((e as Error).message)
      document.getElementById('premium')?.scrollIntoView({ block: 'start' }) // the message shows in the card
    }
  }
  // Razorpay Checkout over the editor: UPI first (the app opens straight away on phones, QR on computers). Once Razorpay
  // says paid, the Worker is asked (it checks the order with Razorpay itself) up to six times over about 20 seconds, and the
  // site goes live right here. Closed mid-UPI: the quiet check on the next visit finds the payment.
  const openCheckout = (order: string, key: string, prefill: Record<string, string>, plan: 'premium' | 'keep' | 'design') => {
    localStorage.setItem(`site-orders:${draft.slug}`, JSON.stringify([order, ...siteOrders(draft.slug).filter((o) => o !== order)].slice(0, 5)))
    popup.current?.close() // the popup sits above everything, Checkout included
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    const phone = ios || /Android/i.test(navigator.userAgent)
    const rz = new window.Razorpay!({
      key,
      order_id: order,
      name: 'ShaadiTemplate',
      description: plan === 'keep' ? 'Keep your wedding website' : plan === 'design' ? `${lookById(draft.look)?.name} wedding website` : theme ? `${lookById(draft.look)?.name} wedding website` : 'Premium wedding website',
      prefill,
      theme: { color: '#5b1a2b' },
      config: { display: { blocks: { upi: { name: 'Pay by UPI', instruments: [{ method: 'upi', flows: ios ? ['intent', 'collect'] : phone ? ['intent'] : ['qr', 'collect'] }] } }, sequence: ['block.upi'], preferences: { show_default_blocks: true } } },
      handler: async () => {
        setState('checking')
        for (let i = 0; i < 6; i++) {
          if (i) await new Promise((d) => setTimeout(d, 1500 * i))
          if (await check(i === 5)) return
        }
      },
      modal: { ondismiss: () => (track('checkout_dismiss', { design: draft.look, site: true, ios, phone }), setState('idle')) },
    })
    rz.on('payment.failed', (f: { error?: { code?: string; reason?: string; step?: string } }) => {
      const e = f?.error ?? {}
      track('pay_failed', { design: draft.look, site: true, ios, phone, code: String(e.code ?? '').slice(0, 40), reason: String(e.reason ?? '').slice(0, 60), step: String(e.step ?? '').slice(0, 40) })
    })
    rz.open()
    track('checkout_open', { design: draft.look, site: true, ios, phone })
  }
  const saveExtras = async (patch: { pass?: string; guests?: Guest[] }) => {
    const r = await api<{ pass: string; guests: Guest[] }>(`sites/${draft.slug}/extras`, { method: 'PUT', key: draft.key, body: { pass: draft.pass ?? '', guests: draft.guests ?? [], ...patch } })
    setDraft((d) => ({ ...d, ...r }))
  }
  const own = (
    <p className="text-[14px] text-ink/70">
      Want your own web address? Something like <span className="font-medium text-ink">{domain}</span>, or any name you want, ending in .com, .in or another. {DOMAIN_PRICE} for the first year, and we set it up.{' '}
      <a href={askOnWhatsApp(`Hi! I'd like my own web address for our wedding website ${live}, something like ${domain}.`)} target="_blank" rel="noreferrer" onClick={() => track('premium_domain_click')} className="text-wine underline underline-offset-2">
        Ask on WhatsApp
      </a>
    </p>
  )
  const fns = draft.content.events.filter((e) => e.name.trim()).length
  const busy = state === 'opening' || state === 'checking'
  // Right after publishing, Premium is offered once in a popup (Esc, "Not now" or a tap outside closes it); the card
  // below stays for later.
  const popup = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (draft.premium || !draft.key) return
    payNow = pay
    return () => void (payNow = null)
  })
  useEffect(() => {
    if (!fresh || draft.premium) return
    popup.current?.showModal()
    track('premium_popup', { design: draft.look, functions: fns })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh])

  if (!draft.premium)
    return (
      <section id="premium" aria-labelledby="premium-title" className="scroll-mt-32 rounded-md bg-paper p-5 ring-1 ring-zari">
        <dialog ref={popup} aria-labelledby="premium-popup-title" onClick={(e) => e.target === e.currentTarget && popup.current?.close()} className="premium-popup m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-md bg-paper p-0 text-ink shadow-2xl backdrop:bg-wine-deep/70">
          <div className="px-5 pb-4 pt-6">
            <p className="text-[13px] text-wine">{draft.content.couple.filter((n) => n.trim()).join(' & ') || 'Your wedding'}, {theme ? 'your website is ready' : 'your website is live'}</p>
            <h2 id="premium-popup-title" className="mt-1 font-display text-[26px] leading-tight">
              {theme ? 'Pay once and it opens for your guests.' : fns > 1 ? `You listed ${fns} functions. See who is coming to each.` : 'See who is coming before the day.'}
            </h2>
            <ul className="mt-3 space-y-2 text-[15px]">
              {(theme ? [`${lookById(draft.look)?.name}, live for every guest`] : ['Headcount for each function: adults, children, food', 'A link for each guest, greeting them by name']).map((p) => (
                <li key={p} className="flex gap-2.5">
                  <span className="text-gold" aria-hidden>
                    ✦
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => (popup.current?.close(), document.getElementById('premium-sample')?.scrollIntoView({ block: 'center' }), track('premium_sample_click', { from: 'popup' }))} className="mt-2 text-[14px] text-wine underline underline-offset-2 pointer-coarse:min-h-11">
              See a sample first
            </button>
            <button type="button" onClick={() => pay('popup', theme ? 'design' : 'premium')} disabled={busy} className={`${btn} zari-button mt-3 w-full py-3.5 text-[16px] text-wine-deep`}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {state === 'opening' ? 'Opening Razorpay…' : theme ? `Make it live for ${DESIGN_PRICE}` : `Get Premium for ${premiumCost}`}
            </button>
            <p className="mt-2 text-center text-[13px] text-ink/60">{RUPEES ? 'Pay once by UPI, card or netbanking. No subscription.' : 'Pay once. We send a card or PayPal link on WhatsApp.'}</p>
            {note && (
              <p role="alert" className="mt-2 text-center text-[14px] text-wine">
                {note}
              </p>
            )}
            <button type="button" onClick={() => (popup.current?.close(), track('premium_popup_later'))} className="mt-1 w-full py-2 text-[14px] text-ink/60 hover:text-ink pointer-coarse:min-h-11">
              {theme ? 'Not now' : 'Not now, keep it free'}
            </button>
          </div>
        </dialog>
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="premium-title" className="font-display text-2xl leading-tight">
            {theme ? 'Make it live for your guests' : 'Make it fully yours'}
          </h2>
          <p className="shrink-0 font-display text-2xl text-wine">
            {theme ? DESIGN_PRICE : premiumCost}
            <span className="ml-1.5 font-sans text-[13px] text-ink/60">one time</span>
          </p>
        </div>
        {/* Just published: the best moment, and a password or guest links are best set before the link goes out. */}
        <p className="mt-1.5 text-[15px] text-ink/75">
          {theme ? `${lookById(draft.look)?.name} is a paid design. Pay once and guests can open your site.` : `${fresh ? 'Best done before you send the link. ' : ''}No ShaadiTemplate footer, a link for each guest and each function, counts for the caterer, and your site kept forever.`}
        </p>
        <p className="mt-1 text-[13px] text-ink/60">
          {kept ? `Keep is paid, so this is ${premiumCost} more. ` : 'A free site is deleted 5 days after your last function. '}
          {keepUntil(draft.content.events, draft.keepDays) && <>It goes on {keepUntil(draft.content.events, draft.keepDays)} unless you choose below.</>}
        </p>
        <div className="mt-4" aria-live="polite">
          {state === 'waiting' ? (
            <div className="space-y-3 rounded-md bg-wine/5 p-4">
              <p className="text-[15px]">{note || 'We haven’t seen your payment yet. If you paid, it can take a minute, so check again. If you didn’t finish, you can pay now.'}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => (setNote(''), check(true))} className={`${btn} zari-button text-wine-deep`}>
                  Check again
                </button>
                <button type="button" onClick={() => pay('card', theme ? 'design' : 'premium')} className={small}>
                  Pay {theme ? DESIGN_PRICE : premiumCost}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button type="button" onClick={() => pay('card', theme ? 'design' : 'premium')} disabled={busy} className={`${btn} zari-button w-full text-wine-deep sm:w-auto sm:px-8`}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {state === 'opening' ? 'Opening Razorpay…' : state === 'checking' ? 'Checking your payment…' : `${theme ? 'Make it live' : kept ? 'Upgrade to Premium' : 'Get Premium'} for ${theme ? DESIGN_PRICE : premiumCost}`}
              </button>
              {/* A paid design can also be opened with Premium in one payment. */}
              {theme && (
                <button type="button" onClick={() => pay('card')} disabled={busy} className={`${small} mt-2 w-full sm:ml-2 sm:mt-0 sm:w-auto`}>
                  Make it live with Premium for {premiumCost}
                </button>
              )}
              {/* The smaller option: only holds the site, nothing else from Premium. Gone once paid. */}
              {!kept && !theme && (
                <button type="button" onClick={() => pay('card', 'keep')} disabled={busy} className={`${small} mt-2 w-full sm:ml-2 sm:mt-0 sm:w-auto`}>
                  Just keep my site 90 days for {KEEP_PRICE}
                </button>
              )}
              <p className="mt-2 text-[13px] text-ink/60">
                {RUPEES ? `Pay by UPI, card or netbanking on Razorpay. ${theme ? 'Your site opens' : 'Premium switches on'} as soon as you pay.` : 'We send you a card or PayPal link on WhatsApp, and switch Premium on as soon as you pay.'}
              </p>
              {note && (
                <p role="alert" className="mt-2 text-[14px] text-wine">
                  {note}
                </p>
              )}
            </>
          )}
        </div>
        {/* A bundle code is for a free design only, a set's code also opens its paid design: the Worker decides. */}
        <PremiumCode draft={draft} setDraft={setDraft} />
        <ReplySample events={draft.content.events} />
        {/* The Premium view's own controls, locked: a second way in, for couples who look for them while setting up. */}
        <div className="-mx-3 mt-4 divide-y divide-zari/25 border-y border-zari/25">
          <Locked feature="guest_links" title="A link for each guest" box="Patel Parivar, Sunita Masi…">
            Greets them by name and shows only the functions they are invited to.
          </Locked>
          <Locked feature="password" title="Guest password" box="For example sharma2027">
            Only guests with the password can open your site.
          </Locked>
          <Locked feature="update" title="Wedding-day update" box="Baraat leaves at 4:30 from the hotel lobby">
            A note at the top of your site, such as a change of time.
          </Locked>
          <Locked feature="footer" title="Hide the ShaadiTemplate footer">
            Remove the “Made with ShaadiTemplate” line and box from your site.
          </Locked>
        </div>
        <div className="mt-4">
          <Details summary="Everything in Premium">
            <ul className="space-y-1.5 py-2 text-[15px]">
              {PERKS.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-zari" aria-hidden>
                    ✦
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <p className="pb-2 text-[13px] text-ink/60">
              One payment, no subscription. Your site stays free without it.{' '}
              <a href={`${GUIDE}#premium`} target="_blank" rel="noreferrer" onClick={() => track('premium_guide_click', { from: 'card' })} className="underline underline-offset-2">
                How it works
              </a>
              {' · '}
              <a href="/refund.html#premium" target="_blank" className="underline underline-offset-2">
                Refunds
              </a>
            </p>
          </Details>
        </div>
        <div className="mt-4">{own}</div>
      </section>
    )
  const h3 = 'font-display text-xl leading-tight'
  return (
    <section id="premium" aria-labelledby="premium-title" className="scroll-mt-32 overflow-hidden rounded-md bg-paper ring-1 ring-zari">
      {/* The one rich moment once paid: their names in gold on velvet, like the popup that sold it. */}
      <div className="velvet p-2">
        <div className="rounded-sm border border-zari/50 px-4 py-4 text-center">
          <h2 id="premium-title" className="font-display text-[26px] leading-tight text-zari-light">
            {state === 'on' ? 'Premium is on. Thank you!' : 'Premium'}
          </h2>
          <p className="mt-1 text-[14px] text-rose/80">{state === 'on' ? 'Your footer is gone and your site stays up after the wedding.' : 'Your site is fully yours. Set it up below.'}</p>
        </div>
      </div>
      <div className="divide-y divide-zari/30 px-5 [&>*]:py-5">
        <GuestPasses live={live} pass={draft.pass} saved={draft.guests ?? []} onSave={(guests) => saveExtras({ guests })} events={draft.content.events.map((e, i) => ({ id: links[i], name: e.name })).filter((e) => e.name)} />
        <div className="space-y-2">
          <h3 className={h3}>Guest password</h3>
          <p className="text-[14px] text-ink/70">Optional. Guests type it once to open your site. Each guest’s own link opens it for them, so they never need it.</p>
          <div className="flex gap-2">
            <input value={pass} onChange={(e) => setPass(e.target.value)} maxLength={40} autoComplete="off" placeholder="For example sharma2027" aria-label="Guest password" className={inputCls.replace('mt-1.5 ', '')} />
            <button type="button" onClick={() => saveExtras({ pass: pass.trim() }).then(() => setNote(pass.trim() ? 'Password saved. Share it with your invitation.' : draft.pass ? 'Password removed. Anyone with the link can open your site.' : ''), (e: Error) => setNote(e.message))} className={`${small} shrink-0`}>
              Save
            </button>
          </div>
          <p className="text-[13px] text-wine" aria-live="polite">
            {note}
          </p>
        </div>
        <div className="space-y-2">
          <h3 className={h3}>Wedding-day update</h3>
          <Text label="A short note shown at the top of your site, such as a change of time or where to meet" value={draft.content.update ?? ''} onChange={onUpdate} maxLength={160} placeholder="Baraat leaves at 4:30 from the hotel lobby" />
          <p className="text-[13px] text-ink/60">
            Press Save changes, then{' '}
            {draft.content.update?.trim() ? (
              <a href={`https://wa.me/?text=${encodeURIComponent(`${draft.content.update.trim()}\n${live}`)}`} target="_blank" rel="noreferrer" onClick={() => track('site_update_share')} className="text-wine underline underline-offset-2">
                send it on WhatsApp
              </a>
            ) : (
              'send it on WhatsApp'
            )}
            . Clear the box when it no longer applies.
          </p>
        </div>
        <label className="flex items-start gap-2.5 text-[15px]">
          <input type="checkbox" checked={!draft.content.credit} onChange={(e) => onCredit(!e.target.checked)} className="mt-1 size-4 accent-wine" />
          <span>
            Hide the ShaadiTemplate footer
            <span className="block text-[13px] text-ink/60">Untick to show the “Made with ShaadiTemplate” line again. Press Save changes to update your site.</span>
          </span>
        </label>
        {own}
      </div>
    </section>
  )
}

// The live link and the secret edit link, shown big right after publishing and small after that.
function Live({ draft, fresh, unsaved, onKey }: { draft: Draft; fresh: boolean; unsaved: boolean; onKey: (key: string) => void }) {
  const live = liveLink(draft.slug)
  const edit = editLink(draft.slug, draft.key!)
  const [note, setNote] = useState('')
  const names = draft.content.couple.join(' & ')
  const left = leftovers(draft.content)
  // A link per function (?events=haldi, read in HostedSite.tsx), for guests invited to only some of them. Hidden
  // while there are unsaved changes: a renamed function's link would not match the published site yet.
  const links = linkIds(draft.content.events)
  // On a site with a password, the link carries it too (?p=), like each guest's own link.
  const fns = draft.content.events.flatMap((e, i) => (e.name ? [{ name: e.name, url: `${live}?events=${links[i]}${draft.pass ? `&p=${encodeURIComponent(draft.pass)}` : ''}` }] : []))
  // On a phone, "Send on WhatsApp" opens the share sheet with the cover photo and the link as its caption, so guests see
  // the couple's photo (the link's own preview is the same for every site, public/404.html). The photo is fetched
  // ahead: the share must start inside the tap. Anywhere files can't be shared, the wa.me link sends the words only.
  const hero = draft.content.photos.hero?.src
  const [shot, setShot] = useState<File | null>(null)
  useEffect(() => {
    setShot(null)
    if (!hero || !navigator.canShare || !matchMedia('(pointer: coarse)').matches) return
    let on = true
    fetch(hero)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => {
        const f = new File([b], 'wedding.jpg', { type: b.type || 'image/jpeg' })
        if (on && navigator.canShare({ files: [f] })) setShot(f)
      })
      .catch(() => {})
    return () => {
      on = false
    }
  }, [hero])
  // What goes out on WhatsApp is tagged (utm.ts), so guests' visits show as "whatsapp / share" in GA4 rather than
  // "direct". The link shown and copied stays clean. The edit link is not tagged: it goes through public/404.html,
  // which keeps only the key.
  const invite = `${names}: our wedding website ${tag(live, 'whatsapp', 'share', 'site_invite')}`
  const mail = `mailto:?subject=${encodeURIComponent('Our wedding website: edit link')}&body=${encodeURIComponent(`Our wedding website: ${live}\n\nSecret edit link (keep it private, anyone with it can change the site):\n${edit}`)}`
  return (
    <div className={`space-y-4 rounded-md p-5 ring-1 ${fresh ? 'bg-paper ring-zari' : 'bg-paper/70 ring-wine/10'}`}>
      {fresh && <p className="font-display text-2xl">{draft.due && !draft.premium ? 'Your website is saved. It opens for guests once paid.' : 'Your website is live.'}</p>}
      {fresh && (
        <a href="/?event=wedding" onClick={() => track('bundle_cross_sell_click', { from: 'site', design: draft.look })} className="block text-[14px] text-wine underline underline-offset-2 pointer-coarse:py-2">
          Matching card: pick a wedding card for the same day (it starts with the names from this website)
        </a>
      )}
      <div>
        <span className="text-[13px] text-ink/65">Share this link with guests</span>
        <p className="mt-1 break-all font-medium">{live}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(live, setNote)} className={small}>
            <Copy className="size-4" aria-hidden /> Copy
          </button>
          <a href={live} target="_blank" rel="noreferrer" className={small}>
            <ExternalLink className="size-4" aria-hidden /> Open
          </a>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(invite)}`}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              if (!shot) return
              e.preventDefault()
              navigator.share({ files: [shot], text: invite }).catch(() => {}) // closing the sheet is not an error
            }}
            className={small}
          >
            Send on WhatsApp
          </a>
        </div>
      </div>
      {fns.length > 1 && (
        <div>
          {unsaved ? (
            <p className="text-[13px] text-ink/65">Press Save changes to get a link for each function, for guests invited to only some of them.</p>
          ) : (
            <>
              <span className="text-[13px] text-ink/65">Inviting someone to only some functions? Send them that function's own link. It opens this same site with only that function.</span>
              {/* Free sites see the functions, not their links. ponytail: links already sent keep working (only() in
                  HostedSite.tsx has no Premium check); the lock is in the editor only. */}
              {!draft.premium ? (
                <div className="-mx-3 mt-1">
                  <Locked feature="function_links" title="A link for each function">
                    {fns.map((f) => f.name).join(', ')}
                  </Locked>
                </div>
              ) : (
              <ul className="mt-2 space-y-3">
                {fns.map((f, i) => (
                  <li key={i}>
                    <p className="text-[15px] font-medium">{f.name}</p>
                    <p className="break-all text-[14px] text-ink/70">{f.url}</p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <button type="button" onClick={() => copy(f.url, (s) => setNote(`${f.name}: ${s}`))} aria-label={`Copy the ${f.name} link`} className={small}>
                        <Copy className="size-4" aria-hidden /> Copy
                      </button>
                      <a href={`https://wa.me/?text=${encodeURIComponent(`${names}: our ${f.name} ${tag(f.url, 'whatsapp', 'share', 'site_function')}`)}`} target="_blank" rel="noreferrer" aria-label={`Send on WhatsApp: the ${f.name} link`} className={small}>
                        Send on WhatsApp
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
              )}
            </>
          )}
        </div>
      )}
      <div className={fresh ? 'rounded-md bg-zari/15 p-4' : ''}>
        <span className="text-[13px] text-ink/65">Your secret edit link</span>
        <p className="mt-1 break-all text-[15px]">{edit}</p>
        <p className="mt-1 text-[13px] text-ink/60">There is no password. Anyone with this link can change your site. Add your email below and we'll send it to you, so you can always find it.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={mail} className={small}>
            <Mail className="size-4" aria-hidden /> Email it to me
          </a>
          {/* Sent to their own chat ("Message yourself"), where couples keep things. */}
          <a href={`https://wa.me/?text=${encodeURIComponent(`Our wedding website's secret edit link (keep it private, anyone with it can change the site):\n${edit}`)}`} target="_blank" rel="noreferrer" className={small}>
            Save to my WhatsApp
          </a>
          <button type="button" onClick={() => copy(edit, setNote)} className={small}>
            <Copy className="size-4" aria-hidden /> Copy
          </button>
        </div>
        {/* For a link that went somewhere it shouldn't (a forwarded email, a shared phone). */}
        <Ask
          className="mt-2 text-[13px] text-wine underline underline-offset-2 pointer-coarse:min-h-11"
          question="Make a new edit link? The old one stops working everywhere, on every phone and in every message it was sent in."
          yes="Make a new link"
          onYes={async () => {
            try {
              const r = await api<{ key: string; sent: boolean }>(`sites/${draft.slug}/key`, { method: 'POST', key: draft.key })
              onKey(r.key)
              setNote(r.sent ? 'Your new edit link is above, and we emailed it to you. The old one no longer works.' : 'Your new edit link is above. Save it now: the old one no longer works.')
            } catch (err) {
              setNote((err as Error).message)
            }
          }}
        >
          Make a new edit link (the old one stops working)
        </Ask>
      </div>
      <Contact slug={draft.slug} edit={draft.key!} />
      {!draft.premium && lookById(draft.look)?.bespoke === 'vicenights' && <GuestPasses live={live} events={draft.content.events.map((e, i) => ({ id: links[i], name: e.name })).filter((e) => e.name)} />}
      {left.length > 0 && (
        <p className="rounded-md bg-wine/5 p-3 text-[14px] text-wine">
          Still the design's sample words: {left.join(', ')}. Change them below and press Save changes.
        </p>
      )}
      {fresh && (
        <div className="space-y-1 text-[14px] text-ink/75">
          <p>
            Sharing it on Instagram? Tag{' '}
            <a href="https://instagram.com/shaaditemplate" target="_blank" rel="noreferrer" onClick={() => track('site_instagram_click')} className="text-wine underline underline-offset-4">
              @shaaditemplate
            </a>{' '}
            and we may feature your site.
          </p>
          <p>
            Need invitation cards to match?{' '}
            <a href="/#templates" onClick={() => track('site_cards_click')} className="text-wine underline underline-offset-4">
              Make one free
            </a>
            . Pick any design and it starts with your names, date and venue from this website, ready to send on WhatsApp or print.
          </p>
        </div>
      )}
      {draft.premium ? (
        <p className="text-[13px] text-ink/65">With Premium your website stays up after the wedding, with its photos, replies and blessings.</p>
      ) : keepUntil(draft.content.events, draft.keepDays) && (
        <p className="text-[13px] text-ink/65">
          Your website stays up until <span className="font-medium text-ink">{keepUntil(draft.content.events, draft.keepDays)}</span>, {draft.keepDays ?? 5} days after your last function. Then it is deleted with its photos, replies and blessings, so download your guest replies before that.
        </p>
      )}
      <p className="text-[13px] text-wine" aria-live="polite">
        {note}
      </p>
    </div>
  )
}

// Answers for "How did you find us?" (value sent, label shown). Stored as given; the dashboard shows the value.
const HEARD = [
  ['instagram', 'Instagram'],
  ['reddit', 'Reddit'],
  ['pinterest', 'Pinterest'],
  ['google', 'Google search'],
  ['whatsapp', 'WhatsApp'],
  ['friend', 'Friend or family'],
  ['guest', "Saw someone's wedding website"],
  ['other', 'Somewhere else'],
]

// Asked before a first publish: where to send the edit link (the server emails it), and how they found us.
// The email is required to publish (publish()); the number and the rest are optional. After publishing, Contact edits them.
function Reach({ value, onChange }: { value: { email: string; phone: string; marketing: boolean; heard: string }; onChange: (v: typeof value) => void }) {
  const set = (k: 'email' | 'phone' | 'heard') => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value })
  return (
    <section className="space-y-4">
      <Step n={7} title="Where should we send your edit link?" />
      <p className="text-[15px] text-ink/75">Your edit link is the only way to change your site later. We'll email it to you, tell you when guests reply, and remind you before your site is deleted.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] text-ink/65">
          Email (required)
          <input id="reach-email" type="email" autoComplete="email" maxLength={120} value={value.email} onChange={set('email')} className={inputCls} />
        </label>
        <label className="block text-[13px] text-ink/65">
          WhatsApp number (optional)
          <input type="tel" autoComplete="tel" maxLength={30} placeholder="+91" value={value.phone} onChange={set('phone')} className={inputCls} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-[14px] text-ink/75 pointer-coarse:min-h-11">
        <input type="checkbox" checked={value.marketing} onChange={(e) => onChange({ ...value, marketing: e.target.checked })} className="mt-1 size-4 accent-wine" />
        Also send me new designs and offers now and then.
      </label>
      <label className="block text-[13px] text-ink/65 sm:max-w-xs">
        How did you find us? (optional)
        <select value={value.heard} onChange={set('heard')} className={inputCls}>
          <option value="">Choose one</option>
          {HEARD.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </section>
  )
}

// How to reach the couple (both optional): a new email gets the edit link, a daily note of replies and a reminder
// before the site is deleted. News of new designs only with the box ticked, which starts unticked.
function Contact({ slug, edit }: { slug: string; edit: string }) {
  const [form, setForm] = useState({ email: '', phone: '', marketing: false })
  const [state, setState] = useState<'loading' | 'idle' | 'saving'>('loading')
  const [note, setNote] = useState('')
  useEffect(() => {
    api<typeof form>(`sites/${slug}/contact`, { key: edit }).then(
      (c) => (setForm(c), setState('idle')),
      () => setState('idle'),
    )
  }, [slug, edit])
  const save = async () => {
    setState('saving')
    setNote('')
    try {
      const r = await api<{ tried: boolean; sent: boolean }>(`sites/${slug}/contact`, { method: 'PUT', key: edit, body: form })
      setNote(
        r.sent
          ? `Saved. We've emailed your edit link to ${form.email}.`
          : r.tried
            ? "Saved, but we couldn't send the email just now. Copy your edit link above to keep it safe."
            : form.email || form.phone
              ? "Saved. We'll use it only for your website."
              : 'Removed.',
      )
      track('site_contact', { email: !!form.email, phone: !!form.phone, marketing: form.marketing })
    } catch (err) {
      setNote((err as Error).message)
    } finally {
      setState('idle')
    }
  }
  const set = (k: 'email' | 'phone') => (e: ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  if (state === 'loading') return null
  return (
    // Its own little form inside the site's form: Enter here saves the contact, not the site.
    <div className="space-y-3 rounded-md border border-wine/15 p-4" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), save())}>
      <div>
        <p className="font-medium">Where should we send your edit link?</p>
        <p className="mt-0.5 text-[13px] text-ink/65">Optional. We'll also tell you when guests reply, and remind you before your site is deleted.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] text-ink/65">
          Email
          <input type="email" autoComplete="email" maxLength={120} value={form.email} onChange={set('email')} className={inputCls} />
        </label>
        <label className="block text-[13px] text-ink/65">
          WhatsApp number
          <input type="tel" autoComplete="tel" maxLength={30} placeholder="+91" value={form.phone} onChange={set('phone')} className={inputCls} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-[14px] text-ink/75 pointer-coarse:min-h-11">
        <input type="checkbox" checked={form.marketing} onChange={(e) => setForm((f) => ({ ...f, marketing: e.target.checked }))} className="mt-1 size-4 accent-wine" />
        Also send me new designs and offers now and then.
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={state === 'saving'} className={small}>
          {state === 'saving' && <Loader2 className="size-4 animate-spin" aria-hidden />} Save
        </button>
        <span className="text-[13px] text-wine" aria-live="polite">
          {note}
        </span>
      </div>
    </div>
  )
}

// The editor's list of time zones: the common ones, plus this browser's and the site's own when they are not listed.
function zoneOptions(current?: string) {
  const list = [...ZONES]
  const add = (z?: string) => z && !list.some(([x]) => x === z) && list.push([z, z.replace(/_/g, ' ')])
  try {
    add(Intl.DateTimeFormat().resolvedOptions().timeZone)
  } catch {
    /* no zone known */
  }
  add(current)
  return list
}
// "IST", "CST", "GMT+4": the zone's short name for the Starts label.
const zoneShort = (zone = IST) => {
  try {
    const n = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value
    return zone === IST ? 'IST' : (n ?? zone)
  } catch {
    return zone
  }
}

// Guests' replies and blessings, for the couple only (needs the edit key). Premium adds the headcount for each
// function and, from the saved guest list, who hasn't replied yet.
function Replies({ slug, edit, events, premium, guests = [] }: { slug: string; edit: string; events: Content['events']; premium?: boolean; guests?: Guest[] }) {
  const eventName = (id: string) => events.find((e, i) => (e.id ?? `e${i}`) === id)?.name || 'an event since removed'
  const [rsvps, setRsvps] = useState<Rsvp[] | null>(null)
  const [blessings, setBlessings] = useState<Blessing[]>([])
  useEffect(() => {
    api<Rsvp[]>(`sites/${slug}/rsvps`, { key: edit }).then(setRsvps, () => setRsvps([]))
    api<Blessing[]>(`sites/${slug}/blessings`).then(setBlessings, () => {})
  }, [slug, edit])
  if (!rsvps) return null
  // A guest who replies twice counts once: their latest reply. First by the guest's browser id (a reply changed in
  // the same browser replaces the old one, even renamed), then by name (the same guest from a second browser).
  const byKey = (rows: Rsvp[], key: (r: Rsvp) => string) => [...new Map([...rows].reverse().map((r) => [key(r), r])).values()].reverse()
  const latest = byKey(byKey(rsvps, (r) => r.guest || r.name.toLowerCase()), (r) => r.name.toLowerCase()) // rows come newest first
  const coming = latest.filter((r) => r.events.length)
  const remove = async (id: number) => {
    await api(`sites/${slug}/blessings/${id}`, { method: 'DELETE', key: edit }).then(() => setBlessings((b) => b.filter((x) => x.id !== id)), () => {})
  }
  // A shown reply stands for the guest's earlier ones too (same browser or same name): all go, or an older one would
  // take its place in the list and the download.
  const removeReply = async (r: Rsvp) => {
    const ids = rsvps.filter((x) => x.id === r.id || (r.guest && x.guest === r.guest) || x.name.toLowerCase() === r.name.toLowerCase()).map((x) => x.id)
    await Promise.all(ids.map((id) => api(`sites/${slug}/rsvps/${id}`, { method: 'DELETE', key: edit }))).then(() => setRsvps((x) => (x ?? []).filter((y) => !ids.includes(y.id))), () => {})
  }
  return (
    <section className="space-y-5">
      <h2 className="border-b border-zari/40 pb-3 font-display text-2xl">Guest replies</h2>
      <p className="text-[15px] text-ink/75">
        {latest.length ? `${latest.length} ${latest.length === 1 ? 'reply' : 'replies'}: ${plural(coming.reduce((n, r) => n + r.party, 0), 'guest')} coming, ${latest.length - coming.length} can't make it.` : 'No replies yet. Share your link with guests.'}
      </p>
      {premium && latest.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {events.map((e, i) => {
            const id = e.id ?? `e${i}`
            const c = plates(coming, id)
            return (
              <li key={id} className="rounded-md bg-paper/70 px-4 py-3 ring-1 ring-wine/10">
                <span className="block text-[13px] text-ink/65">{e.name || `Event ${i + 1}`}</span>
                <span className="font-display text-2xl">{c.total}</span> <span className="text-[14px] text-ink/65">{c.total === 1 ? 'guest' : 'guests'} coming</span>
                {c.total > 0 && (
                  <span className="mt-1 block text-[13px] text-ink/65">
                    {c.kids > 0 && <span className="block">{`${plural(c.total - c.kids, 'adult')}, ${plural(c.kids, 'child', 'children')}`}</span>}
                    <span className="block">{FOODS.filter(([f]) => c.food[f]).map(([f, label]) => `${label}: ${c.food[f]}`).concat(c.food[''] ? [`Food not said: ${c.food['']}`] : []).join(', ')}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {/* Matched by name, as guests type it (their link fills it in). ponytail: a guest who changes their name shows as not replied. */}
      {premium &&
        guests.length > 0 &&
        (() => {
          const replied = new Set(latest.map((r) => r.name.trim().toLowerCase()))
          const waiting = guests.filter((g) => !replied.has(g.name.toLowerCase()))
          return (
            <p className="text-[15px] text-ink/75">
              {waiting.length ? (
                <>
                  <span className="font-medium text-ink">Not replied yet ({waiting.length}):</span> {waiting.map((g) => g.name).join(', ')}
                </>
              ) : (
                'Everyone on your guest list has replied.'
              )}
            </p>
          )
        })()}
      {!premium && latest.length > 0 && (
        <div className="-mx-3">
          <Locked feature="headcount" title="Headcount for each function">
            Adults, children and food choice for each function, and who hasn’t replied yet.
          </Locked>
        </div>
      )}
      <PhoneReply slug={slug} edit={edit} events={events} premium={premium} onAdd={(r) => setRsvps((x) => [r, ...(x ?? [])])} />
      {latest.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {premium ? (
            <button type="button" onClick={() => caterer(slug, coming, events)} className={small}>
              <Download className="size-4" aria-hidden /> Counts for the caterer
            </button>
          ) : (
            <button type="button" onClick={() => openPremium('caterer')} className={`${small} text-ink/70`}>
              Counts for the caterer <PremiumTag />
            </button>
          )}
          <button type="button" onClick={() => download(slug, latest, eventName)} className={small}>
            <Download className="size-4" aria-hidden /> Download replies
          </button>
        </div>
      )}
      {latest.length > 0 && (
        <Details summary="See every reply">
          <ul className="divide-y divide-wine/10">
            {latest.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3 text-[15px]">
                <span>
                  <span className="font-medium">{r.name}</span> · {r.events.length ? `${r.party}${r.kids ? ` (${plural(r.kids, 'child', 'children')})` : ''} for ${r.events.map(eventName).join(', ')}` : "can't come"}
                  {r.food && <span className="text-ink/55"> · {FOODS.find(([f]) => f === r.food)?.[1]}</span>}
                  {r.by === 'couple' && <span className="text-ink/55"> · by phone</span>}
                  {r.note && <span className="block text-ink/65">{r.note}</span>}
                </span>
                <Ask className={small} question={`Remove ${r.name}'s reply from your list?`} yes="Remove" onYes={() => removeReply(r)}>
                  Remove
                </Ask>
              </li>
            ))}
          </ul>
        </Details>
      )}
      {blessings.length > 0 && (
        <Details summary={`${blessings.length} ${blessings.length === 1 ? 'blessing' : 'blessings'}`}>
          <ul className="divide-y divide-wine/10">
            {blessings.map((b) => (
              <li key={b.id} className="flex items-start justify-between gap-3 py-3 text-[15px]">
                <span>
                  {b.text} <span className="text-ink/60">· {b.name}</span>
                </span>
                <Ask className={small} question="Remove this blessing from your site?" yes="Remove" onYes={() => remove(b.id)}>
                  Remove
                </Ask>
              </li>
            ))}
          </ul>
        </Details>
      )}
    </section>
  )
}

type GuestPhoto = { id: number; name: string; at: number; approved: boolean; src: string }
const saveBlob = (blob: Blob, name: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
const fileName = (p: GuestPhoto, n: number) => `${p.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 30) || 'guest'}-${n}.${/\.(png|webp)$/.test(p.src) ? p.src.slice(-4).replace('.', '') : 'jpg'}`

// Guests' photos (Premium; worker/src/index.ts guestPhotos): approve or hide each, delete, download one by one or all as a
// zip, and the printed "Scan to share your photos" card for the venue. A free or Keep site sees it locked.
function GuestAlbum({ slug, edit, premium, couple, pass }: { slug: string; edit: string; premium?: boolean; couple: Content['couple']; pass?: string }) {
  const [photos, setPhotos] = useState<GuestPhoto[] | null>(null)
  const [auto, setAuto] = useState(false)
  const [error, setError] = useState('')
  const [zipping, setZipping] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const load = () =>
    api<{ auto: boolean; photos: GuestPhoto[] }>(`sites/${slug}/guest-photos`, { key: edit }).then(
      (r) => (setAuto(r.auto), setPhotos(r.photos)),
      () => setPhotos([]),
    )
  useEffect(() => {
    if (premium) load()
  }, [slug, edit, premium]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!premium)
    return (
      <section className="space-y-3">
        <h2 className="border-b border-zari/40 pb-3 font-display text-2xl">Guest photos</h2>
        <div className="-mx-3">
          <Locked feature="guest_photos" title="Guest photo album">
            Guests add their own photos from your site or a QR card at the venue. You choose which ones show, and download them all.
          </Locked>
        </div>
      </section>
    )
  const fail = (e: Error) => setError(e.message)
  const act = (p: Promise<unknown>) => (setError(''), p.then(load, fail))
  const approve = (p: GuestPhoto, approved: boolean) => act(api(`sites/${slug}/guest-photos/${p.id}`, { method: 'PUT', body: { approved }, key: edit }))
  const del = (p: GuestPhoto) => act(api(`sites/${slug}/guest-photos/${p.id}`, { method: 'DELETE', key: edit }))
  const setShowNow = (on: boolean) => api(`sites/${slug}/guest-photos`, { method: 'PUT', body: { auto: on }, key: edit }).then(() => setAuto(on), fail)
  const fetchPhoto = (p: GuestPhoto) => fetch(p.src).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('A photo could not be downloaded. Try again.'))))
  const downloadAll = async () => {
    setZipping(true)
    setError('')
    try {
      const files = []
      for (const [i, p] of (photos ?? []).entries()) files.push({ name: fileName(p, i + 1), data: new Uint8Array(await (await fetchPhoto(p)).arrayBuffer()) })
      saveBlob(zip(files), `${slug}-guest-photos.zip`)
    } catch (e) {
      fail(e as Error)
    } finally {
      setZipping(false)
    }
  }
  const list = photos ?? []
  const waiting = list.filter((p) => !p.approved)
  const names = couple.filter(Boolean).join(' & ')
  // Guests who scan are let in with the site's password, if there is one (as a guest's own link is).
  const link = `${liveLink(slug)}${pass ? `?p=${encodeURIComponent(pass)}` : ''}#photos`
  const code = qrPath(link)
  const print = () => {
    const w = window.open('', '_blank')
    if (!w || !card.current) return setError('Allow pop-ups to print the card, or screenshot it.')
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Scan to share your photos</title><body style="margin:0;display:grid;min-height:100vh;place-items:center">${card.current.outerHTML}`)
    w.document.close()
    w.focus()
    w.print()
  }
  const row = (p: GuestPhoto, n: number) => (
    <li key={p.id} className="flex items-center gap-3 py-3">
      <img src={p.src} alt={`Shared by ${p.name}`} loading="lazy" className="size-16 shrink-0 rounded-md object-cover" />
      <span className="min-w-0 flex-1 text-[15px]">
        <span className="block truncate font-medium">{p.name}</span>
        <span className="text-[13px] text-ink/60">{p.approved ? 'Showing on your site' : 'Waiting for you'}</span>
      </span>
      <span className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => approve(p, !p.approved)} className={small}>
          {p.approved ? 'Hide' : 'Approve'}
        </button>
        <button type="button" onClick={() => fetchPhoto(p).then((b) => saveBlob(b, fileName(p, n)), fail)} className={small} aria-label={`Download the photo from ${p.name}`}>
          <Download className="size-4" aria-hidden />
        </button>
        <Ask className={small} question="Delete this photo for good?" yes="Delete" onYes={() => del(p)}>
          <Trash2 className="size-4" aria-hidden /> Delete
        </Ask>
      </span>
    </li>
  )
  return (
    <section className="space-y-5">
      <h2 className="border-b border-zari/40 pb-3 font-display text-2xl">Guest photos</h2>
      <p className="text-[15px] text-ink/75">
        {list.length ? `${plural(list.length, 'photo')} from guests${waiting.length ? `, ${waiting.length} waiting for you` : ''}.` : 'No photos yet. Guests can add theirs from the "Share your photos" part of your site, or scan the card below.'}
      </p>
      <label className="flex items-start gap-3 text-[15px] text-ink/80 pointer-coarse:min-h-11">
        <input type="checkbox" checked={auto} onChange={(e) => setShowNow(e.target.checked)} className="mt-1 size-4 accent-wine" />
        <span>
          Show guests’ photos on my site right away
          <span className="block text-[13px] text-ink/60">Otherwise each photo stays hidden until you approve it. Photos already waiting stay hidden.</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-[15px] text-maroon">
          {error}
        </p>
      )}
      {list.length > 0 && (
        <>
          <button type="button" onClick={downloadAll} disabled={zipping} className={small}>
            {zipping ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} Download all as a zip
          </button>
          <ul className="divide-y divide-wine/10">{list.map((p, i) => row(p, i + 1))}</ul>
        </>
      )}
      <div className="space-y-3">
        <h3 className="font-display text-xl">Scan to share your photos</h3>
        <p className="text-[15px] text-ink/75">Print this card for the tables or the entrance. Guests scan it and land on the photo part of your site.{pass ? ' It opens with your guest password, so guests do not need to type it.' : ''}</p>
        <div ref={card} style={{ width: 300, boxSizing: 'border-box', padding: 28, textAlign: 'center', background: '#fffaf6', color: '#2b1418', border: '3px double #9a7330', fontFamily: 'Georgia, serif' }}>
          <div style={{ fontSize: 13, letterSpacing: '0.22em', textTransform: 'uppercase', color: '#9a7330' }}>{names}</div>
          <div style={{ marginTop: 14, fontSize: 28, lineHeight: 1.1, color: '#4a0e1c' }}>Scan to share your photos</div>
          <svg viewBox={`-2 -2 ${code.n + 4} ${code.n + 4}`} width={200} height={200} shapeRendering="crispEdges" role="img" aria-label="QR code to your site's photo page" style={{ display: 'block', margin: '18px auto 0', background: '#fff' }}>
            <path d={code.d} fill="#000" />
          </svg>
          <div style={{ marginTop: 14, fontSize: 14 }}>Add the photos you took today</div>
        </div>
        <button type="button" onClick={print} className={small}>
          Print the card
        </button>
      </div>
    </section>
  )
}

// A reply a guest gave by phone or WhatsApp, noted by the couple so the list and the download count everyone. The same
// name again replaces the earlier reply (the list keeps each guest's latest), so a mistake is fixed by adding it again.
function PhoneReply({ slug, edit, events, premium, onAdd }: { slug: string; edit: string; events: Content['events']; premium?: boolean; onAdd: (r: Rsvp) => void }) {
  const ids = events.map((e, i) => e.id ?? `e${i}`)
  const blank = { name: '', coming: true, party: 1, kids: 0, food: '', picks: ids, note: '' }
  const [f, setF] = useState(blank)
  const [state, setState] = useState<'' | 'saving' | string>('')
  const save = async () => {
    if (!f.name.trim()) return setState("Add the guest's name.")
    setState('saving')
    try {
      const r = await api<Omit<Rsvp, 'id' | 'at'> & { id?: number }>(`sites/${slug}/rsvps`, { method: 'POST', key: edit, body: { name: f.name, side: 'both', events: f.coming ? f.picks : [], party: f.party, kids: f.kids, food: f.food, note: f.note } })
      // The stored row's id, so Remove works before a reload (a Worker from before RSVP removal sends none).
      onAdd({ ...r, id: r.id ?? -Date.now(), at: Date.now() })
      setF(blank)
      setState(`Added ${r.name}.`)
      track('rsvp_by_couple', { coming: f.coming })
    } catch (x) {
      setState(x instanceof Error ? x.message : 'Could not save. Please try again.')
    }
  }
  return (
    <Details summary="Add a reply you got by phone or WhatsApp">
      {/* Not a <form>: this sits inside the editor's own form, and a nested submit would send that one. */}
      <div className="space-y-4 py-3">
        <Text label="Guest's name" value={f.name} onChange={(name) => setF((x) => ({ ...x, name }))} maxLength={60} />
        <Segmented<'yes' | 'no'>
          label="Coming?"
          value={f.coming ? 'yes' : 'no'}
          onChange={(v) => setF((x) => ({ ...x, coming: v === 'yes' }))}
          options={[
            { id: 'yes', label: 'Coming' },
            { id: 'no', label: "Can't come" },
          ]}
        />
        {f.coming && (
          <>
            <label className="block">
              <span className="text-[13px] text-ink/65">How many people</span>
              <input type="number" inputMode="numeric" min={1} max={50} value={f.party} onChange={(e) => setF((x) => ({ ...x, party: Math.min(50, Math.max(1, Number(e.target.value) || 1)) }))} className={`${inputCls} w-28`} />
            </label>
            {premium && (
              <div className="flex flex-wrap gap-4">
                <label className="block">
                  <span className="text-[13px] text-ink/65">Of them, children under 12</span>
                  <input type="number" inputMode="numeric" min={0} max={49} value={f.kids} onChange={(e) => setF((x) => ({ ...x, kids: Math.min(x.party - 1, Math.max(0, Number(e.target.value) || 0)) }))} className={`${inputCls} w-28`} />
                </label>
                <label className="block">
                  <span className="text-[13px] text-ink/65">Food</span>
                  <select value={f.food} onChange={(e) => setF((x) => ({ ...x, food: e.target.value }))} className={`${inputCls} select-chevron pr-10`}>
                    <option value="">Not said</option>
                    {FOODS.map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {events.length > 1 && (
              <fieldset className="space-y-1">
                <legend className="text-[13px] text-ink/65">Coming to</legend>
                {events.map((ev, i) => (
                  <label key={ids[i]} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                    <input type="checkbox" checked={f.picks.includes(ids[i])} onChange={(e) => setF((x) => ({ ...x, picks: e.target.checked ? ids.filter((id) => id === ids[i] || x.picks.includes(id)) : x.picks.filter((id) => id !== ids[i]) }))} className="size-4 accent-wine" />
                    {ev.name || `Event ${i + 1}`}
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        <Text label="Note (optional)" value={f.note} onChange={(note) => setF((x) => ({ ...x, note }))} maxLength={200} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={state === 'saving' || (f.coming && !f.picks.length)} className={small}>
            {state === 'saving' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />} Add reply
          </button>
          <span className="text-[13px] text-wine" aria-live="polite">
            {state !== 'saving' && state}
          </span>
        </div>
      </div>
    </Details>
  )
}

// A button that asks on the page before acting: some in-app browsers (WhatsApp, Instagram) never show confirm().
function Ask({ question, yes, onYes, className, children }: { question: string; yes: string; onYes: () => void; className: string; children: ReactNode }) {
  const [asking, setAsking] = useState(false)
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className={className}>
        {children}
      </button>
    )
  return (
    <span role="alert" className="flex basis-full flex-wrap items-center gap-3 rounded-lg bg-maroon/10 p-4 text-[15px] text-ink/90 ring-2 ring-maroon/40">
      <span className="basis-full font-medium">{question}</span>
      <button type="button" onClick={() => (setAsking(false), onYes())} className={`${small} border-maroon/40 text-maroon`}>
        {yes}
      </button>
      <button type="button" onClick={() => setAsking(false)} className={small}>
        Cancel
      </button>
    </span>
  )
}

// Plates for one function from the guests coming: everyone, the children among them, and people by food choice
// ('' for a reply that didn't say). A reply's food choice counts for its whole party.
function plates(coming: Rsvp[], id: string) {
  const c = { total: 0, kids: 0, food: {} as Record<string, number> }
  for (const r of coming.filter((r) => r.events.includes(id))) {
    c.total += r.party
    c.kids += r.kids ?? 0
    c.food[r.food ?? ''] = (c.food[r.food ?? ''] ?? 0) + r.party
  }
  return c
}

// A spreadsheet (CSV) the couple saves or forwards: rows of cells, each guest's text made safe.
function saveSheet(name: string, lines: (string | number)[][]) {
  // A guest's text starting like a formula (=, +, -, @) gets a leading apostrophe, so a spreadsheet never runs it.
  const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000) // Safari reads the link after click() returns
}

// Guest replies as a spreadsheet (CSV), to keep after the site is deleted.
function download(slug: string, rows: Rsvp[], eventName: (id: string) => string) {
  const food = (f?: string) => FOODS.find(([v]) => v === f)?.[1] ?? ''
  saveSheet(`${slug}-guest-replies.csv`, [
    ['Name', 'Side', 'Coming to', 'Guests', 'Children', 'Food', 'Note', 'Replied on', 'Replied by'],
    ...rows.map((r) => [r.name, r.side, r.events.map(eventName).join(', ') || "Can't come", r.events.length ? r.party : 0, r.events.length ? (r.kids ?? 0) : 0, food(r.food), r.note, new Date(r.at).toLocaleDateString('en-IN'), r.by === 'couple' ? 'Phone or WhatsApp' : 'Website']),
  ])
}

// Premium: one row for each function, ready to forward to the caterer.
function caterer(slug: string, coming: Rsvp[], events: Content['events']) {
  saveSheet(`${slug}-caterer-counts.csv`, [
    ['Function', 'Date', 'Adults', 'Children', 'Total', ...FOODS.map(([, label]) => label), 'Food not said'],
    ...events.map((e, i) => {
      const c = plates(coming, e.id ?? `e${i}`)
      return [e.name || `Event ${i + 1}`, e.date, c.total - c.kids, c.kids, c.total, ...FOODS.map(([f]) => c.food[f] ?? 0), c.food[''] ?? 0]
    }),
  ])
  track('caterer_sheet')
}

const Details = ({ summary, children }: { summary: string; children: ReactNode }) => (
  <details className="rounded-md bg-paper/70 px-4 py-2 ring-1 ring-wine/10">
    <summary className="cursor-pointer select-none py-1 text-wine pointer-coarse:py-3">{summary}</summary>
    {children}
  </details>
)

// Text size and colours over the design's own, on every design. A colour hard to read on the design's background
// gets a warning.
const PRESETS = [
  [100, 'Normal'],
  [115, 'Large'],
  [130, 'Larger'],
] as const
function StyleField({ look, value = {}, onChange }: { look: Look; value?: Content['style']; onChange: (v: NonNullable<Content['style']>) => void }) {
  const t = look.theme
  const size = value.size ?? 100
  const [typed, setTyped] = useState(String(size))
  useEffect(() => setTyped(String(size)), [size])
  const resize = (n: number) => onChange({ ...value, size: n === 100 ? undefined : n })
  const colour = (k: 'text' | 'accent', label: string, min: number) => {
    const v = value[k] ?? t[k]
    return (
      <div>
        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input type="color" value={v} onChange={(e) => onChange({ ...value, [k]: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-wine/20 bg-paper" />
          {label}
          {value[k] && (
            <button type="button" onClick={() => onChange({ ...value, [k]: undefined })} className="text-[13px] text-wine underline underline-offset-2 pointer-coarse:min-h-11">
              Use the design’s
            </button>
          )}
        </label>
        {value[k] && contrast(v, t.bg) < min && <p className="text-[13px] text-wine">This may be hard to read on the design’s background.</p>}
      </div>
    )
  }
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] text-ink/65">Text size and colours</legend>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<string>
          label="Text size"
          value={String(PRESETS.find(([n]) => n === size)?.[0] ?? '')}
          onChange={(n) => resize(Number(n))}
          options={PRESETS.map(([n, label]) => ({ id: String(n), label }))}
        />
        <label className="flex items-center gap-2 text-[15px]">
          <input
            type="number"
            inputMode="numeric"
            min={80}
            max={160}
            step={5}
            value={typed}
            aria-label="Text size in percent"
            onChange={(e) => {
              setTyped(e.target.value)
              const n = Math.round(Number(e.target.value))
              if (n >= 80 && n <= 160) resize(n)
            }}
            onBlur={() => setTyped(String(size))}
            className={`${inputCls} mt-0 w-20`}
          />
          %
        </label>
      </div>
      <p className="text-[13px] text-ink/60">Any size from 80% to 160% of the design’s.</p>
      {colour('text', 'Text colour', 4.5)}
      {colour('accent', 'Accent colour (headings, buttons, gold details)', 3)}
    </fieldset>
  )
}

// WCAG contrast ratio of two #rrggbb colours.
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
