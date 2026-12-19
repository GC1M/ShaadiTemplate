// anand: photoreal three.js scenes for a Sikh Anand Karaj invitation, built from CC0 Poly Haven scans (see CREDITS.md).
// hero():    dawn over a white-marble courtyard and a reflecting sarovar. Tap the water to ripple it.
// palla():   a phulkari scarf (verlet cloth) held by two brass rings. Drag them together.
// laavan():  scroll walks the camera around a canopy and a rumala-draped dais, one round per stage.
// jaggo():   a decorated clay pot of lamps carried by the pointer, at night.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { MOBILE, DPR, TAU, VERT, loaders, pbr as pbrAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (a, b) => a + Math.random() * (b - a);
const ONE = new THREE.Vector3(1, 1, 1);
const gold = () => new THREE.MeshStandardMaterial({ color: 0xd9a64c, metalness: 1, roughness: 0.26 });

/* ---------------- HDRI with a known sun ---------------- */

/** Loads an equirect HDRI, finds the sun (centroid of the brightest pixels), and returns env + background + azimuth. */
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
/** Spin the world so the HDRI sun lies at world azimuth phi (radians, atan2(z, x)). */
const aim = (world, sun, phi) => { world.rotation.y = phi - sun.az; world.updateMatrixWorld(true); };
/** Point a camera that lives outside `world` using world-local coordinates. */
const camTo = (cam, world, pos, look) => { cam.position.copy(world.localToWorld(pos)); cam.lookAt(world.localToWorld(look)); };
const dirOf = (phi, el) => new THREE.Vector3(Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi));

/** A whitening tweak for the beige Poly Haven limestone: desaturate and lift it into polished white marble. */
function whiten(m, sat = 0.14, gain = 1.2, warm = [1, 0.98, 0.94]) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(.299,.587,.114));
        diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, ${sat.toFixed(3)}) * vec3(${warm.map((v) => v.toFixed(3)).join(',')}) * ${gain.toFixed(3)};
        diffuseColor.rgb = min(diffuseColor.rgb, vec3(.95)); }`);
  };
  m.customProgramCacheKey = () => `whiten${sat}${gain}`;
  return m;
}
/** Planar-by-dominant-axis UVs in metres * k, so scans keep one texel density on every slab. */
function worldUV(g, k = 0.3) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u * k, v * k);
  }
  uv.needsUpdate = true; return g;
}
const slab = (w, h, d, x, y, z, k = 0.3) => worldUV(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k);
const merge = (a) => mergeGeometries(a.map((g) => (g.index ? g.toNonIndexed() : g)));
const mesh = (g, m, { cast = true, recv = true } = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };

/* ---------------- architecture ---------------- */

const archPath = (p, cx, half, y0, spring) => { p.moveTo(cx - half, y0); p.lineTo(cx + half, y0); p.lineTo(cx + half, spring); p.absarc(cx, spring, half, 0, Math.PI, false); p.lineTo(cx - half, y0); return p; };

/** A screen wall pierced by round arches, with a raised moulding round each opening. Local x centred, z in 0..depth. */
function wallGeo({ bays, bayW, h, half, spring, depth, extra = [] }) {
  const W = bays * bayW, s = new THREE.Shape();
  s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, h); s.lineTo(-W / 2, h); s.lineTo(-W / 2, 0);
  const parts = [];
  for (let i = 0; i < bays; i++) {
    const cx = -W / 2 + bayW * (i + 0.5);
    s.holes.push(archPath(new THREE.Path(), cx, half, 0, spring));
    const f = new THREE.Shape(); archPath(f, cx, half + 0.2, 0, spring + 0.0); f.holes.push(archPath(new THREE.Path(), cx, half, 0, spring));
    parts.push(new THREE.ExtrudeGeometry(f, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 24 }).translate(0, 0, depth));
  }
  for (const [cx, y0, hf, sp] of extra) { s.holes.push(archPath(new THREE.Path(), cx, hf, y0, sp)); const f = new THREE.Shape(); archPath(f, cx, hf + 0.14, y0 - 0.14, sp); f.holes.push(archPath(new THREE.Path(), cx, hf, y0, sp)); parts.push(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, depth)); }
  parts.push(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 24 }));
  // cornice and parapet
  parts.push(new THREE.BoxGeometry(W + 0.5, 0.22, depth + 0.5).translate(0, h + 0.11, depth / 2));
  parts.push(new THREE.BoxGeometry(W + 0.2, 0.5, 0.18).translate(0, h + 0.47, depth + 0.1));
  return merge(parts);
}
const placed = (g, x, y, z, ry = 0, k = 0.3) => { g.rotateY(ry).translate(x, y, z); return worldUV(g, k); };

function domeGeo(R, Hd) {
  const pts = [];
  for (let i = 0; i <= 48; i++) { const t = i / 48; pts.push(new THREE.Vector2(R * Math.pow(1 - Math.pow(t, 2.3), 0.55) * (1 + 0.14 * Math.sin(Math.PI * Math.min(1, t * 1.7))), Hd * t)); }
  return new THREE.LatheGeometry(pts, 72);
}
function finialGeo(s = 1) {
  const p = [[0, 0], [0.07, 0], [0.08, 0.05], [0.15, 0.16], [0.16, 0.24], [0.08, 0.36], [0.04, 0.42], [0.035, 0.7], [0.05, 0.74], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  return new THREE.LatheGeometry(p, 24);
}
/** Four slender columns under a small domed roof. */
function chhatri(mats, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  for (const [cx, cz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const c = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 20), mats.stone); c.position.set(cx, 0.85, cz); g.add(c); }
  const base = mesh(new THREE.BoxGeometry(1.7, 0.12, 1.7), mats.stone); base.position.y = 0.06;
  const roof = mesh(new THREE.BoxGeometry(1.8, 0.16, 1.8), mats.stone); roof.position.y = 1.78;
  const dome = mesh(domeGeo(0.78, 1.0), mats.dome); dome.position.y = 1.86;
  const fin = mesh(finialGeo(0.9), mats.gold); fin.position.y = 2.82;
  g.add(base, roof, dome, fin); return g;
}

/** The courtyard hall: two arcaded wings and a tall central bay under a dome, all white marble. */
function hall(mats, z) {
  const g = new THREE.Group(), dep = 0.9, parts = [];
  const wing = { bays: 3, bayW: 3.0, h: 4.4, half: 0.9, spring: 2.5, depth: dep };
  parts.push(placed(wallGeo(wing), -9.2, 0, z), placed(wallGeo(wing), 9.2, 0, z));
  parts.push(placed(wallGeo({ bays: 1, bayW: 6, h: 8.6, half: 1.5, spring: 4.4, depth: dep + 0.4, extra: [[-1.9, 6.0, 0.42, 6.9], [0, 6.0, 0.42, 6.9], [1.9, 6.0, 0.42, 6.9]] }), 0, 0, z - 0.2));
  parts.push(slab(34, 0.5, 2.4, 0, 0.25, z + 0.3), slab(30, 0.3, 1.8, 0, 0.65, z + 0.2), slab(22, 0.3, 1.2, 0, 1.0, z + 0.4));
  g.add(mesh(merge(parts), mats.marble));
  const back = mesh(slab(28, 9, 0.3, 0, 4.5, z - 1.4, 0.2), mats.shade); g.add(back);
  const drum = mesh(new THREE.CylinderGeometry(2.4, 2.55, 1.5, 64), mats.stone); drum.position.set(0, 9.55, z + 0.3);
  const dome = mesh(domeGeo(2.5, 3.6), mats.dome); dome.position.set(0, 10.3, z + 0.3);
  const fin = mesh(finialGeo(1.5), mats.gold); fin.position.set(0, 13.85, z + 0.3);
  g.add(drum, dome, fin);
  for (const sx of [-1, 1]) { g.add(chhatri(mats, sx * 3.1, 8.7, z + 0.3, 1.0)); g.add(chhatri(mats, sx * 12.8, 4.85, z + 0.4, 1.1)); g.add(chhatri(mats, sx * 7.0, 4.85, z + 0.4, 0.8)); }
  return g;
}

/* ---------------- flowers ---------------- */

function marigoldGeo(radius = 0.07, N = MOBILE ? 34 : 54) {
  const parts = [], petal = new THREE.PlaneGeometry(1, 0.8, 2, 2);
  { const p = petal.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 0.35 + Math.sin(x * 9 + y * 5) * 0.06); } }
  const golden = Math.PI * (3 - Math.sqrt(5)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 1.15, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = golden * i;
    n.set(Math.cos(th) * rr, Math.max(y, -0.15), Math.sin(th) * rr).normalize();
    const g = petal.clone(), s = radius * (0.5 + 0.5 * (i / N));
    q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.random() * TAU));
    m.compose(n.clone().multiplyScalar(radius * 0.72), q, new THREE.Vector3(s, s, s)); g.applyMatrix4(m);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.55 + 0.45 * (i / N)), 3));
    parts.push(g);
  }
  const geo = mergeGeometries(parts); geo.computeVertexNormals(); geo.computeBoundingSphere();
  return geo;
}
const ORANGES = [0xff8a0f, 0xf5a300, 0xe8650a, 0xffb21a, 0xf08410].map((c) => new THREE.Color(c));
/** Marigold heads laid along a list of [position, up-vector] samples. */
function marigolds(samples, radius = 0.075) {
  const im = new THREE.InstancedMesh(marigoldGeo(radius), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), samples.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  samples.forEach(([p, up], i) => {
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * TAU));
    s.setScalar(rnd(0.85, 1.2)); m.compose(p, q, s); im.setMatrixAt(i, m); im.setColorAt(i, ORANGES[i % ORANGES.length]);
  });
  im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; return im;
}
/** Samples along a hanging garland: a catenary-ish sag between a and b. */
function swag(a, b, sag, step = 0.115) {
  const out = [], len = a.distanceTo(b), n = Math.max(2, Math.round(len / step));
  for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); out.push([p, new THREE.Vector3(rnd(-0.6, 0.6), 1, rnd(-0.6, 0.6))]); }
  return out;
}

/* ---------------- flames ---------------- */

function flameMat(seed = Math.random() * 10) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 }, seed: { value: seed } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: VERT,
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

/** A small clay lamp with a flame, pointing +x, about 7 cm across at scale 0.2. */
function makeDiya(clay, scale = 1) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.15, 0], [0.2, 0.02], [0.29, 0.09], [0.34, 0.155], [0.335, 0.17], [0.31, 0.168], [0.26, 0.12], [0.17, 0.085], [0, 0.075]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowlGeo = new THREE.LatheGeometry(prof, 40), p = bowlGeo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), pull = Math.exp(-(a * a) / 0.09) * Math.max(0, v.y - 0.06) * 1.6; v.x += pull * 0.9; v.z *= 1 - pull * 1.2; v.y += pull * 0.15; p.setXYZ(i, v.x, v.y, v.z); }
  bowlGeo.computeVertexNormals();
  const bowl = mesh(bowlGeo, clay);
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), new THREE.MeshPhysicalMaterial({ color: 0x4a2e08, roughness: 0.05, clearcoat: 1 })); oil.rotation.x = -Math.PI / 2; oil.position.y = 0.118;
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1 })); wick.rotation.z = -1.0; wick.position.set(0.36, 0.16, 0);
  const f = flame(0.14, 0.34); f.position.set(0.43, 0.2, 0);
  g.add(bowl, oil, wick, f); g.scale.setScalar(scale); g.userData.flame = f;
  return g;
}

/* ---------------- phulkari: darning-stitch embroidery on khaddar, drawn procedurally ---------------- */

export function phulkariCanvas(w = 1024, h = 256, base = '#8a1f16') {
  const [c, g] = canvas2d(w, h);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.07})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,220,170,${Math.random() * 0.05})`; g.fillRect(x, 0, 1, h); }
  const stitch = (inside, x0, y0, x1, y1, col) => {
    g.lineCap = 'round';
    for (let y = y0; y < y1; y += 3.1) {
      let run = null;
      for (let x = x0; x <= x1; x += 1.5) {
        const i = inside(x, y);
        if (i && run === null) run = x;
        if ((!i || x + 1.5 > x1) && run !== null) {
          g.strokeStyle = col; g.lineWidth = 2.5; g.globalAlpha = 0.95; g.beginPath(); g.moveTo(run, y + Math.random() * 0.4); g.lineTo(x, y + Math.random() * 0.4); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(run, y - 0.7); g.lineTo(x, y - 0.7); g.stroke(); g.globalAlpha = 1; run = null;
        }
      }
    }
  };
  const gold = '#f1b93c', cream = '#f6e8c4', orange = '#e9712a', pink = '#d6475b', dark = '#5a1210';
  // the whole cloth is darned: a field of small diamonds, then bold nested ones over it
  const sm = 30, cols = [gold, orange, cream, pink];
  for (let r = 0, y = 12; y < h - 6; y += sm / 2, r++) for (let cx = (r % 2) * (sm / 2); cx < w + sm; cx += sm) { const a = sm * 0.34; stitch((x, yy) => Math.abs(x - cx) + Math.abs(yy - y) <= a, cx - a, y - a, cx + a, y + a, cols[(Math.floor(cx / sm) + r) % 4]); }
  const cell = h * 0.58, cy = h / 2;
  for (let cx = cell / 2; cx < w + cell; cx += cell) {
    for (const [a, col] of [[cell * 0.52, dark], [cell * 0.46, gold], [cell * 0.35, orange], [cell * 0.24, cream], [cell * 0.13, pink], [cell * 0.05, gold]]) {
      stitch((x, y) => Math.abs(x - cx) / a + Math.abs(y - cy) / a <= 1, cx - a, cy - a, cx + a, cy + a, col);
    }
  }
  for (const y of [9, h - 9]) { stitch(() => true, 0, y - 5, w, y + 5, dark); }
  for (const y of [5, h - 5]) stitch(() => true, 0, y - 3, w, y + 3, cream);
  return c;
}
export const phulkariURL = () => phulkariCanvas(512, 128).toDataURL('image/jpeg', 0.85);

