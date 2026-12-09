import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react'
import './organza.css'
import { DESIGNS, designIntro, designPath, go, upiLink, type Design, type WeddingEvent } from './designs'
import type { Photo } from './photos'
import { api, API } from './api'
import { zoned } from '../dates'
import { track } from '../analytics'
import { shrinkPhoto } from '../photo'
import { qrPath } from '../qr'

// Shared pieces of the wedding websites. On a couple's published site (slug set) RSVPs and blessings go to the
// sites API (worker/), so every guest sees the blessings. The demo designs and the editor preview keep them in
// this browser's localStorage. The guest's own reply is remembered locally either way, to show "Change your reply".

/* ---------- local persistence ---------- */

// guest: a random id kept with this browser's reply, so changing the reply (even the name) replaces it for the couple.
// party: everyone coming, children included. kids and food: asked on Premium sites only, for the caterer's count.
type Rsvp = { name: string; side: string; events: string[]; party: number; kids?: number; food?: string; note: string; guest?: string }
// The food choices a Premium site's RSVP offers (worker/src/index.ts FOODS keeps the same ids), as the caterer counts them.
export const FOODS: [string, string][] = [
  ['veg', 'Veg'],
  ['jain', 'Jain'],
  ['satvik', 'No onion or garlic'],
  ['nonveg', 'Non-veg'],
]
type Blessing = { name: string; text: string; at: number }
const rsvpKey = (d: Design, slug?: string) => (slug ? `site:${slug}:rsvp` : `shaadidraft:${d.id}:rsvp`)
const blessKey = (d: Design) => `shaadidraft:${d.id}:blessings`
function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode: the page still works for this visit */
  }
}

const icsTime = (d: Date) => `${d.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`
// Event times are the venue's wall time in the site's zone (IST unless set); UTC needs no VTIMEZONE block (a bare TZID
// breaks Outlook).
const fromIst = (t: string, zone?: string) => icsTime(zoned(t, zone) ?? new Date())

// Commas, semicolons, backslashes and line breaks are escaped in calendar text (RFC 5545).
const icsText = (s: string) => s.replace(/[\\,;]/g, '\\$&').replace(/\r?\n/g, '\\n')

