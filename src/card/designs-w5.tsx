import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trPeeliGaadiWedding from './tr/peeli-gaadi-wedding'

// Peeli Gaadi wedding invitation: the wedding card of the Peeli Gaadi set, painted in the same miniature style as the
// Peeli Gaadi save the date (a cream sandstone road between palms and teal flower beds, the yellow painted taxi). Three
// pages, each a scene with open road for the words; no words are painted in, so every language is typed over the same
// art. Page 1 has the couple in wedding clothes, page 2 four small function drawings in the corners, page 3 the venue gate.
// print: each page's own 5:7 art, so nothing is cropped.

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
const src = (file: string) => `${BASE}templates/peeli-gaadi-wedding/${file}`
// story band top and bottom in 540x960 px (bottom measured up from the foot), print band likewise on the 540x756 print art.
const page = (n: number, story: [number, number], print: [number, number], more: Partial<Page> = {}): Page => ({
  src: src(`${n}.jpg`),
  print: { src: src(`${n}-print.jpg`), top: print[0], bottom: print[1] },
  top: story[0],
  bottom: story[1],
  head: 'lang',
  size: 1,
  x: [27, 27],
  ...more,
})

export const designs: Design[] = [
  {
    id: 'peeli-gaadi-wedding',
    sky: '#9e7e5e',
    colors: { title: '#5b1224', heading: '#5b1224', text: '#2b1a12', accent: '#0f4a45', muted: '#2b1a12' },
    fonts: { title: '"Gilda Display", serif', heading: '"Gilda Display", serif', body: '"Bodoni Moda", serif', names: '"Allison", cursive' },
    type: { body: 1, heading: 1, lists: 'left', script: 1.7, faceTracking: '0.05em' },
    Top: () => null,
    Bottom: () => null,
    pages: [
      page(1, [150, 360], [120, 300]),
      page(2, [250, 250], [200, 190]),
      page(3, [330, 80], [260, 60]),
    ],
    safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  },
]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'peeli-gaadi-wedding',
    name: 'Peeli Gaadi Wedding Invitation',
    design: 'peeli-gaadi-wedding',
    lang: 'en',
    event: 'wedding',
    symbol: 'floral',
    featured: true,
    tr: trPeeliGaadiWedding,
    pages: [
      {
        title: 'Wedding',
        sections: [
          b('TOGETHER WITH THEIR FAMILIES', 0.9),
          b('~Tanmay~\n&\n~Sejal~', 2.2, { leading: 1.1 }),
          b('INVITE YOU TO THEIR WEDDING', 0.9),
          b('SUNDAY, 21 FEBRUARY 2027', 1.15, { ink: '#0f4a45' }),
          b('Palm Grove Estate, Alibaug', 0.95),
        ],
      },
      {
        title: 'Celebrations',
        sections: [
          b('THE CELEBRATIONS', 1.3, { face: 'title' }),
          b('**Haldi**\nSaturday, 20 February · 10 am\nThe Shah residence', 0.95),
          b('**Mehendi**\nSaturday, 20 February · 4 pm\nThe garden lawns', 0.95),
          b('**Sangeet**\nSaturday, 20 February · 8 pm\nThe Palm Court', 0.95),
          b('**Wedding**\nSunday, 21 February · 7 pm\nPalm Grove Estate', 0.95),
        ],
      },
      {
        title: 'Venue',
        sections: [
          b('THE VENUE', 1.3, { face: 'title' }),
          b('Palm Grove Estate\nRevdanda Road, Alibaug, Maharashtra', 1),
          b('WITH BEST COMPLIMENTS FROM', 0.85),
          b('Mr & Mrs Dilip Shah\nMr & Mrs Nitin Mehta', 0.95),
          b('RSVP\nThe Shah family · 98765 43210', 0.9),
        ],
      },
    ],
  },
]
