// chapel: photoreal three.js scenes built from CC0 Poly Haven scans (see CREDITS.md).
// facade(): whitewashed Goan hillside chapel at golden hour, bell tower, doors that open onto a stained-glass nave.
// nave():   scroll-driven walk down the aisle, sun through the windows, rose-window light shafts, candles to light.
// garden(): seaside reception at sunset that slides into dusk, string lights, rose petals to throw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE, DPR, TAU, VERT, loaders, pbr as pbrAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const HALF = Math.PI / 2, Y = new THREE.Vector3(0, 1, 0);
const rnd = (a, b) => a + Math.random() * (b - a);
const tmp = new THREE.Vector3();

/* ================================================================ helpers */

/** Box with UVs in metres (s = texture repeats per metre) so scans keep their scale on any size. */
function box(w, h, d, s = 0.5) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] * s, uv.getY(k) * dims[f][1] * s); }
  return g;
}
function plane(w, d, s = 0.5) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-HALF);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * s, uv.getY(i) * d * s);
  return g;
}
function scaleUV(g, k) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); return g; }
function put(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}
/** Round-headed arch outline: half width w, from y0 to springing ys. */
function archPath(cx, w, y0, ys) {
  const p = new THREE.Path(); p.moveTo(cx - w, y0); p.lineTo(cx + w, y0); p.lineTo(cx + w, ys); p.absarc(cx, ys, w, 0, Math.PI, false); p.lineTo(cx - w, y0); return p;
}
/** A louvred wooden shutter filling an arched opening. */
function archPanel(cx, w, y0, ys, z, mat) {
  const sh = new THREE.Shape(archPath(cx, w, y0, ys).getPoints(24)), g = new THREE.Group();
  g.add(put(scaleUV(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), 0.5), mat, 0, 0, z));
  for (let y = y0 + 0.08; y < ys + w * 0.8; y += 0.15) { const hw = y <= ys ? w : Math.sqrt(Math.max(0, w * w - (y - ys) ** 2)); if (hw > 0.1) g.add(put(box(2 * hw - 0.04, 0.035, 0.05, 0.5), mat, cx, y, z + 0.07)); }
  return g;
}
/** Make a material read the environment at its own strength (scene.environmentIntensity is global). */
function dim(m, env, rot, k) { m.envMap = env; m.envMapIntensity = k; m.envMapRotation.copy(rot); return m; }

/** Poly Haven HDRI: PMREM environment, a tonemapped backdrop, and the sun's direction found from the brightest texel. */
async function sky(r, L, name, backdrop = true) {
  const hdr = await L.hdr.loadAsync(`${A}hdri/${name}_1k.hdr`);
  const { data, width: w, height: h } = hdr.image, half = data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : (v) => v;
  let best = 0, bi = 0;
  for (let i = 0; i < w * h; i++) { const v = half(data[i * 4]) + half(data[i * 4 + 1]) + half(data[i * 4 + 2]); if (v > best) { best = v; bi = i; } }
  const az = (((bi % w) + 0.5) / w - 0.5) * TAU, el = HALF - (((bi / w) | 0) + 0.5) / h * Math.PI;
  const pm = new THREE.PMREMGenerator(r), env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
  let bg = null;
  if (backdrop) { bg = await L.tex.loadAsync(`${A}hdri/${name}_bg.jpg`); bg.mapping = THREE.EquirectangularReflectionMapping; bg.colorSpace = THREE.SRGBColorSpace; }
  return { env, bg, az, el };
}
/** Turn the sky so its sun sits at world azimuth `to`; returns the unit vector towards the sun. */
function setSky(scene, s, to, envI) {
  const rot = s.az - to;
  scene.environment = s.env; scene.environmentIntensity = envI; scene.environmentRotation.set(0, rot, 0);
  if (s.bg) { scene.background = s.bg; scene.backgroundRotation.set(0, rot, 0); }
  return new THREE.Vector3(Math.cos(to) * Math.cos(s.el), Math.sin(s.el), Math.sin(to) * Math.cos(s.el));
}
function sunLight(color, intensity, dir, around, ext, size) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.copy(around).addScaledVector(dir, 60); l.target.position.copy(around);
  l.castShadow = true; l.shadow.mapSize.setScalar(size); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.03;
  Object.assign(l.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 140 }); l.shadow.camera.updateProjectionMatrix();
  return l;
}
/** Passes that re-render the scene with an override material must not see additive effects. */
function hideDuring(pass, list) {
  if (!pass) return; const run = pass.render.bind(pass);
  pass.render = (...a) => { list.forEach((o) => (o.visible = false)); run(...a); list.forEach((o) => (o.visible = true)); };
}
/** Light shafts (GPU Gems 3): occlusion buffer = everything black, only `src` lit, then radial blur from its screen position. */
function shaftRig(r, scene, cam, post, src, srcPos, hide) {
  const occ = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), black = new THREE.MeshBasicMaterial({ color: 0 }), v = new THREE.Vector3();
  post.shaft.uniforms.tOcc.value = occ.texture;
  return {
    size: (w, h) => occ.setSize(Math.ceil(w * DPR / 2), Math.ceil(h * DPR / 2)),
    run(strength) {
      v.copy(srcPos).project(cam); post.shaft.uniforms.light.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); post.shaft.uniforms.strength.value = strength;
      const bg = scene.background, fog = scene.fog;
      scene.background = null; scene.fog = null; scene.overrideMaterial = black; hide.forEach((o) => (o.visible = false));
      r.setRenderTarget(occ); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam);
      scene.overrideMaterial = null; hide.forEach((o) => (o.visible = true)); scene.background = bg; scene.fog = fog;
      r.autoClear = false; r.render(src, cam); r.autoClear = true; r.setRenderTarget(null);
    },
    dispose: () => occ.dispose(),
  };
}

/* ---------------- stained glass: a rose window painted procedurally ---------------- */

