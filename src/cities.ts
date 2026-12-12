import type { Lang, Page } from './types'

// The cities a family can pick for the bride and the groom on a card with city slots (Template.cities). Each has a
// line-art landmark at public/templates/city-lines/<id>.svg and its name in every language; 'other' is a map pin with
// a name the family types.
export const CITIES: { id: string; n: Record<Lang, string> }[] = [
  { id: 'mumbai', n: { en: 'Mumbai', hi: 'मुंबई', mr: 'मुंबई', gu: 'મુંબઈ', pa: 'ਮੁੰਬਈ', ta: 'மும்பை' } },
  { id: 'ahmedabad', n: { en: 'Ahmedabad', hi: 'अहमदाबाद', mr: 'अहमदाबाद', gu: 'અમદાવાદ', pa: 'ਅਹਿਮਦਾਬਾਦ', ta: 'அகமதாபாத்' } },
  { id: 'surat', n: { en: 'Surat', hi: 'सूरत', mr: 'सुरत', gu: 'સુરત', pa: 'ਸੂਰਤ', ta: 'சூரத்' } },
  { id: 'bengaluru', n: { en: 'Bengaluru', hi: 'बेंगलुरु', mr: 'बेंगळुरू', gu: 'બેંગલુરુ', pa: 'ਬੰਗਲੁਰੂ', ta: 'பெங்களூரு' } },
  { id: 'chennai', n: { en: 'Chennai', hi: 'चेन्नई', mr: 'चेन्नई', gu: 'ચેન્નઈ', pa: 'ਚੇਨਈ', ta: 'சென்னை' } },
  { id: 'delhi', n: { en: 'Delhi', hi: 'दिल्ली', mr: 'दिल्ली', gu: 'દિલ્હી', pa: 'ਦਿੱਲੀ', ta: 'டெல்லி' } },
  { id: 'jaipur', n: { en: 'Jaipur', hi: 'जयपुर', mr: 'जयपूर', gu: 'જયપુર', pa: 'ਜੈਪੁਰ', ta: 'ஜெய்ப்பூர்' } },
  { id: 'hyderabad', n: { en: 'Hyderabad', hi: 'हैदराबाद', mr: 'हैदराबाद', gu: 'હૈદરાબાદ', pa: 'ਹੈਦਰਾਬਾਦ', ta: 'ஹைதராபாத்' } },
  { id: 'kolkata', n: { en: 'Kolkata', hi: 'कोलकाता', mr: 'कोलकाता', gu: 'કોલકાતા', pa: 'ਕੋਲਕਾਤਾ', ta: 'கொல்கத்தா' } },
  { id: 'other', n: { en: 'Your city', hi: 'आपका शहर', mr: 'तुमचे शहर', gu: 'તમારું શહેર', pa: 'ਤੁਹਾਡਾ ਸ਼ਹਿਰ', ta: 'உங்கள் நகரம்' } },
]

// page: which of the card's pages; slots: per person (bride, groom) the section holding the landmark ([[id]]) and the one holding the city's name.
export type CitySlots = { page: number; slots: { art: number; label: number; who: string }[] }

const at = (pages: Page[], c: CitySlots) => {
  const p = pages[c.page]
  return p?.kind === 'sections' ? p : undefined
}

export const cityOf = (pages: Page[], c: CitySlots, k: number) => at(pages, c)?.sections[c.slots[k].art]?.body.match(/\[\[(\w+)/)?.[1] ?? ''

const nameOf = (id: string, lang: Lang) => CITIES.find((x) => x.id === id)?.n[lang] ?? ''

// Picks a city for one slot: its landmark and its name in the card's language.
export function setCity(pages: Page[], c: CitySlots, k: number, id: string, lang: Lang): Page[] {
  return pages.map((p, i) =>
    i !== c.page || p.kind !== 'sections'
      ? p
      : { ...p, sections: p.sections.map((s, j) => (j === c.slots[k].art ? { ...s, body: `[[${id}]]` } : j === c.slots[k].label ? { ...s, body: nameOf(id, lang) } : s)) },
  )
}

// A language switch: a city name still as the picker wrote it follows the new language; one the family retyped stays.
export function cityNames(pages: Page[], c: CitySlots, from: Lang, to: Lang): Page[] {
  return c.slots.reduce((acc, s, k) => {
    const id = cityOf(acc, c, k)
    const p = at(acc, c)
    return id && p?.sections[s.label]?.body === nameOf(id, from) ? setCity(acc, c, k, id, to) : acc
  }, pages)
}
