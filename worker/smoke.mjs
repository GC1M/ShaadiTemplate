// End-to-end check of the sites API against `npm run dev` (wrangler dev on :8787). Usage: node smoke.mjs [base]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'

const API = process.argv[2] ?? 'http://localhost:8787'
// ip: the address the Worker sees (CF-Connecting-IP; wrangler dev passes it through, Cloudflare sets it itself), so
// rate limit checks start from a fresh network each run.
const call = async (method, path, body, key, ip) => {
  // A first publish needs an email, so a test that doesn't care gets one; pass its own contact to override.
  if (method === 'POST' && path === '/api/sites' && body && !('contact' in body)) body = { ...body, contact: { email: 'smoke@example.com' } }
  const res = await fetch(API + path, { method, headers: { Connection: 'close', 'Content-Type': 'application/json', ...(key && { Authorization: `Bearer ${key}` }), ...(ip && { 'CF-Connecting-IP': ip }) }, body: body && JSON.stringify(body) })
  return { status: res.status, data: res.headers.get('Content-Type')?.includes('json') ? await res.json() : await res.arrayBuffer() }
}
// A 1x1 JPEG.
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
const slug = `smoke-${Date.now().toString(36)}`
const byte = () => Math.floor(Math.random() * 256)
const anIp = () => `10.${byte()}.${byte()}.${byte()}`
const SOON = new Date(Date.now() + 200 * 864e5).toISOString().slice(0, 10) // event dates may be at most a year ahead
const content = {
  couple: ['Asha', 'Dev'],
  nativeNames: 'आशा संग देव',
  families: ['Asha’s family', 'Dev’s family'],
  parents: ['Daughter of A', 'Son of B'],
  notes: ['Bring a shawl'],
  city: 'Pune',
  venue: 'Somewhere, Pune',
  invite: 'Come celebrate',
  rsvpBy: '1 May',
  story: [{ year: '2020', title: 'Met', body: 'At work', photo: { src: JPEG, alt: 'us' } }],
  events: [{ name: 'Wedding', date: SOON, time: '18:00', where: '', note: '', photo: { src: JPEG, alt: 'mandap', pos: '30% 70%' } }],
  photos: { hero: { src: JPEG, alt: 'cover' }, gallery: [{ src: 'https://evil.example/x.jpg' }] },
}

assert.equal((await call('POST', '/api/sites', { slug: 'f-u-c-k', look: 'rajwada', content })).status, 400) // hyphens don't hide it
assert.equal((await call('POST', '/api/sites', { slug: 'fuckyou-1', look: 'rajwada', content })).status, 400)
assert.equal((await call('POST', '/api/sites', { slug: 'Bad Slug', look: 'rajwada', content })).status, 400)
assert.equal((await call('POST', '/api/sites', { slug: 'admin', look: 'rajwada', content })).status, 400)
assert.equal((await call('POST', '/api/sites', { slug, look: 'rajwada', content: { ...content, events: [{ ...content.events[0], date: '2020-05-01' }] } })).status, 400) // long past: it would be deleted tonight
const withEvents = (...events) => call('POST', '/api/sites', { slug, look: 'rajwada', content: { ...content, events: events.map((e) => ({ ...content.events[0], ...e })) } })
assert.equal((await withEvents({ date: '2028-02-31' })).status, 400) // not a real day: it would break the site in Safari
assert.equal((await withEvents({ date: '2028-13-01' })).status, 400)
assert.equal((await withEvents({ date: '2099-05-01' })).status, 400) // years away: the site would never expire
assert.equal((await withEvents({ name: 'Wedding', date: new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10) })).data.error, 'Wedding is more than a year away. Check the year, or add it closer to the day.')
assert.equal((await withEvents({}, { name: 'Sangeet', date: '' })).data.error, 'Add a date for Sangeet.') // guests would see a made-up date
// A bad time is dropped, not fatal; 'porn' inside a word no longer blocks the name Pornima.
const pornima = await call('POST', '/api/sites', { slug: `pornima-rahul-${slug.slice(-6)}`, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] }, events: [{ ...content.events[0], time: '25:61', photo: undefined }] } })
assert.equal(pornima.status, 201, JSON.stringify(pornima.data))
assert.equal(pornima.data.content.events[0].time, '')
// A livestream link is kept only as https.
const streams = await call('POST', '/api/sites', { slug: `stream-${slug.slice(-6)}`, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] }, events: [{ ...content.events[0], live: 'https://youtube.com/live/abc', photo: undefined }, { ...content.events[0], name: 'Haldi', live: 'javascript:alert(1)', photo: undefined }] } })
assert.equal(streams.status, 201, JSON.stringify(streams.data))
assert.deepEqual(streams.data.content.events.map((e) => e.live), ['https://youtube.com/live/abc', undefined])
// The wedding's time zone is kept when it is a real zone, and dropped (India time) when not.
assert.equal(streams.data.content.zone, undefined)
const zoned = await call('PUT', `/api/sites/stream-${slug.slice(-6)}`, { look: 'rajwada', content: { ...streams.data.content, zone: 'America/Chicago' }, updated: streams.data.updated }, streams.data.key)
assert.equal(zoned.data.content.zone, 'America/Chicago', JSON.stringify(zoned.data))
const mars = await call('PUT', `/api/sites/stream-${slug.slice(-6)}`, { look: 'rajwada', content: { ...streams.data.content, zone: 'Mars/Olympus' }, updated: zoned.data.updated }, streams.data.key)
assert.equal(mars.data.content.zone, undefined)
// Shagun by UPI: a good UPI ID is kept, a bad one is refused (400), and no shagun at all is none.
const withShagun = (shagun) => call('PUT', `/api/sites/stream-${slug.slice(-6)}`, { look: 'rajwada', content: { ...streams.data.content, shagun }, updated: mars.data.updated }, streams.data.key)
for (const upi of ['', 'nobank', 'a@b', 'a b@okhdfc', 'priya@okhdfc1', 'priya@ok-hdfc', '<script>@okhdfc', 'priya@okhdfc?am=1']) { const r = await withShagun({ upi, name: 'Priya' }); assert.equal(r.status, 400, JSON.stringify([upi, r.data])) }
const shagun = await withShagun({ upi: 'priya.k-1_2@okhdfcbank', name: 'Priya & Dev', note: 'Blessings first' })
assert.equal(shagun.status, 200, JSON.stringify(shagun.data))
assert.deepEqual(shagun.data.content.shagun, { upi: 'priya.k-1_2@okhdfcbank', name: 'Priya & Dev', note: 'Blessings first' })
assert.equal((await call('DELETE', `/api/sites/stream-${slug.slice(-6)}`, undefined, streams.data.key)).status, 200)
// Fields are checked as strings: RegExp.test(["organza"]) is true, so an array once passed for a string.
assert.equal((await call('POST', '/api/sites', { slug: `look-${slug.slice(-6)}`, look: ['organza'], content })).status, 400)
// Directions keep an http(s) link or plain address text; any other scheme is dropped, however it is hidden.
const maps = ['https://maps.app.goo.gl/abc', 'Taj Lands End, Bandra, Mumbai', 'javascript:alert(1)', ' java\tscript:alert(1)', '\u0001JavaScript:alert(1)', 'data:text/html,hi', '\u00a0javascript:alert(1)', '\ufeffjavascript:alert(1)']
const mapped = await call('POST', '/api/sites', { slug: `maps-${slug.slice(-6)}`, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] }, events: maps.map((map) => ({ ...content.events[0], map, id: ['x'], time: ['18:00'], photo: { src: JPEG, pos: ['30% 70%'] } })) } })
assert.equal(mapped.status, 201, JSON.stringify(mapped.data))
assert.deepEqual(mapped.data.content.events.map((e) => e.map), ['https://maps.app.goo.gl/abc', 'Taj Lands End, Bandra, Mumbai', undefined, undefined, undefined, undefined, undefined, undefined])
assert.deepEqual(mapped.data.content.events.map((e) => [e.id, e.time, e.photo.pos])[0], [undefined, '', 'center'])
assert.equal((await call('DELETE', `/api/sites/maps-${slug.slice(-6)}`, undefined, mapped.data.key)).status, 200)