/** A cloth material from the Poly Haven linen weave (normal + ARM) with a given colour, optionally a map. */
async function weave(L, rep, extra = {}) {
  const [nor, arm] = await Promise.all(['nor', 'arm'].map((k) => L.tex.loadAsync(`${A}tex/rough_linen_${k}.jpg`)));
  for (const t of [nor, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; }
  return new THREE.MeshPhysicalMaterial({ normalMap: nor, aoMap: arm, roughnessMap: arm, roughness: 1, metalness: 0, sheen: 1, sheenRoughness: 0.4, side: THREE.DoubleSide, ...extra });
}
async function satin(L, rep, color) {
  const [nor, arm] = await Promise.all(['nor', 'arm'].map((k) => L.tex.loadAsync(`${A}tex/crepe_satin_${k}.jpg`)));
  for (const t of [nor, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; }
  return new THREE.MeshPhysicalMaterial({ color, normalMap: nor, roughnessMap: arm, roughness: 0.75, metalness: 0, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), side: THREE.DoubleSide });
}

/* ---------------- the occlusion buffer behind the light shafts (GPU Gems 3, ch. 13) ---------------- */

function shaftRig(r, scene, cam, post, sunDir) {
  const occ = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); post.shaft.uniforms.tOcc.value = occ.texture;
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 }), glowScene = new THREE.Scene();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    fog: false, depthWrite: false, transparent: false, vertexShader: VERT,
    fragmentShader: 'varying vec2 vUv; void main(){ float d = distance(vUv, vec2(.5)); gl_FragColor = vec4(vec3(3.2, 2.2, 1.2) * smoothstep(.5, .0, d), 1.); }',
  }));
  glowScene.add(glow);
  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3(), sp = new THREE.Vector3();
  return {
    size: (w, h) => occ.setSize(Math.ceil(w * DPR / 2), Math.ceil(h * DPR / 2)),
    render(strength, hide) {
      tmp.copy(sunDir).multiplyScalar(300).add(cam.position); glow.position.copy(tmp); glow.scale.setScalar(110); glow.quaternion.copy(cam.quaternion);
      cam.getWorldDirection(fwd); const facing = sunDir.dot(fwd);
      sp.copy(tmp).project(cam); post.shaft.uniforms.light.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
      post.shaft.uniforms.strength.value = strength * smooth(clamp((facing + 0.2) / 0.6));
      const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null; scene.overrideMaterial = black;
      hide.forEach((o) => (o.visible = false)); const sa = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(occ); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam);
      scene.overrideMaterial = null; r.shadowMap.autoUpdate = sa; hide.forEach((o) => (o.visible = true)); scene.background = bg; scene.fog = fog;
      r.autoClear = false; r.render(glowScene, cam); r.autoClear = true; r.setRenderTarget(null);
    },
    dispose() { occ.dispose(); },
  };
}

