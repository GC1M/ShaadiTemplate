// sagai: photoreal three.js scenes for an engagement (ring ceremony) invitation. Assets are CC0 Poly Haven, see CREDITS.md.
// hero():    a velvet ring box on a rosewood table at night. Tap to open it, tap the ring to spin it and make it sparkle.
// terrace(): a rooftop terrace under string lights. Scroll dollies in to a table for two. Tap the glasses to toast, tap the lights to twinkle them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MOBILE, TAU, loaders, pbr as pbrAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Same maps as a pbr() set, but as a physical material so it can carry clearcoat or sheen. */
const phys = (m, extra) => { const p = new THREE.MeshPhysicalMaterial(); p.setValues({ map: m.map, normalMap: m.normalMap, aoMap: m.aoMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, metalness: m.metalness, ...extra }); return p; };

/** A small studio of bright panels, baked to a PMREM, so polished gold and diamond facets have something sharp to mirror. */
function panelEnv(r, panels, bg = 0x1a130d) {
  const s = new THREE.Scene(); s.background = new THREE.Color(bg);
  for (const [w, h, pos, col, k] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  }
  const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, 0.012).texture; pm.dispose(); return t;
}
const RING_PANELS = [
  [7, 2, [0, 6, 3], 0xfff0d8, 16], [2, 6, [-6, 1, 3], 0xffd6a0, 12], [2, 6, [6, 1, 2], 0xcfe0ff, 10], [9, 1.2, [0, -1, -6], 0xffc98a, 7],
  [.7, .7, [2.5, 3.2, 5], 0xffffff, 60], [.5, .5, [-3, 4, 4], 0xffffff, 60], [.6, .6, [4, 1, -3], 0xffe6c0, 50], [.4, 1.6, [-4.5, 0.5, -3], 0xffffff, 40], [1.2, .3, [0, 3, -5], 0xfff4e0, 40],
];

/** many small hard lights with dark gaps between them, so each diamond facet catches a different flash */
const SPARKLE_PANELS = Array.from({ length: 26 }, (_, i) => {
  const a = i * 2.399963, el = Math.asin(((i * 0.618034) % 1) * 1.6 - 0.45), R = 6;
  return [0.5 + (i % 3) * 0.3, 0.4 + (i % 4) * 0.2, [Math.cos(a) * Math.cos(el) * R, Math.sin(el) * R, Math.sin(a) * Math.cos(el) * R], i % 5 === 0 ? 0xcfe0ff : i % 3 === 0 ? 0xffe2b8 : 0xffffff, 18 + (i % 7) * 9];
});

/* ---------------- soft glow points: bokeh discs and bulb halos ---------------- */
function glow(pos, { size, color, rim = 0, k = 1 }) {
  const n = pos.length / 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  g.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: n }, () => size * rnd(0.6, 1.4)), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 }, uCol: { value: new THREE.Color(color) }, uRim: { value: rim }, uK: { value: k } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float aI; attribute float aS; uniform float uScale; varying float vI;
      void main(){ vI = aI; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aS * (.6 + .4 * clamp(aI, 0., 2.)) * uScale / -mv.z; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uRim, uK; varying float vI;
      void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
        float disc = smoothstep(1., .82, d) * (.5 + .5 * smoothstep(.45, .95, d)); float halo = exp(-d * d * 5.5);
        gl_FragColor = vec4(uCol * mix(halo, disc, uRim) * vI * uK, 1.); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; return p;
}
const glowScale = (p, r, cam) => (p.material.uniforms.uScale.value = r.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)));

