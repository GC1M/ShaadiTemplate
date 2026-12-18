// telugu: photoreal three.js scenes from CC0 Poly Haven scans (see CREDITS.md) plus procedural flame, flowers and cloth.
// gate():      banana stems, a mango-leaf toranam and a curtain of jasmine strings; drag the strings apart to enter.
// hall():      a beachside kalyana mandapam at golden hour; scroll walks you in as dusk falls and the lamps catch.
// ceremony():  the same hall after dark; drop the tera cloth (Jeelakarra Bellam), shower Talambralu, see the mangalsutra.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE, TAU, VERT, loaders, pbr as pbrAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => (t = clamp(t), t * t * (3 - 2 * t));
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const retile = (m, x, y) => { for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) m[k]?.repeat.set(x, y); return m; };
/** A copy of a PBR material with its own texture repeat (cloned textures share the image, not the transform). */
const variant = (m, x, y, props = {}) => {
  const c = m.clone(), seen = new Map();
  for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) if (c[k]) { if (!seen.has(c[k])) { const t = c[k].clone(); t.needsUpdate = true; seen.set(c[k], t); } c[k] = seen.get(c[k]); }
  retile(c, x, y); return Object.assign(c, props);
};

/* ================================================================ sky: golden hour on a beach */

// The HDRI gives the light, the 4k tonemapped jpg gives the picture. The sun is found in the jpg so it can be turned to face any way.
async function skyKit(r, L) {
  const [hdr, bg] = await Promise.all([L.hdr.loadAsync(`${A}hdri/umhlanga_sunrise_1k.hdr`), L.tex.loadAsync(`${A}hdri/umhlanga_sky_4k.jpg`)]);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
  bg.mapping = THREE.EquirectangularReflectionMapping; bg.colorSpace = THREE.SRGBColorSpace;
  const [c, g] = canvas2d(512, 256); g.drawImage(bg.image, 0, 0, 512, 256);
  const d = g.getImageData(0, 0, 512, 256).data; let sx = 0, sy = 0, sw = 0;
  for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1, w = l > 235 ? (l - 235) ** 2 : 0; const p = i / 4; sx += (p % 512) * w; sy += Math.floor(p / 512) * w; sw += w; }
  const u = sx / sw / 512, v = sy / sw / 256, phi = (u - 0.5) * TAU, th = (0.5 - v) * Math.PI;
  return { env, bg, phi, elev: th };
}
/** Turns the sky so its sun sits at `az` radians off straight ahead (-z). Returns the sun's world direction (raised by `lift`). */
function setSky(scene, S, { az = 0, lift = 0, bg = 1, env = 0.7 } = {}) {
  const yaw = -Math.PI / 2 - S.phi + az;
  scene.background = S.bg; scene.backgroundIntensity = bg; scene.backgroundRotation.set(0, yaw, 0);
  scene.environment = S.env; scene.environmentIntensity = env; scene.environmentRotation.set(0, yaw, 0);
  const e = Math.max(0, S.elev) + lift;
  return new THREE.Vector3(Math.sin(az), Math.sin(e) / Math.cos(e), -Math.cos(az)).normalize();
}
function sunGlow(scene, dir, size = 70) {
  const [c, g] = canvas2d(256); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(0.08, 'rgba(255,210,150,.8)'); gr.addColorStop(0.3, 'rgba(255,150,70,.25)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: srgb(c), color: new THREE.Color(2.2, 1.5, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.position.copy(dir).multiplyScalar(90); s.scale.setScalar(size); scene.add(s); return s;
}
/** Soft-edged ground so the beach in the picture takes over at the horizon. */
function ground(scene, sandMat, size = 90, y = 0) {
  const [c, g] = canvas2d(128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#fff'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  sandMat.alphaMap = new THREE.CanvasTexture(c); sandMat.transparent = true; sandMat.depthWrite = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), sandMat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m); return m;
}

/* ================================================================ props: flowers, leaves, flames, brass */

function leafTexture() {
  const [c, g] = canvas2d(128, 256);
  const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#1b4616'); gr.addColorStop(0.5, '#3d7a28'); gr.addColorStop(1, '#1b4616');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
  g.lineCap = 'round'; g.strokeStyle = 'rgba(205,230,140,.6)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 256); g.stroke();
  g.lineWidth = 1.3; g.strokeStyle = 'rgba(190,222,120,.3)';
  for (let y = 8; y < 240; y += 10) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * 32, y + 2, 64 + s * 62, y + 26); g.stroke(); }
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,200' : '0,20,0'},${Math.random() * 0.07})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2); }
  return srgb(c);
}
function bananaTexture() {
  const [c, g] = canvas2d(256, 512);
  const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#2f6a1c'); gr.addColorStop(0.5, '#4f9230'); gr.addColorStop(1, '#2f6a1c');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  g.strokeStyle = 'rgba(10,60,5,.22)'; g.lineWidth = 1.2;
  for (let y = 0; y < 512; y += 3.2) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, y); g.lineTo(128 + s * 128, y + 16); g.stroke(); }
  g.strokeStyle = 'rgba(210,230,150,.14)'; for (let y = 1.5; y < 512; y += 6.4) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, y); g.lineTo(128 + s * 128, y + 16); g.stroke(); }
  g.fillStyle = '#cbdc98'; g.fillRect(124, 0, 8, 512);
  g.globalCompositeOperation = 'destination-out'; // wind-split edges
  for (let k = 0; k < 26; k++) { const s = Math.random() < 0.5 ? 0 : 256, y = Math.random() * 500, len = 40 + Math.random() * 90; g.beginPath(); g.moveTo(s, y); g.lineTo(s + (s ? -len : len), y + 18 + Math.random() * 10); g.lineTo(s, y + 6); g.fill(); }
  return srgb(c);
}
/** A mango leaf hanging along -y from its stalk. */
function leafGeo(len = 0.26, wid = 0.075) {
  const g = new THREE.PlaneGeometry(wid, len, 4, 14), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = 1 - uv.getY(i), x = uv.getX(i) - 0.5, w = Math.pow(Math.sin(Math.PI * Math.pow(Math.max(t, 0.001), 0.7)), 0.75);
    p.setXYZ(i, x * wid * w * 1.25, -t * len, x * x * 0.9 * w + t * t * 0.05);
  }
  g.computeVertexNormals(); return g;
}
/** A banana leaf arching up and out along +x, ragged, with a folded blade. */
function bananaLeafGeo(L = 2.4, wid = 0.8) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 28), p = g.attributes.position, uv = g.attributes.uv, th0 = 1.15, k = 2.0 / L;
  for (let i = 0; i < p.count; i++) {
    const t = 1 - uv.getY(i), s = t * L, th = th0 - k * s, x = uv.getX(i) - 0.5;
    const w = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.pow(t, 0.55))), 0.55) * (1 - 0.1 * t);
    const cx = (Math.sin(th0) - Math.sin(th)) / k, cy = (Math.cos(th) - Math.cos(th0)) / k, lat = x * wid * w, fold = Math.abs(lat) * 0.5;
    p.setXYZ(i, cx - Math.sin(th) * -fold * 0, cy + fold * Math.cos(th), lat);
  }
  g.computeVertexNormals(); return g;
}
function marigoldGeo(radius = 0.07) {
  const parts = [], N = MOBILE ? 36 : 60, petal = new THREE.PlaneGeometry(1, 0.8, 2, 2);
  { const p = petal.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 0.35 + Math.sin(x * 9 + y * 5) * 0.06); } }
  const golden = Math.PI * (3 - Math.sqrt(5)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 1.15, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = golden * i;
    n.set(Math.cos(th) * rr, Math.max(y, -0.15), Math.sin(th) * rr).normalize();
    const g = petal.clone(), s = radius * (0.5 + 0.5 * (i / N));
    q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.random() * TAU));
    m.compose(n.clone().multiplyScalar(radius * 0.72), q, new THREE.Vector3(s, s, s)); g.applyMatrix4(m);
    const shade = 0.55 + 0.45 * (i / N);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(shade), 3));
    parts.push(g);
  }
  const geo = mergeGeometries(parts); geo.computeVertexNormals(); return geo;
}
/** Jasmine (mogra): two rings of pointed cupped petals round a yellow-green eye. Flower faces +y, radius ~1. */
function jasmineGeo() {
  const parts = [], petal = new THREE.SphereGeometry(1, 7, 5);
  const add = (n, len, wid, lift, tilt, off, shade) => {
    for (let i = 0; i < n; i++) {
      const g = petal.clone(); g.scale(wid, 0.1, len); g.translate(0, 0, len * 0.95);
      g.rotateX(-tilt); g.rotateY((i / n) * TAU + off); g.translate(0, lift, 0);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(shade), 3)); parts.push(g);
    }
  };
  add(7, 0.5, 0.2, 0.0, 0.32, 0, 1); add(6, 0.38, 0.17, 0.05, 0.5, 0.4, 0.96);
  const eye = new THREE.SphereGeometry(0.13, 8, 6); eye.translate(0, 0.07, 0);
  const col = new Float32Array(eye.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) { col[i] = 0.95; col[i + 1] = 0.9; col[i + 2] = 0.5; }
  eye.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(eye);
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
function petalGeo() {
  const ps = new THREE.Shape(); ps.moveTo(0, 0); ps.bezierCurveTo(0.03, 0.01, 0.035, 0.05, 0, 0.065); ps.bezierCurveTo(-0.035, 0.05, -0.03, 0.01, 0, 0);
  const pg = new THREE.ShapeGeometry(ps, 5), a = pg.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getX(i) ** 2 * 8 - a.getY(i) * 0.15);
  pg.computeVertexNormals(); pg.translate(0, -0.03, 0); return pg;
}

