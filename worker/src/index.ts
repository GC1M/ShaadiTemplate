// API for couples' wedding websites: publish and edit a site, its photos, guests' RSVPs and blessings, and
// "report this site". No accounts: publishing returns a secret edit key, and only its SHA-256 is stored.
//
//   POST   /api/sites                    {slug, look, content, key?, contact: {email, ...}, source?, heard?} -> {slug, key, look, content, updated, sent}
//                                        201 new; 200 when the same key made this site already (a publish sent again)
//   GET    /api/sites/:slug              (X-Site-Pass when locked) -> {look, content, updated, premium, keepDays (owner)}; 401 {locked} without
//                                        the password. With the edit key: also {pass, guests}, and never locked.
//   PUT    /api/sites/:slug/extras       (Bearer key, Premium) {pass, guests} -> {pass, guests}
//   POST   /api/sites/:slug/song         (Bearer key, Premium) {src} -> {src}; the couple's own song (an MP3 or M4A data URL)
//   POST   /api/sites/:slug/premium      (Bearer key) {plan, flow?} -> {url}, or with flow 'checkout' {order, key, amount, prefill} for Checkout in the page: a Razorpay payment page for Premium (₹149) or Keep (₹49, plan 'keep'; 503 if not set up)
//   POST   /api/sites/:slug/premium/check (Bearer key)          -> {premium, keepDays}; switches the plan on once Razorpay says it was paid
//   PUT    /api/sites/:slug              (Bearer key) {look, content, updated} -> {look, content, updated}; 409 if saved since
//   POST   /api/sites/:slug/photos       (Bearer key) {src}     -> {src}; one new photo (a data URL) stored, for the next
//                                        PUT to use. The editor sends photos this way, one at a time, so a weak signal
//                                        loses one photo's upload, not all of them (POST and PUT still take data URLs).
//   GET    /api/sites/:slug/guest-photos (Bearer key: all, else approved only) -> {auto, photos: [{id, name, at, approved, src}]}
//   POST   /api/sites/:slug/guest-photos {name, src}            a guest's photo (Premium sites only; held until approved)
//   PUT    /api/sites/:slug/guest-photos (Bearer key) {auto}    show new guest photos right away, or hold them
//   PUT    /api/sites/:slug/guest-photos/:id (Bearer key) {approved}; DELETE the same path removes the photo
//   POST   /api/sites/:slug/key          (Bearer key)           -> {key, tried, sent}; a new edit key, the old one stops working
//   DELETE /api/sites/:slug              (Bearer key)           deletes the site, its photos, RSVPs and blessings
//   GET    /api/sites/:slug/blessings                           -> [{id, name, text, at}]
//   POST   /api/sites/:slug/blessings    {name, text}
//   DELETE /api/sites/:slug/blessings/:id (Bearer key)
//   GET    /api/sites/:slug/rsvps        (Bearer key)           -> [{id, at, name, side, events, party, note}]
//   POST   /api/sites/:slug/rsvps        {name, side, events, party, kids?, food?, note} -> {id, ...}
//   POST   /api/sites/:slug/rsvps        (Bearer key) {name, side, events, party, note}  a reply the couple got by phone
//   DELETE /api/sites/:slug/rsvps/:id    (Bearer key)
//   POST   /api/sites/:slug/report       {reason}
//   GET    /api/sites/:slug/contact      (Bearer key)           -> {email, phone, marketing}
//   PUT    /api/sites/:slug/contact      (Bearer key) {email, phone, marketing} -> {ok, tried, sent}; a new email gets the edit link
//   GET    /api/country                  -> {country}: the visitor's two-letter country from Cloudflare ('' when unknown), for the currency of prices (src/price.ts)
//   POST   /api/cards/pay                {template, kind, code?, credit?, bundle?, flow?} -> {id, url}: a Razorpay link for one paid card download (₹39 static, ₹79 video); flow 'checkout' -> {order, key, amount} for Standard Checkout instead
//   POST   /api/cards/paid               {id, template, kind, sig?} -> {paid, credit?, bundle?}: bundle = the one-time Premium code of a payment that added it; asks Razorpay whether that payment (pay_) or link (plink_) was paid; sig = Checkout's signature
//   POST   /api/sites/:slug/premium/redeem (Bearer key) {code} -> {premium}: a bundle's PR- code switches that site to Premium, once
//   POST   /api/cards/discount           {code, template, kind} -> {off, pay, by?}: what a friend's FR- code or a creator's code (by = their name) takes off, in rupees
//   POST   /api/creators/stats           {token} -> {code, name, off, share, sales, payouts}: a creator's own page (public/creator.html)
//   POST   /api/cards/referral           {id, template, kind} -> {code}: the one "Send a friend 10% off" code of a verified payment
//   POST   /api/cards/unlock             {key} -> {ok}: whether the key is the team's TEAM_UNLOCK (free paid downloads)
//   POST   /api/cards/coupons            {key, n} -> {codes}: n one-time codes for a free paid download (team key only)
//   POST   /api/cards/orders             {key, design, plan, amount, currency, note?} -> {ok}: records a closed made-for-you order; {key, list: true} -> {orders} (team key only)
//   POST   /api/cards/coupon             {code, template, kind} -> {ok}: redeems an unused code for this design
//   POST   /api/cards/contact            {email, phone, marketing, template, draft?} -> {ok, tried, sent}; an email gets the card's draft link
//   POST   /api/unsubscribe              {t} or ?t=                 -> {ok}; no more news emails to that address
//   GET    /api/photo/:slug/:file
//   GET    /api/stats                                           -> {sites} live (not hidden) sites, for the home page
//   GET    /api/reviews                                         -> [{stars, name, text, created}] best first, for the home page
//   POST   /api/reviews                  {stars, name, text}    -> {ok}; shows at once
//   GET    /api/instagram                Meta's webhook check   -> hub.challenge (igWebhook)
//   POST   /api/instagram                Meta comment events    -> DMs the commenter once (igWebhook)
//
// Once a day (the cron in wrangler.toml) couples who gave an email get a note of new replies and, a week before,
// a reminder that their site is going; then sites whose last event was more than their keep_days ago are deleted.

interface Env {
  DB: D1Database
  PHOTOS: R2Bucket
  IP_SALT?: string
  // Email goes out through Brevo, then Resend if Brevo refuses (worker/README.md). Without the key nothing is sent and contacts are only stored.
  BREVO_API_KEY?: string
  RESEND_API_KEY?: string // fallbacks when the one before refuses a send
  MAILJET_API_KEY?: string // "apikey:secretkey"
  MAIL_FROM: string
  SITE_URL: string
  // This Worker's own address, for the one-click unsubscribe header of news emails.
  API_URL: string
  // Seals the email inside unsubscribe links (unsubscribeUrl). Without it the links can't be made or opened.
  UNSUB_SECRET?: string
  // Razorpay API keys, for Premium payment links (payPremium). Without them the editor asks on WhatsApp instead.
  RAZORPAY_KEY_ID?: string
  RAZORPAY_KEY_SECRET?: string
  // Only for local tests against a stand-in server; the real API otherwise.
  RAZORPAY_API?: string
  // The team's key for ?unlock=<key> (teamUnlock). Without it that link does nothing.
  TEAM_UNLOCK?: string
  // Instagram comment-to-DM (igWebhook). Without IG_TOKEN the webhook does nothing.
  IG_TOKEN?: string // the account's token from the Meta app's "API setup with Unified login" page
  IG_APP_SECRET?: string // checks Meta's X-Hub-Signature-256
  IG_VERIFY?: string // any string you also type in Meta's webhook setup
  IG_KEYWORDS?: string // comma list, e.g. "link,price"; empty = reply to every comment
  IG_REPLY?: string // the DM text for any post not listed in IG_POSTS
  IG_POSTS?: string // optional JSON {"<media id>": "DM text for that post"}
  // Unified login tokens (our app) need IG_API=https://graph.facebook.com; the default suits older "Instagram login" tokens.
  IG_API?: string
  IG_FROM?: string // sender id; defaults to the Instagram account the event is for
  IG_GIVEAWAY?: string // a post's shortcode (or media id) whose commenters get a code from ig_gifts (igGift)
}

const MAX_PHOTOS = 16
// Premium sites (sites.premium, migrations/0010_premium.sql): more photos and gallery places. The editor says the same.
const PREMIUM_PHOTOS = 40
const GALLERY = 8
const PREMIUM_GALLERY = 24
const MAX_PHOTO_BYTES = 1_500_000
// Guests' photos on a Premium site: at most this many per site, and this many an hour per network per site (a wedding's
// guests share the venue's Wi-Fi or a carrier address, so the hourly limit is wide; the site's cap bounds R2 use).
const MAX_GUEST_PHOTOS = 300
const GUEST_PHOTOS_HOUR = 60
// The couple's own song (Premium): about 8 minutes of a 128 kbps MP3.
const MAX_SONG_BYTES = 8_000_000
const MAX_BODY = 25_000_000
// One photo sent on its own (addPhoto): MAX_PHOTO_BYTES as base64, plus the JSON around it.
const MAX_PHOTO_BODY = 2_100_000
const HOUR = 36e5
const DAY = 24 * HOUR
// The chai tip's Razorpay Payment Page (src/Editor.tsx has the same link). Empty hides the tip.
const CHAI_URL = 'https://rzp.io/rzp/2831rlG'
// Days a site stays up after its last event, per site (sites.keep_days, migrations/0019_keep_days.sql): FREE_DAYS for a free site,
// KEEP_PAID_DAYS once the Keep plan (₹49) is paid (the column's DEFAULT is FREE_DAYS, so every site has it).
// The editor says the same date (keepUntil in src/site/SiteEditor.tsx).
const FREE_DAYS = 5
const KEEP_PAID_DAYS = 90
// The deletion reminder goes this many days before the site is deleted, except on a FREE_DAYS site, which is reminded the
// day after its last event (7 days before 5 would come before the wedding).
const REMIND_DAYS = 7
const REMIND_SQL = `CASE WHEN s.keep_days > ${FREE_DAYS} THEN s.keep_days - ${REMIND_DAYS} ELSE 0 END`
// How far ahead an event date may be: a year, plus a day so "a year from today" passes in India at any hour and in
// leap years. The editor limits its date boxes to 365 days.
const MAX_AHEAD_DAYS = 366
// Edit-link emails one site may send, so an edit key can't be used to mail strangers.
const MAX_SENT = 5

type Photo = { src: string; small: string; alt: string; pos: string }

class Fail {
  constructor(
    readonly status: number,
    readonly error: string,
  ) {}
}
const fail = (status: number, error: string): never => {
  throw new Fail(status, error)
}
const json = (data: unknown, status = 200) => Response.json(data, { status })

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    // Open CORS: nothing rides on cookies, and editing needs the key in the Authorization header.
    const cors = { 'Access-Control-Allow-Origin': '*' }
    if (req.method === 'OPTIONS')
      return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Site-Pass', 'Access-Control-Max-Age': '86400' } })
    let res: Response
    try {
      res = await route(req, env)
    } catch (e) {
      if (e instanceof Fail) res = json({ error: e.error }, e.status)
      else {
        console.error(e)
        res = json({ error: 'Something went wrong. Please try again.' }, 500)
      }
    }
    res = new Response(res.body, res)
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v)
    return res
  },
  async scheduled(_: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(daily(env))
  },
}

// Each job runs even if another fails, so one bad email never stops the night's deletions.
// The sends of one run must total 50 or fewer (free plan limit): remind 10 + digest 27 + finishSite 5 + rsvpNudge 5 + finishing 3. Change a cap, change this.
async function daily(env: Env) {
  for (const job of [remind, digest, finishSite, rsvpNudge, cardQueue, finishing, expire, expireCards]) await job(env).catch((e) => console.error(`${job.name} failed: ${e}`))
}

// A site's latest event date. Dates are YYYY-MM-DD, so they compare as text.
const LAST = `(SELECT MAX(json_extract(value, '$.date')) FROM json_each(s.data, '$.content.events') WHERE json_extract(value, '$.date') != '')`
// A site is over, or due its reminder, when its last event is before today less some days (SQLite's date('now') is UTC, like toISOString).
const before = (days: string) => `${LAST} < date('now', '-' || (${days}) || ' days')`
const deleteDay = (last: string, keep: number) => {
  const d = new Date(`${last}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + keep)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// Deletes sites whose latest event date is more than their keep_days ago, and sites the owner marked as junk (hidden = 2,
// see worker/junk.sql), with their photos. Premium sites stay after the wedding.
// ponytail: 50 sites a run keeps one run well inside the Worker's limits; any left over go the next day.
async function expire(env: Env) {
  const { results } = await env.DB.prepare(`SELECT slug FROM sites s WHERE s.hidden = 2 OR (s.premium = 0 AND ${before('s.keep_days')}) LIMIT 50`).all<{ slug: string }>()
  for (const { slug } of results) await remove(env, slug)
  if (results.length) console.log(`expired ${results.length} sites`)
}

// Sites still on a design's sample words (sites.sample, sent by the editor; migrations/0023_sample_sites.sql) look bad when
// shared. At SAMPLE_WARN_DAYS after publishing the couple gets one email naming the boxes; at SAMPLE_HIDE_DAYS, and at least
// SAMPLE_GRACE_DAYS after that email, the site is hidden from guests (hidden = 3, a gentle "being finished" page, the edit
// link still works and a save with no sample words left unhides it, see update). A site whose couple can't be mailed
// (no address, or 3 failed nights) is hidden at SAMPLE_HIDE_DAYS without a warning. Premium and Keep sites are never touched.
// ponytail: 3 warnings a run. The nightly sends are remind 10, digest 27, finishSite 5, rsvpNudge 5 and these 3, a total of 50, the
// free plan's limit on outside requests a run; the rest are warned the next night (their hiding waits for the warning).
const SAMPLE_WARN_DAYS = 5
const SAMPLE_HIDE_DAYS = 7
const SAMPLE_GRACE_DAYS = 2
// Only these labels can hide a site: facts that are the couple's own (the demo couple's names, the city and venue, family, places, story, bios, dates), which a real site never keeps from the demo. The other
// labels (invitation line, things to note, compliments, note from the two of you, reply-by date, travel and stay) are generic
// lines real couples happily keep, so they are named in the warning email and the editor banner but never hide a site.
// Wrongly hiding a real wedding from its guests is far worse than leaving a junk site up.
const PERSONAL = ['your names', 'city and venue', 'family names', 'event places and notes', 'your story', 'about the two of you', 'event dates']
const personal = `(${PERSONAL.map((l) => `(', ' || s.sample || ',') LIKE '%, ${l},%'`).join(' OR ')})`
// Never hidden while a function is today or in the next 3 days: guests are using the site then (dates are YYYY-MM-DD text).
const NEAR_DAYS = 3
const nearEvent = `EXISTS (SELECT 1 FROM json_each(s.data, '$.content.events') WHERE json_extract(value, '$.date') BETWEEN date('now') AND date('now', '+${NEAR_DAYS} days'))`
const FREE_SQL =`s.hidden = 0 AND s.premium = 0 AND s.keep_days <= ${FREE_DAYS} AND s.sample != ''`
const mailable = `EXISTS (SELECT 1 FROM contacts c WHERE c.slug = s.slug AND c.email != '' AND c.mail_fails < 3)`
async function finishing(env: Env) {
  const now = Date.now()
  const { results } = await env.DB.prepare(
    `SELECT s.slug, s.sample, c.email FROM sites s JOIN contacts c ON c.slug = s.slug WHERE ${FREE_SQL} AND s.sample_warned = 0 AND s.created < ? AND c.email != '' AND c.mail_fails < 3 ORDER BY s.created LIMIT 3`,
  ).bind(now - SAMPLE_WARN_DAYS * DAY).all<{ slug: string; sample: string; email: string }>()
  for (const r of results) {
    const text = `Your wedding website ${env.SITE_URL}/w/${r.slug} still has the design's sample words in: ${r.sample}.\n\nGuests would read them as yours. Please replace them with your own. If they are still there in ${SAMPLE_GRACE_DAYS} days, we will hide your website from guests until you do, so it never looks unfinished when you share it. Nothing is deleted, and your edit link keeps working.\n\nOpen your secret edit link (it is in the first email we sent you), change those boxes and press Save changes. It goes back up the moment they are done.`
    if (await mail(env, r.email, 'Your wedding website still has sample words', text)) await env.DB.prepare('UPDATE sites SET sample_warned = ? WHERE slug = ?').bind(now, r.slug).run()
    else await env.DB.prepare('UPDATE contacts SET mail_fails = mail_fails + 1 WHERE slug = ?').bind(r.slug).run()
  }
  const r = await env.DB.prepare(
    `UPDATE sites AS s SET hidden = 3 WHERE ${FREE_SQL} AND ${personal} AND NOT ${nearEvent} AND s.created < ? AND ((s.sample_warned > 0 AND s.sample_warned < ?) OR NOT ${mailable})`,
  ).bind(now - SAMPLE_HIDE_DAYS * DAY, now - SAMPLE_GRACE_DAYS * DAY).run()
  if (r.meta.changes) console.log(`hid ${r.meta.changes} unfinished sites`)
}

// Records a nightly email's outcome: a sent one runs `done` and clears the failures, a failed one counts (mail_fails
// in migrations/0006_mail_fails.sql), so an address that keeps failing is skipped after 3 nights instead of starving
// the couples behind it.
async function nightly(env: Env, slug: string, sent: boolean, done: string, ...args: unknown[]) {
  if (sent) await env.DB.prepare(`UPDATE contacts SET ${done}, mail_fails = 0 WHERE slug = ?`).bind(...args, slug).run()
  else await env.DB.prepare('UPDATE contacts SET mail_fails = mail_fails + 1 WHERE slug = ?').bind(slug).run()
}

// Emails couples whose site is going, once, and offers them the way to keep it: a free site the day after its last
// function, a Keep site REMIND_DAYS before it goes. Paying Keep puts `reminded` back to 0 (setPlan), so
// a Keep site is reminded again before its 90 days end. The email can't carry the edit link (only its hash is stored), so
// it points at the first email.
// ponytail: 10 reminders and 27 reply notes a run (the nightly total is 50, see daily()); the rest go the next
// day, those waiting longest first.
async function remind(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT c.slug, c.email, s.keep_days AS keep, ${LAST} AS last FROM contacts c JOIN sites s ON s.slug = c.slug WHERE c.email != '' AND c.reminded = 0 AND c.mail_fails < 3 AND s.hidden = 0 AND s.premium = 0 AND ${before(REMIND_SQL)} ORDER BY c.notified LIMIT 10`,
  ).all<{ slug: string; email: string; keep: number; last: string }>()
  for (const r of results) {
    const day = deleteDay(r.last, r.keep)
    const offer =
      r.keep >= KEEP_PAID_DAYS
        ? `Keep it forever with Premium for ₹149 ($9 outside India), pay just ₹100 more as you already have Keep.`
        : `Keep it 90 days after your last function for ₹49 ($4 outside India), or forever with Premium for ₹149 ($9), which also removes the ShaadiTemplate footer and gives each guest their own link.`
    const text = `Your wedding website ${env.SITE_URL}/w/${r.slug} and its photos, guest replies and blessings go on ${day}.\n\n${offer} Open your secret edit link (it is in the first email we sent you) and scroll to Premium.\n\nOr keep your guest list: in the same place, press "Download replies".\n\nThank you for celebrating with ShaadiTemplate. Congratulations again!`
    await nightly(env, r.slug, await mail(env, r.email, 'Your wedding website goes soon. Keep it?', text), 'reminded = 1')
  }
}

// A site's first function date (YYYY-MM-DD), for rsvpNudge.
const FIRST = `(SELECT MIN(json_extract(value, '$.date')) FROM json_each(s.data, '$.content.events') WHERE json_extract(value, '$.date') != '')`

// "Finish your site", once, 2 days after publishing, to a site still bare: no photo anywhere in it (the editor starts a
// site without the demo's photos, and a photo is the only thing stored with a "src" key). Only sites published in the
// last 7 days, so the first run after deploy does not write to every older bare site. Wording left as the sample is not
// checked: the editor's leftovers() needs every design's demo text.
// ponytail: 5 a run, with 5 nudges, on top of remind()'s 10 and digest()'s 27, stay under the free plan's 50 outside
// requests; the rest go the next day, the oldest first. No unsubscribe link, as with remind() and digest(): service
// emails about their own site.
async function finishSite(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT c.slug, c.email, s.data FROM contacts c JOIN sites s ON s.slug = c.slug WHERE c.email != '' AND c.finish_sent = 0 AND c.mail_fails < 3 AND s.hidden = 0 AND s.created < ? AND s.created > ? AND instr(s.data, '"src"') = 0 ORDER BY s.created LIMIT 5`,
  )
    .bind(Date.now() - 2 * DAY, Date.now() - 7 * DAY)
    .all<{ slug: string; email: string; data: string }>()
  for (const r of results) {
    const c = JSON.parse(r.data).content
    const todo = [
      'Add photos: a cover photo and a few for your gallery. Guests open a site with photos far more often.',
      c.events?.some((e: { where?: string }) => !e.where?.trim()) && 'Add the venue for each function, so guests get directions.',
      !c.story?.some((x: { body?: string }) => x.body?.trim()) && 'Write your story in a few lines.',
    ].filter(Boolean)
    const text = `Your wedding website ${env.SITE_URL}/w/${r.slug} is published, but it has no photos yet.\n\nA few minutes will finish it:\n\n${todo.map((t) => `- ${t}`).join('\n')}\n\nOpen your secret edit link (it is in the first email we sent you, "Your wedding website edit link") and press Publish when you are done.`
    await nightly(env, r.slug, await mail(env, r.email, 'Finish your wedding website', text), 'finish_sent = 1')
  }
}

