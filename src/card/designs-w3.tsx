import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import { gujarati } from './designs-f'
import trHarit, { build, gu } from './tr/harit-haveli-kankotri'

// Harit Haveli: a Gujarati kankotri built from licensed artwork of a printed card (green floral arch, cream peacock haveli, illustrated
// couple). Each page is the original artwork with its words taken out. The lettered titles with their small gods
// (Ganesha, Radha-Krishna, Khodiyar, Chamunda), the joined hands, the monogram wreath, the map pins, the rules and
// scrolls were vector pieces over the page images: they are lifted out as [[name]] cut-outs, and the words are typed
// back in Hind Vadodara. In another language the title cut-outs keep only their god (N-head-plain) and the title is typed.
// The card is a little narrower than 9:16 and less tall than 5:7, so the story shape crops 4% off each side and print
// crops a band off the top and foot of each page (N-print.jpg).

const BASE = import.meta.env.BASE_URL
const art = (folder: string, widths: Record<string, number>): Ornaments =>
  Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { src: `${BASE}templates/${folder}/${k}.png`, w }]))
type Page = NonNullable<Design['pages']>[number]
const page = (n: number, story: [number, number], print: [number, number], more: Partial<Page> = {}, printMore: Partial<NonNullable<Page['print']>> = {}): Page => ({
  src: `${BASE}templates/harit-haveli/${n}.jpg`,
  print: { src: `${BASE}templates/harit-haveli/${n}-print.jpg`, top: print[0], bottom: print[1], ...printMore },
  top: story[0],
  bottom: story[1],
  head: 'lang',
  size: 1.4,
  cols: 1,
  ...more,
})

const harit: Design = {
  id: 'harit-haveli',
  sky: '#fbf6ee',
  colors: { title: '#73032c', heading: '#003d18', text: '#73032c', accent: '#003d18', muted: '#73032c' },
  fonts: { title: 'Georgia, serif', heading: 'Georgia, serif', body: 'Georgia, serif', names: 'Georgia, serif' },
  script: { gu: { title: '"Kankotri Gujarati"', body: '"Kankotri Gujarati"' } },
  type: { body: 1, heading: 0.62 },
  ornaments: gujarati(
    art('harit-haveli', {
      '1-head': 10.9, '2-head': 11.8, '3-head': 10.6, '4-head': 11.8, '5-head': 11, '6-head': 11.3,
      '1-rule': 9.7, hands: 3.5, '7-flourish': 9.4, rule: 13.5, 'scroll-l': 3.3, 'scroll-r': 3.4, pin: 2.6, monogram: 5.2,
    }),
    [],
    { '1-head': 'below', '2-head': 'below', '3-head': 'below', '4-head': 'below', '5-head': 'below', '6-head': 'below', hands: 'below' },
  ),
  Top: () => null,
  Bottom: () => null,
  pages: [
    page(1, [262, 172], [183, 89], { x: [16, 16] }),
    page(2, [168, 245], [101, 151], { x: [16, 16] }),
    page(3, [183, 259], [98, 181], { x: [16, 16], cols: 2, gap: 0.38 }, { x: [16, 16], size: 1.25 }),
    page(4, [181, 341], [114, 239], { x: [16, 16], cols: 2 }),
    page(5, [210, 325], [123, 242], { x: [16, 16], cols: 2 }),
    page(6, [94, 317], [42, 209], { x: [12, 12], cols: undefined }, { x: [17, 17] }),
    page(7, [0, 0], [0, 0], { colors: { heading: '#73032c', text: '#003d18' }, boxes: [[152, 300, 234, 95], [152, 410, 234, 36], [152, 462, 234, 95], [120, 697, 296, 148]] }, { boxes: [[161, 205, 215, 86], [161, 308, 215, 34], [161, 355, 215, 82], [124, 565, 288, 150]] }),
  ],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
}

export const designs: Design[] = [harit]

const sizes: { size?: number; ink?: string }[][] = [
  [{ size: 1 }, { size: 1 }, { size: 0.8 }, { size: 1.6 }, { size: 1 }, { size: 1.6 }, { size: 0.85 }, { size: 0.85 }, { size: 0.62 }, { size: 0.68 }],
  [{ size: 0.45 }, { size: 1 }, { size: 0.58 }, { size: 0.55 }, { size: 1.1 }, { size: 1 }, { size: 1.1 }, { size: 0.55 }, { size: 1.5 }],
  [{ size: 0.45 }, { size: 1 }, { size: 0.55 }, { size: 0.55 }, { size: 0.55 }, { size: 0.55 }, { size: 0.54 }, { size: 0.5 }],
  [{ size: 0.45 }, { size: 1 }, { size: 0.55 }, { size: 0.55 }, { size: 0.55 }, { size: 0.58 }, { size: 0.56 }],
  [{ size: 1 }, { size: 0.5 }, { size: 0.5 }, { size: 0.56 }, { size: 0.44 }],
  [{ size: 0.45 }, { size: 1 }, { size: 0.58 }, { size: 0.6 }, { size: 0.58 }, { size: 0.58 }, { size: 0.6 }],
  [{ size: 0.5 }, { size: 0.55 }, { size: 0.5 }, { size: 0.9, ink: '#73032c' }],
]
const pages: { title: string; sections: Section[] }[] = build(gu).map((p, i) => ({ ...p, sections: p.sections.map((s, j) => ({ ...s, ...sizes[i][j] })) }))

export const templates: Template[] = [
  {
    id: 'harit-haveli-kankotri',
    tr: trHarit,
    name: 'Harit Haveli Peacock Kankotri',
    design: 'harit-haveli',
    lang: 'gu',
    symbol: 'ganesha',
    also: ['radha-krishna', 'khodiyar', 'chamunda'],
    event: 'wedding',
    pages,
  },
]
