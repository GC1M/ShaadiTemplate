import type { SymbolId } from '../types'
import { COUPLE, PEOPLE, SHOTS, type Photo } from './photos'
import { clipLink, song } from './music'
import { guestTime } from '../dates'
import { SYMBOLS } from '../i18n'

// The sample wedding website designs, in the order the gallery shows them. Every couple, family and story here is
// fictional demo content; the venues are real places so the map links work.

// A design is a look (colours, layout and which ornaments to show) plus content (the couple, events, story and
// photos). Each look ships with demo content; a couple's own content (site/SiteEditor.tsx) can wear any look.
// toDesign() joins the two into the Design that WeddingSite.tsx draws.

export type Look = {
  id: string
  name: string
  blurb: string
  tradition: string
  // veil: full-bleed photo with the names over it. split: photo beside a paper panel. arch: the photo in a tall arch.
  layout: 'veil' | 'split' | 'arch'
  // Page colours (bg, raised surface, accent, text, soft accent) and the display face, set as the .ov tokens.
  // panel/panelText: an optional contrast colour for scrolls, date tiles, the gate and the ceremonies section.
  theme: { bg: string; raised: string; accent: string; text: string; soft: string; display: string; script: string; panel?: string; panelText?: string }
  // A pair of caparisoned elephants either side of the save-the-date.
  elephants?: boolean
  // The story as scattered polaroids or swipeable chapter cards instead of hanging frames; scalloped (cusped) arch
  // cards or a timeline for the ceremonies; a countdown over a photo or a garden photo to close instead of the sign.
  storyStyle?: 'rail' | 'polaroids' | 'carousel'
  cards?: 'arch' | 'cusp' | 'timeline'
  closing?: 'sign' | 'countdown' | 'garden'
  // Opening screen: carved doors (default) or a tri-fold card whose side flaps (in `flap`, with a lotus sprig and
  // an elephant each) fold away; `emblem` puts a sacred emblem at the top of the card.
  gate?: 'doors' | 'trifold'
  flap?: string
  emblem?: SymbolId
  // A save-the-date the guest reveals with a tap.
  dateReveal?: boolean
  // A design with its own painted scenes, drawn by its own component in site/bespoke/ instead of the shared
  // sections; cover is its opening screen for the designs page (public/site-art/<id>/cover.webp). The themed
  // websites are their own pages in public/microsites/<id>/ (site/bespoke/Themed.tsx), shown apart on the designs page.
  bespoke?: 'mahal' | 'aangan' | 'nightcall' | 'webline' | 'forgeheart' | 'vicenights' | 'engagement' | 'seal' | 'kailash-vivah' | 'nikah-noor' | 'mandap-vivah' | 'telugu-muhurtham' | 'goan-chapel' | 'anand-karaj' | 'shubho-biye' | 'lagna-marathi' | 'padharo-rajwada' | 'sagai-ring' | 'jodi-quiz' | 'udaan-goa' | 'baraat-drive' | 'peeli-gaadi' | 'shehar-sketch'
  cover?: string
  // The design's look in words, for search engines (designTour): a bespoke design's whole walk-through; a shared
  // design's colours, type and photos, put before the sections its settings describe.
  tour?: string
  demo: Content
}

// date is YYYY-MM-DD and time HH:MM, both in IST. where: the time and place in words ("7 pm, in the lawns").
// id: a short stable name, so replies still point at the right event after others are added or removed.
// map: optional directions for this event, a maps link or an address; blank shows none. Events saved before the
// field existed (no map at all) keep pointing at the main venue.
// live: a link where guests who can't come watch the function as it happens (YouTube, Zoom...).
export type SiteEvent = { id?: string; script?: string; name: string; date: string; time: string; where: string; note: string; map?: string; live?: string; photo?: Photo }
// Any photo left out falls back to the look's demo photo in the same place.
export type Content = {
  couple: [string, string]
  families: [string, string]
  // Who each of the couple is the child of, for the unrolling family scrolls.
  parents: [string, string]
  // Optional "meet the bride and groom" letters, one per partner.
  meet?: { bio: string; photo?: Photo }[]
  // Optional "with best compliments from" scroll: the families sending the invitation.
  compliments?: string[]
  // Optional: the couple's names in their own script, as they would be written on the card ("अदिति संग विहान"),
  // shown on the opening screen and under the names on the cover.
  nativeNames?: string
  // Optional line of invocation on the opening screen, and a short personal note from the couple before the closing.
  invocation?: string
  note?: string
  // Optional line under the venue: where to stay, how to get there.
  stay?: string
  // Optional background music: `track:<id>` (site/music.tsx) or a YouTube link. A themed website's own theme is
  // THEME (played from YouTube, THEMES in site/music.tsx).
  music?: string
  // The couple's own YouTube songs, each a named loop they saved in the editor to pick from later.
  songs?: { name: string; link: string }[]
  // Premium: a YouTube video (youtu.be link), shown at the foot of the site.
  video?: string
  // Premium: a line for the wedding day ("Baraat leaves at 4:30"), shown at the top of the site.
  update?: string
  // Opt-in "Shagun" section near the end: the family's own UPI ID as a QR, a "Pay by UPI app" button and a copy
  // button. No amount, and no money ever passes through us. Absent means off.
  shagun?: { upi: string; name: string; note?: string }
  // Premium: true shows the ShaadiTemplate footer anyway (the couple unticked "Hide the ShaadiTemplate footer").
  credit?: true
  // Sections the couple turned off. Only the ones a design draws whatever the couple writes; the rest go away
  // when left blank. date: the save-the-date countdown; gallery: Aangan's gallery (it falls back to the cover photo).
  hide?: ('rsvp' | 'blessings' | 'date' | 'gallery')[]
  // The couple's own text size (a percent of the design's, 80 to 160) and colours (#rrggbb), over the design's theme.
  // None: the design's own.
  style?: { size?: number; text?: string; accent?: string }
  notes: string[]
  // Optional "what to wear" per function (a swipeable carousel on the Seal design): the look in words and its colours (#rrggbb).
  dress?: { event: string; look: string; colors?: string[] }[]
  // A themed design's own words, by box name (LINES in site/boxes.ts): a quiz, chat bubbles, an "honest version".
  // Lists are one item per line.
  lines?: Record<string, string>
  // Optional people to reply to: their names and phone numbers, shown beside the RSVP form.
  rsvpContact?: { names: string[]; phones: string[] }
  // Both optional: events in different places give each event its own directions instead.
  city: string
  venue: string
  invite: string
  rsvpBy: string
  // The time zone function times are typed in (IANA, dates.ts ZONES); none means India time.
  zone?: string
  story: { year: string; title: string; body: string; photo?: Photo }[]
  events: SiteEvent[]
  // Which event is the wedding itself, for the hero date, save-the-date and countdown (default: the second).
  mainEvent?: number
  // symbol (Premium): the couple's own monogram or logo, in place of the design's drawn initials (the Seal design).
  photos: { hero?: Photo; venue?: Photo; rsvp?: Photo; bless?: Photo; finale?: Photo; symbol?: Photo; gallery: Photo[] }
}

// place: the event's own address, for its calendar entry (blank: the main venue).
export type WeddingEvent = { id: string; script?: string; where?: string; name: string; date: string; start: string; end: string; time: string; note: string; map?: string; place?: string; live?: string; photo: Photo }
export type Design = Omit<Look, 'demo'> &
  Omit<Content, 'events' | 'meet' | 'story' | 'photos' | 'mainEvent'> & {
    mainEvent?: string
    // own: the couple gave this photo (not the design's stand-in).
    meet?: { name: string; bio: string; photo: Photo; own?: boolean }[]
    story: { year: string; title: string; body: string; photo: Photo }[]
    events: WeddingEvent[]
    finale?: Photo
    hero: Photo
    venuePhoto: Photo
    gallery: Photo[]
    rsvpPhoto: Photo
    blessPhoto: Photo
    symbol?: Photo
    // A published Premium site (HostedSite.tsx): no ShaadiTemplate footer.
    premium?: boolean
    // The guest a Premium per-guest link was made for (?guest=), greeted by name and filled into the RSVP.
    guest?: string
  }

// A themed website's own theme music (THEMES in site/music.tsx), shaped like a track id so saved sites keep it
// (worker/src/index.ts).
export const THEME = 'track:theme'

// Photos in the gallery: free sites and Premium (the worker checks the same).
export const MAX_GALLERY = 8
export const MAX_GALLERY_PREMIUM = 24

const CORMORANT = '"Cormorant Garamond", Georgia, serif'
const PINYON = '"Pinyon Script", cursive'
const GREAT_VIBES = '"Great Vibes", cursive'

// Shehar Sketch's own ink drawings (public/site-art/shehar-sketch/), the same sketchbook as the save the date and
// the wedding invitation of that name. Licensed art, so no credit line.
const sketch = (name: string, alt: string, pos = 'center'): Photo => ({ src: `/site-art/shehar-sketch/${name}.webp`, small: `/site-art/shehar-sketch/${name}-sm.webp`, alt, pos })
const SKETCH = {
  mandap: sketch('mandap', 'An ink sketch of a bride in a red lehenga and a groom in an ivory sherwani holding hands before a marigold mandap', '50% 78%'),
  gate: sketch('gate', 'An ink sketch of an old haveli gate under an arch of pink flowers and string lights', '50% 42%'),
  doors: sketch('doors', 'An ink sketch of tall wooden doors on a quiet street, with lanterns and potted plants', '50% 70%'),
  street: sketch('street', 'An ink sketch of a city street with balconies, lanterns and a flowering branch'),
  haldi: sketch('haldi', 'An ink sketch of a brass bowl of marigolds for the haldi'),
  dholak: sketch('dholak', 'An ink sketch of a dholak and a pair of dandiya sticks'),
  mehendi: sketch('mehendi', 'An ink sketch of a mehendi cone beside a hand with a henna pattern'),
  sky: sketch('gate', 'An ink sketch of birds crossing an open sky above an old haveli gate', '50% 12%'),
  car: sketch('car', 'An ink sketch of a vintage wedding car with a flower garland on its bonnet', '35% 50%'),
}

// Peeli Gaadi's own paintings (public/site-art/peeli-gaadi/), the same miniature style as the Peeli Gaadi save the
// date and wedding invitation of that name. Licensed art, so no credit line.
const painted = (name: string, alt: string, pos = 'center'): Photo => ({ src: `/site-art/peeli-gaadi/${name}.webp`, small: `/site-art/peeli-gaadi/${name}-sm.webp`, alt, pos })
const PEELI = {
  couple: painted('hero', 'A painted miniature of a bride in a red lehenga and a groom in an ivory sherwani and pink turban holding hands beside a yellow painted taxi on a palm-lined road', '50% 62%'),
  gate: painted('gate', 'A painted miniature of a carved sandstone haveli gateway with domes and marigold garlands at the end of a palm-lined road', '50% 18%'),
  road: painted('road', 'A painted miniature of a cream sandstone road between palm trees, teal flower beds and carved borders', '50% 40%'),
  haldi: painted('haldi', 'A painted miniature of a brass bowl of marigolds and turmeric for the haldi'),
  mehendi: painted('mehendi', 'A painted miniature of a mehendi cone beside a hand with a henna pattern'),
  dholak: painted('dholak', 'A painted miniature of a dholak drum and a pair of dandiya sticks'),
  car: painted('car', 'A painted miniature of a yellow painted taxi with a marigold garland on its bonnet'),
  sky: painted('gate', 'A painted miniature of palm trees and a haveli gateway seen from above', '50% 6%'),
}

