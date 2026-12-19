import { FaceLandmarker, FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'
import { FACE } from './designs'
import { openPhoto } from '../photo'
import { toLab, toRgb } from './skin'

// The family's own faces on a card whose couple are photo heads on drawn bodies (Shehar Sketch): a head swap. The
// family member's face is fitted onto the sample's head for every expression the sample makes through the video, with
// their own jaw line and, when the photo shows the whole head, their own hair or whatever they wear on it (a turban, a
// veil); otherwise the sample's hair stays. Everything runs in the browser, so the photo never leaves the phone:
// MediaPipe's face landmarker finds the face (478 points), its hair segmenter the hair and its selfie segmenter the
// person; the face is then bent to the sample's own points, lit and toned like the sample's skin, and blended in.
// Only the library and the three models are downloaded (from jsDelivr and Google, Apache 2.0), once, about 15 MB, when
// a family first adds a photo. No free face swap network is licensed for a public website (inswapper and SimSwap are
// research only), so this is done with geometry, light and colour alone: the photo's own light and shade is taken off
// the face and the sample's put on, and its fine detail is matched to the sample's, so the face sits on the head as
// the sample's did.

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

let tools: Promise<{ face: FaceLandmarker; hair: ImageSegmenter; body: ImageSegmenter }> | undefined
const load = () =>
  (tools ??= (async () => {
    const files = await FilesetResolver.forVisionTasks(WASM)
    const segmenter = (model: string) => ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/image_segmenter/${model}` }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false })
    const [face, hair, body] = await Promise.all([
      FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task` }, runningMode: 'IMAGE', numFaces: 3 }),
      segmenter('hair_segmenter/float32/latest/hair_segmenter.tflite'),
      segmenter('selfie_segmenter/float16/latest/selfie_segmenter.tflite'),
    ])
    return { face, hair, body }
  })().catch((e) => ((tools = undefined), Promise.reject(e))))

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h })
type Found = NonNullable<Awaited<ReturnType<typeof findFace>>>

// The face in `img` nearest its middle: its landmarks in px, the measures the card places it by, and the eye
// midpoints and widths of anyone else in the picture.
export async function findFace(img: HTMLCanvasElement) {
  const { face } = await load()
  const all = face.detect(img).faceLandmarks.map((l) => {
    const p = (i: number) => [l[i].x * img.width, l[i].y * img.height] as const
    const [a, b, e1, e2] = [p(234), p(454), p(468), p(473)]
    return { p, x: (e1[0] + e2[0]) / 2, y: (e1[1] + e2[1]) / 2, w: Math.hypot(b[0] - a[0], b[1] - a[1]), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }
  })
  const off = (f: (typeof all)[number]) => Math.hypot(f.x - img.width / 2, f.y - img.height / 2)
  const [main, ...others] = all.sort((a, b) => off(a) - off(b))
  return main ? { ...main, others: others.map((o) => [o.x, o.y, o.w] as const) } : null
}

// The hair in `img`, or the whole person (`part` 'body'), as a white mask (the size the model works at; draw it
// stretched over `img`).
export async function hairOf(img: HTMLCanvasElement, part: 'hair' | 'body' = 'hair') {
  const seg = (await load())[part].segment(img)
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

// How far a drawn couple's face colour moves toward the drawn skin's (0: the photo's own, 1: the drawn skin's).
const PULL = 0.5

// A face drawn into an ink-and-wash card (a drawn couple, ink: true): the photo's skin flattened to soft washes, its
// eyes, brows and lips kept and drawn round with thin dark-brown ink lines, inside the face mask `m` only, so the
// sample's own line work, hair and clothes are untouched.
function illustrate(px: ImageData, m: Float32Array, drawn: number[]) {
  const d = px.data
  const N = W * H
  const chan = (c: number) => Float32Array.from({ length: N }, (_, i) => d[i * 4 + c])
  const L = Float32Array.from({ length: N }, (_, i) => 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2])
  const [rgb0, rgb1] = [[0, 1, 2].map((c) => blur(chan(c), 4)), [0, 1, 2].map((c) => blur(chan(c), 1))]
  const [soft, wide] = [blur(Float32Array.from(L), 1), blur(Float32Array.from(L), 4)]
  const fine = soft
  let [sum, n] = [0, 0]
  for (let i = 0; i < N; i++) if (m[i] > 0.9) (sum += wide[i]), n++
  const skinL = sum / (n || 1)
  // The face's wash moves part of the way to the drawn skin's colour (the neck, the ears), keeping its own light and shade.
  const mean = [0, 1, 2].map((c) => {
    let t = 0
    for (let i = 0; i < N; i++) if (m[i] > 0.9) t += rgb0[c][i]
    return t / (n || 1)
  })
  const pull = [0, 1, 2].map((c) => PULL * (drawn[c] - mean[c]))
  const y = (i: number) => Math.floor(i / W)
  for (let i = 0; i < N; i++) {
    if (!m[i]) continue
    // Darker than the skin's wash (an eye, a brow, a lip's edge, a nostril): kept sharp, the rest is flattened.
    const keep = unit((skinL - soft[i] - 8) / 40)
    // A thin ink line where a feature meets the skin: dark against its surroundings.
    const line = unit((wide[i] - fine[i] - 6) / 22)
    // And one round the jaw and cheeks, where the drawn faces have their outline.
    const jaw = 4 * m[i] * (1 - m[i]) * unit((y(i) - FACE.eye[1] - 0.15 * FACE.cheek) / (0.3 * FACE.cheek))
    const ink = 0.9 * line
    // The wash in steps of light, as a painted shade (cel shading), its colour kept.
    const step = 14
    const lw = 0.299 * rgb0[0][i] + 0.587 * rgb0[1][i] + 0.114 * rgb0[2][i]
    const t = lw / step
    const q = (Math.floor(t) + unit((t % 1 - 0.35) / 0.3)) * step
    const cel = q / (lw || 1)
    for (let c = 0; c < 3; c++) {
      const wash = (rgb0[c][i] + pull[c]) * cel
      const v = (1 - keep) * wash + keep * rgb1[c][i]
      const out = v * (1 - ink) + [58, 31, 26][c] * ink
      const face = d[i * 4 + c] + m[i] * (out - d[i * 4 + c])
      d[i * 4 + c] = face + 0.55 * jaw * ([58, 31, 26][c] - face)
    }
  }
}