const made = await call('POST', '/api/sites', { slug, look: 'rajwada', content })
assert.equal(made.status, 201, JSON.stringify(made.data))
const { key } = made.data
assert.match(made.data.content.photos.hero.src, /\/api\/photo\//) // the stored content comes back with the key
// A bad word is only matched inside one word: Durga and Andrew may marry (durGA-ANDrew).
const durgaContent = { ...content, story: [], photos: { gallery: [] } }
const durga = await call('POST', '/api/sites', { slug: `durga-andrew-${slug.slice(-6)}`, look: 'rajwada', content: durgaContent })
assert.equal(durga.status, 201, JSON.stringify(durga.data))
assert.equal((await call('DELETE', `/api/sites/durga-andrew-${slug.slice(-6)}`, undefined, durga.data.key)).status, 200)
// Hidden sections: only the known ones, once each.
const hidden = await call('POST', '/api/sites', { slug: `hide-${slug.slice(-6)}`, look: 'rajwada', content: { ...durgaContent, hide: ['rsvp', 'story', 'rsvp', 'gallery'] } })
assert.deepEqual(hidden.data.content.hide, ['rsvp', 'gallery'])
assert.equal((await call('DELETE', `/api/sites/hide-${slug.slice(-6)}`, undefined, hidden.data.key)).status, 200)
// Contact given with the publish: a bad one stops it before anything is stored, a good one is saved with the site.
const withContact = { slug: `meera-raj-${slug.slice(-6)}`, look: 'rajwada', content: durgaContent, source: 'instagram.com', heard: 'instagram' }
assert.equal((await call('POST', '/api/sites', { ...withContact, contact: { email: 'nope' } })).status, 400)
assert.equal((await call('GET', `/api/sites/${withContact.slug}`)).status, 404)
assert.equal((await call('POST', '/api/sites', { ...withContact, contact: {} })).status, 400) // no email, no site
assert.equal((await call('POST', '/api/sites', { ...withContact, contact: { phone: '+919876543210' } })).status, 400) // a number alone is not enough
const meera = await call('POST', '/api/sites', { ...withContact, contact: { email: 'Meera@Example.com', phone: '', marketing: false } })
assert.equal(meera.status, 201, JSON.stringify(meera.data))
assert.equal(meera.data.sent, false) // no mail key locally
assert.deepEqual((await call('GET', `/api/sites/${withContact.slug}/contact`, undefined, meera.data.key)).data, { email: 'meera@example.com', phone: '', marketing: false })
assert.equal((await call('PUT', `/api/sites/${withContact.slug}/contact`, { email: 'meera@example.com', marketing: true }, meera.data.key)).status, 200)
assert.equal((await call('DELETE', `/api/sites/${withContact.slug}`, undefined, meera.data.key)).status, 200)
// The address is free again; the kept (marketing) contact must not come with it.
const again = await call('POST', '/api/sites', { ...withContact, slug: withContact.slug })
assert.equal(again.status, 201, JSON.stringify(again.data))
assert.deepEqual((await call('GET', `/api/sites/${withContact.slug}/contact`, undefined, again.data.key)).data, { email: 'smoke@example.com', phone: '', marketing: false })
assert.equal((await call('DELETE', `/api/sites/${withContact.slug}`, undefined, again.data.key)).status, 200)
assert.equal((await call('DELETE', `/api/sites/pornima-rahul-${slug.slice(-6)}`, undefined, pornima.data.key)).status, 200)
assert.equal((await call('POST', '/api/sites', { slug, look: 'rajwada', content })).status, 409)

// Photos stored for a site, counted in wrangler dev's local R2 (miniflare keeps the object list in SQLite); null
// against a live API.
const local = /localhost|127\.0\.0\.1/.test(API)
const { DatabaseSync } = local ? await import('node:sqlite') : {}
const r2Count = (site) => {
  if (!local) return null
  const dir = new URL('.wrangler/state/v3/r2/miniflare-R2BucketObject/', import.meta.url)
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')) {
    const db = new DatabaseSync(new URL(f, dir), { readOnly: true })
    try {
      if (db.prepare("SELECT 1 FROM sqlite_master WHERE name = '_mf_objects'").get()) return db.prepare('SELECT COUNT(*) AS n FROM _mf_objects WHERE key LIKE ?').get(`${site}/%`).n
    } finally {
      db.close()
    }
  }
  return 0
}
const ifLocal = (n) => (local ? n : null)

// Publishing twice is safe: the editor makes the key and keeps it, so a publish whose reply was lost can be sent again
// and gets its own site back (200), with nothing uploaded, stored or mailed a second time. A different key, or none,
// is someone else and gets 409.
const twiceSlug = `twice-${slug.slice(-6)}`
const myKey = randomBytes(24).toString('hex')
const twiceBody = { slug: twiceSlug, look: 'rajwada', content, key: myKey, contact: { email: `twice-${slug}@example.com` } }
const first = await call('POST', '/api/sites', twiceBody)
assert.equal(first.status, 201, JSON.stringify(first.data))
assert.equal(first.data.key, myKey)
const second = await call('POST', '/api/sites', twiceBody)
assert.equal(second.status, 200, JSON.stringify(second.data))
assert.deepEqual([second.data.key, second.data.content, second.data.updated], [myKey, first.data.content, first.data.updated])
assert.equal(r2Count(twiceSlug), ifLocal(1)) // hero, story and event share one upload
assert.equal((await call('POST', '/api/sites', { ...twiceBody, key: randomBytes(24).toString('hex') })).status, 409)
assert.equal((await call('POST', '/api/sites', { ...twiceBody, key: undefined })).status, 409)
assert.equal((await call('POST', '/api/sites', { ...twiceBody, key: 'not-a-key' })).status, 409)

// Two devices editing one site: each save carries the `updated` it started from. The first wins; the other gets 409,
// stores nothing, and the photo the first one added stays.
const base = await call('GET', `/api/sites/${twiceSlug}`)
assert.equal(base.data.updated, first.data.updated)
const fromDevice = (city, updated) => call('PUT', `/api/sites/${twiceSlug}`, { look: 'rajwada', content: { ...base.data.content, city, photos: { ...base.data.content.photos, gallery: [{ src: JPEG, alt: city }] } }, updated }, myKey)
const deviceA = await fromDevice('Device A', base.data.updated)
assert.equal(deviceA.status, 200, JSON.stringify(deviceA.data))
assert.ok(deviceA.data.updated > base.data.updated)
const deviceB = await fromDevice('Device B', base.data.updated)
assert.equal(deviceB.status, 409)
assert.equal(deviceB.data.error, 'This site was changed on another device. Reload to see the latest version.')
assert.equal((await call('PUT', `/api/sites/${twiceSlug}`, { look: 'rajwada', content: base.data.content }, myKey)).status, 409) // a tab from before this check
const now = await call('GET', `/api/sites/${twiceSlug}`)
assert.equal(now.data.content.city, 'Device A')
for (const p of [now.data.content.photos.hero, ...now.data.content.photos.gallery]) assert.equal((await fetch(p.src)).status, 200)
assert.equal(r2Count(twiceSlug), ifLocal(2))
// The same, sent at the same moment (both pass the first check): one wins, and only the loser's upload comes out.
const race = await Promise.all(['Device C', 'Device D'].map((city) => fromDevice(city, now.data.updated)))
assert.deepEqual(race.map((r) => r.status).sort(), [200, 409], JSON.stringify(race.map((r) => r.data)))
const won = race.find((r) => r.status === 200).data
const raced = await call('GET', `/api/sites/${twiceSlug}`)
assert.deepEqual([raced.data.content.city, raced.data.updated], [won.content.city, won.updated])
for (const p of [raced.data.content.photos.hero, ...raced.data.content.photos.gallery]) assert.equal((await fetch(p.src)).status, 200)
assert.equal(r2Count(twiceSlug), ifLocal(2)) // hero and the winner's photo; device A's is no longer used

// A new edit link: the old key stops working at once, the new one works, and nobody else can ask for one.
assert.equal((await call('POST', `/api/sites/${twiceSlug}/key`)).status, 403)
const rekeyed = await call('POST', `/api/sites/${twiceSlug}/key`, undefined, myKey)
assert.equal(rekeyed.status, 200, JSON.stringify(rekeyed.data))
assert.match(rekeyed.data.key, /^[a-f0-9]{48}$/)
assert.notEqual(rekeyed.data.key, myKey)
assert.deepEqual([rekeyed.data.tried, rekeyed.data.sent], [true, false]) // mailed to the couple's email (not sent locally)
assert.equal((await call('GET', `/api/sites/${twiceSlug}/rsvps`, undefined, myKey)).status, 403)
assert.equal((await call('PUT', `/api/sites/${twiceSlug}`, { look: 'rajwada', content: raced.data.content, updated: raced.data.updated }, myKey)).status, 403)
assert.equal((await call('POST', `/api/sites/${twiceSlug}/key`, undefined, myKey)).status, 403)
assert.equal((await call('GET', `/api/sites/${twiceSlug}/rsvps`, undefined, rekeyed.data.key)).status, 200)
assert.equal((await call('DELETE', `/api/sites/${twiceSlug}`, undefined, rekeyed.data.key)).status, 200)
assert.equal(r2Count(twiceSlug), ifLocal(0))

const got = await call('GET', `/api/sites/${slug}`)
assert.equal(got.status, 200)
const hero = got.data.content.photos.hero.src
assert.match(hero, new RegExp(`/api/photo/${slug}/[a-f0-9]{16}\\.jpg$`))
assert.equal(got.data.content.story[0].photo.src, hero) // same upload stored once
assert.equal(got.data.content.events[0].photo.src, hero) // an event's own photo
assert.equal(got.data.content.events[0].photo.pos, '30% 70%') // and the part of it to keep in view
assert.equal(got.data.content.nativeNames, 'आशा संग देव')
assert.equal(got.data.content.photos.gallery.length, 0) // foreign URL dropped
const img = await fetch(hero)
assert.equal(img.status, 200)
assert.equal(img.headers.get('Content-Type'), 'image/jpeg')