export const LOOKS: Look[] = [
  {
    id: 'rajwada',
    name: 'Rajwada Rose',
    blurb: 'Maroon doors, gold scrolls and ivory walls, for a royal Rajasthani wedding.',
    tradition: 'Royal Rajasthani wedding · Jaipur',
    tour: 'Maroon, antique gold and ivory, set in Cormorant Garamond with a Pinyon Script hand, for a royal Rajasthani wedding. The sample couple marry at the City Palace in Jaipur: the carved Mubarak Mahal fills the opening photograph, an Amer Fort courtyard sits behind the venue and RSVP, and a marigold behind the blessings. Deep maroon panels with ivory lettering carry the family scrolls and the date, and the names are written again in Devanagari.',
    layout: 'veil',
    theme: { bg: '#f8f2e9', raised: '#efe5d5', accent: '#b8862f', text: '#4a1020', soft: '#8c2a3c', display: CORMORANT, script: PINYON, panel: '#6d1426', panelText: '#fbf1e2' },
    elephants: true,
    demo: {
      couple: ['Aditi', 'Vihaan'],
      nativeNames: 'अदिति संग विहान',
      families: ['Aditi’s family', 'Vihaan’s family'],
      parents: ['Daughter of Smt. Sunita and Shri Rakesh Sharma, granddaughter of Late Shri Ramesh Chandra Sharma', 'Son of Smt. Kavita and Shri Ajay Rathore, grandson of Smt. Kamla Devi and Late Shri Mohan Singh Rathore'],
      notes: ['Complimentary valet parking at the main gate of the City Palace.', 'The baraat leaves the hotel at 6 pm. Bring your dancing shoes.', 'Jaipur nights are cool in December. A shawl for the pheras.'],
      compliments: ['Shri Mahesh Sharma and family (Chacha-Chachi)', 'Smt. Asha Gupta and family (Bua)', 'Shri Vikram Rathore and family (Mama-Mami)'],
      city: 'Jaipur',
      venue: 'City Palace, Jaipur',
      invite: 'With the blessings of Shri Ganesh and our elders, we joyfully invite you to celebrate the wedding of our children.',
      rsvpBy: '15 November',
      music: song('lamhon-1'),
      story: [
        { year: '2018', title: 'Two seats on the Shatabdi', body: 'Delhi to Jaipur, one window seat, one argument about it, and four hours of talking after.', photo: SHOTS.silhouette },
        { year: '2022', title: 'The long way round', body: 'Her in Bengaluru, him in London, and every festival spent counting down to the next visit home.', photo: SHOTS.sunsetTree },
        { year: '2026', title: 'At Amer, at dusk', body: 'He asked on the fort walls with both families hiding behind a pillar. Everyone cried.', photo: SHOTS.ring },
      ],
      events: [
        { name: 'Mehendi', date: '2027-12-09', time: '16:00', where: '4 pm, in the Sarvato Bhadra courtyard', note: 'Henna, folk singers and chai. Wear green or pink.', photo: SHOTS.henna },
        { name: 'Vivaah', date: '2027-12-10', time: '19:00', where: '7 pm baraat, pheras at the auspicious hour', note: 'The baraat, the varmala and seven pheras under the stars.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-12-11', time: '19:30', where: '7:30 pm, in the Mubarak Mahal lawns', note: 'Dinner, music and the families finally sitting down together.', photo: SHOTS.mubarakMahal },
      ],
      photos: { hero: SHOTS.mubarakMahal, venue: SHOTS.amerCourt, rsvp: SHOTS.amerCourt, bless: SHOTS.marigold, gallery: [SHOTS.twirl, SHOTS.embrace, SHOTS.marigold, SHOTS.diyaLedge] },
    },
  },
  {
    id: 'mandir',
    name: 'Mandir Utsav',
    blurb: 'Temple sandstone, peacocks and lotus ponds, with polaroids and a countdown.',
    tradition: 'Gujarati wedding · Modhera',
    tour: 'Warm temple sandstone with bronze gold and terracotta, in Cormorant Garamond with a Great Vibes script, for a Gujarati wedding. The sample is set at the Sun Temple of Modhera, which fills the opening photograph and the venue; a peacock with its tail fanned sits behind the RSVP and a pink lotus behind the blessings, and the countdown runs over the carved chhatris of Gadisar lake. The names are written again in Gujarati, and the notes show how to tell guests about buses, the afternoon sun and garba night.',
    layout: 'veil',
    theme: { bg: '#f7efe0', raised: '#efe2c8', accent: '#a8701f', text: '#4b2a12', soft: '#a3462d', display: CORMORANT, script: GREAT_VIBES },
    storyStyle: 'polaroids',
    cards: 'cusp',
    closing: 'countdown',
    demo: {
      couple: ['Krupa', 'Nirav'],
      nativeNames: 'કૃપા અને નીરવ',
      families: ['Krupa’s family', 'Nirav’s family'],
      parents: ['Daughter of Smt. Hetal and Shri Jayesh Patel', 'Son of Smt. Bhavna and Shri Ketan Shah'],
      meet: [
        { bio: 'A paediatric dentist who has never lost a game of antakshari, and the only person in her family who can make undhiyu the way her Ba did.', photo: SHOTS.twirl },
        { bio: 'A civil engineer who builds bridges by day and over-plans every holiday by night. He has a spreadsheet for this wedding too.', photo: SHOTS.embrace },
      ],
      notes: ['The pheras are in the open courtyard. Hats and sunglasses for the afternoon.', 'Buses leave Ahmedabad at 7 am and come back after dinner.', 'Garba is on the first night. Bring your chaniya choli and your stamina.'],
      city: 'Modhera',
      venue: 'Modhera, Mehsana, Gujarat',
      invite: 'Shri Ganeshay Namah. With joy in our hearts, our families invite you to bless Krupa and Nirav as they begin their life together.',
      rsvpBy: '1 December',
      story: [
        { year: '2017', title: 'Navratri, the ninth night', body: 'He stepped on her foot in the middle of a garba circle and apologised for the next nine rounds.', photo: SHOTS.bazaar },
        { year: '2020', title: 'Chai on the terrace', body: 'Lockdown in the same society in Ahmedabad: two terraces, one wall, a lot of chai passed across it.', photo: SHOTS.sunsetTree },
        { year: '2023', title: 'Two families, one table', body: 'Dinner at her Ba’s house, where his mother asked for the dhokla recipe before dessert.', photo: SHOTS.marigold },
        { year: '2026', title: 'At the stepwell', body: 'He asked on the steps of the Modhera kund at sunrise. She said yes before the sun cleared the shrine.', photo: SHOTS.ring },
      ],
      mainEvent: 2,
      events: [
        { name: 'Garba Night', date: '2028-01-07', time: '20:00', where: '8 pm, on the lawns', note: 'Dhol, dandiya and three generations in one circle.', photo: SHOTS.diyaLedge },
        { name: 'Pithi', date: '2028-01-08', time: '10:00', where: '10 am, in the courtyard', note: 'Turmeric, songs and a lot of laughter. Wear yellow.', photo: SHOTS.marigold },
        { name: 'Hast Melap', date: '2028-01-08', time: '16:30', where: '4:30 pm, in the mandap', note: 'The joining of hands and the four pheras at golden hour.', photo: SHOTS.modhera },
        { name: 'Reception', date: '2028-01-09', time: '19:30', where: '7:30 pm, in Ahmedabad', note: 'Dinner and dancing back in the city.', photo: SHOTS.lotus },
      ],
      photos: { hero: SHOTS.modhera, venue: SHOTS.modhera, rsvp: SHOTS.peacock, bless: SHOTS.lotus, finale: SHOTS.chhatriLake, gallery: [SHOTS.peacock, SHOTS.lotus, SHOTS.twirl] },
    },
  },
  {
    id: 'gulabi-bagh',
    name: 'Gulabi Bagh',
    blurb: 'Blush pink and sage, with a date the guest reveals and a timeline of every function.',
    tradition: 'Hindu wedding · New Delhi',
    tour: 'Blush pink and sage green with a rose accent, in Cormorant Garamond with a Great Vibes script, for a Hindu wedding in Delhi. The tri-fold opening has pale green flaps, each with a lotus sprig and an elephant, and the invocation in Devanagari. Pink bougainvillea fills the arch of the first photograph, and the tomb steps of Lodhi Garden hold the venue and the blessings. It is made for a family with many functions, and the notes show how to mention lawns, valet and a play corner for children.',
    layout: 'arch',
    theme: { bg: '#fbf4f1', raised: '#f4e6e1', accent: '#b0566b', text: '#3d2a2e', soft: '#6f8a6a', display: CORMORANT, script: GREAT_VIBES },
    gate: 'trifold',
    flap: '#e4f1e2',
    emblem: 'ganesha',
    elephants: true,
    storyStyle: 'carousel',
    cards: 'timeline',
    dateReveal: true,
    closing: 'garden',
    demo: {
      invocation: 'श्री गणेशाय नमः',
      couple: ['Ishita', 'Aarav'],
      nativeNames: 'इशिता संग आरव',
      families: ['The bride’s family', 'The groom’s family'],
      parents: ['Daughter of Smt. Neelam and Shri Anil Malhotra, granddaughter of Smt. Kusum and Late Shri Prem Nath Malhotra', 'Son of Smt. Ritu and Shri Sanjeev Khanna, grandson of Smt. Savitri and Shri Ramesh Khanna'],
      compliments: ['Shri Rajiv Malhotra and family', 'Smt. Pooja Kapoor and family', 'Shri Deepak Khanna and family', 'Smt. Anju Sethi and family'],
      note: 'We have waited a long time to stand in a garden full of the people we love. Come hungry, come early, and stay until the last song.',
      notes: ['The ceremonies are on the lawns; flat shoes are kinder to the grass.', 'Parking is at the hotel porch with valet from 6 pm.', 'Children are very welcome. There is a play corner by the pool.'],
      city: 'New Delhi',
      venue: 'The Lodhi, Lodhi Road, New Delhi',
      invite: 'With the blessings of our elders, the Malhotra and Khanna families invite you to celebrate with us.',
      rsvpBy: '1 January',
      music: song('kalank'),
      story: [
        { year: '2017', title: 'Saturday Debate Club', body: 'She won the argument; he asked for a rematch over coffee. Neither remembers the topic.', photo: SHOTS.silhouette },
        { year: '2020', title: 'Long Distance Lockdown', body: 'Delhi to Pune on video every night at ten, with the same cup of chai on both screens.', photo: SHOTS.sunsetTree },
        { year: '2024', title: 'Meet The Parents', body: 'His mother made rajma; her father asked for seconds. That settled it.', photo: SHOTS.embrace },
        { year: '2026', title: 'Under The Bougainvillea', body: 'He asked in her grandmother’s garden, with every aunt watching from the window.', photo: SHOTS.ring },
      ],
      mainEvent: 4,
      events: [
        { name: 'Ring Ceremony', date: '2028-02-10', time: '19:00', where: '7 pm, in the Ballroom', note: 'Rings, toasts and a family dinner.', photo: SHOTS.ring },
        { name: 'Mehendi', date: '2028-02-11', time: '12:00', where: '12 noon, by the pool', note: 'Henna, chaat and a dhol.', photo: SHOTS.henna },
        { name: 'Haldi', date: '2028-02-12', time: '10:00', where: '10 am, on the terrace', note: 'Wear yellow you can lose.', photo: SHOTS.marigold },
        { name: 'Sangeet', date: '2028-02-12', time: '19:30', where: '7:30 pm, on the lawns', note: 'Both families have been rehearsing for months.', photo: SHOTS.diyaLedge },
        { name: 'Vivaah', date: '2028-02-13', time: '18:00', where: '6 pm baraat, pheras at 9', note: 'The baraat, the varmala and the pheras under the stars.', photo: SHOTS.diyas },
      ],
      photos: { hero: SHOTS.bougainvillea, venue: SHOTS.lodhi, rsvp: SHOTS.bougainvillea, bless: SHOTS.lodhi, finale: SHOTS.lodhi, gallery: [SHOTS.twirl, SHOTS.bougainvillea] },
    },
  },
  {
    id: 'neel-kamal',
    name: 'Neel Kamal',
    blurb: 'Indigo night and lamp gold by the Ganga, with a tap-to-reveal date and a timeline.',
    tradition: 'Banarasi wedding · Varanasi',
    tour: 'Indigo night with lamp gold and a pale periwinkle, set in Marcellus with a Great Vibes script, for a Banarasi wedding by the Ganga. The page stays dark like the ghats after sunset: the evening aarti at Assi Ghat opens it, boats gathered at Dashashwamedh Ghat hold the venue and the RSVP, and diyas on a balcony ledge sit behind the blessings. Om Namah Shivaya heads the invitation, the names are written again in Devanagari, and the notes cover boats to the aarti and dressing for the ghats.',
    layout: 'veil',
    theme: { bg: '#141a33', raised: '#1d2546', accent: '#e2b04a', text: '#f2ecdf', soft: '#a9b6e0', display: '"Marcellus", Georgia, serif', script: GREAT_VIBES },
    storyStyle: 'carousel',
    cards: 'timeline',
    dateReveal: true,
    closing: 'garden',
    demo: {
      invocation: '॥ ॐ नमः शिवाय ॥',
      couple: ['Tara', 'Shaurya'],
      nativeNames: 'तारा संग शौर्य',
      families: ['Tara’s family', 'Shaurya’s family'],
      parents: ['Daughter of Smt. Archana and Shri Alok Tripathi, granddaughter of Smt. Shanti and Late Shri Kailash Tripathi', 'Son of Smt. Meenu and Shri Vineet Mishra, grandson of Smt. Kamla and Shri Gopal Mishra'],
      compliments: ['Shri Ashok Tripathi and family', 'Smt. Rekha Pandey and family', 'Shri Manoj Mishra and family'],
      note: 'Varanasi is where both our families began. We cannot think of a better place to begin ours, with all of you on the ghats.',
      notes: ['Boats to the evening aarti leave the hotel jetty at 6 pm.', 'The lanes are narrow; e-rickshaws wait at the main gate.', 'Please dress modestly for the aarti on the ghats.'],
      city: 'Varanasi',
      venue: 'BrijRama Palace, Darbhanga Ghat, Varanasi',
      invite: 'By the grace of Mahadev and with the blessings of our elders, we invite you to our wedding on the ghats of Kashi.',
      rsvpBy: '15 October',
      music: song('kalank'),
      story: [
        { year: '2016', title: 'Same Train Every Diwali', body: 'Delhi to Varanasi, the same coach, four Diwalis in a row before either of them said hello.', photo: SHOTS.silhouette },
        { year: '2019', title: 'Kachori At Dawn', body: 'Their first date was breakfast at five in the morning in a lane only he knew.', photo: SHOTS.sunsetTree },
        { year: '2023', title: 'Two Cities One Plan', body: 'Mumbai and Bengaluru, a shared calendar and a countdown to every long weekend.', photo: SHOTS.embrace },
        { year: '2026', title: 'On The Ganga', body: 'He asked on a boat at sunrise. The boatman clapped first.', photo: SHOTS.ring },
      ],
      mainEvent: 3,
      events: [
        { name: 'Tilak', date: '2027-11-19', time: '11:00', where: '11 am, in the courtyard', note: 'The bride’s family welcomes the groom.', photo: SHOTS.marigold },
        { name: 'Haldi', date: '2027-11-20', time: '10:00', where: '10 am, on the terrace', note: 'Turmeric and laughter above the river.', photo: SHOTS.rangoli },
        { name: 'Ganga Aarti', date: '2027-11-20', time: '18:00', where: '6 pm, by boat', note: 'We watch the evening aarti together from the water.', photo: SHOTS.aarti },
        { name: 'Vivaah', date: '2027-11-21', time: '19:00', where: '7 pm, on the ghat', note: 'Pheras by the river, then dinner on the terrace.', photo: SHOTS.diyas },
      ],
      photos: { hero: SHOTS.aarti, venue: SHOTS.ghatBoats, rsvp: SHOTS.ghatBoats, bless: SHOTS.diyaLedge, finale: SHOTS.ghatBoats, gallery: [SHOTS.diyaLedge, SHOTS.rangoli] },
    },
  },
  {
    id: 'kailash-vivah',
    name: 'Kailash Vivah',
    blurb: 'Maroon and gold on cream, with carved doors and a tap-to-reveal date.',
    tradition: 'Hindu wedding · Mahadev and Mata Parvati',
    tour: 'It opens on a pair of carved temple doors with a gold trident seal, and a tap swings them open onto a painted dawn behind Shiva and Parvati. The page then scrolls on warm cream in maroon and gold: a Hindi invitation card with the families named, a countdown banner, a save-the-date the guest scratches away, the bride and groom in carved frames, five ceremonies on arched cards joined by a gold line, the love story, a gallery of arches, venue cards with maps, a framed RSVP and a wishes wall. The sample is a five-day Gurugram wedding with Haldi, Mehndi, Sangeet, Vivah and Reception.',
    bespoke: 'kailash-vivah',
    cover: '/microsites/kailash-vivah/cover.webp',
    layout: 'veil',
    theme: { bg: '#fbf7f0', raised: '#f3e6cf', accent: '#7a1a30', text: '#4a1a22', soft: '#b8862b', display: '"Marcellus", Georgia, serif', script: GREAT_VIBES },
    storyStyle: 'rail',
    cards: 'timeline',
    dateReveal: true,
    closing: 'countdown',
    demo: {
      invocation: '॥ श्री गणेशाय नमः ॥',
      couple: ['Rahul', 'Priya'],
      nativeNames: 'राहुल संग प्रिया',
      families: ['The Verma family', 'The Sharma family'],
      parents: ['Son of Smt. Anita and Shri Suresh Verma', 'Daughter of Smt. Sunita and Shri Rakesh Sharma'],
      compliments: ['The Verma family', 'The Sharma family'],
      note: 'Your blessings are the only gift we need. Come celebrate with us.',
      notes: ['Valet parking is at the banquet hall porch.', 'The Haldi is outdoors; wear yellow you can lose.'],
      city: 'Gurugram',
      venue: 'Shubh Vivah Banquet Hall, MG Road, Gurugram',
      invite: 'Together with our families, we invite you to celebrate our wedding with the blessings of Mahadev and Mata Parvati.',
      rsvpBy: '15 January',
      story: [
        { year: '2019', title: 'We first met', body: 'A mutual friend’s birthday in Delhi. Rahul spilled chai on Priya’s dupatta.', photo: SHOTS.sunsetTree },
        { year: '2021', title: 'First trip together', body: 'A weekend in Manali that turned into a week.', photo: SHOTS.embrace },
        { year: '2025', title: 'The proposal', body: 'On a rooftop in Udaipur, under fairy lights, with both families watching.', photo: SHOTS.ring },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-01-27', time: '10:00', where: '10 am, Sharma residence', note: 'Turmeric and laughter.', photo: SHOTS.marigold },
        { name: 'Mehndi', date: '2027-01-28', time: '16:00', where: '4 pm, The Grand Lawns', note: 'Henna, chaat and a dhol.', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-01-29', time: '19:00', where: '7 pm, The Grand Lawns', note: 'Both families have been rehearsing.', photo: SHOTS.diyaLedge },
        { name: 'Vivah', date: '2027-01-30', time: '19:00', where: '7 pm, the banquet hall', note: 'The baraat, varmala and pheras.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-01-31', time: '20:00', where: '8 pm, the banquet hall', note: 'Dinner and dancing.', photo: SHOTS.rangoli },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [SHOTS.marigold, SHOTS.rangoli] },
    },
  },
  {
    id: 'telugu-muhurtham',
    name: 'Muhurtham by the Sea',
    blurb: 'A beach mandapam at dusk: part the jasmine curtain, rub away the turmeric.',
    tradition: 'Telugu wedding · Srirastu Subhamastu',
    tour: 'It opens on a gate of banana stems and mango leaves hung with a curtain of jasmine; a tap parts it onto a beachside pavilion at sunset with brass lamps you can tap to flare. Scrolling walks into the hall. A gold thread then draws itself through four moments of the couple’s story, a bead lighting at each. The save-the-date sits under turmeric powder that a guest rubs away to reveal the muhurtham and a countdown. A 3D dais follows, where a silk cloth is lowered, turmeric rice is showered and the mangalsutra is tied, then the functions as flip cards with dress, swatches, directions and a calendar entry, the venue and a reply form. The sample is a four-day Visakhapatnam wedding.',
    bespoke: 'telugu-muhurtham',
    cover: '/microsites/telugu-muhurtham/cover.webp',
    layout: 'veil',
    theme: { bg: '#2a0a12', raised: '#3d0f1b', accent: '#d9a441', text: '#f8eedb', soft: '#f0cd80', display: '"Cormorant Garamond", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Sravani', 'Karthik'],
      nativeNames: 'శ్రావణి · కార్తీక్',
      invocation: 'మాంగల్యం తంతునానేన మమ జీవన హేతునా కంఠే బధ్నామి సుభగే త్వం జీవ శరదాం శతమ్',
      families: ['The Reddy family', 'The Varma family'],
      parents: ['Daughter of Sri Venkata Ramana Reddy & Smt. Padmavathi Reddy, Seethammadhara, Visakhapatnam', 'Son of Sri Surya Narayana Varma & Smt. Annapurna Varma, Kakinada, Andhra Pradesh'],
      note: 'By this sacred thread, on which my life depends, I tie you to me. May you live a hundred autumns, and may we see them all together.',
      notes: [],
      music: song('lamhon-2'),
      city: 'Visakhapatnam',
      venue: 'Samudra Mahal Heritage Gardens, Beach Road, Visakhapatnam',
      stay: 'A garden of old banyans and coconut palms on the shore. The mandapam faces the sea, so the muhurtham is held to the sound of the waves. Parking is at the north gate, and a shuttle runs from the hotels on Beach Road.',
      invite: 'Sravani and Karthik, with the blessings of their families, invite you to witness their muhurtham by the sea.',
      rsvpBy: '25 January 2027',
      story: [
        { year: '2018', title: 'The same tuition class', body: 'One borrowed set of chemistry notes, returned a week late with a note in the margin.' },
        { year: '2022', title: 'Sunrise at RK Beach', body: 'A walk that was meant to be twenty minutes. They watched the sun come all the way up.' },
        { year: '2025', title: 'Two families, one table', body: 'Pesarattu, upma and long talks in Seethammadhara. By the second filter coffee, it was settled.' },
        { year: '2027', title: 'The Muhurtham', body: 'Now the thread is ready for its three knots, and we would love you to be there.' },
      ],
      mainEvent: 2,
      events: [
        { name: 'Pellikuthuru & Pellikoduku', script: 'పెళ్ళికూతురు · పెళ్ళికొడుకు', date: '2027-02-10', time: '10:00', where: 'Samudra Mahal Heritage Gardens, Beach Road, Visakhapatnam', note: '', photo: SHOTS.marigold },
        { name: 'Sangeet', script: 'సంగీత్', date: '2027-02-11', time: '19:00', where: 'Samudra Mahal Heritage Gardens, Beach Road, Visakhapatnam', note: '', photo: SHOTS.diyaLedge },
        { name: 'Muhurtham', script: 'ముహూర్తం', date: '2027-02-12', time: '22:14', where: 'Samudra Mahal Heritage Gardens, Beach Road, Visakhapatnam', note: '', photo: SHOTS.diyas },
        { name: 'Reception', script: 'రిసెప్షన్', date: '2027-02-13', time: '19:30', where: 'Samudra Mahal Heritage Gardens, Beach Road, Visakhapatnam', note: '', photo: SHOTS.rangoli },
      ],
      dress: [
        { event: 'Pellikuthuru & Pellikoduku', look: 'Soft yellows and greens. The turmeric will find you anyway.', colors: ['#f2c94c', '#7aa04a', '#f6e8b0'] },
        { event: 'Sangeet', look: 'Festive. Silk, sequins and shoes you can dance in.', colors: ['#c8281e', '#e0a030', '#1f6a6a'] },
        { event: 'Muhurtham', look: 'Traditional. Pattu sarees, and panche with an angavastram or a silk kurta.', colors: ['#7a1630', '#d9a441', '#f4ead2'] },
        { event: 'Reception', look: 'Formal evening. Jewel tones: emerald, sapphire, ruby.', colors: ['#0f5c45', '#1f3f8a', '#8c1f33'] },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'nikah-noor',
    name: 'Noor Nikah',
    blurb: 'A night of brass lanterns: open the doors, light one, scratch the date.',
    tradition: 'Muslim wedding · Nikah',
    tour: 'It opens on a pair of carved doors; one tap swings them open onto a night sky of brass lanterns, each of which chimes and glows when tapped. Below sit an ayah from Surah ar-Rum and the two families. A gold thread then draws itself through four knots of the couple’s story as you scroll. The save-the-date sits under gold foil that a guest scratches away to reveal the date, its Hijri equivalent and a countdown. The gatherings follow as flip cards with dress, swatches, directions and a calendar entry, then the venue and a reply form, and a closing dua. The sample is a three-day Hyderabad wedding: Mehndi, Nikah and Walima.',
    bespoke: 'nikah-noor',
    cover: '/microsites/nikah-noor/cover.webp',
    layout: 'veil',
    theme: { bg: '#0b2a20', raised: '#123a2c', accent: '#c8a25a', text: '#f4ecdc', soft: '#e8cf91', display: '"Bodoni Moda", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Inaya', 'Rayan'],
      nativeNames: 'عنایہ · ریان',
      invocation: 'بَارَكَ ٱللَّٰهُ لَكُمَا وَبَارَكَ عَلَيْكُمَا وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ',
      families: ['The Siddiqui family', 'The Qureshi family'],
      parents: ['Daughter of Mr. Tariq Siddiqui & Mrs. Rubina Siddiqui, Banjara Hills, Hyderabad', 'Son of Mr. Imran Qureshi & Mrs. Saba Qureshi, Tolichowki, Hyderabad'],
      note: 'May Allah bless you both, shower His blessings upon you, and join you together in goodness.',
      notes: [],
      music: song('lamhon-1'),
      city: 'Hyderabad',
      venue: 'Masjid-e-Noor, Tolichowki, Hyderabad',
      stay: 'The Nikah is held in the masjid after Asr. Parking is on the lane behind the masjid, and ladies have their own entrance and seating.',
      invite: 'Inaya and Rayan, with the blessings of their families, invite you to witness their Nikah.',
      rsvpBy: '1 April 2027',
      story: [
        { year: '2019', title: 'The same book', body: 'Two requests for one library copy at Osmania University. They agreed to share it, one chapter each.' },
        { year: '2022', title: 'Chai at the Qureshis', body: 'The families met over Irani chai and found they had been neighbours in Tolichowki twenty years before.' },
        { year: '2025', title: 'Istikhara', body: 'Both families prayed on it, and both woke to the same calm. The answer was yes.' },
        { year: '2027', title: 'The Nikah', body: 'Now the thread is tied, and we would love you to witness it.' },
      ],
      mainEvent: 1,
      events: [
        { name: 'Mehndi', script: 'مہندی', date: '2027-04-15', time: '19:00', where: 'Siddiqui residence lawn, Road No. 12, Banjara Hills, Hyderabad', note: '', photo: SHOTS.marigold },
        { name: 'Nikah', script: 'نکاح', date: '2027-04-16', time: '17:00', where: 'Masjid-e-Noor, Tolichowki, Hyderabad', note: '', photo: SHOTS.diyas },
        { name: 'Walima', script: 'ولیمہ', date: '2027-04-18', time: '20:00', where: 'The Pearl Pavilion, Jubilee Hills, Hyderabad', note: '', photo: SHOTS.rangoli },
      ],
      dress: [
        { event: 'Mehndi', look: 'Greens and marigold. Flowers in the hair are welcome.', colors: ['#2f6b3f', '#e0a030', '#f2d27a'] },
        { event: 'Nikah', look: 'White, ivory or pastel. Ladies, please bring a dupatta or scarf.', colors: ['#f6f1e6', '#e9dcc4', '#cfd9cf'] },
        { event: 'Walima', look: 'Formal. Jewel tones: emerald, sapphire, ruby.', colors: ['#0f5c45', '#1f3f8a', '#8c1f33'] },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'mandap-vivah',
    name: 'Ghat Mandap',
    blurb: 'A marigold mandap by the Ganga: light the diya and walk the seven steps.',
    tradition: 'Hindu wedding · Saptapadi',
    tour: 'It opens on a dark ghat where a guest lights a diya with a tap, and the flame carries them into a 3D marigold mandap around the sacred fire; tapping showers petals. Scrolling walks the seven steps of the saptapadi, each with its Sanskrit vow and meaning. A Ganesha shloka and the two families follow, then a mehndi puzzle where the groom’s name is hidden in a henna design (with a clue and a Show me button), and a card of haldi to rub away to reveal the date, the shubh muhurat and a countdown. The ceremonies sit under tabs that recolour the whole page, each with dress, swatches, directions and a calendar entry, then the venue and a reply form. The sample is a four-day Rishikesh wedding: Haldi, Mehndi & Sangeet, Baraat & Pheras and Reception.',
    bespoke: 'mandap-vivah',
    cover: '/microsites/mandap-vivah/cover.webp',
    layout: 'veil',
    theme: { bg: '#12071f', raised: '#3a1030', accent: '#f2a23a', text: '#fbf3e4', soft: '#f5c518', display: '"DM Serif Display", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Ananya', 'Arjun'],
      nativeNames: 'अनन्या · अर्जुन',
      invocation: 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ । निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥',
      families: ['The Sharma family', 'The Mehta family'],
      parents: ['Daughter of Shri Rajesh Sharma & Smt. Meera Sharma, Dehradun', 'Son of Shri Vikram Mehta & Smt. Sunita Mehta, New Delhi'],
      note: 'O Ganesha of the curved trunk and mighty form, bright as a thousand suns: clear every obstacle from our path, in all we begin, always.',
      notes: [],
      music: song('kalank'),
      city: 'Rishikesh',
      venue: 'Saffron Ghat Retreat, Tapovan, Rishikesh, Uttarakhand',
      stay: 'A riverside retreat above the Ganga. The ghat mandap faces the water, so the pheras are held to the sound of the current. Parking is at the main gate, and a shuttle runs from Laxman Jhula.',
      invite: 'Ananya and Arjun, with the blessings of their families, invite you to celebrate their wedding by the Ganga in Rishikesh.',
      rsvpBy: '31 October 2027',
      story: [],
      mainEvent: 2,
      events: [
        { name: 'Haldi', script: 'हल्दी', date: '2027-11-24', time: '10:00', where: 'Saffron Ghat Retreat, Tapovan, Rishikesh, Uttarakhand', note: 'Turmeric, marigold and a lot of laughter. Expect to get yellow.', photo: SHOTS.marigold },
        { name: 'Mehndi & Sangeet', script: 'मेहंदी · संगीत', date: '2027-11-25', time: '16:00', where: 'Saffron Ghat Retreat, Tapovan, Rishikesh, Uttarakhand', note: 'Henna in the afternoon, then the families face off on the dance floor.', photo: SHOTS.rangoli },
        { name: 'Baraat & Pheras', script: 'बारात · फेरे', date: '2027-11-26', time: '20:41', where: 'Saffron Ghat Retreat, Tapovan, Rishikesh, Uttarakhand', note: 'The baraat arrives with the dhol; the pheras begin at the muhurat, beside the river.', photo: SHOTS.diyas },
        { name: 'Reception', script: 'रिसेप्शन', date: '2027-11-27', time: '19:30', where: 'Saffron Ghat Retreat, Tapovan, Rishikesh, Uttarakhand', note: 'An evening to meet the newlyweds, and to eat very well.', photo: SHOTS.diyaLedge },
      ],
      dress: [
        { event: 'Haldi', look: 'Yellow and white, clothes you don’t mind staining.', colors: ['#f5c518', '#fff3c4', '#ffffff'] },
        { event: 'Mehndi & Sangeet', look: 'Greens and pinks. Lehenga, sharara, kurta: whatever you can dance in.', colors: ['#1f7a5a', '#e2407a', '#ffb3c8'] },
        { event: 'Baraat & Pheras', look: 'Traditional. Reds, golds and every shade of festive.', colors: ['#c0262d', '#d9a441', '#8e1b1b'] },
        { event: 'Reception', look: 'Evening formal. Jewel tones or classic black.', colors: ['#1d2a6b', '#5b1640', '#111111'] },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'goan-chapel',
    name: 'Chapel by the Sea',
    blurb: 'A hillside chapel in Goa: ring the bell, then dance by the sea.',
    tradition: 'Goan Catholic wedding · Nuptial Mass',
    tour: 'It opens on the chapel doors and a bell in the tower; one tap opens them. Scrolling walks down the nave under a rose window to the altar, where the family names and a verse appear, and the guest can tap three candles to light the unity candle. A verse on love and the couple\'s two families follow. The date sits under a wooden beam with a bell rope: a tap or a pull rings the bell and reveals the date and a countdown. The ceremonies (Roce, Nuptial Mass, Reception) are flip cards with dress, swatches, directions and a calendar entry. A pinned seaside garden at sunset follows, where a tap throws rose petals, then the venue and a reply form. The sample is a Saligao and Candolim wedding in Goa.',
    bespoke: 'goan-chapel',
    cover: '/microsites/goan-chapel/cover.webp',
    layout: 'veil',
    theme: { bg: '#070b1b', raised: '#16224a', accent: '#c5a45e', text: '#f7f1e5', soft: '#ead59b', display: '"Cormorant Garamond", Georgia, serif', script: '"Pinyon Script", cursive' },
    demo: {
      couple: ['Alisha', 'Nikhil'],
      nativeNames: '',
      invocation: 'The Lord bless you and keep you. The Lord make his face to shine upon you.',
      families: ['The D\'Souza family', 'The Fernandes family'],
      parents: ['Daughter of Mr. Lawrence D\'Souza & Mrs. Maria D\'Souza, Saligao, Goa', 'Son of Mr. Anthony Fernandes & Mrs. Rosario Fernandes, Margao, Goa'],
      note: 'We are grateful for your prayers, and for every one of you who will share this day with us.',
      notes: [],
      music: song('kalank'),
      city: 'Goa',
      venue: 'Chapel of Our Lady of the Hill, Saligao hillside, Goa',
      stay: 'The chapel stands on the hillside above Saligao village. Parking is at the foot of the hill, and the walk up is a gentle one. After the Mass, a shuttle runs to the reception at Palmeira Sea Garden.',
      invite: 'Alisha and Nikhil, with the blessings of God and their families, invite you to their Nuptial Mass.',
      rsvpBy: '10 December 2026',
      story: [],
      mainEvent: 1,
      events: [
        { name: 'Roce', script: '', date: '2027-01-08', time: '16:00', where: 'D\'Souza family home, Saligao, Goa', note: 'The coconut-milk blessing', photo: SHOTS.marigold },
        { name: 'Nuptial Mass', script: '', date: '2027-01-09', time: '16:00', where: 'Chapel of Our Lady of the Hill, Saligao hillside, Goa', note: 'Chapel of Our Lady of the Hill', photo: SHOTS.diyas },
        { name: 'Reception', script: '', date: '2027-01-09', time: '19:00', where: 'Palmeira Sea Garden, Candolim, Goa', note: 'Dinner, music and the first dance', photo: SHOTS.diyaLedge },
      ],
      dress: [
        { event: 'Roce', look: 'Bright and comfortable. Wear something you do not mind getting wet.', colors: ['#f2d27a', '#e07a5f', '#8fb996'] },
        { event: 'Nuptial Mass', look: 'Formal, in soft pastels. Please leave white for the bride, and cover shoulders inside the chapel.', colors: ['#c9d6e8', '#e8c9c9', '#c9dccb'] },
        { event: 'Reception', look: 'Festive formal. The dance floor is timber and sand, so choose your shoes kindly.', colors: ['#1f3a5f', '#b5545f', '#e2b660'] },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'anand-karaj',
    name: 'Anand Karaj',
    blurb: 'A morning courtyard in Amritsar: join the rings and read the four Laavan.',
    tradition: 'Sikh wedding · Anand Karaj',
    tour: 'It opens on a white marble courtyard at dawn with a reflecting pool; one tap brings up the morning and the water ripples when touched. A phulkari scarf follows, held between two brass rings that a tap glides together. Scrolling walks round a canopy through the four Laavan, each with a short plain-language line. The save-the-date sits under embroidered foil that a guest taps or scratches away to reveal the date and a countdown. A pot of lamps for the Jaggo can be carried and made to flare, then the functions are flip cards with dress, swatches, directions and a calendar entry, the venue and a reply form. The sample is a four-day Amritsar wedding.',
    bespoke: 'anand-karaj',
    cover: '/microsites/anand-karaj/cover.webp',
    layout: 'veil',
    theme: { bg: '#070c1d', raised: '#15224a', accent: '#d9a64c', text: '#f8f1e4', soft: '#f1cf8a', display: '"Cormorant Garamond", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Simran', 'Jasraj'],
      nativeNames: 'Simran Kaur Gill · Jasraj Singh Sandhu',
      invocation: 'With the blessings of Waheguru',
      families: ['The Gill family', 'The Sandhu family'],
      parents: ['Daughter of S. Harpreet Singh Gill & Sardarni Manpreet Kaur Gill, Lawrence Road, Amritsar', 'Son of S. Gurmeet Singh Sandhu & Sardarni Rupinder Kaur Sandhu, Model Town, Amritsar'],
      note: 'May your days together be filled with warmth, laughter and the company of those who love you.',
      notes: ['Parking is available beside the gurdwara.'],
      music: song('uchiyaan'),
      city: 'Amritsar',
      venue: 'Gurdwara Nanak Niwas Sahib, Majitha Road, Amritsar',
      stay: 'Please cover your head and leave shoes at the entrance. Langar follows the Anand Karaj.',
      invite: 'Simran and Jasraj request the honour of your presence as they begin their life together, with the Anand Karaj at the gurdwara, and with song, colour and langar around it.',
      rsvpBy: '15 February 2027',
      story: [],
      mainEvent: 2,
      events: [
        { name: 'Chunni Ceremony', script: '', date: '2027-03-04', time: '11:00', where: 'Gill Residence, Lawrence Road, Amritsar', note: '', photo: SHOTS.marigold },
        { name: 'Maiyan & Jaggo', script: '', date: '2027-03-05', time: '19:30', where: 'Sandhu Residence, Model Town, Amritsar', note: '', photo: SHOTS.diyaLedge },
        { name: 'Anand Karaj', script: '', date: '2027-03-06', time: '10:30', where: 'Gurdwara Nanak Niwas Sahib, Majitha Road, Amritsar', note: '', photo: SHOTS.diyas },
        { name: 'Reception', script: '', date: '2027-03-06', time: '19:30', where: 'Haveli Rang Mahal, Ranjit Avenue, Amritsar', note: '', photo: SHOTS.rangoli },
      ],
      dress: [
        { event: 'Chunni Ceremony', look: 'Soft pastels and bright dupattas. Come hungry, there is a long lunch.', colors: ['#f2c9d3', '#f6e3a8', '#cfe3d4'] },
        { event: 'Maiyan & Jaggo', look: 'Yellow and marigold. Comfortable shoes, there will be dancing in the lane.', colors: ['#f2b705', '#e8871e', '#f8e08a'] },
        { event: 'Anand Karaj', look: 'Modest, soft colours. Please cover your head and leave shoes at the entrance. Langar follows.', colors: ['#f6f1e6', '#c9d8f0', '#e9b97a'] },
        { event: 'Reception', look: 'Formal. Jewel tones and gold.', colors: ['#0f3d8a', '#8c1f33', '#d9a64c'] },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'shubho-biye',
    name: 'Rajbari Biye',
    blurb: 'A Kolkata rajbari courtyard: step in, scratch the date, follow the rites.',
    tradition: 'Bengali wedding · Shubho Biye',
    tour: 'It opens on two betel leaves (Shubho Drishti) that a tap parts onto a rajbari courtyard lit by brass lamps, where tapping a lantern chimes and tapping anywhere showers tuberose petals. Scrolling draws an alpona in rice paste on the red-oxide floor while the four rites (Shubho Drishti, Mala Badal, Saat Paak, Sindoor Daan) light up in turn, then the garlands change hands. At the end a conch sits ready: blowing the shankha sounds the lagna, reveals the date and starts a countdown. The couple and their parents follow, then the functions as flip cards with the rites, dress, swatches, directions and a calendar entry, the venue and a reply form. The sample is a four-day North Kolkata wedding (Aiburobhat, Gaye Holud, Shubho Biye, Bou Bhaat).',
    bespoke: 'shubho-biye',
    cover: '/microsites/shubho-biye/cover.webp',
    layout: 'veil',
    theme: { bg: '#14040a', raised: '#3b120e', accent: '#c9993f', text: '#f7f0e1', soft: '#ecd08e', display: '"Cormorant Garamond", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Ritika', 'Anirban'],
      nativeNames: 'ঋতিকা · অনির্বাণ',
      invocation: 'শুভ হোক এই যাত্রা',
      families: ['the Banerjee family', 'the Sen family'],
      parents: ['Daughter of Mr. Subir Banerjee & Mrs. Mahua Banerjee, Shyambazar, North Kolkata', 'Son of Dr. Partha Sen & Mrs. Sumita Sen, Bagbazar, North Kolkata'],
      note: 'May the road they walk together be gentle, and may your blessings light it.',
      notes: [],
      music: song('lamhon-2'),
      city: 'Kolkata',
      venue: 'Sen Rajbari, Thakur Dalan, Bagbazar, North Kolkata',
      stay: 'A nineteenth-century rajbari with a pillared thakur-dalan and a red-oxide courtyard. Parking is on Bagbazar Street, and a car runs from the Shyambazar five-point crossing.',
      invite: 'With the blessings of both our families, we ask for your presence and your blessings at our wedding.',
      rsvpBy: '5 January 2027',
      story: [],
      mainEvent: 2,
      events: [
        { name: 'Aiburobhat', script: 'আইবুড়ো ভাত', date: '2027-01-20', time: '13:00', where: 'Banerjee residence, Shyambazar, North Kolkata', note: 'The bride’s last meal as a daughter of the house: shukto, fish, payesh.', photo: SHOTS.marigold },
        { name: 'Gaye Holud', script: 'গায়ে হলুদ', date: '2027-01-21', time: '11:00', where: 'Banerjee residence terrace, Shyambazar, North Kolkata', note: 'Turmeric from the groom’s side, tattwa of a great whole fish, and a great deal of laughter.', photo: SHOTS.diyaLedge },
        { name: 'Shubho Biye', script: 'শুভ বিবাহ', date: '2027-01-22', time: '21:05', where: 'Sen Rajbari, Thakur Dalan, Bagbazar, North Kolkata', note: '', photo: SHOTS.diyas },
        { name: 'Bou Bhaat', script: 'বউ ভাত', date: '2027-01-23', time: '20:00', where: 'Sen Rajbari courtyard, Bagbazar, North Kolkata', note: 'The groom’s family welcomes the new bride to the table with dinner for all.', photo: SHOTS.rangoli },
      ],
      dress: [
        { event: 'Aiburobhat', look: 'Soft cotton. Red-bordered white, or anything that smells of home.', colors: ['#f7f0e1', '#c8281e', '#e8c15a'] },
        { event: 'Gaye Holud', look: 'Yellows and marigold. Something you do not mind turmeric on.', colors: ['#f2c21a', '#f08a1c', '#fff2c4'] },
        { event: 'Shubho Biye', look: 'Silk or tussar. Red, maroon and gold for ladies, dhoti-panjabi for gentlemen.', colors: ['#9a1620', '#d9a441', '#f7f0e1'] },
        { event: 'Bou Bhaat', look: 'Festive and formal. Jewel tones, zari, and a little sparkle.', colors: ['#0f5c52', '#6a1b5a', '#d9a441'] },
      ],
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'lagna-marathi',
    name: 'Wada Lagna',
    blurb: 'A Pune wada at dawn: lower the antarpat, shower akshata and tie the mundavalya.',
    tradition: 'Marathi wedding · Lagna',
    tour: 'It opens in the sunlit courtyard of an old Pune wada, where a turmeric-yellow antarpat painted with a swastik and the Ganesh invocation hangs between the guest and the couple; one tap lowers it, and each further tap lights one of four brass samai lamps. A welcome in English and Marathi and the two families follow, then the Lagna mandap at golden hour, with marigold-wrapped posts, a brass kalash, a rangoli and seven heaps of rice. Scrolling walks the rituals (Ganpati Pujan, Mangalashtak, Saptapadi, Ashirwad), and a tap showers akshata. Next, two strings of pearls hang from a brass rod, and a tap ties the mundavalya. The date sits under a paithani silk with peacocks that a guest taps away to reveal the muhurat, the Shaka calendar date and a countdown. The gatherings follow as flip cards with dress, swatches, directions and a calendar entry, then the venue, the reply buttons and a closing blessing. The sample is a three-day Pune wedding: Sakharpuda and Kelvan, Haldi, Lagna and Reception.',
    bespoke: 'lagna-marathi',
    cover: '/microsites/lagna-marathi/cover.webp',
    layout: 'veil',
    theme: { bg: '#17060f', raised: '#3d1230', accent: '#d4a23a', text: '#fbf3e2', soft: '#f2cf80', display: '"Cormorant Garamond", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Mrunmayee', 'Omkar'],
      nativeNames: 'मृण्मयी · ओंकार',
      invocation: '॥ श्री गणेशाय नमः ॥',
      families: ['The Joshi family', 'The Patwardhan family'],
      parents: ['Daughter of Shri. Vivek Joshi & Smt. Anagha Joshi, Sadashiv Peth, Pune', 'Son of Shri. Ajit Patwardhan & Smt. Meghana Patwardhan, Prabhadevi, Mumbai'],
      note: 'May your days together be filled with warmth, laughter and the company of those who love you.',
      notes: [],
      music: 'track:yaman',
      city: 'Pune',
      venue: 'Vaishnavi Wada, Narayan Peth, Pune',
      stay: 'The Lagna is in the courtyard of an old wada in the peths. Lanes are narrow, so please park at Shaniwar Wada and walk five minutes, or take a rickshaw to the door.',
      invite: 'Mrunmayee and Omkar request the honour of your presence as they begin their life together, with the Lagna in an old Pune wada, and with haldi, music and a feast around it.',
      rsvpBy: '5 April 2027',
      story: [
        { year: 'गणपती पूजन', title: 'Ganpati Pujan', body: 'We begin with a supari on rice, a bow to Ganesha who clears the way.' },
        { year: 'मंगलाष्टक', title: 'Mangalashtak', body: 'Eight blessings are sung and every guest showers akshata. Tap to join in.' },
        { year: 'सप्तपदी', title: 'Saptapadi', body: 'Seven steps beside seven heaps of rice, seven promises to keep.' },
        { year: 'आशीर्वाद', title: 'Ashirwad', body: 'The elders bless the couple and the whole house says Shubh Mangal.' },
      ],
      mainEvent: 2,
      events: [
        { name: 'Sakharpuda & Kelvan', script: 'साखरपुडा', date: '2027-04-23', time: '11:00', where: 'Joshi Residence, Sadashiv Peth, Pune', note: '', photo: SHOTS.marigold },
        { name: 'Haldi', script: 'हळद', date: '2027-04-24', time: '10:00', where: 'Vaishnavi Wada, Narayan Peth, Pune', note: '', photo: SHOTS.rangoli },
        { name: 'Lagna', script: 'लग्न', date: '2027-04-25', time: '12:18', where: 'Vaishnavi Wada, Narayan Peth, Pune', note: '', photo: SHOTS.diyas },
        { name: 'Reception', script: 'स्वागत समारंभ', date: '2027-04-25', time: '19:30', where: 'Gokhale Lawns, Kothrud, Pune', note: '', photo: SHOTS.marigold },
      ],
      dress: [
        { event: 'Sakharpuda & Kelvan', look: 'Soft pastels with a traditional touch. Come hungry, the kelvan lunch is long.', colors: ['#f2c9d3', '#f6e3a8', '#cfe3d4'] },
        { event: 'Haldi', look: 'Yellow or white cotton that you do not mind staining. Turmeric finds everyone.', colors: ['#f2b705', '#f8e08a', '#fbf3e2'] },
        { event: 'Lagna', look: 'Traditional. Paithani or nauvari for ladies, kurta and pheta for gents. Shoes off at the entrance.', colors: ['#8c1a5a', '#0f6b63', '#e8a21a'] },
        { event: 'Reception', look: 'Festive evening wear. Jewel tones and gold.', colors: ['#0f3d8a', '#8c1f33', '#d4a23a'] },
      ],
      lines: { blessingMr: 'शुभ मंगल सावधान', welcomeMr: 'सप्रेम निमंत्रण', inviteMr: 'आपल्या उपस्थितीने आम्हाला आनंद होईल.', dateNote: 'Followed by the wedding lunch', closingMr: 'शुभं भवतु' },
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'padharo-rajwada',
    name: 'Padharo Rajwada',
    blurb: 'A lake palace: open the haveli doors, float a diya, throw cowries to each function.',
    tradition: 'Rajasthani wedding · Udaipur',
    tour: 'It opens on a carved sandstone haveli doorway hung with marigold torans and guarded by wooden elephants; one tap swings the studded doors open. Scrolling then glides across Lake Pichola at dusk toward a lit palace, and a tap on the water floats a diya for the couple. The two families follow on a bandhani ground, then a mirror-work cloth that lifts with a tap to reveal the date, its Shaka Samvat date and a countdown. A 3D chaupar board comes next: each tap throws six cowries and a brass token hops to the next celebration, opening its card. The celebrations also sit behind carved jharokha windows whose shutters open on a tap, with calendar and map buttons, followed by the venue. A 3D safa turban re-ties itself in each dress-code colour, and a kathputli puppet dances and shares news on each tap. Then come the reply buttons and a closing line over desert dunes with camels. The sample is a four-day Udaipur wedding: Ganesh Puja, Mehendi, Sangeet, Baraat and Pheras.',
    bespoke: 'padharo-rajwada',
    cover: '/microsites/padharo-rajwada/cover.webp',
    layout: 'veil',
    theme: { bg: '#1b0a10', raised: '#43101c', accent: '#d9a441', text: '#fbeed5', soft: '#f2b632', display: '"Rozha One", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Meera', 'Vikram'],
      nativeNames: 'मीरा · विक्रम',
      invocation: '॥ श्री गणेशाय नमः ॥',
      families: ['The Chundawat family', 'The Rathore family'],
      parents: ['Daughter of Thakur Rajendra Singh & Rani Sa Padmini Kanwar, Udaipur', 'Son of Shri Bhanwar Singh & Smt. Kamla Devi Rathore, Jodhpur'],
      note: 'Come to our land. The lamps are lit, the doors are open, and there is a seat with your name on it.',
      notes: [],
      music: song('lamhon-1'),
      city: 'Udaipur',
      venue: 'Suraj Vilas Haveli, Lake Pichola, Udaipur, Rajasthan 313001',
      stay: 'Rooms for every guest are held at the haveli. A boat leaves Gangaur Ghat for the palace every half hour from noon.',
      invite: 'Meera and Vikram, with the blessings of their elders, invite you to their wedding by the lake.',
      rsvpBy: '15 January 2027',
      story: [],
      mainEvent: 4,
      events: [
        { name: 'Ganesh Puja', script: 'गणेश पूजा', date: '2027-02-10', time: '10:00', where: 'The haveli courtyard', note: 'We begin by inviting Ganpati and the family deities.', photo: SHOTS.diyas },
        { name: 'Mehendi', script: 'मेहंदी', date: '2027-02-10', time: '16:00', where: 'The lakeside terrace', note: 'Henna, chai and gossip, with Meera’s name hidden in every hand.', photo: SHOTS.marigold },
        { name: 'Sangeet', script: 'संगीत', date: '2027-02-11', time: '19:30', where: 'The Durbar Hall', note: 'Folk songs, ghoomar and a very competitive dance-off.', photo: SHOTS.rangoli },
        { name: 'Baraat', script: 'बारात', date: '2027-02-12', time: '17:30', where: 'Gangaur Ghat to the haveli', note: 'Vikram arrives on a ghodi, in a safa, with the dhol and a lot of dancing.', photo: SHOTS.marigold },
        { name: 'Pheras', script: 'फेरे', date: '2027-02-12', time: '20:11', where: 'The lake mandap', note: 'Seven rounds around the sacred fire, as the palace lights reflect on the water.', photo: SHOTS.diyas },
      ],
      dress: [
        { event: 'Kesariya', look: 'Saffron, the colour of courage. Gents in a safa and sherwani; ladies in any warm lehenga or poshak.', colors: ['#f08a24'] },
        { event: 'Gulabi', look: 'The pink of Jaipur. Perfect for the mehendi and the sangeet.', colors: ['#d6336c'] },
        { event: 'Mor pankh', look: 'Peacock blue-green, a lake-city favourite. Lovely beside the water.', colors: ['#0f7a80'] },
        { event: 'Maroon', look: 'Deep maroon for the pheras. Add gold and let it glow in the lamplight.', colors: ['#8e1b2e'] },
        { event: 'Sarson', look: 'Mustard yellow, the colour of the fields. Bright for the haldi hour and the baraat.', colors: ['#e8b020'] },
      ],
      lines: {
        welcome: 'पधारो म्हारे देश',
        gateLine: 'Padharo mhare des. Come, the doors are open for you.',
        lake: 'Come, be our guests, in the city of lakes.\nFour days. One palace.\nAs the sun goes down on Pichola, a thousand lamps come on.',
        puppet: 'Ram Ram sa! Padharo mhare des.\nMeera and Vikram met at a wedding. Now it is their own!\nThe baraat leaves at 5:30 sharp. Vikram is on the ghodi.\nThe pheras are at 8:11 PM. Do not be late, the muhurat will not wait.\nEat well. The dal baati churma has been simmering since morning.\nLight a diya for them on the lake. Go on, scroll up!',
      },
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'sagai-ring',
    name: 'Sagai Ring',
    blurb: 'A velvet ring box on a Mumbai rooftop: open it, toast, read the news as a text.',
    tradition: 'Engagement · Sagai',
    tour: "It opens on a crimson velvet ring box on a rosewood table at night. One tap lifts the lid on a diamond ring, and tapping the ring spins it and makes it sparkle. An Honest version chip at the top flips the page's wording between polite and teasing. The two families follow. Scrolling then dollies onto a rooftop terrace under string lights, through the chapters of the couple's story, and tapping the champagne glasses makes a toast while tapping the lights makes them twinkle. Next is a phone: tapping it opens a lock-screen notification, then a chat that arrives one bubble per tap, with the date, the venue, a voice note, a photo of the ring and a sticker, ending in reply buttons. The date sits under gold foil that a tap reveals with a countdown. The ring ceremony and dinner are flip cards with dress, swatches, directions and a calendar entry, then come getting-there details, a dress code with colour swatches, the reply buttons and a closing note. The sample is a Mumbai terrace engagement.",
    bespoke: 'sagai-ring',
    cover: '/microsites/sagai-ring/cover.webp',
    layout: 'veil',
    theme: { bg: '#0a0e1c', raised: '#131a33', accent: '#d9b46c', text: '#f7f0e4', soft: '#f0d79b', display: CORMORANT, script: GREAT_VIBES },
    demo: {
      couple: ['Ananya', 'Kabir'],
      families: ['The Rao family', 'The Malhotra family'],
      parents: ['Daughter of Mr. Suresh Rao & Mrs. Lakshmi Rao, Pali Hill, Mumbai', 'Son of Mr. Arjun Malhotra & Mrs. Neha Malhotra, Juhu, Mumbai'],
      note: 'Thank you for being part of the story that brought us here. We cannot wait to toast with you.',
      notes: [],
      music: song('lamhon-2'),
      city: 'Mumbai',
      venue: 'The Oleander Terrace, Pali Hill, Bandra West, Mumbai',
      stay: 'A rooftop in Pali Hill. Take the lift to the top floor; valet parking is at the gate.',
      invite: 'Ananya and Kabir would love for you to be there as they exchange rings, under string lights, with the people who matter most to them.',
      rsvpBy: '1 February 2027',
      story: [
        { year: '2023', title: 'A borrowed umbrella', body: 'A monsoon evening in Bandra, one umbrella between two strangers, and a very slow walk to the station.' },
        { year: '2023 to 2026', title: 'Too many dinners', body: 'Three years of terrace dinners, bad jokes and the same corner table, which the waiters now keep free.' },
        { year: '2026', title: 'The question', body: 'Under these very lights, Kabir asked. Ananya said yes before he could finish. Come and see the ring.' },
      ],
      mainEvent: 0,
      events: [
        { name: 'Ring ceremony', date: '2027-02-20', time: '19:00', where: 'The Oleander Terrace, Pali Hill, Bandra West, Mumbai', note: 'The ring goes on, the lights glow, the glasses clink.', photo: SHOTS.diyas },
        { name: 'Dinner', date: '2027-02-20', time: '20:30', where: 'The Oleander Terrace, Pali Hill, Bandra West, Mumbai', note: 'Dinner first, then the dance floor.', photo: SHOTS.marigold },
      ],
      dress: [
        { event: 'Ring ceremony', look: 'Cocktail attire. Jewel tones, champagne and blush. Please save the white for the bride.', colors: ['#6e1530', '#e1c58f', '#e9b8b4'] },
        { event: 'Dinner', look: 'Same look, comfier shoes. There is a dance floor and a very good playlist.', colors: ['#0f2f55', '#1d5b4b', '#d9b46c'] },
      ],
      lines: {
        tagline: "An evening to celebrate",
        welcomeTitle: "One question, one happy yes",
        notice: "We have some news. Open this one first.",
        dateLine: "Dinner and dancing under the stars",
        dressTitle: "Evening, with a little sparkle",
        dressNote: "Cocktail attire on an open terrace. Think jewel tones, champagne and blush, a light wrap for the breeze, and shoes you can dance in. We would gently ask you to leave the white for the bride.",
        chat: "Guess what. Kabir finally asked.\nAnd Ananya said yes. Loudly. A waiter clapped.\nAnanya laughing, then Kabir: \"tell them about the umbrella\".\nThe ring. Yes, it is as sparkly as it looks.\nCHEERS\nSo, will you be there?",
        honest: "Kabir took 3 years to ask. We have receipts.\nOne question, three years, one happy yes\nAnanya and Kabir would love you at their ring ceremony, under string lights. Come hungry, come on time, and please do not ask when the wedding is. We are still recovering from this one.\nKabir took 3 years. Open for receipts.\nDinner, dancing, and cousins who think they can dance\nLook lovely, wear shoes that survive a dance floor, bring a light wrap for the breeze, and please leave the white for the bride. She has opinions.",
        storyHonest: "The umbrella heist\nMonsoon in Bandra. Kabir had an umbrella and a plan. Ananya had a train to catch. Neither of them has stopped talking since.\nThree years of \"one more dinner\"\nThe waiters now keep that corner table free and quietly ask when this will be announced. Kabir kept saying soon. Kabir was not soon.\nFinally\nUnder these very lights, Kabir asked. Ananya said yes before he finished, which is fair, because we had all been waiting too. Come and see the ring.",
        eventHonest: "The ring goes on, every phone comes out, and Kabir has practised not crying.\nA very good dinner, then a dance floor where nobody is judging. Much.",
        chatHonest: "Breaking news: Kabir took 3 years to ask. We have receipts.\nAnanya said yes before he finished the sentence. He had a speech. The speech is now family legend.\nKabir rehearsing the proposal. Take 14. This is the good one.\nThe ring. Ananya has already shown it to the whole building.\nSNACKS ARE ON US\nSo, are you coming? Reply soon, or we call. Twice.",
      },
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'jodi-quiz',
    name: 'Jodi Quiz',
    blurb: 'A Bengaluru cafe table: snap the camera, take the couple quiz, open the family chapter.',
    tradition: 'Wedding · Bengaluru',
    tour: "It opens on a photoreal cafe table at golden hour, with two steaming coffees, a vintage camera and scattered polaroids. One tap on the camera fires a flash, and a polaroid slides out and develops into the couple's names, date and city. Below sit the couple's own story of how they met and the two families. Next comes a six-question couple quiz: one tap answers each question and reveals what really happened, a polaroid is pinned to a corkboard for every answer, and a score card with a playful title can be shared. A sealed envelope then hides a family-only chapter (schedule, seating and a note from the parents) that opens with a code from the family group or a link carrying it. The celebrations follow as taped cards with dress notes, directions and a calendar entry, then getting there, the reply buttons and a warm closing. The sample is a four-day Bengaluru wedding: Mehendi, Sangeet, Wedding and Reception.",
    bespoke: 'jodi-quiz',
    cover: '/microsites/jodi-quiz/cover.webp',
    layout: 'veil',
    theme: { bg: '#1c110c', raised: '#3b261c', accent: '#f2a93b', text: '#fbf3e4', soft: '#ffd089', display: '"Fraunces", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Meera', 'Dev'],
      families: ['The Iyer family', 'The Kulkarni family'],
      parents: ['Daughter of Mr. Suresh Iyer & Mrs. Lakshmi Iyer, Jayanagar, Bengaluru', 'Son of Mr. Anil Kulkarni & Mrs. Sunita Kulkarni, Basavanagudi, Bengaluru'],
      note: 'Thank you for being part of the story that started at one small table. We cannot wait to raise a cup with you.',
      notes: [],
      music: 'track:flute',
      city: 'Bengaluru',
      venue: 'Cubbon Court Gardens, Bengaluru, Karnataka',
      invite: 'It was golden hour on Church Street and there was exactly one table left. Both of them claimed it. Neither gave in. Seven years, a lot of filter coffee and one very patient waiter later, they are getting married and you are invited.',
      rsvpBy: '10 February 2027',
      story: [],
      mainEvent: 2,
      events: [
        { name: 'Mehendi', date: '2027-03-04', time: '16:00', where: 'Kaapi House Courtyard, Basavanagudi, Bengaluru', note: '', photo: SHOTS.marigold },
        { name: 'Sangeet', date: '2027-03-05', time: '19:00', where: 'Jasmine Hall, Cubbon Court, Bengaluru', note: '', photo: SHOTS.rangoli },
        { name: 'Wedding', date: '2027-03-06', time: '09:00', where: 'Cubbon Court Gardens, Bengaluru, Karnataka', note: 'Baraat at 9 AM, muhurtham at 10:47 AM.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-03-06', time: '19:30', where: 'Cubbon Court Gardens, Bengaluru, Karnataka', note: '', photo: SHOTS.marigold },
      ],
      dress: [
        { event: 'Mehendi', look: 'Bright and barefoot-friendly. Greens, oranges and nothing you mind staining.' },
        { event: 'Sangeet', look: 'Sparkle and shoes you can dance in. The family has a routine. You are in it.' },
        { event: 'Wedding', look: 'Silk, cotton and jasmine. South Indian traditional is perfect.' },
        { event: 'Reception', look: 'Evening glam. Jewel tones, with a camera-ready smile.' },
      ],
      lines: {
        q1Caption: "Church St, 2019",
        q1Question: "Where did Meera and Dev first meet?",
        q1Right: "A Church Street cafe, over the last table",
        q1Wrong: "On a Namma Metro platform\nAt a cousin's wedding\nOn a Cubbon Park jogging loop",
        q1Story: "Both reached the last table at 5:40 pm. Dev put his laptop bag on it. Meera put a coffee on it. She says that counts as winning.",
        q2Caption: "Silk Board, 6 pm",
        q2Question: "Who said \"I love you\" first?",
        q2Right: "Dev, stuck at a traffic signal",
        q2Wrong: "Meera, on a rainy Tuesday\nBoth at once, mid-sneeze\nDev's mother, by accident",
        q2Story: "Dev, at Silk Board junction, after 47 minutes of not moving. Meera says he had a captive audience. Dev says it was the best commute of his life.",
        q3Caption: "Indiranagar, late",
        q3Question: "How did their first date end?",
        q3Right: "An auto driver giving relationship advice",
        q3Wrong: "A long walk, because no cab would come\nA power cut and a candlelit dosa\nThree missed calls from Dev's mother",
        q3Story: "The driver turned the meter off at Indiranagar, looked back and said, \"This one is good, do not ruin it.\" Dev tipped him double. He refused.",
        q4Caption: "Gate 14, boarding",
        q4Question: "What is Meera's most dangerous habit?",
        q4Right: "Saying \"five more minutes\" at the airport",
        q4Wrong: "Rearranging the fridge at midnight\nHiding Dev's phone charger\nReplying \"k\" to long messages",
        q4Story: "They have sprinted to a gate three times. They have made it twice. The third time the airline staff just waved and said, \"Meera madam, again.\"",
        q5Caption: "Sunday, 6 am",
        q5Question: "What does Dev pretend to hate but secretly love?",
        q5Right: "Meera's old Kishore Kumar playlist",
        q5Wrong: "Sunday filter coffee at dawn\nHer terrible puns\nDancing in the kitchen",
        q5Story: "He complains for exactly one song. By the second chorus he is doing the dance step. His mother has video proof and she is not afraid to use it.",
        q6Caption: "The same table",
        q6Question: "How did Dev propose?",
        q6Right: "At the same cafe table, with a polaroid",
        q6Wrong: "On a rooftop, with a violinist\nOn the big screen at a cricket match\nDuring a flight delay at the airport",
        q6Story: "He slid a polaroid of their first coffee across the table, with \"Marry me?\" written in the white margin. Meera said yes before the picture finished developing.",
        gradeTitles: "Jodi-certified, with distinction\nJodi-certified\nJodi-certified (provisional)\nJodi-trainee\na lovely stranger",
        gradeLines: "You may sit at the loud table. The couple would like you to give a speech.\nYou know them well. You are officially allowed to roast them at the sangeet.\nSolid. Come early to the wedding and we will fill in the rest over coffee.\nNot bad. Dev's mother has some notes she would like to share.\nYou clearly need more filter coffee with the couple. See you at the mehendi.",
        familyCode: "LADOO",
        familyWhen: "Wed 3 Mar, 6:00 PM\nThu 4 Mar, 8:00 AM\nThu 4 Mar, 1:00 PM\nFri 5 Mar, 5:30 PM\nSat 6 Mar, 6:30 AM",
        familyPlans: "Ganesh puja and a quiet dinner at the Iyer home, Jayanagar 4th Block. Come as you are.\nHaldi in the courtyard. Wear old yellow clothes you do not love.\nFamily lunch at Kaapi House, Basavanagudi. The mehendi follows at 4:00.\nFamily photographs at Jasmine Hall, 90 minutes before the sangeet. Please be on time, Uncle.\nBoth families reach Cubbon Court Gardens. Filter coffee, then baraat at 9:00. Muhurtham at 10:47.",
        familyTables: "The elders\nIyer side\nKulkarni side\nThe loud table",
        familySeats: "Thatha, Paati, Ajji, Ajoba, and the two great-aunts who will comment on the sambar.\nSuresh and Lakshmi, Mama and Mami, the Hyderabad cousins, Chitra Atthai.\nAnil and Sunita, Kaka and Kaku, the Pune cousins, Bala Mama.\nAll cousins under 30. Closest to the DJ, far from the aunties. Deliberately.",
        familyNote: "Our dear ones, you carried these two through every exam, every monsoon and every bad haircut. Now come and carry the biscuits at the wedding.\nPlease be early on Saturday. The coffee will be hot, the muhurtham will not wait, and Meera has asked that nobody cry before the saptapadi.",
        familySign: "With all our love, Suresh, Lakshmi, Anil and Sunita",
      },
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'udaan-goa',
    name: 'Udaan Goa',
    blurb: 'A Goa wedding as a flight: tear the boarding pass, fly to the beach, get stamped.',
    tradition: 'Destination wedding · Goa',
    tour: "It opens on a wooden table with a boarding pass printed with the guest's name, a passport and sunglasses. One tap tears off the stub and the view flies through an aeroplane window, with the shade lifting, down onto a Goan beach at sunset with a Portuguese-era villa, a driftwood wedding arch and a countdown to boarding. After a welcome note and the two families comes a split-flap departures board: tapping it flips the letters to the next day's events and extras, with a tab for each day. Next is a passport. Each tap turns a page, and each event is a visa page that gets stamped with a thud, with date, time, venue, gate, a calendar entry and a map; the back of each page carries the dress code and colours. A leather suitcase then opens on tap to show folded clothes in each event's colours, a luggage tag with the guest's name, and stickers, beside luggage-tag dress cards and packing tips. Arrival details and directions follow, then a check-in ticket with the reply and blessing buttons. The sample is a three-day Goa beach wedding: Welcome Sundowner, Mehendi & Haldi, The Ceremony and Reception.",
    bespoke: 'udaan-goa',
    cover: '/microsites/udaan-goa/cover.webp',
    layout: 'veil',
    theme: { bg: '#08182a', raised: '#0e2a44', accent: '#f2a23a', text: '#f6ecd8', soft: '#efe0c4', display: '"Fraunces", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Anaya', 'Kabir'],
      families: ['The Rao family', 'The Menon family'],
      parents: ['Daughter of Mr. Vikram Rao & Mrs. Meera Rao, Bengaluru', 'Son of Mr. Suresh Menon & Mrs. Lata Menon, Kochi'],
      note: 'Safe travels, and see you on the sand.',
      notes: ['By air: Fly into Mopa (GOX) for a 30 minute drive, or Dabolim (GOI) for about 75 minutes.', 'The villa: Villa Santa Luzia, a restored Portuguese-era house with a long balcao and a courtyard.', 'Shuttles: Free shuttles run from the villa to the sundowner and back, every half hour.'],
      music: song('kalank'),
      city: 'Goa',
      venue: 'Villa Santa Luzia, Ashwem Beach Road, Pernem, Goa 403527',
      stay: 'The villa sits behind the dunes on Ashwem Beach, in North Goa.',
      invite: 'Three days, one villa by the sea, and everyone we love in the same row. Pack light, arrive hungry, and bring your dancing shoes. Scroll down for your flight plan.',
      rsvpBy: '20 January 2027',
      story: [],
      mainEvent: 2,
      events: [
        { name: 'Welcome Sundowner', date: '2027-02-11', time: '17:30', where: 'Sol Beach Club, Ashwem Beach, Pernem, Goa', note: '', photo: SHOTS.marigold },
        { name: 'Mehendi & Haldi', date: '2027-02-12', time: '11:00', where: 'Villa Santa Luzia, Ashwem Beach Road, Pernem, Goa', note: '', photo: SHOTS.rangoli },
        { name: 'The Ceremony', date: '2027-02-13', time: '16:30', where: 'Villa Santa Luzia, Beach Lawn, Ashwem Beach Road, Pernem, Goa', note: '', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-02-13', time: '20:00', where: 'Villa Santa Luzia, Courtyard, Ashwem Beach Road, Pernem, Goa', note: '', photo: SHOTS.marigold },
      ],
      dress: [
        { event: 'Welcome Sundowner', look: 'Beach casual. Linen, sundresses and bare feet in the sand.', colors: ['#f6f1e6', '#9fd3c7', '#f2c9a0'] },
        { event: 'Mehendi & Haldi', look: 'Yellows, oranges and florals. Wear something that can take a splash of haldi.', colors: ['#f2b705', '#e8871e', '#f7e08a'] },
        { event: 'The Ceremony', look: 'Pastels and sand tones, please skip white. Wedges or bare feet beat heels on sand.', colors: ['#f3d3c7', '#b9d3cc', '#e7d9b5'] },
        { event: 'Reception', look: 'Cocktail attire in jewel tones. The evening breeze is cool, so bring a wrap.', colors: ['#0f3d8a', '#8c1f33', '#d9a64c'] },
      ],
      lines: {
        airline: "Udaan Airlines",
        flight: "UD 213",
        fromCode: "HOM",
        fromCity: "Wherever you are",
        toCode: "GOI",
        toCity: "Goa, India",
        seat: "Family Row",
        travelClass: "Friends & Family",
        passFooter: "One tap to check in\nFree champagne",
        sticker: "Susegad\nTake it easy",
        passportCountry: "Friendship",
        holder: "Friend of the couple\nWith love",
        finalPage: "Cleared for the best weekend\nExpected\nGood mood only",
        eventGates: "Beach\nVeranda\nBeach Lawn\nCourtyard",
        stamps: "Sol Beach Club\nAdmitted\nCleared for takeoff\nFinal approach",
        fillers: "Day 1, 14:00, Welcome desk, Villa, Check in\nDay 1, 21:30, Shuttle home, Beach, On time\nDay 2, 07:30, Sunrise yoga, Dunes, Optional\nDay 2, 19:30, Susegad dinner, Courtyard, On time\nDay 3, 09:00, Beach breakfast, Shack, On time\nDay 3, 23:45, Last call, Courtyard, Delayed",
        packIntro: "Goa in February is warm, bright and breezy. Here is what to bring for each event.",
        packing: "Weather: About 31 C by day, 22 C at night. Sea breeze after sunset.\nFootwear: Sand is lovely, heels are not. Bring wedges or go barefoot.\nAlso pack: Sunscreen, sunglasses, a light wrap and a big appetite.",
      },
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'baraat-drive',
    name: 'Baraat Drive',
    blurb: 'Drive the flower-decked baraat car down a Delhi street to the wedding gate.',
    tradition: 'Hindu wedding · Delhi',
    tour: "It opens on a lit night street in Delhi, strung with fairy lights and lined with marigold and rose beds, painted shop signs and a white vintage tourer carrying the groom in a pink safa. One tap starts the baraat. The car drives itself toward the wedding gate in about ten seconds, and a tap on either side steers it past an auto-rickshaw, a cow and a dhol cart while it collects flowers; a Skip button is always there. At the sandstone gate, whose board carries the couple's names and date, fireworks go up and the doors open onto a courtyard with a marigold mandap. The invitation then shows the couple's names over the parked car, with their flower count. Next come the two families on cream, a gold-foil card that one tap scratches away to show the muhurat, the Shaka Samvat date and a countdown, and the celebrations as cards with directions and calendar buttons. The venue, the reply buttons, and a Sanskrit blessing with a share button close the page. The sample is a three-day New Delhi wedding: Haldi, Mehendi, Sangeet, Baraat and Pheras.",
    bespoke: 'baraat-drive',
    cover: '/microsites/baraat-drive/cover.webp',
    layout: 'veil',
    theme: { bg: '#0a0b16', raised: '#121634', accent: '#ff9f1c', text: '#fff4de', soft: '#f2c14e', display: '"Fraunces", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Tara', 'Veer'],
      invocation: '॥ शुभ विवाह ॥',
      families: ['The Malhotra family', 'The Khanna family'],
      parents: ['Daughter of Shri Anil Malhotra & Smt. Rekha Malhotra, Greater Kailash, New Delhi', 'Son of Shri Rajiv Khanna & Smt. Neelam Khanna, Model Town, New Delhi'],
      note: 'The baraat is only complete when everyone we love has arrived. Come dance with us.',
      notes: [],
      music: song('uchiyaan'),
      city: 'New Delhi',
      venue: 'Rajmahal Lawns, Chhatarpur, New Delhi 110074',
      stay: 'Valet parking is at the main gate. Rooms for guests from out of town are held in the Rajmahal guest wing.',
      invite: 'Tara and Veer, with the blessings of their elders, invite you to their wedding in New Delhi.',
      rsvpBy: '15 January 2027',
      story: [],
      mainEvent: 4,
      events: [
        { name: 'Haldi', date: '2027-02-09', time: '11:00', where: 'The Garden Lawn, Rajmahal', note: 'Turmeric, marigold and a lot of laughter. Expect to get yellow.', photo: SHOTS.marigold },
        { name: 'Mehendi', date: '2027-02-09', time: '16:30', where: 'The Terrace, Rajmahal', note: 'Henna artists, chai and chaat. Find your name hidden in the bride’s design.', photo: SHOTS.rangoli },
        { name: 'Sangeet', date: '2027-02-10', time: '19:30', where: 'The Grand Lawn, Rajmahal', note: 'Both families, one dance floor, and rehearsals that did not go to plan.', photo: SHOTS.diyas },
        { name: 'Baraat', date: '2027-02-11', time: '18:30', where: 'Leaves Gulmohar Chowk, arrives at the Rajmahal gate', note: 'Veer arrives on a white vintage car, with the dhol, the dancing and very little sense of time.', photo: SHOTS.marigold },
        { name: 'Pheras', date: '2027-02-11', time: '21:12', where: 'The Mandap, Rajmahal', note: 'The seven vows, beneath a marigold canopy. Dinner follows.', photo: SHOTS.diyas },
      ],
      dress: [
        { event: 'Haldi', look: 'Wear yellow or white, and something you do not mind staining.', colors: ['#f2c14e'] },
        { event: 'Mehendi', look: 'Greens and pinks. Anything you can sit down in for an hour.', colors: ['#3a8a4a', '#e5337c'] },
        { event: 'Sangeet', look: 'Glitter, sequins and shoes you can dance in.', colors: ['#c0245f'] },
        { event: 'Baraat', look: 'Bright and festive. Bring your best dance moves.', colors: ['#ff9f1c'] },
        { event: 'Pheras', look: 'Traditional. Reds, golds and jewel tones.', colors: ['#a3121f', '#d9a441'] },
      ],
      lines: {
        gateTitle: "Bring the baraat to the wedding",
        gateSub: "Steer past the rickshaw, the cow and the dhol cart. Collect marigolds and roses on the way.",
        startBtn: "Start the baraat",
        finish: "The gates are open",
        arrival: "The whole family is waiting inside.",
        gateBoard: "Shubh Vivah",
        plate: "DL 11 SHUBH",
        shops: "Sharma Sweets\nPandit Paan Bhandar\nNew Kapoor Tailors\nGupta Chai Wala\nBansal Cloth House\nRaj Medical Store\nDelhi Jewellers\nAnand Electricals",
        shopsHindi: "शर्मा स्वीट्स\nपंडित पान भंडार\nन्यू कपूर टेलर्स\nगुप्ता चाय वाला\nबंसल क्लॉथ हाउस\nराज मेडिकल स्टोर\nदिल्ली ज्वेलर्स\nआनंद इलेक्ट्रिकल्स",
        shloka: "सर्वे भवन्तु सुखिनः । सर्वे सन्तु निरामयाः ॥",
      },
      photos: { hero: SHOTS.diyas, venue: SHOTS.diyaLedge, rsvp: SHOTS.diyas, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'pichola',
    name: 'Pichola Nights',
    blurb: 'Kohl and zari gold over the lake at night, for a palace wedding.',
    tradition: 'Palace wedding · Udaipur',
    tour: 'Kohl black and zari gold with a soft rose, set entirely in Cormorant Garamond, for a palace wedding on Lake Pichola in Udaipur. The Lake Palace lit up at night opens the site and returns at the venue, so the dark page reads like the lake itself. A couple embracing on a tree-lined road sits behind the RSVP and diyas along a ledge behind the blessings. It suits an evening wedding with a short, simple invitation, and the notes show how to mention airport cars, boats and a shawl by the lake.',
    layout: 'veil',
    theme: { bg: '#1e1519', raised: '#2a1f24', accent: '#c9a15b', text: '#f3ece3', soft: '#d7a79e', display: CORMORANT, script: CORMORANT },
    demo: {
      couple: ['Ananya', 'Arjun'],
      nativeNames: 'अनन्या संग अर्जुन',
      families: ['Ananya’s family', 'Arjun’s family'],
      parents: ['Daughter of Smt. Rekha and Shri Vivek Mehta', 'Son of Smt. Anjali and Shri Rajiv Kapoor'],
      notes: ['Udaipur airport is 40 minutes away; cars will be waiting for every flight on the 20th.', 'The pheras are outdoors by the lake. Bring a shawl for the evening.', 'Boats to the palace leave from the City Palace jetty every 20 minutes.'],
      city: 'Udaipur',
      venue: 'The Leela Palace, Lake Pichola, Udaipur',
      invite: 'With the blessings of our families, we would love you to be with us in Udaipur as we marry.',
      rsvpBy: '1 October',
      music: song('lamhon-2'),
      story: [
        { year: '2016', title: 'A borrowed umbrella', body: 'First week of college in Pune, the monsoon came early, and Arjun had the only umbrella at the bus stop. Ananya kept it for a month.', photo: SHOTS.silhouette },
        { year: '2019', title: 'Bengaluru to Delhi', body: 'Two jobs, two cities, and three years of video calls that started with “have you eaten?”', photo: SHOTS.sunsetTree },
        { year: '2025', title: 'The question, on Lake Pichola', body: 'A boat, a sunset and a ring that nearly went overboard. She said yes before he finished asking.', photo: SHOTS.ring },
      ],
      events: [
        { name: 'Mehendi', date: '2027-11-20', time: '16:00', where: '4 pm until late, on the lake lawns', note: 'Floor seating and a lot of henna. Wear something you can sit cross-legged in.', photo: SHOTS.henna },
        { name: 'Haldi', date: '2027-11-21', time: '10:00', where: '10 am, in the courtyard', note: 'You will be painted yellow. Wear white you don’t mind losing.', photo: SHOTS.marigold },
        { name: 'Pheras', date: '2027-11-21', time: '15:30', where: '3:30 pm, by the water', note: 'Seven rounds of the fire as the sun goes down, then dinner on the lawns.', photo: SHOTS.diyas },
      ],
      photos: { hero: SHOTS.lakePalace, venue: SHOTS.lakePalace, rsvp: SHOTS.embrace, bless: SHOTS.diyaLedge, gallery: [SHOTS.twirl, SHOTS.embrace, SHOTS.ring, SHOTS.diyaLedge] },
    },
  },
  {
    id: 'phulkari',
    name: 'Phulkari Mela',
    blurb: 'Rani pink and saffron on cream, as bright as a phulkari dupatta.',
    tradition: 'Sikh Anand Karaj · Amritsar',
    tour: 'Rani pink and saffron on cream, as bright as a phulkari dupatta, with Rozha One headings and a Great Vibes script, for a Sikh Anand Karaj in Amritsar. A couple on a terrace at dusk, her skirt mid-twirl, opens it beside the paper panel; the Golden Temple across the sarovar marks the venue, real phulkari embroidery sits behind the RSVP, and the couple among juttis and parandis behind the blessings. The names are written again in Gurmukhi, and the notes cover rumals, langar and shoes at the gurdwara.',
    layout: 'split',
    theme: { bg: '#fbf3e4', raised: '#f3e3c8', accent: '#b4235a', text: '#3a1420', soft: '#b5501a', display: '"Rozha One", Georgia, serif', script: GREAT_VIBES },
    demo: {
      couple: ['Simran', 'Harjot'],
      nativeNames: 'ਸਿਮਰਨ ਤੇ ਹਰਜੋਤ',
      families: ['Simran’s family', 'Harjot’s family'],
      parents: ['Daughter of Sardarni Harpreet Kaur and Sardar Gurmeet Singh Gill', 'Son of Sardarni Jasleen Kaur and Sardar Manjit Singh Sandhu'],
      notes: ['Please cover your head during the Anand Karaj. Rumals are kept at the door.', 'Langar follows the ceremony; shoes come off at the gurdwara entrance.', 'Amritsar is cold in February. Pack a warm shawl for the evening.'],
      city: 'Amritsar',
      venue: 'Ranjit’s Svaasa, Amritsar',
      invite: 'With Waheguru’s grace and our families’ blessings, we invite you to our Anand Karaj in Amritsar.',
      rsvpBy: '15 December',
      music: song('uchiyaan'),
      story: [
        { year: '2018', title: 'Bhangra practice', body: 'Two left feet in the same college bhangra team. The coach paired them so they would stop ruining everyone else’s steps.', photo: SHOTS.bazaar },
        { year: '2022', title: 'Toronto winters', body: 'Harjot moved for work; Simran sent pinnis by post every Lohri so he would come home.', photo: SHOTS.sunsetTree },
        { year: '2026', title: 'Yes, at the Golden Temple', body: 'They asked both families for their blessing on the same evening, by the sarovar.', photo: SHOTS.goldenTemple },
      ],
      events: [
        { name: 'Jaago', date: '2028-02-04', time: '20:00', where: '8 pm, until the lamps go out', note: 'The aunties carry the gaagar; everyone else dances behind it. Bring your loudest voice.', photo: SHOTS.diyaLedge },
        { name: 'Anand Karaj', date: '2028-02-05', time: '09:00', where: '9 am, followed by langar', note: 'Heads covered for everyone; rumals are kept at the door if you forget.', photo: SHOTS.goldenTemple },
        { name: 'Reception', date: '2028-02-05', time: '19:30', where: '7:30 pm, on the lawns', note: 'Dinner, the doli at midnight, and a dhol you will hear from the gate.', photo: SHOTS.twirl },
      ],
      photos: { hero: SHOTS.twirl, venue: SHOTS.goldenTemple, rsvp: SHOTS.phulkari, bless: SHOTS.bazaar, gallery: [SHOTS.phulkari, SHOTS.bazaar, SHOTS.marigold, SHOTS.embrace] },
    },
  },
  {
    id: 'kovil',
    name: 'Kovil Gold',
    blurb: 'Temple maroon and turmeric gold, with jasmine and a gopuram arch.',
    tradition: 'Tamil wedding · Madurai',
    tour: 'Temple maroon with turmeric gold and a soft coral, in Marcellus with a Cormorant script, for a Tamil wedding in Madurai. A painted gopuram of the Meenakshi Amman temple stands in the tall arch at the top and again at the venue, strings of jasmine buds sit behind the RSVP, and rows of lit diyas behind the blessings. The names are written again in Tamil, and the notes show how to give an early muhurtham time and say where shoes come off at the mandapam.',
    layout: 'arch',
    theme: { bg: '#3b0d14', raised: '#4d1520', accent: '#e0a526', text: '#fbefd9', soft: '#f0b9a0', display: '"Marcellus", Georgia, serif', script: CORMORANT },
    demo: {
      couple: ['Meenakshi', 'Karthik'],
      nativeNames: 'மீனாட்சி & கார்த்திக்',
      families: ['Meenakshi’s family', 'Karthik’s family'],
      parents: ['Daughter of Smt. Lakshmi and Shri Venkatesh Iyer', 'Son of Smt. Revathi and Shri Sundaram Pillai'],
      notes: ['The muhurtham is at 7:15 am sharp. Please be seated by 7.', 'Shoes come off at the mandapam; there is a counter by the steps.', 'Madurai is warm in May. Cotton and silk both welcome.'],
      city: 'Madurai',
      venue: 'Heritage Madurai, Madurai',
      invite: 'With the blessings of our elders, we request the honour of your presence at our wedding in Madurai.',
      rsvpBy: '20 April',
      story: [
        { year: '2017', title: 'Carnatic class, back row', body: 'The only two students who never practised. They bonded over pretending to know the raga.', photo: SHOTS.silhouette },
        { year: '2021', title: 'Chennai filter coffee', body: 'Every Sunday at the same Mylapore café, arguing about who makes the better decoction.', photo: SHOTS.sunsetTree },
        { year: '2026', title: 'The families meet', body: 'One horoscope reading, three rounds of sweets and a wedding date everyone agreed on.', photo: SHOTS.ring },
      ],
      events: [
        { name: 'Nichayathartham', date: '2027-05-14', time: '18:00', where: '6 pm, in the courtyard', note: 'The formal engagement: trays of fruit and silk exchanged between the families.', photo: SHOTS.rangoli },
        { name: 'Muhurtham', date: '2027-05-15', time: '07:00', where: '7:15 am sharp, the auspicious hour', note: 'Early start for the thali. Breakfast on banana leaf right after.', photo: SHOTS.jasmine },
        { name: 'Reception', date: '2027-05-15', time: '19:00', where: '7 pm, by the pool', note: 'Nadaswaram, then a long dinner. Silk or cotton, whatever keeps you cool.', photo: SHOTS.diyas },
      ],
      photos: { hero: SHOTS.gopuram, venue: SHOTS.gopuram, rsvp: SHOTS.jasmine, bless: SHOTS.diyas, gallery: [SHOTS.jasmine, SHOTS.rangoli, SHOTS.marigold, SHOTS.diyas] },
    },
  },
  {
    id: 'sage-lace',
    name: 'Sage and Lace',
    blurb: 'Ivory, sage green and a script hand, for a church wedding by the sea.',
    tradition: 'Christian wedding · Goa',
    tour: 'Ivory with sage green and a warm brown, in Cormorant Garamond with a Pinyon Script hand, for a church wedding by the sea in Goa. The laterite front of the Basilica of Bom Jesus fills the arch at the top and the venue, Chapora bay just after sunset sits behind the RSVP, and two people watching the sun go down under a tree behind the blessings. The sample has no invocation and no second script, so it also suits a civil or beach wedding; its notes cover the dress code inside the church and a shuttle to the reception.',
    layout: 'arch',
    theme: { bg: '#f6f3ec', raised: '#e9e5d9', accent: '#5a7254', text: '#263127', soft: '#8a6a52', display: CORMORANT, script: PINYON },
    demo: {
      couple: ['Ria', 'Joel'],
      families: ['The bride’s family', 'The groom’s family'],
      parents: ['Daughter of Mrs. Sylvia and Mr. Anthony Fernandes', 'Son of Mrs. Grace and Mr. Peter D’Souza'],
      notes: ['The Basilica asks guests to cover their shoulders inside.', 'A shuttle runs from Panjim to Old Goa at 10 am and to Vagator after the mass.', 'The reception is on sand. Flat shoes will thank you.'],
      city: 'Goa',
      venue: 'Basilica of Bom Jesus, Old Goa',
      invite: 'Together with our families, we invite you to celebrate our marriage in Goa.',
      rsvpBy: '1 November',
      story: [
        { year: '2015', title: 'Choir practice', body: 'Ria sang alto, Joel pretended he could sing at all. The choir master noticed before they did.', photo: SHOTS.silhouette },
        { year: '2020', title: 'Lockdown letters', body: 'Six months of handwritten letters between Panjim and Mumbai, every one of them kept.', photo: SHOTS.sunsetTree },
        { year: '2026', title: 'On the Chapora rocks', body: 'He proposed at sunset; the ring was in his pocket, the speech was not.', photo: SHOTS.goaDusk },
      ],
      events: [
        { name: 'Roce', date: '2028-01-07', time: '17:00', where: '5 pm, at the bride’s home', note: 'Coconut milk and laughter; wear something you can wash.', photo: SHOTS.marigold },
        { name: 'Nuptial Mass', date: '2028-01-08', time: '11:00', where: '11 am, at the Basilica', note: 'Please be seated by 10:45. Shoulders covered inside the church.', photo: SHOTS.basilica },
        { name: 'Reception', date: '2028-01-08', time: '19:00', where: '7 pm, on the beach at Vagator', note: 'The first dance, a live band and a long table under the stars.', photo: SHOTS.goaDusk },
      ],
      photos: { hero: SHOTS.basilica, venue: SHOTS.basilica, rsvp: SHOTS.goaDusk, bless: SHOTS.sunsetTree, gallery: [SHOTS.goaDusk, SHOTS.ring, SHOTS.sunsetTree, SHOTS.silhouette] },
    },
  },
  {
    id: 'noor',
    name: 'Noor Mahal',
    blurb: 'Deep emerald and silver under Lucknow’s arches, for a nikah.',
    tradition: 'Nikah · Lucknow',
    tour: 'Deep emerald with silver and pale gold on a dark page, set in Amiri, a typeface drawn for Arabic and Urdu, for a nikah in Lucknow. The arches of the Bara Imambara open the site and return at the venue and the RSVP, and a couple embracing in golden light sits behind the blessings. The names are written again in Urdu, and the notes show how to mention separate seating for the nikah and the time dinner is served at the walima.',
    layout: 'veil',
    theme: { bg: '#0f2723', raised: '#17352f', accent: '#d2c08a', text: '#eef2ec', soft: '#9fc7b4', display: '"Amiri", Georgia, serif', script: '"Amiri", Georgia, serif' },
    demo: {
      couple: ['Zoya', 'Kabir'],
      nativeNames: 'زویا اور کبیر',
      families: ['Zoya’s family', 'Kabir’s family'],
      parents: ['Daughter of Begum Nasreen and Janab Imran Siddiqui', 'Son of Begum Farah and Janab Asif Rizvi'],
      notes: ['Seating for the nikah is separate for men and women, as the families prefer.', 'Dinner at the walima is served from 9:30 pm.', 'Valet parking is at the main porch of the hotel.'],
      city: 'Lucknow',
      venue: 'Taj Mahal Lucknow, Gomti Nagar',
      invite: 'By the grace of Allah and with our families’ duas, we invite you to our nikah in Lucknow.',
      rsvpBy: '10 September',
      music: song('lamhon-1'),
      story: [
        { year: '2016', title: 'A shared bookshelf', body: 'The same Urdu poetry book, borrowed from the same library, one week apart. Her notes were in the margins.', photo: SHOTS.silhouette },
        { year: '2021', title: 'Eid in two cities', body: 'Sheer khurma over video call, Lucknow to Hyderabad, three years running.', photo: SHOTS.sunsetTree },
        { year: '2026', title: 'The rishta', body: 'The families met over biryani and never stopped talking. We just had to agree.', photo: SHOTS.ring },
      ],
      events: [
        { name: 'Mehendi', date: '2027-10-21', time: '17:00', where: '5 pm, in the garden', note: 'Dholak, songs and henna. Green is the colour of the evening.', photo: SHOTS.henna },
        { name: 'Nikah', date: '2027-10-22', time: '16:00', where: '4 pm, after Asr', note: 'The nikah, then sherbet and dates for everyone.', photo: SHOTS.imambara },
        { name: 'Walima', date: '2027-10-23', time: '20:00', where: '8 pm, in the ballroom', note: 'Awadhi dinner, qawwali, and the families finally sitting still.', photo: SHOTS.diyaLedge },
      ],
      photos: { hero: SHOTS.imambara, venue: SHOTS.imambara, rsvp: SHOTS.imambara, bless: SHOTS.embrace, gallery: [SHOTS.embrace, SHOTS.henna, SHOTS.ring, SHOTS.diyaLedge] },
    },
  },
  {
    id: 'peeli-gaadi',
    name: 'Peeli Gaadi',
    blurb: 'Ride a garlanded taxi down a painted palm road to the haveli gate. Matches the Peeli Gaadi cards.',
    tradition: 'Hindu wedding · Alibaug',
    tour: 'Every picture is a painting from the same miniature as the Peeli Gaadi save the date and wedding invitation, seen from above. It opens on the couple, a bride in a red lehenga and a groom in an ivory sherwani with a pink turban, beside a yellow taxi on a palm-lined sandstone road, with their names painted on the road in tall palm-green letters. Scrolling drives a garlanded yellow taxi down the road, weaving a little and leaving a trail of marigold petals; it bumps over painted black-and-yellow speed breakers, and tapping it sounds the horn. The invitation and a green highway sign with both families come first, then the story painted on the road year by year, a taxi meter with red digits counting down to the wedding, and a white milestone with a marigold-yellow cap for every function, with its day, time, directions and a calendar entry. At the end of the road the taxi turns in under a carved sandstone haveli gateway, marigolds rain down, and the venue, the reply form and the notes for the road wait inside the gate.',
    bespoke: 'peeli-gaadi',
    layout: 'split',
    cover: '/microsites/peeli-gaadi/cover.webp',
    theme: { bg: '#0c3631', raised: '#134842', accent: '#f0b13a', text: '#f7eedb', soft: '#f2a9a0', display: '"Gilda Display", Georgia, serif', script: '"Allison", cursive' },
    demo: {
      couple: ['Tanmay', 'Sejal'],
      nativeNames: 'तन्मय संग सेजल',
      families: ['Sejal’s family', 'Tanmay’s family'],
      parents: ['Daughter of Smt. Hetal and Shri Dilip Shah', 'Son of Smt. Kinjal and Shri Nitin Mehta'],
      notes: ['Alibaug is a short ferry from Mumbai. Boats leave the Gateway at 2 pm on both days.', 'February evenings by the sea turn cool. Bring a shawl for the pheras.', 'The sangeet is in the Palm Court. Dance shoes, not heels.'],
      compliments: ['Shri Haresh Shah and family', 'Smt. Meena Mehta and family'],
      city: 'Alibaug',
      venue: 'Palm Grove Estate, Revdanda Road, Alibaug',
      invite: 'Together with their families, Tanmay and Sejal invite you to their wedding.',
      rsvpBy: '20 January',
      music: song('lamhon-1'),
      story: [
        { year: '2018', title: 'One taxi, two umbrellas', body: 'A Mumbai monsoon, one yellow taxi, and two strangers who both said they had hailed it first.', photo: PEELI.car },
        { year: '2022', title: 'Every road to Alibaug', body: 'Four years of Sunday drives down the coast, with the same playlist and the same stop for sugarcane juice.', photo: PEELI.road },
        { year: '2026', title: 'The yellow taxi again', body: 'He booked the same taxi, with a garland on the bonnet, and asked her the question at the end of a palm road.', photo: PEELI.couple },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-02-20', time: '10:00', where: '10 am, at the family home', note: 'Turmeric, marigolds and every cousin in yellow.', photo: PEELI.haldi },
        { name: 'Mehendi', date: '2027-02-20', time: '16:00', where: '4 pm, on the garden lawns', note: 'Henna, chai and old Hindi songs. Wear green or pink.', photo: PEELI.mehendi },
        { name: 'Sangeet', date: '2027-02-20', time: '20:00', where: '8 pm, in the Palm Court', note: 'Both families have rehearsed. Nobody is ready.', photo: PEELI.dholak },
        { name: 'Wedding', date: '2027-02-21', time: '19:00', where: '7 pm baraat, pheras at the auspicious hour', note: 'The baraat, the varmala and seven pheras under the palms.', photo: PEELI.car },
      ],
      photos: { hero: PEELI.couple, venue: PEELI.gate, rsvp: PEELI.road, bless: PEELI.sky, gallery: [PEELI.couple, PEELI.gate, PEELI.road, PEELI.car] },
    },
  },
  {
    id: 'ink-linen',
    name: 'Ink and Linen',
    blurb: 'Black ink on white linen. Quiet, modern, and all about the photos.',
    tradition: 'Modern minimal wedding · New Delhi',
    tour: 'Black ink on white linen in Gloock, a sharp high-contrast serif, with no script at all, for a modern minimal wedding in Delhi. The photographs carry the page: a couple on the steps of a tomb in Lodhi Garden opens it beside the paper panel with the names, two people under a tree at sunset sit behind the RSVP, and an embrace on a tree-lined road behind the blessings. The sample is a garden wedding at Sunder Nursery with an unplugged ceremony, for couples who want their own photos to do the talking.',
    layout: 'split',
    theme: { bg: '#fafaf7', raised: '#efefe9', accent: '#1d1d1b', text: '#1d1d1b', soft: '#6e6e66', display: '"Gloock", Georgia, serif', script: '"Gloock", Georgia, serif' },
    demo: {
      couple: ['Kavya', 'Rohan'],
      families: ['Kavya’s side', 'Rohan’s side'],
      parents: ['Daughter of Meera and Sanjay Rao', 'Son of Nandini and Arvind Bhalla'],
      notes: ['Sunder Nursery is a heritage garden; heels sink in the grass.', 'Parking is at the Mathura Road gate. Carts run to the lawn.', 'Unplugged ceremony, please. Our photographer has it covered.'],
      city: 'New Delhi',
      venue: 'Sunder Nursery, New Delhi',
      invite: 'We are getting married in the garden, and we would love you there.',
      rsvpBy: '15 January',
      music: song('uchiyaan'),
      story: [
        { year: '2019', title: 'Same studio, different desks', body: 'Two architects, one shared printer that never worked. They fixed it together. Eventually.', photo: SHOTS.lodhi },
        { year: '2023', title: 'Saturday walks', body: 'Lodhi Garden at 7 am, chai at 8, every week for four years.', photo: SHOTS.embrace },
        { year: '2026', title: 'A sketchbook question', body: 'The last page of his sketchbook had a drawing of a ring and a question mark.', photo: SHOTS.ring },
      ],
      events: [
        { name: 'Sangeet', date: '2028-02-25', time: '19:30', where: '7:30 pm', note: 'A small stage and very rehearsed cousins. Black tie, optional.', photo: SHOTS.diyaLedge },
        { name: 'Wedding', date: '2028-02-26', time: '16:00', where: '4 pm, in the garden', note: 'The ceremony under the trees, then tea on the lawn.', photo: SHOTS.lodhi },
        { name: 'Dinner', date: '2028-02-26', time: '19:30', where: '7:30 pm', note: 'Long tables, short speeches. We promise.', photo: SHOTS.sunsetTree },
      ],
      photos: { hero: SHOTS.lodhi, venue: SHOTS.lodhi, rsvp: SHOTS.sunsetTree, bless: SHOTS.embrace, gallery: [SHOTS.embrace, SHOTS.silhouette, SHOTS.sunsetTree, SHOTS.ring] },
    },
  },
  {
    id: 'shehar-sketch',
    name: 'Shehar Sketch',
    blurb: 'A sketchbook that draws itself in ink as you scroll. Matches the Shehar Sketch cards.',
    tradition: 'Hindu wedding · Jaipur',
    tour: 'The site is a sketchbook lying open on a dark desk, its sheets bound with wire at the top, from the same drawings as the Shehar Sketch save the date and wedding invitation. Every drawing inks itself as the guest reaches it: pen hatching sweeps across the paper with a nib riding the line, then a watercolour wash blooms into the coloured parts. It opens on the couple in a red lehenga and an ivory sherwani before a marigold mandap, with their names written in a Mrs Saint Delafield hand above them; couples can have their own faces drawn onto the pair. Then come the invitation with both families, the story beside drawings of a city street, tall wooden doors and a garlanded vintage car, a countdown kept as tally marks in the margin, and the functions, each with its own drawing chosen by its name: a bowl of marigolds for the haldi, a mehendi cone, a dholak for the sangeet and the car for the wedding. An old haveli gate under an arch of flowers holds the venue, and the reply, the notes in the margin and the compliments close the book. Maroon words and ink-blue dates follow the cards.',
    bespoke: 'shehar-sketch',
    layout: 'split',
    cover: '/microsites/shehar-sketch/cover.webp',
    theme: { bg: '#f5eee0', raised: '#ece1cc', accent: '#0f2459', text: '#5a0a14', soft: '#b5546a', display: '"Marcellus", Georgia, serif', script: '"Mrs Saint Delafield", cursive' },
    demo: {
      couple: ['Kavya', 'Sahil'],
      nativeNames: 'काव्या संग साहिल',
      families: ['Kavya’s family', 'Sahil’s family'],
      parents: ['Daughter of Smt. Neelam and Shri Rajesh Kapoor', 'Son of Smt. Ritu and Shri Anil Shah'],
      notes: ['Samode is an hour from Jaipur. Buses leave the city at 3 pm on both days.', 'January nights in the hills are cold. Bring a shawl for the pheras.', 'The sangeet is in the Durbar Hall. Dance shoes, not heels.'],
      compliments: ['Shri Vinod Kapoor and family', 'Smt. Meena Shah and family'],
      city: 'Jaipur',
      venue: 'Samode Haveli, Gangapole, Jaipur',
      invite: 'Together with their families, Kavya and Sahil invite you to their wedding.',
      rsvpBy: '20 December',
      music: song('lamhon-2'),
      story: [
        { year: '2019', title: 'A borrowed sketchbook', body: 'She left hers on a bus in Jaipur. He found it, drew one page of his own, and returned it.', photo: SKETCH.street },
        { year: '2023', title: 'Every street in the Pink City', body: 'Four years of Sunday walks, one drawing each, and a sketchbook that filled up.', photo: SKETCH.doors },
        { year: '2026', title: 'The last page', body: 'He drew a mandap on it and wrote one question underneath.', photo: SKETCH.mandap },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-01-16', time: '10:00', where: '10 am, at the family home', note: 'Turmeric, marigolds and every cousin in yellow.', photo: SKETCH.haldi },
        { name: 'Mehendi', date: '2027-01-16', time: '16:00', where: '4 pm, on the garden lawns', note: 'Henna, folk songs and chai. Wear green or pink.', photo: SKETCH.mehendi },
        { name: 'Sangeet', date: '2027-01-16', time: '20:00', where: '8 pm, in the Durbar Hall', note: 'Both families have rehearsed. Nobody is ready.', photo: SKETCH.dholak },
        { name: 'Wedding', date: '2027-01-17', time: '19:00', where: '7 pm baraat, pheras at the auspicious hour', note: 'The baraat, the varmala and seven pheras under the stars.', photo: SKETCH.car },
      ],
      photos: { hero: SKETCH.mandap, venue: SKETCH.gate, rsvp: SKETCH.street, bless: SKETCH.sky, gallery: [SKETCH.mandap, SKETCH.gate, SKETCH.street, SKETCH.doors] },
    },
  },
  {
    id: 'mahal',
    name: 'Mahal at Dusk',
    blurb: 'A painted palace at dusk, elephants and a curtain the couple pull open.',
    tradition: 'Royal palace wedding · Udaipur',
    layout: 'veil',
    bespoke: 'mahal',
    tour: 'The painted palace swells as the guest scrolls, elephants walk into the invitation card, and the bride and groom pull a curtain open on the couple. The sample is a royal wedding at the City Palace in Udaipur with Shri Ganeshay Namah at the top, the names written again in Devanagari and a reception on Jagmandir island. Its notes show how to tell guests about boats from Bansi Ghat, valet at Badi Pol and a shawl for cool November evenings.',
    cover: '/site-art/mahal/cover.webp',
    theme: { bg: '#f6e7dc', raised: '#efd9cb', accent: '#8a5d22', text: '#3d1e2e', soft: '#a84e66', display: '"Bodoni Moda", Didot, serif', script: CORMORANT },
    demo: {
      invocation: 'श्री गणेशाय नमः',
      couple: ['Mrinalini', 'Advait'],
      nativeNames: 'मृणालिनी संग अद्वैत',
      families: ['The Chundawat family', 'The Mehta family'],
      parents: ['Daughter of Smt. Shailja and Shri Jaswant Singh Chundawat, granddaughter of Rani Padmavati Chundawat', 'Son of Smt. Revati and Shri Nikhil Mehta, grandson of Smt. Kamla and Late Shri Bhanu Prakash Mehta'],
      compliments: ['Shri Hemant Singh and family (Kaka-Kaki)', 'Smt. Usha Bhandari and family (Bua)', 'Shri Rajeev Mehta and family (Tauji-Taiji)'],
      note: 'We met in this city, fell for it a second time together, and could not imagine saying yes anywhere else. Come early, stay late, and dance with us by the lake.',
      notes: ['Boats to Jagmandir leave from the Bansi Ghat jetty, every twenty minutes from 6 pm.', 'Valet parking is at the City Palace main gate on Badi Pol.', 'Udaipur evenings turn cool in November. Bring a shawl for the boat ride.'],
      city: 'Udaipur',
      venue: 'City Palace, Udaipur',
      invite: 'With the blessings of Shri Ganesh and our elders, the Chundawat and Mehta families invite you to the wedding of their children.',
      rsvpBy: '15 October',
      music: song('lamhon-2'),
      story: [
        { year: '2018', title: 'Rain at Saheliyon ki Bari', body: 'A monsoon afternoon at Saheliyon ki Bari, one umbrella between two strangers, and a long walk to find a rickshaw.', photo: SHOTS.silhouette },
        { year: '2021', title: 'Letters across two cities', body: 'Her in Jaipur, him in Pune, and a postcard every Sunday that both families pretended not to read.', photo: SHOTS.sunsetTree },
        { year: '2026', title: 'On the palace steps', body: 'He asked on the ghat below the City Palace as the lamps came on, with her grandmother watching from a boat.', photo: SHOTS.ring },
      ],
      mainEvent: 4,
      events: [
        { name: 'Haldi', date: '2027-11-26', time: '10:00', where: '10 am, in the Zenana Mahal courtyard', note: 'Turmeric, marigolds and every cousin in yellow.', photo: SHOTS.marigold },
        { name: 'Mehendi', date: '2027-11-26', time: '15:00', where: '3 pm, on the Fateh Prakash lawns', note: 'Henna, folk songs from Mewar and chai that never runs out.', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-11-26', time: '20:00', where: '8 pm, in the Durbar Hall, Fateh Prakash', note: 'Two families, one stage and many rehearsed steps.', photo: SHOTS.diyaLedge },
        { name: 'Sagan', date: '2027-11-27', time: '11:00', where: '11 am, in the Manek Chowk', note: 'The elders bless the couple before the evening begins.', photo: SHOTS.diyas },
        { name: 'Shaadi', date: '2027-11-27', time: '18:30', where: '6:30 pm baraat, pheras by the lake', note: 'The baraat, the varmala and seven pheras as the sun sets over Pichola.', photo: SHOTS.lakePalace },
        { name: 'Reception', date: '2027-11-28', time: '19:30', where: '7:30 pm, at Jagmandir island', note: 'Dinner on the island, music on the water, and the boats home under the stars.', photo: SHOTS.lakePalace },
      ],
      photos: { hero: SHOTS.lakePalace, venue: SHOTS.lakePalace, rsvp: SHOTS.lakePalace, bless: SHOTS.sunsetTree, gallery: [SHOTS.twirl, SHOTS.embrace, SHOTS.bazaar, SHOTS.lodhi] },
    },
  },
  {
    id: 'aangan',
    name: 'Diya Aangan',
    blurb: 'Pull the rope and a dark haveli courtyard lights up with diyas.',
    tradition: 'Haveli courtyard wedding · Jaipur',
    layout: 'veil',
    bespoke: 'aangan',
    tour: 'The guest pulls a rope to light a dark haveli courtyard with diyas, then finds the invitation in a painted arch, each function on a scroll that unrolls, the couple behind parting trees, photos hanging in the courtyard and the RSVP under a night sky. The sample is a wedding at Samode Haveli in Jaipur, with the names in Devanagari, a line on where out-of-town guests can stay, and notes on wearing colour, dal baati at the Sangeet and a puppet show for children at the Mehendi.',
    cover: '/site-art/aangan/cover.webp',
    theme: { bg: '#14100c', raised: '#21190f', accent: '#d8a957', text: '#f7eedc', soft: '#eab0b8', display: CORMORANT, script: GREAT_VIBES },
    demo: {
      couple: ['Naina', 'Dev'],
      nativeNames: 'नैना संग देव',
      families: ['Naina’s family', 'Dev’s family'],
      parents: ['Daughter of Smt. Rekha and Shri Alok Mathur, granddaughter of Late Shri Har Prasad Mathur', 'Son of Smt. Usha and Shri Vinod Bhandari, grandson of Smt. Shanti Devi Bhandari'],
      compliments: ['Shri Pramod Mathur and family (Tauji-Taiji)', 'Smt. Lata Saxena and family (Mausi)', 'Shri Rakesh Bhandari and family (Chacha-Chachi)'],
      notes: [
        'Wear colour. The courtyard is lit with diyas, and jewel tones glow in it.',
        'Cars drop guests at the Gangapole gate; the last few steps through the bazaar are on foot.',
        'Every meal is Rajasthani and vegetarian, with dal baati at the Sangeet.',
        'February nights in Jaipur turn cold after sunset. Bring a shawl for the pheras.',
        'Children are welcome at every function, and there is a puppet show for them at the Mehendi.',
      ],
      city: 'Jaipur',
      venue: 'Samode Haveli, Gangapole, Jaipur',
      stay: 'Rooms for out-of-town guests are held at the haveli and at Alsisar Haveli nearby until 1 January 2028.',
      invite: 'With the blessings of our elders, our two families invite you to light the diyas with us at our wedding.',
      note: 'The courtyard is only full once you are in it. Come early, stay late, and dance with our grandmothers.',
      rsvpBy: '10 January',
      music: song('lamhon-1'),
      story: [
        { year: '2022', title: 'The wrong train', body: 'He boarded the Ajmer Shatabdi by mistake, she had the seat he thought was his, and neither of them got off at the right station.', photo: SHOTS.silhouette },
        { year: '2024', title: 'Kite season', body: 'Two Makar Sankrantis on her family’s terrace in the walled city, and he still cannot fly a patang.', photo: SHOTS.embrace },
        { year: '2026', title: 'At Panna Meena', body: 'He asked on the stepwell steps at Amer at sunrise, with his sister filming from behind a pillar.', photo: SHOTS.ring },
      ],
      mainEvent: 3,
      events: [
        { name: 'Mehendi', date: '2028-02-10', time: '16:00', where: '4 pm, in the haveli courtyard', note: 'Henna, Langa singers and too much chai. Wear green.', photo: SHOTS.bazaar },
        { name: 'Haldi', date: '2028-02-11', time: '10:00', where: '10 am, by the pool', note: 'Turmeric gets everywhere, so wear yellow you won’t miss.', photo: SHOTS.embrace },
        { name: 'Sangeet', date: '2028-02-11', time: '19:30', where: '7:30 pm, in the Sheesh Mahal', note: 'Both families have rehearsed. Nobody is ready.', photo: SHOTS.twirl },
        { name: 'Shaadi', date: '2028-02-12', time: '18:30', where: '6:30 pm baraat, pheras by the courtyard fire', note: 'The baraat sets out from the Gangapole gate. Seven pheras under the stars.', photo: SHOTS.ring },
        { name: 'Reception', date: '2028-02-13', time: '19:30', where: '7:30 pm, on the terrace lawns', note: 'Dinner by lamplight, then the dance floor.', photo: SHOTS.silhouette },
        { name: 'Vidaai', date: '2028-02-14', time: '10:00', where: '10 am, at the haveli gate', note: 'Come and see Naina off. Bring tissues.', photo: SHOTS.diyaLedge },
      ],
      photos: { hero: SHOTS.twirl, venue: SHOTS.amerCourt, rsvp: SHOTS.diyaLedge, bless: SHOTS.diyaLedge, gallery: [SHOTS.embrace, SHOTS.bazaar, SHOTS.silhouette, SHOTS.ring] },
    },
  },
  {
    id: 'nightcall',
    name: 'Night Call',
    blurb: 'A rainy city at night, a searchlight in the sky and a save-the-night card.',
    tradition: 'Comic noir wedding · Mumbai',
    layout: 'veil',
    bespoke: 'nightcall',
    tour: 'It plays as comic noir scenes: the title over a rainy city at night, a searchlight throwing two linked rings on the clouds, then the save-the-night date and a letter from the families. Theme music plays as the site opens. The sample is a Mumbai wedding at Taj Lands End on Bandstand with Shri Ganeshaya Namah at the top, a reception on a rooftop terrace, and notes on valet and the sea breeze after dark. It suits a couple who love graphic novels and want an invite that feels like the opening of a film.',
    cover: '/microsites/nightcall/cover.webp',
    theme: { bg: '#140a12', raised: '#21101b', accent: '#ff3b4a', text: '#f4e9ee', soft: '#ffd3d8', display: '"Oswald", Impact, sans-serif', script: CORMORANT },
    demo: {
      invocation: '|| Shri Ganeshaya Namah ||',
      music: THEME,
      couple: ['Kabir', 'Anaya'],
      families: ['The Malhotra family', 'The Desai family'],
      parents: ['Son of Mrs. Neeta and Mr. Sanjay Malhotra', 'Daughter of Mrs. Rekha and Mr. Arvind Desai'],
      city: 'Mumbai',
      venue: 'Taj Lands End, Bandstand, Bandra West, Mumbai',
      invite: 'Together with their families, Mr. Sanjay and Mrs. Neeta Malhotra and Mr. Arvind and Mrs. Rekha Desai request the honour of your presence at the wedding of their children.',
      note: 'The city has seen a lot of nights. This is the one we want you there for. Come early, stay late, and answer the call.',
      notes: [
        'Valet parking is at the main porch of the hotel on Bandstand.',
        'The sea breeze picks up after dark. Bring a shawl for the wedding lawns.',
        'Children are welcome at every function.',
      ],
      rsvpBy: '1 February',
      story: [
        { year: '2019', title: 'Two umbrellas, one bus stop', body: 'A July downpour in Bandra, one broken umbrella and the longest wait for the 220 bus.', photo: COUPLE },
        { year: '2026', title: 'Lights over the sea link', body: 'He asked on the promenade as the city lights came on, with both families pretending to jog past.', photo: COUPLE },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-02-18', time: '11:00', where: '11 am, on the poolside lawns', note: 'Turmeric, marigolds and a lot of laughing.', photo: SHOTS.marigold },
        { name: 'Mehendi', date: '2027-02-18', time: '16:00', where: '4 pm, in the courtyard', note: 'Henna, chai and the first round of family stories.', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-02-19', time: '20:00', where: '8 pm, in the ballroom', note: 'Both families take the floor. Rehearsals were optional.', photo: SHOTS.diyaLedge },
        { name: 'Wedding', date: '2027-02-20', time: '19:00', where: '7 pm, on the sea-facing lawns', note: 'Seven pheras under the night sky, then dinner by the sea.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-02-21', time: '20:00', where: '8 pm, on the rooftop terrace', note: 'Dinner, music and one last dance over the city.', photo: SHOTS.sunsetTree },
      ],
      photos: { hero: COUPLE, venue: SHOTS.diyas, rsvp: SHOTS.diyaLedge, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'webline',
    name: 'Comic Line',
    blurb: 'A comic-book issue: a skyscraper cover, panel pages and a comic burst where you tap.',
    tradition: 'Comic-book wedding · Bengaluru',
    layout: 'veil',
    bespoke: 'webline',
    tour: 'It reads as a comic book: a skyscraper cover, an inside cover with the invocation and blessings, then panel pages for the couple, how they met, the functions, the family and a letter from the families. A comic sound-effect burst pops wherever the guest taps, and theme music plays. The sample is a Bengaluru wedding at ITC Gardenia with a Mehendi in the courtyard, notes on basement parking and mild March evenings, and wording in which the two families’ children team up for life.',
    cover: '/microsites/webline/cover.webp',
    theme: { bg: '#0b1d5c', raised: '#132a78', accent: '#ff4a5e', text: '#f7f1e3', soft: '#f4dfa0', display: '"Bangers", Impact, sans-serif', script: CORMORANT },
    demo: {
      invocation: '|| Shri Ganeshaya Namah ||',
      music: THEME,
      couple: ['Aarav', 'Ishita'],
      families: ['The Rao family', 'The Bansal family'],
      parents: ['Son of Mrs. Lata and Mr. Prakash Rao', 'Daughter of Mrs. Kavita and Mr. Manoj Bansal'],
      city: 'Bengaluru',
      venue: 'ITC Gardenia, Residency Road, Bengaluru',
      invite: 'Mr. Prakash and Mrs. Lata Rao and Mr. Manoj and Mrs. Kavita Bansal request the honour of your presence as their children team up for life.',
      note: 'Every hero needs a crew. Ours is you. Come for the vows, stay for the dancing, and bring your best rooftop moves.',
      notes: [
        'Parking is in the hotel basement, entry from Residency Road.',
        'Bengaluru evenings in March are mild. No shawls needed, dancing shoes are.',
        'Children are welcome at every function.',
      ],
      rsvpBy: '15 February',
      story: [
        { year: '2020', title: 'Crossed paths', body: 'Two people reaching for the last copy of the same comic in a Church Street bookshop. Neither let go.', photo: COUPLE },
        { year: '2026', title: 'The question', body: 'He asked on a rooftop under a full moon, with a banner his cousins held upside down.', photo: COUPLE },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-03-04', time: '11:00', where: '11 am, at the garden terrace', note: 'Turmeric, marigolds and a lot of laughing.', photo: SHOTS.marigold },
        { name: 'Mehendi', date: '2027-03-04', time: '16:00', where: '4 pm, in the courtyard', note: 'Henna, music and a long golden afternoon.', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-03-05', time: '20:00', where: '8 pm, in the ballroom', note: 'Choreography is optional. Dancing is not.', photo: SHOTS.diyaLedge },
        { name: 'Wedding', date: '2027-03-06', time: '19:00', where: '7 pm, in the grand hall', note: 'Seven vows, then one very good party.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-03-07', time: '20:00', where: '8 pm, on the rooftop', note: 'Dinner under the open sky, then one last dance.', photo: SHOTS.sunsetTree },
      ],
      photos: { hero: COUPLE, venue: SHOTS.diyas, rsvp: SHOTS.diyaLedge, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'forgeheart',
    name: 'Forge Heart',
    blurb: 'A steel and copper heart that builds itself, plate by plate, as you scroll.',
    tradition: 'Engineered tech wedding · New Delhi',
    layout: 'veil',
    bespoke: 'forgeheart',
    tour: 'A steel and copper heart that builds itself plate by plate as the guest scrolls, rising past a twisted glass tower to its sky ballroom. Theme music plays as the site opens. The sample is a Delhi wedding at The Leela Palace in Chanakyapuri, with a letter from the couple about two neighbouring families becoming one, a Mehendi in the courtyard and a note on light fabrics for warm April evenings.',
    cover: '/microsites/forgeheart/cover.webp',
    theme: { bg: '#16191e', raised: '#21252c', accent: '#d9b36a', text: '#efe8da', soft: '#c9ced6', display: '"Cinzel", Georgia, serif', script: CORMORANT },
    demo: {
      invocation: '|| Shri Ganeshaya Namah ||',
      music: THEME,
      couple: ['Vivaan', 'Meera'],
      families: ['The Khanna family', 'The Arora family'],
      parents: ['Son of Mrs. Pooja and Mr. Rajiv Khanna', 'Daughter of Mrs. Nisha and Mr. Sameer Arora'],
      city: 'New Delhi',
      venue: 'The Leela Palace, Chanakyapuri, New Delhi',
      invite: 'Mr. Rajiv and Mrs. Pooja Khanna and Mr. Sameer and Mrs. Nisha Arora, with the love of both families, request the honour of your presence at the wedding of their children.',
      note: 'Two families who once lived a few streets apart are about to become one very loud household. Come as you are, and stay as long as the music does.',
      notes: [
        'Valet parking is at the hotel porch on Diplomatic Enclave.',
        'Delhi evenings in April are warm. Light fabrics for the lawns.',
        'Children are welcome at every function.',
      ],
      rsvpBy: '1 April',
      story: [
        { year: '2018', title: 'First contact', body: 'A college robotics fest, one borrowed soldering iron and a project that only worked when both of them held it.', photo: COUPLE },
        { year: '2026', title: 'Systems go', body: 'He asked in the workshop where they met, with a ring the robot was supposed to hand over and dropped.', photo: COUPLE },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-04-15', time: '11:00', where: '11 am, at the garden terrace', note: 'Turmeric, marigolds and a lot of laughing.', photo: SHOTS.marigold },
        { name: 'Mehendi', date: '2027-04-15', time: '16:00', where: '4 pm, in the courtyard', note: 'Henna, music and a long golden afternoon.', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-04-16', time: '20:00', where: '8 pm, in the ballroom', note: 'Choreography is optional. Dancing is not.', photo: SHOTS.diyaLedge },
        { name: 'Wedding', date: '2027-04-17', time: '19:00', where: '7 pm, in the grand hall', note: 'Seven vows, then one very good party.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-04-18', time: '20:00', where: '8 pm, on the rooftop', note: 'Dinner under the open sky, then one last dance.', photo: SHOTS.sunsetTree },
      ],
      photos: { hero: COUPLE, venue: SHOTS.diyas, rsvp: SHOTS.diyaLedge, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'vicenights',
    name: 'Neon Beach',
    blurb: 'Golden hour on a beach turns to neon night as you scroll.',
    tradition: 'Neon beach-party wedding · Goa',
    layout: 'veil',
    bespoke: 'vicenights',
    tour: "Golden hour on a beach turns to neon night as the guest scrolls, with a countdown to the day and answers to guests' questions. The sample is a Goa wedding at a hall in Candolim, with the couple's song from YouTube, a Mehendi in the courtyard and one simple dress-code note for every function. It suits a beach wedding with a playful, after-dark feel.",
    cover: '/microsites/vicenights/cover.webp',
    theme: { bg: '#1a0b24', raised: '#2b1240', accent: '#ff4f9a', text: '#fff1dc', soft: '#e9d3c2', display: '"Anton", Impact, sans-serif', script: CORMORANT },
    demo: {
      invocation: '|| Shri Ganeshaya Namah ||',
      couple: ['Bhupen', 'Kiara'],
      families: ['The Mehra family', 'The Kapoor family'],
      parents: ['Son of Mrs. Sunita and Mr. Rakesh Mehra', 'Daughter of Mrs. Anjali and Mr. Vikram Kapoor'],
      city: 'Goa',
      venue: 'The Grand Hall, Candolim, Goa',
      invite: 'With the love of both families, Mr. Rakesh and Mrs. Sunita Mehra and Mr. Vikram and Mrs. Anjali Kapoor invite you to celebrate the wedding of their children.',
      note: 'Two families who once lived a few streets apart are about to become one very loud household. Come as you are, and stay as long as the music does.',
      notes: [
        'Each function has a dress code where it matters. For everything else, festive and comfortable wins.',
        'Valet parking is available at every venue.',
        'Children are welcome at every function.',
      ],
      rsvpBy: '10 January',
      music: clipLink('W4VTq0sa9yg', 60, 95),
      story: [
        { year: '2017', title: 'A few streets apart', body: 'Grew up a few streets apart, took the long way round, and finally teamed up for good.', photo: COUPLE },
        { year: '2026', title: 'The main quest', body: 'He asked on the beach at sunset: ten years of side quests, and this was the main one.', photo: COUPLE },
      ],
      mainEvent: 3,
      events: [
        { name: 'Haldi', date: '2027-02-12', time: '11:00', where: '11 am, on the garden terrace', note: 'Turmeric, marigolds and a lot of laughing. Wear sunshine yellow, nothing you’d mind staining.', photo: SHOTS.marigold },
        { name: 'Mehendi', date: '2027-02-12', time: '16:00', where: '4 pm, in the courtyard', note: 'Henna, music and a long golden afternoon.', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-02-13', time: '20:00', where: '8 pm, in the ballroom', note: 'Choreography is optional. Dancing is not.', photo: SHOTS.diyaLedge },
        { name: 'Wedding', date: '2027-02-14', time: '19:00', where: '7 pm, in The Grand Hall', note: 'Seven vows, then one very good party.', photo: SHOTS.diyas },
        { name: 'Reception', date: '2027-02-15', time: '20:00', where: '8 pm, on the rooftop', note: 'Dinner under the open sky, then one last dance. Black tie with a splash of pink.', photo: SHOTS.sunsetTree },
      ],
      photos: { hero: COUPLE, venue: SHOTS.diyas, rsvp: SHOTS.diyaLedge, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'engagement',
    name: 'Instant Love',
    blurb: 'A camera prints your photo, a ring box opens on a calendar and an envelope unties.',
    tradition: 'Engagement · Instant camera',
    layout: 'veil',
    bespoke: 'engagement',
    tour: 'It plays as four cards on a crimson ground. An instant camera prints the couple’s photo under their names, a photo strip and a hand-drawn calendar with the engagement date circled slide up from behind an open ring box, a ribboned envelope unties when tapped and slides out a letter that becomes the last card, and a timeline shows the day’s functions with their times. The sample is an engagement in Bhayandar with a morning Vidhi and a Ring ceremony at 11 AM, a light-colours dress code and a closing line for guests. It suits a couple who want an engagement invitation that feels like opening a gift.',
    cover: '/microsites/engagement/cover.webp',
    theme: { bg: '#2a0306', raised: '#3d0710', accent: '#f0178a', text: '#ffffff', soft: '#f6d7e4', display: '"Lora", Georgia, serif', script: '"Waterfall", cursive' },
    demo: {
      invocation: '',
      couple: ['Divya', 'Raj'],
      families: ['The Agarwal family', 'The Shah family'],
      parents: ['Daughter of Mrs. Anita and Mr. Suresh Agarwal', 'Son of Mrs. Meena and Mr. Dinesh Shah'],
      city: 'Bhayandar',
      venue: 'Agarwal Ground, Bhayandar(West)',
      invite: 'See you at engagement ceremony',
      note: 'We can’t wait to celebrate with you',
      notes: ['Dress Code: Light colors'],
      rsvpBy: '1 February',
      story: [],
      mainEvent: 1,
      events: [
        { name: 'Vidhi', date: '2027-02-14', time: '09:00', where: '9 am, at the ground', note: 'The family rituals before the ring ceremony.', photo: SHOTS.marigold },
        { name: 'Ring ceremony', date: '2027-02-14', time: '11:00', where: '11 am, on the stage', note: 'The rings, the blessings and the first photographs.', photo: SHOTS.diyas },
      ],
      photos: { hero: COUPLE, venue: SHOTS.diyas, rsvp: SHOTS.diyaLedge, bless: SHOTS.marigold, gallery: [] },
    },
  },
  {
    id: 'seal',
    name: 'Maroon Seal',
    blurb: 'An embossed maroon envelope sealed in wax, a torn-paper date and a dress-code carousel.',
    tradition: 'Wedding · Envelope and wax seal',
    layout: 'veil',
    bespoke: 'seal',
    tour: 'It opens on an embossed maroon envelope closed with a wax seal carrying the couple’s initials, and a tap breaks the seal in a ring of sparks. The invitation then scrolls on cream paper with a floral mandap, a maroon page with the families’ welcome, a torn paper the guest peels back to reveal the wedding dates, a countdown, the bride and the groom each in an arch with their parents, and a list of celebrations with their dates and venues. A swipeable dress-code carousel shows what to wear for each function, and the RSVP form with the hosts’ phone numbers closes the site. The sample is an Udaipur wedding with a Mehendi, Sangeet, Haldi, Phere and Reception.',
    cover: '/site-art/seal/cover.webp',
    theme: { bg: '#5a0f24', raised: '#6d1730', accent: '#c9a45c', text: '#f7ecdc', soft: '#e8c9a0', display: CORMORANT, script: CORMORANT },
    demo: {
      invocation: 'Shree Ganeshaay Namah',
      music: clipLink('33KXK3bAq-I', 169),
      couple: ['Aarohi', 'Kabir'],
      families: ['The Mehra family', 'The Khanna family'],
      parents: ['Daughter of Mrs. Anita and Mr. Rajiv Mehra, granddaughter of Mrs. Shanti Devi and Late Shri Harbans Mehra', 'Son of Mrs. Meera and Mr. Vikram Khanna, grandson of Mrs. Kamla Devi and Shri Jagdish Khanna'],
      city: 'Udaipur',
      venue: 'Pichola Mahal, Udaipur',
      invite: 'we invite you to celebrate our wedding',
      note: 'We can’t wait to celebrate with you.',
      notes: [],
      rsvpBy: '',
      story: [],
      meet: [
        { bio: 'Aarohi paints, travels and never says no to a second dessert. She says yes to Kabir and to every sunrise by the lake.', photo: SHOTS.twirl },
        { bio: 'Kabir is a quiet planner with a loud laugh. He found his favourite person on a rainy Tuesday and has been grinning since.', photo: SHOTS.embrace },
      ],
      dress: [
        { event: 'Mehendi', look: 'Pastel greens and yellows', colors: ['#a8c686', '#f2d16b'] },
        { event: 'Sangeet', look: 'All that glitters', colors: ['#d4af37', '#c0c0c0'] },
        { event: 'Reception', look: 'Black tie with a touch of gold', colors: ['#1c1c1c', '#c9a45c'] },
      ],
      rsvpContact: { names: ['Anita Mehra', 'Vikram Khanna'], phones: ['+91 98765 43210'] },
      mainEvent: 3,
      events: [
        { name: 'Mehendi', date: '2027-02-12', time: '15:00', where: '3 pm', note: '', photo: SHOTS.henna },
        { name: 'Sangeet', date: '2027-02-12', time: '20:00', where: '8 pm', note: '', photo: SHOTS.diyaLedge },
        { name: 'Haldi', date: '2027-02-13', time: '10:00', where: '10 am', note: '', photo: SHOTS.marigold },
        { name: 'Phere', date: '2027-02-13', time: '20:00', where: '8 pm', note: '', photo: SHOTS.lakePalace },
        { name: 'Reception', date: '2027-02-14', time: '19:30', where: '7:30 pm', note: '', photo: SHOTS.diyas },
      ],
      photos: { hero: SHOTS.lakePalace, venue: SHOTS.lakePalace, rsvp: SHOTS.lakePalace, bless: SHOTS.marigold, gallery: [] },
    },
  },
]
// The sample functions move with today: the first about four months out, the gaps between them kept. The worker
// refuses dates more than a year ahead, so fixed sample dates would one day stop a couple publishing a sample as it is.
for (const l of LOOKS) {
  const first = Math.min(...l.demo.events.map((e) => Date.parse(e.date)))
  const days = Math.round((Date.now() + 120 * 864e5 - first) / 864e5)
  for (const e of l.demo.events) e.date = new Date(Date.parse(e.date) + days * 864e5).toISOString().slice(0, 10)
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
// The start as the venue's wall time, YYYYMMDDTHHMMSS, in the site's zone (Content.zone); dates.ts zoned() reads it.
const ist = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`
// "Friday, 10 December 2027" from 2027-12-10.
const longDate = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`)
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
// "7:30 pm" from 19:30.
const clock = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}
// Three hours after the start, for the calendar entry.
const plus3h = (date: string, time: string) => {
  const d = new Date(`${date}T${time}:00Z`)
  d.setUTCHours(d.getUTCHours() + 3)
  return d.toISOString().slice(0, 16).replace(/[-:]/g, '') + '00'
}

// A real calendar day and clock time: the shape alone lets 2027-02-31 or 25:61 through, and those make Date throw
// (toISOString) or print "undefined" in Safari.
const realDate = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`)
  return /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(t.getTime()) && t.toISOString().startsWith(d)
}
const realTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)

export function toDesign(look: Look, c: Content = look.demo): Design {
  const { demo, ...rest } = look
  const at = <T,>(xs: T[], i: number) => xs[i % xs.length]
  // A couple's site never shows the sample couple: a place they left empty that the sample fills with the
  // strangers gets the couple's own photos, or else the design's places and things.
  const own = c !== demo
  const mine = [c.photos.hero, c.photos.venue, ...c.photos.gallery].filter((p): p is Photo => !!p)
  const places = [...new Set([demo.photos.hero, demo.photos.venue, demo.photos.rsvp, demo.photos.bless, demo.photos.finale, ...demo.photos.gallery, ...demo.events.map((e) => e.photo)])].filter((p): p is Photo => !!p && !PEOPLE.has(p))
  const fill = <P extends Photo | undefined>(p: P, i = 0): P => (own && p && PEOPLE.has(p) ? (at(mine.length ? mine : places.length ? places : [SHOTS.marigold], i) as P) : p)
  const venueMap = mapsUrl(c.venue.trim() || c.city)
  const today = new Date().toISOString().slice(0, 10)
  return {
    ...rest,
    ...c,
    theme: { ...rest.theme, ...(c.style?.text && { text: c.style.text }), ...(c.style?.accent && { accent: c.style.accent }) },
    // A blank family is named after its side, so the RSVP never offers an empty choice; no venue yet shows the city.
    families: c.families.map((f, i) => f.trim() || `${c.couple[i]}’s family`) as [string, string],
    venue: c.venue.trim() || c.city,
    // No RSVP form, so no "Reply by" pointing at it.
    rsvpBy: c.hide?.includes('rsvp') ? '' : c.rsvpBy,
    meet: c.meet?.map((m, i) => ({ name: c.couple[i] ?? '', bio: m.bio, own: !!m.photo, photo: m.photo ?? fill(demo.meet?.[i]?.photo ?? at(demo.photos.gallery, i) ?? demo.photos.hero, i) })),
    story: c.story.map((s, i) => ({ ...s, photo: s.photo ?? fill((at(demo.story, i)?.photo ?? demo.photos.hero)!, i) })),
    events: c.events.map((e, i) => {
      const date = realDate(e.date) ? e.date : today
      const time = realTime(e.time) ? e.time : '10:00'
      // The samples point every event at their one venue; a couple's event has directions only if they gave some.
      const given = e.map?.trim() ?? ''
      const link = /^https?:\/\//i.test(given)
      const map = own && e.map !== undefined ? (link ? given : mapsUrl(given) || undefined) : venueMap || undefined
      // "In the haveli courtyard" alone would hide the start time; words with a time in them ("7 pm onwards",
      // "Morning, as per muhurat") replace it.
      const when = !e.where ? clock(time) : /\p{Nd}|^(early |late )?(morning|afternoon|evening|night|midnight|dawn)\b/iu.test(e.where) ? e.where : `${clock(time)}, ${e.where}`
      // A guest in another time zone also sees the time on their own clock, in every design, as every design shows `time`.
      const theirs = typeof window === 'object' ? guestTime(ist(date, time), c.zone) : ''
      const live = /^https:\/\/\S+$/i.test(e.live?.trim() ?? '') ? e.live!.trim() : undefined
      return { id: e.id ?? `e${i}`, script: e.script?.trim() || undefined, where: e.where?.trim() || undefined, name: e.name, date: longDate(date), start: ist(date, time), end: plus3h(date, time), time: theirs ? `${when} (${theirs} your time)` : when, note: e.note, map, place: link ? undefined : given || undefined, live, photo: e.photo ?? fill(at(demo.events, i).photo!, i) }
    }),
    mainEvent: c.mainEvent === undefined ? undefined : (c.events[c.mainEvent]?.id ?? `e${c.mainEvent}`),
    hero: c.photos.hero ?? fill(demo.photos.hero!),
    venuePhoto: c.photos.venue ?? fill(demo.photos.venue!),
    rsvpPhoto: c.photos.rsvp ?? fill(demo.photos.rsvp!, 1),
    blessPhoto: c.photos.bless ?? fill(demo.photos.bless!, 2),
    finale: c.photos.finale ?? fill(demo.photos.finale, 3),
    symbol: c.photos.symbol,
    // A couple's gallery is only their own photos: the design's would show up among their story as if theirs.
    gallery: own ? c.photos.gallery : demo.photos.gallery,
    // Ganesha's emblem stays only on a site that invokes him.
    emblem: own && rest.emblem === 'ganesha' && !invokesGanesh(c.invocation) ? undefined : rest.emblem,
  }
}

// An invocation that names Ganesh, in the scripts the site is written in.
// His names and the shlokas that call on him without naming him (Vakratunda Mahakaya, Gajanana, Ekadanta...).
export const invokesGanesh = (s = '') =>
  /ganesh|ganpat|ganapat|vinayak|vakratund|gajanan|lambodar|ekadant|gajmukh|gajamukh|गणेश|गणप|विनायक|वक्रतुण्ड|वक्रतुंड|गजानन|लम्बोदर|लंबोदर|एकदन्त|एकदंत|गजमुख|ગણેશ|ગણપ|વિનાયક|વક્રતુંડ|ગજાનન|લંબોદર|એકદંત|ਗਣੇਸ਼|ਗਣਪਤ|விநாயக|கணேச|கணபதி|பிள்ளையார்|వినాయక|గణేశ|గణపతి|ಗಣೇಶ|ಗಣಪತಿ|വിനായക|ഗണപതി/i.test(s)
// A Google Maps search for a place; blank when there is no place to search for.
// Each function's id in a link (?events=sangeet,wedding): its name in plain lowercase letters and dashes, or the
// function's own stored id when the name has no Latin letters (a function named in Gujarati or Hindi), so the link
// keeps pointing at it when other functions are added, moved or removed. An id already taken by an earlier function
// (two called Reception) gets the stored id added, so every function has a link of its own.
const latinId = (name: string) => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export function linkIds(events: { id?: string; name: string }[]) {
  const seen = new Set<string>()
  return events.map((e, i) => {
    const own = (e.id ?? `e${i}`).toLowerCase()
    const base = latinId(e.name) || own
    const id = seen.has(base) ? `${base}-${own}` : base
    seen.add(id)
    return id
  })
}
// Whether a link's ids pick the i-th function. Guest passes sent before stored ids were used named a function with
// no Latin letters f1, f2... by its place in the list, and those links still work.
export const picked = (ids: string[], events: { name: string }[], links: string[], i: number) => ids.includes(links[i]) || (!latinId(events[i].name) && ids.includes(`f${i + 1}`))
export const mapsUrl = (q: string) => (q.trim() ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q.trim())}` : '')
export const mainOf = (d: Design) => d.events.find((e) => e.id === d.mainEvent) ?? d.events[1] ?? d.events[0]
export const lookById = (id: string) => LOOKS.find((l) => l.id === id)
export const DESIGNS = LOOKS.map((l) => toDesign(l))
// Trailing slashes, as GitHub Pages serves each page from <path>/index.html (vite.config.ts writes them).
export const designPath = (d: { id: string }) => `/websites/${d.id}/`
// Page titles, shared by the app and the static copies the build writes (vite.config.ts), so search sees one title.
export const WEBSITES_TITLE = 'Free Indian Wedding Website with RSVP for Each Function'
export const designKind = (d: { tradition: string }) => {
  const t = d.tradition.split(' · ')[0]
  return /wedding/i.test(t) ? t : `${t} wedding`
}
// The words a search engine reads on a sample design's page: the site itself is the fictional couple's, and its
// own heading only appears once a guest opens the gate (WeddingSite.tsx).
export function designIntro(d: Pick<Design, 'id' | 'name' | 'tradition' | 'blurb' | 'couple' | 'city' | 'events'>) {
  const names = d.events.map((e) => e.name)
  return {
    heading: PAID_SITES.includes(d.id) ? `${d.name}: a ${designKind(d)} website, ₹49` : `${d.name}: a free ${designKind(d)} website`,
    body: `${d.blurb} The live sample is ${d.couple[0]} and ${d.couple[1]}'s site: their story, ${and(names)} with times and add to calendar, the venue in ${d.city} on a map, RSVP and guest blessings. Make it yours with your own names, functions and photos, then send one link to every guest on WhatsApp, or a link per function for guests invited to only some. It is free, and stays online until 5 days after your last function, or longer if you keep it (90 days for ₹49, forever with Premium ₹149).`,
  }
}
const and = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0])
// What a guest finds on a design, in words, for the static copy of its page (vite.config.ts). Read from the design's
// own settings, so it can't name a section the design doesn't have.
export function designTour(d: Design) {
  if (d.bespoke) return d.tour ?? d.blurb
  const open = d.gate === 'trifold' ? `It opens as a tri-fold card whose side flaps fold away${d.emblem ? `, with ${SYMBOLS[d.emblem]} at the top` : ''}` : 'It opens on carved doors the guest taps open'
  const hero = { veil: 'the names over a full-width photograph', split: 'a photograph beside a paper panel with the names', arch: 'a photograph in a tall arch above the names' }[d.layout]
  const parts = [
    d.elephants && 'two caparisoned elephants either side of the save-the-date',
    d.dateReveal && 'a date the guest reveals with a tap',
    d.story.length > 0 && `the story in ${d.story.length} ${{ polaroids: 'scattered polaroids', carousel: 'chapter cards to swipe', rail: 'hanging frames' }[d.storyStyle ?? 'rail']}`,
    `${d.events.length} functions ${d.cards === 'timeline' ? 'on a timeline' : d.cards === 'cusp' ? 'on scalloped arch cards' : 'on arch-topped cards'}`,
    !!d.meet?.length && 'a letter from each of the couple',
    !!d.compliments?.length && 'a "with best compliments from" scroll',
    d.closing === 'countdown' ? 'a countdown to close' : d.closing === 'garden' ? 'a closing photograph beside the sign-off' : 'a thank-you over the opening photograph to close',
  ].filter((x): x is string => !!x)
  return `${d.tour ? `${d.tour} ` : ''}${open}, then ${hero}. Inside: ${and(parts)}.${d.music ? " The couple's song starts as the site opens." : ''}`
}
// Website designs that cost ₹49 (DESIGN_PRICE in src/price.ts); the Worker's PAID_SITES is the same list.
export const PAID_SITES = ['aangan', 'mahal', 'rajwada', 'shehar-sketch', 'peeli-gaadi']
export const designTitle = (d: { id: string; name: string; tradition: string }) => `${d.name}: ${PAID_SITES.includes(d.id) ? '' : 'Free '}${designKind(d).replace(/\b[a-z]/g, (c) => c.toUpperCase())} Website`
export const designByPath = (path: string) => DESIGNS.find((d) => d.id === path.split('/')[2])
// Go to another page of the app without loading it again (App.tsx listens for popstate).
export const go = (path: string) => {
  history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
}

// A UPI ID (VPA): letters, digits, dots, hyphens and underscores, an @, then the bank's handle in letters
// (worker/src/index.ts keeps the same rule).
export const UPI_ID = /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}$/
// The payment link a UPI app opens, and the QR holds. No amount: the guest chooses.
export const upiLink = (s: { upi: string; name: string }) => `upi://pay?pa=${encodeURIComponent(s.upi)}&pn=${encodeURIComponent(s.name)}&cu=INR`
