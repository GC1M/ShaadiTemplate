// mandap: photoreal three.js scenes from CC0 Poly Haven scans (see CREDITS.md) plus procedural flame, fire and flowers.
// diyaGate(): clay diyas on a powder rangoli; carry the flame to the wick, then the ring of lamps catches.
// mandap():   marigold mandap around the sacred fire; scroll orbits the camera through the seven steps;
//             tap or drag to shower petals.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE, TAU, VERT, loaders, pbr as pbrAt, envFrom as envAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const envFrom = (r, L, f) => envAt(r, L, A, f);
const canvas2d = (w, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')]; };
const srgb = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------------- rangoli in coloured powder ---------------- */
function rangoli(size = 1024) {
  const [c, g] = canvas2d(size); const C = size / 2, S = size / 1024;
  g.fillStyle = '#5a3326'; g.fillRect(0, 0, size, size);
  const ring = (n, r0, r1, col, w = 0.5) => {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) {
      g.save(); g.translate(C, C); g.rotate((i / n) * TAU);
      g.beginPath(); g.moveTo(r0, 0); g.quadraticCurveTo((r0 + r1) / 2, (r1 - r0) * w, r1, 0); g.quadraticCurveTo((r0 + r1) / 2, -(r1 - r0) * w, r0, 0); g.fill(); g.restore();
    }
  };
  const disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(C, C, r, 0, TAU); g.fill(); };
  const dots = (n, r, rad, col) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.beginPath(); g.arc(C + Math.cos(a) * r, C + Math.sin(a) * r, rad, 0, TAU); g.fill(); } };
  disc(500 * S, '#f3ead8');
  disc(492 * S, '#7a1630');
  ring(32, 380 * S, 488 * S, '#f0a028', 0.32); ring(32, 398 * S, 462 * S, '#d8461e', 0.2);
  dots(64, 372 * S, 6 * S, '#f6efe0');
  disc(362 * S, '#3a1a5a');
  ring(24, 250 * S, 356 * S, '#c8186a', 0.36); ring(24, 270 * S, 336 * S, '#f78fb3', 0.2);
  g.save(); g.translate(C, C); g.rotate(Math.PI / 24); g.translate(-C, -C); ring(24, 262 * S, 346 * S, '#1d7a52', 0.12); g.restore();
  dots(48, 244 * S, 5 * S, '#ffd34a');
  disc(234 * S, '#164a7a');
  ring(16, 120 * S, 228 * S, '#f2c014', 0.38); ring(16, 140 * S, 208 * S, '#f6efe0', 0.18);
  disc(114 * S, '#9a1a1a'); ring(12, 40 * S, 110 * S, '#f0a028', 0.4); disc(38 * S, '#f2c014'); disc(16 * S, '#9a1a1a');
  // powder edges are soft: blur the drawing, then grain every pixel and add stray specks
  { const [tc, tg] = canvas2d(size); tg.drawImage(c, 0, 0); g.filter = `blur(${2.2 * S}px)`; g.drawImage(tc, 0, 0); g.filter = 'none'; }
  const img = g.getImageData(0, 0, size, size), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const k = 0.82 + Math.random() * 0.32; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,220' : '40,20,10'},${Math.random() * 0.25})`; g.fillRect(Math.random() * size, Math.random() * size, 1.4, 1.4); }
  const map = srgb(c);
  // bump: powder sits proud of the floor
  const [bc, bg] = canvas2d(size / 2); bg.filter = 'blur(2px) grayscale(1) contrast(1.4)'; bg.drawImage(c, 0, 0, size / 2, size / 2);
  return { map, bump: new THREE.CanvasTexture(bc) };
}

function footprints() {
  const [c, g] = canvas2d(256);
  g.fillStyle = '#c8101e';
  const foot = (x, flip) => {
    g.save(); g.translate(x, 140); g.scale(flip, 1);
    g.beginPath(); g.ellipse(0, 20, 26, 52, 0.08, 0, TAU); g.fill();
    [[-14, -44, 10], [-1, -52, 8], [10, -50, 7], [19, -44, 6], [25, -36, 5]].forEach(([tx, ty, r]) => { g.beginPath(); g.arc(tx, ty, r, 0, TAU); g.fill(); });
    g.restore();
  };
  foot(92, -1); foot(164, 1);
  const img = g.getImageData(0, 0, 256, 256), d = img.data; // kumkum is powdery too
  for (let i = 3; i < d.length; i += 4) d[i] *= 0.7 + Math.random() * 0.3;
  g.putImageData(img, 0, 0);
  return srgb(c);
}

