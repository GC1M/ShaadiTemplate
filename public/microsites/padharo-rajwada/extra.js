// padharo extras, all plain three.js on the same CC0 scans as gl.js:
//   chaupar():     a cross-shaped embroidered cloth board, cowrie shells as the dice, a brass token that hops to each event.
//   safaViewer():  a wrapped safa turban on a milliner's block, recoloured and re-tied with one tap.
//   puppetViewer(): a painted-wood kathputli on strings that dances.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MOBILE, DPR, TAU, loaders, pbr as pbrAt } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const out3 = (t) => 1 - (1 - t) ** 3;
const rnd = (a, b) => a + Math.random() * (b - a);
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const tex = (c, srgb = true, rep) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); return t; };

/* ---------------- a small view: renderer, scene, camera, lit by the dusk sky, with its own loop ---------------- */
let hdrP;
const hdr = () => (hdrP ??= new RGBELoader().loadAsync(`${A}hdri/qwantani_sunset_puresky_1k.hdr`));
async function view(canvas, { alpha = false, fov = 30, shadows = true, env = 0.5, exposure = 1 } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  r.setPixelRatio(DPR); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = exposure;
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(await hdr()).texture; pm.dispose(); scene.environmentIntensity = env;
  const v = { r, scene, cam, tick: () => {}, onResize: () => {}, aspect: 1 };
  let raf = 0, active = true, last = performance.now();
  const t0 = last;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { last = now; return; }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && (canvas.width !== Math.round(w * DPR) || canvas.height !== Math.round(h * DPR))) { r.setSize(w, h, false); cam.aspect = v.aspect = w / h; v.onResize(v.aspect); cam.updateProjectionMatrix(); }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    v.tick((now - t0) / 1000, dt); r.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);
  v.setActive = (a) => { active = a; };
  v.dispose = () => {
    cancelAnimationFrame(raf);
    scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((x) => x?.isTexture && x.dispose()); m.dispose(); }); });
    scene.environment?.dispose(); r.dispose(); r.forceContextLoss();
  };
  return v;
}
const key = (scene, color, i, pos, size = 8, map = 2048) => {
  const l = new THREE.DirectionalLight(color, i); l.position.set(...pos); l.castShadow = true; l.shadow.mapSize.setScalar(MOBILE ? Math.min(map, 1024) : map);
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 60 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 4; scene.add(l); return l;
};

