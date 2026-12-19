// padharo: photoreal three.js scenes from CC0 Poly Haven scans (see CREDITS.md) plus procedural carving, flame and flowers.
// haveliGate(): a carved sandstone haveli doorway with studded wooden doors; one tap swings them open on a lit courtyard.
// lakePalace(): a lake palace at dusk; scroll glides across Lake Pichola as the lights come on; tap the water to float a diya.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE, TAU, VERT, loaders, pbr as pbrAt, envFrom as envAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const envFrom = (r, L, f) => envAt(r, L, A, f);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// break the visible repeat of a tiling PBR material: blend a second sample (turned a quarter, rescaled) of the same
// texture by low-frequency noise, and vary the brightness a little (diffuse and normal map)
function untile(mat, k = 0.77) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
      float utW(vec2 p){ return smoothstep(.25, .75, .5 + .27 * sin(p.x * 1.3 + 1.7 * sin(p.y * .9)) + .23 * sin(p.y * 1.1 - p.x * .6 + 2.)); }
      vec2 utB(vec2 p){ return mat2(0., 1., -1., 0.) * p * ${k.toFixed(2)} + vec2(.37, .19); }
      void main() {`)
      .replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 utA = texture2D(map, vMapUv), utC = texture2D(map, utB(vMapUv));
        float utw = utW(vMapUv);
        diffuseColor *= mix(utA, utC, utw) * (.9 + .2 * utW(vMapUv * .45 + 4.));
      #endif`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'mix(texture2D(normalMap, vNormalMapUv), texture2D(normalMap, utB(vNormalMapUv)), utW(vNormalMapUv))'));
  };
  mat.customProgramCacheKey = () => 'untile' + k; return mat;
}
const rot = (mat, a) => { for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) { const t = mat[k]; if (t) { t.center.set(0.5, 0.5); t.rotation = a; } } return mat; };

/* ---------------- shapes ---------------- */

// BoxGeometry uvs in metres, so a texture's repeat is 1 / tile size and never stretches
function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  return g;
}
// clone a PBR material with its own texture repeat
function retile(m, rep) { const c = m.clone(); for (const k of ['map', 'normalMap', 'aoMap']) { const t = m[k].clone(); t.repeat.set(rep, rep); t.needsUpdate = true; c[k] = t; } c.roughnessMap = c.metalnessMap = c.aoMap; return c; }

// a pointed Rajasthani arch, drawn onto a Shape or Path
function archPath(p, hw, y0, sp, ap) {
  const h = ap - sp;
  p.moveTo(-hw, y0); p.lineTo(-hw, sp);
  p.bezierCurveTo(-hw, sp + h * 0.55, -hw * 0.45, sp + h * 0.8, 0, ap);
  p.bezierCurveTo(hw * 0.45, sp + h * 0.8, hw, sp + h * 0.55, hw, sp);
  p.lineTo(hw, y0); p.lineTo(-hw, y0);
  return p;
}
function archGeo(hw, y0, sp, ap) { // flat arch with uv 0..1, for glowing windows
  const g = new THREE.ShapeGeometry(archPath(new THREE.Shape(), hw, y0, sp, ap), 12);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + hw) / (2 * hw), (p.getY(i) - y0) / (ap - y0));
  return g;
}
function ringGeo(hw, y0, sp, ap, grow, depth, bevel = 0.03) { // carved surround: outer arch minus inner arch
  const s = archPath(new THREE.Shape(), hw + grow, y0 - 0.4, sp, ap + grow * 1.2);
  s.holes.push(archPath(new THREE.Path(), hw, y0, sp, ap));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 18 });
}

/* ---------------- carved and generated textures ---------------- */

