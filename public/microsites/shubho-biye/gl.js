// shubho: photoreal three.js scenes for a Bengali Hindu wedding (assets: Poly Haven CC0, see CREDITS.md).
// gate():  Shubho Drishti. Two betel (paan) leaves part as the guest drags or holds; the names are behind them.
// world(): a north-Kolkata rajbari courtyard at night. One scroll-driven camera: hero, alpona that draws itself
//          on the red-oxide floor, Mala Badal with tuberose garlands, and the shankha on a velvet asan.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE, DPR, TAU, VERT, loaders, pbr as pbrAt, envFrom as envAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const envFrom = (r, L, f) => envAt(r, L, A, f);
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

/** Pull a scanned texture toward grey, so one plaster scan can be whitewash or ochre. */
function desat(m, k) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, ${k.toFixed(3)});`); };
  m.customProgramCacheKey = () => 'ds' + k;
  return m;
}

/* ---------------- flames (procedural teardrop, bloom does the glow) ---------------- */
function flameMat(seed = rnd(0, 10)) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 }, seed: { value: seed } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: VERT,
    fragmentShader: `
      uniform float t, k, seed; varying vec2 vUv;
      void main(){
        vec2 p = vUv - vec2(.5, 0.); float y = p.y;
        float fl = sin(t * 13. + seed) * .5 + sin(t * 27. + seed * 3.) * .3 + sin(t * 5.3 + seed) * .4;
        p.x += sin(y * 7. - t * 10. + seed) * .035 * y + fl * .025 * y * y;
        float w = .2 * pow(sin(3.14159 * pow(clamp(y * (1. + fl * .06), 0., 1.), .62)), .85) * (1. - .25 * y);
        float d = abs(p.x) / max(w, 1e-3);
        float shape = smoothstep(1., .5, d) * smoothstep(.0, .07, y) * smoothstep(1., .72, y);
        vec3 c = mix(vec3(1., .97, .88), vec3(1., .62, .2), smoothstep(.15, .8, d) + y * .25);
        c = mix(c, vec3(.95, .3, .04), smoothstep(.7, 1., d));
        c = mix(c, vec3(.2, .35, 1.), smoothstep(.22, .0, y) * smoothstep(.25, 1., d) * .8);
        float a = shape * k;
        gl_FragColor = vec4(c * a * 3., a);
      }`,
  });
}
/** Two crossed flame sheets so the flame reads from any side. */
function flameCross(w, h) {
  const g = new THREE.Group(), mats = [];
  for (let i = 0; i < 2; i++) { const pg = new THREE.PlaneGeometry(w, h); pg.translate(0, h / 2, 0); const m = new THREE.Mesh(pg, flameMat()); m.rotation.y = (i * Math.PI) / 2; m.renderOrder = 10; g.add(m); mats.push(m.material); }
  g.userData.mats = mats; return g;
}

/* ================================================================ paan leaf */

// Heart outline of a betel leaf: tip up, cleft at the stem. Same function drives the mesh and its textures.
const heart = (th) => [16 * Math.sin(th) ** 3 * 0.78, -(13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) * 1.25];
const HB = (() => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < 360; i++) { const [x, y] = heart((i / 360) * TAU); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 }; })();
const halfWidthAt = (y) => { let m = 0; for (let i = 0; i < 360; i++) { const [px, py] = heart((i / 360) * TAU); if (Math.abs(py - y) < 0.6) m = Math.max(m, Math.abs(px)); } return m; };

function leafTextures() {
  const S = 1024, [c, g] = canvas2d(S), [hc, hg] = canvas2d(S);
  const P = (x, y) => [((x - HB.x0) / HB.w) * S, (1 - (y - HB.y0) / HB.h) * S];
  const grad = g.createRadialGradient(S / 2, S * 0.55, 40, S / 2, S * 0.55, S * 0.7);
  grad.addColorStop(0, '#2c6a1c'); grad.addColorStop(0.6, '#235a17'); grad.addColorStop(1, '#173f10');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  // mottling: broad cell-like variation, like the waxy surface of a real leaf
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,170,50' : '8,30,6'},${rnd(0.02, 0.07)})`; g.beginPath(); g.ellipse(rnd(0, S), rnd(0, S), rnd(6, 26), rnd(6, 26), rnd(0, 3), 0, TAU); g.fill(); }
  hg.fillStyle = '#000'; hg.fillRect(0, 0, S, S);
  const vein = (pts, w0, w1, col, hcol) => {
    for (const [ctx, cl] of [[g, col], [hg, hcol]]) {
      ctx.strokeStyle = cl; ctx.lineCap = 'round';
      for (let s = 0; s < 6; s++) {
        const a = s / 6, b = (s + 1) / 6; ctx.lineWidth = w0 + (w1 - w0) * a;
        ctx.beginPath(); const q = (t) => { const u = 1 - t; return [u * u * pts[0][0] + 2 * u * t * pts[1][0] + t * t * pts[2][0], u * u * pts[0][1] + 2 * u * t * pts[1][1] + t * t * pts[2][1]]; };
        ctx.moveTo(...P(...q(a))); ctx.lineTo(...P(...q((a + b) / 2))); ctx.lineTo(...P(...q(b))); ctx.stroke();
      }
    }
  };
  const tipY = HB.y1 * 0.96;
  vein([[0, -6], [0.3, 7], [0, tipY]], 13, 2, 'rgba(165,205,95,.85)', '#fff');
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) {
    const y0 = -4.5 + k * 2.55, wid = halfWidthAt(y0 + 5) * 0.92;
    vein([[0, y0], [s * wid * 0.45, y0 + 1.2], [s * wid, y0 + 5.2 + k * 0.1]], 5 - k * 0.3, 1.2, 'rgba(150,195,85,.6)', 'rgba(255,255,255,.8)');
  }
  for (const s of [-1, 1]) for (const [ex, ey] of [[9, -8], [6.5, -10.5], [11, -4]]) vein([[0, -5.5], [s * ex * 0.5, -6.8], [s * ex, ey]], 4, 1.5, 'rgba(150,195,85,.5)', 'rgba(255,255,255,.7)');
  // finer cross-veins
  for (let i = 0; i < 700; i++) { const x = rnd(HB.x0, HB.x1), y = rnd(HB.y0, HB.y1), a = rnd(0, TAU), l = rnd(0.4, 1.3); const [px, py] = P(x, y), [qx, qy] = P(x + Math.cos(a) * l, y + Math.sin(a) * l); hg.strokeStyle = 'rgba(255,255,255,.22)'; hg.lineWidth = 1; hg.beginPath(); hg.moveTo(px, py); hg.lineTo(qx, qy); hg.stroke(); g.strokeStyle = 'rgba(150,200,90,.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); }
  // normal map from the height canvas (Sobel)
  const blur = canvas2d(S)[0], bx = blur.getContext('2d'); bx.filter = 'blur(1.6px)'; bx.drawImage(hc, 0, 0);
  const h = bx.getImageData(0, 0, S, S).data, [nc, ng] = canvas2d(S), out = ng.createImageData(S, S), o = out.data, H = (x, y) => h[(Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * 2.2, dy = (H(x, y + 1) - H(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    o[i] = (dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  ng.putImageData(out, 0, 0);
  const normalMap = new THREE.CanvasTexture(nc); normalMap.anisotropy = 8;
  return { map: srgb(c), normalMap };
}
function leafGeometry() {
  const N = 26, M = 96, cx = 0, cy = 3, pos = [], uv = [], idx = [];
  const bend = (x, y, s, th) => 0.006 * x * x - 0.0042 * Math.max(0, y - 5) ** 2 + 0.16 * s ** 3 * Math.sin(th * 7 + 1.3) * 0.5;
  for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) {
    const th = (j / M) * TAU, [ex, ey] = heart(th), s = i / N, x = cx + s * (ex - cx), y = cy + s * (ey - cy);
    pos.push(x * 0.085, y * 0.085, bend(x, y, s, th) * 0.085 * 3.2); uv.push((x - HB.x0) / HB.w, (y - HB.y0) / HB.h);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M), c = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  g.translate(0, -HB.y0 * 0.085, 0); // origin at the stem notch
  return g;
}

async function namesTexture(names, bn, tag) {
  try { await Promise.all(['italic 300 200px "Cormorant Garamond"', '400 60px "Tiro Bangla"', '500 34px Jost'].map((f) => document.fonts.load(f))); } catch {}
  const [c, g] = canvas2d(2048, 1024);
  { const rg = g.createRadialGradient(1024, 512, 60, 1024, 512, 900); rg.addColorStop(0, 'rgba(34,5,3,.62)'); rg.addColorStop(0.6, 'rgba(34,5,3,.3)'); rg.addColorStop(1, 'rgba(34,5,3,0)'); g.fillStyle = rg; g.fillRect(0, 0, 2048, 1024); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const gr = g.createLinearGradient(0, 300, 0, 760); gr.addColorStop(0, '#fff1c4'); gr.addColorStop(0.5, '#f0c978'); gr.addColorStop(1, '#c58f3a');
  g.fillStyle = '#f0c978'; g.font = '400 64px "Tiro Bangla", "Noto Serif Bengali", serif'; g.fillText(bn, 1024, 170);
  g.fillStyle = gr; g.font = 'italic 300 250px "Cormorant Garamond", Georgia, serif'; g.fillText(names[0], 1024, 420); g.fillText(names[1], 1024, 700);
  g.font = 'italic 300 120px "Cormorant Garamond", Georgia, serif'; g.fillText('&', 1024, 560);
  g.fillStyle = '#f0c978'; g.font = '500 34px Jost, sans-serif'; g.letterSpacing = '12px'; g.fillText(tag, 1024, 900);
  const t = srgb(c); return t;
}

/* ================================================================ gate: Shubho Drishti */

export async function gate(canvas, { onProgress, names = ['Ritika', 'Anirban'], bn = 'শুভ দৃষ্টি', tag = '22 · 01 · 2027' } = {}) {
  const r = renderer(canvas);
  const L = loaders(onProgress);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0405);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  const [env, nameTex] = await Promise.all([envFrom(r, L, 'qwantani_night_puresky_1k.hdr'), namesTexture(names, bn, tag)]);
  scene.environment = env; scene.environmentIntensity = 0.5;
  scene.fog = new THREE.FogExp2(0x0a0405, 0.02);

  // glow behind everything: the lit rajbari, source of the shafts
  const sunMat = new THREE.ShaderMaterial({
    fog: false, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: VERT,
    fragmentShader: 'uniform float k; varying vec2 vUv; void main(){ float d = distance(vUv, vec2(.5, .5)); vec3 c = mix(vec3(2.6, 1.5, .6), vec3(.7, .16, .04), smoothstep(.0, .5, d)); gl_FragColor = vec4(c * k * smoothstep(.5, .0, d), 1.); }',
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.6), sunMat); sun.position.set(0, 0.2, -4.6); scene.add(sun);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, toneMapped: false, depthWrite: false, fog: false, color: new THREE.Color(1.3, 1.2, 1.05) }));
  plate.position.set(0, 0.25, -2.4); plate.renderOrder = 3; scene.add(plate);

  // the two leaves
  const tx = leafTextures(), geo = leafGeometry();
  const leafMat = new THREE.MeshPhysicalMaterial({ map: tx.map, normalMap: tx.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.22, sheen: 0.6, sheenColor: new THREE.Color(0x9bd05a), side: THREE.DoubleSide, emissive: new THREE.Color(0x7fbf2a), emissiveMap: tx.map, emissiveIntensity: 0.02 });
  const leaves = [-1, 1].map((side) => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.16, -1.95, 0);
    const m = new THREE.Mesh(geo, leafMat); m.rotation.y = side * 0.1; pivot.add(m);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x4f7a26, roughness: 0.45 })); stem.position.y = -0.22; pivot.add(stem);
    scene.add(pivot); return pivot;
  });
  const key = new THREE.DirectionalLight(0xffd9a8, 4.2); key.position.set(-2.5, 3.5, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0x8090b8, 0.9); fill.position.set(4, 1, 4); scene.add(fill);
  const back = new THREE.PointLight(0xffa850, 3, 9, 1.6); back.position.set(0, 0.2, -1.0); scene.add(back);

  // petals and dust hanging in the light
  const N = MOBILE ? 140 : 320, dpos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dpos.set([rnd(-3, 3), rnd(-2.5, 2.5), rnd(-2.5, 1)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffdcaa, size: 0.016, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  const occRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const sunOnly = new THREE.Scene(); sunOnly.add(sun.clone());
  const post = composer(r, scene, cam, { ao: false, shafts: true, bloom: [0.4, 0.6, 0.92], grade: { tint: new THREE.Color(1.05, 0.98, 0.9), lift: new THREE.Color(0.03, 0.008, 0.012), vig: 1.0 } });
  post.shaft.uniforms.tOcc.value = occRT.texture;

  let hold = 0, open = 0, opening = false, t0 = performance.now(), raf = 0, onDone;
  const pointer = { x: 0, y: 0 }, sp = new THREE.Vector3();
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const aspect = fitAll(r, cam, canvas, post, (w, h) => occRT.setSize(Math.ceil(w * DPR / 2), Math.ceil(h * DPR / 2))), t = (now - t0) / 1000;
    const portrait = aspect < 0.8;
    cam.fov = portrait ? 58 : 38; cam.updateProjectionMatrix();
    const intro = 1 - (1 - Math.min(1, t / 3)) ** 3;
    if (opening) open = Math.min(1, open + 1 / 150);
    const o = open * open * (3 - 2 * open), h = Math.min(1, hold + o);
    const dist = (portrait ? 7.4 : 5.2) - o * 2.6;
    cam.position.set(pointer.x * 0.35 * (1 - o), 0.1 - pointer.y * 0.2 * (1 - o), dist + (1 - intro) * 1.2);
    cam.lookAt(0, -0.25, 0);
    // leaves lean together, sway a little, and swing apart with h
    leaves.forEach((p, i) => {
      const side = i ? 1 : -1, sway = Math.sin(t * 0.9 + i * 2) * 0.012 * (1 - h);
      p.rotation.z = -side * (0.2 - h * 1.0) + sway; // lean toward the centre, then out
      p.rotation.y = side * h * 0.5; p.position.x = side * (0.16 + h * 1.2); p.position.z = h * 0.5 + 0.1;
    });
    leafMat.emissiveIntensity = 0.02 + h * 0.22;
    const glow = 0.8 + h * 0.7 + o * 0.5;
    sunMat.uniforms.k.value = glow; back.intensity = 3 + h * 14;
    plate.material.opacity = sstep(0.12, 0.55, h); plate.material.color.setScalar(0.9 + h * 0.5); plate.position.z = -2.4 + o * 1.6;
    r.toneMappingExposure = 0.85 + o * o * 0.4;
    post.grade.uniforms.t.value = t;
    const p = dustGeo.attributes.position.array;
    for (let i = 0; i < N; i++) { p[i * 3 + 1] += 0.0011 + Math.sin(t * 0.7 + i) * 0.0005; p[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0006; if (p[i * 3 + 1] > 2.6) p[i * 3 + 1] = -2.6; }
    dustGeo.attributes.position.needsUpdate = true;
    sp.copy(sun.position).project(cam);
    post.shaft.uniforms.light.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    post.shaft.uniforms.strength.value = 0.06 + h * 0.2 + o * 0.12;
    const bg = scene.background, fog = scene.fog;
    scene.background = null; scene.fog = null; scene.overrideMaterial = black; sun.visible = false; dust.visible = false; plate.visible = false;
    r.setRenderTarget(occRT); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam);
    scene.overrideMaterial = null; sun.visible = true; dust.visible = true; plate.visible = true; scene.background = bg; scene.fog = fog;
    r.autoClear = false; r.render(sunOnly, cam); r.autoClear = true; r.setRenderTarget(null);
    post.c.render();
    if (open >= 1 && onDone) { const f = onDone; onDone = null; f(); }
  }
  raf = requestAnimationFrame(frame);

  return {
    setHold(v) { hold = v; },
    open() { return new Promise((res) => { opening = true; onDone = res; }); },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); occRT.dispose(); disposeAll(scene, r, post); },
  };
}