// a plain weave (warp and weft threads, a few slubs), white so the material colour tints it
function weave(size = 512, threads = 96) {
  const [c, g] = canvas2d(size), s = size / threads;
  g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < threads; i++) {
    g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.1})`; g.fillRect(i * s, 0, s * 0.45, size);
    g.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.15})`; g.fillRect(0, i * s, size, s * 0.4);
  }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`; g.fillRect(Math.random() * size, Math.random() * size, s * (2 + Math.random() * 6), s * 0.5); }
  return c;
}

// a surface from f(u, v): u 0..1 along, v -1..1 across
function ribbon(f, nu, nv, uScale = 1) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { f(i / nu, -1 + (2 * j) / nv, p); pos.push(p.x, p.y, p.z); uv.push((i / nu) * uScale, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* =====================================================================
   SAFA: layered wraps of cloth round a head form, a gold band, a kalgi brooch and a loose tail
   ===================================================================== */
function turban(mat, gold, { R = 8, rx = 0.95, ry = 1.0, rz = 1.0, lo = 1.6, tail: tail_ = 1 } = {}) {
  const g = new THREE.Group(), rings = [];
  for (let i = 0; i < R; i++) {
    const k = i / (R - 1), th0 = lerp(lo, 0.42, k), tilt = (i % 2 ? 1 : -1) * rnd(0.26, 0.42), ph0 = rnd(0, TAU), half = 0.27 + 0.03 * k, seed = i * 2.3;
    const geo = ribbon((u, v, p) => {
      const ph = u * TAU, th = clamp(th0 + tilt * Math.cos(ph - ph0) + v * half, 0.06, 1.75), w = 1 - v * v;
      const s = 1.1 + 0.15 * (0.5 * (1 - v)) ** 0.7 * Math.min(1, w * 4) + 0.008 * Math.sin(ph * 5 + seed) * w + 0.003 * Math.sin(ph * 17 + seed) * w + 0.01 * i;
      p.set(rx * s * Math.sin(th) * Math.cos(ph), ry * s * Math.cos(th), rz * s * Math.sin(th) * Math.sin(ph));
    }, MOBILE ? 96 : 160, 10, 12);
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); rings.push(m);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, TAU, 0, 0.5), mat); cap.scale.set(rx * 1.16, ry * 1.16, rz * 1.16); cap.castShadow = true; g.add(cap); rings.push(cap);
  // the gold kinari band low on the wrap
  const band = new THREE.Mesh(ribbon((u, v, p) => { const ph = u * TAU, th = lo + 0.14 + v * 0.045 + 0.04 * Math.cos(ph - 1); p.set(rx * 1.2 * Math.sin(th) * Math.cos(ph), ry * 1.2 * Math.cos(th), rz * 1.2 * Math.sin(th) * Math.sin(ph)); }, 160, 4, 40), gold); band.castShadow = true; g.add(band);
  // the loose tail, swept over the right shoulder
  const curve = new THREE.CatmullRomCurve3([[-0.1, 1.1, -0.7], [0.45, 1.18, -1.15], [1.05, 0.5, -1.2], [1.35, -0.35, -0.85], [1.3, -1.15, -0.35]].map((a) => new THREE.Vector3(...a)));
  const tail = new THREE.Mesh(ribbon((u, v, p) => {
    const c = curve.getPoint(u), t = curve.getTangent(u), side = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 0, 1)).normalize(), wd = 0.34 * (0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.5) * (u > 0.85 ? 1 - (u - 0.85) * 0.8 : 1);
    p.copy(c).addScaledVector(side, v * wd).add(new THREE.Vector3(0.06 * Math.sin(v * 4 + u * 9), 0, 0.07 * Math.sin(v * 5 + u * 7)));
  }, 70, 12, 4), mat); tail.castShadow = tail.receiveShadow = true; tail.scale.setScalar(tail_); g.add(tail);
  // a kalgi: gold plate, ruby, pearls and an egret plume
  const k = new THREE.Group(), ruby = new THREE.MeshPhysicalMaterial({ color: 0x8a0016, roughness: 0.08, clearcoat: 1, metalness: 0.1 }), pearl = new THREE.MeshPhysicalMaterial({ color: 0xfaf3e6, roughness: 0.2, clearcoat: 1 });
  const plate = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 16), gold); plate.scale.set(1, 1.35, 0.3); k.add(plate);
  const rb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), ruby); rb.position.z = 0.05; k.add(rb);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, pr = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), pearl); pr.position.set(Math.cos(a) * 0.13, Math.sin(a) * 0.19 - 0.02, 0.04); k.add(pr); }
  for (let i = 0; i < 4; i++) { const pr = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), pearl); pr.position.set(-0.06 + i * 0.04, -0.27 - (i % 2) * 0.04, 0.03); k.add(pr); }
  const plume = new THREE.MeshStandardMaterial({ color: 0xf6f0e4, roughness: 0.75, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.12, c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(Math.sin(a) * 0.12, 0.45, 0.06), new THREE.Vector3(Math.sin(a) * 0.3 + 0.08, 0.78 - Math.abs(a) * 0.3, -0.05), new THREE.Vector3(Math.sin(a) * 0.5 + 0.2, 0.85 - Math.abs(a) * 0.55, -0.2)]);
    const fe = new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.006 + (i % 2) * 0.004, 4), plume); fe.castShadow = true; k.add(fe);
  }
  k.position.set(0, ry * 1.2 * Math.cos(0.95), rz * 1.2 * Math.sin(0.95)); k.rotation.x = -0.35; g.add(k);
  return { group: g, rings };
}

export async function safaViewer(canvas, { color = '#f08a24' } = {}) {
  const v = await view(canvas, { alpha: true, fov: 26, env: 0.7, exposure: 1.05 }), { scene, cam } = v;
  const w = tex(weave(512, 110), true, [10, 1]), wb = tex(weave(512, 110), false, [10, 1]);
  const cloth = new THREE.MeshPhysicalMaterial({ color, map: w, bumpMap: wb, bumpScale: 0.6, roughness: 0.82, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.32, bumpMap: wb, bumpScale: 0.8 });
  const root = new THREE.Group(); scene.add(root);
  // a milliner's head block on a turned wooden foot
  const clay = new THREE.MeshStandardMaterial({ color: 0xb78e68, roughness: 0.92 }), wood = new THREE.MeshStandardMaterial({ color: 0x6a3a1e, roughness: 0.5, metalness: 0.05 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), clay); head.scale.set(0.88, 1.02, 0.94); head.castShadow = head.receiveShadow = true; root.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.0, 28), clay); neck.position.y = -1.25; neck.castShadow = true; root.add(neck);
  const foot = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.95, 0], [0.98, 0.05], [0.9, 0.1], [0.5, 0.14], [0.3, 0.24], [0.32, 0.4], [0, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 48), wood); foot.position.y = -1.95; foot.castShadow = foot.receiveShadow = true; root.add(foot);
  const T = turban(cloth, gold, { rx: 0.88, ry: 1.02, rz: 0.94 }); root.add(T.group);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.95; floor.receiveShadow = true; scene.add(floor);
  const k = key(scene, 0xfff1dc, 3.0, [-2.2, 7, 6.5], 7, 1024); k.shadow.radius = 8;
  const rim = new THREE.DirectionalLight(0xffc890, 1.4); rim.position.set(5, 3, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x8a5a3a, 0.35));
  root.position.y = 0.55;
  v.onResize = (a) => { const d = a < 0.9 ? 9.6 / Math.max(0.55, a) * 0.82 : 9.4; cam.position.set(0, 0.9, d); cam.lookAt(0, 0.3, 0); };
  // tying: the wraps drop on one after another
  let tie = -1, spin = 0;
  const all = T.rings;
  const api = {
    setColor(c) { cloth.color.set(c); cloth.sheenColor.set(c).lerp(new THREE.Color(0xffffff), 0.35); tie = performance.now(); spin = 1; },
    setActive: v.setActive, dispose: v.dispose,
  };
  v.tick = (t) => {
    const sinceTie = tie < 0 ? 9 : (performance.now() - tie) / 1000;
    all.forEach((m, i) => { const p = ease(clamp((sinceTie - i * 0.07) / 0.45)); m.visible = p > 0; m.scale.setScalar(lerp(1.22, 1, p)); m.position.y = (1 - p) * 0.7; });
    root.rotation.y = Math.sin(t * 0.45) * 0.38 + (spin ? out3(clamp(sinceTie / 1.4)) * TAU : 0);
    root.position.y = 0.55 + Math.sin(t * 0.8) * 0.01;
  };
  v.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight); v.onResize(v.aspect);
  return api;
}

/* =====================================================================
   KATHPUTLI: painted wood face, brocade angarkha, a long swinging skirt, strings to a wooden bar
   ===================================================================== */
function facePaint() {
  const [c, g] = canvas2d(1024, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#e2ad7a'); gr.addColorStop(1, '#d19a68'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(110,60,20,${Math.random() * 0.07})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * 512; g.moveTo(0, y); g.bezierCurveTo(300, y + rnd(-14, 14), 700, y + rnd(-14, 14), 1024, y); g.stroke(); }
  const fx = 512; // the face is centred on u = .5
  g.fillStyle = 'rgba(225,90,70,.28)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(fx + s * 105, 300, 44, 34, 0, 0, TAU); g.fill(); }
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.fillStyle = '#fbf6ea'; g.beginPath(); g.moveTo(fx + s * 40, 236); g.quadraticCurveTo(fx + s * 85, 196, fx + s * 138, 232); g.quadraticCurveTo(fx + s * 88, 262, fx + s * 40, 236); g.fill();
    g.fillStyle = '#26110a'; g.beginPath(); g.arc(fx + s * 88, 232, 17, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(fx + s * 82, 226, 5, 0, TAU); g.fill();
    g.strokeStyle = '#1c0b06'; g.lineWidth = 7; g.beginPath(); g.moveTo(fx + s * 34, 238); g.quadraticCurveTo(fx + s * 85, 190, fx + s * 144, 230); g.stroke();
    g.lineWidth = 9; g.beginPath(); g.moveTo(fx + s * 36, 180); g.quadraticCurveTo(fx + s * 90, 140, fx + s * 150, 178); g.stroke();
  }
  g.strokeStyle = '#a2693f'; g.lineWidth = 5; g.beginPath(); g.moveTo(fx - 4, 238); g.quadraticCurveTo(fx - 22, 300, fx - 8, 326); g.quadraticCurveTo(fx + 6, 336, fx + 22, 326); g.stroke();
  g.fillStyle = '#b3202c'; g.beginPath(); g.moveTo(fx - 48, 386); g.quadraticCurveTo(fx, 366, fx + 48, 386); g.quadraticCurveTo(fx, 424, fx - 48, 386); g.fill();
  g.strokeStyle = '#150805'; g.lineWidth = 12; g.beginPath(); g.moveTo(fx - 22, 360); g.quadraticCurveTo(fx - 120, 340, fx - 176, 300); g.quadraticCurveTo(fx - 196, 276, fx - 172, 270); g.stroke();
  g.beginPath(); g.moveTo(fx + 22, 360); g.quadraticCurveTo(fx + 120, 340, fx + 176, 300); g.quadraticCurveTo(fx + 196, 276, fx + 172, 270); g.stroke();
  g.fillStyle = '#c0262d'; g.beginPath(); g.ellipse(fx, 150, 11, 20, 0, 0, TAU); g.fill();
  const t = tex(c); t.offset.x = 0.25; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function brocade(w, h, base, accent, pattern) {
  const [c, g] = canvas2d(w, h); g.fillStyle = base; g.fillRect(0, 0, w, h);
  pattern(g, w, h, accent);
  const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = 0.92 + Math.random() * 0.14; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } g.putImageData(img, 0, 0);
  return c;
}
const skirtPat = (g, w, h) => {
  g.fillStyle = '#d9a441'; for (const y of [0.04, 0.09, 0.62]) g.fillRect(0, h * y, w, h * 0.022);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) { const x = (i + (r % 2) * 0.5) * (w / 16) + 14, y = h * (0.2 + r * 0.085); g.fillStyle = '#f6e3b0'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.fillStyle = '#d9a441'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + Math.cos(k) * 13, y + Math.sin(k) * 13, 2.4, 0, TAU); g.fill(); } }
  for (let i = 0; i < 40; i++) { g.fillStyle = '#d7dde2'; g.beginPath(); g.arc((i + 0.5) * (w / 40), h * 0.115, 4, 0, TAU); g.fill(); }
};
const chestPat = (g, w, h) => {
  g.fillStyle = '#d9a441'; g.fillRect(0, h * 0.08, w, h * 0.04); g.fillRect(0, h * 0.82, w, h * 0.04);
  for (let i = 0; i < 12; i++) for (let r = 0; r < 4; r++) { g.fillStyle = '#f2c868'; g.beginPath(); g.arc((i + 0.5) * (w / 12), h * (0.25 + r * 0.14), 6, 0, TAU); g.fill(); }
};

export async function puppetViewer(canvas) {
  const v = await view(canvas, { alpha: true, fov: 27, env: 0.45, exposure: 1.05 }), { scene, cam } = v;
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b3b1c, roughness: 0.55 }), gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.3 });
  const faceM = new THREE.MeshPhysicalMaterial({ map: facePaint(), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xd9a06c, roughness: 0.45, clearcoat: 0.4 });
  const skirtT = tex(brocade(1024, 512, '#a81e2b', '#d9a441', skirtPat), true, [3, 1]), chestT = tex(brocade(512, 256, '#0f6b73', '#d9a441', chestPat), true, [2, 1]);
  const skirtM = new THREE.MeshPhysicalMaterial({ map: skirtT, roughness: 0.78, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffb0a0), side: THREE.DoubleSide });
  const chestM = new THREE.MeshPhysicalMaterial({ map: chestT, roughness: 0.7, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x9ff0f0), side: THREE.DoubleSide });
  const puppet = new THREE.Group(); scene.add(puppet);
  const cast = (o) => { o.castShadow = o.receiveShadow = true; return o; };
  // skirt: a flared lathe whose hem we ripple every frame
  const sk = new THREE.LatheGeometry(Array.from({ length: 16 }, (_, i) => { const t = i / 15; return new THREE.Vector2(0.3 + 0.7 * t ** 1.35, -1.35 * t); }), 56);
  const skBase = sk.attributes.position.array.slice(), skirt = cast(new THREE.Mesh(sk, skirtM)); puppet.add(skirt);
  const torso = cast(new THREE.Mesh(new THREE.LatheGeometry([[0.3, 0], [0.36, 0.2], [0.42, 0.5], [0.4, 0.68], [0.26, 0.82], [0.12, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 40), chestM)); puppet.add(torso);
  const neck = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 16), skin)); neck.position.y = 0.95; puppet.add(neck);
  const headG = new THREE.Group(); headG.position.y = 1.32; puppet.add(headG);
  const head = cast(new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), faceM)); head.scale.set(0.9, 1.06, 0.95); headG.add(head);
  for (const s of [-1, 1]) { const e = cast(new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), gold)); e.position.set(s * 0.37, -0.12, 0.02); headG.add(e); const ring = cast(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 20), gold)); ring.position.set(s * 0.37, -0.2, 0.02); headG.add(ring); }
  const tw = tex(weave(512, 90), true, [8, 1]), cloth = new THREE.MeshPhysicalMaterial({ color: 0xf08a24, map: tw, roughness: 0.82, sheen: 1, sheenRoughness: 0.5, side: THREE.DoubleSide });
  const T = turban(cloth, gold, { R: 5, rx: 0.4 * 0.9, ry: 0.4 * 1.06, rz: 0.4 * 0.95, lo: 0.98, tail: 0.45 }); T.group.scale.setScalar(1.0); T.group.position.y = 0.02; headG.add(T.group);
  // arms: sleeve, gold cuff, hand
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.43, 0.74, 0);
    const sl = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.62, 6, 16), chestM)); sl.position.y = -0.36; g.add(sl);
    const cuff = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16), gold)); cuff.position.y = -0.73; g.add(cuff);
    const hand = cast(new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), skin)); hand.position.y = -0.84; g.add(hand);
    const tip = new THREE.Object3D(); tip.position.y = -0.84; g.add(tip); puppet.add(g); return { g, s, tip };
  });
  // the control bar and its strings
  const bar = new THREE.Group(), barMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 12), wood)); barMesh.rotation.z = Math.PI / 2; bar.add(barMesh);
  for (const x of [-0.95, 0.95]) { const k = cast(new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), wood)); k.position.x = x; bar.add(k); }
  const stem = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), wood)); stem.position.y = 0.25; bar.add(stem);
  scene.add(bar);
  const anchors = [[-0.9, 0], [0.9, 0], [-0.18, 0], [0.18, 0], [0, 0]], targets = [arms[0].tip, arms[1].tip, headG, headG, headG], offs = [[0, 0.04, 0], [0, 0.04, 0], [-0.22, 0.38, 0.05], [0.22, 0.38, 0.05], [0, 0.46, 0]];
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(anchors.length * 6), 3));
  scene.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xf0e4c8, transparent: true, opacity: 0.8 })));
  key(scene, 0xfff0d8, 3.2, [-3, 5, 7], 4.5, 1024);
  const rim = new THREE.DirectionalLight(0x8fd8e0, 1.1); rim.position.set(4, 2, -5); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x1a4a50, 0.4));
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.ShadowMaterial({ opacity: 0.18 })); wall.position.z = -2.4; wall.receiveShadow = true; scene.add(wall);
  v.onResize = (a) => { const d = a < 1 ? 11.4 / Math.max(0.5, a) * 0.8 : 12; cam.position.set(0, 0.9, d); cam.lookAt(0, 0.95, 0); };
  v.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight); v.onResize(v.aspect);

  let dance = 0, amp = 0; const p = new THREE.Vector3(), q = new THREE.Vector3();
  v.tick = (t, dt) => {
    amp = lerp(amp, dance > 0 ? 1 : 0, 1 - Math.exp(-dt * 4)); dance = Math.max(0, dance - dt);
    const a = 0.18 + amp, w = t * (3.4 + amp * 1.6);
    puppet.position.set(Math.sin(w * 0.5) * 0.12 * a, 0.5 + Math.abs(Math.sin(w)) * 0.16 * amp + Math.sin(t * 1.3) * 0.02, 0);
    puppet.rotation.set(0, Math.sin(w * 0.5) * 0.45 * a, Math.sin(w * 0.5) * 0.06 * a);
    arms[0].g.rotation.z = -0.18 - (Math.sin(w * 2) * 0.9 + 0.5) * amp - Math.sin(t * 1.6) * 0.04; arms[1].g.rotation.z = 0.18 + (Math.sin(w * 2 + 1.6) * 0.9 + 0.5) * amp + Math.sin(t * 1.6 + 1) * 0.04;
    headG.rotation.set(Math.sin(w) * 0.05 * a, Math.sin(w * 0.5) * 0.2 * amp, Math.sin(w * 0.5 + 1) * 0.12 * a);
    const pa = sk.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = skBase[i * 3], y = skBase[i * 3 + 1], z = skBase[i * 3 + 2], f = (-y / 1.35) ** 1.5, sw = Math.sin(w * 1.5 + Math.atan2(z, x) * 2 + y * 2) * 0.1 * f * a; pa.setXYZ(i, x * (1 + sw), y + Math.abs(sw) * 0.05 * f, z * (1 + sw)); }
    pa.needsUpdate = true; sk.computeVertexNormals();
    bar.position.set(puppet.position.x * 0.8, 3.15 + Math.sin(t * 1.3) * 0.02, 0); bar.rotation.z = Math.sin(w * 2) * 0.1 * amp;
    bar.updateMatrixWorld(true); puppet.updateMatrixWorld(true);
    const ps = sg.attributes.position;
    anchors.forEach(([x], i) => { p.set(x, 0, 0).applyMatrix4(bar.matrixWorld); targets[i].getWorldPosition(q); q.add(new THREE.Vector3(...offs[i]).applyQuaternion(puppet.quaternion)); ps.setXYZ(i * 2, p.x, p.y, p.z); ps.setXYZ(i * 2 + 1, q.x, q.y, q.z); });
    ps.needsUpdate = true;
  };
  return { dance(sec = 3.6) { dance = sec; }, setActive: v.setActive, dispose: v.dispose };
}

/* =====================================================================
   CHAUPAR: an 11-cell cross of embroidered cotton on a plank table, six cowries, a brass token
   ===================================================================== */
const H = 5;                                                   // arms reach 5 cells from the centre
const inCross = (x, y) => (Math.abs(x) <= 1 || Math.abs(y) <= 1) && Math.abs(x) <= H && Math.abs(y) <= H;
// the track: every cell on the edge of the cross, walked once from the middle of the south arm, anticlockwise
function trackCells() {
  const out = [];
  for (let x = -H; x <= H; x++) for (let y = -H; y <= H; y++) {
    if (!inCross(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inCross(x + dx, y + dy))) out.push([x, y]);
  }
  const ang = (c) => { let a = Math.atan2(c[1], c[0]) + Math.PI / 2; if (a < 0) a += TAU; return a; };
  return out.sort((a, b) => ang(a) - ang(b));
}

function boardTexture(stops, start) {
  const W = MOBILE ? 1536 : 2048, S = W / 13, [c, g] = canvas2d(W);
  g.setTransform(S, 0, 0, -S, W / 2, W / 2);                   // cell units, y up
  const rects = (m) => [[-1.5 - m, -H - 0.5 - m, 3 + 2 * m, 2 * H + 1 + 2 * m], [-H - 0.5 - m, -1.5 - m, 2 * H + 1 + 2 * m, 3 + 2 * m]];
  const crossPath = (m) => { g.beginPath(); rects(m).forEach(([x, y, w, h]) => g.rect(x, y, w, h)); };
  // the cloth, with a maroon border band
  crossPath(0.5); g.fillStyle = '#7d1b24'; g.fill();
  crossPath(0.24); g.fillStyle = '#ecdcb4'; g.fill();
  // satin-stitch hatching in the band
  { const [hc, hg] = canvas2d(16); hg.strokeStyle = 'rgba(255,200,120,.22)'; hg.lineWidth = 2.4; for (let i = -16; i < 32; i += 6) { hg.beginPath(); hg.moveTo(i, 16); hg.lineTo(i + 16, 0); hg.stroke(); }
    g.save(); g.beginPath(); rects(0.5).forEach(([x, y, w, h]) => g.rect(x, y, w, h)); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(hc, 'repeat'); g.fillRect(0, 0, W, W); g.restore();
    crossPath(0.24); g.fillStyle = '#ecdcb4'; g.fill(); }
  // gold running stitch along the inner edge
  g.setLineDash([0.16, 0.1]); g.lineWidth = 0.05; g.strokeStyle = '#d9a441'; crossPath(0.2); g.stroke(); g.setLineDash([]);
  g.lineWidth = 0.025; g.strokeStyle = '#e8c36a'; crossPath(0.4); g.stroke();
  const isTrack = new Set(trackCells().map((c) => c.join()));
  const cell = (x, y, f) => { g.save(); g.translate(x, y); f(); g.restore(); };
  for (let x = -H; x <= H; x++) for (let y = -H; y <= H; y++) {
    if (!inCross(x, y)) continue;
    cell(x, y, () => {
      const tr = isTrack.has(x + ',' + y), alt = (x + y) & 1;
      g.fillStyle = tr ? (alt ? '#f0d49a' : '#f6e8c8') : (alt ? '#e8b49a' : '#f3e2c4'); g.fillRect(-0.46, -0.46, 0.92, 0.92);
      g.lineWidth = 0.055; g.strokeStyle = '#8a1f26'; g.strokeRect(-0.46, -0.46, 0.92, 0.92);
      g.lineWidth = 0.02; g.strokeStyle = '#d9a441'; g.strokeRect(-0.39, -0.39, 0.78, 0.78);
    });
  }
  const star = (r1, r2, n, rot = 0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? r2 : r1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
  // castle cells: a stitched cross in indigo
  for (const [x, y] of [[0, 3], [0, -3], [3, 0], [-3, 0]]) cell(x, y, () => {
    g.strokeStyle = '#1d3f6e'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.34, -0.34); g.lineTo(0.34, 0.34); g.moveTo(0.34, -0.34); g.lineTo(-0.34, 0.34); g.stroke();
    g.fillStyle = '#d9a441'; g.beginPath(); g.arc(0, 0, 0.09, 0, TAU); g.fill();
  });
  // the central square: an eight-point star rosette
  cell(0, 0, () => {
    g.fillStyle = '#1d3f6e'; g.beginPath(); g.arc(0, 0, 1.38, 0, TAU); g.fill();
    star(1.36, 0.8, 8, Math.PI / 8); g.fillStyle = '#9d2630'; g.fill(); g.lineWidth = 0.04; g.strokeStyle = '#d9a441'; g.stroke();
    star(0.86, 0.5, 8); g.fillStyle = '#d9a441'; g.fill();
    g.fillStyle = '#7d1b24'; g.beginPath(); g.arc(0, 0, 0.36, 0, TAU); g.fill(); g.fillStyle = '#ecdcb4'; g.beginPath(); g.arc(0, 0, 0.16, 0, TAU); g.fill();
  });
  // start: a peacock-blue medallion; stops: a gold flower with a numeral
  cell(start[0], start[1], () => { g.fillStyle = '#0f6b73'; g.beginPath(); g.arc(0, 0, 0.36, 0, TAU); g.fill(); g.lineWidth = 0.05; g.strokeStyle = '#d9a441'; g.stroke(); star(0.22, 0.1, 6); g.fillStyle = '#f6e3b0'; g.fill(); });
  stops.forEach(([x, y], i) => cell(x, y, () => {
    g.fillStyle = '#c4452d'; star(0.42, 0.3, 12); g.fill(); g.lineWidth = 0.03; g.strokeStyle = '#d9a441'; g.stroke();
    g.fillStyle = '#d9a441'; g.beginPath(); g.arc(0, 0, 0.27, 0, TAU); g.fill();
    g.save(); g.scale(1, -1); g.fillStyle = '#5a1018'; g.font = '700 0.34px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 0, 0.02); g.restore();
  }));
  // woven cotton: fine threads over everything, then a little dust
  g.setTransform(1, 0, 0, 1, 0, 0);
  const img = g.getImageData(0, 0, W, W), d = img.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] < 8) continue; const t = ((x & 3) === 0 ? 0.9 : 1) * ((y & 3) === 0 ? 0.93 : 1) * (0.94 + Math.random() * 0.1); d[i] *= t; d[i + 1] *= t; d[i + 2] *= t; }
  g.putImageData(img, 0, 0);
  return c;
}

// soft folds and creases for the cloth, as a tileable normal map
function foldNormals(n = 512) {
  const h = new Float32Array(n * n), R = Array.from({ length: 9 }, () => [1 + ((Math.random() * 5) | 0), 1 + ((Math.random() * 5) | 0) * (Math.random() < 0.5 ? -1 : 1), rnd(0, TAU), rnd(0.4, 1)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (const [kx, ky, ph, a] of R) { const w = Math.sin(TAU * (kx * x + ky * y) / n + ph + 0.9 * Math.sin(TAU * (ky * x - kx * y) / n)); v += a * (w > 0 ? w : w * 0.35); } h[y * n + x] = v; }
  const d = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * 7, dy = (at(x, y + 1) - at(x, y - 1)) * 7, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4; d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

// a cowrie: glossy porcelain dome, flat toothed aperture side. Origin on the flat side, length along x.
function cowrieParts() {
  const dome = new THREE.SphereGeometry(1, 40, 24, 0, TAU, 0, Math.PI / 2), pa = dome.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), n = 1 - 0.2 * Math.max(0, x) ** 2; pa.setXYZ(i, x * 0.3, y * 0.17 * (1 + 0.1 * x), z * 0.19 * n); }
  dome.computeVertexNormals();
  const base = new THREE.CircleGeometry(1, 40); base.rotateX(Math.PI / 2); const bp = base.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i), n = 1 - 0.2 * Math.max(0, x) ** 2; bp.setXYZ(i, x * 0.3, 0.001, z * 0.19 * n); }
  const [bc, bg] = canvas2d(256);
  bg.fillStyle = '#efe0c6'; bg.fillRect(0, 0, 256, 256); bg.fillStyle = '#3a2316'; bg.beginPath(); bg.moveTo(40, 128); bg.bezierCurveTo(90, 108, 170, 108, 216, 124); bg.bezierCurveTo(170, 142, 90, 148, 40, 128); bg.fill();
  bg.strokeStyle = '#fbf3e0'; bg.lineWidth = 4; for (let i = 0; i < 17; i++) { const x = 56 + i * 9.5; bg.beginPath(); bg.moveTo(x, 104 + Math.sin(i / 3) * 2); bg.lineTo(x, 150 - Math.sin(i / 3) * 2); bg.stroke(); }
  bg.fillStyle = 'rgba(160,110,60,.3)'; for (let i = 0; i < 40; i++) { bg.beginPath(); bg.arc(rnd(30, 226), rnd(30, 226), rnd(1, 4), 0, TAU); bg.fill(); }
  const [dc, dg] = canvas2d(256);
  dg.fillStyle = '#f1e3c9'; dg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) { dg.fillStyle = `rgba(165,115,65,${rnd(0.08, 0.22)})`; dg.beginPath(); dg.ellipse(rnd(0, 256), rnd(0, 256), rnd(8, 26), rnd(6, 18), rnd(0, 3), 0, TAU); dg.fill(); }
  for (let i = 0; i < 220; i++) { dg.fillStyle = `rgba(110,70,35,${rnd(0.15, 0.5)})`; dg.beginPath(); dg.arc(rnd(0, 256), rnd(0, 256), rnd(0.8, 2.4), 0, TAU); dg.fill(); }
  const domeM = new THREE.MeshPhysicalMaterial({ map: tex(dc), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const baseM = new THREE.MeshPhysicalMaterial({ map: tex(bc), roughness: 0.3, clearcoat: 0.6 });
  return { dome, base, domeM, baseM };
}

export async function chaupar(canvas, { n = 5, onThrow, onHop, onLand } = {}) {
  const v = await view(canvas, { fov: 32, env: 0.5, exposure: 1.1 }), { scene, cam, r } = v, L = loaders();
  const trk = trackCells(), total = trk.length, start = trk[0];
  const gap = Math.min(6, Math.floor((total - 1) / Math.max(1, n)));
  const stopIdx = Array.from({ length: n }, (_, k) => gap * (k + 1)), stops = stopIdx.map((i) => trk[i]);
  const woodM = await pbrAt(L, A, 'dark_wooden_planks', 20, { color: 0xa87c58 });
  scene.background = new THREE.Color(0x120a0c); scene.fog = new THREE.Fog(0x120a0c, 22, 46);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), woodM); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  // the cloth
  const bt = tex(boardTexture(stops, start));
  const clothG = new THREE.PlaneGeometry(13, 13, 1, 1); clothG.rotateX(-Math.PI / 2); clothG.translate(0, 0.012, 0); // flat: displacing it made the bump/sheen shading blotchy
  const clothM = new THREE.MeshPhysicalMaterial({ map: bt, color: 0xeadfc9, bumpMap: bt, bumpScale: 1.6, normalMap: foldNormals(), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.95, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xfff0d0), alphaTest: 0.5, side: THREE.DoubleSide });
  const cloth = new THREE.Mesh(clothG, clothM); cloth.receiveShadow = true; scene.add(cloth);
  const k = key(scene, 0xffe2b8, 2.6, [-7, 12, 8], 10, 2048);
  const fill = new THREE.DirectionalLight(0x9ab0d8, 0.5); fill.position.set(8, 6, 4); scene.add(fill);
  const warm = new THREE.PointLight(0xff9a45, 12, 18, 1.6); warm.position.set(7, 2.4, 3); scene.add(warm);
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x3a2418, 0.3));
  const cell = (c, y = 0.02) => new THREE.Vector3(c[0], y, -c[1]);

  // brass token: a turned pawn
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.28 });
  const pawn = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.32, 0.03], [0.28, 0.1], [0.19, 0.15], [0.12, 0.3], [0.1, 0.46], [0.2, 0.5], [0.2, 0.56], [0.12, 0.62], [0.16, 0.7], [0.15, 0.8], [0.09, 0.9], [0.0, 0.93]].map(([x, y]) => new THREE.Vector2(x, y)), 40), brass);
  pawn.castShadow = pawn.receiveShadow = true; pawn.scale.setScalar(1.2); pawn.position.copy(cell(start)); scene.add(pawn);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.5), transparent: true, opacity: 0, depthWrite: false });
  const lit = stops.map((s) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.47, 40), glow.clone()); m.rotation.x = -Math.PI / 2; m.position.copy(cell(s, 0.035)); scene.add(m); return m; });

  // six cowries resting beside the board until thrown
  const parts = cowrieParts(), shells = [];
  const rest = (i) => new THREE.Vector3(2.9 + (i % 3) * 0.62, 0, 5.4 + Math.floor(i / 3) * 0.55);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(), dm = new THREE.Mesh(parts.dome, parts.domeM), bm = new THREE.Mesh(parts.base, parts.baseM); dm.castShadow = bm.castShadow = true; g.add(dm, bm); g.scale.setScalar(1.9);
    g.position.copy(rest(i)).setY(0.13); g.rotation.y = rnd(0, TAU); scene.add(g); shells.push({ g, up: false, q0: new THREE.Quaternion(), q1: new THREE.Quaternion(), p0: new THREE.Vector3(), p1: new THREE.Vector3(), axis: new THREE.Vector3(), spin: 0, delay: 0 });
  }
  const eu = new THREE.Euler(), qa = new THREE.Quaternion();
  function place(s, p, mouthUp) { // final pose: aperture side up flips the shell over
    eu.set(mouthUp ? Math.PI + rnd(-0.12, 0.12) : rnd(-0.1, 0.1), rnd(0, TAU), rnd(-0.1, 0.1), 'YXZ'); s.q1.setFromEuler(eu); s.p1.copy(p).setY(mouthUp ? 0.2 : 0.014 + 0.012);
  }

  // camera framing: the whole cross fits both landscape and portrait
  const tgt = new THREE.Vector3(0, 0, 0.4);
  v.onResize = (a) => {
    const vt = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), el = a < 0.9 ? 1.1 : 1.0;
    const d = Math.max(12.6 / (2 * vt * a), 11.2 / (2 * vt));
    cam.position.set(0, tgt.y + Math.sin(el) * d, tgt.z + Math.cos(el) * d); cam.lookAt(tgt);
  };
  v.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight); v.onResize(v.aspect);

  let cur = -1, busy = false, anim = null, hop = null;
  const tmp = new THREE.Vector3();
  function tickAnim(t) {
    if (anim) {
      const T = 1.25, e = (performance.now() - anim.t0) / 1000;
      shells.forEach((s, i) => {
        const u = clamp((e - s.delay) / T);
        // arc, bounce, bounce, rest
        let y; if (u < 0.5) { const q = u / 0.5; y = 2.2 * (1 - q) + 1.9 * Math.sin(Math.PI * q) + s.p1.y * q; } else if (u < 0.74) y = s.p1.y + 0.5 * Math.sin(Math.PI * (u - 0.5) / 0.24); else if (u < 0.9) y = s.p1.y + 0.14 * Math.sin(Math.PI * (u - 0.74) / 0.16); else y = s.p1.y;
        const h = out3(Math.min(1, u * 1.15));
        s.g.position.set(lerp(s.p0.x, s.p1.x, h), y, lerp(s.p0.z, s.p1.z, h));
        qa.setFromAxisAngle(s.axis, s.spin * (1 - ease(Math.min(1, u * 1.05)))); s.g.quaternion.copy(qa).multiply(s.q1);
      });
      if (e > T + 0.3) anim = null;
    }
    if (hop) {
      const e = (performance.now() - hop.t0) / 1000, steps = hop.path.length - 1, per = 0.26, f = clamp(e / (steps * per)), si = Math.min(steps - 1, Math.floor(f * steps)), u = f * steps - si;
      const a = hop.path[si], b = hop.path[si + 1];
      pawn.position.lerpVectors(a, b, ease(u)); pawn.position.y = 0.02 + Math.sin(Math.PI * u) * 0.42; pawn.scale.set(1.2 * (1 + 0.08 * Math.max(0, 0.15 - Math.abs(u - 1)) * 3), 1.2 * (1 - 0.08 * Math.max(0, 0.15 - Math.abs(u - 1)) * 3), 1.2);
      if (si !== hop.last) { hop.last = si; if (si > 0) onHop?.(); }
      if (f >= 1) { const h = hop; hop = null; pawn.position.copy(h.path[steps]).setY(0.02); pawn.scale.setScalar(1.2); h.resolve(); }
    }
    lit.forEach((m, i) => { m.material.opacity = i <= cur ? 0.55 + 0.25 * Math.sin(t * 3 + i) : 0; });
    if (!hop && !busy) pawn.position.y = 0.02 + 0.02 * Math.sin(t * 2.2);
  }
  v.tick = tickAnim;

  const api = {
    stops: n, get at() { return cur; }, get busy() { return busy; },
    // one throw: the cowries tumble, `up` of them land mouth-up, and the token hops that many squares to the next stop
    async advance() {
      if (busy || cur + 1 >= n) return -1; busy = true;
      const to = stopIdx[cur + 1], from = cur < 0 ? 0 : stopIdx[cur], up = clamp(to - from, 1, 6);
      onThrow?.(up);
      const faces = shells.map((_, i) => i < up).sort(() => Math.random() - 0.5), placed = [];
      shells.forEach((s, i) => {
        let p; for (let tries = 0; tries < 40; tries++) { p = new THREE.Vector3(rnd(-1.15, 1.15), 0, rnd(-1.15, 1.15)); if (placed.every((q) => q.distanceTo(p) > 0.62)) break; } placed.push(p);
        s.p0.copy(s.g.position).setY(0); s.p0.set(rnd(2.2, 3.2), 0, rnd(5.2, 5.8)); place(s, p, faces[i]); s.axis.set(rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)).normalize(); s.spin = rnd(3, 6) * Math.PI * (Math.random() < 0.5 ? 1 : -1); s.delay = i * 0.045;
        s.g.quaternion.setFromEuler(eu.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)));
      });
      anim = { t0: performance.now() };
      await new Promise((res) => setTimeout(res, 1450));
      const path = []; for (let i = from; i <= to; i++) path.push(cell(trk[i]));
      await new Promise((resolve) => { hop = { t0: performance.now(), path, last: -1, resolve }; });
      cur++; busy = false; onLand?.(cur); return cur;
    },
    reset() { cur = -1; hop = null; pawn.position.copy(cell(start)); shells.forEach((s, i) => { s.g.position.copy(rest(i)).setY(0.13); s.g.rotation.set(0, rnd(0, TAU), 0); }); anim = null; },
    setActive: v.setActive, dispose: v.dispose,
  };
  return api;
}
