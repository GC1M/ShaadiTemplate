import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { invokesGanesh, mainOf, mapsUrl, type Design } from '../designs'
import { Blessings, Shagun, GuestPhotos, RsvpForm, downloadIcs, reducedMotion, useLenis } from '../shared'
import { istDate, SiteFooter, SiteNav, themeVars, type SiteProps } from '../WeddingSite'
import { Music } from '../music'
import '../site.css'
import './seal.css'

// Maroon Seal: an embossed envelope closed with a wax seal, a cream invitation with a floral mandap, maroon pages with
// torn edges, a torn paper the guest peels back to reveal the dates, a countdown, the bride and groom in arches, the
// celebrations, a dress-code carousel and the RSVP. All art is drawn here in SVG and CSS; every word comes from the Design.

const initial = (s: string) => s.trim().charAt(0).toUpperCase()

// A ragged bottom edge: the same jagged line every render, so the page never shifts.
function tear(n = 36, depth = 12) {
  const pts = Array.from({ length: n + 1 }, (_, i) => `${((i / n) * 100).toFixed(2)}% calc(100% - ${((i * 37 + 11) % 10) * (depth / 10)}px)`)
  return `polygon(0 0, 100% 0, ${pts.reverse().join(', ')})`
}
const EDGE = tear()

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

function Monogram({ d, className = '' }: { d: Design; className?: string }) {
  return (
    <div className={`sl-mono ${className}`} aria-hidden>
      <span>{initial(d.couple[0])}</span>
      <i />
      <span>{initial(d.couple[1])}</span>
    </div>
  )
}

/* ---------- Gate: a maroon envelope with a wax seal ---------- */

function Gate({ d, open, onOpen }: { d: Design; open: boolean; onOpen: () => void }) {
  const [gone, setGone] = useState(open)
  const [breaking, setBreaking] = useState(false)
  useEffect(() => {
    if (open) setGone(true)
  }, [open])
  if (open && gone && !breaking) return null
  const go = () => {
    if (breaking) return
    setBreaking(true)
    // The flap lifts and the sparks fly, then the gate dissolves into the invitation.
    window.setTimeout(onOpen, reducedMotion() ? 0 : 1500)
    window.setTimeout(() => setBreaking(false), reducedMotion() ? 0 : 2300)
  }
  return (
    <div className="sl-gate" data-break={breaking || undefined} data-open={open || undefined}>
      <div className="sl-env" aria-hidden>
        <div className="sl-flap" />
      </div>
      <div className="sl-sparks" aria-hidden>
        {Array.from({ length: 36 }, (_, i) => (
          <i key={i} style={{ '--a': `${i * 10}deg`, '--r': `${90 + ((i * 29) % 70)}px`, '--dl': `${(i % 6) * 0.05}s` } as CSSProperties} />
        ))}
      </div>
      <button type="button" className="sl-seal" onClick={go} aria-label="Open the invitation">
        <Monogram d={d} />
      </button>
      <p className="sl-tap">Tap the seal to open</p>
    </div>
  )
}

/* ---------- Hero: cream paper, a floral mandap and the names ---------- */

function Mandap() {
  return (
    <svg className="sl-mandap" viewBox="0 0 300 260" aria-hidden>
      <defs>
        <radialGradient id="slglow" cx="50%" cy="60%" r="60%">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="170" rx="140" ry="90" fill="url(#slglow)" />
      <path d="M62 236V110M238 236V110M90 236V120M210 236V120" stroke="#c9a45c" strokeWidth="5" strokeLinecap="round" />
      <path d="M52 112C60 40 240 40 248 112" fill="#f7c6d0" stroke="#c9a45c" strokeWidth="4" />
      <path d="M70 108C78 56 222 56 230 108" fill="none" stroke="#e8a0b4" strokeWidth="14" strokeDasharray="2 12" strokeLinecap="round" />
      <path d="M150 38V16M150 16l-6-8M150 16l6-8" stroke="#c9a45c" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="150" cy="38" r="8" fill="#c9a45c" />
      <path d="M62 116Q106 150 150 116Q194 150 238 116" fill="none" stroke="#e58aa4" strokeWidth="10" strokeDasharray="1 9" strokeLinecap="round" />
      <path d="M96 236h108v-34a54 54 0 0 0-108 0z" fill="#b3283f" opacity=".85" />
      <path d="M36 236h228" stroke="#8c6b2a" strokeWidth="6" strokeLinecap="round" />
      <path d="M142 214l8-22 8 22z" fill="#f59e0b" />
    </svg>
  )
}

