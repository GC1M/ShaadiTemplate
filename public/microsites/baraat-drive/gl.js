// baraat: a photoreal night street in Delhi and a one-tap runner. A white vintage tourer carries the groom
// to the wedding gate. One tap jumps. Poly Haven CC0 textures, HDRI and lamp (see CREDITS.md); the car,
// cow, cone, pothole, marigolds, string lights, gate, hall and fireworks are built in code.
//   baraat(canvas, { onProgress, text }) -> api { start, tap, steer, skip, redrawText, setActive, on(name, fn), state, score, bumps }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MOBILE, TAU, loaders, pbr as pbrAt, renderer, composer, fitAll, DPR } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const GATE_Z = -330, PARK_Z = -347, CRUISE = 34, TIME_LIMIT = 8, LANES = [-2.4, 0, 2.4];
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const col = (r, g, b, k = 1) => new THREE.Color(r * k, g * k, b * k);

/* box whose UVs are in metres / tile, so a tiling PBR set keeps its real-world scale */
function boxW(w, h, d, tile = 4) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, (uv.getX(k) * s[f][0]) / tile, (uv.getY(k) * s[f][1]) / tile); }
  return g;
}
const planeW = (w, h, tile = 4) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile); return g; };
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[3 * i] = c.r; a[3 * i + 1] = c.g; a[3 * i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

/* ---------------- flowers: rings of cupped petals, vertex shaded so instanceColor sets the hue ---------------- */
function petalGeo(len, wid, tilt, ang, lift, shade, seg, broad, cup) {
  const g = new THREE.PlaneGeometry(len, wid, seg[0], seg[1]); g.rotateX(-Math.PI / 2); g.translate(len / 2 + 0.03, 0, 0);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = clamp((p.getX(i) - 0.03) / len), tp = (0.35 + 0.65 * Math.min(1, u / 0.35)) * Math.pow(1 - Math.pow(u, broad ? 4 : 3), 0.5);
    p.setZ(i, p.getZ(i) * tp); p.setY(i, cup * u * u * len + Math.sin(u * 10 + ang * 3) * 0.03 * len);
    const b = shade * (0.78 + 0.22 * u); c.set([b, b * (0.92 + 0.1 * u), b * (0.8 + 0.14 * u)], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.rotateZ(tilt); g.translate(0, lift, 0); g.rotateY(ang); g.computeVertexNormals();
  return g;
}
const MG = [{ rings: [6, 9], seg: [1, 1] }, { rings: [6, 9, 12], seg: [2, 1] }, { rings: [7, 11, 15, 19, 23], seg: [3, 2] }];
function marigoldGeo(d) {
  const { rings, seg } = MG[d], parts = [];
  rings.forEach((n, k) => {
    const u = rings.length > 1 ? k / (rings.length - 1) : 0, len = 0.3 + 0.62 * Math.pow(u, 0.8), wid = clamp((TAU * (0.05 + len * 0.55) / n) * 1.7, 0.1, 0.6);
    for (let i = 0; i < n; i++) parts.push(petalGeo(len, wid, 1.15 - 0.95 * u, (i / n) * TAU + k * 0.7, 0.01 + (1 - u) * 0.06, 1 - 0.15 * u, seg, false, 0.3));
  });
  const mid = new THREE.SphereGeometry(0.06, 6, 4); mid.scale(1, 0.6, 1); mid.translate(0, 0.05, 0); parts.push(paint(mid, new THREE.Color(0.35, 0.18, 0.05)));
  const g = mergeGeometries(parts); g.scale(0.32, 0.29, 0.32); return g;
}
function roseGeo() {
  const parts = [], rows = [[3, 0.45, 0.5, 1.3, 0.05], [5, 0.58, 0.7, 1.1, 0.04], [7, 0.72, 0.9, 0.85, 0.03], [9, 0.85, 1.05, 0.6, 0.02]];
  rows.forEach(([n, len, wid, tilt, lift], k) => { for (let i = 0; i < n; i++) parts.push(petalGeo(len, wid, tilt, (i / n) * TAU + k * 0.9, lift, 1 - k * 0.07, [2, 2], true, 0.55)); });
  const bud = new THREE.SphereGeometry(0.09, 8, 6); bud.scale(1, 1.2, 1); bud.translate(0, 0.12, 0); parts.push(paint(bud, new THREE.Color(0.8, 0.8, 0.8)));
  const g = mergeGeometries(parts); g.scale(0.26, 0.26, 0.26); return g;
}
function leafGeo() {
  const g = new THREE.PlaneGeometry(0.5, 0.22, 4, 1); g.rotateX(-Math.PI / 2); g.translate(0.25, 0, 0);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.5, z = p.getZ(i) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)); p.setZ(i, z); p.setY(i, Math.abs(z) * 0.5 + u * 0.1 - u * u * 0.12); c.set([0.05 + 0.04 * u, 0.2 + 0.1 * u, 0.05], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const flowerGeo = (rich) => marigoldGeo(rich === true ? 2 : rich === 'mid' ? 1 : 0);
const fMat = (ei = 0.3) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x5a2200, emissiveIntensity: ei * 0.6 });
const ROSE_COLS = ['#d4153f', '#e8294f', '#b30f35', '#f04d70'].map((c) => new THREE.Color(c));
const FLOWER_COLS = ['#ff8a00', '#ffb000', '#ff7a00', '#ffc400', '#ff9a1f', '#ffa800'].map((c) => new THREE.Color(c));

/* ---------------- shop signs: painted from the text object, so they can be redrawn ---------------- */
const SIGNC = [['#7a0f1a', '#ffe9b8'], ['#0f3a6a', '#ffffff'], ['#0e5a3a', '#fff3c4'], ['#e8b923', '#2a0a0a'], ['#5a1a6a', '#ffe0f0'], ['#c24d12', '#ffffff'], ['#1d1d22', '#ffd36a'], ['#a3123f', '#ffffff']];
function drawSign(x, text, i) {
  const [bg, fg] = SIGNC[i % SIGNC.length], [a = '', b = ''] = String(text || '').split('|');
  x.fillStyle = bg; x.fillRect(0, 0, 1024, 256); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(14, 14, 996, 228);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const fit = (s, w0, px, y) => { x.font = `700 ${px}px Hind, sans-serif`; while (x.measureText(s).width > 900 && px > 28) { px -= 4; x.font = `700 ${px}px Hind, sans-serif`; } x.fillText(s, 512, y); };
  fit(a, 900, b ? 100 : 124, b ? 96 : 128); if (b) fit(b, 900, 76, 192);
}
const ensureFonts = (T) => {
  const t = [T.gateNames, T.gateLine, T.plate, ...(T.shops || [])].join(' ');
  return Promise.all(['italic 600 60px Fraunces', '700 60px Hind', '600 60px Hind'].map((f) => document.fonts?.load?.(f, t).catch(() => {})));
};

/* ---------------- fireworks + sparks: one additive point cloud, CPU simulated ---------------- */
function sparks(scene) {
  const N = 3600, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N).fill(1), size = new Float32Array(N), clr = new Float32Array(N * 3), grav = new Float32Array(N), drag = new Float32Array(N).fill(1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const aLife = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage), aSize = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aLife', aLife); g.setAttribute('aSize', aSize); g.setAttribute('aColor', new THREE.BufferAttribute(clr, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 700 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float aLife, aSize; attribute vec3 aColor; uniform float uPx; varying float vL; varying vec3 vC;
      void main(){ vL = aLife; vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx / max(1., -mv.z) * (.4 + .6 * aLife); }`,
    fragmentShader: `varying float vL; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); a *= a; gl_FragColor = vec4(vC * (.6 + 2.6 * vL) * a, a); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let cur = 0;
  const spawn = (p, v, c, l, s, gr = 5, dr = 0.35) => {
    const i = cur; cur = (cur + 1) % N;
    pos.set(p, i * 3); vel.set(v, i * 3); life[i] = max[i] = l; size[i] = s; grav[i] = gr; drag[i] = dr; clr.set(c, i * 3);
  };
  const dir = () => { const u = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - u * u); return [r * Math.cos(a), u, r * Math.sin(a)]; };
  return {
    pts, mat,
    burst(p, c, kind = 0) {
      const n = kind === 1 ? 120 : 150, sp = kind === 1 ? 11 : 15;
      for (let i = 0; i < n; i++) {
        let d = dir(); if (kind === 2) { const a = (i / n) * TAU; d = [Math.cos(a), Math.sin(a) * 0.9, Math.sin(a * 2) * 0.3]; }
        const k = kind === 2 ? 1 : 0.55 + Math.random() * 0.45;
        spawn(p, [d[0] * sp * k, d[1] * sp * k, d[2] * sp * k], kind === 1 ? [1, 0.62, 0.18] : c, kind === 1 ? 3.4 + Math.random() : 1.7 + Math.random() * 0.8, kind === 1 ? 1.5 : 2.4, kind === 1 ? 5.5 : 3.5, kind === 1 ? 0.55 : 0.35);
      }
    },
    puff(p, c, n = 10, speed = 3, l = 0.55, s = 0.3, gr = 6) {
      for (let i = 0; i < n; i++) { const d = dir(); spawn(p, [d[0] * speed, Math.abs(d[1]) * speed * 1.2, d[2] * speed], c, l * (0.6 + Math.random() * 0.6), s, gr, 0.2); }
    },
    update(dt) {
      const la = aLife.array, sa = aSize.array;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { la[i] = 0; continue; }
        life[i] -= dt; const k = Math.pow(drag[i], dt), j = i * 3;
        vel[j] *= k; vel[j + 1] = vel[j + 1] * k - grav[i] * dt; vel[j + 2] *= k;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        la[i] = Math.max(0, life[i] / max[i]); sa[i] = size[i] * (0.65 + Math.random() * 0.35);
      }
      aLife.needsUpdate = aSize.needsUpdate = g.attributes.position.needsUpdate = g.attributes.aColor.needsUpdate = true;
    },
  };
}

/* ---------------- procedural pieces ---------------- */
function conePiece() {
  const pts = [[0, 0], [0.22, 0], [0.22, 0.03], [0.17, 0.04], [0.145, 0.07], [0.04, 0.68], [0.03, 0.7], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 24), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), band = (y > 0.25 && y < 0.36) || (y > 0.44 && y < 0.5), k = band ? [0.92, 0.92, 0.88] : y < 0.045 ? [0.05, 0.05, 0.05] : [1, 0.27, 0.03]; c.set(k, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const base = new THREE.BoxGeometry(0.46, 0.035, 0.46); base.translate(0, 0.0175, 0); paint(base, new THREE.Color(0.05, 0.05, 0.05));
  return mergeGeometries([g, base].map((x) => (x.index ? x : x)));
}