// How far the family's own features stay where they are on their face rather than moving onto the sample's (0: the
// sample's face shape with their skin, 1: their own shape, with the sample's expression added to it). Anything less
// pulls their face toward the sample's and it stops looking like them.
const OWN = 1
// The boxes in a design's face row (scripts/faces.py): the still, the print art, then smiling, winking, open-mouthed
// (there the sample's own open mouth stays, toned to their skin: the row's "may" leaves it out).
const [SMILE, WINK, OPEN] = [2, 3, 4]
const WIDE = 0.35
// The eyelids' points.
const LIDS = new Set([33, 160, 159, 158, 133, 153, 145, 144, 362, 385, 386, 387, 263, 373, 374, 380])
// The most their fine detail is turned up by, when the photo is softer than the sample.
const SHARP = 0.5
// How far their skin's lightness moves toward the sample's (0: as photographed, 1: as light as the sample).
const TOWARD = 0.3
// How far (in Lab) a colour may be from the sample's skin and still count as skin, to be toned like theirs.
const SKIN = 22
// How wide (px of the FACE box) a face's light and shade is read: wider than any feature, narrower than the face.
const LIGHT = Math.round(FACE.cheek / 12)
// The least of their fine detail that is kept, however soft the sample is.
const FINE = 0.45
// How far the jaw and chin take their own shape rather than the sample's, and the most a point of it moves (px).
const JAW = 0.7
const REACH = FACE.cheek * 0.14

// How light a patch of skin is and how much that varies, from its pixels' lightness: the darkest fifth (stubble,
// nostrils, shadow) and the very brightest (shine) are left out.
const skin = (L: number[]) => {
  L.sort((a, b) => a - b)
  L = L.slice(Math.floor(L.length * 0.2), Math.ceil(L.length * 0.97))
  const mean = L.reduce((s, v) => s + v, 0) / (L.length || 1)
  return [mean, Math.sqrt(L.reduce((s, v) => s + (v - mean) ** 2, 0) / (L.length || 1)) || 1]
}

const unit = (v: number) => Math.min(1, Math.max(0, v))

// A W x H field that is 1 inside the outline through `pts` (x, y, x, y...) and 0 outside, its edge about `r` px soft.
function inside(pts: number[], r: number) {
  const c = canvas(W, H)
  const cc = c.getContext('2d')!
  cc.beginPath()
  for (let i = 0; i < pts.length; i += 2) cc.lineTo(pts[i], pts[i + 1])
  cc.fill()
  const d = cc.getImageData(0, 0, W, H).data
  return blur(Float32Array.from({ length: W * H }, (_, i) => d[i * 4 + 3] / 255), r)
}

// A FACE box bent so that its points `from` sit at `to` (x, y, x, y...), the box's own edge staying put: the sample's
// head reshaped a little (to the family's jaw line), its hair, neck and the paper giving way around it.
function bend(src: ImageData, from: number[], to: number[]) {
  const pts: number[] = [] // x, y, then how far off the picture there comes from
  let most = 0
  for (let i = 0; i < to.length; i += 2) {
    pts.push(to[i], to[i + 1], from[i] - to[i], from[i + 1] - to[i + 1])
    most = Math.max(most, Math.abs(from[i] - to[i]), Math.abs(from[i + 1] - to[i + 1]))
  }
  if (most < 0.5) return src
  for (let t = 0; t < 1; t += 1 / 8) pts.push(t * W, 0, 0, 0, W, t * H, 0, 0, W - t * W, H, 0, 0, 0, H - t * H, 0, 0)
  const out = new ImageData(W, H)
  const [s, o] = [src.data, out.data]
  const wide = (FACE.cheek / 10) ** 2
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      let [dx, dy, sw] = [0, 0, 0]
      for (let j = 0; j < pts.length; j += 4) {
        const d = (x - pts[j]) ** 2 + (y - pts[j + 1]) ** 2 + wide
        const w = 1 / (d * d)
        dx += w * pts[j + 2]
        dy += w * pts[j + 3]
        sw += w
      }
      const [u, v] = [Math.min(W - 1.001, Math.max(0, x + dx / sw)), Math.min(H - 1.001, Math.max(0, y + dy / sw))]
      const [u0, v0] = [Math.floor(u), Math.floor(v)]
      const [fu, fv] = [u - u0, v - v0]
      const at = (v0 * W + u0) * 4
      for (let c = 0; c < 4; c++) o[i + c] = (s[at + c] * (1 - fu) + s[at + 4 + c] * fu) * (1 - fv) + (s[at + W * 4 + c] * (1 - fu) + s[at + W * 4 + 4 + c] * fu) * fv
    }
  return out
}

// A smooth map of the FACE box taking points `to` to `from` (x, y, x, y...): a thin plate spline, so the face bends
// as a whole and stays in one piece between its points and past them (pulling each px toward its nearest points
// instead tears it into shards wherever two near points move apart). Worked out every 4 px and filled in between.
function spline(to: number[], from: number[]) {
  const n = to.length / 2
  const U = (d2: number) => (d2 > 1e-9 ? d2 * Math.log(d2) : 0)
  // (A little give, so points close together that move differently, as the lips' inner and outer edges do, bend the
  // face smoothly rather than fold it.)
  const A = Array.from({ length: n + 3 }, () => new Float64Array(n + 5))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = U((to[2 * i] - to[2 * j]) ** 2 + (to[2 * i + 1] - to[2 * j + 1]) ** 2)
    A[i][i] += FACE.cheek ** 2 * 0.02
    A[i][n] = A[n][i] = 1
    A[i][n + 1] = A[n + 1][i] = to[2 * i]
    A[i][n + 2] = A[n + 2][i] = to[2 * i + 1]
    A[i][n + 3] = from[2 * i] - to[2 * i]
    A[i][n + 4] = from[2 * i + 1] - to[2 * i + 1]
  }
  // Gaussian elimination with partial pivoting, both right-hand sides at once.
  for (let c = 0; c < n + 3; c++) {
    let p = c
    for (let r = c + 1; r < n + 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = 0; r < n + 3; r++) {
      if (r === c || !A[r][c]) continue
      const k = A[r][c] / A[c][c]
      for (let j = c; j < n + 5; j++) A[r][j] -= k * A[c][j]
    }
  }
  const w = A.map((row, i) => [row[n + 3] / row[i], row[n + 4] / row[i]])
  const STEP = 4
  const [gw, gh] = [Math.ceil(W / STEP) + 1, Math.ceil(H / STEP) + 1]
  const grid = new Float32Array(gw * gh * 2)
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      const [x, y] = [gx * STEP, gy * STEP]
      let [dx, dy] = [w[n][0] + w[n + 1][0] * x + w[n + 2][0] * y, w[n][1] + w[n + 1][1] * x + w[n + 2][1] * y]
      for (let i = 0; i < n; i++) {
        const u = U((x - to[2 * i]) ** 2 + (y - to[2 * i + 1]) ** 2)
        dx += w[i][0] * u
        dy += w[i][1] * u
      }
      grid.set([x + dx, y + dy], (gy * gw + gx) * 2)
    }
  return (x: number, y: number) => {
    const [fx, fy] = [x / STEP, y / STEP]
    const [x0, y0] = [Math.min(gw - 2, Math.floor(fx)), Math.min(gh - 2, Math.floor(fy))]
    const [u, v] = [fx - x0, fy - y0]
    const at = (c: number) => {
      const g = (a: number, b: number) => grid[((y0 + b) * gw + x0 + a) * 2 + c]
      return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v
    }
    return [at(0), at(1)] as const
  }
}

