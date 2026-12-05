import type { Template } from '../../templates'

// The card's one page in every language but Marathi: same sections in the same order, same marks and cut-out; only the words change.
const s = (title: string, ...bodies: string[]) => ({ title, sections: bodies.map((body) => ({ heading: '', body })) })
const tr: NonNullable<Template['tr']> = {
  en: [s('Haldi Kunku', '***Haldi***\n***Kunku***', 'We are delighted to inform you\nthat a Haldi Kunku ceremony\nis being held\nat our residence.', '[[1-divider]]', 'Wednesday, 19.01.2026,\nat 6 o’clock', '***Venue***', 'No. 45, Laxmi Nagar,\nHanuman Mandir Road,\nNagpur - 440010')],
  hi: [s('हल्दी कुमकुम', '***हल्दी***\n***कुमकुम***', 'आपको यह बताते हुए अत्यंत हर्ष\nहो रहा है कि हमारे निवास पर\nहल्दी कुमकुम समारोह का\nआयोजन किया गया है।', '[[1-divider]]', 'बुधवार, दिनांक 19.01.2026,\n6 बजे', '***स्थान***', 'मकान नं. 45, लक्ष्मी नगर,\nहनुमान मंदिर के पास,\nनागपुर - 440010')],
  gu: [s('હળદર કંકુ', '***હળદર***\n***કંકુ***', 'આપને જણાવતાં અત્યંત આનંદ થાય છે\nકે અમારા નિવાસસ્થાને\nહળદર કંકુ સમારંભનું\nઆયોજન કરવામાં આવ્યું છે.', '[[1-divider]]', 'બુધવાર, તારીખ 19.01.2026,\n6 વાગ્યે', '***સ્થળ***', 'ઘર નં. 45, લક્ષ્મી નગર,\nહનુમાન મંદિર પાસે,\nનાગપુર - 440010')],
  pa: [s('ਹਲਦੀ ਕੁਮਕੁਮ', '***ਹਲਦੀ***\n***ਕੁਮਕੁਮ***', 'ਤੁਹਾਨੂੰ ਇਹ ਦੱਸਦਿਆਂ ਅਤਿ ਖੁਸ਼ੀ\nਹੋ ਰਹੀ ਹੈ ਕਿ ਸਾਡੇ ਘਰ ਵਿੱਚ\nਹਲਦੀ ਕੁਮਕੁਮ ਸਮਾਗਮ ਦਾ\nਆਯੋਜਨ ਕੀਤਾ ਗਿਆ ਹੈ।', '[[1-divider]]', 'ਬੁੱਧਵਾਰ, ਮਿਤੀ 19.01.2026,\n6 ਵਜੇ', '***ਸਥਾਨ***', 'ਨੰ. 45, ਲਕਸ਼ਮੀ ਨਗਰ,\nਹਨੂਮਾਨ ਮੰਦਰ ਦੇ ਨੇੜੇ,\nਨਾਗਪੁਰ - 440010')],
  ta: [s('மஞ்சள் குங்குமம்', '***மஞ்சள்***\n***குங்குமம்***', 'எங்கள் இல்லத்தில் மஞ்சள்\nகுங்கும விழா நடைபெறுவதை\nமகிழ்ச்சியுடன் தெரிவித்துக்\nகொள்கிறோம்.', '[[1-divider]]', 'புதன்கிழமை, 19.01.2026,\n6 மணிக்கு', '***இடம்***', '45, லட்சுமி நகர்,\nஅனுமன் கோவில்,\nநாக்பூர் - 440010')],
}
export default tr