// "Remind guests who haven't replied", once, when the first function is 14 days away or less and not yet past. A site
// published inside those 14 days gets none, and neither does a hidden one.
// ponytail: 5 a run (see finishSite). The date is read when it runs: a couple who moves the first function later is
// mailed at the new date, one who moves it nearer gets the email late.
async function rsvpNudge(env: Env) {
  const today = new Date().toISOString().slice(0, 10)
  const { results } = await env.DB.prepare(
    `SELECT c.slug, c.email, s.premium, ${FIRST} AS first FROM contacts c JOIN sites s ON s.slug = c.slug WHERE c.email != '' AND c.nudge_sent = 0 AND c.mail_fails < 3 AND s.hidden = 0 AND ${FIRST} >= ? AND ${FIRST} <= date(?, '+14 days') AND date(s.created / 1000, 'unixepoch') <= date(${FIRST}, '-14 days') ORDER BY ${FIRST} LIMIT 5`,
  )
    .bind(today, today)
    .all<{ slug: string; email: string; premium: number; first: string }>()
  for (const r of results) {
    const day = new Date(`${r.first}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' })
    const left = Math.round((Date.parse(`${r.first}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY)
    const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`
    const edit = 'Open your secret edit link (it is in the first email we sent you, "Your wedding website edit link").'
    const how = r.premium
      ? `${edit} Under "Guest replies", "Not replied yet" lists the guests on your guest list who have not answered, and in "A link for each guest" each name has a "Send on WhatsApp" button that sends them their own link.`
      : `${edit} "Guest replies" shows how many have answered. Press "Send on WhatsApp" to send your site link again to family and friends, and ask them to reply.\n\nPremium also has a "Not replied yet" list that shows exactly who has not answered, and gives each guest their own link. It is in your edit link.`
    const text = `Your first function is on ${day}, ${when}. Now is a good time to remind the guests who have not replied.\n\n${how}\n\nYour website: ${env.SITE_URL}/w/${r.slug}`
    await nightly(env, r.slug, await mail(env, r.email, 'Remind guests who have not replied', text), 'nudge_sent = 1')
  }
}

// Emails couples a note of guests' replies and blessings since the last note. Runs once a day.
async function digest(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM (SELECT c.slug, c.email, c.notified, s.premium, c.nudged, (SELECT COUNT(*) FROM rsvps r WHERE r.slug = c.slug) AS rall, (SELECT COUNT(*) FROM rsvps r WHERE r.slug = c.slug AND r.at > c.notified) AS r, (SELECT COUNT(*) FROM blessings b WHERE b.slug = c.slug AND b.at > c.notified) AS b FROM contacts c JOIN sites s ON s.slug = c.slug WHERE c.email != '' AND c.mail_fails < 3 AND s.hidden = 0) WHERE r > 0 OR b > 0 ORDER BY notified LIMIT 27`,
  ).all<{ slug: string; email: string; r: number; b: number; rall: number; premium: number; nudged: number }>()
  const now = Date.now()
  for (const n of results) {
    const what = [n.r && plural(n.r, 'new reply', 'new replies'), n.b && plural(n.b, 'new blessing', 'new blessings')].filter(Boolean).join(' and ')
    // To a free site, once at each step (contacts.nudged): the first note that carries replies, then at 20 replies and at 50.
    // The site is working, so this is when Premium is worth asking for.
    const step = n.rall >= 50 ? 3 : n.rall >= 20 ? 2 : n.r > 0 && n.r === n.rall ? 1 : 0
    const nudge = !n.premium && step > n.nudged ? `\n\nYour guests are replying. For a one-time ₹149 (₹100 more if you have Keep; $9 outside India), Premium removes the ShaadiTemplate footer, gives each guest their own link, adds a password and keeps your site forever. Keep, ₹49, only holds it 90 days after your last function. Both are in your edit link.` : ''
    const text = `Your wedding website has ${what} since our last note.\n\nOpen your secret edit link (it is in the first email we sent you) to see who is coming and download the list.${nudge}\n\nYour website: ${env.SITE_URL}/w/${n.slug}`
    await nightly(env, n.slug, await mail(env, n.email, `${what[0].toUpperCase()}${what.slice(1)} on your wedding website`, text), 'notified = ?, nudged = ?', now, nudge ? step : n.nudged)
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// Sends an email: plain text, plus an HTML version when given. Returns false (and logs why) if it was not sent.
// news: a news email (new designs, offers), sent only to marketing = 1 contacts. It gets the one-click unsubscribe
// headers mail apps show as "Unsubscribe"; its text must also carry the link: `await unsubscribeUrl(env, to)`.
async function mail(env: Env, to: string, subject: string, text: string, html?: string, news = false) {
  if (!env.BREVO_API_KEY && !env.RESEND_API_KEY && !env.MAILJET_API_KEY) {
    console.log(`mail not sent (no BREVO_API_KEY, RESEND_API_KEY or MAILJET_API_KEY): ${subject}`)
    return false
  }
  const headers = news && { 'List-Unsubscribe': `<${env.API_URL}/api/unsubscribe?t=${await unsubToken(env, to)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  const from = /^(.*?)\s*<(.+)>$/.exec(env.MAIL_FROM)
  // Brevo first (300 a day free), then Resend (100), then Mailjet (200) each time the one before refuses or is down. A key
  // that is not set is skipped.
  // ponytail: a reply lost after a provider accepted the mail sends a second copy through the next; harmless for our emails.
  const providers: [string, string | undefined, string, Record<string, string>, object][] = [
    ['brevo', env.BREVO_API_KEY, 'https://api.brevo.com/v3/smtp/email', { 'api-key': env.BREVO_API_KEY ?? '' }, {
      sender: from ? { name: from[1], email: from[2] } : { email: env.MAIL_FROM },
      to: [{ email: to }],
      subject,
      textContent: text,
      ...(html && { htmlContent: html }),
      ...(headers && { headers }),
    }],
    ['resend', env.RESEND_API_KEY, 'https://api.resend.com/emails', { Authorization: `Bearer ${env.RESEND_API_KEY}` }, {
      from: env.MAIL_FROM,
      to: [to],
      subject,
      text,
      ...(html && { html }),
      ...(headers && { headers }),
    }],
    ['mailjet', env.MAILJET_API_KEY, 'https://api.mailjet.com/v3.1/send', { Authorization: `Basic ${btoa(env.MAILJET_API_KEY ?? '')}` }, {
      Messages: [{
        From: from ? { Name: from[1], Email: from[2] } : { Email: env.MAIL_FROM },
        To: [{ Email: to }],
        Subject: subject,
        TextPart: text,
        ...(html && { HTMLPart: html }),
        ...(headers && { Headers: headers }),
      }],
    }],
  ]
  for (const [name, key, url, auth, body] of providers) {
    if (!key) continue
    try {
      const res = await fetch(url, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) return true
      console.error(`mail failed (${name}) ${res.status}: ${await res.text()}`)
    } catch (e) {
      console.error(`mail failed (${name}): ${e}`)
    }
  }
  return false
}

// Deletes a site, its photos, RSVPs, blessings and contact (kept only if they asked for news of new designs).
// Photos go first: if that fails the rows stay, and the next run tries again instead of leaving photos behind.
// A kept contact moves off the slug (slug#<time>), so a new site at the same address never mails it.
async function remove(env: Env, slug: string) {
  const listed = await env.PHOTOS.list({ prefix: `${slug}/` })
  if (listed.objects.length) await env.PHOTOS.delete(listed.objects.map((o) => o.key))
  await env.DB.batch([
    ...['sites', 'blessings', 'rsvps', 'guest_photos'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE slug = ?`).bind(slug)),
    env.DB.prepare('DELETE FROM contacts WHERE slug = ? AND marketing = 0').bind(slug),
    env.DB.prepare("UPDATE contacts SET slug = slug || '#' || ? WHERE slug = ?").bind(String(Date.now()), slug),
  ])
}

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url)
  const [api, kind, slug, sub, id] = url.pathname.split('/').filter(Boolean)
  const m = req.method
  if (api !== 'api') fail(404, 'Not found.')
  if (kind === 'photo' && m === 'GET' && slug && sub) return photo(req, env, slug, sub)
  // The visitor's country, for prices when their time zone says otherwise (src/price.ts). Never cached: it differs per visitor.
  if (kind === 'country' && m === 'GET' && !slug) return Response.json({ country: countryOf(req) }, { headers: { 'Cache-Control': 'no-store' } })
  if (kind === 'stats' && m === 'GET' && !slug) return json({ sites: await count(env, 'SELECT COUNT(*) AS n FROM sites WHERE hidden = 0') })
  if (kind === 'reviews' && !slug && m === 'GET') return reviews(env)
  if (kind === 'reviews' && !slug && m === 'POST') return review(req, env)
  if (kind === 'cards' && slug === 'contact' && !sub && m === 'POST') return cardContact(req, env)
  if (kind === 'cards' && slug === 'pay' && !sub && m === 'POST') return payCard(req, env)
  if (kind === 'cards' && slug === 'paid' && !sub && m === 'POST') return checkCard(req, env)
  if (kind === 'sets' && slug === 'open' && !sub && m === 'POST') return openSet(req, env)
  if (kind === 'cards' && slug === 'discount' && !sub && m === 'POST') return cardDiscount(req, env)
  if (kind === 'cards' && slug === 'referral' && !sub && m === 'POST') return referral(req, env)
  if (kind === 'cards' && slug === 'coupons' && !sub && m === 'POST') return makeCoupons(req, env)
  if (kind === 'cards' && slug === 'orders' && !sub && m === 'POST') return mfyOrders(req, env)
  if (kind === 'cards' && slug === 'coupon' && !sub && m === 'POST') return cardCoupon(req, env)
  if (kind === 'creators' && slug === 'stats' && !sub && m === 'POST') return creatorStats(req, env)
  if (kind === 'cards' && slug === 'unlock' && !sub && m === 'POST') return teamUnlock(req, env)
  if (kind === 'instagram' && !slug) return igWebhook(req, env, url)
  if (kind === 'unsubscribe' && !slug && m === 'POST') return unsubscribe(req, env, url)
  if (kind !== 'sites') fail(404, 'Not found.')
  if (!slug && m === 'POST') return create(req, env, url.origin)
  if (!slug) fail(404, 'Not found.')
  if (!sub && m === 'GET') {
    const s = await site(env, slug, true)
    const mine = await isOwner(req, s)
    if ((s.hidden === 3 || themeDue(s)) && !mine) fail(423, FINISHING)
    if (!mine) letIn(req, s)
    return json({ ...JSON.parse(s.data), updated: s.updated, premium: !!s.premium, ...(mine && { pass: s.pass, guests: JSON.parse(s.guests), keepDays: s.keep_days, finishing: s.hidden === 3, due: themeDue(s) }) })
  }
  if (sub === 'extras' && m === 'PUT') return extras(req, env, slug)
  if (sub === 'song' && m === 'POST') return addSong(req, env, slug, url.origin)
  if (sub === 'premium' && m === 'POST' && !id) return payPremium(req, env, slug)
  if (sub === 'premium' && m === 'POST' && id === 'check') return checkPremium(req, env, slug)
  if (sub === 'premium' && m === 'POST' && id === 'redeem') return redeemPremium(req, env, slug)
  if (!sub && m === 'PUT') return update(req, env, slug, url.origin)
  if (!sub && m === 'DELETE') {
    await owner(req, env, slug)
    await remove(env, slug)
    return json({ ok: true })
  }
  if (sub === 'blessings' && m === 'GET') {
    const s = await site(env, slug)
    if (!(await isOwner(req, s))) letIn(req, s)
    const { results } = await env.DB.prepare('SELECT id, name, text, at FROM blessings WHERE slug = ? ORDER BY at DESC LIMIT 300').bind(slug).all()
    return json(results)
  }
  if (sub === 'blessings' && m === 'POST') return bless(req, env, slug)
  if (sub === 'blessings' && m === 'DELETE' && id) {
    await owner(req, env, slug)
    await env.DB.prepare('DELETE FROM blessings WHERE slug = ? AND id = ?').bind(slug, Number(id)).run()
    return json({ ok: true })
  }
  if (sub === 'rsvps' && m === 'GET') {
    await owner(req, env, slug)
    const { results } = await env.DB.prepare('SELECT id, at, data FROM rsvps WHERE slug = ? ORDER BY at DESC LIMIT 2000').bind(slug).all<{ id: number; at: number; data: string }>()
    return json(results.map((r) => ({ id: r.id, at: r.at, ...JSON.parse(r.data) })))
  }
  if (sub === 'rsvps' && m === 'POST') return rsvp(req, env, slug)
  if (sub === 'rsvps' && m === 'DELETE' && id) {
    await owner(req, env, slug)
    await env.DB.prepare('DELETE FROM rsvps WHERE slug = ? AND id = ?').bind(slug, Number(id)).run()
    return json({ ok: true })
  }
  if (sub === 'report' && m === 'POST') return report(req, env, slug)
  if (sub === 'contact' && m === 'GET') {
    await owner(req, env, slug)
    const c = await env.DB.prepare('SELECT email, phone, marketing FROM contacts WHERE slug = ?').bind(slug).first<{ email: string; phone: string; marketing: number }>()
    return json({ email: c?.email ?? '', phone: c?.phone ?? '', marketing: !!c?.marketing })
  }
  if (sub === 'contact' && m === 'PUT') return contact(req, env, slug)
  if (sub === 'key' && m === 'POST') return rekey(req, env, slug)
  if (sub === 'guest-photos') return guestPhotos(req, env, slug, id, url.origin)
  if (sub === 'photos' && m === 'POST') return addPhoto(req, env, slug, url.origin)
  return fail(404, 'Not found.')
}

/* ---------- helpers ---------- */

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
// An edit key: 24 random bytes as hex. The editor makes new sites' keys the same way (src/site/SiteEditor.tsx).
const makeKey = () => hex(crypto.getRandomValues(new Uint8Array(24)).buffer as ArrayBuffer)
const KEY = /^[a-f0-9]{48}$/
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
// The visitor's country as Cloudflare sees it (two letters, '' when unknown), for prices and shop links in emails.
const countryOf = (req: Request) => (req.headers.get('CF-IPCountry') ?? '').toUpperCase()

// The network an address belongs to, for rate limits. IPv6 counts by its first 64 bits: one home connection gets a
// whole /64 (2^64 addresses), so the full address would give every try a fresh limit. "::" is expanded first, so
// 2001:db8::1 and 2001:db8:0:0:5:: are one network. IPv4 (and IPv4 written inside IPv6) is kept whole.
const networkOf = (ip: string) => {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.split('::').map((p) => (p ? p.split(':') : []))
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head
  return groups
    .slice(0, 4)
    .map((g) => parseInt(g, 16).toString(16))
    .join(':')
}
const ipOf = (req: Request, env: Env) => sha256(`${env.IP_SALT ?? ''}:${networkOf(req.headers.get('CF-Connecting-IP') ?? 'local')}`)

// Unsubscribe links carry the email sealed with AES-GCM under UNSUB_SECRET: the address can't be read from the link,
// and a link can't be made or altered for anyone else's (the tag check fails).
async function unsubKey(env: Env) {
  if (!env.UNSUB_SECRET) fail(503, 'Unsubscribing is not working right now. Email hello@shaaditemplate.com and we will remove you.')
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.UNSUB_SECRET))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function unsubToken(env: Env, email: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await unsubKey(env), new TextEncoder().encode(email.trim().toLowerCase()))
  return b64url(new Uint8Array([...iv, ...new Uint8Array(sealed)]))
}
// The link to put in every news email (public/unsubscribe.html). The token rides in the fragment, so it never reaches
// GitHub Pages or analytics.
const unsubscribeUrl = async (env: Env, email: string) => `${env.SITE_URL}/unsubscribe.html#t=${await unsubToken(env, email)}`

// Stops news emails to the address in the token: marketing = 0 in both tables, a row in unsubscribes, and a contact kept only for news (its
// site is gone, slug#<time>, see remove()) is deleted. The token comes as ?t= from mail apps' one-click unsubscribe
// (RFC 8058, a form POST) or as {t} from the page. A GET does nothing, so link scanners can't unsubscribe anyone.
async function unsubscribe(req: Request, env: Env, url: URL) {
  const t = url.searchParams.get('t') ?? (await body(req))?.t
  const bad = () => fail(400, 'This unsubscribe link is not complete. Open it again from the email, or email hello@shaaditemplate.com.')
  if (typeof t !== 'string' || t.length > 1000 || !/^[A-Za-z0-9_-]{40,}$/.test(t)) bad()
  const key = await unsubKey(env)
  let email = ''
  try {
    const bytes = Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    email = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)))
  } catch {
    bad()
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM contacts WHERE email = ? AND instr(slug, '#') > 0").bind(email),
    env.DB.prepare('UPDATE contacts SET marketing = 0 WHERE email = ?').bind(email),
    env.DB.prepare('UPDATE card_contacts SET marketing = 0 WHERE email = ?').bind(email),
    env.DB.prepare('INSERT OR REPLACE INTO unsubscribes (email, at) VALUES (?, ?)').bind(email, Date.now()),
  ])
  return json({ ok: true })
}

// Reads a stream to the end, or stops and returns null as soon as it passes max bytes, so a big upload or a small
// deflated bomb never sits whole in the Worker's 128 MB.
async function readUpTo(stream: ReadableStream<Uint8Array>, max: number) {
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new Uint8Array(await new Blob(parts).arrayBuffer())
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    parts.push(value)
  }
}

// The request's JSON, at most max bytes. The bytes are counted as they arrive: a client can leave Content-Length out
// (a chunked upload), so the header alone proves nothing. Only publishing and editing (photos) get MAX_BODY.
async function body(req: Request, max = 10_000): Promise<any> {
  const tooBig = () => fail(413, max === MAX_BODY ? 'That is too much to send at once. Use smaller photos.' : 'That is too much to send at once.')
  if (Number(req.headers.get('Content-Length') ?? 0) > max) tooBig()
  const bytes = req.body ? await readUpTo(req.body, max) : new Uint8Array()
  if (!bytes) return tooBig()
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return fail(400, 'Could not read the request.')
  }
}