/* ================================================================ hero: dawn courtyard and sarovar */

class Ripples {
  constructor(nx, nz) {
    this.nx = nx; this.nz = nz; this.p = new Float32Array(nx * nz); this.c = new Float32Array(nx * nz); this.n = new Float32Array(nx * nz);
    this.tex = new THREE.DataTexture(this.c, nx, nz, THREE.RedFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping; this.tex.needsUpdate = true;
  }
  drop(u, v, amp = 1, rad = 3.2) {
    const cx = u * (this.nx - 1), cz = v * (this.nz - 1), R = Math.ceil(rad * 2);
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
      const ix = Math.round(cx) + x, iz = Math.round(cz) + z; if (ix < 1 || iz < 1 || ix >= this.nx - 1 || iz >= this.nz - 1) continue;
      const d = Math.hypot(ix - cx, iz - cz); if (d < rad * 2) this.c[iz * this.nx + ix] -= amp * Math.cos((d / (rad * 2)) * Math.PI / 2) ** 2 * 0.05;
    }
  }
  height(u, v) { const x = Math.round(clamp(u) * (this.nx - 1)), z = Math.round(clamp(v) * (this.nz - 1)); return this.c[z * this.nx + x]; }
  step() {
    const { nx, nz, p, c, n } = this;
    for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) {
      const i = z * nx + x;
      n[i] = (2 * c[i] - p[i] + 0.38 * (c[i - 1] + c[i + 1] + c[i - nx] + c[i + nx] - 4 * c[i])) * 0.992;
    }
    this.p = c; this.c = n; this.n = p; this.tex.image.data = this.c; this.tex.needsUpdate = true;
  }
}