// Edit: needs the key; dropping the story photo keeps the shared file, dropping the hero too deletes it.
const edited = { ...got.data.content, city: 'Mumbai' }
assert.equal((await call('PUT', `/api/sites/${slug}`, { look: 'pichola', content: edited, updated: got.data.updated }, 'wrong')).status, 403)
assert.equal((await call('PUT', `/api/sites/${slug}`, { look: 'pichola', content: edited, updated: got.data.updated }, key)).status, 200)
const after = await call('GET', `/api/sites/${slug}`)
assert.equal(after.data.look, 'pichola')
assert.equal(after.data.content.city, 'Mumbai')
assert.equal(after.data.content.photos.hero.src, hero)
const noPhotos = { ...edited, story: [], events: edited.events.map(({ photo, ...e }) => e), photos: { gallery: [] } }
const bare = await call('PUT', `/api/sites/${slug}`, { look: 'pichola', content: noPhotos, updated: after.data.updated }, key)
assert.equal(bare.status, 200)
assert.equal((await fetch(hero)).status, 404)
// Words that still name the deleted photo save without it.
const stale = await call('PUT', `/api/sites/${slug}`, { look: 'pichola', content: edited, updated: bare.data.updated }, key)
assert.equal(stale.status, 200)
assert.equal(stale.data.content.photos.hero, undefined)

// Photos sent one at a time ahead of a save: only with the key, only images, and stored for the next save to use. One the
// save leaves out is deleted by it.
const upload = (src, k = key) => call('POST', `/api/sites/${slug}/photos`, { src }, k)
assert.equal((await upload(JPEG, 'wrong')).status, 403)
assert.equal((await upload('data:text/html;base64,PGI+aGk8L2I+')).status, 400)
assert.equal((await upload('https://evil.example/x.jpg')).status, 400)
const sent = await Promise.all([upload(JPEG), upload(JPEG)])
assert.deepEqual(sent.map((r) => r.status), [201, 201], JSON.stringify(sent.map((r) => r.data)))
const [cover, spare] = sent.map((r) => r.data.src)
assert.match(cover, new RegExp(`/api/photo/${slug}/[a-f0-9]{16}\\.jpg$`))
assert.equal((await fetch(cover)).status, 200)
assert.equal(r2Count(slug), ifLocal(2))
const withCover = await call('PUT', `/api/sites/${slug}`, { look: 'pichola', content: { ...noPhotos, photos: { hero: { src: cover, alt: 'cover' }, gallery: [] } }, updated: stale.data.updated }, key)
assert.equal(withCover.status, 200, JSON.stringify(withCover.data))
assert.equal(withCover.data.content.photos.hero.src, cover)
assert.equal((await fetch(spare)).status, 404) // sent, but the save didn't use it
assert.equal(r2Count(slug), ifLocal(1))
// At most three times 16 in the folder: past that, new uploads wait (unused ones over an hour old would make room).
const filled = await Promise.all(Array.from({ length: 47 }, () => upload(JPEG).then((r) => r.status)))
assert.deepEqual([...new Set(filled)], [201])
assert.equal((await upload(JPEG)).status, 429)
// The next save clears what it doesn't use, and uploads work again.
const cleared = await call('PUT', `/api/sites/${slug}`, { look: 'pichola', content: withCover.data.content, updated: withCover.data.updated }, key)
assert.equal(cleared.status, 200)
assert.equal(r2Count(slug), ifLocal(1))
assert.equal((await upload(JPEG)).status, 201)

// Guests.
assert.equal((await call('POST', `/api/sites/${slug}/blessings`, { name: 'Meera', text: 'Much love!' })).status, 201)
assert.equal((await call('POST', `/api/sites/${slug}/blessings`, { name: 'Troll', text: 'you are shit' })).status, 400)
// A body is measured as it arrives: 50 KB with no Content-Length (a chunked upload) is refused like any other.
const chunked = await fetch(`${API}/api/sites/${slug}/blessings`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  duplex: 'half',
  body: new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode(JSON.stringify({ name: 'Big', text: 'Hi', pad: 'a'.repeat(50_000) }))), c.close()) }),
})
assert.equal(chunked.status, 413)
const list = await call('GET', `/api/sites/${slug}/blessings`)
assert.equal(list.data.length, 1)
assert.equal((await call('POST', `/api/sites/${slug}/rsvps`, { name: 'Ravi', side: 'a', events: ['e0'], party: 3, note: 'veg' })).status, 201)
assert.equal((await call('POST', `/api/sites/${slug}/rsvps`, { name: 'Ravi K', side: 'a', events: [], party: 1, note: '', guest: 'g-1234abcd' })).data.guest, 'g-1234abcd') // kept, so a changed reply replaces the old one
assert.equal((await call('GET', `/api/sites/${slug}/rsvps`)).status, 403)
const rsvps = await call('GET', `/api/sites/${slug}/rsvps`, undefined, key)
assert.equal(rsvps.data.find((r) => r.name === 'Ravi').party, 3)
// A reply the couple got by phone: only with the edit key, marked as theirs, and a family bigger than a guest may claim.
assert.equal((await call('POST', `/api/sites/${slug}/rsvps`, { name: 'Masi', side: 'b', events: ['e0'], party: 12 }, 'wrong-key')).status, 403)
const byPhone = await call('POST', `/api/sites/${slug}/rsvps`, { name: 'Masi', side: 'b', events: ['e0'], party: 12, note: 'called', guest: 'g-faked123' }, key)
assert.equal(byPhone.status, 201, JSON.stringify(byPhone.data))
assert.deepEqual([byPhone.data.by, byPhone.data.party, byPhone.data.guest], ['couple', 12, ''])
assert.ok(byPhone.data.id > 0) // so the editor can remove it before a reload
assert.equal((await call('POST', `/api/sites/${slug}/rsvps`, { name: 'Big', side: 'a', events: ['e0'], party: 12 })).data.party, 8) // a guest still gets 8 at most
// Children and food are Premium (caterer counts): a free site keeps neither.
const free = (await call('POST', `/api/sites/${slug}/rsvps`, { name: 'Kids', side: 'a', events: ['e0'], party: 3, kids: 2, food: 'jain' })).data
assert.deepEqual([free.kids, free.food], [0, undefined])
// The couple can remove a junk reply; nobody else can.
const junk = (await call('GET', `/api/sites/${slug}/rsvps`, undefined, key)).data.find((r) => r.name === 'Big')
assert.equal((await call('DELETE', `/api/sites/${slug}/rsvps/${junk.id}`)).status, 403)
assert.equal((await call('DELETE', `/api/sites/${slug}/rsvps/${junk.id}`, undefined, 'wrong')).status, 403)
assert.equal((await call('DELETE', `/api/sites/${slug}/rsvps/${junk.id}`, undefined, key)).status, 200)
assert.equal((await call('GET', `/api/sites/${slug}/rsvps`, undefined, key)).data.some((r) => r.name === 'Big'), false)
assert.equal((await call('DELETE', `/api/sites/${slug}/blessings/${list.data[0].id}`, undefined, key)).status, 200)
assert.equal((await call('GET', `/api/sites/${slug}/blessings`)).data.length, 0)
assert.equal((await call('POST', `/api/sites/${slug}/blessings`, { name: 'Asha', text: 'Two people who really deserve each other. May Maa Durga and Ganesh ji bless you.' })).status, 201)
assert.equal((await call('POST', `/api/sites/${slug}/report`, { reason: 'spam' }, undefined, anIp())).status, 201) // 5 a day per network
// An IPv6 network counts by its first 64 bits (one home connection has 2^64 addresses): 5 reports a day from the
// whole /64, written with and without the :: shorthand; the next /64 has its own.
const net = (Math.floor(Math.random() * 0xfff0) + 1).toString(16)
const reportFrom = (ip) => call('POST', `/api/sites/${slug}/report`, { reason: 'spam' }, undefined, ip).then((r) => r.status)
const v6 = [`2001:${net}::1`, `2001:${net}::2`, `2001:${net}:0:0:5::`, `2001:${net}:0:0:ffff:1::`, `2001:${net}:0000:0::9`]
assert.deepEqual(await Promise.all(v6.map(reportFrom)), [201, 201, 201, 201, 201])
assert.equal(await reportFrom(`2001:${net}:0:0:abcd::7`), 429)
assert.equal(await reportFrom(`2001:${(parseInt(net, 16) + 1).toString(16)}::1`), 201)
// Limits count this request too, so parallel posts can't all slip under them: 40 blessings at once from one network
// leave 30 (30 an hour).
const burstIp = anIp()
const blessed = await Promise.all(Array.from({ length: 40 }, (_, i) => call('POST', `/api/sites/${slug}/blessings`, { name: `Guest ${i}`, text: 'Blessings' }, undefined, burstIp).then((r) => r.status)))
assert.equal(blessed.filter((st) => st === 201).length, Math.min(30, blessed.length), String(blessed))

