import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Emblem } from '../card/motifs'
import { zoned } from '../dates'
import { designByPath, designPath, designTitle, DESIGNS, MAX_GALLERY_PREMIUM, mainOf, mapsUrl, type Design } from './designs'
import { track } from '../analytics'
import { api, API } from './api'
import { Music, youTubeId } from './music'
import { Backdrop, Blessings, Shagun, GuestPhotos, PageSwitch, PhotoCredits, RsvpForm, SeeAlso, downloadIcs, jump, reducedMotion, useLenis, useTitle } from './shared'
// Shehar Sketch's names hand (the card app loads it in App.tsx, which a couple's site never loads).
import '@fontsource/mrs-saint-delafield/400.css'
import './organza.css'
import './site.css'
// Peeli Gaadi's two hands (the card app loads them in App.tsx, which a couple's site never loads).
import '@fontsource/allison/400.css'
import '@fontsource/gilda-display/400.css'

// One wedding website, drawn from a design in designs.ts: a demo (/websites/<id>), a couple's published site
// (HostedSite.tsx, mode 'hosted') or the editor's live preview (mode 'preview'). Every design shares the same sections and
// interactions (gate, unrolling scrolls, rolling save-the-date, hanging frames, arch cards); the theme colours,
// display face and hero layout are what tell them apart.

export const themeVars = ({ theme: t }: Design) =>
  ({ '--ov-kohl': t.bg, '--ov-smoke': t.raised, '--ov-zari': t.accent, '--ov-zari-deep': t.accent, '--ov-mogra': t.text, '--ov-gulab': t.soft, '--font-serif': t.display, '--ov-script': t.script, '--st-panel': t.panel ?? t.raised, '--st-panel-text': t.panelText ?? t.text }) as CSSProperties

// Event times are written in IST.
// A start (the venue's wall time) as a moment, in the site's zone (IST unless the couple set one).
export const istDate = (t: string, zone?: string) => zoned(t, zone) ?? new Date(NaN)
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

// True once the element has scrolled into view; it stays true so reveals play once.
function useInView<T extends Element>(margin = '-12% 0px') {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [margin])
  return [ref, seen] as const
}

function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} className={`st-reveal ${className}`} data-in={seen || undefined} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  )
}

/* ---------- Gate: two carved doors with a wax seal; tapping opens them onto the hero ---------- */

export function Gate({ d, open, onOpen }: { d: Design; open: boolean; onOpen: () => void }) {
  const [gone, setGone] = useState(open)
  useEffect(() => {
    if (!open) return setGone(false) // the designs page closes it again
    const t = setTimeout(() => setGone(true), 1900)
    return () => clearTimeout(t)
  }, [open])
  if (gone) return null
  if (d.gate === 'trifold') return <Trifold d={d} open={open} onOpen={onOpen} />
  return (
    <div className="st-gate" data-open={open || undefined} data-art={d.doors ? '' : undefined}>
      <div className="st-door st-door-l" aria-hidden>
        {d.doors ? <img src={d.doors} alt="" className="st-door-art" /> : <span className="st-door-panel" />}
      </div>
      <div className="st-door st-door-r" aria-hidden>
        {d.doors ? <img src={d.doors} alt="" className="st-door-art" /> : <span className="st-door-panel" />}
      </div>
      <div className="st-gate-center">
        {d.invocation && <p className="st-script text-lg text-(--ov-zari)">{d.invocation}</p>}
        <p className="ov-meta uppercase text-(--ov-zari)">You are invited</p>
        <button type="button" onClick={onOpen} className="st-seal ov-press" aria-label={`Open the invitation from ${d.couple.join(' and ')}`}>
          <span className="ov-display text-3xl">
            {[...d.couple[0]][0]}
            <i className="st-amp text-2xl">&amp;</i>
            {[...d.couple[1]][0]}
          </span>
        </button>
        <p className="ov-display mt-2 text-2xl italic">{d.couple.join(' & ')}</p>
        {d.nativeNames && <p className="st-script text-xl">{d.nativeNames}</p>}
        <p className="ov-meta mt-1 text-[0.68rem] uppercase opacity-70">Tap the seal to open</p>
      </div>
    </div>
  )
}

// A lotus on a curling stem with two buds and three leaves. Drawn for these sites.
function Sprig({ flip }: { flip?: boolean }) {
  const pink = 'var(--ov-zari)'
  return (
    <svg viewBox="0 0 120 200" className={`st-sprig ${flip ? '-scale-x-100' : ''}`} aria-hidden>
      <path d="M58 196 C50 160 70 140 62 112 C56 90 40 80 46 52 C50 36 62 28 70 20" fill="none" stroke="#5d6b3e" strokeWidth="3" strokeLinecap="round" />
      <path d="M60 150 C40 146 26 132 22 116 C40 116 56 128 60 150 Z" fill="#6f8a5a" />
      <path d="M62 120 C82 112 96 96 98 80 C80 84 66 98 62 120 Z" fill="#7d9a64" />
      <path d="M48 70 C32 64 22 50 22 36 C38 42 48 54 48 70 Z" fill="#6f8a5a" />
      <g transform="translate(60 108)">
        {[-60, -30, 0, 30, 60].map((r) => (
          <ellipse key={r} rx="7" ry="20" cy="-14" transform={`rotate(${r})`} fill={pink} opacity={r === 0 ? 1 : 0.82} stroke="#fff" strokeWidth="0.8" />
        ))}
        <ellipse rx="10" ry="5" cy="2" fill="#e9c46a" />
      </g>
      <g transform="translate(70 20)">
        <ellipse rx="7" ry="12" fill={pink} />
        <path d="M-7 4 C-4 10 4 10 7 4" fill="#6f8a5a" />
      </g>
      <g transform="translate(22 110) rotate(-30)">
        <ellipse rx="5" ry="9" fill={pink} opacity="0.85" />
      </g>
    </svg>
  )
}