export function downloadIcs(e: WeddingEvent, d: Design) {
  const slug = d.couple.join('-').toLowerCase()
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ShaadiTemplate//Sample//EN',
    'BEGIN:VEVENT',
    `UID:${e.id}-${slug}@shaaditemplate.com`,
    `DTSTAMP:${icsTime(new Date())}`,
    `DTSTART:${fromIst(e.start, d.zone)}`,
    `DTEND:${fromIst(e.end, d.zone)}`,
    `SUMMARY:${icsText(`${e.name}: ${d.couple.join(' and ')}`)}`,
    `LOCATION:${icsText(e.place || d.venue)}`,
    `DESCRIPTION:${icsText([e.time, e.note].filter(Boolean).join('. '))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  // In-app browsers (Instagram, Facebook, Android WebView) ignore downloads, so the button would do nothing there:
  // they get Google Calendar's add-event page instead.
  if (/\bwv\b|FBAN|FBAV|Instagram|Line\//.test(navigator.userAgent)) {
    const q = new URLSearchParams({ action: 'TEMPLATE', text: `${e.name}: ${d.couple.join(' and ')}`, dates: `${fromIst(e.start, d.zone)}/${fromIst(e.end, d.zone)}`, location: e.place || d.venue, details: [e.time, e.note].filter(Boolean).join('. ') })
    return void window.open(`https://calendar.google.com/calendar/render?${q}`, '_blank')
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = `${e.id}-${slug}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000) // Safari/Firefox fetch the blob after click returns
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// Smooth inertial scrolling for the lifetime of a sample site page.
export function useLenis() {
  useEffect(() => {
    if (reducedMotion()) return
    const l = new Lenis({ autoRaf: true, lerp: 0.085 })
    lenis = l
    return () => {
      l.destroy()
      lenis = null
    }
  }, [])
}
let lenis: Lenis | null = null

// A full-bleed photograph used as a section background.
export function Backdrop({ photo, className = '', style, eager }: { photo: Photo; className?: string; style?: CSSProperties; eager?: boolean }) {
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes="100vw"
      alt=""
      aria-hidden
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
      style={{ objectPosition: photo.pos, ...style }}
    />
  )
}

// Jump to another design.
export function PageSwitch({ d, className = '' }: { d: Design; className?: string }) {
  return (
    <select aria-label="Other designs" className={`ov-switch ${className}`} value={d.id} onChange={(e) => go(designPath({ id: e.target.value }))}>
      {DESIGNS.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
  )
}

// Footer line pointing at the other designs.
export function SeeAlso({ d }: { d: Design }) {
  const others = DESIGNS.filter((x) => x !== d)
  return (
    <>
      <h1 className="ov-display mt-4 text-3xl leading-tight">{designIntro(d).heading}</h1>
      <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed">{designIntro(d).body}</p>
      <p className="mt-8">
        The couple and their story are fictional. Other designs:{' '}
        {others.map((x, i) => (
          <span key={x.id}>
            <a href={designPath(x)} className="underline underline-offset-4 hover:text-(--ov-zari)">
              {x.name}
            </a>
            {i < others.length - 1 ? ', ' : '. '}
          </span>
        ))}
        <a href="/websites/" className="underline underline-offset-4 hover:text-(--ov-zari)">
          See all designs
        </a>
        .
        {API && (
          <>
            {' '}
            <a href={`${designPath(d)}edit/`} className="underline underline-offset-4 hover:text-(--ov-zari)">
              Make your own wedding website with {d.name}
            </a>
            , free.
          </>
        )}
      </p>
    </>
  )
}

export const photosOf = (d: Design) => [...new Set([d.hero, d.venuePhoto, ...(d.finale ? [d.finale] : []), ...(d.meet ?? []).map((m) => m.photo), d.rsvpPhoto, d.blessPhoto, ...d.gallery, ...d.story.map((s) => s.photo), ...d.events.map((e) => e.photo)])]

// Only the sample photos still on the site: a couple's uploads carry no credit, and a hidden section's photo isn't shown.
export function PhotoCredits({ d }: { d: Design }) {
  const hidden = new Set([...(d.hide?.includes('rsvp') ? [d.rsvpPhoto] : []), ...(d.hide?.includes('blessings') ? [d.blessPhoto] : []), ...(d.hide?.includes('gallery') ? d.gallery : [])])
  const shown = new Set([d.hero, d.venuePhoto, ...(d.finale ? [d.finale] : []), ...(d.meet ?? []).map((m) => m.photo), ...d.story.map((s) => s.photo), ...d.events.map((e) => e.photo), ...(d.hide?.includes('gallery') ? [] : d.gallery)])
  const credited = photosOf(d).filter((p) => p.credit && (shown.has(p) || !hidden.has(p)))
  if (!credited.length) return null
  return (
    <p className="mx-auto mt-3 max-w-2xl text-[2px] leading-snug opacity-60 sm:text-[4px]">
      Photographs from Wikimedia Commons, shown cropped and darkened:{' '}
      {credited.map(({ credit: c }, i) => (
        <span key={c!.file}>
          {i > 0 && '; '}
          <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(c!.file)}`} className="underline underline-offset-4 hover:text-(--ov-zari)" target="_blank" rel="noreferrer">
            {c!.by}
          </a>{' '}
          ({c!.licence})
        </span>
      ))}
      .
    </p>
  )
}

function Knot() {
  return (
    <svg viewBox="0 0 120 40" className="ov-knot h-10 w-32" aria-hidden>
      <path d="M2 20 C 30 20, 40 4, 60 20 S 90 36, 118 20" pathLength={1} />
      <path d="M2 20 C 30 20, 40 36, 60 20 S 90 4, 118 20" pathLength={1} className="ov-knot-rose" />
      <circle cx="60" cy="20" r="4" />
    </svg>
  )
}

