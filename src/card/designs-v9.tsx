import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import type { CitySlots } from '../cities'
import mumbaiSvg from './city-lines/mumbai.svg?raw'
import ahmedabadSvg from './city-lines/ahmedabad.svg?raw'
import suratSvg from './city-lines/surat.svg?raw'
import bengaluruSvg from './city-lines/bengaluru.svg?raw'
import chennaiSvg from './city-lines/chennai.svg?raw'
import delhiSvg from './city-lines/delhi.svg?raw'
import jaipurSvg from './city-lines/jaipur.svg?raw'
import hyderabadSvg from './city-lines/hyderabad.svg?raw'
import kolkataSvg from './city-lines/kolkata.svg?raw'
import otherSvg from './city-lines/other.svg?raw'
import arcSvg from './city-lines/arc.svg?raw'
import arcDiagonalSvg from './city-lines/arc-diagonal.svg?raw'
import trCityLines from './tr/two-cities-line-art-save-the-date'

// Two Cities Line Art Save the Date: a still English card in the gold line-art style of the site's own mandap, for a
// couple from two cities. The bride and the groom each pick a city in the editor (cities.ts); the card shows that
// city's line-art landmark with a soft colour wash and the city's name under it, joined by a dashed line and a heart.
// The landmarks and the dashed line with its heart are cut-outs (src/card/city-lines/<id>.svg, set into the card) typed
// into the page as [[id]]; motion.ts draws them stroke by stroke (drawCities).

const BASE = import.meta.env.BASE_URL
const src = (file: string) => `${BASE}templates/city-lines/${file}`
type Box = [number, number, number, number]

// Story boxes (540 x 960) and the print card's (540 x 756), which keeps the same order and shortens the gaps.
const story: Box[] = [
  [40, 78, 460, 30], [40, 122, 460, 96], [40, 214, 460, 40], [40, 250, 460, 96], [40, 352, 460, 34],
  [34, 462, 236, 230], [270, 462, 236, 230], [34, 700, 236, 56], [270, 700, 236, 56], [40, 790, 460, 70], [40, 872, 460, 34], [120, 366, 300, 94],
]
const print: Box[] = [
  [40, 62, 460, 28], [40, 96, 460, 80], [40, 172, 460, 34], [40, 202, 460, 80], [40, 286, 460, 30],
  [34, 378, 236, 190], [270, 378, 236, 190], [34, 574, 236, 50], [270, 574, 236, 50], [40, 646, 460, 60], [40, 712, 460, 28], [120, 292, 300, 84],
]

// The diagonal card: the bride's city top left, the groom's bottom right, a dashed line and its heart crossing between them,
// the names beside the first city and the date beside the second. Same sections in the same order as the side-by-side card,
// so the city picker (cities.ts) and the translations are shared. Print keeps the x of every box and squeezes the y.
const diagonal: Box[] = [
  [40, 70, 460, 28], [276, 150, 232, 84], [276, 228, 232, 34], [276, 256, 232, 84], [276, 346, 232, 40],
  [24, 130, 250, 200], [266, 560, 250, 200], [24, 338, 250, 50], [266, 768, 250, 50], [24, 612, 250, 70], [24, 700, 250, 40], [150, 392, 240, 170],
]
const squeeze = ([x, y, w, h]: Box): Box => [x, Math.round(y * 0.8 + 6), w, Math.round(h * 0.8)]

const ink = { gold: '#8a5a1c', names: '#6b2a30', city: '#5a3a18', date: '#4a0a08', small: '#7d6d5c' }
const script = '"Engagement", cursive'
const serif = '"Libre Caslon Text", serif'
// The markup is set into the card (Card.tsx) so motion.ts can draw it; a city's svg is marked data-city, the arc data-arc.
const svgs: Record<string, string> = { mumbai: mumbaiSvg, ahmedabad: ahmedabadSvg, surat: suratSvg, bengaluru: bengaluruSvg, chennai: chennaiSvg, delhi: delhiSvg, jaipur: jaipurSvg, hyderabad: hyderabadSvg, kolkata: kolkataSvg, other: otherSvg }
const orn = (id: string) => [id, { src: '', svg: svgs[id].replace('<svg ', `<svg data-city="${id}" style="display:block;width:100%;height:auto;overflow:visible" `), w: 21 }] as const

const look = (id: string, boxes: Box[], printBoxes: Box[], arc: string): Design => ({
  id,
  sky: '#fbf1da',
  colors: { title: ink.date, heading: ink.date, text: ink.date, accent: ink.date, muted: ink.date },
  fonts: { title: script, heading: serif, body: serif, names: script },
  type: { body: 1, heading: 1, lists: 'left' },
  ornaments: { ...Object.fromEntries(Object.keys(svgs).map(orn)), arc: { src: '', svg: arc.replace('<svg ', '<svg data-arc style="display:block;width:100%;height:auto;overflow:visible" '), w: 21 } } satisfies Ornaments,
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
      boxes,
      print: { src: src('1-print.jpg'), top: 0, bottom: 0, boxes: printBoxes },
      motion: { art: 'fade' },
    },
  ],
})
export const designs: Design[] = [look('city-lines', story, print, arcSvg), look('city-lines-diagonal', diagonal, diagonal.map(squeeze), arcDiagonalSvg)]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

// Sections 5 and 6 hold the landmarks, 7 and 8 the city names (bride first).
export const cities: CitySlots = { page: 0, slots: [{ art: 5, label: 7, who: 'Bride' }, { art: 6, label: 8, who: 'Groom' }] }

const card = (id: string, name: string, design: string, size: { date: number; names: number; city: number; close: number }): Template => ({
  id,
  name,
  design,
  lang: 'en',
  event: 'save-the-date',
  symbol: 'floral',
  cities,
  tr: trCityLines,
  pages: [
    {
      title: 'Save the Date',
      sections: [
        b('^^TOGETHER, FROM TWO CITIES^^', 0.6, { ink: ink.gold }),
        b('Sakshu', size.names, { face: 'title', ink: ink.names }),
        b('&', 1.3, { ink: ink.gold }),
        b('Aishu', size.names, { face: 'title', ink: ink.names }),
        b('^^ARE GETTING MARRIED^^', 0.8, { ink: ink.small }),
        b('[[ahmedabad]]'),
        b('[[mumbai]]'),
        b('Ahmedabad', size.city, { face: 'title', ink: ink.city }),
        b('Mumbai', size.city, { face: 'title', ink: ink.city }),
        b('26 November 2026', size.date, { ink: ink.date }),
        b('^^SAVE THE DATE · INVITATION TO FOLLOW^^', size.close, { ink: ink.gold }),
        b('[[arc]]'),
      ],
    },
  ],
})

export const templates: Template[] = [
  card('two-cities-line-art-save-the-date', 'Two Cities Line Art Save the Date', 'city-lines', { date: 1.7, names: 3.2, city: 1.9, close: 0.62 }),
  card('two-cities-diagonal-save-the-date', 'Two Cities Diagonal Save the Date', 'city-lines-diagonal', { date: 1.15, names: 2.6, city: 1.7, close: 0.5 }),
]
