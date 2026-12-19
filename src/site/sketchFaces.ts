import { FACE } from '../card/designs'
import { faces } from '../card/faces/shehar-sketch-site'

// The family's faces on Shehar Sketch's cover drawing (public/site-art/shehar-sketch/mandap.webp): each face is made
// the same way as on the card (card/faces.ts, drawn into the sketch style), then set over the drawn couple with
// the same placing and edge fade as Card.tsx, and the finished drawing is the couple's own cover photo.

// A person's photo to a row of FACE boxes wearing their face on the sample's (a JPEG data URL).
export async function faceRow(file: File, who: 0 | 1) {
  const [{ swapFace }, marks] = await Promise.all([import('../card/faces'), fetch(faces.marks).then((r) => r.json())])
  return (await swapFace(file, faces.sample[who], marks[who], false, undefined, true)).url
}

const load = async (src: string) => {
  const i = new Image()
  i.src = src
  await i.decode()
  return i
}

// The cover drawing with each given face row (bride, groom; either may be missing) set on it, as a JPEG file.
export async function sketchCover(rows: (string | undefined)[]) {
  const art = await load(`${import.meta.env.BASE_URL}site-art/shehar-sketch/mandap.webp`)
  const out = Object.assign(document.createElement('canvas'), { width: art.naturalWidth, height: art.naturalHeight })
  const g = out.getContext('2d')!
  g.drawImage(art, 0, 0)
  const k = art.naturalWidth / 540
  for (const [i, [x, y, fw, tilt, box = 0]] of faces.still.entries()) {
    if (!rows[i]) continue
    const row = await load(rows[i]!)
    const cell = Object.assign(document.createElement('canvas'), { width: FACE.w, height: FACE.h })
    const c = cell.getContext('2d')!
    c.drawImage(row, box * FACE.w, 0, FACE.w, FACE.h, 0, 0, FACE.w, FACE.h)
    // The face fades out at its box's edges (as Card.tsx's mask does): well below the chin, where the neck meets the body.
    c.globalCompositeOperation = 'destination-in'
    for (const [dx, dy, stops] of [[1, 0, [[0, 0], [FACE.fade.x[0], 1], [FACE.fade.x[1], 1], [100, 0]]], [0, 1, [[0, 0], [FACE.fade.y[0], 1], [FACE.fade.y[1], 1], [100, 0]]]] as const) {
      const grad = c.createLinearGradient(0, 0, dx * FACE.w, dy * FACE.h)
      for (const [at, a] of stops) grad.addColorStop(at / 100, `rgba(0,0,0,${a})`)
      c.fillStyle = grad
      c.fillRect(0, 0, FACE.w, FACE.h)
    }
    g.save()
    g.translate(x * k, y * k)
    g.rotate((tilt * Math.PI) / 180)
    const s = (fw / FACE.cheek) * k
    g.scale(s, s)
    g.drawImage(cell, -FACE.eye[0], -FACE.eye[1])
    g.restore()
  }
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.92))
  if (!blob) throw new Error('no-image')
  return new File([blob], 'shehar-sketch-cover.jpg', { type: 'image/jpeg' })
}