function buildCow() {
  // zebu: off-white coat with soft grey patches, hump, dewlap, long face, drooping ears, curved horns, thin legs
  const [cc, cx] = canvas2d(256, 128); cx.fillStyle = '#e9e3d6'; cx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 7; i++) { const x = Math.random() * 256, y = Math.random() * 128, g = cx.createRadialGradient(x, y, 2, x, y, 30 + Math.random() * 26); g.addColorStop(0, 'rgba(120,112,100,.5)'); g.addColorStop(1, 'rgba(120,112,100,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 256, 128); }
  for (let i = 0; i < 4000; i++) { cx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,80,70'},.06)`; cx.fillRect(Math.random() * 256, Math.random() * 128, 2, 1); }
  const coat = srgb(cc), [bc, bx] = canvas2d(128); bx.fillStyle = '#808080'; bx.fillRect(0, 0, 128, 128); for (let i = 0; i < 3000; i++) { bx.fillStyle = Math.random() < 0.5 ? '#fff' : '#333'; bx.globalAlpha = 0.25; bx.fillRect(Math.random() * 128, Math.random() * 128, 2, 4); }
  const bump = new THREE.CanvasTexture(bc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(3, 3);
  const hide = new THREE.MeshStandardMaterial({ map: coat, bumpMap: bump, bumpScale: 0.25, roughness: 0.92 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb5877c, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1613, roughness: 0.5 });
  const horn = new THREE.MeshStandardMaterial({ color: 0xd8cdb0, roughness: 0.4 }), tip = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.4 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 1 });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const ell = (m, x, y, z, sx, sy, sz, p = body, rot) => { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); e.scale.set(sx, sy, sz); e.position.set(x, y, z); if (rot) e.rotation.set(...rot); e.castShadow = true; p.add(e); return e; };
  const tube = (pts, r0, r1, m, p = body) => { const cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(cv, 14, 1, 10), pp = g.attributes.position, n = 15; for (let i = 0; i < pp.count; i++) { const u = Math.floor(i / 11) / (n - 1), c = cv.getPointAt(Math.min(1, u)), r = r0 + (r1 - r0) * u; pp.setXYZ(i, c.x + (pp.getX(i) - c.x) * r, c.y + (pp.getY(i) - c.y) * r, c.z + (pp.getZ(i) - c.z) * r); } g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = true; p.add(o); return o; };
  // barrel, chest, rump, belly
  ell(hide, 0, 1.12, 0, 1.0, 0.5, 0.42); ell(hide, 0.62, 1.16, 0, 0.5, 0.5, 0.4); ell(hide, -0.7, 1.14, 0, 0.5, 0.5, 0.4); ell(hide, -0.05, 0.95, 0, 0.8, 0.3, 0.4);
  ell(hide, -0.92, 1.28, 0.2, 0.16, 0.14, 0.12); ell(hide, -0.92, 1.28, -0.2, 0.16, 0.14, 0.12); // hip bones
  ell(hide, 0.52, 1.66, 0, 0.3, 0.26, 0.19, body, [0, 0, 0.35]);   // hump
  ell(hide, 0.92, 0.78, 0, 0.5, 0.3, 0.06, body, [0, 0, -0.5]); ell(hide, 0.7, 0.88, 0, 0.36, 0.2, 0.05);  // dewlap folds
  tube([[0.8, 1.35, 0], [1.1, 1.38, 0], [1.38, 1.3, 0]], 0.3, 0.19, hide);   // neck
  // head
  const head = new THREE.Group(); head.position.set(1.42, 1.28, 0); head.rotation.z = -0.5; body.add(head);
  ell(hide, 0.05, 0, 0, 0.22, 0.17, 0.15, head); ell(hide, 0.36, -0.07, 0, 0.3, 0.115, 0.1, head, [0, 0, -0.18]); ell(skin, 0.62, -0.13, 0, 0.09, 0.085, 0.09, head);
  for (const s of [-1, 1]) { ell(dark, 0.68, -0.12, s * 0.035, 0.015, 0.015, 0.015, head); ell(dark, 0.2, 0.07, s * 0.115, 0.03, 0.03, 0.02, head); ell(hide, -0.08, 0.05, s * 0.22, 0.14, 0.05, 0.08, head, [s * 0.5, 0, 0.35]);
    tube([[-0.04, 0.12, s * 0.1], [-0.1, 0.24, s * 0.22], [-0.04, 0.4, s * 0.26]], 0.03, 0.012, horn, head); tube([[-0.04, 0.4, s * 0.26], [0.0, 0.46, s * 0.25]], 0.014, 0.008, tip, head); }
  tube([[0.05, -0.1, 0], [0.12, -0.17, 0.0], [0.16, -0.22, 0]], 0.012, 0.012, brass, head);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 18), new THREE.MeshStandardMaterial({ color: 0xa3121f, roughness: 0.7 })); collar.position.set(1.2, 1.28, 0); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.2; body.add(collar);
  ell(brass, 1.22, 0.92, 0, 0.05, 0.06, 0.05);
  // thin legs with knees and hooves
  const legs = [];
  for (const [lx, lz, fr] of [[0.7, 0.2, 1], [0.7, -0.2, 1], [-0.72, 0.2, 0], [-0.72, -0.2, 0]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.9, lz); body.add(leg);
    tube([[0, 0, 0], [fr ? 0.01 : -0.03, -0.3, 0], [0, -0.5, 0]], 0.1, 0.055, hide, leg); tube([[0, -0.5, 0], [0, -0.7, 0], [0, -0.8, 0]], 0.04, 0.04, hide, leg);
    ell(hide, 0, -0.5, 0, 0.06, 0.06, 0.06, leg); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.1, 8), dark); h.position.y = -0.85; leg.add(h); legs.push(leg);
  }
  tube([[-1.15, 1.35, 0], [-1.3, 1.0, 0.02], [-1.3, 0.35, 0]], 0.04, 0.02, hide); ell(dark, -1.3, 0.3, 0, 0.06, 0.16, 0.06);
  return { root, body, legs };
}

/* ---------------- obstacles: an auto-rickshaw, and a hand cart carrying dhols ---------------- */
function buildRickshaw() {
  const g = new THREE.Group();
  const green = new THREE.MeshPhysicalMaterial({ color: 0x1b7a3a, roughness: 0.4, clearcoat: 0.6, envMapIntensity: 1.5 });
  const yellow = new THREE.MeshPhysicalMaterial({ color: 0xf0c000, roughness: 0.45, clearcoat: 0.5, envMapIntensity: 1.5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.75 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x88a0b8, roughness: 0.03, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new RoundedBoxGeometry(1.3, 0.6, 2.1, 4, 0.1), green, 0, 0.6, 0.15);
  add(new RoundedBoxGeometry(0.95, 0.75, 0.75, 4, 0.12), green, 0, 0.72, -1.15);
  add(new RoundedBoxGeometry(1.3, 0.8, 0.12, 3, 0.04), yellow, 0, 1.2, 0.95);
  add(new RoundedBoxGeometry(1.0, 0.18, 0.7, 3, 0.05), black, 0, 0.98, 0.5);
  add(new RoundedBoxGeometry(1.45, 0.12, 2.0, 4, 0.05), yellow, 0, 1.78, 0.0).rotation.x = 0.04;
  for (const [x, z] of [[-0.62, 0.9], [0.62, 0.9], [-0.62, -0.5], [0.62, -0.5]]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), black, x, 1.35, z);
  const ws = add(new THREE.PlaneGeometry(1.2, 0.6), glass, 0, 1.4, -0.52); ws.rotation.x = -0.25;
  for (const x of [-0.62, 0.62]) { const w = add(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 18), black, x, 0.28, 0.75); w.rotation.z = Math.PI / 2; }
  { const w = add(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 18), black, 0, 0.27, -1.3); w.rotation.z = Math.PI / 2; }
  const tail = new THREE.MeshBasicMaterial({ color: col(1, 0.05, 0.03, 3) });
  for (const x of [-0.5, 0.5]) add(new THREE.SphereGeometry(0.07, 10, 8), tail, x, 0.75, 1.21);
  add(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: col(1, 0.93, 0.75, 4) }), 0, 0.85, -1.55);
  return g;
}
function buildDhol(planks, low) {
  const g = new THREE.Group();
  const wood = planks, iron = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.8 });
  const barrelM = new THREE.MeshStandardMaterial({ color: 0x8a1220, roughness: 0.6 }), brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 1 });
  const rope = new THREE.MeshStandardMaterial({ color: 0xcfae72, roughness: 0.95 });
  const [sc, sx] = canvas2d(256); sx.fillStyle = '#ecdcb8'; sx.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { sx.strokeStyle = `rgba(150,110,60,${Math.random() * 0.25})`; sx.lineWidth = 1 + Math.random() * 2; sx.beginPath(); sx.moveTo(Math.random() * 256, Math.random() * 256); sx.bezierCurveTo(Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256); sx.stroke(); }
  sx.strokeStyle = 'rgba(70,45,20,.7)'; sx.lineWidth = 8; sx.beginPath(); sx.arc(128, 128, 112, 0, TAU); sx.stroke(); sx.fillStyle = 'rgba(40,25,10,.45)'; sx.beginPath(); sx.arc(128, 128, 38, 0, TAU); sx.fill();
  const skinM = new THREE.MeshStandardMaterial({ map: srgb(sc), roughness: 0.7 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(boxW(1.7, 0.1, 2.5, 1.5), wood, 0, 0.7, 0);
  for (const x of [-0.85, 0.85]) add(boxW(0.06, 0.25, 2.5, 1.5), wood, x, 0.85, 0);
  add(boxW(1.7, 0.25, 0.06, 1.5), wood, 0, 0.85, 1.25); add(boxW(1.7, 0.25, 0.06, 1.5), wood, 0, 0.85, -1.25);
  const axle = new THREE.CylinderGeometry(0.04, 0.04, 2.1, 10); axle.rotateZ(Math.PI / 2); add(axle, iron, 0, 0.5, 0.3);
  const wheelG = (() => { // wooden spoked cartwheel in the y-z plane, axle along x
    const a = [], rim = new THREE.TorusGeometry(0.46, 0.045, 8, 28); rim.rotateY(Math.PI / 2); a.push(paint(rim, new THREE.Color(0.55, 0.36, 0.2)));
    const tyre = new THREE.TorusGeometry(0.505, 0.018, 6, 28); tyre.rotateY(Math.PI / 2); a.push(paint(tyre, new THREE.Color(0.12, 0.12, 0.13)));
    for (let i = 0; i < 12; i++) { const s = new THREE.BoxGeometry(0.05, 0.045, 0.4); s.translate(0, 0, 0.25); s.rotateX((i / 12) * TAU); a.push(paint(s, new THREE.Color(0.5, 0.32, 0.17))); }
    const hub = new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12); hub.rotateZ(Math.PI / 2); a.push(paint(hub, new THREE.Color(0.4, 0.26, 0.14)));
    return mergeGeometries(a);
  })();
  const wheelM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  for (const x of [-1.0, 1.0]) add(wheelG, wheelM, x, 0.5, 0.3);
  for (const x of [-0.45, 0.45]) { const h = add(boxW(0.07, 0.07, 2.2, 1.5), wood, x, 0.6, -2.0); h.rotation.x = 0.12; }
  const barrelG = (() => { const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(0.28 + Math.sin(u * Math.PI) * 0.07, (u - 0.5) * 1.0)); } const b = new THREE.LatheGeometry(pts, 20); b.rotateZ(Math.PI / 2); return b; })();
  const ringG = (() => { const a = []; for (const x of [-0.5, 0.5]) { const t = new THREE.TorusGeometry(0.285, 0.022, 8, 22); t.rotateY(Math.PI / 2); t.translate(x, 0, 0); a.push(t); } return mergeGeometries(a); })();
  const headG = new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24); headG.rotateZ(Math.PI / 2);
  const lace = (() => { const a = [], n = 14, P = (x, k) => { const ang = (k / n) * TAU, r = 0.33 - Math.abs(x) * 0.06; return new THREE.Vector3(x, Math.cos(ang) * r, Math.sin(ang) * r); };
    for (let k = 0; k < n; k++) for (const [p, q] of [[P(-0.46, k), P(0.46, k + 0.5)], [P(0.46, k + 0.5), P(-0.46, k + 1)]]) { const d = q.clone().sub(p), c = new THREE.CylinderGeometry(0.012, 0.012, d.length(), 5); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); c.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); a.push(c); }
    return mergeGeometries(a); })();
  for (const [y, z, sc2] of [[1.08, 0.5, 1], [1.08, -0.5, 1], [1.62, 0.0, 0.92]]) {
    const d = new THREE.Group(); d.position.set(0, y, z); d.scale.setScalar(sc2); g.add(d);
    for (const [geo, m] of [[barrelG, barrelM], [ringG, brass], [lace, rope]]) { const o = new THREE.Mesh(geo, m); o.castShadow = true; d.add(o); }
    for (const x of [-0.51, 0.51]) { const h = new THREE.Mesh(headG, skinM); h.position.x = x; d.add(h); }
  }
  const pts = []; for (let i = 0; i < 44; i++) { const u = i / 43; pts.push([(u < 0.5 ? -0.86 : 0.86) + Math.sin(u * 40) * 0.02, 0.98 + Math.sin(u * Math.PI * 2) * 0.1, -1.15 + ((u * 2) % 1) * 2.35]); }
  for (let i = 0; i < 16; i++) { const u = i / 15; pts.push([-0.86 + u * 1.72, 1.35 - Math.sin(u * Math.PI) * 0.22, 1.28]); }
  const im = new THREE.InstancedMesh(low, fMat(0.5), pts.length), d = new THREE.Object3D();
  pts.forEach((p, i) => { d.position.set(...p); d.rotation.set(Math.random(), Math.random() * TAU, Math.random()); d.scale.setScalar(0.5); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, FLOWER_COLS[i % 6]); });
  g.add(im);
  return g;
}

