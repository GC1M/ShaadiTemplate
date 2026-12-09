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
const card = (id, lang, edit) => {
  const pages = JSON.parse(edit(JSON.stringify(T.samplePages(T.templateById(id), lang))))
  return { version: 2, templateId: id, lang, pages, format: 'story' }
}
const both = (id, lang, a, b) => card(id, lang, (j) => j.replaceAll(a[0], a[1]).replaceAll(b[0], b[1]))
// One box with both names, an ornament between and "Chi." on each.
assert.deepEqual(P.cardCouple(both('van-utsav-kankotri', 'en', ['Fenil', 'Rohan'], ['Ashika', 'Meera'])), ['Rohan', 'Meera'])
// Only one name changed: the other is the sample's, a stranger's, so no preview.
assert.equal(P.cardCouple(card('van-utsav-kankotri', 'en', (j) => j.replaceAll('Fenil', 'Rohan'))), null)
// Each name in its own box.
assert.deepEqual(P.cardCouple(both('power-couple-save-the-date', 'en', ['~Aarav~', '~Kabir~'], ['~Ananya~', '~Diya~'])), ['Kabir', 'Diya'])
// The design's possessive after the second name comes off (English 's, Gujarati ની, Hindi की); a name ending like it stays.
assert.deepEqual(P.cardCouple(both('yellow-lawn-haldi-invitation', 'en', ['*ANKIT ', '*MEET '], ['ANKITA’s', 'PRIYA’s'])), ['MEET', 'PRIYA'])
assert.deepEqual(P.cardCouple(both('yellow-lawn-haldi-invitation', 'gu', ['*અંકિત ', '*મીત '], ['અંકિતાની', 'ભાવનાની'])), ['મીત', 'ભાવના'])
assert.deepEqual(P.cardCouple(both('marigold-haldi-invitation', 'gu', ['કુણાલ', 'મીત'], ['નેહા', 'ભાવના'])), ['મીત', 'ભાવના'])
const hi = T.samplePages(T.templateById('yellow-lawn-haldi-invitation'), 'hi')
assert.ok(JSON.stringify(hi).includes('अंकिता की'), 'the Hindi haldi sample still has its possessive')
assert.deepEqual(P.cardCouple(both('yellow-lawn-haldi-invitation', 'hi', ['अंकित ', 'मीत '], ['अंकिता की', 'प्रिया की'])), ['मीत', 'प्रिया'])
// A Hindi name ending in का keeps it when the sample's name merely ends the same way (ऋतिका).
assert.deepEqual(P.cardCouple(both('meet-the-couple-save-the-date', 'hi', ['विहान', 'रोहन'], ['ऋतिका', 'प्रीतिका'])), ['रोहन', 'प्रीतिका'])
// A cover card (Sandhya), both names typed.
assert.deepEqual(P.cardCouple(both('sandhya-kankotri', 'en', ['"Ananya"', '"Riya"'], ['"Arjun"', '"Dev"'])), ['Riya', 'Dev'])
// Capitals on the card become normal case on the website.
assert.deepEqual([P.cardCover(both('marigold-haldi-invitation', 'en', ['KUNAL', 'MEET'], ['NEHA', "D'SOUZA"]))].map((c) => [c.bride, c.groom])[0], ['Meet', "D'Souza"])
assert.equal(P.cardCover(both('marigold-haldi-invitation', 'en', ['KUNAL', 'MEET'], ['NEHA', "PRIYA'S"]))?.groom, "Priya's")
console.log(`All ${n} paid samples give no names; edited cards give both`)
