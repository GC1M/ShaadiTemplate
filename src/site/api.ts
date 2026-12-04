// Client for the wedding website API (worker/). Local dev talks to `npm --prefix worker run dev` on :8787;
// production reads the Worker's address from VITE_SITES_API in .env.production. While that is unset, API is empty and the
// "Make yours free" links stay hidden, so the designs can ship before the backend is live.
export const API: string = import.meta.env.VITE_SITES_API ?? (import.meta.env.DEV ? 'http://localhost:8787' : '')

// A Premium site's guest password, once the guest typed it (HostedSite.tsx): sent with every request for the site.
let sitePass = ''
export const setSitePass = (p: string) => void (sitePass = p)
// A Premium couple's guest list: a name and the function link ids (designs.ts linkIds) they are not invited to.
export type Guest = { name: string; skip: string[] }

export async function api<T>(path: string, opts: { method?: string; body?: unknown; key?: string } = {}): Promise<T> {
  if (!API) throw new Error('Wedding websites are not switched on yet. Please try again soon.')
  const method = opts.method ?? 'GET'
  const res = await fetch(`${API}/api/${path}`, {
    method,
    // A read that hangs (a weak signal at the venue) gives up so the page can offer to try again. Writes carry
    // photos and may be slow, so they are left to finish.
    signal: method === 'GET' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20_000) : undefined,
    headers: { ...(opts.body !== undefined && { 'Content-Type': 'application/json' }), ...(opts.key && { Authorization: `Bearer ${opts.key}` }), ...(sitePass && { 'X-Site-Pass': sitePass }) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body, lean),
  }).catch(() => {
    throw new Error('Could not reach the server. Check your connection and try again.')
  })
  // Wi-Fi login pages and proxies can answer 200 with an HTML page: that is a failure too, not empty data.
  const data = await res.json().catch(() => null)
  if (!res.ok || data === null) throw Object.assign(new Error(data?.error ?? 'Something went wrong. Please try again.'), { status: res.ok ? 0 : res.status })
  return data as T
}

// A photo just picked is held as one data URL, and its `small` repeats it: left out of anything sent or saved (the
// server and startDraft put it back), which halves the size.
export const lean = (k: string, v: unknown) => (k === 'small' && typeof v === 'string' && v.startsWith('data:') ? undefined : v)

// The secret edit key comes off the address as soon as the app loads (analytics reports addresses; public/404.html
// moves it straight into sessionStorage), and stays in this tab's sessionStorage so a reload still opens the editor.
// A site published from this browser also keeps its key in the localStorage draft (SiteEditor.tsx), with no end date,
// until "Forget this site on this device" removes both.
const keys: Record<string, string> = {}
export function keepKey(slug: string, key: string) {
  keys[slug] = key
  try {
    sessionStorage.setItem(`sitekey:${slug}`, key)
  } catch {
    /* kept in memory until the tab reloads */
  }
}
export function forgetKey(slug: string) {
  delete keys[slug]
  try {
    sessionStorage.removeItem(`sitekey:${slug}`)
  } catch {
    /* nothing kept */
  }
}
export function editKey(slug: string) {
  try {
    return keys[slug] ?? sessionStorage.getItem(`sitekey:${slug}`) ?? ''
  } catch {
    return keys[slug] ?? ''
  }
}

// Public links. /w/<slug> is served by public/404.html, which hands it to the app (App.tsx). The edit key
// rides in the fragment so it never reaches a server log; App.tsx takes it off the address with keepKey().
// This browser's own site, kept while it is edited and after publishing (SiteEditor.tsx); cards start from it (templates.ts).
export const SITE_DRAFT = 'sitedraft'
export const liveLink = (slug: string) => `${location.origin}/w/${slug}`
export const editLink = (slug: string, key: string) => `${location.origin}/w/${slug}/edit#${key}`
