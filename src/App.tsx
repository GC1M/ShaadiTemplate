import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type SetStateAction } from 'react'
// Faces only the cards use (src/card/designs-*.tsx and the script title faces in i18n.ts). The rest are in main.tsx.
// A face a wedding website page starts to use must move there, or that page falls back to a system font.
import '@fontsource/archivo/400.css'
import '@fontsource/archivo/600.css'
import '@fontsource/montserrat/400.css'
import '@fontsource/allura/400.css'
import '@fontsource/mrs-saint-delafield/400.css'
import '@fontsource/inspiration/400.css'
import '@fontsource/josefin-sans/300.css'
import '@fontsource/crimson-pro/600-italic.css'
import '@fontsource/gilda-display/400.css'
import '@fontsource/allison/400.css'
import '@fontsource/libre-caslon-text/400.css'
import '@fontsource/libre-caslon-text/700.css'
import '@fontsource/tiro-devanagari-marathi/400.css'
import '@fontsource/amita/400.css'
import '@fontsource/amita/700.css'
import '@fontsource/farsan/400.css'
import '@fontsource/baloo-paaji-2/600.css'
import '@fontsource/arima/600.css'
import '@fontsource/noto-serif-gurmukhi/700.css'
import '@fontsource/noto-serif-tamil/400.css'
import '@fontsource/noto-serif-tamil/700.css'
import { CardPage, SIZES } from './card/Card'
import { DESIGNS } from './card/designs'
import Editor from './Editor'
import { EVENTS, LANGS, SYMBOLS } from './i18n'
import { carryDetails, fillFromSite, publishedSite, isEdited, liveId, loadDrafts, newInvite, saveDrafts, stripIds, templateById, TEMPLATES, type Template } from './templates'
import { EVENT_IDS, LANG_IDS, SYMBOL_IDS, type EventType, type Invite, type Lang, type SymbolId } from './types'
import { Hero, HERO_CARD, HERO_LANGS, HeroDemo, heroImage, preview, QUICK_H, Wordmark } from './Hero'
import { Modal, modalLink, modalPrimary, modalTitle, say, ScaledCard, ZariBorder } from './ui'
import { track } from './analytics'
import { tag } from './utm'
import { localNames, namesOf, splitPair, withNames } from './galleryNames'
import { land, sitePath, siteView } from './siteRoutes'
import Reviews, { reviewsOnce } from './Reviews'
import { API } from './site/api'
import { takeDraft } from './draftLink'
import { OfferBanner } from './OfferBanner'
import { cardPrice, keepFriendCode, PAID, RUPEES, SET_PRICE, setLock, setSaving, SETS, teamUnlock, THEME_PRICE, unlocked } from './price'
import { openSetLink, paySet, resumeSet } from './setPay'

// The wedding websites row is drawn by the website pages' own code, fetched once the page is up.
const Showcase = lazy(() => import('./site/Websites').then((m) => ({ default: m.Showcase })))

// Routes: #edit (the card editor) on the home page, the wedding website pages (siteRoutes.ts, loaded on demand to
// keep this bundle small), else the gallery.
// Back from paying for a download (Razorpay adds its ids to the address): straight to the card, where the editor asks
// Razorpay and unlocks the download.
if (new URLSearchParams(location.search).has('razorpay_payment_link_status')) history.replaceState(null, '', '/#edit')
// ?unlock=<key>: the team's free paid downloads (teamUnlock in src/price.ts).
teamUnlock()
keepFriendCode() // ?code=<friend's 10%-off code> (src/price.ts)
const isEditor = () => location.hash === '#edit'
const isSite = () => sitePath(location.pathname)
// Static template pages link to #template/<id> to open that design. Consumed once, so StrictMode's re-run is a no-op.
// A link can set the cards' language (?lang=gu, e.g. the Instagram bio), since browsers here almost all report English.
const urlLang = LANG_IDS.find((l) => l === new URLSearchParams(location.search).get('lang'))
// ?event=wedding opens the gallery on that event (the website editor's "Matching card" link).
const urlEvent = EVENT_IDS.find((e) => e === new URLSearchParams(location.search).get('event'))
let linked = location.hash.startsWith('#template/') ? TEMPLATES.find((t) => t.id === liveId(location.hash.slice(10))) : undefined

