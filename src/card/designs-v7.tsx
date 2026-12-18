import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trPhoolonKiHaldi from './tr/phoolon-ki-haldi-invitation'
import trMarigold from './tr/marigold-haldi-invitation'
import trMeadow from './tr/meadow-haldi-invitation'
import trArchway from './tr/archway-haldi-invitation'
import trYellowLawn from './tr/yellow-lawn-haldi-invitation'
import trWatercolor from './tr/watercolor-haldi-invitation'

// Phoolon Ki Haldi Invitation, an animated English haldi invitation built from the owner's licensed video: a rose-petal pool
// with two pink elephants (the function's name typed over it for a while), the striped panel with its garlands, and
// at last the invitation card in its vine frame. Like the other video cards, the editor's preview plays the video with
// its words taken out and types them back in on cue (Motion video, motion.ts), so every word stays editable and
// translatable; stills and downloads are the video's last frame, the card, with the words typed on it. The pool's
// title is the page's first section, an intro box that shows only while the pool does.

const BASE = import.meta.env.BASE_URL
const src = (file: string) => `${BASE}templates/phoolon-ki-haldi/${file}`
const plum = '#6e2a4a'
const None = () => null
const design: Design = {
  id: 'phoolon-ki-haldi',
  sky: '#ece6dd',
  colors: { title: plum, heading: plum, text: plum, accent: plum, muted: plum },
  fonts: { title: '"Marcellus", serif', heading: '"Cormorant Garamond", serif', body: '"Libre Caslon Text", serif', names: '"Pinyon Script", cursive' },
  type: { body: 1, heading: 1, lists: 'left', script: 1.7 },
  Top: None,
  Bottom: None,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.jpg'),
      top: 258,
      bottom: 208,
      x: [22, 22],
      head: 'lang',
      size: 1,
      gap: 1.1,
      print: { src: src('1-print.jpg'), top: 212, bottom: 160, size: 1 },
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        // The title over the pool, typed from 8.3 s and gone as the stripes sweep in; then every block of the card in turn.
        start: [19.75, 19.7, 19.8, 19.55, 19.65, 19.9, 19.95],
        pace: [30, 35, 22, 40, 20, 28, 14],
        intro: [{ box: [100, 232, 340, 104], at: [8.3, 11.9] }],
      },
    },
  ],
}