/* ---------------- flames ---------------- */

// A wick flame: teardrop with a blue root, flickering, on a billboard; bloom does the glow.
function flameMat(seed = Math.random() * 10) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0 }, seed: { value: seed } },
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
function flame(w, h) {
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, flameMat()); m.renderOrder = 10;
  return m;
}

// The havan fire: fbm-noise flame sheets crossed so it reads from every angle.
const NOISE = `
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * n2(p); p *= 2.03; a *= .5; } return s; }`;
function fireMat(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 }, seed: { value: seed } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: VERT,
    fragmentShader: `uniform float t, k, seed; varying vec2 vUv; ${NOISE}
      void main(){
        vec2 uv = vUv; float y = uv.y;
        vec2 q = vec2(uv.x * 3.2 + seed, y * 2.4 - t * 1.9);
        float n = fbm(q + vec2(fbm(q * 1.6 + t * .4), 0.) * .8);
        float body = 1. - abs(uv.x - .5) * 2.; body = pow(clamp(body, 0., 1.), 1.3);
        float f = body * (1.15 - y) * 1.5 - n * y * 1.25 - y * .2 + .05;
        f = clamp(f, 0., 1.) * smoothstep(0., .08, y);
        vec3 c = mix(vec3(.5, .06, .01), vec3(1., .42, .07), smoothstep(.05, .4, f));
        c = mix(c, vec3(1., .88, .55), smoothstep(.4, .85, f));
        float a = smoothstep(.03, .3, f) * k;
        gl_FragColor = vec4(c * a * 1.7, a);
      }`,
  });
}

/* ---------------- clay diya ---------------- */
function makeDiya(clay, gold, scale = 1) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.15, 0], [0.2, 0.02], [0.29, 0.09], [0.34, 0.155], [0.335, 0.17], [0.31, 0.168], [0.26, 0.12], [0.17, 0.085], [0, 0.075]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowlGeo = new THREE.LatheGeometry(prof, 64);
  // pinch a spout into the rim on +x
  const p = bowlGeo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), pull = Math.exp(-(a * a) / 0.09) * Math.max(0, v.y - 0.06) * 1.6;
    v.x += pull * 0.9; v.z *= 1 - pull * 1.2; v.y += pull * 0.15; p.setXYZ(i, v.x, v.y, v.z);
  }
  bowlGeo.computeVertexNormals();
  const bowl = new THREE.Mesh(bowlGeo, clay); bowl.castShadow = bowl.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.009, 8, 80), gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.163;
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.26, 48), new THREE.MeshPhysicalMaterial({ color: 0x4a2e08, roughness: 0.05, clearcoat: 1, metalness: 0.1 }));
  oil.rotation.x = -Math.PI / 2; oil.position.y = 0.118;
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1 }));
  wick.rotation.z = -1.0; wick.position.set(0.36, 0.16, 0);
  const tipPos = new THREE.Vector3(0.43, 0.2, 0);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff5a10, emissiveIntensity: 0 })); tip.position.copy(tipPos);
  const f = flame(0.26, 0.34); f.position.copy(tipPos);
  const light = new THREE.PointLight(0xff9440, 0, 7, 1.8); light.position.copy(tipPos).y += 0.14;
  g.add(bowl, rim, oil, wick, tip, f, light); g.scale.setScalar(scale);
  g.userData = { flame: f, light, tip, tipPos };
  return g;
}

/* ================================================================ diya gate */

