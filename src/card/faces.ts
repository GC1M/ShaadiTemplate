import { FaceLandmarker, FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'
import { FACE } from './designs'

// The family's own faces on a card whose couple are photo heads on drawn bodies (Shehar Sketch). Everything runs in the
// browser, so the photo never leaves the phone: MediaPipe's face landmarker finds the face (478 points: the eyes, the
// cheeks, the outline of the face), its hair and person segmenters find the hair and whatever is worn on the head (a
// safa, a veil, a maang tikka), and the head is cut out and
// turned upright into a FACE box (designs.tsx). The card then places it over the
// sample's face by the same measures (designs.ts Faces). Only the libraries and models are downloaded (from jsDelivr
// and Google), once, about 20 MB, when a family first adds a photo.

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
const MODELS = 'https://storage.googleapis.com/mediapipe-models'
// The face's outline, in order around it (FaceLandmarker.FACE_LANDMARKS_FACE_OVAL as a loop).
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]

let tools: Promise<{ face: FaceLandmarker; hair: ImageSegmenter; person: ImageSegmenter }> | undefined
const load = () =>
  (tools ??= (async () => {
    const files = await FilesetResolver.forVisionTasks(WASM)
    const segmenter = (model: string) => ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/image_segmenter/${model}` }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false })
    const [face, hair, person] = await Promise.all([
      FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task` }, runningMode: 'IMAGE', numFaces: 3 }),
      segmenter('hair_segmenter/float32/latest/hair_segmenter.tflite'),
      segmenter('selfie_segmenter/float16/latest/selfie_segmenter.tflite'),
    ])
    return { face, hair, person }
  })().catch((e) => ((tools = undefined), Promise.reject(e))))

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h })

// The face in `img` nearest its middle: its landmarks in px, the measures the card places it by, and the eye
// midpoints of anyone else in the picture.
export async function findFace(img: HTMLCanvasElement) {
  const { face } = await load()
  const all = face.detect(img).faceLandmarks.map((l) => {
    const p = (i: number) => [l[i].x * img.width, l[i].y * img.height] as const
    const [a, b, e1, e2] = [p(234), p(454), p(468), p(473)]
    return { p, x: (e1[0] + e2[0]) / 2, y: (e1[1] + e2[1]) / 2, w: Math.hypot(b[0] - a[0], b[1] - a[1]), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }
  })
  const off = (f: (typeof all)[number]) => Math.hypot(f.x - img.width / 2, f.y - img.height / 2)
  const [main, ...others] = all.sort((a, b) => off(a) - off(b))
  return main ? { ...main, others: others.map((o) => [o.x, o.y] as const) } : null
}

// A segmenter's last class (the hair, the person) as a white mask the size of `img`.
const segment = (by: ImageSegmenter, img: HTMLCanvasElement) => {
  const seg = by.segment(img)
  const conf = seg.confidenceMasks!.at(-1)!
  const data = conf.getAsFloat32Array()
  const raw = new ImageData(conf.width, conf.height)
  for (let i = 0; i < data.length; i++) raw.data.set([255, 255, 255, Math.round(data[i] * 255)], i * 4)
  seg.close()
  const small = canvas(raw.width, raw.height)
  small.getContext('2d')!.putImageData(raw, 0, 0)
  return small
}

