import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { qrPath } from '../qr'
import { LANGS } from '../i18n'
import { samplePages, templateById, type Template } from '../templates'
import type { CoverPage, Format, Invite, Lang, Page, Photo, SectionsPage, SymbolId } from '../types'
import { DESIGNS, FACE, type Design, type FacePos, type Ornaments } from './designs'
import { bodyBox, retone } from './skin'
import { Emblem, Flourish } from './motifs'
import { drawCity, play, stop } from './motion'

// Where a photo sits in its frame until the couple moves it: centred, near the top so heads are not cut.
export const PHOTO_FIT: Photo = { x: 50, y: 0, zoom: 1 }
// A page's photo windows: its `windows`, or its one `photo`, kept under the page's own index (Design pages).
type Win = { box: number[]; src: string; key: number; fade?: boolean; label?: string }
export const windowsOf = (p: NonNullable<Design['pages']>[number] | undefined, i: number): Win[] => p?.windows ?? (p?.photo ? [{ ...p.photo, key: i }] : [])
// Cover-fit the photo, show the chosen part, and zoom in around that same point.
export const photoStyle = (f: Photo): CSSProperties => ({
  objectPosition: `${f.x}% ${f.y}%`,
  transform: `scale(${f.zoom})`,
  transformOrigin: `${f.x}% ${f.y}%`,
})

export const SIZES: Record<Format, { w: number; h: number }> = {
  story: { w: 540, h: 960 }, // 9:16, exported at 2x = 1080 x 1920
  print: { w: 450, h: 630 }, // 5:7, exported at 4x = 1800 x 2520
}
const SCALE = { s: 0.9, m: 1, l: 1.1 }

// Any script can appear in any field (a Bismillah line on an English card, a Gurmukhi ੴ...),
// so every stack ends with one face per script.
const SCRIPTS = '"Amiri", "Tiro Devanagari Hindi", "Noto Serif Gujarati", "Tiro Gurmukhi", "Tiro Tamil", serif'
const DANDA: Lang[] = ['hi', 'mr', 'gu', 'pa']

interface Look {
  d: Design
  lang: Lang
  f: { title: string; heading: string; body: string; names: string }
}

function look(design: Design, lang: Lang): Look {
  const L = { ...LANGS[lang], ...design.script?.[lang] }
  const pick = (latin: string, indic: string) => `${indic ? indic + ', ' : ''}${latin}, ${SCRIPTS}`
  return {
    d: design,
    lang,
    f: {
      title: pick(design.fonts.title, L.title),
      heading: pick(design.fonts.heading, L.body),
      body: pick(design.fonts.body, L.body),
      names: pick(design.fonts.names, L.title),
    },
  }
}

// The design's artwork icons, for [[name]] in text.
// painted: the words each lettered cut-out carries, from the template's own sample. Once the family types other words
// in the card's own language, the cut-out gives way to their words, as it does in another language.
const Art = createContext<{ orn: Ornaments; lang?: Lang; chip?: string; painted?: Record<string, string> }>({ orn: {} })

