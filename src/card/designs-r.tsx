import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import trHaldiKunku from './tr/haldi-kunku-thali'

// Haldi Kunku Thali: a Marathi haldi kunku invitation built from licensed artwork of a shared card (maroon ground, rose and lily corners,
// a ring of marigolds round a betel leaf of haldi and kunku, a brass thali at the foot). The art has every word taken
// out, the title included, so no language shows painted words: the title is typed into the ring (the page's lead box)
// and the rest in the cream panel. The divider between the invitation and the date is lifted out as a [[1-divider]]
// cut-out. The card is 9:16, so print has its own 5:7 art (1-print.jpg): the same card with a band cut out of the plain
// middle of the panel and a little off the top (the thali stays whole at the foot).

const BASE = import.meta.env.BASE_URL
const art = (folder: string, widths: Record<string, number>): Ornaments =>
  Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { src: `${BASE}templates/${folder}/${k}.png`, w }]))

// Story band top and bottom in 540x960 px (bottom measured up from the foot); print likewise on the 540x756 art.
const haldiKunku: Design = {
  id: 'haldi-kunku-thali',
  sky: '#fdf6d4',
  colors: { title: '#a40b1e', heading: '#a40b1e', text: '#495914', accent: '#a40b1e', muted: '#6a2a24' },
  fonts: { title: '"Libre Caslon Text", serif', heading: '"Libre Caslon Text", serif', body: '"Libre Caslon Text", serif', names: '"Libre Caslon Text", serif' },
  type: { body: 1, heading: 1 },
  ornaments: art('haldi-kunku-thali', { '1-divider': 16.4 }),
  Top: () => null,
  Bottom: () => null,
  pages: [
    {
      src: `${BASE}templates/haldi-kunku-thali/1.jpg`,
      print: { src: `${BASE}templates/haldi-kunku-thali/1-print.jpg`, top: 308, bottom: 212, size: 1, lead: { box: [210, 107, 120, 150] } },
      top: 373,
      bottom: 201,
      head: true,
      size: 1,
      cols: 1,
      gap: 0.3,
      lead: { box: [210, 175, 120, 150] },
    },
  ],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
}

export const designs: Design[] = [haldiKunku]

const b = (body: string, size?: number, ink?: string, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ink, ...more })
const RED = '#a40b1e'
const GREEN = '#3b5205'
const BROWN = '#6a2a24'

export const templates: Template[] = [
  {
    id: 'haldi-kunku-thali',
    tr: trHaldiKunku,
    name: 'Haldi Kunku Thali Invitation',
    design: 'haldi-kunku-thali',
    lang: 'mr',
    symbol: 'floral',
    event: 'haldi',
    featured: true,
    pages: [
      {
        title: 'हळदी कुंकू',
        sections: [
          b('***हळदी***\n***कुंकू***', 2.15, RED, { face: 'title', leading: 1.2 }),
          b('आपणास कळविण्यात अत्यंत आनंद\nहोत आहे की, आमच्या निवासस्थानी\nहळदी कुंकू समारंभाचे आयोजन\nकरण्यात आले आहे.', 1.38, undefined, { leading: 1.25 }),
          b('[[1-divider]]', 1, undefined, { leading: 2.4 }),
          b('बुधवार दिनांक १९.०१.२०२६,\nरोजी ६ वाजता', 1.38, BROWN, { leading: 1.25 }),
          b('***स्थळ***', 1.5, GREEN, { leading: 1.35 }),
          b('घर नं. ४५, लक्ष्मी नगर,\nहनुमान मंदिराजवळ,\nनागपूर - ४४००१०', 1.33, BROWN, { leading: 1.3 }),
        ],
      },
    ],
  },
]