function roseTexture(S = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), R = S / 2, U = R * 0.97;
  const P = { blue: [24, 58, 150], ruby: [172, 20, 44], amber: [238, 168, 36], green: [28, 124, 78], violet: [96, 44, 138], ivory: [248, 232, 182], sky: [64, 128, 204], rose: [216, 74, 112] };
  const rgb = (col, k = 1) => `rgb(${col.map((v) => Math.min(255, v * k) | 0)})`;
  g.fillStyle = '#0f0c0b'; g.fillRect(0, 0, S, S); g.translate(R, R); g.lineJoin = 'round';
  const pane = (draw, col, cx = 0, cy = 0, rad = U * 0.2) => {
    g.beginPath(); draw();
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad); gr.addColorStop(0, rgb(col, 1.3)); gr.addColorStop(1, rgb(col, 0.7));
    g.fillStyle = gr; g.fill(); g.lineWidth = S / 130; g.strokeStyle = '#110d0b'; g.stroke();
  };
  const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  // ground glass
  pane(() => g.arc(0, 0, U, 0, TAU), P.blue, 0, 0, U);
  // outer ring of 24 cells
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * TAU, a1 = ((i + 1) / 24) * TAU, [mx, my] = polar((a0 + a1) / 2, U * 0.89);
    pane(() => { g.arc(0, 0, U * 0.98, a0, a1); g.arc(0, 0, U * 0.8, a1, a0, true); g.closePath(); }, [P.ruby, P.amber, P.blue, P.amber][i % 4], mx, my, U * 0.12);
  }
  // twelve petals, each with a lancet in a second colour
  for (let i = 0; i < 12; i++) {
    g.save(); g.rotate((i / 12) * TAU);
    const r0 = U * 0.37, r1 = U * 0.77, mid = (r0 + r1) / 2, wd = U * 0.27;
    pane(() => { g.moveTo(r0, 0); g.quadraticCurveTo(mid, -wd, r1, 0); g.quadraticCurveTo(mid, wd, r0, 0); }, i % 2 ? P.amber : P.ruby, mid, 0, U * 0.3);
    const a0 = U * 0.45, a1 = U * 0.7, am = (a0 + a1) / 2, aw = U * 0.1;
    pane(() => { g.moveTo(a0, 0); g.quadraticCurveTo(am, -aw, a1, 0); g.quadraticCurveTo(am, aw, a0, 0); }, i % 2 ? P.violet : P.green, am, 0, U * 0.15);
    // trefoil in the gap between petals
    g.rotate(TAU / 24); pane(() => g.arc(U * 0.62, 0, U * 0.055, 0, TAU), P.ivory, U * 0.62, 0, U * 0.06); g.restore();
  }
  // heart: eight lobes round a jewel
  for (let i = 0; i < 8; i++) {
    g.save(); g.rotate((i / 8) * TAU + TAU / 16);
    pane(() => { g.moveTo(U * 0.12, 0); g.quadraticCurveTo(U * 0.24, -U * 0.13, U * 0.36, 0); g.quadraticCurveTo(U * 0.24, U * 0.13, U * 0.12, 0); }, i % 2 ? P.sky : P.rose, U * 0.24, 0, U * 0.12); g.restore();
  }
  pane(() => g.arc(0, 0, U * 0.13, 0, TAU), P.amber, 0, 0, U * 0.13);
  pane(() => g.arc(0, 0, U * 0.06, 0, TAU), P.ivory, 0, 0, U * 0.06);
  // glass imperfections and a soft fall-off towards the rim
  g.globalAlpha = 0.05;
  for (let i = 0; i < 2600; i++) { const a = rnd(0, TAU), rr = Math.sqrt(Math.random()) * U; g.fillStyle = Math.random() < 0.5 ? '#fff' : '#000'; g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr, rnd(1, 7), 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const glowMat = (map, k) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), side: THREE.DoubleSide });

/* ---------------- flames, candles, brass ---------------- */

function flameMat(seed = Math.random() * 10) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0 }, seed: { value: seed } },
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
function flame(w, h) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, flameMat()); m.renderOrder = 10; return m; }

const waxMat = new THREE.MeshPhysicalMaterial({ color: 0xf3e8cf, roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color(0xffe0b0) });
const brass = new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3 });
function candle(r, h, lit, power = 3) {
  const g = new THREE.Group(), mat = waxMat.clone();
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r, h, 28), mat); wax.position.y = h / 2; wax.castShadow = wax.receiveShadow = true;
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.025, 6), new THREE.MeshBasicMaterial({ color: 0x151010 })); wick.position.y = h + 0.01;
  const f = flame(0.045 + r * 0.7, 0.11 + r * 1.3); f.position.y = h + 0.012;
  const light = new THREE.PointLight(0xffa24a, 0, 7, 2); light.position.y = h + 0.1;
  g.add(wax, wick, f, light);
  g.userData = { f, light, mat, k: lit ? 1 : 0, target: lit ? 1 : 0, top: h + 0.08, power };
  return g;
}
function tend(list, t, dt, cam) {
  for (const g of list) {
    const u = g.userData; u.k += (u.target - u.k) * Math.min(1, dt * 3.5);
    const fl = 1 + Math.sin(t * 11 + u.top * 40) * 0.06 + Math.sin(t * 23 + u.top * 17) * 0.04;
    u.f.material.uniforms.k.value = u.k; u.f.material.uniforms.t.value = t;
    u.light.intensity = u.k * u.power * fl; u.mat.emissive.setRGB(1, 0.55, 0.2); u.mat.emissiveIntensity = u.k * 0.1;
    u.f.getWorldPosition(tmp); u.f.rotation.y = Math.atan2(cam.position.x - tmp.x, cam.position.z - tmp.z);
  }
}
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 36);
function stickGeo(h) {
  return lathe([[0.001, 0], [0.17, 0], [0.17, 0.025], [0.12, 0.05], [0.06, 0.11], [0.04, 0.2], [0.03, 0.3], [0.055, 0.34], [0.03, 0.4], [0.028, h * 0.5], [0.06, h * 0.52], [0.03, h * 0.56], [0.028, h - 0.12], [0.07, h - 0.06], [0.085, h], [0.001, h]]);
}
const holderGeo = lathe([[0.001, 0], [0.06, 0], [0.06, 0.012], [0.03, 0.03], [0.012, 0.06], [0.02, 0.09], [0.035, 0.12], [0.001, 0.12]]);

/* ---------------- roses, leaves, petals ---------------- */

function roseGeo(R = 0.05) {
  const parts = [], N = 20, m = new THREE.Matrix4(), q = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = i * 2.39996, s = R * (0.5 + 0.9 * t), g = new THREE.PlaneGeometry(1, 0.9, 4, 3), p = g.attributes.position, col = new Float32Array(p.count * 3);
    g.translate(0, 0.45, 0);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k); p.setZ(k, -x * x * 1.3 - y * y * 0.15); const sh = 0.6 + 0.4 * y * (0.5 + 0.5 * t); col.set([sh, sh * 0.985, sh * 0.97], k * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.scale(s, s, s);
    m.makeRotationY(a).multiply(q.makeTranslation(0, 0, R * (0.05 + 0.75 * t ** 0.9))).multiply(q.makeRotationX(-0.15 + 1.25 * t ** 1.3));
    g.applyMatrix4(m); g.computeVertexNormals(); parts.push(g);
  }
  return mergeGeometries(parts);
}
function leafGeo() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.05, 0.03, 0.05, 0.1, 0, 0.17); s.bezierCurveTo(-0.05, 0.1, -0.05, 0.03, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 7 + p.getY(i) * 0.1);
  g.computeVertexNormals(); return g;
}
const petalGeo = (() => {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.03, 0.01, 0.035, 0.05, 0, 0.065); s.bezierCurveTo(-0.035, 0.05, -0.03, 0.01, 0, 0);
  const g = new THREE.ShapeGeometry(s, 5), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getX(i) ** 2 * 8 - a.getY(i) * 0.15);
  g.computeVertexNormals(); g.translate(0, -0.03, 0); return g;
})();
const ROSE_COLS = [0xfffaf0, 0xfff3e6, 0xf8dcd4, 0xfffaf0, 0xf2c6bd].map((c) => new THREE.Color(c));

/** Collects flower clusters, then builds two instanced meshes (roses, leaves) for the lot. */
function flowerSet(cols = ROSE_COLS) {
  const roses = [], leaves = [], q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  return {
    cluster(c, rad, n, nl = n) {
      for (let i = 0; i < n; i++) {
        const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.15, 1), rnd(-1, 1)).normalize(), p = c.clone().addScaledVector(d, rad * (0.45 + 0.55 * Math.random()));
        q.setFromUnitVectors(Y, d); q2.setFromAxisAngle(Y, rnd(0, TAU)); const s = rnd(0.8, 1.35);
        roses.push([new THREE.Matrix4().compose(p, q.clone().multiply(q2), new THREE.Vector3(s, s, s)), cols[(Math.random() * cols.length) | 0]]);
      }
      for (let i = 0; i < nl; i++) {
        const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.4, 1), rnd(-1, 1)).normalize(), p = c.clone().addScaledVector(d, rad * rnd(0.85, 1.25));
        q.setFromUnitVectors(Y, d); q2.setFromAxisAngle(Y, rnd(0, TAU)); const s = rnd(0.9, 1.6);
        leaves.push(new THREE.Matrix4().compose(p, q.clone().multiply(q2), new THREE.Vector3(s, s, s)));
      }
    },
    build() {
      const g = new THREE.Group();
      const rm = new THREE.InstancedMesh(roseGeo(), new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xfff0e8) }), roses.length);
      roses.forEach(([m, c], i) => { rm.setMatrixAt(i, m); rm.setColorAt(i, c); });
      const lm = new THREE.InstancedMesh(leafGeo(), new THREE.MeshStandardMaterial({ color: 0x2f5a32, roughness: 0.55, side: THREE.DoubleSide }), leaves.length);
      leaves.forEach((m, i) => lm.setMatrixAt(i, m));
      for (const m of [rm, lm]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
      return g;
    },
  };
}