/* ================================================================ alpona (rice paste) */

function alponaCanvas(S = 2048) {
  const [c, g] = canvas2d(S), C = S / 2, K = S / 2048;
  g.translate(C, C); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#f7f1e4';
  const lw = (w) => (g.lineWidth = w * K);
  const petal = (a, r0, len, wid, fill = false) => {
    g.save(); g.rotate(a); g.beginPath(); g.moveTo(r0, 0); g.bezierCurveTo(r0 + len * 0.3, wid, r0 + len * 0.78, wid * 0.7, r0 + len, 0); g.bezierCurveTo(r0 + len * 0.78, -wid * 0.7, r0 + len * 0.3, -wid, r0, 0); fill ? g.fill() : g.stroke(); g.restore();
  };
  const circle = (r, w, fill) => { g.beginPath(); g.arc(0, 0, r * K, 0, TAU); lw(w); fill ? g.fill() : g.stroke(); };
  const dots = (n, r, rad, off = 0) => { for (let i = 0; i < n; i++) { const a = off + (i / n) * TAU; g.beginPath(); g.arc(Math.cos(a) * r * K, Math.sin(a) * r * K, rad * K, 0, TAU); g.fill(); } };
  // lotus (padma): three rings of petals, outlined, with the inner ring solid
  lw(11); for (let i = 0; i < 16; i++) petal((i / 16) * TAU, 360 * K, 300 * K, 92 * K);
  lw(11); for (let i = 0; i < 12; i++) petal((i / 12) * TAU + 0.26, 215 * K, 235 * K, 98 * K);
  lw(10); for (let i = 0; i < 8; i++) petal((i / 8) * TAU, 78 * K, 190 * K, 82 * K);
  lw(7); for (let i = 0; i < 8; i++) petal((i / 8) * TAU, 120 * K, 105 * K, 44 * K);
  for (let i = 0; i < 8; i++) petal((i / 8) * TAU + TAU / 16, 60 * K, 90 * K, 30 * K, true);
  circle(52, 12); circle(26, 0, true); dots(8, 80, 8);
  dots(16, 330, 9); dots(12, 200, 8, 0.26);
  // wreath: sine-vine (lota-pata) between two rings
  circle(690, 14); circle(740, 14);
  g.beginPath(); lw(11);
  for (let i = 0; i <= 720; i++) { const a = (i / 720) * TAU, rr = (715 + Math.sin(a * 24) * 20) * K; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  for (let i = 0; i < 24; i++) petal((i / 24) * TAU + TAU / 48, 740 * K, 58 * K, 22 * K, true);
  dots(24, 690, 7, TAU / 48);
  // outer border: scallops, kalka (mango) motifs and conch-and-fish pairs, drawn as in village alpona
  circle(860, 13);
  lw(13); for (let i = 0; i < 36; i++) { const a0 = (i / 36) * TAU, a1 = ((i + 1) / 36) * TAU; g.beginPath(); g.arc(0, 0, 905 * K, a0, a1); g.stroke(); const am = (a0 + a1) / 2; g.beginPath(); g.arc(Math.cos(am) * 905 * K, Math.sin(am) * 905 * K, 28 * K, am + Math.PI * 0.5 + 0.6, am + Math.PI * 1.5 - 0.6, true); g.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + TAU / 24; g.save(); g.rotate(a); g.translate(800 * K, 0); g.rotate(Math.PI / 2);
    g.beginPath(); g.moveTo(0, -46 * K); g.bezierCurveTo(48 * K, -30 * K, 52 * K, 34 * K, 0, 52 * K); g.bezierCurveTo(-18 * K, 34 * K, -10 * K, -4 * K, 14 * K, -26 * K); lw(11); g.stroke();
    g.beginPath(); g.arc(8 * K, 8 * K, 10 * K, 0, TAU); g.fill(); g.restore();
  }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.save(); g.rotate(a); g.translate(800 * K, 0); g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, 0, 16 * K, 30 * K, 0, 0, TAU); g.fill(); g.restore(); }
  circle(960, 15); dots(72, 985, 6);
  // Lakshmi's footprints, walking in at the bottom
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 56 * K, 880 * K); g.rotate(Math.PI); g.beginPath(); g.ellipse(0, 28 * K, 26 * K, 58 * K, 0, 0, TAU); g.fill();
    [[-14, -48, 11], [0, -58, 9], [12, -56, 8], [21, -48, 7], [28, -38, 6]].forEach(([x, y, rr]) => { g.beginPath(); g.arc(s * x * K * -1, y * K, rr * K, 0, TAU); g.fill(); });
    g.restore();
  }
  // rice paste is grainy and thin in places
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0.12, 0.55)})`; const s = rnd(1.2, 4.2) * K; g.fillRect(rnd(0, S), rnd(0, S), s, s); }
  g.globalCompositeOperation = 'source-over';
  const t = srgb(c); t.anisotropy = 16; return t;
}

/* ================================================================ tuberose (rajanigandha), shankha, topor */

function petalShape(l, w) { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(w * 0.7, l * 0.25, w * 0.55, l * 0.8, 0, l); s.bezierCurveTo(-w * 0.55, l * 0.8, -w * 0.7, l * 0.25, 0, 0); return s; }
/** One waxy six-petalled floret on a slender green-white tube, tube along +y. */
function tuberoseGeo() {
  const parts = [], tube = new THREE.CylinderGeometry(0.0125, 0.0045, 0.036, 10, 1, true); tube.translate(0, 0.018, 0);
  const paint = (g, rgb) => g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position.count * 3 }, (_, i) => rgb[i % 3]), 3));
  { const col = []; const p = tube.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - p.getY(i) / 0.036; col.push(1 - k * 0.35, 1 - k * 0.08, 0.92 - k * 0.3); } tube.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  parts.push(tube);
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 3; k++) {
    const g = new THREE.ShapeGeometry(petalShape(0.026 - ring * 0.002, 0.0125), 5), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.026; p.setZ(i, y * y * 0.012 + p.getX(i) ** 2 * 18); }
    g.computeVertexNormals();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.034, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)), new THREE.Vector3(1, 1, 1));
    g.rotateX(-(1.0 + ring * 0.25)); g.rotateY((k / 3) * TAU + ring * (TAU / 6)); g.applyMatrix4(m); paint(g, [1, 0.985, 0.95]); parts.push(g);
  }
  const g = mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))); g.computeVertexNormals(); return g;
}
const tuberoseMat = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xfffaf0, roughness: 0.42, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color(0xfff0d8), sheenRoughness: 0.5, emissive: 0xfff0d0, emissiveIntensity: 0.06 });

function makeGarland(florets, mat, leafGeoM, leafMat) {
  const g = new THREE.Group(), N = 130, per = 5, rows = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), pos = new THREE.Vector3();
  const mesh = new THREE.InstancedMesh(florets, mat, N * per);
  let n = 0;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, sx = Math.sin(a), cy = Math.cos(a);
    const ex = 0.27 * sx * (1 - 0.18 * cy), ey = -0.46 * (1 - cy) - 0.02; // pinched oval hanging from the hook
    const nx = sx, ny = -cy * 0.7; // outward in-plane
    for (let k = 0; k < per; k++) {
      const spread = (k - 2) * 0.5 + rnd(-0.2, 0.2), tilt = rnd(-0.35, 0.35);
      dir.set(nx * Math.cos(spread), ny * Math.cos(spread) + tilt * 0.3, Math.sin(spread)).normalize();
      pos.set(ex, ey, 0).addScaledVector(dir, -0.012);
      q.setFromUnitVectors(up, dir).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd(0, TAU)));
      const sc = rnd(1.0, 1.5); s.set(sc, sc, sc);
      mesh.setMatrixAt(n++, m4.compose(pos, q, s));
    }
  }
  mesh.castShadow = true; g.add(mesh);
  // a plait of thread and green leaves along the string
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 8, 64), new THREE.MeshStandardMaterial({ color: 0x3f6a22, roughness: 0.6 }));
  ring.scale.set(0.96, 1.62, 1); ring.position.y = -0.48; ring.visible = false;
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 4, 5), new THREE.MeshStandardMaterial({ color: 0xc8962e, metalness: 0.9, roughness: 0.35 })); thread.position.y = 2; g.add(thread);
  const lm = new THREE.InstancedMesh(leafGeoM, leafMat, 26);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, sx = Math.sin(a), cy = Math.cos(a); pos.set(0.27 * sx * (1 - 0.18 * cy) * 1.06, -0.46 * (1 - cy) - 0.02, rnd(-0.01, 0.01)); q.setFromEuler(new THREE.Euler(rnd(-0.3, 0.3), rnd(-0.4, 0.4), -a + Math.PI / 2 + rnd(-0.3, 0.3))); lm.setMatrixAt(i, m4.compose(pos, q, s.set(1, 1, 1))); }
  g.add(lm);
  // tassel
  const tas = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xb8821f, metalness: 1, roughness: 0.3 })); tas.position.y = -1.04; tas.rotation.x = Math.PI; g.add(tas);
  return g;
}

function shankhaGeo() {
  // outside, spire to lip, then back along the inside: one lathe profile
  const pts = [[0, 0], [0.004, 0.008], [0.011, 0.022], [0.02, 0.045], [0.031, 0.075], [0.043, 0.108], [0.052, 0.14], [0.056, 0.17], [0.052, 0.198], [0.05, 0.214], [0.06, 0.228], [0.07, 0.236], [0.073, 0.242], [0.066, 0.246], [0.054, 0.234], [0.04, 0.22], [0.033, 0.19], [0.027, 0.15], [0.018, 0.118], [0.006, 0.098], [0, 0.096]];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const prof = curve.getPoints(160).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const g = new THREE.LatheGeometry(prof, 72), p = g.attributes.position, col = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const ang = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z), y = v.y;
    const spire = 1 - sstep(0.05, 0.15, y); // spiral ridges only toward the spire
    const k = 1 + 0.07 * spire * Math.sin(ang * 1 - y * 130) + 0.012 * Math.sin(ang * 1 - y * 60);
    v.x = Math.cos(ang) * r * k; v.z = Math.sin(ang) * r * k;
    v.z += 0.14 * (y / 0.24) ** 2 * 0.24; // the body curves
    v.x *= 1 + 0.18 * Math.max(0, y - 0.15) * 2; // lip flares to one side
    p.setXYZ(i, v.x, v.y, v.z);
    col.push(1, 0.985, 0.95);
  }
  // inner wall is pinker: colour by normal-facing after normals are known
  g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { const f = (i % prof.length) / prof.length; if (f > 0.74) { const a = (f - 0.74) / 0.26; col[i * 3] = 1; col[i * 3 + 1] = 0.985 - a * 0.28; col[i * 3 + 2] = 0.95 - a * 0.42; } }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function toporGroup(ivory, brass) {
  const g = new THREE.Group();
  const tiers = [[0.15, 0.0, 0.07], [0.12, 0.07, 0.07], [0.095, 0.135, 0.065], [0.07, 0.195, 0.06], [0.048, 0.25, 0.055], [0.028, 0.3, 0.05]];
  const prof = [new THREE.Vector2(0, 0)];
  tiers.forEach(([r, y, h]) => { prof.push(new THREE.Vector2(r, y), new THREE.Vector2(r * 1.06, y + h * 0.35), new THREE.Vector2(r * 0.8, y + h)); });
  prof.push(new THREE.Vector2(0.012, 0.36), new THREE.Vector2(0.004, 0.43), new THREE.Vector2(0, 0.46));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), ivory); body.castShadow = body.receiveShadow = true; g.add(body);
  // carved sholapith petals ringed round every tier
  const pg = new THREE.ShapeGeometry(petalShape(1, 0.38), 4); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getY(i) ** 2 * 0.25); } pg.computeVertexNormals();
  const count = tiers.reduce((s, [, , h], i) => s + 14 - i, 0), pm = new THREE.InstancedMesh(pg, ivory, count), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
  let n = 0;
  tiers.forEach(([r, y, h], ti) => { const cnt = 14 - ti; for (let i = 0; i < cnt; i++) { const a = (i / cnt) * TAU + ti * 0.2; q.setFromEuler(new THREE.Euler(-0.95, -a + Math.PI / 2, 0, 'YXZ')); pos.set(Math.cos(a) * r * 1.02, y + h * 0.28, Math.sin(a) * r * 1.02); const sc = r * 0.62 + 0.02; pm.setMatrixAt(n++, m4.compose(pos, q, s.set(sc, sc * 1.4, sc))); } });
  pm.castShadow = true; g.add(pm);
  for (const [y, r] of [[0.034, 0.152], [0.2, 0.072]]) { const b = new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 8, 48), brass); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), brass); knob.position.y = 0.466; g.add(knob);
  return g;
}

function sholaTexture() {
  const [c, g] = canvas2d(256); g.fillStyle = '#e9dfc9'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,100,70' : '255,250,235'},${rnd(0.04, 0.18)})`; g.beginPath(); g.arc(rnd(0, 256), rnd(0, 256), rnd(0.5, 2.4), 0, TAU); g.fill(); }
  const t = srgb(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/* ================================================================ world */

const KEYS = [ // scroll progress -> camera position and look target
  [0.0, [0, 1.62, 7.4], [0, 1.95, -4]],
  [0.15, [0.5, 1.4, 5.6], [0, 1.4, -2.5]],
  [0.25, [0.2, 6.2, 3.8], [0, 0, 0.5]],
  [0.58, [0, 6.6, 2.2], [0, 0, 1.55]],
  [0.67, [0, 1.5, 3.4], [0, 1.5, 0.6]],
  [0.82, [0.15, 1.45, 3.0], [0, 1.5, 0.6]],
  [0.9, [0.5, 0.95, 0.0], [0, 0.2, -2.7]],
  [1.0, [0.3, 0.72, -0.85], [0.05, 0.05, -2.7]],
];

export async function world(canvas, { onChime, onBlow, onProgress } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
  const [env, sky, red, ochre, velvet, lanternGltf, plantGltf, potGltf] = await Promise.all([
    envFrom(r, L, 'qwantani_night_puresky_1k.hdr'),
    L.tex.loadAsync(`${A}hdri/night_sky_4k.jpg`),
    pbr(L, 'red_plaster_weathered', 6, { roughness: 0.92 }),
    pbr(L, 'yellow_plaster', 3),
    pbr(L, 'velour_velvet', 3, { color: 0xc01a24 }),
    L.gltf.loadAsync(`${A}models/diya/model.gltf`),
    L.gltf.loadAsync(`${A}models/calathea_orbifolia_01/model.gltf`),
    L.gltf.loadAsync(`${A}models/brass_pot_02/model.gltf`),
  ]);
  sky.mapping = THREE.EquirectangularReflectionMapping; sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky; scene.backgroundIntensity = 0.85; scene.backgroundRotation.set(0, -0.5, 0);
  scene.environment = env; scene.environmentIntensity = 0.18; scene.environmentRotation.set(0, -0.5, 0);
  scene.fog = new THREE.FogExp2(0x0d0710, 0.026); r.toneMappingExposure = 0.8;

  const brass = new THREE.MeshStandardMaterial({ color: 0xcfa04e, metalness: 1, roughness: 0.28 });
  const white = desat(ochre.clone(), 0.12); white.color.set(0xf4ecdc);
  const wall = ochre.clone(); wall.color.set(0xc79245); red.color.set(0x9c6a5c);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v3 = new THREE.Vector3(), e3 = new THREE.Euler();
  const sh = (o, c = true, rc = true) => { o.castShadow = c; o.receiveShadow = rc; return o; };

  /* --- courtyard floor and walls --- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 17), red); floor.rotation.x = -Math.PI / 2; floor.position.z = -0.6; floor.receiveShadow = true; scene.add(floor);
  const HALL_Z = -4.0;
  // north: the thakur-dalan, a raised colonnaded hall with a pediment
  const plinth = sh(new THREE.Mesh(new RoundedBoxGeometry(14, 0.45, 4.2, 2, 0.02), white)); plinth.position.set(0, 0.225, -5.3); scene.add(plinth);
  const step = sh(new THREE.Mesh(new RoundedBoxGeometry(11.4, 0.22, 0.5, 2, 0.02), white)); step.position.set(0, 0.11, -3.05); scene.add(step);
  const back = sh(new THREE.Mesh(new THREE.BoxGeometry(14, 7.8, 0.5), wall), false, true); back.position.set(0, 3.9, -7.55); scene.add(back);
  const colProf = [[0.3, 0], [0.3, 0.1], [0.24, 0.16], [0.215, 0.24], [0.2, 0.9], [0.195, 2.0], [0.19, 3.1], [0.205, 3.32], [0.24, 3.4], [0.3, 3.5], [0.34, 3.56], [0.36, 3.66]].map(([x, y]) => new THREE.Vector2(x, y));
  const colGeo = new THREE.LatheGeometry(colProf, 40);
  const colXs = [-4.8, -2.4, 0, 2.4, 4.8];
  colXs.forEach((x) => { const c = sh(new THREE.Mesh(colGeo, white)); c.position.set(x, 0.45, HALL_Z); scene.add(c); });
  const ent = sh(new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.5, 0.8), white)); ent.position.set(0, 0.45 + 3.66 + 0.25, HALL_Z); scene.add(ent);
  const cornice = sh(new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.16, 1.1), white)); cornice.position.set(0, 4.68 + 0.08, HALL_Z + 0.05); scene.add(cornice);
  { const s = new THREE.Shape(); s.moveTo(-3.2, 0); s.lineTo(3.2, 0); s.lineTo(0, 1.25); s.lineTo(-3.2, 0); const pg = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false }), white); pg.position.set(0, 4.84, HALL_Z - 0.2); sh(pg); scene.add(pg);
    const ti = new THREE.Mesh(new THREE.ShapeGeometry((() => { const t = new THREE.Shape(); t.moveTo(-2.6, 0.12); t.lineTo(2.6, 0.12); t.lineTo(0, 1.05); t.lineTo(-2.6, 0.12); return t; })()), new THREE.MeshStandardMaterial({ color: 0x5a1210, roughness: 0.85 })); ti.position.set(0, 4.84, HALL_Z + 0.32); scene.add(ti); }
  // back wall: three arched doorways into the dark hall, lit from inside
  const archShape = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.absarc(0, h, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; };
  const doorGlow = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float k; varying vec3 vP; void main(){ float h = clamp(vP.y / 3.4, 0., 1.); float s = 1. - smoothstep(.62, 1., abs(vP.x) / .95 * (1. - h * .3)); vec3 c = mix(vec3(.95, .38, .1), vec3(.05, .02, .012), pow(h, .7)) * (.35 + .65 * s) * k; gl_FragColor = vec4(c, 1.); }' });
  [-3.4, 0, 3.4].forEach((x) => {
    const d = new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.9, 2.5), 24), doorGlow); d.position.set(x, 0.45, -7.28); scene.add(d);
    const fr = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = archShape(2.3, 2.65); s.holes.push((() => { const p = new THREE.Path(); p.moveTo(-0.95, 0); p.lineTo(-0.95, 2.5); p.absarc(0, 2.5, 0.95, Math.PI, 0, true); p.lineTo(0.95, 0); p.lineTo(-0.95, 0); return p; })()); return s; })(), 24), white); fr.position.set(x, 0.45, -7.27); scene.add(fr);
  });
  // side walls and the entrance wall, with shuttered windows
  const sideMat = wall;
  for (const sx of [-1, 1]) {
    const w = sh(new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.4, 17), sideMat)); w.position.set(sx * 7.2, 3.7, -0.6); scene.add(w);
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 17.2), white); c.position.set(sx * 7.05, 7.5, -0.6); sh(c); scene.add(c);
    for (let i = 0; i < 4; i++) for (const lvl of [0, 1]) {
      const z = -3 + i * 3.4, y = lvl ? 5.2 : 2.3, lit = (i + lvl + (sx > 0 ? 1 : 0)) % 3 === 0;
      const shutter = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.0), lit ? new THREE.MeshStandardMaterial({ color: 0x20100a, emissive: 0xff9a40, emissiveIntensity: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0x241309, roughness: 0.7, metalness: 0.1 }));
      shutter.position.set(sx * 6.88, y, z); shutter.rotation.y = -sx * Math.PI / 2; scene.add(shutter);
      const frm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 1.35), white); frm.position.set(sx * 6.92, y, z); scene.add(frm);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 1.6), white); lintel.position.set(sx * 6.88, y + 1.25, z); scene.add(lintel);
    }
  }
  const frontWall = sh(new THREE.Mesh(new THREE.BoxGeometry(14.4, 7.4, 0.6), sideMat)); frontWall.position.set(0, 3.7, 8.0); scene.add(frontWall);

  // brass lamp stand, plantains in clay pots flanking the hall steps (Poly Haven calathea scan)
  const potTex = red;
  const plants = [[-6.0, -2.6, 2.4], [6.0, -2.6, 2.6], [-6.2, 4.2, 2.8], [6.2, 4.0, 2.5], [-2.9, -2.7, 1.7], [2.9, -2.7, 1.9]];
  plants.forEach(([x, z, s], i) => {
    const pot = sh(new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.12, 0], [0.19, 0.22], [0.215, 0.36], [0.23, 0.38], [0.2, 0.37]].map(([a, b]) => new THREE.Vector2(a, b)), 28), potTex)); pot.scale.setScalar(s * 0.6); pot.position.set(x, 0, z); scene.add(pot);
    const p = plantGltf.scene.clone(true); p.scale.setScalar(s * 1.1); p.position.set(x, 0.3 * s * 0.6, z); p.rotation.y = i * 1.3;
    p.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); o.material.color.multiplyScalar(0.9); } }); scene.add(p);
  });

  /* --- lights --- */
  const hemi = new THREE.HemisphereLight(0x4a4a78, 0x2a1408, 0.16); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9fb0e0, 0.8); moon.position.set(-5, 14, 8); moon.target.position.set(0, 0, -1); scene.add(moon, moon.target);
  moon.castShadow = true; moon.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3;
  const hallLight = new THREE.PointLight(0xff9440, 12, 12, 1.6); hallLight.position.set(0, 2.2, -6.2); scene.add(hallLight);
  const topSpot = new THREE.SpotLight(0xffe2b8, 40, 22, 0.55, 0.9, 1.5); topSpot.position.set(0, 9, 2); topSpot.target.position.set(0, 0, 0.5); scene.add(topSpot, topSpot.target);
  const tableLight = new THREE.PointLight(0xffb060, 0, 5, 1.8); tableLight.position.set(0, 1.4, -1.9); scene.add(tableLight);

  /* --- hanging brass lanterns (Poly Haven model); tap to ring and flare --- */
  const lmodel = lanternGltf.scene, lbox = new THREE.Box3().setFromObject(lmodel), lsize = lbox.getSize(new THREE.Vector3()), lscale = 1.0 / lsize.y;
  const LS = [[-3.6, 4.05, HALL_Z + 0.9], [-1.2, 4.05, HALL_Z + 0.9], [1.2, 4.05, HALL_Z + 0.9], [3.6, 4.05, HALL_Z + 0.9], [-2.9, 5.0, 1.6], [2.9, 5.2, 0.8], [0, 5.8, -1.0]];
  const lanterns = LS.map(([x, y, z], i) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    const l = lmodel.clone(true); l.scale.setScalar(lscale); l.position.set(-lbox.getCenter(v3).x * lscale, -lbox.max.y * lscale, -lbox.getCenter(v3).z * lscale);
    l.traverse((o) => {
      if (!o.isMesh) return; o.castShadow = false; const n = o.material.name || '';
      if (n.endsWith('_flame')) { o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.9) }); o.userData.flame = true; }
      else if (n.endsWith('_glass')) o.material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.18, metalness: 0, depthWrite: false });
      else o.material = o.material.clone();
    });
    pivot.add(l);
    const light = new THREE.PointLight(0xffa050, 2.2, 6, 2); light.position.y = -lsize.y * lscale * 0.78; pivot.add(light);
    if (MOBILE && i > 3) light.intensity = 0;
    scene.add(pivot);
    pivot.userData = { light, l, phase: rnd(0, TAU), kick: 0, kickV: 0, boost: 0, spin: 0, idx: i, base: light.intensity, h: lsize.y * lscale };
    return pivot;
  });

  /* --- floor pradips (brass lamps) ring the alpona --- */
  const bowlProf = [[0, 0], [0.032, 0], [0.04, 0.012], [0.062, 0.034], [0.07, 0.05], [0.066, 0.054], [0.055, 0.042], [0.03, 0.026], [0, 0.022]].map(([a, b]) => new THREE.Vector2(a, b));
  const bowlGeo = new THREE.LatheGeometry(bowlProf, 32), bowlMat = new THREE.MeshStandardMaterial({ color: 0xd2a24c, metalness: 1, roughness: 0.26 });
  const flames = [];
  function pradip(x, y, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.012, 32), bowlMat); base.position.y = 0.006;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.05, 12), bowlMat); stem.position.y = 0.037;
    const bowl = new THREE.Mesh(bowlGeo, bowlMat); bowl.position.y = 0.06;
    const oil = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), new THREE.MeshPhysicalMaterial({ color: 0x4a2e08, roughness: 0.05, clearcoat: 1 })); oil.rotation.x = -Math.PI / 2; oil.position.y = 0.101;
    const f = flameCross(0.04, 0.1); f.position.set(0.055, 0.106, 0); g.add(base, stem, bowl, oil, f);
    g.traverse((o) => { if (o.isMesh && o !== oil) o.castShadow = false; }); flames.push(f); scene.add(g); return g;
  }
  const RING = MOBILE ? 12 : 18;
  for (let i = 0; i < RING; i++) { const a = (i / RING) * TAU + 0.1, x = Math.cos(a) * 2.85, z = 0.5 + Math.sin(a) * 2.85; if (Math.abs(x) < 1.4 && z < -1.8) continue; pradip(x, 0, z, 1.5); }
  const ringLights = [0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU + 0.8, l = new THREE.PointLight(0xff9a40, 4, 7, 1.8); l.position.set(Math.cos(a) * 2.6, 0.5, 0.5 + Math.sin(a) * 2.6); scene.add(l); return l; });

  /* --- the alpona itself: white rice paste on the red-oxide floor, revealed by a shader as the guest scrolls --- */
  const alpTex = alponaCanvas(MOBILE ? 1536 : 2048);
  const alpMat = new THREE.MeshStandardMaterial({ color: 0xd6cdbd, map: alpTex, bumpMap: alpTex, bumpScale: 2.2, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const alpU = { uProg: { value: 0 } };
  alpMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, alpU);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uProg;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 q = vMapUv - .5; float rr = length(q) * 2., an = atan(q.y, q.x) / 6.2832 + .5;
        float ord = rr * .8 + an * .2 + sin(an * 40. + rr * 22.) * .008;
        diffuseColor.a *= 1. - smoothstep(uProg - .035, uProg, ord);
        diffuseColor.rgb *= 1. + .2 * (smoothstep(uProg - .09, uProg - .02, ord) - smoothstep(uProg - .02, uProg, ord)); }`);
  };
  const alpona = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), alpMat); alpona.rotation.x = -Math.PI / 2; alpona.position.set(0, 0.006, 0.5); alpona.receiveShadow = true; alpona.renderOrder = 2; scene.add(alpona);

  /* --- Mala Badal: two tuberose garlands that glide past each other --- */
  const florets = tuberoseGeo(), fmat = tuberoseMat();
  const lg = new THREE.ShapeGeometry(petalShape(0.1, 0.03), 4);
  const lmat = new THREE.MeshStandardMaterial({ color: 0x2d6a22, roughness: 0.45, side: THREE.DoubleSide });
  const garlands = [0, 1].map(() => { const g = makeGarland(florets, fmat, lg, lmat); g.visible = false; scene.add(g); return g; });

  /* --- the velvet asan with topor, shankha, brass pot and lamps --- */
  const TZ = -2.7, asan = new THREE.Group(); asan.position.set(0, 0, TZ); scene.add(asan);
  { const top = sh(new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.14, 0.85, 3, 0.04), velvet)); top.position.y = 0.07; asan.add(top);
    for (const z of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.012, 0.014), brass); b.position.set(0, 0.145, z * 0.78); asan.add(b); }
    for (const x of [-0.7, 0.7]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.85), brass); b.position.set(x, 0.145, 0); asan.add(b); } }
  const shola = sholaTexture(), sholaMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.95, bumpMap: shola, bumpScale: 2.4 });
  const topor = toporGroup(sholaMat, brass); topor.position.set(-0.4, 0.14, -0.02); topor.scale.setScalar(0.85); asan.add(topor);
  const pot = potGltf.scene.clone(true); pot.scale.setScalar(1.05); pot.position.set(0.0, 0.14, -0.2); pot.traverse((o) => o.isMesh && sh(o)); asan.add(pot);
  const shMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color(0xffe0d0), side: THREE.DoubleSide, emissive: new THREE.Color(0xffc070), emissiveIntensity: 0 });
  const shankha = new THREE.Group(); shankha.position.set(0.38, 0.22, 0.12); shankha.rotation.y = 0.55; asan.add(shankha);
  const shankhaMesh = sh(new THREE.Mesh(shankhaGeo(), shMat)); shankhaMesh.scale.setScalar(1.7); shankhaMesh.rotation.set(Math.PI / 2, 0.9, 0); shankhaMesh.position.set(0, -0.02, -0.14); shankha.add(shankhaMesh);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, 0.02, 0); shankha.add(hit); shankha.userData.hit = hit;
  // red alta ring marks on the pot, and a mango-leaf sprig
  const mango = new THREE.InstancedMesh(new THREE.ShapeGeometry(petalShape(0.2, 0.045), 5), new THREE.MeshStandardMaterial({ color: 0x2f6b22, roughness: 0.4, side: THREE.DoubleSide }), 12);
  for (let i = 0; i < 12; i++) { q.setFromEuler(e3.set(-0.6 - rnd(0, 0.5), (i / 12) * TAU, 0, 'YXZ')); mango.setMatrixAt(i, m4.compose(v3.set(0.0, 0.3, -0.2), q, one)); }
  asan.add(mango);
  const flower = new THREE.InstancedMesh(florets, fmat, 46);
  for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), rr = rnd(0.12, 0.7); q.setFromEuler(e3.set(rnd(1.2, 1.9), rnd(0, TAU), rnd(0, TAU))); flower.setMatrixAt(i, m4.compose(v3.set(Math.cos(a) * rr * 0.95, 0.152, Math.sin(a) * rr * 0.5), q, one)); }
  flower.castShadow = true; asan.add(flower);
  const tp = [pradip(-0.62, 0.145, 0.1, 1.2), pradip(0.62, 0.145, -0.2, 1.2)]; tp.forEach((p) => { scene.remove(p); asan.add(p); });
  // soft shock ring on the floor when the conch sounds
  const shock = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERT, uniforms: { t: { value: 9 } },
    fragmentShader: 'uniform float t; varying vec2 vUv; void main(){ float d = distance(vUv, vec2(.5)) * 2.; float rr = t * .55; float a = smoothstep(.07, 0., abs(d - rr)) * smoothstep(1., .2, t) + smoothstep(.04, 0., abs(d - rr * .78)) * .5 * smoothstep(1.2, .3, t); gl_FragColor = vec4(vec3(1., .72, .32) * a * 1.4, a); }',
  }));
  shock.rotation.x = -Math.PI / 2; shock.position.set(0, 0.012, TZ); shock.renderOrder = 5; scene.add(shock);

  /* --- petals thrown by the guest (tuberose white, a few marigold) --- */
  const PN = MOBILE ? 260 : 520;
  const pgeo = new THREE.ShapeGeometry(petalShape(0.05, 0.022), 4); { const a = pgeo.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getX(i) ** 2 * 14 + a.getY(i) * 0.1); } pgeo.computeVertexNormals(); pgeo.translate(0, -0.025, 0);
  const petals = new THREE.InstancedMesh(pgeo, new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0xfff2dc) }), PN);
  const pst = Array.from({ length: PN }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }));
  pst.forEach((_, i) => petals.setColorAt(i, new THREE.Color(i % 9 === 0 ? 0xf2a418 : i % 5 === 0 ? 0xfff0d0 : 0xffffff)));
  petals.frustumCulled = false; petals.castShadow = true; scene.add(petals);
  let pnext = 0;
  function throwPetals(at, n = 40, spread = 0.5) {
    for (let k = 0; k < n; k++) { const s = pst[pnext]; pnext = (pnext + 1) % PN; s.p.copy(at).add(v3.set(rnd(-0.5, 0.5) * spread, rnd(0, 0.25) * spread, rnd(-0.5, 0.5) * spread)); s.v.set(rnd(-0.35, 0.35), rnd(0, 0.5), rnd(-0.35, 0.35)); s.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); s.w.set(rnd(-2.5, 2.5), rnd(-2.5, 2.5), rnd(-2.5, 2.5)); s.life = 1; }
  }

  // dust motes and rising embers
  const EN = MOBILE ? 80 : 180, ep = new Float32Array(EN * 3);
  for (let i = 0; i < EN; i++) ep.set([rnd(-6, 6), rnd(0, 6), rnd(-6, 6)], i * 3);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  scene.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffc080, size: 0.03, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })));

  const post = composer(r, scene, cam, { ao: !MOBILE, bloom: [0.4, 0.5, 0.92], dof: { focus: 9, aperture: 0.00035, maxblur: 0.006 }, grade: { tint: new THREE.Color(1.03, 0.98, 0.93), lift: new THREE.Color(0.02, 0.008, 0.025), vig: 1.0 } });

  /* --- pointer: tap a lantern, the shankha, or anywhere else for petals --- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3(), drop = new THREE.Vector3();
  const pointer = { x: 0, y: 0 };
  let tilt = null, p = 0, active = true, raf = 0, t0 = performance.now(), last = t0, blowT = 9, lastThrow = 0;
  const ndcOf = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam); };
  canvas.addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) - 0.5; pointer.y = (e.clientY / innerHeight) - 0.5; if ((e.buttons || e.pointerType === 'touch') && p > 0.2 && performance.now() - lastThrow > 70) { lastThrow = performance.now(); dropAt(e, 6); } });
  function dropAt(e, n) { ndcOf(e); const dist = p > 0.9 ? 1.6 : p > 0.6 ? 2.2 : p > 0.2 ? 4.5 : 3.5; drop.copy(ray.ray.origin).addScaledVector(ray.ray.direction, dist); drop.y = Math.max(drop.y, 1.0); throwPetals(drop, n, 0.5); }
  canvas.addEventListener('click', (e) => {
    ndcOf(e);
    if (p > 0.84 && ray.intersectObject(shankha.userData.hit, false).length) { onBlow?.(); return; }
    let best = null, bd = 0.7;
    lanterns.forEach((l) => { l.userData.l.getWorldPosition(tmp); tmp.y += 0.45; const d = ray.ray.distanceToPoint(tmp); if (d < bd) { bd = d; best = l; } });
    if (best) { const u = best.userData; u.boost = 1; u.kickV += Math.random() < 0.5 ? -1 : 1; u.spin += 2; onChime?.(u.idx); } else if (p > 0.2) { dropAt(e, 40); onChime?.(-1); }
  });

  function camFor(pp, out) {
    let i = 0; while (i < KEYS.length - 2 && pp > KEYS[i + 1][0]) i++;
    const [a0, p0, l0] = KEYS[i], [a1, p1, l1] = KEYS[i + 1], t = sstep(a0, a1, pp);
    out.pos.set(p0[0], p0[1], p0[2]).lerp(v3.set(...p1), t); out.look.set(l0[0], l0[1], l0[2]).lerp(v3.set(...l1), t);
  }
  const cp = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) return;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now, portrait = aspect < 0.8;
    cam.fov = portrait ? 66 : 48; cam.updateProjectionMatrix();
    camFor(p, cp);
    if (!portrait) { const xo = -2.1 * sstep(0.2, 0.28, p) * (1 - sstep(0.55, 0.63, p)); cp.pos.x += xo; cp.look.x += xo; cp.look.z -= 0.9 * sstep(0.2, 0.28, p) * (1 - sstep(0.55, 0.63, p)); }
    if (portrait) { const k = p > 0.86 ? 1.5 : p > 0.6 ? 1.35 : p < 0.1 ? 1 : 1.22; cp.pos.sub(cp.look).multiplyScalar(k).add(cp.look); cp.pos.y = Math.min(cp.pos.y, 6.6); cp.pos.z = Math.min(cp.pos.z, 7.4); }
    const px = tilt ? tilt.x : pointer.x, py = tilt ? tilt.y : pointer.y;
    cam.position.copy(cp.pos); cam.position.x += px * 0.5; cam.position.y += -py * 0.25;
    cam.lookAt(cp.look);
    if (post.bok) post.bok.uniforms.focus.value = cam.position.distanceTo(cp.look) * (p > 0.84 ? 0.98 : 1.02);
    post.grade.uniforms.t.value = t;

    // alpona: draws itself between p .25 and .6
    alpU.uProg.value = sstep(0.24, 0.58, p) * 1.1 - 0.02;
    topSpot.intensity = 18 * (1 - 0.75 * sstep(0.82, 0.9, p)) + 40 * sstep(0.2, 0.3, p) * (1 - sstep(0.6, 0.66, p));
    // garlands descend at .6 and exchange between .66 and .8
    const gs = sstep(0.68, 0.82, p), gin = sstep(0.64, 0.7, p), gout = sstep(0.86, 0.9, p);
    garlands.forEach((g, i) => {
      const dir = i ? -1 : 1, show = gin * (1 - gout);
      g.visible = show > 0.01;
      const bx = -dir * (portrait ? 0.62 : 1.1), sw = Math.sin(t * 1.3 + i * 2) * 0.05 * (1 - gs * 0.6);
      g.position.set(bx + dir * (portrait ? 1.24 : 2.2) * gs, 1.95 + (1 - show) * 4 - Math.sin(gs * Math.PI) * 0.08, 0.6 + dir * Math.sin(gs * Math.PI) * 0.55);
      g.rotation.set(0, dir * Math.sin(gs * Math.PI) * 0.7 + Math.sin(t * 0.7 + i) * 0.08, sw + dir * Math.sin(gs * Math.PI) * 0.18);
      g.scale.setScalar(1.55);
    });
    if (gs > 0.45 && gs < 0.5 && Math.random() < 0.5) throwPetals(v3.set(0, 1.9, 0.9), 8, 1.4);

    // shankha: glow and shimmer after a blow
    blowT += dt;
    const bk = blowT < 3.6 ? Math.sin(Math.min(1, blowT / 3.6) * Math.PI) : 0;
    shMat.emissiveIntensity = bk * 0.5;
    shankhaMesh.rotation.z = Math.sin(t * 38) * 0.01 * bk; shankha.position.y = 0.2 + Math.sin(t * 50) * 0.0015 * bk;
    shock.material.uniforms.t.value = blowT; shock.visible = blowT < 2.6;
    tableLight.intensity = (p > 0.84 ? 6.5 : 0) * (1 + bk * 0.5);
    hallLight.intensity = 12 + bk * 8;

    // lights and lamps
    flames.forEach((f, i) => f.userData.mats.forEach((m, k) => (m.uniforms.t.value = t + i * 0.7 + k)));
    ringLights.forEach((l, i) => (l.intensity = (4 + bk * 3) * (0.9 + Math.sin(t * 12 + i * 2) * 0.06 + Math.sin(t * 27 + i) * 0.03)));
    lanterns.forEach((pv) => {
      const u = pv.userData; const vis = pv.userData.idx < 4 || p < 0.2 || p > 0.64; pv.visible = vis; if (!vis) { u.light.intensity = 0; return; }
      u.kickV += -u.kick * 0.02 - u.kickV * 0.015; u.kick += u.kickV * 0.05;
      pv.rotation.z = Math.sin(t * 0.8 + u.phase) * 0.03 + u.kick * 0.07; pv.rotation.x = Math.cos(t * 0.7 + u.phase) * 0.02;
      u.spin *= 0.97; u.l.rotation.y += 0.002 + u.spin * 0.02; u.boost = Math.max(u.boost * 0.985, bk * 0.7);
      if (u.base) u.light.intensity = (u.base + u.boost * 9) * (1 + Math.sin(t * 11 + u.phase) * 0.05 + Math.sin(t * 23 + u.phase * 2) * 0.03);
    });
    doorGlow.uniforms.k.value = 0.9 + Math.sin(t * 3) * 0.05 + bk * 0.9;

    const e = eg.attributes.position.array;
    for (let i = 0; i < EN; i++) { e[i * 3 + 1] += 0.004 + (i % 5) * 0.0008; e[i * 3] += Math.sin(t + i) * 0.002; if (e[i * 3 + 1] > 6.5) e[i * 3 + 1] = 0; }
    eg.attributes.position.needsUpdate = true;

    pst.forEach((st, i) => {
      if (st.life <= 0) { m4.makeScale(0, 0, 0); petals.setMatrixAt(i, m4); return; }
      if (st.p.y > 0.02) { st.v.y -= 0.9 * dt; st.v.multiplyScalar(0.985); st.v.x += Math.sin(t * 3 + i) * 0.015; st.v.z += Math.cos(t * 2.4 + i) * 0.015; st.p.addScaledVector(st.v, dt); st.r.x += st.w.x * dt; st.r.y += st.w.y * dt; st.r.z += st.w.z * dt; }
      else { st.p.y = 0.02; st.r.x = -Math.PI / 2; st.life -= dt * 0.05; }
      petals.setMatrixAt(i, m4.compose(st.p, q.setFromEuler(st.r), v3.setScalar(Math.min(1, st.life * 4))));
    });
    petals.instanceMatrix.needsUpdate = true;
    post.c.render();
  }
  let portrait = false;
  raf = requestAnimationFrame(frame);

  return {
    setProgress(v) { p = v; },
    setActive(v) { active = v; if (v) last = performance.now(); },
    setTilt(v) { tilt = v; },
    blow() { blowT = 0; throwPetals(new THREE.Vector3(0.5, 1.6, TZ + 0.2), 120, 1.6); lanterns.forEach((l) => { l.userData.kickV += 1.2; }); },
    shower() { throwPetals(new THREE.Vector3(0, 4, 0.5), 160, 4); },
    dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); },
  };
}
