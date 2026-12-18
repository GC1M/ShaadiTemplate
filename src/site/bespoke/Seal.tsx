import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type PointerEvent as RPointerEvent } from 'react'
import { mainOf, mapsUrl, type Design } from '../designs'
import { Blessings, Shagun, GuestPhotos, RsvpForm, downloadIcs, reducedMotion, useLenis } from '../shared'
import { istDate, SiteFooter, SiteNav, themeVars, type SiteProps } from '../WeddingSite'
import { Music } from '../music'
import '../site.css'
import './seal.css'

// Maroon Seal: an embossed envelope closed with a wax seal that breaks in a ring of sparks, a cream invitation with a
// painted mandap, maroon pages with torn paper edges, a strip of paper the guest tears off to reveal the dates, falling
// marigold petals, the families in arches, a garland over the celebrations, a 3D dress-code rack, polaroids sealed in
// wax, and an RSVP card that slides into a velvet envelope. Every word comes from the Design.
//
// Painted art lives in public/site-art/seal/ (names in ART below). Each piece is optional: until its file is there the
// drawn stand-in shows instead.

const ART = '/site-art/seal'
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const initial = (s: string) => s.trim().charAt(0).toUpperCase()

// A painted piece, or its drawn stand-in while the file is missing.
function Art({ src, className, children }: { src: string; className?: string; children: ReactNode }) {
  const [ok, setOk] = useState(true)
  return ok ? <img src={src} className={className} alt="" loading="lazy" decoding="async" onError={() => setOk(false)} /> : <>{children}</>
}

function useReveal(root: React.RefObject<HTMLDivElement | null>, d: Design) {
  useEffect(() => {
    const els = root.current?.querySelectorAll<HTMLElement>('.sl-in:not([data-in])') ?? []
    if (reducedMotion()) return els.forEach((e) => (e.dataset.in = ''))
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return
          ;(e.target as HTMLElement).dataset.in = ''
          io.unobserve(e.target)
        }),
      { rootMargin: '0px 0px -8% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [root, d])
}

// How far an element has travelled through the screen: 0 as its top enters at the bottom, 1 as its bottom leaves the top.
function useProgress<T extends HTMLElement>(on: (p: number, el: T) => void) {
  const ref = useRef<T>(null)
  const cb = useRef(on)
  cb.current = on
  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) return
    let raf = 0
    const tick = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      cb.current(clamp((innerHeight - r.top) / (innerHeight + r.height)), el)
    }
    const kick = () => void (raf ||= requestAnimationFrame(tick))
    addEventListener('scroll', kick, { passive: true })
    addEventListener('resize', kick)
    tick()
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', kick)
      removeEventListener('resize', kick)
    }
  }, [])
  return ref
}

/* ---------- Ornaments ---------- */

// A torn paper edge (torn.webp, the tear from the painted card, used as a mask), shifted and mirrored by `seed` so no
// two edges line up. `up` tears the top of a section, `over` lays the section's own colour over the one above it.
function Torn({ seed = 1, up = false, over = false, color = 'var(--sl-cream)' }: { seed?: number; up?: boolean; over?: boolean; color?: string }) {
  return <i className={`sl-torn ${up ? 'sl-torn-up' : ''} ${over ? 'sl-torn-over' : ''}`} style={{ '--c': color, '--tx': `${seed * 97}px`, '--fx': seed % 2 ? -1 : 1 } as CSSProperties} aria-hidden />
}

const Rule = () => (
  <svg className="sl-rule" viewBox="0 0 160 10" aria-hidden>
    <line x1="0" y1="5" x2="68" y2="5" />
    <path d="M80 1l4 4-4 4-4-4z" />
    <line x1="92" y1="5" x2="160" y2="5" />
  </svg>
)

// The couple's initials, intertwined in gold; a painted monogram (monogram-AB.webp) replaces it when there is one.
// own: the couple's own monogram (Premium, photos.symbol) takes its place, round like a medallion; never on the wax seal.
function Monogram({ d, className = '', own }: { d: Design; className?: string; own?: boolean }) {
  if (own && d.symbol) return <img src={d.symbol.small} alt={d.symbol.alt} className="sl-symbol" />
  const a = initial(d.couple[0])
  const b = initial(d.couple[1])
  return (
    <div className={`sl-mono ${className}`} aria-hidden>
      <Art src={`${ART}/monogram-${a}${b}.webp`} className="sl-mono-img">
        <span className="sl-mono-a">{a}</span>
        <span className="sl-mono-b">{b}</span>
      </Art>
    </div>
  )
}

// Marigold petals drifting down through a section.
function Petals({ n = 26 }: { n?: number }) {
  return (
    <div className="sl-petals" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--x': `${((i * 37 + 7) % 96) + 2}%`, '--t': `${9 + ((i * 5) % 7)}s`, '--dl': `${-i * 1.3}s`, '--s': `${7 + ((i * 3) % 6)}px`, '--dx': `${((i * 53) % 80) - 40}px` } as CSSProperties} />
      ))}
    </div>
  )
}

/* ---------- Gate: a maroon envelope; a spark circles the seal, a ring of glitter bursts out and the flap lifts ---------- */

