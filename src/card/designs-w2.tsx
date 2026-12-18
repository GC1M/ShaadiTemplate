import type { Design, Ornaments } from './designs'
import type { Template } from '../templates'
import { gujarati } from './designs-f'
import trRamVivah from './tr/ram-vivah-kankotri'

// Ram Vivah: a Gujarati kankotri built from licensed artwork of a printed card (painted Ram and Sita wedding scenes on parchment). Each page
// is the original artwork with its words taken out, and the words are typed back in Hind Vadodara. The small stamps the
// words sat between (Ganesha inside the title, the joined hands, the word "sangathe", the dividers) are lifted out as
// [[name]] cut-outs; the corner stamps (Butbhavani, Ramdevpir) and the shloka page's Ganesha stay in the artwork.
// The printed card is taller than 9:16 and narrower than 5:7, so each page is stretched through its plain parchment for
// the story shape and squeezed there (with soft side margins) for print. The real couple's photo in the cover's arch is
// replaced by the sample couple, shown through a see-through window.

const BASE = import.meta.env.BASE_URL
const SAMPLE_PHOTO = `${BASE}templates/couple-sample.jpg`
const art = (folder: string, widths: Record<string, number>): Ornaments =>
  Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { src: `${BASE}templates/${folder}/${k}.png`, w }]))
type Page = NonNullable<Design['pages']>[number]
type Box = [number, number, number, number]
const page = (n: number, story: [number, number], print: [number, number], more: Partial<Page> = {}, printMore: Partial<NonNullable<Page['print']>> = {}, ext = 'jpg'): Page => ({
  src: `${BASE}templates/ram-vivah/${n}.${ext}`,
  print: { src: `${BASE}templates/ram-vivah/${n}-print.${ext}`, top: print[0], bottom: print[1], ...printMore },
  top: story[0],
  bottom: story[1],
  head: 'lang',
  size: 1,
  ...more,
})
// The three header lines and the title of pages 3 to 5, each in its own box (story px, then print px on 540x756).
const hdr: Box[] = [[12, 14, 106, 14], [216, 14, 104, 14], [434, 14, 94, 14], [128, 28, 284, 58]]
const hdrPrint: Box[] = [[29, 13, 100, 12], [220, 13, 98, 12], [426, 13, 88, 12], [138, 26, 264, 54]]

const ornaments = gujarati(
  art('ram-vivah', {
    '2-sangathe': 4.2, '2-flourish': 13, '3-ganesh': 2.7, '3-hands': 2.6, '4-ganesh': 2.7, bar: 10,
    'swirl-l': 2.6, 'swirl-r': 2.6, 'swirl-s-l': 2.5, 'swirl-s-r': 2.5,
  }),
  ['2-sangathe'],
)
// The joined hands carry their words ("na shubh lagn") under them in every language, typed as [[3-hands|words]].
ornaments['3-hands'] = { ...ornaments['3-hands'], at: 'below' }

const ramVivah: Design = {
  id: 'ram-vivah',
  sky: '#f4dcc0',
  colors: { title: '#6b3a14', heading: '#003e5d', text: '#6b3a14', accent: '#b0000b', muted: '#6b3a14', names: '#b0000b' },
  fonts: { title: 'Georgia, serif', heading: 'Georgia, serif', body: 'Georgia, serif', names: 'Georgia, serif' },
  script: { gu: { title: '"Kankotri Gujarati"', body: '"Kankotri Gujarati"' } },
  type: { body: 1, heading: 0.75 },
  ornaments,
  Top: () => null,
  Bottom: () => null,
  pages: [
    page(1, [0, 0], [0, 0], { photo: { box: [38, 162, 464, 616], src: SAMPLE_PHOTO }, boxes: [[30, 40, 480, 90], [20, 800, 500, 100]], size: 1 }, { windows: [{ box: [53, 81, 432, 574], src: SAMPLE_PHOTO, key: 0 }], boxes: [[40, 10, 460, 64], [30, 668, 480, 78]] }, 'webp'),
    page(2, [177, 468], [150, 438], { cols: 1, gap: 1 }),
    page(3, [112, 506], [105, 473], { boxes: hdr, cols: 1, spread: true }, { boxes: hdrPrint, spread: true }),
    page(4, [102, 427], [95, 399], { boxes: hdr, cols: 2, spread: true }, { boxes: hdrPrint, spread: true }),
    page(5, [134, 410], [81, 383], { boxes: hdr, cols: 2, spread: true }, { boxes: hdrPrint, spread: true }),
    page(6, [13, 518], [8, 484], { cols: 1, size: 1.6, x: [2, 2] }),
    page(7, [21, 485], [12, 453], { cols: 1, size: 1.6, x: [2, 2] }),
    page(8, [36, 506], [21, 473], { cols: 1, spread: true }, { spread: true }),
  ],
  safe: { story: { top: 0, bottom: 0, x: 34 }, print: { top: 0, bottom: 0, x: 28 } },
}