// Reviews of ShaadiTemplate (the home page): checked like the old Firestore rules, kind, 3 a day per network even
// when sent at once, shown at once and best first. (The site-wide cap is 100 a day, so a local database fills after
// about 30 runs in a day; CI starts empty.)
const reviewIp = anIp()
const postReview = (r, ip = reviewIp) => call('POST', '/api/reviews', r, undefined, ip)
assert.equal((await postReview({ stars: 6, text: 'too many' }, anIp())).status, 400)
assert.equal((await postReview({ stars: '5', text: 'a string' }, anIp())).status, 400)
assert.equal((await postReview({ stars: 4.5 }, anIp())).status, 400)
assert.equal((await postReview({ stars: 1, text: 'what a fucking scam' }, anIp())).status, 400)
const word = `smoke ${slug}`
const posted = await Promise.all([5, 3, 4, 2].map((stars, i) => postReview({ stars, name: i ? '' : 'R'.repeat(60), text: i === 1 ? '' : `${word} ${i}` }).then((r) => r.status)))
assert.equal(posted.filter((st) => st === 201).length, 3, String(posted))
assert.equal(posted.filter((st) => st === 429).length, 1, String(posted))
const shown = await fetch(`${API}/api/reviews`)
assert.match(shown.headers.get('Cache-Control') ?? '', /max-age=300/)
const listed = await shown.json()
const mine = listed.filter((r) => r.text.startsWith(word))
assert.equal(mine.length, posted.filter((st, i) => st === 201 && i !== 1).length, JSON.stringify(mine))
assert.ok(mine.every((r) => r.name === (r.text.endsWith(' 0') ? 'R'.repeat(40) : 'Anonymous')), JSON.stringify(mine))
assert.ok(listed.every((r, i) => !i || listed[i - 1].stars > r.stars || (listed[i - 1].stars === r.stars && (!!listed[i - 1].text >= !!r.text))), 'best first')
assert.ok(listed.every((r) => r.name.length <= 40 && r.name && !Number.isNaN(Date.parse(r.created)) && !('ip' in r)))

// Contact: owner only, checked, and removed with the site (kept only with the news box ticked).
assert.equal((await call('GET', `/api/sites/${slug}/contact`)).status, 403)
assert.deepEqual((await call('GET', `/api/sites/${slug}/contact`, undefined, key)).data, { email: 'smoke@example.com', phone: '', marketing: false })
assert.equal((await call('PUT', `/api/sites/${slug}/contact`, { email: 'not-an-email' }, key)).status, 400)
assert.equal((await call('PUT', `/api/sites/${slug}/contact`, { phone: '12' }, key)).status, 400)
const saved = await call('PUT', `/api/sites/${slug}/contact`, { email: 'Asha@Example.com', phone: '+91 98765 43210', marketing: true }, key)
assert.equal(saved.status, 200, JSON.stringify(saved.data))
assert.equal(saved.data.tried, true) // a new email address gets the edit link
assert.equal(saved.data.sent, false) // no mail key locally
assert.deepEqual((await call('GET', `/api/sites/${slug}/contact`, undefined, key)).data, { email: 'asha@example.com', phone: '+919876543210', marketing: true })
assert.equal((await call('PUT', `/api/sites/${slug}/contact`, { email: '', phone: '' }, key)).status, 200)
assert.deepEqual((await call('GET', `/api/sites/${slug}/contact`, undefined, key)).data, { email: '', phone: '', marketing: false })
assert.equal((await call('PUT', `/api/sites/${slug}/contact`, { email: 'asha@example.com' }, key)).data.tried, true) // cleared and re-added: still counted, below the cap
assert.equal((await call('GET', '/api/sites/no-such-site')).status, 404)
// 10 sites at once from one network make 5 (5 a day per network).
const siteIp = anIp()
const many = await Promise.all(Array.from({ length: 10 }, (_, i) => call('POST', '/api/sites', { slug: `many-${i}-${slug.slice(-6)}`, look: 'rajwada', content: durgaContent }, undefined, siteIp)))
assert.equal(many.filter((r) => r.status === 201).length, 5, JSON.stringify(many.map((r) => r.status)))
assert.ok(many.every((r) => r.status === 201 || r.status === 429))
for (const r of many) if (r.status === 201) assert.equal((await call('DELETE', `/api/sites/${r.data.slug}`, undefined, r.data.key)).status, 200)
assert.equal((await call('DELETE', `/api/sites/${slug}`, undefined, 'wrong')).status, 403)
assert.equal((await call('DELETE', `/api/sites/${slug}`, undefined, key)).status, 200)
assert.equal((await call('GET', `/api/sites/${slug}`)).status, 404)

// A family's contact before a card download: one of the two is needed, both are checked, an email is only mailed a
// link to our own site (a draft code that isn't one is dropped). One stored row per run (20 an hour per connection).
assert.equal((await call('POST', '/api/cards/contact', { template: 'sandhya-kankotri' })).status, 400)
assert.equal((await call('POST', '/api/cards/contact', { phone: '+919876543210' })).status, 400) // a number alone: email is required
assert.equal((await call('POST', '/api/cards/contact', { email: 'a@example.com', phone: '12' })).status, 400)
const card = await call('POST', '/api/cards/contact', { email: `News-${slug}@Example.com`, marketing: true, template: 'sandhya-kankotri', draft: 'x<a href=evil>' })
assert.equal(card.status, 201, JSON.stringify(card.data))
assert.equal(card.data.sent, false) // bad draft code: nothing mailed
assert.equal(card.data.tried, false)
// A real draft reaches mail() (tried; sent stays false locally, without a mail key).
const invite = { version: 2, templateId: 'sandhya-kankotri', pages: [{ texts: { names: 'Asha & Dev' } }] }
const draftOf = (json) => `z${deflateRawSync(json).toString('base64url')}`
const cardFrom = (email, draft) => call('POST', '/api/cards/contact', { email, template: 'sandhya-kankotri', draft }, undefined, anIp())
const drafted = (await cardFrom(`draft-${slug}@example.com`, draftOf(JSON.stringify(invite)))).data
assert.equal(drafted.tried, true)
assert.equal(drafted.queued, true) // not sent locally, so it waits for the nightly run (cardQueue)
// A deflate bomb: a real draft padded with 29 MB of spaces packs into under 40,000 characters. It is dropped
// without being inflated whole.
const bomb = draftOf(JSON.stringify(invite).slice(0, -1) + ' '.repeat(29e6) + '}')
assert.ok(bomb.length < 40_000, String(bomb.length))
const bombed = await cardFrom(`bomb-${slug}@example.com`, bomb)
// 30 tries at once for one address send its link at most 5 times (5 a day per address).
const burst = await Promise.all(Array.from({ length: 30 }, () => cardFrom(`burst-${slug}@example.com`, draftOf(JSON.stringify(invite)))))
assert.ok(burst.every((r) => r.status === 201), JSON.stringify(burst.map((r) => r.status)))
const burstTried = burst.filter((r) => r.data.tried).length
assert.ok(burstTried >= 1 && burstTried <= 5, `${burstTried} links sent`)
assert.equal(bombed.status, 201, JSON.stringify(bombed.data))
assert.deepEqual([bombed.data.tried, bombed.data.sent], [false, false])