function carved(w, h, draw) {
  const [c, g] = canvas2d(w, h); const [b, bg] = canvas2d(w, h);
  g.fillStyle = '#e9d2aa'; g.fillRect(0, 0, w, h); bg.fillStyle = '#000'; bg.fillRect(0, 0, w, h);
  draw(g, bg, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const k = 0.9 + Math.random() * 0.14; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(img, 0, 0);
  const bt = new THREE.CanvasTexture(b); bt.anisotropy = 8;
  return { map: srgb(c), bump: bt };
}
// a frieze of lotus petals, dentils and rosettes
const frieze = (w, h) => carved(w, h, (g, b) => {
  const n = 22, pw = w / n;
  for (const [ctx, fill, stroke] of [[g, 'rgba(120,80,40,.16)', 'rgba(110,70,35,.55)'], [b, '#fff', '#fff']]) {
    ctx.lineWidth = 3;
    for (let i = 0; i < n; i++) {
      const x = i * pw + pw / 2;
      ctx.beginPath(); ctx.moveTo(x - pw * 0.42, h * 0.62); ctx.quadraticCurveTo(x - pw * 0.42, h * 0.2, x, h * 0.1); ctx.quadraticCurveTo(x + pw * 0.42, h * 0.2, x + pw * 0.42, h * 0.62); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - pw * 0.2, h * 0.58); ctx.quadraticCurveTo(x - pw * 0.2, h * 0.3, x, h * 0.24); ctx.quadraticCurveTo(x + pw * 0.2, h * 0.3, x + pw * 0.2, h * 0.58); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, h * 0.74, pw * 0.15, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillRect(x - pw * 0.4, h * 0.88, pw * 0.34, h * 0.08);
    }
    ctx.fillRect(0, h * 0.82, w, 4);
  }
});
// a pierced stone screen (jali): white = stone, black = open
function jali(size = 256) {
  const [c, g] = canvas2d(size);
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#000';
  const n = 4, s = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s + s / 2, y = j * s + s / 2;
    g.save(); g.translate(x, y);
    g.beginPath();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, rr = k % 2 ? s * 0.2 : s * 0.42; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.beginPath(); g.arc(0, 0, s * 0.07, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.fillStyle = '#000'; g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// a lit arched window: warm glass behind dark mullions
function windowTex() {
  const [c, g] = canvas2d(128, 192);
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#ffd890'); gr.addColorStop(0.6, '#ff9d3c'); gr.addColorStop(1, '#ff7a1c');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 192);
  g.fillStyle = '#2a1205'; g.fillRect(0, 0, 128, 12);
  g.fillRect(60, 0, 8, 192); g.fillRect(0, 96, 128, 8); g.fillRect(0, 180, 128, 12); g.fillRect(0, 0, 8, 192); g.fillRect(120, 0, 8, 192);
  g.globalAlpha = 0.5; g.fillRect(8, 12, 52, 84); g.globalAlpha = 1;
  return srgb(c);
}
// a tileable water normal map from summed waves
function waterNormals(n = 512) {
  const data = new Uint8Array(n * n * 4), W = [];
  for (let i = 0; i < 9; i++) W.push([Math.round(1 + Math.random() * 7) * (Math.random() < 0.5 ? -1 : 1), Math.round(1 + Math.random() * 7), 0.2 + Math.random() * 0.8, Math.random() * TAU]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, a, ph] of W) { const v = Math.cos(TAU * ((kx * x + ky * y) / n) + ph) * a * TAU / n * 2.2; dx += kx * v; dy += ky * v; }
    const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    data[i] = (-dx / l * 0.5 + 0.5) * 255; data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; data[i + 2] = (1 / l * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
const glowTex = (() => { let t; return () => t ??= (() => { const [c, g] = canvas2d(128); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,200,120,1)'); r.addColorStop(0.35, 'rgba(255,140,50,.35)'); r.addColorStop(1, 'rgba(255,100,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return srgb(c); })(); })();

/* ---------------- flame ---------------- */
function flameMat(seed = Math.random() * 10) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 }, seed: { value: seed } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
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
const flameMats = [0, 1, 2, 3].map((i) => flameMat(i * 2.7 + 0.5));
function flame(w, h, i = 0) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, flameMats[i % 4]); m.renderOrder = 10; return m; }
const tickFlames = (t) => flameMats.forEach((m) => (m.uniforms.t.value = t));

/* ---------------- clay diya, marigold, brass ---------------- */
function diyaGeo() {
  const prof = [[0, 0], [0.15, 0], [0.2, 0.02], [0.29, 0.09], [0.34, 0.155], [0.335, 0.17], [0.31, 0.168], [0.26, 0.12], [0.17, 0.085], [0, 0.075]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 40), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), pull = Math.exp(-(a * a) / 0.09) * Math.max(0, v.y - 0.06) * 1.6; v.x += pull * 0.9; v.z *= 1 - pull * 1.2; v.y += pull * 0.15; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function marigoldGeo() {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), s = 1 + 0.16 * Math.sin(a * 13 + v.y * 9) + 0.1 * Math.sin(a * 29 - v.y * 5);
    v.multiply(new THREE.Vector3(s, 0.62 * (0.9 + 0.2 * Math.abs(v.y)), s)); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
const marigoldMat = () => new THREE.MeshPhysicalMaterial({ roughness: 0.7, sheen: 0.7, sheenColor: new THREE.Color(0xffc060), color: 0xffffff });
const MARI = [0xf29a1a, 0xf6c21a, 0xe8780f, 0xfbb12c];
const brass = () => new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.32 });

// a swag of marigold heads between two points, optionally with hanging strands
function garland(a, b, sag, n, size, strands = 0, strandLen = 0.5) {
  const pts = [], sizes = [], q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const t = i / n; q.lerpVectors(a, b, t); q.y -= Math.sin(Math.PI * t) * sag; pts.push(q.clone()); sizes.push(size); }
  for (let s = 1; s <= strands; s++) {
    const t = s / (strands + 1); q.lerpVectors(a, b, t); q.y -= Math.sin(Math.PI * t) * sag;
    const len = strandLen * (0.6 + 0.6 * Math.sin(Math.PI * t) + (s % 2) * 0.3), k = Math.floor(len / (size * 1.5));
    for (let j = 1; j <= k; j++) pts.push(new THREE.Vector3(q.x, q.y - j * size * 1.5, q.z + (j % 2) * 0.01));
    pts.push(new THREE.Vector3(q.x, q.y - (k + 1) * size * 1.5, q.z));
  }
  return pts.map((p, i) => ({ p, s: sizes[i] ?? size * 0.9 }));
}
function flowers(list) {
  const m = new THREE.InstancedMesh(marigoldGeo(), marigoldMat(), list.length), mx = new THREE.Matrix4(), qq = new THREE.Quaternion(), col = new THREE.Color();
  list.forEach(({ p, s }, i) => {
    mx.compose(p, qq.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 1.2 + 1.3, Math.random() * 6, (Math.random() - 0.5) * 0.6)), new THREE.Vector3(s, s, s).multiplyScalar(0.85 + Math.random() * 0.3));
    m.setMatrixAt(i, mx); m.setColorAt(i, col.setHex(MARI[(Math.random() * MARI.length) | 0]));
  });
  m.castShadow = m.receiveShadow = true; return m;
}

// fit a loaded glTF to a height, base on y=0, centred in x and z
function fit(root, height) {
  const b = new THREE.Box3().setFromObject(root), s = height / (b.max.y - b.min.y); root.scale.setScalar(s);
  b.setFromObject(root); const c = b.getCenter(new THREE.Vector3()); root.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
  const w = new THREE.Group(); w.add(root); w.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return w;
}