// "\n" = new line, *word* = accent colour, **words** = large heading colour, ***words*** = bold, ~words~ = the
// design's names font in the accent colour (a wedding script for the couple's names),
// [[name]] = artwork icon, [[name|words]] = words written on that artwork (a ribbon plate), ___ = a rule to write on, and a line starting << or >> leans left or right.
// ^^words^^ = widely spaced capitals (Latin only: spacing breaks Indian scripts' joined letters), {{words}} = words on the
// design's chip colour (a date in a box). In "a <> b <> c", a part with // in it is stacked lines (a date column with
// its icon), and the parts sit side by side in the middle instead of spreading to the edges.
// at: the line number of the first line, so a click on the card finds its line in the editor's box (data-line).
function Rich({ text, accent, big, inline, at = 0 }: { text: string; accent: string; big: string; inline?: boolean; at?: number }) {
  const { orn, lang, chip, painted } = useContext(Art)
  return (
    <>
      {text.split('\n').map((raw, i) => {
        const lean = raw.startsWith('<<') ? 'left' : raw.startsWith('>>') ? 'right' : undefined
        const line = lean ? raw.slice(2) : raw
        const pad = lean === 'left' ? { paddingLeft: '14%' } : lean === 'right' ? { paddingRight: '14%' } : {}
        // "left <> middle <> right": spread across the line (corner blessings such as || Shubh || and || Labh ||).
        if (!inline && line.includes('<>') && line.includes('//'))
          return (
            <span key={i} data-line={at + i} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.7em' }}>
              {line.split('<>').map((p, k) => (
                <span key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.25, whiteSpace: 'nowrap' }}>
                  {p.split('//').map((q, n) => <span key={n}><Rich inline text={q.trim()} accent={accent} big={big} /></span>)}
                </span>
              ))}
            </span>
          )
        if (!inline && line.includes('<>'))
          return (
            <span key={i} data-line={at + i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              {line.split('<>').map((p, k) => <span key={k}><Rich inline text={p.trim()} accent={accent} big={big} /></span>)}
            </span>
          )
        return (
        <span key={i} data-line={inline ? undefined : at + i} style={inline ? undefined : { display: 'block', minHeight: '1em', textAlign: lean, ...pad, whiteSpace: line.includes('[[') ? 'nowrap' : undefined }}>
          {line.split(/(\[\[[^\]]+\]\]|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|~[^~]+~|\^\^[^^]+\^\^|\{\{[^}]+\}\}|_{3,})/).map((part, j) => {
            const [icon, words] = /^\[\[.+\]\]$/.test(part) ? part.slice(2, -2).split(/\|(.*)/s) : []
            const a = icon !== undefined ? orn[icon] : undefined
            // A cut-out painted with another language's words: its plain piece, or just the typed words.
            const lettered = !!a?.lang && (a.lang !== lang || (words !== undefined && painted?.[icon] !== undefined && words !== painted[icon]))
            const src = lettered ? a?.plain : a?.src
            const say = words && (lettered || !a?.lang) ? <Rich inline text={words} accent={accent} big={big} /> : null
            // Words alone stand in for painted lettering: sized to take about the width the lettering took.
            const bare = words?.replace(/[*~]/g, '') ?? ''
            const chars = a?.stack ? Math.max(...bare.split(/\s+/).map((x) => x.length)) : bare.length
            const fill = words ? Math.min(1.6, Math.max(0.8, (a?.w ?? 0) * 0.85 / (chars * 0.55 * (/^\*\*[^*]/.test(words) ? 1.6 : 1)))) : 1
            if (a?.svg) return <span key={j} style={{ display: 'inline-block', width: `${a.w}em`, verticalAlign: 'middle', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: a.svg }} />
            return a && !src ? (
              <span key={j} style={{ fontSize: `${fill.toFixed(2)}em`, ...(a.stack && { display: 'inline-block', width: 'min-content', lineHeight: 1.1, whiteSpace: 'normal' }) }}>{say}</span>
            ) : a && say && a.at ? (
              <span key={j} style={{ display: 'inline-flex', flexDirection: a.at === 'below' ? 'column' : 'column-reverse', alignItems: 'center', verticalAlign: 'middle' }}>
                <img src={src} alt="" style={{ display: 'block', width: `${a.w}em` }} />
                {say}
              </span>
            ) : a ? (
              <span key={j} style={{ position: 'relative', display: 'inline-block', width: `${a.w}em`, verticalAlign: 'middle' }}>
                <img src={src} alt="" style={{ display: 'block', width: '100%' }} />
                {say && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: a.ink ?? '#fff', fontWeight: a.ink ? undefined : 700, whiteSpace: 'nowrap', fontSize: a.ink ? '1em' : '0.68em', textShadow: a.ink ? 'none' : '0 0 3px rgba(0,0,0,.45)' }}>{say}</span>}
              </span>
            ) : /^_{3,}$/.test(part) ? (
              <span key={j} style={{ display: 'inline-block', width: `${part.length * 0.45}em`, borderBottom: '1px solid currentColor', marginLeft: '0.2em' }} />
            ) : part.length > 4 && part.startsWith('^^') && part.endsWith('^^') ? (
              <span key={j} style={{ letterSpacing: /^[\x00-\x7f’]*$/.test(part) ? 'var(--spaced, 0.3em)' : undefined, marginRight: /^[\x00-\x7f’]*$/.test(part) ? 'calc(-1 * var(--spaced, 0.3em))' : undefined }}>
                {part.slice(2, -2)}
              </span>
            ) : part.length > 4 && part.startsWith('{{') && part.endsWith('}}') ? (
              <span key={j} style={{ background: chip, padding: '0.12em 0.45em', margin: '0 0.15em' }}>
                {part.slice(2, -2)}
              </span>
            ) : part.length > 6 && part.startsWith('***') && part.endsWith('***') ? (
              <span key={j} style={{ fontWeight: 700, fontSize: '1.2em' }}>
                {part.slice(3, -3)}
              </span>
            ) : part.length > 4 && part.startsWith('**') && part.endsWith('**') ? (
              <span key={j} style={{ color: big, fontWeight: 700, fontSize: '1.6em', lineHeight: 1.25 }}>
                {part.slice(2, -2)}
              </span>
            ) : part.length > 2 && part.startsWith('~') && part.endsWith('~') ? (
              // The names font goes in a class, not the inline style: html-to-image picks the fonts to embed in a
              // download from an element's inline font-family when it has one, and never resolves var(), so every
              // PNG, PDF and video drew the names in the system's cursive (Gulabi Haveli's names overlapping).
              <span key={j} className="[font-family:var(--names)]" style={{ color: accent, fontSize: 'var(--script, 1em)', lineHeight: 'var(--script-lh)' }}>
                {part.slice(1, -1)}
              </span>
            ) : part.length > 2 && part.startsWith('*') && part.endsWith('*') ? (
              <span key={j} style={{ color: accent, fontWeight: 700 }}>
                {part.slice(1, -1)}
              </span>
            ) : (
              part
            )
          })}
        </span>
        )
      })}
    </>
  )
}

// field: the editor box these words come from (data-field), so a click on the card goes to that box.
function Heading({ x, children, size = 1.05, field }: { x: Look; children: string; size?: number; field: string }) {
  if (!children.trim()) return null
  // A heading painted on the artwork (a ribbon plate) is placed as its cut-out.
  if (/^\[\[[^\]]+\]\]$/.test(children.trim()))
    return (
      <div data-field={field} style={{ display: 'contents' }}>
        <Rich text={children.trim()} accent={x.d.colors.accent} big={x.d.colors.heading} />
      </div>
    )
  // Headings typed with their own marks (":: Li. Snehadhin ::") keep them.
  const own = /^(::|॥|\|\||II |\.\.\.)/.test(children.trim())
  const text = DANDA.includes(x.lang) && !own ? `॥ ${children} ॥` : children
  return (
    <p data-field={field} style={{ fontFamily: x.f.heading, color: x.d.colors.heading, fontSize: `${size}em`, fontWeight: 700, letterSpacing: x.lang === 'en' ? '0.06em' : 0 }}>
      {text}
    </p>
  )
}

