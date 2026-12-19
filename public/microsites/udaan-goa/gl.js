// udaan: photoreal three.js scenes for a Goa destination wedding invitation, built from CC0 Poly Haven scans (see CREDITS.md).
// gate():     a boarding pass, a passport and sunglasses on a wooden table. One tap tears the stub off.
// hero():     a Goan beach at sunset with a Portuguese-era villa. setFly(0..1) descends from cloud height to the sand.
// suitcase(): a leather suitcase with a lid that opens on tap; setSwatches(colours) recolours the folded clothes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Water } from 'three/addons/objects/Water.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { MOBILE, DPR, TAU, VERT, loaders, pbr as pbrAt, envFrom, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; return o; };
const fonts = () => Promise.all(["700 40px 'Barlow Condensed'", "500 40px 'Barlow Condensed'", "700 40px 'IBM Plex Mono'", "500 40px 'IBM Plex Mono'", "500 40px Fraunces", "italic 500 40px Fraunces"].map((f) => document.fonts.load(f))).catch(() => {});

/* ---------------- HDRI with a known sun (finds the sun as the centroid of the brightest pixels) ---------------- */
async function sunEnv(r, L, file) {
  const hdr = await L.hdr.loadAsync(`${A}hdri/${file}`);
  const { data, width: w, height: h } = hdr.image;
  let max = 0; for (let i = 0; i < w * h; i++) max = Math.max(max, data[i * 4 + 1]);
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 1] >= max * 0.97) { sx += i % w; sy += Math.floor(i / w); n++; }
  const az = ((sx / n + 0.5) / w - 0.5) * TAU, el = Math.abs(0.5 - (sy / n + 0.5) / h) * Math.PI;
  const pm = new THREE.PMREMGenerator(r), env = pm.fromEquirectangular(hdr).texture; pm.dispose();
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  return { env, bg: hdr, az, el };
}
const aim = (world, sun, phi) => { world.rotation.y = phi - sun.az; world.updateMatrixWorld(true); };
const camTo = (cam, world, pos, look) => { cam.position.copy(world.localToWorld(pos)); cam.lookAt(world.localToWorld(look)); };
const dirOf = (phi, el) => new THREE.Vector3(Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi));

/* ================================================================ the boarding pass, printed on a canvas */