// a carved stone jharokha: bracketed balcony, four pillars, pointed arch, chajja roof and dome. Faces +z, origin at the wall.
function jharokha(stone, sandy, glow) {
  const g = new THREE.Group(), box = (w, h, d, x, y, z, m = stone) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(1.7, 0.14, 1.0, 0, 0, 0.5); box(1.45, 0.14, 0.75, 0, -0.13, 0.4); box(1.1, 0.14, 0.5, 0, -0.26, 0.3); box(0.6, 0.14, 0.28, 0, -0.39, 0.2);
  box(1.75, 0.07, 1.05, 0, 0.1, 0.5);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), glow); back.position.set(0, 0.95, 0.02); g.add(back);
  for (const [x, z] of [[-0.75, 0.95], [0.75, 0.95], [-0.75, 0.1], [0.75, 0.1]]) {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.55, 14), stone); pil.position.set(x, 0.9, z); pil.castShadow = true; g.add(pil);
    box(0.16, 0.08, 0.16, x, 0.18, z); box(0.15, 0.09, 0.15, x, 1.7, z);
  }
  const par = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.55), sandy); par.position.set(0, 0.45, 0.97); g.add(par);
  for (const s of [-1, 1]) { const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55), sandy); sp.position.set(s * 0.77, 0.45, 0.52); sp.rotation.y = s * Math.PI / 2; g.add(sp); }
  const ring = new THREE.Mesh(ringGeo(0.62, 0.6, 1.3, 1.78, 0.12, 0.12, 0.02), stone); ring.position.set(0, 0, 1.0); ring.castShadow = true; g.add(ring);
  box(2.0, 0.1, 1.28, 0, 1.98, 0.52); box(1.85, 0.07, 1.14, 0, 2.06, 0.52);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 18, 0, TAU, 0, Math.PI / 2), stone); dome.scale.set(1.05, 1.25, 0.82); dome.position.set(0, 2.09, 0.52); dome.castShadow = true; g.add(dome);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3, 10), brass()); fin.position.set(0, 2.98, 0.52); g.add(fin);
  const kal = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), brass()); kal.position.set(0, 2.86, 0.52); g.add(kal);
  return g;
}

/* =====================================================================
   GATE: the haveli doorway
   ===================================================================== */
