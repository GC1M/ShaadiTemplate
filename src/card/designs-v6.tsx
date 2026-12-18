import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trWeAreNext from './tr/we-are-next-save-the-date'

// We Are Next Save the Date, an animated English card built from the owner's licensed video: a maroon paper page where a
// cartoon couple walks hand in hand ("Everyone is getting married!!"), turns to each other ("We are next!!") and
// poses with the month ("January 2027"). The editor's preview plays the video with its words taken out and writes
// them back in on cue (Motion video, motion.ts); the first two lines go as the video's do, and the date stays. Image
// and print downloads are the last frame with the date typed on it; the video download plays it all with the video's
// own music (music.m4a).

const BASE = import.meta.env.BASE_URL
const src = (file: string) => `${BASE}templates/we-are-next/${file}`
const None = () => null
const cream = '#fff4e6'
const design: Design = {
  id: 'we-are-next',
  sky: '#4d0f0f',
  colors: { title: cream, heading: cream, text: cream, accent: cream, muted: cream },
  fonts: { title: '"Inspiration", cursive', heading: '"Inspiration", cursive', body: '"Inspiration", cursive', names: '"Inspiration", cursive' },
  type: { body: 1, heading: 1, lists: 'left' },
  Top: None,
  Bottom: None,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.jpg'),
      print: { src: src('1-print.jpg'), top: 95, bottom: 425 },
      top: 195,
      bottom: 530,
      head: 'lang',
      size: 1,
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        start: [10.7],
        pace: [150],
        // The two lines the video writes over the page and wipes away before the couple's last pose.
        intro: [
          { box: [15, 245, 510, 200], at: [1.2, 4.35] },
          { box: [30, 250, 480, 130], at: [4.85, 10] },
        ],
      },
      gap: 0.4,
    },
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'we-are-next-save-the-date',
    name: 'We Are Next Save the Date',
    design: 'we-are-next',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    tr: trWeAreNext,
    pages: [
      {
        title: 'Save the Date',
        sections: [b('Everyone is getting\nmarried!!', 6, { leading: 1 }), b('We are next!!', 6.5), b('January\n2027', 6.5, { leading: 1 })],
      },
    ],
  },
]
