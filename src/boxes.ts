import { paintedHead, sampleOf, titleHidden } from './card/Card'
import { DESIGNS } from './card/designs'
import { templateById } from './templates'
import type { Invite, Page } from './types'

// The text boxes the card editor shows for a page, by where their words live in the page ("bride.name",
// "sections.2.body"). Only boxes whose words the card shows: scripts/boxes-check.mjs types into each one and fails
// when the card does not change.
const COVER = ['invocation', 'title', 'shlok', 'hostLine', 'bride.name', 'bride.parents', 'groom.name', 'groom.parents', 'joiner', 'date', 'time', 'venue', 'address', 'rsvpTitle', 'rsvp']
const HEAD = ['invocation', 'title', 'shlok']
// Only artwork (a ganesh, a divider, a line to write on): no words to edit.
const ART = /^(\s|\[\[[^\]|]+\]\]|_{3,})*$/

export function boxes(invite: Invite, page: Page): string[] {
  // Words the artwork, or the page's own text, already carries get no box, unless typing them brings in the plain
  // artwork (paintedHead).
  const noTitle = !paintedHead(invite, page) && titleHidden(invite, page)
  // A design with a couple icon sets it between the names in place of the joining word (Card.tsx Cover).
  const couple = !!DESIGNS[templateById(invite.templateId).design].ornaments?.couple
  // A heading or text that is only artwork in the template's own sample, exactly. Judged against the sample, not by
  // the look of the text: a box the family empties keeps its artwork marks ("[[1-dash]]\n\n[[1-dash]]") and must
  // not vanish while they type.
  const art = new Set(sampleOf(templateById(invite.templateId), invite.lang).flatMap((p) => (p.kind === 'sections' ? p.sections.flatMap((s) => [s.heading, s.body]) : [])).filter((s) => s.trim() && ART.test(s)))
  const artOnly = (s: string) => art.has(s)
  if (page.kind === 'cover') return COVER.filter((f) => !(noTitle && HEAD.includes(f)) && !(couple && f === 'joiner'))
  // A section that is only artwork gets no boxes; a heading over artwork keeps its own box.
  return [
    ...(noTitle ? [] : ['title']),
    ...page.sections.flatMap((s, i) => {
      const body = !artOnly(s.body)
      const heading = s.heading.trim() ? !artOnly(s.heading) : body
      return [...(heading ? [`sections.${i}.heading`] : []), ...(body ? [`sections.${i}.body`] : [])]
    }),
  ]
}

export const read = (page: Page, field: string) => field.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], page) as string

export function write(page: Page, field: string, value: string): Page {
  const [k, ...rest] = field.split('.')
  const o = page as unknown as Record<string, unknown>
  const set = (v: unknown, path: string[]): unknown => {
    if (!path.length) return value
    const [h, ...t] = path
    return Array.isArray(v) ? v.map((x, i) => (String(i) === h ? set(x, t) : x)) : { ...(v as object), [h]: set((v as Record<string, unknown>)[h], t) }
  }
  return { ...o, [k]: set(o[k], rest) } as unknown as Page
}