async function count(env: Env, sql: string, ...args: unknown[]) {
  const row = await env.DB.prepare(sql).bind(...args).first<{ n: number }>()
  return row?.n ?? 0
}

type Site = { data: string; key_hash: string; hidden: number; created: number; updated: number; premium: number; design_paid: number; pass: string; guests: string; paylink: string; keep_days: number; guest_auto: number }
const FINISHING = 'The couple are still finishing this wedding website. Please check back soon.'
// Paid website designs (PAID_SITES in src/price.ts, keep both in step): publishing and editing are free, but guests see
// FINISHING until the couple pays THEME_PAISE, which also switches Premium on (the theme's price includes it). A site
// made before PAID_SITES_FROM keeps its design free.
// ponytail: grandfathered by when the site was made, so a site made before then could switch to a paid design free; those
// sites are all gone a few days after their weddings, so this closes itself.
const PAID_SITES = ['aangan', 'mahal', 'rajwada', 'shehar-sketch', 'peeli-gaadi', 'udaan-goa', 'baraat-drive', 'telugu-muhurtham', 'nikah-noor', 'mandap-vivah', 'goan-chapel', 'anand-karaj', 'shubho-biye', 'lagna-marathi', 'padharo-rajwada', 'sagai-ring', 'jodi-quiz']
const THEME_PAISE = 19900 // the design with Premium (a set, or paying for both at once)
const DESIGN_PAISE = 4900 // the design alone: guests can open the site, no Premium (design_paid). Keep equal to DESIGN_PRICE in src/price.ts
const PAID_SITES_FROM = Date.parse('2026-12-19T00:00:00+05:30')
const themed = (look: unknown, created: number) => PAID_SITES.includes(String(look)) && created >= PAID_SITES_FROM
// Whether this site's paid design still waits for payment (guests can't open it yet).
const themeDue = (s: Site) => !s.premium && !s.design_paid && themed(JSON.parse(s.data).look, s.created)
// editing: the owner's routes, which a site being finished (hidden = 3) still answers.
async function site(env: Env, slug: string, editing = false) {
  const s = await env.DB.prepare('SELECT data, key_hash, hidden, created, updated, premium, design_paid, pass, guests, paylink, keep_days, guest_auto FROM sites WHERE slug = ?').bind(slug).first<Site>()
  if (!s) fail(404, 'There is no wedding website at this address.')
  if (s!.hidden === 3 ? !editing : s!.hidden) fail(s!.hidden === 3 ? 423 : 410, s!.hidden === 3 ? FINISHING : 'This wedding website has been taken down.')
  return s!
}

const isOwner = async (req: Request, s: Site) => {
  const key = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  return !!key && (await sha256(key)) === s.key_hash
}

async function owner(req: Request, env: Env, slug: string) {
  const s = await site(env, slug, true)
  if (!(await isOwner(req, s))) fail(403, 'This edit link is not right. Open the full link from your email.')
  return s
}

// A site with a guest password (Premium) opens only with it, sent as X-Site-Pass. Its words, blessings and the
// guest forms are behind it.
// ponytail: no limit on wrong tries, so a short password can be guessed by brute force; the editor asks for 4+
// characters. Photo and song links stay open (each has a random 16-character name nobody can guess).
function letIn(req: Request, s: Site) {
  if (s.pass && req.headers.get('X-Site-Pass') !== s.pass) fail(401, 'This wedding website has a password. Ask the family for it.')
}

const premiumOnly = (s: Site) => !s.premium && fail(402, 'This is part of Premium. Get Premium from your editor to use it.')

// The guest password and guest list (Premium).
async function extras(req: Request, env: Env, slug: string) {
  const s = await owner(req, env, slug)
  premiumOnly(s)
  const b = await body(req, 50_000)
  const pass = str(b?.pass, 40)
  if (pass && pass.length < 4) fail(400, 'Use at least 4 letters or numbers for the password.')
  const guests = arr(b?.guests, 300, (g) => ({ name: str(g?.name, 40).replace(/\s+/g, ' '), skip: arr(g?.skip, 8, (x) => str(x, 60)) })).filter((g) => g.name)
  await env.DB.prepare('UPDATE sites SET pass = ?, guests = ? WHERE slug = ?').bind(pass, JSON.stringify(guests), slug).run()
  return json({ pass, guests })
}