/* ---------------- pews ---------------- */

function pewMesh(wood, rows, zs) {
  const parts = [], add = (w, h, d, x, y, z) => { const g = box(w, h, d, 0.6); g.translate(x, y, z); parts.push(g); };
  add(2.5, 0.06, 0.46, 0, 0.44, 0); add(2.5, 0.5, 0.05, 0, 0.72, 0.25); add(2.5, 0.1, 0.07, 0, 0.99, 0.25); add(2.5, 0.07, 0.04, 0, 0.3, 0.25);
  for (const sx of [-1, 1]) { add(0.07, 1.02, 0.6, sx * 1.285, 0.51, 0.03); add(0.11, 0.05, 0.66, sx * 1.285, 1.05, 0.03); }
  add(2.4, 0.1, 0.17, 0, 0.09, -0.52);
  const m = new THREE.InstancedMesh(mergeGeometries(parts), wood, rows.length * zs.length), mat = new THREE.Matrix4(); let i = 0;
  for (const x of rows) for (const z of zs) m.setMatrixAt(i++, mat.makeTranslation(x, 0, z));
  m.castShadow = m.receiveShadow = true; return m;
}

/* ---------------- a bronze bell, swinging ---------------- */

const bellGeo = lathe([[0.001, -0.02], [0.08, -0.02], [0.1, -0.1], [0.12, -0.28], [0.18, -0.45], [0.27, -0.62], [0.36, -0.74], [0.41, -0.8], [0.43, -0.83], [0.4, -0.85], [0.35, -0.82], [0.33, -0.8], [0.25, -0.62], [0.17, -0.42], [0.1, -0.2], [0.001, -0.1]]);

/* ================================================================ facade */