/* All visible words live in index.html (C.copy). redrawText(copy) re-runs every canvas that draws text. */
let COPY = {};
const redrawers = [];
const live = (tex, build) => { redrawers.push(() => { tex.image = build(); tex.needsUpdate = true; }); return tex; };
export function redrawText(copy) { if (copy) COPY = copy; redrawers.forEach((f) => f()); }
export const PASS = { W: 3.2, H: 1.333, EDGE: 0.8 };
function barcode(x, ox, oy, w, h, seed) {
  const rn = seeded(seed || 7); x.fillStyle = '#16181a';
  for (let px = 0; px < w;) { const bw = 3 + Math.floor(rn() * 9); if (rn() > 0.32) x.fillRect(ox + px, oy, bw * 0.8, h); px += bw; }
}
export function passCanvas(P = COPY) {
  const name = P.guest || P.defaultGuest, couple = P.names.toUpperCase(), { flight, date, boarding, gate, seat, cls } = P;
  const [c, x] = canvas2d(2400, 1000);
  const MONO = "'IBM Plex Mono', monospace", COND = "'Barlow Condensed', sans-serif", SERIF = "Fraunces, Georgia, serif";
  const hash = [...name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 99991, 11);
  x.fillStyle = '#f5f2ea'; x.fillRect(0, 0, 2400, 1000);
  const rn = seeded(5);
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${rn() < 0.5 ? '120,110,90' : '255,255,255'},${rn() * 0.05})`; x.fillRect(rn() * 2400, rn() * 1000, 1 + rn() * 3, 1 + rn() * 2); }
  // coloured airline band, with a faint wave pattern
  const hg = x.createLinearGradient(0, 0, 1800, 0); hg.addColorStop(0, '#0e3a52'); hg.addColorStop(1, '#1d8587');
  x.fillStyle = hg; x.fillRect(0, 0, 1800, 150);
  x.fillStyle = '#e8604c'; x.fillRect(1800, 0, 600, 150);
  x.strokeStyle = 'rgba(255,255,255,.1)'; x.lineWidth = 3;
  for (let k = 0; k < 6; k++) { x.beginPath(); for (let px = 0; px <= 1800; px += 20) x.lineTo(px, 30 + k * 20 + Math.sin(px / 90 + k) * 8); x.stroke(); }
  const plane = (px, py, s, rot, col) => { x.save(); x.translate(px, py); x.rotate(rot); x.scale(s, s); x.fillStyle = col; x.beginPath(); x.moveTo(60, 0); x.lineTo(20, -9); x.lineTo(-8, -52); x.lineTo(-24, -52); x.lineTo(-8, -8); x.lineTo(-44, -6); x.lineTo(-56, -22); x.lineTo(-66, -22); x.lineTo(-58, 0); x.lineTo(-66, 22); x.lineTo(-56, 22); x.lineTo(-44, 6); x.lineTo(-8, 8); x.lineTo(-24, 52); x.lineTo(-8, 52); x.lineTo(20, 9); x.closePath(); x.fill(); x.restore(); };
  plane(110, 75, 0.9, 0, '#fff');
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.font = `700 74px ${COND}`; x.letterSpacing = '10px'; x.fillText(P.airline, 200, 100);
  x.textAlign = 'right'; x.font = `500 44px ${COND}`; x.letterSpacing = '8px'; x.fillText(P.passLabel, 1740, 98);
  x.textAlign = 'left'; x.font = `700 52px ${COND}`; x.fillText(P.stubLabel, 1850, 98);
  x.letterSpacing = '0px';
  const label = (t, px, py) => { x.fillStyle = '#6b6f73'; x.font = `500 38px ${COND}`; x.letterSpacing = '5px'; x.textAlign = 'left'; x.fillText(t, px, py); x.letterSpacing = '0px'; };
  const fit = (t, px, py, size, max, col = '#15171a', face = MONO, wt = 700) => { let s = size; do { x.font = `${wt} ${s}px ${face}`; s -= 2; } while (x.measureText(t).width > max && s > 20); x.fillStyle = col; x.textAlign = 'left'; x.fillText(t, px, py); };
  // passenger
  label(P.lPassenger, 70, 215); fit(name.toUpperCase(), 70, 320, 120, 1600);
  // route
  label(P.lFrom, 70, 395); fit(P.fromCode, 70, 520, 170, 520, '#0e3a52', MONO, 700);
  label(P.lTo, 1010, 395); fit(P.toCode, 1010, 520, 170, 520, '#e8604c', MONO, 700);
  plane(760, 470, 1.3, 0, '#0e3a52'); x.strokeStyle = '#9aa'; x.setLineDash([14, 12]); x.lineWidth = 4; x.beginPath(); x.moveTo(350, 470); x.lineTo(660, 470); x.moveTo(870, 470); x.lineTo(1000, 470); x.stroke(); x.setLineDash([]);
  fit(P.fromCity, 70, 568, 46, 700, '#555', COND, 500); fit(P.toCity, 1010, 568, 46, 700, '#555', COND, 500);
  // detail grid
  x.strokeStyle = '#d4d0c6'; x.lineWidth = 3; x.beginPath(); x.moveTo(70, 610); x.lineTo(1730, 610); x.stroke();
  const cols = [70, 650, 1230];
  label(P.lFlight, cols[0], 670); fit(flight, cols[0], 760, 84, 520);
  label(P.lDate, cols[1], 670); fit(date, cols[1], 760, 84, 540);
  label(P.lBoarding, cols[2], 670); x.fillStyle = '#e8604c'; x.fillRect(cols[2] - 14, 690, 450, 92); fit(boarding, cols[2] + 10, 765, 84, 420, '#fff');
  label(P.lGate, cols[0], 835); fit(gate, cols[0], 915, 68, 540);
  label(P.lSeat, cols[1], 835); fit(seat, cols[1], 915, 68, 540);
  label(P.lClass, cols[2], 835); fit(cls, cols[2], 915, 60, 500);
  x.fillStyle = '#16181a'; x.fillRect(0, 960, 1800, 40); x.fillStyle = '#f5f2ea'; x.font = `500 28px ${COND}`; x.letterSpacing = '6px'; x.fillText(P.footer.replace('{names}', couple), 70, 989); x.letterSpacing = '0px';
  barcode(x, 1240, 840, 480, 100, hash);
  // perforation guide and stub
  x.strokeStyle = '#a7a79f'; x.lineWidth = 4; x.setLineDash([10, 14]); x.beginPath(); x.moveTo(1800, 30); x.lineTo(1800, 970); x.stroke(); x.setLineDash([]);
  const sx = 1860;
  label(P.lPassenger, sx, 215); fit(name.toUpperCase(), sx, 290, 60, 510);
  label(P.lFlight, sx, 400); fit(flight, sx, 470, 64, 250); label(P.lGate, sx + 270, 400); fit(gate.split(' ')[0], sx + 270, 470, 64, 270);
  label(P.lSeat, sx, 570); fit(seat, sx, 640, 56, 510); label(P.lBoarding, sx, 740); fit(boarding, sx, 815, 80, 300, '#e8604c');
  barcode(x, sx, 850, 500, 100, hash + 3);
  x.fillStyle = '#15171a'; x.textAlign = 'left'; fit(couple, sx + 300, 815, 36, 250, '#0e3a52', SERIF, 500);
  // die-cut notches at the perforation
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(1800, 0, 34, 0, TAU); x.arc(1800, 1000, 34, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over';
  return c;
}
function fibreBump() {
  const [c, x] = canvas2d(512), rn = seeded(3);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { x.strokeStyle = `rgba(${rn() < 0.5 ? 255 : 0},${rn() < 0.5 ? 255 : 0},${rn() < 0.5 ? 255 : 0},.12)`; x.lineWidth = 1; const px = rn() * 512, py = rn() * 512, a = rn() * TAU, l = 6 + rn() * 22; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5); return t;
}
/** Paper: front is the printed map, the back face is plain stock. */
function paperMat(map, bump) {
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.6, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if(!gl_FrontFacing){ diffuseColor.rgb = vec3(.93,.92,.89); }'); };
  return m;
}

/* ================================================================ gate: the table */

export async function gate(canvas, { onProgress, guest = '' } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMappingExposure = 1.05;
  const L = loaders(onProgress), scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  const [env, wood, leather, glasses] = await Promise.all([envFrom(r, L, A, 'brown_photostudio_02_1k.hdr'), pbr(L, 'wood_table', 2, { roughness: 1 }), pbr(L, 'fabric_leather_02', 1.5, { roughness: 1 }), L.gltf.loadAsync(`${A}models/round_spectacles/round_spectacles.gltf`), fonts()]);
  wood.color = new THREE.Color(0xa59e98); scene.environment = env; scene.environmentIntensity = 0.5; scene.background = new THREE.Color(0x1c130d);

  const table = mesh(new THREE.PlaneGeometry(34, 34), wood); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; table.castShadow = false; scene.add(table);
  const key = new THREE.DirectionalLight(0xffe0bd, 3.1); key.position.set(-7, 9, 3.5); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
  scene.add(key, key.target, new THREE.HemisphereLight(0xcfd9ff, 0x6b4a2c, 0.22));

  /* the boarding pass: a main piece and a stub, both on the same jagged tear line */
  const { W, H, EDGE } = PASS, NY = 28;
  const jag = []; let walk = 0; for (let j = 0; j <= NY; j++) { walk = (walk + (Math.random() - 0.5) * 0.035) * 0.82; jag.push(walk + Math.sin(j * 1.9) * 0.006); }
  const tex = live(srgb(passCanvas()), passCanvas), bump = fibreBump(), mat = paperMat(tex, bump);
  const piece = (x0, x1, nx, left, right) => {
    const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY; j++) { const y = H / 2 - (H * j) / NY; for (let i = 0; i <= nx; i++) { let px = x0 + ((x1 - x0) * i) / nx; if (i === 0 && left) px += jag[j]; if (i === nx && right) px += jag[j]; pos.push(px, y, 0); uv.push((px + W / 2) / W, (y + H / 2) / H); } }
    for (let j = 0; j < NY; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const passG = new THREE.Group(); scene.add(passG);
  const bendMain = (g) => { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const px = p.getX(k), py = p.getY(k); p.setZ(k, 0.02 + 0.03 * Math.cos(px * 0.9) * (0.5 + py * 0.4) + 0.012 * Math.sin(px * 3 + py * 2)); } p.needsUpdate = true; g.computeVertexNormals(); };
  const mainG = piece(-W / 2, EDGE, 52, false, true); bendMain(mainG);
  const mainM = mesh(mainG, mat); passG.add(mainM);
  const stubG = piece(EDGE, W / 2, 12, true, false); const baseStub = Float32Array.from(stubG.attributes.position.array);
  const stubM = mesh(stubG, mat); stubM.frustumCulled = false; passG.add(stubM);
  passG.rotation.x = -Math.PI / 2; passG.position.y = 0.012;
  const fibre = new THREE.Mesh(new THREE.PlaneGeometry(0.03, H, 1, NY), new THREE.MeshStandardMaterial({ color: 0xfaf7ef, roughness: 1, side: THREE.DoubleSide })); // torn white paper lip, hidden until the tear
  { const p = fibre.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const j = Math.round((H / 2 - p.getY(k)) / H * NY); p.setX(k, p.getX(k) + jag[clamp(j, 0, NY)] * 1.0 + (Math.random() - 0.5) * 0.01); } fibre.geometry.computeVertexNormals(); }
  fibre.position.set(EDGE + 0.012, 0, 0.018); fibre.visible = false; passG.add(fibre);

  /* the passport */
  const pp = new THREE.Group(); scene.add(pp);
  const navy = leather.clone(); navy.color = new THREE.Color(0x0f2a4a); navy.roughness = 0.85; navy.metalness = 0;
  const cover = mesh(new RoundedBoxGeometry(1.3, 0.11, 1.82, 4, 0.04), navy); cover.position.y = 0.055; pp.add(cover);
  const pages = mesh(new THREE.BoxGeometry(1.2, 0.07, 1.74), new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.95 })); pages.position.set(0.04, 0.052, 0); pp.add(pages);
  const passportCanvas = (P = COPY.passport) => { const [fc, fx] = canvas2d(512, 720);
  fx.fillStyle = '#f3c76e'; fx.textAlign = 'center'; fx.font = "700 58px 'Barlow Condensed'"; fx.letterSpacing = '12px'; fx.fillText(P.top, 256, 120);
  fx.font = "700 92px 'Barlow Condensed'"; fx.fillText(P.title, 256, 205); fx.letterSpacing = '0px';
  fx.strokeStyle = '#f3c76e'; fx.lineWidth = 6; fx.beginPath(); fx.arc(256, 360, 86, 0, TAU); fx.stroke(); fx.lineWidth = 3; for (let k = 0; k < 8; k++) { fx.beginPath(); fx.ellipse(256, 360, 86, 30, k * Math.PI / 8, 0, TAU); fx.stroke(); }
  fx.beginPath(); fx.arc(256, 360, 102, 0, TAU); fx.stroke();
  fx.font = "700 76px 'Barlow Condensed'"; fx.letterSpacing = '14px'; fx.fillText(P.word, 256, 560); fx.letterSpacing = '0px'; fx.font = "500 40px 'Barlow Condensed'"; fx.fillText(P.line, 256, 620);
  
  return fc; };
  const fc = passportCanvas();
  const foil = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2 * 720 / 512 * 0.97), new THREE.MeshStandardMaterial({ map: live(srgb(fc), () => passportCanvas()), transparent: true, metalness: 0.9, roughness: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  foil.rotation.x = -Math.PI / 2; foil.position.set(0, 0.112, 0); foil.scale.set(0.82, 0.82, 1); foil.receiveShadow = true; pp.add(foil);

  /* sunglasses, standing on their lenses */
  const sg = glasses.scene; { const bb = new THREE.Box3().setFromObject(sg), sz = bb.getSize(new THREE.Vector3()), s = 2.1 / sz.x; sg.scale.setScalar(s); sg.position.y = -bb.min.y * s; sg.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.name?.includes('glass')) { o.material.roughness = 0.08; } } }); }
  const sgg = new THREE.Group(); sgg.add(sg); scene.add(sgg);

  const post = composer(r, scene, cam, { ao: !MOBILE, bloom: [0.1, 0.5, 0.92], grade: { tint: new THREE.Color(1.04, 1.0, 0.95), lift: new THREE.Color(0.01, 0.005, 0), vig: 0.8, grain: 0.035, ca: 0.001 } });

  const layout = (aspect) => {
    const portrait = aspect < 0.95;
    if (portrait) { passG.position.set(0, 0.012, -0.25); passG.rotation.z = -0.03; pp.position.set(0.7, 0, -2.45); pp.rotation.y = 0.5; pp.scale.setScalar(0.85); sgg.position.set(-0.9, 0, 2.15); sgg.rotation.y = 0.8; sgg.scale.setScalar(0.75); }
    else { pp.scale.setScalar(1); sgg.scale.setScalar(1); passG.position.set(-0.45, 0.012, 0.35); passG.rotation.z = 0.04; pp.position.set(2.75, 0, -0.55); pp.rotation.y = 0.45; sgg.position.set(-2.3, 0, 2.0); sgg.rotation.y = 0.9; }
    return portrait;
  };
  let state = 'idle', t0 = performance.now(), prev = t0, tearT = 0, active = true, raf = 0, onDone, pointer = { x: 0, y: 0 }, soundCb;
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);

  function deform(T, tm) {
    const p = stubG.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const bx = baseStub[k * 3], by = baseStub[k * 3 + 1], ty = (H / 2 - by) / H;
      const s = smooth(clamp((T * 1.4 - ty) / 0.4));
      const idle = state === 'idle' ? (0.5 + 0.5 * Math.sin(tm * 2.2)) * 0.075 * (1 - ty) ** 2 : 0;
      const ang = s * 1.2 + idle, dx = bx - EDGE;
      const x1 = EDGE + dx * Math.cos(ang), z1 = dx * Math.sin(ang) + s * 0.1 + 0.02 + Math.sin(by * 9 + tm * 8) * 0.012 * s * (1 - smooth(clamp((T - 0.85) * 6)));
      const psi = -s * 0.5, dy = by + H / 2;
      p.setXYZ(k, EDGE + (x1 - EDGE) * Math.cos(psi) - dy * Math.sin(psi), -H / 2 + (x1 - EDGE) * Math.sin(psi) + dy * Math.cos(psi), z1);
    }
    p.needsUpdate = true; stubG.computeVertexNormals();
  }
  deform(0, 0);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; const tm = (now - t0) / 1000;
    const aspect = fitAll(r, cam, canvas, post), portrait = layout(aspect);
    const d = Math.max(6.9, (portrait ? 4.9 : 3.7) / (2 * Math.tan((16 * Math.PI) / 180) * aspect)), intro = 1 - (1 - Math.min(1, tm / 2.2)) ** 3;
    const lift = state === 'idle' ? 0 : smooth(clamp((tearT - 0.55) / 1.2));
    camTo(cam, { localToWorld: (v) => v }, new THREE.Vector3(pointer.x * 0.9, d * 0.86 * (1.15 - intro * 0.15) - lift * 2.2, d * 0.5 + (1 - intro) * 0.8 - lift * 0.6), new THREE.Vector3(pointer.x * 0.3, 0, (portrait ? 0 : 0.2) - pointer.y * 0.3));
    if (state === 'tearing') {
      tearT += dt * 1.6; const T = clamp(tearT / 0.95); fibre.visible = T > 0.04;
      deform(smooth(T) * 1 + 0, tm);
      const fly = clamp((tearT - 0.95) / 0.9), e = fly * fly;
      stubM.position.set(e * 1.4, e * 0.6, e * 5.5); stubM.rotation.set(e * 1.6, e * 0.9, e * 1.8); stubM.scale.setScalar(1 + e * 0.8); fibre.visible = e < 0.02 ? T > 0.04 : false;
      // the main pass settles a little as the tension goes
      passG.rotation.z = lerp(0.04, 0.075, smooth(T)) + (portrait ? -0.07 : 0); mainM.position.x = -0.04 * smooth(T);
      if (fly >= 1 && onDone) { const f = onDone; onDone = null; state = 'gone'; f(); }
    } else if (state === 'idle') deform(0, tm);
    r.toneMappingExposure = 1.05 + (state === 'tearing' ? clamp(tearT / 1.8) * 0.15 : 0);
    post.grade.uniforms.t.value = tm;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    tear() { if (state !== 'idle') return Promise.resolve(); state = 'tearing'; tearT = 0; return new Promise((res) => (onDone = res)); },
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}

/* ================================================================ hero: the beach */

const PunchShader = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.3 }, con: { value: 0.35 }, split: { value: 1 } },
  vertexShader: VERT,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, con, split; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, sat); c = mix(c, c*c*(3.-2.*c), con);
      c += (vec3(-.03,.012,.05)*(1.-l) + vec3(.06,.02,-.04)*l*l) * split; gl_FragColor = vec4(c, 1.); }`,
};