const P = ({ show, style, f, children }: { show: boolean; style: CSSProperties; f: string; children: ReactNode }) => (show ? <div data-field={f} style={style}>{children}</div> : null)

function Cover({ x, p, symbol, head }: { x: Look; p: CoverPage; symbol: SymbolId; head: boolean }) {
  const c = x.d.colors
  const o = x.d.ornaments?.couple ? x.d.ornaments : undefined
  const ty = x.d.type ?? {}
  const name: CSSProperties = { fontFamily: x.f.names, color: c.names ?? c.heading, fontSize: `${ty.names ?? 1.95}em`, lineHeight: 1.2 }
  return (
    <>
      <P f="invocation" show={!head && !!p.invocation} style={{ fontSize: '0.92em', color: c.heading, fontWeight: 600 }}>
        {p.invocation}
      </P>
      <P f="shlok" show={!head && !!p.shlok} style={{ fontSize: '0.76em', color: c.muted, lineHeight: 1.35 }}>
        <Rich text={p.shlok} accent={c.accent} big={c.heading} />
      </P>
      {!head && x.d.cover?.emblem !== false && (
        <div style={{ width: '3.4em', alignSelf: 'center' }}>
          <Emblem symbol={symbol} color={c.title} accent={c.accent} size="100%" />
        </div>
      )}
      <P f="title" show={!head && !!p.title} style={{ fontFamily: x.f.title, color: c.title, fontSize: `${ty.title ?? 2.5}em`, lineHeight: 1.15 }}>
        {p.title}
      </P>
      <P f="hostLine" show={!!p.hostLine} style={{ fontSize: '0.92em', lineHeight: 1.4 }}>
        <Rich text={p.hostLine} accent={c.accent} big={c.heading} />
      </P>
      {o ? (
        // Names side by side around the artwork's couple icon, as on the printed card.
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.1em', width: '100%' }}>
          {(['bride', 'groom'] as const).map((who, i) => (
            <div key={who} style={{ flex: 1, minWidth: 0, order: i * 2, textAlign: i ? 'left' : 'right' }}>
              <P f={`${who}.name`} show={!!p[who].name} style={name}>
                {p[who].name}
              </P>
              <P f={`${who}.parents`} show={!!p[who].parents} style={{ fontSize: '0.8em', color: c.muted }}>
                {p[who].parents}
              </P>
            </div>
          ))}
          <img src={o.couple.src} alt="" style={{ order: 1, width: `${o.couple.w}em` }} />
        </div>
      ) : (
        <div>
          <P f="bride.name" show={!!p.bride.name} style={name}>
            {p.bride.name}
          </P>
          <P f="bride.parents" show={!!p.bride.parents} style={{ fontSize: '0.8em', color: c.muted }}>
            {p.bride.parents}
          </P>
          <P f="joiner" show={!!p.joiner} style={{ fontFamily: x.f.names, color: c.title, fontSize: '1.1em', margin: '0.15em 0' }}>
            {p.joiner}
          </P>
          <P f="groom.name" show={!!p.groom.name} style={name}>
            {p.groom.name}
          </P>
          <P f="groom.parents" show={!!p.groom.parents} style={{ fontSize: '0.8em', color: c.muted }}>
            {p.groom.parents}
          </P>
        </div>
      )}
      {!head && x.d.cover?.flourish !== false && (
        <div style={{ width: '9em', alignSelf: 'center' }}>
          <Flourish color={c.heading} width="100%" />
        </div>
      )}
      <div>
        <P f="date" show={!!p.date} style={ty.plainDate ? { fontSize: '1.05em' } : { fontFamily: x.f.heading, color: c.heading, fontSize: '1.05em', fontWeight: 700 }}>
          {p.date}
        </P>
        <P f="time" show={!!p.time} style={{ fontSize: '0.92em' }}>
          <Rich text={p.time} accent={c.accent} big={c.heading} />
        </P>
        <P f="venue" show={!!p.venue} style={{ fontSize: '1em', fontWeight: 700, marginTop: '0.3em' }}>
          {p.venue}
        </P>
        <P f="address" show={!!p.address} style={{ fontSize: '0.85em' }}>
          {p.address}
        </P>
      </div>
      {p.rsvp.trim() && (
        <div style={{ marginTop: ty.plainDate ? '1em' : 0 }}>
          {o ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35em' }}>
              <img src={o['swirl-l'].src} alt="" style={{ width: `${o['swirl-l'].w}em` }} />
              <Heading x={x} size={ty.rsvpHeading ?? 0.95} field="rsvpTitle">
                {p.rsvpTitle}
              </Heading>
              <img src={o['swirl-r'].src} alt="" style={{ width: `${o['swirl-r'].w}em` }} />
            </div>
          ) : (
            <Heading x={x} size={0.95} field="rsvpTitle">
              {p.rsvpTitle}
            </Heading>
          )}
          <div data-field="rsvp" style={{ fontSize: '0.85em', lineHeight: 1.4 }}>
            <Rich text={p.rsvp} accent={c.accent} big={c.heading} />
          </div>
        </div>
      )}
    </>
  )
}