// Premium payment: a Razorpay Payment Link for this site (Premium ₹149, or the Keep plan ₹49 that holds a free site 90
// days after its last function; UPI, cards and netbanking on Razorpay's own page), which sends the couple back to their
// editor; the editor then asks checkPremium, which asks Razorpay and switches the plan on. A Keep site that goes on to
// Premium pays the difference. The amount is set here, never by the browser. Rupees only: dollar prices ($9 Premium, $4
// Keep, $5 upgrade) go through WhatsApp until Razorpay takes international payments.
const PREMIUM_PAISE = 14900
const KEEP_PAISE = 4900
const OLD_PREMIUM_PAISE = 4900 // a Premium link opened before ₹149 (no plan in its notes) is still honored if paid just after
const rzp = (env: Env, path: string, init: RequestInit = {}) =>
  fetch(`${env.RAZORPAY_API ?? 'https://api.razorpay.com'}/v1/${path}`, {
    ...init,
    headers: { Authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}`, 'Content-Type': 'application/json' },
  })

type Plan = 'keep' | 'premium' | 'design'
type RzpLink = { status: string; amount_paid: number; currency: string; short_url?: string; notes?: { slug?: string; plan?: string; up?: string; theme?: string } }
type RzpLinkNotes = NonNullable<RzpLink['notes']>
// What a plan costs this site (paise): Premium (or a paid design's price, theme, which includes Premium) less what a Keep site already paid.
const planDue = (plan: Plan, keepDays: number, theme = false) => (plan === 'design' ? DESIGN_PAISE : plan === 'keep' ? KEEP_PAISE : (theme ? THEME_PAISE : PREMIUM_PAISE) - (keepDays === KEEP_PAID_DAYS ? KEEP_PAISE : 0))
// The plan a link was paid for, in full, in rupees, for this site; null if not. The link's notes are ours alone (set when it was made).
const paidFor = (l: RzpLink, slug: string): Plan | null => {
  if (l.status !== 'paid' || l.currency !== 'INR' || l.notes?.slug !== slug) return null
  const plan = l.notes.plan
  const due = plan === 'keep' ? KEEP_PAISE : plan === 'design' ? DESIGN_PAISE : plan === 'premium' ? planDue('premium', l.notes.up === '1' ? KEEP_PAID_DAYS : 0, l.notes.theme === '1') : OLD_PREMIUM_PAISE
  return l.amount_paid >= due ? (plan === 'keep' ? 'keep' : plan === 'design' ? 'design' : 'premium') : null
}
// Switches a paid plan on. Keep holds the site 90 days from its last function and asks for the deletion reminder again
// (remind() sends it before those 90 days end).
async function setPlan(env: Env, slug: string, plan: Plan) {
  // A site being finished (hidden = 3) comes back once it is Premium or Keep, which the nightly check leaves alone.
  if (plan === 'design') return void (await env.DB.prepare('UPDATE sites SET design_paid = 1, hidden = CASE WHEN hidden = 3 THEN 0 ELSE hidden END WHERE slug = ?').bind(slug).run())
  if (plan === 'premium') return void (await env.DB.prepare('UPDATE sites SET premium = 1, hidden = CASE WHEN hidden = 3 THEN 0 ELSE hidden END WHERE slug = ?').bind(slug).run())
  await env.DB.prepare('UPDATE sites SET hidden = 0 WHERE slug = ? AND hidden = 3').bind(slug).run()
  const r = await env.DB.prepare('UPDATE sites SET keep_days = ? WHERE slug = ? AND keep_days < ?').bind(KEEP_PAID_DAYS, slug, KEEP_PAID_DAYS).run()
  if (r.meta.changes) await env.DB.prepare('UPDATE contacts SET reminded = 0 WHERE slug = ?').bind(slug).run()
}
// Whether this plan is already switched on for the site (Premium covers every plan).
const hasPlan = (s: Site, plan: Plan) => !!s.premium || (plan === 'keep' ? s.keep_days >= KEEP_PAID_DAYS : plan === 'design' && !!s.design_paid)
const planState = async (env: Env, slug: string) => {
  const s = await site(env, slug)
  return { premium: !!s.premium, keepDays: s.keep_days, design: !!s.design_paid }
}

async function payPremium(req: Request, env: Env, slug: string) {
  const s = await owner(req, env, slug)
  const b = await body(req).catch(() => null)
  const plan: Plan = b?.plan === 'keep' ? 'keep' : b?.plan === 'design' ? 'design' : 'premium'
  const checkout = b?.flow === 'checkout' // Standard Checkout in the editor's page; else a Payment Link (the fallback)
  if (plan === 'design' && !themed(JSON.parse(s.data).look, s.created)) fail(400, 'This design is free.')
  if (s.premium || (plan === 'keep' && s.keep_days >= KEEP_PAID_DAYS) || (plan === 'design' && s.design_paid)) return json(await planState(env, slug))
  const theme = plan === 'premium' && !s.design_paid && themed(JSON.parse(s.data).look, s.created)
  const notes: RzpLinkNotes = { slug, plan, ...(plan === 'premium' && s.keep_days === KEEP_PAID_DAYS && { up: '1' }), ...(theme && { theme: '1' }) }
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) fail(503, 'Payments by card and UPI are not set up yet.')
  // A link made earlier (a payment started, then Pay pressed again, or a second tab): if it was paid, Premium goes on;
  // if it is still open, the couple gets it back, so a payment finishing on it is never lost to a newer link.
  // An order opened before (Checkout closed mid-UPI, or Pay tapped again): paid switches the plan on, still open for the
  // same plan and price is opened again.
  // A paid one already switched on (Keep, or the design alone, then Premium tapped) is left behind, so the upgrade gets
  // its own payment.
  if (/^order_[A-Za-z0-9]+$/.test(s.paylink)) {
    const o = await orderFor(env, s.paylink, slug)
    if (o?.paid && !hasPlan(s, o.paid)) {
      await setPlan(env, slug, o.paid)
      return json({ ...(await planState(env, slug)), id: s.paylink })
    }
    if (checkout && o?.open && o.notes.plan === plan && o.notes.up === notes.up && o.notes.theme === notes.theme) return json({ order: s.paylink, key: env.RAZORPAY_KEY_ID, amount: o.amount, prefill: await sitePrefill(env, slug) })
  }
  if (/^plink_[A-Za-z0-9]+$/.test(s.paylink)) {
    const old = await rzp(env, `payment_links/${s.paylink}`).catch(() => null)
    const l = old?.ok ? await old.json<RzpLink>() : null
    const paid = l && paidFor(l, slug)
    if (paid && !hasPlan(s, paid)) {
      await setPlan(env, slug, paid)
      return json({ ...(await planState(env, slug)), id: s.paylink })
    }
    // Open and for the same plan and price: the couple gets it back. (A link for the other plan, or from before the
    // plans, is left behind.)
    if (!checkout && l && (l.status === 'created' || l.status === 'partially_paid') && l.short_url && l.notes?.plan === plan && l.notes.up === notes.up && l.notes.theme === notes.theme) return json({ url: l.short_url })
  }
  // Back to the editor the couple paid from: our site, or a local copy while testing. The edit key stays in that
  // tab (sessionStorage), so the address carries none.
  const from = req.headers.get('Origin') ?? ''
  const back = /^http:\/\/localhost(:\d+)?$/.test(from) ? from : env.SITE_URL
  // The email and WhatsApp number the couple gave for their edit link fill Razorpay's contact step, so they go
  // straight to paying. Razorpay sends nothing itself (notify off); it only shows them.
  const customer = await sitePrefill(env, slug)
  if (checkout) {
    const amount = planDue(plan, s.keep_days, theme)
    const r = await rzp(env, 'orders', { method: 'POST', body: JSON.stringify({ amount, currency: 'INR', receipt: `s${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6)}`, notes }) }).catch((e) => (console.error(`site order: ${e}`), null))
    if (!r || !r.ok) {
      if (r) console.error(`site order ${r.status}: ${await r.text()}`)
      return fail(502, 'Could not open the payment. Please try again.')
    }
    const o = await r.json<{ id: string }>()
    await env.DB.prepare('UPDATE sites SET paylink = ? WHERE slug = ?').bind(o.id, slug).run()
    return json({ order: o.id, key: env.RAZORPAY_KEY_ID, amount, prefill: customer })
  }
  const r = await rzp(env, 'payment_links', {
    method: 'POST',
    body: JSON.stringify({
      ...(Object.keys(customer).length && { customer, notify: { sms: false, email: false } }),
      amount: planDue(plan, s.keep_days, theme),
      currency: 'INR',
      description: `${plan === 'keep' ? 'Keep' : plan === 'design' ? 'Design' : 'Premium'} wedding website ${slug}`,
      reference_id: `p${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6)}`,
      notes,
      callback_url: `${back}/w/${slug}/edit`,
      callback_method: 'get',
    }),
  }).catch((e) => (console.error(`payment link: ${e}`), null))
  if (!r || !r.ok) {
    if (r) console.error(`payment link ${r.status}: ${await r.text()}`)
    return fail(502, 'Could not open the payment page. Please try again.')
  }
  const link = await r.json<{ id: string; short_url: string }>()
  await env.DB.prepare('UPDATE sites SET paylink = ? WHERE slug = ?').bind(link.id, slug).run()
  return json({ url: link.short_url })
}

// The couple's email and WhatsApp number from their edit link, to fill Razorpay's contact step so they go straight to paying.
async function sitePrefill(env: Env, slug: string) {
  const c = await env.DB.prepare('SELECT email, phone FROM contacts WHERE slug = ?').bind(slug).first<{ email: string; phone: string }>()
  const phone = c?.phone.replace(/[^\d+]/g, '') ?? ''
  return { ...(c?.email && { email: c.email }), ...(/^\+?\d{10,15}$/.test(phone) && { contact: phone }) }
}
// Captures an authorized payment and returns it as Razorpay now has it. Razorpay's own auto-capture often takes it a
// moment before us, and then capture is refused: the payment is read again, so a captured payment never looks unpaid.
async function capture<T extends { id: string; amount: number }>(env: Env, p: T): Promise<T> {
  const c = await rzp(env, `payments/${p.id}/capture`, { method: 'POST', body: JSON.stringify({ amount: p.amount, currency: 'INR' }) }).catch(() => null)
  if (c?.ok) return c.json<T>()
  const r = await rzp(env, `payments/${p.id}`).catch(() => null)
  return r?.ok ? r.json<T>() : p
}
// A site's Checkout order, as Razorpay has it: paid (the plan its payment covers in full, in rupees, for this site) or
// still open. An authorized payment for the whole order is captured here (the account's auto-capture may be off), as for
// cards. Razorpay is the only source of truth, so the browser's signature is not needed. Null if Razorpay can't be reached.
async function orderFor(env: Env, id: string, slug: string) {
  const [ro, rp] = await Promise.all([rzp(env, `orders/${id}`), rzp(env, `orders/${id}/payments`)].map((x) => x.catch(() => null)))
  if (!ro?.ok || !rp?.ok) fail(502, 'Could not check the payment just now. Please try again in a minute.')
  const o = await ro!.json<{ amount: number; status: string; notes: RzpLinkNotes }>()
  if (o.notes?.slug !== slug) return null
  const plan: Plan = o.notes.plan === 'keep' ? 'keep' : o.notes.plan === 'design' ? 'design' : 'premium'
  const due = planDue(plan, o.notes.up === '1' ? KEEP_PAID_DAYS : 0, o.notes.theme === '1')
  for (let p of (await rp!.json<{ items?: { id: string; status: string; amount: number; amount_refunded?: number; currency: string }[] }>()).items ?? []) {
    if (p.status === 'authorized' && p.amount === o.amount && o.amount >= due) p = await capture(env, p)
    // What is kept of it must still cover the price: a refund, even a part one, takes it back.
    if (p.status === 'captured' && p.currency === 'INR' && p.amount - (p.amount_refunded ?? 0) >= due) return { paid: plan, open: false, notes: o.notes, amount: o.amount }
  }
  return { paid: null, open: o.status !== 'paid', notes: o.notes, amount: o.amount }
}

// Asks Razorpay whether this site's payment link was paid, in full and for this site, and if so switches its plan on.
// orders: the Checkout orders this browser opened for the site. A newer order replaces sites.paylink (another plan, or
// Pay again after the first closed), so a UPI payment that finishes late on an older one is still found here. orderFor
// checks each is this site's own.
async function checkPremium(req: Request, env: Env, slug: string) {
  let s = await owner(req, env, slug)
  const b = await body(req).catch(() => null)
  const now = { premium: !!s.premium, keepDays: s.keep_days, design: !!s.design_paid }
  if (s.premium || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json(now)
  const ids = [s.paylink, ...(Array.isArray(b?.orders) ? b.orders.slice(0, 5) : [])].filter((x, i, a): x is string => typeof x === 'string' && /^(plink|order)_[A-Za-z0-9]+$/.test(x) && a.indexOf(x) === i)
  // Every paid one is switched on (Keep paid, then Premium paid late, both go on). One Razorpay can't answer for is
  // skipped, and the check fails only if the site's own link couldn't be read and nothing was found.
  let found: { id: string; plan: Plan } | null = null
  let down = false
  for (const id of ids) {
    let paid: Plan | null = null
    if (id.startsWith('order_')) paid = (await orderFor(env, id, slug).catch(() => ((down ||= id === s.paylink), null)))?.paid ?? null
    else {
      const r = await rzp(env, `payment_links/${id}`).catch(() => null)
      if (r?.ok) paid = paidFor(await r.json<RzpLink>(), slug)
      else down ||= id === s.paylink
    }
    if (!paid || hasPlan(s, paid)) continue
    await setPlan(env, slug, paid)
    s = await site(env, slug, true)
    if (!found || paid === 'premium') found = { id, plan: paid }
  }
  if (found) return json({ ...(await planState(env, slug)), id: found.id, plan: found.plan })
  if (down) fail(502, 'Could not check the payment just now. Please try again in a minute.')
  return json(now)
}

// A paid card download (src/price.ts PAID): INR follows OFFER_ENDS (same constant as src/price.ts) — ₹19 / ₹9 before the
// cutoff, ₹79 (video MP4) / ₹39 (static PDF, PNG, Send) after — so the Worker needs no deploy at the switch. Dollars go
// through WhatsApp until Razorpay takes international payments. The browser says which design and kind; the amount is
// set here. Nothing is stored but a count of calls (callGuard): the editor keeps the link id and asks checkCard when the
// family comes back, and keeps the unlock in that browser. A link started before OFFER_ENDS is still honored if it is
// paid just after (due() uses the link's created_at).
const OFFER_ENDS = Date.parse('2026-12-09T00:00:00+05:30') // midnight IST; keep in sync with src/price.ts
// mark: a free design's ₹9 to remove the small "shaaditemplate.com" mark (src/price.ts MARK_PRICE); no code, ending or bundle goes with it.
// set: a matching set (SETS in src/price.ts, SET_CARDS below) bought together: its save the date video, its wedding invitation and its
// paid website with Premium, for SET_PRICE (src/price.ts, rupees only). No code, mark discount or bundle goes with it.
const OFFER_PAISE: Record<string, number> = { static: 900, video: 1900, mark: 900, set: 19900 }
const FULL_PAISE: Record<string, number> = { static: 3900, video: 7900, mark: 900, set: 19900 }
const SET_CARDS: Record<string, [string, string]> = {
  'shehar-sketch': ['shehar-sketch-save-the-date', 'shehar-sketch-wedding'],
  'peeli-gaadi': ['peeli-gaadi-save-the-date', 'peeli-gaadi-wedding'],
}
// The couple's two names as one key, the same in the browser (setPair in src/price.ts): lower case, spaces tidied,
// sorted, so the order and capitals don't matter.
const pairKey = (a: unknown, b: unknown) => {
  const n = [a, b].map((x) => String(x ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim())
  return n[0] && n[1] ? n.sort().join('|') : ''
}
const SET_TOKEN = /^[A-Za-z0-9]{24}$/
const setToken = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[x % 56]).join('')
type SetOrder = { token: string; pay: string; set_id: string; names: string | null }
// What a set link opens: its pieces' unlocks and the names fixed on them (null until the first download or website code).
// names (optional) fixes them if none are fixed yet; once fixed they never change, and the answer gives the fixed ones.
async function openSet(req: Request, env: Env) {
  const b = await body(req)
  await callGuard(req, env, 'check', 300)
  const token = typeof b?.token === 'string' && SET_TOKEN.test(b.token) ? b.token : ''
  const o = token ? await env.DB.prepare('SELECT token, pay, set_id, names FROM set_orders WHERE token = ?').bind(token).first<SetOrder>() : null
  if (!o) return fail(404, 'This set link is not right. Open the link from your email or WhatsApp again.')
  const want = Array.isArray(b?.names) ? pairKey(b.names[0], b.names[1]) : ''
  if (want && !o.names) {
    await env.DB.prepare('UPDATE set_orders SET names = ? WHERE token = ? AND names IS NULL').bind(want, token).run()
    o.names = (await env.DB.prepare('SELECT names FROM set_orders WHERE token = ?').bind(token).first<{ names: string }>())!.names
  }
  const cards = (await env.DB.prepare('SELECT code, template, kind FROM card_coupons WHERE pay = ?').bind(o.pay).all<{ code: string; template: string; kind: string }>()).results
  const site = await env.DB.prepare('SELECT code, slug FROM premium_codes WHERE pay = ?').bind(o.pay).first<{ code: string; slug: string | null }>()
  return json({ set: o.set_id, names: o.names, cards, site: site?.code ?? '', siteUsed: !!site?.slug })
}
// The names a set fixed on this site, if its website code was used here ("a|b" as pairKey gives), or ''.
const siteSetNames = async (env: Env, slug: string) =>
  (await env.DB.prepare('SELECT so.names FROM premium_codes pc JOIN set_orders so ON so.pay = pc.pay WHERE pc.slug = ? AND pc.site = 1').bind(slug).first<{ names: string | null }>())?.names ?? ''
const SET_NAMES = 'Your set is for one couple: the names on this site must stay the same as on your set'
const CARD_PAISE = (kind: string, at = Date.now()) => (at < OFFER_ENDS ? OFFER_PAISE : FULL_PAISE)[kind]
// A video that keeps the small "shaaditemplate.com" mark on every frame (link note credit "1") costs CREDIT_PAISE less (src/price.ts CREDIT_OFF).
const CREDIT_PAISE = 900
// Premium for the couple's wedding website added at the card pay step (note bundle "1"): BUNDLE_PAISE more, instead of the
// full Premium price (PREMIUM_PAISE). The payment earns a one-time PR- code (verifyCard) that redeemPremium accepts. Keep in
// step with BUNDLE_OFF in src/price.ts.
const BUNDLE_PAISE = 9900
const due = (kind: string, createdAt?: number, credit = false, bundle = false) => CARD_PAISE(kind, createdAt != null ? createdAt * 1000 : Date.now()) - (credit && kind === 'video' ? CREDIT_PAISE : 0) + (bundle ? BUNDLE_PAISE : 0)
const cardNote = (b: any) => {
  const template = typeof b?.template === 'string' && /^[a-z0-9-]{1,60}$/.test(b.template) ? b.template : ''
  const kind = typeof b?.kind === 'string' && Object.hasOwn(OFFER_PAISE, b.kind) ? b.kind : ''
  if (kind === 'set' && !Object.hasOwn(SET_CARDS, template)) fail(400, 'Choose a set to buy.')
  return template && kind ? { template, kind, ...(kind === 'video' && b?.credit === true && { credit: '1' }), ...(kind !== 'mark' && kind !== 'set' && b?.bundle === true && { bundle: '1' }) } : fail(400, 'Choose a card to download.')
}
// A friend's code (FR-XXXX-XXXX, referral) takes 10% off one paid download, rounded to whole rupees (₹8 off ₹79, ₹4
// off ₹39, ₹7 off ₹70 with the mark). The discount is written into
// the order's notes (ours alone, the browser can't change them), and verifyCard asks for the price less that.
const REF = /^FR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/
const REF_SHARE = 0.1
// What the code takes off now (paise), or a failure: unknown, already used or on hold for another payment (30 minutes).
async function refOff(req: Request, env: Env, code: string, base: number) {
  const right = await guessGuard(req, env, 'code')
  const c = REF.test(code) ? await env.DB.prepare('SELECT used, hold_at FROM card_refs WHERE code = ?').bind(code).first<{ used: number | null; hold_at: number | null }>() : null
  if (!c) fail(400, 'That code is not right.')
  await right() // a real code, used or held, is not a wrong guess
  if (c!.used) fail(400, 'This code was already used.')
  if (c!.hold_at && Date.now() - c!.hold_at < 30 * 60000) fail(400, 'This code is in use for a payment just started. Try again in half an hour.')
  return Math.round((base * REF_SHARE) / 100) * 100
}
// A creator's (influencer's) own code, PRIYA10: any family may use it, any number of times. It takes the creator's `off`
// percent (negotiated, set on the analytics dashboard), and the creator earns `share` percent of what was paid
// (creator_sales, written by verifyCard once the payment is confirmed).
const CREATOR = /^[A-Z][A-Z0-9]{3,14}$/
const EARN = 'CAST(ROUND(amount * share / 100.0) AS INTEGER)' // a sale's creator share in paise (same as the pages' earn)
async function creatorOff(req: Request, env: Env, code: string, base: number) {
  const right = await guessGuard(req, env, 'code')
  const c = CREATOR.test(code) ? await env.DB.prepare('SELECT name, off, share FROM creators WHERE code = ? AND active = 1').bind(code).first<{ name: string; off: number; share: number }>() : null
  if (!c) fail(400, 'That code is not right.')
  await right()
  return { off: Math.round((base * c!.off) / 10000) * 100, by: c!.name, share: c!.share }
}
// One discount per payment, ever. Today: a friend's FR- code, a creator's code (both come as the one `code`) and the
// video's ₹9 mark discount, and the Premium bundle's price. Any new discount must be added to this list, so it can never stack with the others.
const ONE_OFFER = "Only one offer per download: a friend's code, a creator's code, the ₹9 mark discount or the Premium bundle."
const oneOffer = (code: string, note: { credit?: string; bundle?: string }) => {
  if ([code, note.credit, note.bundle].filter(Boolean).length > 1) fail(400, ONE_OFFER)
}
// What any code takes off (paise): a friend's FR- code or a creator's code (with the creator's share when it was opened).
const codeOff = async (req: Request, env: Env, code: string, base: number): Promise<{ off: number; by: string; share?: number }> => (REF.test(code) ? { off: await refOff(req, env, code, base), by: '' } : creatorOff(req, env, code, base))
async function cardDiscount(req: Request, env: Env) {
  const b = await body(req)
  const note = cardNote(b)
  const code = typeof b?.code === 'string' ? b.code.trim().toUpperCase() : ''
  oneOffer(code || 'code', note) // a code is being asked about, so the mark discount can't be on too
  if (note.kind === 'mark' || note.kind === 'set') fail(400, 'Codes do not apply to removing the mark or to a set.')
  const base = due(note.kind, undefined, false)
  const { off, by } = await codeOff(req, env, code, base)
  return json({ off: off / 100, pay: (base - off) / 100, ...(by && { by }) })
}
async function payCard(req: Request, env: Env) {
  const b = await body(req)
  const note = cardNote(b)
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) fail(503, 'Payments by card and UPI are not set up yet.')
  await callGuard(req, env, 'pay', 100)
  const code = typeof b?.code === 'string' ? b.code.trim().toUpperCase() : ''
  if (code && (note.kind === 'mark' || note.kind === 'set')) fail(400, 'Codes do not apply to removing the mark or to a set.')
  const base = due(note.kind, undefined, !!note.credit, !!note.bundle)
  oneOffer(code, note)
  const { off, share } = code ? await codeOff(req, env, code, base) : { off: 0, share: undefined }
  const friend = REF.test(code)
  // A creator's code is kept even at 0% off (a creator who took all of it as share), so the sale is still theirs. Their
  // share is fixed here, when the family opens the payment, so a later change of rates doesn't touch it.
  const notes = { ...note, ...(code && (friend ? { ref: code, disc: String(off) } : { creator: code, disc: String(off), share: String(share) })) }
  const amount = base - off
  const receipt = `c${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6)}`
  const hold = (id: string) => (friend ? env.DB.prepare('UPDATE card_refs SET hold = ?, hold_at = ? WHERE code = ?').bind(id, Date.now(), code).run() : null)
  // Standard Checkout (the editor opens it in the page): an order, paid with the public key id.
  if (b?.flow === 'checkout') {
    const r = await rzp(env, 'orders', { method: 'POST', body: JSON.stringify({ amount, currency: 'INR', receipt, notes }) }).catch((e) => (console.error(`card order: ${e}`), null))
    if (!r || !r.ok) {
      if (r) console.error(`card order ${r.status}: ${await r.text()}`)
      return fail(502, 'Could not open the payment. Please try again.')
    }
    const o = await r.json<{ id: string }>()
    await hold(o.id)
    return json({ order: o.id, key: env.RAZORPAY_KEY_ID, amount })
  }
  // Fallback when Checkout can't load: Razorpay's own payment page.
  const from = req.headers.get('Origin') ?? ''
  const back = /^http:\/\/localhost(:\d+)?$/.test(from) ? from : env.SITE_URL
  const r = await rzp(env, 'payment_links', {
    method: 'POST',
    body: JSON.stringify({
      amount,
      currency: 'INR',
      description: note.kind === 'set' ? `Set ${note.template}` : `${note.kind === 'video' ? 'Video' : 'Card'} download ${note.template}`,
      reference_id: receipt,
      notes,
      callback_url: `${back}/`,
      callback_method: 'get',
    }),
  }).catch((e) => (console.error(`card payment link: ${e}`), null))
  if (!r || !r.ok) {
    if (r) console.error(`card payment link ${r.status}: ${await r.text()}`)
    return fail(502, 'Could not open the payment page. Please try again.')
  }
  const link = await r.json<{ id: string; short_url: string }>()
  await hold(link.id)
  return json({ id: link.id, url: link.short_url })
}
// The team's free downloads: the editor opens with ?unlock=<key> (src/price.ts teamUnlock) and sends the key here; if it
// matches TEAM_UNLOCK (wrangler secret put TEAM_UNLOCK) the browser keeps every paid design unlocked. The downloads are
// rendered in the browser, so this only tells it the key is right. Compared by digest so timing gives nothing away.
async function teamUnlock(req: Request, env: Env) {
  const b = await body(req)
  return json({ ok: await isTeamKey(req, env, b?.key) })
}
// 10 wrong keys or codes an hour per network (unlock_tries, migrations/0013_unlock_tries.sql), so neither can be guessed.
// Each try is counted before it is checked, inside the insert (one statement), so tries sent at once can't all see the
// old count; the returned call takes back a try that proved right. Team keys and codes count apart, so a link with a
// wrong ?unlock= key (anyone can send one) can't use up a family's tries at a code.
async function guessGuard(req: Request, env: Env, what: 'key' | 'code') {
  const ip = `${what}:${await ipOf(req, env)}`
  const at = Date.now()
  await env.DB.prepare('DELETE FROM unlock_tries WHERE at < ?').bind(at - HOUR).run()
  const r = await env.DB.prepare('INSERT INTO unlock_tries (ip, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM unlock_tries WHERE ip = ? AND at > ?) < 10').bind(ip, at, ip, at - HOUR).run()
  if (!r.meta.changes) fail(429, 'Too many wrong tries. Please try again later.')
  return () => env.DB.prepare('DELETE FROM unlock_tries WHERE rowid = ?').bind(r.meta.last_row_id).run()
}
// Card calls an hour per network (card_calls), counted apart: 100 new payment links, 300 checks (Razorpay or an edit
// link's code). A family uses a few of each, so a carrier address shared by many families rarely reaches either.
// ponytail: per network only; a busy shared address would need a per-browser token.
async function callGuard(req: Request, env: Env, what: 'pay' | 'check' | 'confirm' | 'creator', n: number) {
  const ip = `${what}:${await ipOf(req, env)}`
  const at = Date.now()
  await env.DB.prepare('DELETE FROM card_calls WHERE at < ?').bind(at - HOUR).run()
  const r = await env.DB.prepare('INSERT INTO card_calls (ip, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM card_calls WHERE ip = ? AND at > ?) < ?').bind(ip, at, ip, at - HOUR, n).run()
  if (!r.meta.changes) fail(429, 'Too many tries. Please try again in an hour.')
}
async function isTeamKey(req: Request, env: Env, key: unknown) {
  if (!env.TEAM_UNLOCK || typeof key !== 'string' || key.length > 200) return false
  const right = await guessGuard(req, env, 'key')
  const sha = async (v: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))
  const [a, c] = await Promise.all([sha(key), sha(env.TEAM_UNLOCK)])
  const ok = crypto.subtle.timingSafeEqual(a, c)
  if (ok) await right()
  return ok
}

// One-time codes the team gives a family who had trouble paying: each unlocks one paid design's download once, like a
// payment (the editor ties it to the couple's names). Made with the team key (scripts/coupon.mjs), ST-XXXX-XXXX from
// letters and digits that can't be misread, 40 bits each.
const COUPON = /^ST-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/
const newCode = (prefix: 'ST' | 'FR' | 'PR') => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const c = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => abc[x % 32]).join('')
  return `${prefix}-${c.slice(0, 4)}-${c.slice(4)}`
}
async function makeCoupons(req: Request, env: Env) {
  const b = await body(req)
  if (!(await isTeamKey(req, env, b?.key))) fail(403, 'That key is not right.')
  const n = Math.min(20, Math.max(1, Math.floor(Number(b?.n) || 1)))
  const codes = Array.from({ length: n }, () => newCode('ST'))
  const at = Date.now()
  await env.DB.batch(codes.map((c) => env.DB.prepare('INSERT INTO card_coupons (code, made) VALUES (?, ?)').bind(c, at)))
  return json({ codes })
}
// A made-for-you order closed on WhatsApp (public/made-for-you.html), logged by the team with scripts/order.mjs so the
// sales can be counted against made_for_you_open and made_for_you_contact. Team key only; {list: true} reads them back.
async function mfyOrders(req: Request, env: Env) {
  const b = await body(req)
  if (!(await isTeamKey(req, env, b?.key))) fail(403, 'That key is not right.')
  if (b?.list) return json({ orders: (await env.DB.prepare('SELECT at, design, plan, amount, currency, note FROM mfy_orders ORDER BY at DESC LIMIT 200').all()).results })
  const design = typeof b?.design === 'string' && /^[a-z0-9-]{1,60}$/.test(b.design) ? b.design : fail(400, 'Give the design id.')
  const plan = b?.plan === 'card' || b?.plan === 'set' || b?.plan === 'check' ? b.plan : fail(400, 'The plan is card, set or check.')
  const amount = Number(b?.amount)
  if (!(amount > 0 && amount < 100000)) fail(400, 'Give the amount paid.')
  const currency = b?.currency === 'INR' || b?.currency === 'USD' ? b.currency : fail(400, 'The currency is INR or USD.')
  const note = typeof b?.note === 'string' ? b.note.slice(0, 200) : ''
  await env.DB.prepare('INSERT INTO mfy_orders (at, design, plan, amount, currency, note) VALUES (?, ?, ?, ?, ?, ?)').bind(Date.now(), design, plan, amount, currency, note).run()
  return json({ ok: true }, 201)
}
async function cardCoupon(req: Request, env: Env) {
  const b = await body(req)
  const note = cardNote(b)
  const code = typeof b?.code === 'string' ? b.code.trim().toUpperCase() : ''
  const right = await guessGuard(req, env, 'code')
  const ip = await ipOf(req, env)
  const r = COUPON.test(code) ? await env.DB.prepare('UPDATE card_coupons SET used = ?, template = ?, kind = ?, ip = ? WHERE code = ? AND used IS NULL').bind(Date.now(), note.template, note.kind, ip, code).run() : null
  if (r?.meta.changes === 1) return (await right(), json({ ok: true, code }))
  // The same code again for the same design from the same network within 15 minutes (a lost answer, a double tap) is
  // still ok; a code forwarded to another family is not. Any other used code counts as a wrong try, so used codes can't
  // be probed for free.
  const used = COUPON.test(code) ? await env.DB.prepare('SELECT used, template, kind, ip FROM card_coupons WHERE code = ?').bind(code).first<{ used: number | null; template: string; kind: string; ip: string | null }>() : null
  if (used?.used && used.ip === ip && used.template === note.template && used.kind === note.kind && Date.now() - used.used < 15 * 60000) return (await right(), json({ ok: true, code }))
  return fail(400, used ? 'This code was already used.' : 'That code is not right.')
}

async function checkCard(req: Request, env: Env) {
  const b = await body(req)
  const note = cardNote(b)
  // A code (cardCoupon) carried by the card's edit link counts as paid for the design it was redeemed on.
  // Not counted as a try at a code (a made-up link would spend the visitor's tries at a real code), but within the card
  // calls' hourly limit, so codes can't be searched here either.
  if (typeof b?.id === 'string' && COUPON.test(b.id)) {
    await callGuard(req, env, 'check', 300)
    const c = await env.DB.prepare('SELECT template, kind FROM card_coupons WHERE code = ? AND used IS NOT NULL').bind(b.id).first<{ template: string; kind: string }>()
    return json({ paid: c?.template === note.template && c?.kind === note.kind })
  }
  if (typeof b?.id !== 'string' || !/^(plink|pay|order)_[A-Za-z0-9]+$/.test(b.id)) return json({ paid: false })
  // Not "not paid" without keys: the editor locks a paid card again on a clear no (price.ts recheck).
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) fail(503, 'Payments by card and UPI are not set up yet.')
  // The check right after paying (Checkout's signature) counts apart from rechecks, so many card opens on a shared
  // network never stop a family who just paid from unlocking.
  await callGuard(req, env, typeof b.sig === 'string' ? 'confirm' : 'check', 300)
  // A Checkout order the browser lost the answer to (UPI app switch, closed tab): its payment, if it was paid.
  if (b.id.startsWith('order_')) {
    const r = await rzp(env, `orders/${b.id}/payments`).catch(() => null)
    if (r?.status === 400 || r?.status === 404) return json({ paid: false })
    if (!r?.ok) return fail(502, 'Could not check the payment just now. Please try again in a minute.')
    for (const p of (await r.json<{ items?: { id: string }[] }>()).items ?? []) {
      const v = await verifyCard(env, p.id, note)
      if (v) return json({ paid: true, pay: p.id, ...(v.credit && { credit: true }), ...(v.bundle && { bundle: v.bundle }), ...(v.set && { set: v.set }) })
    }
    return json({ paid: false })
  }
  const v = await verifyCard(env, b.id, note, typeof b.sig === 'string' ? b.sig : undefined)
  return json({ paid: !!v, ...(v && v.credit && { credit: true }), ...(v && v.bundle && { bundle: v.bundle }), ...(v && v.set && { set: v.set }) })
}
// Is this payment (pay_, from Standard Checkout) or Payment Link (plink_, started before Checkout) paid in full for this
// design and kind? Asks Razorpay, which is the only source of truth. A Checkout payment first needs its signature
// (HMAC-SHA256 of "order|payment" with the key secret) when the browser has just paid and sends it; later rechecks
// by payment id alone only ask Razorpay. A friend's code on it is used up here, once the payment is confirmed.
async function verifyCard(env: Env, id: string, note: { template: string; kind: string }, sig?: string): Promise<false | { credit: boolean; bundle?: string; set?: { cards: { template: string; kind: string; code: string }[]; site: string } }> {
  type Notes = { template?: string; kind?: string; ref?: string; creator?: string; share?: string; disc?: string; credit?: string; bundle?: string }
  type Pay = { id: string; status: string; amount: number; amount_refunded?: number; currency: string; order_id?: string; email?: string }
  const gone = (r: Response | null) => r?.status === 400 || r?.status === 404 // Razorpay has no such id (a made-up one)
  const bad = () => fail(502, 'Could not check the payment just now. Please try again in a minute.')
  // What is kept of a payment still has to cover the price: a refund takes it back.
  const kept = (p: Pay) => (p.status === 'captured' || p.status === 'refunded' ? p.amount - (p.amount_refunded ?? 0) : 0)
  const price = (n: Notes | undefined, at?: number) => due(note.kind, at, n?.credit === '1', n?.bundle === '1') - (Number(n?.disc) || 0) // the price the order or link was opened at (the offer still counts if paid just after OFFER_ENDS)
  const mine = (n: Notes | undefined) => n?.template === note.template && n?.kind === note.kind
  let paid = false
  let notes: Notes | undefined
  let amount = 0 // paise the family paid and we kept, for a creator's share
  let email = '' // the payer's, as Razorpay Checkout has it, for the bundle's code
  let refunded = false // this design's payment, taken and then refunded: its creator sale no longer counts
  if (id.startsWith('pay_')) {
    const r = await rzp(env, `payments/${id}`).catch(() => null)
    if (gone(r)) return false
    if (!r?.ok) return bad()
    let p = await r.json<Pay>()
    if (!p.order_id) return false
    const ro = await rzp(env, `orders/${p.order_id}`).catch(() => null)
    if (gone(ro)) return false
    if (!ro?.ok) return bad()
    const o = await ro.json<{ amount: number; created_at: number; notes?: Notes }>()
    notes = o.notes
    if (sig && !(await signed(env, `${p.order_id}|${id}`, sig))) return false
    // Not captured yet (the account's auto-capture is off): a payment for the full order is captured here, on the signed
    // check or a later recheck (the tab closed mid-UPI), or Razorpay refunds it after 5 days. The payer already authorized it.
    if (p.status === 'authorized' && p.amount === o.amount && mine(notes)) p = await capture(env, p)
    const whole = mine(notes) && p.currency === 'INR' && p.amount === o.amount && o.amount >= price(notes, o.created_at)
    paid = whole && kept(p) >= price(notes, o.created_at)
    refunded = whole && (p.status === 'captured' || p.status === 'refunded') && !paid
    amount = Math.min(o.amount, kept(p))
    email = p.email ?? ''
  } else {
    const r = await rzp(env, `payment_links/${id}`).catch(() => null)
    if (gone(r)) return false
    if (!r?.ok) return bad()
    const l = await r.json<RzpLink & { created_at?: number; notes?: Notes; payments?: { payment_id: string }[] | null }>()
    notes = l.notes
    const need = price(notes, l.created_at)
    if (!(l.status === 'paid' && l.currency === 'INR' && l.amount_paid >= need && mine(notes))) return false
    // A link stays "paid" after a refund: what is still kept of its payments must cover the price. Razorpay lists them
    // on every paid link; none listed counts as not paid.
    const pays = await Promise.all((l.payments ?? []).map((p) => rzp(env, `payments/${p.payment_id}`).then((x) => (x.ok ? x.json<Pay>() : Promise.reject(x.status))))).catch(() => null)
    if (!pays) return bad()
    const k = pays.reduce((n, p) => n + kept(p), 0)
    paid = k >= need
    refunded = !paid
    amount = Math.min(l.amount_paid, k)
  }
  // The code takes its discount for one payment only: the first to be confirmed uses it up. A second order opened after
  // the hold lapsed, paid at the discount, does not cover the full price.
  if (paid && notes?.ref) {
    const r = await env.DB.prepare('UPDATE card_refs SET used = ?, used_by = ? WHERE code = ? AND used IS NULL').bind(Date.now(), id, notes.ref).run()
    if (!r.meta.changes) paid = (await env.DB.prepare('SELECT used_by FROM card_refs WHERE code = ?').bind(notes.ref).first<{ used_by: string | null }>())?.used_by === id
  }
  // A creator's sale is counted once (by payment id), at the share fixed when the payment was opened; a later recheck
  // that finds this very payment refunded takes it off (a check with the wrong design never does). Bookkeeping only:
  // a database hiccup here is logged and never stops a paid family's unlock.
  // ponytail: only payments someone checks are counted, which is every Checkout payment (checked at once) and every link
  // the family came back to; a refund is seen only if the card is checked again. A Razorpay webhook would catch the rest.
  const sh = Number(notes?.share)
  if (notes?.creator && CREATOR.test(notes.creator) && (paid || refunded))
    await (paid
      ? env.DB.prepare('INSERT OR IGNORE INTO creator_sales (pay, code, template, kind, amount, share, at) SELECT ?, code, ?, ?, ?, COALESCE(?, share), ? FROM creators WHERE code = ?').bind(id, note.template, note.kind, amount, Number.isInteger(sh) && sh >= 0 && sh <= 90 ? sh : null, Date.now(), notes.creator)
      : env.DB.prepare('UPDATE creator_sales SET void = 1 WHERE pay = ?').bind(id)
    ).run().catch((e) => console.error(`creator sale ${id}: ${e}`))
  // The bundle's Premium code, made once per payment (a recheck or another browser gets the same one) and mailed when it is
  // first made and Razorpay has the payer's email. ponytail: a payment refunded later keeps its code; check the refund before redeeming.
  let bundle: string | undefined
  if (paid && notes?.bundle === '1') {
    const made = await env.DB.prepare('INSERT OR IGNORE INTO premium_codes (code, pay, made) VALUES (?, ?, ?)').bind(newCode('PR'), id, Date.now()).run()
    bundle = (await env.DB.prepare('SELECT code FROM premium_codes WHERE pay = ?').bind(id).first<{ code: string }>())?.code
    if (bundle && made.meta.changes && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      await mail(env, email, 'Your Premium wedding website code', `Thank you for your card. Your one-time Premium code for your wedding website is ${bundle}.\n\nOpen the website editor at ${env.SITE_URL}/websites/, publish your site, and enter the code in its Premium section. It works for one site, once.`).catch((e) => console.error(`bundle mail ${id}: ${e}`))
  }
  // A set's unlocks, made once per payment (a recheck or another browser gets the same ones): an ST- code already used for
  // each of its two cards, and a PR- code for the website that also opens its paid design. Mailed when first made.
  let set: { cards: { template: string; kind: string; code: string }[]; site: string; token: string } | undefined
  if (paid && note.kind === 'set' && Object.hasOwn(SET_CARDS, note.template)) {
    const at = Date.now()
    const have = await env.DB.prepare('SELECT 1 AS n FROM card_coupons WHERE pay = ?').bind(id).first()
    if (!have) {
      const [video, card] = SET_CARDS[note.template]
      await env.DB.batch([
        env.DB.prepare('INSERT INTO card_coupons (code, made, used, template, kind, pay) VALUES (?, ?, ?, ?, ?, ?)').bind(newCode('ST'), at, at, video, 'video', id),
        env.DB.prepare('INSERT INTO card_coupons (code, made, used, template, kind, pay) VALUES (?, ?, ?, ?, ?, ?)').bind(newCode('ST'), at, at, card, 'static', id),
        env.DB.prepare('INSERT OR IGNORE INTO premium_codes (code, pay, made, site) VALUES (?, ?, ?, 1)').bind(newCode('PR'), id, at),
        env.DB.prepare('INSERT OR IGNORE INTO set_orders (token, pay, set_id, made) VALUES (?, ?, ?, ?)').bind(setToken(), id, note.template, at),
      ])
    }
    const cs = (await env.DB.prepare('SELECT code, template, kind FROM card_coupons WHERE pay = ?').bind(id).all<{ code: string; template: string; kind: string }>()).results
    const site = (await env.DB.prepare('SELECT code FROM premium_codes WHERE pay = ?').bind(id).first<{ code: string }>())?.code
    const token = (await env.DB.prepare('SELECT token FROM set_orders WHERE pay = ?').bind(id).first<{ token: string }>())?.token
    if (cs.length && site && token) {
      set = { cards: cs, site, token }
      if (!have && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
        await mail(env, email, 'Your matching set link', `Thank you. Your set is paid.\n\nYour set link: ${env.SITE_URL}/?set=${token}\n\nOpen it on any phone or computer to make your save the date, your wedding invitation and your wedding website. The couple's names you download first are fixed on all three. Keep this link private: it is your set.`).catch((e) => console.error(`set mail ${id}: ${e}`))
    }
  }
  return paid && { credit: notes?.credit === '1', ...(bundle && { bundle }), ...(set && { set }) }
}

