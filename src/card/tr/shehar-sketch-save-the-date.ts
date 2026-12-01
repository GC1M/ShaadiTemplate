import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  hi: [s('तारीख़ याद रखें', '[[mono|KS]]', 'सबकी\nशादी हो रही है', 'अब हमारी बारी है...', 'तारीख़ ~याद~ रखें', 'जनवरी 2027', '[[heart|16]] [[heart|17]]')],
  mr: [s('तारीख लक्षात ठेवा', '[[mono|KS]]', 'सगळ्यांचंच\nलग्न होतंय', 'आता आमची बारी...', 'तारीख ~लक्षात~ ठेवा', 'जानेवारी 2027', '[[heart|16]] [[heart|17]]')],
  gu: [s('તારીખ યાદ રાખજો', '[[mono|KS]]', 'બધાના\nલગ્ન થઈ રહ્યા છે', 'હવે અમારો વારો...', 'તારીખ ~યાદ~ રાખજો', 'જાન્યુઆરી 2027', '[[heart|16]] [[heart|17]]')],
  pa: [s('ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ', '[[mono|KS]]', 'ਸਭ ਦੇ\nਵਿਆਹ ਹੋ ਰਹੇ ਨੇ', 'ਹੁਣ ਸਾਡੀ ਵਾਰੀ ਹੈ...', 'ਤਾਰੀਖ਼ ~ਯਾਦ~ ਰੱਖਣਾ', 'ਜਨਵਰੀ 2027', '[[heart|16]] [[heart|17]]')],
  ta: [s('தேதியைக் குறியுங்கள்', '[[mono|KS]]', 'எல்லோருக்கும்\nதிருமணம் நடக்கிறது', 'இப்போது எங்கள் முறை...', 'தேதியைக் ~குறியுங்கள்~', 'ஜனவரி 2027', '[[heart|16]] [[heart|17]]')],
}
export default tr
