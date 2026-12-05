import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trGardenSwing from './tr/mehndi-garden-swing'
import trStairLilies from './tr/mehndi-stair-lilies'
import trTerraceFriends from './tr/mehndi-terrace-friends'
import trGreenLehenga from './tr/mehndi-green-lehenga'

// Four English mehendi cards, each copied from a one-page mehendi invitation (a couple on a flowered swing, a couple on
// a stairway with lotus ponds, four friends on a terrace, a bride on a swing). Each is the original artwork with its
// words taken out; the words are typed back over it in the closest fonts we load, so every line stays editable and
// translatable. The cards are 9:16, so the story shape is the art as it is, and print (5:7) uses the same art scaled
// to 85% and cropped 60 px top and bottom, its sides mirrored out to the paper's width (N-print.jpg).

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
const none = () => null
const safe = { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } }

// Where the words sit in the source image (720 x 1280 px): the top and bottom of the text block, and its left and
// right edges. Story text bands are in 540 x 960 px (bottom measured up from the foot), margins in % of the width.
// Print art is the story art x 0.85, cropped 60 px (of 1080 x 1920) top and bottom and padded 81 px each side.
const story = (y0: number, y1: number, x0: number, x1: number): Pick<Page, 'top' | 'bottom' | 'x'> => ({ top: y0 * 0.75, bottom: 960 - y1 * 0.75, x: [(x0 / 720) * 100, 100 - (x1 / 720) * 100] })
const print = (y0: number, y1: number, x0: number, x1: number, dy = 0): NonNullable<Page['print']> & { src: string } => ({
  src: '',
  top: y0 * 0.6375 - 30 + dy,
  bottom: 756 - (y1 * 0.6375 - 30),
  x: [x0 * 0.11806 + 7.5, 100 - (x1 * 0.11806 + 7.5)],
  size: 0.85,
})
// down: how far (in story / print px) to push the top of the text band below the source's, so a tall script's title clears the art above.
const page = (folder: string, y: [number, number], x: [number, number], down: [number, number] = [0, 0], more: Partial<Page> = {}): Page => {
  const p = print(y[0], y[1], x[0], x[1], down[1])
  const st = story(y[0], y[1], x[0], x[1])
  return {
    src: `${BASE}templates/${folder}/1.jpg`,
    ...st,
    top: st.top + down[0],
    print: { ...p, src: `${BASE}templates/${folder}/1-print.jpg` },
    head: 'lang',
    size: 1,
    gap: 0, // each block's own line height carries the spacing the card has
    ...more,
  }
}

const caslon = '"Libre Caslon Text", serif'

export const designs: Design[] = [
  {
    // Garden swing: red brush-script title, green script name, dark brown serif capitals on speckled paper.
    id: 'mehndi-garden-swing',
    sky: '#efe8d8',
    colors: { title: '#8c1613', heading: '#2b1c0a', text: '#2b1c0a', accent: '#2d5016', muted: '#2b1c0a' },
    fonts: { title: '"Engagement", cursive', heading: caslon, body: caslon, names: '"Allura", cursive' },
    type: { body: 1, heading: 1, script: 1 },
    Top: none,
    Bottom: none,
    pages: [page('mehndi-garden-swing', [60, 652], [137, 583], [14, 35])],
    safe,
  },
  {
    // Stairway lilies: green script words and green bold "Venue" among purple serif lines, on a peach-to-lilac sky.
    id: 'mehndi-stair-lilies',
    sky: '#efe3f0',
    colors: { title: '#3a5018', heading: '#3a5018', text: '#6c1f69', accent: '#3a5018', muted: '#6c1f69' },
    fonts: { title: '"Allura", cursive', heading: caslon, body: caslon, names: '"Allura", cursive' },
    type: { body: 1, heading: 1, script: 1 },
    Top: none,
    Bottom: none,
    pages: [page('mehndi-stair-lilies', [172, 634], [100, 620])],
    safe,
  },
  {
    // Terrace friends: green script and magenta serif on a blue sky under a marigold-hung arch.
    id: 'mehndi-terrace-friends',
    sky: '#bfe0f5',
    colors: { title: '#045f2b', heading: '#045f2b', text: '#852c63', accent: '#045f2b', muted: '#852c63' },
    fonts: { title: '"Allura", cursive', heading: caslon, body: caslon, names: '"Allura", cursive' },
    type: { body: 1, heading: 1, script: 1 },
    Top: none,
    Bottom: none,
    pages: [page('mehndi-terrace-friends', [221, 834], [120, 600])],
    safe,
  },
  {
    // Green lehenga: plum serif names and grey serif lines on a pale blue-lilac sky between two vine-wrapped swing ropes.
    id: 'mehndi-green-lehenga',
    sky: '#e9e3f0',
    colors: { title: '#4f2848', heading: '#3d3b3d', text: '#4a4a50', accent: '#4f2848', muted: '#4a4a50' },
    fonts: { title: '"Marcellus", serif', heading: caslon, body: caslon, names: '"Marcellus", serif' },
    type: { body: 1, heading: 1, script: 1 },
    Top: none,
    Bottom: none,
    pages: [page('mehndi-green-lehenga', [195, 707], [110, 610])],
    safe,
  },
]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })
const mehndi = { lang: 'en', event: 'mehendi', symbol: 'floral' } as const

