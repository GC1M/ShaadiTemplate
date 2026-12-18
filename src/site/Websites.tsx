import { SiteHeader } from '../Hero'
import { DESIGNS, WEBSITES_TITLE, designPath, lookById, type Design } from './designs'
import { track } from '../analytics'
import { API } from './api'
import { PAID_SITES, THEME_PRICE } from '../price'
import { useTitle } from './shared'
import { useEffect, useRef, useState } from 'react'
import { Gate, themeVars } from './WeddingSite'
import './organza.css'
import './site.css'

// The wedding website designs, each shown as a phone closed on its opening screen (the carved doors and seal, or
// the tri-fold card); pointing at one opens it onto the cover photo and names, as a guest's tap does on the site.

const FEATURES = ['Countdown to the day', 'Your story', 'Every function, with add to calendar', 'Venue and map', 'Photo gallery', 'RSVP', 'A link per function', 'Livestream links', 'Times in each guest’s time zone', 'Guest blessings']

// The site's own opening screen, drawn at a phone's size and scaled to the frame (a transformed box also holds
// the gate's fixed position). Not for clicking here: the whole card is a link.
const GATE_W = 300
function Cover({ d, open }: { d: Design; open: boolean }) {
  return (
    <div className="st st-cover absolute left-0 top-0 origin-top-left" style={{ width: GATE_W, height: (GATE_W * 488) / 238, transform: `scale(${238 / GATE_W})` }} inert aria-hidden>
      <Gate d={d} open={open} onOpen={() => {}} />
    </div>
  )
}

function Phone({ d, opened }: { d: Design; opened?: boolean }) {
  const [open, setOpen] = useState(!!opened)
  const photo = <img src={d.hero.small} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.5s] group-hover:scale-105" style={{ objectPosition: d.hero.pos }} />
  const names = (
    <div className="text-center">
      <p className="ov-meta text-[0.5rem] uppercase text-(--ov-gulab)">We are getting married</p>
      <p className="ov-display mt-2 text-[1.9rem] leading-[0.95]">
        {d.couple[0]}
        <span className="st-amp">&amp;</span>
        <br />
        {d.couple[1]}
      </p>
      <p className="ov-meta mt-3 text-[0.5rem] uppercase">{d.city}</p>
    </div>
  )
  const frame = 'ov relative mx-auto h-[500px] w-[250px] overflow-hidden rounded-[2rem] border-[6px] border-[#120b0e] shadow-2xl'
  // A design with its own painted opening shows a still of it.
  if (d.cover)
    return (
      <div className={frame}>
        <img src={d.cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    )
  return (
    <div className={frame} style={themeVars(d)} onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(!!opened)}>
      {d.layout === 'veil' && (
        <>
          {photo}
          <div className="absolute inset-0 bg-linear-to-b from-black/0 from-35% via-black/35 to-black/85" />
          <div className="absolute inset-x-0 bottom-0 px-3 pb-12 text-white [--ov-gulab:#f3d9a8]">{names}</div>
        </>
      )}
      {d.layout === 'split' && (
        <div className="flex h-full flex-col">
          <div className="relative flex-[1.1]">{photo}</div>
          <div className="grid flex-1 place-items-center px-3">{names}</div>
        </div>
      )}
      {d.layout === 'arch' && (
        <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
          <div className="st-arch relative h-[48%] w-[72%]">
            <div className="absolute inset-0 overflow-hidden rounded-[inherit]">{photo}</div>
          </div>
          {names}
        </div>
      )}
      <Cover d={d} open={open} />
    </div>
  )
}

// After a card download (Editor.tsx): a website's home page, already open, with the couple's own names from the card,
// at half size.
export function SitePeek({ couple }: { couple: [string, string] }) {
  const d = DESIGNS.find((x) => x.id === 'rajwada')!
  return (
    <div className="h-[250px] w-[125px] shrink-0" aria-hidden>
      <div className="w-[250px] origin-top-left scale-50">
        <Phone d={{ ...d, couple, city: '' }} opened />
      </div>
    </div>
  )
}

// The themed websites (comic noir, superhero comic, armoured tech, open-world game), each its own page, get a
// section of their own after the rest.
const THEMED = DESIGNS.filter((d) => d.cover?.startsWith('/microsites/') && d.id !== 'engagement')

// Instant Love leads the page, then the painted designs; the rest keep the order of designs.ts.
const SHOWN = [...DESIGNS.filter((d) => d.id === 'engagement'), ...DESIGNS.filter((d) => d.bespoke && d.id !== 'engagement' && !THEMED.includes(d)), ...DESIGNS.filter((d) => !d.bespoke)]

