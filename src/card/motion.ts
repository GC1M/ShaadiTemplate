// Animated cards (built from licensed video invitations) play in the editor's live preview and in the video download
// (video.ts); image and PDF downloads and gallery thumbnails stay still. Each line of text types in letter by letter, one after another, while the page's final
// artwork fades or grows in over its base layer, as the source video does. It replays whenever the page scrolls back
// into view (a video page only once its video has ended), and not at all for visitors who ask for reduced motion.

import type { FacePos, Faces } from './designs'

export type Motion = {
  base?: string // the page before its animated parts appear (the couple, the plants)
  art?: 'fade' | 'grow'
  iris?: boolean // the page opens out of a circle
  rows?: number[] // a lettered cut-out's line breaks in % of its height, so it types line by line too
  // A page copied whole from a video plays that video, with its words taken out, under the typed words. It plays once
  // and stops on its last frame, which is the page's artwork. start: seconds in when the first line starts typing;
  // lead: seconds in when the lead box (a monogram in its frame) appears.
  // start may also list a time for each block of words in turn.
  video?: string
  music?: string // the design's own soundtrack (AAC .m4a), the video download's default music
  faces?: Faces['video'] & Pick<Faces, 'still'> // where the family's own faces go through the video (Card.tsx draws them, designs.tsx Faces)
  start?: number | number[]
  pace?: number[] // ms per letter for each block in turn, where the video letters it slower than usual
  lead?: number
  // Words the video shows only for a while (an opening line, a monogram that fades away): the page's first sections
  // after the lead, one per entry, each typed into its own box [x, y, w, h] in story px at at[0] s and gone by at[1] s.
  // Stills and downloads leave them out, as the video's last frame does. turn: the box is rotated (degrees) and fades
  // in instead of typing; wipe: it goes by wiping away from the top down instead of fading.
  intro?: { box: [number, number, number, number]; at: [number, number]; turn?: number; wipe?: boolean }[]
}

const MS_PER_CHAR = 55

// Clip a box down to its first `x`% of row `r` and every row above it (rows: breaks in % of height).
const upTo = (rows: number[], r: number, x: number) => {
  const [a, b] = [rows[r], rows[r + 1]]
  return `polygon(0 0, 100% 0, 100% ${a}%, ${x}% ${a}%, ${x}% ${b}%, 0 ${b}%)`
}

function typeLine(el: HTMLElement, at: number, rows?: number[], pace = MS_PER_CHAR) {
  const img = el.querySelector('img')
  if (img && rows) {
    const frames = rows.slice(0, -1).flatMap((_, r) => [upTo(rows, r, 0), upTo(rows, r, 100)])
    const ms = (rows.length - 1) * 14 * MS_PER_CHAR
    img.animate(frames.map((clipPath) => ({ clipPath })), { duration: ms, delay: at, easing: 'steps(40)', fill: 'backwards' })
    return at + ms
  }
  const text = el.textContent?.trim() ?? ''
  if (!text) return at
  // The words sit centred in a full-width line: type across their own extent, not the line's.
  const box = el.getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(el)
  const ink = range.getBoundingClientRect()
  if (!box.width || !ink.width) return at
  const left = Math.max(0, ((ink.left - box.left) / box.width) * 100)
  const right = Math.max(0, ((box.right - ink.right) / box.width) * 100)
  const ms = Math.max(300, text.length * pace)
  // Wholly hidden before it starts: a script letter's swash can reach left of the measured words.
  el.animate([{ clipPath: 'inset(-30% 100% -30% 0)' }, { clipPath: `inset(-30% ${100 - left}% -30% 0)`, offset: 0.001 }, { clipPath: `inset(-30% ${right}% -30% 0)` }], {
    duration: ms,
    delay: at,
    easing: `steps(${text.length})`,
    fill: 'backwards',
  })
  return at + ms + 120
}

export function play(root: HTMLElement, m: Motion) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (m.video) playVideo(root, m)
  else build(root, m).forEach((a) => a.play())
}

