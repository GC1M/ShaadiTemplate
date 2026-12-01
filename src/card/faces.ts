import { FaceLandmarker, FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'
import { FACE } from './designs'

// The family's own faces on a card whose couple are photo heads on drawn bodies (Shehar Sketch): a face swap. The
// sample keeps its head, hair, ears and neck, and the family member's face (brows to chin) is fitted onto it for every
// expression the sample makes through the video. Everything runs in the browser, so the photo never leaves the phone:
// MediaPipe's face landmarker finds the face (478 points) and its hair segmenter whatever hair falls over it; the face
// is then bent to the sample's own points, lit and toned like the sample's skin, and blended in. Only the library and
// the two models are downloaded (from jsDelivr and Google, Apache 2.0), once, about 15 MB, when a family first adds a
// photo. No free face swap network is licensed for a public website (inswapper and SimSwap are research only), so
// this is done with geometry and colour alone.

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
const MODELS = 'https://storage.googleapis.com/mediapipe-models'
// The face's outline, in order around it (FaceLandmarker.FACE_LANDMARKS_FACE_OVAL as a loop).
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
// The points a face is fitted to the sample's by: the outline, then brows, eyelids, nose, lips (outer, then inner) and
// a few on the cheeks, chin and forehead. scripts/faces.py measures the same ones on the sample.
export const MARKS = [
  ...OVAL,
  ...[70, 63, 105, 66, 107, 336, 296, 334, 293, 300],
  ...[33, 160, 159, 158, 133, 153, 145, 144, 362, 385, 386, 387, 263, 373, 374, 380],
  ...[168, 6, 197, 4, 1, 2, 98, 327, 129, 358],
  ...[61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91],
  ...[78, 81, 13, 311, 308, 402, 14, 178],
  ...[50, 280, 205, 425, 199, 151, 9],
]
const [W, H] = [FACE.w, FACE.h]

let tools: Promise<{ face: FaceLandmarker; hair: ImageSegmenter }> | undefined
const load = () =>
  (tools ??= (async () => {
    const files = await FilesetResolver.forVisionTasks(WASM)
    const [face, hair] = await Promise.all([
      FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task` }, runningMode: 'IMAGE', numFaces: 3 }),
      ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/image_segmenter/hair_segmenter/float32/latest/hair_segmenter.tflite` }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }),
    ])
    return { face, hair }
  })().catch((e) => ((tools = undefined), Promise.reject(e))))

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h })
type Found = NonNullable<Awaited<ReturnType<typeof findFace>>>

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

// The hair in `img` as a white mask (the size the model works at; draw it stretched over `img`).
export async function hairOf(img: HTMLCanvasElement) {
  const seg = (await load()).hair.segment(img)
  const conf = seg.confidenceMasks!.at(-1)!
  const data = conf.getAsFloat32Array()
  const raw = new ImageData(conf.width, conf.height)
  for (let i = 0; i < data.length; i++) raw.data.set([255, 255, 255, Math.round(data[i] * 255)], i * 4)
  seg.close()
  const small = canvas(raw.width, raw.height)
  small.getContext('2d')!.putImageData(raw, 0, 0)
  return small
}

// `img` with its face set upright in a FACE box (designs.tsx): eyes level at FACE.eye, cheek to cheek FACE.cheek px.
// The sample's faces are kept this way (scripts/faces.py), and the card sets them back by the same measures.
export function toCell(img: HTMLCanvasElement, f: Found, from = img.width) {
  const out = canvas(W, H)
  const c = out.getContext('2d')!
  c.translate(FACE.eye[0], FACE.eye[1])
  c.rotate(-f.ang)
  c.scale(FACE.cheek / f.w, FACE.cheek / f.w)
  c.translate(-f.x, -f.y)
  c.drawImage(img, 0, 0, from, (from * img.height) / img.width)
  return out
}
// The face's MARKS in that box, as x, y, x, y...
export function cellMarks(f: Found) {
  const [k, cos, sin] = [FACE.cheek / f.w, Math.cos(-f.ang), Math.sin(-f.ang)]
  return MARKS.flatMap((i) => {
    const [dx, dy] = [f.p(i)[0] - f.x, f.p(i)[1] - f.y]
    return [FACE.eye[0] + k * (dx * cos - dy * sin), FACE.eye[1] + k * (dx * sin + dy * cos)]
  })
}

// A W x H field blurred by about `r` px (a box blur three times over, near enough a Gaussian).
function blur(a: Float32Array, r: number) {
  const b = new Float32Array(a.length)
  for (let pass = 0; pass < 3; pass++)
    for (const [src, dst, n, m, sn, sm] of [[a, b, W, H, 1, W], [b, a, H, W, W, 1]] as const)
      for (let j = 0; j < m; j++) {
        const at = (i: number) => src[j * sm + Math.min(n - 1, Math.max(0, i)) * sn]
        let sum = 0
        for (let i = -r; i <= r; i++) sum += at(i)
        for (let i = 0; i < n; i++) {
          dst[j * sm + i * sn] = sum / (2 * r + 1)
          sum += at(i + r + 1) - at(i - r)
        }
      }
  return a
}

