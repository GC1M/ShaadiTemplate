// Fails when an indexable design page (public/templates/<id>.html) is thin or mostly boilerplate, the two things
// AdSense's "low value content" review looks for: fewer than 500 visible words, or more than 15% of its sentences
// (5 words or longer, ending in . ! ? or ।) also found on 3 or more other design pages. Hubs (*-invitations.html),
// index.html and retired pages (noindex) are skipped. Visible text excludes head, script, style, nav, header and
// footer.
//
//   node scripts/unique-check.mjs          check (CI runs this)
//   node scripts/unique-check.mjs --list   also print each page's numbers and its repeated sentences
import { readdirSync, readFileSync } from 'node:fs'

const DIR = 'public/templates'
const MIN_WORDS = 500
const MAX_SHARE = 0.15
const list = process.argv.includes('--list')

const text = (html) =>
  html
    .replace(/<(head|script|style|nav|header|footer)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|li|h\d|blockquote|div|ul|td|th)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ')

const words = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
// A sentence ends in . ! ? or ।, so headings, list facts and link labels are not counted.
const sentences = (t) => [...new Set(t.split(/(?<=[.!?।]["”’)]*)\s+|\n/).filter((s) => /[.!?।]["”’)]*\s*$/.test(s)).map((s) => words(s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')).join(' ')).filter((s) => s.split(' ').length >= 5))]

const pages = readdirSync(DIR)
  .filter((f) => f.endsWith('.html') && f !== 'index.html' && !f.endsWith('-invitations.html'))
  .map((f) => ({ f, html: readFileSync(`${DIR}/${f}`, 'utf8') }))
  .filter((p) => !/<meta name="robots" content="[^"]*noindex/.test(p.html))
  .map((p) => { const t = text(p.html); return { f: p.f, words: words(t).length, sents: sentences(t) } })

const seen = new Map() // sentence -> number of pages it is on
for (const p of pages) for (const s of p.sents) seen.set(s, (seen.get(s) || 0) + 1)

let bad = 0
const shares = []
for (const p of pages) {
  const rep = p.sents.filter((s) => seen.get(s) - 1 >= 3)
  const share = p.sents.length ? rep.length / p.sents.length : 0
  shares.push(share)
  const fail = p.words < MIN_WORDS || share > MAX_SHARE
  if (fail) bad++
  if (fail || list) {
    console.log(`${fail ? 'FAIL' : 'ok  '} ${p.f}: ${p.words} words, ${(share * 100).toFixed(0)}% repeated (${rep.length}/${p.sents.length})`)
    if (list) for (const s of rep) console.log(`       ${seen.get(s)}x ${s}`)
  }
}
const w = pages.map((p) => p.words)
const all = pages.reduce((n, p) => n + p.sents.length, 0)
const rep = pages.reduce((n, p) => n + p.sents.filter((s) => seen.get(s) - 1 >= 3).length, 0)
console.log(`${pages.length} design pages: ${Math.min(...w)} to ${Math.max(...w)} words, ${(Math.max(...shares) * 100).toFixed(0)}% repeated at most, ${((rep / all) * 100).toFixed(0)}% of all sentences repeated`)
if (bad) {
  console.error(`${bad} page(s) under ${MIN_WORDS} words or over ${MAX_SHARE * 100}% repeated sentences`)
  process.exit(1)
}