// Where the head is in `img` (white, soft-edged): the hair and anything worn on the head, kept to around the face and
// no lower than a little below the chin, plus the face's own outline. hairOnly: the hair alone.
export async function headMask(img: HTMLCanvasElement, f: NonNullable<Awaited<ReturnType<typeof findFace>>>, hairOnly = false) {
  const { hair, person } = await load()
  const m = canvas(img.width, img.height)
  const ctx = m.getContext('2d')!
  const chin = f.p(152)[1]
  const top = f.p(10)[1]
  // A mask kept only where `shape` is opaque (its edges soft).
  const within = (layer: HTMLCanvasElement, shape: (c: CanvasRenderingContext2D) => CanvasGradient) => {
    const c = canvas(img.width, img.height)
    const cc = c.getContext('2d')!
    cc.drawImage(layer, 0, 0, img.width, img.height)
    cc.globalCompositeOperation = 'destination-in'
    cc.fillStyle = shape(cc)
    cc.fillRect(0, 0, img.width, img.height)
    return c
  }
  const down = (from: number, to: number) => (c: CanvasRenderingContext2D) => {
    const g = c.createLinearGradient(0, from, 0, to)
    g.addColorStop(0, '#fff')
    g.addColorStop(1, 'transparent')
    return g
  }
  // Hair beside the face, fading out a little below the chin (long hair down the back would cover the drawn body).
  ctx.save()
  ctx.beginPath()
  ctx.rect(f.x - 1.4 * f.w, 0, 2.8 * f.w, img.height)
  ctx.clip()
  ctx.drawImage(within(segment(hair, img), down(chin, chin + 0.25 * (chin - top))), 0, 0)
  ctx.restore()
  if (!hairOnly) {
    // Whatever is worn on the head (a safa, a veil, a maang tikka), which the hair misses: the person, but only above
    // the brows and inside an oval around the head, so no one beside them in the photo (or their shoulders) comes too.
    const worn = within(segment(person, img), down(f.y - 0.15 * f.w, f.y + 0.1 * f.w))
    ctx.drawImage(
      within(worn, (c) => {
        const g = c.createRadialGradient(f.x, f.y - 0.45 * f.w, 0, f.x, f.y - 0.45 * f.w, 1.15 * f.w)
        g.addColorStop(0.75, '#fff')
        g.addColorStop(1, 'transparent')
        return g
      }),
      0,
      0,
    )
  }
  if (!hairOnly) {
    // The face's outline, a touch wider for the ears' edges, softened.
    const pts = OVAL.map(f.p)
    const [cx, cy] = [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length]
    ctx.filter = `blur(${Math.max(1, f.w / 90)}px)`
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    pts.forEach(([x, y]) => ctx.lineTo(cx + (x - cx) * 1.04, cy + (y - cy) * 1.02))
    ctx.fill()
    ctx.filter = 'none'
  }
  // Anyone else in the photo (a couple with their heads together): everything nearer to their face than to this one goes.
  ctx.globalCompositeOperation = 'destination-out'
  for (const [ox, oy] of f.others) {
    const [mx, my, dx, dy] = [(f.x + ox) / 2, (f.y + oy) / 2, ox - f.x, oy - f.y]
    const far = 4 * Math.max(img.width, img.height)
    ctx.beginPath()
    ctx.moveTo(mx - dy * far, my + dx * far)
    ctx.lineTo(mx + dy * far, my - dx * far)
    ctx.lineTo(mx + dy * far + dx * far, my - dx * far + dy * far)
    ctx.lineTo(mx - dy * far + dx * far, my + dx * far + dy * far)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  return m
}

// A photo (a File from the picker) to the family member's head, cut out and set upright in a FACE box, as a PNG data URL.
// Throws 'no-face' when no face is found.
export async function cutHead(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const s = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
  const photo = canvas(Math.round(bitmap.width * s), Math.round(bitmap.height * s))
  photo.getContext('2d')!.drawImage(bitmap, 0, 0, photo.width, photo.height)
  bitmap.close()
  const at = await locate(photo)
  if (!at) throw new Error('no-face')
  // Measured again on a square around the head at full detail: sharper landmarks and hair edges than the whole photo.
  const side = Math.round(at.w * 3.4)
  const img = crop(photo, at.x - side / 2, at.y - side * 0.45, side, Math.min(1, 1024 / side))
  const f = await findFace(img)
  if (!f) throw new Error('no-face')
  const mask = await headMask(img, f)
  const head = canvas(img.width, img.height)
  const hc = head.getContext('2d')!
  hc.drawImage(img, 0, 0)
  hc.globalCompositeOperation = 'destination-in'
  hc.drawImage(mask, 0, 0)
  const out = canvas(FACE.w, FACE.h)
  const oc = out.getContext('2d')!
  oc.translate(FACE.eye[0], FACE.eye[1])
  oc.rotate(-f.ang)
  oc.scale(FACE.cheek / f.w, FACE.cheek / f.w)
  oc.translate(-f.x, -f.y)
  oc.drawImage(head, 0, 0)
  return out.toDataURL('image/png')
}

// Part of `img` (x, y, w, h, off its edges is left transparent), scaled by `scale`.
const crop = (img: HTMLCanvasElement, x: number, y: number, side: number, scale: number) => {
  const c = canvas(Math.round(side * scale), Math.round(side * scale))
  c.getContext('2d')!.drawImage(img, x, y, side, side, 0, 0, c.width, c.height)
  return c
}

// The main face in a photo, in its px: the landmarker finds only faces that fill much of what it looks at, so a
// full-length photo is searched in overlapping squares, smaller and smaller, and the biggest face found wins.
async function locate(photo: HTMLCanvasElement) {
  const short = Math.min(photo.width, photo.height)
  for (const part of [1, 0.6, 0.4, 0.25]) {
    const side = short * part
    const step = side / 2
    let best: { x: number; y: number; w: number } | null = null
    for (let y = 0; y + side <= photo.height + 1; y += step)
      for (let x = 0; x + side <= photo.width + 1; x += step) {
        const f = await findFace(crop(photo, x, y, side, 512 / side))
        const w = f && (f.w * side) / 512
        if (f && w! > (best?.w ?? 0)) best = { x: x + (f.x * side) / 512, y: y + (f.y * side) / 512, w: w! }
      }
    if (best) return best
  }
  return null
}
