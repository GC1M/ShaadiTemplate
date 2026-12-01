// Fails when a text box in the card editor does nothing on the card, or holds nothing a family can edit. For every
// template, in every language, every box the editor shows (Editor.tsx: CoverForm, SectionsForm) gets a word typed into
// it, and the card page must then show that word. A box whose plain words are empty (a section that is only artwork)
// must not be shown either, and no box may disappear when the family deletes its words.
//
//   node scripts/boxes-check.mjs        (CI runs this)
import { runnerImport } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const opts = { configFile: false, logLevel: 'error' }
const [{ module: tpl }, { module: types }, { module: plain }, { module: card }, { module: editor }] = await Promise.all(
  ['/src/templates.ts', '/src/types.ts', '/src/card/plain.ts', '/src/card/Card.tsx', '/src/boxes.ts'].map((f) => runnerImport(f, opts)),
)
const { toPlain, fromPlain } = plain
const WORD = 'QZXQ'

const errors = []
let n = 0
for (const t of tpl.TEMPLATES) {
  for (const lang of types.LANG_IDS) {
    const invite = tpl.newInvite(t, lang)
    invite.pages.forEach((page, i) => {
      for (const field of editor.boxes(invite, page)) {
        n++
        const value = editor.read(page, field)
        const where = `${t.id} (${lang}) page ${i + 1} ${field}`
        if (!toPlain(value).trim()) {
          // An empty box is fine where the sample leaves it empty for the family (a heading, a shlok); not where it
          // stands for artwork.
          if (value.trim()) errors.push(`${where}: box shows nothing (artwork only: ${JSON.stringify(value)})`)
        }
        const typed = toPlain(value) ? `${toPlain(value)} ${WORD}` : WORD
        const next = { ...invite, pages: invite.pages.map((p) => (p === page ? editor.write(p, field, fromPlain(typed, value)) : p)) }
        // As the editor's live preview shows it (animate): a video card's opening lines (Motion intro) are typed over
        // its video there and nowhere else, as in the video, so their boxes count only there.
        const html = renderToStaticMarkup(createElement(card.CardPage, { invite: next, page: next.pages[i], animate: true }))
        if (!html.includes(WORD)) errors.push(`${where}: typing here does not change the card`)
        // Emptied, the box stays (its artwork marks remain in the text), so the family can type new words in it.
        const cleared = { ...invite, pages: invite.pages.map((p) => (p === page ? editor.write(p, field, fromPlain('', value)) : p)) }
        if (!editor.boxes(cleared, cleared.pages[i]).includes(field)) errors.push(`${where}: the box disappears when emptied`)
      }
    })
  }
}
if (errors.length) {
  console.error(`${errors.length} editor boxes do nothing on the card:\n` + errors.join('\n'))
  process.exit(1)
}
console.log(`All ${n} editor boxes change the card`)
