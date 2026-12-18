import type { Content, Look } from './designs'

// The text boxes the website editor shows, by where their words live in the content ("couple.0", "events.2.note",
// "notes" for the one-per-line list). Each design gets only the boxes whose words it shows: scripts/site-boxes-check.mjs
// types into each one and fails when the site does not change. The words of a hidden box are kept, so switching back
// to a design that shows them brings them back.
const OWN = ['couple', 'families', 'parents'].flatMap((k) => [`${k}.0`, `${k}.1`])
const LISTS = ['notes', 'compliments']

// What each themed website (public/microsites/<id>/) has no place for, by its fill.js markup: no names in another
// script, no "meet" letters, no time-and-place line per function.
const THEMED = /^(nativeNames|meet\.\d+\.bio|events\.\d+\.where)$/
// Vice Nights has no compliments and no directions per function (only the main venue's).
const THEMED_NONE: Record<string, RegExp> = {
  vicenights: /^(compliments|events\.\d+\.map)$/,
  // Instant Love shows the names, one line of welcome and one of closing, the date, venue, dress code (notes), reply-by and each function's name and time.
  'kailash-vivah': /^(nativeNames|meet\.\d+\.bio|events\.\d+\.(where|map|live))$/,
  engagement: /^(families\.\d|parents\.\d|invocation|stay|compliments|events\.\d+\.(note|map|live))$/,
}
export const eventMaps = (look?: Look) => look?.bespoke !== 'vicenights'
// How many story chapters a design shows: most have none of the themed websites, Web Line two.
const STORY: Record<string, number> = { webline: 2, nightcall: 0, forgeheart: 0, vicenights: 0, engagement: 0, 'kailash-vivah': 0 }
// The themed websites (public/microsites/) have no Shagun section; every React design does.
export const hasShagun = (look?: Look) => !(look?.bespoke && look.bespoke in STORY)
// Maroon Seal shows each story chapter as a polaroid with its title as the caption, and no other-script names.
const SEAL = /^(nativeNames|story\.\d+\.(year|body))$/
// The photos each design draws, so the editor asks only for those. The themed websites have fewer: Kailash Vivah none,
// Engagement the cover and two more, the others the cover only (Themed.tsx). The photos behind the reply form and the
// blessings book (extras) show in every design; the closing photo only on the designs with no bespoke page (WeddingSite.tsx).
export type PhotoSlots = { hero: boolean; venue: boolean; gallery: number; events: boolean; extras: boolean; finale: boolean }
export function photoSlots(look?: Look, galleryMax = 20): PhotoSlots {
  const b = look?.bespoke
  if (!b || !(b in STORY)) return { hero: true, venue: true, gallery: galleryMax, events: true, extras: true, finale: !b }
  const themed = { venue: false, events: false, extras: true, finale: false }
  if (b === 'kailash-vivah') return { ...themed, hero: false, gallery: 0 }
  return { ...themed, hero: true, gallery: b === 'engagement' ? Math.min(2, galleryMax) : 0 }
}
export const storyMax = (look?: Look) => STORY[look?.bespoke ?? ''] ?? 6

export function siteBoxes(look: Look | undefined, c: Content): string[] {
  const all = [
    ...OWN,
    'invite',
    'nativeNames',
    'invocation',
    'city',
    ...(c.hide?.includes('rsvp') ? [] : ['rsvpBy']),
    'venue',
    'stay',
    ...c.events.flatMap((e, i) => [`events.${i}.name`, `events.${i}.where`, `events.${i}.note`, ...(e.map !== undefined ? [`events.${i}.map`] : []), `events.${i}.live`]),
    ...c.story.slice(0, storyMax(look)).flatMap((_, i) => [`story.${i}.year`, `story.${i}.title`, `story.${i}.body`]),
    'meet.0.bio',
    'meet.1.bio',
    'note',
    ...LISTS,
  ]
  // Only Maroon Seal draws the what-to-wear carousel and the people to call under the reply form.
  if (look?.bespoke === 'seal') return [...all.filter((f) => !SEAL.test(f)), 'dress', 'rsvpContact.names', 'rsvpContact.phones']
  if (!look?.bespoke || !(look.bespoke in STORY)) return all
  const none = THEMED_NONE[look.bespoke]
  return all.filter((f) => !THEMED.test(f) && !none?.test(f))
}

// The fill.js paths (data-f, data-f-href, data-f-each...) a themed page uses for a box's words: a list item's own
// fields are read inside its data-f-each (".note"), and the venue is split into its name and the rest.
export function themedPaths(field: string): string[] {
  const [k, i, f] = field.split('.')
  if (k === 'venue') return ['venueName', 'venueRest']
  if (k === 'events') return [`.${f}`]
  return [field]
}

export function writeSite(c: Content, field: string, value: string): Content {
  if (LISTS.includes(field)) return { ...c, [field]: [value] }
  // One line per function, "Mehendi: Pastel greens"; each keeps the colours it had.
  if (field === 'dress')
    return {
      ...c,
      dress: value.split('\n').map((l) => {
        const [event, ...rest] = l.split(':')
        const ev = event.trim()
        return { event: rest.length ? ev : l, look: rest.join(':').trim(), colors: c.dress?.find((x) => x.event === ev)?.colors }
      }),
    }
  if (field === 'rsvpContact.names') return { ...c, rsvpContact: { phones: [], ...c.rsvpContact, names: value.split('\n') } }
  if (field === 'rsvpContact.phones') return { ...c, rsvpContact: { names: [], ...c.rsvpContact, phones: value.split('\n') } }
  const [k, i, f] = field.split('.')
  const o = c as unknown as Record<string, unknown>
  if (i === undefined) return { ...c, [k]: value }
  // A site with no "meet" letters yet gets both, as the editor writes them.
  const list = [...((o[k] as unknown[]) ?? [{ bio: '' }, { bio: '' }])]
  list[+i] = f ? { ...(list[+i] as object), [f]: value } : value
  return { ...c, [k]: list }
}

export function readSite(c: Content, field: string): string {
  if (field === 'dress') return (c.dress ?? []).map((x) => (x.look ? `${x.event}: ${x.look}` : x.event)).join('\n')
  const v = field.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], c)
  return Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : ''
}

// The box behind words a guest's view of the site shows, from the text of what was clicked in the preview: the box
// holding exactly those words (or that line of a list), else the longest one inside the clicked text (a name in a
// heading, at least a third of it), else the shortest one the clicked text is part of. line: which line of the box they are on.
export function boxAt(c: Content, fields: string[], clicked: string): { field: string; line: number } | null {
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()
  const text = norm(clicked)
  if (!text) return null
  let best: { field: string; line: number; score: number } | null = null
  for (const field of fields) {
    readSite(c, field)
      .split('\n')
      .forEach((raw, line) => {
        const v = norm(raw)
        if (v.length < 2) return
        // A box's words inside the clicked text count only when they are a good part of it (a name in "Aditi & Vihaan",
        // not a city named in a long sentence).
        const score = v === text ? 1e6 : text.includes(v) && v.length >= 3 && v.length * 3 >= text.length ? 1e3 + v.length : text.length >= 3 && v.includes(text) ? 1e3 - v.length : 0
        if (score && (!best || score > best.score)) best = { field, line, score }
      })
  }
  return best && { field: (best as { field: string }).field, line: (best as { line: number }).line }
}
