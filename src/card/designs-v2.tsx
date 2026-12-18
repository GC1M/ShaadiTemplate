import type { Section } from '../types'
import type { Design } from './designs'
import type { Template } from '../templates'
import trMeetTheCouple from './tr/meet-the-couple-save-the-date'

// Meet the Couple Save the Date, an animated English card built from the owner's licensed video: a scrapbook on crumpled paper
// that introduces her ("Ghar ki choti beti" with her sticker doodles), him ("Ghar ka eklauta beta"), the two of them
// ("Meet the Couple") and then the announcement with the names, the rings, a hashtag and the date. The video here is
// the original with every word and all three photos taken out (the paper, doodles and flowers stay in it), and the words are typed back in on cue
// (Motion video, motion.ts): the opening lines each in their own box for their stretch of the video (Motion intro),
// the closing page's words in fixed boxes that stay in the still, the image and the print. The people in the video
// are stickers on top (Design pages stickers) with the sample's AI-made portraits cut out at the clip's own place and
// time: the family's own photos replace the bride, the groom and the two together.

const BASE = import.meta.env.BASE_URL
type Box = [number, number, number, number]
const src = (file: string) => `${BASE}templates/meet-the-couple/${file}`

const BRIDE = 100
const GROOM = 101
const TOGETHER = 102
const sticker = (file: string, key: number, label: string, box: Box, at: [number, number]) => ({ box, src: src(file), key, label, at })
// Where each photo sits and when it is on the page, in story px and seconds into the video.
const photos = [
  sticker('bride.webp', BRIDE, 'Bride', [141, 367, 262, 593], [0.6, 5.65]),
  sticker('groom.webp', GROOM, 'Groom', [140, 380, 269, 580], [7.35, 12.4]),
  sticker('together.webp', TOGETHER, 'Couple', [47, 376, 432, 584], [13.15, 17.43]),
]

// The closing page's five words in fixed boxes [x, y, w, h] in story px (540 x 960), and in the print art's px (540 x 756).
const still: Box[] = [[30, 82, 480, 128], [130, 246, 280, 134], [130, 492, 280, 134], [110, 656, 320, 70], [95, 738, 350, 44]]
const print: Box[] = [[30, 52, 480, 128], [130, 190, 280, 134], [130, 398, 280, 134], [110, 524, 320, 70], [95, 594, 350, 44]]

const none = () => null
const wine = '#6e1030'
const design: Design = {
  id: 'meet-the-couple',
  sky: '#ece6d6',
  colors: { title: '#1d0707', heading: '#3a0a14', text: '#2a0a10', accent: wine, muted: '#2a0a10' },
  fonts: { title: '"Inspiration", cursive', heading: '"Cinzel", serif', body: '"Courier New", Courier, monospace', names: '"Pinyon Script", cursive' },
  type: { body: 1, heading: 1, lists: 'left' },
  Top: none,
  Bottom: none,
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
  pages: [
    {
      src: src('1.jpg'),
      print: { src: src('1-print.jpg'), top: 0, bottom: 0, boxes: print },
      top: 0,
      bottom: 0,
      head: 'lang',
      size: 1,
      boxes: still,
      stickers: photos,
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        // The five closing words, one block each in turn, as the video slides them in.
        start: [18, 18.15, 18.35, 18.55, 18.7],
        pace: [9, 70, 70, 50, 30],
        // The opening lines, each in its own box for its stretch of the video: her title and four words, "meet", his
        // title and five words, then "Meet the Couple" and their names.
        intro: [
          { box: [30, 84, 480, 104], at: [0.25, 5.8] },
          { box: [30, 176, 480, 80], at: [1.7, 2.8] },
          { box: [30, 176, 480, 80], at: [2.8, 3.9] },
          { box: [30, 176, 480, 80], at: [3.9, 5] },
          { box: [30, 176, 480, 80], at: [5, 5.9] },
          { box: [40, 410, 460, 140], at: [6.1, 7.2] },
          { box: [30, 84, 480, 104], at: [7.2, 12.45] },
          { box: [30, 176, 480, 80], at: [8.7, 9.5] },
          { box: [30, 176, 480, 80], at: [9.5, 10.3] },
          { box: [30, 176, 480, 80], at: [10.3, 11.35] },
          { box: [30, 176, 480, 80], at: [11.35, 12.15] },
          { box: [30, 176, 480, 80], at: [12.15, 12.45] },
          { box: [90, 40, 360, 80], at: [12.9, 17.4] },
          { box: [110, 122, 320, 96], at: [13.3, 17.4] },
          { box: [10, 272, 520, 116], at: [13.4, 17.4] },
        ],
      },
    },
  ],
}
export const designs: Design[] = [design]

const hand = (body: string, size: number, ink: string): Section => ({ heading: '', body, size, ink, face: 'title', leading: 1.1 })
const dark = '#1d0707'
const crimson = '#8f1d3a'
const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'meet-the-couple-save-the-date',
    name: 'Meet the Couple Save the Date',
    design: 'meet-the-couple',
    lang: 'en',
    event: 'save-the-date',
    symbol: 'floral',
    featured: true,
    tr: trMeetTheCouple,
    pages: [
      {
        title: 'Meet the Couple',
        sections: [
          hand('Ghar ki choti beti', 4.3, dark),
          hand('Pampered', 2.7, crimson),
          hand('social butterfly', 2.7, crimson),
          hand('Curious mind', 2.7, crimson),
          hand('Unapologetically herself', 2.7, crimson),
          hand('meet', 6.5, dark),
          hand('Ghar ka eklauta beta', 4.3, dark),
          hand('Responsible', 2.7, crimson),
          hand('Temperamental', 2.7, crimson),
          hand('Hard to satisfy', 2.7, crimson),
          hand('Thoughtful', 2.7, crimson),
          hand('Practical', 2.7, crimson),
          b('**MEET THE**', 2.1, { ink: dark }),
          b('~Couple~', 3.8, { leading: 1.1 }),
          b('~Vihan & Ritika~', 4.4, { leading: 1.1 }),
          b('***After thoughtful conversations, family blessings, and a little bit of destiny… we said YES to forever. ❤️***', 1.07, { ink: dark }),
          b('~Vihan~', 5.6),
          b('~Ritika~', 5.6),
          b('**#VRitika**', 1.63, { ink: wine }),
          b('***20 AUGUST 2026***', 1.64, { ink: dark }),
        ],
      },
    ],
  },
]