export default function App() {
  // Every card the family has made, the one being edited first.
  const [drafts, setDrafts] = useState<Invite[]>(loadDrafts)
  const invite = drafts[0] ?? null
  const setInvite = (u: SetStateAction<Invite | null>) =>
    setDrafts(([cur, ...rest]) => {
      const next = typeof u === 'function' ? u(cur ?? null) : u
      return next ? [next, ...rest] : rest
    })
  const [inEditor, setInEditor] = useState(isEditor)
  const [inSite, setInSite] = useState(isSite)

  useEffect(() => {
    saveDrafts(drafts)
  }, [drafts])
  const draftsNow = useRef(drafts)
  draftsNow.current = drafts
  // A draft sent as a link from another device (draftLink.ts) opens in the editor, keeping this browser's photos, faces and
  // skin tones of that design (the link carries none). When this browser had a different card of the same design, the editor offers
  // it back (`replaced`) until the family closes the note: no confirm(), which WhatsApp's own browser may never show.
  const [replaced, setReplaced] = useState<Invite | null>(null)
  // The design whose saved card was just reopened from this browser's memory: a note says so until the family answers.
  const [resumed, setResumed] = useState<string | null>(null)
  const openLinkedDraft = () =>
    takeDraft().then((d) => {
      const t = d && TEMPLATES.find((x) => x.id === liveId(d.templateId))
      if (!d || !t) return
      const mine = draftsNow.current.find((x) => x.templateId === t.id)
      setReplaced(mine && isEdited(mine) && stripIds(mine.pages) !== stripIds(d.pages) ? mine : null)
      const card = { ...d, templateId: t.id, photos: mine?.photos, faces: mine?.faces, tones: mine?.tones }
      // Faces from an earlier try here that would make a paid card from the link owe again stay behind.
      const k = PAID[t.id]
      const bare = { ...card, faces: undefined, tones: undefined }
      setDrafts((all) => [k && !unlocked(card, k) && unlocked(bare, k) ? bare : card, ...all.filter((x) => x.templateId !== t.id)])
      track('draft_link_open', { template: t.id })
      location.hash = 'edit'
    })
  useEffect(() => {
    openLinkedDraft()
    const sync = () => {
      land()
      openLinkedDraft()
      setInEditor(isEditor())
      setInSite(isSite())
    }
    // A link to the home page or a website page changes the page in place; a link within the page is the browser's.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest('a')
      if (!(a instanceof HTMLAnchorElement) || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin) return
      if ((a.pathname !== '/' && !sitePath(a.pathname)) || (a.pathname === location.pathname && a.hash)) return
      e.preventDefault()
      history.pushState(null, '', a.href)
      dispatchEvent(new PopStateEvent('popstate')) // runs sync, and lets analytics count the page (analytics.ts)
    }
    addEventListener('hashchange', sync)
    addEventListener('popstate', sync)
    document.addEventListener('click', onClick)
    return () => {
      removeEventListener('hashchange', sync)
      removeEventListener('popstate', sync)
      document.removeEventListener('click', onClick)
    }
  }, [])
  useEffect(() => {
    // A link to #templates from the sample site lands on the designs; back from a card returns to where the gallery
    // was; anything else starts at the top.
    const target = location.hash === '#templates' && document.getElementById('templates')
    const back = !inEditor && !inSite && history.state?.scroll
    if (target) target.scrollIntoView()
    else scrollTo(0, back || 0)
  }, [inEditor, inSite])
  // The static guide, FAQ and footer in index.html belong to the gallery only.
  const view = inSite ? 'site' : inEditor && invite ? 'editor' : 'home'
  useEffect(() => {
    document.documentElement.dataset.view = view
    if (view !== 'editor') setResumed(null) // leaving the card unanswered must not greet the next visit to it
  }, [view])

  // Opens the family's own copy of a design if they've started one, else a fresh card, in `lang` when the gallery's
  // language filter is set. A fresh card can start with the names and venue from the card they made last.
  const open = async (t: Template, lang?: Lang) => {
    const mine = drafts.find((d) => d.templateId === t.id)
    if (mine) {
      setDrafts((d) => [mine, ...d.filter((x) => x !== mine)])
      if (isEdited(mine)) setResumed(t.id)
    } else {
      const base = newInvite(t, lang)
      // The names typed above the gallery, in the card's script; a failed fetch starts the card blank.
      const named = withNames(base, await localNames(sessionStorage.getItem(NAMES_KEY) ?? '', base.lang).catch(() => []))
      const fresh = named
      // The most recently opened card that has names to share (printed-page designs have none).
      const last = named === base && drafts.find((d) => isEdited(d) && carryDetails(d, fresh))
      const filled = last && carryDetails(last, fresh)
      const use = filled && (await say('Reuse your details?', `Start ${t.name} with the names, venue and phone from your ${templateById(last.templateId).name} card?`, 'Yes, reuse them', 'No, start blank'))
      // No card to copy from: a couple who published a wedding website here can start from it.
      const site = !use && publishedSite()
      const fromSite = site && fillFromSite(fresh, site)
      const useSite = fromSite && (await say('Use your wedding website?', `Start ${t.name} with the details from your wedding website? Check every line before you send it.`, 'Yes, use them', 'No, start blank'))
      if (useSite) track('card_from_site', { template: t.id })
      setDrafts((d) => [use ? filled : useSite ? fromSite : fresh, ...d])
    }
    track('template_open', { template: t.id, lang: mine?.lang ?? lang ?? t.lang, event: t.event })
    // The gallery's entry remembers how far down it was; the editor's knows the gallery is one step back.
    history.replaceState({ ...history.state, scroll: scrollY }, '')
    location.hash = 'edit'
    history.replaceState({ fromGallery: true }, '')
  }
  useEffect(() => {
    if (!linked) return
    const t = linked
    linked = undefined
    history.replaceState(null, '', location.pathname + location.search) // cancelling the draft prompt leaves a clean gallery URL
    open(t, urlLang)
  }, [])

  if (inSite) {
    const Site = siteView(inSite)
    return (
      <Suspense fallback={<div className="min-h-svh bg-[#0e0a0c]" />}>
        <Site key={inSite} />
      </Suspense>
    )
  }
  if (inEditor && invite)
    return (
      <>
      {resumed === invite.templateId && (
        <Modal id="resumed-title">
          <h2 id="resumed-title" className={modalTitle}>Welcome back</h2>
          <p className="mt-2">This is the card you were working on. We saved it on this phone or computer, so your names and changes are right where you left them.</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button type="button" autoFocus onClick={() => setResumed(null)} className={modalPrimary}>Continue editing</button>
            <button type="button" onClick={() => (setInvite(newInvite(templateById(invite.templateId), invite.lang)), setResumed(null))} className={modalLink}>Start this card over</button>
          </div>
        </Modal>
      )}
      <Editor
        invite={invite}
        setInvite={setInvite}
        onBack={() => (history.state?.fromGallery ? history.back() : (location.hash = ''))}
        replaced={replaced?.templateId === invite.templateId ? replaced : null}
        onReplaced={() => setReplaced(null)}
      />
      </>
    )
  return <Gallery onOpen={open} draft={invite} drafts={drafts} onDelete={(id) => setDrafts((all) => all.filter((x) => x.templateId !== id))} />
}

// Copies a link that opens this design's editor straight away (#template/<id>), with the gallery's language if one is set.
function CopyLink({ t, lang }: { t: Template; lang?: Lang }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    const link = tag(`${location.origin}/${lang ? `?lang=${lang}` : ''}#template/${t.id}`, 'copy', 'design_link', 'gallery_link')
    const ok = await navigator.clipboard?.writeText(link).then(() => true, () => false)
    track('design_link', { template: t.id, copied: !!ok, from: 'gallery' })
    if (!ok) return void prompt('Copy this link', link)
    setDone(true)
    setTimeout(() => setDone(false), 2000)
  }
  return (
    <button onClick={copy} className="mt-1 self-start py-1 text-sm text-ink/60 underline decoration-zari underline-offset-4 hover:text-wine pointer-coarse:min-h-11">
      {done ? 'Link copied' : 'Copy link'}
    </button>
  )
}

// The hero and grid show each card's pre-rendered cover (public/templates/previews/<id>.webp), which is far lighter
// than rendering every card live. A template without a preview yet is rendered live instead.

// The names typed above the gallery are kept for the visit; src/galleryNames.ts writes them onto a card.
const NAMES_KEY = 'shaadidraft:gallery-names'

function Preview({ t, names }: { t: Template; names: string }) {
  const [live, setLive] = useState(false)
  const [seen, setSeen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // The typed names in this card's script, fetched once the card is near the screen; until then (or if the fetch fails) the still stays.
  const [local, setLocal] = useState<string[] | null>(null)
  useEffect(() => {
    setLocal(null)
    if (!names || !seen) return
    let on = true
    localNames(names, t.lang).then((n) => on && setLocal(n), () => {})
    return () => void (on = false)
  }, [names, seen, t.lang])
  const typed = useMemo(() => {
    if (!local) return null
    const inv = newInvite(t)
    const out = withNames(inv, local)
    return out === inv ? null : out
  }, [t, local])
  useEffect(() => {
    if (!names || !box.current) return setSeen(false)
    // Live cards only while on screen, so a phone never renders the whole grid.
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '200px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [names])
  const inv = useMemo(() => (live ? newInvite(t) : null), [live, t])
  if (inv || (typed && seen))
    return (
      <div ref={box}>
        <ScaledCard w={SIZES.story.w} h={SIZES.story.h} className="design-card">
          <CardPage invite={inv ?? typed!} page={(inv ?? typed!).pages[0]} animate={false} />
        </ScaledCard>
      </div>
    )
  const alt = `${t.name}, ${EVENTS[t.event]} invitation card`
  const still = <img src={preview(t.id)} width={540} height={960} loading="lazy" alt={alt} onError={() => setLive(true)} className="design-card h-auto w-full" />
  return <div ref={box}>{isAnimated(t) ? <Loop t={t} alt={alt} still={still} /> : still}</div>
}

// An animated design shows a short muted loop (public/templates/previews/<id>.mp4, scripts/previews.py --loops) in
// place of its still, playing only while on screen, and never for visitors who ask for reduced motion or less data.
const isAnimated = (t: Template) => !!DESIGNS[t.design].pages?.some((p) => p.motion || p.plain?.motion)
const stillOnly = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData
function Loop({ t, alt, still }: { t: Template; alt: string; still: ReactElement }) {
  const [failed, setFailed] = useState(false)
  const v = useRef<HTMLVideoElement>(null)
  const off = failed || stillOnly()
  useEffect(() => {
    const el = v.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { rootMargin: '100px' })
    io.observe(el)
    return () => io.disconnect()
  }, [off])
  if (off) return still
  return <video ref={v} src={`templates/previews/${t.id}.mp4`} poster={preview(t.id)} width={540} height={960} muted loop playsInline preload="none" aria-label={alt} onError={() => setFailed(true)} className="design-card h-auto w-full" />
}

// Plain facts about the maker. Downloads and live websites are the owner's real totals on 2026-11-22 (Google
// Analytics download events, the sites table), rounded down; raise them as they grow. Once the worker's live count
// (/api/stats) passes the floor it shows instead. The rating is the visitors' own (Reviews.tsx). Never invented numbers.
const DOWNLOADS = '9,000+'
const SITES_FLOOR = 100
const MIN_REVIEWS = 5
function Numbers() {
  const [sites, setSites] = useState(0)
  const [rating, setRating] = useState<[avg: number, n: number] | null>(null)
  useEffect(() => {
    reviewsOnce().then((r) => r.length >= MIN_REVIEWS && setRating([r.reduce((s, x) => s + x.stars, 0) / r.length, r.length]), () => {})
    if (API)
      fetch(`${API}/api/stats`)
        .then((r) => r.json())
        .then((d) => setSites(d.sites ?? 0), () => {})
  }, [])
  const items: [string, string][] = [
    [DOWNLOADS, 'cards downloaded'],
    [sites > SITES_FLOOR ? sites.toLocaleString('en-IN') : `${SITES_FLOOR}+`, 'wedding websites live'],
    ...(rating ? [[`${rating[0].toFixed(1)}★`, `from ${rating[1]} families' reviews`] as [string, string]] : []),
    [String(TEMPLATES.length), 'card designs'],
    [String(LANG_IDS.length), 'languages, typed in English'],
    ['₹0', 'to edit and preview, no login'],
  ]
  return (
    <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-8 px-4 py-12 sm:flex sm:flex-wrap sm:justify-between sm:gap-x-10 sm:px-6">
      {items.map(([n, label]) => (
        <div key={label} className="relative flex flex-col-reverse">
          <dt className="mt-1 max-w-[16ch] text-sm leading-snug text-ink/65">
            {n.endsWith('★') ? (
              // The rating jumps to the reviews it counts; the link covers the whole stat. Scrolled by hand: the hash is the app's router (#edit).
              <a href="#reviews" onClick={(e) => (e.preventDefault(), document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }))} className="after:absolute after:inset-0 hover:text-wine hover:underline">
                {label}
              </a>
            ) : (
              label
            )}
          </dt>
          <dd className="font-display text-[40px] leading-none text-wine sm:text-[48px]">{n}</dd>
        </div>
      ))}
    </dl>
  )
}

