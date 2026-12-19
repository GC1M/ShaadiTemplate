// Procedural art for the lagna scenes, drawn on canvases: the antarpat cloth, the rangoli, paithani silk, rice and coconut husk.
import * as THREE from 'three';
import { canvas2d, srgb, rnd } from './kit.js';

const TAU = Math.PI * 2;
const MR = '"Tiro Devanagari Marathi", "Kohinoor Devanagari", "Noto Serif Devanagari", serif';
export const loadFonts = () => Promise.race([document.fonts.load(`400 60px ${MR}`).then(() => document.fonts.load(`italic 400 60px ${MR}`)), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});

/* ---------------- shared motifs ---------------- */

function swastik(g, x, y, s, col) {
  g.save(); g.translate(x, y); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * 0.17; g.lineCap = 'butt'; g.lineJoin = 'miter';
  for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s); g.lineTo(s * 0.62, -s); g.stroke(); }
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.beginPath(); g.arc(dx * s * 0.52, dy * s * 0.52, s * 0.095, 0, TAU); g.fill(); }
  g.restore();
}
function lotus(g, x, y, r, petals, col, line) {
  g.save(); g.translate(x, y); g.fillStyle = col; g.strokeStyle = line; g.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i < petals; i++) {
    g.rotate(TAU / petals); g.beginPath(); g.moveTo(0, -r * 0.15); g.quadraticCurveTo(r * 0.3, -r * 0.6, 0, -r); g.quadraticCurveTo(-r * 0.3, -r * 0.6, 0, -r * 0.15); g.fill(); g.stroke();
  }
  g.restore();
}
/** A small peacock with a fanned tail, standing at x, y (its feet), s tall. */
function mor(g, x, y, s, body, eye) {
  g.save(); g.translate(x, y);
  g.lineCap = 'round';
  for (let k = -4; k <= 4; k++) {
    const a = -Math.PI / 2 + k * 0.3, fx = Math.cos(a) * s * 0.78, fy = -s * 0.28 + Math.sin(a) * s * 0.78;
    g.strokeStyle = '#e6b84a'; g.lineWidth = s * 0.02; g.beginPath(); g.moveTo(0, -s * 0.28); g.lineTo(fx, fy); g.stroke();
    g.save(); g.translate(fx, fy); g.rotate(a + Math.PI / 2);
    g.fillStyle = eye; g.beginPath(); g.ellipse(0, 0, s * 0.085, s * 0.12, 0, 0, TAU); g.fill();
    g.fillStyle = '#e6b84a'; g.beginPath(); g.ellipse(0, 0, s * 0.05, s * 0.075, 0, 0, TAU); g.fill();
    g.fillStyle = '#12304a'; g.beginPath(); g.ellipse(0, 0, s * 0.026, s * 0.04, 0, 0, TAU); g.fill();
    g.restore();
  }
  g.fillStyle = body; g.beginPath(); g.ellipse(0, -s * 0.2, s * 0.13, s * 0.2, 0, 0, TAU); g.fill();            // body
  g.strokeStyle = body; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(0, -s * 0.3); g.quadraticCurveTo(s * 0.12, -s * 0.5, s * 0.02, -s * 0.62); g.stroke();  // neck
  g.beginPath(); g.arc(s * 0.02, -s * 0.64, s * 0.05, 0, TAU); g.fillStyle = body; g.fill();
  g.strokeStyle = '#e6b84a'; g.lineWidth = s * 0.015; for (const dx of [-0.02, 0, 0.02, 0.04]) { g.beginPath(); g.moveTo(s * 0.02, -s * 0.69); g.lineTo(s * (0.02 + dx * 2), -s * 0.78); g.stroke(); }
  g.restore();
}

/* ---------------- paithani silk ---------------- */