// Every step after the tap is a CSS animation with its own delay (seal.css); only the hand-off to the page is timed here.
const GATE_OPEN_MS = 3670 // the envelope starts fading into the page
const GATE_FADE_MS = 1200

function Gate({ d, open, onOpen }: { d: Design; open: boolean; onOpen: () => void }) {
  const [go, setGo] = useState(false)
  const [gone, setGone] = useState(open)
  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => setGone(true), reducedMotion() ? 0 : GATE_FADE_MS)
    return () => clearTimeout(t)
  }, [open])
  if (gone) return null
  const tap = () => {
    if (go) return
    if (reducedMotion()) return onOpen()
    setGo(true)
    window.setTimeout(onOpen, GATE_OPEN_MS)
  }
  // envelope.webp is the open envelope (its inside shows where the flap was); envelope-flap.webp is the closed flap, lifted on its own.
  return (
    <div className="sl-gate" data-go={go || undefined} data-open={open || undefined}>
      <div className="sl-envbox">
        <img className="sl-env-img" src={`${ART}/envelope.webp`} alt="" fetchPriority="high" />
        <div className="sl-flap" aria-hidden>
          <img src={`${ART}/envelope-flap.webp`} alt="" fetchPriority="high" />
        </div>
        <div className="sl-fx" aria-hidden>
          <img className="sl-ring" src={`${ART}/spark-ring.webp`} alt="" />
        </div>
        <div className="sl-seal-wrap">
          <button type="button" className="sl-seal" onClick={tap} aria-label="Open the invitation">
            {/* The seal pressed with the couple's initials (seal-JR.webp, made by scripts/seal.py); else the blank seal with the letters on top */}
            <Art src={`${ART}/seal-${initial(d.couple[0])}${initial(d.couple[1])}.webp`}>
              <img src={`${ART}/seal-ivory.webp`} alt="" />
              <Monogram d={d} className="sl-seal-mono" />
            </Art>
          </button>
        </div>
        <div className="sl-fx sl-fx-top" aria-hidden>
          <img className="sl-rim" src={`${ART}/spark-rim.webp`} alt="" />
          <i className="sl-comet" />
        </div>
        <p className="sl-tap" aria-hidden>
          <svg viewBox="0 0 12 8">
            <path d="M1 7l5-5 5 5" />
          </svg>
          Tap to open
        </p>
      </div>
    </div>
  )
}

/* ---------- Hero: cream paper, the invocation, the names and the painted mandap ---------- */

function Hero({ d, open }: { d: Design; open: boolean }) {
  const lines = (d.invocation ?? '').split(/\s*[\n|]\s*/).filter(Boolean)
  const art = useProgress<HTMLDivElement>((p, el) => void (el.style.transform = `translateY(${((p - 0.5) * -30).toFixed(1)}px) scale(${(1 + p * 0.06).toFixed(3)})`))
  return (
    <header className="sl-hero" data-open={open || undefined}>
      <div className="sl-hero-copy">
        {lines.map((l) => (
          <p key={l} className="sl-invocation">
            ॥ {l} ॥
          </p>
        ))}
        <p className="sl-eye">The wedding of</p>
        <h1 className="sl-names">
          <span>{d.couple[0]}</span>
          <em>weds</em>
          <span>{d.couple[1]}</span>
        </h1>
        <p className="sl-eye sl-scrollhint">Scroll down</p>
      </div>
      <div ref={art} className="sl-hero-art">
        <img className="sl-mandap-img" src={`${ART}/mandap.webp`} alt="" fetchPriority="high" />
      </div>
    </header>
  )
}

/* ---------- Dates in words ---------- */

