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
// The photoreal 3D invitations (public/microsites/<id>/, from the Downloads/web set): each function also has its name in
// the family's own script (events.N.script) and a place line (where), and a what-to-wear line with its colours (dress).
// What a page leaves out is listed per design below; site-boxes-check.mjs fails if a box has no place on its page.
export const RICH = new Set(['nikah-noor', 'mandap-vivah', 'telugu-muhurtham', 'goan-chapel', 'anand-karaj', 'shubho-biye', 'lagna-marathi', 'padharo-rajwada', 'jodi-quiz', 'sagai-ring', 'udaan-goa', 'baraat-drive'])
const RICH_NONE = /^(meet\.\d+\.bio|events\.\d+\.live|compliments)$/
// Vice Nights has no compliments and no directions per function (only the main venue's).
const THEMED_NONE: Record<string, RegExp> = {
  vicenights: /^(compliments|events\.\d+\.map)$/,
  // Instant Love shows the names, one line of welcome and one of closing, the date, venue, dress code (notes), reply-by and each function's name and time.
  'nikah-noor': RICH_NONE,
  'mandap-vivah': RICH_NONE,
  'telugu-muhurtham': RICH_NONE,
  'goan-chapel': RICH_NONE,
  'anand-karaj': RICH_NONE,
  'shubho-biye': RICH_NONE,
  'lagna-marathi': RICH_NONE,
  'padharo-rajwada': RICH_NONE,
  'udaan-goa': RICH_NONE,
  // Sagai Ring and Jodi Quiz: no names in another script, no script name per function, no invocation.
  'sagai-ring': /^(meet\.\d+\.bio|events\.\d+\.(live|script)|compliments|nativeNames|invocation)$/,
  // Baraat Drive: no story, no names in another script, no script name per function.
  'baraat-drive': /^(meet\.\d+\.bio|events\.\d+\.(live|script)|compliments|nativeNames)$/,
  'jodi-quiz': /^(meet\.\d+\.bio|events\.\d+\.(live|script)|compliments|nativeNames|invocation)$/,
  'kailash-vivah': /^(nativeNames|meet\.\d+\.bio|events\.\d+\.(where|map|live))$/,
  engagement: /^(families\.\d|parents\.\d|invocation|stay|compliments|events\.\d+\.(note|map|live))$/,
}
export const eventMaps = (look?: Look) => look?.bespoke !== 'vicenights'
// How many story chapters a design shows: most have none of the themed websites, Comic Line two.
const STORY: Record<string, number> = { webline: 2, nightcall: 0, forgeheart: 0, vicenights: 0, engagement: 0, 'kailash-vivah': 0, 'nikah-noor': 4, 'mandap-vivah': 0, 'telugu-muhurtham': 4, 'goan-chapel': 0, 'anand-karaj': 0, 'shubho-biye': 0, 'lagna-marathi': 4, 'padharo-rajwada': 0, 'jodi-quiz': 0, 'sagai-ring': 3, 'udaan-goa': 0, 'baraat-drive': 0, 'peeli-gaadi': 3, 'shehar-sketch': 3 }
// The themed websites (public/microsites/) have no Shagun section; every React design does.
export const hasShagun = (look?: Look) => !(look?.bespoke && look.bespoke in STORY)
// Maroon Seal shows each story chapter as a polaroid with its title as the caption, and no other-script names.
const SEAL = /^(nativeNames|story\.\d+\.(year|body))$/
// The photos each design draws, so the editor asks only for those. The themed websites have fewer: Kailash Vivah none,
// Engagement the cover, the rest the cover and two more (Themed.tsx). The React designs draw them all.
export type PhotoSlots = { hero: boolean; venue: boolean; gallery: number; events: boolean; extras: boolean }
export function photoSlots(look?: Look, galleryMax = 20): PhotoSlots {
  const b = look?.bespoke
  if (!b || !(b in STORY)) return { hero: true, venue: true, gallery: galleryMax, events: true, extras: true }
  const themed = { venue: false, events: false, extras: false }
  if (b === 'kailash-vivah' || RICH.has(b)) return { ...themed, hero: false, gallery: 0 }
  return { ...themed, hero: true, gallery: b === 'engagement' ? 0 : Math.min(2, galleryMax) }
}
export const storyMax = (look?: Look) => STORY[look?.bespoke ?? ''] ?? 6