export const templates: Template[] = [
  {
    id: 'mehndi-garden-swing',
    name: 'Garden Swing Mehendi',
    design: 'mehndi-garden-swing',
    ...mehndi,
    featured: true,
    tr: trGardenSwing,
    pages: [
      {
        title: 'Mehendi Ceremony',
        sections: [
          b('Mehendi Ceremony', 2.88, { face: 'title', ink: '#8c1613', leading: 1.0 }),
          b('of', 0.75, { italic: true, leading: 1.001 }),
          b('~Pinal~', 3.2, { leading: 1.138 }),
          b('***FEBRUARY | 20TH | 2024***', 0.99, { leading: 1.37 }),
          b('04:00 PM ONWARDS', 1.08, { italic: true, leading: 2.068 }),
          b('***VENUE:***', 0.93, { leading: 2.11 }),
          b('CANTO, LEVEL P5 CLUB HOUSE,\nPENINSULA BUSINESS PARK,\nLOWER PAREL', 0.88, { italic: true, leading: 1.539 }),
          b('***DINNER:***', 0.92, { leading: 2.662 }),
          b('07:00 PM ONWARDS\n(CHOVIYAR AVAILABLE)', 0.92, { italic: true, leading: 1.631 }),
        ],
      },
    ],
  },
  {
    id: 'mehndi-stair-lilies',
    name: 'Stairway Lilies Mehendi',
    design: 'mehndi-stair-lilies',
    ...mehndi,
    tr: trStairLilies,
    pages: [
      {
        title: 'Mehendi Ceremony',
        sections: [
          b('You are invited to\nthe joyous occasion of', 0.996, { leading: 1.695 }),
          b('~Mehendi~', 2.264, { leading: 1.324 }),
          b('Ceremony of', 1.024, { leading: 1.0 }),
          b('~Mayra~', 2.202, { leading: 1.653 }),
          b('on Sunday, 25 October 2026\n06:00 Pm Onwards', 1.068, { leading: 1.522 }),
          b('***Venue***', 1.092, { ink: '#3a5018', leading: 2.113 }),
          b('Vathan resorts, Bisangarh', 0.997, { leading: 1.0 }),
        ],
      },
    ],
  },
  {
    id: 'mehndi-terrace-friends',
    name: 'Terrace Friends Mehendi',
    design: 'mehndi-terrace-friends',
    ...mehndi,
    tr: trTerraceFriends,
    pages: [
      {
        title: 'Mehendi Ceremony',
        sections: [
          b('You are invited to\nthe joyous occasion of', 1.073, { leading: 1.476 }),
          b('~Mehendi~', 2.942, { leading: 1.332 }),
          b('Ceremony of', 1.129, { leading: 1.0 }),
          b('~Nayra~', 3.05, { leading: 1.295 }),
          b('on Sunday, 25 October 2026\n06:00 Pm Onwards', 1.125, { leading: 1.556 }),
          b('***Venue***', 1.32, { ink: '#045f2b', leading: 1.917 }),
          b('58, Ashtavinayak Nagar,\nNew Savada Road, Raver.', 1.092, { leading: 1.355 }),
          b('Dress Code: Shades Of  Green', 1.071, { ink: '#0a5c39', leading: 3.119 }),
        ],
      },
    ],
  },
  {
    id: 'mehndi-green-lehenga',
    name: 'Green Lehenga Mehendi',
    design: 'mehndi-green-lehenga',
    ...mehndi,
    tr: trGreenLehenga,
    pages: [
      {
        title: 'Mehendi Ceremony',
        sections: [
          b('You are invited to\nthe joyous occasion of', 0.988, { leading: 1.519 }),
          b('~Mehendi~', 2.316, { leading: 2.059 }),
          b('Ceremony of', 1.001, { leading: 1.089 }),
          b('~Mahira~', 2.245, { leading: 2.018 }),
          b('***on Sunday, 25 October 2024***', 0.93, { ink: '#2f2d33', leading: 1.0 }),
          b('10:00 am onwards', 1.015, { ink: '#2f2d33', leading: 2.441 }),
          b('***Venue***', 1.093, { ink: '#2f2d33', leading: 1.517 }),
          b('Vathan resorts, Bisangarh', 1.043, { ink: '#3d3b3d', leading: 0.999 }),
        ],
      },
    ],
  },
]