// The hero's card, one pre-rendered cover per language (heroImage, rendered by scripts/previews.py) rather than the
// card drawn live, which pulled the full painted artwork and every script's fonts onto the home page. It moves to the
// next language every few seconds until the visitor picks one (or never, under reduced motion).
const nextLang = (l: string) => HERO_LANGS[(HERO_LANGS.findIndex(([x]) => x === l) + 1) % HERO_LANGS.length][0]
function LiveCard({ onOpen, onPick }: { onOpen: (t: Template, lang?: Lang) => void; onPick: (l: Lang) => void }) {
  const t = templateById(HERO_CARD)
  const heroLang = HERO_LANGS.find(([l]) => l === urlLang)?.[0]
  const [lang, setLang] = useState<string>(heroLang ?? HERO_LANGS[0][0])
  const [picked, setPicked] = useState(!!heroLang)
  useEffect(() => {
    if (picked || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    new Image().src = heroImage(nextLang(lang)) // fetched during the pause, so the swap doesn't show a blank card
    const id = setTimeout(() => setLang(nextLang), 3500)
    return () => clearTimeout(id)
  }, [picked, lang])
  const pick = (l: string) => {
    setPicked(true)
    setLang(l)
    track('hero_language', { lang: l })
    onPick(l as Lang) // the gallery's cards follow the language the visitor chose
  }
  return (
    <HeroDemo
      lang={lang}
      onLang={pick}
      card={
        <a href={`templates/${t.id}.html`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onOpen(t, lang as Lang) }} aria-label={`Make ${t.name} in this language`} className="block">
          <img key={lang} src={heroImage(lang)} width={540} height={960} alt={`${t.name}, a painted wedding card, in ${HERO_LANGS.find(([l]) => l === lang)?.[1]}`} className="hero-card-swap h-full w-full" />
        </a>
      }
    />
  )
}
const STEPS: [string, string][] = [
  ['Pick a design', 'A card or a website, by ceremony, language, or the god or sacred symbol your family uses.'],
  ['Add your details', 'Type names in English and see them in Gujarati, Hindi, Marathi, Punjabi or Tamil. No Indian keyboard needed.'],
  ['Send it', 'Download the card for WhatsApp or as a print PDF, or publish your website and share one link.'],
]

// A slim bar with both products (and the way back to a card under way) once the hero's own header has scrolled
// away, so neither product is ever more than one tap off on a long page.
function SlimHeader({ draftName }: { draftName?: string | null }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const hero = document.querySelector('.hero')
    if (!hero) return
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting))
    io.observe(hero)
    return () => io.disconnect()
  }, [])
  const link = 'text-rose/85 underline-offset-[6px] hover:text-rose hover:underline'
  return (
    <div className={`slim-header velvet fixed inset-x-0 top-0 z-30 text-rose shadow-lg ${show ? '' : 'slim-hidden'}`} inert={!show}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="/" aria-label="ShaadiTemplate home" className="-mr-10 origin-left scale-[.8] sm:mr-0 sm:scale-90">
          <Wordmark />
        </a>
        <nav className="flex items-center gap-x-4 text-[14px] sm:gap-x-6 sm:text-[15px]">
          <a href="#templates" className={link}>
            <span className="sm:hidden">Cards</span>
            <span className="hidden sm:inline">Invitation cards</span>
          </a>
          <a href="/websites/" className={link}>
            <span className="sm:hidden">Websites</span>
            <span className="hidden sm:inline">Wedding websites</span>
          </a>
          {draftName && (
            <a href="#edit" title={`Continue ${draftName}`} className="zari-button hidden min-h-9 items-center rounded-full px-4 text-wine-deep md:inline-flex">
              Continue your card
            </a>
          )}
        </nav>
      </div>
    </div>
  )
}

// Step 3 as the family sees it: the card and the website link arriving in a WhatsApp family group, and a reply.
// An illustration in WhatsApp's own chat colours, so it reads at a glance; not a screenshot of a real chat.
function SentOnWhatsApp() {
  const time = 'text-[10px] text-black/45'
  return (
    <figure aria-label="The card and the website link sent in a WhatsApp family group" className="mx-auto w-full max-w-[360px] overflow-hidden rounded-[22px] border-[6px] border-[#120b0e] bg-[#efe7dd] shadow-2xl">
      <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
        <span className="grid size-9 place-items-center rounded-full bg-white/20 font-display text-lg">S</span>
        <span className="leading-tight">
          <span className="block text-[15px] font-medium">Sharma Parivar</span>
          <span className="block text-xs text-white/75">Mummy, Papa, Bua, Chachu and 42 others</span>
        </span>
      </div>
      <div className="space-y-2 px-3 py-4 text-[14px] leading-snug text-[#111b21]">
        <div className="ml-auto w-[78%] rounded-lg rounded-tr-none bg-[#d9fdd3] p-1.5 shadow-sm">
          <img src={preview('sandhya-kankotri')} width={540} height={960} loading="lazy" alt="" className="aspect-[9/12] w-full rounded object-cover object-top" />
          <p className="px-1.5 pt-1.5">Shaadi ka card. Aap sab ko zaroor aana hai 🙏</p>
          <p className={`px-1.5 text-right ${time}`}>7:42 pm ✓✓</p>
        </div>
        <div className="ml-auto w-[78%] rounded-lg bg-[#d9fdd3] p-1.5 shadow-sm">
          <div className="flex overflow-hidden rounded bg-black/5">
            <img src="/site-art/mahal/cover.webp" width={500} height={1000} alt="" loading="lazy" className="h-16 w-12 object-cover" />
            <span className="px-2 py-1.5 text-[12px] leading-tight">
              <span className="block font-medium">Mrinalini and Advait</span>
              <span className="block text-black/55">Every function, the venue map and RSVP</span>
            </span>
          </div>
          <p className="px-1.5 pt-1.5 text-[#027eb5]">shaaditemplate.com/w/mrinalini-advait</p>
          <p className={`px-1.5 text-right ${time}`}>7:42 pm ✓✓</p>
        </div>
        <div className="w-[70%] rounded-lg rounded-tl-none bg-white p-2 shadow-sm">
          <p className="text-[12px] font-medium text-[#c2185b]">Bua</p>
          <p>Zaroor aayenge! Card bahut sundar hai 💐</p>
          <p className={`text-right ${time}`}>7:45 pm</p>
        </div>
      </div>
    </figure>
  )
}