const DAYS = /^(\w+), (\d{1,2}) (\w+) (\d{4})$/
// The save-the-date days run up to the wedding itself (the main event): a Vidaai the next morning is listed with the
// functions but not dated on the invitation.
const parts = (d: Design) => [...new Set(d.events.slice(0, d.events.indexOf(mainOf(d)) + 1).map((e) => e.date))].map((s) => s.match(DAYS)).filter((m): m is RegExpMatchArray => !!m)
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} & ${xs[xs.length - 1]}` : (xs[0] ?? ''))
// "18, 19 & 20 January 2027" (or "30 January – 2 February 2027" across months).
function dateRange(d: Design, short = false) {
  const ps = parts(d)
  if (!ps.length) return ''
  const mon = (m: string) => (short ? m.slice(0, 3) : m)
  const same = ps.every((m) => m[3] === ps[0][3] && m[4] === ps[0][4])
  const last = ps[ps.length - 1]
  if (same) return `${list(ps.map((m) => m[2]))} ${mon(ps[0][3])} ${ps[0][4]}`
  return `${ps[0][2]} ${mon(ps[0][3])} – ${last[2]} ${mon(last[3])} ${last[4]}`
}
const weekdays = (d: Design) => list(parts(d).map((m) => m[1]))
const nth = (n: string) => `${n}${/1[123]$/.test(n) ? 'th' : ['th', 'st', 'nd', 'rd'][+n % 10] ?? 'th'}`
const sup = (n: string) => (
  <>
    {n}
    <sup>{nth(n).slice(n.length)}</sup>
  </>
)

/* ---------- Welcome: the maroon page ---------- */

function Welcome({ d }: { d: Design }) {
  const mono = useProgress<HTMLDivElement>((p, el) => void (el.style.transform = `translateY(${((0.5 - p) * 60).toFixed(1)}px) scale(${(0.9 + clamp(p * 2) * 0.1).toFixed(3)})`))
  const ps = parts(d)
  return (
    <section className="sl-maroon sl-welcome">
      <Torn seed={3} over color="#4e0c22" />
      <div ref={mono}>
        <Monogram d={d} className="sl-mono-xl" own />
      </div>
      <p className="sl-small sl-in">Together with our families</p>
      <p className="sl-lead sl-in">{d.invite || 'we invite you to celebrate our wedding'}</p>
      {ps.length > 0 && <p className="sl-date sl-in">{dateRange(d)}</p>}
      <p className="sl-venue sl-in">{d.venue}</p>
      <Torn seed={5} />
    </section>
  )
}

/* ---------- Mark your calendar: a strip of paper the guest tears off ---------- */

function Calendar({ d }: { d: Design }) {
  const [p, setP] = useState(0)
  const [drag, setDrag] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  const done = p >= 1
  const main = mainOf(d)
  const at = (e: RPointerEvent) => {
    const r = strip.current!.getBoundingClientRect()
    return clamp((e.clientX - r.left) / r.width)
  }
  return (
    <section className="sl-cal">
      <h2 className="sl-h sl-in">Mark your calendar</h2>
      <div className="sl-paper sl-in" data-done={done || undefined}>
        <p className="sl-cal-days">{weekdays(d)}</p>
        <div
          ref={strip}
          className="sl-strip"
          data-drag={drag || undefined}
          style={{ '--p': p } as CSSProperties}
          onPointerDown={(e) => {
            if (done) return
            e.currentTarget.setPointerCapture(e.pointerId)
            setDrag(true)
            setP(Math.max(p, at(e) * 0.3))
          }}
          onPointerMove={(e) => drag && setP(Math.max(p, at(e)))}
          onPointerUp={() => {
            setDrag(false)
            setP(p > 0.35 ? 1 : 0)
          }}
          onPointerCancel={() => (setDrag(false), setP(p > 0.35 ? 1 : 0))}
        >
          <div className="sl-strip-under">
            <Torn seed={11} up color="var(--sl-card)" />
            <p className="sl-strip-d">{dateRange(d, true).toUpperCase()}</p>
            <p className="sl-strip-v">{d.venue}</p>
            <Torn seed={13} color="var(--sl-card)" />
          </div>
          <div className="sl-strip-cover" aria-hidden={done}>
            <p className="sl-swipe">
              <span className="sl-dot" />
              <span className="sl-chev">»</span>
              <span>Swipe to reveal</span>
            </p>
          </div>
          <i className="sl-roll" aria-hidden />
        </div>
        {main && (
          <button type="button" className="sl-pill sl-pill-sm" onClick={() => downloadIcs(main, d)} tabIndex={done ? 0 : -1}>
            <svg viewBox="0 0 16 16" aria-hidden>
              <rect x="2" y="3" width="12" height="11" rx="1.5" />
              <path d="M2 7h12M5 1.5v3M11 1.5v3" />
            </svg>
            Add to calendar
          </button>
        )}
      </div>
      {!done && (
        <button type="button" className="sl-pill sl-in" onClick={() => setP(1)}>
          Reveal the date
        </button>
      )}
    </section>
  )
}

function Countdown({ d }: { d: Design }) {
  const first = d.events.length ? d.events.reduce((a, e) => (istDate(e.start, d.zone) < istDate(a.start, d.zone) ? e : a)) : undefined
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!first || d.hide?.includes('date')) return null
  const left = Math.max(0, istDate(first.start, d.zone).getTime() - now)
  const tiles: [number, string][] = [
    [Math.floor(left / 864e5), 'Days'],
    [Math.floor(left / 36e5) % 24, 'Hours'],
    [Math.floor(left / 6e4) % 60, 'Minutes'],
    [Math.floor(left / 1e3) % 60, 'Seconds'],
  ]
  return (
    <section className="sl-count">
      <p className="sl-script sl-in">{left ? 'Counting down to' : 'The celebrations have begun'}</p>
      {left > 0 && (
        <>
          <h2 className="sl-h sl-h-sm sl-in">Our special day</h2>
          <Rule />
          <dl className="sl-tiles sl-in" aria-label="Time until the celebrations">
            {tiles.map(([n, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <p className="sl-script sl-in">Until we say forever</p>
        </>
      )}
    </section>
  )
}

/* ---------- The families: the elders' blessings, then the bride and the groom in arches ---------- */

// "Daughter of A and B, granddaughter of C and D" -> own parents and grandparents, each a list of names.
function family(text: string) {
  const [own = '', ...rest] = text.split(/,\s*(?=grand)/i)
  const strip = (s: string) => s.replace(/^\s*(beloved\s+)?(grand)?(daughter|son|child)\s+of\s+/i, '').trim()
  const names = (s: string) => strip(s).split(/\s+(?:and|&)\s+/i).filter(Boolean)
  return { own: names(own), grand: rest.flatMap(names), plain: !/\bof\b/i.test(own) ? own.trim() : '' }
}
const Names = ({ xs }: { xs: string[] }) => (
  <p className="sl-fam-n">
    {xs.map((x, i) => (
      <span key={i}>
        {i > 0 && <> &amp;<br /></>}
        {x}
      </span>
    ))}
  </p>
)

function Families({ d }: { d: Design }) {
  const bride = family(d.parents[0] ?? '')
  const groom = family(d.parents[1] ?? '')
  const role = ['The bride', 'The groom']
  const fams = [bride, groom]
  return (
    <section className="sl-maroon sl-fams">
      <Torn seed={7} up color="var(--sl-cream)" />
      {bride.grand.length > 0 && (
        <div className="sl-in">
          <p className="sl-script sl-on-maroon">with the blessings of</p>
          <Names xs={bride.grand} />
        </div>
      )}
      <p className="sl-script sl-on-maroon sl-in">cordially invite you to the wedding of</p>
      <Rule />
      {[0, 1].map((i) => (
        <div key={i}>
          {i === 1 && <p className="sl-amp sl-in">&amp;</p>}
          <article className="sl-arch sl-in">
            <p className="sl-ini" aria-hidden>
              {initial(d.couple[i])}
            </p>
            <p className="sl-role">{role[i]}</p>
            <h3 className="sl-cname">{d.couple[i]}</h3>
            <Rule />
            {i === 1 && fams[i].grand.length > 0 && (
              <>
                <p className="sl-fam-k">grandson of</p>
                <Names xs={fams[i].grand} />
              </>
            )}
            {fams[i].own.length > 0 && !fams[i].plain && (
              <>
                <p className="sl-fam-k">{i ? 'beloved son of' : 'beloved daughter of'}</p>
                <Names xs={fams[i].own} />
              </>
            )}
            {fams[i].plain && <p className="sl-fam-n">{fams[i].plain}</p>}
          </article>
        </div>
      ))}
      <Rule />
      <Torn seed={9} />
    </section>
  )
}

/* ---------- Introducing the groom and bride: arch portraits with their own words ---------- */

function Meet({ d }: { d: Design }) {
  const meet = (d.meet ?? []).map((m, i) => ({ ...m, i })).filter((m) => m.bio.trim() || m.own) // a portrait alone is enough
  if (!meet.length) return null
  const order = meet // the bride first
  return (
    <section className="sl-meet">
      <p className="sl-script sl-in">Introducing</p>
      <h2 className="sl-h sl-in">
        The {order.map((m) => (m.i ? 'groom' : 'bride')).join(' & ')}
      </h2>
      <Rule />
      {order.map((m, k) => (
        <div key={m.i}>
          {k > 0 && <p className="sl-amp sl-amp-gold sl-in">&amp;</p>}
          <article className="sl-portrait sl-in">
            {m.photo && (
              <div className="sl-portrait-arch">
                <img src={m.photo.small} alt={m.photo.alt} loading="lazy" style={{ objectPosition: m.photo.pos }} />
              </div>
            )}
            <div className="sl-portrait-card">
              <p className="sl-role sl-role-dark">{m.i ? 'The groom' : 'The bride'}</p>
              <h3 className="sl-cname sl-cname-dark">{m.name}</h3>
              {m.bio.trim() && <p>{m.bio}</p>}
            </div>
          </article>
        </div>
      ))}
    </section>
  )
}

/* ---------- Celebrations: a swinging marigold garland, then each function with its painting ---------- */

function GarlandDrawn() {
  const strand = (y: number, sag: number, n: number, r: number, shift: number) =>
    Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1)
      const x = t * 400
      const yy = y + Math.sin(t * Math.PI) * sag + Math.sin(t * Math.PI * 2 + shift) * 6
      return <circle key={i} cx={x} cy={yy} r={r} fill={i % 2 ? '#f59e0b' : '#fbbf24'} stroke="#d97706" strokeWidth="1" />
    })
  return (
    <svg className="sl-garland-svg" viewBox="0 -10 400 130" aria-hidden>
      <g className="sl-swing-a">{strand(10, 70, 34, 7, 0)}</g>
      <g className="sl-swing-b">{strand(0, 50, 30, 6.5, 1.2)}</g>
      <g className="sl-swing-a">{strand(24, 90, 36, 7.5, 2.4)}</g>
    </svg>
  )
}

const KINDS: [RegExp, string][] = [
  [/maayra|mayra|mameru|bhaat/i, 'maayra'],
  [/haldi|pithi|ubtan|mayun/i, 'haldi'],
  [/meh[ae]?n?d[hi]|henna/i, 'mehendi'],
  [/sangeet|rhythm|cocktail|garba|dandiya|party/i, 'sangeet'],
  [/carnival|jashn|mela/i, 'carnival'],
  [/paath|path|puja|pooja|havan|ganesh/i, 'paath'],
  [/baraat|swagat|ghudchadi/i, 'baraat'],
  [/varmala|jaimala|jaymala/i, 'varmala'],
  [/phere|phera|pheras|vivah|lagna|shaadi|wedding/i, 'phere'],
  [/recep/i, 'reception'],
  [/vidaai|vidai|bidaai|farewell/i, 'vidaai'],
]
const kindOf = (name: string) => KINDS.find(([re]) => re.test(name))?.[1] ?? 'paath'

function IconDrawn({ kind }: { kind: string }) {
  const p: Record<string, ReactNode> = {
    maayra: <><path d="M10 40h44l-4 12H14z" /><path d="M18 40c0-8 6-14 14-14s14 6 14 14" /><circle cx="32" cy="20" r="5" /></>,
    haldi: <><path d="M14 44h36c0 8-8 12-18 12S14 52 14 44z" /><path d="M20 44c2-10 22-10 24 0" /><circle cx="32" cy="22" r="8" /></>,
    mehendi: <><path d="M24 54V30a4 4 0 0 1 8 0v-6a4 4 0 0 1 8 0v8a4 4 0 0 1 8 0v14c0 6-4 10-12 10h-4c-6 0-8-2-8-6z" /><circle cx="36" cy="40" r="3" /></>,
    sangeet: <><path d="M26 46V16l22-5v29" /><circle cx="21" cy="46" r="5" /><circle cx="43" cy="40" r="5" /></>,
    carnival: <><path d="M32 8l5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1z" /><path d="M12 54l6-10M52 54l-6-10M32 54v-8" /></>,
    paath: <><path d="M16 46h32c0 6-7 10-16 10s-16-4-16-10z" /><path d="M32 12c5 6 6 11 0 18-6-7-5-12 0-18z" /></>,
    baraat: <><path d="M10 44h44v-8l-8-10H22l-8 10z" /><circle cx="20" cy="46" r="5" /><circle cx="44" cy="46" r="5" /></>,
    varmala: <><circle cx="32" cy="34" r="18" strokeDasharray="2 4" /><circle cx="32" cy="34" r="10" /></>,
    phere: <><path d="M20 52l12-34 12 34" /><path d="M26 40h12" /><path d="M32 10c3 3 3 6 0 8-3-2-3-5 0-8z" /></>,
    reception: <><path d="M22 54h20M32 54V36M20 16h24l-4 16a8 8 0 0 1-16 0z" /></>,
    vidaai: <><path d="M14 30h36v18H14z" /><path d="M10 30l22-14 22 14M8 52h48" /></>,
  }
  return (
    <svg viewBox="0 0 64 64" className="sl-ico" aria-hidden>
      {p[kind] ?? p.paath}
    </svg>
  )
}

function Events({ d }: { d: Design }) {
  const garland = useProgress<HTMLDivElement>((p, el) => void (el.style.transform = `translateX(${((p - 0.5) * 24).toFixed(1)}px)`))
  if (!d.events.length) return null
  return (
    <section id="events" className="sl-events">
      <div ref={garland} className="sl-garland">
        <Art src={`${ART}/garland.webp`} className="sl-garland-img">
          <GarlandDrawn />
        </Art>
      </div>
      <p className="sl-script sl-in">You are invited to our</p>
      <h2 className="sl-h sl-h-sm sl-in">Celebrations</h2>
      <Rule />
      <ol>
        {d.events.map((e) => {
          const kind = kindOf(e.name)
          return (
            <li key={e.id} className="sl-ev sl-in">
              <div className="sl-ev-art">
                <Art src={`${ART}/events/${kind}.webp`}>
                  <IconDrawn kind={kind} />
                </Art>
              </div>
              <div className="sl-ev-text">
                <h3>{e.name}</h3>
                <p className="sl-ev-d">{e.date}</p>
                <p className="sl-ev-t">{e.time}</p>
                {(e.place || d.venue) && (
                  <>
                    <p className="sl-ev-k">Venue</p>
                    <p className="sl-ev-v">{e.place || d.venue.split(',')[0]}</p>
                  </>
                )}
                {e.note && <p className="sl-ev-n">{e.note}</p>}
                <p className="sl-ev-l">
                  <button type="button" onClick={() => downloadIcs(e, d)}>
                    Add to calendar
                  </button>
                  {e.map && (e.place || e.map !== mapsUrl(d.venue)) && (
                    <a href={e.map} target="_blank" rel="noreferrer">
                      Directions
                    </a>
                  )}
                  {e.live && (
                    <a href={e.live} target="_blank" rel="noreferrer">
                      Watch live
                    </a>
                  )}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/* ---------- The venue: a map, directions, and a note on arriving ---------- */

function Venue({ d }: { d: Design }) {
  if (!d.venue) return null
  const [name, ...rest] = d.venue.split(',').map((s) => s.trim())
  const notes = [d.stay, ...d.notes].filter((n): n is string => !!n?.trim())
  return (
    <section id="venue" className="sl-venue-s">
      <p className="sl-script sl-in">Find your way to</p>
      <h2 className="sl-h sl-h-sm sl-in">The venue</h2>
      <Rule />
      <div className="sl-map sl-in">
        <iframe title={`Map of ${d.venue}`} src={`https://maps.google.com/maps?q=${encodeURIComponent(d.venue)}&z=15&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      </div>
      <p className="sl-venue-n sl-in">{name}</p>
      {rest.length > 0 && <p className="sl-venue-c sl-in">{rest.join(', ')}</p>}
      <a className="sl-pill sl-in" href={mapsUrl(d.venue)} target="_blank" rel="noreferrer">
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M8 15s5-5 5-9A5 5 0 0 0 3 6c0 4 5 9 5 9z" />
          <circle cx="8" cy="6" r="1.8" />
        </svg>
        Get directions
      </a>
      {notes.length > 0 && (
        <div className="sl-arrive sl-in">
          <Art src={`${ART}/car.webp`} className="sl-car">
            <svg className="sl-car" viewBox="0 0 200 90" aria-hidden>
              <path d="M20 66h160v-14l-22-8-18-20H66L46 44l-24 8z" fill="#c62828" />
              <path d="M72 28h52l14 16H58z" fill="#e3f2fd" />
              <circle cx="56" cy="68" r="12" fill="#222" />
              <circle cx="146" cy="68" r="12" fill="#222" />
              <circle cx="56" cy="68" r="5" fill="#bbb" />
              <circle cx="146" cy="68" r="5" fill="#bbb" />
            </svg>
          </Art>
          <p className="sl-script">Pulling up?</p>
          <h3 className="sl-h sl-h-xs">Arrive in style</h3>
          {notes.map((n, i) => (
            <p key={i} className="sl-note">
              {n}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------- Dress code: a 3D rack of outfits, one per function ---------- */

const LOOKS: [RegExp, string][] = [
  [/glitter|sequin|sparkl|shimmer|bling/i, 'glitter'],
  [/pastel/i, 'pastel'],
  [/royal|regal/i, 'royal'],
  [/indo|western|fusion/i, 'indowestern'],
  [/white|ivory/i, 'white'],
  [/yellow|haldi/i, 'yellow'],
  [/tradition|ethnic|desi/i, 'traditional'],
]
const lookOf = (s: string) => LOOKS.find(([re]) => re.test(s))?.[1] ?? 'traditional'

function RackDrawn({ colors }: { colors: string[] }) {
  const [a, b = a, c = b] = colors.length ? colors : ['#b3123e', '#8a1238', '#1f6b3a']
  return (
    <svg className="sl-rack-svg" viewBox="0 0 240 260" aria-hidden>
      <defs>
        <linearGradient id="slbrass" x1="0" x2="1">
          <stop offset="0" stopColor="#a5782a" />
          <stop offset=".5" stopColor="#f2d48a" />
          <stop offset="1" stopColor="#a5782a" />
        </linearGradient>
      </defs>
      <path d="M30 240V54q0-34 34-34h112q34 0 34 34v186" fill="none" stroke="url(#slbrass)" strokeWidth="7" />
      <path d="M120 20V6" stroke="url(#slbrass)" strokeWidth="5" />
      <circle cx="120" cy="6" r="5" fill="#f2d48a" />
      <rect x="18" y="236" width="204" height="10" rx="3" fill="url(#slbrass)" />
      <path d="M30 58h180" stroke="url(#slbrass)" strokeWidth="4" />
      {/* her outfit */}
      <path d="M84 60v8M72 68h24l4 30H68z" stroke="#d6b06a" strokeWidth="2" fill={a} />
      <path d="M68 98h32l26 132H42z" fill={a} />
      <path d="M44 216h80l2 14H42z" fill="#e0b25a" opacity=".85" />
      <path d="M98 70q16 40 4 150" stroke={c} strokeWidth="10" fill="none" opacity=".9" />
      {/* his outfit */}
      <path d="M160 60v8M146 68h28l6 86h-40z" stroke="#d6b06a" strokeWidth="2" fill={b} />
      <path d="M140 154h40l-4 76h-32z" fill="#f3ead8" />
      <circle cx="160" cy="90" r="1.6" fill="#e0b25a" />
      <circle cx="160" cy="104" r="1.6" fill="#e0b25a" />
      <circle cx="160" cy="118" r="1.6" fill="#e0b25a" />
    </svg>
  )
}

function Dress({ d }: { d: Design }) {
  const items = (d.dress ?? []).filter((x) => x.event.trim())
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  useEffect(() => {
    const t = track.current
    if (!t) return
    let raf = 0
    // Each rack scales and blurs with its distance from the middle, so the side racks sit back.
    const draw = () => {
      raf = 0
      const mid = t.scrollLeft + t.clientWidth / 2
      let best = 0
      let bestD = Infinity
      ;[...t.children].forEach((c, i) => {
        const el = c as HTMLElement
        const dist = (el.offsetLeft + el.offsetWidth / 2 - mid) / el.offsetWidth
        const a = Math.min(1, Math.abs(dist))
        el.style.setProperty('--k', a.toFixed(3))
        el.style.setProperty('--dir', String(Math.sign(dist)))
        if (Math.abs(dist) < bestD) ((bestD = Math.abs(dist)), (best = i))
      })
      setAt(best)
    }
    const kick = () => void (raf ||= requestAnimationFrame(draw))
    t.addEventListener('scroll', kick, { passive: true })
    addEventListener('resize', kick)
    // the painted racks change the track's size as they load, so draw again then
    const ro = new ResizeObserver(kick)
    ;[t, ...t.children].forEach((c) => ro.observe(c))
    draw()
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      t.removeEventListener('scroll', kick)
      removeEventListener('resize', kick)
    }
  }, [items.length])
  if (!items.length) return null
  const go = (i: number) => {
    const t = track.current
    const el = t?.children[i] as HTMLElement | undefined
    if (t && el) t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  const cur = items[at] ?? items[0]
  return (
    <section id="dress" className="sl-maroon sl-dress">
      <Torn seed={15} up color="var(--sl-cream)" />
      <p className="sl-small sl-in">What to wear</p>
      <h2 className="sl-title sl-in">Dress Code</h2>
      <Rule />
      <p key={cur.event} className="sl-dress-e">
        {cur.event}
      </p>
      <div className="sl-rack-wrap">
        <div ref={track} className="sl-track" tabIndex={0} aria-label="Dress code for each function, swipe to see the next">
          {items.map((x, i) => (
            <button key={i} type="button" className="sl-slide" onClick={() => go(i)} aria-label={`${x.event}: ${x.look}`} aria-current={i === at || undefined}>
              <Art src={`${ART}/dress/${lookOf(x.look)}.webp`} className="sl-rack-img">
                <RackDrawn colors={x.colors ?? []} />
              </Art>
            </button>
          ))}
        </div>
        <button type="button" className="sl-arrow sl-arrow-l" onClick={() => go(Math.max(0, at - 1))} aria-label="Previous outfit" disabled={at === 0}>
          ‹
        </button>
        <button type="button" className="sl-arrow sl-arrow-r" onClick={() => go(Math.min(items.length - 1, at + 1))} aria-label="Next outfit" disabled={at === items.length - 1}>
          ›
        </button>
      </div>
      <p key={cur.look} className="sl-dress-l">
        {cur.look}
      </p>
      {cur.colors && (
        <p className="sl-swatches" aria-hidden>
          {cur.colors.map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
        </p>
      )}
      <div className="sl-pager" aria-hidden>
        {items.map((_, i) => (
          <i key={i} data-on={i === at || undefined} />
        ))}
      </div>
      <p className="sl-small sl-faint">Swipe to explore</p>
      <Torn seed={17} />
    </section>
  )
}

/* ---------- Moments: polaroids sealed in wax, turned with a swipe ---------- */

function WaxSeal({ d, className = '' }: { d: Design; className?: string }) {
  return (
    <span className={`sl-wax ${className}`} aria-hidden>
      <Art src={`${ART}/seal-red.webp`}>
        <span className="sl-wax-drawn">
          {initial(d.couple[0])}
          {initial(d.couple[1])}
        </span>
      </Art>
    </span>
  )
}

function Moments({ d }: { d: Design }) {
  const shots = d.story.length ? d.story.map((s) => ({ photo: s.photo, caption: s.title })) : d.gallery.map((p) => ({ photo: p, caption: '' }))
  const [at, setAt] = useState(0)
  const [fling, setFling] = useState(0) // -1 or 1 while the top photo flies off
  const start = useRef<number | null>(null)
  if (!shots.length || d.hide?.includes('gallery')) return null
  const turn = (dir: number) => {
    if (fling) return
    setFling(dir)
    window.setTimeout(() => ((setAt((a) => (a + (dir > 0 ? 1 : shots.length - 1)) % shots.length)), setFling(0)), reducedMotion() ? 0 : 420)
  }
  const top = shots[at]
  const next = shots[(at + 1) % shots.length]
  return (
    <section id="moments" className="sl-moments">
      <p className="sl-small sl-small-dark sl-in">Our story</p>
      <h2 className="sl-title sl-title-dark sl-in">Our Favourite Moments</h2>
      <p className="sl-script sl-in">Swipe left or right to turn the photo</p>
      <p className="sl-turns sl-in">
        <button type="button" onClick={() => turn(-1)} aria-label="Previous photo">
          «
        </button>
        <span className="sl-dot sl-dot-dark" />
        <button type="button" onClick={() => turn(1)} aria-label="Next photo">
          »
        </button>
      </p>
      <div
        className="sl-stack sl-in"
        onPointerDown={(e) => (start.current = e.clientX)}
        onPointerUp={(e) => {
          if (start.current === null) return
          const dx = e.clientX - start.current
          start.current = null
          if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1)
        }}
      >
        {shots.length > 1 && (
          <figure className="sl-polaroid sl-polaroid-back">
            <img src={next.photo.small} alt="" loading="lazy" style={{ objectPosition: next.photo.pos }} />
          </figure>
        )}
        <figure key={at} className="sl-polaroid" data-fling={fling || undefined} style={{ '--f': fling } as CSSProperties}>
          <WaxSeal d={d} />
          <img src={top.photo.small} srcSet={top.photo.srcSet} sizes="80vw" alt={top.photo.alt} draggable={false} style={{ objectPosition: top.photo.pos }} />
        </figure>
      </div>
      {top.caption && <p className="sl-caption">{top.caption}</p>}
    </section>
  )
}

/* ---------- RSVP: a deckled card under a wax seal that slides into a velvet envelope ---------- */

function Rsvp({ d, slug }: { d: Design; slug?: string }) {
  const c = d.rsvpContact
  // The card sinks into the velvet envelope (its back behind the card, its pocket in front) as the guest scrolls past it.
  const wrap = useProgress<HTMLDivElement>((p, el) => {
    const k = clamp((p - 0.62) / 0.3)
    el.style.setProperty('--sink', k.toFixed(3))
  })
  return (
    <section className="sl-rsvp">
      <div ref={wrap} className="sl-rsvp-wrap">
        <img src={`${ART}/envelope-back.webp`} className="sl-envelope" alt="" loading="lazy" decoding="async" />
        <div className="sl-rsvp-card">
          <WaxSeal d={d} className="sl-wax-top" />
          <p className="sl-small sl-small-dark">Kindly reply</p>
          <h2 className="sl-title sl-title-dark">RSVP</h2>
          <p className="sl-script">
            Confirm your attendance
            <br />
            &amp; send your warm wishes
          </p>
          {d.rsvpBy && <p className="sl-rsvp-by">Kindly reply by {d.rsvpBy}</p>}
          <RsvpForm d={d} slug={slug} />
        </div>
        <img src={`${ART}/envelope-red.webp`} className="sl-envelope sl-envelope-front" alt="" loading="lazy" decoding="async" />
      </div>
      {c && (c.names.length > 0 || c.phones.length > 0) && (
        <div className="sl-reach sl-in">
          <p className="sl-small sl-small-dark">For any query, reach out to</p>
          <Rule />
          {c.names.length > 0 && (
            <p className="sl-reach-n">
              {c.names.map((n, i) => (
                <span key={i}>
                  {i > 0 && (i === c.names.length - 1 ? <em> and </em> : ', ')}
                  {n}
                </span>
              ))}
            </p>
          )}
          {c.phones.length > 0 && (
            <p className="sl-reach-p">
              {c.phones.map((p) => (
                <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`}>
                  {p}
                </a>
              ))}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

function Wishes({ d }: { d: Design }) {
  if (!d.compliments?.length) return null
  return (
    <section className="sl-wishes">
      <p className="sl-script sl-in">With love &amp;</p>
      <h2 className="sl-h sl-h-sm sl-in">Warm wishes</h2>
      <Rule />
      <p className="sl-small sl-small-dark sl-in">With best compliments from</p>
      <p className="sl-compl sl-in">
        {d.compliments.map((x, i) => (
          <span key={i}>
            {i > 0 && (i === d.compliments!.length - 1 ? <em> and </em> : ', ')}
            {x}
          </span>
        ))}
      </p>
      {d.hide?.includes('rsvp') && !!d.rsvpContact?.phones.length && (
        <p className="sl-reach-p sl-in">
          {d.rsvpContact.phones.map((p) => (
            <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`}>
              {p}
            </a>
          ))}
        </p>
      )}
    </section>
  )
}

export default function Seal({ d, mode, slug, opened }: SiteProps) {
  useLenis()
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(!!opened || mode === 'preview')
  useReveal(root, d)
  useEffect(() => {
    document.documentElement.style.overflow = open ? '' : 'hidden'
    return () => void (document.documentElement.style.overflow = '')
  }, [open])
  const ps = parts(d)
  return (
    <div ref={root} className="ov sl" style={{ ...themeVars(d), ...(d.style?.accent && { '--sl-gold': d.style.accent, '--sl-gold-text': d.style.accent }), ...(d.style?.text && { '--sl-ink': d.style.text }) } as CSSProperties}>
      <Gate d={d} open={open} onOpen={() => setOpen(true)} />
      {/* The card has no menu bar; a sample keeps the bar back to the designs and "Make yours". */}
      {mode === 'demo' && <SiteNav d={d} mode={mode} links={[]} show={open} className="sl-nav" namesClass="sl-nav-names" />}
      <Music music={d.music} />
      <Hero d={d} open={open} />
      <Welcome d={d} />
      <div className="sl-petal-zone">
        <Petals />
        <Calendar d={d} />
        <Countdown d={d} />
        <Families d={d} />
      </div>
      <Meet d={d} />
      <Events d={d} />
      <Venue d={d} />
      <Dress d={d} />
      <Moments d={d} />
      {!d.hide?.includes('rsvp') && <Rsvp d={d} slug={slug} />}
      <Wishes d={d} />
      {!d.hide?.includes('blessings') && <Blessings d={d} slug={slug} />}
      <GuestPhotos d={d} slug={slug} />
      <Shagun d={d} />
      <footer className="sl-maroon sl-footer">
        <Torn seed={19} up color="var(--sl-cream)" />
        <Monogram d={d} className="sl-mono-xl" own />
        <Rule />
        <p className="sl-script sl-on-maroon">With Love,</p>
        <p className="sl-ft-names">
          {d.couple[0]} <span>&amp;</span> {d.couple[1]}
        </p>
        {ps.length > 0 && (
          <p className="sl-ft-d">
            {ps.map((m, i) => (
              <span key={i}>
                {i > 0 && (i === ps.length - 1 ? ' & ' : ', ')}
                {sup(m[2])}
              </span>
            ))}{' '}
            {ps[ps.length - 1][3]} {ps[ps.length - 1][4]}
          </p>
        )}
        <p className="sl-ft-v">{d.venue}</p>
        {d.note && <p className="sl-ft-note">{d.note}</p>}
        <div className="sl-ft-site">
          <SiteFooter d={d} mode={mode} slug={slug} />
        </div>
      </footer>
    </div>
  )
}
