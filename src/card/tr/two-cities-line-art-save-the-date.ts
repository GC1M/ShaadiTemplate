import type { Template } from '../../templates'

// The card's page in every language but English: same sections, same marks; only the words change. The two cities are
// Ahmedabad and Mumbai in the sample; a family's own pick follows the language (cities.ts).
const page = (title: string, w: { together: string; names: [string, string]; and: string; married: string; ahmedabad: string; mumbai: string; date: string; save: string }) => ({
  title,
  sections: [`^^${w.together}^^`, w.names[0], w.and, w.names[1], `^^${w.married}^^`, '[[ahmedabad]]', '[[mumbai]]', w.ahmedabad, w.mumbai, w.date, `^^${w.save}^^`, '[[arc]]'].map((body) => ({ heading: '', body })),
})

const tr: NonNullable<Template['tr']> = {
  hi: [page('तारीख़ याद रखें', { together: 'दो शहर, एक साथ', names: ['साक्षु', 'ऐशु'], and: 'और', married: 'विवाह बंधन में बँध रहे हैं', ahmedabad: 'अहमदाबाद', mumbai: 'मुंबई', date: '26 नवंबर 2026', save: 'तारीख़ याद रखें · निमंत्रण जल्द' })],
  mr: [page('तारीख लक्षात ठेवा', { together: 'दोन शहरे, एक सोबत', names: ['साक्षू', 'ऐशू'], and: 'आणि', married: 'लग्नबंधनात अडकत आहेत', ahmedabad: 'अहमदाबाद', mumbai: 'मुंबई', date: '26 नोव्हेंबर 2026', save: 'तारीख लक्षात ठेवा · निमंत्रण लवकरच' })],
  gu: [page('તારીખ યાદ રાખો', { together: 'બે શહેર, એક સાથ', names: ['સાક્ષુ', 'ઐશુ'], and: 'અને', married: 'લગ્નના બંધનમાં બંધાઈ રહ્યા છે', ahmedabad: 'અમદાવાદ', mumbai: 'મુંબઈ', date: '26 નવેમ્બર 2026', save: 'તારીખ યાદ રાખો · આમંત્રણ જલ્દી' })],
  pa: [page('ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖੋ', { together: 'ਦੋ ਸ਼ਹਿਰ, ਇੱਕ ਸਾਥ', names: ['ਸਾਕਸ਼ੂ', 'ਐਸ਼ੂ'], and: 'ਅਤੇ', married: 'ਵਿਆਹ ਦੇ ਬੰਧਨ ਵਿੱਚ ਬੱਝ ਰਹੇ ਹਨ', ahmedabad: 'ਅਹਿਮਦਾਬਾਦ', mumbai: 'ਮੁੰਬਈ', date: '26 ਨਵੰਬਰ 2026', save: 'ਤਾਰੀਖ਼ ਯਾਦ ਰੱਖੋ · ਸੱਦਾ ਜਲਦੀ' })],
  ta: [page('தேதியை குறித்துக்கொள்ளுங்கள்', { together: 'இரு நகரங்கள், ஒன்றாக', names: ['சாக்ஷு', 'ஐஷு'], and: 'மற்றும்', married: 'திருமணம் செய்துகொள்கிறார்கள்', ahmedabad: 'அகமதாபாத்', mumbai: 'மும்பை', date: '26 நவம்பர் 2026', save: 'தேதியை குறித்துக்கொள்ளுங்கள் · அழைப்பிதழ் விரைவில்' })],
}
export default tr