export async function diyaGate(canvas, { onProgress } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050203);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.03, 50);
  const [env, stone, clayM] = await Promise.all([
    envFrom(r, L, 'qwantani_night_puresky_1k.hdr'),
    pbr(L, 'red_sandstone_pavement', 1.2, { color: 0x8a6a5a }),
    pbr(L, 'clay_plaster', 3, { color: 0xd06a3c }),
  ]);
  scene.environment = env; scene.environmentIntensity = 0.06;
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 1, roughness: 0.3 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), stone); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const rg = rangoli();
  const rang = new THREE.Mesh(new THREE.CircleGeometry(3.2, 128), new THREE.MeshStandardMaterial({ map: rg.map, bumpMap: rg.bump, bumpScale: 3, roughness: 1 }));
  rang.rotation.x = -Math.PI / 2; rang.position.y = 0.003; rang.receiveShadow = true; scene.add(rang);

  const main = makeDiya(clayM, gold, 1.5); main.rotation.y = 0.25; scene.add(main);
  main.userData.light.castShadow = true; main.userData.light.shadow.mapSize.setScalar(1024); main.userData.light.shadow.bias = -0.003;
  const ring = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, d = makeDiya(clayM, gold, 0.62);
    d.position.set(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6); d.rotation.y = -a + Math.PI; scene.add(d); ring.push(d);
  }
  // marigold heads scattered on the rangoli
  const loose = new THREE.InstancedMesh(marigoldGeo(), new THREE.MeshPhysicalMaterial({ roughness: 0.65, sheen: 0.6, sheenColor: new THREE.Color(0xffc060), vertexColors: true }), 26);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + 0.12, rr = 1.85 + (i % 2) * 0.12;
    loose.setMatrixAt(i, m4.compose(new THREE.Vector3(Math.cos(a) * rr, 0.045, Math.sin(a) * rr), q.setFromEuler(new THREE.Euler(-1.2 + Math.random() * 0.4, Math.random() * 6, 0)), new THREE.Vector3(0.9, 0.9, 0.9)));
    loose.setColorAt(i, col.setHex(i % 3 ? 0xf29a1a : 0xf6c21a));
  }
  loose.castShadow = loose.receiveShadow = true; scene.add(loose);

  // the guest's flame: a taper tip that follows the pointer
  const taper = flame(0.18, 0.26); taper.material.uniforms.k.value = 1; scene.add(taper);
  const taperLight = new THREE.PointLight(0xffa050, 1.6, 3, 1.8); scene.add(taperLight);

  const post = composer(r, scene, cam, { ao: false, bloom: [0.8, 0.5, 0.7], grade: { tint: new THREE.Color(1.06, 0.98, 0.9), lift: new THREE.Color(0.02, 0.008, 0.01), vig: 1.1 } });

  const ndc = new THREE.Vector2(0.3, -0.5), ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = new THREE.Vector3(), wick = new THREE.Vector3(), tmp = new THREE.Vector3();
  let near = 0, lit = 0, litAt = 0, raf = 0, t0 = performance.now(), onLit, pointerSeen = false;
  const move = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); pointerSeen = true; };
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', move);
  const lamps = [main, ...ring].map((d) => d.userData);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000;
    cam.fov = aspect < 0.8 ? 56 : 38; cam.updateProjectionMatrix();
    const pull = lit ? Math.min(1, (t - litAt) / 4.2) : 0, e = pull * pull * (3 - 2 * pull);
    cam.position.set(Math.sin(t * 0.1) * 0.12, 1.25 + e * 3.4, 2.2 + e * 2.9);
    cam.lookAt(0.15, 0.22 - e * 0.15, 0);

    main.updateMatrixWorld(); wick.copy(main.userData.tipPos).applyMatrix4(main.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(tmp).negate(), wick);
    if (!pointerSeen) ndc.set(0.4 + Math.sin(t * 0.8) * 0.08, -0.3 + Math.cos(t * 0.6) * 0.05); // idle drift as a hint
    ray.setFromCamera(ndc, cam); ray.ray.intersectPlane(plane, hit);
    taper.position.copy(hit).y -= 0.05; taperLight.position.copy(hit).y += 0.05;
    taper.visible = !lit; taperLight.intensity = lit ? 0 : 1.6 * (0.9 + Math.sin(t * 19) * 0.08);
    taper.rotation.y = Math.atan2(cam.position.x - hit.x, cam.position.z - hit.z);
    taper.material.uniforms.t.value = t;

    if (!lit && pointerSeen) { near = hit.distanceTo(wick) < 0.22 ? near + 1 / 40 : Math.max(0, near - 1 / 30); if (near >= 1) light(); }
    lamps.forEach((u, i) => {
      const k = i === 0 ? (lit ? Math.min(1, (t - litAt) * 1.6) : near * 0.3) : (lit ? Math.min(1, Math.max(0, (t - litAt - 0.9 - (i - 1) * 0.17) * 2)) : 0);
      const fl = 0.9 + Math.sin(t * 17 + i) * 0.06 + Math.sin(t * 7.3 + i * 2) * 0.05;
      u.flame.material.uniforms.k.value = k; u.flame.material.uniforms.t.value = t;
      u.light.intensity = k * (i === 0 ? 6 : 1.8) * fl;
      u.tip.material.emissiveIntensity = k * 3;
      u.flame.getWorldPosition(tmp);
      u.flame.rotation.y = Math.atan2(cam.position.x - tmp.x, cam.position.z - tmp.z) - u.flame.parent.rotation.y; // face the camera
    });
    scene.environmentIntensity = 0.06 + e * 0.25;
    post.grade.uniforms.t.value = t;
    post.c.render();
    if (lit && t - litAt > 4.4 && onLit) { const f = onLit; onLit = null; f(); }
  }
  function light() { if (lit) return; lit = 1; litAt = (performance.now() - t0) / 1000; api.onIgnite?.(); }
  raf = requestAnimationFrame(frame);

  const api = {
    onIgnite: null,
    nearness: () => near,
    light,
    done() { return new Promise((res) => { onLit = res; }); },
    dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); },
  };
  return api;
}