// One photo for swapFace: the face in it (throws 'no-face', or 'many-faces' for a couple's photo), its px, how sure
// the segmenters are of their hair and their whole person at each px, and whether it shows their whole head.
async function read(file: File) {
  const photo = await openPhoto(file, 2400)
  const at = await locate(photo)
  if (!at) throw new Error('no-face')
  // Measured again on a square around the head at full detail: sharper landmarks and hair edges than the whole photo.
  const side = Math.round(at.w * 3.4)
  const img = crop(photo, at.x - side / 2, at.y - side * 0.45, side, Math.min(1, 1024 / side))
  const f = await findFace(img)
  if (!f) throw new Error('no-face')
  // Two faces about as big (a couple's photo): no telling whose is meant, and the wrong one on the card is worse than
  // asking for a photo of just them.
  if (at.crowd || f.others.some((o) => o[2] > 0.6 * f.w)) throw new Error('many-faces')
  // How far the face is turned to one side: the nose tip's place between the cheeks (0 straight on, 1 in profile).
  const turned = Math.abs(Math.hypot(f.p(1)[0] - f.p(234)[0], f.p(1)[1] - f.p(234)[1]) / f.w - 0.5) * 2
  const [iw, ih] = [img.width, img.height]
  const own = img.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, iw, ih).data
  // Their hair, and their whole person, as how sure of it the segmenter is (0 to 255) at each px of `img`.
  const sureOf = async (part: 'hair' | 'body') => {
    const c = canvas(iw, ih)
    const cc = c.getContext('2d', { willReadFrequently: true })!
    cc.drawImage(await hairOf(img, part), 0, 0, iw, ih)
    const d = cc.getImageData(0, 0, iw, ih).data
    return Uint8ClampedArray.from({ length: iw * ih }, (_, i) => d[i * 4 + 3])
  }
  const [fringe, body] = [await sureOf('hair'), await sureOf('body')]
  // Anyone else in the picture is cut away: whatever lies past the midpoint between their face and this one.
  for (const [ox, oy] of f.others) {
    const [vx, vy] = [ox - f.x, oy - f.y]
    for (let y = 0, i = 0; y < ih; y++)
      for (let x = 0; x < iw; x++, i++) {
        const t = ((x - f.x) * vx + (y - f.y) * vy) / (vx * vx + vy * vy)
        if (t > 0.42) body[i] *= unit((0.5 - t) / 0.08)
      }
  }
  // The photo shows their whole head when nothing of them above the eyes runs off its edge.
  let off = 0
  for (let y = 0; y < f.y; y++)
    for (let x = 1; x < iw - 1; x++) {
      const i = y * iw + x
      if (body[i] > 128 && Math.abs(x - f.x) < 1.4 * f.w && (!y || own[(i - iw) * 4 + 3] < 128 || own[i * 4 - 1] < 128 || own[i * 4 + 7] < 128)) off++
    }
  // Hair or a veil that falls past the chin on both sides cannot end at the sample's neck, so it is not carried over.
  const [lip, chin] = [f.p(0)[1], f.p(152)[1]]
  const fall = [-1, 1].map((sign) => {
    let [n, all] = [0, 0]
    for (let y = Math.round(lip); y < chin && y < ih; y++)
      for (let d = Math.round(0.62 * f.w); d < 1.1 * f.w; d++) {
        const x = Math.round(f.x + sign * d)
        if (x < 0 || x >= iw) continue
        all++
        if (body[y * iw + x] > 128) n++
      }
    return n / (all || 1)
  })
  const whole = off < f.w * 0.1 && Math.min(...fall) < 0.15
  const um = cellMarks(f)
  // A FACE box point to the photo's own px, so the photo is sampled once, straight from its full detail.
  const [k, cos, sin] = [f.w / FACE.cheek, Math.cos(f.ang), Math.sin(f.ang)]
  return { at, f, turned, iw, ih, own, fringe, body, whole, um, k, cos, sin }
}