// The tri-fold opening card: a centre panel with the emblem, invocation and a "Tap to open" tab, between two
// flaps that swing outward when it is tapped.
function Trifold({ d, open, onOpen }: { d: Design; open: boolean; onOpen: () => void }) {
  const flap = (side: 'l' | 'r') => (
    <div className={`st-flap st-flap-${side}`} aria-hidden>
      <div className="st-flap-half">
        <Sprig flip={side === 'r'} />
      </div>
      <div className="st-flap-half">
        <Elephant flip={side === 'r'} />
      </div>
    </div>
  )
  return (
    <div className="st-gate st-tri" data-open={open || undefined} style={{ '--st-flap': d.flap ?? 'var(--ov-smoke)' } as CSSProperties}>
      {flap('l')}
      <div className="st-tri-center">
        {d.emblem && <Emblem symbol={d.emblem} color="var(--st-deep)" accent="var(--ov-zari)" size={96} />}
        {d.invocation && <p className="st-script mt-6 text-[clamp(1.6rem,3vw,2.2rem)] text-(--st-deep)">{d.invocation}</p>}
        <p className="ov-display mt-6 max-w-[18ch] text-[clamp(1.3rem,2.4vw,1.7rem)] leading-snug text-(--st-deep)">We joyfully invite you to celebrate the wedding of…</p>
        {d.nativeNames && <p className="st-script mt-4 text-[clamp(1.3rem,2.4vw,1.7rem)] text-(--ov-zari)">{d.nativeNames}</p>}
        <button type="button" onClick={onOpen} className="st-tab ov-press mt-10">
          Tap to open
        </button>
      </div>
      {flap('r')}
    </div>
  )
}

/* ---------- Hero ---------- */

// heading: shown above the countdown only while it runs, so it switches with it at the start time.
function Countdown({ to, zone, heading }: { to: string; zone?: string; heading?: ReactNode }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const left = Math.max(0, istDate(to, zone).getTime() - now)
  // A site stays up for a month after the wedding: no row of zeros then.
  if (!left) return <p className="ov-display mt-10 text-[clamp(1.6rem,4vw,2.6rem)] italic">The celebrations have begun</p>
  const parts: [number, string][] = [
    [Math.floor(left / 864e5), 'days'],
    [Math.floor(left / 36e5) % 24, 'hours'],
    [Math.floor(left / 6e4) % 60, 'min'],
    [Math.floor(left / 1e3) % 60, 'sec'],
  ]
  return (
    <>
      {heading}
      <dl className="mt-10 flex justify-center gap-3 sm:gap-5" aria-label="Time until the wedding">
        {parts.map(([n, label]) => (
          <div key={label} className="st-count flex flex-col-reverse items-center">
            <dt className="ov-meta mt-1.5 text-[0.6rem] uppercase opacity-70">{label}</dt>
            <dd className="ov-display text-[clamp(1.6rem,4vw,2.6rem)] leading-none tabular-nums">{String(n).padStart(2, '0')}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

// Each letter rises in turn once the gate has opened. Letters are split as a reader sees them (graphemes), so a
// Devanagari or Gujarati vowel sign stays on its consonant instead of drawing as a lone mark.
const graphemes = (text: string) => (typeof Intl.Segmenter === 'function' ? Array.from(new Intl.Segmenter().segment(text), (s) => s.segment) : [...text])
function Letters({ text, start }: { text: string; start: number }) {
  return (
    <span aria-label={text}>
      {graphemes(text).map((c, i) => (
        <span key={i} aria-hidden className="st-letter" style={{ animationDelay: `${start + i * 70}ms` }}>
          {c}
        </span>
      ))}
    </span>
  )
}

function Names({ d, open }: { d: Design; open: boolean }) {
  const main = mainOf(d)
  if (!open) return <div className="h-[50svh]" />
  return (
    <div>
      <p className="ov-meta st-fade uppercase text-(--ov-gulab)" style={{ animationDelay: '500ms' }}>
        Together with their families
      </p>
      {/* Shehar Sketch (painted doors) beside its drawing: names sized to half the screen, each kept whole. Other designs keep their own sizing and wrapping. */}
      <h1 className={`ov-display st-glow mt-6 ${d.doors ? 'text-[clamp(3.2rem,5.6vw,6rem)]' : 'text-[clamp(3.2rem,10vw,8rem)]'} leading-[0.95] [overflow-wrap:anywhere]`}>
        <span className={`block sm:inline ${d.doors ? 'sm:whitespace-nowrap' : ''}`}>
          <Letters text={d.couple[0]} start={700} />
        </span>
        <span className="st-amp st-fade block sm:inline" style={{ animationDelay: `${900 + d.couple[0].length * 70}ms` }}>
          &amp;
        </span>
        <span className={`block sm:inline ${d.doors ? 'sm:whitespace-nowrap' : ''}`}>
          <Letters text={d.couple[1]} start={1100 + d.couple[0].length * 70} />
        </span>
      </h1>
      {d.nativeNames && (
        <p className="st-script st-glow st-fade mt-5 text-[clamp(1.5rem,3.4vw,2.3rem)]" style={{ animationDelay: '2000ms' }}>
          {d.nativeNames}
        </p>
      )}
      <div className="st-fade" style={{ animationDelay: '2200ms' }}>
        <p className="ov-meta mt-7 uppercase">
          {[main.date.split(', ')[1], d.city].filter(Boolean).join(' · ')}
        </p>
        <Countdown to={main.start} zone={d.zone} />
      </div>
    </div>
  )
}

// Scrolling past a full-bleed hero walks you into the photo: it scales up while the names fade.
function useScrollZoom() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (reducedMotion()) return
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => ref.current?.style.setProperty('--p', String(Math.min(1, scrollY / innerHeight))))
    }
    addEventListener('scroll', on, { passive: true })
    return () => (cancelAnimationFrame(raf), removeEventListener('scroll', on))
  }, [])
  return ref
}

function Hero({ d, open }: { d: Design; open: boolean }) {
  const zoomRef = useScrollZoom()
  const dust = <div className="st-dust" aria-hidden />
  if (d.layout === 'split')
    return (
      <header className="grid min-h-svh md:grid-cols-2">
        <div className="relative min-h-[52svh] overflow-hidden md:min-h-0">
          <Backdrop photo={d.hero} eager className={open ? 'st-zoom' : ''} />
        </div>
        <div className="relative grid place-items-center overflow-hidden px-6 py-20 text-center">
          {dust}
          <div className="st-frame-lines" aria-hidden />
          <Names d={d} open={open} />
        </div>
      </header>
    )
  if (d.layout === 'arch')
    return (
      <header className="relative flex min-h-svh flex-col items-center justify-center gap-12 overflow-hidden px-6 pb-20 pt-28 text-center">
        {dust}
        <div className="st-arch relative h-[48svh] w-[min(76vw,340px)]">
          <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
            <Backdrop photo={d.hero} eager className={open ? 'st-zoom' : ''} />
          </div>
        </div>
        <Names d={d} open={open} />
      </header>
    )
  return (
    <header ref={zoomRef} className="st-veil relative grid min-h-svh content-start justify-items-center overflow-hidden px-6 pt-[10svh] text-center">
      <Backdrop photo={d.hero} eager className={open ? 'st-zoom' : ''} />
      <div className="absolute inset-0 bg-linear-to-b from-(--ov-kohl)/90 via-(--ov-kohl)/30 via-55% to-(--ov-kohl)" />
      {dust}
      <div className="relative">
        <Names d={d} open={open} />
      </div>
    </header>
  )
}

