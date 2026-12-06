import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import trSheharSketch from './tr/shehar-sketch-save-the-date'
import trGulabiHaveli from './tr/gulabi-haveli-save-the-date'
import trSafar from './tr/safar-save-the-date'
import trKamalJhoola from './tr/kamal-jhoola-save-the-date'
import trPeeliGaadi from './tr/peeli-gaadi-save-the-date'
import trLalLehenga from './tr/lal-lehenga-save-the-date'
import { faces as sheharFaces } from './faces/shehar-sketch'

// Six animated English save-the-date cards, each the owner's own video: the editor's preview plays the video with
// its words taken out and types the words back in on cue (Motion video, motion.ts), so every word stays editable and
// translatable. Image and print downloads and gallery previews are the video's last frame with the words typed on it;
// the video download plays it all, with the video's own music (music.m4a, its original soundtrack; Lal Lehenga's
// original is silent, so it has none).

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
const src = (folder: string, file: string) => `${BASE}templates/${folder}/${file}`
// story band top and bottom in 540x960 px (bottom measured up from the foot), print band likewise on the 540x756 print art.
const page = (folder: string, top: number, bottom: number, print: [number, number], motion: Page['motion'], more: Partial<Page> = {}): Page => ({
  src: src(folder, '1.jpg'),
  print: { src: src(folder, '1-print.jpg'), top: print[0], bottom: print[1] },
  top,
  bottom,
  head: 'lang',
  size: 1,
  motion: { video: src(folder, '1.mp4'), music: src(folder, 'music.m4a'), ...motion },
  ...more,
})
const art = (folder: string, widths: Record<string, number>, lettered: Record<string, Partial<Ornaments[string]>> = {}): Ornaments =>
  Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { src: src(folder, `${k}.png`), w, ...lettered[k] }]))

const None = () => null
const safe = { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } }
const look = (id: string, sky: string, text: string, heading: string, fonts: Design['fonts'], accent = heading) => ({
  id,
  sky,
  colors: { title: heading, heading, text, accent, muted: text },
  fonts,
  type: { body: 1, heading: 1, lists: 'left' as const },
  Top: None,
  Bottom: None,
  safe,
})
const marcellus = '"Marcellus", serif'
const cinzel = '"Cinzel", serif'
const delafield = '"Mrs Saint Delafield", cursive'
const inspiration = '"Inspiration", cursive'
const crimson = '"Crimson Pro", serif'
const engagement = '"Engagement", cursive'
const gilda = '"Gilda Display", serif'
const bodoni = '"Bodoni Moda", serif'
const allison = '"Allison", cursive'
const cormorant = '"Cormorant Garamond", serif'
const pinyon = '"Pinyon Script", cursive'
const josefin = '"Josefin Sans", sans-serif'
const montserrat = '"Montserrat", sans-serif'

export const designs: Design[] = [
  {
    ...look('shehar-sketch', '#f5eee0', '#5a0a14', '#5a0a14', { title: cinzel, heading: marcellus, body: marcellus, names: delafield }),
    type: { body: 1, heading: 1, lists: 'left', script: 1.6, faceTracking: '0.05em' },
    // KS: the monogram's letters (typed initials once the names change); heart: an empty heart a date is written in.
    ornaments: art('shehar-sketch', { mono: 2.05, heart: 3.4 }, { mono: { lang: 'en' }, heart: { ink: '#0f2459' } }),
    pages: [
      page('shehar-sketch', 222, 545, [100, 471], {
        lead: 0.97,
        start: [6.87, 8.73, 9.07],
        pace: [150, 25],
        intro: [
          { box: [60, 240, 420, 80], at: [1.13, 4.3] },
          { box: [60, 240, 420, 40], at: [4.63, 6.13] },
        ],
        faces: { ...sheharFaces.video!, still: sheharFaces.still },
      }, { faces: sheharFaces, lead: { box: [248, 76, 48, 92] }, gap: 0.3, print: { src: src('shehar-sketch', '1-print.jpg'), top: 100, bottom: 471, lead: { box: [250, 11, 44, 83] } } }),
    ],
  },
  {
    ...look('gulabi-haveli', '#e2c9b5', '#36130a', '#36130a', { title: crimson, heading: crimson, body: crimson, names: engagement }),
    // The KR monogram the video draws in the arch and fades away (typed initials once the names change).
    ornaments: art('gulabi-haveli', { mono: 4.08 }, { mono: { lang: 'en' } }),
    pages: [
      page('gulabi-haveli', 285, 315, [172, 316], {
        start: [10.6, 11.5, 13.8],
        intro: [{ box: [138, 342, 294, 269], at: [4.0, 10.5] }],
      }, {
        gap: 0.5,
        // Inside the arch's pillars, however long the names run in another script.
        x: [22, 22],
      }),
    ],
  },
  {
    ...look('safar', '#f0f3f0', '#352e17', '#352e17', { title: inspiration, heading: inspiration, body: inspiration, names: inspiration }),
    pages: [
      page('safar', 30, 530, [18, 486], { start: [4.6, 4.8, 5.1], pace: [25, 40, 40] }, {
        gap: 0.2,
        // Clear of the groom's head, which reaches up beside the last line.
        x: [17, 17],
        // The signs and the bunting carry painted English words: every other language gets them blank.
        plain: {
          src: src('safar', '1-plain.jpg'),
          top: 30,
          head: 'lang',
          motion: { video: src('safar', '1-plain.mp4'), start: [4.6, 4.8, 5.1], pace: [25, 40, 40] },
          print: { src: src('safar', '1-plain-print.jpg'), top: 18, bottom: 486 },
        },
      }),
    ],
  },
  {
    ...look('kamal-jhoola', '#f8e7ee', '#12060b', '#12060b', { title: cormorant, heading: cormorant, body: josefin, names: pinyon }),
    type: { body: 1, heading: 1, lists: 'left', faceTracking: '0.04em' },
    pages: [page('kamal-jhoola', 136, 532, [12, 452], { start: [0.2, 1.9, 5.7], pace: [120, 380, 140] }, { gap: 0.6 })],
  },
  {
    ...look('peeli-gaadi', '#9e7e5e', '#fefcfb', '#fefcfb', { title: gilda, heading: gilda, body: bodoni, names: allison }),
    pages: [
      page('peeli-gaadi', 214, 350, [124, 236], {
        start: [3.1, 4.33, 4.87],
        pace: [25, 20, 110],
        // The script lies along the road and goes as the car drives over it.
        intro: [{ box: [-40, 536, 620, 220], at: [0.07, 3.9], turn: 90, wipe: true }],
      }, { gap: 0.6 }),
    ],
  },
  {
    ...look('lal-lehenga', '#fdf3d3', '#ffe8d8', '#892213', { title: montserrat, heading: cormorant, body: cormorant, names: cormorant }),
    // The lettered Save the Date with its swirls (typed words in its place once they change or in another language).
    ornaments: art('lal-lehenga', { title: 9 }, { title: { lang: 'en', stack: true } }),
    pages: [
      page('lal-lehenga', 720, 0, [596, 0], { lead: 0.9, start: [0.44, 0.64, 0.92], music: undefined }, {
        lead: { box: [82.5, 71, 375, 261.5] },
        gap: 0.4,
        // The tagline runs almost edge to edge.
        x: [3, 3],
        print: { src: src('lal-lehenga', '1-print.jpg'), top: 596, bottom: 0, lead: { box: [100.8, 13.5, 337.9, 235.6] } },
      }),
    ],
  },
]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })
const std = { lang: 'en', event: 'save-the-date', symbol: 'floral' } as const

