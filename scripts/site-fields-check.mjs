// Fails when a field of a website's content (the Content type in src/site/designs.ts) has no way to be edited.
// A field a design draws but the editor has no box for ships its sample words on every couple's site (Maroon Seal's
// "reach out to" contact and what-to-wear carousel did). Every Content field must either be behind a text box
// (siteBoxes in src/site/boxes.ts, which site-boxes-check.mjs proves works) or be listed in OTHER_CONTROLS with the
// editor control that sets it (a photo picker, toggle, music picker...).
//
//   node scripts/site-fields-check.mjs        (CI runs this)
import { readFileSync } from 'node:fs'
import { runnerImport } from 'vite'

// Edited by a control in src/site/SiteEditor.tsx that is not a plain text box.
const OTHER_CONTROLS = {
  photos: 'photo pickers',
  hide: 'section toggles',
  style: 'text size and colours',
  zone: 'time zone picker',
  mainEvent: 'main function picker',
  music: 'MusicField',
  songs: 'MusicField',
  video: 'Premium video field',
  update: 'Premium wedding-day line',
  credit: 'Premium footer tick',
  shagun: 'ShagunField',
}

const src = readFileSync('src/site/designs.ts', 'utf8')
const block = src.slice(src.indexOf('export type Content = {'))
const body = block.slice(0, block.indexOf('\n}\n'))
// Top-level keys only: lines indented exactly two spaces.
const keys = [...body.matchAll(/^ {2}([a-zA-Z]+)\??:/gm)].map((m) => m[1])
if (keys.length < 20) (console.error(`Read only ${keys.length} Content fields: the type block moved, fix this script`), process.exit(1))

const noCss = { name: 'no-css', enforce: 'pre', resolveId: (id) => (/\.css($|\?)/.test(id) ? '\0css' : null), load: (id) => (id === '\0css' ? 'export default ""' : null) }
const opts = { configFile: false, logLevel: 'error', plugins: [noCss] }
globalThis.location = new URL('http://localhost/websites/preview/')
const imp = (f) => runnerImport(f, opts).then((m) => m.module)
const [designs, boxes] = await Promise.all(['/src/site/designs.ts', '/src/site/boxes.ts'].map(imp))

const boxed = new Set()
for (const look of designs.LOOKS) {
  const demo = { ...look.demo, events: look.demo.events.map((e) => ({ ...e, map: e.map ?? '' })) }
  for (const f of boxes.siteBoxes(look, demo)) boxed.add(f.split('.')[0])
}
const missing = keys.filter((k) => !boxed.has(k) && !(k in OTHER_CONTROLS))
const stale = Object.keys(OTHER_CONTROLS).filter((k) => !keys.includes(k))
if (missing.length || stale.length) {
  if (missing.length) console.error(`Content fields with no editor box (add one in boxes.ts siteBoxes and SiteEditor.tsx, or list the control in OTHER_CONTROLS): ${missing.join(', ')}`)
  if (stale.length) console.error(`OTHER_CONTROLS names fields that no longer exist: ${stale.join(', ')}`)
  process.exit(1)
}
console.log(`All ${keys.length} website content fields can be edited`)