export async function haveliGate(canvas, { onProgress } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = !MOBILE; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0812);
  scene.fog = new THREE.FogExp2(0x120a14, 0.012);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  const [env, wallM, trimM, woodM, floorM, clayM, lantern, elephant, pot] = await Promise.all([
    envFrom(r, L, 'qwantani_night_puresky_1k.hdr'),
    pbr(L, 'red_sandstone_wall', 0.3, { color: 0xd9a58a }),
    pbr(L, 'white_sandstone_bricks', 0.6, { color: 0xeccaa0 }),
    pbr(L, 'dark_wooden_planks', 1, { color: 0xb58a62 }),
    pbr(L, 'large_sandstone_blocks_01', 0.35, { color: 0xc9a98a }),
    pbr(L, 'sand_02', 3, { color: 0xc0603a }),
    L.gltf.loadAsync(`${A}models/diya_lantern/model.gltf`),
    L.gltf.loadAsync(`${A}models/carved_wooden_elephant/carved_wooden_elephant.gltf`),
    L.gltf.loadAsync(`${A}models/brass_pot_01/brass_pot_01.gltf`),
  ]);
  scene.environment = env; scene.environmentIntensity = 0.22; scene.background = env; scene.backgroundIntensity = 0.3; scene.backgroundBlurriness = 0.05;
  rot(woodM, Math.PI / 2); untile(wallM); wallM.normalScale.set(1.6, 1.6); trimM.normalScale.set(1.4, 1.4);
  const gold = brass();
  const HW = 1.45, SP = 2.7, AP = 4.3, WALL_W = 18, WALL_H = 9.5;
  const add = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };

  // the wall, with the doorway cut through
  const ws = new THREE.Shape(); ws.moveTo(-WALL_W / 2, -0.5); ws.lineTo(WALL_W / 2, -0.5); ws.lineTo(WALL_W / 2, WALL_H); ws.lineTo(-WALL_W / 2, WALL_H); ws.closePath();
  ws.holes.push(archPath(new THREE.Path(), HW, 0, SP, AP));
  const wall = add(new THREE.Mesh(new THREE.ExtrudeGeometry(ws, { depth: 0.9, bevelEnabled: false, curveSegments: 20 }), wallM)); wall.position.z = -0.9;
  // carved surround, pilasters, eave and frieze
  const sur = add(new THREE.Mesh(ringGeo(HW, 0, SP, AP, 0.42, 0.3), trimM)); sur.position.z = 0;
  const ring2 = add(new THREE.Mesh(ringGeo(HW + 0.42 + 0.06, 0, SP, AP + 0.5, 0.18, 0.2, 0.025), trimM)); ring2.position.z = 0;
  const fr = frieze(2048, 256), friezeM = new THREE.MeshStandardMaterial({ map: fr.map, bumpMap: fr.bump, bumpScale: 3.5, roughness: 0.85 });
  const band = add(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.65), friezeM), false); band.position.set(0, AP + 1.02, 0.01);
  const band2 = add(new THREE.Mesh(new THREE.PlaneGeometry(WALL_W - 0.4, 0.55), friezeM), false); band2.position.set(0, 6.9, 0.01);
  friezeM.map.wrapS = THREE.RepeatWrapping; band2.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 3.4; });
  for (const s of [-1, 1]) {
    const p = add(new THREE.Mesh(new THREE.BoxGeometry(0.34, SP + 0.4, 0.42), trimM)); p.position.set(s * (HW + 0.62), (SP + 0.4) / 2, 0.21);
    const cap = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.56), trimM)); cap.position.set(s * (HW + 0.62), SP + 0.5, 0.25);
    const base = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.56), trimM)); base.position.set(s * (HW + 0.62), 0.15, 0.25);
  }
  const chajja = add(new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 1.0), trimM)); chajja.position.set(0, 6.05, 0.5);
  for (let i = -6; i <= 6; i++) { const br = add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.8), trimM)); br.position.set(i * 0.5, 5.8, 0.4); }
  const cornice = add(new THREE.Mesh(new THREE.BoxGeometry(WALL_W, 0.35, 0.5), trimM)); cornice.position.set(0, WALL_H, 0.15);
  for (let i = 0; i < 36; i++) { const c = add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.45, 0.34), trimM)); c.position.set(-WALL_W / 2 + 0.25 + i * 0.5, WALL_H + 0.4, 0.15); }

  // fanlight jali above the doors, lit from behind
  const warmBack = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.0, 0.45) });
  const fanBack = new THREE.Mesh(archGeo(HW, SP - 0.05, SP, AP), warmBack); fanBack.position.z = -0.5; scene.add(fanBack);
  const jt = jali(); jt.repeat.set(2, 2);
  const fan = new THREE.Mesh(archGeo(HW, SP - 0.04, SP, AP), new THREE.MeshStandardMaterial({ color: 0xa8825c, roughness: 0.8, alphaMap: jt, alphaTest: 0.5, side: THREE.DoubleSide }));
  fan.position.z = -0.12; fan.castShadow = false; scene.add(fan);
  fan.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 2));

  // the doors
  const leaves = [];
  const studGeo = new THREE.SphereGeometry(0.042, 12, 8); studGeo.scale(1, 1, 0.65);
  for (const side of [-1, 1]) {
    const lw = HW - 0.02, lh = SP, g = new THREE.Group(); g.position.set(side * (HW - 0.01), 0, -0.45);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.14), woodM); slab.position.set(-side * lw / 2, lh / 2, 0); slab.castShadow = slab.receiveShadow = true; g.add(slab);
    const studs = []; const mx = new THREE.Matrix4();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) studs.push([-side * (0.2 + i * (lw - 0.4) / 3), 0.22 + j * (lh - 0.44) / 8]);
    const sm = new THREE.InstancedMesh(studGeo, gold, studs.length); studs.forEach(([x, y], i) => sm.setMatrixAt(i, mx.makeTranslation(x, y, 0.075))); sm.castShadow = true; g.add(sm);
    for (const y of [0.45, 1.35, 2.25]) { const b = new THREE.Mesh(new THREE.BoxGeometry(lw - 0.04, 0.07, 0.03), gold); b.position.set(-side * lw / 2, y, 0.08); g.add(b); }
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10), gold); boss.scale.z = 0.5; boss.position.set(-side * (lw - 0.2), 1.3, 0.1); g.add(boss);
    const ringH = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 10, 36), gold); ringH.position.set(-side * (lw - 0.2), 1.19, 0.12); ringH.castShadow = true; g.add(ringH);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, lh, 0.06), gold); edge.position.set(-side * (lw - 0.02), lh / 2, 0.07); g.add(edge);
    scene.add(g); leaves.push({ g, side });
  }

  // courtyard beyond the doors
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(7, 22), floorM), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -11.5);
  const apron = add(new THREE.Mesh(new THREE.PlaneGeometry(40, 30), floorM), false); apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0, 15);
  for (const s of [-1, 1]) { const sw = add(new THREE.Mesh(new THREE.PlaneGeometry(22, 8), wallM), false); sw.position.set(s * 3.5, 4, -11.5); sw.rotation.y = -s * Math.PI / 2; }
  const back = add(new THREE.Mesh(new THREE.PlaneGeometry(7, 8), wallM), false); back.position.set(0, 4, -22.5);
  const winTex = windowTex(), winM = new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.5, 1.2, 0.9) });
  const wg = archGeo(0.75, 0, 1.9, 3.1);
  for (const [x, z, ry] of [[-3.45, -5, Math.PI / 2], [3.45, -5, -Math.PI / 2], [-3.45, -10, Math.PI / 2], [3.45, -10, -Math.PI / 2], [0, -22.4, 0], [-2, -22.4, 0], [2, -22.4, 0]]) { const w = new THREE.Mesh(wg, winM); w.position.set(x, 0.9, z); w.rotation.y = ry; scene.add(w); }
  for (const z of [-3.5, -7.5, -11.5]) for (const s of [-1, 1]) {
    const col = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.6, 16), trimM)); col.position.set(s * 2.4, 2.3, z);
    const cap = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.5), trimM)); cap.position.set(s * 2.4, 4.7, z);
  }

  // diyas: a path of light from the street to the door, and more inside
  const dGeo = diyaGeo(), dm = new THREE.InstancedMesh(dGeo, clayM, 40), mx = new THREE.Matrix4(), qq = new THREE.Quaternion(), diyaSpots = [];
  const lamp = (x, z, s = 0.38) => diyaSpots.push([x, z, s]);
  for (let i = 0; i < 7; i++) { lamp(-1.2, 1.4 + i * 1.15); lamp(1.2, 1.4 + i * 1.15); }
  for (let i = 0; i < 5; i++) { lamp(-0.9, -1.5 - i * 2.6); lamp(0.9, -1.5 - i * 2.6); }
  lamp(-0.5, 0.7); lamp(0.5, 0.7);
  diyaSpots.forEach(([x, z, s], i) => {
    dm.setMatrixAt(i, mx.compose(new THREE.Vector3(x, 0.005, z), qq.setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(s, s, s)));
    const f = flame(0.2, 0.34, i); f.position.set(x + 0.09 * s * 2, 0.1 * s * 1.6, z); f.userData.base = 0.3 + Math.random() * 0.2; scene.add(f); diyaSpots[i].f = f;
  });
  dm.count = diyaSpots.length; dm.castShadow = dm.receiveShadow = true; scene.add(dm);

  // the toran: marigold swags and strands across the arch
  const tor = new THREE.Group();
  const pts = [
    ...garland(new THREE.Vector3(-HW - 0.35, SP + 0.55, 0.45), new THREE.Vector3(0, AP + 0.35, 0.45), 0.0, 22, 0.085, 0),
    ...garland(new THREE.Vector3(0, AP + 0.35, 0.45), new THREE.Vector3(HW + 0.35, SP + 0.55, 0.45), 0.0, 22, 0.085, 0),
    ...garland(new THREE.Vector3(-HW - 0.7, 5.3, 0.55), new THREE.Vector3(HW + 0.7, 5.3, 0.55), 0.55, 46, 0.085, 11, 0.8),
    ...garland(new THREE.Vector3(-HW - 0.7, 5.3, 0.6), new THREE.Vector3(-HW - 0.7, 0.2, 0.6), 0, 30, 0.09, 0),
    ...garland(new THREE.Vector3(HW + 0.7, 5.3, 0.6), new THREE.Vector3(HW + 0.7, 0.2, 0.6), 0, 30, 0.09, 0),
  ];
  tor.add(flowers(pts)); scene.add(tor);
  // mango-leaf tips on the strands
  { const leafG = new THREE.ConeGeometry(0.06, 0.32, 5); leafG.scale(1, 1, 0.15); leafG.rotateX(Math.PI);
    const lm = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: 0x2f6a2a, roughness: 0.6 }), 14); const m4 = new THREE.Matrix4();
    for (let i = 0; i < 14; i++) lm.setMatrixAt(i, m4.makeTranslation(-HW - 0.5 + (i / 13) * (2 * HW + 1), 5.12 - Math.sin(Math.PI * (i / 13)) * 0.55 - 0.02, 0.57)); tor.add(lm); }

  // flanking: jharokhas, lanterns, elephants, brass pots
  const sandy = new THREE.MeshStandardMaterial({ map: fr.map, bumpMap: fr.bump, bumpScale: 2, roughness: 0.85, side: THREE.DoubleSide });
  const jt2 = jali(); jt2.repeat.set(3, 1); const jaliM = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.8, alphaMap: jt2, alphaTest: 0.5, side: THREE.DoubleSide });
  const jGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.0, 0.5) });
  for (const s of [-1, 1]) { const j = jharokha(trimM, jaliM, jGlow); j.position.set(s * 5.4, 3.4, 0); scene.add(j); const j2 = jharokha(trimM, jaliM, jGlow); j2.position.set(s * 2.9, 6.4, 0); j2.scale.setScalar(0.8); scene.add(j2); }
  const lights = [];
  for (const s of [-1, 1]) {
    const lt = lantern.scene.clone(true), lw = fit(lt, 0.7); lw.position.set(s * 3.1, 3.4, 0.55); scene.add(lw);
    const pl = new THREE.PointLight(0xff9a45, 14, 12, 1.6); pl.position.set(s * 3.1, 3.45, 1.0); scene.add(pl); lights.push(pl);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); gl.scale.setScalar(1.6); gl.position.set(s * 3.1, 3.5, 0.6); scene.add(gl);
    const el = fit(elephant.scene.clone(true), 1.05); el.position.set(s * 3.3, 0.35, 1.6); el.rotation.y = Math.PI / 2 + s * 0.4; scene.add(el);
    const plinth = add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.35, 0.8), trimM)); plinth.position.set(s * 3.3, 0.175, 1.6);
    const pt = fit(pot.scene.clone(true), 0.8); pt.position.set(s * 2.3, 0, 1.3); scene.add(pt);
    const mari = flowers(Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, rr = Math.sqrt(i / 16) * 0.2; return { p: new THREE.Vector3(s * 2.3 + Math.cos(a) * rr, 0.84 + (1 - i / 16) * 0.06, 1.3 + Math.sin(a) * rr), s: 0.075 }; })); scene.add(mari);
  }
  // door lights
  const warm = new THREE.PointLight(0xff9a40, 30, 22, 1.5); warm.position.set(0, 2.6, -4); scene.add(warm);
  const warm2 = new THREE.PointLight(0xff8a30, 22, 18, 1.5); warm2.position.set(0, 2.2, -12); scene.add(warm2);
  const front = new THREE.PointLight(0xffa860, 10, 14, 1.7); front.position.set(0, 1.4, 3.4); scene.add(front);
  const moon = new THREE.DirectionalLight(0x8fa6e8, 0.9); moon.position.set(-5, 9, 8); moon.castShadow = !MOBILE;
  moon.shadow.mapSize.setScalar(2048); moon.shadow.camera.left = -10; moon.shadow.camera.right = 10; moon.shadow.camera.top = 11; moon.shadow.camera.bottom = -2; moon.shadow.camera.far = 40; moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.03;
  scene.add(moon);
  const hint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, depthTest: false })); hint.scale.setScalar(1.3); hint.position.set(0, 1.25, 0.4); hint.renderOrder = 20; scene.add(hint);

  const post = composer(r, scene, cam, { ao: false, bloom: [0.45, 0.5, 0.85], grade: { tint: new THREE.Color(1.05, 0.98, 0.92), lift: new THREE.Color(0.02, 0.008, 0.015), vig: 1.0 } });
  let raf = 0, t0 = performance.now(), openedAt = -1, resolveDone; const done = new Promise((res) => (resolveDone = res));
  const api = { opened: false, done: () => done, open() { if (api.opened) return; api.opened = true; openedAt = (performance.now() - t0) / 1000; api.onOpen?.(); }, dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); } };
  const look = new THREE.Vector3();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000;
    const portrait = aspect < 0.9; cam.fov = portrait ? 52 : 38; cam.updateProjectionMatrix();
    tickFlames(t);
    const o = openedAt < 0 ? 0 : (t - openedAt), e = ease(range(o, 0, 1.9)), dA = ease(range(o, 0.1, 1.35)) * 1.8;
    leaves.forEach(({ g, side }) => (g.rotation.y = -side * dA));
    const dist = portrait ? 12.5 : 11, h = portrait ? 3.2 : 2.6;
    cam.position.set(Math.sin(t * 0.2) * 0.15 + (portrait ? 0 : 0.0), h + Math.sin(t * 0.17) * 0.05 + e * -0.6, dist - e * (dist - 0.6));
    look.set(0, (portrait ? 3.8 : 3.95) - e * 0.9, -2 - e * 10); cam.lookAt(look);
    hint.material.opacity = (0.5 + 0.35 * Math.sin(t * 2.4)) * (1 - e); hint.scale.setScalar(1.1 + 0.25 * Math.sin(t * 2.4));
    warm.intensity = 30 * (1 + e * 1.2) * (0.94 + 0.06 * Math.sin(t * 9) + 0.03 * Math.sin(t * 23)); lights.forEach((l, i) => (l.intensity = 14 * (0.9 + 0.1 * Math.sin(t * 8 + i * 2) + 0.05 * Math.sin(t * 21 + i))));
    diyaSpots.forEach((d) => d.f?.scale.set(1, 0.85 + 0.2 * Math.sin(t * 9 + d.f.userData.base * 20), 1));
    post.c.render();
    if (api.opened && o > 1.8) resolveDone();
  }
  raf = requestAnimationFrame(frame);
  return api;
}

