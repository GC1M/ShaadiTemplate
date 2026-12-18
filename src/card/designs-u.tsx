import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trMissingPuzzle from './tr/missing-puzzle-save-the-date'

// Missing Puzzle Save the Date, an animated English card built from the owner's licensed video: "The Missing Pieces" (the bride
// and groom, each a jigsaw piece, far apart) and "The Perfect Fit" (the pieces joined). The artwork is the video's own
// two scenes with its words and photos taken out: the pieces are see-through windows (Design pages windows) over a photo
// each, which the family replaces with their own and moves and zooms in the editor, and every word is typed back in
// its own fixed box (Design pages boxes). The preview types the words in one after another and the video download
// plays that with the video's own music. A photo is kept per person (key 100 the bride, 101 the groom), so it shows on
// both pages. The sample photos are the two people in the video.

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
type Box = [number, number, number, number]
const src = (file: string) => `${BASE}templates/missing-puzzle/${file}`
const BRIDE = 100
const GROOM = 101
const wins = (b: Box[]): Page['windows'] => [
  { box: b[0], src: src('girl.jpg'), key: BRIDE, label: 'Bride' },
  { box: b[1], src: src('guy.jpg'), key: GROOM, label: 'Groom' },
]
// The story page and its print art (a 5:7 version of the same scene with its empty paper rows taken out), each with
// its photo windows and the boxes its words go in, in story px (the print art's own 540 x 756 px).
const page = (n: number, still: { top: number; bottom: number; windows: Box[]; boxes: Box[] }, print: typeof still): Page => ({
  src: src(`${n}.webp`),
  top: still.top,
  bottom: still.bottom,
  head: 'lang',
  size: 1,
  windows: wins(still.windows),
  boxes: still.boxes,
  print: { src: src(`${n}-print.webp`), top: print.top, bottom: print.bottom, windows: wins(print.windows), boxes: print.boxes },
  motion: { base: src(`${n}.webp`), music: src('music.m4a') },
})

const none = () => null
const brown = '#3c1a0e'
const design: Design = {
  id: 'missing-puzzle',
  sky: '#efe3cb',
  colors: { title: brown, heading: brown, text: brown, accent: brown, muted: brown },
  fonts: { title: '"Cinzel", serif', heading: '"Libre Caslon Text", serif', body: '"Libre Caslon Text", serif', names: '"Inspiration", cursive' },
  type: { body: 1, heading: 1, lists: 'left' },
  Top: none,
  Bottom: none,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    page(
      1,
      {
        top: 410,
        bottom: 380,
        windows: [[10.5, 204.8, 269.2, 318], [237, 605.2, 272.2, 318]],
        boxes: [[20, 60, 500, 66], [296, 274, 234, 34], [296, 308, 234, 92], [30, 664, 205, 34], [30, 698, 205, 92]],
      },
      {
        top: 330,
        bottom: 280,
        windows: [[10.5, 116.2, 269.2, 318], [237, 427.5, 272.2, 318]],
        boxes: [[20, 22, 500, 56], [296, 185, 234, 34], [296, 219, 234, 92], [30, 486, 205, 34], [30, 520, 205, 92]],
      },
    ),
    page(
      2,
      {
        top: 760,
        bottom: 40,
        windows: [[18, 285.8, 269.2, 318], [233.2, 286.5, 272.2, 318]],
        boxes: [[40, 80, 460, 70], [30, 188, 480, 54], [30, 632, 480, 100], [45, 797, 450, 46], [45, 850, 450, 44]],
      },
      {
        top: 540,
        bottom: 40,
        windows: [[18, 192, 269.2, 318], [233.2, 192.8, 272.2, 318]],
        boxes: [[40, 34, 460, 60], [30, 100, 480, 48], [30, 524, 480, 80], [45, 636, 450, 40], [45, 684, 450, 36]],
      },
    ),
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'missing-puzzle-save-the-date',
    name: 'Missing Puzzle Save the Date',
    design: 'missing-puzzle',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    featured: true,
    tr: trMissingPuzzle,
    pages: [
      {
        title: 'The Missing Pieces',
        sections: [
          b('THE MISSING PIECES', 2.4, { face: 'title' }),
          b('***MISSING PIECE #1***', 1),
          b('~Somewhere in~\n~Hyderabad~', 1.9, { leading: 1.15 }),
          b('***MISSING PIECE #2***', 1),
          b('~Somewhere in~\n~Delhi~', 1.9, { leading: 1.15 }),
        ],
      },
      {
        title: 'The Perfect Fit',
        sections: [
          b('THE PERFECT FIT', 2.2, { face: 'title' }),
          b('~When destiny completed the puzzle~', 1.9),
          b('~Save the Date~', 3.8),
          b('RAHUL & PREETI', 1.9),
          b('***3rd November, 2026***', 1.1),
        ],
      },
    ],
  },
]