/* ---------------- the vintage tourer, groom and marigold strings ---------------- */
function buildCar(flowerRich, flowerLow, env) {
  const car = new THREE.Group(), L = [], parts = {};
  const paintM = new THREE.MeshPhysicalMaterial({ color: 0xfff0d2, emissive: 0x3a2c18, emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 8 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 1, envMapIntensity: 1.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.85 });
  const seatM = new THREE.MeshPhysicalMaterial({ color: 0x5e2a17, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color(0xffb27a) });
  const blackM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.7 });
  const add = (geo, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; car.add(o); return o; };
  const prof = (sh, d, bevel = 0.05) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2); return g; };
  // front: hood + nose (shape x runs front-positive, becomes -z)
  const f = new THREE.Shape(); f.moveTo(0.7, 0.4); f.lineTo(2.1, 0.4); f.quadraticCurveTo(2.3, 0.46, 2.28, 0.72); f.quadraticCurveTo(2.25, 1.0, 1.9, 1.04); f.quadraticCurveTo(1.1, 1.12, 0.7, 1.06); f.closePath();
  add(prof(f, 1.46), paintM);
  // rear deck / trunk
  const r = new THREE.Shape(); r.moveTo(-1.5, 0.4); r.lineTo(-2.2, 0.4); r.quadraticCurveTo(-2.34, 0.5, -2.3, 0.8); r.quadraticCurveTo(-2.25, 1.04, -1.95, 1.08); r.quadraticCurveTo(-1.7, 1.1, -1.5, 1.02); r.closePath();
  add(prof(r, 1.46), paintM);
  // doors / sides and floor
  for (const s of [-1, 1]) {
    const d = new THREE.Shape(); d.moveTo(-1.5, 0.4); d.lineTo(0.7, 0.4); d.lineTo(0.7, 1.0); d.lineTo(0.2, 0.98); d.lineTo(-0.9, 1.0); d.lineTo(-1.5, 1.02); d.closePath();
    const g = new THREE.ExtrudeGeometry(d, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); g.rotateY(Math.PI / 2);
    add(g, paintM, s * 0.78 - 0.035 * 0, 0, 0);
  }
  add(new THREE.BoxGeometry(1.5, 0.05, 2.2), blackM, 0, 0.45, 0.1);
  // seats
  add(new THREE.BoxGeometry(1.35, 0.22, 0.6), seatM, 0, 0.62, 0.95); add(new THREE.BoxGeometry(1.35, 0.55, 0.14), seatM, 0, 0.95, 1.25);
  add(new THREE.BoxGeometry(1.35, 0.2, 0.5), seatM, 0, 0.6, -0.3); add(new THREE.BoxGeometry(1.35, 0.42, 0.12), seatM, 0, 0.84, 0.0);
  // wheels + fenders
  const wheels = [];
  const fen = new THREE.Shape(); fen.absarc(0, 0, 0.49, 0, Math.PI, false); fen.absarc(0, 0, 0.4, Math.PI, 0, true);
  const fg = new THREE.ExtrudeGeometry(fen, { depth: 0.3, bevelEnabled: false, curveSegments: 20 }); fg.translate(0, 0, -0.15); fg.rotateY(Math.PI / 2);
  const spokeG = (() => { const a = []; for (let i = 0; i < 24; i++) { const g = new THREE.BoxGeometry(0.012, 0.012, 0.25); g.translate(i % 2 ? 0.035 : -0.035, 0, 0.17); g.rotateX((i / 24) * TAU); a.push(g); } const rim = new THREE.TorusGeometry(0.285, 0.016, 8, 36); rim.rotateY(Math.PI / 2); a.push(rim); return mergeGeometries(a); })();
  const tireG = new THREE.TorusGeometry(0.3, 0.075, 14, 36); tireG.rotateY(Math.PI / 2); tireG.scale(1.55, 1, 1);
  const drumG = new THREE.CylinderGeometry(0.25, 0.25, 0.08, 24); drumG.rotateZ(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(0.075, 0.075, 0.2, 18); hubG.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.86, -1.45], [0.86, -1.45], [-0.86, 1.35], [0.86, 1.35]]) {
    const w = new THREE.Group(); w.position.set(wx, 0.37, wz);
    const tire = new THREE.Mesh(tireG, rubber); tire.castShadow = true;
    const drum = new THREE.Mesh(drumG, blackM), spokes = new THREE.Mesh(spokeG, chrome), hub = new THREE.Mesh(hubG, chrome);
    w.add(tire, drum, spokes, hub);
    car.add(w); wheels.push(w);
    add(fg, paintM, wx, 0.37, wz);
  }
  // bumpers, plate, lights
  add(new THREE.BoxGeometry(1.8, 0.1, 0.1), chrome, 0, 0.5, 2.36); add(new THREE.BoxGeometry(1.7, 0.1, 0.1), chrome, 0, 0.5, -2.36);
  const [plc, plx] = canvas2d(256, 64), plateTex = srgb(plc);
  const drawPlate = (txt = '') => { plx.fillStyle = '#f2f0e6'; plx.fillRect(0, 0, 256, 64); plx.strokeStyle = '#111'; plx.lineWidth = 4; plx.strokeRect(3, 3, 250, 58); plx.fillStyle = '#16213a'; let px = 30; plx.font = `600 ${px}px Hind, sans-serif`; while (px > 12 && plx.measureText(txt).width > 236) plx.font = `600 ${(px -= 2)}px Hind, sans-serif`; plx.textAlign = 'center'; plx.textBaseline = 'middle'; plx.fillText(txt, 128, 33); plateTex.needsUpdate = true; };
  { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 })); pl.position.set(0, 0.74, 2.395); car.add(pl); }
  // chrome grille, door trim, rear overriders
  { const sur = add(new RoundedBoxGeometry(0.72, 0.6, 0.08, 3, 0.03), chrome, 0, 0.72, -2.34); add(new THREE.BoxGeometry(0.6, 0.48, 0.02), blackM, 0, 0.72, -2.385, false);
    for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.02, 0.46, 0.025), chrome, -0.24 + i * 0.06, 0.72, -2.4, false);
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.03, 0.03, 2.3), chrome, sx * 0.83, 1.03, 0.25, false); add(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), chrome, sx * 0.5, 0.52, 2.42).rotation.z = Math.PI / 2; add(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), chrome, sx * 0.5, 0.52, -2.42).rotation.z = Math.PI / 2; } }
  const tail = new THREE.MeshBasicMaterial({ color: col(1, 0.04, 0.02, 1.6) });
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.075, 12, 8), tail, s * 0.62, 0.92, 2.34, false).scale.set(1, 1.4, 0.5); add(new THREE.SphereGeometry(0.14, 16, 12), chrome, s * 0.62, 0.9, -2.05).scale.set(1, 1, 1.2); add(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: col(1, 0.93, 0.75, 6) }), s * 0.62, 0.9, -2.17, false); }
  // windscreen
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x88a0b8, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 1.5 });
  const ws = new THREE.Group(); ws.position.set(0, 1.06, -0.62); ws.rotation.x = -0.32; car.add(ws);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), glass); gl.position.y = 0.25; gl.material.side = THREE.DoubleSide; ws.add(gl);
  for (const [x, y, sx, sy] of [[-0.7, 0.25, 0.03, 0.52], [0.7, 0.25, 0.03, 0.52], [0, 0.5, 1.46, 0.03], [0, 0.0, 1.46, 0.03]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.03), chrome); b.position.set(x, y, 0); ws.add(b); }
  // groom (back of him, from the camera) and a driver
  // groom (seen from behind) and a driver: brocade sherwani, folded safa, stole
  const paisley = (bg, fg, n) => { const [c, x] = canvas2d(256); x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.fillStyle = fg; for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) { x.save(); x.translate(gx * 64 + 32, gy * 64 + 32); x.rotate(0.5); x.beginPath(); x.moveTo(0, -22); x.quadraticCurveTo(19, -6, 2, 22); x.quadraticCurveTo(-18, -4, 0, -22); x.fill(); x.restore(); } x.globalAlpha = 0.08; for (let i = 0; i < n; i++) x.fillRect(Math.random() * 256, Math.random() * 256, 3, 1); return c; };
  const bro = srgb(paisley('#efe0b4', '#b8862b', 1500)); bro.wrapS = bro.wrapT = THREE.RepeatWrapping; bro.repeat.set(2.5, 2.5);
  const broB = new THREE.CanvasTexture(paisley('#444', '#fff', 3000)); broB.wrapS = broB.wrapT = THREE.RepeatWrapping; broB.repeat.set(2.5, 2.5);
  const sher = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: bro, bumpMap: broB, bumpScale: 1.2, roughness: 0.62, sheen: 1, sheenColor: new THREE.Color(0xfff0c0), sheenRoughness: 0.4 });
  const weave = (() => { const [c, x] = canvas2d(64); x.fillStyle = '#777'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ccc'; x.lineWidth = 2; for (let i = -64; i < 128; i += 6) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t; })();
  const turb = new THREE.MeshPhysicalMaterial({ color: 0xc8185a, roughness: 0.7, bumpMap: weave, bumpScale: 1.5, sheen: 1, sheenColor: new THREE.Color(0xff8fb8), sheenRoughness: 0.5, side: THREE.DoubleSide });
  const gilt = new THREE.MeshStandardMaterial({ color: 0xe9a43a, roughness: 0.35, metalness: 0.9 });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xa87250, roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0xff9a70), sheenRoughness: 0.5 });
  const stoleM = new THREE.MeshPhysicalMaterial({ color: 0xb3123f, roughness: 0.65, sheen: 1, sheenColor: new THREE.Color(0xff9ab4), bumpMap: weave, bumpScale: 1, side: THREE.DoubleSide });
  const groom = new THREE.Group(); groom.position.set(0, 0.7, 0.95); car.add(groom);
  const gm = (geo, m, x, y, z, p = groom) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  gm(new THREE.CapsuleGeometry(0.22, 0.4, 6, 14), sher, 0, 0.5, 0).scale.set(1.3, 1, 0.75);
  gm(new THREE.CylinderGeometry(0.27, 0.35, 0.3, 24, 1, true), sher, 0, 0.18, 0).scale.z = 0.78;
  for (const sx of [-1, 1]) gm(new THREE.SphereGeometry(0.1, 12, 10), sher, sx * 0.3, 0.8, 0);
  gm(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), skin, 0, 0.9, 0);
  const hairM = new THREE.MeshStandardMaterial({ color: 0x14100d, roughness: 0.8 });
  const mkHead = (p, y, beard) => { // oval head, jaw, nose ridge, ears, eyes; faces -z
    gm(new THREE.SphereGeometry(0.115, 20, 16), skin, 0, y, 0, p).scale.set(0.95, 1.1, 1);
    gm(new THREE.SphereGeometry(0.1, 14, 10), skin, 0, y - 0.07, -0.02, p).scale.set(0.9, 0.85, 1);
    gm(new THREE.ConeGeometry(0.022, 0.07, 8), skin, 0, y - 0.01, -0.125, p).rotation.x = -Math.PI / 2 - 0.25;
    for (const sx of [-1, 1]) { gm(new THREE.SphereGeometry(0.03, 8, 6), skin, sx * 0.112, y - 0.01, 0, p).scale.set(0.5, 1, 0.8); gm(new THREE.SphereGeometry(0.012, 6, 5), hairM, sx * 0.04, y + 0.02, -0.105, p); }
    gm(new THREE.SphereGeometry(0.118, 16, 10, 0, TAU, 0, Math.PI * 0.5), hairM, 0, y + 0.01, 0.015, p);
    if (beard) { for (const sx of [-1, 1]) gm(new THREE.SphereGeometry(0.025, 8, 6), hairM, sx * 0.032, y - 0.05, -0.108, p).scale.set(1.7, 0.5, 0.6); gm(new THREE.SphereGeometry(0.06, 10, 8), hairM, 0, y - 0.115, -0.065, p).scale.set(1, 0.7, 0.7); }
  };
  mkHead(groom, 0.99, false);
  { // sehra: strings of pearls hanging over the groom's face
    const sg = [], pearl = new THREE.MeshPhysicalMaterial({ color: 0xfff6e8, roughness: 0.25, clearcoat: 1, sheen: 0.5, sheenColor: new THREE.Color(0xffe0b0) });
    for (let i = 0; i < 13; i++) { const x = -0.15 + i * 0.025, zz = -0.14 - 0.04 * (1 - Math.pow(x / 0.16, 2)), n = 7 + Math.round(Math.abs(Math.sin(i * 1.7)) * 2); for (let k = 0; k < n; k++) { const b = new THREE.SphereGeometry(0.014, 6, 5); b.translate(x, 1.06 - k * 0.028, zz); sg.push(b); } }
    gm(mergeGeometries(sg), pearl, 0, 0, 0);
  }
  gm(new THREE.TorusGeometry(0.1, 0.014, 8, 20), gilt, 0, 0.88, 0).rotation.x = Math.PI / 2;
  { // stole draped down the back
    const sg = new THREE.PlaneGeometry(0.17, 0.62, 2, 10), pp = sg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const v = pp.getY(i); pp.setZ(i, Math.sin(v * 12) * 0.012 + Math.sin(pp.getX(i) * 20) * 0.006); }
    sg.computeVertexNormals(); gm(sg, stoleM, 0.08, 0.52, 0.19).rotation.z = 0.06;
    for (const yy of [0.2, 0.83]) gm(new THREE.BoxGeometry(0.175, 0.02, 0.004), gilt, 0.08, yy, 0.2);
  }
  { // safa: dome, wound folds, gilt band and a tail
    gm(new THREE.SphereGeometry(0.15, 20, 12, 0, TAU, 0, Math.PI * 0.62), turb, 0, 1.05, 0).scale.set(1, 0.85, 1.08);
    for (let i = 0; i < 7; i++) { const t = gm(new THREE.TorusGeometry(0.145 + Math.sin(i * 2.1) * 0.006, 0.03, 8, 26), turb, 0, 1.04 + i * 0.022, 0); t.rotation.set(Math.PI / 2 + 0.3 * Math.sin(i * 1.7), 0, 0.28 * Math.cos(i * 2.3)); t.scale.set(1, 1.08, 1); }
    gm(new THREE.TorusGeometry(0.152, 0.01, 6, 28), gilt, 0, 1.075, 0).rotation.x = Math.PI / 2;
    gm(new THREE.SphereGeometry(0.028, 8, 6), gilt, 0, 1.13, -0.13);
    const tg = new THREE.PlaneGeometry(0.1, 0.46, 2, 8), tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getY(i) * 10) * 0.01 + (0.23 - tp.getY(i)) * 0.05);
    tg.computeVertexNormals(); gm(tg, turb, -0.05, 0.9, 0.16);
  }
  const arm = new THREE.Group(); arm.position.set(0.3, 0.78, 0); groom.add(arm);
  gm(new THREE.CapsuleGeometry(0.07, 0.2, 4, 10), sher, 0, 0.17, 0, arm);
  const elbow = new THREE.Group(); elbow.position.y = 0.32; elbow.rotation.z = 0.5; arm.add(elbow);
  gm(new THREE.CapsuleGeometry(0.062, 0.2, 4, 10), sher, 0, 0.15, 0, elbow); gm(new THREE.TorusGeometry(0.066, 0.015, 8, 16), gilt, 0, 0.3, 0, elbow).rotation.x = Math.PI / 2; gm(new THREE.SphereGeometry(0.06, 12, 8), skin, 0, 0.37, 0, elbow);
  const larm = gm(new THREE.CapsuleGeometry(0.07, 0.38, 4, 10), sher, -0.34, 0.5, 0); larm.rotation.z = 0.25;
  const drv = new THREE.Group(); drv.position.set(-0.35, 0.65, -0.28); car.add(drv);
  const cloth = new THREE.MeshPhysicalMaterial({ color: 0x2a3550, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(0x8aa0d0), bumpMap: weave, bumpScale: 0.8 });
  gm(new THREE.CapsuleGeometry(0.2, 0.32, 6, 12), cloth, 0, 0.42, 0, drv).scale.set(1.2, 1, 0.7);
  for (const sx of [-1, 1]) { gm(new THREE.SphereGeometry(0.09, 10, 8), cloth, sx * 0.26, 0.6, 0, drv); const fa = gm(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8), cloth, sx * 0.26, 0.55, -0.16, drv); fa.rotation.x = -1.15; }
  gm(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 10), skin, 0, 0.74, 0, drv); mkHead(drv, 0.85, true);
  const cap = gm(new THREE.SphereGeometry(0.125, 14, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.8 }), 0, 0.9, 0, drv); cap.scale.y = 0.8;
  gm(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 16, 1, false, 0, Math.PI), blackM, 0, 0.9, -0.05, drv).rotation.y = Math.PI / 2;
  { const sw = gm(new THREE.TorusGeometry(0.17, 0.02, 8, 24), blackM, 0, 0.62, -0.5, drv); sw.rotation.x = 1.0; }
  // marigold garlands on the car
  const pieces = [], P = (x, y, z, s = 1, c) => pieces.push([x, y, z, s, c]);
  const line = (a, b, sag, n0, s = 1) => { const n = n0 * 2; s *= 0.85; for (let i = 0; i <= n; i++) { const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, z = a[2] + (b[2] - a[2]) * u; P(x, y, z, s * (0.9 + Math.random() * 0.2), i % 5 === 3 ? new THREE.Color('#ff3d6e') : undefined); } };
  for (const s of [-1, 1]) { line([s * 0.84, 1.05, -0.5], [s * 0.84, 1.05, 1.3], 0.0, 18, 0.34); line([s * 0.84, 1.0, -0.5], [s * 0.86, 0.72, 1.55], 0.22, 14, 0.3); line([s * 0.8, 1.06, -2.1], [s * 0.35, 1.2, -0.95], 0.06, 9, 0.34); }
  line([-0.86, 1.1, 2.28], [0.86, 1.1, 2.28], 0.0, 12, 0.36); line([-0.86, 1.08, 2.28], [0.86, 1.08, 2.28], 0.0, 0, 0.1);
  line([-0.86, 1.1, 2.3], [0, 0.55, 2.4], 0.1, 10, 0.3); line([0.86, 1.1, 2.3], [0, 0.55, 2.4], 0.1, 10, 0.3);
  for (let i = 0; i < 3; i++) line([-0.8 + i * 0.1, 1.14, -1.3 + i * 0.4], [0.8 - i * 0.1, 1.14, -1.3 + i * 0.4], 0.06, 10, 0.32);
  line([-0.7, 1.05, -0.62], [0.7, 1.05, -0.62], 0.1, 10, 0.34);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; P(Math.cos(a) * 0.3, 1.4 + Math.sin(a) * 0.04, 0.95 + Math.sin(a) * 0.12 + 0.0, 0.26, i % 4 === 0 ? new THREE.Color('#ff3d6e') : undefined); }
  const fm = fMat(0.45);
  const im = new THREE.InstancedMesh(flowerLow, fm, pieces.length), d = new THREE.Object3D();
  pieces.forEach(([x, y, z, s, c], i) => { d.position.set(x, y, z); d.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * TAU, (Math.random() - 0.5) * 0.4); d.scale.setScalar(s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c || FLOWER_COLS[i % FLOWER_COLS.length]); });
  im.castShadow = true; car.add(im);
  // lights
  const heads = [0].map(() => { const sp = new THREE.SpotLight(0xffe8c0, 420, 70, 0.6, 0.55, 2); sp.position.set(0, 0.9, -2.2); sp.target.position.set(0, 0, -22); car.add(sp, sp.target); return sp; });
  const fill = new THREE.PointLight(0xffd9a8, 55, 12, 2); fill.position.set(0, 3.6, 3.5); car.add(fill);
  return { car, wheels, arm, groom, heads, drv, drawPlate };
}

