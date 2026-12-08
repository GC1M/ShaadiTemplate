import { toCanvas } from 'html-to-image'
import { ALL_FORMATS, BufferTarget, CanvasSink, CanvasSource, EncodedAudioPacketSource, EncodedPacketSink, Input, Mp4OutputFormat, Output, QUALITY_HIGH, UrlSource, getFirstEncodableVideoCodec } from 'mediabunny'
import { FACE } from './card/designs'
import { build, type Motion } from './card/motion'
import { retone } from './card/skin'
import { fonts, lenient, timed } from './pdf'

// The video download of an animated card: every page in turn as an MP4, each animated page playing as it does in the
// editor's preview, then holding its finished frame; a still page just holds. Made in the browser frame by frame
// (WebCodecs), so it needs Chrome, Edge, Safari 16.4+ or a recent Firefox. A PDF cannot animate in any common viewer,
// so print stays still.

const FPS = 30
const HOLD = 3 // seconds each page's finished frame stays on screen
const W = 720 // story pages (540 x 960) come out 720 x 1280, the size of the source videos
const H = 1280
const ENDING = 1 // seconds of the "Made on shaaditemplate.com" ending a family chose for a lower price (see price.ts CREDIT_OFF)
const NOTICE = 'Card design copyright ShaadiTemplate (shaaditemplate.com). Made free at https://shaaditemplate.com'

export const canMakeVideo = () => typeof VideoEncoder !== 'undefined'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
// A phone takes the video decoder back from a page that is not on screen (iPhone Safari: "Decoder failure"), so each
// frame waits while the family is in another app, and the decoder is started again if it fails anyway. (The encoder is
// not: it carries the video so far, so a failure there still ends the download.)
const shown = async () => {
  while (document.hidden) await new Promise((r) => document.addEventListener('visibilitychange', r, { once: true }))
}

const matrix = (t: string) => new DOMMatrix(t === 'none' ? undefined : t)
// One of the family's faces (Card.tsx [data-face]) drawn straight onto the frame, at its pose this frame: the box of their
// row its picture shows, rotated about the eyes and faded at the edges, as the page lays it out. (Captured with the
// words instead, each of its poses, some seventy in Shehar Sketch, was a whole new capture of the page.)
function drawFace(ctx: CanvasRenderingContext2D, face: HTMLCanvasElement, el: HTMLElement, k: number) {
  const box = el.firstElementChild as HTMLElement
  const img = box.firstElementChild as HTMLImageElement
  const [o, b] = [getComputedStyle(el), getComputedStyle(box)]
  if (!img.naturalWidth || o.visibility === 'hidden' || !Number(o.opacity)) return
  const [w, h] = [parseFloat(b.width), parseFloat(b.height)]
  const [bx, by] = b.transformOrigin.split(' ').map(parseFloat)
  const m = new DOMMatrix()
    .scale(k)
    .translate(parseFloat(o.left), parseFloat(o.top))
    .multiply(matrix(o.transform)) // turned about its top left corner
    .translate(parseFloat(b.left) + bx, parseFloat(b.top) + by)
    .multiply(matrix(b.transform))
    .translate(-bx, -by)
  // Drawn once, at its place and size in the frame, as the page draws it (in a box drawn at its own size first, and
  // then turned and scaled into place, it came out blurred), on a frame of its own where the fade can cut it.
  const g = face.getContext('2d')!
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, face.width, face.height)
  g.save()
  g.setTransform(m)
  g.beginPath()
  g.rect(0, 0, w, h)
  g.clip()
  g.imageSmoothingQuality = 'high' // a face shown a third of its picture's size, scaled down as smoothly as the page does
  g.drawImage(img, parseFloat(getComputedStyle(img).left), 0, (img.naturalWidth * h) / img.naturalHeight, h)
  g.globalCompositeOperation = 'destination-in'
  for (const [[from, to], x1, y1] of [[FACE.fade.x, w, 0], [FACE.fade.y, 0, h]] as const) {
    const fade = g.createLinearGradient(0, 0, x1, y1)
    fade.addColorStop(0, 'transparent')
    fade.addColorStop(from / 100, '#000')
    fade.addColorStop(to / 100, '#000')
    fade.addColorStop(1, 'transparent')
    g.fillStyle = fade
    g.fillRect(0, 0, w, h)
  }
  g.restore()
  ctx.globalAlpha = Number(o.opacity)
  ctx.drawImage(face, 0, 0)
  ctx.globalAlpha = 1
}

