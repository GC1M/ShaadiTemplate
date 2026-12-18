import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trMehndi from './tr/rose-lantern-mehndi'
import trHaldi from './tr/rose-lantern-haldi'

// Two English cards built from licensed artwork of digital cards (red roses, gold lanterns, an illustrated couple): the artwork with its
// words painted out and the words typed back in. The 5:7 art is used whole for print; the 9:16 story shape is the same
// art stretched through two plain bands of the frame. No painted lettering, so every word is editable and translatable.

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
// story band top/bottom in 540x960 px (bottom measured up from the foot), print band likewise on the 540x756 art.
const page = (folder: string, top: number, bottom: number): Page => ({
  src: `${BASE}templates/${folder}/1.jpg`,
  top,
  bottom,
  head: 'lang',
  size: 1.5,
  x: [19, 19],
  spread: true,
  print: { src: `${BASE}templates/${folder}/1-print.jpg`, top, bottom, spread: true },
})
const None = () => null
const look = (id: string, folder: string, bottom: number): Design => ({
  id,
  sky: '#fff1dc',
  colors: { title: '#7c1f3a', heading: '#7c1f3a', text: '#d8a860', accent: '#c8284c', muted: '#d8a860' },
  fonts: { title: '"Engagement", cursive', heading: '"Engagement", cursive', body: '"Cinzel", serif', names: '"Pinyon Script", cursive' },
  type: { body: 1, heading: 1, lists: 'left' },
  Top: None,
  Bottom: None,
  pages: [page(folder, 80, bottom)],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
})

export const designs: Design[] = [look('rose-lantern-mehndi', 'rose-lantern-mehndi', 245), look('rose-lantern-haldi', 'rose-lantern-haldi', 266)]

const b = (body: string, size?: number): Section => ({ heading: '', body, size })

export const templates: Template[] = [
  {
    id: 'rose-lantern-mehndi',
    name: 'Rose Lantern Mehndi',
    design: 'rose-lantern-mehndi',
    symbol: 'floral',
    lang: 'en',
    event: 'mehendi',
    featured: true,
    tr: trMehndi,
    pages: [
      {
        title: 'Mehndi',
        sections: [
          b('~Disha’s~', 1.7),
          b('**Mehndi**', 1.2),
          b('WE CAN’T WAIT TO CELEBRATE WITH YOU ON', 0.8),
          b('*JANUARY | 17TH | 2027*', 0.95),
          b('6 O’CLOCK IN THE EVENING\nTHE ROSE PAVILION, PUNE', 0.8),
          b('DRESS CODE: KURTIS AND KURTA\n(COLOR: GREEN)', 0.68),
        ],
      },
    ],
  },
  {
    id: 'rose-lantern-haldi',
    name: 'Rose Lantern Haldi',
    design: 'rose-lantern-haldi',
    symbol: 'floral',
    lang: 'en',
    event: 'haldi',
    featured: true,
    tr: trHaldi,
    pages: [
      {
        title: 'Carnival',
        sections: [
          b('**Carnival**', 1.2),
          b('~Jay & Disha~', 1.7),
          b('WE CORDIALLY INVITE YOU TO JOIN OUR CARNIVAL ON', 0.8),
          b('*JANUARY | 17TH | 2027*', 0.95),
          b('6 O’CLOCK IN THE EVENING\nTHE ROSE PAVILION, PUNE', 0.8),
          b('DRESS CODE: FLORAL', 0.8),
        ],
      },
    ],
  },
]
