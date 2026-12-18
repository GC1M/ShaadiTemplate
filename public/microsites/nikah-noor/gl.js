// noor: photoreal three.js scenes built from CC0 Poly Haven scans (see CREDITS.md).
// gate(): carved jaali doors in a plaster arch, light shafts through the lattice, press-and-hold to open.
// sky():  brass lanterns under the Milky Way; tap one to light it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MOBILE, DPR, TAU, VERT, loaders, pbr as pbrAt, envFrom as envAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';

const A = new URL('./assets/', import.meta.url).href;
const pbr = (L, ...a) => pbrAt(L, A, ...a);
const envFrom = (r, L, f) => envAt(r, L, A, f);

/* ---------------- geometry ---------------- */

// Pointed (two-centred) arch: half-width a, springing height hs.
const archC = (a) => a * 0.45;
function archPath(path, a, hs, from = 0) {
  const c = archC(a), r = a + c, th = Math.acos(c / r);
  path.moveTo(-a, from); path.lineTo(a, from); path.lineTo(a, hs);
  path.absarc(-c, hs, r, 0, th, false); path.absarc(c, hs, r, Math.PI - th, Math.PI, false);
  path.lineTo(-a, from);
  return path;
}
function insideArch(x, y, a, hs, m) {
  if (y < hs) return Math.abs(x) <= a - m;
  const c = archC(a), r = a + c - m;
  return Math.hypot(x + c, y - hs) <= r && Math.hypot(x - c, y - hs) <= r;
}
function starPath(cx, cy, R) {
  const p = new THREE.Path();
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + Math.PI / 8, r = i % 2 ? R * 0.6 : R; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? p.lineTo(x, y) : p.moveTo(x, y); }
  p.closePath(); return p;
}
function diamondPath(cx, cy, R) { const p = new THREE.Path(); p.moveTo(cx, cy - R); p.lineTo(cx + R, cy); p.lineTo(cx, cy + R); p.lineTo(cx - R, cy); p.closePath(); return p; }

