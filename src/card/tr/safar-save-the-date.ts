import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  hi: [s('जल्द ही शादी', 'जल्द ही हमारी', 'शादी', 'होगी')],
  mr: [s('लवकरच लग्न', 'लवकरच आमचं', 'लग्न', 'होईल')],
  gu: [s('ટૂંક સમયમાં લગ્ન', 'ટૂંક સમયમાં અમારા', 'લગ્ન', 'થવાના છે')],
  pa: [s('ਜਲਦੀ ਹੀ ਵਿਆਹ', 'ਜਲਦੀ ਹੀ ਸਾਡਾ', 'ਵਿਆਹ', 'ਹੋਵੇਗਾ')],
  ta: [s('விரைவில் திருமணம்', 'விரைவில் எங்களுக்கு', 'திருமணம்', 'நடக்கும்')],
}
export default tr