function props() {
  const leafMap = leafTexture();
  const jasMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xfff6e8, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), emissive: 0x2b241a, emissiveIntensity: 0.8, side: THREE.DoubleSide });
  const marMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffcf70), emissive: 0x2a1204, emissiveIntensity: 0.5 });
  return {
    jasGeo: jasmineGeo(), marGeo: marigoldGeo(0.055), jasMat, marMat,
    leafGeo: leafGeo(), leafMat: new THREE.MeshPhysicalMaterial({ map: leafMap, color: 0xc8dcb8, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.5, side: THREE.DoubleSide, emissive: 0x0a2205, emissiveMap: leafMap, emissiveIntensity: 0.35 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a850, metalness: 1, roughness: 0.3 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe3b24c, metalness: 1, roughness: 0.22 }),
  };
}

/* ---- flames: teardrop billboards, flickering, with a blue root; bloom does the glow ---- */
function flameMat(seed = Math.random() * 10) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0 }, seed: { value: seed } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: VERT,
    fragmentShader: `uniform float t, k, seed; varying vec2 vUv;
      void main(){ vec2 p = vUv - vec2(.5, 0.); float y = p.y;
        float fl = sin(t * 13. + seed) * .5 + sin(t * 27. + seed * 3.) * .3 + sin(t * 5.3 + seed) * .4;
        p.x += sin(y * 7. - t * 10. + seed) * .035 * y + fl * .025 * y * y;
        float w = .2 * pow(sin(3.14159 * pow(clamp(y * (1. + fl * .06), 0., 1.), .62)), .85) * (1. - .25 * y);
        float d = abs(p.x) / max(w, 1e-3);
        float shape = smoothstep(1., .5, d) * smoothstep(.0, .07, y) * smoothstep(1., .72, y);
        vec3 c = mix(vec3(1., .97, .88), vec3(1., .62, .2), smoothstep(.15, .8, d) + y * .25);
        c = mix(c, vec3(.95, .3, .04), smoothstep(.7, 1., d));
        c = mix(c, vec3(.2, .35, 1.), smoothstep(.22, .0, y) * smoothstep(.25, 1., d) * .8);
        float a = shape * k; gl_FragColor = vec4(c * a * 3., a); }`,
  });
}
function flame(w, h) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, flameMat()); m.renderOrder = 10; return m; }

/** Standing brass lamp (kuthuvilakku / deepam) with five wicks. */
function deepam(M, { scale = 1, lit = 0 } = {}) {
  const g = new THREE.Group(), H = 1.37;
  const prof = [[0, 0], [0.17, 0], [0.18, 0.02], [0.17, 0.04], [0.13, 0.06], [0.1, 0.1], [0.045, 0.16], [0.035, 0.24], [0.055, 0.28], [0.035, 0.32], [0.03, 0.62], [0.05, 0.66], [0.03, 0.7], [0.03, 0.95], [0.065, 1.0], [0.04, 1.04], [0.035, 1.2], [0.09, 1.26], [0.16, 1.31], [0.2, 1.36], [0.19, 1.4], [0.15, 1.375], [0.0, 1.36]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), M.brass); body.castShadow = body.receiveShadow = true; g.add(body);
  const flames = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, f = flame(0.1, 0.25); f.position.set(Math.cos(a) * 0.165, H + 0.02, Math.sin(a) * 0.165); f.material.uniforms.seed.value = i * 2.3; g.add(f); flames.push(f);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.03, 6), new THREE.MeshStandardMaterial({ color: 0x1a0c04, roughness: 1 })); wick.position.set(Math.cos(a) * 0.165, H + 0.015, Math.sin(a) * 0.165); g.add(wick);
  }
  const oil = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.19, 40), new THREE.MeshPhysicalMaterial({ color: 0x5a3a0a, roughness: 0.06, clearcoat: 1, metalness: 0.1, side: THREE.DoubleSide })); oil.rotation.x = -Math.PI / 2; oil.position.y = H - 0.005; g.add(oil);
  const light = new THREE.PointLight(0xffa04a, 0, 9, 1.6); light.position.y = H + 0.2; g.add(light);
  g.scale.setScalar(scale); g.userData = { flames, light, k: lit, base: 4, kind: 'lamp' };
  return g;
}

function fitModel(root, { height, width, bottom = true } = {}) {
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s = height ? height / size.y : width / Math.max(size.x, size.z);
  const wrap = new THREE.Group(); root.position.set(-c.x, bottom ? -box.min.y : -c.y, -c.z); wrap.add(root); wrap.scale.setScalar(s);
  wrap.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
  const outer = new THREE.Group(); outer.add(wrap); return outer;
}

/** Brass kalasam: pot, mango-leaf fan, a coconut in husk on the mouth. */
function kalasam(M, pot, hessian, h = 0.5) {
  const g = new THREE.Group(), p = fitModel(pot.clone(true), { height: h }); g.add(p);
  for (let k = 0; k < 9; k++) {
    const l = new THREE.Mesh(M.leafGeo, M.leafMat); l.scale.setScalar(rnd(1.25, 1.6)); l.rotation.order = 'YXZ';
    l.rotation.set(Math.PI - rnd(0.7, 1.25), (k / 9) * TAU + rnd(-0.12, 0.12), rnd(-0.15, 0.15)); l.position.set(0, h * 0.93, 0); l.castShadow = true; g.add(l);
  }
  const cm = hessian.clone(); cm.color = new THREE.Color(0xb08a5a);
  const co = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), cm); co.scale.y = 1.14; co.position.y = h * 1.02 + 0.05; co.castShadow = true; g.add(co);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 10), cm); tuft.position.y = h * 1.02 + 0.05 + 0.115; g.add(tuft);
  const ring = new THREE.InstancedMesh(M.marGeo, M.marMat, 18), m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; ring.setMatrixAt(i, m4.compose(new THREE.Vector3(Math.cos(a) * 0.13, h * 0.72, Math.sin(a) * 0.13), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))), new THREE.Vector3(1, 1, 1))); ring.setColorAt(i, col.setHex(i % 2 ? 0xf29418 : 0xf5be18)); }
  g.add(ring); return g;
}

/* ---- strings of flowers hanging in curtains ---- */
/** xs: x of each strand. drop(s): hang length. update(fn): fn(strand, h, out) writes the offset of the flower at height fraction h. */
function curtain(parent, M, { xs, top, drop, z = 0, step = 0.064, marigold = (s, j) => s % 6 === 3 && j % 2 === 0, size = 0.037 }) {
  const strands = xs.map((x, s) => ({ x, s, m: Math.max(3, Math.floor((typeof drop === 'function' ? drop(s, x) : drop) / step)), ph: rnd(0, TAU), zj: rnd(-0.03, 0.03), yo: rnd(0, step), rank: 0 }));
  const flowers = []; let nJ = 0, nM = 0;
  strands.forEach((st) => { for (let j = 0; j < st.m; j++) { const mar = marigold(st.s, j); flowers.push({ st, j, mar, idx: mar ? nM++ : nJ++, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.5, 0.5), rnd(0, TAU), rnd(-0.5, 0.5))), sc: size * rnd(0.85, 1.15) * (mar ? 1.25 : 1) }); } });
  const jas = new THREE.InstancedMesh(M.jasGeo, M.jasMat, nJ), mar = new THREE.InstancedMesh(M.marGeo, M.marMat, Math.max(1, nM)), col = new THREE.Color();
  jas.frustumCulled = mar.frustumCulled = false; jas.castShadow = mar.castShadow = !MOBILE;
  flowers.forEach((f) => { if (f.mar) mar.setColorAt(f.idx, col.setHex([0xf29418, 0xf5be18, 0xe8661a][f.idx % 3])); });
  const segs = strands.reduce((a, s) => a + s.m - 1, 0), lp = new Float32Array(segs * 6), lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const line = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x4a6a2a })); line.frustumCulled = false;
  parent.add(jas, mar, line);
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), out = new THREE.Vector3(), one = new THREE.Vector3(), pos = strands.map((s) => Array.from({ length: s.m }, () => new THREE.Vector3()));
  function update(fn) {
    let li = 0;
    for (const f of flowers) {
      const st = f.st, h = f.j / (st.m - 1), P = pos[st.s][f.j]; out.set(0, 0, 0); fn(st, h, out);
      P.set(st.x + out.x, top - f.j * step - st.yo + out.y, z + st.zj + out.z);
      (f.mar ? mar : jas).setMatrixAt(f.idx, m4.compose(P, f.q, one.setScalar(f.sc)));
    }
    for (const st of strands) for (let j = 0; j < st.m - 1; j++) { const a = pos[st.s][j], b = pos[st.s][j + 1]; lp.set([a.x, a.y, a.z, b.x, b.y, b.z], li); li += 6; }
    jas.instanceMatrix.needsUpdate = mar.instanceMatrix.needsUpdate = true; if (mar.instanceColor) mar.instanceColor.needsUpdate = true; lg.attributes.position.needsUpdate = true;
  }
  return { strands, update, jas, mar, line };
}