const WaterShader = {
  name: 'Sarovar',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tRipple: { value: null },
    texel: { value: new THREE.Vector2() }, time: { value: 0 }, deep: { value: new THREE.Color(0x0a1a1f) },
  },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vP; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.); vP = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 color, deep; uniform sampler2D tDiffuse, tRipple; uniform vec2 texel; uniform float time;
    varying vec4 vUv; varying vec2 vP; varying vec3 vW;
    void main(){
      float hl = texture2D(tRipple, vP - vec2(texel.x, 0.)).r, hr = texture2D(tRipple, vP + vec2(texel.x, 0.)).r;
      float hd = texture2D(tRipple, vP - vec2(0., texel.y)).r, hu = texture2D(tRipple, vP + vec2(0., texel.y)).r;
      vec2 g = vec2(hr - hl, hu - hd) * 9.;
      vec2 amb = vec2(sin(vW.x * 3.1 + time * .9) + sin(vW.z * 2.3 - time * .7), cos(vW.z * 3.7 + time * .8) + sin(vW.x * 1.9 + vW.z * 1.3 + time * .5)) * .0028;
      vec3 n = normalize(vec3(-g.x - amb.x, 1., g.y - amb.y));
      vec3 V = normalize(cameraPosition - vW);
      float fres = .04 + .96 * pow(1. - max(dot(V, n), 0.), 4.);
      vec4 uv = vUv; uv.xy += n.xz * uv.w * .4;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 col = deep + refl * clamp(.3 + fres * .85, 0., 1.);
      gl_FragColor = vec4(col, 1.);
    }`,
};

export async function hero(canvas, { onProgress, onRipple } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 420);
  const [sun, marbleM] = await Promise.all([sunEnv(r, L, 'qwantani_sunset_puresky_1k.hdr'), pbr(L, 'marble_01', 1, { roughness: 1 })]);
  scene.environment = sun.env; scene.environmentIntensity = 0.6; scene.background = sun.bg; scene.backgroundIntensity = 0.85;
  scene.fog = new THREE.FogExp2(0xd0b3a6, 0.0055);
  marbleM.roughnessMap = null; marbleM.roughness = 0.82;

  const world = new THREE.Group(); scene.add(world);
  const PHI = (125 * Math.PI) / 180; aim(world, sun, PHI);   // sun low, behind-left of the camera: golden light on the facade
  const marble = whiten(marbleM);
  const mats = {
    marble, plaster: whiten(marble.clone(), 0.3, 1.2, [1, 0.93, 0.84]), shade: whiten(marble.clone(), 0.3, 0.55, [1, 0.88, 0.76]), gold: gold(),
    stone: new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.38 }), dome: new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.32 }),
  };

  // plaza slabs round the sarovar (the slabs' inner faces are the pool walls)
  const PW = 9, PZ0 = 5.5, PZ1 = -17, ZC = (PZ0 + PZ1) / 2, PD = PZ0 - PZ1, H = 1.2;
  const slabs = [];
  slabs.push(slab(400 - PW / 2, H, 800, -(400 + PW / 2) / 2, -H / 2, 0), slab(400 - PW / 2, H, 800, (400 + PW / 2) / 2, -H / 2, 0));
  slabs.push(slab(PW, H, 400 + PZ1, 0, -H / 2, PZ1 - (400 + PZ1) / 2), slab(PW, H, 400 - PZ0, 0, -H / 2, PZ0 + (400 - PZ0) / 2));
  world.add(mesh(merge(slabs), marble));
  const bottom = mesh(new THREE.PlaneGeometry(PW, PD), new THREE.MeshStandardMaterial({ color: 0x0b1518, roughness: 0.4 })); bottom.rotation.x = -Math.PI / 2; bottom.position.set(0, -1.1, ZC); world.add(bottom);
  world.add(mesh(merge([slab(PW + 0.5, 0.08, 0.3, 0, 0.04, PZ0 + 0.05), slab(PW + 0.5, 0.08, 0.3, 0, 0.04, PZ1 - 0.05), slab(0.3, 0.08, PD, -PW / 2 - 0.05, 0.04, ZC), slab(0.3, 0.08, PD, PW / 2 + 0.05, 0.04, ZC)]), marble));
  world.add(hall(mats, -24));

  // the sarovar: a planar reflection, rippled by a height field
  const rip = new Ripples(MOBILE ? 96 : 128, MOBILE ? 160 : 224);
  const pool = new Reflector(new THREE.PlaneGeometry(PW, PD), { shader: WaterShader, textureWidth: Math.round(innerWidth * DPR * 0.6), textureHeight: Math.round(innerHeight * DPR * 0.6), clipBias: 0.003, multisample: 4 });
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, -0.2, ZC);
  pool.material.uniforms.tRipple.value = rip.tex; pool.material.uniforms.texel.value.set(1 / rip.nx, 1 / rip.nz);
  world.add(pool);

  // light: a warm low sun, plus a cool sky fill
  const SUN_EL = (13 * Math.PI) / 180, sd = dirOf(PHI, SUN_EL);
  const key = new THREE.DirectionalLight(0xffc896, 2.6); key.position.copy(sd).multiplyScalar(70).add(new THREE.Vector3(0, 0, -6)); key.target.position.set(0, 0, -6);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 170 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.04; key.shadow.radius = 3;
  world.add(key, key.target);
  const fill = new THREE.HemisphereLight(0xb8c8ec, 0xc9a98a, 0.28); world.add(fill);

  // marigolds afloat on the water, nudged by the ripples
  const geo = marigoldGeo(0.16, 38), floatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  const flowers = Array.from({ length: MOBILE ? 12 : 22 }, (_, i) => {
    const m = new THREE.Mesh(geo, floatMat.clone()); m.material.color.copy(ORANGES[i % 5]); m.castShadow = true;
    m.position.set(rnd(-PW / 2 + 0.6, PW / 2 - 0.6), -0.2, rnd(PZ1 + 4, PZ0 - 1)); m.rotation.set(rnd(-0.25, 0.25), rnd(0, TAU), rnd(-0.25, 0.25)); world.add(m);
    return { m, vx: 0, vz: 0, ph: rnd(0, TAU) };
  });

  // dust motes in the low light
  const N = MOBILE ? 120 : 300, dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dp.set([rnd(-9, 9), rnd(0.3, 5), rnd(-14, 8)], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffdca8, size: 0.03, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })); world.add(dust);

  const post = composer(r, scene, cam, { ao: false, shafts: false, bloom: [0.2, 0.6, 0.92], grade: { tint: new THREE.Color(1.05, 0.99, 0.92), lift: new THREE.Color(0.0, 0.0, 0.01), vig: 0.8, ca: 0.0012 } });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  const touch = (e, amp = 1.6) => {
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0).applyQuaternion(world.quaternion), pool.getWorldPosition(new THREE.Vector3()));
    if (!ray.ray.intersectPlane(plane, hit)) return false;
    const l = world.worldToLocal(hit.clone()), u = l.x / PW + 0.5, v = -(l.z - ZC) / PD + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    rip.drop(u, v, amp); onRipple?.(u, v); return true;
  };
  let down = false, lastDrop = 0, pointer = { x: 0, y: 0 }, scroll = 0, hold = 0, open = 0, opening = false, active = true, raf = 0, onDone, t0 = performance.now(), prev = t0;
  const onDown = (e) => { down = true; touch(e); };
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; const now = performance.now(); if ((down || e.pointerType === 'mouse') && now - lastDrop > (down ? 70 : 150)) { lastDrop = now; touch(e, down ? 1 : 0.35); } };
  canvas.addEventListener('pointerdown', onDown); addEventListener('pointerup', () => (down = false)); addEventListener('pointermove', onMove);
  let drip = 0; // a few quiet raindrops so the water is never dead

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, portrait = aspect < 0.8;
    pool.material.uniforms.time.value = t;
    cam.fov = portrait ? 66 : 40; cam.updateProjectionMatrix();
    if (opening) open = Math.min(1, open + dt / 3.2);
    const o = smooth(open), intro = 1 - (1 - Math.min(1, t / 3.5)) ** 3;
    // the camera rests low over the water, then eases forward as the invitation opens
    const z = (portrait ? 10.5 : 10) - intro * 1.6 - o * 2.2, y = 1.15 + hold * 0.18 + o * 0.35 + scroll * 1.4;
    camTo(cam, world, new THREE.Vector3(pointer.x * 1.6 * (0.4 + o * 0.6), y - pointer.y * 0.3, z), new THREE.Vector3(pointer.x * 0.8, 3.1 + scroll * 1.2 - pointer.y * 0.4, -24));
    r.toneMappingExposure = 0.9 + hold * 0.25 + o * 0.1;
    post.grade.uniforms.t.value = t;
    key.intensity = 2.2 + hold * 1.0 + o * 0.4;

    if (t - drip > 2.8 && !down) { drip = t; rip.drop(rnd(0.15, 0.85), rnd(0.2, 0.9), 0.5); }
    rip.step();
    for (const f of flowers) {
      const u = (f.m.position.x - 0) / PW + 0.5, v = -(f.m.position.z - ZC) / PD + 0.5, e = 0.012;
      const gx = rip.height(u + e, v) - rip.height(u - e, v), gz = rip.height(u, v - e) - rip.height(u, v + e);
      f.vx = (f.vx + gx * 3.2) * 0.96 + Math.sin(t * 0.3 + f.ph) * 0.0003; f.vz = (f.vz + gz * 3.2) * 0.96 + Math.cos(t * 0.27 + f.ph) * 0.0003 + 0.0004;
      f.m.position.x = clamp(f.m.position.x + f.vx, -PW / 2 + 0.3, PW / 2 - 0.3); f.m.position.z = clamp(f.m.position.z + f.vz, PZ1 + 0.3, PZ0 - 0.3);
      f.m.position.y = -0.18 + rip.height(u, v) * 1.5 + Math.sin(t * 1.1 + f.ph) * 0.004; f.m.rotation.y += f.vx * 0.5 + 0.0008;
    }
    const p = dg.attributes.position.array;
    for (let i = 0; i < N; i++) { p[i * 3 + 1] += 0.0016 + Math.sin(t * 0.7 + i) * 0.0006; p[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0005; if (p[i * 3 + 1] > 5.5) p[i * 3 + 1] = 0.3; }
    dg.attributes.position.needsUpdate = true;
    post.c.render();
    if (open >= 1 && onDone) { const f = onDone; onDone = null; f(); }
  }
  raf = requestAnimationFrame(frame);

  return {
    setHold(v) { hold = v; },
    open() { return new Promise((res) => { opening = true; onDone = res; }); },
    setScroll(v) { scroll = v; },
    setActive(v) { active = v; },
    ripple(u = 0.5, v = 0.5) { rip.drop(u, v, 1.6); },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}

/* ================================================================ palla: a phulkari scarf as verlet cloth */

export async function palla(canvas, { onProgress, onJoin, onSplit, onAnchors } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  const [sun, marbleM, linen] = await Promise.all([sunEnv(r, L, 'qwantani_sunset_puresky_1k.hdr'), pbr(L, 'marble_01', 1, { roughness: 0.75 }), weave(L, [14, 3])]);
  scene.environment = sun.env; scene.environmentIntensity = 0.3; scene.background = new THREE.Color(0x100b0d);
  const marble = whiten(marbleM, 0.35, 0.5, [1, 0.86, 0.72]);

  const FLOOR = -2.05;
  const wall = mesh(worldUV(new THREE.PlaneGeometry(14, 8).translate(0, 1.4, -1.1), 0.34), marble); scene.add(wall);
  const floor = mesh(worldUV(new THREE.PlaneGeometry(14, 8).rotateX(-Math.PI / 2).translate(0, FLOOR, 1.5), 0.34), marble); scene.add(floor);
  scene.add(mesh(worldUV(new THREE.BoxGeometry(14, 0.22, 0.1).translate(0, FLOOR + 0.11, -1.05), 0.34), marble));

  const key = new THREE.SpotLight(0xffbf80, 70, 16, 0.5, 0.95, 1.5); key.position.set(-3.4, 3.4, 5.6); key.target.position.set(0, -0.5, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  const cool = new THREE.DirectionalLight(0x8aa4e8, 0.5); cool.position.set(5, 2, 4);
  scene.add(key, key.target, cool);
  const rim = new THREE.PointLight(0xff9a4a, 0, 8, 2); rim.position.set(0, -0.6, 0.6); scene.add(rim);

  // cloth: nx along the scarf, ny across; the short ends are held by the rings
  const NX = 52, NY = 9, LEN = 3.5, WID = 0.62, dy = WID / (NY - 1);
  const P = new Float32Array(NX * NY * 3), Q = new Float32Array(NX * NY * 3), cons = [];
  const id = (i, j) => j * NX + i;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = id(i, j) * 3, t = i / (NX - 1); P.set([-1.45 + t * 2.9, 0.45 - j * dy - 0.75 * 4 * t * (1 - t), Math.sin(i * 0.7) * 0.01], k); Q.set(P.subarray(k, k + 3), k); }
  const link = (a, b, s) => { const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2]; cons.push([a, b, Math.hypot(ax - bx, ay - by, az - bz), s]); };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    if (i < NX - 1) link(id(i, j), id(i + 1, j), 1); if (j < NY - 1) link(id(i, j), id(i, j + 1), 1);
    if (i < NX - 1 && j < NY - 1) { link(id(i, j), id(i + 1, j + 1), 0.6); link(id(i + 1, j), id(i, j + 1), 0.6); }
    if (i < NX - 2) link(id(i, j), id(i + 2, j), 0.35); if (j < NY - 2) link(id(i, j), id(i, j + 2), 0.35);
  }
  const geo = new THREE.BufferGeometry(), uv = new Float32Array(NX * NY * 2), ind = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) uv.set([i / (NX - 1), 1 - j / (NY - 1)], id(i, j) * 2);
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); ind.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(ind);
  const phul = srgb(phulkariCanvas(1024, 256)); phul.wrapS = THREE.ClampToEdgeWrapping;
  linen.map = phul; linen.color = new THREE.Color(0xffffff); linen.sheenColor = new THREE.Color(0xffd89a); linen.roughness = 0.85; linen.sheen = 0.35; linen.normalScale.set(1.6, 1.6);
  const cloth = mesh(geo, linen); cloth.frustumCulled = false; scene.add(cloth);

  // brass rings that hold each end
  const brass = gold(), rings = [-1, 1].map(() => { const g = new THREE.Group(); g.add(mesh(new THREE.TorusGeometry(0.15, 0.022, 16, 48), brass)); const bead = mesh(new THREE.SphereGeometry(0.034, 20, 14), brass); bead.position.y = -0.18; g.add(bead); scene.add(g); return g; });
  const A0 = new THREE.Vector3(-1.45, 0.45, 0), A1 = new THREE.Vector3(1.45, 0.45, 0), anchors = [A0, A1], want = [A0.clone(), A1.clone()];
  const post = composer(r, scene, cam, { ao: false, bloom: [0.3, 0.6, 0.9], grade: { tint: new THREE.Color(1.04, 0.99, 0.92), lift: new THREE.Color(0.02, 0.01, 0.02), vig: 0.9 } });

  const W = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), zero = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  let joined = false, glow = 0, raf = 0, active = true, t0 = performance.now(), prev = t0, wind = 0.0, fitW = 4;
  const pin = () => { for (let j = 0; j < NY; j++) { P.set([A0.x, A0.y - j * dy, A0.z], id(0, j) * 3); P.set([A1.x, A1.y - j * dy, A1.z], id(NX - 1, j) * 3); } };
  function simulate(dt, t) {
    const g = -9.8 * dt * dt;
    for (let k = 0; k < NX * NY; k++) {
      const a = k * 3; if (k % NX === 0 || k % NX === NX - 1) continue;
      const vx = (P[a] - Q[a]) * 0.992, vy = (P[a + 1] - Q[a + 1]) * 0.992, vz = (P[a + 2] - Q[a + 2]) * 0.992;
      Q[a] = P[a]; Q[a + 1] = P[a + 1]; Q[a + 2] = P[a + 2];
      P[a] += vx; P[a + 1] += vy + g; P[a + 2] += vz + Math.sin(t * 0.9 + P[a] * 1.3) * 0.00012 * (1 + wind);
    }
    pin();
    for (let it = 0; it < 14; it++) {
      for (let c = 0; c < cons.length; c++) {
        const [a, b, rest, s] = cons[c], ia = a * 3, ib = b * 3;
        const x = P[ib] - P[ia], y = P[ib + 1] - P[ia + 1], z = P[ib + 2] - P[ia + 2], d = Math.hypot(x, y, z) || 1e-6, f = ((d - rest) / d) * 0.5 * s;
        const pa = a % NX === 0 || a % NX === NX - 1, pb = b % NX === 0 || b % NX === NX - 1, wa = pa ? 0 : pb ? 2 : 1, wb = pb ? 0 : pa ? 2 : 1;
        P[ia] += x * f * wa; P[ia + 1] += y * f * wa; P[ia + 2] += z * f * wa; P[ib] -= x * f * wb; P[ib + 1] -= y * f * wb; P[ib + 2] -= z * f * wb;
      }
      for (let k = 0; k < NX * NY; k++) { if (P[k * 3 + 1] < FLOOR + 0.02) P[k * 3 + 1] = FLOOR + 0.02; if (P[k * 3 + 2] < -1.02) P[k * 3 + 2] = -1.02; }
      pin();
    }
  }
  const worldAt = (cx, cy) => { const b = canvas.getBoundingClientRect(); ndc.set(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(zero, hit) ? hit.clone() : null; };
  canvas.addEventListener('pointermove', (e) => { // a breath of air where the pointer passes
    const w = worldAt(e.clientX, e.clientY); if (!w) return;
    for (let k = 0; k < NX * NY; k++) { const a = k * 3; if (Math.hypot(P[a] - w.x, P[a + 1] - w.y) < 0.4 && k % NX && k % NX < NX - 1) { Q[a + 2] += -(e.movementX + e.movementY) * 0.00004 + 0.0007; } }
  });

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000;
    const dist = clamp(fitW / (2 * Math.tan((36 * Math.PI) / 360) * aspect), 5.2, 14); cam.position.set(0, 0.2, dist); cam.lookAt(0, -0.45, 0);
    for (let i = 0; i < 2; i++) anchors[i].lerp(want[i], 0.28);
    const span = A1.x - A0.x;
    if (!joined && span < 1.05) { joined = true; onJoin?.(); } else if (joined && span > 1.7) { joined = false; onSplit?.(); }
    glow += ((joined ? 1 : 0) - glow) * 0.04; rim.intensity = glow * 1.4; wind = glow * 2;
    r.toneMappingExposure = 0.95 + glow * 0.1;
    simulate(1 / 120, t); simulate(1 / 120, t + 0.008);
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    rings.forEach((g, i) => { g.position.set(anchors[i].x, anchors[i].y - WID / 2, anchors[i].z + 0.02); g.rotation.y = Math.sin(t * 0.8 + i) * 0.12; });
    if (onAnchors) onAnchors(anchors.map((a) => { W.set(a.x, a.y - WID / 2, a.z).project(cam); const b = canvas.getBoundingClientRect(); return { x: (W.x * 0.5 + 0.5) * b.width, y: (-W.y * 0.5 + 0.5) * b.height }; }), dist);
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);

  return {
    /** Move ring i towards the pointer (client coordinates). */
    drag(i, cx, cy) {
      const w = worldAt(cx, cy); if (!w) return;
      const lo = i ? 0.3 : -1.7, hi = i ? 1.7 : -0.3;
      want[i].set(clamp(w.x, lo, hi), clamp(w.y + WID / 2, -0.4, 0.9), 0);
    },
    reset() { want[0].set(-1.45, 0.45, 0); want[1].set(1.45, 0.45, 0); },
    setActive(v) { active = v; },
    get joined() { return joined; },
    dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); },
  };
}

/* ================================================================ laavan: four rounds of a canopy */

export async function laavan(canvas, { onProgress, onShower } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 420);
  const [sun, marbleM, saffron, navy, linen] = await Promise.all([
    sunEnv(r, L, 'qwantani_sunset_puresky_1k.hdr'), pbr(L, 'marble_01', 1, { roughness: 0.7 }),
    satin(L, [4, 4], 0xf59a1c), satin(L, [3, 3], 0x1a3a8c), weave(L, [10, 10], { color: 0xf3e6cf }),
  ]);
  scene.environment = sun.env; scene.environmentIntensity = 0.6; scene.background = sun.bg; scene.backgroundIntensity = 0.85;
  scene.fog = new THREE.FogExp2(0xc9ab92, 0.0045);
  saffron.emissive = new THREE.Color(0x5a2400); saffron.emissiveIntensity = 0.7;
  const world = new THREE.Group(); scene.add(world);
  const PHI = -Math.PI / 2; aim(world, sun, PHI);
  const marble = whiten(marbleM);
  const mats = {
    marble, plaster: whiten(marble.clone(), 0.3, 1.1, [1, 0.92, 0.82]), gold: gold(),
    stone: new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.35 }), dome: new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.32 }),
  };
  mats.plaster.map = marble.map;

  // courtyard: a marble floor, and a cloister of arches on every side
  world.add(mesh(slab(200, 1, 200, 0, -0.5, 0, 0.3), marble));
  const HALF = 17, BAYS = 11, BW = (2 * HALF) / BAYS;
  const front = wallGeo({ bays: BAYS, bayW: BW, h: 5.2, half: 0.95, spring: 3.0, depth: 0.7 });
  worldUV(front, 0.3);
  const backWall = slab(2 * HALF + 6, 6.2, 0.3, 0, 3.1, -1.9, 0.25), roof = slab(2 * HALF + 6, 0.2, 3.2, 0, 5.3, -0.9, 0.25);
  for (let k = 0; k < 4; k++) {
    const side = new THREE.Group(); side.rotation.y = (k * Math.PI) / 2;
    const holder = new THREE.Group(); holder.position.set(0, 0, -HALF - 0.7); side.add(holder);
    holder.add(mesh(front, marble), mesh(backWall, mats.plaster), mesh(roof, marble));
    for (const sx of [-1, 1]) for (const bx of [0.25, 0.6, 0.92]) holder.add(chhatri(mats, sx * HALF * bx, 5.4, -0.9, 0.8));
    world.add(side);
  }

  // the dais, and a rumala-draped seat at its heart
  const steps = [[8.2, 0.16, 0], [6.8, 0.3, 0.16], [5.4, 0.3, 0.46]], gparts = [];
  steps.forEach(([w, h, y]) => gparts.push(slab(w, h, w, 0, y + h / 2, 0, 0.3)));
  world.add(mesh(merge(gparts), marble));
  const TOP = 0.76;
  // the seat: cloth draped over a block, in two layers, with a gold braid at the hem
  const drape = (hb, top, over, seg = 56) => {
    const sz = 2 * (hb + over), g = new THREE.PlaneGeometry(sz, sz, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), ax = Math.abs(x), az = Math.abs(z), dx = Math.max(0, ax - hb), dz = Math.max(0, az - hb), t = (dx + dz) / over;
      const wob = 0.022 * Math.sin((dx > 0 ? z : x) * 13 + (dx + dz) * 4) * Math.min(1, t * 3) + 0.01 * Math.sin((x + z) * 29) * Math.min(1, t * 3);
      p.setXYZ(i, Math.sign(x) * (Math.min(ax, hb) + (dx > 0 ? wob + 0.03 * Math.min(1, dx / 0.1) : 0)), top - dx - dz, Math.sign(z) * (Math.min(az, hb) + (dz > 0 ? wob + 0.03 * Math.min(1, dz / 0.1) : 0)));
    }
    g.computeVertexNormals(); return g;
  };
  const seat1 = mesh(drape(1.0, TOP + 0.62, 0.62), navy); world.add(seat1);
  const seat2 = mesh(drape(0.74, TOP + 0.68, 0.26), saffron); world.add(seat2);
  const core = mesh(new THREE.BoxGeometry(2.0, 0.62, 2.0), navy); core.position.y = TOP + 0.31; world.add(core);
  const hemBraid = mesh(new THREE.BoxGeometry(2.26, 0.03, 2.26), mats.gold); hemBraid.position.y = TOP + 0.04; world.add(hemBraid);
  const tassel = new THREE.CylinderGeometry(0.012, 0.02, 0.15, 6), tm = new THREE.InstancedMesh(tassel, mats.gold, 128); let ti = 0; const tmx = new THREE.Matrix4();
  for (let s = 0; s < 4; s++) for (let i = 0; i < 32; i++) { const u = -1.12 + (i / 31) * 2.24, ang = (s * Math.PI) / 2; const x = Math.cos(ang) * u - Math.sin(ang) * 1.13, z = Math.sin(ang) * u + Math.cos(ang) * 1.13; tmx.makeTranslation(x, TOP - 0.06, z); tm.setMatrixAt(ti++, tmx); }
  world.add(tm);

  // canopy: four columns, a frame, a saffron chandoa with a scalloped valance and marigold garlands
  const CH = 4.2, CR = 3.0, cols = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const frameParts = [];
  cols.forEach(([sx, sz]) => {
    const c = mesh(new THREE.CylinderGeometry(0.13, 0.16, CH, 28), mats.stone); c.position.set(sx * CR, TOP + CH / 2 - 0.3, sz * CR); world.add(c);
    for (const y of [0.15, CH - 0.5]) { const b = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 28), mats.gold); b.position.set(sx * CR, TOP + y - 0.3, sz * CR); world.add(b); }
    const cap = mesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), mats.stone); cap.position.set(sx * CR, TOP + CH - 0.3 + 0.05, sz * CR); world.add(cap);
  });
  const yb = TOP + CH - 0.15;
  frameParts.push(slab(2 * CR + 0.5, 0.2, 0.26, 0, yb, -CR), slab(2 * CR + 0.5, 0.2, 0.26, 0, yb, CR), slab(0.26, 0.2, 2 * CR + 0.5, -CR, yb, 0), slab(0.26, 0.2, 2 * CR + 0.5, CR, yb, 0));
  world.add(mesh(merge(frameParts), mats.marble));
  const canopyGeo = new THREE.PlaneGeometry(2 * CR + 0.4, 2 * CR + 0.4, 36, 36).rotateX(-Math.PI / 2);
  { const p = canopyGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = (x * x + z * z) / (CR * CR * 2); p.setY(i, yb + 0.12 - 0.5 * q + 0.1 * Math.sin(x * 2.4) * Math.sin(z * 2.1) * (1 - q)); } canopyGeo.computeVertexNormals(); }
  world.add(mesh(canopyGeo, saffron));
  // valance: a hanging band with scalloped lower edge on each side
  const val = new THREE.Shape(); { const W = 2 * CR + 0.4, n = 12, sw = W / n; val.moveTo(-W / 2, 0); val.lineTo(W / 2, 0); val.lineTo(W / 2, -0.35); for (let i = n - 1; i >= 0; i--) val.absarc(-W / 2 + sw * (i + 0.5), -0.35, sw / 2, 0, Math.PI, false); val.lineTo(-W / 2, 0); }
  const valGeo = new THREE.ShapeGeometry(val, 8), valM = saffron.clone(); valM.color = new THREE.Color(0xe96d0a);
  for (let k = 0; k < 4; k++) { const ang = (k * Math.PI) / 2, v = mesh(valGeo, valM); v.rotation.y = ang; v.position.set(Math.sin(ang) * (CR + 0.2), yb + 0.02, Math.cos(ang) * (CR + 0.2)); world.add(v); }
  // garlands: swags between the column tops, strands at the corners, and a spiral up each column
  const top3 = ([sx, sz]) => new THREE.Vector3(sx * CR, yb - 0.1, sz * CR), samples = [];
  [[0, 1], [1, 3], [3, 2], [2, 0]].forEach(([a, b]) => samples.push(...swag(top3(cols[a]), top3(cols[b]), 0.55)));
  cols.forEach(([sx, sz], k) => {
    const o = top3([sx, sz]);
    samples.push(...swag(o.clone().add(new THREE.Vector3(-sx * 0.1, 0, -sz * 0.1)), o.clone().add(new THREE.Vector3(-sx * 0.45, -2.3, -sz * 0.45)), 0));
    const n = MOBILE ? 20 : 34; for (let i = 0; i < n; i++) { const a = i * 0.62 + k, y = TOP + 0.4 + (i / n) * (CH - 1.0); samples.push([new THREE.Vector3(sx * CR + Math.cos(a) * 0.2, y, sz * CR + Math.sin(a) * 0.2), new THREE.Vector3(Math.cos(a), 0.6, Math.sin(a))]); }
  });
  // flowers heaped at the foot of the dais steps
  for (let i = 0; i < (MOBILE ? 30 : 60); i++) { const a = rnd(0, TAU), rr = rnd(4.4, 5.2); samples.push([new THREE.Vector3(Math.cos(a) * rr * 0.98, 0.05 + Math.random() * 0.05, Math.sin(a) * rr * 0.98), new THREE.Vector3(rnd(-0.5, 0.5), 1, rnd(-0.5, 0.5))]); }
  world.add(marigolds(samples, 0.08));

  // gold rings in the floor: one per round, lit as that round is walked
  const ringMat = (rad) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { prog: { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float prog; varying vec2 vP;
      void main(){ float a = fract(atan(vP.y, vP.x) / 6.28318 + .75); float on = smoothstep(prog + .004, prog - .02, a);
        float head = exp(-pow((a - prog) * 38., 2.)) * step(.001, prog) * step(prog, .999);
        vec3 c = vec3(1., .72, .3) * (.14 + on * .9 + head * 3.); gl_FragColor = vec4(c, 1.); }`,
  });
  const rings = [5.1, 5.55, 6.0, 6.45].map((rad) => { const m = ringMat(rad), g = new THREE.RingGeometry(rad - 0.03, rad + 0.03, 160, 1).rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.position.y = 0.012; o.renderOrder = 3; world.add(o); return { m, rad }; });
  // the two lamps that make the round
  const lamps = [0, 1].map(() => { const g = new THREE.Group(); const d = makeDiya(new THREE.MeshStandardMaterial({ color: 0xb5532a, roughness: 0.85 }), 0.34); d.position.x = -0.07; g.add(d); const l = new THREE.PointLight(0xff9440, 6, 7, 2); l.position.y = 0.35; g.add(l); world.add(g); return g; });

  // lights
  const SUN_EL = (30 * Math.PI) / 180, sd = dirOf(PHI, SUN_EL);
  const key = new THREE.DirectionalLight(0xffc896, 2.8); key.position.copy(sd).multiplyScalar(60); key.target.position.set(0, 1, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 130 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.04; key.shadow.radius = 3;
  world.add(key, key.target, new THREE.HemisphereLight(0xb8c8ec, 0xd0a888, 0.3));

  // petals: a pool of instanced marigold petals, showered on tap
  const PN = MOBILE ? 120 : 260, pshape = new THREE.Shape(); pshape.absellipse(0, 0, 0.032, 0.058, 0, TAU, false, 0);
  const pg = new THREE.ShapeGeometry(pshape, 8);
  { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 14 + p.getY(i) ** 2 * 3); }
  const petals = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), PN); petals.frustumCulled = false; petals.castShadow = true;
  const pd = Array.from({ length: PN }, (_, i) => { petals.setColorAt(i, ORANGES[i % 5]); return { p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), a: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }; });
  world.add(petals);
  let pi = 0; const pm = new THREE.Matrix4(), pq = new THREE.Quaternion();
  const shower = (n = 60, cx = 0, cz = 0) => { for (let i = 0; i < n; i++) { const d = pd[pi++ % PN], a = rnd(0, TAU), rr = rnd(0, 3.2); d.p.set(cx + Math.cos(a) * rr * 0.85, rnd(4.0, 4.5), cz + Math.sin(a) * rr * 0.85); d.v.set(rnd(-0.3, 0.3), rnd(-0.4, 0), rnd(-0.3, 0.3)); d.a.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)); d.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)); d.life = 1; } onShower?.(); };

  const post = composer(r, scene, cam, { ao: !MOBILE, shafts: true, bloom: [0.18, 0.6, 0.92], grade: { tint: new THREE.Color(1.05, 0.99, 0.92), lift: new THREE.Color(0.0, 0.0, 0.01), vig: 0.85 } });
  const rig = shaftRig(r, scene, cam, post, dirOf(PHI, sun.el).applyQuaternion(world.quaternion));
  const hideForOcc = [petals, ...lamps];

  // five rests (before, then the end of each laav), three-quarters of a turn between them
  const PLAT = [{ R: 12.5, y: 4.2, ly: 2.6, a: 0 }, { R: 8.5, y: 1.7, ly: 1.6, a: 0.75 * TAU }, { R: 7, y: 2.2, ly: 3.0, a: 1.5 * TAU }, { R: 9, y: 1.4, ly: 2.0, a: 2.25 * TAU }, { R: 11, y: 3.2, ly: 2.2, a: 3 * TAU }];
  let prog = 0, pointer = { x: 0, y: 0 }, active = true, raf = 0, t0 = performance.now(), prev = t0, lastStage = -1;
  canvas.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); pointer.x = (e.clientX - b.left) / b.width - 0.5; pointer.y = (e.clientY - b.top) / b.height - 0.5; });
  canvas.addEventListener('click', () => shower(70));
  const look = new THREE.Vector3(), L1 = new THREE.Vector3();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post, (w, h) => rig.size(w, h)), t = (now - t0) / 1000, portrait = aspect < 0.8;
    cam.fov = portrait ? 62 : 42; cam.updateProjectionMatrix();
    const s = prog * 4, k = Math.min(3, Math.floor(s)), e = smooth(clamp((s - k - 0.15) / 0.7));
    const A0 = PLAT[k], A1 = PLAT[k + 1], mix = (a, b) => a + (b - a) * e;
    const Rk = mix(A0.R, A1.R) * (portrait ? 1.25 : 1), ang = mix(A0.a, A1.a) + pointer.x * 0.2, y = mix(A0.y, A1.y) - pointer.y * 0.4 + Math.sin(t * 0.4) * 0.05;
    camTo(cam, world, new THREE.Vector3(Math.sin(ang) * Rk, y, Math.cos(ang) * Rk), look.set(0, mix(A0.ly, A1.ly), 0));
    // each ring lights during its own round; the two lamps walk it
    rings.forEach((rg, i) => (rg.m.uniforms.prog.value = smooth(clamp((s - i - 0.15) / 0.7))));
    const ri = Math.min(3, Math.floor(s)), wr = rings[ri].rad, ph = rings[ri].m.uniforms.prog.value * TAU - Math.PI / 2;
    lamps.forEach((g, i) => {
      const a = ph - i * 0.16; g.position.set(Math.cos(a) * wr, 0.015, Math.sin(a) * wr); g.rotation.y = -a;
      const fl = g.children[0].userData.flame; fl.material.uniforms.t.value = t + i; fl.getWorldPosition(L1);
      fl.rotation.y = Math.atan2(cam.position.x - L1.x, cam.position.z - L1.z) - g.rotation.y - world.rotation.y;
      g.children[1].intensity = 6 + Math.sin(t * 9 + i) * 0.5;
    });
    const stage = Math.min(4, Math.floor(s + 0.5));
    if (stage !== lastStage) { lastStage = stage; shower(stage === 0 ? 24 : 60); }
    // petals
    for (let i = 0; i < PN; i++) {
      const d = pd[i]; if (d.life > 0) {
        d.v.y -= 1.3 * dt; d.v.multiplyScalar(0.99); d.v.x += Math.sin(t * 1.4 + i) * 0.01; d.p.addScaledVector(d.v, dt); d.a.x += d.w.x * dt; d.a.y += d.w.y * dt; d.a.z += d.w.z * dt;
        const m = Math.max(Math.abs(d.p.x), Math.abs(d.p.z)), gy = (m < 0.95 ? 1.42 : m < 2.7 ? 0.78 : m < 3.4 ? 0.48 : m < 4.1 ? 0.18 : 0) + 0.01;
        if (d.p.y < gy) { d.p.y = gy; d.v.set(0, 0, 0); d.w.set(0, 0, 0); d.a.x = -Math.PI / 2; }
      }
      pq.setFromEuler(d.a); pm.compose(d.p, pq, ONE); petals.setMatrixAt(i, pm);
    }
    petals.instanceMatrix.needsUpdate = true;
    post.grade.uniforms.t.value = t;
    rig.render(0.12, hideForOcc);
    post.c.render();
  }
  raf = requestAnimationFrame(frame);

  return {
    setProgress(p) { prog = clamp(p); },
    shower, setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); rig.dispose(); disposeAll(scene, r, post); },
  };
}