// Unsubscribing: a link sealed with UNSUB_SECRET (worker/.dev.vars locally, see README.md) turns news off for that
// address in both tables (the card contact above has the same address); a made-up or altered link, or a GET, changes nothing.
const secret = readFileSync(new URL('.dev.vars', import.meta.url), 'utf8').match(/^UNSUB_SECRET=(.+)$/m)[1].trim()
const token = async (email) => {
  const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)), 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(email)))
  return Buffer.from([...iv, ...sealed]).toString('base64url')
}
const news = `news-${slug}@example.com`
const kept = await call('POST', '/api/sites', { slug: `news-${slug.slice(-6)}`, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] } }, contact: { email: news, marketing: true } })
assert.equal(kept.status, 201, JSON.stringify(kept.data))
const newsOn = () => call('GET', `/api/sites/news-${slug.slice(-6)}/contact`, undefined, kept.data.key).then((r) => r.data.marketing)
const real = await token(news)
const forged = real.slice(0, -4) + (real.endsWith('AAAA') ? 'BBBB' : 'AAAA')
assert.equal((await call('POST', '/api/unsubscribe', { t: forged })).status, 400)
assert.equal((await call('POST', '/api/unsubscribe', { t: Buffer.from(`${news}`.padEnd(40, '.')).toString('base64url') })).status, 400) // an email alone is not a link
assert.equal((await call('POST', '/api/unsubscribe', { t: 'x' })).status, 400)
assert.equal((await call('GET', `/api/unsubscribe?t=${real}`)).status, 404)
assert.equal(await newsOn(), true)
assert.equal((await call('POST', '/api/unsubscribe', { t: real })).status, 200)
assert.equal(await newsOn(), false)
// Mail apps' one-click unsubscribe: a form POST with the token in the address.
const oneClick = await fetch(`${API}/api/unsubscribe?t=${await token(news)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' })
assert.equal(oneClick.status, 200)
if (local) {
  const rows = JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'shaaditemplate-sites', '--local', '--json', '--command', `SELECT marketing FROM card_contacts WHERE email = '${news}'`], { cwd: new URL('.', import.meta.url), encoding: 'utf8' }))[0].results
  assert.deepEqual(rows, [{ marketing: 0 }])
  // A nightly email that keeps failing (here every one: no mail key) is counted, and after 3 nights that
  // contact is skipped, so it stops taking a place and the day's quota from other couples.
  const fails = await call('POST', '/api/sites', { slug: `fails-${slug.slice(-6)}`, look: 'rajwada', content: durgaContent, contact: { email: `fails-${slug}@example.com` } })
  assert.equal(fails.status, 201, JSON.stringify(fails.data))
  assert.equal((await call('POST', `/api/sites/fails-${slug.slice(-6)}/blessings`, { name: 'Meera', text: 'Much love!' }, undefined, anIp())).status, 201)
  const failCount = () => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'shaaditemplate-sites', '--local', '--json', '--command', `SELECT mail_fails FROM contacts WHERE slug = 'fails-${slug.slice(-6)}'`], { cwd: new URL('.', import.meta.url), encoding: 'utf8' }))[0].results[0].mail_fails
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  for (const want of [1, 2, 3]) {
    assert.equal((await fetch(`${API}/cdn-cgi/local/scheduled`)).status, 200)
    let got = failCount()
    for (let i = 0; i < 10 && got !== want; i++) await sleep(300), (got = failCount())
    assert.equal(got, want)
  }
  assert.equal((await fetch(`${API}/cdn-cgi/local/scheduled`)).status, 200)
  await sleep(2000) // the run is given time to (wrongly) count a fourth failure
  assert.equal(failCount(), 3)
  assert.equal((await call('DELETE', `/api/sites/fails-${slug.slice(-6)}`, undefined, fails.data.key)).status, 200)
}
assert.equal((await call('DELETE', `/api/sites/news-${slug.slice(-6)}`, undefined, kept.data.key)).status, 200)

// Premium (migrations/0010_premium.sql), switched on by hand after the payment (README.md "Premium").
if (local) {
  const ps = `prem-${slug.slice(-6)}`
  const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'shaaditemplate-sites', '--local', '--json', '--command', q], { cwd: new URL('.', import.meta.url), encoding: 'utf8' }))[0].results
  const made = await call('POST', '/api/sites', { slug: ps, look: 'rajwada', content }, undefined, anIp())
  assert.equal(made.status, 201, JSON.stringify(made.data))
  const pk = made.data.key
  assert.equal((await call('GET', `/api/sites/${ps}`)).data.premium, false)
  assert.equal((await call('PUT', `/api/sites/${ps}/extras`, { pass: 'sharma2027', guests: [] }, pk)).status, 402)
  assert.equal((await call('POST', `/api/sites/${ps}/song`, { src: 'data:audio/mpeg;base64,SUQz' }, pk)).status, 402)
  // Guest photos are Premium only: a free site refuses a guest's photo and shows an empty album.
  const gp = `/api/sites/${ps}/guest-photos`
  assert.equal((await call('POST', gp, { name: 'Meera', src: JPEG }, undefined, anIp())).status, 403)
  assert.deepEqual((await call('GET', gp, undefined, pk)).data, { auto: false, photos: [] })
  assert.equal((await call('PUT', gp, { auto: true }, pk)).status, 402)
  // Paying: without Razorpay keys in .dev.vars the editor is told to use WhatsApp (503); with test keys
  // (rzp_test_, never live ones here) a Razorpay test payment link comes back. Nothing is paid either way.
  const pay = await call('POST', `/api/sites/${ps}/premium`, undefined, pk)
  assert.ok(pay.status === 503 || (pay.status === 200 && /^https:\/\//.test(pay.data.url)), JSON.stringify(pay))
  assert.deepEqual((await call('POST', `/api/sites/${ps}/premium/check`, undefined, pk)).data, { premium: false, keepDays: 5 })
  assert.equal((await call('POST', `/api/sites/${ps}/premium/check`)).status, 403)
  // A paid card download (₹9 static, ₹19 video): a bad design or kind is refused, a link opens only with keys, and a
  // made-up payment id is never reported paid.
  assert.equal((await call('POST', '/api/cards/pay', { template: 'Bad Name', kind: 'static' })).status, 400)
  assert.equal((await call('POST', '/api/cards/pay', { template: 'van-utsav-kankotri', kind: 'toString' })).status, 400)
  const cardPay = await call('POST', '/api/cards/pay', { template: 'van-utsav-kankotri', kind: 'static' })
  assert.ok(cardPay.status === 503 || (cardPay.status === 200 && /^https:\/\//.test(cardPay.data.url) && /^plink_/.test(cardPay.data.id)), JSON.stringify(cardPay))
  assert.deepEqual((await call('POST', '/api/cards/paid', { id: 'nope', template: 'van-utsav-kankotri', kind: 'static' })).data, { paid: false })
  if (cardPay.status === 200) assert.deepEqual((await call('POST', '/api/cards/paid', { id: cardPay.data.id, template: 'van-utsav-kankotri', kind: 'static' })).data, { paid: false })
  // The Premium bundle at the card pay step (₹99 more, one offer per payment): never with a friend's code, a creator's code or
  // the video mark discount. The discount route checks it before anything else; the pay route needs Razorpay keys (503 without).
  const one = "Only one offer per download: a friend's code, a creator's code, the ₹9 mark discount or the Premium bundle."
  const disc = await call('POST', '/api/cards/discount', { code: 'FR-AAAA-BBBB', template: 'van-utsav-kankotri', kind: 'static', bundle: true }, undefined, anIp())
  assert.deepEqual([disc.status, disc.data.error], [400, one])
  const keys = cardPay.status === 200
  const bad = keys ? 400 : 503
  assert.equal((await call('POST', '/api/cards/pay', { template: 'van-utsav-kankotri', kind: 'static', bundle: true, code: 'FR-AAAA-BBBB' }, undefined, anIp())).status, bad)
  assert.equal((await call('POST', '/api/cards/pay', { template: 'van-utsav-kankotri', kind: 'static', bundle: true, code: 'PRIYA10' }, undefined, anIp())).status, bad)
  const both = await call('POST', '/api/cards/pay', { template: 'shehar-sketch-save-the-date', kind: 'video', bundle: true, credit: true }, undefined, anIp())
  assert.equal(both.status, bad)
  if (keys) {
    assert.equal(both.data.error, one)
    // The order's amount is the card price plus 9900 paise (and plain without it); the introductory prices end at OFFER_ENDS.
    const card = Date.now() < Date.parse('2026-12-09T00:00:00+05:30') ? 900 : 2900
    const order = (b) => call('POST', '/api/cards/pay', { template: 'van-utsav-kankotri', kind: 'static', flow: 'checkout', ...b }, undefined, anIp())
    assert.equal((await order({ bundle: true })).data.amount, card + 9900)
    assert.equal((await order({})).data.amount, card)
  }
  // A bundle's PR- code (made by verifyCard once the payment is confirmed) switches one site to Premium, once.
  const four = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[byte() % 32]).join('')
  const code = `PR-${four()}-${four()}`
  sql(`INSERT INTO premium_codes (code, pay, made) VALUES ('${code}', 'pay_smoke${slug}', 0)`)
  const other = `prem2-${slug.slice(-6)}`
  const otherMade = await call('POST', '/api/sites', { slug: other, look: 'rajwada', content }, undefined, anIp())
  assert.equal(otherMade.status, 201, JSON.stringify(otherMade.data))
  assert.equal((await call('POST', `/api/sites/${ps}/premium/redeem`, { code }, undefined, anIp())).status, 403) // needs the edit key
  assert.equal((await call('POST', `/api/sites/${ps}/premium/redeem`, { code: 'PR-ZZZZ-ZZZZ' }, pk, anIp())).status, 400)
  assert.deepEqual((await call('POST', `/api/sites/${ps}/premium/redeem`, { code }, pk, anIp())).data, { premium: true })
  assert.equal((await call('GET', `/api/sites/${ps}`)).data.premium, true)
  const second = await call('POST', `/api/sites/${other}/premium/redeem`, { code }, otherMade.data.key, anIp())
  assert.deepEqual([second.status, second.data.error], [400, 'This code was already used.'])
  assert.equal((await call('GET', `/api/sites/${other}`)).data.premium, false)
  assert.equal((await call('DELETE', `/api/sites/${other}`, undefined, otherMade.data.key)).status, 200)
  sql(`UPDATE sites SET premium = 1 WHERE slug = '${ps}'`)
  // A guest's photo: needs a name and a real image under 1.5 MB; it is held until the couple approves it.
  assert.equal((await call('POST', gp, { src: JPEG }, undefined, anIp())).status, 400)
  assert.equal((await call('POST', gp, { name: 'fuck', src: JPEG }, undefined, anIp())).status, 400)
  assert.equal((await call('POST', gp, { name: 'Meera', src: 'https://evil.example/x.jpg' }, undefined, anIp())).status, 400)
  assert.equal((await call('POST', gp, { name: 'Meera', src: `data:image/jpeg;base64,${Buffer.alloc(1_500_001).toString('base64')}` }, undefined, anIp())).status, 413)
  const guestIp = anIp()
  const sent = await call('POST', gp, { name: ' Meera  Shah ', src: JPEG }, undefined, guestIp)
  assert.deepEqual([sent.status, sent.data], [201, { ok: true, shown: false }])
  assert.equal((await call('GET', gp)).data.photos.length, 0) // hidden from guests
  const held = (await call('GET', gp, undefined, pk)).data.photos // the couple sees it, waiting
  assert.deepEqual([held.length, held[0].name, held[0].approved], [1, 'Meera Shah', false])
  assert.match(held[0].src, /\/api\/photo\/prem-[a-z0-9]+\/g-[a-f0-9]{16}\.jpg$/)
  assert.equal((await fetch(held[0].src)).status, 200)
  // Approving, hiding and deleting need the edit key (a guest, or another site's key, is refused).
  const gpOther = await call('POST', '/api/sites', { slug: `gp-other-${slug.slice(-6)}`, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] }, events: [{ ...content.events[0], photo: undefined }] } }, undefined, anIp())
  for (const k of [undefined, gpOther.data.key]) {
    assert.equal((await call('PUT', `${gp}/${held[0].id}`, { approved: true }, k)).status, 403)
    assert.equal((await call('DELETE', `${gp}/${held[0].id}`, undefined, k)).status, 403)
  }
  assert.equal((await call('DELETE', `/api/sites/gp-other-${slug.slice(-6)}`, undefined, gpOther.data.key)).status, 200)
  assert.equal((await call('PUT', `${gp}/99999`, { approved: true }, pk)).status, 404)
  assert.equal((await call('PUT', `${gp}/${held[0].id}`, { approved: true }, pk)).status, 200)
  assert.equal((await call('GET', gp)).data.photos.length, 1)
  assert.equal((await call('PUT', `${gp}/${held[0].id}`, { approved: false }, pk)).status, 200)
  assert.equal((await call('GET', gp)).data.photos.length, 0)
  // "Show right away": new photos are approved when sent. Only the couple can turn it on.
  assert.equal((await call('PUT', gp, { auto: true }, undefined)).status, 403)
  assert.deepEqual((await call('PUT', gp, { auto: true }, pk)).data, { auto: true })
  const shown = await call('POST', gp, { name: 'Raj', src: JPEG }, undefined, guestIp)
  assert.deepEqual(shown.data, { ok: true, shown: true })
  assert.equal((await call('GET', gp)).data.photos.length, 1)
  assert.deepEqual((await call('PUT', gp, { auto: false }, pk)).data, { auto: false })
  // Deleting takes the file out of R2, not only the row.
  const gone = (await call('GET', gp, undefined, pk)).data.photos.find((x) => x.name === 'Raj')
  assert.equal((await call('DELETE', `${gp}/${gone.id}`, undefined, pk)).status, 200)
  assert.equal((await fetch(gone.src)).status, 404)
  const keepSrc = held[0].src // stays through the saves below
  // Limits: 60 photos an hour from one network, then 300 in all (the rows are made by hand, the cap is the same count).
  const busyIp = anIp()
  for (let i = 0; i < 60; i++) assert.equal((await call('POST', gp, { name: 'Many', src: JPEG }, undefined, busyIp)).status, 201)
  const limited = await call('POST', gp, { name: 'Many', src: JPEG }, undefined, busyIp)
  assert.deepEqual([limited.status, limited.data.error], [429, 'You have sent a lot of photos already. Please try again in an hour.'])
  assert.equal((await call('POST', gp, { name: 'Other', src: JPEG }, undefined, anIp())).status, 201) // another network is not limited
  const have = sql(`SELECT COUNT(*) AS n FROM guest_photos WHERE slug = '${ps}'`)[0].n
  sql(`INSERT INTO guest_photos (slug, file, name, ip, at, approved) WITH RECURSIVE c(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM c WHERE n < ${300 - have}) SELECT '${ps}', 'g-fake' || n, 'x', 'x', 0, 0 FROM c`)
  const full = await call('POST', gp, { name: 'Late', src: JPEG }, undefined, anIp())
  assert.deepEqual([full.status, full.data.error], [429, 'This album is full. The family can make room by removing some photos.'])
  sql(`DELETE FROM guest_photos WHERE slug = '${ps}' AND file LIKE 'g-fake%'`)
  // Children and food for the caterer: children fewer than the party (someone is an adult), food only from the list.
  const fam = (await call('POST', `/api/sites/${ps}/rsvps`, { name: 'Kids', side: 'a', events: ['e0'], party: 3, kids: 9, food: 'jain' }, undefined, anIp())).data
  assert.deepEqual([fam.kids, fam.food], [2, 'jain'])
  assert.equal((await call('POST', `/api/sites/${ps}/rsvps`, { name: 'Odd', side: 'a', events: ['e0'], party: 2, food: 'pizza' }, undefined, anIp())).data.food, undefined)
  // The password and guest list: names tidied, blank ones dropped, a too-short password refused.
  assert.equal((await call('PUT', `/api/sites/${ps}/extras`, { pass: 'ab' }, pk)).status, 400)
  const ex = await call('PUT', `/api/sites/${ps}/extras`, { pass: 'sharma2027', guests: [{ name: ' Rohan   Shah ', skip: ['haldi'] }, { name: '' }] }, pk)
  assert.deepEqual(ex.data, { pass: 'sharma2027', guests: [{ name: 'Rohan Shah', skip: ['haldi'] }] })
  // Locked without the password: the site, its blessings and guests' forms.
  assert.equal((await call('GET', `/api/sites/${ps}`)).status, 401)
  assert.equal((await call('GET', `/api/sites/${ps}/blessings`)).status, 401)
  assert.equal((await call('POST', `/api/sites/${ps}/rsvps`, { name: 'Meera' }, undefined, anIp())).status, 401)
  assert.equal((await call('POST', `/api/sites/${ps}/blessings`, { name: 'Meera', text: 'Love' }, undefined, anIp())).status, 401)
  assert.equal((await call('POST', gp, { name: 'Meera', src: JPEG }, undefined, anIp())).status, 401)
  assert.equal((await call('GET', gp)).status, 401)
  const opened = await fetch(`${API}/api/sites/${ps}`, { headers: { 'X-Site-Pass': 'sharma2027' } }).then((r) => r.json())
  assert.equal(opened.premium, true)
  assert.equal(opened.pass, undefined) // only the edit key reads the password and guest list
  assert.equal((await fetch(`${API}/api/sites/${ps}`, { headers: { 'X-Site-Pass': 'wrong' } })).status, 401)
  const mine = await call('GET', `/api/sites/${ps}`, undefined, pk)
  assert.equal(mine.status, 200)
  assert.equal(mine.data.pass, 'sharma2027')
  assert.equal(mine.data.guests.length, 1)
  // The couple's own song, served in parts (Safari plays audio only so).
  const song = await call('POST', `/api/sites/${ps}/song`, { src: `data:audio/mpeg;base64,${Buffer.from('ID3 song').toString('base64')}` }, pk)
  assert.equal(song.status, 201, JSON.stringify(song.data))
  assert.match(song.data.src, /\/api\/photo\/prem-[a-z0-9]+\/song-[a-f0-9]{16}\.mp3$/)
  const part = await fetch(song.data.src, { headers: { Range: 'bytes=0-2' } })
  assert.equal(part.status, 206)
  assert.equal(part.headers.get('Content-Range'), 'bytes 0-2/8')
  assert.equal(await part.text(), 'ID3')
  // A save with the song, a video, more than 8 gallery photos and a wedding long past (kept: Premium stays up).
  const gallery = Array.from({ length: 10 }, (_, i) => ({ src: JPEG, alt: `g${i}` }))
  const put = await call('PUT', `/api/sites/${ps}`, { look: 'rajwada', updated: mine.data.updated, content: { ...mine.data.content, music: song.data.src, video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5', events: [{ ...content.events[0], date: '2020-05-01' }], photos: { ...mine.data.content.photos, gallery } } }, pk)
  assert.equal(put.status, 200, JSON.stringify(put.data))
  assert.equal(put.data.content.photos.gallery.length, 10)
  assert.equal(put.data.content.music, song.data.src)
  assert.equal(put.data.content.video, 'https://youtu.be/dQw4w9WgXcQ')
  assert.equal((await fetch(song.data.src)).status, 200) // the save's clean-up kept the song it uses
  assert.equal((await fetch(keepSrc)).status, 200) // and the guests' photos, which are not the couple's
  const extra = await call('POST', `/api/sites/${ps}/photos`, { src: JPEG }, pk)
  assert.equal(extra.status, 201)
  assert.equal((await fetch(keepSrc)).status, 200)
  // The nightly deletion skips it.
  assert.equal((await fetch(`${API}/cdn-cgi/local/scheduled`)).status, 200)
  await new Promise((r) => setTimeout(r, 1500))
  assert.equal(sql(`SELECT COUNT(*) AS n FROM sites WHERE slug = '${ps}'`)[0].n, 1)
  assert.equal((await call('DELETE', `/api/sites/${ps}`, undefined, pk)).status, 200)
  // Guest photos go with the site: no rows, and no file left in R2.
  assert.equal(sql(`SELECT COUNT(*) AS n FROM guest_photos WHERE slug = '${ps}'`)[0].n, 0)
  assert.equal(r2Count(ps), 0)
  assert.equal((await fetch(keepSrc)).status, 404)
}

// The one-time site emails (finishSite, rsvpNudge; migrations/0021_site_emails.sql). With no mail key every selected
// site's send fails and counts one in mail_fails, so that count shows which sites the nightly run picked.
if (local) {
  const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'shaaditemplate-sites', '--local', '--json', '--command', q], { cwd: new URL('.', import.meta.url), encoding: 'utf8' }))[0].results
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  const tag = slug.slice(-6)
  const bare = (date) => ({ ...content, story: [], events: [{ name: 'Wedding', date, time: '18:00', where: '', note: '' }], photos: { gallery: [] } })
  const withPhoto = (date) => ({ ...content, events: [{ ...content.events[0], date }] })
  // name: [content, days since published, extra SQL on the site, extra SQL on the contact, picked by finishSite, picked by rsvpNudge]
  const cases = {
    f1: [bare(day(100)), 3, '', '', true, false],
    f2: [bare(day(100)), 0, '', '', false, false], // published today
    f3: [withPhoto(day(100)), 3, '', '', false, false], // has photos
    f4: [bare(day(100)), 3, 'hidden = 1', '', false, false],
    f5: [bare(day(100)), 10, '', '', false, false], // older than a week: not an old site's surprise
    f6: [bare(day(100)), 3, '', 'finish_sent = 1', false, false], // already sent
    n1: [withPhoto(day(10)), 20, '', '', false, true],
    n2: [withPhoto(day(10)), 0, '', '', false, false], // published inside the 14 days
    n3: [withPhoto(day(30)), 20, '', '', false, false], // not yet 14 days away
    n4: [withPhoto(day(10)), 20, 'hidden = 1', '', false, false],
    n5: [withPhoto(day(10)), 20, '', 'nudge_sent = 1', false, false], // already sent
    n6: [withPhoto(day(-3)), 20, '', 'reminded = 1', false, false], // already past (reminded = 1: remind() would pick it for its own mail)
  }
  const made = {}
  for (const [name, [c, age, site, contact]] of Object.entries(cases)) {
    const s = `${name}-${tag}`
    const r = await call('POST', '/api/sites', { slug: s, look: 'rajwada', content: c, contact: { email: `${s}@example.com` } }, undefined, anIp())
    assert.equal(r.status, 201, `${name}: ${JSON.stringify(r.data)}`)
    made[name] = { slug: s, key: r.data.key }
    sql(`UPDATE sites SET created = ${Date.now() - age * 864e5 - 36e5}${site ? `, ${site}` : ''} WHERE slug = '${s}'`)
    sql(`UPDATE contacts SET mail_fails = 0${contact ? `, ${contact}` : ''} WHERE slug = '${s}'`)
  }
  assert.equal((await fetch(`${API}/cdn-cgi/local/scheduled`)).status, 200)
  await new Promise((r) => setTimeout(r, 4000))
  for (const [name, [, , , , finish, nudge]] of Object.entries(cases))
    assert.equal(sql(`SELECT mail_fails FROM contacts WHERE slug = '${made[name].slug}'`)[0].mail_fails, Number(finish) + Number(nudge), `${name} picked`)
  for (const { slug: s, key } of Object.values(made)) await call('DELETE', `/api/sites/${s}`, undefined, key) // a hidden one answers 410
  sql(`DELETE FROM sites WHERE slug LIKE '%-${tag}' AND slug != '${slug}'`)
  sql(`DELETE FROM contacts WHERE slug LIKE '%-${tag}' AND slug != '${slug}'`)
}

// How long a site stays (sites.keep_days, migrations/0019_keep_days.sql): 5 days free, 90 with Keep, Premium forever.
// Every site, new or old, starts at 5; the nightly run deletes by each site's own days.
if (local) {
  const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'shaaditemplate-sites', '--local', '--json', '--command', q], { cwd: new URL('.', import.meta.url), encoding: 'utf8' }))[0].results
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const ago = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
  const tag = slug.slice(-6)
  const names = { free6: `kd-f6-${tag}`, free3: `kd-f3-${tag}`, keep40: `kd-k40-${tag}`, keep100: `kd-k100-${tag}`, prem: `kd-p-${tag}`, upg: `kd-u-${tag}` }
  const keys = {}
  for (const n of Object.values(names)) {
    const r = await call('POST', '/api/sites', { slug: n, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] }, events: [{ ...content.events[0], photo: undefined }] } }, undefined, anIp())
    assert.equal(r.status, 201, JSON.stringify(r.data))
    keys[n] = r.data.key
    assert.equal(sql(`SELECT keep_days FROM sites WHERE slug = '${n}'`)[0].keep_days, 5) // a new site keeps 5 days
  }
  assert.equal((await call('GET', `/api/sites/${names.free3}`, undefined, keys[names.free3])).data.keepDays, 5)
  // A site made before this change (any old row) also gets 5: no grandfathering, the column's DEFAULT is 5.
  assert.match(readFileSync(new URL('migrations/0019_keep_days.sql', import.meta.url), 'utf8'), /keep_days INTEGER NOT NULL DEFAULT 5;/)
  const last = (n, days) => sql(`UPDATE sites SET data = json_set(data, '$.content.events[0].date', '${ago(days)}') WHERE slug = '${n}' RETURNING slug`)
  last(names.free6, 6)
  last(names.free3, 3)
  last(names.keep40, 40)
  last(names.keep100, 100)
  last(names.prem, 400)
  last(names.upg, 100)
  sql(`UPDATE sites SET keep_days = 90 WHERE slug IN ('${names.keep40}', '${names.keep100}')`)
  sql(`UPDATE sites SET premium = 1 WHERE slug = '${names.prem}'`)
  assert.equal((await call('GET', `/api/sites/${names.keep40}`, undefined, keys[names.keep40])).data.keepDays, 90)
  assert.equal((await fetch(`${API}/cdn-cgi/local/scheduled`)).status, 200)
  const left = () => sql(`SELECT slug FROM sites WHERE slug LIKE 'kd-%-${tag}'`).map((r) => r.slug)
  for (let i = 0; i < 20 && left().includes(names.free6); i++) await sleep(300)
  const have = left()
  assert.ok(!have.includes(names.free6), 'a free site 6 days after its last function is deleted')
  assert.ok(have.includes(names.free3), 'a free site 3 days after is kept')
  assert.ok(have.includes(names.keep40), 'a Keep site 40 days after is kept')
  assert.ok(!have.includes(names.keep100), 'a Keep site 100 days after is deleted')
  assert.ok(have.includes(names.prem), 'a Premium site is never deleted')
  // Reminders: a free site is due one the day after its last function, a Keep site at 83 days (the SQL is the Worker's).
  // The publish check uses the site's own days: a 6-day-old last function is refused on a new site.
  assert.equal((await call('POST', '/api/sites', { slug: `kd-late-${tag}`, look: 'rajwada', content: { ...content, events: [{ ...content.events[0], date: ago(6) }] } })).data.error, 'Your last event was more than 5 days ago, so the site would be deleted tonight. Check the dates and the year.')
  // The Premium nudge steps (contacts.nudged) start at 0.
  assert.equal(sql(`SELECT nudged FROM contacts WHERE slug = '${names.free3}'`)[0].nudged, 0)

  // Paying: the amount is set by the Worker per plan and site: Keep 4900, Premium 14900, Premium on a Keep site 10000.
  // Without Razorpay test keys the Worker answers 503 (nothing to check); with them, Razorpay's own record of the link is read.
  const dev = readFileSync(new URL('.dev.vars', import.meta.url), 'utf8')
  const rz = { id: dev.match(/^RAZORPAY_KEY_ID=(.+)$/m)?.[1]?.trim(), secret: dev.match(/^RAZORPAY_KEY_SECRET=(.+)$/m)?.[1]?.trim() }
  const linkOf = async (n, plan) => {
    const r = await call('POST', `/api/sites/${n}/premium`, plan && { plan }, keys[n])
    if (r.status === 503) return null
    assert.equal(r.status, 200, JSON.stringify(r.data))
    const id = sql(`SELECT paylink FROM sites WHERE slug = '${n}'`)[0].paylink
    assert.ok(rz.id?.startsWith('rzp_test_'), 'only test keys here, never live')
    const l = await fetch(`https://api.razorpay.com/v1/payment_links/${id}`, { headers: { Authorization: `Basic ${Buffer.from(`${rz.id}:${rz.secret}`).toString('base64')}` } }).then((x) => x.json())
    return l
  }
  const keepLink = await linkOf(names.free3, 'keep')
  if (keepLink) {
    assert.equal(keepLink.amount, 4900)
    assert.equal(keepLink.notes.plan, 'keep')
    assert.equal((await linkOf(names.free3, 'premium')).amount, 14900) // a free site pays full Premium
    assert.equal((await linkOf(names.free3)).amount, 14900) // no plan in the request means Premium
    assert.equal((await linkOf(names.keep40, 'premium')).amount, 10000) // a Keep site pays the difference
    assert.equal((await linkOf(names.keep40, 'premium')).notes.up, '1')
    assert.deepEqual((await call('POST', `/api/sites/${names.keep40}/premium`, { plan: 'keep' }, keys[names.keep40])).data, { premium: false, keepDays: 90 }) // already has Keep
  } else console.log('no Razorpay test keys: payment amounts not checked against Razorpay')
  // Nothing paid, so the plan does not move.
  assert.deepEqual((await call('POST', `/api/sites/${names.free3}/premium/check`, undefined, keys[names.free3])).data, { premium: false, keepDays: 5 })
  for (const n of have) await call('DELETE', `/api/sites/${n}`, undefined, keys[n])
}