// GA4 export count per design, to 14 Dec 2026 report (28 days). Only designs with 20 or more are listed (the card shows "N families
// used this", never a smaller or rounded-up number). These are download events, not people (owner's call, 9 Dec): once
// reports carry totalUsers per design (shaadi-analytics PR #6), use the export row's totalUsers instead. Replace it with
// the latest counts whenever OPENS is replaced.
const EXPORTS: Record<string, number> = {
  'shehar-sketch-save-the-date': 425, 'peeli-gaadi-save-the-date': 280, 'safar-save-the-date': 63,
  'kamal-jhoola-save-the-date': 62, 'soneri-jharokha-kankotri': 58, 'gulabi-haveli-save-the-date': 48,
  'van-utsav-kankotri': 44, 'lal-lehenga-save-the-date': 43, 'sandhya-kankotri': 31, 'kamal-saath-chandla': 23,
  'raj-mahel-kankotri': 20,
}

// GA4 template_open count per design, to 14 Dec 2026 report, 28 days (designs with no opens are left out).
// Replace it whenever a new report lands (see CLAUDE.md); it ranks the event tabs and, by hand, ORDER below.
const OPENS: Record<string, number> = {
  'shehar-sketch-save-the-date': 1097, 'peeli-gaadi-save-the-date': 548, 'safar-save-the-date': 434,
  'van-utsav-kankotri': 394, 'sandhya-kankotri': 275, 'gulabi-haveli-save-the-date': 202,
  'soneri-jharokha-kankotri': 200, 'kamal-jhoola-save-the-date': 164, 'raj-mahel-kankotri': 157,
  'mor-bagh-kankotri': 121, 'lal-lehenga-save-the-date': 119, 'kamal-saath-chandla': 82,
  'meadow-vows-engagement': 79, 'missing-puzzle-save-the-date': 79, 'neel-sagar-chandla': 50,
  'we-are-next-save-the-date': 49, 'neel-gulab-kankotri': 43, 'rose-arch-engagement': 43,
  'tic-tac-toe-save-the-date': 43, 'gota-patti': 41, 'meet-the-couple-save-the-date': 40, 'jhoomar-chandla': 36,
  'garden-terrace-mehndi': 31, 'power-couple-save-the-date': 30, 'rani-damask-mehndi': 30, 'deco-black-tie': 25,
  'lantern-canopy-engagement': 25, 'two-cities-save-the-date': 25, 'paithani-peacock': 23,
  'chandelier-night-engagement': 19, 'lake-palace-save-the-date': 19, 'marigold-arch-mehndi': 19,
  'lal-soneri-kankotri': 16, 'bagh-chhatri-chandla': 15, 'blush-watercolour-engagement': 14,
  'choodi-save-the-date': 13, 'bal-gopal-simant': 12, 'haryali-simant': 12, 'rangeen-mor-simant': 12,
  'gulabi-mamta-simant': 11, 'pietra-dura-walima': 11, 'emerald-damask-mehndi': 10, 'jain-kalpasutra': 10,
  'mor-pankh-simant': 10, 'korvai-silk': 9, 'lal-gulab-chandla': 9, 'aaina-mahal': 8,
  'eucalyptus-ring-engagement': 8, 'harmandir-gold-leaf': 8, 'two-cities-diagonal-save-the-date': 8,
  'gulabi-vinti-chandla': 7, 'hindolo-simant': 6, 'mehndi-garden-swing': 6, 'rose-window-wedding': 6,
  'teddy-balloon-simant': 6, 'toran-kamal-chandla': 6, 'genda-haldi': 5, 'mehndi-green-lehenga': 5,
  'patola-sagai': 5, 'sage-script-engagement': 5, 'siyaram-toran-chandla': 5, 'kailash-simant': 4,
  'marigold-haldi-invitation': 4, 'phoolon-ki-haldi-invitation': 4, 'vice-nights': 4, 'mehndi-terrace-friends': 3,
  'archway-haldi-invitation': 3, 'harit-mandap-chandla': 3, 'kalire-chunni': 3, 'mehndi-jaal': 2,
  'ram-vivah-kankotri': 2, 'rose-lantern-haldi': 2, 'rose-lantern-mehndi': 2, 'garbo-navratri': 2,
  'two-cities-line-art-save-the-date': 2, 'yellow-lawn-haldi-invitation': 2, 'haldi-kunku-nimantran': 1,
  'harit-haveli-kankotri': 1, 'meadow-haldi-invitation': 1, 'mehndi-stair-lilies': 1, 'phulkari-bagh': 1,
  'pithi-bandhani': 1, 'thanjavur-gilt': 1, 'thipka-rangoli': 1,
}
// Event tabs: by average opens per design in that event, most first; ties keep the EVENT_IDS order. Averages (8 Dec, not re-measured): save the date 121.9,
// wedding 54.5, mehendi 6.8, haldi 0.6 (all four hold a paid design, so they lead), then engagement 15.3, reception 4.3,
// baby shower 2.5, sangeet 0.7.
const avgOpens = (e: EventType) => {
  const ts = TEMPLATES.filter((t) => t.event === e)
  return ts.reduce((n, t) => n + (OPENS[t.id] ?? 0), 0) / (ts.length || 1)
}
// Paid designs (PAID in src/price.ts) go first in the gallery, and an event tab holding any of them goes before the
// tabs without (see CLAUDE.md).
const hasPaid = (e: EventType) => TEMPLATES.some((t) => t.event === e && t.id in PAID)
const EVENT_TABS = [...EVENT_IDS].sort((a, b) => Number(hasPaid(b)) - Number(hasPaid(a)) || avgOpens(b) - avgOpens(a))

