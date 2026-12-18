// Shared helpers for the lagna scenes: asset paths, HDRI sun, PBR + glTF loading, geometry utilities, flowers, flames.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE, TAU, VERT, pbr as pbrAt } from '../_shared/realism.js';

export const A = new URL('./assets/', import.meta.url).href;
export const pbr = (L, ...a) => pbrAt(L, A, ...a);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t) => t * t * (3 - 2 * t);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const lerp = (a, b, t) => a + (b - a) * t;
export const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
export const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------------- HDRI with a known sun ---------------- */

/** Loads an equirect HDRI, finds the sun (centroid of the brightest pixels), returns env + background + azimuth. */
export async function sunEnv(r, L, file) {
  const hdr = await L.hdr.loadAsync(`${A}hdri/${file}`);
  const { data, width: w, height: h } = hdr.image;
  let max = 0; for (let i = 0; i < w * h; i++) max = Math.max(max, data[i * 4 + 1]);
  let sx = 0, n = 0;
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 1] >= max * 0.97) { sx += i % w; n++; }
  const az = ((sx / n + 0.5) / w - 0.5) * TAU;
  const pm = new THREE.PMREMGenerator(r), env = pm.fromEquirectangular(hdr).texture; pm.dispose();
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  return { env, bg: hdr, az };
}
/** Turn the sky so its sun sits at world azimuth phi (radians, atan2(z, x)), so the HDRI agrees with the sun lamp. */
export const aimSky = (scene, sun, phi) => { scene.environmentRotation.y = scene.backgroundRotation.y = phi - sun.az; };
export const dirOf = (phi, el) => new THREE.Vector3(Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi));

/* ---------------- models ---------------- */

/** A Poly Haven glTF, scaled to `height` metres and standing on y = 0, centred on x and z. */
export async function model(L, name, height) {
  const g = (await L.gltf.loadAsync(`${A}models/${name}/${name}.gltf`)).scene;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const b = new THREE.Box3().setFromObject(g); g.scale.setScalar(height / (b.max.y - b.min.y)); g.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(g), w = new THREE.Group();
  g.position.set(-(c.min.x + c.max.x) / 2, -c.min.y, -(c.min.z + c.max.z) / 2); w.add(g);
  return w;
}

/* ---------------- geometry ---------------- */

export function worldUV(g, k = 0.3) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u * k, v * k);
  }
  uv.needsUpdate = true; return g;
}
export const slab = (w, h, d, x, y, z, k = 0.3) => worldUV(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k);
export const merge = (a) => mergeGeometries(a.map((g) => (g.index ? g.toNonIndexed() : g)));
export const mesh = (g, m, { cast = true, recv = true } = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };
export const brass = (rough = 0.26) => new THREE.MeshStandardMaterial({ color: 0xd6a548, metalness: 1, roughness: rough });

/** Tint a Poly Haven plaster toward a paint colour while keeping its grain. */
export function tinted(m, hex, gain = 1) { m = m.clone(); m.color = new THREE.Color(hex).multiplyScalar(gain); return m; }

/* ---------------- flowers and leaves ---------------- */