/** A string of mango leaves and marigolds along a curve: the toranam. */
function toranam(parent, M, curve, { spacing = 0.085, every = 6 } = {}) {
  const len = curve.getLength(), n = Math.floor(len / spacing), nf = Math.floor(n / every);
  const leaves = new THREE.InstancedMesh(M.leafGeo, M.leafMat, n * 2), fl = new THREE.InstancedMesh(M.marGeo, M.marMat, nf + 1), col = new THREE.Color();
  leaves.castShadow = fl.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, p = curve.getPointAt(u);
    for (let k = 0; k < 2; k++) { s.setScalar(rnd(0.9, 1.3)); e.set(rnd(-0.25, 0.25), rnd(-0.5, 0.5), (k ? 1 : -1) * rnd(0.18, 0.5)); leaves.setMatrixAt(i * 2 + k, m4.compose(v.copy(p).add(new THREE.Vector3(0, -0.015, rnd(-0.01, 0.01))), q.setFromEuler(e), s)); }
    if (i % every === 0) { const j = i / every; fl.setMatrixAt(j, m4.compose(v.copy(p).add(new THREE.Vector3(0, -0.06, 0.03)), q.setFromEuler(e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))), s.setScalar(1.15))); fl.setColorAt(j, col.setHex(j % 2 ? 0xf29418 : 0xf5be18)); }
  }
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, Math.floor(len / 0.1)), 0.004, 5), new THREE.MeshStandardMaterial({ color: 0x4a3a1a, roughness: 0.9 }));
  parent.add(leaves, fl, cord); return { leaves, fl };
}

/* ---- petals thrown by the guest ---- */
function petalSystem(scene, N) {
  const mat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color(0xffd0d0) });
  const mesh = new THREE.InstancedMesh(petalGeo(), mat, N), col = new THREE.Color(), PCOL = [0xc8081e, 0xe81a3a, 0xf29418, 0xf5be18, 0xffffff, 0xf8f0e0];
  const st = Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }));
  st.forEach((_, i) => mesh.setColorAt(i, col.setHex(PCOL[i % PCOL.length]))); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh);
  let next = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), z = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    burst(at, n = 40, spread = 0.5) { for (let k = 0; k < n; k++) { const o = st[next]; next = (next + 1) % N; o.p.copy(at).add(s.set(rnd(-0.5, 0.5) * spread, rnd(0, 0.25) * spread, rnd(-0.5, 0.5) * spread)); o.v.set(rnd(-0.35, 0.35), rnd(0, 0.5), rnd(-0.35, 0.35)); o.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); o.w.set(rnd(-2.5, 2.5), rnd(-2.5, 2.5), rnd(-2.5, 2.5)); o.life = 1; } },
    update(dt, t, floor) {
      st.forEach((o, i) => {
        if (o.life <= 0) { mesh.setMatrixAt(i, z); return; }
        if (o.p.y > floor + 0.005) { o.v.y -= 1.1 * dt; o.v.multiplyScalar(0.982); o.v.x += Math.sin(t * 3 + i) * 0.02; o.v.z += Math.cos(t * 2.4 + i) * 0.02; o.p.addScaledVector(o.v, dt); o.r.x += o.w.x * dt; o.r.y += o.w.y * dt; o.r.z += o.w.z * dt; }
        else { o.p.y = floor + 0.005; o.r.x = -Math.PI / 2; o.life -= dt * 0.05; }
        mesh.setMatrixAt(i, m4.compose(o.p, q.setFromEuler(o.r), s.setScalar(Math.min(1, o.life * 4))));
      }); mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---- muggu: white rice-flour kolam inside a kumkum and turmeric border, on the floor ---- */
function muggu(size = 1024) {
  const [c, g] = canvas2d(size), C = size / 2, S = size / 1024; g.translate(C, C);
  const stroke = (col, w) => { g.strokeStyle = col; g.lineWidth = w * S; g.lineCap = g.lineJoin = 'round'; };
  // border bands: kumkum, turmeric
  g.fillStyle = '#e7a417'; g.beginPath(); g.arc(0, 0, 500 * S, 0, TAU); g.fill(); g.fillStyle = '#b3121f'; g.beginPath(); g.arc(0, 0, 470 * S, 0, TAU); g.fill();
  g.fillStyle = '#e7a417'; g.beginPath(); g.arc(0, 0, 440 * S, 0, TAU); g.fill(); g.fillStyle = '#5a2a14'; g.beginPath(); g.arc(0, 0, 424 * S, 0, TAU); g.fill();
  stroke('#fbf6ea', 7); // scalloped ring
  for (let i = 0; i < 24; i++) { g.save(); g.rotate((i / 24) * TAU); g.beginPath(); g.arc(0, -400 * S, 52 * S, Math.PI * 1.02, Math.PI * 1.98); g.stroke(); g.restore(); }
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(Math.cos(a) * 338 * S, Math.sin(a) * 338 * S, 6 * S, 0, TAU); g.fill(); }
  const petals = (n, r0, r1, w) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); g.beginPath(); g.moveTo(r0, 0); g.quadraticCurveTo((r0 + r1) / 2, w, r1, 0); g.quadraticCurveTo((r0 + r1) / 2, -w, r0, 0); g.stroke(); g.restore(); } };
  stroke('#fbf6ea', 7); petals(16, 230 * S, 330 * S, 54 * S); stroke('#f2cf68', 6); petals(16, 250 * S, 320 * S, 28 * S);
  stroke('#fbf6ea', 7); petals(12, 110 * S, 224 * S, 48 * S); g.beginPath(); g.arc(0, 0, 226 * S, 0, TAU); g.stroke();
  stroke('#f2cf68', 6); g.beginPath(); g.arc(0, 0, 100 * S, 0, TAU); g.stroke();
  stroke('#fbf6ea', 7); g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + Math.PI / 16, r = i % 2 ? 40 * S : 92 * S; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke();
  g.fillStyle = '#b3121f'; g.beginPath(); g.arc(0, 0, 16 * S, 0, TAU); g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  // powder grain
  const img = g.getImageData(0, 0, size, size), d = img.data;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = 0.8 + Math.random() * 0.3; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; if (Math.random() < 0.05) d[i + 3] *= 0.5; }
  g.putImageData(img, 0, 0);
  const t = srgb(c); return t;
}

/* ================================================================ the mandapam */

