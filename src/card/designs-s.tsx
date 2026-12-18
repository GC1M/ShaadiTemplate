import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import trHaldiKunku from './tr/haldi-kunku-nimantran'

// Haldi Kunku Nimantran: an animated Marathi haldi kunku invitation built from the owner's licensed own video (red card, gold
// Ganesha, a woman lighting a diya over a thali). The editor's preview plays the video with every word taken out and
// types the words back in on cue (Motion video, motion.ts); the still page and the downloads are its last frame. The
// invocation is the page's lead box (it fades in), the haldi and kumkum dots and the stars around "Sthal" are lifted
// out of the video as [[cut-outs]] so the line stays centred whatever the words. The video has its own music
// (music.m4a). The card is 9:16 but print is 5:7, so print has its own wider art (1-print.jpg): the same card with
// plain red let in beside the Ganesha and the bowls and between the thali and the woman.

const BASE = import.meta.env.BASE_URL
type Page = NonNullable<Design['pages']>[number]
const src = (file: string) => `${BASE}templates/haldi-kunku-nimantran/${file}`
const art = (widths: Record<string, number>): Ornaments => Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { src: src(`${k}.png`), w }]))
const None = () => null

const haldiKunku: Design = {
  id: 'haldi-kunku-nimantran',
  sky: '#8a0d0a',
  colors: { title: '#ffe5b9', heading: '#ffe5b9', text: '#f4dad7', accent: '#ffe3b0', muted: '#f4dad7' },
  fonts: { title: '"Marcellus", serif', heading: '"Marcellus", serif', body: '"Marcellus", serif', names: '"Marcellus", serif' },
  type: { body: 1, heading: 1 },
  ornaments: art({ 'dots-l': 3.65, 'dots-r': 3.65, star: 2.05 }),
  Top: None,
  Bottom: None,
  pages: [
    {
      src: src('1.jpg'),
      print: { src: src('1-print.jpg'), top: 284, bottom: 147, x: [12.5, 12.5], lead: { box: [105, 134, 330, 48] } },
      top: 340,
      bottom: 170,
      head: 'lang',
      size: 1,
      x: [15, 15], // inside the gold border strips
      lead: { box: [90, 176, 360, 50] },
      motion: {
        video: src('1.mp4'),
        music: src('music.m4a'),
        lead: 2.3,
        start: [3.78, 4.52, 6.62, 8.92, 10.0, 11.63],
        pace: [16, 11, 13, 15, 100, 12],
      },
    },
  ],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
}

export const designs: Design[] = [haldiKunku]

const b = (body: string, size?: number, more: Partial<Section> = {}): Section => ({ heading: '', body, size, ...more })

export const templates: Template[] = [
  {
    id: 'haldi-kunku-nimantran',
    name: 'Haldi Kunku Nimantran Video Invitation',
    design: 'haldi-kunku-nimantran',
    lang: 'mr',
    symbol: 'ganesha',
    event: 'haldi',
    featured: true,
    tr: trHaldiKunku,
    pages: [
      {
        title: 'हळदी कुंकुम निमंत्रण',
        sections: [
          b('॥ श्री गणेशाय नमः ॥', 1.8, { ink: '#fff4ec' }),
          b('**हळदी कुंकुम निमंत्रण**', 1.35),
          b('साजरे करू मकर संक्रमण, करून संकटावर मात\nहास्याचे हलवे फुटून, तिळगुळांची करू खैरात....\nतिळगुळ घ्या गोड गोड बोला....!', 1.07, { leading: 1.4 }),
          b('आमचे येथे दि. *२१.०१.२०२३* सोमवार रोजी\nसायंकाळी ६ वाजता\nहळदी कुंकू आयोजिले आहे.', 1.1, { leading: 1.52 }),
          b('अगत्याचे येणे करावे हे आग्रहाचे निमंत्रण....', 1.18, { leading: 2.27 }),
          b('[[dots-l]] [[star]] **स्थळ** [[star]] [[dots-r]]', 0.855, { leading: 2.5 }),
          b('द्वारका लॉन्स, नगर -कल्याण रोड,\nअहमदनगर.', 1.19, { leading: 1.4 }),
        ],
      },
    ],
  },
]
