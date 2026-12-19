// Procedural "film photos" and polaroid cards (canvas), shared by the 3D scene and the pinned quiz polaroids.
export const PALETTES = [
  ['#f7b45f', '#7a3b2e', '#ffe2a8'], ['#ffd9a0', '#3d2a4a', '#fff1c9'], ['#9cc4d6', '#2a3f5a', '#e6f4ff'],
  ['#f08a5d', '#4a2040', '#ffd0a0'], ['#e8c27a', '#2f4a3a', '#fff0c0'], ['#ffc2a2', '#6b3a5a', '#ffe9dc'],
];
const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);

/** A defocused golden-hour frame: sky gradient, a warm sun glow, bokeh discs, soft silhouettes of two heads, grain, vignette. */
export function photo(seed, w = 400, h = 400, people = true) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), r = rng(seed * 7919 + 13);
  const [a, b, glow] = PALETTES[seed % PALETTES.length];
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const sx = w * (0.2 + r() * 0.6), sy = h * (0.25 + r() * 0.2), sg = x.createRadialGradient(sx, sy, 0, sx, sy, w * 0.7);
  sg.addColorStop(0, glow); sg.addColorStop(0.25, glow + '99'); sg.addColorStop(1, 'transparent'); x.fillStyle = sg; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const cx = r() * w, cy = h * (0.15 + r() * 0.6), rad = w * (0.025 + r() * 0.07), d = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    d.addColorStop(0, glow + '55'); d.addColorStop(0.85, glow + '40'); d.addColorStop(1, 'transparent'); x.fillStyle = d; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
  }
  if (people) {
    x.fillStyle = b + 'e6'; const base = h * 0.98;
    for (const [px, k] of [[0.38 + r() * 0.06, 1], [0.58 + r() * 0.06, 0.92]]) {
      const cx = w * px, s = w * 0.1 * k;
      x.beginPath(); x.ellipse(cx, base - h * 0.5, s * 0.95, s * 1.15, 0, 0, 7); x.fill();
      x.beginPath(); x.moveTo(cx - s * 2.2, base + 4); x.quadraticCurveTo(cx - s * 2, base - h * 0.34, cx, base - h * 0.36); x.quadraticCurveTo(cx + s * 2, base - h * 0.34, cx + s * 2.2, base + 4); x.fill();
    }
  }
  const v = x.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.78); v.addColorStop(0, 'transparent'); v.addColorStop(1, 'rgba(20,8,0,.5)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w * 14; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,240,220' : '0,0,0'},${0.03 + r() * 0.05})`; x.fillRect(r() * w, r() * h, 1.5, 1.5); }
  return c;
}

/** A full polaroid card, 440x535 (5 px per mm): cream frame, the photo at the top, a handwritten caption below. */
export function polaroid(seed, caption = '', { img, people = true, font = 'Caveat' } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: 440, height: 535 }), x = c.getContext('2d');
  x.fillStyle = '#f6f0e4'; x.fillRect(0, 0, 440, 535);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${i % 2 ? '120,90,50' : '255,255,255'},.05)`; x.fillRect(Math.random() * 440, Math.random() * 535, 2, 2); }
  x.drawImage(img || photo(seed, 395, 395, people), 22, 30, 395, 395);
  x.fillStyle = '#3b2a20'; x.textAlign = 'center'; x.font = `38px ${font}, cursive`; x.fillText(caption, 220, 486, 380);
  return c;
}