function Hero({ d }: { d: Design }) {
  return (
    <header className="sl-hero">
      {d.invocation && <p className="sl-invocation">{invokesGanesh(d.invocation) ? '॥ ' : ''}{d.invocation}{invokesGanesh(d.invocation) ? ' ॥' : ''}</p>}
      <p className="sl-eye">The wedding of</p>
      <h1 className="sl-names">
        <span>{d.couple[0]}</span>
        <em>weds</em>
        <span>{d.couple[1]}</span>
      </h1>
      <p className="sl-eye sl-scrollhint">Scroll down</p>
      <Mandap />
    </header>
  )
}

/* ---------- Welcome: the maroon page ---------- */

function dateRange(d: Design) {
  const days = [...new Set(d.events.map((e) => e.date))]
  const parse = (s: string) => s.match(/(\d{1,2}) (\w+) (\d{4})/)
  const ps = days.map(parse).filter((m): m is RegExpMatchArray => !!m)
  if (!ps.length) return ''
  const same = ps.every((m) => m[2] === ps[0][2] && m[3] === ps[0][3])
  const nums = ps.map((m) => m[1])
  const last = ps[ps.length - 1]
  if (same) return `${nums.length > 1 ? `${nums.slice(0, -1).join(', ')} & ${nums[nums.length - 1]}` : nums[0]} ${ps[0][2]} ${ps[0][3]}`
  return `${ps[0][1]} ${ps[0][2]} – ${last[1]} ${last[2]} ${last[3]}`
}

function Welcome({ d }: { d: Design }) {
  return (
    <section className="sl-welcome" style={{ clipPath: EDGE }}>
      <Monogram d={d} className="sl-mono-lg" />
      <p className="sl-small sl-in">Together with our families</p>
      <p className="sl-lead sl-in">{d.invite || 'we invite you to celebrate our wedding'}</p>
      <p className="sl-date sl-in">{dateRange(d)}</p>
      <p className="sl-venue sl-in">{[d.venue].filter(Boolean).join(', ')}</p>
    </section>
  )
}

/* ---------- Mark your calendar: a torn paper peeled back ---------- */

function Calendar({ d }: { d: Design }) {
  const [shown, setShown] = useState(false)
  const main = mainOf(d)
  const days = dateRange(d)
  return (
    <section className="sl-cal">
      <h2 className="sl-h sl-in">Mark your calendar</h2>
      <div className="sl-paper sl-in" data-shown={shown || undefined}>
        <div className="sl-under">
          <p className="sl-under-d">{days.toUpperCase()}</p>
          <p className="sl-under-v">{d.venue}</p>
          {main && (
            <button type="button" className="sl-pill" onClick={() => downloadIcs(main, d)}>
              Add to calendar
            </button>
          )}
        </div>
        <div className="sl-peel" aria-hidden={shown} />
      </div>
      {!shown && (
        <button type="button" className="sl-pill sl-in" onClick={() => setShown(true)}>
          Reveal the date
        </button>
      )}
    </section>
  )
}

function Countdown({ d }: { d: Design }) {
  const main = d.events.length ? d.events.reduce((a, e) => (istDate(e.start, d.zone) < istDate(a.start, d.zone) ? e : a)) : undefined
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!main || d.hide?.includes('date')) return null
  const left = Math.max(0, istDate(main.start, d.zone).getTime() - now)
  const parts: [number, string][] = [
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
          <h2 className="sl-h sl-in">Our special day</h2>
          <dl className="sl-tiles sl-in" aria-label="Time until the wedding">
            {parts.map(([n, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{String(n).padStart(2, '0')}</dd>
              </div>
            ))}
          </dl>
          <p className="sl-script sl-in">Until we say forever</p>
        </>
      )}
    </section>
  )
}

/* ---------- The bride and the groom ---------- */

function Parent({ text }: { text: string }) {
  const m = text.match(/^(.{0,24}?\bof)\s+(.+)$/i)
  const [own, ...grand] = (m ? m[2] : text).split(/,\s+(?=grand)/i)
  return (
    <p className="sl-parent">
      {m && <em>{m[1]}</em>}
      {own}
      {grand.map((g) => {
        const k = g.match(/^grand\w+ of/i)?.[0] ?? ''
        return <span key={g}><em>{k}</em>{g.slice(k.length).trim()}</span>
      })}
    </p>
  )
}