/** Real pierced lattice: an extruded panel with eight-point stars cut through it. */
function jaali(shape, fits, cell = 0.13, depth = 0.032) {
  const R = cell * 0.38, b = new THREE.Box2().setFromPoints(shape.getPoints(24));
  for (let y = b.min.y + cell / 2; y < b.max.y; y += cell) for (let x = b.min.x + cell / 2; x < b.max.x; x += cell) {
    if (fits(x, y, R + 0.012)) shape.holes.push(starPath(x, y, R));
    const dx = x + cell / 2, dy = y + cell / 2;
    if (fits(dx, dy, cell * 0.14)) shape.holes.push(diamondPath(dx, dy, cell * 0.085));
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/* ================================================================ gate */

export async function gate(canvas, { onProgress } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07050a);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 60);

  const [env, wood, plaster, marble, model] = await Promise.all([
    envFrom(r, L, 'courtyard_night_1k.hdr'),
    pbr(L, 'dark_wood', 1.4, { color: 0xb08a6a }),
    pbr(L, 'white_plaster_rough_01', 0.45, { color: 0xe9dcc6 }),
    pbr(L, 'marble_01', 0.35, { roughness: 0.55 }),
    L.gltf.loadAsync(`${A}lantern/lantern.gltf`),
  ]);
  scene.environment = env; scene.environmentIntensity = 0.9;
  scene.fog = new THREE.FogExp2(0x07050a, 0.03);

  const AW = 1.05, HS = 2.55;
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.28 });

  // courtyard beyond: a warm luminous haze the shafts are cut from
  const sunMat = new THREE.ShaderMaterial({
    fog: false, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: VERT,
    fragmentShader: 'uniform float k; varying vec2 vUv; void main(){ float d = distance(vUv, vec2(.5, .55)); vec3 c = mix(vec3(3.2, 2.2, 1.15), vec3(.6, .25, .06), smoothstep(.0, .5, d)); gl_FragColor = vec4(c * k * smoothstep(.75, .0, d), 1.); }',
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), sunMat); sun.position.set(0, 2.4, -5.5); scene.add(sun);

  // polished marble floor, inside and in the courtyard
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), marble);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // plaster wall with the arch cut through
  const wallShape = new THREE.Shape(); wallShape.moveTo(-7, -0.3); wallShape.lineTo(7, -0.3); wallShape.lineTo(7, 7.5); wallShape.lineTo(-7, 7.5); wallShape.lineTo(-7, -0.3);
  wallShape.holes.push(archPath(new THREE.Path(), AW + 0.02, HS, -0.2));
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 0.55, bevelEnabled: false, curveSegments: 48 }), plaster);
  wall.position.z = -0.32; wall.castShadow = wall.receiveShadow = true; scene.add(wall);
  // carved border: two stepped plaster mouldings and a brass bead
  for (const [off, rad, mat, z] of [[0.2, 0.06, plaster, 0.26], [0.1, 0.035, plaster, 0.27], [0.03, 0.018, brass, 0.255]]) {
    const pts = archPath(new THREE.Path(), AW + off, HS, 0).getPoints(80).slice(2, -1).map((p) => new THREE.Vector3(p.x, p.y, z));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, rad, 12), mat); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  const step = new THREE.Mesh(new RoundedBoxGeometry(2 * AW + 0.5, 0.08, 0.7, 2, 0.015), marble); step.position.set(0, 0.04, 0.1); step.castShadow = step.receiveShadow = true; scene.add(step);

  // tympanum: pierced lattice filling the pointed head of the arch
  const tymShape = new THREE.Shape(); { const c = archC(AW), rr = AW + c, th = Math.acos(c / rr); tymShape.moveTo(AW, HS); tymShape.absarc(-c, HS, rr, 0, th, false); tymShape.absarc(c, HS, rr, Math.PI - th, Math.PI, false); tymShape.lineTo(AW, HS); }
  const tym = new THREE.Mesh(jaali(tymShape, (x, y, m) => y > HS + m + 0.05 && insideArch(x, y, AW, HS, m + 0.05)), wood);
  tym.position.z = 0.02; tym.castShadow = tym.receiveShadow = true; scene.add(tym);
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(2 * AW, 0.12, 0.12, 2, 0.02), wood); lintel.position.set(0, HS, 0.02); lintel.castShadow = true; scene.add(lintel);

  // door leaves, hinged on the jambs
  function leaf(side) { // side -1: hinge at -AW, leaf runs +x; side 1: hinge at +AW, leaf runs -x
    const pivot = new THREE.Group(); pivot.position.set(side * AW, 0, 0.02);
    const W = AW - 0.005, F = 0.085, D = 0.075, s = -side, H = HS - 0.06;
    const box = (w, h, d, x, y, z = 0, mat = wood) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.01), mat); b.position.set(s * x, y, z); b.castShadow = b.receiveShadow = true; pivot.add(b); return b; };
    box(F, H, D, F / 2, H / 2); box(F, H, D, W - F / 2, H / 2);
    box(W, F, D, W / 2, H - F / 2); box(W, F, D, W / 2, 0.98); box(W, F, D, W / 2, F / 2);
    box(W - 2 * F, 0.86, D * 0.5, W / 2, 0.52);
    box(W - 4 * F, 0.58, D * 0.9, W / 2, 0.52, 0.01);
    for (const yy of [0.3, 0.74]) box(W - 6 * F, 0.02, D, W / 2, yy, 0.02, brass);
    const lw = W - 2 * F, lh = H - 1.02 - F;
    const sh = new THREE.Shape(); sh.moveTo(-lw / 2, -lh / 2); sh.lineTo(lw / 2, -lh / 2); sh.lineTo(lw / 2, lh / 2); sh.lineTo(-lw / 2, lh / 2); sh.lineTo(-lw / 2, -lh / 2);
    const lat = new THREE.Mesh(jaali(sh, (x, y, m) => Math.abs(x) < lw / 2 - m - 0.01 && Math.abs(y) < lh / 2 - m - 0.01), wood);
    lat.position.set(s * W / 2, 1.02 + lh / 2, 0); lat.castShadow = lat.receiveShadow = true; pivot.add(lat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 12, 40), brass); ring.position.set(s * (W - 0.19), 1.15, 0.06); ring.castShadow = true; pivot.add(ring);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), brass); boss.position.set(s * (W - 0.19), 1.23, 0.045); pivot.add(boss);
    scene.add(pivot); return pivot;
  }
  const leftLeaf = leaf(-1), rightLeaf = leaf(1);

  // the courtyard sun: a low warm spot through the lattice onto the marble
  const spot = new THREE.SpotLight(0xffb565, 220, 22, 0.62, 0.55, 1.6);
  spot.position.set(0, 3.4, -4.6); spot.target.position.set(0, 0, 3.6);
  spot.castShadow = true; spot.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); spot.shadow.bias = -0.0002; spot.shadow.normalBias = 0.01; spot.shadow.radius = 2;
  scene.add(spot, spot.target);
  const fill = new THREE.DirectionalLight(0x8090b8, 0.35); fill.position.set(-4, 6, 8); scene.add(fill);
  const key = new THREE.DirectionalLight(0xffc48a, 0.9); key.position.set(3.5, 4, 6); scene.add(key); // warm lantern-side light that shows the carving

  // hanging brass lanterns either side (Poly Haven model)
  prepLantern(model.scene);
  for (const sx of [-1, 1]) {
    const l = fixLanternMats(model.scene.clone(true)); l.position.set(sx * 2.15, 3.55, 0.55); l.scale.setScalar(0.8); scene.add(l);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 5, 6), brass); chain.position.set(sx * 2.15, 6.05, 0.55); scene.add(chain);
    const pl = new THREE.PointLight(0xffa04a, 2.2, 5, 2); pl.position.set(sx * 2.15, 3.0, 0.55); pl.castShadow = !MOBILE; pl.shadow.mapSize.setScalar(512); pl.shadow.bias = -0.002; scene.add(pl);
  }

  // dust in the light
  const N = MOBILE ? 250 : 600, dpos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dpos.set([(Math.random() - 0.5) * 2.4, Math.random() * 3.2, Math.random() * 3.5 - 0.5], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd8a0, size: 0.012, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // occlusion buffer for the shafts: everything black, only the courtyard glow lit
  const occRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const sunOnly = new THREE.Scene(); sunOnly.add(sun.clone());
  const post = composer(r, scene, cam, { shafts: true, bloom: [0.5, 0.65, 0.9], grade: { tint: new THREE.Color(1.04, 0.98, 0.9), lift: new THREE.Color(0.02, 0.012, 0.03) } });
  post.shaft.uniforms.tOcc.value = occRT.texture;

  let hold = 0, open = 0, opening = false, t0 = performance.now(), raf = 0, onDone;
  const camFrom = new THREE.Vector3(0, 1.7, 8.6), camRest = new THREE.Vector3(0, 1.62, 6.7), look = new THREE.Vector3(0, 1.85, 0);
  const pointer = { x: 0, y: 0 }, sp = new THREE.Vector3();
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const aspect = fitAll(r, cam, canvas, post, (w, h) => occRT.setSize(Math.ceil(w * DPR / 2), Math.ceil(h * DPR / 2))), t = (now - t0) / 1000;
    cam.fov = aspect < 0.8 ? 60 : 40; cam.updateProjectionMatrix();
    const intro = 1 - (1 - Math.min(1, t / 3.5)) ** 3;
    if (opening) open = Math.min(1, open + 1 / 170);
    const o = open * open * (3 - 2 * open);
    const ang = hold * 0.16 + o * 1.7;
    // both leaves swing away from the viewer (into -z)
    leftLeaf.rotation.y = ang; rightLeaf.rotation.y = -ang;
    cam.position.lerpVectors(camFrom, camRest, intro);
    cam.position.x += pointer.x * 0.3 * (1 - o); cam.position.y += -pointer.y * 0.18 * (1 - o);
    cam.position.z -= o * 7.8;
    cam.lookAt(look.x, look.y - o * 0.3, look.z - o * 6);
    const glow = 1 + hold * 0.8 + o * 3;
    sunMat.uniforms.k.value = glow; spot.intensity = 220 * glow;
    r.toneMappingExposure = 1 + o * o * 0.6;
    post.grade.uniforms.t.value = t;

    const p = dustGeo.attributes.position.array;
    for (let i = 0; i < N; i++) { p[i * 3 + 1] += 0.0012 + Math.sin(t * 0.7 + i) * 0.0006; p[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0004; if (p[i * 3 + 1] > 3.2) p[i * 3 + 1] = 0; }
    dustGeo.attributes.position.needsUpdate = true;

    // shafts: occlusion pass, then the light's position in screen space
    sp.copy(sun.position).project(cam);
    post.shaft.uniforms.light.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    post.shaft.uniforms.strength.value = 0.26 + hold * 0.25 + o * 0.5;
    const bg = scene.background, fog = scene.fog;
    scene.background = null; scene.fog = null; scene.overrideMaterial = black; sun.visible = false; dust.visible = false;
    r.setRenderTarget(occRT); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam);
    scene.overrideMaterial = null; sun.visible = true; dust.visible = true; scene.background = bg; scene.fog = fog;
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

/* ---------------- lantern model ---------------- */

function prepLantern(root) {
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}
/** Per-copy materials: glass becomes cheap frosted alpha (no transmission pass), the lamp becomes a flame glow. */
function fixLanternMats(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material, n = m.name || '';
    if (n.endsWith('_glass')) {
      o.material = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.55, color: 0xffe2b0, emissive: 0xff9a40, emissiveIntensity: 0.35, depthWrite: false, side: THREE.DoubleSide });
      o.castShadow = false;
    } else if (n.endsWith('_lamp')) {
      o.material = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb060, emissiveIntensity: 9 });
      o.castShadow = false; o.userData.lamp = true;
    } else { o.material = m.clone(); }
  });
  return root;
}