// Each direct child of `container` wraps one story-shaped card page rendered with `animate` (its motion in data-motion).
// music: an .m4a (AAC) whose sound is copied into the video as it is, cut at the video's end.
// progress(done, total): frames made so far.
// A phone also takes the encoder back from a page in another app ("The object is in an invalid state"). The encoder
// holds the video so far, so the whole video is made once more, from the start, when the page is back on screen.
export async function buildMp4(...args: Parameters<typeof makeMp4> extends [unknown, ...infer A] ? A : never) {
  // Each try lets go of its files, decoders and encoder when it ends, so a failed one does not hold the phone's few.
  const attempt = async () => {
    const undo: (() => unknown)[] = []
    try {
      return await makeMp4(undo, ...args)
    } finally {
      undo.forEach((f) => f())
    }
  }
  try {
    return await attempt()
  } catch (e) {
    // (Safari also answers "Encoder creation failed" (NotSupportedError) while a page in another app holds its encoder, and a
    // capture that came back empty twice is a browser moment too: one more try from the start gets past both.)
    if (!(e instanceof DOMException && /InvalidState|Encoding|NotSupported/.test(e.name)) && !(e instanceof Error && e.message === 'empty capture')) throw e
    await shown()
    return attempt()
  }
}

// undo: what to let go of when this try ends, done or failed.
async function makeMp4(undo: (() => unknown)[], container: HTMLElement, baseName: string, music?: string, progress?: (done: number, total: number) => void, ending = false) {
  // A file that will not load (the phone lost its signal) fails after about 8 seconds of tries instead of waiting forever.
  const open = (url: string) => {
    const input = new Input({ source: new UrlSource(url, { getRetryDelay: (n) => (n > 5 ? null : Math.min(2 ** (n - 2), 8)) }), formats: ALL_FORMATS })
    undo.push(() => input.dispose())
    return input
  }
  const codec = await getFirstEncodableVideoCodec(['avc'], { width: W, height: H })
  if (!codec) throw new Error('no H.264 video encoder in this browser')
  await document.fonts.ready
  const fontEmbedCSS = await fonts(container)
  const pages = Array.from(container.children, (c) => c.firstElementChild as HTMLElement)

  // Set every page up first, so the total length (for progress) is known.
  const plans = await Promise.all(
    pages.map(async (page) => {
      const motion: Motion | undefined = page.dataset.motion ? JSON.parse(page.dataset.motion) : undefined
      const anims = motion ? build(page, motion) : []
      const end = Math.max(0, ...anims.map((a) => Number(a.effect?.getComputedTiming().endTime) || 0)) / 1000
      const track = motion?.video ? await open(motion.video).getPrimaryVideoTrack() : null
      const length = Math.max(end, track ? await track.computeDuration() : 0) + HOLD
      return { page, anims, track, frames: Math.round(length * FPS) }
    }),
  )
  const total = plans.reduce((n, p) => n + p.frames, 0) + (ending ? ENDING * FPS : 0)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const face = document.createElement('canvas') // where each of the family's faces is drawn and faded (drawFace)
  face.width = W
  face.height = H
  undo.push(() => (face.width = 0))
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const source = new CanvasSource(canvas, { codec, bitrate: QUALITY_HIGH })
  output.addVideoTrack(source, { frameRate: FPS })
  output.setMetadataTags({ title: baseName, comment: NOTICE })
  undo.push(() => output.state !== 'finalized' && output.cancel())
  const sound = music ? await open(music).getPrimaryAudioTrack() : null
  const audio = sound?.codec ? new EncodedAudioPacketSource(sound.codec) : null
  if (audio) output.addAudioTrack(audio)
  await output.start()
  // Fed alongside the frames, so the file's sound and pictures stay interleaved.
  const fed = (async () => {
    if (!audio || !sound) return
    const decoderConfig = (await sound.getDecoderConfig())!
    let first = true
    for await (const p of new EncodedPacketSink(sound).packets()) {
      if (p.timestamp >= total / FPS) break
      await audio.add(p, first ? { decoderConfig } : undefined)
      first = false
    }
    audio.close()
  })()
  fed.catch(() => {}) // a failure here is thrown by the `await fed` below; a frame failure first leaves it unawaited

  let done = 0
  for (const { page, anims, track, frames } of plans) {
    // On a video page the video is drawn straight from its file, and only the words over it are captured from the page
    // (transparent, without the page's own artwork and video underneath, or the family's faces, drawn on their own).
    const faces = track ? Array.from(page.querySelectorAll<HTMLElement>(':scope > [data-face]')) : []
    await Promise.all(faces.map((f) => f.querySelector('img')!.decode().catch(() => {})))
    // (A capture that fails or comes back empty, as Chrome's does now and then on an image it cannot draw, is made
    // once more after a moment.)
    const capture = async () => {
      const c = await timed(toCanvas(page, {
        pixelRatio: W / page.offsetWidth,
        fontEmbedCSS,
        ...lenient,
        ...(track && { filter: (n: HTMLElement) => !(n.parentElement === page && (/^(IMG|VIDEO|CANVAS)$/.test(n.tagName) || n.dataset?.face !== undefined)), style: { background: 'transparent' } }),
      }))
      if (!c.width || !c.height) throw new Error('empty capture')
      return c
    }
    const shot = () => capture().catch(() => wait(500).then(shown).then(capture))
    await shot().catch(() => {}) // Safari draws a page's first capture before its fonts and artwork are decoded (see pdf.ts)
    // The video's frames, read again from where it stopped when the decoder fails (twice at most).
    type Frames = AsyncGenerator<{ canvas: HTMLCanvasElement | OffscreenCanvas } | null>
    let video: Frames | null = null
    let fails = 0
    const frameAt = async (i: number) => {
      if (!track) return null
      for (;;) {
        try {
          video ??= new CanvasSink(track, { width: W, height: H, fit: 'cover', poolSize: 2 }).canvasesAtTimestamps(Array.from({ length: frames - i }, (_, j) => (i + j) / FPS))
          return (await video.next()).value ?? null
        } catch (e) {
          video = null
          if (++fails > 2) throw e
          await wait(500)
          await shown()
        }
      }
    }
    // The last few captures, by their animated styles: a face that steps between two poses or expressions reuses both.
    const seen = new Map<string, HTMLCanvasElement>()
    // (The page's decoder is let go when it is done or fails, before the next page's starts: an iPhone has few.)
    try {
      for (let i = 0; i < frames; i++) {
        await shown()
        anims.forEach((a) => (a.currentTime = (i * 1000) / FPS))
        // The words change only when a letter types or a box fades, so a capture is reused until the animated styles change.
        const now = anims
          .filter((a) => !faces.some((f) => f.contains((a.effect as KeyframeEffect).target)))
          .map((a) => {
            const s = getComputedStyle((a.effect as KeyframeEffect).target as Element)
            return [s.clipPath, s.opacity, s.visibility, s.maskPosition, s.transform, s.left].join()
          })
          .join('|')
        let layer = seen.get(now)
        if (!layer) {
          layer = await shot()
          seen.set(now, layer)
          if (seen.size > 8) {
            // Safari frees a canvas's memory late, and has little for all of them: a dropped one is emptied now.
            const old = seen.keys().next().value!
            seen.get(old)!.width = 0
            seen.delete(old)
          }
        }
        ctx.clearRect(0, 0, W, H)
        const frame = await frameAt(i)
        if (frame) ctx.drawImage(frame.canvas, 0, 0, W, H)
        // With the family's faces on the couple, the sample's hands, arms and necks in this frame take their skin tones
        // (card/skin.ts; Card.tsx keeps each one's box and tone on its own layer, which is left out of the capture).
        if (frame)
          for (const el of page.querySelectorAll<HTMLElement>(':scope > canvas[data-skin]')) {
            const [x, y, w, h, ...tone] = (JSON.parse(el.dataset.skin!) as number[]).map((n, i) => (i < 4 ? Math.round((n * W) / 540) : n))
            ctx.putImageData(retone(ctx.getImageData(x, y, w, h), tone), x, y)
          }
        for (const f of faces) drawFace(ctx, face, f, W / page.offsetWidth)
        ctx.drawImage(layer, 0, 0, W, H)
        await source.add(done / FPS, 1 / FPS)
        progress?.(++done, total)
      }
    } finally {
      await (video as Frames | null)?.return(null)
    }
    anims.forEach((a) => a.finish())
  }
  if (ending) {
    // The last page's own look: its corner colour (its card colour in every design) for the ground, whichever of ink or
    // paper reads on it for the words, in the card's own lettering.
    const [r, g, b] = ctx.getImageData(2, 2, 1, 1).data
    const dark = r * 0.299 + g * 0.587 + b * 0.114 < 140
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = dark ? '#fff' : '#2a1a10'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const family = getComputedStyle(pages[pages.length - 1]).fontFamily
    ctx.font = `italic 44px ${family}`
    ctx.fillText('Made on', W / 2, H / 2 - 36)
    ctx.font = `600 52px ${family}`
    ctx.fillText('shaaditemplate.com', W / 2, H / 2 + 36)
    for (let i = 0; i < ENDING * FPS; i++) {
      await shown()
      await source.add(done / FPS, 1 / FPS)
      progress?.(++done, total)
    }
  }
  await fed
  await output.finalize()
  return new File([(output.target as BufferTarget).buffer!], `${baseName}.mp4`, { type: 'video/mp4' })
}
