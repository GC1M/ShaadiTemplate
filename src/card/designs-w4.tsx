import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trSheharSketchWedding from './tr/shehar-sketch-wedding'
import { faces as sheharWeddingFaces } from './faces/shehar-sketch-wedding'

// Shehar Sketch wedding invitation: the wedding card of the Shehar Sketch set, drawn in the same ink-sketch style
// as the Shehar Sketch save the date (cream paper, black ink, a pink monogram wreath, the couple in colour). Three
// pages, each a scene with open paper for the words; no words are painted in, so every language is typed over the
// same art. The monogram letters are the save the date's own KS cut-out (typed initials once the names change).
// print: each page's own 5:7 art (the 9:16 art with a band of empty paper taken out), so nothing is cropped.

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
const src = (file: string) => `${BASE}templates/shehar-sketch-wedding/${file}`
// story band top and bottom in 540x960 px (bottom measured up from the foot), print band likewise on the 540x756 print art.
const page = (n: number, story: [number, number], print: [number, number], more: Partial<Page> = {}, printMore: Partial<NonNullable<Page['print']>> = {}): Page => ({
  src: src(`${n}.jpg`),
  print: { src: src(`${n}-print.jpg`), top: print[0], bottom: print[1], ...printMore },
  top: story[0],
  bottom: story[1],
  head: 'lang',
  size: 1,
  x: [12, 12],
  ...more,
})

// The sample couple's drawn faces, drawn again over the family's own photos in the card's ink-and-wash style (ink).
const faces = { ...sheharWeddingFaces, ink: true }

export const designs: Design[] = [
  {
    id: 'shehar-sketch-wedding',
    sky: '#f5eee0',
    colors: { title: '#5a0a14', heading: '#5a0a14', text: '#5a0a14', accent: '#0f2459', muted: '#5a0a14' },
    fonts: { title: '"Cinzel", serif', heading: '"Marcellus", serif', body: '"Marcellus", serif', names: '"Mrs Saint Delafield", cursive' },
    type: { body: 1, heading: 1, lists: 'left', script: 1.6, faceTracking: '0.05em' },
    ornaments: { mono: { src: `${BASE}templates/shehar-sketch/mono.png`, w: 2.05, lang: 'en' } },
    Top: () => null,
    Bottom: () => null,
    pages: [
      page(1, [175, 606], [140, 484], { lead: { box: [240, 92, 52, 60] }, faces }, { lead: { box: [242, 52, 50, 56] } }),
      page(2, [215, 290], [200, 216]),
      page(3, [90, 530], [60, 406]),
    ],
    safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  },
]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'shehar-sketch-wedding',
    name: 'Shehar Sketch Wedding Invitation',
    design: 'shehar-sketch-wedding',
    lang: 'en',
    event: 'wedding',
    symbol: 'floral',
    featured: true,
    tr: trSheharSketchWedding,
    pages: [
      {
        title: 'Wedding',
        sections: [
          b('[[mono|KS]]'),
          b('TOGETHER WITH THEIR FAMILIES', 0.9),
          b('~Kavya~ & ~Sahil~', 2.4),
          b('Invite you to their wedding', 1.05),
          b('SUNDAY, 17 JANUARY 2027', 1.15, { ink: '#0f2459' }),
          b('Samode Haveli, Jaipur', 0.95),
        ],
      },
      {
        title: 'Celebrations',
        sections: [
          b('THE CELEBRATIONS', 1.5, { face: 'title' }),
          b('^^HALDI^^\nSaturday, 16 January · 10 am\nThe Kapoor residence', 0.95),
          b('^^MEHENDI^^\nSaturday, 16 January · 4 pm\nThe garden lawns', 0.95),
          b('^^SANGEET^^\nSaturday, 16 January · 8 pm\nThe Durbar Hall', 0.95),
          b('^^WEDDING^^\nSunday, 17 January · 7 pm\nSamode Haveli', 0.95),
        ],
      },
      {
        title: 'Venue',
        sections: [
          b('THE VENUE', 1.5, { face: 'title' }),
          b('~Samode Haveli~\nGangapole, Jaipur, Rajasthan', 1.2),
          b('WITH BEST COMPLIMENTS FROM', 0.85),
          b('Mr & Mrs Rajesh Kapoor\nMr & Mrs Anil Shah', 0.95),
          b('RSVP\nThe Kapoor family · 98765 43210', 0.9),
        ],
      },
    ],
  },
]
