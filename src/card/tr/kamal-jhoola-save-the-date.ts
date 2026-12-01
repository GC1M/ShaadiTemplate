import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  hi: [s('तारीख़ याद रखें', 'तारीख़\nयाद रखें', '~हार्दी.~\n~&~\n~जय~', '02 | फ़रवरी | 2027')],
  mr: [s('तारीख लक्षात ठेवा', 'तारीख\nलक्षात ठेवा', '~हार्दी.~\n~&~\n~जय~', '02 | फेब्रुवारी | 2027')],
  gu: [s('તારીખ યાદ રાખજો', 'તારીખ\nયાદ રાખજો', '~હાર્દી.~\n~&~\n~જય~', '02 | ફેબ્રુઆરી | 2027')],
  pa: [s('ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ', 'ਤਾਰੀਖ਼\nਯਾਦ ਰੱਖਣਾ', '~ਹਾਰਦੀ.~\n~&~\n~ਜੈ~', '02 | ਫ਼ਰਵਰੀ | 2027')],
  ta: [s('தேதியைக் குறியுங்கள்', 'தேதியைக்\nகுறியுங்கள்', '~ஹார்டி.~\n~&~\n~ஜெய்~', '02 | பிப்ரவரி | 2027')],
}
export default tr