export const designs: Design[] = [ramVivah]

export const templates: Template[] = [
  {
    id: 'ram-vivah-kankotri',
    tr: trRamVivah,
    name: 'Ram Vivah Kankotri',
    design: 'ram-vivah',
    lang: 'gu',
    symbol: 'ram-sita',
    also: ['ganesha', 'butbhavani', 'ramdevpir'],
    event: 'wedding',
    pages: [
      {
        title: 'ઝાલા પરિવાર',
        sections: [
          { heading: '', body: '***ઝાલા પરિવાર***', size: 3.0 },
          { heading: '', body: '~Krupali & Yashraj~', size: 3.0 },
        ],
      },
      {
        title: 'શુભ વિવાહ',
        sections: [
          { heading: '', body: '**ચિ. કૃપાલીબા** [[2-sangathe|સંગાથે]] **ચિ. યશરાજસિંહ**', size: 1.25 },
          { heading: '', body: '[[2-flourish]]', size: 1 },
          { heading: '', body: '***તા. ૧૪/૧૧/૨૦૨૭, રવિવાર***', size: 1.0 },
          { heading: '', body: '[[swirl-s-l]] **|| નિમંત્રક ||** [[swirl-s-r]]', size: 0.9 },
          { heading: '', body: '***સ્વ. હરપાલસિંહ જોરસંગભાઈ ઝાલા***\n***શ્રી મહેન્દ્રસિંહ હરપાલસિંહ ઝાલા***\n***શ્રી વિરાજ મહેન્દ્રસિંહ ઝાલા***', size: 0.7 },
          { heading: '', body: 'રાજપરા, તા./જિ. લીંબડી (સુ.નગર).\nમો. ૯૮૭૬૫ ૪૩૨૧૦, ૯૧૨૩૪ ૫૬૭૮૯', size: 0.7 },
        ],
      },
      {
        title: 'વિવાહ સંસ્કાર',
        sections: [
          { heading: '', body: '|| જય બુટભવાની માં ||', size: 0.6 },
          { heading: '', body: '|| શ્રી ગણેશાય નમઃ ||', size: 0.6 },
          { heading: '', body: '|| જય રામદેવપીર ||', size: 0.6 },
          { heading: '', body: '**|| વિવાહ** [[3-ganesh]] **સંસ્કાર ||**', size: 0.9 },
          { heading: '', body: '***સ્નેહી સ્વજન શ્રી,*** ____________________', size: 0.7 },
          { heading: '', body: 'સહર્ષ ખુશાલી સાથ જણાવવાનું કે અમારા સદ્ગુરુ સંતશ્રી રામદાસબાપા ના ઉપવનમાં તેમજ\nપ.પૂ. મહંતશ્રી હરિદાસબાપુ ના સાનિધ્યમાં તેમજ અમારા કુળદેવી શ્રી બુટભવાની માતાજી તથા\nઈષ્ટદેવ રામદેવજી મહારાજની અમી નજર હેઠળ ઉત્સવ કરી રહ્યા છીએ', size: 0.69 },
          { heading: '', body: '***રાજપરા નિવાસી અ.સૌ. ભારતીબેન તથા શ્રી મહેન્દ્રસિંહ હરપાલસિંહ ઝાલા ની સુપુત્રી***', size: 0.58 },
          { heading: '', body: '**ચિ. કૃપાલીબા** [[3-hands|ના શુભ લગ્ન]] **ચિ. યશરાજસિંહ**', size: 1.1 },
          { heading: '', body: '***સાયલા નિવાસી અ.સૌ. મીનાબેન તથા શ્રી ભરતસિંહ ચૌહાણ ના સુપુત્ર સાથે***', size: 0.67 },
          { heading: '', body: 'સંવત ૨૦૮૪ ના કારતક સુદ પુનમ ને રવિવાર, તા. ૧૪/૧૧/૨૦૨૭ ના રોજ નિરધાર્યા છે.\nતો મંગલ ઘડિયે સપ્તપદિ મંત્રોચ્ચાર સાથે પ્રભુતામાં પગલા પાડતા નવદંપતિને વાત્સલ્ય\nમોતીએ વધાવવા અને અંતરના શુભ આશિષ આપવા સહપરિવાર\nપધારવા સૌને અમારૂ ભાવભર્યું આમંત્રણ છે.', size: 0.7 },
        ],
      },
      {
        title: 'મંગલિક અવસરો',
        sections: [
          { heading: '', body: '|| જય બુટભવાની માં ||', size: 0.6 },
          { heading: '', body: '|| શ્રી ગણેશાય નમઃ ||', size: 0.6 },
          { heading: '', body: '|| જય રામદેવપીર ||', size: 0.6 },
          { heading: '', body: '**|| મંગલિક** [[4-ganesh]] **અવસરો ||**', size: 0.9 },
          { heading: '...|| ગીત ગુંજન ||...', body: '[[bar]]\nકારતક સુદ ૧૩ ને શુક્રવાર\nતા. ૧૨/૧૧/૨૦૨૭, રાત્રે ૯:૦૦ કલાકે\n***જ્યોતિબેન પી. ઝાલા***\n***પ્રતિભાબેન કે. ઝાલા***', size: 0.8 },
          { heading: '...|| રૂડા મંડપ રોપાશે ||...', body: '[[bar]]\nકારતક સુદ ૧૪ ને શનિવાર\nતા. ૧૩/૧૧/૨૦૨૭, સવારે ૯:૦૦ કલાકે\n***ભારતીબેન એન. ઝાલા***', size: 0.8 },
          { heading: '...|| રાસ ગરબા ||...', body: '[[bar]]\nકારતક સુદ ૧૪ ને શનિવાર\nતા. ૧૩/૧૧/૨૦૨૭, રાત્રે ૯:૦૦ કલાકે\n***દિવ્યાબેન આર. ઝાલા***\n***કાજલબેન એ. ઝાલા***', size: 0.8 },
          { heading: '', body: '[[swirl-l]] **|| શુભ લગ્ન સ્થળ ||** [[swirl-r]]', size: 0.8 },
          { heading: '', body: '***સ્વ. હરપાલસિંહ જોરસંગભાઈ ઝાલા***\n***શ્રી મહેન્દ્રસિંહ હરપાલસિંહ ઝાલા***\n***શ્રી વિરાજ મહેન્દ્રસિંહ ઝાલા***', size: 0.65 },
          { heading: '', body: 'રાજપરા, તા./જિ. લીંબડી (સુ.નગર).\nમો. ૯૮૭૬૫ ૪૩૨૧૦, ૯૧૨૩૪ ૫૬૭૮૯', size: 0.65 },
        ],
      },
      {
        title: 'સોનેરી અવસરો',
        sections: [
          { heading: '', body: '|| જય ગેબીરામ ||', size: 0.6 },
          { heading: '', body: '|| શ્રી ગણેશાય નમઃ ||', size: 0.6 },
          { heading: '', body: '|| જય ભગતદાદા ||', size: 0.6 },
          { heading: '', body: '**|| સોનેરી** [[4-ganesh]] **અવસરો ||**', size: 0.9 },
          { heading: '...|| જાન આગમન ||...', body: '[[bar]]\nકારતક સુદ પુનમ ને રવિવાર\nતા. ૧૪/૧૧/૨૦૨૭ ના રોજ\n***સુનીતાબેન જે. ઝાલા***', size: 0.8 },
          { heading: '...|| હસ્ત મેળાપ ||...', body: '[[bar]]\nકારતક સુદ પુનમ ને રવિવાર\nતા. ૧૪/૧૧/૨૦૨૭ ના રોજ\nબપોરે ૧૨:૩૦ કલાકે', size: 0.8 },
          { heading: '...|| સ્વરૂચી ભોજન ||...', body: '[[bar]]\nકારતક સુદ પુનમ ને રવિવાર\nતા. ૧૪/૧૧/૨૦૨૭, બપોરે ૧૧:૦૦ કલાકે\nઆપશ્રી *સર્વો* પધારશોજી.\n***શારદાબેન એસ. ઝાલા***\n***મમતાબેન વી. ઝાલા***', size: 0.8 },
          { heading: '', body: '[[swirl-l]] **|| શુભ લગ્ન સ્થળ ||** [[swirl-r]]', size: 0.8 },
          { heading: '', body: '***સ્વ. હરપાલસિંહ જોરસંગભાઈ ઝાલા***\n***શ્રી મહેન્દ્રસિંહ હરપાલસિંહ ઝાલા***\n***શ્રી વિરાજ મહેન્દ્રસિંહ ઝાલા***', size: 0.65 },
          { heading: '', body: 'રાજપરા, તા./જિ. લીંબડી (સુ.નગર).\nમો. ૯૮૭૬૫ ૪૩૨૧૦, ૯૧૨૩૪ ૫૬૭૮૯', size: 0.65 },
        ],
      },
      {
        title: 'આર્શિવચન',
        sections: [
          { heading: '', body: '[[swirl-s-l]] **|| આર્શિવચન ||** [[swirl-s-r]]', size: 0.5 },
          { heading: '', body: 'સ્વ. હરપાલસિંહ જોરસંગભાઈ ઝાલા\nગં.સ્વ. નંદકુંવરબા હરપાલસિંહ ઝાલા', size: 0.45 },
          { heading: '', body: '[[swirl-s-l]] **|| સ્નેહાધિન ||** [[swirl-s-r]]', size: 0.5 },
          { heading: '', body: 'સ્વ. મેરુભાઈ જાદવભાઈ ઝાલા//સ્વ. રાયસંગભાઈ જાદવભાઈ ઝાલા//સ્વ. વજુભાઈ જાદવભાઈ ઝાલા//સ્વ. માનસંગભાઈ જાદવભાઈ ઝાલા//શ્રી દેવાભાઈ જાદવભાઈ ઝાલા//સ્વ. કાળુભાઈ જોરસંગભાઈ ઝાલા//શ્રી ભરતસિંહ જોરસંગભાઈ ઝાલા//સ્વ. રતનસિંહ જોરસંગભાઈ ઝાલા//શ્રી અજિતસિંહ કાળુભાઈ ઝાલા <> શ્રી ભુપતભાઈ રાયસંગભાઈ ઝાલા//શ્રી ધીરસિંહ રાયસંગભાઈ ઝાલા//શ્રી વિક્રમસિંહ વજુભાઈ ઝાલા//શ્રી નરેન્દ્રસિંહ વજુભાઈ ઝાલા//શ્રી ગજેન્દ્રસિંહ માનસંગભાઈ ઝાલા//શ્રી મહિપતસિંહ દેવાભાઈ ઝાલા//શ્રી હિંમતસિંહ દેવાભાઈ ઝાલા//શ્રી જયદીપસિંહ ભરતસિંહ ઝાલા//શ્રી પ્રતાપસિંહ રતનસિંહ ઝાલા', size: 0.46 },
          { heading: '', body: '***|| મોસાળ પક્ષ ||***//શ્રી હરિસિંહ ભીમજીભાઈ સોલંકી//શ્રી ગોવિંદસિંહ ભીમજીભાઈ સોલંકી//શ્રી અશોકસિંહ રામજીભાઈ સોલંકી//શ્રી વિક્રમસિંહ રામજીભાઈ સોલંકી//શ્રી જયપાલસિંહ નાનજીભાઈ સોલંકી <> ***|| ભાણેજ પક્ષ ||***//શ્રી હરિશસિંહ વલ્લભભાઈ રાઠોડ (દેવગઢ)//શ્રી માલદેવસિંહ પ્રભાતસિંહ રાઠોડ (સાયલા)//શ્રી વૈભવસિંહ નરેન્દ્રસિંહ ચુડાસમા (ચુડા)//શ્રી હિત હઠીસિંહ ચૌહાણ (લખતર)//શ્રી દક્ષ જિતુભાઈ રાઠોડ (મૂળી)//શ્રી ભવ્યરાજ અશોકભાઈ જાદવ (ધ્રાંગધ્રા) <> ***|| દિકરી બા ||***//ખુશ્બુબેન પૃથ્વીરાજસિંહ ચૌહાણ//માનસી જુવાનસિંહ ઝાલા//મીના સુરેશભાઈ ઝાલા//વૈદેહી અજિતસિંહ ઝાલા//પૂર્વી કરણસિંહ ઝાલા', size: 0.4 },
        ],
      },
      {
        title: 'દર્શનાભિલાષી',
        sections: [
          { heading: '', body: '[[swirl-s-l]] **|| દર્શનાભિલાષી ||** [[swirl-s-r]]', size: 0.5 },
          { heading: '', body: 'શ્રી પ્રવીણભાઈ કાળુભાઈ ઝાલા//શ્રી જુવાનસિંહ કાળુભાઈ ઝાલા//શ્રી અજિતસિંહ મેરુભાઈ ઝાલા//શ્રી સુરેશભાઈ રાયસંગભાઈ ઝાલા//શ્રી કરણસિંહ રાયસંગભાઈ ઝાલા//શ્રી વિજયસિંહ ધીરસિંહ ઝાલા//શ્રી વનરાજસિંહ ધીરસિંહ ઝાલા//શ્રી મુકેશભાઈ વજુભાઈ ઝાલા//શ્રી આકાશસિંહ વજુભાઈ ઝાલા//શ્રી ચિંતનસિંહ માનસંગભાઈ ઝાલા//શ્રી મહાવીરસિંહ ગજેન્દ્રસિંહ ઝાલા//શ્રી આદિત્યસિંહ ગજેન્દ્રસિંહ ઝાલા//શ્રી વિશાલસિંહ દેવાભાઈ ઝાલા//શ્રી કૃપાલસિંહ મહિપતસિંહ ઝાલા//શ્રી કેવલસિંહ હિંમતસિંહ ઝાલા <> શ્રી કૃણાલસિંહ ભરતસિંહ ઝાલા//શ્રી અનુરાગસિંહ રતનસિંહ ઝાલા//શ્રી દક્ષરાજસિંહ જયદીપસિંહ ઝાલા//શ્રી શક્તિસિંહ પ્રતાપસિંહ ઝાલા//શ્રી રાહુલસિંહ પ્રતાપસિંહ ઝાલા//શ્રી જય ભુપતભાઈ ઝાલા//શ્રી શની ભુપતભાઈ ઝાલા//શ્રી વિરલ કરણસિંહ ઝાલા//શ્રી ઉત્તમસિંહ સુરેશભાઈ ઝાલા//શ્રી તીર્થ અજિતસિંહ ઝાલા//શ્રી મિતરાજસિંહ મુકેશભાઈ ઝાલા//શ્રી મંત્રસિંહ વિજયસિંહ ઝાલા//શ્રી શુભમ્ વનરાજસિંહ ઝાલા//શ્રી પરમવીર મહાવીરસિંહ ઝાલા//શ્રી ગર્વરાજ આકાશસિંહ ઝાલા', size: 0.45 },
          { heading: '', body: '[[swirl-s-l]] **|| કલરવ ||** [[swirl-s-r]]', size: 0.5 },
          { heading: '', body: 'પ્રેમથી આવનારને બહાના નથી હોતા, જિંદગીમાં હરઘડી આવા ટાણા નથી હોતા,\nપોતાના છે તેના તેડા નથી હોતા, સાચા સબંધને છેડા નથી હોતા, પ્રેમથી લખી આ કંકોત્રી\nસ્નેહથી સ્વીકારશો, લગ્ન છે મારા બેન, ફઈ તથા માસી ના તો લગ્નમાં જરૂર ને જરૂર આવજો…', size: 0.44 },
          { heading: '', body: '***– ધ્રુવીબા, પૂજાબા, કૃતિબા, રાજવીબા, યશપાલસિંહ…***', size: 0.44 },
        ],
      },
      {
        title: 'ઈ આમંત્રણ',
        sections: [
          { heading: '', body: '**:: ઈ આમંત્રણ ::**', size: 1.1 },
          { heading: '', body: 'સ્નેહી સ્વજનશ્રી,\nઅમારી લાડકવાયી સુપુત્રી ના લગ્નનું', size: 0.7 },
          { heading: '', body: '**ડિજીટલ આમંત્રણ કાર્ડ**', size: 0.85 },
          { heading: '', body: 'આપશ્રી ને મોકલેલ છે.\nજે રૂબરૂ મળ્યા તુલ્ય સમજી જરૂર પધારશોજી.\nઆપશ્રી ને આમંત્રણ મળેલ છે.\nતેનો વળતો જવાબ **OK** કરીને આપશોજી.', size: 0.7 },
          { heading: '', body: 'આપ સ્નેહિજનોની પ્રતિક્ષામાં', size: 0.75 },
          { heading: '', body: '**ઝાલા પરિવાર**', size: 1.4 },
        ],
      },
    ],
  },
]