/* =====================================================================
   STAGE: Lake Pichola at dusk, from the water to the palace
   ===================================================================== */
export async function lakePalace(canvas, { onProgress, onDiya } = {}) {
  const r = renderer(canvas);
  const L = loaders(onProgress);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
  const [dusk, night, stone, plinthM, clayM] = await Promise.all([
    L.hdr.loadAsync(`${A}hdri/qwantani_sunset_puresky_1k.hdr`),
    L.hdr.loadAsync(`${A}hdri/qwantani_night_puresky_1k.hdr`),
    pbr(L, 'white_sandstone_bricks', 0.25, { color: 0xf0d2a8 }),
    pbr(L, 'large_sandstone_blocks_01', 0.2, { color: 0xd8b48e }),
    pbr(L, 'sand_02', 3, { color: 0xc0603a }),
  ]);
  const pm = new THREE.PMREMGenerator(r); const env = pm.fromEquirectangular(dusk).texture; pm.dispose();
  dusk.mapping = night.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = env; scene.background = dusk; scene.backgroundIntensity = 0.75;
  // face the glow toward the left of the palace
  const AZ = 2.7; scene.backgroundRotation.y = AZ; scene.environmentRotation.y = AZ;
  scene.fog = new THREE.FogExp2(0xb9806a, 0.0042);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: night, color: 0x6a7aa8, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: true }));
  sky.rotation.y = AZ; sky.renderOrder = -10; scene.add(sky);

  // water
  const water = new Water(new THREE.PlaneGeometry(900, 900), {
    textureWidth: MOBILE ? 512 : 1024, textureHeight: MOBILE ? 512 : 1024, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(-0.5, 0.3, -0.8).normalize(), sunColor: 0xffb070,
    waterColor: 0x14262c, distortionScale: 1.5, fog: true, alpha: 1, size: 2.2,
  });
  water.rotation.x = -Math.PI / 2; scene.add(water);

  // palace
  const P = new THREE.Group(); P.position.set(0, 0, -36); scene.add(P);
  const box = (w, h, d, x, y, z, m = stone) => { const o = new THREE.Mesh(boxGeo(w, h, d), m); o.position.set(x, y, z); P.add(o); return o; };
  const domeM = retile(stone, 0.8);
  box(60, 2.6, 24, 0, 1.2, -9, plinthM);
  for (let i = 0; i < 6; i++) box(16 - i * 0.4, 0.32, 0.7, 0, 0.0 + i * 0.33 - 0.15 + 0.05, 3.4 + (5 - i) * 0.7, plinthM);
  box(32, 8.4, 12, 0, 2.5 + 4.2, -6, stone); box(13, 6.2, 10, -22.5, 2.5 + 3.1, -5, stone); box(13, 6.2, 10, 22.5, 2.5 + 3.1, -5, stone);
  box(32.6, 0.5, 12.5, 0, 11.1, -6, stone); box(32.3, 0.3, 12.3, 0, 6.2, -6, stone); box(13.5, 0.4, 10.5, -22.5, 8.8, -5, stone); box(13.5, 0.4, 10.5, 22.5, 8.8, -5, stone);
  box(32, 0.7, 0.3, 0, 11.7, 0.1, stone); box(13, 0.6, 0.3, -22.5, 9.3, 0.1, stone); box(13, 0.6, 0.3, 22.5, 9.3, 0.1, stone);
  for (const s of [-1, 1]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 11, 28), domeM); tw.position.set(s * 31, 7.8, -1.5); P.add(tw); const tc = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.5, 0.5, 28), domeM); tc.position.set(s * 31, 13.4, -1.5); P.add(tc); }
  // chhatris: instanced pillars, slabs, domes
  const chPos = [[0, 11.4, -2, 1.9], [-6.5, 11.4, -1, 1.35], [6.5, 11.4, -1, 1.35], [-12.5, 11.4, -1, 1.2], [12.5, 11.4, -1, 1.2], [-22.5, 9.2, 0, 1.2], [22.5, 9.2, 0, 1.2], [-17, 9.2, 0, 1.0], [17, 9.2, 0, 1.0], [-28, 9.2, 0, 1.0], [28, 9.2, 0, 1.0], [-31, 13.6, -1.5, 1.7], [31, 13.6, -1.5, 1.7], [0, 12.2, -9, 2.4]];
  { const pil = new THREE.CylinderGeometry(0.1, 0.12, 1.9, 10), parts = [];
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9], [0, 1.0], [-1.0, 0], [1.0, 0]].slice(0, 4)) parts.push(pil.clone().translate(x, 0.95, z));
    parts.push(new THREE.BoxGeometry(2.4, 0.16, 2.4).translate(0, 0.08, 0), new THREE.BoxGeometry(2.3, 0.18, 2.3).translate(0, 1.95, 0));
    const dome = new THREE.SphereGeometry(1.15, 28, 14, 0, TAU, 0, Math.PI / 2); dome.scale(1, 1.25, 1); dome.translate(0, 2.04, 0); parts.push(dome);
    const stoneG = mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g)); const ch = new THREE.InstancedMesh(stoneG, domeM, chPos.length), fm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.9, 8).translate(0, 3.8, 0), brass(), chPos.length), mx = new THREE.Matrix4();
    chPos.forEach(([x, y, z, s], i) => { mx.makeScale(s, s, s).setPosition(x, y, z - 0); ch.setMatrixAt(i, mx); fm.setMatrixAt(i, mx); });
    P.add(ch, fm); }
  // windows
  const wTex = windowTex(), wGeo = archGeo(0.55, 0, 1.4, 2.0), fGeo = archGeo(0.68, -0.08, 1.45, 2.2);
  const wins = [];
  for (let i = 0; i < 11; i++) { const x = -13 + i * 2.6; wins.push([x, 4.0, 0]); if (![2, 5, 8].includes(i)) wins.push([x, 7.3, 0]); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (18.8 + i * 2.5); wins.push([x, 4.0, 0.0]); wins.push([x, 6.5, 0.0]); }
  const winM = new THREE.MeshBasicMaterial({ map: wTex, color: 0xffffff }), win = new THREE.InstancedMesh(wGeo, winM, wins.length), frame = new THREE.InstancedMesh(fGeo, new THREE.MeshBasicMaterial({ color: 0x241309 }), wins.length), mx = new THREE.Matrix4();
  wins.forEach(([x, y], i) => { frame.setMatrixAt(i, mx.makeTranslation(x, y, 0.04)); win.setMatrixAt(i, mx.makeTranslation(x, y, 0.06)); });
  P.add(frame, win);
  const jl = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.8, 0.4) }), jstone = retile(stone, 0.8), jsand = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.85 });
  for (const x of [-7.8, 0, 7.8]) { const j = jharokha(jstone, jsand, jl); j.scale.setScalar(1.25); j.position.set(x, 6.1, 0); P.add(j); }
  const winCols = wins.map(() => 0.85 + Math.random() * 0.3);
  const glow = (k) => { const c = new THREE.Color(); wins.forEach((_, i) => { win.setColorAt(i, c.setScalar(winCols[i] * k)); }); win.instanceColor.needsUpdate = true; };
  glow(0.5);

  // ridges and a far shore, with its lights
  const ridge = (z, h0, h1, col, seed) => {
    const s = new THREE.Shape(); s.moveTo(-420, -10);
    for (let i = 0; i <= 70; i++) { const x = -420 + i * 12; s.lineTo(x, h0 + h1 * (0.5 + 0.5 * Math.sin(i * 0.37 + seed) * Math.sin(i * 0.13 + seed * 2) + 0.25 * Math.sin(i * 0.9 + seed))); }
    s.lineTo(420, -10); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: col, fog: true })); m.position.z = z; scene.add(m); return m;
  };
  ridge(-300, 4, 34, 0x4c3a44, 1); ridge(-230, 2, 22, 0x3a2b36, 4); ridge(-170, 0, 12, 0x2a2029, 7);
  { const n = 420, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 360; pos.set([x, 0.6 + Math.random() * 2.5, -165 - Math.random() * 6], i * 3); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(3, 1.8, 0.8), size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 })); scene.add(pts); scene.userData.town = pts; }

  // lights
  const key = new THREE.DirectionalLight(0xffb070, 2.6); key.position.set(-30, 18, 20); scene.add(key);
  const fill = new THREE.HemisphereLight(0x5a6ea8, 0x2a1a18, 0); scene.add(fill);
  const lamps = [-20, -8, 8, 20].map((x) => { const l = new THREE.PointLight(0xff9a45, 0, 40, 1.4); l.position.set(x, 6, -30); scene.add(l); return l; });

  // floating diyas
  const dGeo = diyaGeo(), diyas = [], rings = [];
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffc080, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  function release(x, z, quiet) {
    const g = new THREE.Group(), s = 0.8; const bowl = new THREE.Mesh(dGeo, clayM); bowl.scale.setScalar(s); g.add(bowl);
    const f = flame(0.42, 0.78, diyas.length); f.position.set(0.2 * s * 1.5, 0.09 * s * 1.8, 0); g.add(f);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); gl.scale.setScalar(2.4); gl.position.set(0.2, 0.35, 0); g.add(gl);
    g.position.set(x, 0.03, z); g.rotation.y = Math.random() * TAU;
    diyas.push({ g, f, born: performance.now(), vx: (Math.random() - 0.5) * 0.12, vz: -0.22 - Math.random() * 0.18, ph: Math.random() * 6 }); scene.add(g);
    if (diyas.length > (MOBILE ? 36 : 56)) { const d = diyas.shift(); scene.remove(d.g); d.g.traverse((o) => o.material?.isSpriteMaterial && o.material.dispose()); }
    if (!quiet) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 40), ringM.clone()); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z); rings.push({ m: ring, t: 0 }); scene.add(ring); }
  }
  for (let i = 0; i < 18; i++) release((Math.random() - 0.5) * 36, 4 - Math.random() * 28, true);

  // camera path
  const camPts = [[0, 2.0, 34], [-2.5, 2.1, 24], [3, 2.3, 14], [-1.5, 2.5, 6], [0, 2.8, 0]].map((a) => new THREE.Vector3(...a));
  const lookPts = [[0, 7, -36], [0, 7.2, -36], [0, 6.5, -36], [0, 5.5, -36], [0, 4.2, -36]].map((a) => new THREE.Vector3(...a));
  const camC = new THREE.CatmullRomCurve3(camPts, false, 'centripetal'), lookC = new THREE.CatmullRomCurve3(lookPts, false, 'centripetal');

  const post = composer(r, scene, cam, { ao: false, bloom: [0.16, 0.5, 1.6], grade: { tint: new THREE.Color(1.1, 0.96, 0.84), lift: new THREE.Color(0.03, 0.012, 0.03), vig: 1.1 } });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let prog = 0, active = true, raf = 0, last = performance.now(), tiltX = 0, tiltY = 0, px = 0, py = 0, count = 0;
  canvas.addEventListener('pointermove', (e) => { px = (e.clientX / innerWidth - 0.5) * 2; py = (e.clientY / innerHeight - 0.5) * 2; });
  canvas.addEventListener('click', (e) => {
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    if (!ray.ray.intersectPlane(plane, hit) || hit.distanceTo(cam.position) > 120) { hit.copy(cam.position).add(ray.ray.direction.clone().multiplyScalar(14)); hit.y = 0; }
    hit.z = Math.max(hit.z, -30); release(hit.x, hit.z); count++; onDiya?.(count);
  });
  const look = new THREE.Vector3(), pos = new THREE.Vector3();
  function frameFn(now) {
    raf = requestAnimationFrame(frameFn);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    const aspect = fitAll(r, cam, canvas, post), portrait = aspect < 0.9; cam.fov = portrait ? 62 : 42; cam.updateProjectionMatrix();
    tickFlames(t); water.material.uniforms.time.value += dt * 0.55;
    const p = prog, u = Math.min(0.9999, p);
    camC.getPoint(u, pos); lookC.getPoint(u, look);
    pos.x += px * 0.5 + tiltX * 2; pos.y += -py * 0.15 + tiltY; if (portrait) pos.z -= 7;
    cam.position.copy(pos); cam.lookAt(look);
    const n = ease(range(p, 0.18, 0.85));
    r.toneMappingExposure = lerp(0.52, 0.7, n); scene.environmentIntensity = lerp(1, 0.22, n); scene.backgroundIntensity = lerp(0.75, 0.0, range(p, 0.1, 0.7)); sky.material.opacity = ease(range(p, 0.1, 0.72));
    key.intensity = lerp(4.2, 0.15, n); fill.intensity = n * 0.9; scene.fog.color.setRGB(lerp(0.72, 0.06, n), lerp(0.5, 0.045, n), lerp(0.42, 0.07, n)); scene.fog.density = lerp(0.0042, 0.0034, n);
    winM.color.setScalar(0.5 + n * 1.5); glow(0.5 + n * 1.7);
    lamps.forEach((l, i) => (l.intensity = n * 90 * (0.95 + 0.05 * Math.sin(t * 7 + i))));
    scene.userData.town.material.opacity = ease(range(p, 0.08, 0.6)) * 0.9;
    water.material.uniforms.waterColor.value.setRGB(lerp(0.09, 0.015, n), lerp(0.16, 0.025, n), lerp(0.18, 0.04, n));
    for (let i = diyas.length - 1; i >= 0; i--) {
      const d = diyas[i]; const a = (performance.now() - d.born) / 1000;
      d.g.position.x += d.vx * dt; d.g.position.z += d.vz * dt; d.g.position.y = 0.03 + Math.sin(t * 1.3 + d.ph) * 0.012; d.g.rotation.z = Math.sin(t * 0.9 + d.ph) * 0.03;
      d.f.rotation.y = Math.atan2(cam.position.x - d.g.position.x, cam.position.z - d.g.position.z) - d.g.rotation.y;
      d.g.scale.setScalar(Math.min(1, a * 2) * (d.g.position.z < -30 ? Math.max(0, 1 + (d.g.position.z + 30) / 4) : 1));
      if (d.g.position.z < -34) { scene.remove(d.g); diyas.splice(i, 1); }
    }
    for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.t += dt; q.m.scale.setScalar(1 + q.t * 3); q.m.material.opacity = Math.max(0, 0.6 - q.t * 0.5); if (q.t > 1.2) { scene.remove(q.m); rings.splice(i, 1); } }
    post.c.render();
  }
  raf = requestAnimationFrame(frameFn);
  return {
    setProgress(p) { prog = p; },
    setTilt(t) { tiltX = t.x; tiltY = -t.y * 0.4; },
    setActive(on) { if (on === active) return; active = on; if (on) { last = performance.now(); raf = requestAnimationFrame(frameFn); } else cancelAnimationFrame(raf); },
    release,
    get count() { return count; },
    dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); },
  };
}
