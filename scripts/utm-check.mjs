// Fails when tagging a shared link (src/utm.ts) would break it: the tags must join an existing query, and a #draft= or
// other fragment must come through unchanged, still last.
//
//   node scripts/utm-check.mjs        (CI runs this)
import assert from 'node:assert/strict'
import { runnerImport } from 'vite'

const { module: { tag } } = await runnerImport('/src/utm.ts', { configFile: false, logLevel: 'error' })

assert.equal(tag('https://shaaditemplate.com/', 'card', 'pdf', 'credit', 'van-utsav-kankotri'), 'https://shaaditemplate.com/?utm_source=card&utm_medium=pdf&utm_campaign=credit&utm_content=van-utsav-kankotri')
assert.equal(tag('https://shaaditemplate.com/w/a-b?events=haldi', 'whatsapp', 'share', 'site_function'), 'https://shaaditemplate.com/w/a-b?events=haldi&utm_source=whatsapp&utm_medium=share&utm_campaign=site_function')
const draft = '#draft=zq1YKkstKkrNK1GyUlAqS8wpTVWyMjQwMDAwMjAyMDc1NjE1MTY1MTEwMTSwMjAyMDQ_-=#x'
const url = tag(`https://shaaditemplate.com/${draft}`, 'whatsapp', 'share', 'draft_link')
assert.equal(url, `https://shaaditemplate.com/?utm_source=whatsapp&utm_medium=share&utm_campaign=draft_link${draft}`)
assert.equal(new URL(url).hash, draft)
assert.equal(new URL(url).searchParams.get('utm_campaign'), 'draft_link')
console.log('Shared links keep their query and fragment when tagged')