function waterNormals(n = 256) {
  const [c, x] = canvas2d(n), h = new Float32Array(n * n), rn = seeded(11);
  const waves = Array.from({ length: 16 }, () => ({ fx: (rn() < 0.5 ? -1 : 1) * (1 + Math.floor(rn() * 9)), fy: (rn() < 0.5 ? -1 : 1) * (1 + Math.floor(rn() * 9)), p: rn() * TAU, a: 0.35 + rn() * 0.65 }));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (const w of waves) v += (w.a / Math.hypot(w.fx, w.fy)) * Math.sin((TAU * (w.fx * i + w.fy * j)) / n + w.p); h[j * n + i] = v; }
  const img = x.createImageData(n, n), K = 14;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = (h[j * n + ((i + 1) % n)] - h[j * n + ((i - 1 + n) % n)]) * K, dy = (h[((j + 1) % n) * n + i] - h[((j - 1 + n) % n) * n + i]) * K, l = Math.hypot(dx, dy, 1), o = (j * n + i) * 4;
    img.data[o] = (-dx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function cloudTexture() {
  const [c, x] = canvas2d(256), rn = seeded(21);
  for (let i = 0; i < 26; i++) { const px = 128 + (rn() - 0.5) * 130, py = 128 + (rn() - 0.5) * 60, rr = 22 + rn() * 44, g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  return new THREE.CanvasTexture(c);
}
function frondTexture() {
  const [c, x] = canvas2d(512, 256), rn = seeded(9);
  x.lineCap = 'round';
  for (let px = 6; px < 506; px += 5.2) {
    const len = 118 * Math.sin(Math.PI * Math.pow(px / 520, 0.62)) + 14;
    for (const sgn of [-1, 1]) {
      const g = 90 + rn() * 70, col = `rgb(${40 + rn() * 40},${g},${22 + rn() * 20})`;
      x.strokeStyle = col; x.lineWidth = 3.4; x.beginPath(); x.moveTo(px, 128); x.quadraticCurveTo(px + len * 0.28, 128 + sgn * len * 0.62, px + len * 0.5, 128 + sgn * len * 0.98); x.stroke();
    }
  }
  x.strokeStyle = '#a7b25a'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 128); x.lineTo(512, 128); x.stroke();
  const t = srgb(c); return t;
}
function frondGeo(Ln = 4.4, Wd = 1.6) {
  const S = 14, pos = [], uv = [], idx = [];
  for (let i = 0; i <= S; i++) { const s = i / S, px = s * Ln, py = Ln * (0.36 * s - 0.5 * s * s); for (const z of [-1, 1]) { pos.push(px, py - Math.abs(z) * 0.09 * Wd, (z * Wd) / 2); uv.push(s, z < 0 ? 0 : 1); } }
  for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function trunkGeo(h, lean) {
  const S = 16, R = 9, pos = [], uv = [], idx = [], pt = (t) => new THREE.Vector3(lean * t * t * h, t * h, 0);
  for (let i = 0; i <= S; i++) {
    const t = i / S, c = pt(t), tg = pt(Math.min(1, t + 0.01)).sub(pt(Math.max(0, t - 0.01))).normalize(), n = new THREE.Vector3(-tg.y, tg.x, 0), rad = 0.2 - 0.075 * t + 0.14 * Math.exp(-t * 22);
    for (let k = 0; k <= R; k++) { const a = (k / R) * TAU, v = n.clone().multiplyScalar(Math.cos(a) * rad).add(new THREE.Vector3(0, 0, Math.sin(a) * rad)).add(c); pos.push(v.x, v.y, v.z); uv.push(k / R, t * h / 1.6); }
  }
  for (let i = 0; i < S; i++) for (let k = 0; k < R; k++) { const a = i * (R + 1) + k, b = a + 1, c = a + R + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return { g, top: pt(1) };
}
function hippedRoof(w, d, h, over, mat, tile = 1.4) {
  const g = new THREE.BufferGeometry(), a = w / 2 + over, b = d / 2 + over, rw = Math.max(0.2, w - d) / 2, p = [], uv = [];
  const quad = (v0, v1, v2, v3) => { const e1 = new THREE.Vector3().subVectors(v1, v0), e2 = new THREE.Vector3().subVectors(v3, v0); for (const v of [v0, v1, v2, v0, v2, v3]) { const r = new THREE.Vector3().subVectors(v, v0); p.push(v.x, v.y, v.z); uv.push(r.dot(e1.clone().normalize()) / tile, r.dot(e2.clone().normalize()) / tile); } };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  quad(V(-a, 0, b), V(a, 0, b), V(rw, h, 0.12), V(-rw, h, 0.12));       // front
  quad(V(a, 0, -b), V(-a, 0, -b), V(-rw, h, -0.12), V(rw, h, -0.12));   // back
  quad(V(a, 0, b), V(a, 0, -b), V(rw, h, -0.12), V(rw, h, 0.12));       // right
  quad(V(-a, 0, -b), V(-a, 0, b), V(-rw, h, 0.12), V(-rw, h, -0.12));   // left
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return mesh(g, mat);
}

/** A Portuguese-era Goan villa: ochre walls, white trim, an arched balcao and a clay-tile hip roof. Facade faces +z. */
function villa(mats) {
  const G = new THREE.Group(), WALL = 15, DEP = 6.4, HT = 4.5;
  const box = (w, h, d, m, x, y, z) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); G.add(o); return o; };
  box(WALL, HT, DEP, mats.ochre, 0, HT / 2, 0);
  box(WALL + 0.3, 0.35, DEP + 0.3, mats.white, 0, 0.17, 0);                  // plinth
  box(WALL + 0.4, 0.28, DEP + 0.4, mats.white, 0, HT, 0);                    // cornice
  const roof = hippedRoof(WALL, DEP, 2.5, 0.9, mats.tiles, 1.1); roof.position.y = HT + 0.1; G.add(roof);
  // balcao: a front wall with arched openings, a lean-to roof and a plinth
  const PORCH = 2.4, PW = 11.4, PH = 3.5, AW = 2.1, GAP = (PW - 4 * AW) / 5, sh = new THREE.Shape();
  sh.moveTo(-PW / 2, 0); sh.lineTo(PW / 2, 0); sh.lineTo(PW / 2, PH); sh.lineTo(-PW / 2, PH); sh.lineTo(-PW / 2, 0);
  for (let i = 0; i < 4; i++) { const cx = -PW / 2 + GAP * (i + 1) + AW * (i + 0.5), hole = new THREE.Path(); hole.moveTo(cx - AW / 2, 0.05); hole.lineTo(cx + AW / 2, 0.05); hole.lineTo(cx + AW / 2, 2.3); hole.absarc(cx, 2.3, AW / 2, 0, Math.PI, false); hole.lineTo(cx - AW / 2, 0.05); sh.holes.push(hole); }
  const front = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false }), mats.white); front.position.set(0, 0.3, DEP / 2 + PORCH); G.add(front);
  box(PW, 0.28, 0.5, mats.white, 0, PH + 0.44, DEP / 2 + PORCH + 0.2);                // parapet cap
  for (const sx of [-1, 1]) { box(0.42, 0.5, 0.42, mats.white, sx * (PW / 2 - 0.1), PH + 0.8, DEP / 2 + PORCH + 0.2); const f = mesh(new THREE.SphereGeometry(0.2, 16, 12), mats.white); f.position.set(sx * (PW / 2 - 0.1), PH + 1.2, DEP / 2 + PORCH + 0.2); G.add(f); }
  const ped = new THREE.Shape(); ped.moveTo(-1.5, 0); ped.lineTo(1.5, 0); ped.lineTo(0, 1.25); ped.lineTo(-1.5, 0);
  const pm = mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.36, bevelEnabled: false }), mats.white); pm.position.set(0, PH + 0.58, DEP / 2 + PORCH + 0.05); G.add(pm);
  box(0.12, 0.7, 0.12, mats.white, 0, PH + 2.1, DEP / 2 + PORCH + 0.23); box(0.42, 0.12, 0.12, mats.white, 0, PH + 2.28, DEP / 2 + PORCH + 0.23);
  for (const sx of [-1, 1]) box(0.4, PH + 0.3, PORCH, mats.white, sx * (PW / 2 - 0.2), (PH + 0.3) / 2 + 0.3, DEP / 2 + PORCH / 2);   // side walls of the balcao
  const lean = mesh(new THREE.BoxGeometry(PW + 0.6, 0.14, PORCH + 0.8), mats.tiles); lean.position.set(0, PH + 0.2, DEP / 2 + PORCH / 2 - 0.05); lean.rotation.x = 0.12; lean.castShadow = true; G.add(lean);
  box(PW + 0.8, 0.28, 3.2, mats.white, 0, 0.14, DEP / 2 + PORCH / 2 + 1.2);          // terrace slab and steps
  box(5, 0.2, 0.9, mats.white, 0, 0.1, DEP / 2 + PORCH + 1.4);
  // the lit interior seen through the arches, and upper windows with green shutters
  const glow = new THREE.MeshStandardMaterial({ color: 0x3a2214, emissive: 0xffa24a, emissiveIntensity: 0.9, roughness: 0.8 });
  box(PW - 0.6, 2.5, 0.1, glow, 0, 1.55, DEP / 2 + 0.06);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a232c, roughness: 0.12, metalness: 0.2 }), shutter = new THREE.MeshStandardMaterial({ color: 0x2f5d4b, roughness: 0.7 });
  for (const sx of [-5.6, 5.6]) { box(1.5, 2.1, 0.16, mats.white, sx, 2.4, DEP / 2 + 0.05); box(1.2, 1.8, 0.2, glass, sx, 2.4, DEP / 2 + 0.07); box(0.6, 1.9, 0.14, shutter, sx - 1.05, 2.4, DEP / 2 + 0.14); box(0.6, 1.9, 0.14, shutter, sx + 1.05, 2.4, DEP / 2 + 0.14); }
  const chim = box(0.9, 2.2, 0.9, mats.white, -4.8, HT + 2.4, -0.4); box(1.1, 0.2, 1.1, mats.white, -4.8, HT + 3.55, -0.4);
  return G;
}