// How far the family's own features stay where they are on their face rather than moving onto the sample's (0: the
// sample's face shape with their skin, 1: their shape, which no longer follows the sample's expressions well).
const OWN = 0.7
// The boxes in a design's face row (scripts/faces.py): the still, the print art, then smiling, winking, open-mouthed.
const [SMILE, WINK, OPEN] = [2, 3, 4]
// The eyelids' points.
const LIDS = new Set([33, 160, 159, 158, 133, 153, 145, 144, 362, 385, 386, 387, 263, 373, 374, 380])
// Each point's pull falls off past about this many px (squared) of the FACE box.
const NEAR = (FACE.cheek / 45) ** 2
const SHARP = 0.5
// How far their skin's lightness moves toward the sample's (0: as photographed, 1: as light as the sample).
const TOWARD = 0.3
// How far (in Lab) a colour may be from the sample's skin and still count as skin, to be toned like theirs.
const SKIN = 22

// sRGB (0 to 255) to CIE Lab and back: lightness apart from colour, so a face can be made as light as the sample's
// skin without its own hue changing.
const lin = (v: number) => ((v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92)
const curve = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
const toLab = (r: number, g: number, b: number) => {
  const [R, G, B] = [lin(r), lin(g), lin(b)]
  const [x, y, z] = [curve((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), curve(0.2126 * R + 0.7152 * G + 0.0722 * B), curve((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089)]
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const straight = (t: number) => (t > 0.2069 ? t ** 3 : (t - 16 / 116) / 7.787)
const gamma = (v: number) => 255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v)
const toRgb = (L: number, a: number, b: number) => {
  const y = (L + 16) / 116
  const [X, Y, Z] = [0.9505 * straight(y + a / 500), straight(y), 1.089 * straight(y - b / 200)]
  return [gamma(3.2406 * X - 1.5372 * Y - 0.4986 * Z), gamma(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), gamma(0.0557 * X - 0.204 * Y + 1.057 * Z)]
}
// How light a patch of skin is and how much that varies, from its pixels' lightness: the darkest fifth (stubble,
// nostrils, shadow) and the very brightest (shine) are left out.
const skin = (L: number[]) => {
  L.sort((a, b) => a - b)
  L = L.slice(Math.floor(L.length * 0.2), Math.ceil(L.length * 0.97))
  const mean = L.reduce((s, v) => s + v, 0) / (L.length || 1)
  return [mean, Math.sqrt(L.reduce((s, v) => s + (v - mean) ** 2, 0) / (L.length || 1)) || 1]
}

// A photo (a File from the picker) to the family member's face on the sample's head: `sprite` is the sample's faces
// (designs.tsx Faces sample: each expression in a FACE box side by side, and under each where a face may go, white),
// `marks` each one's MARKS. Gives the same row of FACE boxes with the family's face on every one, as a JPEG data URL (`url`).
// Throws 'no-face' when no face is found.
export async function swapFace(file: File, sprite: string, marks: number[][]) {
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
  // Their hair (a fringe, a strand across the cheek) is cut away, so the sample's own skin or hair shows there.
  const hair = await hairOf(img)
  const ic = img.getContext('2d')!
  ic.globalCompositeOperation = 'destination-out'
  ic.drawImage(hair, 0, 0, img.width, img.height)
  const own = ic.getImageData(0, 0, img.width, img.height).data
  const um = cellMarks(f)
  // A FACE box point to the photo's own px, so the photo is sampled once, straight from its full detail.
  const [k, cos, sin] = [f.w / FACE.cheek, Math.cos(f.ang), Math.sin(f.ang)]
  const mid = (ids: number[], axis: number) => ids.reduce((t, id) => t + um[MARKS.indexOf(id) * 2 + axis], 0) / ids.length

  const sample = new Image()
  sample.src = sprite
  await sample.decode()
  const out = canvas(sample.naturalWidth, H)
  const oc = out.getContext('2d', { willReadFrequently: true })!
  const both = canvas(sample.naturalWidth, 2 * H)
  const bc = both.getContext('2d', { willReadFrequently: true })!
  bc.drawImage(sample, 0, 0)
  const N = W * H
  marks.forEach((sm, cell) => {
    const px = bc.getImageData(cell * W, 0, W, H)
    const may = bc.getImageData(cell * W, H, W, H).data
    // Where each of their points goes: the sample's point for this expression, moved a little toward where theirs sits
    // on the sample's resting face (the first box), except along the outline, which stays the sample's.
    // On the wink (box 3) the eyelids follow the sample's all the way, so the eye shuts.
    const to = sm.map((v, i) => v + (i < OVAL.length * 2 || (cell === WINK && LIDS.has(MARKS[i >> 1])) ? 0 : OWN * (um[i] - marks[0][i])))
    const face = new Float32Array(N * 3) // their face here, in Lab
    const m = new Float32Array(N)
    // Skin for sure on both faces: the nose and upper cheeks, from under the eyes to above the lip.
    const [from, till] = [Math.max(sm[MARKS.indexOf(145) * 2 + 1], sm[MARKS.indexOf(374) * 2 + 1]) + 0.04 * FACE.cheek, sm[MARKS.indexOf(0) * 2 + 1] - 0.04 * FACE.cheek]
    const [theirs, samples]: number[][] = [[], []]
    const tint = [0, 0, 0, 0, 0] // the colour (a, b) of their skin and the sample's there, summed, and how many px
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        if (!may[i * 4]) continue
        // Their face bent to fit: each point pulls the picture its own way, nearer points harder.
        let [sx, sy, sw] = [0, 0, 0]
        for (let j = 0; j < to.length; j += 2) {
          const d = (x - to[j]) ** 2 + (y - to[j + 1]) ** 2 + NEAR
          const w = 1 / (d * d)
          sx += w * (um[j] - to[j])
          sy += w * (um[j + 1] - to[j + 1])
          sw += w
        }
        const [dx, dy] = [(x + sx / sw - FACE.eye[0]) * k, (y + sy / sw - FACE.eye[1]) * k]
        const [u, v] = [Math.min(img.width - 2, Math.max(0, f.x + dx * cos - dy * sin)), Math.min(img.height - 2, Math.max(0, f.y + dx * sin + dy * cos))]
        const [u0, v0] = [Math.floor(u), Math.floor(v)]
        const [fu, fv] = [u - u0, v - v0]
        const o = (v0 * img.width + u0) * 4
        const row = img.width * 4
        const mix = (c: number) => (own[o + c] * (1 - fu) + own[o + 4 + c] * fu) * (1 - fv) + (own[o + row + c] * (1 - fu) + own[o + row + 4 + c] * fu) * fv
        face.set(toLab(mix(0), mix(1), mix(2)), i * 3)
        m[i] = (may[i * 4] / 255) * (mix(3) / 255)
        if (m[i] > 0.9 && y > from && y < till) {
          theirs.push(face[i * 3])
          const lab = toLab(px.data[i * 4], px.data[i * 4 + 1], px.data[i * 4 + 2])
          samples.push(lab[0])
          tint[0] += face[i * 3 + 1]
          tint[1] += face[i * 3 + 2]
          tint[2] += lab[1]
          tint[3] += lab[2]
          tint[4]++
        }
      }
    // Their own skin as the photo shows it (its colour, light and shade, pores), only nudged part of the way toward the
    // sample's lightness so it sits with the sample's ears and neck. Recolouring or flattening it makes it look painted.
    const [mine, its] = [skin(theirs)[0], skin(samples)[0]]
    const nudge = TOWARD * (its - mine)
    // The sample's own skin around their face (ears, neck, the forehead's edge) turned to their skin's tone, so face
    // and surroundings read as one person. Skin is told from hair, clothes and paper by how near its colour is to the
    // sample's skin; its own light and shade stay.
    const n = tint[4] || 1
    const [sa, sb, shift] = [tint[2] / n, tint[3] / n, [mine + nudge - its, (tint[0] - tint[2]) / n, (tint[1] - tint[3]) / n]]
    for (let i = 0; i < N; i++) {
      if (m[i] > 0.99) continue
      const [L, a, b] = toLab(px.data[i * 4], px.data[i * 4 + 1], px.data[i * 4 + 2])
      const w = Math.min(1, Math.max(0, (SKIN - Math.hypot((L - its) / 2, a - sa, b - sb)) / 8))
      if (!w) continue
      const rgb = toRgb(Math.min(100, Math.max(0, L + w * shift[0])), a + w * shift[1], b + w * shift[2])
      for (let c = 0; c < 3; c++) px.data[i * 4 + c] = rgb[c]
    }
    // A light sharpening (unsharp mask) makes up for the one resampling.
    const soft = blur(Float32Array.from({ length: N }, (_, i) => face[i * 3]), 1)
    for (let i = 0; i < N; i++) {
      if (!m[i]) continue
      const L = face[i * 3] + SHARP * (face[i * 3] - soft[i])
      const rgb = toRgb(Math.min(100, Math.max(0, L + nudge)), face[i * 3 + 1], face[i * 3 + 2])
      for (let c = 0; c < 3; c++) px.data[i * 4 + c] += m[i] * (rgb[c] - px.data[i * 4 + c])
    }
    oc.putImageData(px, cell * W, 0)
  })
  // A real mouth cannot be opened from a photo of a closed one, so the open-mouthed box shows their smile instead.
  oc.drawImage(out, SMILE * W, 0, W, H, OPEN * W, 0, W, H)
  // small: their face is fewer px across in the photo than the card shows it, so it will look soft.
  return { url: out.toDataURL('image/jpeg', 0.92), small: at.w < FACE.cheek / 2 }
}

// Part of `img` (x, y, w, h, off its edges is left transparent), scaled by `scale`.
const crop = (img: HTMLCanvasElement, x: number, y: number, side: number, scale: number) => {
  const c = canvas(Math.round(side * scale), Math.round(side * scale))
  const cc = c.getContext('2d')!
  cc.imageSmoothingQuality = 'high'
  cc.drawImage(img, x, y, side, side, 0, 0, c.width, c.height)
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