// A photo (a File from the picker) to the family member's head on the sample's: `sprite` is the sample's faces
// (designs.tsx Faces sample: each expression in a FACE box side by side, and under each where a face may go, white),
// `marks` each one's MARKS. hair: true for their own hair or headwear, false for the sample's; left out, their own
// whenever the photo shows their whole head. Gives the same row of FACE boxes with the family's face on every one, as
// a JPEG data URL (`url`), whether their own hair is on it (`own`) and whether the photo shows it whole (`whole`), and
// `tone` for the sample's skin on the rest of the card (skin.ts retone). surprised: a photo of them with their mouth
// open, for the open-mouthed box. Throws 'no-face' when no face is found.
export async function swapFace(file: File, sprite: string, marks: number[][], hair?: boolean, surprised?: File, ink?: boolean) {
  const main = await read(file)
  // A second photo of them with their mouth open, for the open-mouthed box: their own open mouth and wide eyes, where
  // one photo can only have the sample's mouth inside their lips.
  // (Its errors say which photo they are about.)
  const alt = surprised ? await read(surprised).catch((e) => Promise.reject(new Error(`surprised-${e.message}`))) : null
  // (Turned away, its face cannot be bent onto the sample's straight-on one without tearing.)
  if (alt && alt.turned > 0.7) throw new Error('surprised-turned')
  const { at, turned, whole } = main
  const sample = new Image()
  sample.src = sprite
  await sample.decode()
  const both = canvas(sample.naturalWidth, 2 * H)
  const bc = both.getContext('2d', { willReadFrequently: true })!
  bc.drawImage(sample, 0, 0)
  // The sample's hair (or whole person) in a box of the row, as how sure of it the segmenter is (0 to 1) at each px.
  const hairIn = async (px: ImageData, part: 'hair' | 'body' = 'hair') => {
    const [c, h] = [canvas(W, H), canvas(W, H)]
    c.getContext('2d')!.putImageData(px, 0, 0)
    const hc = h.getContext('2d', { willReadFrequently: true })!
    hc.drawImage(await hairOf(c, part), 0, 0, W, H)
    const d = hc.getImageData(0, 0, W, H).data
    return Float32Array.from({ length: W * H }, (_, i) => d[i * 4 + 3] / 255)
  }
  // A sample whose hair falls past the chin on both sides keeps it (the card draws the rest of it on the body), so
  // their own goes over it only when asked for, and nothing of the sample's is taken away.
  const first = await hairIn(bc.getImageData(0, 0, W, H))
  const chin0 = marks[0][OVAL.length + 1]
  const flowing = Math.min(...[-1, 1].map((sign) => {
    let [n, all] = [0, 0]
    for (let y = Math.round(chin0); y < chin0 + 0.3 * FACE.cheek && y < H; y++)
      for (let d = Math.round(0.55 * FACE.cheek); d < 0.95 * FACE.cheek; d++, all++) n += first[y * W + FACE.eye[0] + sign * d] > 0.5 ? 1 : 0
    return n / (all || 1)
  })) > 0.3
  // (A drawn couple keeps its drawn hair, veil and turban: only the face is the family's.)
  const head = ink ? false : hair ?? (whole && !flowing)
  // With their own hair on, the sample's head is painted out, so a surprised photo that cuts off the top of theirs
  // would leave that frame bald.
  if (alt && head && !flowing && !alt.whole) throw new Error('surprised-cut')

  const out = canvas(sample.naturalWidth, H)
  const oc = out.getContext('2d', { willReadFrequently: true })!
  const N = W * H
  const C = FACE.cheek
  const edge = OVAL.length * 2
  const pt = (m: number[], id: number) => [m[MARKS.indexOf(id) * 2], m[MARKS.indexOf(id) * 2 + 1]]
  const [LIPS, MOUTH] = [MARKS.indexOf(61) * 2, MARKS.indexOf(78) * 2] // the lips' outer points start here, then the inner ones to MOUTH + 16
  let tone: number[] = []
  let skin0: number[] = [] // their skin as the first photo shows it
  for (const [cell, sm] of marks.entries()) {
    // The open-mouthed box from their open-mouthed photo when there is one: its points are theirs as they are, measured
    // from this box's sample, not moved from their resting face.
    const pic = cell === OPEN && alt ? alt : main
    const { f, iw, ih, own, fringe, body, um, k, cos, sin } = pic
    const ref = pic === alt ? sm : marks[0]
    // Where each of their points goes: their own point, moved as the sample's moves for this expression (from the
    // sample's resting face, the first box). With the sample's hair, along the outline only the jaw and chin move (from
    // under the eyes down), so the head keeps the sample's top and takes their own jaw line.
    // On the wink (box 3) their eye shuts below (`close`). On the open mouth the sample's eyes are wide with surprise:
    // theirs open only part of the way (WIDE), as an eye pulled wide is all iris; and the
    // lips' inner edge is the sample's, as the mouth inside it is.
    const to = sm.map((v, i) => {
      const theirs = um[i] - ref[i]
      // With their own hair the whole outline is theirs, as the head on top of it is: the sample's top kept under their
      // hair stretches their temples out to it.
      if (i < edge && head) return v + OWN * theirs
      if (i < edge) {
        // (Each side of the jaw moves as the two sides do on average: a head turned a little would bend it lopsided.)
        const twin = (edge - (i & ~1)) % edge | (i & 1)
        const both = (theirs + (i & 1 ? 1 : -1) * (um[twin] - ref[twin])) / 2
        return v + Math.max(-REACH, Math.min(REACH, JAW * both)) * unit((sm[i | 1] - FACE.eye[1] - 0.1 * C) / (0.3 * C))
      }
      const lid = LIDS.has(MARKS[i >> 1])
      if (pic === alt) return v + theirs
      if (cell === OPEN && lid) v = marks[SMILE][i] + WIDE * (v - marks[SMILE][i])
      // (The sample's lids on the wink are shut: theirs stay open as at rest, where this box has the eye, and `close`
      // shuts the one eye. Pressed into the sample's slit, an open eye squeezed shut never looks closed.)
      if (cell === WINK && lid) {
        const [a, b] = MARKS[i >> 1] === 33 || MARKS[i >> 1] === 133 || [160, 159, 158, 153, 145, 144].includes(MARKS[i >> 1]) ? [33, 133] : [362, 263]
        const mid = (m: number[]) => (pt(m, a)[i & 1] + pt(m, b)[i & 1]) / 2
        v = mid(sm) + ref[i] - mid(ref)
      }
      return v + (cell === OPEN && i >= MOUTH && i < MOUTH + 16 ? 0 : OWN * theirs)
    })
    // The sample's box with its head bent to that jaw line, and where a face may go on it bent along (kept in alpha).
    const flat = bc.getImageData(cell * W, 0, W, H)
    const mask = bc.getImageData(cell * W, H, W, H).data
    for (let i = 0; i < N; i++) flat.data[i * 4 + 3] = mask[i * 4]
    const px = bend(flat, sm.slice(0, edge), to.slice(0, edge))
    const may = Float32Array.from({ length: N }, (_, i) => px.data[i * 4 + 3] / 255)
    // (The sample's row leaves its open mouth out of where a face may go; their own open mouth goes there.)
    if (pic === alt) {
      const lips = to.slice(LIPS, MOUTH)
      const mid = [0, 1].map((a) => lips.reduce((t, v, i) => t + (i % 2 === a ? v : 0), 0) / (lips.length / 2))
      const ours = inside(lips.map((v, i) => mid[i % 2] + (v - mid[i % 2]) * 1.3), 3)
      for (let i = 0; i < N; i++) may[i] = Math.max(may[i], ours[i])
    }
    for (let i = 0; i < N; i++) px.data[i * 4 + 3] = 255
    // With their own hair, the sample's whole head goes, hair and ears too (a little past its edge, so no dark rim stays):
    // wherever their head is smaller, the paper shows, not a second pair of ears.
    let gone: Float32Array[] | null = null
    if (head && !flowing) {
      const [hair, person] = [await hairIn(px), await hairIn(px, 'body')]
      gone = [hair, person].map((a) => blur(a, 4).map((v) => Math.min(1, v * 3)))
    }
    // Their head down to the chin, ending there over a short way: below it the sample's neck (and long hair) carries on
    // into the body the card draws. (Faded out all the way from the lips, a turban's or hair's edge beside the jaw
    // shows as a grey smudge.)
    // (All three are theirs: a sample's lip above their nose, as on a face tipped down, would cut off all of it above.)
    const [noseY, lipY, chinY] = [pt(to, 2)[1], Math.max(pt(to, 0)[1], pt(to, 2)[1] + 0.05 * C), to[edge / 2 + 1]]
    const up = (y: number) => unit((chinY + 0.04 * C - y) / (0.1 * C))
    const jaw = inside(to.slice(0, edge), 1)
    // Their outline with a soft edge that falls inside it, so the blur fades their skin out rather than bringing in a
    // rim of the photo's background past it.
    const ring = to.slice(0, edge)
    const [ox, oy] = [0, 1].map((a) => ring.reduce((t, v, i) => t + (i % 2 === a ? v : 0), 0) / (edge / 2))
    const grow = (px: number) => ring.map((v, i) => { const [c, d] = i % 2 ? [oy, v - oy] : [ox, v - ox]; return c + d * (1 + px / Math.abs(d || 1)) })
    const outline = inside(grow(-3), 3)
    // (And a little past it, where the sample's head stays when the rest goes: paper right against their cheek shows as
    // a pale ring between it and their hair or turban.)
    const near = inside(grow(8), 3)
    const lips = to.slice(LIPS, MOUTH)
    const mid = [0, 1].map((a) => lips.reduce((t, v, i) => t + (i % 2 === a ? v : 0), 0) / (lips.length / 2))
    const mouth = cell === OPEN && pic !== alt ? { lips: inside(lips.map((v, i) => mid[i % 2] + (v - mid[i % 2]) * 1.5), 3), inner: inside(to.slice(MOUTH, MOUTH + 16), 1) } : null
    // The eye the sample shuts on the wink, shut on their own face: their upper lid (from halfway up to the brow down to
    // its lashes) is drawn down over the eye to the lower lid, so the lashes sit where the lids meet. Their own lid and
    // lashes in their own light, where the sample's shut eye on their face shows as somebody else's.
    // (A point under their lid, in their resting face's box, to the point of the photo it now shows.)
    let close: ((x: number, y: number) => number) | null = null
    if (cell === WINK) {
      const eyes: [number[], number[], number][] = [[[33, 160, 159, 158, 133], [33, 144, 145, 153, 133], 105], [[362, 385, 386, 387, 263], [362, 380, 374, 373, 263], 334]]
      const gap = ([t, l]: (typeof eyes)[0]) => pt(sm, l[2])[1] - pt(sm, t[2])[1]
      const [top, low, brow] = gap(eyes[0]) < gap(eyes[1]) ? eyes[0] : eyes[1]
      // (Their lid's edge at x, between its points.)
      const along = (ids: number[], x: number) => {
        const p = ids.map((id) => pt(um, id)).sort((a, b) => a[0] - b[0])
        for (let j = 1; j < p.length; j++) if (x <= p[j][0]) return p[j - 1][1] + ((p[j][1] - p[j - 1][1]) * (x - p[j - 1][0])) / (p[j][0] - p[j - 1][0] || 1)
        return p[p.length - 1][1]
      }
      const [x0, x1] = [Math.min(pt(um, top[0])[0], pt(um, top[4])[0]), Math.max(pt(um, top[0])[0], pt(um, top[4])[0])]
      const fold = (pt(um, brow)[1] + pt(um, top[2])[1]) / 2
      close = (x, y) => {
        if (x <= x0 || x >= x1 || y <= fold) return y
        const [t, l] = [along(top, x), along(low, x)]
        if (y >= l || l - t < 0.5) return y
        return fold + ((y - fold) * (t - fold)) / (l - fold)
      }
    }
    const warp = spline(to, um)
    const face = new Float32Array(N * 3) // their face here, in Lab
    const base = new Float32Array(N * 3) // the sample's, in Lab
    const m = new Float32Array(N) // how much of each px is theirs
    const real = new Float32Array(N) // how much of each px the photo has at all (0 off its edge)
    const hairy = new Float32Array(N) // how sure the segmenter is that it is their hair
    for (let i = 0; i < N; i++) base.set(toLab(px.data[i * 4], px.data[i * 4 + 1], px.data[i * 4 + 2]), i * 3)
    // Skin for sure on both faces: the nose and upper cheeks, from under the eyes to above the lip.
    const [from, till] = [Math.max(pt(sm, 145)[1], pt(sm, 374)[1]) + 0.04 * C, pt(sm, 0)[1] - 0.04 * C]
    const [theirs, samples]: number[][] = [[], []]
    const sure: number[] = []
    const tint = [0, 0, 0, 0] // the colour (a, b) of their skin and the sample's there, summed
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        if (!may[i] && !jaw[i] && !(head && up(y))) continue
        // Their face bent to fit.
        let [bx, by] = warp(x, y)
        if (close) by = close(bx, by)
        const [dx, dy] = [(bx - FACE.eye[0]) * k, (by - FACE.eye[1]) * k]
        const [px0, py0] = [f.x + dx * cos - dy * sin, f.y + dx * sin + dy * cos]
        const [u, v] = [Math.min(iw - 2, Math.max(0, px0)), Math.min(ih - 2, Math.max(0, py0))]
        const [u0, v0] = [Math.floor(u), Math.floor(v)]
        const [fu, fv] = [u - u0, v - v0]
        const o = v0 * iw + u0
        const mix = (a: Uint8ClampedArray, n: number, c: number) => (a[o * n + c] * (1 - fu) + a[(o + 1) * n + c] * fu) * (1 - fv) + (a[(o + iw) * n + c] * (1 - fu) + a[(o + iw + 1) * n + c] * fu) * fv
        face.set(toLab(mix(own, 4, 0), mix(own, 4, 1), mix(own, 4, 2)), i * 3)
        real[i] = u === px0 && v === py0 ? mix(own, 4, 3) / 255 : 0
        hairy[i] = mix(fringe, 1, 0) / 255
        // Inside the face it is theirs (with the sample's hair, not where their own hair falls over it: the sample's
        // skin or hair shows there instead); with their own hair, so is all of them above the chin.
        // (Only inside their own outline: past it a turned face would bring the background, an ear or an earring.)
        const skinned = may[i] * real[i] * outline[i] * (head ? 1 : 1 - mix(fringe, 1, 0) / 255)
        // (No wider than a head with a turban or a veil on it: someone standing close must not come along.)
        // (Below the ears only their hair and jaw: their collar and shoulders beside the chin are not the sample's.)
        const side = Math.max(outline[i], mix(fringe, 1, 0) / 255, unit((noseY - y) / (lipY - noseY)))
        m[i] = Math.max(skinned, head ? real[i] * unit((mix(body, 1, 0) / 255 - 0.5) / 0.35) * up(y) * side * unit((1.3 * C - Math.abs(x - FACE.eye[0])) / (0.12 * C)) : 0)
        if (skinned > 0.9 && y > from && y < till) {
          sure.push(i)
          theirs.push(face[i * 3])
          samples.push(base[i * 3])
          for (let c = 0; c < 2; c++) {
            tint[c] += face[i * 3 + 1 + c]
            tint[2 + c] += base[i * 3 + 1 + c]
          }
        }
      }
    // Their own skin colour as the photo shows it, only nudged part of the way toward the sample's lightness.
    // Recolouring it all the way makes it look painted.
    const n = sure.length || 1
    let mine = [skin(theirs)[0], tint[0] / n, tint[1] / n]
    if (!cell) skin0 = mine
    // Their open-mouthed photo's skin in the first one's colours, so the face does not change colour as the video plays.
    // (Only the skin: hair, a beard or lips taking the skin's change turn red on a black and white photo.)
    if (pic === alt) {
      for (let i = 0; i < N; i++) {
        if (!m[i]) continue
        const w = unit((SKIN - Math.hypot((face[i * 3] - mine[0]) / 2, face[i * 3 + 1] - mine[1], face[i * 3 + 2] - mine[2])) / 8)
        for (let c = 0; c < 3; c++) face[i * 3 + c] += w * (skin0[c] - mine[c])
      }
      mine = skin0
    }
    const its = [skin(samples)[0], tint[2] / n, tint[3] / n]
    const shift = [(1 - TOWARD) * (mine[0] - its[0]), mine[1] - its[1], mine[2] - its[2]]
    if (!cell) tone = [...its, ...shift]
    // How surely a colour is skin: how near it is to that face's own skin. Tells skin from hair, a beard, brows, eyes,
    // lips, clothes and paper.
    const skinny = (lab: Float32Array, i: number, ref: number[]) => unit((SKIN - Math.hypot((lab[i * 3] - ref[0]) / 2, lab[i * 3 + 1] - ref[1], lab[i * 3 + 2] - ref[2])) / 8)
    // Under a beard the neck is in shade: the sample's bare neck right under a dark chin shows as a pale strip.
    const chinPx = Array.from({ length: N }, (_, i) => i).filter((i) => jaw[i] > 0.5 && real[i] && i > (chinY - 0.12 * C) * W)
    const bearded = unit((mine[0] - 8 - chinPx.reduce((t, i) => t + face[i * 3], 0) / (chinPx.length || 1)) / 15)
    const shade = 24 * bearded
    // A beard runs right to their jaw line with a clean edge: faded out like skin, it smears into the sample's jaw.
    // (Told by patch, not px by px: lighter hairs in it would let the sample's skin through as streaks. Only under a
    // dark chin: on a bare face, hair falling beside the cheek would count.)
    const below = Math.round(pt(sm, 2)[1]) * W
    const beard = blur(Float32Array.from({ length: N }, (_, i) => (i > below && jaw[i] && real[i] ? (1 - skinny(face, i, mine)) * unit((mine[0] - 8 - face[i * 3]) / 10) : 0)), 3)
    for (let i = below; i < N; i++) m[i] = Math.max(m[i], outline[i] * real[i] * Math.min(1, 2 * bearded * beard[i]))
    // An open mouth: their own lips around it, and inside them the sample's mouth (teeth, tongue), toned below.
    if (mouth) for (let i = 0; i < N; i++) if (mouth.lips[i] || mouth.inner[i]) m[i] = Math.max(m[i], mouth.lips[i] * real[i]) * (1 - mouth.inner[i])
    // The light on a face: its skin's colour spread wide, with everything that is not skin left out (so a beard or a
    // dark brow does not read as shadow). `lab` over `w` (how much each px counts) as [L, a, b, how much skin is near].
    // Read twice: at LIGHT, and four times as wide where there is too little skin near for that (the forehead under
    // the sample's hair, beside their temples), so the photo's own light is taken off all of their face and no seam
    // shows where the narrow reading runs out. Gives [L, a, b] per px and how surely it is known (0 to 1).
    const light = (lab: Float32Array, w: Float32Array) => {
      const sums = (r: number) => [...[0, 1, 2].map((c) => blur(w.map((v, i) => v * lab[i * 3 + c]), r)), blur(Float32Array.from(w), r)]
      const [tight, wide] = [sums(LIGHT), sums(LIGHT * 4)]
      const at = new Float32Array(N * 3)
      const sure = new Float32Array(N)
      for (let i = 0; i < N; i++) {
        // (Next to nothing known is nothing: the blur's running sums drift a little, and that over a near-zero weight
        // turns a patch black.)
        const [a, b] = [unit((tight[3][i] - 0.005) / 0.045), unit((wide[3][i] - 0.002) / 0.02)]
        // (With no wide reading, the narrow one counts in full: as a part it would read as shade.)
        const t = b ? a : a && 1
        for (let c = 0; c < 3; c++) at[i * 3 + c] = (t && (t * tight[c][i]) / tight[3][i]) + (b && ((1 - t) * wide[c][i]) / wide[3][i])
        sure[i] = Math.max(a, b)
      }
      return [at, sure] as const
    }
    const lit = light(face, m.map((v, i) => v * skinny(face, i, mine)))
    // With their own hair on, its shade on their forehead and temples is theirs too: taken off, the skin right under
    // their hairline turns pale (the sample's light there has none of their hair over it). So near their hair only
    // the overall change of light is made, not the sample's light and shade.
    const kept = head ? blur(hairy, LIGHT).map((v) => Math.min(1, 1.5 * v)) : null
    const lamp = light(base, m.map((_, i) => skinny(base, i, its)))
    // The sample's own skin around their face (ears, neck, the forehead's edge) turned to their skin's tone, so face
    // and surroundings read as one person; its own light and shade stay. The inside of an open mouth goes part of the
    // way with it.
    // (Not on a drawn couple: its paper is nearly the colour of its drawn skin, so the paper would be toned too.)
    for (let i = 0; i < N && !ink; i++) {
      if (m[i] > 0.99) continue
      // (Right under the chin the neck counts as skin more readily: lit from above, it is paler than the face.)
      const band = (1 - jaw[i]) * unit(1 - Math.abs(i / W - chinY - 0.05 * C) / (0.2 * C))
      const pale = band && unit((18 - Math.hypot((base[i * 3] - its[0]) / 5, base[i * 3 + 1] - its[1], base[i * 3 + 2] - its[2])) / 5)
      const w = Math.max(skinny(base, i, its), pale, mouth ? 0.6 * mouth.inner[i] : 0)
      if (!w) continue
      // (Skin in shadow, under the hair's edge, takes less of the colour: the full change there turns it red.)
      const dim = w * Math.min(1, base[i * 3] / its[0])
      const rgb = toRgb(Math.min(100, Math.max(0, base[i * 3] + w * shift[0] - w * shade * band)), base[i * 3 + 1] + dim * shift[1], base[i * 3 + 2] + dim * shift[2])
      for (let c = 0; c < 3; c++) px.data[i * 4 + c] = rgb[c]
    }
    // Paper where the sample's head was, the box's own top left corner tiled back and forth. Inside their outline the
    // sample's stays: its open mouth shows there. So does its chin and neck below the lips, which their own chin fades onto
    // (paper there shows as a pale ring under it); its hair goes right down to their chin, as a fading strip of it
    // beside their jaw shows as a grey smudge under a turban.
    // ponytail: takes that corner for bare paper, true of every sample so far; pick the patch per design if one is not.
    if (gone) {
      const [tw, th] = [48, 32]
      const tile = (v: number, size: number) => 4 + ((v %= 2 * size) < size ? v : 2 * size - 1 - v)
      const paper = px.data.slice(0, (th + 4) * W * 4)
      for (let y = 0, i = 0; y < H; y++)
        for (let x = 0; x < W; x++, i++) {
          const e = Math.max(gone[0][i] * unit((chinY - y) / (0.08 * C)), gone[1][i] * unit((chinY - y) / (chinY - lipY))) * (1 - near[i])
          if (e) for (let c = 0; c < 3; c++) px.data[i * 4 + c] += e * (paper[(tile(y, th) * W + tile(x, tw)) * 4 + c] - px.data[i * 4 + c])
        }
    }
    // Their face as fine as the sample's: a phone photo is far crisper than a frame of the video, and a crisp face on
    // a soft head shows as pasted on. Fine detail is turned down (or up, for a small photo) to the sample's.
    const fine = (lab: Float32Array) => {
      const soft = blur(Float32Array.from({ length: N }, (_, i) => lab[i * 3]), 2)
      return [soft, Math.sqrt(sure.reduce((t, i) => t + (lab[i * 3] - soft[i]) ** 2, 0) / n)] as const
    }
    const [soft, grain] = fine(face)
    const crisp = Math.min(1 + SHARP, Math.max(FINE, fine(base)[1] / (grain || 1)))
    // Their face under the sample's light: the photo's own light and shade (a lamp to one side, a colour cast) is
    // taken off and the sample's put on, around their skin's own tone, so nothing changes across the face's edge.
    for (let i = 0; i < N; i++) {
      if (!m[i]) continue
      const known = Math.min(lit[1][i], lamp[1][i])
      // Colour is relit only on skin: a beard or a lip under the sample's skin's colour would turn grey.
      const on = [known, known * skinny(face, i, mine), known * skinny(face, i, mine)]
      const lab = [0, 1, 2].map((c) => face[i * 3 + c] + shift[c] + (1 - on[c]) * (its[c] - mine[c]) + on[c] * (its[c] - mine[c] + (1 - (kept?.[i] ?? 0)) * (lamp[0][i * 3 + c] - lit[0][i * 3 + c] - its[c] + mine[c])))
      lab[0] += (crisp - 1) * (face[i * 3] - soft[i])
      const rgb = toRgb(Math.min(100, Math.max(0, lab[0])), lab[1], lab[2])
      for (let c = 0; c < 3; c++) px.data[i * 4 + c] += m[i] * (rgb[c] - px.data[i * 4 + c])
    }
    if (ink) illustrate(px, m, toRgb(its[0], its[1], its[2]))
    oc.putImageData(px, cell * W, 0)
  }
  // small: their face is fewer px across in the photo than the card shows it, so it will look soft.
  // turned: the face is turned well to one side, so its far cheek is stretched across the sample's.
  return { url: out.toDataURL('image/jpeg', 0.92), small: at.w < FACE.cheek / 2, turned: turned > 0.3, own: head, whole, tone }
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
// full-length photo is searched in overlapping squares, smaller and smaller, and the biggest face found wins. crowd:
// someone else's face nearly as big is in the photo too.
async function locate(photo: HTMLCanvasElement) {
  const short = Math.min(photo.width, photo.height)
  for (const part of [1, 0.6, 0.4, 0.25]) {
    const side = short * part
    const step = side / 2
    let best: { x: number; y: number; w: number } | null = null
    const seen: number[][] = []
    for (let y = 0; y + side <= photo.height + 1; y += step)
      for (let x = 0; x + side <= photo.width + 1; x += step) {
        const f = await findFace(crop(photo, x, y, side, 512 / side))
        if (!f) continue
        for (const [fx, fy, fw] of [[f.x, f.y, f.w], ...f.others]) seen.push([x + (fx * side) / 512, y + (fy * side) / 512, (fw * side) / 512])
        const w = (f.w * side) / 512
        if (w > (best?.w ?? 0)) best = { x: x + (f.x * side) / 512, y: y + (f.y * side) / 512, w }
      }
    if (best) {
      const b = best
      return { ...b, crowd: seen.some(([x, y, w]) => Math.hypot(x - b.x, y - b.y) > b.w && w > 0.6 * b.w) }
    }
  }
  return null
}

