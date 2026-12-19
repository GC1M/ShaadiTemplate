"""Measure the sample couple's faces on a design whose couple are photo heads the family can swap their own faces
onto (src/card/faces.ts), from the running dev server (npm run dev, port 5173):

    python3 scripts/faces.py shehar-sketch 138,479,49 368,470,51 150,340,45 359,333,47

The numbers say roughly where each face is (x, y of the eyes' midpoint and the cheek-to-cheek width): bride then groom
on the still (1.jpg, in 540 px wide story px), then bride and groom on the print art (1-print.jpg, in 540 px wide px).
Every frame of 1.mp4 is measured with the same face landmarker the family's photos go through. It writes
public/templates/<folder>/face-<n>.jpg (each person's face in a row of FACE boxes: the still, the print art, then
smiling, winking and open-mouthed from the video, with where a family's face may go under each), faces.json (every
box's points) and src/card/faces/<folder>.ts (where the faces sit on the still, the print art and through the video).
A folder with a slash (site-art/shehar-sketch) is under public/ itself, a website's art; FACES_STILL and FACES_PRINT
name the two pictures (default 1.jpg and 1-print.jpg) and FACES_TS the src/card/faces file. A page with no 1.mp4 is a still.
Needs Playwright for Python and Google Chrome.
"""

import base64
import json
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
MEASURE = """async ({ folder, near, files }) => {
  const F = await import('/src/card/faces.ts')
  const { FACE } = await import('/src/card/designs.tsx')
  const [W, H] = [FACE.w, FACE.h]
  const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const base = folder.includes('/') ? `/${folder}/` : `/templates/${folder}/`
  const mark = (m, id) => [m[F.MARKS.indexOf(id) * 2], m[F.MARKS.indexOf(id) * 2 + 1]]
  // The face near [x, y, w] (px of `src`): where it is, its points in a FACE box, and which expression it wears
  // (2 smiling, 3 one eye shut, 4 mouth open).
  const measure = async (src, [x, y, w]) => {
    const side = w * 3.4
    const [left, top, k] = [x - side / 2, y - side * 0.45, 512 / side]
    const c = cv(512, 512)
    c.getContext('2d').drawImage(src, left, top, side, side, 0, 0, 512, 512)
    const f = await F.findFace(c)
    if (!f) return null
    const marks = F.cellMarks(f)
    const gap = (a, b) => mark(marks, b)[1] - mark(marks, a)[1]
    const eyes = [gap(159, 145), gap(386, 374)]
    const look = Math.min(...eyes) < 0.55 * Math.max(...eyes) ? 3 : gap(13, 14) > 0.35 * (mark(marks, 308)[0] - mark(marks, 78)[0]) ? 4 : 2
    return { c, f, marks, look, pos: [left + f.x / k, top + f.y / k, f.w / k, (f.ang * 180) / Math.PI] }
  }
  // A measured face as its FACE box and, white on black, where a family's face may go on it: inside the outline
  // (lower on the forehead, where a fringe, a veil or a turban may sit), off the sample's hair, and around an open mouth, which
  // stays the sample's (a smile pulled open looks wrong).
  const box = async (m) => {
    const hair = F.toCell(await F.hairOf(m.c), m.f, 512)
    const shape = cv(W, H)
    const s = shape.getContext('2d')
    const oval = Array.from({ length: 36 }, (_, i) => [m.marks[i * 2], m.marks[i * 2 + 1]])
    const brow = Math.min(...[70, 63, 105, 66, 107, 336, 296, 334, 293, 300].map((id) => mark(m.marks, id)[1]))
    const [cx, cy] = [0, 1].map((a) => oval.reduce((t, p) => t + p[a], 0) / 36)
    s.fillStyle = '#fff'
    s.beginPath()
    for (let [x, y] of oval) {
      if (y < brow) y = brow + (y - brow) * 0.6
      s.lineTo(cx + (x - cx) * 0.9, cy + (y - cy) * 0.92)
    }
    s.fill()
    s.globalCompositeOperation = 'destination-out'
    s.drawImage(hair, 0, 0)
    if (m.look === 4) {
      s.beginPath()
      const lips = [61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91].map((id) => mark(m.marks, id))
      const [lx, ly] = [0, 1].map((a) => lips.reduce((t, p) => t + p[a], 0) / 12)
      for (const [x, y] of lips) s.lineTo(lx + (x - lx) * 1.15, ly + (y - ly) * 1.15)
      s.fill()
    }
    const mask = cv(W, H)
    const g = mask.getContext('2d')
    g.fillRect(0, 0, W, H)
    g.filter = `blur(${FACE.cheek / 28}px)`
    g.drawImage(shape, 0, 0)
    return [F.toCell(m.c, m.f), mask]
  }
  const image = async (file) => {
    const i = new Image()
    i.src = base + file
    await i.decode()
    const c = cv(i.naturalWidth, i.naturalHeight)
    c.getContext('2d').drawImage(i, 0, 0)
    return c
  }
  const round = (a) => a.map((n) => Math.round(n * 10) / 10)
  const boxes = [[], []] // per person: the measured face in each box
  const out = { still: [], print: [], track: [], looks: '' }
  for (const [name, file, from] of [['still', files[0], 0], ['print', files[1], 2]]) {
    const src = await image(file)
    const k = src.width / 540
    for (const i of [0, 1]) {
      const m = await measure(src, near[from + i].map((n) => n * k))
      if (!m) throw new Error(`no face ${i} in ${file}`)
      boxes[i].push(m)
      out[name].push(round([...m.pos.slice(0, 3).map((n) => n / k), m.pos[3], from / 2]))
    }
  }
  const v = document.createElement('video')
  v.muted = true
  v.src = base + '1.mp4'
  // A page with no video (a still): only the still and the print art are measured.
  const still = !(await fetch(v.src, { method: 'HEAD' }).then((r) => r.ok && r.headers.get('content-type').startsWith('video')))
  if (!still) await new Promise((r) => (v.onloadeddata = r))
  const k = v.videoWidth / 540
  const frame = cv(v.videoWidth, v.videoHeight)
  let last = out.still.map((p) => p.slice(0, 3).map((n) => n * k))
  const frames = still ? 0 : Math.round(v.duration * 30)
  for (let n = 0; n < frames; n++) {
    v.currentTime = (n + 0.5) / 30
    await new Promise((r) => (v.onseeked = r))
    frame.getContext('2d').drawImage(v, 0, 0)
    const ms = [await measure(frame, last[0]), await measure(frame, last[1])]
    if (!ms[0] || !ms[1]) continue
    last = ms.map((m) => m.pos.slice(0, 3))
    out.looks += ms.map((m) => m.look).join('') + ' '
    const was = out.track.at(-1)
    const now = ms.map((m, i) => {
      // Past the couple's entrance each expression's box is the first frame that wears it.
      if (n > 40) boxes[i][m.look] ??= m
      const p = round([...m.pos.slice(0, 3).map((a) => a / k), m.pos[3], boxes[i][m.look] ? m.look : 2])
      // A still stretch of the video measures a hair differently frame to frame: it keeps its first measure.
      const q = was?.[i + 1]
      return q && q[4] === p[4] && Math.abs(q[0] - p[0]) < 0.5 && Math.abs(q[1] - p[1]) < 0.5 && Math.abs(q[2] - p[2]) < 0.9 && Math.abs(q[3] - p[3]) < 0.9 ? q : p
    })
    if (!was || now[0] !== was[1] || now[1] !== was[2]) out.track.push([out.track.length ? n : 0, ...now])
  }
  out.still_only = still
  out.marks = []
  out.sample = []
  for (const mine of boxes) {
    if (!still) for (let b = 2; b < 5; b++) mine[b] ??= mine[2]
    const row = cv(W * mine.length, H * 2)
    for (const [b, m] of mine.entries()) {
      const [px, mask] = await box(m)
      row.getContext('2d').drawImage(px, b * W, 0)
      row.getContext('2d').drawImage(mask, b * W, H)
    }
    out.sample.push(row.toDataURL('image/jpeg', 0.92).split(',')[1])
    out.marks.push(mine.map((m) => round(m.marks)))
  }
  return out
}"""