/** Pillars, platform, canopy, toranam, hanging lamps, standing lamps and kalasams. Returns what the scene needs to animate. */
function pavilion(scene, M, K, { W = 3.8, D = 3.2, H = 3.4, back = false, lanternLights = !MOBILE } = {}) {
  const top = 0.36, g = new THREE.Group(); scene.add(g);
  // platform and steps
  const plat = new THREE.Mesh(new RoundedBoxGeometry(2 * W + 1.1, top, 2 * D + 1.1, 3, 0.03), K.marble); plat.position.y = top / 2; plat.castShadow = plat.receiveShadow = true; g.add(plat);
  const step = new THREE.Mesh(new RoundedBoxGeometry(2 * W - 1.2, 0.18, 0.5, 3, 0.02), K.marble); step.position.set(0, 0.09, D + 0.85); step.castShadow = step.receiveShadow = true; g.add(step);
  const rg = new THREE.Mesh(new THREE.CircleGeometry(Math.min(W, D) * 0.58, 96), new THREE.MeshStandardMaterial({ map: muggu(), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); rg.rotation.x = -Math.PI / 2; rg.position.y = top + 0.003; rg.receiveShadow = true; g.add(rg);
  // turned wooden pillars
  const prof = [[0.2, 0], [0.2, 0.08], [0.15, 0.12], [0.15, 0.2], [0.12, 0.24], [0.1, 0.4], [0.13, 0.46], [0.1, 0.52], [0.092, H * 0.5], [0.12, H * 0.5 + 0.06], [0.092, H * 0.5 + 0.12], [0.1, H - 0.5], [0.14, H - 0.38], [0.12, H - 0.3], [0.17, H - 0.2], [0.21, H - 0.1], [0.21, H]].map(([x, y]) => new THREE.Vector2(x, y));
  const colGeo = new THREE.LatheGeometry(prof, 36), zs = [-D, 0, D], pillars = [];
  for (const sx of [-1, 1]) for (const z of zs) {
    const c = new THREE.Mesh(colGeo, K.wood); c.position.set(sx * W, top, z); c.castShadow = c.receiveShadow = true; g.add(c); pillars.push(c);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.14, 0.5, 2, 0.02), K.wood); cap.position.set(sx * W, top + H + 0.07, z); cap.castShadow = true; g.add(cap);
  }
  const beamY = top + H + 0.19;
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.24, 2 * D + 0.6, 2, 0.02), K.wood); b.position.set(sx * W, beamY, 0); b.castShadow = true; g.add(b); }
  for (const z of zs) { const b = new THREE.Mesh(new RoundedBoxGeometry(2 * W + 0.6, 0.2, 0.2, 2, 0.02), K.wood); b.position.set(0, beamY, z); b.castShadow = true; g.add(b); }
  // canopy: crimson jacquard sagging between the beams, gold border
  const cw = 2 * W + 0.8, cd = 2 * D + 0.8, cg = new THREE.PlaneGeometry(cw, cd, 40, 40); cg.rotateX(Math.PI / 2);
  const cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i) / (cw / 2), z = cp.getZ(i) / (cd / 2); cp.setY(i, -0.35 * (1 - x * x) * (1 - z * z) + Math.sin(x * 8) * Math.sin(z * 8) * 0.012); }
  cg.computeVertexNormals();
  const canopy = new THREE.Mesh(cg, K.canopy); canopy.position.y = beamY + 0.12; canopy.castShadow = canopy.receiveShadow = true; g.add(canopy);
  for (const [x, z, w, d] of [[0, -cd / 2, cw, 0.07], [0, cd / 2, cw, 0.07], [-cw / 2, 0, 0.07, cd], [cw / 2, 0, 0.07, cd]]) { const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), M.gold); e.position.set(x, beamY + 0.1, z); g.add(e); }
  if (back) { // fabric backdrop with a gold frame behind the dais
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 0.6, H + 0.2), K.backdrop); bd.position.set(0, top + (H + 0.2) / 2, -D - 0.35); bd.receiveShadow = true; g.add(bd);
    for (const [x, y, w, h] of [[0, top + H + 0.1, 2 * W + 0.7, 0.08], [-W - 0.3, top + H / 2, 0.08, H], [W + 0.3, top + H / 2, 0.08, H]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), M.gold); f.position.set(x, y, -D - 0.34); g.add(f); }
  }
  // toranam along the front beam and both sides, in scallops
  const tY = beamY - 0.1, fronts = [];
  const scallops = (x0, z0, x1, z1, n, sag) => { const pts = []; for (let i = 0; i <= n * 8; i++) { const u = i / (n * 8), s = Math.abs(Math.sin(u * n * Math.PI)); pts.push(new THREE.Vector3(x0 + (x1 - x0) * u, tY - sag * s, z0 + (z1 - z0) * u)); } return new THREE.CatmullRomCurve3(pts); };
  toranam(g, M, scallops(-W, D + 0.12, W, D + 0.12, 4, 0.34)); toranam(g, M, scallops(-W, -D - 0.12, W, -D - 0.12, 4, 0.34), { every: 7 });
  toranam(g, M, scallops(-W - 0.12, D, -W - 0.12, -D, 3, 0.3)); toranam(g, M, scallops(W + 0.12, D, W + 0.12, -D, 3, 0.3));
  // jasmine valance along the front and gathered curtains at the corner pillars
  const front = curtain(g, M, { xs: Array.from({ length: Math.round(2 * W / 0.1) }, (_, i) => -W + 0.05 + i * 0.1), top: beamY - 0.12, drop: (s) => 0.9 + 0.35 * Math.abs(Math.sin(s * 0.28)), z: D + 0.1 });
  const corners = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * (W - 0.35), cz = sz * (D + 0.1);
    corners.push(curtain(g, M, { xs: Array.from({ length: 11 }, (_, i) => cx + (i - 5) * 0.075), top: beamY - 0.12, drop: (s) => 3.1 + Math.sin(s * 1.7) * 0.12, z: cz, marigold: (s, j) => s % 5 === 2 && j % 2 === 0 }));
  }
  // hanging brass diya lanterns (Poly Haven)
  const lanterns = [], lights = [];
  for (const [x, z] of [[-W * 0.5, D * 0.55], [W * 0.5, D * 0.55], [-W * 0.5, -D * 0.5], [W * 0.5, -D * 0.5]]) {
    const l = K.lantern.clone(true); l.traverse((o) => {
      if (!o.isMesh) return; o.castShadow = true; const n = o.material.name || '';
      if (n.endsWith('_flame')) { o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.9) }); o.castShadow = false; }
      else if (n.endsWith('_glass')) { o.material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.18, metalness: 0, depthWrite: false }); o.castShadow = false; }
    });
    const f = fitModel(l, { height: 1.05, bottom: false }); f.position.set(x, beamY + 0.05 - 0.525, z); g.add(f); lanterns.push(f);
    if (lanternLights) { const pl = new THREE.PointLight(0xffa050, 0, 6, 2); pl.position.set(x, beamY - 0.8, z); g.add(pl); lights.push(pl); }
  }
  // standing lamps and kalasams
  const lamps = [], pots = [];
  for (const sx of [-1, 1]) {
    const d = deepam(M, { scale: 1.05 }); d.position.set(sx * Math.min(W - 0.9, 2.3), top, Math.min(D * 0.45, 1.5)); g.add(d); lamps.push(d);
    const k = kalasam(M, K.pot, K.hessian, 0.5); k.position.set(sx * Math.min(W - 0.9, 2.3), top, -Math.min(D * 0.5, 1.6)); g.add(k); pots.push(k);
  }
  return { group: g, top, beamY, lamps, lights, lanterns, front, corners, W, D, H };
}

/** Flicker every lamp toward `k` (0 dark, 1 lit) and face flames to the camera. */
function tendLamps(lamps, cam, t, boostOf = () => 0) {
  const w = new THREE.Vector3();
  lamps.forEach((d, i) => {
    const u = d.userData, k = u.k, fl = 0.9 + Math.sin(t * 17 + i) * 0.06 + Math.sin(t * 7.3 + i * 2) * 0.05, boost = boostOf(d, i);
    u.light.intensity = k * (u.base + boost * 14) * fl;
    u.flames.forEach((f) => { f.material.uniforms.k.value = k * (1 + boost * 0.3); f.material.uniforms.t.value = t; f.getWorldPosition(w); f.rotation.y = Math.atan2(cam.position.x - w.x, cam.position.z - w.z) - f.parent.rotation.y; });
  });
}

/* ================================================================ materials shared by the hall and the ceremony */

async function hallKit(r, L) {
  const [marble, wood, jacq, hess, pot, lantern, sand] = await Promise.all([
    pbr(L, 'marble_01', 0.5, { color: 0xe0c6a2, roughness: 0.62 }),
    pbr(L, 'dark_wood', 1, { color: 0x9a6a46 }),
    pbr(L, 'quatrefoil_jacquard_fabric', 1, { color: 0xffffff, side: THREE.DoubleSide }),
    pbr(L, 'hessian_230', 1),
    L.gltf.loadAsync(`${A}models/brass_pot_01/brass_pot_01.gltf`),
    L.gltf.loadAsync(`${A}models/brass_diya_lantern/model.gltf`),
    pbr(L, 'coast_sand_01', 16, { color: 0xd8c0a0 }),
  ]);
  retile(wood, 1, 3);
  const canopy = variant(jacq, 7, 6, { color: new THREE.Color(0xd8a0a0) });
  const backdrop = variant(jacq, 6, 3, { color: new THREE.Color(0xe8b0a0) });
  return { marble, wood, canopy, backdrop, hessian: hess, pot: pot.scene, lantern: lantern.scene, sand, jacq };
}

/* ================================================================ gate */