function Couple({ d }: { d: Design }) {
  const role = ['The bride', 'The groom']
  return (
    <section className="sl-couple" style={{ clipPath: EDGE }}>
      <p className="sl-script sl-in">Introducing</p>
      <h2 className="sl-h sl-gold sl-in">The bride &amp; groom</h2>
      {[0, 1].map((i) => (
        <div key={i}>
          {i === 1 && <p className="sl-amp sl-in">&amp;</p>}
          <article className="sl-arch sl-in">
            <p className="sl-ini" aria-hidden>{initial(d.couple[i])}</p>
            <p className="sl-role">{role[i]}</p>
            <h3 className="sl-cname">{d.couple[i]}</h3>
            {d.parents[i]?.trim() && <Parent text={d.parents[i]} />}
          </article>
        </div>
      ))}
    </section>
  )
}

/* ---------- Celebrations ---------- */

const KINDS: [RegExp, string][] = [
  [/sangeet|rhythm|cocktail|garba|dandiya|party|dj/i, 'note'],
  [/carnival|jashn|fun|mela/i, 'star'],
  [/varmala|jaimala|phera|vivah|shaadi|wedding|nikah|lagna|baraat/i, 'rings'],
  [/vidaai|vidai|farewell|bidaai/i, 'heart'],
]
const kindOf = (name: string) => KINDS.find(([re]) => re.test(name))?.[1] ?? 'diya'

function Icon({ kind }: { kind: string }) {
  const p: Record<string, React.ReactNode> = {
    diya: <><path d="M6 20h20c0 5-4.5 8-10 8S6 25 6 20z" /><path d="M16 4c3 4 4 7 0 11-4-4-3-7 0-11z" /></>,
    note: <><path d="M12 24V8l14-3v16" /><circle cx="9" cy="24" r="3.5" /><circle cx="23" cy="21" r="3.5" /></>,
    star: <path d="M16 3l3.5 8.5L28 13l-6.5 6 2 9L16 23.5 8.5 28l2-9L4 13l8.5-1.5z" />,
    rings: <><circle cx="12" cy="19" r="8" /><circle cx="21" cy="19" r="8" /><path d="M16 4l3 4-3 3-3-3z" /></>,
    heart: <path d="M16 28S4 20 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 16-12 16z" />,
  }
  return (
    <svg viewBox="0 0 32 32" className="sl-ico" aria-hidden>
      {p[kind]}
    </svg>
  )
}

