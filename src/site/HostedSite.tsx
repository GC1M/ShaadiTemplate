import { useEffect, useState } from 'react'
import { api, setSitePass } from './api'
import { linkIds, LOOKS, lookById, picked, toDesign, type Content } from './designs'
import { useTitle } from './shared'
import { Site } from './WeddingSite'

// A couple's published wedding website (/w/<slug>, loaded from the sites API), or the editor's live preview
// (/websites/preview, fed by postMessage from SiteEditor.tsx inside its iframe).

export type SiteData = { look: string; content: Content }
const draw = (s: SiteData) => toDesign(lookById(s.look) ?? LOOKS[0], s.content)

// A link for some functions only (?events=haldi,sangeet, made in SiteEditor.tsx) shows just those, in every design.
// Ids that match none of the site's functions are ignored, so a stale link still opens the whole site.
function only(c: Content): Content {
  const ids = (new URLSearchParams(location.search).get('events') ?? '').toLowerCase().split(',').map((s) => s.trim())
  const links = linkIds(c.events)
  const events = c.events.filter((_, i) => picked(ids, c.events, links, i))
  const main = c.mainEvent === undefined ? -1 : events.indexOf(c.events[c.mainEvent])
  return events.length ? { ...c, events, mainEvent: main < 0 ? undefined : main } : c
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="velvet grid min-h-svh place-items-center px-6 text-center text-rose">
      <div>
        <h1 className="font-display text-4xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-[44ch] text-rose/75">{children}</p>
      </div>
    </main>
  )
}

function Preview() {
  const [data, setData] = useState<(SiteData & { premiumPreview?: boolean }) | null>(null)
  const [run, setRun] = useState(0) // "Replay the opening" in the editor starts the site again from its gate
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin) return
      if (e.data === 'preview-replay') (scrollTo(0, 0), setRun((n) => n + 1))
      else if (e.data?.content) setData(e.data)
    }
    // A click on the site's words tells the editor, which puts the cursor in the box they come from (boxes.ts boxAt).
    // Not on the site's own buttons, links and forms (the gate, RSVP, a polaroid): those do their own thing. Only words
    // the clicked element shows itself, not a whole section around them.
    const click = (e: MouseEvent) => {
      let el = e.target as Element
      if (!el.closest || el.closest('button, a, input, textarea, select, label, form, [role="button"], [data-act]')) return
      if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return
      // A name drawn a letter at a time: the word the letter belongs to.
      for (let up = 0; up < 3 && el.parentElement && (el.textContent?.trim().length ?? 0) < 3; up++) el = el.parentElement
      const text = el.textContent?.trim() ?? ''
      if (text && text.length <= 300) parent.postMessage({ type: 'site-text', text }, location.origin)
    }
    addEventListener('message', on)
    addEventListener('click', click, true)
    parent.postMessage('preview-ready', location.origin)
    return () => (removeEventListener('message', on), removeEventListener('click', click, true))
  }, [])
  return data ? <Site key={run} d={{ ...draw(data), ...(data.premiumPreview && { premium: true }) }} mode="preview" /> : <div className="min-h-svh bg-[#0e0a0c]" />
}

// A Premium site's guest password: from a guest's own link (?p=, SiteEditor.tsx GuestList) or typed once, then kept
// for the tab.
const passKey = (slug: string) => `sitepass:${slug}`
function storedPass(slug: string) {
  const p = new URLSearchParams(location.search).get('p')
  try {
    return p ?? sessionStorage.getItem(passKey(slug)) ?? ''
  } catch {
    return p ?? ''
  }
}

// A Premium per-guest link's name (?guest=), as plain text of at most 40 characters.
const guestName = () => (new URLSearchParams(location.search).get('guest') ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40)

function Locked({ wrong, onPass }: { wrong: boolean; onPass: (p: string) => void }) {
  return (
    <main className="velvet grid min-h-svh place-items-center px-6 text-center text-rose">
      <div>
      <h1 className="font-display text-4xl">Wedding website</h1>
      <p className="mx-auto mt-4 max-w-[44ch] text-rose/75">This website has a password. The family shared it with the invitation.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onPass(String(new FormData(e.currentTarget).get('pass')).trim())
        }}
        className="mx-auto mt-6 flex max-w-xs flex-col gap-3"
      >
        <label className="sr-only" htmlFor="site-pass">
          Password
        </label>
        <input id="site-pass" name="pass" autoFocus autoComplete="off" required className="rounded-md border border-zari/50 bg-white/10 px-4 py-3 text-center text-rose placeholder:text-rose/50" placeholder="Password" />
        {wrong && (
          <span role="alert" className="text-sm text-zari">
            That password is not right. Check it with the family.
          </span>
        )}
        <button type="submit" className="rounded-full border border-zari px-6 py-3 text-zari hover:bg-zari/10">
          Open the invitation
        </button>
      </form>
      </div>
    </main>
  )
}

function Hosted({ slug }: { slug: string }) {
  const [data, setData] = useState<(SiteData & { premium?: boolean }) | null>(null)
  const [error, setError] = useState<{ message: string; status?: number } | null>(null)
  const [tries, setTries] = useState(0)
  const [pass, setPass] = useState(() => storedPass(slug))
  useEffect(() => {
    setError(null)
    setSitePass(pass)
    api<SiteData & { premium?: boolean }>(`sites/${slug}`).then(
      (d) => {
        try {
          if (pass) sessionStorage.setItem(passKey(slug), pass)
        } catch {
          /* kept in memory for this page */
        }
        setData(d)
      },
      (e: Error & { status?: number }) => setError({ message: e.message, status: e.status }),
    )
  }, [slug, tries, pass])
  useTitle(data ? `${data.content.couple.join(' & ')}: our wedding` : 'Wedding website')
  if (error?.status === 401) return <Locked wrong={!!pass} onPass={(p) => (setPass(p), setTries((n) => n + 1))} />
  if (error)
    return (
      <Message title="Wedding website">
        {error.message}{' '}
        {/* No such site (404) or taken down (410) won't change on a retry; a lost connection or server hiccup may. */}
        {error.status === 404 || error.status === 410 ? (
          <>
            <a href="/websites/" className="text-zari underline underline-offset-4">
              Make your own, free
            </a>
            .
          </>
        ) : (
          <button type="button" onClick={() => setTries((n) => n + 1)} className="text-zari underline underline-offset-4">
            Try again
          </button>
        )}
      </Message>
    )
  if (!data)
    return (
      <div className="grid min-h-svh place-items-center bg-[#0e0a0c] text-[#e9d9b8]/70" aria-busy="true">
        <p className="animate-pulse tracking-wide">Opening the invitation…</p>
      </div>
    )
  const premium = !!data.premium
  return <Site d={{ ...draw({ ...data, content: only(data.content) }), premium, guest: premium ? guestName() || undefined : undefined }} mode="hosted" slug={slug} />
}

export default function HostedSite() {
  if (location.pathname.startsWith('/websites/preview')) return <Preview />
  return <Hosted slug={location.pathname.split('/')[2]} />
}