export async function facade(canvas, { onProgress, onBell } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const [S, plaster, terra, wood, sand] = await Promise.all([
    sky(r, L, 'kiara_7_late-afternoon'), pbr(L, 'white_plaster_rough_01', 1, { color: 0xffffff }), pbr(L, 'terracotta_floor_tiles', 1),
    pbr(L, 'dark_wood', 1, { color: 0xc8a684 }), pbr(L, 'coast_sand_01', 1, { color: 0xffe4c0 }),
  ]);
  const sunDir = setSky(scene, S, 2.55, 1.0); sunDir.set(sunDir.x, 0, sunDir.z).normalize().multiplyScalar(Math.cos(0.5)).setY(Math.sin(0.5)); // the facade wants a higher sun than the sky's
  scene.fog = new THREE.FogExp2(0xbfae94, 0.0055);
  const sun = sunLight(0xffe0b8, 4.2, sunDir, new THREE.Vector3(-2, 2, 0), 20, MOBILE ? 1024 : 2048); scene.add(sun, sun.target);
  const glass = roseTexture(MOBILE ? 768 : 1024);

  // ground and red-oxide forecourt
  const ground = put(plane(300, 300, 0.45), sand, 0, -0.02, 0, false); scene.add(ground);
  const court = put(plane(16, 16, 0.5), terra, -1, 0.02, 7.5); scene.add(court);
  for (const [w, z, y] of [[3.6, 0.55, 0.05], [3.9, 0.95, 0.1]]) scene.add(put(box(w, 0.12, 0.5), plaster, 0, y, z));
  const plasterWarm = plaster.clone(); plasterWarm.color.setHex(0xf0e6d2);

  // facade: whitewash with a baroque gable, a round-headed portal, a choir window and shuttered windows
  const FW = 4, WH = 7.6, PW = 1.35, PS = 3.0;
  const sh = new THREE.Shape();
  sh.moveTo(-FW, 0); sh.lineTo(FW, 0); sh.lineTo(FW, WH + 0.5); sh.bezierCurveTo(FW, 8.7, 3.3, 8.6, 2.9, 8.95); sh.bezierCurveTo(2.55, 9.25, 2.75, 9.75, 1.9, 9.9);
  sh.bezierCurveTo(1.3, 10, 0.7, 10.3, 0, 10.9); sh.bezierCurveTo(-0.7, 10.3, -1.3, 10, -1.9, 9.9); sh.bezierCurveTo(-2.75, 9.75, -2.55, 9.25, -2.9, 8.95);
  sh.bezierCurveTo(-3.3, 8.6, -FW, 8.7, -FW, WH + 0.5); sh.lineTo(-FW, 0);
  sh.holes.push(archPath(0, PW, 0.06, PS), archPath(0, 0.75, 5.3, 6.1), archPath(-2.75, 0.55, 1.7, 3.1), archPath(2.75, 0.55, 1.7, 3.1));
  const face = new THREE.Mesh(scaleUV(new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false, curveSegments: 28 }), 0.4), plaster);
  face.position.z = -0.6; face.castShadow = face.receiveShadow = true; scene.add(face);
  scene.add(put(box(2 * FW + 0.5, 0.22, 0.5), plasterWarm, 0, WH, 0.02), put(box(2 * FW + 0.2, 0.5, 0.3), plasterWarm, 0, 0.25, 0.1));
  for (const sx of [-1, 1]) {
    scene.add(put(box(0.5, WH, 0.18), plasterWarm, sx * 3.72, WH / 2, 0.07));
    const ball = put(new THREE.SphereGeometry(0.22, 24, 16), plaster, sx * 3.9, WH + 0.9, 0.02); scene.add(ball, put(box(0.34, 0.3, 0.34), plasterWarm, sx * 3.9, WH + 0.5, 0.02));
    // portal surround: half-round moulding and jambs
    scene.add(put(new THREE.TorusGeometry(PW + 0.17, 0.1, 10, 40, Math.PI), plasterWarm, 0, PS, 0.05), put(box(0.2, PS, 0.2), plasterWarm, sx * (PW + 0.17), PS / 2, 0.02));
    // closed shutters in the side windows
    scene.add(archPanel(sx * 2.75, 0.53, 1.7, 3.1, -0.45, wood));
    scene.add(put(box(1.4, 0.1, 0.3), plasterWarm, sx * 2.75, 1.68, 0.05));
  }
  scene.add(put(box(0.3, 0.3, 0.2), plasterWarm, 0, PS + PW + 0.4, 0.02));
  // choir window: a dark recess, tracery and a lit cross
  scene.add(archPanel(0, 0.73, 5.3, 6.1, -0.5, wood));
  const cross = (h = 1.2, mat = plaster) => { const g = new THREE.Group(); g.add(put(box(0.16, h, 0.16, 0.4), mat, 0, h / 2, 0), put(box(h * 0.55, 0.16, 0.16, 0.4), mat, 0, h * 0.7, 0)); return g; };
  const topCross = cross(1.2); topCross.position.set(0, 10.8, -0.3); scene.add(topCross);

  // belfry tower with the bell
  const tw = 2.6, TH = 10.6, tsh = new THREE.Shape();
  tsh.moveTo(-tw / 2, 0); tsh.lineTo(tw / 2, 0); tsh.lineTo(tw / 2, TH); tsh.lineTo(-tw / 2, TH); tsh.lineTo(-tw / 2, 0);
  tsh.holes.push(archPath(0, 0.75, 8.1, 9.0), archPath(0, 0.22, 4.2, 5.0), archPath(0, 0.4, 6.0, 6.6));
  const tower = new THREE.Mesh(scaleUV(new THREE.ExtrudeGeometry(tsh, { depth: tw, bevelEnabled: false, curveSegments: 20 }), 0.4), plaster);
  const TX = -5.3; tower.position.set(TX, 0, -tw); tower.castShadow = tower.receiveShadow = true; scene.add(tower);
  scene.add(put(box(3.1, 0.28, 3.1), plasterWarm, TX, TH, -tw / 2), put(box(2.9, 0.4, 2.9), plasterWarm, TX, 0.2, -tw / 2), put(box(3.0, 0.16, 3.0), plasterWarm, TX, 7.6, -tw / 2));
  const roofGeo = new THREE.ConeGeometry(2.2, 2.5, 4, 1); roofGeo.rotateY(Math.PI / 4); scaleUV(roofGeo, 1.6);
  scene.add(put(roofGeo, terra, TX, TH + 0.14 + 1.25, -tw / 2));
  const tc = cross(0.9); tc.position.set(TX, TH + 2.6, -tw / 2); scene.add(tc);
  scene.add(put(box(1.9, 0.14, 0.16), wood, TX, 9.55, -tw / 2));
  const bronze = new THREE.MeshStandardMaterial({ color: 0xa9783a, metalness: 1, roughness: 0.36, side: THREE.DoubleSide });
  const bellPivot = new THREE.Group(); bellPivot.position.set(TX, 9.5, -tw / 2);
  const bell = put(bellGeo, bronze, 0, 0, 0); bellPivot.add(bell); scene.add(bellPivot);
  // buttresses of laterite-coloured plaster at the tower foot
  scene.add(put(box(0.5, 3, 0.5), plasterWarm, TX - 1.5, 1.5, 0.1));

  // doors (hinged on the jambs, opening inward)
  function leaf(side) {
    const pv = new THREE.Group(); pv.position.set(side * PW, 0.06, -0.3);
    const W = PW - 0.01, F = 0.12, D = 0.08, s = -side, H = PS - 0.07;
    const b = (w, h, d, x, y, z = 0) => { const m = put(box(w, h, d, 0.8), wood, s * x, y, z); pv.add(m); return m; };
    b(F, H, D, F / 2, H / 2); b(F, H, D, W - F / 2, H / 2); b(W, F, D, W / 2, H - F / 2); b(W, F, D, W / 2, 1.0); b(W, F, D, W / 2, F / 2);
    for (const [y0, y1] of [[0.12, 0.94], [1.06, 1.86], [1.98, H - 0.12]]) { b(W - 2 * F, y1 - y0, D * 0.5, W / 2, (y0 + y1) / 2); b(W - 4 * F, y1 - y0 - 0.18, D * 0.95, W / 2, (y0 + y1) / 2, 0.012); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 12, 40), brass); ring.position.set(s * (W - 0.19), 1.3, 0.07); ring.castShadow = true; pv.add(ring);
    const bossM = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), brass); bossM.position.set(s * (W - 0.19), 1.38, 0.05); pv.add(bossM);
    scene.add(pv); return pv;
  }
  const dl = leaf(-1), dr = leaf(1);
  for (let i = 0; i < 6; i++) { const a = (i / 5) * Math.PI; scene.add(put(box(0.04, PW - 0.05, 0.05, 0.6), wood, Math.cos(a) * (PW - 0.04) * 0.5, PS + Math.sin(a) * (PW - 0.04) * 0.5, -0.3).rotateZ(a - HALF)); }

  // the nave seen through the doors: stained glass at the far end, pews, a white runner
  const dEnv = (m) => dim(m, S.env, scene.environmentRotation, 0.1);
  const iFloor = dEnv(terra.clone()), iWall = dEnv(plaster.clone()), iWood = dEnv(wood.clone());
  const IL = 15;
  scene.add(put(plane(7.6, IL, 0.5), iFloor, 0, 0.001, -0.6 - IL / 2, false));
  for (const sx of [-1, 1]) { const w = put(new THREE.PlaneGeometry(IL, 7.2), iWall, sx * 3.8, 3.6, -0.6 - IL / 2, false); w.rotation.y = -sx * HALF; scene.add(w); }
  scene.add(put(plane(7.6, IL, 0.3), iWall, 0, 7.2, -0.6 - IL / 2, false).rotateX(Math.PI));
  const back = put(new THREE.PlaneGeometry(7.6, 7.2), iWall, 0, 3.6, -0.6 - IL, false); scene.add(back);
  const runner = put(box(1.5, 0.012, IL), dEnv(new THREE.MeshStandardMaterial({ color: 0xeee5d2, roughness: 0.9 })), 0, 0.01, -0.6 - IL / 2, false); scene.add(runner);
  const iPews = pewMesh(iWood, [-2.55, 2.55], [-2, -3.4, -4.8, -6.2, -7.6, -9, -10.4]); iPews.castShadow = true; scene.add(iPews);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 64), glowMat(glass, 2.6)); disc.position.set(0, 4.8, -IL - 0.55); scene.add(disc);
  const spot = new THREE.SpotLight(0xfff0dc, 120, 0, 0.36, 0.7, 1.2); spot.position.set(0, 4.8, -IL - 0.2); spot.target.position.set(0, 0, 0);
  spot.map = glass; spot.castShadow = true; spot.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); spot.shadow.bias = -0.0003; spot.shadow.normalBias = 0.02; scene.add(spot, spot.target);
  const glow = new THREE.PointLight(0xffc890, 6, 14, 1.5); glow.position.set(0, 3.2, -1.5); scene.add(glow);

  // motes of dust in the doorway light
  const N = MOBILE ? 250 : 600, dpos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dpos.set([rnd(-1.8, 1.8), rnd(0, 3.6), rnd(-8, 4.5)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffdcaa, size: 0.016, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);

  const post = composer(r, scene, cam, { shafts: true, bloom: [0.3, 0.5, 0.92], grade: { tint: new THREE.Color(1.03, 0.99, 0.94), lift: new THREE.Color(0.012, 0.01, 0.025), vig: 0.8 } });
  hideDuring(post.gtao, [dust]);
  const glassOnly = new THREE.Scene(); const discOcc = disc.clone(); glassOnly.add(discOcc);
  const rig = shaftRig(r, scene, cam, post, glassOnly, disc.position, [dust, disc]);

  let hold = 0, open = 0, opening = false, t0 = performance.now(), last = t0, raf = 0, onDone;
  const pointer = { x: 0, y: 0 }, camLook = new THREE.Vector3();
  const swing = { a: 0, v: 0, prevV: 0 };
  const ring = (power = 1) => { swing.v += 2.1 * power; };
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), bw = new THREE.Vector3();
  canvas.addEventListener('pointerdown', (e) => {
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    bell.getWorldPosition(bw); bw.y -= 0.4;
    if (ray.ray.distanceToPoint(bw) < (MOBILE ? 1.6 : 1.1)) { ring(); onBell?.(1); }
  });
  const rest = (portrait) => (portrait ? new THREE.Vector3(-1.2, 3.4, 26) : new THREE.Vector3(-1.2, 3.1, 27));

  r.shadowMap.autoUpdate = true;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const aspect = fitAll(r, cam, canvas, post, (w, h) => rig.size(w, h)), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const portrait = aspect < 0.8; cam.fov = portrait ? 56 : 40; cam.updateProjectionMatrix();
    const intro = 1 - (1 - Math.min(1, t / 3.8)) ** 3;
    if (opening) open = Math.min(1, open + 1 / 200);
    const o = open * open * (3 - 2 * open), o2 = Math.max(0, (open - 0.25) / 0.75), z = o2 * o2 * (3 - 2 * o2);
    const ang = hold * 0.12 + o * 1.75; dl.rotation.y = ang; dr.rotation.y = -ang;
    const rp = rest(portrait);
    cam.position.set(rp.x, rp.y, rp.z + (1 - intro) * 6);
    cam.position.x += pointer.x * 0.5 * (1 - z) + (0 - rp.x) * z; cam.position.y += -pointer.y * 0.25 * (1 - z) + (1.7 - rp.y) * z; cam.position.z += (-1.5 - rp.z) * z;
    camLook.set(-1.2 * (1 - z), (portrait ? 3.5 : 3.9) * (1 - z) + 2.6 * z, -2 - 14 * z); cam.lookAt(camLook);
    // bell: a damped pendulum, struck on each extreme
    swing.v += -swing.a * 14 * dt - swing.v * 0.55 * dt; swing.a += swing.v * dt;
    if (swing.prevV * swing.v < 0 && Math.abs(swing.a) > 0.1) onBell?.(Math.min(1, Math.abs(swing.a) * 2));
    swing.prevV = swing.v; bellPivot.rotation.z = swing.a;
    const k = 1 + hold * 0.4 + o * 0.9; disc.material.color.setScalar(2.6 * k); discOcc.material = disc.material;
    spot.intensity = 120 * k; glow.intensity = 6 * k; r.toneMappingExposure = 1 + o * 0.2;
    post.grade.uniforms.t.value = t;
    const p = dustGeo.attributes.position.array;
    for (let i = 0; i < N; i++) { p[i * 3 + 1] += 0.0012 + Math.sin(t * 0.7 + i) * 0.0006; p[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0004; if (p[i * 3 + 1] > 3.6) p[i * 3 + 1] = 0; }
    dustGeo.attributes.position.needsUpdate = true;
    rig.run(0.22 + hold * 0.2 + o * 0.45);
    post.c.render();
    if (open >= 1 && onDone) { const f = onDone; onDone = null; f(); }
  }
  raf = requestAnimationFrame(frame);
  return {
    setHold(v) { hold = v; },
    ring,
    open() { return new Promise((res) => { opening = true; onDone = res; }); },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); rig.dispose(); glass.dispose(); disposeAll(scene, r, post); },
  };
}

