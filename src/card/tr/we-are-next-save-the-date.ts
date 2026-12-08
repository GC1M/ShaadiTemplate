import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  hi: [s('तारीख़ याद रखें', 'सबकी शादी\nहो रही है!!', 'अब हमारी बारी है!!', 'जनवरी\n2027')],
  mr: [s('तारीख लक्षात ठेवा', 'सगळ्यांचं लग्न\nहोतंय!!', 'आता आमची बारी!!', 'जानेवारी\n2027')],
  gu: [s('તારીખ યાદ રાખજો', 'બધાના લગ્ન\nથઈ રહ્યા છે!!', 'હવે અમારો વારો!!', 'જાન્યુઆરી\n2027')],
  pa: [s('ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ', 'ਸਭ ਦੇ ਵਿਆਹ\nਹੋ ਰਹੇ ਨੇ!!', 'ਹੁਣ ਸਾਡੀ ਵਾਰੀ ਹੈ!!', 'ਜਨਵਰੀ\n2027')],
  ta: [s('தேதியைக் குறியுங்கள்', 'எல்லோருக்கும் திருமணம்\nநடக்கிறது!!', 'அடுத்து நாங்கள்!!', 'ஜனவரி\n2027')],
}
export default tr
