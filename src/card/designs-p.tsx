import type { Section } from '../types'
import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import trLalSoneri from './tr/lal-soneri-kankotri'

// Lal Soneri: a Gujarati kankotri copied from a printed card (red roses, gold lanterns, Ganesha). Each page is the
// original artwork with its words taken out; the words are typed back in Hind Vadodara. Pieces that sat between words
// on the first page (the bell between the names, the flourish under the host line) are lifted out as [[name]] cut-outs.
// The card is 5:7, so print uses each page whole (N-print.jpg) and the story shape (N.jpg) is the same art stretched
// taller through its plain middle (page 6, which has flowers down one side, is cropped to 9:16 instead).

const BASE = import.meta.env.BASE_URL
const art = (folder: string, widths: Record<string, number>): Ornaments =>
  Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { src: `${BASE}templates/${folder}/${k}.png`, w }]))
type Page = NonNullable<Design['pages']>[number]
type Box = [number, number, number, number]
// Story band top and bottom in 540x960 px (bottom measured up from the foot); print likewise on the 540x756 art. The
// invocation is the page's lead box, clear of the Ganesha painted under it.
const page = (n: number, story: [number, number], print: [number, number], lead?: Box, more: Partial<Page> = {}, printMore: Partial<NonNullable<Page['print']>> = {}): Page => ({
  src: `${BASE}templates/lal-soneri/${n}.jpg`,
  print: { src: `${BASE}templates/lal-soneri/${n}-print.jpg`, top: print[0], bottom: print[1], ...(lead && { lead: { box: lead } }), ...printMore },
  top: story[0],
  bottom: story[1],
  head: 'lang',
  size: 1.4,
  cols: 1, // one centred column however many lines the family adds, as printed
  ...(lead && { lead: { box: lead } }),
  ...more,
})

const redGold: Design = {
  id: 'lal-soneri',
  sky: '#fdf0dc',
  colors: { title: '#d8a860', heading: '#d82442', text: '#d8a860', accent: '#c03024', muted: '#d8a860' },
  fonts: { title: 'Georgia, serif', heading: 'Georgia, serif', body: 'Georgia, serif', names: 'Georgia, serif' },
  script: { gu: { title: '"Kankotri Gujarati"', body: '"Kankotri Gujarati"' } },
  type: { body: 1, heading: 1 },
  ornaments: art('lal-soneri', { '1-bell': 2.37, '1-flourish': 8.67 }),
  Top: () => null,
  Bottom: () => null,
  pages: [
    page(1, [127, 130], [127, 130], [110, 30, 320, 34], { x: [14, 14], colors: { heading: '#d8a860' } }),
    page(2, [160, 178], [160, 178], [140, 12, 260, 30]),
    page(3, [160, 175], [160, 175], [140, 12, 260, 30], { spread: true }, { spread: true }),
    page(4, [160, 150], [160, 150], [140, 12, 260, 30], { colors: { text: '#d82442', heading: '#7e1e30' } }),
    page(5, [172, 65], [172, 65], [140, 12, 260, 30]),
    // Story: the art is cropped to 9:16 (21% off the sides), so its text band and size are the print's scaled up.
    page(6, [236, 268], [186, 210], undefined, { x: [5.6, 20.7], size: 1.78, colors: { heading: '#d82442', accent: '#d82442' } }, { x: [15, 27], size: 1.4 }),
  ],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
}

export const designs: Design[] = [redGold]

const b = (body: string, size?: number): Section => ({ heading: '', body, size })
const INV = '*|| શ્રી ગણેશાય નમઃ ||*'