// A bundle's PR- code, redeemed in the site editor's Premium section: the first use switches that site to Premium, any
// later use is refused. Wrong tries count at the card codes' hourly limit (guessGuard).
const PCODE = /^PR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/
async function redeemPremium(req: Request, env: Env, slug: string) {
  const s = await owner(req, env, slug)
  if (s.premium) return json({ premium: true })
  const code = str((await body(req))?.code, 20).trim().toUpperCase()
  const right = await guessGuard(req, env, 'code')
  // A set's website code (site = 1) also opens a paid design; a bundle code is for a free design only.
  const set = PCODE.test(code) ? await env.DB.prepare('SELECT pc.site, so.token, so.names FROM premium_codes pc LEFT JOIN set_orders so ON so.pay = pc.pay WHERE pc.code = ?').bind(code).first<{ site: number; token: string | null; names: string | null }>() : null
  if (themed(JSON.parse(s.data).look, s.created) && !s.design_paid && !set?.site) fail(400, 'This code is for Premium on a free design. This design is paid on its own.')
  const r = PCODE.test(code) ? await env.DB.prepare('UPDATE premium_codes SET used = ?, slug = ? WHERE code = ? AND used IS NULL').bind(Date.now(), slug, code).run() : null
  if (r?.meta.changes !== 1) {
    const c = PCODE.test(code) ? await env.DB.prepare('SELECT used FROM premium_codes WHERE code = ?').bind(code).first<{ used: number | null }>() : null
    return fail(400, c ? 'This code was already used.' : 'That code is not right.')
  }
  await right()
  // A set's code: the site's names must be the set's (fixed by now, or fixed here by this site's names).
  if (set?.site && set.token) {
    const mine = pairKey(JSON.parse(s.data).content?.couple?.[0], JSON.parse(s.data).content?.couple?.[1])
    const undo = () => env.DB.prepare('UPDATE premium_codes SET used = NULL, slug = NULL WHERE code = ?').bind(code).run()
    if (!mine) return (await undo(), fail(400, 'Type both of your names on your website first, then use the code.'))
    await env.DB.prepare('UPDATE set_orders SET names = ? WHERE token = ? AND names IS NULL').bind(mine, set.token).run()
    const fixed = (await env.DB.prepare('SELECT names FROM set_orders WHERE token = ?').bind(set.token).first<{ names: string }>())!.names
    if (fixed !== mine) {
      await undo()
      fail(400, `${SET_NAMES} (${fixed.split('|').join(' & ')}).`)
    }
  }
  await env.DB.prepare('UPDATE sites SET premium = 1 WHERE slug = ?').bind(slug).run()
  return json({ premium: true })
}

// A creator's own page (public/creator.html#<token>): their sales, what they earned and what was paid. No family's
// names or contacts, only the design, kind, date and amount of each sale.
async function creatorStats(req: Request, env: Env) {
  const b = await body(req)
  await callGuard(req, env, 'creator', 300)
  const token = typeof b?.token === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(b.token) ? b.token : ''
  const c = token ? await env.DB.prepare('SELECT code, name, off, share FROM creators WHERE token = ?').bind(token).first<{ code: string; name: string; off: number; share: number }>() : null
  if (!c) return fail(404, 'This link is not right. Ask us for your link again.')
  // Totals come from every sale (the list shows the newest 1000). earn = paise, rounded per sale like the pages do.
  const week = Date.now() - 7 * 86400000
  const [sales, payouts, totals] = await Promise.all([
    env.DB.prepare('SELECT template, kind, amount, share, at, void FROM creator_sales WHERE code = ? ORDER BY at DESC LIMIT 1000').bind(c.code).all(),
    env.DB.prepare('SELECT amount, at, note FROM creator_payouts WHERE code = ? ORDER BY at DESC LIMIT 1000').bind(c.code).all(),
    env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS paid, COALESCE(SUM(${EARN}), 0) AS earned, COALESCE(SUM(CASE WHEN at < ? THEN ${EARN} END), 0) AS ready,
      (SELECT COALESCE(SUM(amount), 0) FROM creator_payouts WHERE code = ?) AS out FROM creator_sales WHERE code = ? AND void = 0`).bind(week, c.code, c.code).first(),
  ])
  return json({ ...c, sales: sales.results, payouts: payouts.results, totals })
}
// Instagram comment -> private DM. Meta calls this on every comment of the connected account (GET once to verify the
// URL, POST per event). A private reply works once per comment, so a retried event can't double-send. Each event and
// send result is logged (Workers Logs), which is also how to find a post's media id for IG_POSTS.
async function igWebhook(req: Request, env: Env, url: URL) {
  if (req.method === 'GET') {
    const ok = env.IG_VERIFY && url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === env.IG_VERIFY
    return ok ? new Response(url.searchParams.get('hub.challenge')) : new Response('Forbidden', { status: 403 })
  }
  if (req.method !== 'POST' || !env.IG_TOKEN || !env.IG_APP_SECRET) {
    console.log(`instagram skipped: token=${!!env.IG_TOKEN} secret=${!!env.IG_APP_SECRET}`)
    return new Response('ok')
  }
  const raw = await req.text()
  const sig = (req.headers.get('X-Hub-Signature-256') ?? '').replace('sha256=', '')
  const bytes = sig.match(/^[a-f0-9]{64}$/) ? Uint8Array.from(sig.match(/../g)!, (h) => parseInt(h, 16)) : null
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.IG_APP_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  if (!bytes || !(await crypto.subtle.verify('HMAC', k, bytes, new TextEncoder().encode(raw)))) {
    console.log(`instagram bad signature (wrong IG_APP_SECRET?) header=${req.headers.has('X-Hub-Signature-256')}`)
    return new Response('Forbidden', { status: 403 })
  }
  const words = (env.IG_KEYWORDS ?? '').toLowerCase().split(',').map((w) => w.trim()).filter(Boolean)
  // IG_POSTS is pasted by hand: a typo falls back to IG_REPLY instead of failing every event (Meta turns off a webhook
  // that keeps failing).
  let posts: Record<string, string> = {}
  try {
    posts = JSON.parse(env.IG_POSTS || '{}')
  } catch {
    console.log('instagram IG_POSTS is not valid JSON, using IG_REPLY for every post')
  }
  for (const entry of JSON.parse(raw).entry ?? [])
    for (const c of entry.changes ?? []) {
      console.log(`instagram event field=${c.field} entry=${entry.id} from=${c.value?.from?.id} media=${c.value?.media?.id} comment=${c.value?.id}`)
      if (c.field !== 'comments' || c.value?.from?.id === entry.id) continue // never answer our own comments
      const text = String(c.value?.text ?? '').toLowerCase()
      const gift = await igGift(env, c.value)
      if (!gift && words.length && !words.some((w) => text.includes(w))) continue
      const reply = gift ? gift.reply : (posts[c.value?.media?.id] ?? env.IG_REPLY)
      if (!reply) continue
      const r = await fetch(`${env.IG_API ?? 'https://graph.instagram.com'}/v21.0/${env.IG_FROM ?? entry.id}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.IG_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { comment_id: c.value.id }, message: { text: reply } }),
      })
      console.log(`instagram dm ${r.ok ? 'sent' : 'failed'} ${r.status}: ${await r.text()}`)
      if (!r.ok && gift?.code) await env.DB.prepare('UPDATE ig_gifts SET user = NULL, comment = NULL, at = NULL WHERE code = ?').bind(gift.code).run() // not delivered: back in the pool
      if (!r.ok) continue
      // Public reply under the comment, only once the DM went out. Needs the instagram_manage_comments permission.
      const t = await fetch(`${env.IG_API ?? 'https://graph.instagram.com'}/v21.0/${c.value.id}/replies`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.IG_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Thank you, check DM' }),
      })
      console.log(`instagram thanks ${t.ok ? 'sent' : 'failed'} ${t.status}: ${await t.text()}`)
    }
  return new Response('ok')
}
// A giveaway post (IG_GIVEAWAY, its rows in ig_gifts): the first commenters each get one unused code, one per person;
// once the codes run out everyone gets THANKS25 (25% off, a creators row). null = not the giveaway post, reply as usual; reply '' = no DM
// (this person already won).
// ponytail: one Graph lookup per comment while IG_GIVEAWAY is a shortcode; set it to the media id (logged) to skip it.
async function igGift(env: Env, v: any): Promise<{ reply: string; code?: string } | null> {
  const g = env.IG_GIVEAWAY
  const id = v?.media?.id
  if (!g || !id || !v?.from?.id) return null
  if (id !== g) {
    const r = await fetch(`${env.IG_API ?? 'https://graph.instagram.com'}/v21.0/${id}?fields=shortcode`, { headers: { Authorization: `Bearer ${env.IG_TOKEN}` } })
    const sc = ((await r.json().catch(() => ({}))) as { shortcode?: string }).shortcode
    console.log(`instagram media ${id} shortcode=${sc}`)
    if (sc !== g) return null
  }
  const had = await env.DB.prepare('SELECT code FROM ig_gifts WHERE media = ? AND user = ?').bind(g, v.from.id).first()
  if (had) return { reply: '' }
  const thanks = "Thank you so much for commenting! 💛 We've already given away all 10 free invites, but as a thank you, here's 25% off any design: open https://shaaditemplate.com, make your card, tap Download, then \"Have a code?\" and enter THANKS25."
  const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM ig_gifts WHERE media = ? AND user IS NULL').bind(g).first<{ n: number }>()
  if (!left?.n) return { reply: thanks }
  const won = await env.DB.prepare('UPDATE ig_gifts SET user = ?, comment = ?, at = ? WHERE code = (SELECT code FROM ig_gifts WHERE media = ? AND user IS NULL LIMIT 1) AND user IS NULL RETURNING code')
    .bind(v.from.id, String(v.id ?? ''), Date.now(), g).first<{ code: string }>().catch(() => null)
  if (!won) return { reply: thanks }
  return {
    code: won.code,
    reply: `Congratulations, you're one of our 10 families! 🎉 Thank you for following and joining in.\n\nHere's your free wedding video invite:\n1. Open https://shaaditemplate.com and pick any design (any language).\n2. Type your names, date and venue.\n3. Tap Download video, then "Have a code?" and enter: ${won.code}\n\nThe code works once, for your names, so fill those in first. Send me the finished video, I'd love to share it (only with your OK) 💛`,
  }
}
async function signed(env: Env, data: string, sig: string) {
  const bytes = sig.match(/^[a-f0-9]{64}$/) ? Uint8Array.from(sig.match(/../g)!, (h) => parseInt(h, 16)) : null
  if (!bytes) return false
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.RAZORPAY_KEY_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  return crypto.subtle.verify('HMAC', k, bytes, new TextEncoder().encode(data))
}
// "Send a friend 10% off": the one code a verified card payment earns, kept by the payment id so a refresh (or a second
// browser) gets the same code back. Not for a code-unlocked card (no payment).
async function referral(req: Request, env: Env) {
  const b = await body(req)
  const note = cardNote(b)
  if (typeof b?.id !== 'string' || !/^(plink|pay)_[A-Za-z0-9]+$/.test(b.id)) return fail(400, 'That payment is not right.')
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) fail(503, 'Payments by card and UPI are not set up yet.')
  await callGuard(req, env, 'check', 300)
  if (!(await verifyCard(env, b.id, note))) return fail(400, 'That payment is not confirmed.')
  await env.DB.prepare('INSERT OR IGNORE INTO card_refs (code, pay, made) VALUES (?, ?, ?)').bind(newCode('FR'), b.id, Date.now()).run()
  const c = await env.DB.prepare('SELECT code FROM card_refs WHERE pay = ?').bind(b.id).first<{ code: string }>()
  return json({ code: c!.code })
}