export async function hero(canvas, { onProgress } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress), scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 9000);
  const [sun, sandM, roofM, plasterM, barkM, woodM, linenM] = await Promise.all([sunEnv(r, L, 'umhlanga_sunrise_1k.hdr'), pbr(L, 'aerial_beach_01', 60, { roughness: 1 }), pbr(L, 'clay_roof_tiles_03', 1, { roughness: 1 }), pbr(L, 'beige_wall_001', 3, { roughness: 1 }), pbr(L, 'bark_brown_01', 1, { roughness: 1 }), pbr(L, 'wood_table', 1, { roughness: 1 }), pbr(L, 'rough_linen', 2, { roughness: 1 })]);
  scene.environment = sun.env; scene.environmentIntensity = 0.55; scene.background = sun.bg; scene.backgroundIntensity = 1;
  scene.fog = new THREE.FogExp2(0xf3c39a, 0.00055);
  const world = new THREE.Group(); scene.add(world);
  const PHI = (-116 * Math.PI) / 180; aim(world, sun, PHI);
  const EL = 0.27; window.__sun = { az: sun.az, el: sun.el };

  // sand with a gentle slope into the sea, darker where the tide wets it
  const SH = (px, pz) => clamp((pz + 3.6) * 0.03, -0.5, 0.9) + Math.sin(px * 0.21 + pz * 0.13) * 0.06 + Math.sin(px * 0.07 - pz * 0.3) * 0.05 * clamp((pz + 3) / 10);
  const sg = new THREE.PlaneGeometry(420, 420, MOBILE ? 140 : 220, MOBILE ? 140 : 220); sg.rotateX(-Math.PI / 2);
  { const p = sg.attributes.position, col = []; for (let k = 0; k < p.count; k++) { const px = p.getX(k), pz = p.getZ(k), hh = SH(px, pz); p.setY(k, hh); const wet = smooth(clamp((hh - 0.0) / 0.22)), c = lerp(0.55, 1.7, wet); col.push(c * 1.0, c * 0.9, c * 0.74); } sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.computeVertexNormals(); }
  sandM.vertexColors = true; sandM.color = new THREE.Color(0xf6e6cc); sandM.roughnessMap = null; sandM.roughness = 0.92;
  { const m = mesh(sg, sandM); m.castShadow = false; world.add(m); }

  // the sea
  const nrm = waterNormals();
  const water = new Water(new THREE.PlaneGeometry(6000, 6000), { textureWidth: Math.round(innerWidth * DPR * 0.5), textureHeight: Math.round(innerHeight * DPR * 0.5), waterNormals: nrm, sunDirection: new THREE.Vector3(), sunColor: 0xffd9a8, waterColor: 0x0a4a52, distortionScale: 3.2, fog: true, alpha: 0.96 });
  water.material.fragmentShader = water.material.fragmentShader.replace('reflectionSample * 0.9', 'reflectionSample * 0.66');
  water.rotation.x = -Math.PI / 2; water.position.y = 0; world.add(water);
  water.material.uniforms.size.value = 5;
  const sdLocal = dirOf(PHI, EL), sdReal = dirOf(PHI, Math.max(0.03, sun.el)), sdWorld = sdReal.clone().transformDirection(world.matrixWorld);
  water.material.uniforms.sunDirection.value.copy(sdWorld);

  // foam at the shoreline
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(420, 14, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float t;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        float wave = .5+.5*sin(t*.55 + vP.x*.02), edge = mix(.35,.6,wave) + (n(vec2(vP.x*.35,t*.1))-.5)*.16;
        float band = smoothstep(edge-.14, edge, vUv.y) * (1.-smoothstep(edge, edge+.02, vUv.y));
        float lace = smoothstep(.45,.75,n(vec2(vP.x*1.4, vUv.y*38.-t*.4)));
        float a = (band*.85 + smoothstep(edge-.4,edge,vUv.y)*(1.-smoothstep(edge-.02,edge,vUv.y))*.28*lace) * (1.-smoothstep(.0,.12,abs(vUv.x-.5)-.4));
        gl_FragColor = vec4(vec3(1.,.97,.93), clamp(a,0.,.9)*.8);
      }`,
  }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.02, -3.6); world.add(foam);

  // light
  const key = new THREE.DirectionalLight(0xffb77a, 3.4); key.position.copy(sdLocal).multiplyScalar(90).add(new THREE.Vector3(2, 0, -2)); key.target.position.set(2, 0, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 1, far: 220 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.05; key.shadow.radius = 3;
  let sunSprite;
  const fillL = new THREE.DirectionalLight(0xffa664, 1.5); fillL.position.copy(dirOf((-205 * Math.PI) / 180, 0.35)).multiplyScalar(60); fillL.target.position.set(6, 0, -4); world.add(fillL, fillL.target);
  world.add(key, key.target, new THREE.HemisphereLight(0xaec6ee, 0xd7a97c, 0.3));
  { const [c, x] = canvas2d(256), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.08, 'rgba(255,238,200,.95)'); gr.addColorStop(0.3, 'rgba(255,190,120,.35)'); gr.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); sp.position.copy(sdReal).multiplyScalar(2500); sp.scale.setScalar(900); world.add(sp); sunSprite = sp; }

  // villa, set back on the dunes and turned to face the sunset
  const mats = { ochre: Object.assign(plasterM.clone(), { color: new THREE.Color(0xf5b940) }), white: Object.assign(plasterM.clone(), { color: new THREE.Color(0xfbf6ec) }), tiles: Object.assign(roofM.clone(), { color: new THREE.Color(0xe8b69a) }) };
  roofM.map.repeat.set(1, 1); for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) { mats.tiles[k] = roofM[k]; }
  const V = villa(mats); V.position.set(MOBILE ? 11 : 14, SH(13, -10) + 0.1, -12); V.rotation.y = -0.85; world.add(V);

  // palms
  const frTex = frondTexture(), frGeo = frondGeo(), trGeo = []; 
  const frMat = new THREE.MeshStandardMaterial({ map: frTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, color: 0xc9d890, emissive: 0x2a3a08, emissiveIntensity: 0.35 });
  barkM.color = new THREE.Color(0xd8c4a4);
  const palms = [];
  const addPalm = (px, pz, h, lean, seed) => {
    const rn = seeded(seed), g = new THREE.Group(), tk = trunkGeo(h, lean); g.add(mesh(tk.g, barkM));
    const crown = new THREE.Group(); crown.position.copy(tk.top); g.add(crown);
    const fr = []; const N = 13;
    for (let i = 0; i < N; i++) { const f = new THREE.Group(), m = mesh(frGeo, frMat); m.scale.setScalar(rnd(0.85, 1.25)); f.add(m); const tilt = lerp(1.05, -0.15, (i % 4) / 3) + rnd(-0.12, 0.12); f.rotation.set(0, (i / N) * TAU + rnd(-0.2, 0.2), tilt, 'YXZ'); f.userData = { tilt, ph: rnd(0, TAU), yaw: f.rotation.y }; f.rotation.order = 'YZX'; crown.add(f); fr.push(f); }
    g.position.set(px, SH(px, pz) - 0.1, pz); g.rotation.y = rn() * TAU; world.add(g); palms.push({ g, fr, ph: rnd(0, TAU) });
  };
  [[-14, -6, 9.5, 0.2, 3], [-18, -1, 11, -0.15, 5], [-13, 6, 8, 0.25, 8], [-22, -10, 10, 0.1, 13], [10, 3, 9, -0.2, 17], [7.5, -3, 8, 0.22, 19], [20, -4, 10.5, -0.18, 23], [-26, 5, 9, 0.15, 29], [4.5, -10, 9, 0.05, 31]].forEach((a) => addPalm(...a));

  // the wedding arch of driftwood and linen, with a garland and string lights
  const arch = new THREE.Group(); arch.position.set(-1.7, SH(-1.7, -2.2), -2.2); arch.rotation.y = 0.06; world.add(arch);
  woodM.color = new THREE.Color(0xd8cdbf);
  for (const sx of [-1.6, 1.6]) { const p = mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 12), woodM); p.position.set(sx, 1.78, 0); p.rotation.z = -sx * 0.015; arch.add(p); }
  const beam = mesh(new THREE.CylinderGeometry(0.075, 0.075, 3.6, 12), woodM); beam.rotation.z = Math.PI / 2; beam.position.set(0, 3.6, 0); arch.add(beam);
  const linen = new THREE.MeshStandardMaterial({ color: 0xfff1de, roughness: 0.95, side: THREE.DoubleSide, normalMap: linenM.normalMap, transparent: true, opacity: 0.92 });
  const drape = (px) => { const g = new THREE.PlaneGeometry(1.35, 2.9, 10, 22), m = mesh(g, linen); m.position.set(px, 2.15, 0.02); m.castShadow = true; arch.add(m); return { g, m, base: Float32Array.from(g.attributes.position.array), px }; };
  const drapes = [drape(-1.18), drape(1.18)];
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 90), cols = [0xf59a3a, 0xf2603f, 0xfdf3e0, 0xf7c1c9, 0xe8446a], dm = new THREE.Object3D();
  for (let i = 0; i < 90; i++) { const u = i / 89, px = lerp(-1.75, 1.75, u), py = 3.62 - Math.sin(u * Math.PI) * -0.22 + rnd(-0.05, 0.1) - 0.3 * Math.sin(u * Math.PI) * 0.4; dm.position.set(px, py, rnd(-0.12, 0.12)); dm.scale.setScalar(rnd(0.8, 1.5)); dm.updateMatrix(); flowers.setMatrixAt(i, dm.matrix); flowers.setColorAt(i, new THREE.Color(cols[i % 5])); }
  flowers.castShadow = true; arch.add(flowers);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.45).multiplyScalar(6) }), 44);
  for (let i = 0; i < 44; i++) { const u = (i % 22) / 21, side = i < 22 ? 0 : 1; dm.position.set(lerp(-1.65, 1.65, u), 3.5 - Math.sin(u * Math.PI) * 0.35 - side * 0.1, 0.26 + side * 0.04); dm.scale.setScalar(1); dm.updateMatrix(); bulbs.setMatrixAt(i, dm.matrix); }
  arch.add(bulbs);

  // petals down the aisle and lanterns either side
  const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 160);
  for (let i = 0; i < 160; i++) { const az = rnd(-0.7, 0.7) * (1 - i / 260), pz = lerp(14, -1.6, Math.pow(i / 160, 0.8)); dm.position.set(-1.7 + az, SH(-1.7, pz) + 0.015, pz); dm.scale.set(1.2, 0.18, 0.8); dm.rotation.y = rnd(0, TAU); dm.updateMatrix(); petals.setMatrixAt(i, dm.matrix); petals.setColorAt(i, new THREE.Color(cols[i % 5])); }
  petals.receiveShadow = true; world.add(petals);
  const lanternGeo = new THREE.CylinderGeometry(0.07, 0.09, 0.24, 10), lanternMat = new THREE.MeshStandardMaterial({ color: 0x4a3322, emissive: 0xffa447, emissiveIntensity: 1.8, roughness: 0.5 }), flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.7, 0.3).multiplyScalar(5) });
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) { const pz = lerp(11, 0, i / 5), px = -1.7 + sx * 1.25, l = mesh(lanternGeo, lanternMat); l.position.set(px, SH(px, pz) + 0.12, pz); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), flame); fl.position.copy(l.position).y += 0.16; world.add(l, fl); }

  // clouds
  const cTex = cloudTexture(), clouds = [], rc = seeded(77);
  for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cTex, color: new THREE.Color().setHSL(0.03 + rc() * 0.06, 0.5 + rc() * 0.3, 0.6 + rc() * 0.3), transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const sc = 350 + rc() * 500; s.scale.set(sc * 1.9, sc * 0.45, 1); s.position.set((rc() - 0.5) * 3600, 140 + rc() * 190, -400 - rc() * 2600); s.userData.base = 0.45 + rc() * 0.3; world.add(s); clouds.push(s); }

  const post = composer(r, scene, cam, { ao: false, bloom: [0.32, 0.7, 0.9], grade: { tint: new THREE.Color(1.05, 1.0, 0.93), lift: new THREE.Color(0.0, 0.005, 0.02), vig: 0.75, ca: 0.0011 } });

  post.c.insertPass(new ShaderPass(PunchShader), post.c.passes.length - 1);
  let fly = 0, t0 = performance.now(), prev = t0, active = true, raf = 0, pointer = { x: 0, y: 0 };
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);
  const endY = SH(0, 16) + 1.75;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; const t = (now - t0) / 1000;
    const aspect = fitAll(r, cam, canvas, post), portrait = aspect < 0.8;
    cam.fov = portrait ? 62 : 46; cam.updateProjectionMatrix();
    const e = smooth(clamp(fly)), e2 = e * e * (3 - 2 * e);
    const zEnd = portrait ? 19 : 16;
    const pos = new THREE.Vector3(pointer.x * 1.2 * e + Math.sin(t * 0.15) * 0.25 * e, lerp(520, endY, Math.pow(e, 0.8)) - pointer.y * 0.2 * e, lerp(620, zEnd, e));
    const endLook = new THREE.Vector3(-3.5 + pointer.x * 1.2, 9.2 - pointer.y * 0.5, -50), sunLook = pos.clone().addScaledVector(sdLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.2), 1800).add(new THREE.Vector3(0, -480, 0));
    camTo(cam, world, pos, sunLook.lerp(endLook, e2));
    water.material.uniforms.time.value = t * 0.55; foam.material.uniforms.t.value = t;
    for (const p of palms) { p.g.rotation.z = Math.sin(t * 0.5 + p.ph) * 0.012; for (const f of p.fr) f.rotation.z = f.userData.tilt + Math.sin(t * 1.3 + f.userData.ph) * 0.05; }
    for (const d of drapes) { const p = d.g.attributes.position; for (let k = 0; k < p.count; k++) { const bx = d.base[k * 3], by = d.base[k * 3 + 1], hang = (1.45 - by) / 2.9; p.setZ(k, Math.sin(by * 2.4 + t * 1.2 + bx * 3 + d.px) * 0.07 * hang + Math.sin(t * 0.7 + by) * 0.04 * hang); } p.needsUpdate = true; d.g.computeVertexNormals(); }
    for (const c of clouds) c.material.opacity = c.userData.base * (1 - 0.72 * e);
    scene.fog.density = lerp(0.00022, 0.00055, e);
    r.toneMappingExposure = lerp(0.72, 0.95, e); sunSprite.material.opacity = lerp(0.6, 1, e);
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    setFly(v) { fly = v; },
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}

/* ================================================================ suitcase */

function labelCanvas(text, sub, bg, fg, w = 420, h = 260, ring = false) {
  const [c, x] = canvas2d(w, h);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const rn = seeded(text.length * 7 + 1); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(0,0,0,${rn() * 0.05})`; x.fillRect(rn() * w, rn() * h, 2, 2); }
  x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(14, 14, w - 28, h - 28); x.fillStyle = fg; x.textAlign = 'center';
  x.font = `700 ${h * 0.42}px 'Barlow Condensed'`; x.fillText(text, w / 2, h * 0.58); x.font = `500 ${h * 0.14}px 'IBM Plex Mono'`; x.fillText(sub, w / 2, h * 0.82);
  if (ring) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(w / 2, 0, 18, 0, TAU); x.fill(); }
  return c;
}
export async function suitcase(canvas, { onProgress, guest = '', swatches = ['#f2c9d3', '#f2b705', '#f6f1e6', '#0f3d8a'] } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMappingExposure = 1.05;
  const L = loaders(onProgress), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const [env, wood, leather, linen, glasses] = await Promise.all([envFrom(r, L, A, 'brown_photostudio_02_1k.hdr'), pbr(L, 'wood_table', 3, { roughness: 1 }), pbr(L, 'brown_leather', 1, { roughness: 1 }), pbr(L, 'rough_linen', 1.5, { roughness: 1 }), L.gltf.loadAsync(`${A}models/round_spectacles/round_spectacles.gltf`), fonts()]);
  scene.environment = env; scene.environmentIntensity = 0.55; scene.background = new THREE.Color(0x1c130d); scene.fog = new THREE.Fog(0x1c130d, 14, 30);
  wood.color = new THREE.Color(0xa59e98); const floor = mesh(new THREE.PlaneGeometry(40, 40), wood); floor.rotation.x = -Math.PI / 2; floor.castShadow = false; scene.add(floor);
  const key = new THREE.DirectionalLight(0xffdcb4, 3.0); key.position.set(-5, 8, 4); key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 3072); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
  scene.add(key, new THREE.HemisphereLight(0xcfd9ff, 0x6b4a2c, 0.22));

  const bag = new THREE.Group(); scene.add(bag);
  const BW = 2.7, BD = 1.85, BH = 0.72, LH = 0.36;
  const tan = leather.clone(); tan.color = new THREE.Color(0xe0a878); const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: 0.32 });
  const base = mesh(new RoundedBoxGeometry(BW, BH, BD, 5, 0.1), tan); base.position.y = BH / 2; bag.add(base);
  const lining = linen.clone(); lining.color = new THREE.Color(0x2f6f78);
  const tray = mesh(new THREE.BoxGeometry(BW - 0.3, 0.02, BD - 0.3), lining); tray.position.y = BH + 0.002; bag.add(tray);
  for (const sx of [-1, 1]) { const rim = mesh(new THREE.BoxGeometry(0.14, 0.06, BD - 0.1), brass); rim.position.set(sx * (BW / 2 - 0.07), BH + 0.01, 0); }
  const hinge = new THREE.Group(); hinge.position.set(0, BH, -BD / 2 + 0.02); bag.add(hinge);
  const lid = mesh(new RoundedBoxGeometry(BW, LH, BD, 5, 0.1), tan); lid.position.set(0, LH / 2 - 0.02, BD / 2); hinge.add(lid);
  const lidIn = mesh(new THREE.BoxGeometry(BW - 0.3, 0.02, BD - 0.3), lining); lidIn.position.set(0, -0.025, BD / 2); hinge.add(lidIn);
  const strap = mesh(new THREE.BoxGeometry(0.08, 0.02, BD - 0.4), new THREE.MeshStandardMaterial({ color: 0x1f1510, roughness: 0.6 })); strap.position.set(0.5, -0.04, BD / 2); hinge.add(strap);
  // stickers and a tag on the lid
  const stick = (i, px, pz, rot, sz = 0.85) => { const ST = () => COPY.stickers[i], t = live(srgb(labelCanvas(ST().txt, ST().sub, ST().bg, ST().fg)), () => labelCanvas(ST().txt, ST().sub, ST().bg, ST().fg)), p = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz * 0.62), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); p.rotation.set(-Math.PI / 2, 0, rot); p.position.set(px, LH + 0.0, pz); p.receiveShadow = true; hinge.add(p); const show = () => (p.visible = !!(ST().txt || ST().sub)); show(); redrawers.push(show); };
  stick(0, -0.7, BD / 2 - 0.25, 0.14); stick(1, 0.45, BD / 2 + 0.3, -0.18, 0.95); stick(2, -0.1, BD / 2 + 0.62, 0.05, 0.7);
  for (const sx of [-0.85, 0.85]) { const l = new THREE.Group(); l.position.set(sx, LH * 0.35, BD - 0.02); const a = mesh(new RoundedBoxGeometry(0.3, 0.22, 0.08, 2, 0.02), brass); l.add(a); hinge.add(l); const b = mesh(new RoundedBoxGeometry(0.32, 0.16, 0.1, 2, 0.02), brass); b.position.set(sx, BH - 0.2, BD / 2 + 0.03); bag.add(b); }
  const handle = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(-0.42, 0.16, 0), new THREE.Vector3(0.42, 0.16, 0), new THREE.Vector3(0.5, 0, 0)]), 16, 0.035, 8), new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.6 })); handle.position.set(0, BH / 2 + 0.05, BD / 2 + 0.015); bag.add(handle);
  const tagCanvas = (T = COPY.tag) => { const GN = (COPY.guest || T.defaultGuest).toUpperCase(); const [c, x] = canvas2d(280, 420); x.fillStyle = '#f5f2ea'; x.fillRect(0, 0, 280, 420); x.fillStyle = '#e8604c'; x.fillRect(0, 0, 280, 90); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = "700 50px 'Barlow Condensed'"; x.fillText(T.airline, 140, 62); x.fillStyle = '#15171a'; x.font = "500 26px 'Barlow Condensed'"; x.fillText(T.lPassenger, 140, 140); let s = 56; do { x.font = `700 ${s}px 'IBM Plex Mono'`; s -= 2; } while (x.measureText(GN).width > 240); x.fillText(GN, 140, 200); x.font = "500 26px 'Barlow Condensed'"; x.fillText(T.lDest, 140, 270); x.font = "700 90px 'IBM Plex Mono'"; x.fillStyle = '#0e3a52'; x.fillText(T.code, 140, 355); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(140, 0, 22, 0, TAU); x.fill(); return c; };
  const tagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.62), new THREE.MeshStandardMaterial({ map: live(srgb(tagCanvas()), tagCanvas), roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.5 }));
  tagMesh.castShadow = true; const tagPiv = new THREE.Group(); tagPiv.position.set(0.3, BH / 2 + 0.2, BD / 2 + 0.03); tagMesh.position.y = -0.31; tagPiv.add(tagMesh); bag.add(tagPiv);
  // what is inside: folded clothes in the colours of each event, and the sunglasses
  const cloth = []; // [material, layer] per folded pile, recoloured by setSwatches
  const fold = (sw, px, pz, ry, sx, sz, n = 3) => { const pile = []; cloth.push(pile); for (let i = 0; i < n; i++) { const m = linen.clone(); pile.push([m, i]); m.color = new THREE.Color(sw).multiplyScalar(1.55 + i * 0.1); const f = mesh(new RoundedBoxGeometry(sx, 0.11, sz, 3, 0.04), m); f.position.set(px, BH + 0.07 + i * 0.105, pz); f.rotation.y = ry + (i - 1) * 0.04; bag.add(f); } };
  const setSwatches = (sw) => { if (!sw.length) return; cloth.forEach((pile, k) => pile.forEach(([m, i]) => m.color.set(sw[k % sw.length]).multiplyScalar(1.55 + i * 0.1))); };
  fold(swatches[0], -0.85, -0.25, 0.05, 0.95, 0.7, 3); fold(swatches[1], 0.35, -0.3, -0.04, 0.9, 0.72, 2); fold(swatches[2], 0.45, 0.5, 0.06, 0.8, 0.6, 3); fold(swatches[3] || swatches[0], -0.9, 0.55, -0.05, 0.7, 0.55, 2);
  const sgl = glasses.scene; { const bb = new THREE.Box3().setFromObject(sgl), s = 1.5 / bb.getSize(new THREE.Vector3()).x; sgl.scale.setScalar(s); sgl.rotation.set(0, 0.5, 0); sgl.position.set(1.0, BH + 0.35, 0.15); sgl.traverse((o) => { if (o.isMesh) o.castShadow = true; }); bag.add(sgl); }
  bag.rotation.y = -0.18;

  const post = composer(r, scene, cam, { ao: !MOBILE, bloom: [0.08, 0.5, 0.95], grade: { tint: new THREE.Color(1.04, 1.0, 0.95), vig: 0.8, grain: 0.035, ca: 0.001 } });
  let open = 0, target = 0, active = true, raf = 0, t0 = performance.now(), prev = t0, pointer = { x: 0, y: 0 };
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);
  const ease = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000), tm = (now - t0) / 1000; prev = now;
    open += (target - open) * Math.min(1, dt * 1.7) + Math.sign(target - open) * dt * 0.12; open = clamp(open);
    const aspect = fitAll(r, cam, canvas, post), portrait = aspect < 0.95;
    const o = ease(clamp(open * 1.08));
    hinge.rotation.x = -o * 1.95;
    const d = Math.max(7.6, 4.6 / (2 * Math.tan((17 * Math.PI) / 180) * aspect));
    camTo(cam, { localToWorld: (v) => v }, new THREE.Vector3(pointer.x * 1.1, d * lerp(0.74, 0.96, open), d * lerp(0.62, 0.42, open) + 0.8), new THREE.Vector3(0, 0.3 + o * 0.15, lerp(0.4, -0.45, open)));
    tagPiv.rotation.z = Math.sin(tm * 1.4) * 0.05 * (1 - open * 0.5); tagPiv.rotation.x = -0.45 - Math.sin(tm * 0.9) * 0.04;
    post.grade.uniforms.t.value = tm; post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return { setSwatches, open() { target = 1; }, close() { target = 0; }, get isOpen() { return target === 1; }, setActive(v) { active = v; }, dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); } };
}