/* ---------- Ornaments ---------- */

const Rule = () => <div className="st-rule" aria-hidden />

// A torn paper edge: `color` is the torn sheet, `on` the section it lies over.
function Torn({ color, on, flip }: { color: string; on: string; flip?: boolean }) {
  const pts = Array.from({ length: 41 }, (_, i) => `${i * 2.5},${(i * 37) % 7 === 0 ? 2 : 4 + ((i * 53) % 9)}`).join(' ')
  return (
    <svg viewBox="0 0 100 14" preserveAspectRatio="none" className={`block h-6 w-full sm:h-9 ${flip ? 'rotate-180' : ''}`} aria-hidden style={{ color, background: on, marginBlock: -1 }}>
      <polygon points={`0,14 ${pts} 100,14`} fill="currentColor" />
    </svg>
  )
}

// A paper scroll that unrolls between two gold-capped rods when it scrolls into view.
function Scroll({ title, children }: { title: string; children: ReactNode }) {
  const [ref, seen] = useInView<HTMLDivElement>('-20% 0px')
  return (
    <div ref={ref} className="st-scroll" data-in={seen || undefined}>
      <span className="st-rod" aria-hidden />
      <div className="st-paper">
        <div className="min-h-0">
          <div className="px-7 py-8 text-center sm:px-10">
            <p className="ov-display text-3xl text-(--ov-zari)">{title}</p>
            <div className="mt-4 leading-relaxed">{children}</div>
            <p className="mt-5 text-(--ov-zari)" aria-hidden>
              ❖
            </p>
          </div>
        </div>
      </div>
      <span className="st-rod" aria-hidden />
    </div>
  )
}

// A caparisoned elephant carrying a domed howdah, facing right. Drawn for these sites.
function Elephant({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 120 112" className={`st-elephant ${flip ? '-scale-x-100' : ''}`} aria-hidden>
      <path d="M44 6 C44 2 76 2 76 6 L78 14 H42 Z" fill="var(--ov-zari)" />
      <path d="M40 14 H80 L77 22 H43 Z" fill="var(--st-panel)" />
      <path d="M46 22 V34 M74 22 V34 M60 22 V34" stroke="var(--ov-zari)" strokeWidth="2" />
      <path d="M38 34 H82 V40 H38 Z" fill="var(--ov-zari)" />
      <path d="M14 104 V76 C14 52 30 38 56 38 C74 38 88 44 96 54 C104 63 108 74 108 88 C108 95 105 100 100 100 C100 92 99 84 95 80 L94 104 H82 V88 H40 V104 H28 V88 C22 90 16 96 14 104 Z" fill="color-mix(in srgb, var(--ov-zari) 22%, var(--st-ivory))" stroke="var(--st-deep)" strokeWidth="1.5" />
      <path d="M30 42 H84 V74 C84 80 78 84 72 84 H42 C36 84 30 80 30 74 Z" fill="var(--st-panel)" />
      <path d="M30 74 C30 80 36 84 42 84 H72 C78 84 84 80 84 74" fill="none" stroke="var(--ov-zari)" strokeWidth="3" />
      {[38, 48, 58, 68, 78].map((x) => (
        <circle key={x} cx={x} cy={88} r="2.2" fill="var(--ov-zari)" />
      ))}
      <path d="M42 52 L57 62 L42 72 M72 52 L57 62 L72 72" fill="none" stroke="var(--ov-zari)" strokeWidth="1.6" />
      <circle cx="57" cy="62" r="4" fill="var(--ov-zari)" />
      <path d="M90 56 C96 54 102 58 103 64 L98 66 Z" fill="var(--st-panel)" stroke="var(--ov-zari)" strokeWidth="1.4" />
      <ellipse cx="84" cy="64" rx="8" ry="13" fill="color-mix(in srgb, var(--ov-zari) 40%, var(--st-ivory))" stroke="var(--st-deep)" strokeWidth="1.2" />
      <path d="M97 80 C102 86 108 86 112 82" fill="none" stroke="#fffaf0" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M99 56 L102 62 L99 68 L96 62 Z" fill="var(--ov-zari)" />
      <circle cx="96" cy="66" r="1.6" fill="var(--st-ink)" />
    </svg>
  )
}

/* ---------- Save the date: three tiles roll through numbers and land on the day ---------- */

function SaveTheDate({ d }: { d: Design }) {
  const main = mainOf(d)
  const s = main.start // the venue's wall time, YYYYMMDDTHHMMSS
  const final = [String(+s.slice(6, 8)), MONTHS[+s.slice(4, 6) - 1], s.slice(0, 4)]
  const [ref, seen] = useInView<HTMLDivElement>('-25% 0px')
  const [shown, setShown] = useState(d.dateReveal ? ['?', '?', '?'] : ['00', '---', '0000'])
  const [revealed, setRevealed] = useState(!d.dateReveal)
  const go = d.dateReveal ? revealed : seen // a tap reveals at once; otherwise roll when scrolled into view
  useEffect(() => {
    if (!go) return
    if (reducedMotion()) return setShown(final)
    let n = 0
    const t = setInterval(() => {
      n++
      setShown((cur) =>
        cur.map((v, i) => (n > 10 + i * 6 ? final[i] : i === 0 ? String(1 + Math.floor(Math.random() * 31)) : i === 1 ? MONTHS[Math.floor(Math.random() * 12)] : String(2020 + Math.floor(Math.random() * 10)))),
      )
      if (n > 24) clearInterval(t)
    }, 70)
    return () => clearInterval(t)
  }, [go]) // `final` is derived from the date, and a new date remounts this (its key)
  const landed = shown.every((v, i) => v === final[i])
  return (
    <section className="px-6 py-[14svh] text-center">
      <p className="ov-meta uppercase text-(--ov-gulab)">Mark the day</p>
      <h2 className="ov-display mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Save the date</h2>
      <div ref={ref} className="mt-12 flex items-end justify-center gap-3 sm:gap-6" aria-label={main.date}>
        {d.elephants && <Elephant />}
        {shown.map((v, i) => (
          <div key={i} className="st-tile" data-landed={v === final[i] || undefined}>
            <span className="ov-meta text-[0.55rem] uppercase opacity-70">{['Day', 'Month', 'Year'][i]}</span>
            <span className="ov-display mt-1 text-[clamp(1.8rem,5vw,3rem)] leading-none tabular-nums">{v}</span>
          </div>
        ))}
        {d.elephants && <Elephant flip />}
      </div>
      {revealed ? (
        <button type="button" onClick={() => downloadIcs(main, d)} className="ov-press ov-btn-gold mt-12" data-ready={landed || undefined}>
          ADD TO MY CALENDAR
        </button>
      ) : (
        <button type="button" onClick={() => setRevealed(true)} className="ov-press ov-btn-gold st-beckon mt-12">
          REVEAL THE DATE
        </button>
      )}
    </section>
  )
}