// Clears every patch of the mask much smaller than the biggest (background specks the segmenter kept), so they do not
// get a sticker edge of their own or widen the crop. Two people standing apart are both kept.
function dropSpecks(d: ImageData) {
  const { width: w, height: h, data } = d
  const label = new Int32Array(w * h)
  const stack = new Int32Array(w * h)
  const sizes = [0]
  for (let p = 0; p < w * h; p++) {
    if (label[p] || data[p * 4 + 3] < 10) continue
    const id = sizes.length
    let [top, n] = [0, 0]
    stack[top++] = p
    label[p] = id
    while (top) {
      const q = stack[--top]
      n++
      const [x, y] = [q % w, Math.floor(q / w)]
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy]
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const r = ny * w + nx
          if (!label[r] && data[r * 4 + 3] >= 10) {
            label[r] = id
            stack[top++] = r
          }
        }
    }
    sizes.push(n)
  }
  let big = 0
  for (const v of sizes) if (v > big) big = v
  for (let p = 0; p < w * h; p++) if (label[p] && sizes[label[p]] < big * 0.05) data[p * 4 + 3] = 0
}

// A die-cut sticker edge round a cut-out, as the Tic Tac Toe samples have it: a thick white band hugging the person and
// a thin, soft dusty-rose line outside it, both following their outline (and closing straight across where the photo
// cut them off), with even room on every side so neither is clipped. Widths are the samples' own, as a share of the
// cut-out's longer side. Drawn on canvas (no CSS filter), so Safari and every export show it alike.
function dieCut(cut: HTMLCanvasElement) {
  const S = Math.max(cut.width, cut.height)
  const white = Math.max(3, Math.round(S * 0.016))
  const line = Math.max(2, Math.round(S * 0.011))
  const pad = white + line + Math.max(2, Math.round(S * 0.008))
  const out = canvas(cut.width + 2 * pad, cut.height + 2 * pad)
  // The cut-out grown by r all round (stamped round two circles), smoothed (drawn small and back) and its edge pulled
  // tight again, so stray hairs round off instead of poking out as spikes; filled with one colour.
  const band = (r: number, color: string, soft: number) => {
    const b = canvas(out.width, out.height)
    const bc = b.getContext('2d')!
    for (const rr of [r, r / 2]) {
      const n = Math.ceil((2 * Math.PI * rr) / 1.5)
      for (let i = 0; i < n; i++) bc.drawImage(cut, pad + Math.cos((2 * Math.PI * i) / n) * rr, pad + Math.sin((2 * Math.PI * i) / n) * rr)
    }
    bc.drawImage(cut, pad, pad)
    const f = Math.max(2, Math.round(r / 3))
    const small = canvas(Math.ceil(b.width / f), Math.ceil(b.height / f))
    const sc = small.getContext('2d')!
    sc.imageSmoothingQuality = 'high'
    sc.drawImage(b, 0, 0, small.width, small.height)
    bc.clearRect(0, 0, b.width, b.height)
    bc.imageSmoothingQuality = 'high'
    bc.drawImage(small, 0, 0, b.width, b.height)
    const d = bc.getImageData(0, 0, b.width, b.height)
    for (let i = 3; i < d.data.length; i += 4) {
      const t = Math.min(1, Math.max(0, (d.data[i] / 255 - 0.5 + soft) / (2 * soft)))
      d.data[i] = Math.round(t * t * (3 - 2 * t) * 255)
    }
    bc.putImageData(d, 0, 0)
    bc.globalCompositeOperation = 'source-in'
    bc.fillStyle = color
    bc.fillRect(0, 0, b.width, b.height)
    return b
  }
  const oc = out.getContext('2d')!
  oc.drawImage(band(white + line, '#b9706b', 0.3), 0, 0)
  oc.drawImage(band(white, '#ffffff', 0.12), 0, 0)
  oc.drawImage(cut, pad, pad)
  return out
}

