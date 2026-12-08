// Google Analytics 4 (traffic, countries, engagement time, funnels, errors) and Microsoft Clarity (heatmaps,
// session recordings, rage clicks, JS errors). IDs come from .env.production, so dev and preview builds
// without it send nothing. Both IDs are public by design; they are not secrets.
const GA = import.meta.env.VITE_GA_ID as string | undefined
const CLARITY = import.meta.env.VITE_CLARITY_ID as string | undefined

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
    clarity?: Gtag
  }
}

// EEA, UK and Switzerland need consent before analytics or ad cookies. Until a consent banner (AdSense's
// "Privacy & messaging") grants it, GA sends cookieless pings there and everyone else is measured normally.
const CONSENT_REGIONS = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ')

// The address as analytics may see it: never with a wedding website's edit key (App.tsx takes it off on arrival;
// this covers both shapes a link can carry it in, should one slip through).
// Nor with a guest pass's name and functions (?guest=…&events=…, site/bespoke/Themed.tsx), nor a card draft sent as a
// link (#draft=…, draftLink.ts).
const href = () => {
  const u = new URL(location.href.replace(/\?k=[a-f0-9]+|(\/w\/[a-z0-9-]+\/edit\/?)#.*|#draft=.*/, '$1'))
  // Also a Premium site's guest password (p, site/HostedSite.tsx) and Razorpay's payment ids on the way back from paying.
  const drop = [...u.searchParams.keys()].filter((k) => ['guest', 'events', 'p', 'unlock'].includes(k) || k.startsWith('razorpay_'))
  if (!drop.length) return u.href
  for (const k of drop) u.searchParams.delete(k)
  return u.href
}

// An app's own browser (Instagram, Facebook, Line, Android WebView), where downloads and some APIs fail.
export const IN_APP = typeof navigator !== 'undefined' && /\b(Instagram|FBAN|FBAV|Line)\b|; wv\)/.test(navigator.userAgent)

const load = (src: string) => document.head.appendChild(Object.assign(document.createElement('script'), { async: true, src }))

export function track(name: string, params: Record<string, unknown> = {}) {
  window.gtag?.('event', name, params)
  window.clarity?.('event', name)
  // Tag the recording with the card design (Clarity filters: Custom filters > Customised tags > template), since the
  // editor's address is only #edit and its text is masked.
  if (params.template) window.clarity?.('set', 'template', String(params.template))
}

// A confirmed payment (the Worker asked Razorpay): pay_done plus GA4's recommended `purchase`, once per payment link id
// per browser (a reload, the Pay again path or a second tab never repeats it). value is in the main currency unit.
// Razorpay's return starts a new GA session, so the source this browser first came from rides along as first_source.
export function paid(id: string, item: string, kind: string, value: number, currency: 'INR' | 'USD', extra: Record<string, unknown> = {}) {
  try {
    if (localStorage.getItem(`ga_paid:${id}`)) return false
    localStorage.setItem(`ga_paid:${id}`, '1')
  } catch {
    /* storage off: a repeat is possible, but only a repeat of this one send */
  }
  let first_source = ''
  try {
    first_source = localStorage.getItem('source') ?? ''
  } catch {
    /* none */
  }
  const p = { ...extra, kind, item_id: item, value, currency, transaction_id: id, first_source }
  track('pay_done', p)
  track('purchase', { ...p, items: [{ item_id: item, item_name: item, item_category: kind, price: value, quantity: 1 }] })
  return true
}

// Visiting any page with ?notrack turns analytics off in this browser (so the owner's own devices are not counted);
// ?track turns it back on. Stored per browser, so it holds on any network but is lost if site data is cleared.
// public/analytics.js has the same check for the static pages.
function optedOut() {
  try {
    const q = new URLSearchParams(location.search)
    if (q.has('notrack')) localStorage.setItem('notrack', '1')
    if (q.has('track')) localStorage.removeItem('notrack')
    return localStorage.getItem('notrack') === '1'
  } catch {
    return false
  }
}

// Where this browser first came from: the link's utm_source, else the site that sent it ("l.instagram.com" is kept
// as "instagram.com"), else "wedding-site" for a couple's site, else "direct". Kept once, and sent with a wedding website when it is published so the owner's
// dashboard shows which channel brought each couple. public/analytics.js keeps it on the static pages too.
export function rememberSource() {
  try {
    if (localStorage.getItem('source')) return
    const ref = document.referrer && new URL(document.referrer).hostname.replace(/^(www|l|lm|m|out)\./, '')
    // A first visit to a couple's site (a guest, usually from a WhatsApp link that carries no referrer) counts as one.
    const from = new URLSearchParams(location.search).get('utm_source') || (ref && ref !== location.hostname.replace(/^www\./, '') ? ref : /^\/w\/[^/]+\/?$/.test(location.pathname) ? 'wedding-site' : 'direct')
    localStorage.setItem('source', from.slice(0, 60))
  } catch {
    /* storage blocked: the site goes without a source */
  }
}

export function initAnalytics() {
  rememberSource()
  // Only the live domain counts (a local `vite preview` build has the IDs too), like public/analytics.js.
  if (optedOut() || !/(^|\.)shaaditemplate\.com$/.test(location.hostname)) return
  if (GA) {
    window.dataLayer = window.dataLayer || []
    // gtag must push the arguments object itself, not an array.
    window.gtag = function () {
      window.dataLayer!.push(arguments)
    }
    const denied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }
    window.gtag('consent', 'default', { ...denied, region: CONSENT_REGIONS })
    window.gtag('js', new Date())
    // GA sends the first page view itself (it ignored send_page_view: false and double-counted every load).
    // Pages changed in place (#edit, /websites/...) don't count as page changes to GA, so those are sent by hand.
    window.gtag('config', GA, { page_location: href() })
    load(`https://www.googletagmanager.com/gtag/js?id=${GA}`)
    let last = href()
    const page = () => {
      if (href() === last) return // a hash change fires both events
      last = href()
      window.gtag!('set', { page_location: last })
      track('page_view', { page_location: last, page_title: document.title })
    }
    addEventListener('hashchange', page)
    addEventListener('popstate', page)
  }
  if (CLARITY) {
    window.clarity = function () {
      ;((window.clarity as unknown as { q?: unknown[] }).q ||= []).push(arguments)
    }
    load(`https://www.clarity.ms/tag/${CLARITY}`)
  }
  if (GA || CLARITY) {
    // GA keeps 100 characters of a parameter: the error's name and message, then the file's name and line (from the
    // stack for a failed promise), then where it happened. Errors from the editor's preview frame start with "preview:".
    // Other sites' scripts (GA, Clarity, in-app browsers) reach us only as "Script error." with no file: nothing to act
    // on, so they are not counted. Nor are scripts an app's in-app browser runs inside the page from a file of its own
    // (Android's "Java object is gone" from navigation_performance_logger_android), errors or failed promises alike:
    // only those thrown from this site's own files count. `inapp` (in Clarity too) says whether an app's browser ran it.
    const where = top === self ? '' : 'preview: '
    const frame = (stack = '') => stack.match(/(https?:\/\/[^\s)]+):(\d+):\d+/)
    const report = (msg: string, file = '', line = 0) => {
      const description = `${where}${msg} @ ${file.split('/').pop()?.split('?')[0]}:${line} ${location.pathname}`.slice(0, 100)
      track('exception', { description, fatal: false, inapp: IN_APP })
      window.clarity?.('set', 'exception', description)
    }
    const ours = (file: string) => {
      try {
        return new URL(file).origin === location.origin
      } catch {
        return false
      }
    }
    addEventListener('error', (e) => ours(e.filename) && report(e.error instanceof Error ? `${e.error.name}: ${e.error.message}` : e.message, e.filename, e.lineno))
    addEventListener('unhandledrejection', (e) => {
      const r = e.reason
      const at = frame(r instanceof Error ? r.stack : '')
      if (at && ours(at[1])) report(`${r.name}: ${r.message}`, at[1], Number(at[2]))
    })
  }
}
