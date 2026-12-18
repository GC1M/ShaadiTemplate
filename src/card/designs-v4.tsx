import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import trTwoCities from './tr/two-cities-save-the-date'

// Two Cities Save the Date, an animated English card built from the owner's licensed video: a "Together Forever" emblem of
// two cities (Shivpuri and Mumbai), a dashed flight line joining them, "Sakshu and Aishu are getting married" and a
// month calendar with two hearts on the day. Like the other video cards the editor's preview plays the video with
// its words taken out (public/templates/two-cities/1.mp4) and types every word back in on cue (Motion video,
// motion.ts); image, PDF and print downloads are its last frame, the calendar. The words that only show for a while
// (the emblem's lines, the two cities, the names) are Motion intro boxes; the calendar stays on the still: its title,
// one box per weekday column (heading and dates, so a month of another shape just means other lines) and the month,
// with the two hearts on the day as the artwork's heart (a number typed on it) which the family moves by typing it
// on another date. The soundtrack is the video's own (music.m4a).

const BASE = import.meta.env.BASE_URL
const src = (file: string) => `${BASE}templates/two-cities/${file}`
type Page = NonNullable<Design['pages']>[number]
type Box = [number, number, number, number]

// The video is 720 x 1280 px, the card's story page 540 x 960 px: boxes are measured on the video.
const B = (x: number, y: number, w: number, h: number): Box => [x, y, w, h].map((n) => Math.round(n * 0.75 * 10) / 10) as Box
// The print art is the same scene as 540 x 756 px, with its empty paper above and below the calendar cut out
// (scripts: rows 100 to 860 and 985 to 1233 of the video), which moves the calendar up by 75 story px.
const up = ([x, y, w, h]: Box): Box => [x, y - 75, w, h]

const COLUMNS = [117, 198, 278, 361, 440, 522, 603] // the weekday columns' centres on the video
const calendar: Box[] = [
  B(188, 287, 330, 52),
  ...COLUMNS.map((cx) => B(cx - 40, 361, 80, 408)),
  B(150, 775, 420, 60),
]

const ink = {
  words: '#5a4a3a',
  arc: '#7d6d5c',
  city: '#6a2a30',
  line: '#4a4025',
  names: '#4f4a3c',
  small: '#6a6246',
  title: '#5a5648',
  date: '#4a0a08',
}
const script = '"Engagement", cursive'
const serif = '"Libre Caslon Text", serif'

const design: Design = {
  id: 'two-cities',
  sky: '#fbf1da',
  colors: { title: ink.date, heading: ink.date, text: ink.date, accent: ink.date, muted: ink.date },
  fonts: { title: script, heading: serif, body: serif, names: script },
  type: { body: 1, heading: 1, lists: 'left' },
  ornaments: { heart: { src: src('heart.png'), w: 2.7, ink: '#fff' } } satisfies Ornaments,
  Top: () => null,
  Bottom: () => null,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.jpg'),
      top: 0,
      bottom: 0,
      head: 'lang',
      size: 1,
      boxes: calendar,
      print: { src: src('1-print.jpg'), top: 0, bottom: 0, boxes: calendar.map(up) },
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        // Together Forever, the two lines round the emblem, the two cities, the journey, the names: each only while the video shows it.
        intro: [
          { box: B(200, 846, 330, 70), at: [0.8, 5.0] },
          { box: B(185, 418, 360, 52), at: [0.9, 5.0] },
          { box: B(240, 492, 240, 52), at: [1.2, 5.0] },
          { box: B(436, 322, 150, 70), at: [5.0, 15.9] },
          { box: B(50, 956, 160, 76), at: [5.0, 15.9] },
          { box: B(170, 638, 420, 36), at: [8.5, 15.9] },
          { box: B(170, 709, 430, 36), at: [9.6, 15.9] },
          { box: B(160, 398, 330, 135), at: [20.4, 25.4] },
          { box: B(258, 514, 80, 32), at: [20.5, 25.4] },
          { box: B(350, 516, 245, 120), at: [20.9, 25.4] },
          { box: B(172, 640, 356, 38), at: [19.7, 25.4] },
        ],
        // The calendar's boxes (title, seven columns, month) type in together as the video fades it in.
        start: Array(9).fill(28.3),
        pace: Array(9).fill(14),
      },
    },
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })
const col = (...lines: string[]) => lines.map((l) => (/^\[\[/.test(l) ? `***\u200b***${l}` : `***${l}***`)).join('\n')
const num = { size: 0.95, leading: 2.4 }

export const templates: Template[] = [
  {
    id: 'two-cities-save-the-date',
    name: 'Two Cities Save the Date',
    design: 'two-cities',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    tr: trTwoCities,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('Together Forever', 1.55, { ink: ink.words }),
          b('^^TWO PLACES ♡ ONE JOURNEY^^', 0.62, { ink: ink.arc }),
          b('^^SHIVPURI ♥ MUMBAI^^\n^^FOREVER^^', 0.42, { ink: ink.arc, leading: 1.7 }),
          b('Shivpuri', 1.9, { face: 'title', ink: ink.city }),
          b('Mumbai', 1.9, { face: 'title', ink: ink.city }),
          b('"JOURNEY OF TWO HEARTS JOINED TOGETHER', 0.5, { ink: ink.line }),
          b('TWO HEARTS AS ONE, UNITED FOREVER IN LOVE.', 0.5, { ink: ink.line }),
          b('Sakshu', 3.4, { face: 'title', ink: ink.names }),
          b('AND', 0.5, { ink: ink.small }),
          b('Aishu', 3.4, { face: 'title', ink: ink.names }),
          b('ARE GETTING MARRIED', 0.82, { ink: ink.small }),
          b('SAVE THE DATE', 1.1, { ink: ink.title }),
          b(col('Sun', '1', '8', '15', '22', '29'), 1, num),
          b(col('Mon', '2', '9', '16', '23', '30'), 1, num),
          b(col('Tue', '3', '10', '17', '24', '\u00a0'), 1, num),
          b(col('Wed', '4', '11', '18', '[[heart|***25***]]', '\u00a0'), 1, num),
          b(col('Thu', '5', '12', '19', '[[heart|***26***]]', '\u00a0'), 1, num),
          b(col('Fri', '6', '13', '20', '27', '\u00a0'), 1, num),
          b(col('Sat', '7', '14', '21', '28', '\u00a0'), 1, num),
          b('***November 2026***', 1.3),
        ],
      },
    ],
  },
]