// The people in a photo cut out of it (a sticker photo): a transparent image of the photo's people, cropped to them, at
// most `max` px on its longer side. Runs in the browser with the same selfie segmenter as the faces, so the photo
// never leaves the phone. Throws 'no-person' when it finds nobody. die: also clear the specks the segmenter left in the
// background, soften the cut a little and paint a die-cut sticker edge round them (dieCut), as the design's own samples
// have it (Tic Tac Toe), so the card shows it the same in the editor, the PDF, the image and the video.
export async function cutOut(file: Blob, max = 720, die = false) {
  const img = await openPhoto(file, 1600)
  const mask = await hairOf(img, 'body')
  // The mask stretched over the photo, its soft edge pulled tight so the cut-out has a clean line.
  const m = canvas(img.width, img.height)
  const mc = m.getContext('2d')!
  mc.imageSmoothingQuality = 'high'
  mc.drawImage(mask, 0, 0, m.width, m.height)
  const d = mc.getImageData(0, 0, m.width, m.height)
  for (let i = 3; i < d.data.length; i += 4) {
    const t = Math.min(1, Math.max(0, (d.data[i] / 255 - 0.4) / 0.2))
    d.data[i] = Math.round(t * t * (3 - 2 * t) * 255)
  }
  if (die) dropSpecks(d)
  let [x0, y0, x1, y1, n] = [m.width, m.height, 0, 0, 0]
  for (let p = 0; p < m.width * m.height; p++) {
    if (d.data[p * 4 + 3] <= 127) continue
    const [x, y] = [p % m.width, Math.floor(p / m.width)]
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
    n++
  }
  if (n < m.width * m.height * 0.02) throw new Error('no-person')
  mc.putImageData(d, 0, 0)
  const c = canvas(img.width, img.height)
  const cc = c.getContext('2d')!
  cc.drawImage(img, 0, 0)
  cc.globalCompositeOperation = 'destination-in'
  if (die) {
    // A slightly feathered edge (the mask drawn at half size and back), so hair does not cut out jagged.
    const half = canvas(Math.ceil(m.width / 2), Math.ceil(m.height / 2))
    const hc = half.getContext('2d')!
    hc.imageSmoothingQuality = 'high'
    hc.drawImage(m, 0, 0, half.width, half.height)
    cc.imageSmoothingQuality = 'high'
    cc.drawImage(half, 0, 0, m.width, m.height)
  } else cc.drawImage(m, 0, 0)
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1]
  const k = Math.min(1, max / Math.max(w, h))
  const cut = canvas(Math.round(w * k), Math.round(h * k))
  cut.getContext('2d')!.drawImage(c, x0, y0, w, h, 0, 0, cut.width, cut.height)
  const out = die ? dieCut(cut) : cut
  const webp = out.toDataURL('image/webp', 0.85)
  if (webp.startsWith('data:image/webp')) return webp
  // Safari cannot encode WebP: a PNG with alpha is large, so keep it small enough for a saved draft.
  const png = out.toDataURL('image/png')
  if (png.length < 700_000 || Math.max(out.width, out.height) <= 360) return png
  const s2 = canvas(Math.round(out.width / 2), Math.round(out.height / 2))
  s2.getContext('2d')!.drawImage(out, 0, 0, s2.width, s2.height)
  return s2.toDataURL('image/png')
}