// Name list as two centred tables whose words line up, the way kankotri family lists are typeset.
function Table({ lines, accent, big }: { lines: string[]; accent: string; big: string }) {
  // Long rows (five-word names) stay one table; shorter ones split into two side by side.
  const half = Math.max(...lines.map((l) => l.trim().split(/\s+/).length)) > 4 ? lines.length : Math.ceil(lines.length / 2)
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: '1.6em' }}>
      {[lines.slice(0, half), lines.slice(half)].map((col, k) => {
        const words = col.map((l) => l.trim().split(/\s+/))
        const n = Math.max(...words.map((w) => w.length))
        return (
          <div key={k} style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, auto)`, columnGap: '0.4em', textAlign: 'left' }}>
            {words.flatMap((w, i) => Array.from({ length: n }, (_, j) => <Rich key={`${i}.${j}`} text={w[j] ?? ''} accent={accent} big={big} at={k * half + i} />))}
          </div>
        )
      })}
    </div>
  )
}

type Sec = SectionsPage['sections'][number]
const lineCount = (b: string) => b.split('\n').length

// from: the index of p's first section in the whole page (the lead box shows section 0 apart from the rest).
function Sections({ x, p, head, cols, from = 0 }: { x: Look; p: SectionsPage; head: boolean; cols?: number; from?: number }) {
  const c = x.d.colors
  const ty = x.d.type ?? {}
  // A painted page that sets cols lays out every headed section in rows, however long.
  const short = (s: Sec) => !!s.heading && (!!cols || (lineCount(s.body) <= 6 && s.heading.length < 24))
  // Pair consecutive short sections side by side, as kankotris do; long ones take the full width.
  // In a run of 5, 9... the middle one stands alone, centred between the pairs.
  const rows: Sec[][] = []
  for (let i = 0; i < p.sections.length; ) {
    let n = 0
    while (i + n < p.sections.length && short(p.sections[i + n])) n++
    if (!n) {
      rows.push([p.sections[i++]])
      continue
    }
    const run = p.sections.slice(i, i + n)
    const mid = n % 4 === 1 && n >= 5 ? (n - 1) / 2 : -1
    for (let j = 0; j < n; ) {
      const take = j === mid ? 1 : Math.min(cols ?? 2, n - j)
      rows.push(run.slice(j, j + take))
      j += take
    }
    i += n
  }
  // Name lists flow into two columns; long sentences (an invitation letter) stay one wide column.
  // Not on a painted page laid out in columns, nor a block holding a cut-out (an event with its ribbon or pin).
  const list = (b: string) => !cols && !b.includes('[[') && lineCount(b) > 6 && Math.max(...b.split('\n').map((l) => l.length)) <= 40
  return (
    <>
      <P f="title" show={!head && !!p.title} style={{ fontFamily: x.f.title, color: c.title, fontSize: '2.3em', lineHeight: 1.15 }}>
        {p.title}
      </P>
      {!head && x.d.cover?.flourish !== false && (
        <div style={{ width: '9em', alignSelf: 'center' }}>
          <Flourish color={c.heading} width="100%" />
        </div>
      )}
      {rows.map((row, i) => (
        <div key={i} style={{ display: 'flex', gap: '1em', width: '100%' }}>
          {row.map((s, j) => (
            <div key={j} style={{ flex: 1, minWidth: 0 }}>
              <Heading x={x} size={ty.heading} field={`sections.${p.sections.indexOf(s) + from}.heading`}>
                {s.heading}
              </Heading>
              {/* columnCount only for real lists: a one-column multicol box with a fixed height pushes overflow into an invisible extra column on export. */}
              <div
                data-field={`sections.${p.sections.indexOf(s) + from}.body`}
                style={{
                  color: s.ink,
                  fontStyle: s.italic ? 'italic' : undefined,
                  fontFamily: s.face === 'title' ? x.f.title : undefined,
                  letterSpacing: s.face === 'title' ? ty.faceTracking : undefined,
                  fontSize: `${(ty.body ?? 0.88) * (s.size ?? 1)}em`,
                  lineHeight: s.leading ?? 1.5,
                  ...(s.spaced && ({ '--spaced': s.spaced } as CSSProperties)),
                  columnCount: list(s.body) && ty.lists !== 'left' ? 2 : undefined,
                  columnGap: '1.2em',
                  textAlign: list(s.body) && ty.lists === 'right' ? 'right' : undefined,
                }}
              >
                {list(s.body) && ty.lists === 'left' ? <Table lines={s.body.split('\n')} accent={c.accent} big={c.heading} /> : <Rich text={s.body} accent={c.accent} big={c.heading} />}
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

// A page whose artwork paints its own title (head) in the template's language, with a plain version of the art:
// typed: the family changed the words the painting shows (title, shlok, invocation), so the card shows their words
// on the plain art instead; sample: the template's own page, to put the painted words back. null on any other page.
const HEAD = { cover: ['invocation', 'shlok', 'title'], sections: ['title'] } as const
// The template's own sample pages, made once per template and language (they are only read).
const samples = new Map<string, Page[]>()
export function sampleOf(t: Template, lang: Lang) {
  const key = `${t.id}:${lang}`
  if (!samples.has(key)) samples.set(key, samplePages(t, lang))
  return samples.get(key)!
}
export function paintedHead(invite: Invite, page: Page) {
  const t = templateById(invite.templateId)
  const pages = DESIGNS[t.design].pages
  if (!pages || invite.lang !== t.lang) return null
  const i = Math.max(0, invite.pages.indexOf(page)) % pages.length
  const sample = sampleOf(t, t.lang)[i]
  if (pages[i].head !== true || !pages[i].plain || sample?.kind !== page.kind) return null
  const word = (p: Page, f: string) => (p as unknown as Record<string, string>)[f].trim()
  const typed = HEAD[page.kind].some((f) => word(page, f) !== word(sample, f))
  return { typed, sample, fields: HEAD[page.kind] }
}

// The page's artwork, or its own sample text, already carries its title (and on a cover the invocation and shlok),
// so the card leaves the typed ones out (Design.pages head). Not where the plain artwork takes over (paintedHead).
export function titleHidden(invite: Invite, page: Page) {
  const t = templateById(invite.templateId)
  const pages = DESIGNS[t.design].pages
  const own = pages?.[Math.max(0, invite.pages.indexOf(page)) % pages.length]
  if (!own?.head || (own.plain && !own.plain.head && (invite.lang !== t.lang || paintedHead(invite, page)?.typed))) return false
  // 'lang': the template's own pages type their title in the text, in its language and in every translation (tr).
  return own.head === 'lang' ? invite.lang === t.lang || !!t.tr?.[invite.lang] : true
}

// animate: the editor's live preview, where an animated page plays, and the video download (video.ts), which steps
// through it frame by frame. Image and PDF downloads stay still.
// credit: the editor's preview and downloads show the "shaaditemplate.com" line (Invite.credit); the
// gallery does not.
export function CardPage({ invite, page, animate, credit }: { invite: Invite; page: Page; animate?: boolean; credit?: boolean }) {
  const t = templateById(invite.templateId)
  const base0 = DESIGNS[t.design]
  const { w, h } = SIZES[invite.format]
  // Painted templates: each page has its own artwork and its own text band, scaled from story px.
  const own = base0.pages?.[Math.max(0, invite.pages.indexOf(page)) % base0.pages.length]
  // In another language a page with painted words uses its plain artwork, and its title is typed instead. So does a
  // page whose painted words the family typed over (paintedHead).
  const lang = own?.plain && (invite.lang !== t.lang || paintedHead(invite, page)?.typed) ? { ...own, head: false, ...own.plain } : own
  // Print with its own 5:7 artwork: shown whole, no crop of the 9:16 page.
  const art = lang?.print && invite.format === 'print' ? { ...lang, ...lang.print } : lang
  const d = art?.colors ? { ...base0, colors: { ...base0.colors, ...art.colors } } : base0
  const head = titleHidden(invite, page)
  const k = w / 540
  const crop = art?.print && invite.format === 'print' ? 0 : (960 * k - h) / 2
  const safe0 = art ? { top: art.top * k - crop, bottom: art.bottom * k - crop, x: d.safe.story.x * k } : d.safe[invite.format]
  // The QR code (last page only) gets the foot of the page to itself: the words end above it, so it never covers them.
  const qr = invite.qr && page === invite.pages.at(-1) ? invite.qr : ''
  const safe = qr ? { ...safe0, bottom: Math.max(safe0.bottom, QR_BOTTOM * h + QR_SIZE * w + h * 0.01) } : safe0
  const side = art?.x ? { left: (art.x[0] * w) / 100, right: (art.x[1] * w) / 100 } : { left: safe.x, right: safe.x }
  const photos = windowsOf(art, art ? base0.pages!.indexOf(own!) : -1).map((v) => {
    const fit = { ...PHOTO_FIT, ...invite.photos?.[v.key] }
    return { fit, src: fit.src ?? v.src, b: v.box.map((n) => n * k), fade: v.fade }
  })
  // Stickers (Design pages stickers): the sample's own cut-out, or the family's photo in a sticker frame, on top of the art.
  const stickers = (art?.stickers ?? []).map((v) => ({ v, fit: { ...PHOTO_FIT, ...invite.photos?.[v.key] } }))
  const x = look(d, invite.lang)
  const painted = useMemo(
    () => Object.fromEntries((t.pages ?? []).flatMap((p) => p.sections.flatMap((s) => [...`${s.heading}\n${s.body}`.matchAll(/\[\[([^\]|]+)\|([^\]]*)\]\]/g)].map((m) => [m[1], m[2]])))),
    [t],
  )
  const base = w / 30
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  // lead: the first section gets its own band (a title typed into a painted frame), fitted on its own.
  const leadBox = useRef<HTMLDivElement>(null)
  const leadInner = useRef<HTMLDivElement>(null)
  // In print, only the print art's own lead box applies: the story box is placed for the cropped 9:16 page.
  const leadDef = art !== lang ? lang?.print?.lead : art?.lead
  const lead = leadDef && page.kind !== 'cover' && page.sections.length > 1 ? leadDef : undefined
  // A video page's opening lines (Motion intro) come next: shown only while its video plays, never in the still.
  // Only while the page keeps its sample's blocks: once the family adds or deletes one, every block is a plain one,
  // so no words they meant to keep drop out of the still.
  const kept = page.kind !== 'cover' && t.pages?.[invite.pages.indexOf(page)]?.sections.length === page.sections.length
  const intro = kept ? (lang?.motion?.intro ?? []).slice(0, Math.max(0, page.sections.length - (lead ? 2 : 1))) : []
  // A page with fixed boxes (Design pages boxes) sets its next sections each in its own box, all showing at once; like intro, only while the page keeps its sample's blocks.
  const fixed = kept ? (art?.boxes ?? []).slice(0, Math.max(0, page.sections.length - (lead ? 1 : 0) - intro.length)) : []
  const skip = (lead ? 1 : 0) + intro.length + fixed.length
  const body = skip && page.kind !== 'cover' ? { ...page, sections: page.sections.slice(skip) } : page
  // Only the 9:16 page: the print shape uses its own artwork, which the base layer doesn't match.
  const motion = animate && art === lang ? art?.motion : undefined
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!motion || !el) return
    // Plays each time the page comes into view, like the video looping. The wrapper is watched: the page's own
    // opening circle would hide it from the observer and restart it.
    // Typing measures each line, so wait for the fonts and for the editor to scale the card up from zero size.
    let frame = 0
    const start = () => {
      if (frame === -1) return // unmounted, or a new page or language took over
      cancelAnimationFrame(frame)
      if (el.getBoundingClientRect().width) play(el, motion)
      else frame = requestAnimationFrame(start)
    }
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && document.fonts.ready.then(start), { threshold: 0.4 })
    seen.observe(el.parentElement ?? el)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
      frame = -1
      stop(el)
    }
    // Not on every keystroke: only a new page, language or shape replays it.
  }, [motion, page.id, invite.lang])
  // A family picks another city (a landmark scene of the city-lines design): the new scene draws itself.
  const cities = useRef<string[]>([])
  useEffect(() => {
    const el = root.current
    if (!motion || !el) return
    const all = [...el.querySelectorAll<SVGSVGElement>('svg[data-city]')]
    const now = all.map((v) => v.dataset.city ?? '')
    if (cities.current.length) all.forEach((v, i) => cities.current[i] !== now[i] && drawCity(v, 0, i))
    cities.current = now
  })

  // Shrink text until it fits the safe area, so long family lists never spill onto the artwork.
  // Designs with type.grow start larger, so sparse pages fill their band as a designer would.
  useLayoutEffect(() => {
    const fitOne = (b: HTMLDivElement | null, el: HTMLDivElement | null) => {
      if (!b || !el) return
      let k = SCALE[invite.scale] * (art?.size ?? d.type?.grow ?? 1)
      el.style.fontSize = `${base * k}px`
      // Also shrink when a line is wider than the band (a long name in another script, a row with an ornament). A fixed box
      // (beside a photo) shrinks further, as it cannot spill onto the artwork.
      while ((el.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1) && k > (b.hasAttribute('data-fixed') ? 0.2 : 0.5)) {
        k -= 0.03
        el.style.fontSize = `${base * k}px`
      }
    }
    const fit = () => {
      fitOne(box.current, inner.current)
      fitOne(leadBox.current, leadInner.current)
      root.current?.querySelectorAll<HTMLDivElement>('[data-intro]').forEach((b) => fitOne(b, b.firstElementChild as HTMLDivElement))
      root.current?.querySelectorAll<HTMLDivElement>('[data-fixed]').forEach((b) => fitOne(b, b.firstElementChild as HTMLDivElement))
    }
    fit()
    // Re-fit whenever a web font finishes loading (faces load lazily on first use), not on every keystroke.
    document.fonts?.addEventListener('loadingdone', fit)
    // Ornament images (painted cut-outs) load after the first fit and grow the text block, so fit again.
    const el = inner.current
    el?.addEventListener('load', fit, true)
    return () => {
      document.fonts?.removeEventListener('loadingdone', fit)
      el?.removeEventListener('load', fit, true)
    }
    // Only pages whose content or look changed re-fit; untouched pages keep their object identity.
  }, [page, base, invite.scale, invite.lang, invite.templateId, invite.format, own, !!qr, !!motion])

  return (
    <div ref={root} data-motion={motion ? JSON.stringify(motion) : undefined} className="relative overflow-hidden" style={{ width: w, height: h, background: d.sky, color: d.colors.text, fontFamily: x.f.body, letterSpacing: d.tracking, textShadow: d.press, '--names': x.f.names, '--script': d.type?.script ? `${d.type.script}em` : undefined, '--script-lh': d.type?.script ? 0.5 : undefined } as CSSProperties}>
      {/* Painted art is an <img>, not a CSS background: Safari's export drops a url() background's size and colour, so pages came out black. */}
      {motion && <img src={motion.base} alt="" className="absolute inset-0 size-full object-cover" />}
      {art && !photos.length && <img src={art.src} alt="" data-art={motion ? '' : undefined} className="absolute inset-0 size-full object-cover" />}
      {/* Hidden until it really plays (motion.ts), so a slow or refused video leaves the still page showing. */}
      {motion?.video && <video src={motion.video} muted playsInline preload="auto" className="absolute inset-0 size-full object-cover" style={{ opacity: 0 }} />}
      {photos.length > 0 && (
        <>
          {/* The photos sit under the artwork, which is see-through where the printed card had its photos. */}
          {photos.map((v, i) => (
            <div key={i} className="absolute overflow-hidden" style={{ left: v.b[0], top: v.b[1] - crop, width: v.b[2], height: v.b[3], maskImage: v.fade ? 'linear-gradient(#000 62%, transparent 100%)' : undefined }}>
              <img src={v.src} alt="" className="size-full object-cover" style={photoStyle(v.fit)} />
            </div>
          ))}
          <img src={art!.src} alt="" className="absolute inset-0 size-full object-cover" />
        </>
      )}
      {/* With their faces, the sample couple's hands, arms and necks in their own skin tones (not on a drawn couple: its washes are not skin to retone). */}
      {lang?.faces && !lang.faces.ink && lang.faces[art !== lang ? 'print' : 'still'].map((at, i) => invite.faces?.[i] && invite.tones?.[i] && <Skin key={i} at={at} k={k} crop={crop} tone={invite.tones[i]} />)}
      {/* The family's own faces on the sample couple (card/faces.ts): each a row of FACE boxes, one showing at a time, set
          over the sample's head and faded out at the box's edge (well below the chin, where the neck meets the body). Wrapped, so the video download keeps them with
          the words over the video (video.ts), and moved through the video by motion.ts. */}
      {lang?.faces &&
        invite.faces &&
        lang.faces[art !== lang ? 'print' : 'still'].map(([x, y, fw, tilt, box = 0], i) => {
          const src = invite.faces?.[i]
          if (!src) return null
          const s = (fw / FACE.cheek) * k
          return (
            <div key={i} data-face={i} className="absolute" style={{ left: x * k, top: y * k - crop, transformOrigin: '0 0' }}>
              <div className="absolute overflow-hidden" style={{ left: -FACE.eye[0] * s, top: -FACE.eye[1] * s, width: FACE.w * s, height: FACE.h * s, transform: `rotate(${tilt}deg)`, transformOrigin: `${FACE.eye[0] * s}px ${FACE.eye[1] * s}px`, maskImage: `linear-gradient(90deg, transparent, #000 ${FACE.fade.x[0]}%, #000 ${FACE.fade.x[1]}%, transparent), linear-gradient(transparent, #000 ${FACE.fade.y[0]}%, #000 ${FACE.fade.y[1]}%, transparent)`, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }}>
                <img src={src} alt="" className="absolute top-0 h-full max-w-none" style={{ left: `${-box * 100}%` }} />
              </div>
            </div>
          )
        })}
      {stickers.map(({ v, fit }, i) => {
        const ends = v.at?.[1] !== undefined
        if (ends && !motion) return null // a sticker that goes again is not in the still (as the clip's last frame has none)
        // The family's photo: a person cut out (a white edge round them, as the sample's stickers have), or a framed snapshot.
        const edge = 2 * k
        const frame = fit.src && !fit.cut ? { overflow: 'hidden', borderRadius: 6 * k, border: `${3 * k}px solid #fff`, boxShadow: `0 0 0 ${1.2 * k}px #c4688a, 0 ${2 * k}px ${6 * k}px rgba(0,0,0,0.2)` } : undefined
        const outline = `drop-shadow(${edge}px 0 0 #fff) drop-shadow(-${edge}px 0 0 #fff) drop-shadow(0 ${edge}px 0 #fff) drop-shadow(0 -${edge}px 0 #fff) drop-shadow(0 ${k}px ${3 * k}px rgba(0,0,0,0.3))`
        return (
          <div key={`st${i}`} data-sticker={i} data-at={v.at?.join(',')} className="absolute" style={{ left: v.box[0] * k, top: v.box[1] * k - crop, width: v.box[2] * k, height: v.box[3] * k, visibility: ends ? 'hidden' : undefined, boxSizing: 'border-box', ...frame }}>
            <img src={fit.src ?? v.src} alt="" className="size-full" style={fit.cut ? { objectFit: 'contain', objectPosition: '50% 100%', ...(fit.edge ? { transform: `scale(${fit.zoom})`, transformOrigin: '50% 100%' } : { filter: outline }) } : fit.src ? { objectFit: 'cover', ...photoStyle(fit) } : undefined} />
          </div>
        )
      })}
      {!art && (
        <>
          {d.Overlay && <d.Overlay h={(h * 540) / w} />}
          <div className="absolute inset-x-0 top-0">
            <d.Top />
          </div>
          <div className="absolute inset-x-0 bottom-0" style={{ height: invite.format === 'story' ? (w * 340) / 540 : w * 0.46 }}>
            <d.Bottom />
          </div>
        </>
      )}
      {lead && page.kind !== 'cover' && (
        <div ref={leadBox} data-lead className="absolute overflow-hidden" style={{ top: lead.box[1] * k - crop, height: lead.box[3] * k, left: lead.box[0] * k, width: lead.box[2] * k }}>
          <div ref={leadInner} style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', lineHeight: 1.3, fontSize: base }}>
            <Art.Provider value={{ orn: d.ornaments ?? {}, lang: invite.lang, chip: d.chip, painted }}>
              <Sections x={x} p={{ ...page, sections: page.sections.slice(0, 1) }} head />
            </Art.Provider>
          </div>
        </div>
      )}
      {motion &&
        intro.map((c, i) => (
          <div key={i} data-intro={i} className="absolute overflow-hidden" style={{ top: c.box[1] * k - crop, height: c.box[3] * k, left: c.box[0] * k, width: c.box[2] * k, visibility: 'hidden', transform: c.turn ? `rotate(${c.turn}deg)` : undefined }}>
            <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', lineHeight: 1.3, fontSize: base }}>
              <Art.Provider value={{ orn: d.ornaments ?? {}, lang: invite.lang, chip: d.chip, painted }}>
                <Sections x={x} p={{ ...page, sections: (page as SectionsPage).sections.slice((lead ? 1 : 0) + i, (lead ? 1 : 0) + i + 1) } as SectionsPage} head from={(lead ? 1 : 0) + i} />
              </Art.Provider>
            </div>
          </div>
        ))}
      {fixed.map((c, i) => (
        <div key={`f${i}`} data-fixed className="absolute overflow-hidden" style={{ top: c[1] * k - crop, height: c[3] * k, left: c[0] * k, width: c[2] * k }}>
          <div data-text style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', lineHeight: 1.3, fontSize: base }}>
            <Art.Provider value={{ orn: d.ornaments ?? {}, lang: invite.lang, chip: d.chip, painted }}>
              <Sections x={x} p={{ ...page, sections: (page as SectionsPage).sections.slice((lead ? 1 : 0) + intro.length + i, (lead ? 1 : 0) + intro.length + i + 1) } as SectionsPage} head from={(lead ? 1 : 0) + intro.length + i} />
            </Art.Provider>
          </div>
        </div>
      ))}
      <div ref={box} className="absolute overflow-hidden" style={{ top: safe.top, bottom: safe.bottom, ...side }}>
        <div
          ref={inner}
          data-text
          style={{
            minHeight: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: art?.spread ? 'space-evenly' : 'center',
            alignItems: 'center',
            textAlign: 'center',
            gap: `${art?.gap ?? 0.55}em`,
            lineHeight: 1.3,
            fontSize: base,
          }}
        >
          <Art.Provider value={{ orn: d.ornaments ?? {}, lang: invite.lang, chip: d.chip, painted }}>{page.kind === 'cover' ? <Cover x={x} p={page} symbol={t.symbol} head={head} /> : <Sections x={x} p={body as SectionsPage} head={head} cols={art?.cols} from={skip} />}</Art.Provider>
        </div>
      </div>
      {qr && <Qr url={qr} w={w} h={h} />}
      {credit && (
        <div data-credit aria-hidden className="pointer-events-none absolute inset-x-0 flex justify-center" style={{ bottom: h * 0.012 }}>
          {/* A soft dark pill reads on light and painted art alike, like the gallery previews' mark. */}
          <span style={{ fontFamily: '"Jost", system-ui, sans-serif', fontSize: w * 0.022, lineHeight: 1.4, letterSpacing: '0.04em', color: 'rgba(255,255,255,0.92)', background: 'rgba(0,0,0,0.3)', padding: '0.1em 0.9em', borderRadius: 999, textShadow: 'none' }}>
            shaaditemplate.com
          </span>
        </div>
      )}
    </div>
  )
}