def main(folder, *near):
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')  # the installed Google Chrome
        page = browser.new_page()
        page.goto(os.environ.get('FACES_URL', 'http://localhost:5173/'))
        got = page.evaluate(MEASURE, {'folder': folder, 'near': [[float(n) for n in a.split(',')] for a in near], 'files': [os.environ.get('FACES_STILL', '1.jpg'), os.environ.get('FACES_PRINT', '1-print.jpg')]})
        browser.close()
    print('expressions by frame (bride, groom):', got['looks'])
    only = got['still_only']
    art = ROOT / 'public' / folder if '/' in folder else ROOT / 'public/templates' / folder
    for i, jpg in enumerate(got['sample']):
        (art / f'face-{i}.jpg').write_bytes(base64.b64decode(jpg))
    (art / 'faces.json').write_text(json.dumps(got['marks'], separators=(',', ':')))
    ts = ROOT / 'src/card/faces' / f"{os.environ.get('FACES_TS') or folder}.ts"
    fade = re.search(r'fade: (\[[^\]]*\])', ts.read_text()).group(1) if ts.exists() else '[150, 520]'
    row = lambda r: json.dumps(r, separators=(',', ':'))
    track = '\n'.join(f'  {row(t)},' for t in got['track'])
    video = '' if only else f'  video: {{ fps: 30, fade: {fade}, track: [\n{track}\n  ] }},\n'
    ts.write_text(f"""import type {{ Faces }} from '../designs'

// The sample couple's faces in this design, measured by scripts/faces.py with MediaPipe's face landmarker (the same
// model the family's photos go through, faces.ts): bride first, then groom. Each is [x, y, width, tilt, box]: the
// midpoint of the eyes and the cheek-to-cheek width in story px (the print art's own 540 x 756 px for print), tilt in
// degrees, and which box of face-<n>.jpg it wears (0 the still, 1 the print art, 2 smiling, 3 winking, 4 mouth open).
// The video's track is [frame, bride, groom] at every frame (30 a second) either of them moves or changes expression;
// fade: the couple fades in over the video's first two thirds of a second.
const at = (file: string) => `${{import.meta.env.BASE_URL}}{'' if '/' in folder else 'templates/'}{folder}/${{file}}`
export const faces: Faces = {{
  sample: [at('face-0.jpg'), at('face-1.jpg')],
  marks: at('faces.json'),
  still: {row(got['still'])},
  print: {row(got['print'])},
{video}}}
""")
    print(f"{len(got['track'])} track entries")


if __name__ == '__main__':
    main(*sys.argv[1:])