/* ---------- Story: frames hung from a picture rail, scrolled sideways ---------- */

type Frame = { kind: 'photo'; photo: Design['hero']; caption: string } | { kind: 'words'; year: string; title: string; body: string }

function Frames({ d }: { d: Design }) {
  const frames: Frame[] = [
    ...d.story.flatMap((s): Frame[] => [
      { kind: 'photo', photo: s.photo, caption: s.year },
      { kind: 'words', year: s.year, title: s.title, body: s.body },
    ]),
    ...d.gallery.map((p): Frame => ({ kind: 'photo', photo: p, caption: '' })),
  ]
  const row = useRef<HTMLUListElement>(null)
  const nudge = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.7, behavior: 'smooth' })
  const [ref, seen] = useInView<HTMLDivElement>()
  if (!frames.length) return null
  return (
    <section id="story" className="bg-(--ov-smoke) py-[14svh]">
      <div className="px-6 text-center">
        <p className="ov-meta uppercase text-(--ov-gulab)">How we got here</p>
        <h2 className="ov-display mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Our story</h2>
        <p className="mt-4 text-sm opacity-60">Swipe along the wall</p>
      </div>
      <div ref={ref} className="st-wall relative mt-12" data-in={seen || undefined}>
        <div className="st-rail" aria-hidden />
        <ul ref={row} className="st-frames" aria-label="Our story in pictures">
          {frames.map((f, i) => (
            <li key={i} className="st-hang" style={{ '--i': i } as CSSProperties}>
              {f.kind === 'photo' ? (
                <figure className="st-pframe">
                  <div className="relative aspect-[4/5] overflow-hidden">
                    <img src={f.photo.small} alt={f.photo.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: f.photo.pos }} />
                  </div>
                  {f.caption && <figcaption className="st-caption">{f.caption}</figcaption>}
                </figure>
              ) : (
                <div className="st-pframe st-wframe">
                  <p className="ov-display text-5xl leading-none text-(--ov-zari)">{f.year}</p>
                  <h3 className="ov-display mt-3 text-2xl leading-tight">{f.title}</h3>
                  <p className="mt-3 text-[0.95rem] leading-relaxed opacity-80">{f.body}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-6 hidden justify-center gap-4 md:flex">
          <button type="button" onClick={() => nudge(-1)} aria-label="Previous frames" className="ov-press ov-round">
            ←
          </button>
          <button type="button" onClick={() => nudge(1)} aria-label="Next frames" className="ov-press ov-round">
            →
          </button>
        </div>
      </div>
    </section>
  )
}

/* ---------- Meet the bride and groom: a letter each under a scalloped arch ---------- */

function Meet({ d }: { d: Design }) {
  const meet = d.meet?.filter((m) => m.bio.trim()) ?? [] // a blank bio would show a name over a sample photo
  if (!meet.length) return null
  return (
    <section className="px-6 py-[14svh]">
      <div className="mx-auto max-w-5xl text-center">
        <p className="ov-meta uppercase text-(--ov-gulab)">Say hello</p>
        <h2 className="ov-display st-foil mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Meet the couple</h2>
        <Rule />
        <div className="grid gap-14 md:grid-cols-2">
          {meet.map((m, i) => (
            <Reveal key={i} delay={i * 160}>
              <div className="st-cusp relative mx-auto aspect-[4/5] w-[min(80vw,320px)]">
                <img src={m.photo.small} alt={m.photo.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: m.photo.pos }} />
              </div>
              <p className="ov-display mt-6 text-5xl">
                <span className="st-amp text-6xl">{m.name}</span>
              </p>
              <p className="mx-auto mt-4 max-w-[38ch] text-lg leading-relaxed opacity-80">{m.bio}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Story as scattered polaroids: tap one to pick it up and read it ---------- */

const SCATTER = [
  [6, 4, -8],
  [58, 0, 6],
  [30, 30, -3],
  [70, 42, 9],
  [2, 52, 5],
  [40, 62, -7],
  [64, 74, 3],
]

function Polaroids({ d }: { d: Design }) {
  const items = [...d.story.map((s) => ({ photo: s.photo, title: [s.year, s.title].filter(Boolean).join(' · '), body: s.body })), ...d.gallery.map((p) => ({ photo: p, title: '', body: '' }))].slice(0, SCATTER.length)
  const [active, setActive] = useState<number | null>(null)
  const [ref, seen] = useInView<HTMLDivElement>()
  if (!items.length) return null
  return (
    <section id="story" className="overflow-hidden bg-(--ov-smoke) px-6 py-[14svh]">
      <div className="text-center">
        <p className="ov-meta uppercase text-(--ov-gulab)">How we got here</p>
        <h2 className="ov-display mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Our story</h2>
        <p className="mt-4 text-sm opacity-60">Tap a photo to pick it up</p>
      </div>
      <div ref={ref} className="st-table relative mx-auto mt-10 h-[min(150vw,760px)] max-w-4xl" data-in={seen || undefined}>
        {items.map((it, i) => {
          const [x, y, r] = SCATTER[i]
          const up = active === i
          return (
            <button
              key={i}
              type="button"
              onClick={() => setActive(up ? null : i)}
              aria-expanded={up}
              aria-label={it.title || it.photo.alt}
              className="st-polaroid"
              data-up={up || undefined}
              style={{ '--x': `${x}%`, '--y': `${y}%`, '--r': `${r}deg`, '--i': i, zIndex: up ? 30 : i } as CSSProperties}
            >
              <span className="relative block aspect-square overflow-hidden">
                <img src={it.photo.small} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: it.photo.pos }} />
              </span>
              <span className="st-polaroid-text">
                <span className="block font-semibold">{it.title || it.photo.alt}</span>
                {up && it.body && <span className="mt-2 block text-[0.95rem] font-normal leading-snug">{it.body}</span>}
              </span>
            </button>
          )
        })}
        {active !== null && <button type="button" aria-label="Put the photo down" className="st-table-dim" onClick={() => setActive(null)} />}
      </div>
    </section>
  )
}

/* ---------- Closing countdown over a photo ---------- */

function Finale({ d }: { d: Design }) {
  const main = mainOf(d)
  return (
    <section className="relative grid min-h-svh place-items-center overflow-hidden px-6 text-center">
      <Backdrop photo={d.finale ?? d.hero} />
      <div className="absolute inset-0 bg-linear-to-b from-(--ov-kohl) via-(--ov-kohl)/40 to-(--ov-kohl)/70" />
      <Reveal className="relative">
        <p className="ov-meta uppercase text-(--ov-gulab)">{main.date}</p>
        <Countdown to={main.start} zone={d.zone} heading={<h2 className="ov-display st-foil mt-4 text-[clamp(2.8rem,7vw,5.5rem)] leading-none">The countdown begins</h2>} />
        <p className="ov-display mt-10 text-3xl italic">
          {d.couple[0]}
          <span className="st-amp">&amp;</span>
          {d.couple[1]}
        </p>
      </Reveal>
    </section>
  )
}

/* ---------- Story as swipeable chapter cards with hashtags ---------- */

const hashtag = (t: string) => `#${t.replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/ (\p{L})/gu, (_, c: string) => c.toUpperCase()).replace(/ /g, '')}`

function Carousel({ d }: { d: Design }) {
  const row = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState(0)
  const onScroll = () => {
    const el = row.current
    if (el) setAt(Math.round(el.scrollLeft / (el.scrollWidth / d.story.length)))
  }
  const go = (i: number) => {
    const el = row.current
    if (el) el.scrollTo({ left: (el.scrollWidth / d.story.length) * i, behavior: 'smooth' })
  }
  if (!d.story.length) return null
  return (
    <section id="story" className="bg-(--ov-smoke) py-[14svh]">
      <div className="px-6 text-center">
        <p className="ov-meta uppercase text-(--ov-gulab)">How we got here</p>
        <h2 className="ov-display mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Our story</h2>
        <p className="mt-4 text-sm opacity-60">Swipe through the chapters</p>
      </div>
      <ul ref={row} onScroll={onScroll} className="st-carousel mt-12" aria-label="Our story">
        {d.story.map((s, i) => (
          <li key={i} className="st-chapter" aria-current={i === at || undefined}>
            <div className="st-cusp relative aspect-[4/5]">
              <img src={s.photo.small} alt={s.photo.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: s.photo.pos }} />
            </div>
            <p className="ov-meta mt-6 text-[0.7rem] uppercase text-(--ov-zari)">
              Chapter {i + 1}
              {s.year && ` · ${s.year}`}
            </p>
            {s.title && <h3 className="ov-display mt-2 text-3xl">{hashtag(s.title)}</h3>}
            <p className="mx-auto mt-3 max-w-[34ch] leading-relaxed opacity-80">{s.body}</p>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex justify-center gap-1" role="group" aria-label="Chapters">
        {d.story.map((s, i) => (
          <button key={i} type="button" onClick={() => go(i)} aria-label={`Chapter ${i + 1}`} aria-pressed={i === at} className="st-dot">
            <span />
          </button>
        ))}
      </div>
    </section>
  )
}

/* ---------- Ceremonies as a timeline: round photos strung on a gold thread ---------- */

function Timeline({ d }: { d: Design }) {
  return (
    <section id="celebrations" className="bg-(--st-panel) px-6 pb-[14svh] pt-[10svh] text-(--st-panel-text)">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          {d.venue && <p className="ov-meta uppercase opacity-75">At {d.venue.split(',')[0]}</p>}
          <h2 className="ov-display st-foil mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Ceremonies</h2>
          <Rule />
        </div>
        <ol className="st-timeline">
          {d.events.map((e, i) => (
            <li key={e.id}>
              <Reveal delay={i * 90} className="st-tl-row">
                <div className="st-tl-photo">
                  <img src={e.photo.small} alt={e.photo.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: e.photo.pos }} />
                </div>
                <div>
                  <h3 className="ov-display text-[clamp(1.9rem,4vw,2.6rem)] leading-none">{e.name}</h3>
                  <p className="ov-meta mt-3 text-[0.68rem] uppercase text-(--ov-zari)">{e.date}</p>
                  <p className="mt-1.5 opacity-85">{e.time}</p>
                  <p className="mt-2 text-[0.95rem] leading-relaxed opacity-70">{e.note}</p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                    {e.map && (
                      <a href={e.map} target="_blank" rel="noreferrer" className="ov-link">
                        ⌖ Directions
                      </a>
                    )}
                    {e.live && (
                      <a href={e.live} target="_blank" rel="noreferrer" className="ov-link">
                        ▶ Watch live
                      </a>
                    )}
                    <button type="button" onClick={() => downloadIcs(e, d)} className="ov-link">
                      Add to calendar
                    </button>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------- A note from the couple ---------- */

function Note({ d }: { d: Design }) {
  if (!d.note) return null
  return (
    <section className="px-6 py-[14svh] text-center">
      <Reveal className="mx-auto max-w-2xl">
        <p className="ov-meta uppercase text-(--ov-gulab)">A note from us</p>
        <p className="ov-display mt-6 text-[clamp(1.6rem,3.4vw,2.4rem)] italic leading-[1.35]">{d.note}</p>
        <p className="mt-8 text-4xl">
          <span className="st-amp">
            {d.couple[0]} &amp; {d.couple[1]}
          </span>
        </p>
      </Reveal>
    </section>
  )
}

/* ---------- Closing: a garden photo beside the sign-off ---------- */

function Garden({ d }: { d: Design }) {
  return (
    <section className="grid md:grid-cols-2">
      <div className="relative min-h-[60svh] overflow-hidden">
        <Backdrop photo={d.finale ?? d.hero} />
      </div>
      <Reveal className="grid place-items-center px-6 py-20 text-center">
        <div className="st-sign">
          <p className="ov-display text-[clamp(1.8rem,4vw,2.6rem)] italic leading-tight">Your presence means the world to us</p>
          <p className="ov-meta mt-6 uppercase text-(--ov-gulab)">With love, {d.families.join(' and ').replace(/The /g, 'the ')}</p>
          <p className="ov-display st-foil mt-4 text-4xl">
            {d.couple[0]}
            <span className="st-amp">&amp;</span>
            {d.couple[1]}
          </p>
        </div>
      </Reveal>
    </section>
  )
}

/* ---------- Ceremonies: arch-topped cards ---------- */

function Ceremonies({ d }: { d: Design }) {
  return (
    <section id="celebrations" className="bg-(--st-panel) px-6 pb-[14svh] pt-[10svh] text-(--st-panel-text)">
      <div className="mx-auto max-w-6xl text-center">
        {d.venue && <p className="ov-meta uppercase opacity-75">At {d.venue.split(',')[0]}</p>}
        <h2 className="ov-display st-foil mt-4 text-[clamp(2.6rem,6vw,4.5rem)] leading-none">Ceremonies</h2>
        <Rule />
        <ul className={`grid gap-x-8 gap-y-12 md:grid-cols-2 ${d.events.length === 4 ? '' : 'lg:grid-cols-3'}`}>
          {d.events.map((e, i) => (
            <li key={e.id}>
              <Reveal delay={i * 140} className={`st-archcard text-(--ov-mogra) ${d.cards === 'cusp' ? 'st-archcard-cusp' : ''}`}>
                <div className="st-archcard-photo">
                  <img src={e.photo.small} alt={e.photo.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: e.photo.pos }} />
                </div>
                <div className="px-6 pb-7 pt-5">
                  <h3 className="ov-display text-4xl leading-none">{e.name}</h3>
                  <p className="ov-meta mt-3 text-[0.68rem] uppercase text-(--ov-zari)">{e.date}</p>
                  <p className="mt-2 opacity-80">{e.time}</p>
                  <p className="mt-3 text-[0.95rem] leading-relaxed opacity-70">{e.note}</p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 [&>*]:whitespace-nowrap">
                    {e.map && (
                      <a href={e.map} target="_blank" rel="noreferrer" className="ov-link">
                        Directions
                      </a>
                    )}
                    {e.live && (
                      <a href={e.live} target="_blank" rel="noreferrer" className="ov-link">
                        Watch live
                      </a>
                    )}
                    <button type="button" onClick={() => downloadIcs(e, d)} className="ov-link">
                      Add to calendar
                    </button>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function WeddingSite() {
  const d = designByPath(location.pathname) ?? DESIGNS[0]
  useTitle(designTitle(d))
  return <Site d={d} mode="demo" />
}

// "Report this site", at the foot of every published site.
export function Report({ slug }: { slug: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setState('sending')
    try {
      await api(`sites/${slug}/report`, { method: 'POST', body: { reason: new FormData(e.currentTarget).get('reason') } })
      setState('sent')
    } catch (err) {
      setError((err as Error).message)
      setState('idle')
    }
  }
  if (state === 'sent') return <p className="mt-3">Thank you. We will look at this site.</p>
  return (
    <details className="mx-auto mt-3 max-w-md text-xs sm:text-sm">
      <summary className="cursor-pointer underline underline-offset-4">Report this site</summary>
      <form onSubmit={send} className="mt-4 grid gap-3 text-left">
        <label className="block">
          <span className="ov-label">What is wrong with it?</span>
          <textarea name="reason" required maxLength={500} rows={3} className="ov-field resize-none" />
        </label>
        <span className="ov-error !mt-0" role="alert">
          {error}
        </span>
        <button type="submit" disabled={state === 'sending'} className="ov-link justify-self-start">
          Send report
        </button>
      </form>
    </details>
  )
}

// The bar every design shares: the couple's names and the section links, the same on a sample as on a published site.
// A sample adds a floating pill at the bottom right (back to the designs, "Make yours free", the design switcher), apart from
// the site so visitors don't take it for part of the couple's website. Bespoke designs pass their own links.
export function SiteNav({ d, mode, links, show, className = '', namesClass = 'ov-display' }: Pick<SiteProps, 'd' | 'mode'> & { links: string[][]; show: boolean; className?: string; namesClass?: string }) {
  return (
    <>
      <nav aria-label="Sections" className={`st-nav ${className}`} data-show={show || undefined}>
        <span className={`st-back ${namesClass}`}>{d.couple.join(' & ')}</span>
        <div className="st-links">
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={(e) => jump(e, id, -64)}>
              {label}
            </a>
          ))}
        </div>
      </nav>
      {mode === 'demo' && (
        <div className="st-sample" data-show={show || undefined}>
          <a href="/websites/" className="st-back min-w-11 px-2" aria-label="All designs">
            ←<span className="ml-1.5 hidden sm:inline">All designs</span>
          </a>
          {API && (
            <a href={`${designPath(d)}edit/`} className="st-use">
              Make yours free
            </a>
          )}
          <PageSwitch d={d} />
        </div>
      )}
    </>
  )
}

// The foot of every design: other designs on a sample, the credit line, the report form on a published site, photo credits.
// Published sites whose couple asked for no footer at all.
const NO_FOOTER = new Set(['suyash-weds-shreya'])
// Published sites made for a couple by another studio, credited at the very end.
const MADE_BY: Record<string, string> = { 'jhanvi-rakshit': 'ElysianInvites', 'anshika-aman': 'ElysianInvites' }
// Sites ElysianInvites made for a client: its name stands alone, with no ShaadiTemplate credit or "make your own" box.
export const REBRANDED = new Set(['anshika-aman'])

export function SiteFooter({ d, mode, slug }: SiteProps) {
  const video = d.video && youTubeId(d.video)
  const film = video && (
    <div className="mx-auto mb-12 aspect-video w-full max-w-2xl overflow-hidden rounded-xl">
      <iframe src={`https://www.youtube-nocookie.com/embed/${video}`} title={`${d.couple.join(' & ')}: our video`} allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" className="size-full" />
    </div>
  )
  if (mode === 'hosted' && slug && NO_FOOTER.has(slug)) return film || null
  // Premium: no "make your own" box and no credit line. Report this site stays (abuse), and so do photo credits (the
  // licences ask for them).
  const plain = ((mode === 'hosted' || mode === 'preview') && d.premium && !d.credit) || (mode === 'hosted' && !!slug && REBRANDED.has(slug))
  return (
    <>
          {film}
          {mode === 'demo' && (
            <div className="mx-auto max-w-3xl">
              <SeeAlso d={d} />
            </div>
          )}
          {mode === 'preview' && d.premium && <PremiumGalleryPreview d={d} />}
          {/* Every guest is a cousin or friend with a wedding of their own coming. */}
          {/* Tagged with the design only, never the couple's names or link. */}
          {mode === 'hosted' && !plain && (
            <aside aria-label="Make your own" className="mx-auto mb-8 max-w-sm rounded-2xl border border-(--ov-zari)/60 bg-(--ov-zari)/10 px-5 py-6 sm:mb-10 sm:max-w-lg sm:px-8 sm:py-9">
              <p className="ov-display text-xl leading-snug sm:text-3xl">Getting married too?</p>
              <p className="mt-1.5 text-sm opacity-90 sm:mt-2 sm:text-lg">Make your own card and website.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5 text-sm sm:mt-5 sm:gap-3 sm:text-base">
                {(
                  [
                    ['card', '/', 'Make your card', '#templates'],
                    ['website', '/websites/', 'Make your website', ''],
                  ] as const
                ).map(([to, path, label, hash]) => (
                  <a key={to} href={`${path}?utm_source=couple_site&utm_medium=footer&utm_campaign=${d.id}${hash}`} onClick={() => track('site_ref_click', { to, design: d.id })} className="inline-flex min-h-11 items-center rounded-full border border-(--ov-zari) bg-(--ov-zari)/15 px-5 hover:bg-(--ov-zari)/30 sm:min-h-12 sm:px-6">
                    {label}
                  </a>
                ))}
              </div>
            </aside>
          )}
          {!plain && (
            <p className={`text-xs sm:text-sm ${mode === 'demo' ? 'mt-8' : ''}`}>
              Made with ❤️ by{' '}
              <a href="/websites/" className="underline underline-offset-4 hover:text-(--ov-zari)">
                ShaadiTemplate
              </a>
            </p>
          )}
          {mode === 'hosted' && slug && MADE_BY[slug] && <p className="text-xs sm:text-sm">{MADE_BY[slug]}</p>}
          {mode === 'demo' && d.bespoke === 'seal' && <p className="text-xs sm:text-sm">ElysianInvites</p>}
          {mode === 'hosted' && slug && <Report slug={slug} />}
          <PhotoCredits d={d} />
          {mode === 'demo' && d.bespoke !== 'seal' && <DesignAbout d={d} />}
    </>
  )
}

// The editor's "Preview with Premium" only: the Premium gallery places the couple has not filled yet, drawn as invitations
// to fill them (their own photos are already in the design's gallery above). Never on a real site.
function PremiumGalleryPreview({ d }: { d: Design }) {
  const empty = Math.max(0, MAX_GALLERY_PREMIUM - d.gallery.length)
  if (!empty) return null
  return (
    <section aria-label="Premium gallery places" className="mx-auto mb-10 w-full max-w-3xl px-4 text-center">
      <p className="ov-display text-xl sm:text-2xl">{d.gallery.length ? `With Premium: room for ${empty} more photos` : `Add your photos: Premium gives you ${MAX_GALLERY_PREMIUM} places`}</p>
      <ul className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {Array.from({ length: empty }, (_, i) => (
          <li key={i} className="grid aspect-square place-items-center rounded-lg border border-dashed border-(--ov-zari)/50 bg-(--ov-zari)/5 text-lg leading-none text-(--ov-zari)">
            <span aria-hidden>+</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// A sample's page in words (site/about.ts), under its footer: with the heading and intro SeeAlso shows above, the same
// words the static copy of the page gives search engines (vite.config.ts). Samples only, never a couple's site or the editor's preview. The words load on their own,
// after the sample, so they add nothing to the site's first load.
function DesignAbout({ d }: { d: Design }) {
  const [about, setAbout] = useState<ReturnType<typeof import('./about').designAbout>>()
  useEffect(() => void import('./about').then((m) => setAbout(m.designAbout(d))), [d])
  if (!about) return null
  return (
    <section aria-labelledby="design-about" className="mx-auto mt-16 max-w-[62ch] border-t border-current/15 pt-12 text-left text-[15px] leading-relaxed">
      <h2 id="design-about" className="ov-display text-center text-2xl leading-tight">
        About this design
      </h2>
      {[['Inside this design', about.tour] as const, ...about.sections].map(([h, p]) => (
        <div key={h} className="mt-8">
          <h3 className="ov-display text-lg">{h}</h3>
          <p className="mt-2">{p}</p>
        </div>
      ))}
    </section>
  )
}

// opened: past the opening screen from the start (scripts/site-boxes-check.mjs reads what the guest sees after it).
export type SiteProps = { d: Design; mode: 'demo' | 'hosted' | 'preview'; slug?: string; opened?: boolean }
const Themed = lazy(() => import('./bespoke/Themed'))
const BESPOKE = { mahal: lazy(() => import('./bespoke/Mahal')), aangan: lazy(() => import('./bespoke/Aangan')), nightcall: Themed, webline: Themed, forgeheart: Themed, vicenights: Themed, engagement: Themed, 'kailash-vivah': Themed, 'nikah-noor': Themed, 'mandap-vivah': Themed, 'telugu-muhurtham': Themed, 'goan-chapel': Themed, 'anand-karaj': Themed, 'shubho-biye': Themed, 'lagna-marathi': Themed, 'padharo-rajwada': Themed, 'sagai-ring': Themed, 'jodi-quiz': Themed, 'udaan-goa': Themed, 'baraat-drive': Themed, seal: lazy(() => import('./bespoke/Seal')) }

// The couple's text size scales every rem on the page (most of the site's type; sizes tied to the screen width move
// less). The themed websites scale their own text (public/microsites/fill.js).
export function Site(p: SiteProps) {
  const size = p.d.style?.size
  useEffect(() => {
    if (!size) return
    document.documentElement.style.fontSize = `${size}%`
    return () => void (document.documentElement.style.fontSize = '')
  }, [size])
  const Bespoke = p.d.bespoke && BESPOKE[p.d.bespoke]
  // Vice Nights greets its guest passes itself (bespoke/Themed.tsx).
  const greet = p.mode === 'hosted' && p.d.guest && p.d.bespoke !== 'vicenights'
  const news = p.mode !== 'demo' && p.d.premium !== false && p.d.update?.trim()
  const hello = (greet || news) && <Welcome name={greet ? p.d.guest : undefined} news={news || undefined} />
  if (!Bespoke)
    return (
      <>
        {hello}
        <Shared {...p} />
      </>
    )
  return (
    <Suspense fallback={<div className="min-h-svh" style={{ background: p.d.theme.bg }} />}>
      {hello}
      <Bespoke {...p} />
    </Suspense>
  )
}

// A Premium per-guest link's welcome and the couple's wedding-day update, as one note over the top of every design
// and its opening screen. It scrolls away with the page (never covers the site) and the guest can close it.
function Welcome({ name, news }: { name?: string; news?: string }) {
  const [shown, setShown] = useState(true)
  if (!shown) return null
  return (
    <div role="status" className="absolute inset-x-0 top-3 z-[70] mx-auto w-fit max-w-[calc(100%-24px)] rounded-xl bg-[#4a0e1c]/92 p-1 text-[#f7edea] shadow-lg backdrop-blur">
      <div className="relative rounded-[9px] border border-[#c9a45c]/55 py-2.5 pl-5 pr-12 text-center">
        {name && (
          <p className="leading-snug">
            <span className="block font-display text-[20px] text-[#d8b56c]">Dear {name},</span>
            <span className="text-[14px]">you are invited</span>
          </p>
        )}
        {news && (
          <p className={`text-[15px] leading-snug ${name ? 'mt-2 border-t border-[#c9a45c]/35 pt-2' : ''}`}>
            <span className="text-[#d8b56c]" aria-hidden>
              ✦{' '}
            </span>
            {news}
          </p>
        )}
        <button type="button" onClick={() => setShown(false)} aria-label="Close" className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full hover:bg-white/15">
          ✕
        </button>
      </div>
    </div>
  )
}

export function Shared({ d, mode, slug, opened = false }: SiteProps) {
  useLenis()
  const [open, setOpen] = useState(opened)
  useEffect(() => {
    document.documentElement.style.overflow = open ? '' : 'hidden'
    return () => void (document.documentElement.style.overflow = '')
  }, [open])
  const maps = mapsUrl(d.venue)
  const bg = d.theme.bg
  const raised = d.theme.raised
  const panel = d.theme.panel ?? raised
  // The samples show a line about rooms; a couple's site shows only what they wrote.
  const stay = d.stay ?? (mode === 'demo' ? 'Rooms are held for guests until a month before. Mention our names when you book, and tell us your arrival time in the RSVP.' : '')

  return (
    <div className="ov st" data-look={d.id} style={themeVars(d)}>
      <Gate d={d} open={open} onOpen={() => setOpen(true)} />
      <Music music={d.music} />

      <SiteNav d={d} mode={mode} show={open} links={[...(d.story.length || (d.storyStyle !== 'carousel' && d.gallery.length) ? [['story', 'Story']] : []), ['celebrations', 'Ceremonies'], ...(d.venue ? [['venue', 'Venue']] : []), ...(d.hide?.includes('rsvp') ? [] : [['rsvp', 'RSVP']])]} />

      <Hero d={d} open={open} />

      <section className="px-6 py-[14svh] text-center">
        {d.invite && (
          <Reveal>
            <p className="ov-display mx-auto max-w-[26ch] text-[clamp(1.8rem,3.8vw,3rem)] italic leading-[1.25]">{d.invite}</p>
          </Reveal>
        )}
        <Rule />
        <div className="mx-auto grid max-w-4xl gap-14 md:grid-cols-2 md:gap-24">
          {d.couple.map((name, i) => (
            <Scroll key={i} title={name}>
              {d.parents[i] && <p className="opacity-85">{d.parents[i]}</p>}
            </Scroll>
          ))}
        </div>
      </section>

      {!d.hide?.includes('date') && <SaveTheDate key={mainOf(d).start} d={d} />}

      <Meet d={d} />

      <Torn color={raised} on={bg} />
      {d.storyStyle === 'polaroids' ? <Polaroids d={d} /> : d.storyStyle === 'carousel' ? <Carousel d={d} /> : <Frames d={d} />}
      <Torn color={panel} on={raised} />
      {d.cards === 'timeline' ? <Timeline d={d} /> : <Ceremonies d={d} />}
      <Torn color={panel} on={bg} flip />

{d.venue && (
      <section id="venue" className="relative overflow-hidden">
        <Backdrop photo={d.venuePhoto} />
        <div className="absolute inset-0 bg-(--ov-kohl)/72" />
        <Reveal className="relative mx-auto max-w-3xl px-6 py-[18svh] text-center">
          <p className="ov-meta uppercase text-(--ov-gulab)">Where</p>
          <h2 className="ov-display st-foil mt-4 text-[clamp(2.4rem,6vw,4.5rem)] leading-none">{d.venue.split(',')[0]}</h2>
          {(d.venue.split(',').slice(1).join(',').trim() || (d.city !== d.venue ? d.city : '')) && <p className="mt-5 text-lg opacity-80">{d.venue.split(',').slice(1).join(',').trim() || d.city}</p>}
          {stay && <p className="mx-auto mt-6 max-w-[44ch] opacity-70">{stay}</p>}
          <a href={maps} target="_blank" rel="noreferrer" className="ov-press ov-btn-gold mt-10">
            OPEN IN MAPS
          </a>
        </Reveal>
      </section>
      )}

      {!d.hide?.includes('rsvp') && <RsvpForm d={d} slug={slug} />}
      {!d.hide?.includes('blessings') && <Blessings d={d} slug={slug} />}
      <GuestPhotos d={d} slug={slug} />
      <Shagun d={d} />

      {(d.compliments || d.notes.length > 0) && (
      <section className="px-6 py-[14svh]" style={{ background: bg }}>
        <div className="mx-auto grid max-w-xl gap-16">
          {d.compliments && (
            <Scroll title="With best compliments from">
              <ul className="space-y-2 opacity-90">
                {d.compliments.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </Scroll>
          )}
          {d.notes.length > 0 && (
          <Scroll title="Things to note">
            <ul className="space-y-3 text-left opacity-85">
              {d.notes.map((n, i) => (
                <li key={i} className="flex gap-3">
                  <span className="text-(--ov-zari)" aria-hidden>
                    ✦
                  </span>
                  {n}
                </li>
              ))}
            </ul>
          </Scroll>
          )}
        </div>
      </section>
      )}

      <Note d={d} />

      {d.closing === 'countdown' ? (
        <Finale d={d} />
      ) : d.closing === 'garden' ? (
        <Garden d={d} />
      ) : (
      <section className="relative grid min-h-[80svh] place-items-center overflow-hidden px-6">
        <Backdrop photo={d.hero} />
        <div className="absolute inset-0 bg-(--ov-kohl)/45" />
        <Reveal className="st-sign relative">
          <p className="ov-display text-[clamp(1.8rem,4vw,2.8rem)] italic leading-tight">Your presence means the world to us</p>
          <p className="ov-display st-foil mt-5 text-4xl">
            {d.couple[0]}
            <span className="st-amp">&amp;</span>
            {d.couple[1]}
          </p>
        </Reveal>
      </section>
      )}

      <footer className="px-6 py-16 text-center text-sm opacity-80">
        <SiteFooter d={d} mode={mode} slug={slug} />
      </footer>
    </div>
  )
}
