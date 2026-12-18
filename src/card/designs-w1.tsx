import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import { gujarati } from './designs-f'
import trMorMahel, { build, guWords } from './tr/mor-mahel-kankotri'

// Mor Mahel: a Gujarati kankotri built from licensed artwork of a printed card (teal-green floral arch, peacock palace, cream panels, Ganesha
// and Khodiyar Maa). Each page is the original artwork with its words and the real family's photos taken out; the words
// are typed back in Kankotri Gujarati, every one of them in a box where the printed card had it, so every language lays
// out exactly as the original. Painted lettering (the wedding title, the occasions lockup, the hands, Thank You) are
// lifted out as [[name|words]] cut-outs; the couple and the family of four are sticker photos.
// The art was cut from a 1200x1800 page: the story shape is its centre 1013x1800, the print shape 1680 rows of it, so
// every box below is written in the page's own pixels and converted (SX/SY and PX).

const BASE = import.meta.env.BASE_URL
const SX = 0.533
const SY = 0.5333
const PX = 0.45
const FS = 1.4 * 1.17
type Box = [number, number, number, number]
type Rect = [number, number, number, number]
const r1 = (v: number) => Math.round(v * 10) / 10
const story = ([x0, y0, x1, y1]: Rect): Box => [r1((x0 - 93) * SX), r1(y0 * SY), r1((x1 - x0) * SX), r1((y1 - y0) * SY)]
const print = (py: number) => ([x0, y0, x1, y1]: Rect): Box => [r1(x0 * PX), r1((y0 - py) * PX), r1((x1 - x0) * PX), r1((y1 - y0) * PX)]
// A sticker sits in a box with the cut-out's own aspect (width/height), given by its top-left corner and height.
const sticker = (x0: number, y0: number, h: number, aspect: number): Rect => [x0, y0, x0 + h * aspect, y0 + h]

// Cut-out widths in em of the section's own text: its page width in the 540 px story, over the text size (18 x 1.4 x section size).
const em = (px: number, size: number) => Math.round(((px * SX) / (18 * FS * size)) * 100) / 100
const art = (widths: Record<string, [number, number]>): Ornaments =>
  Object.fromEntries(Object.entries(widths).map(([k, [px, size]]) => [k, { src: `${BASE}templates/mor-mahel/${k}.png`, w: em(px, size) }]))

const PY: Record<number, number> = { 1: 40, 2: 60, 3: 60, 4: 60, 5: 60, 6: 60, 7: 60 }
type Page = NonNullable<Design['pages']>[number]
const page = (n: number, boxes: Rect[], more: Partial<Page> = {}, stickers: { at: Rect; src: string; key: number; label: string }[] = []): Page => ({
  src: `${BASE}templates/mor-mahel/${n}.jpg`,
  print: {
    src: `${BASE}templates/mor-mahel/${n}-print.jpg`,
    top: 200,
    bottom: 100,
    size: 1.18 * 1.17,
    boxes: boxes.map(print(PY[n])),
    ...(stickers.length && { stickers: stickers.map((v) => ({ box: print(PY[n])(v.at), src: v.src, key: v.key, label: v.label })) }),
  },
  top: 300,
  bottom: 100,
  head: 'lang',
  size: FS,
  boxes: boxes.map(story),
  ...(stickers.length && { stickers: stickers.map((v) => ({ box: story(v.at), src: v.src, key: v.key, label: v.label })) }),
  ...more,
})

const BROWN = '#925314'
const sticker1 = `${BASE}templates/mor-mahel/couple-1.webp`
const sticker7 = `${BASE}templates/mor-mahel/couple-7.webp`