export async function gate(canvas, { onProgress, onPart } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.05, 220);
  const [S, wood, bark, sand, tiles, hess, pot] = await Promise.all([
    skyKit(r, L), pbr(L, 'dark_wood', 1, { color: 0x9a6a46 }), pbr(L, 'palm_tree_bark', 1, { color: 0xc2d49a }), pbr(L, 'coast_sand_01', 18, { color: 0xd8c0a0 }),
    pbr(L, 'terracotta_floor_tiles', 1, { color: 0xe8b898 }), pbr(L, 'hessian_230', 1), L.gltf.loadAsync(`${A}models/brass_pot_01/brass_pot_01.gltf`),
  ]);
  const M = props(); retile(bark, 2, 4); retile(wood, 1, 1);
  const sun = setSky(scene, S, { az: 0.18, bg: 1.3, env: 0.75, lift: 0.1 });
  scene.fog = new THREE.FogExp2(0xd6a98a, 0.008);
  const sunL = new THREE.DirectionalLight(0xffb070, 4.2); sunL.position.copy(sun).multiplyScalar(30); sunL.castShadow = true;
  Object.assign(sunL.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 70 }); sunL.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.03; sunL.shadow.radius = 3; scene.add(sunL);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.9); fill.position.set(-4, 6, 10); scene.add(fill);

  ground(scene, sand, 90);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 40), retile(tiles, 3, 30)); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.006, -4); path.receiveShadow = true; scene.add(path);
  const kol = new THREE.Mesh(new THREE.CircleGeometry(1.5, 80), new THREE.MeshStandardMaterial({ map: muggu(), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); kol.rotation.x = -Math.PI / 2; kol.position.set(0, 0.012, 2.1); kol.receiveShadow = true; scene.add(kol);

  // banana stems with leaves
  const bananaMat = new THREE.MeshStandardMaterial({ map: bananaTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, emissive: 0x0e2a06, emissiveIntensity: 0.6 }); bananaMat.emissiveMap = bananaMat.map;
  const leafG = bananaLeafGeo();
  const stem = (x, z, h, lean) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 28, 10, true), bark); m.position.y = h / 2; m.castShadow = m.receiveShadow = true; g.add(m);
    for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(leafG, bananaMat); l.position.y = h - 0.02; l.rotation.y = (k / 7) * TAU + rnd(-0.2, 0.2) + lean; l.scale.setScalar(rnd(0.85, 1.2)); l.castShadow = true; g.add(l); }
    scene.add(g); return g;
  };
  const stems = [stem(-1.75, 0, 3.1, 0), stem(1.75, 0, 3.1, 1), stem(-2.25, -0.3, 2.5, 2), stem(2.25, -0.3, 2.5, 3), stem(-2.1, 0.4, 2.1, 0.5), stem(2.1, 0.4, 2.1, 1.5)];
  // kalasams at the foot of the stems
  for (const sx of [-1, 1]) { const k = kalasam(M, pot.scene, hess, 0.55); k.position.set(sx * 1.35, 0, 0.9); scene.add(k); }
  // beam, toranam of mango leaves, marigold pendants
  const beam = new THREE.Mesh(new RoundedBoxGeometry(3.8, 0.1, 0.1, 2, 0.02), wood); beam.position.set(0, 3.12, 0); beam.castShadow = true; scene.add(beam);
  const pts = []; for (let i = 0; i <= 36; i++) { const u = i / 36, s = Math.abs(Math.sin(u * 3 * Math.PI)); pts.push(new THREE.Vector3(-1.75 + 3.5 * u, 3.08 - 0.22 * s, 0.07)); }
  toranam(scene, M, new THREE.CatmullRomCurve3(pts), { spacing: 0.075, every: 5 });
  const pend = curtain(scene, M, { xs: [-1.17, -0.58, 0, 0.58, 1.17].map((x) => x), top: 3.0, drop: 0.3, z: 0.12, marigold: () => true, size: 0.034 }); pend.update(() => {});

  // the jasmine curtain
  const N = 52, half = 1.58, xs = Array.from({ length: N }, (_, i) => -half + (i + 0.5) * (2 * half / N));
  const cur = curtain(scene, M, { xs, top: 3.02, drop: (s) => 2.62 + Math.sin(s * 2.3) * 0.08, z: 0, step: 0.062, marigold: (s, j) => s % 6 === 3 && j % 2 === 0 });
  cur.strands.forEach((st) => (st.rank = Math.abs(st.x) / half));
  // light on the curtain from in front, as if a lamp were held up
  const lampFill = new THREE.PointLight(0xffc890, 5, 9, 2); lampFill.position.set(0.6, 1.9, 3.6); scene.add(lampFill);

  const post = composer(r, scene, cam, { bloom: [0.55, 0.65, 0.85], dof: { focus: 7, aperture: 0.00025, maxblur: 0.004 }, grade: { tint: new THREE.Color(1.05, 0.99, 0.92), lift: new THREE.Color(0.018, 0.008, 0.02), vig: 0.95 } });
  const pointer = { x: 0, y: 0, wx: 0, on: 0, vx: 0 }, ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  let part = 0, drag = false, lastX = 0, opening = false, openT = 0, resolveDone, raf = 0, t0 = performance.now(), locked = false;
  const setNdc = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); pointer.on = 1; };
  const onMove = (e) => {
    setNdc(e);
    if (drag && !locked) { part = clamp(part + Math.abs(e.clientX - lastX) / (canvas.clientWidth * 0.5) + Math.abs(e.movementY || 0) / (canvas.clientHeight * 3)); lastX = e.clientX; }
  };
  const down = (e) => { drag = true; lastX = e.clientX; setNdc(e); try { canvas.setPointerCapture(e.pointerId); } catch {} };
  const up = () => { drag = false; };
  canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => (pointer.on = 0));
  let pAmt = 0; const done = new Promise((res) => (resolveDone = res));

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, dt = 1 / 60;
    cam.fov = aspect < 0.8 ? 62 : 40; cam.updateProjectionMatrix();
    if (!drag && !opening) part = Math.max(0, part - dt * 0.18);
    if (opening) part = Math.min(1, part + dt * 0.7);
    if (part >= 0.985 && !opening) { opening = true; locked = true; }
    const q = smooth(part), portrait = aspect < 0.8, back = portrait ? 4.2 : 0;
    // camera: settles in, then walks through the gate once the curtain is open
    const intro = 1 - (1 - Math.min(1, t / 3.2)) ** 3;
    if (opening && part >= 0.97) openT = Math.min(1, openT + dt / 2.6);
    const walk = smooth(openT);
    cam.position.set(pointer.x * 0.35 * (1 - walk), 1.62 - pointer.y * 0.12, lerp3(13 + back, 9.4 + back, intro) - walk * (12.5 + back));
    cam.lookAt(0, 1.72 - walk * 0.15, -4 - walk * 6);
    if (post.bok) post.bok.uniforms.focus.value = Math.max(2, cam.position.z - 0.0 - (walk ? 0 : 0));
    r.toneMappingExposure = 0.9 + walk * walk * 0.25;
    scene.environmentIntensity = 0.75 + walk * 0.2;
    // pointer on the curtain plane
    ray.setFromCamera(ndc, cam); ray.ray.intersectPlane(plane, hit); const wx = hit ? hit.x : 0; pointer.vx += (wx - pointer.wx - pointer.vx) * 0.2; pointer.wx = wx; pAmt += (pointer.on - pAmt) * 0.1;
    cur.update((st, h, out) => {
      const side = st.x < 0 ? -1 : 1, gx = side * (1.5 - 0.34 * (1 - Math.abs(st.x) / half)), qh = clamp((q - 0.22 * h) / (1 - 0.22 * h));
      let dx = (gx - st.x) * smooth(qh);
      dx += Math.sin(t * 1.1 + st.ph + h * 2) * 0.012 * h + Math.sin(t * 2.3 + st.ph * 2) * 0.004 * h;
      const d = st.x + dx - pointer.wx, infl = Math.exp(-((d / 0.3) ** 2)) * pAmt * (1 - q);
      dx += Math.sign(d || 1) * 0.2 * infl * h ** 1.4;
      out.x = dx; out.z = Math.cos(t * 0.9 + st.ph) * 0.01 * h + infl * 0.05 * h + smooth(qh) * st.rank * 0.12 * (1 - h * 0.3) * (st.s % 2 ? 1 : -0.5);
      out.y = Math.abs(dx) * -0.01 * h;
    });
    stems.forEach((g, i) => (g.rotation.z = Math.sin(t * 0.7 + i) * 0.004));
    onPart?.(part);
    post.grade.uniforms.t.value = t;
    post.c.render();
    if (walk >= 1 && resolveDone) { resolveDone(); resolveDone = null; }
  }
  raf = requestAnimationFrame(frame);
  return {
    open() { opening = true; locked = true; return done; }, done,
    get part() { return part; },
    dispose() { cancelAnimationFrame(raf); canvas.removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}
const lerp3 = (a, b, t) => a + (b - a) * t;

/* ================================================================ hall */

const HALL_KEYS = [ // p, camera, target
  [0.0, [0.6, 1.75, 12.5], [0, 3.4, -2]],
  [0.35, [0.2, 1.65, 7.4], [0, 1.9, -1.2]],
  [0.7, [-1.4, 1.35, 3.6], [0.6, 1.15, -1.6]],
  [1.0, [-2.9, 1.55, 2.6], [2.2, 1.65, -4.5]],
];
function rig(keys, p, out, look) {
  let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], u = smooth((p - a[0]) / (b[0] - a[0]));
  out.set(...a[1]).lerp(new THREE.Vector3(...b[1]), u); look.set(...a[2]).lerp(new THREE.Vector3(...b[2]), u);
}

