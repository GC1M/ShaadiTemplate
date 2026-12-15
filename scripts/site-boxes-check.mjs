// Fails when a text box in the website editor does nothing on a design. For every design, every box the editor shows
// for it (src/site/boxes.ts) gets a word typed into it, and the site must then show that word. React designs are
// rendered to HTML; themed websites (public/microsites/<id>/) must place the field (fill.js data-f paths).
//
//   node scripts/site-boxes-check.mjs        (CI runs this)
import { readFileSync } from 'node:fs'
import { runnerImport } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Stylesheets play no part in what the site says: skipped (the runner has no CSS pipeline).
const noCss = { name: 'no-css', enforce: 'pre', resolveId: (id) => (/\.css($|\?)/.test(id) ? '\0css' : null), load: (id) => (id === '\0css' ? 'export default ""' : null) }
const opts = { configFile: false, logLevel: 'error', plugins: [noCss] }
// The sites read the page address while rendering (preview or not, a guest pass).
globalThis.location = new URL('http://localhost/websites/preview/')
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
const imp = (f) => runnerImport(f, opts).then((m) => m.module)
const [designs, site, mahal, aangan, seal, boxes] = await Promise.all(
  ['/src/site/designs.ts', '/src/site/WeddingSite.tsx', '/src/site/bespoke/Mahal.tsx', '/src/site/bespoke/Aangan.tsx', '/src/site/bespoke/Seal.tsx', '/src/site/boxes.ts'].map(imp),
)
const RENDER = { mahal: mahal.default, aangan: aangan.default, seal: seal.default }
const WORD = 'QZXQ'

// Words shown only once a guest taps: the city in the thank-you after an RSVP (shared.tsx RsvpForm, every design),
// and a story chapter's text when its polaroid is picked up.
const afterTap = (look, field) => field === 'city' || (look.storyStyle === 'polaroids' && /^story\.\d+\.body$/.test(field))

const errors = []
let n = 0
for (const look of designs.LOOKS) {
  const page = look.bespoke && !RENDER[look.bespoke] ? readFileSync(`public/microsites/${look.bespoke}/index.html`, 'utf8') : ''
  // Every function with its own directions, so those boxes are checked too (the demos use the main venue's).
  const demo = { ...look.demo, events: look.demo.events.map((e) => ({ ...e, map: e.map ?? '' })) }
  for (const field of boxes.siteBoxes(look, demo)) {
    n++
    if (afterTap(look, field)) continue
    if (page) {
      // fill.js paths: "couple.0" for a list entry, a list item's own fields inside data-f-each.
      if (!boxes.themedPaths(field).some((p) => page.includes(`="${p}"`))) errors.push(`${look.id}: ${field} is not on the page`)
      continue
    }
    // Links must look like links to be used.
    const c = boxes.writeSite(demo, field, /\.(map|live)$/.test(field) ? `https://example.com/${WORD}` : WORD)
    const Comp = RENDER[look.bespoke] ?? site.Shared
    // The opening screen (an invocation) and the site past it.
    const html = [false, true].map((opened) => renderToStaticMarkup(createElement(Comp, { d: designs.toDesign(look, c), mode: 'preview', opened }))).join('')
    if (!html.includes(WORD)) errors.push(`${look.id}: typing in ${field} does not change the site`)
  }
}
if (errors.length) {
  console.error(`${errors.length} website editor boxes do nothing on their design:\n` + errors.join('\n'))
  process.exit(1)
}
console.log(`All ${n} website editor boxes change their design`)