// The home page's websites section (App.tsx, loaded on demand): the two painted designs first, as on this page,
// then two from other traditions, then the way to the rest. Scrolls sideways on phones, where four phone frames don't fit across.
const SHOWCASE = ['mahal', 'aangan', 'phulkari', 'noor']
export function Showcase() {
  return (
    <>
      <ul className="-mx-4 mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
        {SHOWCASE.map((id) => DESIGNS.find((d) => d.id === id)!).map((d) => (
          <li key={d.id} className="w-[250px] shrink-0 snap-center lg:w-auto">
            <a href={designPath(d)} className="group block">
              <div className="transition-transform duration-500 group-hover:-translate-y-1.5">
                <Phone d={d} />
              </div>
              <h3 className="mt-5 text-center font-display text-[22px]">{d.name}</h3>
              <p className="mt-1 text-center text-sm text-rose/70">{d.tradition}</p>
              {PAID_SITES.includes(d.id) && <p className="mt-1 text-center text-sm text-zari">{THEME_PRICE}, Premium included</p>}
            </a>
            {API && (
              <div className="mt-4 text-center">
                <a href={`${designPath(d)}edit/`} className="zari-button inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-wine-deep">
                  {PAID_SITES.includes(d.id) ? 'Make yours' : 'Make yours free'}
                </a>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-10 text-center">
        <a href="/websites/" className="inline-flex min-h-12 items-center rounded-full border border-zari px-8 text-[15px] text-zari hover:bg-zari hover:text-wine-deep">
          See all {DESIGNS.length} website designs
        </a>
      </div>
    </>
  )
}

// The gallery's paragraphs (site/about.ts), the same words its static copy gives search engines (vite.config.ts),
// loaded on their own after the designs.
function About() {
  const [about, setAbout] = useState<typeof import('./about').GALLERY_ABOUT>()
  useEffect(() => void import('./about').then((m) => setAbout(m.GALLERY_ABOUT)), [])
  if (!about) return null
  return (
    <section aria-labelledby="websites-about" className="mt-24">
      <h2 id="websites-about" className="font-display text-[clamp(2rem,5vw,3rem)] leading-[1.05]">
        How the websites work
      </h2>
      <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {about.map(([h, p]) => (
          <div key={h}>
            <h3 className="font-display text-2xl">{h}</h3>
            <p className="mt-3 leading-relaxed text-rose/80">{p}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

// What a guest sees, live at the top of the page: one real design with its sample words, in the same frame the editor
// previews a site in (/websites/preview/, HostedSite.tsx), so it opens on the gate and scrolls and taps like the site.
// The frame loads once the page is idle, behind a still of the design. Its song is left out, so nothing plays.
const DEMO = 'mahal'
function Demo() {
  const frame = useRef<HTMLIFrameElement>(null)
  const [src, setSrc] = useState('')
  const [ready, setReady] = useState(false)
  const look = lookById(DEMO)!
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data !== 'preview-ready') return
      frame.current.contentWindow?.postMessage({ look: look.id, content: { ...look.demo, music: undefined } }, location.origin)
      setReady(true)
    }
    addEventListener('message', on)
    const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 800))
    idle(() => setSrc('/websites/preview/'))
    return () => removeEventListener('message', on)
  }, [look])
  return (
    <section aria-labelledby="websites-demo" className="mt-6 grid items-center gap-8 sm:grid-cols-[auto_1fr] sm:gap-14">
      <div className="ov relative mx-auto h-[min(640px,78svh)] w-[min(320px,86vw)] overflow-hidden rounded-[2rem] border-[6px] border-[#120b0e] bg-[#0e0a0c] shadow-2xl">
        {look.cover && <img src={look.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {src && <iframe ref={frame} src={src} title={`Live sample: the ${look.name} wedding website`} className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`} />}
      </div>
      <div className="text-center sm:text-left">
        <h2 id="websites-demo" className="font-display text-[clamp(1.8rem,4vw,2.6rem)] leading-[1.1]">
          This is what your guests see
        </h2>
        <p className="mt-4 max-w-[40ch] text-rose/80 max-sm:mx-auto">Tap the gate, scroll the story, try the RSVP. Every design works like this on any phone, with your names, photos and functions.</p>
        {API && (
          <a href={`${designPath(look)}edit/?utm_source=websites_demo`} onClick={() => track('websites_demo_click', { design: look.id })} className="zari-button mt-6 inline-flex min-h-12 items-center rounded-full px-7 text-[15px] font-medium text-wine-deep">
            {PAID_SITES.includes(look.id) ? `Make yours, ${THEME_PRICE}` : 'Make yours free'}
          </a>
        )}
      </div>
    </section>
  )
}

export default function Websites() {
  useTitle(WEBSITES_TITLE)
  return (
    <div className="velvet min-h-svh text-rose">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <h1 className="mt-10 max-w-[18ch] font-display text-[clamp(2.4rem,6vw,4rem)] leading-[1.05]">Wedding website designs</h1>
        <Demo />
        <p className="mt-12 max-w-[58ch] text-lg text-rose/80">One link for every guest: your story, every function, the venue, RSVPs and blessings, on any phone. Guests invited to only some functions get a link that shows just theirs. Open a design to try the live sample{API && ', then make it yours for free'}.</p>
        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Every design includes">
          {FEATURES.map((f) => (
            <li key={f} className="rounded-full border border-zari/40 px-3 py-1 text-sm text-rose/85">
              {f}
            </li>
          ))}
        </ul>
        <ul className="mt-14 grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWN.map((d) => (
            <li key={d.id}>
              <a href={designPath(d)} className="group block">
                <div className="transition-transform duration-500 group-hover:-translate-y-1.5">
                  <Phone d={d} />
                </div>
                <h2 className="mt-6 font-display text-2xl">{d.name}</h2>
                <p className="mt-1 text-sm uppercase tracking-[0.14em] text-zari">{d.tradition}</p>
                <p className="mt-2 text-rose/75">{d.blurb}</p>
                {PAID_SITES.includes(d.id) && <p className="mt-2 text-sm text-zari">{THEME_PRICE} one time, Premium included</p>}
              </a>
              <div className="mt-4 flex flex-wrap gap-3">
                {API && (
                  <a href={`${designPath(d)}edit/`} className="zari-button inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-wine-deep">
                    {PAID_SITES.includes(d.id) ? 'Make yours' : 'Make yours free'}
                  </a>
                )}
                <a href={designPath(d)} className="inline-flex min-h-11 items-center rounded-full border border-zari px-5 text-sm text-zari hover:bg-zari hover:text-wine-deep">
                  Live preview →
                </a>
              </div>
            </li>
          ))}
        </ul>
        <h2 className="mt-24 font-display text-[clamp(2rem,5vw,3rem)] leading-[1.05]">Themed websites</h2>
        <p className="mt-4 max-w-[58ch] text-rose/80">Comic-book, movie-night and game-style designs with every function, the families and RSVP. Make one yours like any other design.</p>
        <ul className="mt-10 grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
          {THEMED.map((d) => (
            <li key={d.id}>
              <a href={designPath(d)} className="group block">
                <div className="transition-transform duration-500 group-hover:-translate-y-1.5">
                  <Phone d={d} />
                </div>
                <h3 className="mt-6 font-display text-2xl">{d.name}</h3>
                <p className="mt-1 text-sm uppercase tracking-[0.14em] text-zari">{d.tradition.split(' · ')[0].replace(/ wedding$/, '')}</p>
                <p className="mt-2 text-rose/75">{d.blurb}</p>
                {PAID_SITES.includes(d.id) && <p className="mt-2 text-sm text-zari">{THEME_PRICE} one time, Premium included</p>}
              </a>
              <div className="mt-4 flex flex-wrap gap-3">
                {API && (
                  <a href={`${designPath(d)}edit/`} className="zari-button inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-wine-deep">
                    {PAID_SITES.includes(d.id) ? 'Make yours' : 'Make yours free'}
                  </a>
                )}
                <a href={designPath(d)} className="inline-flex min-h-11 items-center rounded-full border border-zari px-5 text-sm text-zari hover:bg-zari hover:text-wine-deep">
                  Live preview →
                </a>
              </div>
            </li>
          ))}
        </ul>
        <About />
        <p className="mt-20 max-w-[60ch] text-rose/70">
          {API ? (
            'Your website is free and lives at shaaditemplate.com/w/your-names. Fill in your details, add your photos and publish; you get a private link to come back and edit it, and see who has replied. It stays up until 5 days after your last function, then it is deleted with its photos and replies, unless you keep it (90 days for ₹49, or forever with Premium ₹149).'
          ) : (
            <>
              Free wedding websites are opening soon. For now,{' '}
              <a href="/#templates" className="text-zari underline underline-offset-4">
                make your invitation card
              </a>
              .
            </>
          )}
        </p>
      </main>
    </div>
  )
}