export async function hall(canvas, { onChime, onProgress } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  const [S, K] = await Promise.all([skyKit(r, L), hallKit(r, L)]); const M = props();
  const sun = setSky(scene, S, { az: -0.22, bg: 1.0, env: 0.8, lift: 0.14 });
  scene.fog = new THREE.FogExp2(0xd6a98a, 0.007);
  const sunL = new THREE.DirectionalLight(0xffa860, 4.4); sunL.position.copy(sun).multiplyScalar(30); sunL.castShadow = true;
  Object.assign(sunL.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 70 }); sunL.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.03; sunL.shadow.radius = 3; scene.add(sunL);
  const fill = new THREE.DirectionalLight(0xa8b8ff, 1.1); fill.position.set(-5, 6, 12); scene.add(fill);
  ground(scene, K.sand, 100);
  const P = pavilion(scene, M, K, { W: 3.8, D: 3.2 });
  const petals = petalSystem(scene, MOBILE ? 260 : 520);
  const post = composer(r, scene, cam, { ao: false, bloom: [0.4, 0.5, 1.0], dof: { focus: 8, aperture: 0.0003, maxblur: 0.005 }, grade: { tint: new THREE.Color(1.05, 0.99, 0.92), lift: new THREE.Color(0.02, 0.01, 0.025), vig: 1.0 } });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), wv = new THREE.Vector3(), la = new THREE.Vector3(), pointer = { x: 0, y: 0, wx: 0, on: 0 };
  let p = 0, active = true, raf = 0, t0 = performance.now(), last = t0, tilt = null, lastThrow = 0;
  const ndcOf = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); pointer.x = ndc.x * 0.5; pointer.y = -ndc.y * 0.5; pointer.on = 1; };
  const bursts = P.lamps.map(() => ({ b: 0 }));
  function pick(e) {
    ndcOf(e); ray.setFromCamera(ndc, cam);
    let best = -1, bd = 0.9; P.lamps.forEach((d, i) => { d.getWorldPosition(wv); wv.y += 1.3 * d.scale.y; const dd = ray.ray.distanceToPoint(wv); if (dd < bd) { bd = dd; best = i; } });
    if (best >= 0) { bursts[best].b = 1; onChime?.(best); return true; } return false;
  }
  const drop = (e, n) => { ndcOf(e); ray.setFromCamera(ndc, cam); const at = ray.ray.origin.clone().addScaledVector(ray.ray.direction, Math.min(6, cam.position.distanceTo(la) * 0.6)); at.y = Math.max(at.y, 2.2); petals.burst(at, n, 0.6); };
  canvas.addEventListener('pointerdown', (e) => { if (!pick(e)) drop(e, 30); lastThrow = performance.now(); });
  canvas.addEventListener('pointermove', (e) => { ndcOf(e); if (e.buttons && e.pointerType !== 'touch' && performance.now() - lastThrow > 70) { drop(e, 6); lastThrow = performance.now(); } });
  canvas.addEventListener('pointerleave', () => (pointer.on = 0));
  setTimeout(() => petals.burst(new THREE.Vector3(0, P.beamY - 0.4, 0.4), 160, 5), 600);

  function frame(now) {
    raf = requestAnimationFrame(frame); if (!active) return;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const portrait = aspect < 0.8; cam.fov = portrait ? 66 : 42; cam.updateProjectionMatrix();
    rig(HALL_KEYS, p, cam.position, la); if (portrait) cam.position.sub(la).multiplyScalar(1.4).add(la);
    const px = tilt ? tilt.x : pointer.x, py = tilt ? tilt.y : pointer.y;
    cam.position.x += px * 0.9; cam.position.y += -py * 0.45; cam.lookAt(la);
    if (post.bok) post.bok.uniforms.focus.value = cam.position.distanceTo(la) * 0.95;
    // dusk falls with scroll: the sun sinks into the sea of the picture's glow while the lamps take over
    const dusk = smooth(p * 1.1), litK = smooth((p - 0.12) / 0.3);
    sunL.intensity = 4.4 * (1 - dusk * 0.8); fill.intensity = 1.1 * (1 - dusk * 0.4);
    scene.backgroundIntensity = 1.0 - dusk * 0.6; scene.environmentIntensity = 0.8 - dusk * 0.45; r.toneMappingExposure = 1 + dusk * 0.35;
    post.grade.uniforms.lift.value.set(0.02 + dusk * 0.01, 0.01, 0.025 + dusk * 0.03);
    P.lamps.forEach((d) => (d.userData.k = litK)); bursts.forEach((b) => (b.b *= 0.985));
    tendLamps(P.lamps, cam, t, (d, i) => bursts[i].b);
    P.lights.forEach((l, i) => (l.intensity = litK * 1.8 * (0.92 + Math.sin(t * 15 + i * 2) * 0.06)));
    const sway = (st, h, out) => { out.x = Math.sin(t * 1.1 + st.ph + h * 2) * 0.014 * h; out.z = Math.cos(t * 0.9 + st.ph) * 0.01 * h; const d = st.x - (pointer.wx || 0); };
    P.front.update(sway); P.corners.forEach((c) => c.update(sway));
    petals.update(dt, t, P.top);
    post.grade.uniforms.t.value = t; post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return { setProgress(v) { p = v; }, setActive(v) { active = v; if (v) last = performance.now(); }, setTilt(v) { tilt = v; }, dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); } };
}

/* ================================================================ ceremony */

/** The tera: hangs from the rod; whatever length the rod has lowered past the floor gathers in pleats in front of it. */
function makeCloth({ cols = 26, rows = 48, w, h, z0 }) {
  const n = cols * rows, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i; uv.set([i / (cols - 1), 1 - j / (rows - 1)], k * 2);
    if (i < cols - 1 && j < rows - 1) idx.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  function update(rodY, floor, t) {
    const hang = clamp(rodY - floor - 0.012, 0, h), pile = h - hang;
    for (let j = 0; j < rows; j++) {
      const s = (j / (rows - 1)) * h;
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1) - 0.5) * w, o = (j * cols + i) * 3, wr = Math.sin(x * 5.5 + s * 2.6 + t * 0.9) * 0.014 + Math.sin(x * 11 - s * 4 + t * 1.7) * 0.005;
        let y, z, xx = x;
        if (s <= hang) { y = rodY - s; z = z0 + wr * Math.min(1, s * 3) * (0.5 + 0.5 * Math.min(1, s)); }
        else {
          const r = s - hang, k = r / 0.15, f = Math.floor(k), ph = k - f, zig = ph < 0.5 ? ph * 2 : 2 - 2 * ph, lump = Math.min(1, pile * 3);
          y = floor + 0.012 + (zig * 0.06 + Math.sin(x * 7 + f * 1.9) * 0.018 * zig) * lump + Math.min(0.05, r * 0.3) * 0.5;
          z = z0 + 0.03 + r * 0.2 + zig * 0.025 + wr * 0.4; xx = x * (1 - Math.min(0.08, r * 0.1));
        }
        pos[o] = xx; pos[o + 1] = y; pos[o + 2] = z;
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  }
  return { geo, update };
}

function clothMap(K, W, H) {
  const [c, g] = canvas2d(768, Math.round(768 * H / W)), img = K.jacq.map.image;
  const tw = c.width / 3, th = tw; for (let y = 0; y < c.height; y += th) for (let x = 0; x < c.width; x += tw) g.drawImage(img, x, y, tw, th);
  g.fillStyle = 'rgba(210,50,80,.5)'; g.globalCompositeOperation = 'screen'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over';
  for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) { // small gold lotus buttas, offset every other row
    const cx = (x + 0.5 + (y % 2) * 0.5) * c.width / 10, cy = (y + 0.9) * c.height / 7.2; g.save(); g.translate(cx, cy); g.fillStyle = 'rgba(236,196,100,.85)';
    for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, -9, 3.4, 8, 0, 0, TAU); g.fill(); } g.beginPath(); g.arc(0, 0, 3.4, 0, TAU); g.fill(); g.restore(); }
  const gold = (x, y, w, h) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#a77a2c'); gr.addColorStop(0.3, '#f2d57e'); gr.addColorStop(0.55, '#c8963a'); gr.addColorStop(1, '#8a601f'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  const b = c.height * 0.07; gold(0, 0, c.width, b * 0.6); gold(0, c.height - b, c.width, b); // top hem, bottom border
  g.fillStyle = '#f6e6a8'; for (let x = 6; x < c.width; x += 14) { g.beginPath(); g.moveTo(x, c.height - b); g.lineTo(x + 5, c.height - b * 0.55); g.lineTo(x + 10, c.height - b); g.fill(); }
  gold(0, c.height - b * 1.9, c.width, b * 0.25); gold(0, 0, b * 0.5, c.height); gold(c.width - b * 0.5, 0, b * 0.5, c.height);
  return srgb(c);
}