// The 18 Dec Peeli Gaadi wedding invitation (paid, the save the date's matching invite) has no opens yet, so it closes the paid group.
// The two 11 Dec mehndi cards (mehendi-mehfil paid, dancing-couple-mehndi free and featured) have no opens yet, so they close their groups.
// Gallery order: paid designs first (PAID), then featured designs, then the rest, each group by OPENS (to 14 Dec 2026 report),
// most opened first; ties keep the older order. Re-rank whenever a new report lands or a template is featured or unfeatured
// (see CLAUDE.md). Safar went free on 8 Dec, so it ranks with the featured free designs. The 18 Dec Shehar Sketch wedding invitation (paid, the save the date's matching invite) has no opens yet, so it closes the paid group.
const ORDER = [
  'shehar-sketch-save-the-date', 'peeli-gaadi-save-the-date', 'van-utsav-kankotri', 'sandhya-kankotri',
  'gulabi-haveli-save-the-date', 'raj-mahel-kankotri', 'missing-puzzle-save-the-date', 'we-are-next-save-the-date',
  'tic-tac-toe-save-the-date', 'meet-the-couple-save-the-date', 'garden-terrace-mehndi',
  'power-couple-save-the-date', 'two-cities-save-the-date', 'lake-palace-save-the-date',
  'two-cities-diagonal-save-the-date', 'phoolon-ki-haldi-invitation', 'marigold-haldi-invitation',
  'archway-haldi-invitation', 'yellow-lawn-haldi-invitation', 'two-cities-line-art-save-the-date',
  'meadow-haldi-invitation', 'mehendi-mehfil', 'shehar-sketch-wedding', 'peeli-gaadi-wedding', 'safar-save-the-date',
  'soneri-jharokha-kankotri', 'kamal-jhoola-save-the-date', 'lal-lehenga-save-the-date', 'kamal-saath-chandla',
  'meadow-vows-engagement', 'neel-sagar-chandla', 'rose-arch-engagement', 'rani-damask-mehndi',
  'marigold-arch-mehndi', 'emerald-damask-mehndi', 'rose-lantern-haldi', 'rose-lantern-mehndi',
  'haldi-kunku-nimantran', 'haldi-kunku-thali', 'dancing-couple-mehndi', 'mor-bagh-kankotri', 'neel-gulab-kankotri',
  'gota-patti', 'jhoomar-chandla', 'deco-black-tie', 'lantern-canopy-engagement', 'paithani-peacock',
  'chandelier-night-engagement', 'lal-soneri-kankotri', 'bagh-chhatri-chandla', 'blush-watercolour-engagement',
  'choodi-save-the-date', 'rangeen-mor-simant', 'haryali-simant', 'bal-gopal-simant', 'pietra-dura-walima',
  'gulabi-mamta-simant', 'jain-kalpasutra', 'mor-pankh-simant', 'korvai-silk', 'lal-gulab-chandla',
  'harmandir-gold-leaf', 'aaina-mahal', 'eucalyptus-ring-engagement', 'gulabi-vinti-chandla', 'mehndi-garden-swing',
  'toran-kamal-chandla', 'rose-window-wedding', 'hindolo-simant', 'teddy-balloon-simant', 'siyaram-toran-chandla',
  'patola-sagai', 'sage-script-engagement', 'genda-haldi', 'mehndi-green-lehenga', 'vice-nights', 'kailash-simant',
  'harit-mandap-chandla', 'mehndi-terrace-friends', 'kalire-chunni', 'ram-vivah-kankotri', 'mehndi-jaal',
  'garbo-navratri', 'harit-haveli-kankotri', 'thipka-rangoli', 'thanjavur-gilt', 'phulkari-bagh',
  'mehndi-stair-lilies', 'pithi-bandhani', 'mor-mahel-kankotri', 'watercolor-haldi-invitation', 'pichhwai-lotus',
  'kolam-nischayathartham',
]
const rank = (t: Template) => (t.id in PAID ? 0 : ORDER.length + 1) + (ORDER.includes(t.id) ? ORDER.indexOf(t.id) : ORDER.length + Number(!t.featured))
// Every fourth card is a free design (the desktop grid is four wide), so each row holds one free card: three paid, one free,
// until one group runs out. Paid designs keep their rank order; free ones go featured first, then by opens, most opened in row 1.
const withFreeEveryRow = (ts: Template[]) => {
  const sorted = [...ts].sort((a, b) => rank(a) - rank(b))
  const paid = sorted.filter((t) => t.id in PAID)
  const free = sorted.filter((t) => !(t.id in PAID)).sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || (OPENS[b.id] ?? 0) - (OPENS[a.id] ?? 0)) // featured first, then opens; stable: ties keep rank order
  return sorted.map((_, i) => ((i % 4 === 3 && free.length) || !paid.length ? free.shift()! : paid.shift()!))
}