// Four animated haldi invitations and one still one, built from the owner's licensed downloads (the haldi.zio set). The animated
// four play like Phoolon Ki Haldi: the clip with its words taken out under the same words typed back in on cue (their
// start and pace are the clip's own, read off its frames); the clip ends on the card, which is also the still. The fifth
// is a 5:7 watercolour card with its words painted out, like Rose Lantern Haldi.
type Page = NonNullable<Design['pages']>[number]
const folder = (f: string) => `${BASE}templates/${f}/`
const haldi = (id: string, ink: string, fonts: Design['fonts'], page: Page): Design => ({
  id,
  sky: '#f6ecd4',
  colors: { title: ink, heading: ink, text: ink, accent: ink, muted: ink },
  fonts,
  type: { body: 1, heading: 1, lists: 'left', script: 1.7 },
  Top: None,
  Bottom: None,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [page],
})
const clip = (id: string, top: number, bottom: number, x: number, start: number[], pace: number[]): Page => ({
  src: `${folder(id)}1.jpg`,
  top,
  bottom,
  x: [x, x],
  head: 'lang',
  size: 1,
  spread: true,
  motion: { video: `${folder(id)}1.mp4`, start, pace },
})
const serif = { title: '"Marcellus", serif', heading: '"Marcellus", serif', body: '"Jost", sans-serif', names: '"Pinyon Script", cursive' }
const bodoni = { ...serif, title: '"Bodoni Moda", serif', heading: '"Bodoni Moda", serif', body: '"Archivo", sans-serif' }
export const designs: Design[] = [
  design,
  haldi('marigold-haldi', '#7a1d3b', bodoni, clip('marigold-haldi', 107, 484, 15, [1.2, 1.6, 4.6, 4.4, 6.4, 5], [22, 100, 150, 80, 150, 80])),
  haldi('meadow-haldi', '#7a1a1a', { ...bodoni, title: '"Gloock", serif', heading: '"Gloock", serif' }, clip('meadow-haldi', 214, 405, 12, [1, 1.6, 4.6, 3.7, 6.8, 5.5], [22, 110, 150, 79, 150, 77])),
  { ...haldi('archway-haldi', '#3f5a40', { title: '"Gilda Display", serif', heading: '"Gilda Display", serif', body: '"Jost", sans-serif', names: '"Pinyon Script", cursive' }, clip('archway-haldi', 297, 363, 17, [1.7, 1.8, 4.6, 4.3, 7.6, 7.5], [15, 100, 150, 55, 150, 40])), tracking: '-0.03em', type: { body: 1, heading: 1, lists: 'left', script: 1.7, faceTracking: '-0.05em' } },
  { ...haldi('yellow-lawn-haldi', '#262219', { title: '"Libre Caslon Text", serif', heading: '"Gilda Display", serif', body: '"Jost", sans-serif', names: '"Gilda Display", serif' }, { ...clip('yellow-lawn-haldi', 208, 372, 12, [1.6, 2.7, 2.4, 3.6, 5.4, 7], [40, 75, 100, 70, 90, 55]), spread: false, gap: 0.7 }) },
  { ...haldi('watercolor-haldi', '#43653f', { title: '"Gilda Display", serif', heading: '"Gilda Display", serif', body: '"Jost", sans-serif', names: '"Pinyon Script", cursive' }, {
    src: `${folder('watercolor-haldi')}1.jpg`,
    top: 66,
    bottom: 205,
    x: [13, 13],
    head: 'lang',
    size: 1,
    spread: true,
    print: { src: `${folder('watercolor-haldi')}1-print.jpg`, top: 60, bottom: 206, spread: true },
  }), colors: { title: '#43653f', heading: '#43653f', text: '#43653f', accent: '#b8242f', muted: '#43653f' }, tracking: '-0.03em', type: { body: 1, heading: 1, lists: 'left', script: 1.7, faceTracking: '-0.05em' } },
]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'phoolon-ki-haldi-invitation',
    name: 'Phoolon Ki Haldi Invitation',
    design: 'phoolon-ki-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'floral',
    tr: trPhoolonKiHaldi,
    pages: [
      {
        title: 'Phoolon Ki Haldi',
        sections: [
          b('^^VARMALA^^\n&\n^^PHOOLON KI HALDI^^', 1.35, { face: 'title', ink: '#9a5774', leading: 1.2 }),
          b('^^BAHARON PHOOL BARSAO^^', 0.82, { spaced: '0.1em' }),
          b('~Varmala &~\n~Phoolon Ki Haldi~', 1, { leading: 1.55 }),
          b('Celebrating love in full bloom.', 0.78, { italic: true }),
          b('~Harika~\n&\n~Arjun~', 0.85, { leading: 1.6 }),
          b('Saturday, *22nd August 2026*\n*10:30 AM* onwards', 0.84, { leading: 1.4 }),
          b('Mahishmati Farmstays', 0.88),
          b('Dress Code:\nSunset Palette\nPink is reserved for the couple,\nkindly refrain', 0.8, { leading: 1.4 }),
        ],
      },
    ],
  },
  {
    id: 'marigold-haldi-invitation',
    name: 'Marigold Haldi Invitation',
    design: 'marigold-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'floral',
    featured: true,
    tr: trMarigold,
    pages: [
      {
        title: 'Haldi',
        sections: [
          b('TOGETHER WITH OUR FAMILIES,\nWE INVITE YOU TO CELEBRATE THE HALDI\nCEREMONY OF:', 0.77, { leading: 1.2 }),
          b('KUNAL & NEHA', 2.3, { face: 'title', leading: 1 }),
          b('ON', 0.77, { leading: 1.2 }),
          b('20TH FEBRUARY, 2027', 1.3, { face: 'title', leading: 1 }),
          b('AT', 0.77, { leading: 1.2 }),
          b('MARIGOLD GARDENS,\nAHMEDABAD', 0.77, { leading: 1.2 }),
        ],
      },
    ],
  },
  {
    id: 'meadow-haldi-invitation',
    name: 'Meadow Haldi Invitation',
    design: 'meadow-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'floral',
    featured: true,
    tr: trMeadow,
    pages: [
      {
        title: 'Haldi',
        sections: [
          b('TOGETHER WITH OUR FAMILIES,\nWE WARMLY INVITE YOU TO CELEBRATE\nTHE HALDI CEREMONY OF', 0.74, { leading: 1.2 }),
          b('ROHAN & ISHITA', 2.34, { face: 'title', leading: 1.3 }),
          b('ON', 0.74, { leading: 1.2 }),
          b('27TH FEBRUARY, 2027', 1.24, { face: 'title', leading: 1.3 }),
          b('AT', 0.74, { leading: 1.2 }),
          b('GREEN MEADOW FARMS,\nPUNE', 0.74, { leading: 1.2 }),
        ],
      },
    ],
  },
  {
    id: 'archway-haldi-invitation',
    name: 'Archway Haldi Invitation',
    design: 'archway-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'floral',
    featured: true,
    tr: trArchway,
    pages: [
      {
        title: 'Haldi',
        sections: [
          b('TOGETHER WITH OUR FAMILIES,\nWE WARMLY INVITE YOU TO CELEBRATE\nTHE HALDI CEREMONY OF', 0.88, { leading: 1.3 }),
          b('KABIR & RIYA', 3, { face: 'title' }),
          b('ON', 0.88),
          b('21ST FEBRUARY, 2027', 1.6, { face: 'title' }),
          b('AT', 0.88),
          b('SUNRISE BANQUET TERRACE, SURAT', 0.95, { ink: '#5d7a5a' }),
        ],
      },
    ],
  },
  {
    id: 'yellow-lawn-haldi-invitation',
    name: 'Yellow Lawn Haldi Invitation',
    design: 'yellow-lawn-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'floral',
    tr: trYellowLawn,
    pages: [
      {
        title: 'Haldi',
        sections: [
          b('^^You are cordially^^\n^^invited to the^^', 1, { spaced: '0.05em', leading: 1.15 }),
          b('*ANKIT & ANKITA’s*', 1.75, { face: 'title' }),
          b('~Haldi~', 1.85),
          b('On Monday, *20th March 2028*\n10 PM onwards', 1.2, { leading: 1.5 }),
          b('***Dress Code***\n^^SHADES OF YELLOW^^', 0.95, { spaced: '0.05em', leading: 1.5 }),
          b('***Venue***\n^^LOTUS GARDEN LAWNS,^^\n^^VADODARA^^', 0.95, { spaced: '0.05em', leading: 1.5 }),
        ],
      },
    ],
  },
  {
    id: 'watercolor-haldi-invitation',
    name: 'Watercolor Haldi Invitation',
    design: 'watercolor-haldi',
    lang: 'en',
    event: 'haldi',
    symbol: 'ganesha',
    tr: trWatercolor,
    pages: [
      {
        title: 'Haldi',
        sections: [
          b('~Shree Ganeshaya Namah~', 0.65),
          b('TOGETHER WITH OUR FAMILIES,\nWE WARMLY INVITE YOU TO CELEBRATE\nTHE HALDI CEREMONY OF', 1.05, { leading: 1.3 }),
          b('KUNAL & RIYA', 2.7, { face: 'title' }),
          b('ON', 1.05),
          b('21ST FEBRUARY, 2027', 1.9, { face: 'title' }),
          b('AT', 1.05),
          b('THE GARDEN PAVILION, JAIPUR', 1.05, { ink: '#43653f' }),
        ],
      },
    ],
  },
]