const CER_KEYS = [
  [0.0, [0.0, 1.5, 6.4], [0, 1.2, 0]],
  [0.14, [0.5, 1.42, 5.4], [0, 1.15, 0]],
  [0.42, [1.1, 1.25, 4.4], [0, 0.95, 0.1]],
  [0.58, [1.2, 1.1, 2.9], [0, 0.6, 0]],
  [0.72, [0.0, 2.2, 5.4], [0, 0.8, 0]],
  [0.86, [-0.4, 1.7, 4.6], [-0.2, 0.7, 0.3]],
  [1.0, [-0.25, 0.85, 2.75], [-0.55, 0.2, 1.2]],
];

export async function ceremony(canvas, { onStage, onDrop, onProgress } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 220);
  const [S, K, plateG, stoolG] = await Promise.all([skyKit(r, L), hallKit(r, L), L.gltf.loadAsync(`${A}models/carved_wooden_plate/carved_wooden_plate.gltf`), L.gltf.loadAsync(`${A}models/chinese_stool/chinese_stool.gltf`)]);
  const M = props();
  setSky(scene, S, { az: 0.5, bg: 0.1, env: 0.2 }); scene.fog = new THREE.FogExp2(0x0c0a14, 0.022);
  const moon = new THREE.DirectionalLight(0x7f90d8, 0.35); moon.position.set(-4, 7, -8); scene.add(moon);
  const fill = new THREE.DirectionalLight(0xffc890, 0.12); fill.position.set(2, 3, 9); scene.add(fill);
  ground(scene, K.sand, 100);
  const P = pavilion(scene, M, K, { W: 3.0, D: 2.5, back: true }), top = P.top;
  P.lamps.forEach((d) => { d.userData.k = 1; d.userData.base = 3.5; });
  const spot = new THREE.SpotLight(0xffd0a0, 30, 14, 0.5, 0.85, 1.6); spot.position.set(0.3, top + 3.0, 3.0); spot.target.position.set(0, top + 0.2, 0); spot.castShadow = true; spot.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); spot.shadow.bias = -0.0003; spot.shadow.normalBias = 0.02; scene.add(spot, spot.target);
  const dais = new THREE.PointLight(0xffb060, 1.2, 6, 1.8); dais.position.set(0, top + 1.2, 0.8); scene.add(dais);

  // the seats, each with a garland, the plate between them
  const seatH = 0.42, seats = [], garland = (cx, hues) => {
    const n = 34, jas = new THREE.InstancedMesh(M.jasGeo, M.jasMat, n), mar = new THREE.InstancedMesh(M.marGeo, M.marMat, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, rr = 0.2 + Math.sin(a * 2) * 0.015;
      jas.setMatrixAt(i, m4.compose(new THREE.Vector3(cx + Math.cos(a) * rr, top + seatH + 0.03, Math.sin(a) * rr), q.setFromEuler(new THREE.Euler(rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4))), s.setScalar(0.034)));
      mar.setMatrixAt(i, m4.compose(new THREE.Vector3(cx + Math.cos(a + 0.09) * (rr + 0.01), top + seatH + 0.055, Math.sin(a + 0.09) * (rr + 0.01)), q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))), s.setScalar(0.9))); mar.setColorAt(i, col.setHex(hues[i % hues.length])); }
    jas.castShadow = mar.castShadow = true; scene.add(jas, mar);
  };
  for (const sx of [-1, 1]) {
    const s = fitModel(stoolG.scene.clone(true), { height: seatH }); s.position.set(sx * 0.85, top, 0); s.rotation.y = rnd(-0.1, 0.1); scene.add(s); seats.push(s);
    garland(sx * 0.85, sx < 0 ? [0xf29418, 0xf5be18] : [0xe81a3a, 0xf29418]);
  }
  const plate = fitModel(plateG.scene.clone(true), { width: 0.5 }); plate.position.set(0, top, 0.05); scene.add(plate);
  const plateTop = top + new THREE.Box3().setFromObject(plate).getSize(new THREE.Vector3()).y;
  const jaggery = new THREE.MeshPhysicalMaterial({ color: 0x5a3010, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.5 });
  for (const [x, z, s] of [[-0.085, 0.0, 1], [0.085, 0.03, 0.9]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 20), jaggery); m.scale.set(s, 0.62, s); m.position.set(x, plateTop + 0.01, 0.05 + z); m.castShadow = true; scene.add(m); }
  { const seed = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0025, 0.007, 2, 5), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.8 }), 70), m4 = new THREE.Matrix4(); for (let i = 0; i < 70; i++) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * 0.06; seed.setMatrixAt(i, m4.compose(new THREE.Vector3(0.0 + Math.cos(a) * d, plateTop + 0.004, 0.2 + Math.sin(a) * d * 0.7), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, rnd(0, 6), 0)), new THREE.Vector3(1, 1, 1))); } scene.add(seed); }

  // mangalsutra on a small tray: gold chain, black beads, two gold cups
  const tray = fitModel(plateG.scene.clone(true), { width: 0.42 }); tray.position.set(-0.55, top, 1.2); tray.traverse((o) => o.isMesh && (o.material = new THREE.MeshStandardMaterial({ color: 0xd9a850, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }))); scene.add(tray);
  const trayLight = new THREE.PointLight(0xffc880, 0, 3, 2); trayLight.position.set(-0.55, top + 0.5, 1.5); scene.add(trayLight);
  const trayTop = top + new THREE.Box3().setFromObject(tray).getSize(new THREE.Vector3()).y, ms = new THREE.Group(); ms.position.set(-0.55, trayTop + 0.004, 1.2); ms.scale.setScalar(2.2); scene.add(ms);
  {
    const pts = []; for (let i = -10; i <= 10; i++) { const a = i / 10 * 1.15; pts.push(new THREE.Vector3(Math.sin(a) * 0.13, 0.002, -Math.cos(a) * 0.12 + 0.07)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    ms.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.0022, 6), M.gold));
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0065, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.12, clearcoat: 1 }), 24), m4 = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) { const u = 0.1 + (i / 23) * 0.8; beads.setMatrixAt(i, m4.makeTranslation(...curve.getPointAt(u).toArray())); }
    ms.add(beads);
    for (const dx of [-0.017, 0.017]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 12, 0, TAU, 0, Math.PI / 2), M.gold); c.position.set(dx, 0.002, 0.075); c.scale.y = 0.6; c.castShadow = true; ms.add(c); }
    ms.children.forEach((c) => (c.castShadow = true));
  }

  // the tera: a silk cloth on a rod that slides down two poles
  const CW = 2.3, CH = 1.6, z0 = 0.62, RY0 = top + 1.95, RY1 = top + 0.12;
  const cloth = makeCloth({ w: CW, h: CH, z0 });
  const clothMat = new THREE.MeshPhysicalMaterial({ map: clothMap(K, CW, CH), roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0xffc0a0), sheenRoughness: 0.4, side: THREE.DoubleSide });
  const cm = new THREE.Mesh(cloth.geo, clothMat); cm.castShadow = cm.receiveShadow = true; cm.frustumCulled = false; scene.add(cm);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, CW + 0.18, 16), M.gold); rod.rotation.z = Math.PI / 2; rod.position.set(0, RY0, z0); rod.castShadow = true; scene.add(rod);
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.35, 16), M.brass); pole.position.set(sx * (CW / 2 + 0.12), top + 1.175, z0); pole.castShadow = true; scene.add(pole);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), M.gold); fin.position.set(sx * (CW / 2 + 0.12), top + 2.4, z0); fin.castShadow = true; scene.add(fin);
    const ball = fin.clone(); ball.scale.setScalar(0.5); ball.position.set(sx * (CW / 2 + 0.12), top + 0.03, z0); scene.add(ball);
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), M.gold); end.position.set(sx * (CW / 2 + 0.09), RY0, z0); end.userData.end = sx; scene.add(end); rod.userData.ends = (rod.userData.ends || []).concat(end);
  }

  // talambralu: turmeric and kumkum rice falling onto the dais
  const RN = MOBILE ? 700 : 1500, grains = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0085, 0.022, 2, 6), new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: new THREE.Color(0xffe0a0) }), RN);
  const rc = new THREE.Color(), RC = [0xf2b21a, 0xf2b21a, 0xf5c548, 0xe8921a, 0xf8e8c0, 0xc8281e]; for (let i = 0; i < RN; i++) grains.setColorAt(i, rc.setHex(RC[i % RC.length]).offsetHSL(rnd(-0.01, 0.01), 0, rnd(-0.05, 0.05)));
  grains.frustumCulled = false; grains.castShadow = true; grains.receiveShadow = true; scene.add(grains);
  const gs = Array.from({ length: RN }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), on: 0, rest: 0 }));
  const GX = 40, GZ = 30, heap = new Float32Array(GX * GZ), cellOf = (x, z) => [clamp(Math.floor(((x + 3) / 6) * GX), 0, GX - 1), clamp(Math.floor(((z + 2) / 5) * GZ), 0, GZ - 1)];
  let gnext = 0;
  function shower(x, z, n = 8, spread = 0.35) { for (let k = 0; k < n; k++) { const s = gs[gnext]; gnext = (gnext + 1) % RN; if (s.rest) { const [cx, cz] = cellOf(s.p.x, s.p.z); heap[cz * GX + cx] = Math.max(0, heap[cz * GX + cx] - 0.0006); } s.p.set(x + rnd(-spread, spread), top + rnd(2.3, 3.1), z + rnd(-spread, spread) * 0.7); s.v.set(rnd(-0.15, 0.15), rnd(-0.3, 0), rnd(-0.15, 0.15)); s.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); s.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); s.on = 1; s.rest = 0; } }

  // golden dust over the plate once the cloth is down
  const [dc, dg] = canvas2d(64); const dgr = dg.createRadialGradient(32, 32, 0, 32, 32, 32); dgr.addColorStop(0, 'rgba(255,235,190,1)'); dgr.addColorStop(1, 'rgba(255,190,90,0)'); dg.fillStyle = dgr; dg.fillRect(0, 0, 64, 64);
  const DN = MOBILE ? 80 : 180, dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) dp.set([rnd(-1.6, 1.6), top + rnd(0.1, 2.4), rnd(-0.9, 1.2)], i * 3);
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.05, color: 0xffd8a0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);
  const petals = petalSystem(scene, MOBILE ? 200 : 400);

  const post = composer(r, scene, cam, { ao: false, bloom: [0.42, 0.5, 0.92], dof: { focus: 5, aperture: 0.0004, maxblur: 0.006 }, grade: { tint: new THREE.Color(1.06, 0.99, 0.9), lift: new THREE.Color(0.02, 0.01, 0.035), vig: 1.05 } });

  let p = 0, dropDrag = 0, dropped = 0, active = true, raf = 0, t0 = performance.now(), last = t0, stage = -1, revealed = false, showerAuto = 0, held = false, hx = 0, hz = 0.2;
  const pointer = { x: 0, y: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(top + 2.6)), hit = new THREE.Vector3(), la = new THREE.Vector3(), tgt = new THREE.Vector3();
  const ndcOf = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); pointer.x = ndc.x * 0.5; pointer.y = -ndc.y * 0.5; };
  const aim = (e) => { ndcOf(e); ray.setFromCamera(ndc, cam); if (ray.ray.intersectPlane(plane, hit)) { hx = clamp(hit.x, -1.6, 1.6); hz = clamp(hit.z, -0.6, 1.0); } };
  let dragY = null;
  canvas.addEventListener('pointerdown', (e) => {
    ndcOf(e);
    if (dropped < 0.95) { if (e.pointerType !== 'touch') { dragY = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch {} } }
    else { held = true; aim(e); shower(hx, hz, 40, 0.3); }
  });
  canvas.addEventListener('pointermove', (e) => {
    ndcOf(e);
    if (dragY !== null) { dropDrag = clamp(dropDrag + (e.clientY - dragY) / (canvas.clientHeight * 0.45)); dragY = e.clientY; }
    else if (held && e.pointerType !== 'touch') aim(e);
  });
  const release = () => { dragY = null; held = false; };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);

  function frame(now) {
    raf = requestAnimationFrame(frame); if (!active) return;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const portrait = aspect < 0.8; cam.fov = portrait ? 62 : 40; cam.updateProjectionMatrix();
    const target = Math.max(dropDrag, smooth((p - 0.17) / 0.2)); dropped += (target - dropped) * Math.min(1, dt * 3);
    const ry = RY0 + (RY1 - RY0) * smooth(dropped);
    rod.position.y = ry; rod.userData.ends.forEach((e) => (e.position.y = ry));
    cloth.update(ry, top, t);
    if (!revealed && dropped > 0.9) { revealed = true; petals.burst(new THREE.Vector3(0, top + 2.3, 0.2), 120, 2.6); onDrop?.(); }
    const st = p < 0.14 ? 0 : p < 0.56 ? 1 : p < 0.82 ? 2 : 3; if (st !== stage) { stage = st; onStage?.(st); }
    showerAuto = (p > 0.62 && p < 0.85) ? 1 : 0;
    if (showerAuto && Math.random() < 0.6) shower(rnd(-1.1, 1.1), rnd(-0.1, 0.5), 2, 0.2);
    if (held) shower(hx, hz, 3, 0.2);
    rig(CER_KEYS, p, cam.position, la);
    if (portrait) { cam.position.sub(la).multiplyScalar(1.28).add(la); la.y -= 0.55; }
    cam.position.x += pointer.x * 0.5; cam.position.y += -pointer.y * 0.25; cam.lookAt(la);
    if (post.bok) post.bok.uniforms.focus.value = cam.position.distanceTo(la) * 0.97;
    // lamps and glow: brighter once revealed
    const glowK = smooth((dropped - 0.6) / 0.4);
    trayLight.intensity = 3 * smooth((p - 0.8) / 0.15); spot.intensity = 14 + glowK * 12; dais.intensity = 1 + glowK * 2;
    tendLamps(P.lamps, cam, t, () => glowK * 0.5);
    P.lights.forEach((l, i) => (l.intensity = 1.4 * (0.92 + Math.sin(t * 15 + i * 2) * 0.06)));
    const sway = (st, h, out) => { out.x = Math.sin(t * 1.1 + st.ph + h * 2) * 0.014 * h; out.z = Math.cos(t * 0.9 + st.ph) * 0.01 * h; };
    P.front.update(sway); P.corners.forEach((c) => c.update(sway));
    // rice
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    gs.forEach((s, i) => {
      if (!s.on) { grains.setMatrixAt(i, zero); return; }
      if (!s.rest) {
        s.v.y -= 8.5 * dt; s.v.multiplyScalar(0.995); s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
        const [cx, cz] = cellOf(s.p.x, s.p.z), hh = top + 0.008 + heap[cz * GX + cx];
        if (s.p.y <= hh && s.p.y > top - 0.3 && Math.abs(s.p.x) < 3 && s.p.z > -2 && s.p.z < 3) {
          if (s.v.y < -0.9 && Math.random() < 0.5) { s.v.y *= -0.25; s.v.x += rnd(-0.3, 0.3); s.v.z += rnd(-0.3, 0.3); s.p.y = hh + 0.002; }
          else { s.rest = 1; s.p.y = hh; s.r.set(Math.PI / 2 + rnd(-0.3, 0.3), rnd(0, 6), rnd(-0.3, 0.3)); heap[cz * GX + cx] = Math.min(0.05, heap[cz * GX + cx] + 0.0011); }
        } else if (s.p.y < -0.5) s.on = 0;
      }
      grains.setMatrixAt(i, m4.compose(s.p, q.setFromEuler(s.r), one));
    });
    grains.instanceMatrix.needsUpdate = true;
    const dpp = dgeo.attributes.position.array; for (let i = 0; i < DN; i++) { dpp[i * 3 + 1] += 0.0012 + Math.sin(t * 0.6 + i) * 0.0005; dpp[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0006; if (dpp[i * 3 + 1] > top + 2.6) dpp[i * 3 + 1] = top + 0.1; } dgeo.attributes.position.needsUpdate = true;
    dust.material.opacity = 0.2 + glowK * 0.5;
    petals.update(dt, t, top);
    post.grade.uniforms.t.value = t; post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    setProgress(v) { p = v; }, setActive(v) { active = v; if (v) last = performance.now(); },
    get dropped() { return dropped; }, dropNow() { dropDrag = 1; }, showerAt(x = 0, z = 0.2, n = 30) { shower(x, z, n, 0.4); },
    dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); },
  };
}