// Sites left on a design's sample words (migrations/0023_sample_sites.sql): the editor sends the labels, the nightly run warns
// at 5 days and hides at 7 (hidden = 3, "being finished"). The local Worker has no mail key, so a send fails: that counts
// in contacts.mail_fails, and sample_warned is set by hand to stand for a sent one.
if (local) {
  const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'shaaditemplate-sites', '--local', '--json', '--command', q], { cwd: new URL('.', import.meta.url), encoding: 'utf8' }))[0].results
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const tag = slug.slice(-6)
  const mk = async (n, sample) => {
    const r = await call('POST', '/api/sites', { slug: `sm-${n}-${tag}`, look: 'rajwada', content: { ...content, story: [], photos: { gallery: [] }, events: [{ ...content.events[0], photo: undefined }] }, ...(sample && { sample }) }, undefined, anIp())
    assert.equal(r.status, 201, JSON.stringify(r.data))
    return { slug: `sm-${n}-${tag}`, key: r.data.key }
  }
  const sites = { warn: await mk('warn', ['your story', 'event places and notes']), young: await mk('young', ['your story']), hide: await mk('hide', ['your names']), nomail: await mk('nomail', ['your story']), prem: await mk('prem', ['your story']), keep: await mk('keep', ['your story']), clean: await mk('clean'), generic: await mk('generic', ['invitation line', 'things to note']), near: await mk('near', ['your story']), junk: await mk('junk', ['<b>x</b>', 7, 'your story']) }
  const row = (n) => sql(`SELECT s.sample, s.hidden, s.sample_warned AS warned, c.mail_fails AS fails FROM sites s LEFT JOIN contacts c ON c.slug = s.slug WHERE s.slug = '${sites[n].slug}'`)[0]
  // The labels are stored as sent (an old tab sends none: clean is empty), cut down to plain words.
  assert.equal(row('warn').sample, 'your story, event places and notes')
  assert.equal(row('clean').sample, '')
  assert.equal(row('junk').sample, 'bx/b, your story')
  const created = (n, days) => sql(`UPDATE sites SET created = ${Date.now() - days * 864e5} WHERE slug = '${sites[n].slug}' RETURNING slug`)
  created('warn', 6)
  created('young', 3)
  created('hide', 8)
  sql(`UPDATE sites SET sample_warned = ${Date.now() - 3 * 864e5} WHERE slug = '${sites.hide.slug}' RETURNING slug`)
  created('nomail', 8)
  sql(`DELETE FROM contacts WHERE slug = '${sites.nomail.slug}' RETURNING slug`)
  created('prem', 10)
  sql(`UPDATE sites SET premium = 1 WHERE slug = '${sites.prem.slug}' RETURNING slug`)
  created('keep', 10)
  sql(`UPDATE sites SET keep_days = 90 WHERE slug = '${sites.keep.slug}' RETURNING slug`)
  created('clean', 10)
  // finishSite() also mails bare sites 2 to 7 days old and counts a failed send in the same mail_fails: switch it off for these.
  sql(`UPDATE contacts SET finish_sent = 1 WHERE slug LIKE 'sm-%-${tag}' RETURNING slug`)
  created('generic', 8)
  created('near', 8)
  sql(`UPDATE sites SET sample_warned = ${Date.now() - 3 * 864e5}, data = json_set(data, '$.content.events[0].date', '${new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10)}') WHERE slug = '${sites.near.slug}' RETURNING slug`)
  // Connection: close here and in call(): the blocking sql() calls leave a kept-alive socket unread for seconds, the Worker closes it, and the next request on it fails with "other side closed" (ECONNRESET) before reaching the Worker.
  const night = async () => (assert.equal((await fetch(`${API}/cdn-cgi/local/scheduled`, { headers: { Connection: 'close' } })).status, 200), await sleep(2500))
  await night()
  // The warning: chosen at 5+ days (6 here) and tried once; a 3-day-old site is not. (No mail key: the send fails, so it counts.)
  assert.equal(row('warn').fails, 1, 'the 6-day-old site was due its warning')
  assert.equal(row('warn').hidden, 0, 'a site 6 days old is not hidden')
  assert.equal(row('young').fails, 0)
  assert.equal(row('generic').fails, 1, 'generic leftovers still get the one warning')
  sql(`UPDATE sites SET sample_warned = ${Date.now() - 3 * 864e5} WHERE slug = '${sites.generic.slug}' RETURNING slug`)
  // A warned site is not warned again.
  sql(`UPDATE sites SET sample_warned = ${Date.now()} WHERE slug = '${sites.warn.slug}' RETURNING slug`)
  await night()
  assert.equal(row('warn').fails, 1, 'a warned site is not mailed again')
  assert.equal(row('warn').hidden, 0, 'warned today, so still shown')
  // Hiding: 7+ days and warned 2+ days ago, or no address to warn. A guest gets the gentle page (423), the owner still gets in.
  assert.equal(row('hide').hidden, 3)
  assert.equal(row('nomail').hidden, 3, 'no address to warn, so hidden at 7 days')
  const guest = await call('GET', `/api/sites/${sites.hide.slug}`)
  assert.equal(guest.status, 423)
  assert.match(guest.data.error, /still finishing/)
  assert.equal((await call('POST', `/api/sites/${sites.hide.slug}/blessings`, { name: 'Meera', text: 'Much love!' }, undefined, anIp())).status, 423)
  const mine = await call('GET', `/api/sites/${sites.hide.slug}`, undefined, sites.hide.key)
  assert.equal(mine.status, 200)
  assert.equal(mine.data.finishing, true)
  // Left alone: Premium, Keep, a site with nothing left, one not yet 7 days old.
  // Generic leftovers never hide a site, and a personal one with a function 2 days away waits until after it.
  for (const n of ['prem', 'keep', 'clean', 'young', 'generic', 'near']) assert.equal(row(n).hidden, 0, `${n} stays up`)
  for (const n of ['prem', 'keep', 'clean']) assert.equal(row(n).fails, 0, `${n} is not warned`)
  // A save still on sample words keeps it hidden; a save with none left brings it back at once.
  const save = (n, sample, updated) => call('PUT', `/api/sites/${sites[n].slug}`, { look: 'rajwada', content: mine.data.content, updated, sample }, sites[n].key)
  const still = await save('hide', ['your story'], mine.data.updated)
  assert.equal(still.status, 200, JSON.stringify(still.data))
  assert.equal(still.data.finishing, true)
  assert.equal((await call('GET', `/api/sites/${sites.hide.slug}`)).status, 423)
  const done = await save('hide', [], still.data.updated)
  assert.equal(done.status, 200, JSON.stringify(done.data))
  assert.equal(done.data.finishing, false)
  assert.equal((await call('GET', `/api/sites/${sites.hide.slug}`)).status, 200)
  assert.deepEqual({ ...row('hide'), fails: 0 }, { sample: '', hidden: 0, warned: 0, fails: 0 })
  for (const n of Object.keys(sites)) await call('DELETE', `/api/sites/${sites[n].slug}`, undefined, sites[n].key)
}

console.log(`ok: ${slug}`)