// A themed design's own words that no shared box holds (Content.lines): one box each, in the order the page shows
// them. rows: lines tall (a list is one item per line); max: characters.
export type LineBox = { key: string; label: string; rows?: number; max: number }
export const LINES: Record<string, LineBox[]> = {
  'baraat-drive': [
    { key: 'gateTitle', label: "Opening screen heading", max: 80 },
    { key: 'gateSub', label: "Opening screen line under the heading", rows: 2, max: 160 },
    { key: 'startBtn', label: "Start button", max: 30 },
    { key: 'finish', label: "Arrival card heading at the gate", max: 40 },
    { key: 'arrival', label: "Arrival card line", max: 120 },
    { key: 'gateBoard', label: "Words on the wedding gate board, before the date", max: 30 },
    { key: 'plate', label: "Car number plate", max: 14 },
    { key: 'shops', label: "Shop signs along the street, one per line", rows: 8, max: 400 },
    { key: 'shopsHindi', label: "Shop signs in Hindi, one per line, in the same order", rows: 8, max: 400 },
    { key: 'shloka', label: "Closing blessing (Sanskrit or Hindi)", max: 120 },
  ],
  'udaan-goa': [
    { key: 'airline', label: "Airline name on the boarding pass, luggage tag and opening screen", max: 24 },
    { key: 'flight', label: "Flight number (the wedding's; the other events count from it)", max: 10 },
    { key: 'fromCode', label: "From: airport code", max: 4 },
    { key: 'fromCity', label: "From: city line", max: 24 },
    { key: 'toCode', label: "To: airport code (also on the luggage tag, sticker and final stamp)", max: 4 },
    { key: 'toCity', label: "To: city line", max: 24 },
    { key: 'seat', label: "Seat on the boarding pass and passport", max: 16 },
    { key: 'travelClass', label: "Class on the boarding pass", max: 20 },
    { key: 'passFooter', label: "Boarding pass footer, after the wedding of your names, one per line", rows: 2, max: 80 },
    { key: 'sticker', label: "Suitcase sticker, one per line: the big word, then the small line", rows: 2, max: 30 },
    { key: 'passportCountry', label: "Country on the passport cover (Republic of ...)", max: 14 },
    { key: 'holder', label: "Passport holder page, one per line in this order: nationality, issued", rows: 2, max: 60 },
    { key: 'finalPage', label: "Passport final page, one per line in this order: title, status, baggage", rows: 3, max: 90 },
    { key: 'eventGates', label: "Gate for each event on the board and passport, one per line in event order", rows: 4, max: 80 },
    { key: 'stamps', label: "Words on each event's passport stamp, one per line in event order", rows: 4, max: 100 },
    { key: 'fillers', label: "Other departures on the board, one per line: day number, time, name, gate, status, with commas between", rows: 6, max: 400 },
    { key: 'packIntro', label: "Line under What to pack", rows: 2, max: 160 },
    { key: 'packing', label: "Packing tips, one per line, a heading then a colon then the tip", rows: 3, max: 300 },
  ],
  'sagai-ring': [
    { key: 'tagline', label: "Line above your names", max: 60 },
    { key: 'welcomeTitle', label: "Welcome heading (the words after the last comma are drawn in italics)", max: 60 },
    { key: 'notice', label: "Phone lock-screen notification", max: 80 },
    { key: 'dateLine', label: "Line under the date", max: 70 },
    { key: 'dressTitle', label: "Dress code heading (the words after the comma are drawn in italics)", max: 50 },
    { key: 'dressNote', label: "Dress code note", rows: 3, max: 300 },
    { key: 'chat', label: "Phone chat, all from you to the guest, one bubble per line. The 3rd line is the voice note caption, the 4th the ring photo caption, the 5th a short sticker word. The date and venue bubbles come after the 2nd line on their own.", rows: 6, max: 800 },
    { key: 'honest', label: "Honest version lines, one per line, in this order: line above your names, welcome heading, invitation, phone notification, line under the date, dress code note. Leave empty to hide the Honest version button.", rows: 6, max: 900 },
    { key: 'storyHonest', label: "Honest version of your story, two lines per chapter (title, then the story), in the same order as your story", rows: 6, max: 900 },
    { key: 'eventHonest', label: "Honest version of each event's note, one per line, in event order", rows: 3, max: 400 },
    { key: 'chatHonest', label: "Honest version of the phone chat, one bubble per line, same order as the chat", rows: 6, max: 800 },
  ],
  'jodi-quiz': [
    { key: 'q1Caption', label: "Question 1: polaroid caption", max: 40 },
    { key: 'q1Question', label: "Question 1 (leave empty to drop it)", rows: 2, max: 120 },
    { key: 'q1Right', label: "Question 1: the right answer", max: 80 },
    { key: 'q1Wrong', label: "Question 1: wrong answers, one per line (1 to 3, or the question is left out)", rows: 3, max: 240 },
    { key: 'q1Story', label: "Question 1: what really happened", rows: 3, max: 300 },
    { key: 'q2Caption', label: "Question 2: polaroid caption", max: 40 },
    { key: 'q2Question', label: "Question 2 (leave empty to drop it)", rows: 2, max: 120 },
    { key: 'q2Right', label: "Question 2: the right answer", max: 80 },
    { key: 'q2Wrong', label: "Question 2: wrong answers, one per line (1 to 3, or the question is left out)", rows: 3, max: 240 },
    { key: 'q2Story', label: "Question 2: what really happened", rows: 3, max: 300 },
    { key: 'q3Caption', label: "Question 3: polaroid caption", max: 40 },
    { key: 'q3Question', label: "Question 3 (leave empty to drop it)", rows: 2, max: 120 },
    { key: 'q3Right', label: "Question 3: the right answer", max: 80 },
    { key: 'q3Wrong', label: "Question 3: wrong answers, one per line (1 to 3, or the question is left out)", rows: 3, max: 240 },
    { key: 'q3Story', label: "Question 3: what really happened", rows: 3, max: 300 },
    { key: 'q4Caption', label: "Question 4: polaroid caption", max: 40 },
    { key: 'q4Question', label: "Question 4 (leave empty to drop it)", rows: 2, max: 120 },
    { key: 'q4Right', label: "Question 4: the right answer", max: 80 },
    { key: 'q4Wrong', label: "Question 4: wrong answers, one per line (1 to 3, or the question is left out)", rows: 3, max: 240 },
    { key: 'q4Story', label: "Question 4: what really happened", rows: 3, max: 300 },
    { key: 'q5Caption', label: "Question 5: polaroid caption", max: 40 },
    { key: 'q5Question', label: "Question 5 (leave empty to drop it)", rows: 2, max: 120 },
    { key: 'q5Right', label: "Question 5: the right answer", max: 80 },
    { key: 'q5Wrong', label: "Question 5: wrong answers, one per line (1 to 3, or the question is left out)", rows: 3, max: 240 },
    { key: 'q5Story', label: "Question 5: what really happened", rows: 3, max: 300 },
    { key: 'q6Caption', label: "Question 6: polaroid caption", max: 40 },
    { key: 'q6Question', label: "Question 6 (leave empty to drop it)", rows: 2, max: 120 },
    { key: 'q6Right', label: "Question 6: the right answer", max: 80 },
    { key: 'q6Wrong', label: "Question 6: wrong answers, one per line (1 to 3, or the question is left out)", rows: 3, max: 240 },
    { key: 'q6Story', label: "Question 6: what really happened", rows: 3, max: 300 },
    { key: 'gradeTitles', label: "Quiz result titles, one per line, best first: all right, 5 of 6, 4 of 6, 3 of 6, fewer", rows: 5, max: 300 },
    { key: 'gradeLines', label: "Quiz result lines, one per line, same order as the titles", rows: 5, max: 600 },
    { key: 'familyCode', label: "Family chapter code (leave empty to hide the family chapter)", max: 24 },
    { key: 'familyWhen', label: "Family schedule: when, one per line", rows: 5, max: 300 },
    { key: 'familyPlans', label: "Family schedule: what happens, one per line, same order", rows: 6, max: 800 },
    { key: 'familyTables', label: "Seating: table names, one per line", rows: 4, max: 200 },
    { key: 'familySeats', label: "Seating: who sits there, one per line, same order", rows: 5, max: 600 },
    { key: 'familyNote', label: "Note from the parents, one paragraph per line", rows: 5, max: 600 },
    { key: 'familySign', label: "Note signed by", max: 100 },
  ],
  'lagna-marathi': [
    { key: 'blessingMr', label: 'Blessing in Marathi on the opening screen and the antarpat cloth, like शुभ मंगल सावधान', max: 40 },
    { key: 'welcomeMr', label: 'Marathi line above the welcome', max: 40 },
    { key: 'inviteMr', label: 'Marathi line under the invitation', rows: 2, max: 120 },
    { key: 'dateNote', label: 'Line under the date on the save-the-date', max: 60 },
    { key: 'closingMr', label: 'Closing blessing in Marathi', max: 40 },
  ],
  'padharo-rajwada': [
    { key: 'welcome', label: 'Welcome in Hindi or Rajasthani, on the doors, over the lake and at the close', max: 60 },
    { key: 'gateLine', label: 'Welcome line on the doors', rows: 2, max: 120 },
    { key: 'lake', label: 'Words over the lake, one per line: a welcome, a heading, then a line under it', rows: 3, max: 240 },
    { key: 'puppet', label: 'What the kathputli puppet says, one line per tap', rows: 6, max: 600 },
  ],
}
export const lineBoxes = (look?: Look) => LINES[look?.bespoke ?? ''] ?? []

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
  const own = lineBoxes(look).map((b) => `lines.${b.key}`)
  if (RICH.has(look.bespoke)) return [...all.flatMap((f) => (/^events\.\d+\.name$/.test(f) ? [f, f.replace('.name', '.script')] : [f])).filter((f) => !none?.test(f)), 'dress', ...own]
  return [...all.filter((f) => !THEMED.test(f) && !none?.test(f)), ...own]
}