const morMahel: Design = {
  id: 'mor-mahel',
  sky: '#fbf7ee',
  colors: { title: BROWN, heading: BROWN, text: BROWN, accent: '#004465', muted: BROWN },
  fonts: { title: 'Georgia, serif', heading: 'Georgia, serif', body: 'Georgia, serif', names: 'Georgia, serif' },
  script: { gu: { title: '"Kankotri Gujarati"', body: '"Kankotri Gujarati"' } },
  type: { body: 1, heading: 1, lists: 'left' },
  ornaments: gujarati(
    art({
      '1-title': [312, 1], '1-hands': [118, 1], '2-title': [311, 1], '2-fl-l': [45, 0.5], '2-fl-r': [45, 0.5], '2-divider': [123, 1],
      '3-hands': [108, 0.7], '3-fl-l': [47, 0.5], '3-fl-r': [47, 0.5], '3-divider': [121, 1], '4-fl-l': [47, 0.5], '4-fl-r': [47, 0.5], '4-divider': [121, 1],
      '5-fl-l': [47, 0.5], '5-fl-r': [47, 0.5], '7-thanks': [311, 1],
    }),
    ['1-title', '7-thanks'],
    { '1-hands': 'below', '3-hands': 'below', '2-title': 'below' },
  ),
  Top: () => null,
  Bottom: () => null,
  pages: [
    page(
      1,
      [
        [415, 495, 785, 600], [360, 762, 690, 892], [440, 878, 700, 914], [420, 1004, 780, 1046], [205, 1085, 550, 1162], [520, 1168, 660, 1248],
        [605, 1255, 1000, 1340], [520, 1376, 725, 1414], [440, 1420, 880, 1668],
      ],
      {},
      [{ at: sticker(30, 1420, 380, 996 / 804), src: sticker1, key: 100, label: 'Couple photo' }],
    ),
    page(
      2,
      [
        [480, 308, 720, 342], [440, 335, 762, 548], [480, 553, 720, 588], [285, 596, 915, 698], [538, 706, 662, 738], [270, 752, 540, 788], [245, 792, 555, 925],
        [635, 752, 985, 788], [625, 792, 985, 925], [338, 935, 462, 965], [742, 935, 866, 965], [460, 975, 745, 1012], [290, 1015, 915, 1155], [310, 1203, 563, 1312],
      ],
      { colors: { accent: '#e3000f' } },
    ),
    page(
      3,
      [[480, 252, 720, 284], [215, 458, 900, 540], [228, 558, 990, 600], [215, 605, 985, 700], [235, 752, 965, 832], [215, 845, 985, 1095], [538, 1112, 662, 1145], [430, 1195, 770, 1378]],
    ),
    page(
      4,
      [[505, 308, 695, 342], [480, 510, 720, 547], [230, 552, 980, 782], [540, 794, 662, 822], [480, 845, 720, 882], [400, 888, 810, 920], [230, 925, 980, 1085], [540, 1094, 662, 1122]],
    ),
    page(5, [[440, 478, 760, 512], [245, 514, 980, 868], [540, 874, 662, 900], [470, 920, 730, 956], [235, 958, 985, 1050], [480, 1055, 720, 1085], [540, 1098, 662, 1126]]),
    page(6, [[480, 412, 720, 446], [400, 450, 800, 650], [540, 656, 662, 684], [480, 745, 720, 780], [370, 785, 835, 848], [540, 855, 662, 883], [470, 968, 730, 1000], [440, 1000, 760, 1030], [540, 1038, 662, 1066]]),
    page(
      7,
      [[370, 598, 830, 672], [470, 668, 730, 704], [300, 735, 905, 885], [440, 885, 760, 932], [320, 940, 880, 985], [440, 1078, 768, 1148]],
      { colors: { heading: '#7b3f10', text: '#7b3f10', accent: '#004030' } },
      [{ at: sticker(300, 250, 485, 990 / 794), src: sticker7, key: 101, label: 'Family photo' }],
    ),
  ],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
}

export const designs: Design[] = [morMahel]

export const templates: Template[] = [
  {
    id: 'mor-mahel-kankotri',
    tr: trMorMahel,
    name: 'Mor Mahel Peacock Palace Kankotri',
    design: 'mor-mahel',
    lang: 'gu',
    symbol: 'ganesha',
    also: ['khodiyar'],
    event: 'wedding',
    pages: build(guWords),
  },
]
