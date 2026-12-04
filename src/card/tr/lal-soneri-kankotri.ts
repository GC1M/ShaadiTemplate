import type { Template } from '../../templates'

// The printed card's pages in every language but Gujarati: same pages, same sections, same marks; only the words change.
// Each language fills the same words list, and one builder lays them out in the printed card's order.
type W = {
  inv: string; family: string; date: string; groom: string; bride: string; host: string; sponsors: [string, string, string]; address: string
  t2: string; mandap: string; mandapBody: string; swaruchi: string; swaruchiBody: string
  t3: string; jaan: string; jaanBody: string; hast: string; hastBody: string; bhojan: string; bhojanBody: string; lagna: string; lagnaBody: string
  t4: string; intro: [string, string, string]; weds: string; tail: [string, string, string, string]
  t5: string; darshan: string; names: string; mosal: string; mosalName: string; vhali: string; vhaliNames: string
  t6: string; digital: string
}
const s = (body: string) => ({ heading: '', body })
const build = (w: W) => [
  {
    title: w.family,
    sections: [
      s(`*${w.inv}*`), s(`**${w.family}**`), s(w.date), s(`<<**${w.groom}**`), s('[[1-bell]]'), s(`>>**${w.bride}**`),
      s(`***|| ${w.host} ||***`), s('[[1-flourish]]'), s(w.sponsors.map((x) => `***${x}***`).join('\n')), s(w.address),
    ],
  },
  {
    title: w.t2,
    sections: [
      s(`*${w.inv}*`), s(`*|| ${w.t2} ||*`), s(`**|| ${w.mandap} ||**`), s(w.mandapBody), s(`**|| ${w.swaruchi} ||**`), s(w.swaruchiBody),
    ],
  },
  {
    title: w.t3,
    sections: [
      s(`*${w.inv}*`), s(`*|| ${w.t3} ||*`), s(`**|| ${w.jaan} ||**`), s(w.jaanBody), s(`**|| ${w.hast} ||**`), s(w.hastBody),
      s(`**|| ${w.bhojan} ||**`), s(w.bhojanBody), s(`**|| ${w.lagna} ||**`), s(w.lagnaBody),
    ],
  },
  {
    title: w.t4,
    sections: [
      s(`*${w.inv}*`), s(`***|| ${w.t4} ||***`), s(w.intro.map((x) => `***${x}***`).join('\n')), s(`**${w.bride}**`), s(w.weds), s(`**${w.groom}**`),
      s(w.tail.map((x) => `***${x}***`).join('\n')),
    ],
  },
  {
    title: w.t5,
    sections: [
      s(`*${w.inv}*`), s(`**|| ${w.t5} ||**`), s(`**|| ${w.darshan} ||**`), s(w.names), s(`**|| ${w.mosal} ||**`), s(w.mosalName),
      s(`**|| ${w.vhali} ||**`), s(w.vhaliNames),
    ],
  },
  { title: w.t6, sections: [s(`**${w.t6}**`), s(w.digital)] },
]

