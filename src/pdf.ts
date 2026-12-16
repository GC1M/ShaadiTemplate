import { toJpeg, toPng } from 'html-to-image'
import { jsPDF } from 'jspdf'
import type { Format } from './types'

// story: 2x -> 1080 x 1920 (WhatsApp / status). print: 4x -> 1800 x 2520 (~360 DPI at 5x7 in).
const RATIO: Record<Format, number> = { story: 2, print: 4 }
const PAGE_MM: Record<Format, [number, number]> = { story: [90, 160], print: [127, 177.8] }

// html-to-image never settles when a browser cannot decode the page's picture (Safari, a large painted artwork), so a
// capture that takes this long on screen counts as failed and is tried again. (While the family is in another app the
// browser pauses drawing, so that time does not count.)
export const timed = <T>(p: Promise<T>) =>
  Promise.race([
    p,
    (async (): Promise<never> => {
      do await new Promise((r) => setTimeout(r, 20000))
      while (document.hidden)
      throw new Error('capture timed out')
    })(),
  ])

// A picture that cannot be fetched or drawn (a missing file, a lost signal) is left blank instead of failing the whole
// page: once a missing ornament on one card made every download of it fail.
export const lenient = { imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', onImageErrorHandler: () => {} }

// The page's fonts, embedded in every capture: only the files its own letters can use. Each @font-face covers a
// unicode-range and the browser draws a letter only with one whose range holds it, so the rest change nothing (on an
// English card they were most of 1.8 MB, read again on every capture: the other scripts, and every font's other ranges).
export async function fonts(container: HTMLElement) {
  // Words pasted from a PDF or Word can hold control characters and half emoji, which an SVG capture cannot hold: the
  // browser rejects the picture with a bare Event ("[object Event]") or a URIError, so the whole download failed.
  for (const w = document.createTreeWalker(container, NodeFilter.SHOW_TEXT); w.nextNode(); ) {
    const t = w.currentNode as Text
    // (No lookbehind: Safari before 16.4 fails to load a file that holds one.)
    const clean = t.data.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|([\uD800-\uDBFF][\uDC00-\uDFFF])|[\uD800-\uDFFF]/g, '$1')
    if (clean !== t.data) t.data = clean
  }
  // (Upper and lower case too: a heading in capitals is drawn from letters typed in small ones.)
  const text = container.textContent ?? ''
  const used = new Set(Array.from(text + text.toUpperCase() + text.toLowerCase(), (c) => c.codePointAt(0)!))
  // U+0-FF, U+131 or U+4??
  const holds = (range: string) =>
    range.split(',').some((u) => {
      const [a, z = a] = u.trim().slice(2).split('-')
      const [lo, hi] = [parseInt(a.replace(/\?/g, '0'), 16), parseInt(z.replace(/\?/g, 'F'), 16)]
      for (const c of used) if (c >= lo && c <= hi) return true
      return false
    })
  // The families the page draws with, from every element's own font stack.
  const families = new Set<string>()
  for (const el of [container, ...container.querySelectorAll<HTMLElement>('*')])
    getComputedStyle(el).fontFamily.split(',').forEach((f) => families.add(f.trim().replace(/["']/g, '')))
  const rules: CSSFontFaceRule[] = []
  // (Also inside @media, @supports and @layer blocks.)
  const walk = (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if (r instanceof CSSFontFaceRule) rules.push(r)
      else if (r instanceof CSSGroupingRule) walk(r.cssRules)
    }
  }
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules)
    } catch {} // a sheet from another site cannot be read
  }
  const faces = await Promise.all(
    rules
      .filter((r) => families.has(r.style.getPropertyValue('font-family').trim().replace(/["']/g, '')))
      .filter((r) => {
        const range = r.style.getPropertyValue('unicode-range')
        return !range || holds(range)
      })
      .map((r) => embedFaceUrls(r.cssText, r.parentStyleSheet?.href ?? document.baseURI)),
  )
  return faces.join('\n')
}

// html-to-image keeps a font file that failed to load (a lost signal) as empty for the rest of the visit, so reading
// the fonts again could never succeed and every later download of the card failed too (one family: 13 times in a row on
// Neel Gulab). So the files are read here, again twice after a moment on a weak signal, and only a good one is kept.
const fontFiles = new Map<string, string>()
async function fontFile(url: string) {
  const kept = fontFiles.get(url)
  if (kept) return kept
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) }) // a stalled read fails and is tried again
      if (!res.ok) throw new Error(`${res.status}`)
      const data = await new Promise<string>((ok, no) => {
        const r = new FileReader()
        r.onload = () => ok(r.result as string)
        r.onerror = () => no(r.error)
        res.blob().then((b) => r.readAsDataURL(b), no)
      })
      fontFiles.set(url, data)
      return data
    } catch (e) {
      if (i >= 2) throw new Error(`a font of this card could not be loaded (${url.split('/').pop()}: ${e})`)
      await new Promise((r) => setTimeout(r, 1500))
    }
  }
}