/* ================================================================ jaggo: the pot of lamps, carried at night */

export async function jaggo(canvas, { onProgress } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const [night, marbleM, potGltf] = await Promise.all([L.hdr.loadAsync(`${A}hdri/qwantani_night_puresky_1k.hdr`), pbr(L, 'marble_01', 1, { roughness: 0.45 }), L.gltf.loadAsync(`${A}pot/planter_pot_clay.gltf`)]);
  night.mapping = THREE.EquirectangularReflectionMapping;
  const pmg = new THREE.PMREMGenerator(r), env = pmg.fromEquirectangular(night).texture, bg = night; pmg.dispose();
  scene.environment = env; scene.environmentIntensity = 0.28; scene.background = bg; scene.backgroundIntensity = 0.5;
  scene.fog = new THREE.FogExp2(0x070a14, 0.03);
  const FLOOR = -0.95;
  const marble = whiten(marbleM, 0.3, 0.55, [0.85, 0.9, 1.05]);
  scene.add(mesh(worldUV(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2).translate(0, FLOOR, 0), 0.3), marble));
  // a dark arcade behind
  const mats = { marble: whiten(marbleM.clone(), 0.25, 0.7, [1, 0.9, 0.8]), plaster: whiten(marbleM.clone(), 0.3, 0.45, [1, 0.88, 0.75]), gold: gold(), stone: new THREE.MeshStandardMaterial({ color: 0x9c948a, roughness: 0.5 }), dome: new THREE.MeshStandardMaterial({ color: 0xaaa296, roughness: 0.4 }) };
  const arc = new THREE.Group(); arc.position.set(0, FLOOR, -7);
  arc.add(mesh(placed(wallGeo({ bays: 7, bayW: 3.6, h: 5.2, half: 1.1, spring: 3.0, depth: 0.7 }), 0, 0, 0), mats.marble), mesh(slab(30, 6, 0.3, 0, 3, -1.8, 0.25), mats.plaster)); scene.add(arc);
  // strung marigold garlands and fairy lights, softened by depth of field
  const gs = []; for (let i = 0; i < 6; i++) gs.push(...swag(new THREE.Vector3(-12 + i * 4.4, 4.2 + FLOOR, -6.2), new THREE.Vector3(-12 + (i + 1) * 4.4, 4.2 + FLOOR, -6.2), 0.9, 0.15));
  scene.add(marigolds(gs, 0.1));
  const FN = 70, fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.4), fog: false }), FN), fm = new THREE.Matrix4();
  for (let i = 0; i < FN; i++) { const u = (i / FN) * 26 - 13, y = 3.2 + FLOOR + Math.sin(u * 0.9) * 0.5 + rnd(-0.15, 0.15); fm.makeTranslation(u, y, -4.2 + rnd(-1.2, 0.8)); fl.setMatrixAt(i, fm); }
  scene.add(fl);

  // the pot: scanned clay, a brass band, a marigold collar, and a ring of lit lamps on top
  const pot = new THREE.Group(), root = potGltf.scene; scene.add(pot);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = 1.2; } });
  const bb = new THREE.Box3().setFromObject(root), sz = bb.getSize(new THREE.Vector3()), sc = 0.72 / sz.y;
  root.scale.setScalar(sc); root.position.set(0, 0, 0); { const b2 = new THREE.Box3().setFromObject(root); root.position.y = -b2.min.y; root.position.x = -(b2.min.x + b2.max.x) / 2; root.position.z = -(b2.min.z + b2.max.z) / 2; }
  pot.add(root);
  const b3 = new THREE.Box3().setFromObject(root), potTop = b3.max.y, potR = Math.max(b3.max.x - b3.min.x, b3.max.z - b3.min.z) / 2, midY = b3.min.y + (b3.max.y - b3.min.y) * 0.62;
  const band = mesh(new THREE.TorusGeometry(potR * 0.97, 0.014, 10, 80), mats.gold); band.rotation.x = Math.PI / 2; band.position.y = midY; pot.add(band);
  const col = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; col.push([new THREE.Vector3(Math.cos(a) * potR * 0.93, midY - 0.1, Math.sin(a) * potR * 0.93), new THREE.Vector3(Math.cos(a), 0.7, Math.sin(a))]); }
  pot.add(marigolds(col, 0.052));
  const ringY = potTop + 0.015, diyaClay = new THREE.MeshStandardMaterial({ color: 0xb8582e, roughness: 0.85 }), diyas = [];
  const NL = 8; for (let i = 0; i < NL; i++) { const a = (i / NL) * TAU, d = makeDiya(diyaClay, 0.2); d.position.set(Math.cos(a) * potR * 0.62, ringY, Math.sin(a) * potR * 0.62); d.rotation.y = -a; pot.add(d); diyas.push(d); }
  const center = makeDiya(diyaClay, 0.24); center.position.set(0, ringY, 0); pot.add(center); diyas.push(center);
  const lightsAt = [[0, 0.18, 0, 26, true], [0.25, -0.05, 0.2, 10, false], [-0.25, -0.05, -0.2, 10, false]].map(([x, y, z, I, sh]) => { const l = new THREE.PointLight(0xff9a42, I, 9, 2); l.position.set(x, potTop + y, z); l.castShadow = sh; if (sh) { l.shadow.mapSize.setScalar(1024); l.shadow.bias = -0.002; } pot.add(l); return l; });

  // embers
  const EN = 70, ep = new Float32Array(EN * 3), ev = Array.from({ length: EN }, () => rnd(0.2, 0.7));
  for (let i = 0; i < EN; i++) ep.set([rnd(-0.4, 0.4), rnd(0, 2), rnd(-0.4, 0.4)], i * 3);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffa860, size: 0.03, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(embers);

  const post = composer(r, scene, cam, { ao: false, bloom: [0.5, 0.7, 0.7], dof: { focus: 4.3, aperture: 0.00025, maxblur: 0.006 }, grade: { tint: new THREE.Color(0.98, 0.99, 1.02), lift: new THREE.Color(0.0, 0.012, 0.03), vig: 1.0 } });
  let tx = 0, tilt = 0, vx = 0, px = 0, active = true, raf = 0, t0 = performance.now(), prev = t0, lastX = 0, boost = 0;
  const targetY = { v: 0 };
  canvas.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width - 0.5); targetY.v = (e.clientY - b.top) / b.height - 0.5; });
  canvas.addEventListener('pointerdown', () => (boost = 1));

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, portrait = aspect < 0.8;
    cam.fov = portrait ? 50 : 36; cam.updateProjectionMatrix();
    const reach = (portrait ? 1.1 : 2.6), want = tx * reach * 2;
    px += (want - px) * 0.08; vx = px - lastX; lastX = px;
    tilt += (-vx * 1.6 - tilt) * 0.1;
    pot.position.set(px, -0.05 + Math.sin(t * 2.2) * 0.012 - targetY.v * 0.35, 0);
    pot.rotation.z = tilt + Math.sin(t * 2.2) * 0.015; pot.rotation.y = Math.sin(t * 0.6) * 0.15 + vx * 2;
    cam.position.set(px * 0.25, 0.35, portrait ? 5.8 : 4.4); cam.lookAt(px * 0.35, 0.8, 0);
    boost *= 0.96;
    diyas.forEach((d, i) => { const f = d.userData.flame; f.material.uniforms.t.value = t + i * 0.7; f.material.uniforms.k.value = 1 + boost * 0.4; d.getWorldPosition(L2); f.rotation.y = Math.atan2(cam.position.x - L2.x, cam.position.z - L2.z) - pot.rotation.y - d.rotation.y; f.rotation.z = -pot.rotation.z * 0.5; });
    lightsAt.forEach((l, i) => (l.intensity = ([26, 10, 10][i] + boost * 20) * (1 + Math.sin(t * 11 + i * 2) * 0.05 + Math.sin(t * 23 + i) * 0.03)));
    const e = eg.attributes.position.array;
    for (let i = 0; i < EN; i++) { e[i * 3 + 1] += 0.004 * ev[i] * 2; e[i * 3] += Math.sin(t * 2 + i) * 0.0015 - vx * 0.02; if (e[i * 3 + 1] > 2.2) { e[i * 3 + 1] = 0; e[i * 3] = rnd(-0.35, 0.35); e[i * 3 + 2] = rnd(-0.35, 0.35); } }
    eg.attributes.position.needsUpdate = true; embers.position.set(px, potTop - 0.1, 0); embers.rotation.z = pot.rotation.z;
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  const L2 = new THREE.Vector3();
  raf = requestAnimationFrame(frame);
  return { setActive(v) { active = v; }, dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); } };
}