// Shown only after a guest's reply is saved (RSVP or blessing), so it never gets in the reply's way. The warmest moment to
// ask: the footer's invite is seen by few (about 21 clicks from 1,000 guest views by 4 Dec 2026). Couples' sites only,
// and not Premium ones (no "make your own" box there, unless the couple kept the credit). The link names the design
// only, never the couple's names or link; GA gets the slug from the event, as it already has it in the page address.
function GuestCta({ d, slug, what }: { d: Design; slug: string; what: 'rsvp' | 'blessing' }) {
  const show = !d.premium || d.credit
  useEffect(() => {
    if (show) track('guest_cta_view', { from: slug, design: d.id, after: what })
  }, [show, slug, d.id, what])
  if (!show) return null
  return (
    <aside aria-label="Make your own" className="mt-10 max-w-sm rounded-2xl border border-(--ov-mogra)/35 bg-(--ov-mogra)/10 px-6 py-6 text-center">
      <p className="ov-display text-2xl leading-snug">Wedding in your family soon?</p>
      <p className="mt-2 text-(--ov-mogra)/80">Make a site like this one, free.</p>
      <a
        href={`${designPath(d)}edit/?utm_source=couple_site&utm_medium=guest_cta&utm_content=${d.id}&utm_term=${what}`}
        onClick={() => track('guest_cta_click', { from: slug, design: d.id, after: what })}
        className="mt-5 inline-flex min-h-12 items-center rounded-full border border-(--ov-mogra)/50 bg-(--ov-mogra)/10 px-6 text-base hover:bg-(--ov-mogra)/20"
      >
        Make your own site
      </a>
      <a
        href={`/?utm_source=couple_site&utm_medium=guest_cta&utm_content=${d.id}&utm_term=${what}#templates`}
        onClick={() => track('site_ref_click', { to: 'card', design: d.id, from: what })}
        className="mt-3 block text-sm text-(--ov-mogra)/80 underline underline-offset-4 hover:text-(--ov-mogra)"
      >
        or make your invitation card
      </a>
    </aside>
  )
}