/* ================================================================ nave */

export async function nave(canvas, { onProgress, onCandle, onUnity } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  const [S, plaster, terra, wood, vase] = await Promise.all([
    sky(r, L, 'white_chapel', false), pbr(L, 'white_plaster_rough_01', 1, { color: 0xffffff }), pbr(L, 'terracotta_floor_tiles', 1, { color: 0xffe6d8 }),
    pbr(L, 'dark_wood', 1, { color: 0xdcc2a0 }), L.gltf.loadAsync(`${A}vase/vase.gltf`),
  ]);
  scene.background = new THREE.Color(0x0b0807);
  scene.environment = S.env; scene.environmentIntensity = 0.9;
  scene.fog = new THREE.FogExp2(0x6a5a4c, 0.0055);
  r.toneMappingExposure = 1.0;
  const glass = roseTexture(MOBILE ? 768 : 1024);
  const X = 4, ZB = -12, ZF = 13, H = 7.2;

  // floor, white runner
  scene.add(put(plane(2 * X + 0.8, ZF - ZB + 0.8, 0.5), terra, 0, 0, (ZF + ZB) / 2, false));
  const cloth = new THREE.MeshStandardMaterial({ color: 0xf2ebdc, roughness: 0.88 });
  scene.add(put(box(1.5, 0.012, 21.5), cloth, 0, 0.008, 1.5), ...[-0.77, 0.77].map((x) => put(box(0.03, 0.014, 21.5), brass, x, 0.01, 1.5, false)));

  // side walls with arched windows
  const wz = [8, 3, -2, -7];
  function wallMesh(side) {
    const sh = new THREE.Shape(), a0 = ZB - 0.45, a1 = ZF + 0.45;
    sh.moveTo(a0, 0); sh.lineTo(a1, 0); sh.lineTo(a1, H); sh.lineTo(a0, H); sh.lineTo(a0, 0);
    for (const z of wz) sh.holes.push(archPath(side < 0 ? z : -z, 0.65, 1.9, 4.3));
    const m = new THREE.Mesh(scaleUV(new THREE.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: false, curveSegments: 20 }), 0.4), plaster);
    m.rotation.y = side < 0 ? -HALF : HALF; m.position.x = side * X; m.castShadow = m.receiveShadow = true; return m;
  }
  scene.add(wallMesh(-1), wallMesh(1));
  const winGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.15, 1.7), side: THREE.DoubleSide });
  const glowGeo = new THREE.PlaneGeometry(1.4, 3.5);
  for (const sx of [-1, 1]) for (const z of wz) {
    const gm = new THREE.Mesh(glowGeo, winGlow); gm.position.set(sx * (X + 0.5), 3.5, z); gm.rotation.y = HALF; scene.add(gm);
    scene.add(put(box(0.05, 3.1, 0.05, 0.6), wood, sx * (X + 0.2), 3.45, z, false), put(box(0.05, 0.05, 1.3, 0.6), wood, sx * (X + 0.2), 3.2, z, false));
    scene.add(put(box(0.4, 0.12, 1.6), plaster, sx * (X - 0.1), 1.9, z));
  }
  // pilasters between the windows
  for (const sx of [-1, 1]) for (const z of [10.5, 5.5, 0.5, -4.5, -9.5]) scene.add(put(box(0.22, H, 0.55), plaster, sx * (X - 0.11), H / 2, z));
  // back wall with the round hole for the rose window, front wall, ceiling, beams
  const bs = new THREE.Shape(); bs.moveTo(-X - 0.45, 0); bs.lineTo(X + 0.45, 0); bs.lineTo(X + 0.45, H); bs.lineTo(-X - 0.45, H); bs.lineTo(-X - 0.45, 0);
  const hole = new THREE.Path(); hole.absarc(0, 5, 1.7, 0, TAU, true); bs.holes.push(hole);
  const back = new THREE.Mesh(scaleUV(new THREE.ExtrudeGeometry(bs, { depth: 0.45, bevelEnabled: false, curveSegments: 48 }), 0.4), plaster);
  back.position.z = ZB - 0.45; back.castShadow = back.receiveShadow = true; scene.add(back);
  scene.add(put(box(2 * X + 1, H, 0.5), plaster, 0, H / 2, ZF + 0.25), put(box(2 * X + 1, 0.3, ZF - ZB + 1), plaster, 0, H + 0.15, (ZF + ZB) / 2));
  for (let z = 11; z > -12; z -= 2.8) scene.add(put(box(2 * X, 0.42, 0.3, 0.8), wood, 0, H - 0.21, z));
  scene.add(put(box(0.3, 0.3, ZF - ZB, 0.8), wood, 0, H - 0.15, (ZF + ZB) / 2));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 64), glowMat(glass, 2.8)); disc.position.set(0, 5, ZB - 0.25); scene.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.74, 0.07, 12, 64), plaster); ring.position.set(0, 5, ZB + 0.02); ring.castShadow = true; scene.add(ring);

  // pews with flowers on the aisle ends
  const zs = []; for (let z = 9; z > -4.5; z -= 1.4) zs.push(z);
  scene.add(pewMesh(wood, [-2.55, 2.55], zs));
  const fl = flowerSet();
  zs.forEach((z, i) => { if (i % 2 === 0) for (const sx of [-1, 1]) fl.cluster(new THREE.Vector3(sx * 1.27, 1.16, z + 0.03), 0.15, 9, 7); });

  // dais, altar, cross
  const stone = plaster.clone(); stone.color.setHex(0xf2e6d2);
  [[7.4, 0.15, -7.4], [6.4, 0.3, -8.2], [5.4, 0.45, -9]].forEach(([w, h, z0]) => scene.add(put(box(w, h, Math.abs(z0 - ZB), 0.5), stone, 0, h / 2, (z0 + ZB) / 2)));
  const altarZ = -10.5, TOP = 0.45 + 0.9;
  scene.add(put(box(2.8, 0.9, 1.0), plaster, 0, 0.45 + 0.45, altarZ), put(box(3.0, 0.05, 1.2), cloth, 0, TOP + 0.02, altarZ), put(box(2.2, 0.62, 0.04), cloth, 0, 0.45 + 0.5, altarZ + 0.52, false), put(box(2.4, 0.03, 0.05), brass, 0, 0.45 + 0.16, altarZ + 0.545, false));
  const xw = new THREE.Group();
  xw.add(put(box(0.14, 1.7, 0.1, 0.5), wood, 0, 0.85, 0), put(box(0.8, 0.14, 0.1, 0.5), wood, 0, 1.25, 0)); xw.position.set(0, 2.1, ZB + 0.08); scene.add(xw);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 40), brass); halo.position.set(0, 3.35, ZB + 0.16); scene.add(halo);

  // candles: two standing, three on the altar to light
  const cand = [], lit0 = [];
  for (const sx of [-1, 1]) {
    const st = put(stickGeo(1.5), brass, sx * 2.9, 0.45, -10.7); scene.add(st);
    const c = candle(0.06, 0.45, true, 2.5); c.position.set(sx * 2.9, 0.45 + 1.5, -10.7); scene.add(c); lit0.push(c);
  }
  const altarSpots = [[-0.8, 0.02, 0.38, 1.4], [0, 0.07, 0.5, 3.5], [0.8, 0.02, 0.38, 1.4]];
  for (const [x, rr, h, pw] of altarSpots) {
    if (rr < 0.05) scene.add(put(holderGeo, brass, x, TOP + 0.045, altarZ));
    const c = candle(rr, h, false, pw); c.position.set(x, TOP + 0.045 + (rr < 0.05 ? 0.12 : 0), altarZ); scene.add(c); cand.push(c);
  }
  // vases with white roses either side of the altar
  vase.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const vb = new THREE.Box3().setFromObject(vase.scene), vs = 0.6 / (vb.max.y - vb.min.y);
  for (const sx of [-1, 1]) {
    const v = vase.scene.clone(true); v.scale.setScalar(vs); v.position.set(sx * 1.9, TOP - vb.min.y * vs, altarZ); scene.add(v);
    fl.cluster(new THREE.Vector3(sx * 1.9, TOP + 0.62, altarZ), 0.26, 26, 16);
  }
  fl.cluster(new THREE.Vector3(-3.1, 1.15, -9.2), 0.33, 30, 18); fl.cluster(new THREE.Vector3(3.1, 1.15, -9.2), 0.33, 30, 18);
  scene.add(fl.build());
  // petals strewn down the runner
  const pm = new THREE.InstancedMesh(petalGeo, new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xffe0e0) }), 240), mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 240; i++) {
    e.set(-HALF + rnd(-0.25, 0.25), rnd(0, TAU), rnd(-0.2, 0.2)); const s = rnd(0.9, 1.5);
    pm.setMatrixAt(i, mm.compose(new THREE.Vector3(rnd(-0.75, 0.75), 0.02, rnd(11, -7.5)), qq.setFromEuler(e), new THREE.Vector3(s, s, s)));
    pm.setColorAt(i, ROSE_COLS[i % ROSE_COLS.length]);
  }
  pm.receiveShadow = true; scene.add(pm);

  // light: low sun through the left windows, the rose window's own beam, warm fill
  const sunDir = new THREE.Vector3(-0.78, 0.42, 0.33).normalize();
  const sun = sunLight(0xffc88a, 3.2, sunDir, new THREE.Vector3(0, 2, -1), 16, MOBILE ? 1024 : 2048); scene.add(sun, sun.target);
  const spot = new THREE.SpotLight(0xfff0dc, 80, 0, 0.33, 0.7, 1); spot.position.set(0, 5, ZB + 0.15); spot.target.position.set(0, 0.6, 6);
  spot.map = glass; spot.castShadow = true; spot.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); spot.shadow.bias = -0.0003; spot.shadow.normalBias = 0.02; scene.add(spot, spot.target);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0xb8a592, 0.9));
  const warm = new THREE.PointLight(0xffb070, 10, 16, 1.6); warm.position.set(0, 2.5, -6); scene.add(warm);
  // shaft prisms from the sun through each left window, and dust in them
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { k: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float k; varying vec3 vP; void main(){ float a = smoothstep(.5, .08, abs(vP.y)) * smoothstep(.5, .1, abs(vP.z)) * smoothstep(-.5, -.4, vP.x) * smoothstep(.5, .1, vP.x); gl_FragColor = vec4(vec3(1., .78, .46) * a * k * .2, 1.); }',
  });
  const beams = [], travel = sunDir.clone().negate();
  for (const z of wz) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), beamMat); b.scale.set(11, 3.0, 1.35);
    b.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), travel); b.position.set(-X - 0.2, 3.3, z).addScaledVector(travel, 5.5); scene.add(b); beams.push(b);
  }
  const DN = MOBILE ? 300 : 700, dpos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) dpos.set([rnd(-3.8, 3.8), rnd(0.3, 6), rnd(-11, 11)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffdcaa, size: 0.018, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);

  const lights = [...cand, ...lit0];
  const post = composer(r, scene, cam, { shafts: true, bloom: [0.35, 0.55, 0.92], dof: { focus: 9, aperture: 0.00022, maxblur: 0.004 }, grade: { tint: new THREE.Color(1.03, 0.99, 0.94), lift: new THREE.Color(0.015, 0.01, 0.025), vig: 0.9 } });
  const noFx = [...beams, dust, ...lights.map((c) => c.userData.f)];
  hideDuring(post.gtao, noFx); hideDuring(post.bok, noFx);
  const glassOnly = new THREE.Scene(), discOcc = disc.clone(); glassOnly.add(discOcc);
  const rig = shaftRig(r, scene, cam, post, glassOnly, disc.position, [...noFx, disc]);
  r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;

  // interaction: tap a candle to light it
  let litCount = 0, p = 0, target = 0, active = true, raf = 0, t0 = performance.now(), last = t0, unity = 0;
  const pointer = { x: 0, y: 0 }, w3 = new THREE.Vector3();
  function nearest(e) {
    const b = canvas.getBoundingClientRect(); let best = null, bd = 52 * (MOBILE ? 1.3 : 1);
    for (const g of cand) { g.getWorldPosition(w3); w3.y += g.userData.top * 0.5; w3.project(cam); if (w3.z > 1) continue; const d = Math.hypot((w3.x * 0.5 + 0.5) * b.width + b.left - e.clientX, (-w3.y * 0.5 + 0.5) * b.height + b.top - e.clientY); if (d < bd) { bd = d; best = g; } }
    return best;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (p < 0.82) return; const c = nearest(e);
    if (c && !c.userData.target) { c.userData.target = 1; litCount++; onCandle?.(litCount); if (litCount === cand.length) { unity = 1; onUnity?.(); } }
  });
  canvas.addEventListener('pointermove', (e) => { pointer.x = (e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth - 0.5; pointer.y = (e.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight - 0.5; canvas.style.cursor = p >= 0.82 && nearest(e)?.userData.target === 0 ? 'pointer' : ''; });

  const ease3 = (x) => x * x * (3 - 2 * x);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { last = now; return; }
    const aspect = fitAll(r, cam, canvas, post, (w, h) => rig.size(w, h)), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const portrait = aspect < 0.8; cam.fov = portrait ? 64 : 42; cam.updateProjectionMatrix();
    p += (target - p) * Math.min(1, dt * 4);
    const u = ease3(p), walk = Math.min(1, u / 0.9), lean = Math.max(0, (u - 0.8) / 0.2);
    const bob = Math.sin(p * 60) * 0.012 * (1 - lean);
    cam.position.set(pointer.x * 0.4 * (1 - lean * 0.6), 1.6 + bob - pointer.y * 0.2 - lean * 0.12, 12 - walk * 17.2);
    cam.lookAt(pointer.x * 0.5, 3.3 - lean * 1.9 - pointer.y * 0.4, ZB);
    if (post.bok) post.bok.uniforms.focus.value = Math.max(3, cam.position.z - ZB - 0.5);
    tend(lights, t, dt, cam);
    const lit = litCount / cand.length;
    beamMat.uniforms.k.value = 1 + unity * 0.2; warm.intensity = 10 + litCount * 1.5;
    disc.material.color.setScalar(2.8 + unity * 0.6);
    post.grade.uniforms.t.value = t; post.bloom.strength = 0.35 + lit * 0.15;
    const dp = dustGeo.attributes.position.array;
    for (let i = 0; i < DN; i++) { dp[i * 3 + 1] += 0.0009 + Math.sin(t * 0.6 + i) * 0.0005; dp[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0004; if (dp[i * 3 + 1] > 6.2) dp[i * 3 + 1] = 0.3; }
    dustGeo.attributes.position.needsUpdate = true;
    rig.run(0.1 + walk * 0.1 + unity * 0.05);
    post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    setProgress(v) { target = v; },
    setActive(v) { active = v; },
    get lit() { return litCount; },
    dispose() { cancelAnimationFrame(raf); rig.dispose(); glass.dispose(); disposeAll(scene, r, post); },
  };
}

/* ================================================================ garden */

export async function garden(canvas, { onProgress, onPetal } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  const [S, wood, sand] = await Promise.all([sky(r, L, 'small_harbour_sunset'), pbr(L, 'dark_wood', 1, { color: 0xc4a07a }), pbr(L, 'coast_sand_01', 1, { color: 0xe7caa6 })]);
  const sunDir = setSky(scene, S, -1.82, 0.75); r.toneMappingExposure = 0.92;
  scene.fog = new THREE.FogExp2(0xd4b595, 0.002);
  const sun = sunLight(0xffb06c, 4.6, sunDir, new THREE.Vector3(0, 1, -1), 11, MOBILE ? 1024 : 2048); scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x93a6d0, 0.7); fill.position.set(2, 6, 12); scene.add(fill);

  // a sand terrace that ends at the shore, wet sand sloping down, then the sea (a glossy plane reflecting the sky)
  scene.add(put(plane(140, 60, 0.22), sand, 0, 0, 16, false));
  const wetSand = sand.clone(); wetSand.color.setHex(0x9a7a5c);
  const slope = put(plane(140, 7, 0.22), wetSand, 0, -0.35, -17.4, false); slope.rotation.x = -HALF + 0.1; scene.add(slope);
  const ripple = (() => { // a tileable normal map from summed sines
    const N = 256, d = new Uint8Array(N * N * 4), hgt = (x, y) => { let h = 0; for (const [a, b, k] of [[3, 2, 1], [5, 7, 0.6], [11, 4, 0.4], [2, 13, 0.35], [17, 9, 0.2]]) h += k * Math.sin(TAU * (a * x + b * y) / N + a); return h; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1), l = Math.hypot(dx * 1.6, dy * 1.6, 1), i = (y * N + x) * 4;
      d[i] = (-dx * 1.6 / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy * 1.6 / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(90, 90); t.needsUpdate = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
  })();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-HALF), new THREE.MeshStandardMaterial({ color: 0x3a5766, roughness: 0.1, metalness: 0, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35) }));
  sea.position.set(0, -0.6, -300); scene.add(sea);
  const deck = put(box(9, 0.18, 6.5, 0.5), wood, 0, 0.09, -1); scene.add(deck);
  const DECK = 0.18;

  // posts and strings of bulbs
  const postPts = [[-4.2, 1.9], [4.2, 1.9], [-4.2, -3.9], [4.2, -3.9]];
  for (const [x, z] of postPts) scene.add(put(new THREE.CylinderGeometry(0.07, 0.08, 3.5, 14), wood, x, 1.75 + DECK, z));
  const top = (i) => new THREE.Vector3(postPts[i][0], 3.45 + DECK, postPts[i][1]);
  const runs = [[top(0), top(1), 0.35], [top(2), top(3), 0.35], [top(0), top(2), 0.3], [top(1), top(3), 0.3], [new THREE.Vector3(-4.2, 3.4 + DECK, -1), new THREE.Vector3(4.2, 3.4 + DECK, -1), 0.45]];
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.6 }), bulbPos = [], lamps = [];
  for (const [a, b, sag] of runs) {
    const pts = []; for (let i = 0; i <= 16; i++) { const s = i / 16, v = a.clone().lerp(b, s); v.y -= sag * 4 * s * (1 - s); pts.push(v); }
    scene.add(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 5), wireMat, 0, 0, 0, false));
    const n = Math.round(a.distanceTo(b) / 0.55);
    for (let i = 1; i < n; i++) { const s = i / n, v = a.clone().lerp(b, s); v.y -= sag * 4 * s * (1 - s) + 0.05; bulbPos.push(v); }
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag + 0.25; const pl = new THREE.PointLight(0xffb060, 0, 9, 2); pl.position.copy(mid); scene.add(pl); lamps.push(pl);
  }
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x241608, emissive: 0xffb05a, emissiveIntensity: 3 });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 14, 10), bulbMat, bulbPos.length), m4 = new THREE.Matrix4();
  bulbPos.forEach((v, i) => bulbs.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z))); scene.add(bulbs);

  // flower arch
  const fl = flowerSet([0xfff8ee, 0xfbe4dc, 0xf6cfc6, 0xf3b9a0, 0xfffaf0].map((c) => new THREE.Color(c)));
  const AZ = -3.3, AR = 1.6, AY = DECK + 2.3;
  for (const sx of [-1, 1]) scene.add(put(new THREE.CylinderGeometry(0.06, 0.07, 2.3, 12), wood, sx * AR, DECK + 1.15, AZ));
  const arc = put(new THREE.TorusGeometry(AR, 0.055, 10, 56, Math.PI), wood, 0, AY, AZ); scene.add(arc);
  for (let i = 0; i <= 22; i++) { const a = (i / 22) * Math.PI; fl.cluster(new THREE.Vector3(Math.cos(a) * AR, AY + Math.sin(a) * AR, AZ), 0.2, 9, 8); }
  for (const sx of [-1, 1]) { for (let k = 0; k < 4; k++) fl.cluster(new THREE.Vector3(sx * AR, DECK + 0.3 + k * 0.5, AZ), 0.2, 8, 6); fl.cluster(new THREE.Vector3(sx * (AR + 0.35), DECK + 0.35, AZ + 0.1), 0.38, 30, 18); }

  // round tables in white linen with a candle each
  const linen = new THREE.MeshPhysicalMaterial({ color: 0xf6f0e4, roughness: 0.9, sheen: 0.7, sheenColor: new THREE.Color(0xffffff) });
  const lights = [];
  for (const [x, z] of [[-5.6, 2.2], [5.4, 2.6], [-6.4, -2.2], [6.3, -2.6]]) {
    const g = lathe([[0.001, 0.76], [0.8, 0.76], [0.83, 0.73], [0.9, 0.5], [0.93, 0.25], [0.96, 0.0]]), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.035 * Math.sin(a * 14) * Math.max(0, 0.75 - p.getY(i)) / 0.75; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    g.computeVertexNormals(); scene.add(put(g, linen, x, 0, z));
    const c = candle(0.04, 0.14, true, 2.4); c.position.set(x + 0.2, 0.76, z); scene.add(c, put(holderGeo, brass, x + 0.2, 0.765, z)); lights.push(c);
    fl.cluster(new THREE.Vector3(x - 0.1, 0.9, z), 0.13, 12, 8);
  }
  scene.add(fl.build());

  // sun disc for the shafts: a soft additive sprite at the sun's place in the sky
  const sunMat = new THREE.ShaderMaterial({
    fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: VERT,
    fragmentShader: 'uniform float k; varying vec2 vUv; void main(){ float d = distance(vUv, vec2(.5)) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(vec3(3., 1.9, .9) * (a * a * a * .9 + smoothstep(.12, .0, d) * 3.) * k, 1.); }',
  });
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sunMat); sunDisc.scale.setScalar(26); sunDisc.position.copy(sunDir).multiplyScalar(150);
  const sunOcc = sunDisc.clone(); const occScene = new THREE.Scene(); occScene.add(sunOcc);

  // petals
  const PN = MOBILE ? 360 : 700;
  const petals = new THREE.InstancedMesh(petalGeo, new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color(0xffd0d0) }), PN);
  const pstate = Array.from({ length: PN }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }));
  const PCOL = [0xfffaf0, 0xf8dcd4, 0xf2b8b0, 0xffffff, 0xe98a9a, 0xfbe9c8].map((c) => new THREE.Color(c));
  pstate.forEach((_, i) => petals.setColorAt(i, PCOL[i % PCOL.length])); petals.frustumCulled = false; scene.add(petals);
  let pnext = 0;
  const throwPetals = (at, n = 40, spread = 0.5) => {
    for (let k = 0; k < n; k++) {
      const s = pstate[pnext]; pnext = (pnext + 1) % PN;
      s.p.copy(at).add(tmp.set(rnd(-0.5, 0.5) * spread, Math.random() * spread * 0.5, rnd(-0.5, 0.5) * spread));
      s.v.set(rnd(-0.35, 0.35), Math.random() * 0.6, rnd(-0.35, 0.35)); s.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); s.w.set(rnd(-2.5, 2.5), rnd(-2.5, 2.5), rnd(-2.5, 2.5)); s.life = 1;
    }
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), drop = new THREE.Vector3();
  let lastThrow = 0;
  function petalAt(e, n) {
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    drop.copy(ray.ray.origin).addScaledVector(ray.ray.direction, Math.min(6, cam.position.z * 0.7)); drop.y = Math.max(drop.y, 2.2);
    throwPetals(drop, n); onPetal?.();
  }
  canvas.addEventListener('pointerdown', (e) => { petalAt(e, 45); lastThrow = performance.now(); });
  canvas.addEventListener('pointermove', (e) => { if ((e.buttons || e.pointerType === 'touch') && performance.now() - lastThrow > 60) { petalAt(e, 8); lastThrow = performance.now(); } });

  const post = composer(r, scene, cam, { shafts: true, bloom: [0.4, 0.55, 0.9], dof: { focus: 9, aperture: 0.0003, maxblur: 0.005 }, grade: { tint: new THREE.Color(1.06, 0.98, 0.9), lift: new THREE.Color(0.02, 0.01, 0.03), vig: 0.9 } });
  const noFx = lights.map((c) => c.userData.f);
  hideDuring(post.gtao, noFx); hideDuring(post.bok, noFx);
  const rig = shaftRig(r, scene, cam, post, occScene, sunDisc.position, noFx);
  r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;

  let p = 0, target = 0, active = true, raf = 0, t0 = performance.now(), last = t0;
  const pointer = { x: 0, y: 0 }, q = new THREE.Quaternion(), v3 = new THREE.Vector3(), tintA = new THREE.Color(1.06, 0.98, 0.9), tintB = new THREE.Color(0.9, 0.96, 1.1), tint = new THREE.Color();
  addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; });
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { last = now; return; }
    const aspect = fitAll(r, cam, canvas, post, (w, h) => rig.size(w, h)), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const portrait = aspect < 0.8; cam.fov = portrait ? 62 : 42; cam.updateProjectionMatrix();
    p += (target - p) * Math.min(1, dt * 3);
    const u = p * p * (3 - 2 * p);
    cam.position.set(pointer.x * 0.8 + u * 0.6, 1.75 - pointer.y * 0.25 - u * 0.15, (portrait ? 12.5 : 10.5) - u * 4);
    cam.lookAt(-0.3 * u, 2.1 - u * 0.3, -8);
    // golden hour into dusk
    scene.backgroundIntensity = 0.7 - 0.45 * u; scene.environmentIntensity = 0.75 - 0.5 * u; ripple.offset.x = t * 0.004; ripple.offset.y = t * 0.0025; sun.intensity = 4.6 * (1 - 0.85 * u); fill.intensity = 0.7 - 0.4 * u;
    sunMat.uniforms.k.value = 0.8 * (1 - 0.6 * u); bulbMat.emissiveIntensity = 2.5 + 9 * u; lamps.forEach((l) => (l.intensity = 0.4 + 7 * u));
    post.grade.uniforms.tint.value.copy(tint.copy(tintA).lerp(tintB, u * 0.8)); post.grade.uniforms.t.value = t;
    sunOcc.position.copy(sunDisc.position);
    sunOcc.lookAt(cam.position);
    tend(lights, t, dt, cam);
    pstate.forEach((st, i) => {
      if (st.life <= 0) { m4.makeScale(0, 0, 0); petals.setMatrixAt(i, m4); return; }
      if (st.p.y > DECK + 0.02) {
        st.v.y -= 1.1 * dt; st.v.multiplyScalar(0.982); st.v.x += Math.sin(t * 3 + i) * 0.02; st.v.z += Math.cos(t * 2.4 + i) * 0.02;
        st.p.addScaledVector(st.v, dt); st.r.x += st.w.x * dt; st.r.y += st.w.y * dt; st.r.z += st.w.z * dt;
      } else { st.p.y = DECK + 0.02; st.r.x = -HALF; st.life -= dt * 0.05; }
      petals.setMatrixAt(i, m4.compose(st.p, q.setFromEuler(st.r), v3.setScalar(Math.min(1, st.life * 4) * 2)));
    });
    petals.instanceMatrix.needsUpdate = true;
    rig.run(0.12 * (1 - 0.5 * u));
    post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    setProgress(v) { target = v; },
    setActive(v) { active = v; },
    burst(n = 90) { throwPetals(v3.set(0, 3.2, 3.5), n, 3.5); onPetal?.(); },
    dispose() { cancelAnimationFrame(raf); rig.dispose(); disposeAll(scene, r, post); },
  };
}
