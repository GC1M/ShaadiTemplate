// Fails when the website preview after a download (Editor.tsx SitePeek) would show the wrong names: every paid design's
// sample words give none, and a card with one name changed gives the two names, without "Chi." or a trailing "'s".
//
//   node scripts/couple-check.mjs        (CI runs this)
import assert from 'node:assert/strict'
import { runnerImport } from 'vite'

const opts = { configFile: false, logLevel: 'error' }
const { module: P } = await runnerImport('/src/price.ts', opts)
const { module: T } = await runnerImport('/src/templates.ts', opts)
const { LANG_IDS } = (await runnerImport('/src/types.ts', opts)).module
let n = 0
for (const id of Object.keys(P.NAMES)) {
  for (const lang of LANG_IDS) {
    const pages = T.samplePages(T.templateById(id), lang)
    const inv = { version: 2, templateId: id, lang, pages, format: 'story' }
    assert.equal(P.cardCouple(inv), null, `${id} ${lang}: sample names count as none`)
    n++
  }
}
// One box with both names, an ornament between and "Chi." on each.
const van = T.samplePages(T.templateById('van-utsav-kankotri'), 'en')
const edited = JSON.parse(JSON.stringify(van).replaceAll('Chi. Fenil', 'Chi. Rohan'))
assert.deepEqual(P.cardCouple({ version: 2, templateId: 'van-utsav-kankotri', lang: 'en', pages: edited, format: 'story' }), ['Rohan', 'Ashika'])
// Each name in its own box.
const two = T.samplePages(T.templateById('power-couple-save-the-date'), 'en')
const both = JSON.parse(JSON.stringify(two).replaceAll('~Aarav~', '~Kabir~'))
assert.deepEqual(P.cardCouple({ version: 2, templateId: 'power-couple-save-the-date', lang: 'en', pages: both, format: 'story' }), ['Kabir', 'Ananya'])
// A possessive after the second name.
const yl = T.samplePages(T.templateById('yellow-lawn-haldi-invitation'), 'en')
const mine = JSON.parse(JSON.stringify(yl).replace('*ANKIT & ', '*MEET & '))
assert.deepEqual(P.cardCouple({ version: 2, templateId: 'yellow-lawn-haldi-invitation', lang: 'en', pages: mine, format: 'story' }), ['MEET', 'ANKITA'])
console.log(`All ${n} paid samples give no names; edited cards give both`)