// Sets up every animation of the page, paused at its start, and returns them. The video download (video.ts) steps
// them through frame by frame; play() runs them.
export function build(root: HTMLElement, m: Motion) {
  root.getAnimations({ subtree: true }).forEach((a) => a.cancel())
  if (m.video) buildVideo(root, m)
  else buildPlain(root, m)
  const all = root.getAnimations({ subtree: true })
  all.forEach((a) => a.pause())
  return all
}

function buildPlain(root: HTMLElement, m: Motion) {
  let at = 0
  if (m.iris) {
    root.animate([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }], { duration: 900, easing: 'ease-in', fill: 'backwards' })
    at = 700
  }
  const art = root.querySelector<HTMLElement>('[data-art]')
  if (art && m.art === 'fade') art.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 1400, delay: at + 300, easing: 'ease-out', fill: 'backwards' })
  // Plants grow up from the bottom edge behind a soft front.
  if (art && m.art === 'grow') {
    // A mask twice the page's height, black below a soft front, slid up so the black rises from the bottom edge.
    const mask = { maskImage: 'linear-gradient(to top, #000 44%, transparent 56%)', maskSize: '100% 200%', maskRepeat: 'no-repeat' }
    Object.assign(art.style, mask, { webkitMaskImage: mask.maskImage, webkitMaskSize: mask.maskSize, webkitMaskRepeat: 'no-repeat' })
    const grow = art.animate([{ maskPosition: '0 0%', webkitMaskPosition: '0 0%' }, { maskPosition: '0 100%', webkitMaskPosition: '0 100%' }], { duration: 3200, delay: at + 500, easing: 'ease-out', fill: 'both' })
    grow.onfinish = () => grow.cancel()
    grow.oncancel = () => {
      for (const k of ['mask-image', 'mask-size', 'mask-repeat', '-webkit-mask-image', '-webkit-mask-size', '-webkit-mask-repeat']) art.style.removeProperty(k)
    }
  }
  drawCities(root, at)
  // Every line of every section, in reading order.
  if (m.start !== undefined || m.pace) return typeBlocks(root, m)
  const lines = root.querySelectorAll<HTMLElement>('[data-text] span[style*="display: block"]')
  for (const l of lines) at = typeLine(l, at, m.rows)
}