// The couple's own song (Premium): stored next to the photos and named in content.music by the next save. Songs no
// save uses go with that save's clean-up (update), like photos.
const SONG_URL = /^data:audio\/(mpeg|mp3|mp4|x-m4a|aac);base64,([A-Za-z0-9+/]+=*)$/
async function addSong(req: Request, env: Env, slug: string, origin: string) {
  const s = await owner(req, env, slug)
  premiumOnly(s)
  // At most 2 songs waiting to be saved (a song no save uses goes with the next save); older unused ones make room.
  const waiting = (await env.PHOTOS.list({ prefix: `${slug}/song-` })).objects.filter((o) => !s.data.includes(o.key))
  if (waiting.length >= 2) {
    const old = waiting.filter((o) => o.uploaded.getTime() < Date.now() - HOUR).map((o) => o.key)
    if (waiting.length - old.length >= 2) fail(429, 'Too many songs are waiting to be saved. Save your changes, or try again in an hour.')
    await env.PHOTOS.delete(old)
  }
  const b = await body(req, Math.ceil((MAX_SONG_BYTES * 4) / 3) + 1000)
  const m = typeof b?.src === 'string' ? b.src.match(SONG_URL) : null
  if (!m) return fail(400, 'That song could not be read. Use an MP3 or M4A file.')
  const bin = atob(m[2])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  if (bytes.length > MAX_SONG_BYTES) fail(413, 'The song must be under 8 MB.')
  const mp3 = m[1] === 'mpeg' || m[1] === 'mp3'
  const key = `${slug}/song-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${mp3 ? 'mp3' : 'm4a'}`
  await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: mp3 ? 'audio/mpeg' : 'audio/mp4' } })
  return json({ src: `${origin}/api/photo/${key}` }, 201)
}

/* ---------- abuse checks ---------- */

// Matched anywhere inside a word (long enough not to hit real names).
const BAD_ANYWHERE = ['fuck', 'cunt', 'bitch', 'nigg', 'whore', 'madarchod', 'maderchod', 'behenchod', 'bhenchod', 'benchod', 'bhosd', 'chutiy', 'chutia', 'gaand', 'lavda', 'lauda', 'pornhub']
// Matched only as a whole word.
// 'porn' is here, not above: matched inside words it blocked the name Pornima.
const BAD_WORDS = new Set(['porn', 'porno', 'shit', 'rape', 'sex', 'sexy', 'nude', 'nudes', 'cock', 'pussy', 'slut', 'fag', 'nazi', 'hitler', 'retard', 'gandu', 'lund', 'loda', 'randi', 'harami', 'kamina', 'kutta', 'bsdk', 'mc', 'bc', 'mkc', 'bkl', 'chod', 'escort', 'casino', 'viagra', 'crypto', 'loan'])
const RESERVED = new Set(['api', 'admin', 'edit', 'new', 'www', 'help', 'support', 'about', 'contact', 'login', 'official', 'shaaditemplate', 'shaadi-template', 'test', 'demo', 'sample'])
// ponytail: word lists only, so "fu-ck" or a misspelling gets through; couples can remove blessings and anyone can
// report a site. Swap in a moderation API if abuse shows up.
const isAbusive = (text: string) => {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  // Letters spelled out one at a time (f-u-c-k) are read as one word. Whole text is never joined: "who really" is fine.
  const spelled = words.filter((w) => w.length === 1).join('')
  return [...words, spelled].some((w) => BAD_ANYWHERE.some((b) => w.includes(b))) || words.some((w) => BAD_WORDS.has(w))
}
const slugProblem = (slug: unknown) => {
  if (typeof slug !== 'string' || slug.length < 4 || slug.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return 'Use 4 to 40 lowercase letters, numbers and single hyphens.'
  // A pasted link (often the venue's map link) slugged into https-maps-app-goo-gl-...: the address is the couple's name.
  if (/^(https?|www)-/.test(slug)) return 'That looks like a link. Use your names, like priya-rahul.'
  if (RESERVED.has(slug)) return 'That address is taken. Try another.'
  if (isAbusive(slug)) return 'Please choose a different address.'
  return ''
}

/* ---------- content ---------- */

// A real calendar day: the shape alone lets 2027-02-31 or 2027-13-01 through, which break the site in browsers.
const realDate = (d: unknown) => {
  if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d)) return false
  const t = new Date(`${d}T00:00:00Z`)
  return !isNaN(t.getTime()) && t.toISOString().startsWith(d)
}
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const arr = <T>(v: unknown, max: number, f: (x: any) => T) => (Array.isArray(v) ? v.slice(0, max).map(f) : [])
const zoneOf = (v: unknown) => {
  if (typeof v !== 'string' || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){1,2}$/.test(v) || v === 'Asia/Kolkata') return undefined
  try {
    new Intl.DateTimeFormat('en', { timeZone: v })
    return v
  } catch {
    return undefined
  }
}
// Directions: an http(s) link or plain address text (the site turns that into a Maps search). Any other scheme
// (javascript:, data:) is dropped, read the way a browser reads an href: tabs and newlines anywhere and control
// characters or spaces in front are ignored, so "java\tscript:" is still javascript:. The check reads the value as
// stored (after str() trims it), so a leading no-break space can't hide the scheme and then be trimmed away.
const mapOf = (v: unknown) => {
  const s = str(v, 500)
  const scheme = s.replace(/[\t\n\r]/g, '').replace(/^[\x00-\x20]+/, '').match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase()
  return typeof v === 'string' && (!scheme || scheme === 'http' || scheme === 'https') ? s : undefined
}
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/