export const templates: Template[] = [
  {
    id: 'shehar-sketch-save-the-date',
    name: 'Shehar Sketch Save the Date',
    design: 'shehar-sketch',
    ...std,
    featured: true,
    tr: trSheharSketch,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('[[mono|KS]]'),
          b('EVERYONE\nIS GETTING MARRIED', 1.77),
          b('NOW IT’S OUR TURN...', 1.77),
          b('SAVE ~the~ DATE', 2.65, { face: 'title' }),
          b('JANUARY 2027', 1.8, { ink: '#0f2459' }),
          b('[[heart|16]] [[heart|17]]', 1.7),
        ],
      },
    ],
  },
  {
    id: 'gulabi-haveli-save-the-date',
    name: 'Gulabi Haveli Save the Date',
    design: 'gulabi-haveli',
    ...std,
    featured: true,
    tr: trGulabiHaveli,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('[[mono|KR]]', 4),
          b('Save The Date', 2.3, { italic: true }),
          b('~Krish Parmar~\n~&~\n~Riya Solanki~', 4.3, { leading: 1.05 }),
          b('25th December, 2026 | Udaipur', 1.27, { italic: true }),
        ],
      },
    ],
  },
  {
    id: 'safar-save-the-date',
    name: 'Safar Save the Date',
    design: 'safar',
    ...std,
    featured: true,
    tr: trSafar,
    pages: [{ title: 'We Are Getting Married', sections: [b('we are getting', 5.4, { leading: 1 }), b('Married', 7, { leading: 1.35 }), b('soon', 5, { leading: 1 })] }],
  },
  {
    id: 'kamal-jhoola-save-the-date',
    featured: true,
    name: 'Kamal Jhoola Save the Date',
    design: 'kamal-jhoola',
    ...std,
    tr: trKamalJhoola,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('SAVE THE\nDATE', 1.75, { face: 'title', leading: 0.94 }),
          b('~Hardi.~\n~&~\n~Jay~', 2.85, { leading: 1 }),
          b('02 | February | 2027', 1.04, { ink: '#493e49' }),
        ],
      },
    ],
  },
  {
    id: 'peeli-gaadi-save-the-date',
    name: 'Peeli Gaadi Save the Date',
    design: 'peeli-gaadi',
    ...std,
    featured: true,
    tr: trPeeliGaadi,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('~Save the date~', 8, { leading: 1 }),
          b('12TH\nDEC\n2026', 2.4, { face: 'title', leading: 1.04 }),
          b('***For the wedding***\n***celebration of***', 0.95, { italic: true, leading: 1.4 }),
          b('TANMAY\n&\nSEJAL', 2.2, { leading: 1.3 }),
        ],
      },
    ],
  },
  {
    id: 'lal-lehenga-save-the-date',
    featured: true,
    name: 'Lal Lehenga Save the Date',
    design: 'lal-lehenga',
    ...std,
    tr: trLalLehenga,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('[[title|Save the Date]]', 2.2, { ink: '#892213' }),
          b('06.12.30', 3.3, { leading: 0.9 }),
          b('^^DEEPAL WEDS JYOTI^^', 1.2, { spaced: '0.45em', leading: 2.1 }),
          b('^^ONE LOVE. ONE LIFE. ONE FOREVER.^^', 0.56, { face: 'title', ink: '#990216', spaced: '0.95em', leading: 13 }),
        ],
      },
    ],
  },
]
