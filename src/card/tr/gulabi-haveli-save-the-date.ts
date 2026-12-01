import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  hi: [s('तारीख़ याद रखें', '[[mono|KR]]', 'तारीख़ याद रखें', '~क्रिश परमार~\n~&~\n~रिया सोलंकी~', '25 दिसंबर, 2026 | उदयपुर')],
  mr: [s('तारीख लक्षात ठेवा', '[[mono|KR]]', 'तारीख लक्षात ठेवा', '~क्रिश परमार~\n~&~\n~रिया सोळंकी~', '25 डिसेंबर, 2026 | उदयपूर')],
  gu: [s('તારીખ યાદ રાખજો', '[[mono|KR]]', 'તારીખ યાદ રાખજો', '~ક્રિશ પરમાર~\n~&~\n~રિયા સોલંકી~', '25 ડિસેમ્બર, 2026 | ઉદયપુર')],
  pa: [s('ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ', '[[mono|KR]]', 'ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖਣਾ', '~ਕ੍ਰਿਸ਼ ਪਰਮਾਰ~\n~&~\n~ਰੀਆ ਸੋਲੰਕੀ~', '25 ਦਸੰਬਰ, 2026 | ਉਦੈਪੁਰ')],
  ta: [s('தேதியைக் குறியுங்கள்', '[[mono|KR]]', 'தேதியைக் குறியுங்கள்', '~கிரிஷ் பர்மார்~\n~&~\n~ரியா சோலங்கி~', 'டிசம்பர் 25, 2026 | உதய்ப்பூர்')],
}
export default tr