async function embedFaceUrls(css: string, base: string) {
  const urls = [...new Set(Array.from(css.matchAll(/url\((["']?)([^"')]+)\1\)/g), (m) => m[2]).filter((u) => !u.startsWith('data:')))]
  const data = new Map(await Promise.all(urls.map(async (u) => [u, await fontFile(new URL(u, base).href)] as const)))
  return css.replace(/url\((["']?)([^"')]+)\1\)/g, (m, q, u) => (data.has(u) ? `url(${q}${data.get(u)}${q})` : m))
}

const webkit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Android/.test(navigator.userAgent)

// Each direct child of `container` is one full-size card page.
// progress(i, n): page i of n is being drawn, so the editor can say how far along a long kankotri is.
type Progress = (i: number, n: number) => void
async function capture(container: HTMLElement, format: Format, kind: 'png' | 'jpeg', progress?: Progress) {
  await document.fonts.ready
  // Embed fonts once and reuse for every page instead of re-fetching per capture.
  const fontEmbedCSS = await fonts(container)
  const pages = Array.from(container.children) as HTMLElement[]
  // Low-memory phones get a lighter print export.
  const pixelRatio = format === 'print' && matchMedia('(pointer: coarse)').matches ? 3 : RATIO[format]
  // A canvas too big for the phone's memory comes back empty ("data:,") instead of failing, so a short result counts
  // as a failure too.
  const shot = async (el: HTMLElement, r: number) => {
    // Safari (every iOS browser) draws a page's first capture before its fonts and painted artwork are decoded at that
    // size, so the page came out black. A throwaway pass at the same size fixes it (and may fail on its own).
    if (webkit) await timed(toJpeg(el, { pixelRatio: r, fontEmbedCSS, ...lenient })).catch(() => {})
    const url = await timed(kind === 'png' ? toPng(el, { pixelRatio: r, fontEmbedCSS, ...lenient }) : toJpeg(el, { pixelRatio: r, quality: 0.92, fontEmbedCSS, ...lenient }))
    if (url.length < 1000) throw new Error(`empty page at ${r}x`)
    return url
  }
  const out: string[] = []
  for (const [i, el] of pages.entries()) {
    progress?.(i + 1, pages.length)
    // Low-memory Android phones failed on long kankotris (van-utsav, 7 pages): one more try a size down keeps the
    // download (print at 2x is still about 180 DPI at 5x7 in). Phones in app browsers (Instagram, WhatsApp) can fail at
    // 1.5x too, so a last try at 1x still gives the family their card.
    out.push(await shot(el, pixelRatio).catch(() => shot(el, Math.max(1.5, pixelRatio - 1))).catch(() => shot(el, 1)))
  }
  return out
}

// The card's cover as a small picture for a family to show relatives before paying (Editor "Share preview with family"):
// 540 px wide, with big diagonal PREVIEW words and the site's name across it, so it cannot stand in for the real card.
export async function buildPreview(container: HTMLElement, baseName: string) {
  await document.fonts.ready
  const page = container.firstElementChild as HTMLElement
  const fontEmbedCSS = await fonts(container)
  const shot = () => timed(toJpeg(page, { pixelRatio: 540 / page.offsetWidth, quality: 0.85, fontEmbedCSS, ...lenient }))
  if (webkit) await shot().catch(() => {})
  const img = new Image()
  img.src = await shot()
  await img.decode()
  const [w, h] = [540, Math.round((540 * img.height) / img.width)]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  // A light tiled mark: the words stay readable for review, but it covers the whole card, so it can't be cropped or
  // painted out the way one big stamp can.
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 22px system-ui, sans-serif'
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(0,0,0,.14)'
  ctx.fillStyle = 'rgba(255,255,255,.32)'
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.rotate(-Math.PI / 6)
  const span = Math.hypot(w, h) / 2
  for (let y = -span, row = 0; y < span; y += 70, row++)
    for (let x = -span + (row % 2) * 200; x < span; x += 400) {
      ctx.strokeText('PREVIEW · shaaditemplate.com', x, y)
      ctx.fillText('PREVIEW · shaaditemplate.com', x, y)
    }
  ctx.restore()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
  if (!blob) throw new Error('empty preview')
  return new File([blob], `${baseName}-preview.jpg`, { type: 'image/jpeg' })
}

const toFile = async (url: string, name: string, type: string) => new File([await (await fetch(url)).blob()], name, { type })

// Who made the design, written into each download where image viewers and file properties show it. The card stays
// free of any visible mark. Plain ASCII: PNG tEXt is Latin-1.
const NOTICE = 'Card design copyright ShaadiTemplate (shaaditemplate.com). Made free at https://shaaditemplate.com'

// A PNG tEXt chunk with the notice, placed right after the header chunk (IHDR, always 33 bytes in).
async function markPng(file: File) {
  const png = new Uint8Array(await file.arrayBuffer())
  const body = new TextEncoder().encode(`Copyright\0${NOTICE}`)
  const chunk = new Uint8Array(12 + body.length)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, body.length)
  chunk.set(new TextEncoder().encode('tEXt'), 4)
  chunk.set(body, 8)
  let crc = ~0
  for (const b of chunk.subarray(4, 8 + body.length)) {
    crc ^= b
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  view.setUint32(8 + body.length, ~crc >>> 0)
  return new File([png.subarray(0, 33), chunk, png.subarray(33)], file.name, { type: file.type })
}

export async function buildPngs(container: HTMLElement, format: Format, baseName: string, progress?: Progress) {
  const urls = await capture(container, format, 'png', progress)
  return Promise.all(urls.map(async (u, i) => markPng(await toFile(u, urls.length > 1 ? `${baseName}-${i + 1}.png` : `${baseName}.png`, 'image/png'))))
}

// link: where the card's "shaaditemplate.com" credit points (tagged, so analytics can tell who came from a card). Each
// page gets a clickable area over the credit, measured from the page itself.
export async function buildPdf(container: HTMLElement, format: Format, baseName: string, link?: string, progress?: Progress) {
  const spots = (Array.from(container.children) as HTMLElement[]).map((page) => {
    const credit = page.querySelector('[data-credit] span')
    if (!credit) return null
    const p = page.getBoundingClientRect(), c = credit.getBoundingClientRect()
    return [(c.left - p.left) / p.width, (c.top - p.top) / p.height, c.width / p.width, c.height / p.height]
  })
  const urls = await capture(container, format, 'jpeg', progress)
  const [w, h] = PAGE_MM[format]
  const pdf = new jsPDF({ unit: 'mm', format: [w, h], compress: true })
  pdf.setProperties({ title: baseName, subject: NOTICE, author: 'ShaadiTemplate', creator: 'shaaditemplate.com', keywords: 'ShaadiTemplate, shaaditemplate.com' })
  urls.forEach((u, i) => {
    if (i) pdf.addPage([w, h])
    pdf.addImage(u, 'JPEG', 0, 0, w, h)
    const s = spots[i]
    if (link && s) pdf.link(s[0] * w, s[1] * h, s[2] * w, s[3] * h, { url: link })
  })
  return new File([pdf.output('blob')], `${baseName}.pdf`, { type: 'application/pdf' })
}