export const templates: Template[] = [
  {
    id: 'lal-soneri-kankotri',
    tr: trLalSoneri,
    name: 'Lal Soneri Floral Kankotri',
    design: 'lal-soneri',
    lang: 'gu',
    symbol: 'ganesha',
    event: 'wedding',
    featured: true,
    pages: [
      {
        title: 'ધોળકીયા પરિવાર',
        sections: [
          b(INV, 0.8),
          b('**ધોળકીયા પરિવાર**', 1),
          b('તા. ૦૪/૦૩/૨૦૨૪ને સોમવાર', 0.62),
          b('<<**ચિ. ફેનિલ**', 0.95),
          b('[[1-bell]]'),
          b('>>**ચિ. આશિકા**', 0.95),
          b('***|| નિમંત્રક ||***', 0.6),
          b('[[1-flourish]]'),
          b('***શ્રી વિનુભાઈ પ્રેમજીભાઈ ધોળકીયા***\n***શ્રી સંજયભાઈ પ્રેમજીભાઈ ધોળકીયા***\n***શ્રી જેનિશ વિનુભાઈ ધોળકીયા***', 0.57),
          b('બી-૧૧૭, આદર્શનગર સોસાયટી,\nવિ-૨, છાપરાભાઠા રોડ, અમરોલી, સુરત.\nમો. ૯૮૭૬૫ ૪૩૨૧૦,\nમો. ૯૧૨૩૪ ૫૬૭૮૯', 0.56),
        ],
      },
      {
        title: 'શુભ માંગલિક અવસરો',
        sections: [
          b(INV, 0.66),
          b('*|| શુભ માંગલિક અવસરો ||*', 0.95),
          b('**|| મંડપ મૂહુર્ત ||**', 0.5),
          b('મહા વદ ૮ ને સોમવાર,\nતા. ૦૪/૦૩/૨૦૨૪ના રોજ\nસવારે ૭:૦૦ કલાકે\nઅ.સૌ. અંજલીબેન જેનિશભાઈ\n(સ્થળ : ગુરૂકૃપા ફાર્મ)', 0.6),
          b('**|| સ્વરૂચિ ભોજન ||**', 0.5),
          b('મહા વદ ૮ ને સોમવાર,\nતા. ૦૪/૦૩/૨૦૨૪ના રોજ\nબપોરે ૧૧:૦૦ કલાકે\nઆપશ્રી સર્વો પધારશોજી.\nઅ.સૌ. સોનલબેન સંજયભાઈ\nસ્થળ: ગુરૂકૃપા ફાર્મ, આનંદધારા – ૨ ની પાસે,\nમોટા વરાછા, સુરત.', 0.6),
        ],
      },
      {
        title: 'સોનેરી અવસરો',
        sections: [
          b(INV, 0.66),
          b('*|| સોનેરી અવસરો ||*', 0.95),
          b('**|| જાન આગમન ||**', 0.5),
          b('તા. ૨૧/૧૧/૨૦૨૭ ને રવિવાર\nસાંજે ૬:૦૦ કલાકે', 0.6),
          b('**|| હસ્તમેળાપ ||**', 0.5),
          b('સાંજે ૭:૩૦ કલાકે', 0.6),
          b('**|| ભોજન સમારંભ ||**', 0.5),
          b('રાત્રે ૮:૩૦ કલાકે\nઆપશ્રી સજોડે પધારશોજી', 0.6),
          b('**|| લગ્ન સ્થળ ||**', 0.5),
          b('શ્રીજી પાર્ટી પ્લોટ\nરીંગ રોડ, વરાછા, સુરત', 0.6),
        ],
      },
      {
        title: 'પરિણયોત્સવ',
        sections: [
          b(INV, 0.66),
          b('***|| પરિણયોત્સવ ||***', 0.75),
          b('***સ્નેહી સ્વજન શ્રી,***\n***સહર્ષ જણાવવાનું કે અમારા ઇષ્ટદેવની અસીમ કૃપાથી***\n***અ.સૌ. સુનીતાબેન તથા શ્રી રાજેશભાઈ પટેલની સુપુત્રી***', 0.48),
          b('**ચિ. આશિકા**', 0.9),
          b('ના શુભ લગ્ન', 0.45),
          b('**ચિ. ફેનિલ**', 0.9),
          b('***અ.સૌ. ભાવનાબેન તથા શ્રી વિનુભાઈ ધોળકીયાના સુપુત્ર સાથે***\n***તા. ૨૧/૧૧/૨૦૨૭ ને રવિવારના શુભદિને નિર્ધાર્યા છે.***\n***તો આ શુભ પ્રસંગે નવદંપતીને આશીર્વાદ આપવા સહકુટુંબ***\n***પધારશોજી.***', 0.48),
        ],
      },
      {
        title: 'સ્નેહબંધન',
        sections: [
          b(INV, 0.66),
          b('**|| સ્નેહબંધન ||**', 0.6),
          b('**|| દર્શનાભિલાષી ||**', 0.46),
          b('શ્રી રાજેશભાઈ કાંતિલાલ પટેલ\nશ્રી અનિલભાઈ કાંતિલાલ પટેલ\nશ્રી સુરેશભાઈ કાંતિલાલ પટેલ\nશ્રી મહેશભાઈ રમણલાલ પટેલ\nશ્રી કિરણભાઈ રમણલાલ પટેલ\nશ્રી નિખિલ રાજેશભાઈ પટેલ\nશ્રી રોહન અનિલભાઈ પટેલ\nકુ. ધ્રુવી સુરેશભાઈ પટેલ', 0.62),
          b('**|| મોસાળ પક્ષ ||**', 0.46),
          b('શ્રી વિજયભાઈ નાથાભાઈ શાહ', 0.62),
          b('**|| વ્હાલી દીકરીઓ ||**', 0.46),
          b('અ.સૌ. નેહા સાગર મહેતા\nઅ.સૌ. પૂજા કરણ જોષી', 0.62),
        ],
      },
      {
        title: 'ડિજિટલ આમંત્રણ',
        sections: [
          b('**ડિજિટલ આમંત્રણ**', 0.7),
          b('સ્નેહી સ્વજન, આ ડિજિટલ કાર્ડને\nરૂબરૂ આમંત્રણ સમજી\nઅમારા આંગણે આવેલા\nશુભ પ્રસંગમાં પધારશોજી.\nકાર્ડ વાંચીને *OK* નો રિટર્ન મેસેજ\nકરવા વિનંતી.\n*પટેલ પરિવાર*\nઆપનું હાર્દિક સ્વાગત કરે છે.', 0.73),
        ],
      },
    ],
  },
]