/* ================================================================ flowers & leaves */

// A tagetes head: ruffled petals on a dome, darker toward the heart (vertex colours).
function marigoldGeo(radius = 0.07) {
  const parts = [], N = MOBILE ? 44 : 70, petal = new THREE.PlaneGeometry(1, 0.8, 2, 2);
  { const p = petal.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 0.35 + Math.sin(x * 9 + y * 5) * 0.06); } }
  const golden = Math.PI * (3 - Math.sqrt(5)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 1.15, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = golden * i;
    n.set(Math.cos(th) * rr, Math.max(y, -0.15), Math.sin(th) * rr).normalize();
    const g = petal.clone(), s = radius * (0.5 + 0.5 * (i / N));
    q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.random() * TAU));
    m.compose(n.clone().multiplyScalar(radius * 0.72), q, new THREE.Vector3(s, s, s)); g.applyMatrix4(m);
    const shade = 0.7 + 0.3 * (i / N);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(shade), 3));
    parts.push(g);
  }
  const geo = mergeGeometries(parts); geo.computeVertexNormals(); geo.computeBoundingSphere();
  return geo;
}
function leafGeo() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.05, -0.04, 0.06, -0.16, 0, -0.26); s.bezierCurveTo(-0.06, -0.16, -0.05, -0.04, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 6 + y * y * 0.6); }
  g.computeVertexNormals(); return g;
}

/* ================================================================ mandap */

