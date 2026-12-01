import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  hi: [s('तारीख़ याद रखें', '~तारीख़ याद रखें~', '12\nदिसंबर\n2026', '***विवाह उत्सव***\n***के लिए***', 'तन्मय\n&\nसेजल')],
  mr: [s('तारीख लक्षात ठेवा', '~तारीख लक्षात ठेवा~', '12\nडिसेंबर\n2026', '***विवाह***\n***सोहळ्यासाठी***', 'तन्मय\n&\nसेजल')],
  gu: [s('તારીખ યાદ રાખજો', '~તારીખ યાદ રાખજો~', '12\nડિસેમ્બર\n2026', '***લગ્ન ઉત્સવ***\n***માટે***', 'તન્મય\n&\nસેજલ')],
  pa: [s('ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ', '~ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ~', '12\nਦਸੰਬਰ\n2026', '***ਵਿਆਹ ਦੇ***\n***ਜਸ਼ਨ ਲਈ***', 'ਤਨਮਯ\n&\nਸੇਜਲ')],
  ta: [s('தேதியைக் குறியுங்கள்', '~தேதியைக் குறியுங்கள்~', '12\nடிசம்பர்\n2026', '***திருமணக்***\n***கொண்டாட்டம்***', 'தன்மய்\n&\nசேஜல்')],
}
export default tr