// Line-art cities (the city-lines design): each landmark's colour wash grows and the landmark slides in from its own corner
// (the first from the lower left, the second from the lower right), its strokes draw one after another and its colours
// fill in; then the dashed line lays down dash by dash while the heart rides it up to the top, where it pulses.
// One landmark scene, starting t0 ms from now; k picks the corner it slides in from. Also run alone (Card.tsx) when a
// family picks another city, so the new scene draws itself instead of popping in.
export function drawCity(svg: SVGSVGElement, t0: number, k = 0) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const ease = { fill: 'backwards' as const, easing: 'ease-in-out' }
  svg.animate([{ transform: `translate(${k % 2 ? 22 : -22}px, 22px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 1000, delay: t0, ...ease, easing: 'ease-out' })
  svg.querySelectorAll<SVGElement>(':scope > ellipse').forEach((e, i) => {
    e.style.transformBox = 'fill-box'
    e.style.transformOrigin = 'center'
    e.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: t0 + i * 150, ...ease })
  })
  const lines = [...svg.querySelectorAll<SVGGeometryElement>('g path')].filter((p) => p.getTotalLength() > 1)
  lines.forEach((p, i) => {
    const len = p.getTotalLength()
    p.animate([{ strokeDasharray: `${len}`, strokeDashoffset: len }, { strokeDasharray: `${len}`, strokeDashoffset: 0 }], { duration: 700, delay: t0 + 200 + (i * 1800) / lines.length, ...ease })
  })
  const fills = svg.querySelectorAll<SVGElement>(':scope > path[fill]')
  fills.forEach((f, i) => f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: t0 + 1200 + (i * 1000) / fills.length, ...ease }))
}

function drawCities(root: HTMLElement, at: number) {
  const ease = { fill: 'backwards' as const, easing: 'ease-in-out' }
  root.querySelectorAll<SVGSVGElement>('svg[data-city]').forEach((svg, k) => drawCity(svg, at + 2000 + k * 900, k))
  root.querySelectorAll<SVGSVGElement>('svg[data-arc]').forEach((svg) => {
    const t0 = at + 4300
    svg.querySelectorAll<SVGElement>('.d').forEach((d, i, all) => d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, delay: t0 + (i * 1500) / all.length, ...ease }))
    const heart = svg.querySelector<SVGElement>('.h')
    const track = svg.querySelector<SVGGeometryElement>('.t')
    if (!heart || !track) return
    heart.style.transformBox = 'fill-box'
    heart.style.transformOrigin = 'center'
    const len = track.getTotalLength()
    const top = track.getPointAtLength(len / 2)
    const at50 = (i: number) => {
      const p = track.getPointAtLength((len / 2) * (i / 12))
      return `translate(${p.x - top.x}px, ${p.y - top.y}px)`
    }
    const flight = Array.from({ length: 13 }, (_, i) => ({ offset: (i / 12) * 0.55, transform: `${at50(i)} scale(${0.7 + 0.3 * (i / 12)})`, opacity: i ? 1 : 0 }))
    heart.animate([...flight, { offset: 0.7, transform: 'scale(1.4)' }, { offset: 0.85, transform: 'scale(0.95)' }, { offset: 1, transform: 'none' }], { duration: 2000, delay: t0, fill: 'backwards', easing: 'linear' })
  })
}

// A page copied whole from a video. Every animation starts with the video's first real frame, so the words keep time
// with it however slowly it loads. Until then, and if the browser refuses to play it, the still page shows whole, with
// the family's own faces (hiding them early showed the sample couple's faces in the still art instead).
const runs = new WeakMap<HTMLElement, number>() // the latest playVideo per page, so an older one stops syncing
const live = new WeakMap<HTMLElement, number>() // the run still going on each page, until stop()

// The page stops animating (it changed shape or language, its video was refused, or it left the screen): the still
// page shows whole at once, and its video stops, so the faces never sit still over a couple still moving.
export function stop(root: HTMLElement) {
  runs.set(root, (runs.get(root) ?? 0) + 1)
  root.getAnimations({ subtree: true }).forEach((a) => a.cancel())
  const v = root.querySelector('video')
  if (v) {
    v.pause()
    v.style.opacity = '0'
  }
}
function buildVideo(root: HTMLElement, m: Motion) {
  const lead = root.querySelector<HTMLElement>('[data-lead]')
  lead?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: ms(m.lead), fill: 'backwards' })
  for (const el of root.querySelectorAll<HTMLElement>('[data-intro]')) {
    const c = m.intro?.[Number(el.dataset.intro)]
    if (!c) continue
    const [a, b] = c.at.map(ms)
    let shown = a
    if (c.turn) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: a, fill: 'backwards' })
    for (const l of c.turn ? [] : el.querySelectorAll<HTMLElement>('span[style*="display: block"]')) {
      // A painted monogram draws in from the left over most of its time; typed words type.
      const img = l.textContent?.trim() ? null : l.querySelector('img')
      if (!img) shown = typeLine(l, shown)
      else img.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: Math.min(2000, (b - a) * 0.8), delay: a, easing: 'ease-in-out', fill: 'backwards' })
    }
    // The box is hidden by its own style and shown only for its stretch of the video.
    el.animate([{ visibility: 'visible' }, { visibility: 'visible' }], { duration: b - a, delay: a })
    // A wipe runs down the screen: on a box turned a quarter, that is from its left or right edge.
    const from = c.turn === 90 ? 'inset(0 0 0 100%)' : c.turn === -90 ? 'inset(0 100% 0 0)' : 'inset(100% 0 0 0)'
    const go = c.wipe ? Math.max(400, b - shown - 300) : 500
    el.animate(c.wipe ? [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: from }] : [{ opacity: 1 }, { opacity: 0 }], { duration: go, delay: b - go })
  }
  // Stickers (Card.tsx [data-sticker], data-at "start,end" in seconds) pop in at their start; one with an end is hidden by its
  // own style, shown only for its stretch and faded out at its end.
  for (const el of root.querySelectorAll<HTMLElement>('[data-sticker]')) {
    const [a, b] = (el.dataset.at ?? '').split(',').map((n) => (n === '' ? NaN : ms(+n)))
    if (!Number.isFinite(a)) continue
    el.animate([{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 350, delay: a, easing: 'ease-out', fill: 'backwards' })
    if (!Number.isFinite(b)) continue
    el.animate([{ visibility: 'visible' }, { visibility: 'visible' }], { duration: b - a, delay: a })
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: b - 300 })
  }
  // The family's own faces follow the sample's through the video, in place and in expression (which box of their row
  // shows), relative to the still, and fade in with the couple. Stepwise, as the source video's own poses switch.
  const k = root.offsetWidth / 540
  for (const el of root.querySelectorAll<HTMLElement>('[data-face]')) {
    const f = m.faces
    if (!f) break
    const i = Number(el.dataset.face)
    const [x, y, w, a] = f.still[i]
    const frames = f.track.at(-1)![0]
    const at = f.track.map((t) => ({ offset: t[0] / frames, easing: 'step-end', pos: t[i + 1] as FacePos }))
    const timing = { duration: (frames * 1000) / f.fps }
    el.animate(at.map(({ pos: p, ...t }) => ({ ...t, transform: `translate(${(p[0] - x) * k}px, ${(p[1] - y) * k}px) rotate(${p[3] - a}deg) scale(${p[2] / w})` })), timing)
    el.querySelector('img')!.animate(at.map(({ pos: p, ...t }) => ({ ...t, left: `${-(p[4] ?? 0) * 100}%` })), timing)
    el.animate([{ opacity: 0 }, { opacity: 1 }], { delay: f.fade[0], duration: f.fade[1], easing: 'ease-out', fill: 'backwards' })
  }
  typeBlocks(root, m)
}

const ms = (s = 0) => s * 1000

// Types each text block at its own start time and pace (Motion start, pace), as in the source video.
function typeBlocks(root: HTMLElement, m: Motion) {
  const starts = Array.isArray(m.start) ? m.start : [m.start ?? 0]
  let at = 0
  root.querySelectorAll<HTMLElement>('[data-text] [data-field$=".body"]').forEach((block, k) => {
    // A block with its own time starts then, as in the video (overlapping the block above if need be); one without
    // follows the block above.
    at = starts[k] !== undefined ? ms(starts[k]) : at
    for (const l of block.querySelectorAll<HTMLElement>('span[style*="display: block"]')) at = typeLine(l, at, undefined, m.pace?.[k])
  })
}

function playVideo(root: HTMLElement, m: Motion) {
  const v = root.querySelector('video')
  if (!v) return stop(root)
  // Scrolled back into view before it ended (a phone pauses it off screen): carry on, never restart it mid-way, or
  // the faces would drop out and fade in again on every scroll.
  // A refusal only counts while its run is the latest, and never an AbortError: that is a pause (ours below, or a
  // phone's off screen), not a refusal, and treating it as one would restart the video on the next scroll.
  const now = runs.get(root)
  const refused = (run?: number) => (e: unknown) => (e as Error)?.name !== 'AbortError' && runs.get(root) === run && stop(root)
  if (live.has(root) && live.get(root) === now && !v.ended) return void v.play().catch(refused(now))
  const run = (now ?? 0) + 1
  runs.set(root, run)
  live.set(root, run)
  root.getAnimations({ subtree: true }).forEach((a) => a.cancel())
  v.style.opacity = '0'
  // Paused first, so a restart of a video still playing (a new language mid-way) fires 'playing' again.
  v.pause()
  v.currentTime = 0
  v.onplaying = () => {
    v.onplaying = null
    if (runs.get(root) !== run) return
    const all = build(root, m)
    v.style.opacity = '1'
    // The words follow the video's own clock every frame, so they stay on cue when it stalls to load on a slow phone;
    // once it ends, anything still typing finishes on its own.
    const sync = () => {
      if (runs.get(root) !== run || !v.isConnected) return
      // (play() on an animation already past its end would rewind it, so only the unfinished ones.)
      if (v.ended) return all.forEach((a) => Number(a.currentTime) < Number(a.effect?.getComputedTiming().endTime) && a.play())
      all.forEach((a) => (a.currentTime = v.currentTime * 1000))
      requestAnimationFrame(sync)
    }
    sync()
  }
  v.play().catch(refused(run))
}

