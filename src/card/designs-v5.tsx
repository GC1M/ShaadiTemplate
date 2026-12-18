import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import trPowerCouple from './tr/power-couple-save-the-date'

// Power Couple Save the Date, an animated English card built from the owner's licensed video: "Meet our power couple", the
// bride and groom each named in script with eight one-word traits beside a dashed red arrow, over their cut-out
// photo with a white and black sticker outline, on cream paper. The artwork is the video's own final page with its
// words and photo taken out: the sticker is a see-through window (Design pages windows) over one couple photo the
// family replaces with their own and moves and zooms in the editor, and every word is typed back in its own fixed box
// (Design pages boxes), one after another as in the video, whose soundtrack plays under the video download. "Meet" and
// "Couple" are the video's own lettering ([[meet]], [[couple]]), typed words in every other language. The sample photo
// is made of the two AI portraits Missing Puzzle uses.

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
type Box = [number, number, number, number]
const src = (file: string) => `${BASE}templates/power-couple/${file}`
const COUPLE = 100
const win = (box: Box): Page['windows'] => [{ box, src: src('couple.jpg'), key: COUPLE, label: 'Couple photo' }]

// Every word's box [x, y, w, h] in story px (540 x 960), in the order of the card's sections: the title (Meet, OUR POWER,
// Couple), the groom's name and his eight traits down the left, the bride's name and her eight down the right.
const story: Box[] = [
  [34, 15, 173, 73], [142, 86, 316, 56], [311, 139, 193, 104],
  [40, 164, 190, 82],
  [22, 313, 200, 38], [41, 398, 108, 38], [22, 474, 112, 36], [30, 555, 100, 31], [22, 634, 80, 35], [26, 724, 90, 35], [21, 802, 113, 35], [30, 866, 109, 35],
  [243, 238, 285, 78],
  [294, 349, 218, 32], [298, 411, 215, 36], [368, 488, 146, 35], [388, 566, 128, 35], [389, 645, 131, 32], [412, 709, 92, 35], [443, 780, 75, 38], [448, 855, 71, 36],
]
// The print art is the same page shrunk to 5:7 (scale .7875 about the centre), so every box moves the same way.
const S = 0.7875
const print: Box[] = story.map(([x, y, w, h]) => [+(270 + (x - 270) * S).toFixed(1), +(y * S).toFixed(1), +(w * S).toFixed(1), +(h * S).toFixed(1)])
const hole: Box = [123, 465, 304, 495]
const holePrint: Box = [154, 366, 240, 390]

const maroon = '#6b2127'
const design: Design = {
  id: 'power-couple',
  sky: '#efe9e6',
  colors: { title: maroon, heading: maroon, text: maroon, accent: '#0b0b0b', muted: maroon },
  fonts: { title: '"Bodoni Moda", serif', heading: '"Bodoni Moda", serif', body: '"Engagement", cursive', names: '"Mrs Saint Delafield", cursive' },
  type: { body: 1, heading: 1, lists: 'left', script: 1.6, faceTracking: '0.02em' },
  ornaments: {
    meet: { src: src('meet.png'), w: 3.2, lang: 'en' },
    couple: { src: src('couple.png'), w: 3.37, lang: 'en' },
  } satisfies Ornaments,
  Top: () => null,
  Bottom: () => null,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.webp'),
      top: 940,
      bottom: 0,
      head: 'lang',
      size: 1,
      windows: win(hole),
      boxes: story,
      print: { src: src('1-print.webp'), top: 740, bottom: 0, windows: win(holePrint), boxes: print },
      motion: {
        base: src('1.webp'),
        music: src('music.m4a'),
        // As in the video: the title together, then the two names, then a trait on each side every second or so.
        start: [1.35, 1.4, 1.5, 2.55, 3.8, 4.7, 5.9, 6.9, 8, 9.2, 10.2, 11, 2.6, 3.9, 4.8, 5.9, 6.9, 8.1, 9.2, 10.2, 11],
        pace: [60, 60, 60, 110, 30, 30, 30, 30, 30, 30, 30, 30, 90, 30, 30, 30, 30, 30, 30, 30, 30],
      },
    },
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })
const trait = (body: string) => b(body, 2.2, { leading: 1 })
const name = (body: string) => b(`~${body}~`, 6, { leading: 1 })

export const templates: Template[] = [
  {
    id: 'power-couple-save-the-date',
    name: 'Power Couple Save the Date',
    design: 'power-couple',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    tr: trPowerCouple,
    pages: [
      {
        title: 'Meet Our Power Couple',
        sections: [
          b('[[meet|Meet]]', 3),
          b('OUR POWER', 5, { face: 'title', leading: 1 }),
          b('[[couple|Couple]]', 3),
          name('Aarav'),
          trait('Self obsessed'),
          trait('Planner'),
          trait('Fell first'),
          trait('Extrovert'),
          trait('Practical'),
          trait('Anger'),
          trait('Graceful'),
          trait('Listener'),
          name('Ananya'),
          trait('Obsessed with him'),
          trait('Goes with flow'),
          trait('Fell harder'),
          trait('Introvert'),
          trait('Emotional'),
          trait('Peaceful'),
          trait('Clumsy'),
          trait('Talkative'),
        ],
      },
    ],
  },
]