export async function mandap(canvas, { onPetal, onProgress } = {}) {
  const r = renderer(canvas); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  const [env, sky, marble, velvet, stone, sand, lanternGltf] = await Promise.all([
    envFrom(r, L, 'qwantani_night_puresky_1k.hdr'),
    L.tex.loadAsync(`${A}hdri/night_sky_4k.jpg`),
    pbr(L, 'marble_01', 0.5, { roughness: 0.4 }),
    pbr(L, 'velour_velvet', 2.5, { color: 0xc0182a }),
    pbr(L, 'red_sandstone_pavement', 0.25),
    pbr(L, 'white_sandstone_bricks', 2.5, { color: 0xb05a38 }),
    L.gltf.loadAsync(`${A}diya_lantern/model.gltf`),
  ]);
  // stars on a dome that sinks into the fog toward the horizon, so the sky's city glow never shows
  sky.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), new THREE.ShaderMaterial({
    uniforms: { map: { value: sky }, fogC: { value: new THREE.Color(0x0b0a14) } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 fogC; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float u = atan(d.z, d.x) / 6.2831853 + .5 - .3 / 6.2831853, v = asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5;
        vec3 c = texture2D(map, vec2(u, v)).rgb * .45;
        gl_FragColor = vec4(mix(fogC, c, smoothstep(.02, .35, d.y)), 1.); }`,
  }));
  dome.renderOrder = -1; scene.add(dome);
  scene.environment = env; scene.environmentIntensity = 0.35;
  scene.fog = new THREE.FogExp2(0x0b0a14, 0.05);
  const gold = new THREE.MeshStandardMaterial({ color: 0xdcae52, metalness: 1, roughness: 0.28 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v3 = new THREE.Vector3(), col = new THREE.Color(), e3 = new THREE.Euler();

  // ground and marble plinth with the rangoli
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64), stone); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(5.4, 0.22, 5.4, 3, 0.03), marble); plinth.position.y = 0.11; plinth.castShadow = plinth.receiveShadow = true; scene.add(plinth);
  const rg = rangoli();
  const rang = new THREE.Mesh(new THREE.CircleGeometry(2.2, 128), new THREE.MeshStandardMaterial({ map: rg.map, bumpMap: rg.bump, bumpScale: 3, roughness: 1 }));
  rang.rotation.x = -Math.PI / 2; rang.position.y = 0.222; rang.receiveShadow = true; scene.add(rang);

  // havan kund: three stepped tiers of sandstone with brass edges
  [[1.0, 0.13], [0.82, 0.13], [0.64, 0.13]].forEach(([s, h], i) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(s, h, s, 2, 0.012), sand); b.position.y = 0.22 + h / 2 + i * h; b.castShadow = b.receiveShadow = true; scene.add(b);
    const e = new THREE.Mesh(new THREE.BoxGeometry(s + 0.012, 0.012, s + 0.012), gold); e.position.y = 0.22 + (i + 1) * h - 0.004; scene.add(e);
  });
  const fireBase = 0.61;
  const sheets = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.15), fireMat(i * 3.1)); m.geometry.translate(0, 0.575, 0); m.position.y = fireBase; m.rotation.y = (i * Math.PI) / 3; m.renderOrder = 10; scene.add(m); return m; });
  const core = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), fireMat(9)); core.geometry.translate(0, 0.4, 0); core.position.y = fireBase; core.renderOrder = 11; scene.add(core);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x2a160c, roughness: 0.9, emissive: 0xff4a10, emissiveIntensity: 0.6 });
  for (let i = 0; i < 6; i++) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.5, 8), logMat); lg.rotation.set(Math.PI / 2 - 0.35, (i / 6) * TAU, 0, 'YXZ'); lg.position.set(Math.cos((i / 6) * TAU) * 0.08, fireBase + 0.07, Math.sin((i / 6) * TAU) * 0.08); scene.add(lg); }
  // embers and smoke
  const EN = MOBILE ? 70 : 140, eSeed = new Float32Array(EN * 3);
  for (let i = 0; i < EN; i++) eSeed.set([Math.random(), Math.random() * TAU, Math.random()], i * 3);
  const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EN * 3), 3)); eGeo.setAttribute('seed', new THREE.BufferAttribute(eSeed, 3));
  const emberMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 seed; uniform float t; varying float life;
      void main(){ life = fract(t * (.18 + seed.x * .2) + seed.z);
        vec3 p = vec3(cos(seed.y) * (.12 + life * .5 * seed.x), life * 3.4 + ${fireBase.toFixed(2)}, sin(seed.y) * (.12 + life * .5 * seed.x));
        p.x += sin(t * 2. + seed.y * 5.) * .15 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (1. + seed.x * 2.) * (1. - life) * 22. / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float life; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; vec3 c = mix(vec3(1., .8, .4), vec3(1., .3, .05), life); gl_FragColor = vec4(c * 1.6, (1. - life) * smoothstep(.5, .1, d) * .8); }',
  });
  const embers = new THREE.Points(eGeo, emberMat); embers.frustumCulled = false; scene.add(embers);
  const [smc, smg] = canvas2d(128); const sgr = smg.createRadialGradient(64, 64, 0, 64, 64, 64); sgr.addColorStop(0, 'rgba(90,80,80,.5)'); sgr.addColorStop(1, 'rgba(60,50,50,0)'); smg.fillStyle = sgr; smg.fillRect(0, 0, 128, 128);
  const smokeTex = new THREE.CanvasTexture(smc);
  const smoke = Array.from({ length: 10 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData.o = i / 10; scene.add(s); return s; });
  const fireLight = new THREE.PointLight(0xff8a30, 11, 16, 1.7); fireLight.position.set(0, 1.15, 0);
  fireLight.castShadow = true; fireLight.shadow.mapSize.setScalar(MOBILE ? 512 : 1024); fireLight.shadow.bias = -0.003; fireLight.shadow.radius = 4; scene.add(fireLight);
  const moon = new THREE.DirectionalLight(0x9aa8d8, 0.5); moon.position.set(-6, 9, -4); scene.add(moon);

  // turned marble pillars wrapped in marigold
  const P = 2.15, H = 3.3, top = 0.22 + H;
  const prof = [[0.2, 0], [0.2, 0.06], [0.16, 0.09], [0.16, 0.13], [0.13, 0.17], [0.11, 0.24], [0.1, 0.6], [0.13, 0.64], [0.1, 0.68], [0.095, H - 0.55], [0.125, H - 0.5], [0.095, H - 0.45], [0.1, H - 0.25], [0.15, H - 0.13], [0.2, H - 0.06], [0.2, H]].map(([x, y]) => new THREE.Vector2(x, y));
  const colGeo = new THREE.LatheGeometry(prof, 40);
  const corners = [[-P, -P], [P, -P], [P, P], [-P, P]];
  const spots = []; // [x, y, z, sway weight, phase, hue index]
  corners.forEach(([x, z]) => {
    const c = new THREE.Mesh(colGeo, marble); c.position.set(x, 0.22, z); c.castShadow = c.receiveShadow = true; scene.add(c);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.14, 0.46, 2, 0.02), marble); cap.position.set(x, top + 0.07, z); cap.castShadow = true; scene.add(cap);
    for (let k = 0; k < 64; k++) { const a = k * 0.6, y = 0.55 + (k / 64) * (H - 1.0); spots.push([x + Math.cos(a) * 0.17, y, z + Math.sin(a) * 0.17, 0, 0, k % 3]); }
  });

  // velvet canopy sagging between the pillars, with a gold border and fringe
  const cw = 2 * P + 0.6, cg = new THREE.PlaneGeometry(cw, cw, 48, 48); cg.rotateX(Math.PI / 2);
  const cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i) / (cw / 2), z = cp.getZ(i) / (cw / 2); cp.setY(i, -0.5 * (1 - x * x) * (1 - z * z) + Math.sin(x * 9) * Math.sin(z * 9) * 0.015); }
  cg.computeVertexNormals();
  velvet.side = THREE.DoubleSide;
  const canopy = new THREE.Mesh(cg, velvet); canopy.position.y = top + 0.15; canopy.castShadow = canopy.receiveShadow = true; scene.add(canopy);
  const edge = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => new THREE.Vector3(a * cw / 2, top + 0.15, b * cw / 2));
  for (let s = 0; s < 4; s++) {
    const len = edge[s].distanceTo(edge[s + 1]), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 10), gold);
    bar.position.lerpVectors(edge[s], edge[s + 1], 0.5); bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3.subVectors(edge[s + 1], edge[s]).normalize()); scene.add(bar);
  }
  const FR = 4 * 90, fringe = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 3), gold, FR);
  for (let i = 0; i < FR; i++) { const s = Math.floor(i / 90), u = (i % 90) / 90; fringe.setMatrixAt(i, m4.compose(v3.lerpVectors(edge[s], edge[s + 1], u).setY(top + 0.06), q.identity(), one)); }
  scene.add(fringe);

  // swags along each side, hanging strands, and a toran of mango leaves
  const leaves = [];
  for (let s = 0; s < 4; s++) {
    const [ax, az] = corners[s], [bx, bz] = corners[(s + 1) % 4];
    for (let row = 0; row < 2; row++) for (let k = 0; k <= 46; k++) {
      const u = k / 46; spots.push([ax + (bx - ax) * u, top - 0.05 - row * 0.15 - Math.sin(Math.PI * u) * (0.5 + row * 0.14), az + (bz - az) * u, 0, 0, (k + row) % 3]);
    }
    for (let k = 1; k < 13; k++) {
      const u = k / 13, x = (ax + (bx - ax) * u) * 1.06, z = (az + (bz - az) * u) * 1.06, len = 0.55 + ((k * 7) % 5) * 0.13, ph = Math.random() * TAU;
      for (let j = 0; j < len / 0.105; j++) spots.push([x, top + 0.05 - j * 0.105, z, (j * 0.105) / len, ph, j % 3]);
      leaves.push([x, top + 0.08, z, Math.atan2(x, z)]);
    }
  }
  const HUES = [0xf08a12, 0xf6a815, 0xe05a14];
  const flowers = new THREE.InstancedMesh(marigoldGeo(), new THREE.MeshPhysicalMaterial({ roughness: 0.62, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffb050), vertexColors: true }), spots.length);
  flowers.castShadow = true; flowers.receiveShadow = true;
  spots.forEach((f, i) => {
    flowers.setColorAt(i, col.setHex(HUES[f[5]]).offsetHSL((Math.random() - 0.5) * 0.02, 0, (Math.random() - 0.5) * 0.05));
    const qq = new THREE.Quaternion().setFromEuler(e3.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)); f.push(qq);
    flowers.setMatrixAt(i, m4.compose(v3.set(f[0], f[1], f[2]), qq, one));
  });
  scene.add(flowers);
  const swaying = spots.map((f, i) => [f, i]).filter(([f]) => f[3] > 0);
  const leafMesh = new THREE.InstancedMesh(leafGeo(), new THREE.MeshPhysicalMaterial({ color: 0x2f6a22, roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide }), leaves.length * 2);
  leaves.forEach(([x, y, z, a], i) => { [-0.12, 0.12].forEach((d, k) => leafMesh.setMatrixAt(i * 2 + k, m4.compose(v3.set(x + Math.cos(a) * d, y, z - Math.sin(a) * d), q.setFromEuler(e3.set(0.25, a, d * 2)), one))); });
  leafMesh.castShadow = true; scene.add(leafMesh);

  // brass diya lanterns hanging inside each corner (Poly Haven model)
  const lmodel = lanternGltf.scene, box = new THREE.Box3().setFromObject(lmodel), size = box.getSize(new THREE.Vector3());
  const lscale = 1.1 / size.y, lampLights = [];
  corners.forEach(([x, z]) => {
    const l = lmodel.clone(true); l.scale.setScalar(lscale);
    l.position.set(x * 0.72 - box.getCenter(v3).x * lscale, top + 0.1 - box.max.y * lscale, z * 0.72 - box.getCenter(v3).z * lscale);
    l.traverse((o) => {
      if (!o.isMesh) return; o.castShadow = true;
      const n = o.material.name || '';
      if (n.endsWith('_flame')) { o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.9) }); o.castShadow = false; }
      else if (n.endsWith('_glass')) { o.material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.18, metalness: 0, depthWrite: false }); o.castShadow = false; }
    });
    scene.add(l);
    const pl = new THREE.PointLight(0xffa050, 2.4, 4, 2); pl.position.set(x * 0.72, top + 0.1 - size.y * lscale * 0.82, z * 0.72); scene.add(pl); lampLights.push(pl);
  });

  // seven pairs of kumkum footprints around the fire
  const ftex = footprints(), steps = [];
  for (let i = 0; i < 7; i++) {
    const a = stepAngle(i);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshStandardMaterial({ map: ftex, transparent: true, opacity: 0.1, depthWrite: false, roughness: 1, emissive: 0x500000, emissiveIntensity: 0 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = -a; m.position.set(Math.cos(a) * 1.4, 0.226, Math.sin(a) * 1.4); scene.add(m); steps.push(m);
  }

  // petals: instanced, thrown where the guest taps
  const PN = MOBILE ? 360 : 700;
  const ps = new THREE.Shape(); ps.moveTo(0, 0); ps.bezierCurveTo(0.03, 0.01, 0.035, 0.05, 0, 0.065); ps.bezierCurveTo(-0.035, 0.05, -0.03, 0.01, 0, 0);
  const pg = new THREE.ShapeGeometry(ps, 5); { const a = pg.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getX(i) ** 2 * 8 - a.getY(i) * 0.15); } pg.computeVertexNormals(); pg.translate(0, -0.03, 0);
  const petals = new THREE.InstancedMesh(pg, new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color(0xffd0d0) }), PN);
  const pstate = Array.from({ length: PN }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }));
  const PCOL = [0xc8081e, 0xe81a3a, 0xf29418, 0xf5be18, 0xffffff, 0xd81a5a];
  pstate.forEach((_, i) => petals.setColorAt(i, col.setHex(PCOL[i % PCOL.length])));
  petals.frustumCulled = false; petals.castShadow = true; scene.add(petals);
  let pnext = 0;
  function throwPetals(at, n = 40, spread = 0.5) {
    for (let k = 0; k < n; k++) {
      const s = pstate[pnext]; pnext = (pnext + 1) % PN;
      s.p.copy(at).add(v3.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.5, (Math.random() - 0.5) * spread));
      s.v.set((Math.random() - 0.5) * 0.7, Math.random() * 0.5, (Math.random() - 0.5) * 0.7);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.w.set(Math.random() * 5 - 2.5, Math.random() * 5 - 2.5, Math.random() * 5 - 2.5); s.life = 1;
    }
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), drop = new THREE.Vector3();
  let lastThrow = 0;
  function petalAt(e, n) {
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    drop.copy(ray.ray.origin).addScaledVector(ray.ray.direction, Math.min(4.5, cam.position.length() * 0.7)); drop.y = Math.max(drop.y, 1.3);
    throwPetals(drop, n); onPetal?.();
  }
  canvas.addEventListener('pointerdown', (e) => { petalAt(e, 45); lastThrow = performance.now(); });
  canvas.addEventListener('pointermove', (e) => { if ((e.buttons || e.pointerType === 'touch') && performance.now() - lastThrow > 60) { petalAt(e, 8); lastThrow = performance.now(); } });

  const post = composer(r, scene, cam, { ao: false, bloom: [0.4, 0.45, 0.88], dof: { focus: 6, aperture: 0.0005, maxblur: 0.005 }, grade: { tint: new THREE.Color(1.05, 0.98, 0.92), lift: new THREE.Color(0.025, 0.01, 0.03), vig: 1.0 } });

  let p = 0, active = true, raf = 0, t0 = performance.now(), last = t0, step = -1, tilt = null;
  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; });
  setTimeout(() => throwPetals(new THREE.Vector3(0, top - 0.2, 0), 180, 3.8), 400); // welcome shower

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) return;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const portrait = aspect < 0.8;
    cam.fov = portrait ? 64 : 42; cam.updateProjectionMatrix();

    // camera: 0–0.12 front view, then one orbit through the seven steps, then pull back
    const orbit = Math.min(1, Math.max(0, (p - 0.12) / 0.8)), rise = Math.max(0, (p - 0.92) / 0.08);
    const ang = stepAngle(orbit * 7 - 0.5) - rise * 0.4; // swing off the corner pillar as it pulls back
    const R = (portrait ? 7.6 : 6.6) - orbit * 1.2 * Math.sin(orbit * Math.PI) + rise * (portrait ? 7 : 5);
    const px = tilt ? tilt.x : pointer.x, py = tilt ? tilt.y : pointer.y;
    cam.position.set(Math.cos(ang) * R + px * 0.6, 2.1 + Math.sin(orbit * Math.PI) * 0.6 + rise * 1.4 - py * 0.4, Math.sin(ang) * R);
    cam.lookAt(0, 1.05 + (1 - orbit) * 0.35 + rise * 1.2, 0);
    if (post.bok) post.bok.uniforms.focus.value = cam.position.length() * 0.95;

    const s = orbit <= 0 ? -1 : Math.min(6, Math.floor(orbit * 7));
    steps.forEach((m, i) => { const target = i <= s ? 1 : 0.1; m.material.opacity += (target - m.material.opacity) * 0.08; m.material.emissiveIntensity = i === s ? 0.6 + Math.sin(t * 3) * 0.2 : 0; });
    if (s !== step) { step = s; api.onStep?.(s); if (s >= 0) throwPetals(steps[s].position.clone().setY(2.2), 30, 0.6); }

    [...sheets, core].forEach((m, i) => (m.material.uniforms.t.value = t + i * 0.37));
    core.rotation.y = Math.atan2(cam.position.x, cam.position.z);
    emberMat.uniforms.t.value = t;
    smoke.forEach((sp) => { const l = (t * 0.12 + sp.userData.o) % 1; sp.position.set(Math.sin(t * 0.4 + sp.userData.o * 9) * 0.25 * l, fireBase + 1.0 + l * 2.6, Math.cos(t * 0.3 + sp.userData.o * 7) * 0.2 * l); sp.scale.setScalar(0.5 + l * 1.8); sp.material.opacity = Math.sin(l * Math.PI) * 0.22; });
    const fl = 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 5.7) * 0.07 + Math.sin(t * 31) * 0.03;
    fireLight.intensity = 11 * fl; fireLight.position.x = Math.sin(t * 9) * 0.05; fireLight.position.z = Math.cos(t * 7) * 0.05;
    lampLights.forEach((l, i) => (l.intensity = 2.4 * (0.92 + Math.sin(t * 15 + i * 2) * 0.06)));
    logMat.emissiveIntensity = 0.5 + fl * 0.4;

    swaying.forEach(([f, i]) => {
      const sw = Math.sin(t * 1.2 + f[4]) * 0.05 * f[3] ** 1.5;
      flowers.setMatrixAt(i, m4.compose(v3.set(f[0] + sw, f[1], f[2] + sw * 0.5), f[6], one));
    });
    flowers.instanceMatrix.needsUpdate = true;

    pstate.forEach((st, i) => {
      if (st.life <= 0) { m4.makeScale(0, 0, 0); petals.setMatrixAt(i, m4); return; }
      if (st.p.y > 0.232) {
        st.v.y -= 1.1 * dt; st.v.multiplyScalar(0.982);
        st.v.x += Math.sin(t * 3 + i) * 0.02; st.v.z += Math.cos(t * 2.4 + i) * 0.02;
        st.p.addScaledVector(st.v, dt);
        st.r.x += st.w.x * dt; st.r.y += st.w.y * dt; st.r.z += st.w.z * dt;
      } else { st.p.y = 0.232; st.r.x = -Math.PI / 2; st.life -= dt * 0.06; }
      petals.setMatrixAt(i, m4.compose(st.p, q.setFromEuler(st.r), v3.setScalar(Math.min(1, st.life * 4))));
    });
    petals.instanceMatrix.needsUpdate = true;
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);

  const api = {
    onStep: null,
    setProgress(v) { p = v; },
    setActive(v) { active = v; if (v) last = performance.now(); },
    setTilt(v) { tilt = v; },
    shower() { throwPetals(new THREE.Vector3(0, top - 0.2, 0), 200, 4); },
  };
  return api;
}

// Angle round the fire of step i (fractional allowed). Step -0.5 faces the guests (+z); six-sevenths
// of a turn covers all seven, so each step sits between the camera and the fire while it is told.
function stepAngle(i) { return Math.PI / 2 + ((i + 0.5) / 7) * TAU * (6 / 7); }