// Background music: one of the built-in tracks (src/site/music.tsx) or a YouTube video, kept as a plain youtu.be
// link (the site plays it in YouTube's own player), with the looped part as ?start=&end= in seconds (YouTube's
// own ?t= counts as the start).
const music = (v: unknown) => {
  if (typeof v !== 'string') return undefined
  if (/^track:[a-z]{1,12}$/.test(v)) return v
  const id = v.trim().match(/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/)?.[1]
  if (!id) return undefined
  const q = new URLSearchParams(v.split(/[?#]/).slice(1).join('&'))
  const secs = (x: string | null) => {
    const m = x?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
    const n = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
    return n > 0 && n <= 36000 ? n : 0
  }
  const start = secs(q.get('start')) || secs(q.get('t'))
  const end = secs(q.get('end'))
  const part = [start && `start=${start}`, end > start && `end=${end}`].filter(Boolean).join('&')
  return `https://youtu.be/${id}${part ? `?${part}` : ''}`
}

// Same rule as UPI_ID in src/site/designs.ts.
const UPI_ID = /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}$/

// Keeps only the fields the site draws, trimmed to sane lengths. Photos must be new uploads (data URLs) or ones
// already stored for this site; any other URL is dropped. premium: the site's limits and extras (sites.premium).
function clean(raw: any, ownPhoto: (src: string) => boolean, saved = new Set<string>(), premium = false, keep = FREE_DAYS) {
  const photos: Photo[] = []
  const photo = (v: any): Photo | undefined => {
    const src = v?.src
    if (typeof src !== 'string' || !(DATA_URL.test(src) || ownPhoto(src))) return undefined
    const p = { src, small: src, alt: str(v.alt, 200), pos: typeof v.pos === 'string' && /^\d{1,3}% \d{1,3}%$/.test(v.pos) ? v.pos : 'center' }
    photos.push(p)
    return p
  }
  const c = raw ?? {}
  const content = {
    couple: [str(c.couple?.[0], 40), str(c.couple?.[1], 40)],
    families: [str(c.families?.[0], 80), str(c.families?.[1], 80)],
    parents: [str(c.parents?.[0], 300), str(c.parents?.[1], 300)],
    meet: Array.isArray(c.meet) ? arr(c.meet, 2, (m) => ({ bio: str(m?.bio, 500), photo: photo(m?.photo) })) : undefined,
    // All blank lines is no list at all: an empty one would draw an empty "With best compliments from".
    compliments: (() => {
      const xs = Array.isArray(c.compliments) ? arr(c.compliments, 20, (x) => str(x, 160)).filter(Boolean) : []
      return xs.length ? xs : undefined
    })(),
    nativeNames: str(c.nativeNames, 80) || undefined,
    invocation: str(c.invocation, 80) || undefined,
    note: str(c.note, 400) || undefined,
    stay: str(c.stay, 300) || undefined,
    // Opt-in shagun by UPI: the family's own UPI ID, shown as a QR and a button. A bad ID is refused, never dropped,
    // so the couple finds out instead of guests scanning nothing.
    shagun: (() => {
      if (c.shagun === undefined || c.shagun === null) return undefined
      const upi = str(c.shagun.upi, 100).trim()
      if (!UPI_ID.test(upi)) fail(400, 'Check the UPI ID for shagun. It looks like name@bank, for example priya@okhdfcbank.')
      return { upi, name: str(c.shagun.name, 50), note: str(c.shagun.note, 140) || undefined }
    })(),
    // A Premium couple's own song (addSong), stored for this site.
    music: premium && typeof c.music === 'string' && /\/song-[a-f0-9]{16}\.(mp3|m4a)$/.test(c.music) && ownPhoto(c.music) ? c.music : music(c.music),
    // A Premium couple's YouTube video, shown at the foot of the site.
    video: premium && typeof c.video === 'string' ? music(c.video)?.replace(/\?.*/, '') : undefined,
    // A Premium couple who chose to keep the ShaadiTemplate footer.
    credit: premium && c.credit === true ? true : undefined,
    // A Premium couple's line for the wedding day, shown at the top of the site.
    update: premium ? str(c.update, 160) || undefined : undefined,
    songs: (() => {
      const xs = arr(c.songs, 10, (s) => ({ name: str(s?.name, 60), link: music(s?.link) ?? '' })).filter((s) => s.name && s.link.startsWith('https://youtu.be/'))
      return xs.length ? xs : undefined
    })(),
    hide: (() => {
      const xs = arr(c.hide, 4, String).filter((x) => ['rsvp', 'blessings', 'date', 'gallery'].includes(x))
      return xs.length ? [...new Set(xs)] : undefined
    })(),
    // Text size and colours: hex colours only, so nothing but a colour reaches the page's CSS.
    style: (() => {
      const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined)
      const size = c.style?.size
      const st = { size: Number.isInteger(size) && size >= 80 && size <= 160 && size !== 100 ? (size as number) : undefined, text: hex(c.style?.text), accent: hex(c.style?.accent) }
      return st.size || st.text || st.accent ? st : undefined
    })(),
    notes: arr(c.notes, 20, (x) => str(x, 300)).filter(Boolean),
    dress: (() => {
      const xs = arr(c.dress, 12, (x) => ({ event: str(x?.event, 60), look: str(x?.look, 160), colors: arr(x?.colors, 6, (h) => (/^#[0-9a-f]{6}$/i.test(String(h)) ? String(h) : '')).filter(Boolean) })).filter((x) => x.event && x.look)
      return xs.length ? xs.map((x) => ({ ...x, colors: x.colors.length ? x.colors : undefined })) : undefined
    })(),
    // A themed design's own words (src/site/boxes.ts LINES: a quiz, chat bubbles, an "honest version"), by box name.
    // Plain text only: the page puts them in with textContent.
    lines: (() => {
      const o = c.lines && typeof c.lines === 'object' && !Array.isArray(c.lines) ? c.lines : {}
      const xs = Object.entries(o).filter(([k]) => /^[a-z][a-zA-Z0-9]{0,23}$/.test(k)).slice(0, 60).map(([k, v]) => [k, str(v, 1200)])
      return xs.length ? Object.fromEntries(xs) : undefined
    })(),
    rsvpContact: (() => {
      const names = arr(c.rsvpContact?.names, 6, (x) => str(x, 60)).filter(Boolean)
      const phones = arr(c.rsvpContact?.phones, 4, (x) => str(x, 20)).filter((x) => /^\+?[\d ()-]{7,20}$/.test(x))
      return names.length || phones.length ? { names, phones } : undefined
    })(),
    city: str(c.city, 60),
    venue: str(c.venue, 160),
    invite: str(c.invite, 400),
    rsvpBy: str(c.rsvpBy, 40),
    // The zone function times are typed in. Left out (India time) when blank or not a real IANA zone.
    zone: zoneOf(c.zone),
    story: arr(c.story, 6, (s) => ({ year: str(s?.year, 12), title: str(s?.title, 80), body: str(s?.body, 400), photo: photo(s?.photo) })),
    events: arr(c.events, 8, (e) => ({
      id: typeof e?.id === 'string' && /^[a-z0-9]{1,8}$/.test(e.id) ? e.id : undefined,
      name: str(e?.name, 60),
      // The function's name in the family's own script (Telugu, Bengali, Arabic...), for the themed designs that show it.
      script: str(e?.script, 60) || undefined,
      date: realDate(e?.date) ? e.date : '',
      time: typeof e?.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time) ? e.time : '',
      where: str(e?.where, 120),
      note: str(e?.note, 300),
      // Blank is kept (no directions); a site saved before this field has none and links its venue instead.
      map: mapOf(e?.map),
      // A livestream for guests who can't come: an https link only, so no script or other scheme reaches a guest's tap.
      live: /^https:\/\/\S+$/i.test(str(e?.live, 500)) ? str(e.live, 500) : undefined,
      photo: photo(e?.photo),
    })),
    mainEvent: Number.isInteger(c.mainEvent) && c.mainEvent >= 0 && c.mainEvent < 8 ? c.mainEvent : undefined,
    photos: { hero: photo(c.photos?.hero), venue: photo(c.photos?.venue), rsvp: photo(c.photos?.rsvp), bless: photo(c.photos?.bless), finale: photo(c.photos?.finale), symbol: premium ? photo(c.photos?.symbol) : undefined, gallery: arr(c.photos?.gallery, premium ? PREMIUM_GALLERY : GALLERY, photo).filter(Boolean) },
  }
  if (!content.couple[0] || !content.couple[1]) fail(400, 'Add both of your names.')
  if (!content.events.length) fail(400, 'Add at least one event.')
  // An undated event would show guests a made-up date. The editor asks for one; this catches anything else.
  const undated = content.events.find((e) => !e.date)
  if (undated) fail(400, `Add a date for ${undated.name || 'every event'}.`)
  // Event dates may be at most a year ahead: a far date keeps a site up for good (expire() goes by the last event)
  // and is most often a mistyped year. Dates a site already had (saved before this rule) stay allowed, so those
  // couples can still save their edits.
  const far = content.events.find((e) => e.date > new Date(Date.now() + MAX_AHEAD_DAYS * DAY).toISOString().slice(0, 10) && !saved.has(e.date))
  if (far) fail(400, `${far.name || 'One of your events'} is more than a year away. Check the year, or add it closer to the day.`)
  // expire() would delete such a site the same night: most likely a mistyped year. A Premium site is kept, so its
  // couple can still edit it after the wedding.
  if (!premium && content.events.every((e) => e.date < new Date(Date.now() - keep * DAY).toISOString().slice(0, 10)))
    fail(400, `Your last event was more than ${keep} days ago, so the site would be deleted tonight. Check the dates and the year.`)
  if (content.mainEvent !== undefined && content.mainEvent >= content.events.length) content.mainEvent = undefined
  const most = premium ? PREMIUM_PHOTOS : MAX_PHOTOS
  if (new Set(photos.map((p) => p.src)).size > most) fail(400, `A site can have up to ${most} photos.`)
  return { content, photos }
}

// Saves new photos to R2 and points them at /api/photo/. Returns every photo key the site now uses (keep) and the ones
// this call stored (added), to take back out if the save goes no further.
// ponytail: photo URLs carry the Worker's origin. If the API moves to another host, old sites keep working (the
// old host still serves them) but an edit would drop photos; accept the old origin in update() then.
async function storePhotos(env: Env, slug: string, origin: string, photos: Photo[]) {
  const prefix = `${origin}/api/photo/`
  // Every new photo is read before any is saved, so one bad photo leaves nothing behind.
  const fresh = new Map<string, { key: string; type: string; bytes: Uint8Array }>()
  for (const p of photos) {
    if (!p.src.startsWith('data:') || fresh.has(p.src)) continue
    const [, type, b64] = p.src.match(DATA_URL)!
    let bytes: Uint8Array
    try {
      // A plain loop: Uint8Array.from with a callback per byte costs real CPU time on the free plan for 16 photos.
      const bin = atob(b64)
      bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    } catch {
      return fail(400, 'One of the photos could not be read.')
    }
    if (bytes.length > MAX_PHOTO_BYTES) fail(413, 'Each photo must be under 1.5 MB.')
    fresh.set(p.src, { key: `${slug}/${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${type === 'jpeg' ? 'jpg' : type}`, type, bytes })
  }
  await Promise.all([...fresh.values()].map((f) => env.PHOTOS.put(f.key, f.bytes, { httpMetadata: { contentType: `image/${f.type}` } })))
  for (const p of photos) {
    const f = fresh.get(p.src)
    if (f) p.src = p.small = prefix + f.key
  }
  return { keep: new Set(photos.map((p) => p.src.slice(prefix.length))), added: [...fresh.values()].map((f) => f.key) }
}

// The labels of the boxes still holding a design's sample words, sent by the editor (leftovers in src/site/SiteEditor.tsx).
// Kept as short plain text for the warning email; nothing sent, or anything that is not a list, counts as none.
const sampleOf = (v: unknown) =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 12).map((x) => x.replace(/[^\p{L}\p{N} &'/()-]/gu, '').trim().slice(0, 40)).filter(Boolean).join(', ') : ''

// RegExp.test turns its argument into a string, so ["organza"] would pass: every check on sent fields asks typeof first.
const LOOK = /^[a-z0-9-]{2,30}$/
const isLook = (v: unknown) => typeof v === 'string' && LOOK.test(v)

async function create(req: Request, env: Env, origin: string) {
  const b = await body(req, MAX_BODY)
  const problem = slugProblem(b?.slug)
  if (problem) fail(400, problem)
  if (!isLook(b.look)) fail(400, 'Pick a design.')
  // The editor makes the key and saves it before sending (publish in src/site/SiteEditor.tsx), so a publish whose reply
  // was lost (a weak signal during a 20 MB upload) can be sent again and get its own site back. A tab from before
  // that sends none and gets one made here.
  const key = typeof b.key === 'string' && KEY.test(b.key) ? b.key : makeKey()
  const again = await republished(env, b.slug, key)
  if (again) return again
  const ip = await ipOf(req, env)
  // ponytail: 5 new sites a day per IP; a shared office or college IP could hit it. Raise it if couples write in.
  // Checked here so a blocked publish uploads nothing, and again inside the insert, where publishes sent at once can't
  // all see the old count.
  const busy = () => fail(429, 'You have published several sites today. Please try again tomorrow, or edit the one you made.')
  if ((await count(env, 'SELECT COUNT(*) AS n FROM sites WHERE ip = ? AND created > ?', ip, Date.now() - DAY)) >= 5) busy()
  // Checked before anything is stored, so a mistyped email stops the publish rather than losing the contact.
  const reach = contactOf(b.contact)
  // The edit link is the only way back into a site, so a first publish needs an email to send it to.
  if (!reach.email) fail(400, 'Add your email so we can send you your edit link.')
  const { content, photos } = clean(b.content, () => false)
  const { added: saved } = await storePhotos(env, b.slug, origin, photos)
  const now = Date.now()
  let added = 0
  try {
    added = (
      await env.DB.prepare('INSERT INTO sites (slug, data, key_hash, ip, created, updated, source, heard, sample) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM sites WHERE ip = ? AND created > ?) < 5')
        .bind(b.slug, JSON.stringify({ look: b.look, content }), await sha256(key), ip, now, now, str(b.source, 60), str(b.heard, 30), sampleOf(b.sample), ip, now - DAY)
        .run()
    ).meta.changes
  } catch (e) {
    // Lost a race for the same slug (or a database hiccup): take this request's photos back out either way. The
    // winner may be this same publish sent twice, still uploading when the second one came.
    if (saved.length) await env.PHOTOS.delete(saved)
    if (!String(e).includes('UNIQUE')) throw e
    return (await republished(env, b.slug, key)) ?? fail(409, 'That address is taken. Try another.')
  }
  if (!added) {
    if (saved.length) await env.PHOTOS.delete(saved)
    busy()
  }
  // The site is already stored: a failed contact save or email must not turn the publish into an error (a retry would
  // find the address taken). The couple can add it again from the "Your website is live" panel.
  const { sent } = reach.email || reach.phone ? await saveContact(env, b.slug, key, reach, countryOf(req)).catch((e) => (console.error(`contact on publish: ${e}`), { sent: false })) : { sent: false }
  // The stored content comes back with the key, so the editor never needs a second request to keep it.
  return json({ slug: b.slug, key, look: b.look, content, updated: now, sent, due: themed(b.look, now) }, 201)
}

// The reply for a publish sent again: the stored site when this key made it (nothing is uploaded, stored or mailed a
// second time), null when there is no site at the address yet, and 409 when it is someone else's.
async function republished(env: Env, slug: string, key: string) {
  const s = await env.DB.prepare('SELECT data, key_hash, hidden, created, updated, premium, design_paid FROM sites WHERE slug = ?').bind(slug).first<{ data: string; key_hash: string; hidden: number; created: number; updated: number; premium: number; design_paid: number }>()
  if (!s) return null
  if (s.hidden || (await sha256(key)) !== s.key_hash) fail(409, 'That address is taken. Try another.')
  return json({ slug, key, ...JSON.parse(s.data), updated: s.updated, sent: false, due: !s.premium && !s.design_paid && themed(JSON.parse(s.data).look, s.created) })
}

async function update(req: Request, env: Env, slug: string, origin: string) {
  const s = await owner(req, env, slug)
  const b = await body(req, MAX_BODY)
  if (!isLook(b?.look)) fail(400, 'Pick a design.')
  // Saves carry the `updated` they started from. An edit link is meant to be shared, so another device may have saved
  // since: saving this older copy would undo those words and delete the photos it added. A tab opened before this
  // check sends none and is asked to reload too. Checked here, before any upload, and again inside the UPDATE.
  const changed = () => fail(409, 'This site was changed on another device. Reload to see the latest version.')
  if (b.updated !== s.updated) changed()
  const saved = new Set<string>((JSON.parse(s.data).content?.events ?? []).map((e: { date: string }) => e.date))
  // A photo is kept only if it is still in this site's folder: an old copy of the site can name ones since deleted.
  const have = new Set((await env.PHOTOS.list({ prefix: `${slug}/` })).objects.map((o) => o.key).filter((k) => !isGuestKey(slug, k)))
  const prefix = `${origin}/api/photo/`
  const { content, photos } = clean(b.content, (src) => src.startsWith(prefix) && have.has(src.slice(prefix.length)), saved, !!s.premium, s.keep_days)
  const fixed = s.premium ? await siteSetNames(env, slug) : ''
  if (fixed && pairKey(content.couple[0], content.couple[1]) !== fixed) fail(400, `${SET_NAMES} (${fixed.split('|').join(' & ')}).`)
  const { keep, added } = await storePhotos(env, slug, origin, photos)
  if (content.music?.startsWith(prefix)) keep.add(content.music.slice(prefix.length)) // the couple's own song
  const updated = Math.max(Date.now(), s.updated + 1) // always moves, even for two saves in one millisecond
  // The editor's sample-word labels: none left unhides a site being finished and lets a later warning come again.
  const sample = sampleOf(b.sample)
  const r = await env.DB.prepare(`UPDATE sites SET data = ?, updated = ?, sample = ?, hidden = CASE WHEN hidden = 3 AND ? = '' THEN 0 ELSE hidden END, sample_warned = CASE WHEN ? = '' THEN 0 ELSE sample_warned END WHERE slug = ? AND updated = ?`).bind(JSON.stringify({ look: b.look, content }), updated, sample, sample, sample, slug, s.updated).run()
  if (!r.meta.changes) {
    // Another save won while this one uploaded: only this request's own photos come out, never the other's.
    if (added.length) await env.PHOTOS.delete(added)
    changed()
  }
  // Delete photos the site no longer uses.
  const gone = [...have].filter((k) => !keep.has(k))
  if (gone.length) await env.PHOTOS.delete(gone)
  return json({ look: b.look, content, updated, finishing: s.hidden === 3 && !!sample, due: !s.premium && !s.design_paid && themed(b.look, s.created) })
}

// One photo, sent ahead of the save that uses it. A photo no save uses is deleted by the next save (update) or with the
// site. Until then they count toward a cap of three times MAX_PHOTOS in the folder (the site's own, one full save that
// never finished, and a full save after it), so an edit key can't fill R2; at the cap, unused photos over an hour old
// go first.
// ponytail: the cap is counted before the upload, so uploads sent at the same moment can pass it together (one batch
// over at most). Serialize per site (a Durable Object) if that is ever abused.
async function addPhoto(req: Request, env: Env, slug: string, origin: string) {
  const s = await owner(req, env, slug)
  const cap = 3 * (s.premium ? PREMIUM_PHOTOS : MAX_PHOTOS)
  const b = await body(req, MAX_PHOTO_BODY)
  if (typeof b?.src !== 'string' || !DATA_URL.test(b.src)) fail(400, 'That photo could not be read. Try a JPEG or PNG.')
  const listed = (await env.PHOTOS.list({ prefix: `${slug}/` })).objects.filter((o) => !isGuestKey(slug, o.key))
  if (listed.length >= cap) {
    const old = listed.filter((o) => !s.data.includes(o.key) && o.uploaded.getTime() < Date.now() - HOUR).map((o) => o.key)
    if (listed.length - old.length >= cap) fail(429, 'Too many photos are waiting to be saved. Try again in an hour.')
    await env.PHOTOS.delete(old)
  }
  const p = { src: b.src, small: b.src, alt: '', pos: 'center' }
  await storePhotos(env, slug, origin, [p])
  return json({ src: p.src }, 201)
}

// Guests' photos are kept in the site's folder as g-<16 hex> (a couple's own photos and songs never start with g), so the
// couple's save and upload clean-ups leave them alone and remove() takes them with the site.
const isGuestKey = (slug: string, key: string) => key.startsWith(`${slug}/g-`)

// A guest's photos on a Premium site (migrations/0022_guest_photos.sql). Guests send a photo at a time (the browser shrinks
// it first); it stays hidden until the couple approves it, or shows at once when they turned on guest_auto. The photo's
// file name is random, like the couple's own, so a held photo's link is known only to the guest who sent it and the couple.
async function guestPhotos(req: Request, env: Env, slug: string, id: string | undefined, origin: string) {
  const m = req.method
  if (!id && m === 'GET') {
    const s = await site(env, slug)
    const mine = await isOwner(req, s)
    if (!mine) letIn(req, s)
    const { results } = s.premium
      ? await env.DB.prepare(`SELECT id, file, name, at, approved FROM guest_photos WHERE slug = ? ${mine ? '' : 'AND approved = 1'} ORDER BY at DESC LIMIT ${MAX_GUEST_PHOTOS}`).bind(slug).all<{ id: number; file: string; name: string; at: number; approved: number }>()
      : { results: [] }
    return json({ auto: !!s.guest_auto, photos: results.map((r) => ({ id: r.id, name: r.name, at: r.at, approved: !!r.approved, src: `${origin}/api/photo/${slug}/${r.file}` })) })
  }
  if (!id && m === 'POST') {
    const s = await site(env, slug)
    letIn(req, s)
    if (!s.premium) fail(403, 'This wedding website is not taking guest photos.')
    const b = await body(req, MAX_PHOTO_BODY)
    const name = str(b?.name, 60).replace(/\s+/g, ' ')
    if (!name) fail(400, 'Add your name so the family knows whose photos these are.')
    if (isAbusive(name)) fail(400, 'Please use your real name.')
    const [, type, b64] = typeof b?.src === 'string' ? (b.src.match(DATA_URL) ?? []) : []
    if (!b64) return fail(400, 'That photo could not be read. Try a JPEG or PNG.')
    let bytes: Uint8Array
    try {
      const bin = atob(b64)
      bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    } catch {
      return fail(400, 'That photo could not be read. Try a JPEG or PNG.')
    }
    if (bytes.length > MAX_PHOTO_BYTES) fail(413, 'Each photo must be under 1.5 MB.')
    const file = `g-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${type === 'jpeg' ? 'jpg' : type}`
    const ip = await ipOf(req, env)
    const at = Date.now()
    // The site's cap and the hourly limit are counted inside the insert (one statement), so photos sent at once can't all
    // see the old count.
    const r = await env.DB.prepare('INSERT INTO guest_photos (slug, file, name, ip, at, approved) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM guest_photos WHERE slug = ?) < ? AND (SELECT COUNT(*) FROM guest_photos WHERE slug = ? AND ip = ? AND at > ?) < ?')
      .bind(slug, file, name, ip, at, s.guest_auto, slug, MAX_GUEST_PHOTOS, slug, ip, at - HOUR, GUEST_PHOTOS_HOUR)
      .run()
    if (!r.meta.changes) {
      if ((await count(env, 'SELECT COUNT(*) AS n FROM guest_photos WHERE slug = ?', slug)) >= MAX_GUEST_PHOTOS) fail(429, 'This album is full. The family can make room by removing some photos.')
      fail(429, 'You have sent a lot of photos already. Please try again in an hour.')
    }
    try {
      await env.PHOTOS.put(`${slug}/${file}`, bytes, { httpMetadata: { contentType: `image/${type}` } })
    } catch (e) {
      await env.DB.prepare('DELETE FROM guest_photos WHERE id = ?').bind(r.meta.last_row_id).run()
      throw e
    }
    return json({ ok: true, shown: !!s.guest_auto }, 201)
  }
  const s = await owner(req, env, slug)
  if (!id && m === 'PUT') {
    premiumOnly(s)
    const b = await body(req)
    await env.DB.prepare('UPDATE sites SET guest_auto = ? WHERE slug = ?').bind(b?.auto === true ? 1 : 0, slug).run()
    return json({ auto: b?.auto === true })
  }
  const n = Number(id)
  const row = Number.isInteger(n) ? await env.DB.prepare('SELECT file FROM guest_photos WHERE slug = ? AND id = ?').bind(slug, n).first<{ file: string }>() : null
  if (!row) return fail(404, 'That photo is not there.')
  if (m === 'PUT') {
    const b = await body(req)
    await env.DB.prepare('UPDATE guest_photos SET approved = ? WHERE slug = ? AND id = ?').bind(b?.approved === true ? 1 : 0, slug, n).run()
    return json({ approved: b?.approved === true })
  }
  if (m === 'DELETE') {
    // The file first: if that fails the row stays and the couple can try again, instead of leaving a file with no row.
    await env.PHOTOS.delete(`${slug}/${row.file}`)
    await env.DB.prepare('DELETE FROM guest_photos WHERE slug = ? AND id = ?').bind(slug, n).run()
    return json({ ok: true })
  }
  return fail(404, 'Not found.')
}

// A photo, or a couple's own song. Songs are asked for in parts (Range), and Safari plays audio only from a server
// that answers those with 206.
async function photo(req: Request, env: Env, slug: string, file: string) {
  // A deleted or taken-down site's photos go with it. A site being finished (hidden = 3) still serves them: the owner's
  // editor loads them with no key, and their names are random.
  await site(env, slug, true)
  const ranged = req.headers.has('Range')
  const obj = await env.PHOTOS.get(`${slug}/${file}`, ranged ? { range: req.headers } : {})
  if (!obj) return fail(404, 'Not found.')
  const headers: Record<string, string> = { 'Content-Type': obj.httpMetadata?.contentType ?? 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' }
  const r = obj.range as { offset?: number; length?: number; suffix?: number } | undefined
  if (!ranged || !r) return new Response(obj.body, { headers })
  const start = r.suffix !== undefined ? obj.size - r.suffix : (r.offset ?? 0)
  const end = start + (r.length ?? obj.size - start) - 1
  return new Response(obj.body, { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${obj.size}` } })
}

async function bless(req: Request, env: Env, slug: string) {
  letIn(req, await site(env, slug))
  const b = await body(req)
  const name = str(b?.name, 60)
  const text = str(b?.text, 280)
  if (!name || !text) fail(400, 'Add your name and a few words before you post.')
  if (isAbusive(`${name} ${text}`)) fail(400, 'Please keep your blessing kind.')
  const ip = await ipOf(req, env)
  const at = Date.now()
  // ponytail: 30 an hour per network per site. Guests at the venue share Wi-Fi or a carrier's address, so 5 blocked
  // real guests; per-browser limits would need a token. The count is inside the insert (one statement), so posts sent
  // at once can't all see the old count.
  const r = await env.DB.prepare('INSERT INTO blessings (slug, name, text, ip, at) SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM blessings WHERE slug = ? AND ip = ? AND at > ?) < 30')
    .bind(slug, name, text, ip, at, slug, ip, at - HOUR)
    .run()
  if (!r.meta.changes) fail(429, 'You have posted several blessings already. Please try again later.')
  return json({ id: r.meta.last_row_id, name, text, at }, 201)
}

// A guest's reply from the site, or (with the edit key) one the couple got by phone or WhatsApp and noted themselves:
// marked `by: 'couple'`, not rate limited, and allowed a bigger family than a guest may claim online.
// The food choices a Premium site's RSVP offers (FOODS in src/site/shared.tsx).
const FOODS = ['veg', 'jain', 'satvik', 'nonveg']
async function rsvp(req: Request, env: Env, slug: string) {
  const couple = req.headers.has('Authorization')
  const s = couple ? await owner(req, env, slug) : await site(env, slug)
  if (!couple) letIn(req, s)
  const b = await body(req)
  const r = {
    name: str(b?.name, 60),
    side: ['a', 'b', 'both'].includes(b?.side) ? b.side : 'both',
    events: arr(b?.events, 8, (x) => str(x, 8)),
    party: Math.min(couple ? 50 : 8, Math.max(1, Math.round(Number(b?.party)) || 1)),
    // Of the party, how many are children, and what they eat (Premium sites ask; anything else is dropped).
    kids: 0,
    food: s.premium && FOODS.includes(b?.food) ? (b.food as string) : undefined,
    note: str(b?.note, 200),
    // The guest's browser id, so the couple sees a changed reply replace the old one.
    guest: !couple && typeof b?.guest === 'string' && /^[a-z0-9-]{8,40}$/i.test(b.guest) ? b.guest : '',
    ...(couple && { by: 'couple' }),
  }
  if (!r.name) fail(400, couple ? "Add the guest's name." : 'Add your name so the families know who is coming.')
  r.kids = s.premium ? Math.min(r.party - 1, Math.max(0, Math.round(Number(b?.kids)) || 0)) : 0
  const ip = await ipOf(req, env)
  const at = Date.now()
  // 20 an hour per network for guests, counted inside the insert (see bless); none for the couple.
  const done = await env.DB.prepare('INSERT INTO rsvps (slug, data, ip, at) SELECT ?, ?, ?, ? WHERE ? OR (SELECT COUNT(*) FROM rsvps WHERE slug = ? AND ip = ? AND at > ?) < 20')
    .bind(slug, JSON.stringify(r), ip, at, couple ? 1 : 0, slug, ip, at - HOUR)
    .run()
  if (!done.meta.changes) fail(429, 'Too many replies from here. Please try again later.')
  return json({ id: done.meta.last_row_id, ...r }, 201)
}

async function report(req: Request, env: Env, slug: string) {
  if (!(await env.DB.prepare('SELECT 1 FROM sites WHERE slug = ?').bind(slug).first())) fail(404, 'There is no wedding website at this address.')
  const b = await body(req)
  const reason = str(b?.reason, 500)
  if (!reason) fail(400, 'Tell us what is wrong with this site.')
  const ip = await ipOf(req, env)
  const at = Date.now()
  // 5 a day per network, counted inside the insert (see bless).
  const done = await env.DB.prepare('INSERT INTO reports (slug, reason, ip, at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM reports WHERE ip = ? AND at > ?) < 5')
    .bind(slug, reason, ip, at, ip, at - DAY)
    .run()
  if (!done.meta.changes) fail(429, 'Thank you, we already have your reports.')
  return json({ ok: true }, 201)
}

// Reviews of ShaadiTemplate for the home page: best first (most stars, then ones with words, then newest), as
// src/Reviews.tsx showed them from Firestore. Browsers and caches may keep the list 5 minutes; the page reloads it
// past the cache right after a guest posts, so their own review shows.
async function reviews(env: Env) {
  const { results } = await env.DB.prepare(
    "SELECT stars, name, text, strftime('%Y-%m-%dT%H:%M:%fZ', at / 1000.0, 'unixepoch') AS created FROM reviews WHERE approved = 1 ORDER BY stars DESC, text != '' DESC, at DESC LIMIT 200",
  ).all()
  return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } })
}

// The checks the Firestore rules made (stars 1 to 5, name up to 40, text up to 500), plus the kindness filter.
const MAX_REVIEWS_A_DAY = 100
async function review(req: Request, env: Env) {
  const b = await body(req)
  const stars = b?.stars
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail(400, 'Choose from 1 to 5 stars.')
  const name = str(b?.name, 40) || 'Anonymous'
  const text = str(b?.text, 500)
  if (isAbusive(`${name} ${text}`)) fail(400, 'Please keep your review kind.')
  const ip = await ipOf(req, env)
  const at = Date.now()
  // ponytail: 3 a day per network and 100 a day in all, counted inside the insert (see bless). Shared Wi-Fi shares the
  // 3; the site-wide cap stops a flood from many networks, at the cost of real reviews on such a day.
  const done = await env.DB.prepare(
    'INSERT INTO reviews (stars, name, text, ip, at) SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM reviews WHERE ip = ? AND at > ?) < 3 AND (SELECT COUNT(*) FROM reviews WHERE at > ?) < ?',
  )
    .bind(stars, name, text, ip, at, ip, at - DAY, at - DAY, MAX_REVIEWS_A_DAY)
    .run()
  if (!done.meta.changes) fail(429, 'Thank you, we already have your reviews. Please try again tomorrow.')
  return json({ ok: true }, 201)
}

// Saves how to reach the couple. A new email address gets the edit link, so a lost link can be found again.
async function contact(req: Request, env: Env, slug: string) {
  await owner(req, env, slug)
  const reach = contactOf(await body(req))
  return json({ ok: true, ...(await saveContact(env, slug, req.headers.get('Authorization')!.replace(/^Bearer /, ''), reach, countryOf(req))) })
}

// Card contacts go a year after they were given, unless the family ticked "send me new designs and offers". Unsubscribes
// go a year after the unsubscribe (privacy.html#cards).
async function expireCards(env: Env) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM card_contacts WHERE marketing = 0 AND at < ?').bind(Date.now() - 365 * DAY),
    env.DB.prepare('DELETE FROM unsubscribes WHERE at < ?').bind(Date.now() - 365 * DAY),
    // A queued card link (0009_card_queue.sql) is never kept past 3 days, even if no night had room to send it.
    env.DB.prepare("UPDATE card_contacts SET draft = '' WHERE draft != '' AND at < ?").bind(Date.now() - 3 * DAY),
  ])
}

// Card links that waited for room (cardContact): each is tried once, oldest first, with what is left of the day's
// MAX_CARD_MAILS after the night's other emails, and its draft is cleared either way. A sent one counts from now
// (at moves to the send time), so today's own requests see it in the day's count.
async function cardQueue(env: Env) {
  const now = Date.now()
  const room = MAX_CARD_MAILS - (await count(env, 'SELECT COUNT(*) AS n FROM card_contacts WHERE sent = 1 AND at > ?', now - DAY))
  if (room <= 0) return
  const { results } = await env.DB.prepare("SELECT id, email, template, draft, country, paid FROM card_contacts WHERE draft != '' ORDER BY at LIMIT ?")
    .bind(room)
    .all<{ id: number; email: string; template: string; draft: string; country: string; paid: number }>()
  for (const r of results) {
    const m = cardMail(env.SITE_URL, `${env.SITE_URL}/?utm_source=email&utm_medium=email&utm_campaign=card_link&utm_content=button#draft=${r.draft}`, r.template, r.country, !!r.paid)
    const sent = await mail(env, r.email, 'Your card is saved: open it to keep editing', m.text, m.html)
    await env.DB.prepare(`UPDATE card_contacts SET draft = ''${sent ? ', sent = 1, at = ?' : ''} WHERE id = ?`).bind(...(sent ? [now] : []), r.id).run()
  }
  if (results.length) console.log(`card queue: ${results.length} tried`)
}

// Card-link emails the whole site may send in a day, so rotating addresses can't turn this into a mailer. Brevo's free
// plan allows 300 a day (Resend's 100 and Mailjet's 200 more when the one before is out) across every email we send.
const MAX_CARD_MAILS = 150

// A draft code as the editor makes it (src/draftLink.ts): deflated or plain JSON of a version 2 invite. Anything else is
// not mailed, so the endpoint can't carry arbitrary text in our link. A deflated code is inflated to 200 KB at most: 40,000
// characters of deflated spaces would inflate to about 29 MB.
async function isDraft(code: string) {
  try {
    const bytes = Uint8Array.from(atob(code.slice(1).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    const raw = code[0] === 'z' ? await readUpTo(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')), 200_000) : bytes
    if (!raw) return false
    const inv = JSON.parse(new TextDecoder().decode(raw))
    return inv?.version === 2 && typeof inv.templateId === 'string' && /^[a-z0-9-]{1,60}$/.test(inv.templateId) && Array.isArray(inv.pages) && inv.pages.length > 0 && inv.pages.length <= 20
  } catch {
    return false
  }
}

// A family making a card leaves an email (and optionally a WhatsApp number) before downloading. The email gets the
// draft link (src/draftLink.ts) so they can keep editing on any device; the link is built here from the draft code alone, so this
// can only ever mail a link to our own site. The draft (the card's words) is mailed and not stored, unless the day's
// emails are used up or the send fails: then it waits (queued) for one try in the nightly run (cardQueue), at most 3 days.
async function cardContact(req: Request, env: Env) {
  const b = await body(req, 50_000)
  const { email, phone, marketing } = contactOf(b)
  if (!email) fail(400, 'Add your email to get the link.')
  const template = typeof b?.template === 'string' && /^[a-z0-9-]{1,40}$/.test(b.template) ? b.template : ''
  const paid = b?.paid === true // the card's download was paid for (a client claim, used only to choose an email offer)
  const draft = typeof b?.draft === 'string' && b.draft.length <= 40_000 && /^[zj][A-Za-z0-9_-]+$/.test(b.draft) ? b.draft : ''
  const ip = await ipOf(req, env)
  // ponytail: 20 an hour per network, 5 links a day per address and MAX_CARD_MAILS a day in all. Someone rotating
  // networks can still send a few links to strangers (each only a real card draft on our site); add Turnstile if
  // that shows up in the sent counts.
  // The row goes in first (the network limit counted inside the insert) and the other limits count it too, so tries
  // sent at once can't all see the old counts.
  const now = Date.now()
  const row = await env.DB.prepare('INSERT INTO card_contacts (email, phone, marketing, template, ip, at, sent, paid) SELECT ?, ?, ?, ?, ?, ?, 0, ? WHERE (SELECT COUNT(*) FROM card_contacts WHERE ip = ? AND at > ?) < 20')
    .bind(email, phone, marketing ? 1 : 0, template, ip, now, paid ? 1 : 0, ip, now - HOUR)
    .run()
  if (!row.meta.changes) fail(429, 'Too many tries. Please try again later.')
  const id = row.meta.last_row_id
  // tried: this request holds one of today's sends (as in saveContact), so a local run without BREVO_API_KEY can
  // still tell. The day's send is taken in one statement (sent = 1 only while fewer than MAX_CARD_MAILS are), and
  // handed back if the email fails.
  let tried = false
  let sent = false
  let queued = false
  // Only rows up to this one count, so the address's first 5 of the day send even when many tries land at once
  // (counting every row let all 30 of a burst see 30 and none send).
  if (draft && (await count(env, 'SELECT COUNT(*) AS n FROM card_contacts WHERE email = ? AND at > ? AND id <= ?', email, now - DAY, id)) <= 5 && (await isDraft(draft))) {
    const held = await env.DB.prepare('UPDATE card_contacts SET sent = 1 WHERE id = ? AND (SELECT COUNT(*) FROM card_contacts WHERE sent = 1 AND at > ?) < ?').bind(id, now - DAY, MAX_CARD_MAILS).run()
    tried = held.meta.changes === 1
    if (tried) {
      const m = cardMail(env.SITE_URL, `${env.SITE_URL}/?utm_source=email&utm_medium=email&utm_campaign=card_link&utm_content=button#draft=${draft}`, template, countryOf(req), paid)
      sent = await mail(env, email, 'Your card is saved: open it to keep editing', m.text, m.html)
    }
    // Not sent now (no room today, or the send failed): it waits for the nightly run. Only the address's latest card
    // waits, so a family downloading five times gets one email, of their newest edits.
    const older = env.DB.prepare("UPDATE card_contacts SET draft = '' WHERE email = ? AND id != ? AND draft != ''").bind(email, id)
    if (sent) await older.run()
    else {
      await env.DB.batch([older, env.DB.prepare('UPDATE card_contacts SET sent = 0, draft = ?, country = ? WHERE id = ?').bind(draft, countryOf(req), id)])
      queued = true
    }
  }
  return json({ ok: true, tried, sent, queued }, 201)
}

type Reach = { email: string; phone: string; marketing: boolean }

// A couple's email and WhatsApp number as sent (both optional), checked.
function contactOf(b: any): Reach {
  const email = str(b?.email, 120).toLowerCase()
  const phone = str(b?.phone, 30).replace(/[\s()-]/g, '')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail(400, 'Check your email address.')
  if (phone && !/^\+?\d{8,15}$/.test(phone)) fail(400, 'Check your WhatsApp number. Use only digits, with the country code if you like.')
  return { email, phone, marketing: b?.marketing === true }
}

// Stores how to reach the couple; a new email gets the edit link.
async function saveContact(env: Env, slug: string, key: string, { email, phone, marketing }: Reach, country: string) {
  const old = await env.DB.prepare('SELECT email, sent FROM contacts WHERE slug = ?').bind(slug).first<{ email: string; sent: number }>()
  // Clearing both blanks the row rather than deleting it, so the count of edit-link emails sent stays.
  const now = Date.now()
  await env.DB.prepare(
    'INSERT INTO contacts (slug, email, phone, marketing, at, notified) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO UPDATE SET email = excluded.email, phone = excluded.phone, marketing = excluded.marketing, at = excluded.at',
  )
    .bind(slug, email, phone, (email || phone) && marketing ? 1 : 0, now, now)
    .run()
  // The same address saved again (a repeat save) is not mailed again.
  return email && email !== old?.email ? mailEditLink(env, slug, email, key, country, 'Your wedding website edit link') : { tried: false, sent: false }
}

// Mails the edit link, as one of the site's MAX_SENT edit-link emails: taken before sending (one statement, so saves
// sent at once can't all pass) and handed back if the email fails. tried: one was taken.
async function mailEditLink(env: Env, slug: string, email: string, key: string, country: string, subject: string) {
  const tried = (await env.DB.prepare('UPDATE contacts SET sent = sent + 1 WHERE slug = ? AND sent < ?').bind(slug, MAX_SENT).run()).meta.changes === 1
  let sent = false
  if (tried) {
    const live = `${env.SITE_URL}/w/${slug}`
    const st = await env.DB.prepare('SELECT data, created, premium, design_paid FROM sites WHERE slug = ?').bind(slug).first<{ data: string; created: number; premium: number; design_paid: number }>()
    const m = siteMail(env.SITE_URL, live, `${live}/edit#${key}`, country, !!st && !st.premium && !st.design_paid && themed(JSON.parse(st.data).look, st.created))
    sent = await mail(env, email, subject, m.text, m.html)
    if (!sent) await env.DB.prepare('UPDATE contacts SET sent = sent - 1 WHERE slug = ?').bind(slug).run()
  }
  return { tried, sent }
}

// A new edit key for a site whose link went somewhere it shouldn't: the old key stops working at once. The new link
// is mailed when the couple left an email (within MAX_SENT), so it can be found again.
async function rekey(req: Request, env: Env, slug: string) {
  const s = await owner(req, env, slug)
  const key = makeKey()
  // Against the hash just checked, so two devices changing it at once can't both think they hold the new one.
  const r = await env.DB.prepare('UPDATE sites SET key_hash = ? WHERE slug = ? AND key_hash = ?').bind(await sha256(key), slug, s.key_hash).run()
  if (!r.meta.changes) fail(403, 'This edit link is not right. Open the full link from your email.')
  const c = await env.DB.prepare('SELECT email FROM contacts WHERE slug = ?').bind(slug).first<{ email: string }>()
  const mailed = c?.email ? await mailEditLink(env, slug, c.email, key, countryOf(req), 'Your new wedding website edit link').catch((e) => (console.error(`new key mail: ${e}`), { tried: false, sent: false })) : { tried: false, sent: false }
  return json({ key, ...mailed })
}

/* ---------- the card-link and edit-link emails ---------- */

// The emails a family gets with their card link or website edit link: the link behind one button, then the paid offers
// and the print guide. Prices are in rupees for India and its neighbours and dollars elsewhere (as on the site). No Amazon links: Amazon's
// affiliate terms forbid them in emails, so India and the US get a block pointing at the print guide's shopping list,
// where their own store's links are (src/Editor.tsx picks the same two countries). Every link is our own site, tagged
// for analytics (utm_source=email). Slugs and templates are checked ([a-z0-9-]), keys are hex and draft links are built
// from a checked code, so nothing here needs escaping.
type Mail = { campaign: string; title: string; preheader: string; intro: string; link: string; button: string; note: string; reason: string; country: string; template?: string; website?: boolean; paid?: boolean }

function cardMail(site: string, link: string, template: string, country: string, paid = false) {
  return richMail(site, {
    campaign: 'card_link',
    title: 'Your card is saved',
    preheader: 'Open your card on any phone or computer to keep editing it.',
    intro: 'Open it on any phone or computer to pick up where you left off. Photos stay on the device you added them on, so add them again there.',
    link,
    button: 'Keep editing my card',
    note: 'Keep this email private: anyone with the link can see your card’s words.',
    reason: 'you asked for your card link',
    template,
    website: true,
    paid,
    country,
  })
}

// due: a paid design not paid yet, so guests can't open it: the email says so instead of "live".
function siteMail(site: string, live: string, link: string, country: string, due = false) {
  return richMail(site, {
    campaign: 'edit_link',
    title: due ? 'Your wedding website is saved' : 'Your wedding website is live',
    preheader: 'Your secret edit link: open it to change your site and see who has replied.',
    intro: `Your website: <a href="${live}" style="color:#4a0e1c;">${live.replace(/^https?:\/\//, '')}</a>.${due ? ` Your design is a paid one (${['IN', 'PK', 'NP', 'BD', 'LK', 'BT', 'MV'].includes(country) ? '₹49' : '$4'}): guests can open the site once you pay in your edit link.` : ''} Open your secret edit link to change it and see who has replied. We will email you here once a day when guests reply, and once before your site is deleted.`,
    link,
    button: 'Edit my website',
    note: 'Keep this email private: anyone with the link can change your site.',
    reason: 'you made a wedding website',
    country,
  })
}

function richMail(site: string, m: Mail) {
  const tag = (path: string, content: string) => `${site}/${path}${path.includes('?') ? '&' : '?'}utm_source=email&utm_medium=email&utm_campaign=${m.campaign}&utm_content=${content}`
  const template = m.template ?? ''
  const name = template.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  const design = template ? `&design=${template}` : ''
  const india = m.country === 'IN'
  // Rupees in India and its neighbours, dollars elsewhere: the same countries as RUPEES in src/Editor.tsx.
  const price = (inr: string, usd: string) => (['IN', 'PK', 'NP', 'BD', 'LK', 'BT', 'MV'].includes(m.country) ? inr : usd)
  const offers: [string, string, string, string][] = [
    ...(m.website ? [['Free wedding website', 'Every function with its venue map, guests’ RSVPs, and a link of its own for each function. Free, with no login.', 'Make your website', tag('websites/', 'website')] as [string, string, string, string]] : []),
    // A paid card's email leads with the full set (the same line and price as the editor's note after a download).
    m.paid
      ? ['Want the full set designed to match?', `Made for you: every card in your family's language, in the same style. ${price('₹999', '$49')}, and you pay only after you approve the proof.`, 'See how it works', tag(`made-for-you.html?size=set&from=email_paid${design}`, 'made_for_you')]
      : ['We make it for you', `Send the names and dates on WhatsApp and we set every page in your language. From ${price('₹499', '$19')}, and you pay only after you approve the proof.`, 'See how it works', tag(`made-for-you.html?from=email${design}`, 'made_for_you')],
    ['Check before you print', `Send us your PDF and we read every name, date and venue, and send you a list of fixes within 24 hours. ${price('₹199', '$9')}, paid after you get the list.`, 'Get it checked', tag(`made-for-you.html?plan=check&from=email${design}`, 'check')],
    ['Printing and sharing', 'Paper, size and how to send your card on WhatsApp so it stays sharp.', 'Read the guide', tag('guides/print-and-share-wedding-cards.html', 'print_guide')],
    ...(india || m.country === 'US'
      ? [['Envelopes and paper we recommend', `The A7 envelopes and heavy card paper we suggest for printing at home, on ${india ? 'Amazon India' : 'Amazon US'}.`, 'See the list', tag('guides/print-and-share-wedding-cards.html', 'shop') + '#printing-at-home'] as [string, string, string, string]]
      : []),
  ]
  // A chai tip for India (until Razorpay approves international cards): our Razorpay Payment Page, same as CHAI_URL in src/Editor.tsx.
  const tip = india && CHAI_URL ? `Liked it? Buy us a chai, ₹51 by UPI or card: ${CHAI_URL}` : ''
  const plainIntro = m.intro.replace(/<a href="([^"]+)"[^>]*>[^<]*<\/a>/g, '$1')
  const text = [
    `${m.title}. ${plainIntro}`,
    m.link,
    m.note,
    ...offers.map(([h, p, , url]) => `${h}: ${p}\n${url}`),
    ...(tip ? [tip] : []),
    `ShaadiTemplate, free Indian wedding invitations in your family’s language. You got this email because ${m.reason} on ${site.replace(/^https?:\/\//, '')}.`,
  ].join('\n\n')
  const serif = "Georgia, 'Times New Roman', serif"
  const sans = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${m.title}</title></head>
<body style="margin:0;padding:0;background:#f7edea;">
<div style="display:none;max-height:0;overflow:hidden;">${m.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7edea;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffaf6;border:1px solid #e6d3b0;border-radius:12px;overflow:hidden;">
<tr><td style="background:#4a0e1c;padding:18px 28px;font-family:${serif};font-size:22px;font-style:italic;color:#d8b56c;">ShaadiTemplate</td></tr>
<tr><td style="padding:32px 28px 8px;font-family:${serif};color:#2b1418;">
<h1 style="margin:0 0 12px;font-size:28px;font-weight:normal;line-height:1.25;">${m.title}</h1>
<p style="margin:0;font-family:${sans};font-size:16px;line-height:1.6;color:#5a4448;">${m.intro}</p>
</td></tr>
${template ? `<tr><td style="padding:20px 28px 0;"><a href="${m.link}"><img src="${site}/og/templates-${template}.jpg" width="504" alt="${name}" style="display:block;width:100%;max-width:504px;height:auto;border-radius:8px;border:1px solid #e6d3b0;"></a></td></tr>` : ''}
<tr><td align="center" style="padding:24px 28px 8px;">
<a href="${m.link}" style="display:inline-block;background:#4a0e1c;color:#f7edea;font-family:${sans};font-size:16px;font-weight:600;text-decoration:none;padding:14px 32px;border-radius:999px;">${m.button}</a>
</td></tr>
<tr><td align="center" style="padding:4px 28px 28px;font-family:${sans};font-size:13px;line-height:1.5;color:#8a7478;">${m.note}</td></tr>
<tr><td style="padding:0 28px;"><div style="border-top:1px solid #e6d3b0;"></div></td></tr>
<tr><td style="padding:24px 28px 4px;font-family:${serif};font-size:20px;color:#2b1418;">While you plan the wedding</td></tr>
${offers
  .map(
    ([h, p, cta, url]) => `<tr><td style="padding:12px 28px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7edea;border-radius:8px;"><tr><td style="padding:16px 18px;">
<p style="margin:0 0 4px;font-family:${serif};font-size:17px;color:#4a0e1c;">${h}</p>
<p style="margin:0 0 10px;font-family:${sans};font-size:14px;line-height:1.55;color:#5a4448;">${p}</p>
<a href="${url}" style="font-family:${sans};font-size:14px;font-weight:600;color:#4a0e1c;text-decoration:underline;">${cta} →</a>
</td></tr></table></td></tr>`,
  )
  .join('\n')}
${tip ? `<tr><td align="center" style="padding:24px 28px 0;font-family:${sans};font-size:14px;line-height:1.5;color:#5a4448;"><p style="margin:0 0 6px;font-family:${serif};font-size:18px;color:#4a0e1c;">Liked it? Buy us a chai</p><p style="margin:0;font-size:13px;color:#8a7478;"><a href="${CHAI_URL}" style="color:#4a0e1c;">Pay ₹51 by UPI or card</a></p></td></tr>` : ''}
<tr><td style="padding:24px 28px 28px;font-family:${sans};font-size:12px;line-height:1.6;color:#8a7478;">
<a href="https://www.instagram.com/shaaditemplate/" style="color:#4a0e1c;">Instagram</a> &middot; <a href="https://in.pinterest.com/shaaditemplate/" style="color:#4a0e1c;">Pinterest</a> &middot; <a href="${tag('templates/', 'all_designs')}" style="color:#4a0e1c;">All designs</a><br>
Free Indian wedding invitations in your family’s language. You got this email because ${m.reason} on shaaditemplate.com. &copy; 2026 ShaadiTemplate.
</td></tr>
</table></td></tr></table></body></html>`
  return { text, html }
}