/* ---------------- flames ---------------- */
function flame(w, h) {
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, seed: { value: Math.random() * 9 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, seed; varying vec2 vUv;
      void main(){ vec2 p = vUv - vec2(.5, 0.); float y = vUv.y;
        float fl = sin(t * 11. + seed) * .5 + sin(t * 23. + seed * 3.) * .3 + sin(t * 4.1 + seed) * .4;
        p.x += sin(y * 6. - t * 9. + seed) * .03 * y + fl * .03 * y * y;
        float w = .22 * pow(sin(3.14159 * pow(clamp(y * (1. + fl * .05), 0., 1.), .6)), .9) * (1. - .2 * y);
        float d = abs(p.x) / max(w, 1e-3);
        float shape = smoothstep(1., .45, d) * smoothstep(0., .06, y) * smoothstep(1., .7, y);
        vec3 c = mix(vec3(1., .96, .82), vec3(1., .58, .18), smoothstep(.1, .8, d) + y * .3);
        c = mix(c, vec3(.9, .25, .03), smoothstep(.7, 1., d));
        c = mix(c, vec3(.25, .4, 1.), smoothstep(.2, 0., y) * smoothstep(.2, 1., d) * .7);
        gl_FragColor = vec4(c * shape * 2.6, shape); }`,
  }));
  m.renderOrder = 10; return m;
}
const _q = new THREE.Quaternion();
/** turn a flame card to face the camera whatever its parent's rotation */
const face = (f, cam) => { f.parent.getWorldQuaternion(_q).invert(); f.quaternion.copy(_q).multiply(cam.quaternion); };
/** brass candleholders from Poly Haven, with the baked flame cards hidden and live flames added. Returns the group and its flame meshes. */
function candlesticks(gltf, scale) {
  const g = gltf.scene, flames = [];
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (/flame/i.test(o.material.name || '')) o.visible = false; } });
  g.scale.setScalar(scale);
  for (const [x, y] of [[0.4, 0.73], [0, 0.365], [-0.4, 0.35]]) { const f = flame(0.07, 0.17); f.position.set(x, y, 0); g.add(f); flames.push(f); }
  return { g, flames };
}

/* ---------------- ring: gold shank, prongs, and a brilliant-cut diamond ---------------- */
function brilliantGeo(N = 16) {
  const rings = [[0.56, 0.36, 0], [0.92, 0.19, 0.5], [1, 0.03, 0], [1, -0.03, 0], [0.5, -0.42, 0.5]], culet = V(0, -0.9, 0), step = TAU / N;
  const P = (ri, k) => { const [r, y, s] = rings[ri], a = (k + s) * step; return V(r * Math.cos(a), y, r * Math.sin(a)); };
  const tris = [];
  for (let k = 0; k < N; k++) tris.push([V(0, 0.36, 0), P(0, k + 1), P(0, k)]);
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) {
    const sa = rings[i][2], sb = rings[i + 1][2];
    if (sa === sb) { tris.push([P(i, k), P(i, k + 1), P(i + 1, k + 1)], [P(i, k), P(i + 1, k + 1), P(i + 1, k)]); }
    else if (sa === 0) { tris.push([P(i, k), P(i, k + 1), P(i + 1, k)], [P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)]); }
    else { tris.push([P(i, k), P(i, k + 1), P(i + 1, k + 1)], [P(i, k), P(i + 1, k + 1), P(i + 1, k)]); }
  }
  for (let k = 0; k < N; k++) tris.push([P(4, k), P(4, k + 1), culet.clone()]);
  const pos = [], c = V(0, 0.1, 0), n = new THREE.Vector3(), cen = new THREE.Vector3();
  for (const [a, b, d] of tris) {
    n.subVectors(b, a).cross(d.clone().sub(a)); cen.copy(a).add(b).add(d).divideScalar(3).sub(c);
    const t = n.dot(cen) < 0 ? [a, d, b] : [a, b, d];
    t.forEach((v) => pos.push(v.x, v.y, v.z));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function makeRing(env, stoneEnv) {
  const g = new THREE.Group();
  const goldM = new THREE.MeshPhysicalMaterial({ color: 0xf0c274, metalness: 1, roughness: 0.1, envMap: env, envMapIntensity: 1.5 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 40, 160), goldM); band.scale.z = 1.35; g.add(band);
  const basket = new THREE.Mesh(new THREE.LatheGeometry([[0.1, 1.04], [0.2, 1.1], [0.33, 1.22], [0.4, 1.3], [0.42, 1.34]].map(([x, y]) => new THREE.Vector2(x, y)), 32), goldM.clone()); basket.material.side = THREE.DoubleSide; g.add(basket);
  const up = V(0, 1, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26, p0 = V(Math.cos(a) * 0.4, 1.2, Math.sin(a) * 0.4), p1 = V(Math.cos(a) * 0.49, 1.6, Math.sin(a) * 0.49), d = p1.clone().sub(p0), len = d.length();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, len, 10), goldM); p.position.copy(p0).add(p1).multiplyScalar(0.5); p.quaternion.setFromUnitVectors(up, d.normalize());
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), goldM); tip.position.copy(p1); g.add(p, tip);
  }
  const stoneM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, thickness: 1.4, ior: 2.4, dispersion: 8, envMap: stoneEnv, envMapIntensity: 6, specularIntensity: 1.6, attenuationColor: 0xe8eeff, attenuationDistance: 2, side: THREE.DoubleSide });
  const stone = new THREE.Mesh(brilliantGeo(), stoneM); stone.scale.setScalar(0.5); stone.position.y = 1.5; stone.rotation.y = 0.2; g.add(stone);
  const fire = new THREE.Mesh(stone.geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02, envMap: stoneEnv, envMapIntensity: 2.4, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); // facet flashes on top of the see-through stone
  fire.scale.copy(stone.scale).multiplyScalar(1.003); fire.position.copy(stone.position); fire.rotation.copy(stone.rotation); fire.renderOrder = 3; g.add(fire);
  g.userData.top = 1.78; return g;
}
const starTex = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,244,220,.8)'); gr.addColorStop(0.5, 'rgba(255,220,170,.12)'); gr.addColorStop(1, 'rgba(255,220,170,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[124, 4], [4, 124], [70, 3], [3, 70]]) { const l = x.createLinearGradient(64 - w / 2, 0, 64 + w / 2, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = l; x.fillRect(64 - w / 2, 64 - h / 2, w, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

/* ================================================================ hero: the ring box */

export async function hero(canvas, { onProgress, onSpin } = {}) {
  const r = renderer(canvas); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const [hdr, wood, velvetM, candle] = await Promise.all([
    L.hdr.loadAsync(`${A}hdri/rooftop_night_1k.hdr`), pbr(L, 'rosewood_veneer1', 30, { roughness: 1 }), pbr(L, 'velour_velvet', 1.6, { roughness: 1 }), L.gltf.loadAsync(`${A}models/brass_candleholders/brass_candleholders_1k.gltf`),
  ]);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(hdr).texture; pm.dispose();
  hdr.mapping = THREE.EquirectangularReflectionMapping; scene.background = hdr; scene.backgroundBlurriness = 0.2; scene.backgroundIntensity = 0.12; scene.environmentIntensity = 0.25;
  scene.backgroundRotation.y = 2.4; scene.environmentRotation.y = 2.4;
  const ringEnv = panelEnv(r, RING_PANELS);

  // table
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), phys(wood, { roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3, color: 0xffffff }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  // ring box: crimson velvet shell, gold piping, hinged lid lined with satin
  const BW = 0.8, BH = 0.32, LH = 0.17, box = new THREE.Group(); scene.add(box);
  const velvet = phys(velvetM, { roughness: 0.95, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xff6a8a), color: 0xe6e6e6 });
  velvetM.map.repeat.set(1.6, 1.6);
  const shell = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BW, 5, 0.03), velvet); shell.position.y = BH / 2; shell.castShadow = shell.receiveShadow = true; box.add(shell);
  const goldM = new THREE.MeshPhysicalMaterial({ color: 0xe9b866, metalness: 1, roughness: 0.2, envMap: ringEnv, envMapIntensity: 1.2 });
  const pipe = new THREE.Mesh(new RoundedBoxGeometry(BW + 0.012, 0.012, BW + 0.012, 3, 0.005), goldM); pipe.position.y = BH - 0.004; box.add(pipe);
  const cushion = new THREE.Mesh(new RoundedBoxGeometry(BW - 0.08, 0.05, BW - 0.08, 4, 0.02), velvet); cushion.position.y = BH + 0.002; box.add(cushion);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.018), new THREE.MeshStandardMaterial({ color: 0x120206, roughness: 1 })); slot.position.set(0, BH + 0.027, 0); box.add(slot);
  const lid = new THREE.Group(); lid.position.set(0, BH, -BW / 2); box.add(lid);
  const lidShell = new THREE.Mesh(new RoundedBoxGeometry(BW, LH, BW, 5, 0.03), velvet); lidShell.position.set(0, LH / 2, BW / 2); lidShell.castShadow = true; lid.add(lidShell);
  const quilt = (() => { // cream satin pillows, stitched seams, and a thin gold foil line inset from the edge
    const N = 512, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d'), b = Object.assign(document.createElement('canvas'), { width: N, height: N }), y = b.getContext('2d');
    x.fillStyle = '#cdbb98'; x.fillRect(0, 0, N, N); y.fillStyle = '#000'; y.fillRect(0, 0, N, N);
    const K = 5, step = N / K;
    for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) {
      const cx = (i + 0.5) * step, cy = (j + 0.5) * step;
      let gr = x.createRadialGradient(cx - step * 0.12, cy - step * 0.15, 2, cx, cy, step * 0.62); gr.addColorStop(0, 'rgba(246,234,208,.9)'); gr.addColorStop(0.6, 'rgba(210,190,150,.25)'); gr.addColorStop(1, 'rgba(110,80,40,.5)'); x.fillStyle = gr; x.fillRect(i * step, j * step, step, step);
      gr = y.createRadialGradient(cx, cy, 2, cx, cy, step * 0.62); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#777'); gr.addColorStop(1, '#000'); y.fillStyle = gr; y.fillRect(i * step, j * step, step, step);
    }
    x.strokeStyle = 'rgba(120,88,40,.5)'; x.setLineDash([5, 4]); x.lineWidth = 1.5;
    for (let i = 1; i < K; i++) { x.beginPath(); x.moveTo(i * step, 0); x.lineTo(i * step, N); x.moveTo(0, i * step); x.lineTo(N, i * step); x.stroke(); }
    x.setLineDash([]); const f = x.createLinearGradient(0, 0, N, N); f.addColorStop(0, '#b8862f'); f.addColorStop(0.5, '#f6dc98'); f.addColorStop(1, '#a8761f'); x.strokeStyle = f; x.lineWidth = 4; x.strokeRect(22, 22, N - 44, N - 44); x.lineWidth = 1.5; x.strokeRect(32, 32, N - 64, N - 64);
    const col = new THREE.CanvasTexture(c), bump = new THREE.CanvasTexture(b); col.colorSpace = THREE.SRGBColorSpace; col.anisotropy = 8; return { col, bump };
  })();
  const satin = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.07, BW - 0.07), new THREE.MeshPhysicalMaterial({ map: quilt.col, bumpMap: quilt.bump, bumpScale: 2.2, color: 0xa8a090, roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(0xd8c8a0), sheenRoughness: 0.4, envMap: ringEnv, envMapIntensity: 0.25 }));
  satin.rotation.x = Math.PI / 2; satin.position.set(0, -0.003, BW / 2); lid.add(satin);
  const lidPipe = pipe.clone(); lidPipe.position.set(0, 0.008, BW / 2); lid.add(lidPipe);

  // the ring stands in the slot
  const ring = makeRing(ringEnv, panelEnv(r, SPARKLE_PANELS, 0x07060a)), S = 0.165, ringRoot = new THREE.Group(); ringRoot.add(ring); ring.scale.setScalar(S);
  ringRoot.position.set(0, BH + 0.027 + S * 1.115 - 0.085, 0); ringRoot.rotation.y = 0.0; ring.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(ringRoot);
  const stoneY = BH + 0.027 + S * 1.115 - 0.085 + S * 1.55;

  // sparkles pinned to the ring
  const sparks = Array.from({ length: 16 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xfff1d6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0 })); s.renderOrder = 20; ring.add(s); return { s, life: 0, max: 1, size: 0.5 }; });
  const spark = (big = false) => {
    const o = sparks.find((q) => q.life <= 0); if (!o) return;
    const a = rnd(0, TAU), rr = big ? rnd(0.2, 1.0) : rnd(0.1, 0.55);
    o.s.position.set(Math.cos(a) * rr, 1.52 + rnd(-0.1, 0.3) + (big ? rnd(0, 0.5) : 0), Math.sin(a) * rr);
    o.life = o.max = big ? rnd(0.7, 1.3) : rnd(0.35, 0.7); o.size = big ? rnd(0.7, 1.3) : rnd(0.35, 0.7);
  };

  // candles on the table, lit
  const cs = candlesticks(candle, 0.3); cs.g.position.set(-1.05, 0, -0.55); cs.g.rotation.y = 0.5; scene.add(cs.g);
  const candleLight = new THREE.PointLight(0xffa860, 1.6, 4, 2); candleLight.position.set(-1.05, 0.34, -0.4); scene.add(candleLight);

  // lights: a warm key from above-left, a cool rim from behind, soft fill
  const key = new THREE.SpotLight(0xffe2bd, 16, 9, 0.5, 0.9, 2); key.position.set(-1.2, 2.6, 1.4); key.target.position.set(0, 0.35, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = new THREE.PointLight(0x9fb8ff, 4, 6, 2); rim.position.set(1.6, 1.1, -1.3); scene.add(rim);
  const glint = new THREE.PointLight(0xffffff, 0.0, 2, 2); glint.position.set(0.3, 0.9, 0.7); scene.add(glint);

  // far fairy-light bokeh
  const bp = new Float32Array((MOBILE ? 70 : 140) * 3);
  for (let i = 0; i < bp.length; i += 3) { const th = rnd(-1, 1); bp[i] = th * 6; bp[i + 1] = rnd(0.15, 2.6) + Math.abs(th) * 0.3; bp[i + 2] = rnd(-7, -3.2); }
  const bokeh = glow(bp, { size: 0.34, color: 0xffb35c, rim: 1, k: 0.5 }); scene.add(bokeh);
  const bI = bokeh.geometry.attributes.aI, bPh = Float32Array.from({ length: bI.count }, () => rnd(0, TAU));

  const post = composer(r, scene, cam, { ao: false, bloom: [0.3, 0.5, 0.92], grade: { tint: new THREE.Color(1.04, 1.0, 0.95), lift: new THREE.Color(0.0, 0.0, 0.012), vig: 0.85, ca: 0.0012, grain: 0.035 } });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitS = new THREE.Sphere();
  const onRing = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam); hitS.set(V(0, stoneY - 0.1, 0), 0.24); return ray.ray.intersectsSphere(hitS); };

  let open = 0, opening = false, rise = 0, spin = 0.35, angle = 0.35, active = true, raf = 0, onDone, burst = 0, t0 = performance.now(), prev = t0, nextSpark = 0, drag = null, dragAng = 0, hover = 0;
  const pointer = { x: 0, y: 0 };
  const doSpin = () => { spin += 7.5; burst = 1; for (let i = 0; i < 10; i++) spark(true); glint.intensity = 6; onSpin?.(); };
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, moved: false, a: angle }; };
  const move = (e) => {
    pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5;
    if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 10) drag.moved = true; if (drag.moved && open > 0.9) { angle = drag.a + dx * 0.012; spin = 0; } }
    if (e.pointerType === 'mouse') { const on = open > 0.9 && onRing(e); canvas.style.cursor = on ? 'pointer' : ''; }
  };
  const up = (e) => { const d = drag; drag = null; if (d && !d.moved && open > 0.9 && onRing(e)) doSpin(); };
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; const t = (now - t0) / 1000;
    const aspect = fitAll(r, cam, canvas, post), portrait = aspect < 0.8;
    cam.fov = portrait ? 44 : 30; cam.updateProjectionMatrix();
    if (opening) open = Math.min(1, open + dt / 2.4);
    const lidT = smooth(clamp(open / 0.6)), riseT = smooth(clamp((open - 0.45) / 0.55));
    lid.rotation.x = -lidT * 2.0 - Math.sin(lidT * Math.PI) * 0.06;
    rise = riseT;
    // camera: a low three-quarter view that leans in as the box opens
    const intro = 1 - (1 - Math.min(1, t / 2.6)) ** 3, dist = (portrait ? 3.9 : 2.9) - intro * 0.25 - riseT * (portrait ? 0.45 : 0.4);
    const cx = Math.sin(0.28 + pointer.x * 0.5) * dist, cz = Math.cos(0.28 + pointer.x * 0.5) * dist;
    cam.position.set(cx, 0.78 - pointer.y * 0.25, cz); cam.lookAt(0, portrait ? 0.88 : 0.6, 0);
    // ring
    ringRoot.position.y = BH + 0.027 + S * 1.115 - 0.085 + rise * 0.07 + Math.sin(t * 1.4) * 0.003 * rise;
    angle += spin * dt; spin += (0.35 * rise - spin) * Math.min(1, dt * 1.1);
    ringRoot.rotation.y = angle; ringRoot.rotation.z = Math.sin(t * 0.8) * 0.02 * rise;
    // sparkles: idle glints, many while spinning
    if (rise > 0.5 && t > nextSpark) { spark(); nextSpark = t + 0.45 / (1 + Math.abs(spin) * 0.5); }
    for (const o of sparks) { if (o.life > 0) { o.life -= dt; const k = clamp(o.life / o.max), a = Math.sin(k * Math.PI); o.s.material.opacity = a; o.s.scale.setScalar(o.size * (0.4 + a * 0.9)); o.s.material.rotation += dt * 0.6; } else o.s.material.opacity = 0; }
    glint.intensity *= 0.9;
    // light and flame life
    const fl = 1 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04; candleLight.intensity = 1.5 * fl;
    cs.flames.forEach((f) => { f.material.uniforms.t.value = t; face(f, cam); });
    key.intensity = 14 + riseT * 6 + burst * 8; burst *= 0.94;
    r.toneMappingExposure = 0.95 + riseT * 0.1;
    for (let i = 0; i < bI.count; i++) bI.array[i] = 0.75 + 0.25 * Math.sin(t * (0.6 + (i % 5) * 0.2) + bPh[i]); bI.needsUpdate = true;
    glowScale(bokeh, r, cam);
    post.grade.uniforms.t.value = t;
    post.c.render();
    if (open >= 1 && onDone) { const f = onDone; onDone = null; f(); }
  }
  raf = requestAnimationFrame(frame);
  return {
    open(now) { if (now) open = 1; return new Promise((res) => { opening = true; onDone = res; setTimeout(() => { for (let i = 0; i < 8; i++) spark(true); }, 1500); }); },
    spin: doSpin,
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); disposeAll(scene, r, post); },
  };
}

/* ================================================================ terrace: string lights, a table for two */

export async function terrace(canvas, { onProgress, onToast, onTwinkle } = {}) {
  const r = renderer(canvas); r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.05, 120);
  L.hdr.setDataType(THREE.FloatType);
  const [hdr, deck, brick, linen, candle] = await Promise.all([
    L.hdr.loadAsync(`${A}hdri/rooftop_night_1k.hdr`), pbr(L, 'wood_floor_deck', 22, { roughness: 1 }), pbr(L, 'brick_wall_005', 1, { roughness: 1 }), pbr(L, 'rough_linen', 2, { roughness: 1 }), L.gltf.loadAsync(`${A}models/brass_candleholders/brass_candleholders_1k.gltf`),
  ]);
  for (let i = 0; i < hdr.image.data.length; i++) if (hdr.image.data[i] > 1.6) hdr.image.data[i] = 1.6; // tame the floodlights so they do not blow out the view
  const pm = new THREE.PMREMGenerator(r), env = pm.fromEquirectangular(hdr).texture; pm.dispose();
  hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = env; scene.background = hdr; scene.backgroundBlurriness = 0.1; scene.backgroundIntensity = 0.5; scene.environmentIntensity = 0.3;
  scene.backgroundRotation.y = scene.environmentRotation.y = 0.6;
  const ringEnv = panelEnv(r, RING_PANELS);

  const TZ = -1.5, TH = 0.76;
  // deck and parapet
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), phys(deck, { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, color: 0xd8d8d8 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const worldUV = (g, k = 0.5) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); let u, v; if (ay > 0.7) { u = p.getX(i); v = p.getZ(i); } else if (ax > 0.7) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); } uv.setXY(i, u * k, v * k); } };
  const wallMat = phys(brick, { roughness: 0.9, color: 0xbdbdbd });
  const wall = new THREE.Mesh((() => { const gg = new THREE.BoxGeometry(26, 1.15, 0.35); worldUV(gg); return gg; })(), wallMat); wall.position.set(0, 0.575, -6.5); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
  const sideL = new THREE.Mesh((() => { const gg = new THREE.BoxGeometry(0.35, 1.15, 13); worldUV(gg); return gg; })(), wallMat), sideR = sideL.clone(); sideL.position.set(-7, 0.575, 0); sideR.position.set(7, 0.575, 0); scene.add(sideL, sideR);
  const cap = new THREE.MeshStandardMaterial({ color: 0x8c857b, roughness: 0.8 });
  [[26, 0.08, 0.5, 0, 1.19, -6.5], [0.5, 0.08, 13, -7, 1.19, 0], [0.5, 0.08, 13, 7, 1.19, 0]].forEach(([w, h, d, x, y, z]) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cap); c.position.set(x, y, z); scene.add(c); });

  // table for two: a round linen-draped table, brass candles, two flutes of champagne
  const clothMat = phys(linen, { roughness: 0.95, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x5b6a9c), color: 0x2a3866 });
  const tab = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.9, TH, 64, 1), clothMat); tab.position.set(0, TH / 2, TZ); tab.castShadow = tab.receiveShadow = true; scene.add(tab);
  const cs = candlesticks(candle, 0.34); cs.g.position.set(0, TH, TZ - 0.02); scene.add(cs.g);

  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.006, ior: 1.5, envMap: ringEnv, envMapIntensity: 1.4, specularIntensity: 1, depthWrite: false }); // no depth write, so the wine and bubbles inside still draw
  const wineM = new THREE.MeshPhysicalMaterial({ color: 0xc8a04a, emissive: 0x2a1a04, emissiveIntensity: 0.2, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.62, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, envMap: ringEnv, envMapIntensity: 0.9 });
  const meniM = new THREE.MeshPhysicalMaterial({ color: 0xf0d898, emissive: 0x3a2808, emissiveIntensity: 0.15, roughness: 0.15, transparent: true, opacity: 0.7, envMap: ringEnv, envMapIntensity: 1.6 });
  const bubTex = (() => { const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), x = c.getContext('2d'), gr = x.createRadialGradient(13, 12, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,246,220,.55)'); gr.addColorStop(0.85, 'rgba(255,240,200,.9)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const out = [[0.036, 0], [0.036, 0.004], [0.02, 0.006], [0.005, 0.014], [0.0035, 0.05], [0.0035, 0.085], [0.012, 0.1], [0.026, 0.125], [0.031, 0.15], [0.0305, 0.19], [0.029, 0.215], [0.0275, 0.215], [0.0285, 0.19], [0.0292, 0.15], [0.024, 0.125], [0.01, 0.105], [0.0, 0.098]];
  const glassGeo = new THREE.LatheGeometry(out.map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const liqGeo = new THREE.LatheGeometry([[0, 0.1], [0.011, 0.106], [0.0235, 0.127], [0.0275, 0.15], [0.0278, 0.182], [0, 0.182]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const flutes = [-1, 1].map((side) => {
    const g = new THREE.Group(); g.position.set(side * 0.16, TH, TZ + 0.2); g.userData = { side, home: g.position.clone() };
    const m = new THREE.Mesh(glassGeo, glassM), l = new THREE.Mesh(liqGeo, wineM); l.renderOrder = 1;
    const men = new THREE.Mesh(new THREE.TorusGeometry(0.0272, 0.0016, 8, 40), meniM); men.rotation.x = Math.PI / 2; men.position.y = 0.182; // meniscus where the wine climbs the glass
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.0275, 32), meniM); top.rotation.x = -Math.PI / 2; top.position.y = 0.1815;
    g.add(m, l, men, top); scene.add(g);
    // bubbles
    const n = 46, bp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), rr = rnd(0, 0.012); bp.set([Math.cos(a) * rr, rnd(0.105, 0.18), Math.sin(a) * rr], i * 3); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    const bub = new THREE.Points(bg, new THREE.PointsMaterial({ map: bubTex, color: 0xffffff, size: 0.0065, transparent: true, opacity: 1, sizeAttenuation: true, depthWrite: false })); g.add(bub); g.userData.bub = bub;
    return g;
  });

  // string lights: three catenaries with bulbs, halos and posts
  const strings = [[-4.2, 0.4], [-4.2, -1.9], [-4.2, -4.0]], NB = 30, SY = 3.1, SAG = 0.55;
  const bulbPos = [], bulbU = [], wireMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6 });
  for (const [x0, z] of strings) {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const u = i / 23; return V(x0 + u * -x0 * 2, SY - SAG * 4 * u * (1 - u), z); }));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.006, 5), wireMat));
    for (const sx of [-4.2, 4.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, SY + 0.05, 10), wireMat); p.position.set(sx, (SY + 0.05) / 2, z); p.castShadow = true; scene.add(p); }
    for (let j = 0; j < NB; j++) { const u = (j + 0.5) / NB, p = curve.getPoint(u); p.y -= 0.045; bulbPos.push(p); bulbU.push((p.x + 4.2) / 8.4); }
  }
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), bulbMat, bulbPos.length), dm = new THREE.Object3D();
  bulbPos.forEach((p, i) => { dm.position.copy(p); dm.updateMatrix(); bulbs.setMatrixAt(i, dm.matrix); bulbs.setColorAt(i, new THREE.Color(1, 1, 1)); }); scene.add(bulbs);
  const halos = glow(Float32Array.from(bulbPos.flatMap((p) => [p.x, p.y, p.z])), { size: 0.17, color: 0xffa94d, k: 0.5 }); scene.add(halos);
  const hI = halos.geometry.attributes.aI, ph = Float32Array.from(bulbPos, () => rnd(0, TAU));
  const warm = new THREE.Color(1, 0.72, 0.38), tmp = new THREE.Color();
  const sLights = strings.map(([, z]) => { const l = new THREE.PointLight(0xffb066, 3, 8, 2); l.position.set(0, SY - 0.3, z); scene.add(l); return l; });

  // far-off glimmers: other terraces
  const fp = new Float32Array(90 * 3); for (let i = 0; i < fp.length; i += 3) { fp[i] = rnd(-9, 9); fp[i + 1] = rnd(1.3, 3.2); fp[i + 2] = rnd(-9, -7); }
  const far = glow(fp, { size: 0.14, color: 0xffc27a, rim: 1, k: 0.35 }); scene.add(far);

  // lights
  const moon = new THREE.DirectionalLight(0x9db6ff, 0.7); moon.position.set(-4, 7, 4); moon.target.position.set(0, 0.5, TZ); moon.castShadow = true;
  moon.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); moon.shadow.bias = -0.0005; moon.shadow.radius = 4; scene.add(moon, moon.target);
  scene.add(new THREE.HemisphereLight(0x5a6aa0, 0x2a1d14, 0.45));
  const candleLight = new THREE.PointLight(0xffa458, 0.9, 3.2, 2); candleLight.position.set(0, TH + 0.55, TZ); candleLight.castShadow = false; scene.add(candleLight);
  const toastLight = new THREE.PointLight(0xfff0d0, 0, 2, 2); toastLight.position.set(0, TH + 0.25, TZ + 0.2); scene.add(toastLight);

  // confetti for the toast
  const NC = 90, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.012, 0.008), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NC);
  const cp = Array.from({ length: NC }, () => ({ p: V(0, -9, 0), v: V(), r: V(), life: 0 })), cols = [0xffd98a, 0xf2b8b5, 0xfff3d9, 0xe6c06a, 0xf6a6b8].map((c) => new THREE.Color(c).multiplyScalar(2.4));
  cp.forEach((c, i) => conf.setColorAt(i, cols[i % cols.length])); conf.frustumCulled = false; scene.add(conf);

  const post = composer(r, scene, cam, { ao: false, bloom: [0.4, 0.6, 0.88], grade: { tint: new THREE.Color(1.03, 0.99, 0.95), lift: new THREE.Color(0.0, 0.004, 0.02), vig: 0.9, ca: 0.0014, grain: 0.04 } });

  // camera path, scroll p 0..1
  const keys = [
    { p: 0.0, pos: V(0.0, 1.55, 3.6), look: V(0, 2.0, TZ - 2), fov: 46 },
    { p: 0.35, pos: V(1.5, 1.45, 1.2), look: V(0, 1.15, TZ), fov: 42 },
    { p: 0.7, pos: V(-0.7, 1.3, TZ + 1.55), look: V(0, 0.95, TZ), fov: 38 },
    { p: 1.0, pos: V(0.0, 1.3, TZ + 1.0), look: V(0, 0.86, TZ + 0.15), fov: 34 },
  ];
  const camAt = (p, pos, look) => {
    let i = 0; while (i < keys.length - 2 && p > keys[i + 1].p) i++;
    const a = keys[i], b = keys[i + 1], k = smooth(clamp((p - a.p) / (b.p - a.p)));
    pos.lerpVectors(a.pos, b.pos, k); look.lerpVectors(a.look, b.look, k); return a.fov + (b.fov - a.fov) * k;
  };
  const cpos = V(), clook = V(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sph = new THREE.Sphere();
  let prog = 0, sm = 0, active = true, raf = 0, t0 = performance.now(), prev = t0, wave = -9, toast = -9, drag = null, pt = { x: 0, y: 0 };
  const hitGlass = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam); return flutes.some((f) => (sph.set(V(f.userData.home.x, TH + 0.11, f.userData.home.z), 0.2), ray.ray.intersectsSphere(sph))); };
  const doToast = () => {
    if (performance.now() / 1000 - toast < 1.8) return; toast = (performance.now() - t0) / 1000;
    cp.forEach((c) => { c.p.set(rnd(-0.03, 0.03), TH + 0.26, TZ + 0.2 + rnd(-0.03, 0.03)); const a = rnd(0, TAU), s = rnd(0.2, 0.9); c.v.set(Math.cos(a) * s * 0.6, rnd(0.8, 1.9), Math.sin(a) * s * 0.6); c.r.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); c.life = rnd(1.8, 3); });
    onToast?.();
  };
  const doTwinkle = () => { wave = (performance.now() - t0) / 1000; onTwinkle?.(); };
  const down = (e) => { drag = { x: e.clientX, y: e.clientY }; };
  const up = (e) => { const d = drag; drag = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return; if (hitGlass(e)) doToast(); else doTwinkle(); };
  const move = (e) => { pt = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); addEventListener('pointermove', move);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; const t = (now - t0) / 1000;
    const aspect = fitAll(r, cam, canvas, post), portrait = aspect < 0.8;
    sm += (prog - sm) * Math.min(1, dt * 5);
    const fov = camAt(sm, cpos, clook); cam.fov = fov + (portrait ? 20 : 0); cam.updateProjectionMatrix();
    if (portrait) cpos.sub(clook).multiplyScalar(1.12).add(clook);
    cam.position.set(cpos.x + pt.x * 0.25, cpos.y - pt.y * 0.1, cpos.z); cam.lookAt(clook);
    // toast: flutes lean together, touch, and settle
    const tt = t - toast, lean = tt < 0 || tt > 2 ? 0 : tt < 0.4 ? smooth(tt / 0.4) : tt < 0.75 ? 1 : 1 - smooth((tt - 0.75) / 0.9);
    for (const f of flutes) { const s = f.userData.side; f.rotation.z = s * -lean * 0.36; f.position.x = f.userData.home.x - s * lean * 0.052; f.position.z = f.userData.home.z - lean * 0.02; const b = f.userData.bub.geometry.attributes.position; for (let i = 0; i < b.count; i++) { let y = b.getY(i) + dt * rnd(0.03, 0.07); if (y > 0.18) y = 0.105; b.setY(i, y); } b.needsUpdate = true; }
    toastLight.intensity = tt > 0.35 && tt < 0.8 ? 3 * Math.sin(((tt - 0.35) / 0.45) * Math.PI) : 0;
    // confetti
    const o = new THREE.Object3D();
    cp.forEach((c, i) => { if (c.life > 0) { c.life -= dt; c.v.y -= 2.6 * dt; c.v.multiplyScalar(1 - dt * 0.7); c.p.addScaledVector(c.v, dt); if (c.p.y < TH + 0.02) { c.p.y = TH + 0.02; c.v.set(0, 0, 0); } o.position.copy(c.p); o.rotation.set(c.r.x * (t + i), c.r.y * (t + i), c.r.z * (t + i)); o.scale.setScalar(Math.min(1, c.life * 3)); } else { o.position.set(0, -9, 0); o.scale.setScalar(0); } o.updateMatrix(); conf.setMatrixAt(i, o.matrix); });
    conf.instanceMatrix.needsUpdate = true;
    // fairy lights: gentle shimmer, and a travelling wave when tapped
    const w = (t - wave) * 1.1 - 0.15;
    for (let i = 0; i < bulbPos.length; i++) {
      const u = bulbU[i], pulse = t - wave < 3.2 ? Math.exp(-((u - w) ** 2) / 0.012) * 2.2 + Math.max(0, 1 - (t - wave) / 3) * 0.35 * Math.sin(t * 14 + ph[i]) : 0;
      const v = 0.82 + 0.18 * Math.sin(t * 1.7 + ph[i]) + pulse;
      hI.array[i] = v; bulbs.setColorAt(i, tmp.copy(warm).multiplyScalar(2.2 * v));
    }
    hI.needsUpdate = true; bulbs.instanceColor.needsUpdate = true; glowScale(halos, r, cam); glowScale(far, r, cam);
    const base = t - wave < 3.2 ? 1 + Math.exp(-(((t - wave) - 0.8) ** 2)) * 1.2 : 1;
    sLights.forEach((l, i) => (l.intensity = 3 * base * (0.95 + 0.05 * Math.sin(t * 2 + i))));
    const fl = 1 + Math.sin(t * 9) * 0.07 + Math.sin(t * 21) * 0.04; candleLight.intensity = 0.9 * fl;
    cs.flames.forEach((f) => { f.material.uniforms.t.value = t; face(f, cam); });
    r.toneMappingExposure = 1.2;
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    setProgress(p) { prog = p; },
    toast: doToast, twinkle: doTwinkle,
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); removeEventListener('pointermove', move); disposeAll(scene, r, post); },
  };
}