function Events({ d }: { d: Design }) {
  if (!d.events.length) return null
  return (
    <section id="events" className="sl-events">
      <p className="sl-script sl-in">You are invited to our</p>
      <h2 className="sl-h sl-in">Celebrations</h2>
      <ol>
        {d.events.map((e, i) => (
          <li key={e.id} className="sl-ev sl-in" style={{ '--sd': `${(i % 3) * 0.08}s` } as CSSProperties}>
            <Icon kind={kindOf(e.name)} />
            <div>
              <h3>{e.name}</h3>
              <p className="sl-ev-d">{e.date}</p>
              <p className="sl-ev-t">{e.time}</p>
              {e.note && <p className="sl-ev-n">{e.note}</p>}
              <p className="sl-ev-l">
                <button type="button" onClick={() => downloadIcs(e, d)}>Add to calendar</button>
                {e.map && <a href={e.map} target="_blank" rel="noreferrer">Directions</a>}
                {e.live && <a href={e.live} target="_blank" rel="noreferrer">Watch live</a>}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------- Dress code: a swipeable carousel ---------- */

function Hanger({ colors }: { colors: string[] }) {
  const [a, b = a] = colors.length ? colors : ['#c9a45c']
  return (
    <svg className="sl-hanger" viewBox="0 0 220 200" aria-hidden>
      <path d="M110 16c0-8 12-8 12 0 0 6-12 6-12 14M24 44l86-14 86 14" fill="none" stroke="#c9a45c" strokeWidth="4" strokeLinecap="round" />
      <path d="M62 50l20 6 14 22-22 12-8 70h-34l12-84z" fill={a} />
      <path d="M62 50h-8l-10 16 8 6 10-22z" fill={a} opacity=".6" />
      <path d="M72 78h72l10 100H62z" fill={a} opacity=".85" />
      <path d="M150 50l30 4 22 70-24 4-12-34v76h-28l4-100z" fill={b} />
      <rect x="16" y="184" width="188" height="6" rx="3" fill="#c9a45c" />
    </svg>
  )
}

function Dress({ d }: { d: Design }) {
  const items = d.dress ?? []
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  if (!items.length) return null
  const onScroll = () => {
    const t = track.current
    if (t) setAt(Math.round(t.scrollLeft / Math.max(1, t.clientWidth)))
  }
  return (
    <section id="dress" className="sl-dress" style={{ clipPath: EDGE }}>
      <p className="sl-small sl-in">What to wear</p>
      <h2 className="sl-h sl-gold sl-in">Dress code</h2>
      <div ref={track} className="sl-track" onScroll={onScroll} tabIndex={0} aria-label="Dress code for each function">
        {items.map((x, i) => (
          <div key={i} className="sl-slide">
            <p className="sl-slide-e">{x.event}</p>
            <Hanger colors={x.colors ?? []} />
            <p className="sl-slide-l">{x.look}</p>
            {x.colors && (
              <p className="sl-dots-c" aria-hidden>
                {x.colors.map((c) => <i key={c} style={{ background: c }} />)}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="sl-pager" aria-hidden>
        {items.map((_, i) => <i key={i} data-on={i === at || undefined} />)}
      </div>
      <p className="sl-small">Swipe to explore</p>
    </section>
  )
}

/* ---------- Venue and RSVP ---------- */

function Venue({ d }: { d: Design }) {
  if (!d.venue) return null
  return (
    <section id="venue" className="sl-venue-s">
      <p className="sl-script sl-in">Find your way to</p>
      <h2 className="sl-h sl-in">The venue</h2>
      <p className="sl-venue-n sl-in">{d.venue}</p>
      {d.stay && <p className="sl-stay sl-in">{d.stay}</p>}
      <a className="sl-pill sl-in" href={mapsUrl(d.venue)} target="_blank" rel="noreferrer">Get directions</a>
      {d.notes.map((n, i) => <p key={i} className="sl-note sl-in">{n}</p>)}
    </section>
  )
}

function Rsvp({ d, slug }: { d: Design; slug?: string }) {
  const c = d.rsvpContact
  return (
    <section id="rsvp" className="sl-rsvp">
      <div className="sl-card sl-in">
        <RsvpForm d={d} slug={slug} />
      </div>
      {c && (c.names.length > 0 || c.phones.length > 0) && (
        <div className="sl-reach sl-in">
          <p className="sl-small">For any query, reach out to</p>
          {c.names.length > 0 && <p className="sl-reach-n">{c.names.join(', ')}</p>}
          {c.phones.length > 0 && (
            <p className="sl-reach-p">
              {c.phones.map((p) => <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`}>{p}</a>)}
            </p>
          )}
        </div>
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
  const links = [...(d.events.length ? [['events', 'Events']] : []), ...(d.dress?.length ? [['dress', 'Dress code']] : []), ...(d.venue ? [['venue', 'Venue']] : []), ...(d.hide?.includes('rsvp') ? [] : [['rsvp', 'RSVP']])]
  return (
    <div ref={root} className="ov sl" style={{ ...themeVars(d), '--sl-gold': d.style?.accent } as CSSProperties}>
      <Gate d={d} open={open} onOpen={() => setOpen(true)} />
      <SiteNav d={d} mode={mode} links={links} show={open} className="sl-nav" namesClass="sl-nav-names" />
      <Music music={d.music} demo={mode === 'demo'} />
      <Hero d={d} />
      <Welcome d={d} />
      <Calendar d={d} />
      <Countdown d={d} />
      <Couple d={d} />
      <Events d={d} />
      <Dress d={d} />
      <Venue d={d} />
      {!d.hide?.includes('rsvp') && <Rsvp d={d} slug={slug} />}
      {!d.hide?.includes('blessings') && <Blessings d={d} slug={slug} />}
      <GuestPhotos d={d} slug={slug} />
      <Shagun d={d} />
      <footer className="sl-footer" style={{ clipPath: 'none' }}>
        <Monogram d={d} className="sl-mono-lg" />
        <p className="sl-small">With love,</p>
        <p className="sl-ft-names">{d.couple[0]} <span>&amp;</span> {d.couple[1]}</p>
        <p className="sl-ft-d">{[dateRange(d), d.venue].filter(Boolean).join(' · ')}</p>
        {d.note && <p className="sl-script">{d.note}</p>}
        <div className="mt-10">
          <SiteFooter d={d} mode={mode} slug={slug} />
        </div>
      </footer>
    </div>
  )
}
