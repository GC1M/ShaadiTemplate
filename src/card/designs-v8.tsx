import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trDancingCouple from './tr/dancing-couple-mehndi'
import trMehendiMehfil from './tr/mehendi-mehfil'

// Two animated English mehndi invitations built from the owner's licensed videos, built like the haldi clips in designs-v7: each
// plays its video with the words taken out (a clean plate pasted over the typed lines, frame by frame) and types the
// words back on cue, so every line stays editable and translatable; stills and downloads are the video's last frame,
// the card, with the words typed on it. Dancing Couple Mehndi opens on a marigold wreath round a gold Ganesha before
// the arch, bells and garlands rise round the dancing couple (free). Mehendi Mehfil drops its striped canopy and
// types "MEHENDI" over the flower before the two friends dance in under the umbrellas (paid, see PAID in price.ts).

const BASE = import.meta.env.BASE_URL
const folder = (f: string) => `${BASE}templates/${f}/`
const None = () => null
type Page = NonNullable<Design['pages']>[number]
const look = (id: string, sky: string, ink: string, text: string, fonts: Design['fonts'], page: Page): Design => ({
  id,
  sky,
  colors: { title: ink, heading: ink, text, accent: ink, muted: text },
  fonts,
  type: { body: 1, heading: 1, lists: 'left', script: 1.7 },
  Top: None,
  Bottom: None,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [page],
})
// crop: story px (of 960) cut from the top of the art for the 5:7 print, which keeps the full width instead of mirroring it
const clip = (id: string, crop: number, top: number, bottom: number, x: [number, number], start: number[], pace: number[], more: Partial<Page> = {}): Page => ({
  src: `${folder(id)}1.jpg`,
  top,
  bottom,
  x,
  head: 'lang',
  size: 1,
  gap: 0,
  print: { src: `${folder(id)}1-print.jpg`, top: top - crop, bottom: bottom + crop - 204 },
  motion: { video: `${folder(id)}1.mp4`, music: `${folder(id)}music.m4a`, start, pace },
  ...more,
})

export const designs: Design[] = [
  look('dancing-couple-mehndi', '#e6e4d2', '#87581a', '#87581a', { title: '"Bodoni Moda", serif', heading: '"Jost", sans-serif', body: '"Jost", sans-serif', names: '"Allura", cursive' },
    clip('dancing-couple-mehndi', 150, 295, 289, [12, 8], [7.6, 7.7, 7.75, 7.95, 8, 8.05, 8.1, 8.15], [35, 40, 25, 10, 30, 25, 40, 20])),
  look('mehendi-mehfil', '#ece8df', '#a03c6d', '#a8603f', { title: '"Marcellus", serif', heading: '"Libre Caslon Text", serif', body: '"Libre Caslon Text", serif', names: '"Pinyon Script", cursive' },
    clip('mehendi-mehfil', 75, 194, 325, [20, 20], [10.6, 10.5, 10.4, 10.3, 10.1, 10.0, 9.85, 9.6], [12, 5, 70, 25, 5, 70, 5, 8], {
      motion: {
        video: `${folder('mehendi-mehfil')}1.mp4`,
        music: `${folder('mehendi-mehfil')}music.m4a`,
        start: [10.6, 10.5, 10.4, 10.3, 10.1, 10.0, 9.85, 9.6],
        pace: [12, 5, 70, 25, 5, 70, 5, 8],
        intro: [{ box: [135, 478, 270, 52], at: [2.2, 5.7] }],
      },
    })),
]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })
const mehndi = { lang: 'en', event: 'mehendi' } as const

export const templates: Template[] = [
  {
    id: 'dancing-couple-mehndi',
    name: 'Dancing Couple Mehndi',
    design: 'dancing-couple-mehndi',
    symbol: 'ganesha',
    ...mehndi,
    featured: true,
    tr: trDancingCouple,
    pages: [
      {
        title: 'Mehndi',
        sections: [
          b('~Mehndi~', 2.6, { leading: 1.1 }),
          b('^^OF^^', 0.6, { leading: 2.5 }),
          b('~Aarya & Deepal~', 1.85, { leading: 1.45 }),
          b('^^WE INVITE YOU TO JOIN OUR MEHENDI^^\n^^CELEBRATION ON^^', 0.66, { leading: 2.1 }),
          b('^^JUNE^^', 1.3, { leading: 1.95 }),
          b('^^MONDAY^^ **24** ^^AT 5PM^^', 1.2, { leading: 1.5 }),
          b('^^2026^^', 1.15, { leading: 2.9 }),
          b('^^VENUE^^\n^^ADDRESS^^', 1, { leading: 1.22 }),
        ],
      },
    ],
  },
  {
    id: 'mehendi-mehfil',
    name: 'Mehendi Mehfil',
    design: 'mehendi-mehfil',
    symbol: 'floral',
    ...mehndi,
    tr: trMehendiMehfil,
    pages: [
      {
        title: 'Mehendi',
        sections: [
          b('^^MEHENDI^^', 2.9, { face: 'title', ink: '#175230' }),
          b('~Mehendi Mehfil~', 1.75, { leading: 1.56 }),
          b('Let’s celebrate the colours of love!', 1.05, { leading: 2.85 }),
          b('of', 1.05, { leading: 0.9 }),
          b('~Sanjana~', 1.6, { leading: 3.2 }),
          b('Join us for Mehendi, Music & Dhol', 1.09, { leading: 1.5 }),
          b('on', 1.05, { leading: 2.5 }),
          b('Sunday, 6th December 2026\n11:00 am onwards', 1.09, { leading: 1.95 }),
          b('Ranchi Gymkhana Club', 1.09, { leading: 4.4 }),
        ],
      },
    ],
  },
]