// prefill: a guest pass's name and functions (bespoke/Themed.tsx), until the guest has replied. onDone: after a reply
// is saved, instead of showing it here.
export function RsvpForm({ d, slug, prefill: pass, onDone }: { d: Design; slug?: string; prefill?: { name: string; events: string[] }; onDone?: (r: Rsvp) => void }) {
  // A Premium per-guest link: its name, and the functions it shows (the link already left out the others).
  const prefill = pass ?? (d.guest ? { name: d.guest, events: d.events.map((e) => e.id) } : undefined)
  const photo = d.rsvpPhoto
  const [saved, setSaved] = useState<Rsvp | null>(() => load<Rsvp | null>(rsvpKey(d, slug), null))
  const [editing, setEditing] = useState(!saved)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // On a Premium site party counts the adults and kids the children; elsewhere party is everyone.
  const [kids, setKids] = useState(saved?.kids ?? 0)
  const [party, setParty] = useState((saved?.party ?? 1) - (d.premium ? kids : 0))
  // Coming or not is its own first choice, so nobody replies "coming to everything" by leaving the ticks alone.
  const [coming, setComing] = useState(saved ? saved.events.length > 0 : true)
  const [pickError, setPickError] = useState<{ at: 'side' | 'events'; msg: string } | null>(null)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const name = String(f.get('name')).trim()
    const events = coming ? f.getAll('events').map(String) : []
    if (!name) {
      ;(e.currentTarget.elements.namedItem('name') as HTMLInputElement).focus()
      return setError('Add your name so the families know who is coming.')
    }
    // No side is picked for the guest: a skipped choice would count everyone as the first family.
    if (!f.get('side')) return setPickError({ at: 'side', msg: 'Choose whose side you are with.' })
    if (coming && !events.length) return setPickError({ at: 'events', msg: 'Tick the celebrations you’ll come to, or choose “Sorry, can’t make it”.' })
    const guest = saved?.guest ?? (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)
    const food = String(f.get('food') ?? '')
    const r: Rsvp = { name, side: String(f.get('side')), events, party: d.premium ? party + kids : party, ...(d.premium && { kids, ...(food && { food }) }), note: String(f.get('note')).trim(), guest }
    if (slug) {
      setBusy(true)
      try {
        await api(`sites/${slug}/rsvps`, { method: 'POST', body: r })
      } catch (err) {
        return setError((err as Error).message)
      } finally {
        setBusy(false)
      }
    }
    save(rsvpKey(d, slug), r)
    setSaved(r)
    setEditing(false)
    setError('')
    onDone?.(r)
  }

  return (
    <section id="rsvp" className="relative overflow-hidden bg-(--ov-kohl) text-(--ov-mogra)">
      <Backdrop photo={photo} />
      <div className="absolute inset-0 bg-(--ov-kohl)/70" />
      <div className="relative mx-auto max-w-2xl px-6 py-[16svh]">
        <h2 className="ov-display text-center text-[clamp(3rem,7vw,5.5rem)] leading-none">Will you join us?</h2>
        <p className="mt-5 text-center text-(--ov-mogra)/70">{d.rsvpBy ? `Reply by ${d.rsvpBy} so` : 'Reply soon, so'} the families can plan rooms and seating.</p>
        {!editing && saved ? (
          <div className="ov-rise mt-14 flex flex-col items-center text-center" aria-live="polite">
            <Knot />
            <p className="ov-display mt-6 text-[clamp(2rem,4vw,3rem)] italic">
              {saved.events.length ? `See you ${d.city ? `in ${d.city}` : 'there'}, ${saved.name}.` : `We’ll miss you, ${saved.name}.`}
            </p>
            <p className="mt-3 text-(--ov-mogra)/75">
              {saved.events.length
                ? `Party of ${saved.party} for ${saved.events.map((id) => d.events.find((e) => e.id === id)?.name).filter(Boolean).join(', ') || 'the celebrations'}.`
                : 'You told us you can’t make it.'}
            </p>
            <button type="button" onClick={() => setEditing(true)} className="ov-link mt-8">
              Change your reply
            </button>
            {slug && <GuestCta d={d} slug={slug} what="rsvp" />}
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-14 space-y-10">
            <label className="block">
              <span className="ov-label">Your name</span>
              <input
                name="name"
                defaultValue={saved?.name ?? prefill?.name}
                placeholder="Meera Sharma"
                aria-invalid={!!error}
                aria-describedby="rsvp-err"
                onChange={() => setError('')}
                className="ov-field"
              />
              <span id="rsvp-err" className="ov-error" role="alert">
                {error}
              </span>
            </label>
            <fieldset>
              <legend className="ov-label">You are with</legend>
              <div className="mt-4 flex flex-wrap gap-3">
                {[
                  ['a', d.families[0]],
                  ['b', d.families[1]],
                  ['both', 'Both families'],
                ].map(([v, label]) => (
                  <label key={v} className="ov-chip">
                    <input type="radio" name="side" value={v} defaultChecked={saved?.side === v} onChange={() => setPickError(null)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
              {pickError?.at === 'side' && (
                <span className="ov-error" role="alert">
                  {pickError.msg}
                </span>
              )}
            </fieldset>
            <fieldset>
              <legend className="ov-label">Are you coming?</legend>
              <div className="mt-4 flex flex-wrap gap-3">
                {[
                  [true, 'Yes, I’ll be there'],
                  [false, 'Sorry, can’t make it'],
                ].map(([v, label]) => (
                  <label key={String(v)} className="ov-chip">
                    <input
                      type="radio"
                      name="coming"
                      checked={coming === v}
                      onChange={() => {
                        setComing(v as boolean)
                        setPickError(null)
                      }}
                      className="sr-only"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset hidden={!coming}>
              <legend className="ov-label">Which celebrations?</legend>
              <div className="mt-4 flex flex-wrap gap-3">
                {d.events.map((e) => (
                  <label key={e.id} className="ov-chip">
                    <input type="checkbox" name="events" value={e.id} defaultChecked={saved?.events.length ? saved.events.includes(e.id) : prefill?.events.length ? prefill.events.includes(e.id) : true} onChange={() => setPickError(null)} className="sr-only" />
                    {e.name}
                  </label>
                ))}
              </div>
              {pickError?.at === 'events' && (
                <span className="ov-error" role="alert">
                  {pickError.msg}
                </span>
              )}
            </fieldset>
            <div hidden={!coming} className="space-y-8">
              <Count id="party-l" label={d.premium ? 'Adults, including you' : 'How many of you, including you?'} n={party} min={1} max={8 - (d.premium ? kids : 0)} set={setParty} />
              {d.premium && <Count id="kids-l" label="Children under 12" n={kids} min={0} max={8 - party} set={setKids} />}
              {d.premium && (
                <fieldset>
                  <legend className="ov-label">Food for your group</legend>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {FOODS.map(([v, label]) => (
                      <label key={v} className="ov-chip">
                        <input type="radio" name="food" value={v} defaultChecked={saved?.food === v} className="sr-only" />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
            <label className="block">
              <span className="ov-label">Anything the hosts should know?</span>
              <input name="note" defaultValue={saved?.note} placeholder={d.premium ? 'Arriving the day before, one of us is diabetic' : 'Vegetarian, arriving the day before'} className="ov-field" />
            </label>
            <div className="text-center">
              <button type="submit" disabled={busy} className="ov-press ov-btn-gold">
                {busy ? 'Sending…' : 'Send reply'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}

// A − n + counter for the RSVP's head counts.
function Count({ id, label, n, min, max, set }: { id: string; label: string; n: number; min: number; max: number; set: (f: (n: number) => number) => void }) {
  return (
    <div>
      <span className="ov-label" id={id}>
        {label}
      </span>
      <div className="mt-4 flex items-center gap-6" role="group" aria-labelledby={id}>
        <button type="button" aria-label="One fewer" onClick={() => set((x) => Math.max(min, x - 1))} className="ov-press ov-round">
          −
        </button>
        <span key={n} className="ov-display ov-tick w-10 text-center text-5xl" aria-live="polite">
          {n}
        </span>
        <button type="button" aria-label="One more" onClick={() => set((x) => Math.min(max, x + 1))} className="ov-press ov-round">
          +
        </button>
      </div>
    </div>
  )
}

export function Blessings({ d, slug }: { d: Design; slug?: string }) {
  const photo = d.blessPhoto
  const [list, setList] = useState<Blessing[]>(() => (slug ? [] : load<Blessing[]>(blessKey(d), [])))
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [fresh, setFresh] = useState(0)
  useEffect(() => {
    if (slug) api<Blessing[]>(`sites/${slug}/blessings`).then(setList, () => {})
  }, [slug])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !text.trim()) return setError('Add your name and a few words before you post.')
    let b = { name: name.trim(), text: text.trim(), at: Date.now() }
    if (slug) {
      setBusy(true)
      try {
        b = await api<Blessing>(`sites/${slug}/blessings`, { method: 'POST', body: b })
      } catch (err) {
        return setError((err as Error).message)
      } finally {
        setBusy(false)
      }
    }
    const next = [b, ...list]
    if (!slug) save(blessKey(d), next)
    setList(next)
    setFresh(b.at)
    setError('')
    setText('')
  }

  return (
    <section id="blessings" className="relative overflow-hidden bg-(--ov-kohl) text-(--ov-mogra)">
      <Backdrop photo={photo} />
      <div className="absolute inset-0 bg-(--ov-kohl)/78" />
      <div className="relative mx-auto max-w-5xl px-6 py-[16svh]">
        <h2 className="ov-display text-center text-[clamp(3rem,7vw,5.5rem)] leading-none">Leave a blessing</h2>
        <p className="mt-5 text-center text-(--ov-mogra)/70">We’ll read every one on the morning of the wedding.</p>
        <div className="mt-14 grid items-start gap-12 md:grid-cols-2">
          <form onSubmit={submit} noValidate className="grid gap-8">
            <label className="block">
              <span className="ov-label">Your name</span>
              <input value={name} onChange={(e) => (setName(e.target.value), setError(''))} maxLength={60} placeholder="Meera Sharma" className="ov-field" />
            </label>
            <label className="block">
              <span className="ov-label">Your blessing</span>
              <textarea
                value={text}
                onChange={(e) => (setText(e.target.value), setError(''))}
                rows={3}
                maxLength={280}
                placeholder="May your home always be this full of people who love you."
                className="ov-field resize-none"
              />
            </label>
            <div className="-mt-4 flex items-center justify-between text-sm">
              <span className="ov-error !mt-0" role="alert">
                {error}
              </span>
              <span className="text-(--ov-mogra)/50">{280 - text.length} left</span>
            </div>
            <button type="submit" disabled={busy} className="ov-press ov-btn-gold justify-self-start">
              {busy ? 'Posting…' : 'Post blessing'}
            </button>
          </form>
          {/* Live preview: the blessing takes shape as the guest types. */}
          <figure aria-hidden className="ov-preview" data-empty={!text || undefined}>
            <span className="ov-display block text-6xl leading-none text-(--ov-zari)">“</span>
            <p className="ov-display -mt-4 text-[1.9rem] italic leading-snug">{text || 'Your words will appear here as you write.'}</p>
            <p className="ov-meta mt-6 text-(--ov-gulab)">{name || 'Your name'}</p>
          </figure>
        </div>
        {slug && fresh > 0 && (
          <div className="mt-12 flex justify-center" aria-live="polite">
            <GuestCta d={d} slug={slug} what="blessing" />
          </div>
        )}
        {list.length > 0 && (
          <ul className="mt-20 grid gap-x-12 sm:grid-cols-2">
            {list.map((b, i) => (
              <li key={`${b.at}-${i}`} className={`border-t border-(--ov-zari)/35 py-8 ${b.at === fresh ? 'ov-rise' : ''}`}>
                <p className="ov-display text-2xl italic leading-snug">{b.text}</p>
                <p className="ov-meta mt-4 text-(--ov-gulab)">{b.name}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

type GuestAlbum = { auto: boolean; photos: { id: number; name: string; at: number; src: string }[] }
const GUEST_PHOTOS_AT_ONCE = 10

// "Share your photos" on a Premium site (worker/src/index.ts guestPhotos): a guest adds their name and up to 10 photos, each
// shrunk here first. The family approves them in their editor (or turns on showing them at once); approved ones make the
// album below. A free or Keep site, the demos and the editor's preview (no slug) show nothing. A link ending #photos (the
// venue's QR card) scrolls here once the opening gate has been tapped.
export function GuestPhotos({ d, slug }: { d: Design; slug?: string }) {
  const on = !!slug && !!d.premium
  const [album, setAlbum] = useState<GuestAlbum>({ auto: false, photos: [] })
  const [name, setName] = useState('')
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const load = () => api<GuestAlbum>(`sites/${slug}/guest-photos`).then(setAlbum, () => {})
  useEffect(() => {
    if (on) load()
  }, [slug, on]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!on || location.hash !== '#photos') return
    // ponytail: polls for the gate opening (Shared sets overflow while it is closed); a tap on it is the only way in.
    const t = setInterval(() => {
      if (document.documentElement.style.overflow === 'hidden') return
      clearInterval(t)
      document.getElementById('photos')?.scrollIntoView()
    }, 400)
    return () => clearInterval(t)
  }, [on])
  if (!on) return null
  const send = async (files: File[]) => {
    if (!name.trim()) return setError('Add your name first, so the family knows whose photos these are.')
    setBusy(true)
    setError('')
    setMessage('')
    let sent = 0
    try {
      for (const f of files.slice(0, GUEST_PHOTOS_AT_ONCE)) {
        setProgress(`Sending photo ${sent + 1} of ${Math.min(files.length, GUEST_PHOTOS_AT_ONCE)}…`)
        const src = await shrinkPhoto(f).catch(() => Promise.reject(new Error('One of the photos could not be opened. Try a different one, or a screenshot of it.')))
        const r = await api<{ shown: boolean }>(`sites/${slug}/guest-photos`, { method: 'POST', body: { name: name.trim(), src } })
        sent++
        if (sent === 1) track('guest_photos_upload', { from: slug })
        if (r.shown) await load()
      }
      setMessage(album.auto ? 'Thank you! Your photos are on the album.' : 'Thank you! The family will look at your photos first, then they will show here.')
    } catch (e) {
      setError(`${sent ? `${sent} sent. ` : ''}${(e as Error).message}`)
    } finally {
      setBusy(false)
      setProgress('')
      if (input.current) input.current.value = ''
    }
  }
  return (
    <section id="photos" className="relative scroll-mt-4 overflow-hidden bg-(--ov-kohl) text-(--ov-mogra)">
      <div className="relative mx-auto max-w-5xl px-6 py-[16svh]">
        <h2 className="ov-display text-center text-[clamp(3rem,7vw,5.5rem)] leading-none">Share your photos</h2>
        <p className="mx-auto mt-5 max-w-[44ch] text-center text-(--ov-mogra)/70">
          Took some photos of the celebration? Add them here for the family. {album.auto ? 'They show in the album below.' : 'The family looks at each one before it shows in the album.'}
        </p>
        <div className="mx-auto mt-14 grid max-w-md gap-8">
          <label className="block">
            <span className="ov-label">Your name</span>
            <input value={name} onChange={(e) => (setName(e.target.value), setError(''))} maxLength={60} placeholder="Meera Sharma" className="ov-field" />
          </label>
          <div>
            <input ref={input} id="guest-photo-input" type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => e.target.files?.length && send([...e.target.files])} />
            <label htmlFor="guest-photo-input" className={`ov-press ov-btn-gold ${busy ? 'opacity-60' : 'cursor-pointer'}`}>
              {busy ? progress : 'Choose photos'}
            </label>
            <p className="mt-3 text-sm text-(--ov-mogra)/60">Up to {GUEST_PHOTOS_AT_ONCE} at a time.</p>
          </div>
          <p className="ov-error !mt-0" role="alert">
            {error}
          </p>
          {message && (
            <p role="status" className="text-(--ov-zari)">
              {message}
            </p>
          )}
        </div>
        {album.photos.length > 0 && (
          <ul className="mt-20 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {album.photos.map((p) => (
              <li key={p.id}>
                <a href={p.src} target="_blank" rel="noreferrer" aria-label={`Photo by ${p.name}`}>
                  <img src={p.src} alt={`Shared by ${p.name}`} loading="lazy" className="aspect-square w-full rounded-md object-cover" />
                </a>
                <p className="ov-meta mt-2 text-(--ov-gulab)">{p.name}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

// The opt-in Shagun section (Content.shagun), after the blessings: the family's own UPI ID as a QR (no amount, the
// guest chooses), a button that opens the guest's UPI app and the ID with a copy button. Money goes straight from
// the guest to the family; nothing here is sent to us except the anonymous counts shagun_view and shagun_click.
export function Shagun({ d }: { d: Design }) {
  const s = d.shagun
  const ref = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)
  const link = s ? upiLink(s) : ''
  const code = useMemo(() => (link ? qrPath(link) : null), [link])
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver !== 'function') return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) (track('shagun_view'), io.disconnect())
    })
    io.observe(el)
    return () => io.disconnect()
  }, [!!s])
  if (!s || !code) return null
  const copy = () => {
    track('shagun_click', { via: 'copy' })
    navigator.clipboard?.writeText(s.upi).then(() => (setCopied(true), setTimeout(() => setCopied(false), 2500)), () => {})
  }
  return (
    <section id="shagun" ref={ref} className="bg-(--ov-kohl) px-6 py-[12svh] text-(--ov-mogra)">
      <div className="mx-auto max-w-md text-center">
        <h2 className="ov-display text-[clamp(2.2rem,5vw,3.2rem)] leading-none">Shagun</h2>
        <p className="mt-5 text-(--ov-mogra)/70">{s.note || 'Your presence and blessings mean the most. If you wish to send shagun, you may do so here.'}</p>
        <svg role="img" aria-label={`UPI QR code for ${s.name}`} viewBox={`-2 -2 ${code.n + 4} ${code.n + 4}`} shapeRendering="crispEdges" className="mx-auto mt-8 size-44 rounded-md bg-white">
          <path d={code.d} fill="#000" />
        </svg>
        <p className="ov-meta mt-4">{s.name}</p>
        <a href={link} onClick={() => track('shagun_click', { via: 'app' })} className="ov-press ov-btn-gold mt-6 inline-flex justify-self-center sm:hidden">
          Pay by UPI app
        </a>
        <p className="mt-6 flex items-center justify-center gap-3 text-[15px]">
          <span className="break-all">{s.upi}</span>
          <button type="button" onClick={copy} className="ov-press min-h-11 rounded-md border border-(--ov-zari)/50 px-3 text-[14px]" aria-live="polite">
            {copied ? 'Copied' : 'Copy'}
          </button>
        </p>
      </div>
    </section>
  )
}

// A website page's title. Leaving for the home page puts the home title back (as in index.html): the visit may have
// started on a website page, so the title found on arrival is not always the home page's.
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title
    return () => void (document.title = 'ShaadiTemplate · Free Shaadi / Shadi Card Template Maker')
  }, [title])
}


// Section links must not overwrite the sample site's route hash.
export function jump(e: MouseEvent, id: string, offset = 0) {
  e.preventDefault()
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.6 })
  else el.scrollIntoView()
}