// The couple's website or function link as a QR code (Invite.qr): a small white tile in the last page's lower right
// corner, over the border art; the words end above it (CardPage) and the credit sits beside it. It has no words, so every language has it in the
// same place. Drawn as one SVG path, which downloads capture like the rest of the page.
const QR_SIZE = 0.15 // of the page's width
const QR_BOTTOM = 0.025 // of its height
function Qr({ url, w, h }: { url: string; w: number; h: number }) {
  const code = useMemo(() => qrPath(/^https?:\/\//i.test(url) ? url : `https://${url}`), [url])
  const size = w * QR_SIZE
  return (
    <svg aria-hidden viewBox={`-2 -2 ${code.n + 4} ${code.n + 4}`} width={size} height={size} shapeRendering="crispEdges" className="absolute" style={{ right: w * 0.035, bottom: h * QR_BOTTOM, background: '#fff', borderRadius: size * 0.06, boxShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>
      <path d={code.d} fill="#000" />
    </svg>
  )
}

// The sample's skin below a face at `at` (hands, arms, neck) in the family member's own tone (skin.ts): a layer over
// the artwork, drawn from the video's own frame while that plays, so it moves as the couple do. The video download
// tones its frames itself (video.ts), from the box and tone kept in data-skin (in story px).
function Skin({ at, k, crop, tone }: { at: FacePos; k: number; crop: number; tone: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [x, y, w, h] = bodyBox(at[0], at[1], at[2])
  useEffect(() => {
    const c = ref.current!
    const page = c.parentElement!
    const g = c.getContext('2d', { willReadFrequently: true })!
    let [frame, last] = [0, '']
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const video = page.querySelector<HTMLVideoElement>(':scope > video')
      const art = [...page.querySelectorAll<HTMLImageElement>(':scope > img')].at(-1)
      const playing = video && video.readyState >= 2 && getComputedStyle(video).opacity !== '0'
      const [src, across, now] = playing ? [video, video.videoWidth, `${video.currentTime}`] : [art, art?.naturalWidth ?? 0, art?.currentSrc ?? '']
      if (!src || !across || now === last) return
      last = now
      const s = across / 540
      c.width = Math.round(w * s)
      c.height = Math.round(h * s)
      g.drawImage(src, x * s, y * s, w * s, h * s, 0, 0, c.width, c.height)
      g.putImageData(retone(g.getImageData(0, 0, c.width, c.height), tone, true), 0, 0)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [x, y, w, h, tone])
  return <canvas ref={ref} data-skin={JSON.stringify([x, y, w, h, ...tone])} className="absolute" style={{ left: x * k, top: y * k - crop, width: w * k, height: h * k }} />
}