/* ================================================================= */
export async function baraat(canvas, { onProgress, text } = {}) {
  const L = loaders(onProgress), R = rng(5);
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0c1124, 0.0085);
  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 600);
  const pbr = (n, ex) => pbrAt(L, A, n, 1, { envMapIntensity: 0.55, ...ex });
  const wallPbr = (n) => pbr(n, { vertexColors: true });

  const [hdr, asphalt, pave, ...walls] = await Promise.all([
    L.hdr.loadAsync(A + 'hdri/qwantani_night_puresky_1k.hdr'), pbr('asphalt_02'), pbr('concrete_pavement'),
    wallPbr('grey_plaster'), wallPbr('beige_wall_001'), wallPbr('blue_plaster_weathered'), wallPbr('clay_plaster'), wallPbr('brick_wall_005'),
  ]);
  const [sand, planks, lampG, holeG] = await Promise.all([pbr('red_sandstone_pavement'), pbr('brown_planks_03'), L.gltf.loadAsync(A + 'models/street_lamp_01/street_lamp_01.gltf'), L.gltf.loadAsync(A + 'models/water_manhole_cover/water_manhole_cover.gltf')]);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  await document.fonts?.load?.("600 80px Fraunces").catch(() => {});

  /* sky + an environment that has warm street lights in it, so paint and chrome pick them up */
  scene.background = hdr; scene.backgroundIntensity = 0.14; r.toneMappingExposure = 1;
  {
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ map: hdr, side: THREE.BackSide, color: 0x4a5878 })));
    const bx = (x, y, z, w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); es.add(m); };
    for (let z = -50; z <= 50; z += 12) for (const s of [-1, 1]) bx(s * 7, 6, z, 0.9, 0.9, 0.9, col(1, 0.62, 0.25, 22));
    for (let z = -48; z <= 48; z += 8) bx(0, 8.2, z, 18, 0.15, 0.15, col(1, 0.7, 0.3, 9));
    for (const s of [-1, 1]) bx(s * 12, 4, 0, 0.2, 5, 90, col(1, 0.72, 0.4, 1.4));
    bx(0, -0.5, 0, 120, 0.2, 120, col(0.03, 0.03, 0.04));
    const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(es, 0.02).texture; pm.dispose();
    scene.environmentIntensity = 0.32;
  }

  /* ---- ground ---- */
  const world = new THREE.Group(); scene.add(world);
  const road = new THREE.Mesh(planeW(10, 360, 3), asphalt); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -150); road.receiveShadow = true; world.add(road);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(boxW(4.6, 0.2, 360, 3), pave); p.position.set(s * 7.3, 0.1, -150); p.receiveShadow = true; world.add(p);
    const kerb = new THREE.Mesh(boxW(0.3, 0.22, 360, 2), pave); kerb.position.set(s * 5.05, 0.11, -150); world.add(kerb);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 360), new THREE.MeshStandardMaterial({ color: 0xcfcfc4, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); edge.rotation.x = -Math.PI / 2; edge.position.set(s * 4.6, 0.006, -150); world.add(edge);
  }
  // road-wide patina: darker, oil-stained strip down the middle of each lane so it does not look like a clean tile
  { const [c, x] = canvas2d(64, 512); x.clearRect(0, 0, 64, 512); const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 512); const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 45);
    for (const lx of [-2.4, 2.4]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 360), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.55 })); m.rotation.x = -Math.PI / 2; m.position.set(lx, 0.004, -150); world.add(m); } }

  /* ---- buildings: brick and plaster blocks with ledges, framed glass, balconies, ACs, shutters and shop signs ---- */
  const TINTS = [[1, 1, 1], [1, 0.9, 0.74], [0.96, 0.74, 0.58], [0.78, 0.9, 0.82], [0.96, 0.8, 0.86], [0.84, 0.88, 1], [1, 0.84, 0.5], [0.9, 0.62, 0.5]].map((a) => new THREE.Color(...a));
  const FRAMEC = [[0.05, 0.06, 0.07], [0.3, 0.17, 0.09], [0.6, 0.55, 0.46], [0.1, 0.24, 0.2], [0.45, 0.1, 0.08]].map((a) => new THREE.Color(...a));
  const SHUTC = [[0.55, 0.57, 0.6], [0.5, 0.2, 0.15], [0.2, 0.35, 0.5], [0.25, 0.45, 0.3], [0.7, 0.62, 0.35]].map((a) => new THREE.Color(...a));
  const NS = 8, brick = walls.length - 1, buckets = walls.map(() => []), dummy = new THREE.Object3D(), painters = [];
  let TX = text || {};
  const frames = [], litW = [], darkW = [], bals = [], acs = [], shops = [], shuts = [], signAt = [], tanks = [];
  for (const s of [-1, 1]) {
    let z = 40;
    while (z > GATE_Z + 14) {
      const w = 10 + R() * 9, off = R() * 0.8, floors = 2 + Math.floor(R() * 5), H = floors * 3.3 + (R() < 0.3 ? 1.2 : 0), D = 16, zc = z - w / 2;
      const mi = R() < 0.22 ? brick : Math.floor(R() * brick), tint = mi === brick ? new THREE.Color(1, 0.88, 0.82) : TINTS[Math.floor(R() * TINTS.length)], tile = mi === brick ? 2.4 : 4;
      const xf = s * (9.5 + off), ry = -s * Math.PI / 2, ryo = s > 0 ? Math.PI : 0, cols = Math.max(1, Math.floor((w - 1) / 3.2)), step = w / cols;
      const addB = (g) => { const ps = g.attributes.position, cc = new Float32Array(ps.count * 3); for (let i = 0; i < ps.count; i++) { const k = clamp(1.05 - ps.getY(i) / 24, 0.18, 1); cc.set([k * tint.r, k * tint.g, k * tint.b * 1.02], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); buckets[mi].push(g); };
      const blk = boxW(D, H, w, tile); blk.translate(s * (9.5 + off + D / 2), H / 2, zc); addB(blk);
      for (let f = 2; f <= floors; f++) { const lg = boxW(0.55, 0.22, w + 0.1, 2); lg.translate(xf - s * 0.175, f * 3.3 - 0.1, zc); addB(lg); }
      { const pp = boxW(0.3, 1.0, w, 2); pp.translate(xf - s * 0.05, H + 0.5, zc); addB(pp); const cp = boxW(0.55, 0.12, w + 0.06, 2); cp.translate(xf - s * 0.12, H + 1.06, zc); addB(cp); }
      for (let f = 1; f < floors; f++) for (let c = 0; c < cols; c++) {
        const y = f * 3.3 + 1.75, zz = z - (c + 0.5) * step, k = R();
        frames.push([xf, y, zz, ry, FRAMEC[Math.floor(R() * FRAMEC.length)]]);
        if (k < 0.7) litW.push([xf - s * 0.015, y, zz, ry, k < 0.58 ? col(1, 0.66 + R() * 0.1, 0.3 + R() * 0.1, 0.1 + R() * 0.34) : col(0.55, 0.78, 1, 0.1 + R() * 0.14)]);
        else darkW.push([xf - s * 0.015, y, zz, ry]);
        if (R() < 0.45) bals.push([xf, y - 0.95, zz, ryo, step * 0.78, new THREE.Color().setScalar(0.5 + R() * 0.25)]);
        if (R() < 0.16) acs.push([xf, y - 0.45, zz + (R() < 0.5 ? 1.05 : -1.05), ryo]);
      }
      // ground floor: lit shop or a rolling shutter, with a painted sign board
      if (R() < 0.6) shops.push([xf - s * 0.02, 1.55, zc, ry, w * 0.78, 2.5, col(1, 0.8, 0.6, 0.16 + R() * 0.14)]);
      else shuts.push([xf - s * 0.02, 1.55, zc, ry, w * 0.78, 2.5, SHUTC[Math.floor(R() * SHUTC.length)]]);
      signAt.push([xf - s * 0.54, 3.4, zc, ry, Math.floor(R() * NS)]);
      if (R() < 0.35) tanks.push([s * (9.5 + off + 5), H + 1.8, zc]);
      z -= w + 0.15;
    }
  }
  walls.forEach((m, i) => { if (!buckets[i].length) return; const mesh = new THREE.Mesh(mergeGeometries(buckets[i]), m); mesh.receiveShadow = true; world.add(mesh); });
  const mkI = (geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); im.count = n; world.add(im); return im; };
  const put = (im, i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, c) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (c) im.setColorAt(i, c); };
  const frameG = (() => {
    const sh = new THREE.Shape(); sh.moveTo(-0.75, -0.95); sh.lineTo(0.75, -0.95); sh.lineTo(0.75, 0.95); sh.lineTo(-0.75, 0.95); sh.closePath();
    const h = new THREE.Path(); h.moveTo(-0.55, -0.75); h.lineTo(-0.55, 0.75); h.lineTo(0.55, 0.75); h.lineTo(0.55, -0.75); h.closePath(); sh.holes.push(h);
    const e = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }), sill = new THREE.BoxGeometry(1.7, 0.08, 0.3).toNonIndexed(); sill.translate(0, -0.99, 0.15);
    return mergeGeometries([e, sill]);
  })();
  const winTex = (() => { const [c, x] = canvas2d(128, 192); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 192); const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.15)'); x.fillStyle = g; x.fillRect(0, 0, 128, 192); x.fillStyle = 'rgba(60,20,10,.55)'; x.fillRect(0, 0, 18, 192); x.fillRect(110, 0, 18, 192); x.fillStyle = '#20150c'; x.fillRect(61, 0, 6, 192); x.fillRect(0, 115, 128, 6); x.fillRect(0, 0, 128, 5); x.fillRect(0, 187, 128, 5); return srgb(c); })();
  const shopTex = (() => {
    const [c, x] = canvas2d(256, 256), r = rng(9); x.fillStyle = '#0d0905'; x.fillRect(0, 0, 256, 256);
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffd89a'); g.addColorStop(1, '#a8601f'); x.fillStyle = g; x.fillRect(8, 8, 240, 214);
    for (let row = 0; row < 4; row++) { const y = 20 + row * 46; x.fillStyle = 'rgba(40,20,6,.55)'; x.fillRect(8, y + 34, 240, 4); for (let k = 0; k < 14; k++) { const w = 10 + r() * 12, h = 14 + r() * 18, px = 14 + k * 16.5; x.fillStyle = `hsl(${Math.floor(r() * 360)},${50 + r() * 40}%,${35 + r() * 30}%)`; x.fillRect(px, y + 34 - h, w, h); } }
    x.fillStyle = 'rgba(30,14,4,.8)'; x.fillRect(8, 196, 240, 26); x.fillStyle = 'rgba(255,240,200,.9)'; x.fillRect(8, 8, 240, 5);
    x.fillStyle = 'rgba(12,6,2,.85)'; x.fillRect(110, 80, 34, 118); x.beginPath(); x.arc(127, 76, 13, 0, TAU); x.fill();
    return srgb(c);
  })();
  const shutMap = (() => { const [c, x] = canvas2d(8, 64); for (let y = 0; y < 64; y++) { const k = 0.7 + 0.3 * Math.cos((y / 8) * TAU); x.fillStyle = `rgb(${k * 200},${k * 200},${k * 205})`; x.fillRect(0, y, 8, 1); } const t = srgb(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 3); return t; })();
  const shutNrm = (() => { const [c, x] = canvas2d(8, 64), im = x.createImageData(8, 64); for (let y = 0; y < 64; y++) { const ny = Math.cos((y / 8) * TAU) * 0.75, nz = Math.sqrt(1 - ny * ny); for (let xx = 0; xx < 8; xx++) { const o = (y * 8 + xx) * 4; im.data[o] = 128; im.data[o + 1] = (ny * 0.5 + 0.5) * 255; im.data[o + 2] = (nz * 0.5 + 0.5) * 255; im.data[o + 3] = 255; } } x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 3); t.anisotropy = 8; return t; })();
  const railG = (() => { const a = [], bx = (sx, sy, sz, x, y, z) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z); a.push(g); }; bx(0.05, 0.05, 1, 0.96, 0.97, 0); bx(0.04, 0.04, 1, 0.96, 0.14, 0); for (let i = 0; i <= 14; i++) bx(0.025, 0.9, 0.012, 0.96, 0.52, -0.5 + i / 14); return mergeGeometries(a); })();
  const acG = (() => { const b = new THREE.BoxGeometry(0.6, 0.55, 0.9); b.translate(0.3, 0, 0); paint(b, new THREE.Color(0.8, 0.8, 0.78)); const f = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16); f.rotateZ(Math.PI / 2); f.translate(0.61, 0, 0); paint(f, new THREE.Color(0.04, 0.04, 0.04)); return mergeGeometries([b, f]); })();
  { const im = mkI(frameG, new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.1 }), frames.length); frames.forEach(([x, y, z, ry, c], i) => put(im, i, x, y, z, ry, 1, 1, 1, c)); }
  { const im = mkI(new THREE.PlaneGeometry(1.1, 1.5), new THREE.MeshBasicMaterial({ map: winTex }), litW.length); litW.forEach(([x, y, z, ry, c], i) => put(im, i, x, y, z, ry, 1, 1, 1, c)); }
  { const im = mkI(new THREE.PlaneGeometry(1.1, 1.5), new THREE.MeshStandardMaterial({ color: 0x0c1119, roughness: 0.06, metalness: 0.85, envMapIntensity: 2.4 }), darkW.length); darkW.forEach(([x, y, z, ry], i) => put(im, i, x, y, z, ry)); }
  { const slab = new THREE.BoxGeometry(1, 0.14, 1); slab.translate(0.5, 0, 0); const a = mkI(slab, new THREE.MeshStandardMaterial({ roughness: 0.9 }), bals.length), b = mkI(railG, new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.6 }), bals.length);
    bals.forEach(([x, y, z, ry, L, c], i) => { put(a, i, x, y, z, ry, 1, 1, L, c); put(b, i, x, y, z, ry, 1, 1, L); }); }
  { const im = mkI(acG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), acs.length); acs.forEach(([x, y, z, ry], i) => put(im, i, x, y, z, ry)); }
  { const im = mkI(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shopTex }), shops.length); shops.forEach(([x, y, z, ry, sx, sy, c], i) => put(im, i, x, y, z, ry, sx, sy, 1, c)); }
  { const im = mkI(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: shutMap, normalMap: shutNrm, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.45, metalness: 0.75, envMapIntensity: 1.2 }), shuts.length); shuts.forEach(([x, y, z, ry, sx, sy, c], i) => put(im, i, x, y, z, ry, sx, sy, 1, c)); }
  { const im = mkI(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1b1210, roughness: 0.8 }), signAt.length); signAt.forEach(([x, y, z], i) => put(im, i, x + Math.sign(x) * 0.1, y, z, 0, 0.12, 1.16, 4.5)); }
  { const im = mkI(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 14), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5 }), tanks.length); tanks.forEach(([x, y, z], i) => put(im, i, x, y, z)); }
  {
    const slots = [...Array(NS)].map(() => { const [c, x] = canvas2d(1024, 256); return { x, tex: srgb(c) }; });
    slots.forEach((sl, i) => {
      const parts = signAt.filter((q) => q[4] === i).map(([x, y, z, ry]) => { const g = new THREE.PlaneGeometry(4.4, 1.1); g.rotateY(ry); g.translate(x, y, z); return g; });
      if (parts.length) world.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map: sl.tex, color: col(1, 1, 1, 0.6) })));
    });
    painters.push((T) => slots.forEach((sl, i) => { const sh = T.shops || []; drawSign(sl.x, sh.length ? sh[i % sh.length] : '', i); sl.tex.needsUpdate = true; }));
  }

  /* ---- string lights, marigold strands, wires ---- */
  const bulbPos = [], flowerPos = [], wirePts = [];
  const strand = (a, b, sag, n, kind) => {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u];
      if (prev) wirePts.push(...prev, ...p); prev = p;
      if (kind === 'bulb') bulbPos.push(p); else if (kind === 'flower' && i % 1 === 0) flowerPos.push(p);
    }
  };
  for (let z = 14; z > GATE_Z + 16; z -= 11) {
    strand([-9.4, 9.6, z], [9.4, 9.6, z], 1.5, 30, 'bulb');
    strand([-9.4, 7.8, z - 5.5], [9.4, 7.8, z - 5.5], 2.1, 40, 'flower');
  }
  for (const s of [-1, 1]) for (let z = 20; z > GATE_Z + 16; z -= 6) { strand([s * 9.2, 4.4, z], [s * 9.2, 4.4, z - 6], 0.45, 8, 'bulb'); strand([s * 9.2, 5.3, z], [s * 9.2, 5.3, z - 6], 0.55, 10, 'flower'); }
  for (const s of [-1, 1]) for (const [x, y] of [[9.0, 6.4], [8.7, 7.2], [9.1, 8.8]]) for (let z = 30; z > GATE_Z + 16; z -= 14) strand([s * x, y, z], [s * x, y, z - 14], 0.7, 6, 'wire');
  for (let z = 20; z > GATE_Z + 16; z -= 38) for (const dy of [0, 0.5, 1.0]) strand([-9.4, 10.6 + dy, z], [9.4, 10.6 + dy, z - 9], 0.5, 3, 'wire');
  {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), bulbPos.length);
    bulbPos.forEach((p, i) => { dummy.position.set(...p); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, col(1, 0.76, 0.4, 2 + R() * 2)); }); world.add(im);
    const fm = fMat(0.5);
    const fi = new THREE.InstancedMesh(flowerGeo(false), fm, flowerPos.length);
    flowerPos.forEach((p, i) => { dummy.position.set(...p); dummy.rotation.set((R() - 0.5) * 0.8, R() * TAU, (R() - 0.5) * 0.8); dummy.scale.setScalar(0.5 + R() * 0.15); dummy.updateMatrix(); fi.setMatrixAt(i, dummy.matrix); fi.setColorAt(i, i % 9 === 4 ? new THREE.Color('#ff2f6a') : FLOWER_COLS[i % FLOWER_COLS.length]); }); world.add(fi);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
    world.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x050505 })));
  }

  /* ---- street lamps with a pool of warm light on the tarmac ---- */
  const poolTex = (() => { const [c, x] = canvas2d(128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: col(1, 0.7, 0.35, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloMat = new THREE.SpriteMaterial({ map: poolTex, color: col(1, 0.72, 0.4, 0.55), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  lampG.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = false; [].concat(o.material).forEach((m) => { if (/bulb/.test(m.name)) { m.emissive = new THREE.Color(1, 0.7, 0.35); m.emissiveIntensity = 6; m.emissiveMap = null; } }); });
  let side = 1;
  for (let z = 16; z > GATE_Z + 18; z -= 22) {
    const lamp = lampG.scene.clone(true); lamp.scale.setScalar(1.7); lamp.position.set(side * 5.7, 0.2, z); lamp.rotation.y = side > 0 ? Math.PI : 0; world.add(lamp);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(side * 2.2, 0.03, z); world.add(pool);
    const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(3.4); halo.position.set(side * 5.7, 0.2 + 3.3 * 1.7, z); world.add(halo);
    side = -side;
  }
  holeG.scene.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  for (const [x, z] of [[1.5, 12], [-2.2, -33], [2.8, -77], [-1.8, -112], [2.3, -146], [-2.9, -186], [1.4, -214], [-2.3, -250], [2.2, -286]]) { const m = holeG.scene.clone(true); m.scale.setScalar(1.6); m.position.set(x, 0.02, z); m.rotation.y = R() * TAU; world.add(m); }

  /* ---- the venue: gate, courtyard, hall, mandap ---- */
  const venue = new THREE.Group(); world.add(venue);
  const sandM = sand; sand.color.setScalar(1.7);
  {
    const sh = new THREE.Shape(); sh.moveTo(-16, 0); sh.lineTo(16, 0); sh.lineTo(16, 11); sh.lineTo(-16, 11); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-4.2, 0); hole.lineTo(4.2, 0); hole.lineTo(4.2, 6.2); hole.quadraticCurveTo(4.2, 8.8, 0, 10.2); hole.quadraticCurveTo(-4.2, 8.8, -4.2, 6.2); hole.closePath(); sh.holes.push(hole);
    const wg = new THREE.ExtrudeGeometry(sh, { depth: 1.8, bevelEnabled: false, curveSegments: 18 }), uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    const wall = new THREE.Mesh(wg, sandM); wall.position.set(0, 0, GATE_Z); wall.castShadow = false; venue.add(wall);
    // crenellations, chhatris, finials
    const merl = []; for (let x = -15.5; x <= 15.5; x += 1.6) { const b = boxW(0.9, 1.1, 1.2, 2); b.translate(x, 11.55, GATE_Z + 0.9); merl.push(b); } venue.add(new THREE.Mesh(mergeGeometries(merl), sandM));
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 1, envMapIntensity: 1.4 });
    for (const x of [-13, -8, 8, 13]) {
      const c = new THREE.Group(); c.position.set(x, 12.1, GATE_Z + 0.9); venue.add(c);
      for (const [px, pz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 10), sandM); p.position.set(px, 0.95, pz); c.add(p); }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 12, 0, TAU, 0, Math.PI / 2), gold); dome.position.y = 1.9; dome.scale.y = 1.15; c.add(dome);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.7, 8), gold); fin.position.y = 3.5; c.add(fin);
    }
    // wooden leaves with brass studs
    const door = (s) => {
      const g = new THREE.Group(); g.position.set(s * 4.2, 0, GATE_Z + 0.9);
      const lf = new THREE.Mesh(boxW(4.2, 6.3, 0.22, 2), planks); lf.position.set(-s * 2.1, 3.15, 0); lf.castShadow = true; g.add(lf);
      const brass = new THREE.MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.35, metalness: 1 });
      for (const y of [1.2, 3.1, 5.0]) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.28), brass); b.position.set(-s * 2.1, y, 0); g.add(b); }
      for (let i = 0; i < 40; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), brass); st.position.set(-s * (0.3 + (i % 10) * 0.4), 0.8 + Math.floor(i / 10) * 1.5, 0.13); g.add(st); }
      venue.add(g); return g;
    };
    var doorL = door(-1), doorR = door(1);
    // sign board, lit like a row of bulbs
    const [gc, x] = canvas2d(2048, 512), gateTex = srgb(gc);
    painters.push((T) => {
      x.clearRect(0, 0, 2048, 512); x.fillStyle = '#2a0710'; x.fillRect(0, 0, 2048, 512);
      x.strokeStyle = '#f2c14e'; x.lineWidth = 10; x.strokeRect(24, 24, 2000, 464);
      for (let i = 0; i < 86; i++) { const px = 44 + i * 23.4; for (const py of [44, 468]) { x.fillStyle = '#ffe6a3'; x.beginPath(); x.arc(px, py, 8, 0, TAU); x.fill(); } }
      // the couple's own words: shrink to fit inside the bulbs
      const fit = (s, f, px, y) => { x.font = f(px); while (px > 24 && x.measureText(s).width > 1880) { px -= 6; x.font = f(px); } x.fillText(s, 1024, y); };
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#ffd36a'; fit(T.gateNames || '', (px) => `italic 600 ${px}px Fraunces, serif`, 230, 220);
      x.fillStyle = '#ff9fc0'; fit(T.gateLine || '', (px) => `600 ${px}px Hind, sans-serif`, 62, 400); gateTex.needsUpdate = true;
    });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.75), new THREE.MeshBasicMaterial({ map: gateTex, color: col(1, 1, 1, 1.5), fog: false })); sg.position.set(0, 14.6, GATE_Z + 0.95); venue.add(sg);
        const back = new THREE.Mesh(new THREE.BoxGeometry(15.4, 4.15, 0.5), new THREE.MeshStandardMaterial({ color: 0x1a0509, roughness: 0.7 })); back.position.set(0, 14.6, GATE_Z + 0.55); venue.add(back);
    // marigold valance hanging inside the arch
    const vf = []; for (let xx = -3.9; xx <= 3.9; xx += 0.5) { const top = xx > 4.2 - 0.001 ? 6.2 : 10.2 - Math.pow(Math.abs(xx) / 4.2, 2.2) * 4.0, len = 2.2 + Math.sin(xx * 3) * 0.5; for (let k = 0; k < Math.round(len / 0.26); k++) vf.push([xx, top - 0.3 - k * 0.26, GATE_Z + 1.9]); }
    const vm = new THREE.InstancedMesh(flowerGeo(false), fMat(0.7), vf.length);
    vf.forEach((p, i) => { dummy.position.set(...p); dummy.rotation.set(Math.PI / 2 + (R() - 0.5) * 0.5, R() * TAU, (R() - 0.5) * 0.5); dummy.scale.setScalar(0.62); dummy.updateMatrix(); vm.setMatrixAt(i, dummy.matrix); vm.setColorAt(i, i % 6 === 2 ? new THREE.Color('#ff2f6a') : FLOWER_COLS[i % 6]); }); venue.add(vm);
    // courtyard
    const cy = new THREE.Mesh(planeW(40, 60, 3), sandM); cy.rotation.x = -Math.PI / 2; cy.position.set(0, 0.01, GATE_Z - 28); cy.receiveShadow = true; venue.add(cy);
    for (const s of [-1, 1]) { const sw = new THREE.Mesh(boxW(1.6, 7, 60, 3), sandM); sw.position.set(s * 20.8, 3.5, GATE_Z - 28); venue.add(sw); }
    const hallM = walls[1].clone(); hallM.vertexColors = false; hallM.color.setScalar(0.6); const hall = new THREE.Mesh(boxW(44, 14, 3, 4), hallM); hall.position.set(0, 7, GATE_Z - 57); venue.add(hall);
    const archL = []; for (let i = -3; i <= 3; i++) { const ar = new THREE.Shape(); ar.moveTo(-1.5, 0); ar.lineTo(1.5, 0); ar.lineTo(1.5, 3.6); ar.quadraticCurveTo(1.5, 5.2, 0, 6.2); ar.quadraticCurveTo(-1.5, 5.2, -1.5, 3.6); ar.closePath(); archL.push([i * 5.6, new THREE.ShapeGeometry(ar)]); }
    const am = new THREE.MeshBasicMaterial({ color: col(1, 0.55, 0.2, 0.4), fog: false });
    archL.forEach(([x, g]) => { const m = new THREE.Mesh(g, am); m.position.set(x, 0.6, GATE_Z - 55.4); venue.add(m); const col2 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 8, 12), sandM); col2.position.set(x + 2.8, 4, GATE_Z - 55.2); venue.add(col2); });
    for (const x of [-12, 0, 12]) { const dm = new THREE.Mesh(new THREE.SphereGeometry(3.2, 28, 14, 0, TAU, 0, Math.PI / 2), gold); dm.position.set(x, 14, GATE_Z - 57); dm.scale.y = 1.2; venue.add(dm); const fin = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.6, 8), gold); fin.position.set(x, 18, GATE_Z - 57); venue.add(fin); }
    // mandap in front of the hall
    const md = new THREE.Group(); md.position.set(0, 0, GATE_Z - 38); venue.add(md);
    for (const [px, pz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.6, 14), gold); p.position.set(px, 2.3, pz); p.castShadow = true; md.add(p); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 7.8), new THREE.MeshStandardMaterial({ color: 0xa3121f, roughness: 0.6 })); roof.position.y = 4.75; md.add(roof);
    const fr = []; for (let i = 0; i < 30; i++) for (const [ex, ez, ax] of [[-3.9 + i * 0.27, 3.9, 0], [-3.9 + i * 0.27, -3.9, 0], [3.9, -3.9 + i * 0.27, 1], [-3.9, -3.9 + i * 0.27, 1]]) for (let k = 0; k < 3; k++) fr.push([ex, 4.45 - k * 0.24, ez]);
    const mm = new THREE.InstancedMesh(flowerGeo(false), fMat(0.6), fr.length);
    fr.forEach((p, i) => { dummy.position.set(...p); dummy.rotation.set((R() - 0.5) * 0.6, R() * TAU, (R() - 0.5) * 0.6); dummy.scale.setScalar(0.55); dummy.updateMatrix(); mm.setMatrixAt(i, dummy.matrix); mm.setColorAt(i, FLOWER_COLS[i % 6]); }); md.add(mm);
    const glowM = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), new THREE.MeshBasicMaterial({ map: poolTex, color: col(1, 0.6, 0.25, 1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glowM.position.set(0, 2.4, 3.2); md.add(glowM);
    const ml = new THREE.PointLight(0xffa85a, 140, 40, 2); ml.position.set(0, 3.8, GATE_Z - 33); venue.add(ml);
    // string lights across the courtyard
    const cb = []; for (let zz = GATE_Z - 6; zz > GATE_Z - 54; zz -= 7) { for (let i = 0; i <= 28; i++) { const u = i / 28; cb.push([-20 + 40 * u, 9 - Math.sin(u * Math.PI) * 1.8, zz]); } }
    const ci = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), cb.length);
    cb.forEach((p, i) => { dummy.position.set(...p); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); ci.setMatrixAt(i, dummy.matrix); ci.setColorAt(i, col(1, 0.76, 0.4, 1.5 + R() * 1.5)); }); venue.add(ci);
  }

  /* ---- car, obstacles, pickups ---- */
  const rich = flowerGeo(true), low = flowerGeo('mid'), rose = roseGeo(), leaf = leafGeo();
  const built = buildCar(rich, low); const car = built.car; world.add(car); painters.push((T) => built.drawPlate(T.plate || ''));
  const moon = new THREE.DirectionalLight(0x9db5ff, 0.3); moon.castShadow = true; moon.shadow.mapSize.set(MOBILE ? 512 : 1024, MOBILE ? 512 : 1024);
  Object.assign(moon.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 50 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; scene.add(moon, moon.target);
  const fireLight = new THREE.PointLight(0xffffff, 0, 400, 2); scene.add(fireLight);
  const fx = sparks(scene);

  // flower beds down both sides of the road: marigolds and roses with leaves, in soil beds with stone kerbs
  {
    const step = MOBILE ? 1.25 : 0.95, mg = [], rs = [], lf = [];
    for (const sx of [-1, 1]) for (const off of [5.5, 6.2]) for (let z = 26; z > GATE_Z + 6; z -= step) { const p = [sx * (off + (Math.random() - 0.5) * 0.25), 0.44, z + Math.random() * 0.3]; (Math.random() < 0.38 ? rs : mg).push(p); lf.push(p); }
    const R2 = () => Math.random(), fill = (geo, mat, list, sc, tilt, cols, dy = 0) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => { dummy.position.set(p[0], p[1] + dy, p[2]); dummy.rotation.set((R2() - 0.5) * tilt, R2() * TAU, (R2() - 0.5) * tilt); const k = sc * (0.75 + R2() * 0.45); dummy.scale.setScalar(k); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (cols) im.setColorAt(i, cols[i % cols.length]); });
      world.add(im);
    };
    fill(low, fMat(0.35), mg, 1, 0.5, FLOWER_COLS); fill(rose, fMat(0.1), rs, 1, 0.4, ROSE_COLS, 0.03);
    fill(leaf, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), lf.concat(lf), 1.1, 0.3, null, -0.03);
    const soilM = new THREE.MeshStandardMaterial({ color: 0x2b1c12, roughness: 1 });
    for (const sx of [-1, 1]) {
      const soil = new THREE.Mesh(boxW(1.3, 0.24, 356, 1.5), soilM); soil.position.set(sx * 5.85, 0.32, -152); soil.receiveShadow = true; world.add(soil);
      for (const dx of [-0.68, 0.68]) { const kb = new THREE.Mesh(boxW(0.14, 0.26, 356, 2), pave); kb.position.set(sx * (5.85 + dx), 0.33, -152); world.add(kb); }
    }
  }
  const obstacles = [];
  const plan = [[-50, [['rick', 1]]], [-86, [['cow', 0], ['dhol', 2]]], [-122, [['rick', 2]]], [-158, [['dhol', 1], ['rick', 0]]], [-196, [['cow', 1]]], [-232, [['rick', 0], ['cow', 2]]], [-268, [['dhol', 0], ['dhol', 2]]], [-298, [['rick', 1]]]];
  for (const [z, list] of plan) for (const [kind, ln] of list) {
    const g = new THREE.Group(); g.position.set(LANES[ln], 0, z); world.add(g);
    const o = { kind, z, x: LANES[ln], g, hit: false };
    if (kind === 'rick') { g.add(buildRickshaw()); o.hw = 0.8; o.half = 1.7; o.v = 5; }
    else if (kind === 'dhol') { g.add(buildDhol(planks, low)); o.hw = 1.0; o.half = 1.9; o.v = 0; }
    else { const cow = buildCow(); cow.root.scale.setScalar(1.1); cow.root.position.x = -0.1; g.add(cow.root); o.cow = cow; o.hw = 1.0; o.half = 1.5; o.v = 0; }
    obstacles.push(o);
  }
  // pickups: a run of flowers in a free lane ahead of every row, plus an opening and a closing run
  const picks = [], addRun = (ln, z0, z1) => { for (let z = z0; z > z1; z -= 3) picks.push({ x: LANES[ln], z, y: 0.95, got: false }); };
  addRun(1, -14, -40);
  plan.forEach(([z, list], i) => { const used = list.map((q) => q[1]), free = [0, 1, 2].filter((l) => !used.includes(l)); addRun(free[i % free.length], z + 30, z + 8); });
  addRun(1, -312, -324);
  const pickMat = fMat(0.55);
  const pickMesh = new THREE.InstancedMesh(rich, pickMat, picks.length), roseMesh = new THREE.InstancedMesh(rose, fMat(0.2), picks.length);
  for (const m of [pickMesh, roseMesh]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.add(m); }
  picks.forEach((p, i) => { pickMesh.setColorAt(i, FLOWER_COLS[i % 6]); roseMesh.setColorAt(i, ROSE_COLS[i % 4]); });
  scene.add(new THREE.AmbientLight(0x1a2340, 0.12));

  await ensureFonts(TX); painters.forEach((f) => f(TX));

  /* ---- composer ---- */
  const post = composer(r, scene, cam, { ao: false, bloom: [MOBILE ? 0.4 : 0.6, 0.55, 1.0], grade: { tint: new THREE.Color(1.02, 0.98, 1.03), vig: 0.85, grain: 0.035, ca: 0.0012, lift: new THREE.Color(0.004, 0.004, 0.012) } });
  let aspect = 1;
  const resize = () => { aspect = fitAll(r, cam, canvas, post, (w, h) => { cam.fov = w / h < 0.9 ? 72 : 52; cam.updateProjectionMatrix(); fx.mat.uniforms.uPx.value = (h * DPR) / (2 * Math.tan((cam.fov * Math.PI) / 360)); }); };

  /* ---- game state ---- */
  const ev = {}, emit = (n, a) => ev[n]?.forEach((f) => f(a));
  let state = 'idle', t = 0, playT = 0, speed = 0, zc = 0, y = 0, vy = 0, score = 0, bumps = 0, shake = 0, jumpBuf = 0, ghost = 0, doors = 0, doorsOn = false, venueBlend = 0, fireT = 0, wheelRot = 0, grounded = true, won = false, lane = 1, cx = 0, vo = 0, vx = 0;
  const salvo = [];
  const BURST = [[1, 0.2, 0.3], [1, 0.75, 0.15], [0.3, 0.8, 1], [0.7, 0.35, 1], [0.3, 1, 0.5], [1, 0.5, 0.1]];
  const launch = (mode, kind) => {
    const c = BURST[Math.floor(Math.random() * BURST.length)], k = kind ?? (Math.random() < 0.3 ? 1 : Math.random() < 0.3 ? 2 : 0);
    const p = mode === 'venue' ? [(Math.random() - 0.5) * 70, 26 + Math.random() * 24, GATE_Z - 70 - Math.random() * 40] : [(Math.random() - 0.5) * 70, 28 + Math.random() * 22, zc - 80 - Math.random() * 70];
    fx.burst(p, c, k); fireLight.position.set(p[0], p[1] - 6, p[2]); fireLight.color.setRGB(c[0], c[1], c[2]); fireLight.userData.k = 1; emit('boom', k);
  };
  const steer = (d) => { if (state !== 'play' && state !== 'auto') return; const n = clamp(lane + d, 0, 2); if (n !== lane) { lane = n; emit('steer'); } };
  const bump = (o) => {
    o.hit = true; bumps++; speed = Math.min(speed, CRUISE * 0.45); shake = 0.6; ghost = 0.5;
    fx.puff([cx, 0.4, zc - 1.5], [0.5, 0.45, 0.4], 22, 4, 0.8, 0.5, 4); emit('bump', bumps);
    if (bumps >= 3 && state === 'play') goAuto();
  };
  const goAuto = () => { if (state === 'play') { state = 'auto'; emit('auto'); } };
  const win = () => { if (won) return; won = true; state = 'arrive'; for (let i = 0; i < 7; i++) salvo.push([i * 0.28, () => launch('venue', i % 3 === 1 ? 1 : i % 3)]); emit('win', { score, bumps }); };
  const snapVenue = () => { state = 'park'; zc = PARK_Z; speed = 0; y = 0; doorsOn = true; doors = 1; venueBlend = 1; won = true; };

  const camPos = new THREE.Vector3(0, 3, 8), camLook = new THREE.Vector3(0, 1.3, -10), lookT = new THREE.Vector3();
  const update = (dt) => {
    t += dt;
    if (state === 'play' || state === 'auto' || state === 'arrive') {
      if (state !== 'arrive') playT += dt;
      if (state === 'play' && playT >= TIME_LIMIT) goAuto();
      let target = state === 'auto' ? 70 : CRUISE;
      if (state === 'arrive') { const rem = zc - PARK_Z; target = clamp(rem * 0.85, 0.5, 24); if (rem < 0.3) { state = 'park'; speed = 0; } }
      speed += (target - speed) * (1 - Math.exp(-dt * (state === 'arrive' ? 2.4 : 1.5)));
      zc -= speed * dt;
      if (state !== 'arrive' && state !== 'park' && zc < GATE_Z + 70 && !doorsOn) doorsOn = true;
      if ((state === 'play' || state === 'auto') && zc < GATE_Z + 34) win();
      if (state === 'park') speed = 0;
      const tx = LANES[lane]; cx += (tx - cx) * (1 - Math.exp(-dt * 13)); ghost = Math.max(0, ghost - dt);
      for (const o of obstacles) {
        if (o.v && state !== 'park') { o.z -= o.v * dt; o.g.position.z = o.z; }
        if (state !== 'play' || o.hit || ghost > 0) continue;
        if (Math.abs(zc - o.z) < o.half && Math.abs(cx - o.x) < o.hw + 0.8) bump(o);
      }
      if (state === 'play') for (const p of picks) { if (p.got) continue; if (Math.abs(p.z - zc) < 1.7 && Math.abs(p.x - cx) < 1.35) { p.got = true; score++; fx.puff([p.x, p.y, p.z], [1, 0.7, 0.15], 12, 3.5, 0.5, 0.22, 3); emit('coin', score); } }
      emit('tick', { progress: clamp(-zc / -GATE_Z), t: playT, bumps, x: cx });
    }
    if (state === 'idle') { speed = 0; }
    if (doorsOn) doors = Math.min(1, doors + dt / 1.8);
    const open = 1 - Math.pow(1 - doors, 3); doorL.rotation.y = open * 1.8; doorR.rotation.y = -open * 1.8;
    if (state === 'park') venueBlend = Math.min(1, venueBlend + dt / 2.6);
    // car
    wheelRot += (speed / 0.37) * dt; built.wheels.forEach((w) => (w.rotation.x = wheelRot));
    const bob = Math.sin(t * 14 + zc) * 0.012 * Math.min(1, speed / 10) + Math.sin(t * 9) * 0.004;
    { const lean = (LANES[lane] - cx); car.position.set(cx, bob, zc); car.rotation.y = -lean * 0.1; car.rotation.z = lean * 0.05 + Math.sin(t * 3.3) * 0.004 * (speed / 15); }
    built.arm.rotation.z = -2.5 + Math.sin(t * 5) * 0.35; built.groom.rotation.y = Math.sin(t * 1.3) * 0.08; built.drv.rotation.y = Math.sin(t * 0.9) * 0.05;
    const hs = state === 'park' ? 0.6 : 1; built.heads.forEach((h) => (h.intensity = 420 * hs));
    moon.position.set(zc * 0 - 7, 15, zc + 8); moon.target.position.set(cx, 0, zc);
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i], near = !p.got && p.z < zc + 3.5 && p.z > zc - 110, isR = i % 3 === 2;
      dummy.position.set(p.x, p.y + Math.sin(t * 3 + i) * 0.06, p.z); dummy.rotation.set(0.9, t * 1.6 + i, 0);
      dummy.scale.setScalar(near && !isR ? 1.3 : 0); dummy.updateMatrix(); pickMesh.setMatrixAt(i, dummy.matrix);
      dummy.scale.setScalar(near && isR ? 1.5 : 0); dummy.updateMatrix(); roseMesh.setMatrixAt(i, dummy.matrix);
    }
    pickMesh.instanceMatrix.needsUpdate = roseMesh.instanceMatrix.needsUpdate = true;
    // fireworks
    fireT -= dt;
    if (fireT <= 0 && (state === 'play' || state === 'auto' || state === 'idle')) { launch('road'); fireT = 1.1 + Math.random() * 1.2; }
    else if (fireT <= 0 && (state === 'arrive' || state === 'park')) { launch('venue'); fireT = 0.7 + Math.random() * 1.0; }
    for (let i = salvo.length - 1; i >= 0; i--) { salvo[i][0] -= dt; if (salvo[i][0] <= 0) { salvo[i][1](); salvo.splice(i, 1); } }
    fireLight.intensity = (fireLight.userData.k || 0) * 1600; fireLight.userData.k = Math.max(0, (fireLight.userData.k || 0) - dt * 2.4);
    fx.update(dt);
    // camera
    shake = Math.max(0, shake - dt * 2.2);
    const port = aspect < 0.9, back = (port ? 5.6 : 4.5) + speed * 0.03, hi = port ? 3.4 : 2.9;
    let px, py, pz, lx, ly, lz;
    if (state === 'idle') { px = Math.sin(t * 0.35) * 1.6; py = hi + 0.5 + Math.sin(t * 0.5) * 0.12; pz = zc + back + (port ? 3.8 : 4.2); lx = 0; ly = 1.4; lz = zc - 14; }
    else { px = cx * 0.6; py = hi; pz = zc + back; lx = cx * 0.85; ly = 1.0; lz = zc - 18; }
    if (venueBlend > 0) { const k = venueBlend * venueBlend * (3 - 2 * venueBlend), vx = Math.sin(t * 0.14) * 3, vz = GATE_Z - 4; px += (vx - px) * k; py += ((port ? 2.9 : 2.5) - py) * k; pz += ((port ? vz + 2 : vz) - pz) * k; lx += (0 - lx) * k; ly += ((port ? 6.2 : 4.2) - ly) * k; lz += (GATE_Z - 52 - lz) * k; }
    camPos.lerp(new THREE.Vector3(px, py, pz), state === 'idle' ? 1 : 1 - Math.exp(-dt * 7));
    lookT.set(lx, ly, lz); camLook.lerp(lookT, 1 - Math.exp(-dt * 8));
    cam.position.copy(camPos); cam.position.x += (Math.random() - 0.5) * shake * 0.18; cam.position.y += (Math.random() - 0.5) * shake * 0.18;
    cam.lookAt(camLook); cam.rotation.z += Math.sin(t * 40) * shake * 0.01;
    const idle = state === 'idle'; vo += ((idle ? (port ? 0.55 : 0.1) : 0) - vo) * Math.min(1, dt * 5); vx += ((idle && !port ? 0.5 : 0) - vx) * Math.min(1, dt * 5);
    const baseFov = aspect < 0.9 ? 72 : 52, fv = (2 * Math.atan(Math.tan(((baseFov + clamp(speed / 60, 0, 1) * 9) * Math.PI) / 360) * (1 + vo)) * 180) / Math.PI;
    const W = canvas.clientWidth, Hh = canvas.clientHeight;
    if (vo > 0.002 || vx > 0.002) { cam.aspect = (W * (1 + vx)) / (Hh * (1 + vo)); cam.setViewOffset(W * (1 + vx), Hh * (1 + vo), 0, vo * Hh, W, Hh); } else if (cam.view?.enabled) { cam.clearViewOffset(); cam.aspect = W / Hh; cam.updateProjectionMatrix(); }
    if (Math.abs(cam.fov - fv) > 0.05) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); fx.mat.uniforms.uPx.value = (canvas.clientHeight * DPR) / (2 * Math.tan((cam.fov * Math.PI) / 360)); }
    post.grade.uniforms.t.value = t;
  };

  let active = true, last = 0, raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (!active) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    resize(); update(dt); post.c.render(dt);
  };
  resize(); camPos.set(0, 2.6, 7); frame(performance.now());
  update(0.016);

  return {
    on(n, f) { (ev[n] ||= []).push(f); },
    start() { if (state !== 'idle') return; state = 'play'; speed = 0; playT = 0; emit('begin'); },
    tap() { if (state === 'idle') this.start(); },
    steer,
    get x() { return cx; }, get lane() { return lane; },
    skip() { if (state !== 'park') snapVenue(); },
    setActive(b) { active = b; },
    get state() { return state; }, get score() { return score; }, get bumps() { return bumps; },
    get time() { return playT; },
    async redrawText(T) { TX = { ...TX, ...T }; await ensureFonts(TX); painters.forEach((f) => f(TX)); },
    dispose() { cancelAnimationFrame(raf); r.dispose(); },
  };
}
