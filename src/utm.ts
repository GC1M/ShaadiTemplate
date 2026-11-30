// Tags a link we hand out (the card's credit, share text, draft link, website links) so the visit it brings shows in
// GA4 under where it came from instead of "direct". Fixed words only: never a name or anything the family typed. The
// tags go before any #fragment (a draft), which stays exactly as it was. scripts/utm-check.mjs checks it.
export function tag(url: string, source: string, medium: string, campaign: string, content?: string) {
  const at = url.indexOf('#')
  const [base, hash] = at < 0 ? [url, ''] : [url.slice(0, at), url.slice(at)]
  const q = new URLSearchParams({ utm_source: source, utm_medium: medium, utm_campaign: campaign, ...(content && { utm_content: content }) })
  return `${base}${base.includes('?') ? '&' : '?'}${q}${hash}`
}
