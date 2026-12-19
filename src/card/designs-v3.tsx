import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trTicTacToe from './tr/tic-tac-toe-save-the-date'

// Tic Tac Toe Save the Date, an animated English card built from the owner's licensed video in three scenes: a tic-tac-toe
// board filling with the bride's and the groom's sticker photos and hearts ("Bride vs Groom, let's see who wins"),
// "It's a match" with the couple's names over their photo together, then "Mark your calendar" with the date over their
// photo from behind. The video is the paper, the corner flowers and the board with every word and photo taken out (the
// plate it ends on is the still); the words are typed back in on cue (Motion intro for the first two scenes, which
// go again, fixed boxes for the last, which stays) and the photos are stickers on top (Design pages stickers): the
// family's own replace the sample's, one for the bride, the groom, the two together and the two from behind.

const BASE = import.meta.env.BASE_URL
type Box = [number, number, number, number]
const src = (file: string) => `${BASE}templates/tic-tac-toe/${file}`
const BRIDE = 100
const GROOM = 101
const TOGETHER = 102
const BEHIND = 103
const sticker = (file: string, key: number, label: string, box: Box, at?: [number, number?]) => ({ box, src: src(file), key, label, at, die: true })
// Where each sticker sits and when it pops onto the board, in story px and seconds into the video.
const board = [
  sticker('bride.webp', BRIDE, 'Bride', [91, 226, 86, 197], [3.03, 9.3]),
  sticker('bride.webp', BRIDE, 'Bride', [236, 227, 85, 194], [4.93, 9.3]),
  sticker('bride.webp', BRIDE, 'Bride', [391, 229, 89, 200], [6.53, 9.3]),
  sticker('groom.webp', GROOM, 'Groom', [388, 607, 110, 140], [1.97, 9.3]),
  sticker('groom.webp', GROOM, 'Groom', [227, 608, 111, 146], [3.9, 9.3]),
  sticker('groom.webp', GROOM, 'Groom', [65, 608, 110, 146], [5.6, 9.3]),
]

const brown = '#4a2c1c'
const design: Design = {
  id: 'tic-tac-toe',
  sky: '#f2e1c9',
  colors: { title: brown, heading: brown, text: brown, accent: brown, muted: brown },
  fonts: { title: '"Marcellus", serif', heading: '"Cormorant Garamond", serif', body: '"Cormorant Garamond", serif', names: '"Inspiration", cursive' },
  type: { body: 1, heading: 1, lists: 'left' },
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
      // The first four words are the video's opening scenes, in their own boxes (Motion intro): the last three stay on the card.
      boxes: [[60, 170, 420, 54], [140, 222, 260, 46], [100, 808, 340, 96]],
      stickers: [
        ...board,
        sticker('together.webp', TOGETHER, 'Couple', [103, 260, 325, 447], [10.6, 14.35]),
        sticker('behind.webp', BEHIND, 'Couple (back view)', [169, 287, 218, 536], [14.7]),
      ],
      print: {
        src: src('1-print.jpg'),
        top: 0,
        bottom: 0,
        boxes: [[60, 170, 420, 54], [140, 222, 260, 46], [100, 604, 340, 96]],
        stickers: [sticker('behind.webp', BEHIND, 'Couple (back view)', [211, 279, 134, 330])],
      },
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        intro: [
          { box: [215, 52, 140, 116], at: [0.3, 9.3] },
          { box: [155, 170, 285, 52], at: [1, 9.3] },
          { box: [200, 126, 140, 100], at: [10.3, 14.3] },
          { box: [95, 724, 350, 72], at: [10.9, 14.35] },
        ],
        start: [14.9, 15.35, 16.3],
        pace: [22, 110, 40],
      },
    },
  ],
}
export const designs: Design[] = [design]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'tic-tac-toe-save-the-date',
    name: 'Tic Tac Toe Save the Date',
    design: 'tic-tac-toe',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    featured: true,
    tr: trTicTacToe,
    pages: [
      {
        title: 'Save the Date',
        sections: [
          b('BRIDE\nVS\nGROOM', 1.9, { italic: true, leading: 1.25 }),
          b('LET’S SEE WHO WINS', 2.1, { spaced: '0.06em' }),
          b('IT’S A\nMATCH', 2.1, { face: 'title', leading: 1.4 }),
          b('~Pallavi & Sanskar~', 3.9),
          b('~Mark your calendar~', 4.6),
          b('26-11-2026', 4.2, { italic: true }),
          b('~Our forever begins~', 3.9),
        ],
      },
    ],
  },
]