/** Paithani-style woven silk: a magenta field, peacock-green and gold borders, a row of peacocks. */
export function paithaniCanvas(w = 1024, h = 640, { peacocks = true } = {}) {
  const [c, g] = canvas2d(w, h);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7e1253'); gr.addColorStop(0.5, '#9c1a63'); gr.addColorStop(1, '#6c0f48');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,200,230,${Math.random() * 0.06})`; g.fillRect(x, 0, 1, h); }
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`; g.fillRect(0, y, w, 1); }
  const gold = '#e9bb54', band = h * 0.14;
  // borders: peacock green bands edged in zari, with a row of triangular kamal motifs
  for (const y0 of [0, h - band]) {
    g.fillStyle = '#0d6b5f'; g.fillRect(0, y0, w, band);
    g.fillStyle = gold; g.fillRect(0, y0 === 0 ? band - 5 : 0, w, 5); g.fillRect(0, y0 === 0 ? band - 12 : 7, w, 2);
    const n = Math.round(w / (band * 0.9)), step = w / n;
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * step, cy = y0 + (y0 === 0 ? band * 0.4 : band * 0.6), s = band * 0.3, up = y0 === 0 ? 1 : -1;
      g.fillStyle = gold; g.beginPath(); g.moveTo(cx - s, cy + up * s * 0.9); g.lineTo(cx, cy - up * s * 0.9); g.lineTo(cx + s, cy + up * s * 0.9); g.closePath(); g.fill();
      g.fillStyle = '#c2185b'; g.beginPath(); g.moveTo(cx - s * 0.5, cy + up * s * 0.7); g.lineTo(cx, cy - up * s * 0.3); g.lineTo(cx + s * 0.5, cy + up * s * 0.7); g.closePath(); g.fill();
    }
  }
  // scattered zari dots across the field
  g.fillStyle = gold;
  for (let y = band + 30; y < h - band - 10; y += 38) for (let x = ((y / 38) % 2) * 19 + 10; x < w; x += 38) { g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); }
  if (peacocks) {
    const n = Math.max(2, Math.round(w / (h * 0.62))), step = w / n, s = (h - band * 2) * 0.78;
    for (let i = 0; i < n; i++) mor(g, (i + 0.5) * step, h - band - (h - band * 2) * 0.1, s, '#0b5a62', '#0e8b7c');
  }
  return c;
}
export const paithaniURL = () => paithaniCanvas(512, 96, { peacocks: false }).toDataURL('image/jpeg', 0.85);

/* ---------------- antarpat ---------------- */

/** The antarpat: a turmeric-yellow silk with a maroon zari border, a swastik and the mangal blessing. */
export function antarpatCanvas(w = 1024, h = 650, top = '॥ श्री गणेशाय नमः ॥', bottom = 'शुभमंगल सावधान') {
  const [c, g] = canvas2d(w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f0b52c'); gr.addColorStop(1, '#e19614');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,240,190,${Math.random() * 0.08})`; g.fillRect(x, 0, 1, h); }
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(120,60,0,${Math.random() * 0.07})`; g.fillRect(0, y, w, 1); }
  const b = 54, zari = '#f4d27a';
  g.fillStyle = '#7a1230'; g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h);
  g.strokeStyle = zari; g.lineWidth = 3; g.strokeRect(b - 6, b - 6, w - 2 * b + 12, h - 2 * b + 12); g.lineWidth = 1.5; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = zari;
  for (let x = b + 20; x < w - b - 10; x += 34) for (const y of [b / 2, h - b / 2]) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.closePath(); g.fill(); }
  for (let y = b + 20; y < h - b - 10; y += 34) for (const x of [b / 2, w - b / 2]) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.closePath(); g.fill(); }
  for (const [x, y] of [[b + 62, b + 62], [w - b - 62, b + 62], [b + 62, h - b - 62], [w - b - 62, h - b - 62]]) { lotus(g, x, y, 44, 8, '#c9302c', zari); g.fillStyle = zari; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the couple's lines, shrunk to fit inside the border (fillText draws them as plain text)
  const line = (t, px, y) => { if (!t) return; g.font = `400 ${px}px ${MR}`; const k = Math.min(1, (w - 360) / g.measureText(t).width); g.font = `400 ${Math.max(14, px * k)}px ${MR}`; g.fillText(t, w / 2, y); };
  g.fillStyle = '#9a1b1b'; line(top, 40, h * 0.19);
  swastik(g, w / 2, h * 0.47, 82, '#b3121b');
  g.fillStyle = '#7a1230'; line(bottom, 66, h * 0.79);
  return c;
}

/* ---------------- rangoli ---------------- */

/** A powder rangoli on a transparent ground: lotus rings, dots and a scalloped edge, with grain. */
export function rangoliCanvas(N = 1024) {
  const [c, g] = canvas2d(N);
  const m = N / 2, k = N / 1024, W = '#f7f1e3', RED = '#cf2230', YEL = '#f5b017', ORG = '#ee7418', GRN = '#1d8a58', PNK = '#d4337f', BLU = '#2b63b4';
  g.translate(m, m); g.scale(k, k);
  const disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
  // outer scalloped band
  for (let i = 0; i < 40; i++) { g.save(); g.rotate((i / 40) * TAU); g.translate(0, -468); g.fillStyle = i % 2 ? W : YEL; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill(); g.fillStyle = RED; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.restore(); }
  disc(440, W); disc(428, BLU); disc(414, W);
  lotus(g, 0, 0, 400, 24, GRN, W); lotus(g, 0, 0, 330, 24, ORG, W);
  disc(250, W); disc(240, RED);
  for (let i = 0; i < 36; i++) { g.save(); g.rotate((i / 36) * TAU); g.translate(0, -222); g.fillStyle = i % 2 ? YEL : W; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); g.restore(); }
  lotus(g, 0, 0, 205, 16, PNK, W); lotus(g, 0, 0, 140, 12, YEL, ORG);
  disc(70, W); disc(58, GRN); lotus(g, 0, 0, 52, 8, W, RED); disc(14, RED);
  // grain: powder is never perfectly even and its edge is ragged
  g.setTransform(1, 0, 0, 1, 0, 0);
  const id = g.getImageData(0, 0, N, N), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const s = 0.78 + Math.random() * 0.36; d[i] *= s; d[i + 1] *= s; d[i + 2] *= s;
    if (d[i + 3] < 250 && Math.random() < 0.45) d[i + 3] = 0;
  }
  g.putImageData(id, 0, 0);
  return c;
}
export function grainCanvas(N = 256) {
  const [c, g] = canvas2d(N), id = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const v = 90 + Math.random() * 165; id.data.set([v, v, v, 255], i * 4); }
  g.putImageData(id, 0, 0); return c;
}

/* ---------------- akshata (rice) and coconut ---------------- */

/** Rice grains, tiled: ivory with a few turmeric and kumkum tinted. */
export function riceCanvas(N = 512, tint = false) {
  const [c, g] = canvas2d(N);
  g.fillStyle = '#9a8a68'; g.fillRect(0, 0, N, N);
  const cols = tint ? ['#f4e7c2', '#f1d88a', '#ecc664', '#e2704a', '#f7efd8'] : ['#f7f0dd', '#efe5c9', '#f4ead0', '#e9dcbb'];
  for (let i = 0; i < 2600; i++) {
    const x = rnd(0, N), y = rnd(0, N), a = rnd(0, TAU);
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) {
      g.save(); g.translate(x + ox, y + oy); g.rotate(a);
      g.fillStyle = 'rgba(40,25,5,.35)'; g.beginPath(); g.ellipse(1.5, 2, 11, 4.3, 0, 0, TAU); g.fill();
      g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.beginPath(); g.ellipse(0, 0, 10.5, 4, 0, 0, TAU); g.fill();
      g.restore();
    }
  }
  return c;
}
/** A coconut husk: dark fibres with three eyes, wrapped on a sphere (u around, v pole to pole). */
export function huskCanvas(N = 512) {
  const [c, g] = canvas2d(N);
  g.fillStyle = '#5a3b1e'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2200; i++) { g.strokeStyle = `rgba(${rnd(60, 130) | 0},${rnd(38, 80) | 0},${rnd(16, 40) | 0},${rnd(0.4, 0.9)})`; g.lineWidth = rnd(0.8, 2.2); const x = rnd(0, N), y = rnd(0, N); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-5, 5), y + rnd(14, 46)); g.stroke(); }
  for (let k = 0; k < 3; k++) { g.fillStyle = '#22140a'; g.beginPath(); g.arc(N * (0.2 + k * 0.33) + (k === 1 ? 10 : 0), N * 0.07, 12, 0, TAU); g.fill(); }
  return c;
}
export const texOf = (c, rep = 1) => { const t = srgb(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