// The fill.js paths (data-f, data-f-href, data-f-each...) a themed page uses for a box's words: a list item's own
// fields are read inside its data-f-each (".note"), and the venue is split into its name and the rest.
export function themedPaths(field: string): string[] {
  const [k, i, f] = field.split('.')
  if (k === 'venue') return ['venueName', 'venueRest']
  if (k === 'events') return [`.${f}`]
  if (k === 'dress') return ['.look']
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
        // Colours: "#f6f1e6 #e9dcc4" at the end of a line are its swatches; with none typed, the ones it had stay.
        const text = rest.join(':')
        const typed = text.match(/(?:\s*#[0-9a-f]{6}\b)+\s*$/i)
        const colors = typed ? typed[0].trim().split(/\s+/).map((x) => x.toLowerCase()).slice(0, 5) : c.dress?.find((x) => x.event === ev)?.colors
        return { event: rest.length ? ev : l, look: (typed ? text.slice(0, typed.index) : text).trim(), colors }
      }),
    }
  if (field === 'rsvpContact.names') return { ...c, rsvpContact: { phones: [], ...c.rsvpContact, names: value.split('\n') } }
  if (field === 'rsvpContact.phones') return { ...c, rsvpContact: { names: [], ...c.rsvpContact, phones: value.split('\n') } }
  const [k, i, f] = field.split('.')
  if (k === 'lines') return { ...c, lines: { ...c.lines, [i]: value } }
  const o = c as unknown as Record<string, unknown>
  if (i === undefined) return { ...c, [k]: value }
  // A site with no "meet" letters yet gets both, as the editor writes them.
  const list = [...((o[k] as unknown[]) ?? [{ bio: '' }, { bio: '' }])]
  list[+i] = f ? { ...(list[+i] as object), [f]: value } : value
  return { ...c, [k]: list }
}

export function readSite(c: Content, field: string): string {
  if (field === 'dress') return (c.dress ?? []).map((x) => (x.look ? `${x.event}: ${x.look}${x.colors?.length ? ' ' + x.colors.join(' ') : ''}` : x.event)).join('\n')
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