/* ================================================================ sky */

const SKY_YAW = -0.3; // turns the Milky Way's arch to face the camera
export async function sky(canvas, { onChime, onProgress } = {}) {
  const r = renderer(canvas);
  const L = loaders(onProgress);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

  const [env, bgTex, model] = await Promise.all([
    envFrom(r, L, 'qwantani_night_puresky_1k.hdr'),
    L.tex.loadAsync(`${A}hdri/night_sky_4k.jpg`),
    L.gltf.loadAsync(`${A}lantern/lantern.gltf`),
  ]);
  bgTex.mapping = THREE.EquirectangularReflectionMapping; bgTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTex; scene.backgroundIntensity = 1; scene.backgroundRotation.set(0, SKY_YAW, 0);
  scene.environment = env; scene.environmentIntensity = 0.5; scene.environmentRotation.set(0, SKY_YAW, 0);

  prepLantern(model.scene);
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8904a, metalness: 1, roughness: 0.3 });
  const SPOTS = [[-2.7, 3.0, 2.4], [-1.4, 4.5, 0.4], [-0.7, 2.4, 3.6], [0.7, 5.6, -1.6], [1.6, 3.3, 2.2], [2.8, 4.8, 0.2], [3.3, 2.6, 3.2], [-4.4, 6.4, -3], [4.8, 6.6, -3.4]];
  const hang = new THREE.Group(); scene.add(hang);
  const lanterns = SPOTS.map(([x, y, z], i) => {
    const pivot = new THREE.Group(), len = 13 - y; pivot.position.set(x, 13, z);
    const l = fixLanternMats(model.scene.clone(true)); l.position.y = -len + 0.6; l.scale.setScalar(0.95 + (i % 3) * 0.12);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, len - 0.6, 6), brass); chain.position.y = -(len - 0.6) / 2;
    const light = new THREE.PointLight(0xffa24e, 3.2, 4.5, 2); light.position.y = -len + 0.6 - 0.55;
    pivot.add(chain, l, light); hang.add(pivot);
    const lamps = []; l.traverse((o) => o.userData.lamp && lamps.push(o.material));
    pivot.userData = { l, light, lamps, phase: Math.random() * TAU, amp: 0.018 + Math.random() * 0.02, speed: 0.45 + Math.random() * 0.3, kick: 0, kickV: 0, boost: 0, spin: 0, idx: i };
    return pivot;
  });

  // embers drifting up, out of focus
  const EN = MOBILE ? 60 : 140, ep = new Float32Array(EN * 3);
  for (let i = 0; i < EN; i++) ep.set([(Math.random() - 0.5) * 14, Math.random() * 8 - 1, -Math.random() * 8 + 2], i * 3);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  scene.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffb070, size: 0.035, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })));

  const post = composer(r, scene, cam, {
    ao: false, bloom: [0.85, 0.7, 0.55], dof: { focus: 6.8, aperture: 0.0006, maxblur: 0.006 },
    grade: { tint: new THREE.Color(0.96, 1.02, 0.98), lift: new THREE.Color(0.0, 0.025, 0.02), vig: 1.0 },
  });

  const target = { x: 0, y: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), w = new THREE.Vector3();
  let tilt = null, scroll = 0, active = true, raf = 0, t0 = performance.now();
  canvas.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); target.x = (e.clientX - b.left) / b.width - 0.5; target.y = (e.clientY - b.top) / b.height - 0.5; });
  canvas.addEventListener('click', (e) => {
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    let best = null, bd = 0.8;
    lanterns.forEach((p) => { p.userData.l.getWorldPosition(w); w.y -= 0.55; const d = ray.ray.distanceToPoint(w); if (d < bd) { bd = d; best = p; } });
    if (best) { const u = best.userData; u.boost = 1; u.kickV += Math.random() < 0.5 ? -1 : 1; u.spin += 2.2; onChime?.(u.idx); }
  });

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) return;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, portrait = aspect < 0.8;
    cam.fov = portrait ? 70 : 50; cam.updateProjectionMatrix();
    hang.position.y = portrait ? 1.6 : 0;
    const tx = tilt ? tilt.x : target.x, ty = tilt ? tilt.y : target.y;
    cam.position.x += (tx * 1.4 - cam.position.x) * 0.035;
    cam.position.y += (-ty * 0.7 + scroll * 2 - cam.position.y) * 0.035;
    cam.position.z = 8;
    cam.lookAt(0, 5.2 + scroll * 3, -3); // pitched up ~25° so the Milky Way fills the top of the frame
    post.grade.uniforms.t.value = t;
    lanterns.forEach((p) => {
      const u = p.userData;
      u.kickV += -u.kick * 0.02 - u.kickV * 0.015; u.kick += u.kickV * 0.05;
      p.rotation.z = Math.sin(t * u.speed + u.phase) * u.amp + u.kick * 0.07;
      p.rotation.x = Math.cos(t * u.speed * 0.8 + u.phase) * u.amp * 0.6;
      u.spin *= 0.97; u.l.rotation.y += 0.0015 + u.spin * 0.02;
      u.boost *= 0.985;
      const flick = 1 + Math.sin(t * 11 + u.phase) * 0.05 + Math.sin(t * 23 + u.phase * 2) * 0.03;
      u.light.intensity = (3.2 + u.boost * 9) * flick;
      u.lamps.forEach((m) => (m.emissiveIntensity = (9 + u.boost * 30) * flick));
    });
    const e = eg.attributes.position.array;
    for (let i = 0; i < EN; i++) { e[i * 3 + 1] += 0.004 + (i % 5) * 0.0008; e[i * 3] += Math.sin(t + i) * 0.002; if (e[i * 3 + 1] > 8) e[i * 3 + 1] = -1; }
    eg.attributes.position.needsUpdate = true;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);

  return {
    setScroll(p) { scroll = p; },
    setTilt(v) { tilt = v; },
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); disposeAll(scene, r, post); },
  };
}