// The matching sets (SETS, price.ts): one look for the save the date, the invitation and the website, each bought on its
// own. Shown on the All tab with no filter set, so it never replaces the filters' labels. Sets sit side by side (two
// columns from the small breakpoint), so a second set fits next to the first.
function SetRow({ onOpen, names }: { onOpen: (t: Template) => void; names: string }) {
  // Which set is being paid for, which is bought in this browser, and why a payment did not finish.
  const [busy, setBusy] = useState('')
  const [, setTick] = useState(0)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  // A set bought here or opened from its link (?set=<token>, which then leaves the address) shows as owned.
  useEffect(() => {
    const token = new URLSearchParams(location.search).get('set')
    if (token) {
      history.replaceState(null, '', location.pathname + location.hash)
      openSetLink(token).then(
        (id) => (setTick((n) => n + 1), requestAnimationFrame(() => document.getElementById(`set-${id}`)?.scrollIntoView({ block: 'center' }))),
        (e: Error) => setError(e.message),
      )
    } else if (RUPEES) resumeSet().then((id) => id && setTick((n) => n + 1))
  }, [])
  const buy = (id: string) => {
    setBusy(id)
    setError('')
    paySet(id)
      .then(() => setTick((n) => n + 1))
      .catch((e: Error) => e.message && setError(e.message))
      .finally(() => setBusy(''))
  }
  return (
    <div className="mt-10 grid gap-5 sm:grid-cols-2">
      {SETS.map((set) => {
        const cards = set.cards.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t): t is Template => !!t)
        const owned = setLock(set.id)
        const tile = 'group flex w-[30%] min-w-0 flex-col text-left sm:w-40'
        const img = 'aspect-[9/16] w-full rounded-sm object-cover shadow-md ring-1 ring-wine/15 transition-transform duration-300 group-hover:-translate-y-1'
        return (
          <section key={set.id} id={`set-${set.id}`} aria-label={`${set.name} set`} className="min-w-0 rounded-sm border border-zari/40 bg-white/50 p-4 sm:p-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-wine/70">Matching set</p>
            <h3 className="font-display text-2xl leading-snug">{set.name}</h3>
            <p className="mt-1 max-w-[46ch] text-sm text-ink/65">{RUPEES ? 'One look for the whole wedding. Buy the pieces you need, or all three together and save.' : 'One look for the whole wedding. Buy only the pieces you need, each at its own price.'}</p>
            <div className="mt-4 flex gap-3 sm:gap-5">
              {cards.map((t) => (
                <a key={t.id} href={`templates/${t.id}.html`} onClick={(e) => (e.metaKey || e.ctrlKey || e.shiftKey || e.button ? undefined : (e.preventDefault(), track('set_open', { set: set.id, piece: t.id }), onOpen(t)))} className={tile}>
                  {/* The same Preview as the grid: an animated piece plays its muted loop while on screen, and typed names show on it. */}
                  <div className="pointer-events-none w-full overflow-hidden rounded-sm shadow-md ring-1 ring-wine/15 transition-transform duration-300 group-hover:-translate-y-1">
                    <Preview t={t} names={names} />
                  </div>
                  <span className="mt-2 text-[13px] font-medium leading-tight">{t.event === 'save-the-date' ? 'Save the date' : 'Wedding invitation'}</span>
                  <span className="text-xs text-ink/60">{PAID[t.id] ? `${cardPrice(PAID[t.id])} to download` : 'Free'}</span>
                </a>
              ))}
              <a href={`websites/${set.site}/`} onClick={() => track('set_open', { set: set.id, piece: 'website' })} className={tile}>
                <SiteReel set={set} className={img} />
                <span className="mt-2 text-[13px] font-medium leading-tight">Wedding website</span>
                <span className="text-xs text-ink/60">{THEME_PRICE} with Premium</span>
              </a>
            </div>
            {(RUPEES || owned) && (
              <div className="mt-4 rounded-sm bg-wine px-3.5 py-3 text-paper sm:px-4">
                {owned ? (
                  <div className="space-y-2.5 text-sm">
                    <p className="leading-relaxed">
                      Your set is paid.{' '}
                      {owned.names ? `Names on all three: ${owned.names.split('|').map((n) => n.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())).join(' & ')}.` : 'The names you download first are fixed on all three.'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {cards.map((t) => (
                        <button key={t.id} type="button" onClick={() => onOpen(t)} className="zari-button min-h-11 rounded-sm px-3.5 font-medium text-wine-deep">
                          {t.event === 'save-the-date' ? 'Make the save the date' : 'Make the invitation'}
                        </button>
                      ))}
                      <a href={`websites/${set.site}/edit/`} className="zari-button inline-flex min-h-11 items-center rounded-sm px-3.5 font-medium text-wine-deep">
                        Make the website
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(`${location.origin}/?set=${owned.token}`).then(() => setCopied(set.id))}
                      className="min-h-11 text-left text-paper/80 underline underline-offset-2"
                    >
                      {copied === set.id ? 'Set link copied. Keep it private: it opens your set on any phone.' : 'Copy your set link (opens all three on any phone)'}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
                    <div className="min-w-0">
                      <p className="flex items-baseline gap-2 leading-none">
                        <span className="font-display text-[26px]">₹{SET_PRICE}</span>
                        <s className="text-sm text-paper/55">₹{SET_PRICE + setSaving(set)}</s>
                        <span className="text-sm font-medium text-zari-light">Save ₹{setSaving(set)}</span>
                      </p>
                      <p className="mt-1 text-xs text-paper/70">All three, website with Premium</p>
                    </div>
                    <button type="button" disabled={!!busy} onClick={() => buy(set.id)} className="zari-button min-h-11 w-full rounded-sm px-5 text-sm font-medium text-wine-deep disabled:opacity-60 sm:w-auto">
                      {busy === set.id ? 'Opening payment...' : 'Buy the set'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )
      })}
      {error && <p role="alert" className="text-sm text-wine sm:col-span-2">{error}</p>}
    </div>
  )
}

// The set's website as it really runs: its own animated page in a phone-sized frame, scaled to the tile, behind the cover still.
// The frame loads when the tile first nears the screen. Taps go to the tile's link, not into the page.
function SiteReel({ set, className }: { set: (typeof SETS)[number]; className: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  const [scale, setScale] = useState(0.5)
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const f = box.current
    if (!f) return
    const size = new ResizeObserver(() => setScale(f.offsetWidth / 360))
    let seenNow = false
    const seen = new IntersectionObserver(([e]) => ((seenNow = e.isIntersecting), seenNow && setOn(true)), { rootMargin: '200px' })
    size.observe(f)
    seen.observe(f)
    // Scrolls the page down and back up like a guest (80px a second), resting 3 seconds on the cover each time, only while the tile is on screen; reduced motion leaves it still.
    const slow = matchMedia('(prefers-reduced-motion: reduce)').matches
    let y = 0
    let dir = 1
    let last = 0
    let hold = 3000
    let raf = 0
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      const w = frame.current?.contentWindow
      const max = w ? w.document.documentElement.scrollHeight - w.innerHeight : 0
      if (slow || !seenNow || max <= 0) return void (last = 0)
      const dt = last ? Math.min(t - last, 50) : 0
      last = t
      if (hold > 0) return void (hold -= dt)
      y += dir * dt * 0.08
      if (y >= max || y <= 0) {
        if (y <= 0) hold = 3000
        dir = -dir
        y = Math.max(0, Math.min(max, y))
      }
      w!.scrollTo(0, y)
    }
    raf = requestAnimationFrame(tick)
    return () => (size.disconnect(), seen.disconnect(), cancelAnimationFrame(raf))
  }, [])
  return (
    <div ref={box} className={`relative aspect-[9/16] overflow-hidden ${className}`}>
      <img src={set.cover} width={500} height={1000} loading="lazy" alt={`${set.name} wedding website`} className="absolute inset-0 h-full w-full object-cover" />
      {on && (
        <iframe
          ref={frame}
          src={`/microsites/${set.site}/index.html`}
          title={`${set.name} wedding website`}
          tabIndex={-1}
          loading="lazy"
          className="pointer-events-none absolute left-0 top-0 h-[640px] w-[360px] origin-top-left border-0"
          style={{ transform: `scale(${scale})` }}
        />
      )}
    </div>
  )
}

// Phones: a tapped design fills the screen, with the family's names on it, and a sideways swipe goes to the next one,
// so they compare designs before opening the editor. Only the cards next to the one in view are drawn.
function DesignSheet({ designs, at, names, lang, onClose, onMake }: { designs: Template[]; at: number; names: string; lang: (t: Template) => Lang; onClose: () => void; onMake: (t: Template) => void }) {
  const [i, setI] = useState(at)
  const strip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = strip.current
    if (el) el.scrollLeft = at * el.clientWidth
    document.documentElement.style.overflow = 'hidden'
    return () => void (document.documentElement.style.overflow = '')
  }, [at])
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [onClose])
  const t = designs[i]
  return (
    <div role="dialog" aria-modal="true" aria-label={`${t.name}, design ${i + 1} of ${designs.length}`} className="velvet fixed inset-0 z-50 flex flex-col text-rose">
      <div className="flex items-center gap-3 px-4 pb-2 pt-3">
        <button type="button" autoFocus onClick={onClose} aria-label="Close" className="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-2xl text-rose/80">
          ✕
        </button>
        <p className="min-w-0 flex-1 truncate text-sm text-rose/70">
          {i + 1} of {designs.length}. Swipe for more designs.
        </p>
      </div>
      <div
        ref={strip}
        onScroll={(e) => setI(Math.min(designs.length - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {designs.map((d, k) => (
          <div key={d.id} className="flex w-full shrink-0 snap-center snap-always flex-col items-center justify-center px-6">
            <div className="w-[min(100%,calc((100dvh-210px)*9/16))]">{Math.abs(k - i) <= 1 && <Preview t={d} names={names} />}</div>
          </div>
        ))}
      </div>
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <h2 className="truncate font-display text-[22px] leading-tight">{t.name}</h2>
        <p className="mt-0.5 text-sm text-rose/70">
          {EVENTS[t.event]}, {LANGS[lang(t)].native}
          {(EXPORTS[t.id] ?? 0) >= 20 && `, ${EXPORTS[t.id].toLocaleString('en-IN')} families used this`}
        </p>
        <button type="button" onClick={() => (track('design_preview_make', { template: t.id, swiped: i !== at }), onMake(t))} className="zari-button mt-3 inline-flex min-h-13 w-full items-center justify-center rounded-full text-[16px] font-medium text-wine-deep">
          Make this card
        </button>
      </div>
    </div>
  )
}

function Gallery({ onOpen, draft, drafts, onDelete }: { onOpen: (t: Template, lang?: Lang) => void; draft: Invite | null; drafts: Invite[]; onDelete: (id: string) => void }) {
  const [asking, setAsking] = useState<string | null>(null) // the saved card whose delete is waiting for a yes
  // The filters live in this page's history entry: back from a card brings them back, while the logo (a new entry)
  // starts the gallery afresh.
  const saved = history.state?.gallery as { lang: Lang | 'all'; symbol: SymbolId | 'all'; event: EventType | 'all'; all: boolean } | undefined
  const [lang, setLang] = useState<Lang | 'all'>(saved?.lang ?? urlLang ?? 'all')
  const [symbol, setSymbol] = useState<SymbolId | 'all'>(saved?.symbol ?? 'all')
  const [event, setEvent] = useState<EventType | 'all'>(saved?.event ?? urlEvent ?? 'all')
  // How far the prerendered hero's intro has run, so React's copy picks it up mid-way instead of replaying it.
  const [elapsed] = useState(() => performance.now())
  // Every design can be made in every language, so the language filter picks the card's language instead of hiding designs.
  const bySymbol = TEMPLATES.filter((t) => symbol === 'all' || t.symbol === symbol || !!t.also?.includes(symbol))
  const shown = withFreeEveryRow(bySymbol.filter((t) => event === 'all' || t.event === event))
  const count = (e: EventType | 'all') => bySymbol.filter((t) => e === 'all' || t.event === e).length
  const filtered = lang !== 'all' || symbol !== 'all' || event !== 'all'
  // The home page opens on the first eight (ORDER); every card stays in the page for crawlers.
  const [all, setAll] = useState(saved?.all ?? false)
  useEffect(() => {
    history.replaceState({ ...history.state, gallery: { lang, symbol, event, all } }, '')
  }, [lang, symbol, event, all])
  useEffect(() => {
    const restore = () => {
      const g = history.state?.gallery
      if (!g && location.hash) return // a link within the page
      setLang(g?.lang ?? 'all')
      setSymbol(g?.symbol ?? 'all')
      setEvent(g?.event ?? 'all')
      setAll(g?.all ?? false)
    }
    addEventListener('popstate', restore)
    return () => removeEventListener('popstate', restore)
  }, [])
  // A language choice keeps the short view: it changes the cards' words, not which cards show.
  const short = !all && symbol === 'all' && event === 'all' && shown.length > 8
  const clear = () => {
    setLang('all')
    setSymbol('all')
    setEvent('all')
  }
  // The language a card opens in: the family's own copy's, else the filter's, else the design's sample.
  const cardLang = (t: Template) => drafts.find((d) => d.templateId === t.id)?.lang ?? (lang === 'all' ? t.lang : lang)
  const mine = drafts.filter(isEdited)
  const draftName = draft && TEMPLATES.find((t) => t.id === draft.templateId)?.name
  // When a filter changes, bring the top of the grid back into view and fade the new set in.
  const top = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  // "Your names": once typed, the cards on screen show them (Preview) and the card opened starts with them (open()).
  const [[bride, groom], setPair] = useState(() => namesOf(sessionStorage.getItem(NAMES_KEY) ?? '')) // kept for the visit, so Back keeps them
  const typed = bride.trim() || groom.trim() ? `${bride.trim()}\n${groom.trim()}` : ''
  const [liveNames, setLiveNames] = useState(typed)
  const tracked = useRef(false)
  useEffect(() => {
    const id = setTimeout(() => {
      setLiveNames(typed)
      sessionStorage.setItem(NAMES_KEY, typed)
      if (typed && !tracked.current) (tracked.current = true), track('gallery_names')
    }, 400)
    return () => clearTimeout(id)
  }, [typed])
  // "Neha & Shivam" typed or pasted into either box fills both.
  const typeName = (who: 0 | 1, v: string) => setPair((p) => splitPair(v) ?? (who ? [p[0], v] : [v, p[1]]))
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ behavior: still ? 'auto' : 'smooth' })
    if (!still) grid.current?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' })
  }, [lang, symbol, event])
  // The design shown full screen on phones (an index into shown), in its own history entry so Back closes it.
  const [sheet, setSheet] = useState<number | null>(null)
  useEffect(() => {
    const close = () => !history.state?.sheet && setSheet(null)
    addEventListener('popstate', close)
    return () => removeEventListener('popstate', close)
  }, [])
  const select = 'select-chevron min-w-0 truncate rounded-full border border-wine/25 bg-paper py-2.5 pl-4 pr-10 text-[15px] text-ink hover:border-wine/50 focus:border-wine'

  return (
    <div className="min-h-screen">
      <OfferBanner />
      <div className="scroll-progress" aria-hidden />
      <SlimHeader draftName={draftName} />
      <Hero
        draftName={draftName}
        elapsed={elapsed}
        demo={<LiveCard onOpen={onOpen} onPick={setLang} />}
        onCta={(which) => track('hero_cta', { which })}
        quick={
          // Phones open on the family's own names: every card below then shows them, and the grid starts right under.
          <div className={`intro mt-5 md:hidden ${QUICK_H}`} style={{ animationDelay: 'calc(400ms + var(--t0, 0ms))' }}>
            <p className="font-display text-[22px] italic text-rose">Whose wedding?</p>
            <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              {(['Bride', 'Groom'] as const).map((label, i) => (
                <Fragment key={label}>
                  {i > 0 && <span aria-hidden className="font-display text-xl text-zari">&amp;</span>}
                  <input value={i ? groom : bride} onChange={(e) => typeName(i as 0 | 1, e.target.value)} placeholder={label} aria-label={`${label}'s name`} maxLength={40} autoComplete="off" className="min-w-0 rounded-full border border-zari/50 bg-white/95 px-4 py-3 text-base text-ink placeholder:text-ink/45" />
                </Fragment>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-rose/70">Your names appear on every card below.</p>
            <a href="/websites/" onClick={() => track('hero_cta', { which: 'website' })} className="mt-3 inline-flex min-h-11 items-center text-[15px] text-rose underline decoration-zari/70 underline-offset-[6px]">
              Or make a wedding website
            </a>
          </div>
        }
      />
      <ZariBorder />

      <section id="templates" className="mx-auto max-w-6xl scroll-mt-2 px-4 pb-24 pt-4 sm:px-6 md:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6 max-md:hidden">
          <h2 className="reveal font-display text-[40px] leading-none tracking-[-0.015em] sm:text-[56px]">Invitation cards</h2>
          <div className="grid w-full grid-cols-2 items-center gap-3 sm:flex sm:w-auto sm:flex-wrap">
            <select aria-label="Language" value={lang} onChange={(e) => (setLang(e.target.value as Lang | 'all'), track('gallery_filter', { type: 'lang', value: e.target.value }))} className={select}>
              <option value="all">Any language</option>
              {LANG_IDS.map((l) => (
                <option key={l} value={l}>
                  {l === 'en' ? 'English' : `${LANGS[l].name} (${LANGS[l].native})`}
                </option>
              ))}
            </select>
            <select aria-label="God or sacred symbol" value={symbol} onChange={(e) => (setSymbol(e.target.value as SymbolId | 'all'), track('gallery_filter', { type: 'symbol', value: e.target.value }))} className={select}>
              <option value="all">Any symbol</option>
              {SYMBOL_IDS.map((s) => (
                <option key={s} value={s}>
                  {SYMBOLS[s]}
                </option>
              ))}
            </select>
            {filtered && (
              <button onClick={clear} className="col-span-2 justify-self-start px-2 py-2 text-[15px] text-wine underline decoration-zari underline-offset-[6px] hover:decoration-wine">
                Clear filters
              </button>
            )}
          </div>
        </div>

        {mine.length > 0 && (
          <nav aria-label="Your cards" className="mt-8 flex flex-wrap items-center gap-2 text-[15px]">
            <span className="mr-1 text-ink/60">Continue editing:</span>
            {mine.map((d) => {
              const t = templateById(d.templateId)
              // Two taps, no confirm(): WhatsApp's own browser may never show one.
              return asking === t.id ? (
                <span key={t.id} role="group" aria-label={`Delete ${t.name}`} className="inline-flex flex-wrap items-center gap-x-3 rounded-2xl border border-wine/60 bg-paper px-4 py-1.5 text-ink/80">
                  Delete {t.name}?
                  <button onClick={() => (onDelete(t.id), setAsking(null))} className="px-2 pointer-coarse:min-h-11 text-wine underline underline-offset-2">Delete</button>
                  <button onClick={() => setAsking(null)} className="px-2 pointer-coarse:min-h-11 text-ink/60 underline underline-offset-2">Keep</button>
                </span>
              ) : (
                <span key={t.id} className="inline-flex items-center rounded-full border border-wine/25 bg-paper text-wine hover:border-wine/60">
                  <button onClick={() => onOpen(t)} className="py-1.5 pl-4 pr-2">
                    {t.name} <span className="text-ink/50">· {EVENTS[t.event]}</span>
                  </button>
                  <button onClick={() => setAsking(t.id)} aria-label={`Delete ${t.name}`} className="py-1.5 pl-1 pr-3.5 text-ink/45 hover:text-wine pointer-coarse:min-h-11">
                    ✕
                  </button>
                </span>
              )
            })}
          </nav>
        )}

        {/* The event is the first thing people know, so it leads and stays in reach while scrolling. */}
        <div ref={top} className="mt-8 max-md:mt-0" />
        <h2 className="sr-only md:hidden">Invitation cards</h2>
        <div className="offer-sticky-tabs sticky top-14 z-20 -mx-4 bg-rose/90 px-4 backdrop-blur-md sm:-mx-6 sm:px-6">
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="flex min-w-max gap-1 border-b border-wine/15 pt-3" role="group" aria-label="Invitation type">
              {(['all', ...EVENT_TABS] as const).map((e) => (
                <button
                  key={e}
                  onClick={() => (setEvent(e), track('gallery_filter', { type: 'event', value: e }))}
                  aria-pressed={event === e}
                  className={`event-tab relative px-3.5 pb-3.5 pt-1 text-[15px] transition-colors ${event === e ? 'text-wine' : 'text-ink/60 hover:text-ink'}`}
                >
                  {e === 'all' ? 'All' : EVENTS[e]}
                  <span className="ml-1.5 text-xs text-ink/40">{count(e)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] md:hidden" role="group" aria-label="Card language">
            {(['all', ...LANG_IDS] as const).map((l) => (
              <button
                key={l}
                lang={l === 'all' ? undefined : l}
                onClick={() => (setLang(l), track('gallery_filter', { type: 'lang', value: l }))}
                aria-pressed={lang === l}
                className={`shrink-0 min-h-11 rounded-full px-3.5 text-[15px] ${lang === l ? 'bg-wine text-rose' : 'text-ink/75 ring-1 ring-wine/25'}`}
              >
                {l === 'all' ? 'Any language' : l === 'en' ? 'English' : LANGS[l].native}
              </button>
            ))}
            <select aria-label="God or sacred symbol" value={symbol} onChange={(e) => (setSymbol(e.target.value as SymbolId | 'all'), track('gallery_filter', { type: 'symbol', value: e.target.value }))} className={`${select} shrink-0 min-h-11 py-1.5! text-[15px]`}>
              <option value="all">Any symbol</option>
              {SYMBOL_IDS.map((s) => (
                <option key={s} value={s}>
                  {SYMBOLS[s]}
                </option>
              ))}
            </select>
            {filtered && (
              <button onClick={clear} className="shrink-0 min-h-11 px-2 text-[15px] text-wine underline decoration-zari underline-offset-[6px]">
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="mt-10 max-w-md max-md:hidden">
          <div className="grid grid-cols-2 gap-3">
            {(['Bride', 'Groom'] as const).map((label, i) => (
              <label key={label} className="flex flex-col gap-1.5 text-sm text-ink/70">
                {label}
                <input value={i ? groom : bride} onChange={(e) => typeName(i as 0 | 1, e.target.value)} placeholder={i ? 'Kunal' : 'Shruti'} maxLength={40} autoComplete="off" className="min-w-0 rounded-sm border border-wine/25 bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink/40" />
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink/55">See your names on the cards below. Plain words, no login.</p>
        </div>

        {!filtered && <SetRow onOpen={(t) => onOpen(t)} names={liveNames} />}

        {shown.length === 0 ? (
          <div className="mt-14 rounded-sm border border-dashed border-wine/30 px-6 py-14 text-center">
            <p className="font-display text-2xl">No design matches these filters yet.</p>
            <p className="mt-2 text-ink/70">Try another symbol or invitation type.</p>
            <button onClick={clear} className="mt-6 rounded-full bg-wine px-6 py-3 text-[15px] text-rose hover:bg-wine-deep">
              Clear filters
            </button>
          </div>
        ) : (
          <div ref={grid} className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-10 md:mt-12 md:gap-y-14 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((t, i) => {
              return (
                <div key={t.id} className={`relative ${short && i >= 8 ? 'hidden' : 'flex'} min-w-0 flex-col`}>
                {/* A link to the design's own page, so crawlers reach every design from the homepage; a plain click opens the editor. */}
                <a
                  href={`templates/${t.id}.html`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
                    e.preventDefault()
                    // Phones look first: a full-screen card to swipe through the designs, then Make this card.
                    if (matchMedia('(max-width: 767px)').matches) return void (setSheet(i), history.pushState({ ...history.state, sheet: true }, ''), track('design_preview', { template: t.id }))
                    onOpen(t, lang === 'all' ? undefined : lang)
                  }}
                  className="design group flex min-w-0 flex-col text-left"
                >
                  <div className="pointer-events-none relative w-full transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
                    {t.featured && (
                      <span className="zari-button absolute left-2 top-2 z-10 rounded-full px-2.5 py-1 text-xs font-medium text-wine-deep shadow">★ Featured</span>
                    )}
                    {!(t.id in PAID) && (
                      <span className="absolute right-2 top-2 z-10 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white shadow ring-2 ring-white">Free</span>
                    )}
                    {isAnimated(t) && <span className="absolute bottom-2 left-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">Video</span>}
                    <Preview t={t} names={liveNames} />
                  </div>
                  <h3 className="mt-2.5 font-display text-[17px] leading-snug md:mt-5 md:text-[19px]">{t.name}</h3>
                  <p className="mt-1 text-sm text-ink/60">
                    {EVENTS[t.event]}, {LANGS[cardLang(t)].native}
                  </p>
                  {(EXPORTS[t.id] ?? 0) >= 20 && <p className="text-sm text-ink/60">{EXPORTS[t.id].toLocaleString('en-IN')} families used this</p>}
                  <span className="mt-2.5 text-sm font-medium text-wine underline decoration-zari underline-offset-[6px] group-hover:decoration-wine max-md:hidden">
                    Make this card
                  </span>
                </a>
                <div className="max-md:hidden"><CopyLink t={t} lang={lang === 'all' ? undefined : lang} /></div>
                </div>
              )
            })}
          </div>
        )}
        {short && (
          <div className="mt-14 text-center">
            <button onClick={() => (setAll(true), track('show_all'))} className="rounded-full bg-wine px-8 py-3.5 text-[15px] text-rose hover:bg-wine-deep">
              Show all {shown.length} card designs
            </button>
          </div>
        )}
      </section>

      {sheet !== null && shown[sheet] && (
        <DesignSheet
          designs={shown}
          at={sheet}
          names={liveNames}
          lang={cardLang}
          onClose={() => history.back()}
          onMake={(t) => (history.replaceState({ ...history.state, sheet: undefined }, ''), setSheet(null), onOpen(t, lang === 'all' ? undefined : lang))}
        />
      )}

      <Numbers />
      <ZariBorder />
      <section id="websites" className="velvet scroll-mt-2 text-rose">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="font-display text-[40px] leading-none tracking-[-0.015em] sm:text-[56px]">Wedding websites</h2>
          <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-rose/80">
            One link for every guest: your story, each function with its time and venue map, RSVPs and blessings. Free, and it comes down 5 days after your last function (Keep it 90 days for ₹49, or forever with Premium).
          </p>
          <Suspense fallback={<div className="mt-12 h-[640px]" />}>
            <Showcase />
          </Suspense>
        </div>
      </section>
      <ZariBorder />

      <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-12 px-4 py-20 sm:px-6 md:grid-cols-[1fr_360px]">
        <div>
          <h2 className="font-display text-[34px] leading-tight sm:text-[44px]">Three steps to your guests' phones</h2>
          <ol className="mt-10 space-y-8">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="grid grid-cols-[3rem_1fr] gap-x-4 border-t border-zari/60 pt-5">
                <span className="font-display text-[44px] leading-none text-gold">{i + 1}</span>
                <span>
                  <h3 className="font-display text-[24px]">{title}</h3>
                  <p className="mt-1.5 max-w-[48ch] text-ink/75">{text}</p>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <SentOnWhatsApp />
      </section>

      <Reviews />

    </div>
  )
}