export function marigoldGeo(radius = 0.07, N = MOBILE ? 44 : 64) {
  // a double marigold: concentric rings of cupped, ruffled petals. Inner rings stand upright and short, outer rings open out and droop.
  const L = MOBILE ? 5 : 6, parts = [], q = new THREE.Quaternion(), m = new THREE.Matrix4(), e = new THREE.Euler();
  const SX = MOBILE ? 3 : 4, SY = MOBILE ? 4 : 5;
  for (let l = 0; l < L; l++) {
    const k = l / (L - 1), count = Math.round(7 + l * (MOBILE ? 3.6 : 5)), len = 0.3 + 0.62 * k ** 0.8, wid = 0.3 + 0.3 * k;
    const tilt = 0.18 + k * 1.28, phase = rnd(0, TAU);
    for (let i = 0; i < count; i++) {
      const g = new THREE.PlaneGeometry(1, 1, SX, SY), p = g.attributes.position, col = new Float32Array(p.count * 3), ph = rnd(0, TAU), shade = rnd(0.82, 1.12);
      for (let v = 0; v < p.count; v++) {
        const x = p.getX(v) * 2, y = p.getY(v) + 0.5;                          // x -1..1 across, y 0 base .. 1 tip
        const w = Math.sin(Math.PI * (0.2 + 0.8 * y) ** 0.85) ** 0.7 * wid;     // broad near the tip, narrow at the base
        const ruffle = Math.sin(x * 7 + ph) * 0.05 * y * y + Math.sin(x * 15 + ph * 2) * 0.025 * y;
        const yy = y * len * (1 + 0.1 * Math.cos(x * 3.1)) + ruffle * len;      // wavy scalloped edge
        const zz = -x * x * w * 0.7 * (0.4 + y) + y * y * len * 0.32 + Math.sin(x * 9 + ph) * 0.03 * y;
        p.setXYZ(v, x * w, yy, zz);
        const b = (0.28 + 0.72 * y ** 0.8) * (0.55 + 0.45 * k) * shade * (1 - 0.1 * Math.abs(x));
        col.set([b, b * (0.9 + 0.12 * y), b * (0.78 + 0.1 * y)], v * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      q.setFromEuler(e.set(tilt + rnd(-0.08, 0.08), phase + (i / count) * TAU + rnd(-0.12, 0.12), 0, 'YXZ'));
      m.compose(new THREE.Vector3(0, 0.02 * k, 0), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m);
      parts.push(g);
    }
  }
  const geo = mergeGeometries(parts); geo.scale(radius, radius * 0.9, radius); geo.computeVertexNormals(); geo.computeBoundingSphere();
  return geo;
}
export const ORANGES = [0xff8a0f, 0xf5a300, 0xe8650a, 0xffb21a, 0xf08410].map((c) => new THREE.Color(c));
export function marigolds(samples, radius = 0.075) {
  const im = new THREE.InstancedMesh(marigoldGeo(radius), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: 0x3a1a00, side: THREE.DoubleSide }), samples.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  samples.forEach(([p, up], i) => {
    q.setFromUnitVectors(Y, up.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.random() * TAU));
    s.setScalar(rnd(0.85, 1.2)); m.compose(p, q, s); im.setMatrixAt(i, m); im.setColorAt(i, ORANGES[i % ORANGES.length]);
  });
  im.castShadow = false; im.receiveShadow = false; im.instanceMatrix.needsUpdate = true; return im;
}
/** Samples along a hanging garland: a sag between a and b. */
export function swag(a, b, sag, step = 0.115) {
  const out = [], len = a.distanceTo(b), n = Math.max(2, Math.round(len / step));
  for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); out.push([p, new THREE.Vector3(rnd(-0.6, 0.6), 1, rnd(-0.6, 0.6))]); }
  return out;
}

/** A single mango leaf: a pointed lance with a gentle droop, 0.3 m long, hanging down from its stem at the origin. */
export function mangoLeafGeo() {
  const W = 3, H = 8, g = new THREE.PlaneGeometry(1, 1, W, H), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = 1 - (p.getY(i) + 0.5), x = p.getX(i);                  // t: 0 at the stem, 1 at the tip
    const w = 0.115 * Math.sin(Math.PI * Math.pow(t, 0.7)) ** 0.8 + 0.004;
    p.setXYZ(i, x * w * 2, -t * 0.3, Math.abs(x) * 0.03 + t * t * 0.03);
    const k = 0.45 + 0.4 * (1 - Math.abs(x) * 1.2) * (1 - t * 0.4);
    col.set([0.07 * k * 2, 0.34 * k * 1.6, 0.06 * k * 1.4], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/** A row of mango leaves strung along `pts` (Vector3 list), hanging down. */
export function leafString(pts, jitter = 0.4) {
  const im = new THREE.InstancedMesh(mangoLeafGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), pts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  pts.forEach((p, i) => {
    e.set(rnd(-0.25, 0.25), rnd(-jitter, jitter) + (i % 2 ? 0.5 : -0.5), rnd(-0.3, 0.3)); q.setFromEuler(e); s.setScalar(rnd(0.9, 1.15));
    m.compose(p, q, s); im.setMatrixAt(i, m);
    im.setColorAt(i, new THREE.Color().setHSL(rnd(0.27, 0.33), rnd(0.4, 0.55), rnd(0.75, 1.1) * 0.5));
  });
  im.castShadow = true; im.instanceMatrix.needsUpdate = true; return im;
}

/* ---------------- flames ---------------- */

export function flameMat(seed = Math.random() * 10) {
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
/** A flame card, base at the origin, billboarded by the caller. */
export function flame(w, h) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, flameMat()); m.renderOrder = 10; return m; }

/** A tall brass lamp (samai): a stepped stem with rings and a shallow oil cup. About 1 m tall at scale 1. */
export function samaiGeo() {
  const pts = [[0, 0], [0.13, 0], [0.14, 0.02], [0.11, 0.045], [0.06, 0.08], [0.045, 0.14], [0.07, 0.18], [0.045, 0.22], [0.04, 0.4], [0.075, 0.43], [0.04, 0.46], [0.04, 0.62], [0.065, 0.66], [0.04, 0.7],
    [0.04, 0.8], [0.1, 0.86], [0.15, 0.93], [0.165, 0.99], [0.15, 1.0], [0.135, 0.97], [0.1, 0.94], [0.0, 0.93]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 36);
}
export const FLOOR_Y = 0;
