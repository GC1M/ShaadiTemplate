import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trLakePalace from './tr/lake-palace-save-the-date'

// Lake Palace Save the Date, an animated English card built from the owner's licensed video: a Udaipur terrace of
// bougainvillea, lanterns, a peacock and two swans gliding over the lake, under an arch where the words come one after
// another. Like the other video cards (designs-o.tsx) the preview plays the video with its words taken out and types them
// back in on cue; the HR monogram and the lettered Save the Date are painted cut-outs that give way to typed words once
// the family changes them (or the language). The video has no photos, so nothing but words is editable.

const BASE = import.meta.env.BASE_URL
const src = (file: string) => `${BASE}templates/lake-palace/${file}`
const None = () => null
const brown = '#5a4f38'
const wine = '#8b1a55'
const caslon = '"Libre Caslon Text", serif'

const design: Design = {
  id: 'lake-palace',
  sky: '#f7e4de',
  colors: { title: wine, heading: wine, text: brown, accent: '#9a4663', muted: brown },
  fonts: { title: caslon, heading: caslon, body: caslon, names: '"Allura", cursive' },
  type: { body: 1, heading: 1, lists: 'left' },
  // mono: the painted HR monogram (typed initials once the names change); title: the lettered Save the Date; rule: the gold line over the date.
  ornaments: {
    mono: { src: src('mono.png'), w: 3, lang: 'en' },
    title: { src: src('title.png'), w: 6.22, lang: 'en', stack: true },
    rule: { src: src('rule.png'), w: 7.3, at: 'below' },
  },
  Top: None,
  Bottom: None,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.jpg'),
      print: { src: src('1-print.jpg'), top: 20, bottom: 351 },
      top: 134,
      bottom: 437,
      head: 'lang',
      size: 1,
      gap: 0.5,
      // Inside the arch, clear of the bougainvillea on both sides, however long the names run in another script.
      x: [19, 19],
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        start: [8.45, 9.55, 10.6, 12.27],
        pace: [30, 110, 30, 30],
        intro: [
          { box: [163, 225, 216, 208], at: [2.55, 5.9] },
          { box: [130, 300, 336, 143], at: [6.1, 8.55] },
        ],
      },
    },
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'lake-palace-save-the-date',
    name: 'Lake Palace Save the Date',
    design: 'lake-palace',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    tr: trLakePalace,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('[[mono|HR]]', 4),
          b('[[title|Save the Date]]', 3),
          b('***FOR THE***\n***WEDDING CEREMONY OF***', 0.82, { leading: 1.5 }),
          b('~Richa~\n~&~\n~Harsh~', 5.2, { leading: 0.8 }),
          b('[[rule|12TH DECEMBER, 2026]]\nUDAIPUR, RAJASTHAN', 0.95, { leading: 1.45 }),
          b('FORMAL INVITATION TO FOLLOW', 0.58),
        ],
      },
    ],
  },
]