const en: W = {
  inv: '|| Shri Ganeshaya Namah ||', family: 'Dholakiya Family', date: 'Monday, 04/03/2024', groom: 'Chi. Fenil', bride: 'Chi. Ashika', host: 'Invited by',
  sponsors: ['Shri Vinubhai Premjibhai Dholakiya', 'Shri Sanjaybhai Premjibhai Dholakiya', 'Shri Jenish Vinubhai Dholakiya'],
  address: 'B-117, Adarshnagar Society,\nV-2, Chhaprabhatha Road, Amroli, Surat.\nMo. 98765 43210,\nMo. 91234 56789',
  t2: 'Auspicious Ceremonies', mandap: 'Mandap Muhurat', mandapBody: 'Magh Vad 8, Monday,\n04/03/2024\nat 7:00 AM\nSmt. Anjaliben Jenishbhai\n(Venue : Gurukrupa Farm)',
  swaruchi: 'Lunch', swaruchiBody: 'Magh Vad 8, Monday,\n04/03/2024\nat 11:00 AM\nYou are all warmly invited.\nSmt. Sonalben Sanjaybhai\nVenue: Gurukrupa Farm, near Ananddhara - 2,\nMota Varachha, Surat.',
  t3: 'Golden Occasions', jaan: 'Baraat Arrival', jaanBody: 'Sunday, 21/11/2027\nat 6:00 PM', hast: 'Hastmelap', hastBody: 'at 7:30 PM',
  bhojan: 'Dinner Reception', bhojanBody: 'at 8:30 PM\nYou are warmly invited with your spouse', lagna: 'Wedding Venue', lagnaBody: 'Shreeji Party Plot\nRing Road, Varachha, Surat',
  t4: 'Wedding Celebration',
  intro: ['Dear Shri,', 'With joy, by the grace of our Ishtadev,', 'the daughter of Smt. Sunitaben and Shri Rajeshbhai Patel'],
  weds: 'weds',
  tail: ['with the son of Smt. Bhavnaben and Shri Vinubhai Dholakiya', 'on Sunday, 21/11/2027, an auspicious day, has been decided.', 'On this joyous occasion, please join us with your family', 'to bless the newly wedded couple.'],
  t5: 'Bonds of Love', darshan: 'Eager to Meet You', names: 'Shri Rajeshbhai Kantilal Patel\nShri Anilbhai Kantilal Patel\nShri Sureshbhai Kantilal Patel\nShri Maheshbhai Ramanlal Patel\nShri Kiranbhai Ramanlal Patel\nShri Nikhil Rajeshbhai Patel\nShri Rohan Anilbhai Patel\nKu. Dhruvi Sureshbhai Patel',
  mosal: 'Maternal Family', mosalName: 'Shri Vijaybhai Nathabhai Shah', vhali: 'Dear Daughters', vhaliNames: 'Smt. Neha Sagar Mehta\nSmt. Pooja Karan Joshi',
  t6: 'Digital Invitation',
  digital: 'Dear family and friends,\nplease treat this digital card\nas a personal invitation\nand grace our home\non this auspicious occasion.\nAfter reading, please reply *OK*.\n*Patel Family*\nwelcomes you warmly.',
}
const hi: W = {
  inv: '॥ श्री गणेशाय नमः ॥', family: 'धोलकिया परिवार', date: 'सोमवार, 04/03/2024', groom: 'चि. फेनिल', bride: 'चि. आशिका', host: 'निमंत्रक',
  sponsors: ['श्री विनुभाई प्रेमजीभाई धोलकिया', 'श्री संजयभाई प्रेमजीभाई धोलकिया', 'श्री जेनिश विनुभाई धोलकिया'],
  address: 'बी-117, आदर्शनगर सोसाइटी,\nवि-2, छापराभाठा रोड, अमरोली, सूरत.\nमो. 98765 43210,\nमो. 91234 56789',
  t2: 'शुभ मांगलिक अवसर', mandap: 'मंडप मुहूर्त', mandapBody: 'माघ कृष्ण 8, सोमवार,\nदिनांक 04/03/2024 को\nप्रातः 7:00 बजे\nश्रीमती अंजलीबेन जेनिशभाई\n(स्थल : गुरुकृपा फार्म)',
  swaruchi: 'स्वरुचि भोज', swaruchiBody: 'माघ कृष्ण 8, सोमवार,\nदिनांक 04/03/2024 को\nदोपहर 11:00 बजे\nआप सपरिवार पधारें।\nश्रीमती सोनलबेन संजयभाई\nस्थल: गुरुकृपा फार्म, आनंदधारा - 2 के पास,\nमोटा वराछा, सूरत.',
  t3: 'सुनहरे अवसर', jaan: 'बारात आगमन', jaanBody: 'दिनांक 21/11/2027, रविवार\nसायं 6:00 बजे', hast: 'हस्त मिलाप', hastBody: 'सायं 7:30 बजे',
  bhojan: 'भोजन समारोह', bhojanBody: 'रात्रि 8:30 बजे\nआप सपरिवार पधारें', lagna: 'विवाह स्थल', lagnaBody: 'श्रीजी पार्टी प्लॉट\nरिंग रोड, वराछा, सूरत',
  t4: 'परिणय महोत्सव',
  intro: ['स्नेही स्वजन श्री,', 'सहर्ष सूचित करना है कि हमारे इष्टदेव की असीम कृपा से', 'श्रीमती सुनीताबेन तथा श्री राजेशभाई पटेल की सुपुत्री'],
  weds: 'के शुभ विवाह',
  tail: ['श्रीमती भावनाबेन तथा श्री विनुभाई धोलकिया के सुपुत्र के साथ', 'दिनांक 21/11/2027, रविवार के शुभ दिन तय हुआ है।', 'इस शुभ अवसर पर नवदंपति को आशीर्वाद देने', 'सपरिवार पधारें।'],
  t5: 'स्नेहबंधन', darshan: 'दर्शनाभिलाषी', names: 'श्री राजेशभाई कांतिलाल पटेल\nश्री अनिलभाई कांतिलाल पटेल\nश्री सुरेशभाई कांतिलाल पटेल\nश्री महेशभाई रमणलाल पटेल\nश्री किरणभाई रमणलाल पटेल\nश्री निखिल राजेशभाई पटेल\nश्री रोहन अनिलभाई पटेल\nकु. ध्रुवी सुरेशभाई पटेल',
  mosal: 'ननिहाल पक्ष', mosalName: 'श्री विजयभाई नाथाभाई शाह', vhali: 'प्यारी बेटियाँ', vhaliNames: 'श्रीमती नेहा सागर मेहता\nश्रीमती पूजा करण जोशी',
  t6: 'डिजिटल निमंत्रण',
  digital: 'स्नेही स्वजन, इस डिजिटल कार्ड को\nसाक्षात निमंत्रण समझकर\nहमारे आँगन में आयोजित\nशुभ प्रसंग में पधारें।\nकार्ड पढ़कर *OK* का रिटर्न मैसेज\nकरने की विनती।\n*पटेल परिवार*\nआपका हार्दिक स्वागत करता है।',
}
const mr: W = {
  inv: '॥ श्री गणेशाय नमः ॥', family: 'धोळकिया परिवार', date: 'सोमवार, ०४/०३/२०२४', groom: 'चि. फेनिल', bride: 'चि.सौ.कां. आशिका', host: 'निमंत्रक',
  sponsors: ['श्री. विनुभाई प्रेमजीभाई धोळकिया', 'श्री. संजयभाई प्रेमजीभाई धोळकिया', 'श्री. जेनिश विनुभाई धोळकिया'],
  address: 'बी-११७, आदर्शनगर सोसायटी,\nवि-२, छापराभाठा रोड, अमरोली, सुरत.\nमो. ९८७६५ ४३२१०,\nमो. ९१२३४ ५६७८९',
  t2: 'शुभ मंगल कार्यक्रम', mandap: 'मुहूर्तमेढ', mandapBody: 'माघ वद्य ८, सोमवार,\nदि. ०४/०३/२०२४ रोजी\nसकाळी ७:०० वा.\nसौ. अंजलीबेन जेनिशभाई\n(स्थळ : गुरुकृपा फार्म)',
  swaruchi: 'स्नेहभोजन', swaruchiBody: 'माघ वद्य ८, सोमवार,\nदि. ०४/०३/२०२४ रोजी\nदुपारी ११:०० वा.\nआपण सर्वांनी अवश्य यावे.\nसौ. सोनलबेन संजयभाई\nस्थळ: गुरुकृपा फार्म, आनंदधारा - २ जवळ,\nमोटा वराछा, सुरत.',
  t3: 'सोनेरी क्षण', jaan: 'वरात आगमन', jaanBody: 'दि. २१/११/२०२७, रविवार\nसायं. ६:०० वा.', hast: 'हस्तमिलाप', hastBody: 'सायं. ७:३० वा.',
  bhojan: 'भोजन समारंभ', bhojanBody: 'रात्री ८:३० वा.\nआपण सपत्नीक अवश्य यावे', lagna: 'विवाह स्थळ', lagnaBody: 'श्रीजी पार्टी प्लॉट\nरिंग रोड, वराछा, सुरत',
  t4: 'परिणय महोत्सव',
  intro: ['स्नेही स्वजन श्री,', 'सहर्ष कळविण्यास आनंद होत आहे की आमच्या इष्टदेवाच्या असीम कृपेने', 'सौ. सुनीताबेन व श्री. राजेशभाई पटेल यांची सुकन्या'],
  weds: 'यांचा शुभविवाह',
  tail: ['सौ. भावनाबेन व श्री. विनुभाई धोळकिया यांचे सुपुत्र यांच्यासोबत', 'दि. २१/११/२०२७, रविवारच्या शुभदिनी निश्चित झाला आहे.', 'तरी या शुभ प्रसंगी नवदांपत्यास आशीर्वाद देण्यासाठी', 'सहकुटुंब अवश्य यावे.'],
  t5: 'स्नेहबंधन', darshan: 'दर्शनाभिलाषी', names: 'श्री. राजेशभाई कांतिलाल पटेल\nश्री. अनिलभाई कांतिलाल पटेल\nश्री. सुरेशभाई कांतिलाल पटेल\nश्री. महेशभाई रमणलाल पटेल\nश्री. किरणभाई रमणलाल पटेल\nश्री. निखिल राजेशभाई पटेल\nश्री. रोहन अनिलभाई पटेल\nकु. ध्रुवी सुरेशभाई पटेल',
  mosal: 'आजोळ पक्ष', mosalName: 'श्री. विजयभाई नाथाभाई शाह', vhali: 'लाडक्या लेकी', vhaliNames: 'सौ. नेहा सागर मेहता\nसौ. पूजा करण जोशी',
  t6: 'डिजिटल निमंत्रण',
  digital: 'स्नेही स्वजन, हे डिजिटल कार्ड\nप्रत्यक्ष निमंत्रण समजून\nआमच्या अंगणी होणाऱ्या\nशुभ प्रसंगी अवश्य यावे.\nकार्ड वाचून *OK* चा रिटर्न मेसेज\nकरण्याची विनंती.\n*पटेल परिवार*\nआपले हार्दिक स्वागत करीत आहे.',
}
const pa: W = {
  inv: '॥ ਸ਼੍ਰੀ ਗਣੇਸ਼ਾਯ ਨਮਃ ॥', family: 'ਧੋਲਕੀਆ ਪਰਿਵਾਰ', date: '04/03/2024, ਸੋਮਵਾਰ', groom: 'ਚਿ. ਫੇਨਿਲ', bride: 'ਚਿ. ਆਸ਼ਿਕਾ', host: 'ਸੱਦਾ ਦੇਣ ਵਾਲੇ',
  sponsors: ['ਸ਼੍ਰੀ ਵਿਨੂਭਾਈ ਪ੍ਰੇਮਜੀਭਾਈ ਧੋਲਕੀਆ', 'ਸ਼੍ਰੀ ਸੰਜੇਭਾਈ ਪ੍ਰੇਮਜੀਭਾਈ ਧੋਲਕੀਆ', 'ਸ਼੍ਰੀ ਜੇਨਿਸ਼ ਵਿਨੂਭਾਈ ਧੋਲਕੀਆ'],
  address: 'ਬੀ-117, ਆਦਰਸ਼ਨਗਰ ਸੋਸਾਇਟੀ,\nਵਿ-2, ਛਾਪਰਾਭਾਠਾ ਰੋਡ, ਅਮਰੋਲੀ, ਸੂਰਤ.\nਫ਼ੋਨ: 98765 43210,\nਫ਼ੋਨ: 91234 56789',
  t2: 'ਸ਼ੁਭ ਮੰਗਲ ਸਮਾਗਮ', mandap: 'ਮੰਡਪ ਮਹੂਰਤ', mandapBody: 'ਮਾਘ ਵਦੀ 8, ਸੋਮਵਾਰ,\nਮਿਤੀ 04/03/2024 ਨੂੰ\nਸਵੇਰੇ 7:00 ਵਜੇ\nਸ਼੍ਰੀਮਤੀ ਅੰਜਲੀਬੇਨ ਜੇਨਿਸ਼ਭਾਈ\n(ਸਥਾਨ : ਗੁਰੂਕ੍ਰਿਪਾ ਫਾਰਮ)',
  swaruchi: 'ਪ੍ਰੀਤੀ ਭੋਜ', swaruchiBody: 'ਮਾਘ ਵਦੀ 8, ਸੋਮਵਾਰ,\nਮਿਤੀ 04/03/2024 ਨੂੰ\nਦੁਪਹਿਰ 11:00 ਵਜੇ\nਆਪ ਸਾਰੇ ਪਧਾਰਨਾ ਜੀ.\nਸ਼੍ਰੀਮਤੀ ਸੋਨਲਬੇਨ ਸੰਜੇਭਾਈ\nਸਥਾਨ: ਗੁਰੂਕ੍ਰਿਪਾ ਫਾਰਮ, ਆਨੰਦਧਾਰਾ - 2 ਦੇ ਨੇੜੇ,\nਮੋਟਾ ਵਰਾਛਾ, ਸੂਰਤ.',
  t3: 'ਸੁਨਹਿਰੇ ਪਲ', jaan: 'ਬਰਾਤ ਆਗਮਨ', jaanBody: 'ਮਿਤੀ 21/11/2027, ਐਤਵਾਰ\nਸ਼ਾਮ 6:00 ਵਜੇ', hast: 'ਹਸਤ ਮਿਲਾਪ', hastBody: 'ਸ਼ਾਮ 7:30 ਵਜੇ',
  bhojan: 'ਭੋਜ ਸਮਾਰੋਹ', bhojanBody: 'ਰਾਤ 8:30 ਵਜੇ\nਆਪ ਜੋੜੇ ਸਮੇਤ ਪਧਾਰਨਾ ਜੀ', lagna: 'ਵਿਆਹ ਸਥਾਨ', lagnaBody: 'ਸ਼੍ਰੀਜੀ ਪਾਰਟੀ ਪਲਾਟ\nਰਿੰਗ ਰੋਡ, ਵਰਾਛਾ, ਸੂਰਤ',
  t4: 'ਵਿਆਹ ਉਤਸਵ',
  intro: ['ਪਿਆਰੇ ਸਨੇਹੀ ਸ਼੍ਰੀ,', 'ਖੁਸ਼ੀ ਨਾਲ ਦੱਸਣਾ ਹੈ ਕਿ ਸਾਡੇ ਇਸ਼ਟਦੇਵ ਦੀ ਅਪਾਰ ਕਿਰਪਾ ਨਾਲ', 'ਸ਼੍ਰੀਮਤੀ ਸੁਨੀਤਾਬੇਨ ਅਤੇ ਸ਼੍ਰੀ ਰਾਜੇਸ਼ਭਾਈ ਪਟੇਲ ਦੀ ਸੁਪੁੱਤਰੀ'],
  weds: 'ਦਾ ਸ਼ੁਭ ਵਿਆਹ',
  tail: ['ਸ਼੍ਰੀਮਤੀ ਭਾਵਨਾਬੇਨ ਅਤੇ ਸ਼੍ਰੀ ਵਿਨੂਭਾਈ ਧੋਲਕੀਆ ਦੇ ਸੁਪੁੱਤਰ ਨਾਲ', 'ਮਿਤੀ 21/11/2027, ਐਤਵਾਰ ਦੇ ਸ਼ੁਭ ਦਿਨ ਤੈਅ ਹੋਇਆ ਹੈ।', 'ਇਸ ਸ਼ੁਭ ਮੌਕੇ ਨਵੇਂ ਜੋੜੇ ਨੂੰ ਆਸ਼ੀਰਵਾਦ ਦੇਣ ਲਈ', 'ਸਮੂਹ ਪਰਿਵਾਰ ਸਮੇਤ ਪਧਾਰਨਾ ਜੀ।'],
  t5: 'ਸਨੇਹ ਬੰਧਨ', darshan: 'ਦਰਸ਼ਨ ਅਭਿਲਾਸ਼ੀ', names: 'ਸ਼੍ਰੀ ਰਾਜੇਸ਼ਭਾਈ ਕਾਂਤਿਲਾਲ ਪਟੇਲ\nਸ਼੍ਰੀ ਅਨਿਲਭਾਈ ਕਾਂਤਿਲਾਲ ਪਟੇਲ\nਸ਼੍ਰੀ ਸੁਰੇਸ਼ਭਾਈ ਕਾਂਤਿਲਾਲ ਪਟੇਲ\nਸ਼੍ਰੀ ਮਹੇਸ਼ਭਾਈ ਰਮਣਲਾਲ ਪਟੇਲ\nਸ਼੍ਰੀ ਕਿਰਨਭਾਈ ਰਮਣਲਾਲ ਪਟੇਲ\nਸ਼੍ਰੀ ਨਿਖਿਲ ਰਾਜੇਸ਼ਭਾਈ ਪਟੇਲ\nਸ਼੍ਰੀ ਰੋਹਨ ਅਨਿਲਭਾਈ ਪਟੇਲ\nਕੁ. ਧ੍ਰੁਵੀ ਸੁਰੇਸ਼ਭਾਈ ਪਟੇਲ',
  mosal: 'ਨਾਨਕਾ ਪੱਖ', mosalName: 'ਸ਼੍ਰੀ ਵਿਜੇਭਾਈ ਨਾਥਾਭਾਈ ਸ਼ਾਹ', vhali: 'ਪਿਆਰੀਆਂ ਧੀਆਂ', vhaliNames: 'ਸ਼੍ਰੀਮਤੀ ਨੇਹਾ ਸਾਗਰ ਮਹਿਤਾ\nਸ਼੍ਰੀਮਤੀ ਪੂਜਾ ਕਰਣ ਜੋਸ਼ੀ',
  t6: 'ਡਿਜੀਟਲ ਸੱਦਾ',
  digital: 'ਸਨੇਹੀ ਸਜਣੋ, ਇਸ ਡਿਜੀਟਲ ਕਾਰਡ ਨੂੰ\nਰੂਬਰੂ ਸੱਦਾ ਸਮਝ ਕੇ\nਸਾਡੇ ਵਿਹੜੇ ਹੋ ਰਹੇ\nਸ਼ੁਭ ਮੌਕੇ ਪਧਾਰਨਾ ਜੀ।\nਕਾਰਡ ਪੜ੍ਹ ਕੇ *OK* ਦਾ ਜਵਾਬੀ ਸੁਨੇਹਾ\nਭੇਜਣ ਦੀ ਬੇਨਤੀ।\n*ਪਟੇਲ ਪਰਿਵਾਰ*\nਤੁਹਾਡਾ ਦਿਲੋਂ ਸਵਾਗਤ ਕਰਦਾ ਹੈ।',
}
const ta: W = {
  inv: '॥ ஸ்ரீ கணேசாய நமஃ ॥', family: 'தோலகியா குடும்பம்', date: '04/03/2024, திங்கட்கிழமை', groom: 'சி. ஃபெனில்', bride: 'சௌ. ஆஷிகா', host: 'அழைப்போர்',
  sponsors: ['திரு வினுபாய் பிரேம்ஜிபாய் தோலகியா', 'திரு சஞ்சய்பாய் பிரேம்ஜிபாய் தோலகியா', 'திரு ஜெனிஷ் வினுபாய் தோலகியா'],
  address: 'பி-117, ஆதர்ஷ்நகர் சொசைட்டி,\nவி-2, சாப்ராபாதா ரோடு, அம்ரோலி, சூரத்.\nதொலைபேசி: 98765 43210,\nதொலைபேசி: 91234 56789',
  t2: 'மங்கல நிகழ்ச்சிகள்', mandap: 'பந்தக்கால் முகூர்த்தம்', mandapBody: 'மாக தேய்பிறை 8, திங்கட்கிழமை,\n04/03/2024 அன்று\nகாலை 7:00 மணி\nதிருமதி அஞ்சலிபென் ஜெனிஷ்பாய்\n(இடம் : குருகிருபா பண்ணை)',
  swaruchi: 'விருந்து', swaruchiBody: 'மாக தேய்பிறை 8, திங்கட்கிழமை,\n04/03/2024 அன்று\nகாலை 11:00 மணி\nஅனைவரும் வருகை தாருங்கள்.\nதிருமதி சோனல்பென் சஞ்சய்பாய்\nஇடம்: குருகிருபா பண்ணை, ஆனந்தாரா - 2 அருகில்,\nமோட்டா வராச்சா, சூரத்.',
  t3: 'பொன்னான தருணங்கள்', jaan: 'மாப்பிள்ளை வருகை', jaanBody: '21/11/2027, ஞாயிற்றுக்கிழமை\nமாலை 6:00 மணி', hast: 'கைகோர்த்தல்', hastBody: 'மாலை 7:30 மணி',
  bhojan: 'விருந்து நிகழ்வு', bhojanBody: 'இரவு 8:30 மணி\nகுடும்பத்துடன் வருகை தாருங்கள்', lagna: 'திருமண இடம்', lagnaBody: 'ஸ்ரீஜி பார்ட்டி பிளாட்\nரிங் ரோடு, வராச்சா, சூரத்',
  t4: 'திருமண விழா',
  intro: ['அன்பு உறவினரே,', 'எங்கள் இஷ்டதெய்வத்தின் அளவற்ற அருளால் மகிழ்வுடன் தெரிவிப்பது,', 'திருமதி சுனிதாபென் மற்றும் திரு ராஜேஷ்பாய் படேல் அவர்களின் புதல்வி'],
  weds: 'திருமணம்',
  tail: ['திருமதி பாவனாபென் மற்றும் திரு வினுபாய் தோலகியா அவர்களின் புதல்வருடன்', '21/11/2027, ஞாயிற்றுக்கிழமை நல்ல நாளில் நிச்சயிக்கப்பட்டுள்ளது.', 'இந்த மங்கல நிகழ்வில் புதுமணத் தம்பதியை வாழ்த்த', 'குடும்பத்துடன் வருகை தாருங்கள்.'],
  t5: 'அன்பின் பந்தம்', darshan: 'தரிசன விருப்பத்துடன்', names: 'திரு ராஜேஷ்பாய் காந்திலால் படேல்\nதிரு அனில்பாய் காந்திலால் படேல்\nதிரு சுரேஷ்பாய் காந்திலால் படேல்\nதிரு மகேஷ்பாய் ரமணலால் படேல்\nதிரு கிரண்பாய் ரமணலால் படேல்\nதிரு நிகில் ராஜேஷ்பாய் படேல்\nதிரு ரோஹன் அனில்பாய் படேல்\nகு. த்ருவி சுரேஷ்பாய் படேல்',
  mosal: 'தாய்வழி உறவினர்', mosalName: 'திரு விஜய்பாய் நாதாபாய் ஷா', vhali: 'அன்பு மகள்கள்', vhaliNames: 'திருமதி நேஹா சாகர் மேத்தா\nதிருமதி பூஜா கரண் ஜோஷி',
  t6: 'டிஜிட்டல் அழைப்பிதழ்',
  digital: 'அன்பு உறவினர்களே, இந்த டிஜிட்டல் அட்டையை\nநேரில் அழைத்ததாகக் கருதி\nஎங்கள் இல்லத்தில் நடைபெறும்\nமங்கல நிகழ்வுக்கு வருகை தாருங்கள்.\nஅட்டையைப் படித்து *OK* என பதில் அனுப்பவும்.\n*படேல் குடும்பம்*\nஉங்களை அன்புடன் வரவேற்கிறது.',
}
const tr: NonNullable<Template['tr']> = { en: build(en), hi: build(hi), mr: build(mr), pa: build(pa), ta: build(ta) }
export default tr
