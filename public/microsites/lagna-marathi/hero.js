// hero(): the courtyard (chowk) of a Pune wada on a bright morning. A turmeric-yellow antarpat hangs across the view;
// tapping lowers it (verlet silk) and reveals a rangoli, a tulsi vrindavan and four brass samai lamps to light.
import * as THREE from 'three';
import { MOBILE, TAU, loaders, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';
import { A, pbr, clamp, smooth, rnd, srgb, sunEnv, aimSky, dirOf, model, worldUV, slab, merge, mesh, brass, tinted, marigolds, swag, leafString, flame, samaiGeo, ORANGES } from './kit.js';
import { antarpatCanvas, rangoliCanvas, grainCanvas, loadFonts, texOf, huskCanvas } from './art.js';

/* ---------------- wada architecture ---------------- */

export function pillarGeo() {
  const p = [[0, 0], [0.19, 0], [0.19, 0.1], [0.15, 0.14], [0.15, 0.3], [0.115, 0.36], [0.115, 0.5], [0.135, 0.54], [0.1, 0.58], [0.1, 1.9], [0.125, 1.95], [0.1, 2.0], [0.1, 2.15], [0.14, 2.24], [0.2, 2.34], [0.26, 2.44], [0.27, 2.52], [0, 2.52]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(p, 20);
}
/** The cusped arch board (kamani) that spans two pillars; local x centred, front face at z = 0.1. */
export function archGeo(w) {
  const s = new THREE.Shape(), N = 56, x0 = -w / 2, y0 = 2.25, top = 3.0;
  s.moveTo(x0, y0);
  for (let i = 1; i <= N; i++) { const t = i / N; s.lineTo(x0 + t * w, y0 + 0.62 * Math.pow(Math.sin(Math.PI * t), 0.62) + 0.05 * Math.abs(Math.sin(5 * Math.PI * t))); }
  s.lineTo(w / 2, top); s.lineTo(x0, top); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
}

/** A timber verandah facing +z: plinth, turned pillars, cusped arches, eaves, and a plastered wall with windows. Front lip at z = 0.15. */
export function verandah(m, n, bw) {
  const W = n * bw, g = new THREE.Group(), pil = pillarGeo(), wd = [], st = [], pl = [], dk = [], dado = [];
  st.push(slab(W + 0.7, 0.45, 3.3, 0, 0.225, -1.5), slab(W + 0.7, 0.2, 0.55, 0, 0.1, 0.42));
  for (let i = 0; i <= n; i++) wd.push(pil.clone().translate(-W / 2 + i * bw, 0.45, -0.35));
  wd.push(slab(W + 0.5, 0.4, 0.34, 0, 3.15, -0.35), slab(W + 1, 0.14, 4.2, 0, 3.58, -1.0), slab(W + 1, 0.34, 0.1, 0, 3.46, 1.05));
  for (let x = -W / 2; x <= W / 2; x += 0.5) wd.push(slab(0.07, 0.14, 4.0, x, 3.43, -1.0));
  for (let i = 0; i < n; i++) wd.push(archGeo(bw - 0.3).translate(-W / 2 + (i + 0.5) * bw, 0, -0.45));
  pl.push(slab(W + 0.7, 9.5, 0.35, 0, 4.75, -3.2), slab(W + 0.9, 0.5, 0.6, 0, 9.65, -3.0), slab(W + 0.8, 0.2, 0.5, 0, 7.0, -3.0));
  dado.push(slab(W + 0.7, 0.85, 0.06, 0, 0.875, -3.0));
  for (let i = 0; i < n; i++) {
    const cx = -W / 2 + (i + 0.5) * bw;
    wd.push(slab(1.05, 1.5, 0.1, cx, 5.7, -3.0), slab(0.06, 1.28, 0.06, cx - 0.2, 5.7, -2.96), slab(0.06, 1.28, 0.06, cx + 0.2, 5.7, -2.96), slab(0.8, 0.06, 0.06, cx, 5.55, -2.96));
    dk.push(slab(0.78, 1.28, 0.04, cx, 5.7, -3.02));
  }
  [[st, m.stone], [wd, m.wood], [pl, m.plaster], [dk, m.dark], [dado, m.dado]].forEach(([a, mat]) => { const o = mesh(merge(a), mat); g.add(o); });
  g.userData.W = W; return g;
}
/** The main door of the back wall: a studded teak double door in a carved frame. */
export function doorway(m) {
  const g = new THREE.Group(), wd = [], studs = [];
  wd.push(slab(0.2, 2.65, 0.22, -1.0, 1.775, -2.93), slab(0.2, 2.65, 0.22, 1.0, 1.775, -2.93), slab(2.4, 0.26, 0.26, 0, 3.0, -2.92), slab(1.9, 0.14, 0.18, 0, 3.17, -2.92));
  wd.push(slab(0.88, 2.45, 0.09, -0.44, 1.7, -2.97), slab(0.88, 2.45, 0.09, 0.44, 1.7, -2.97));
  g.add(mesh(merge(wd), m.wood));
  const sp = new THREE.SphereGeometry(0.03, 10, 8);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) studs.push(sp.clone().translate(sx * (0.12 + i * 0.2), 0.7 + j * 0.28, -2.91));
  g.add(mesh(merge(studs), m.brass));
  return g;
}

/* ---------------- the antarpat: verlet silk ---------------- */

const NX = 44, NY = 28, CW = 5.4, CH = 3.3, TOP = 3.45, CZ = 3.0;
function makeCloth(material, drift = 1.5) {
  const P = new Float32Array(NX * NY * 3), Q = new Float32Array(NX * NY * 3), cons = [], dx = CW / (NX - 1), dy = CH / (NY - 1);
  const id = (i, j) => j * NX + i;
  // the silk is cut wider than the span between the two hands, so it hangs in soft pleats
  const SPAN = 0.9;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = id(i, j) * 3; P.set([(-CW / 2 + i * dx) * SPAN, TOP - j * dy, CZ + Math.sin(i * 0.75 + 1) * 0.1 * Math.sin((j / NY) * Math.PI)], k); Q.set(P.subarray(k, k + 3), k); }
  const link = (a, b, s, d) => cons.push([a, b, d, s]), sh = Math.hypot(dx, dy);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    if (i < NX - 1) link(id(i, j), id(i + 1, j), 1, dx); if (j < NY - 1) link(id(i, j), id(i, j + 1), 1, dy);
    if (i < NX - 1 && j < NY - 1) { link(id(i, j), id(i + 1, j + 1), 0.5, sh); link(id(i + 1, j), id(i, j + 1), 0.5, sh); }
    if (i < NX - 2) link(id(i, j), id(i + 2, j), 0.3, 2 * dx); if (j < NY - 2) link(id(i, j), id(i, j + 2), 0.3, 2 * dy);
  }
  const geo = new THREE.BufferGeometry(), uv = new Float32Array(NX * NY * 2), ind = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) uv.set([i / (NX - 1), 1 - j / (NY - 1)], id(i, j) * 2);
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); ind.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(ind);
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NX * NY * 3), 3));
  const obj = mesh(geo, material); obj.frustumCulled = false;
  let released = false;
  return {
    obj,
    /** drop in 0..1 moves the top edge down and together; at 1 it lets go. */
    step(dt, t, drop) {
      const e = smooth(clamp(drop)), g = -9.8 * dt * dt;
      for (let k = 0; k < NX * NY; k++) {
        const a = k * 3; if (k < NX && !released) continue;
        const vx = (P[a] - Q[a]) * 0.993, vy = (P[a + 1] - Q[a + 1]) * 0.993, vz = (P[a + 2] - Q[a + 2]) * 0.993;
        Q[a] = P[a]; Q[a + 1] = P[a + 1]; Q[a + 2] = P[a + 2];
        P[a] += vx; P[a + 1] += vy + g; P[a + 2] += vz + Math.sin(t * 0.8 + P[a] * 1.1 + P[a + 1] * 0.6) * 0.00005 * (1 - e);
      }
      if (drop >= 1) released = true;
      const pin = () => { if (released) return; for (let i = 0; i < NX; i++) { const x0 = -CW / 2 + i * dx; P[i * 3] = x0 * (SPAN - 0.42 * e); P[i * 3 + 1] = TOP + (0.1 - TOP) * e; P[i * 3 + 2] = CZ + e * drift + Math.sin(t * 0.7 + i * 0.35) * 0.02 * (1 - e) + Math.sin(i * 1.7) * 0.05 * e; } };
      pin();
      for (let it = 0; it < 14; it++) {
        for (let c = 0; c < cons.length; c++) {
          const [a, b, rest, s] = cons[c], ia = a * 3, ib = b * 3;
          const x = P[ib] - P[ia], y = P[ib + 1] - P[ia + 1], z = P[ib + 2] - P[ia + 2], d = Math.hypot(x, y, z) || 1e-6, f = ((d - rest) / d) * 0.5 * s;
          const pa = !released && a < NX, pb = !released && b < NX, wa = pa ? 0 : pb ? 2 : 1, wb = pb ? 0 : pa ? 2 : 1;
          P[ia] += x * f * wa; P[ia + 1] += y * f * wa; P[ia + 2] += z * f * wa; P[ib] -= x * f * wb; P[ib + 1] -= y * f * wb; P[ib + 2] -= z * f * wb;
        }
        for (let k = 0; k < NX * NY; k++) {
          const a = k * 3;
          if (P[a + 1] < 0.025) { P[a + 1] = 0.025; Q[a] += (P[a] - Q[a]) * 0.55; Q[a + 2] += (P[a + 2] - Q[a + 2]) * 0.55; }
        }
        pin();
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}

/* ================================================================ hero scene */

export async function hero(canvas, { onProgress, onTap, onLamp, words = [] } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const [sun, plasterM, woodM, tileM, satinN, potM, planterM] = await Promise.all([
    sunEnv(r, L, 'qwantani_mid_morning_puresky_1k.hdr'),
    pbr(L, 'yellow_plaster', 1, { roughness: 1 }), pbr(L, 'dark_wood', 1, { roughness: 1 }), pbr(L, 'red_sandstone_tiles', 1, { roughness: 1 }),
    L.tex.loadAsync(`${A}tex/crepe_satin_nor.jpg`), model(L, 'brass_pot_01', 0.55).then((o) => { o.traverse((x) => { if (x.isMesh) { x.material = x.material.clone(); x.material.color.multiplyScalar(2.2); } }); return o; }), model(L, 'planter_pot_clay', 0.42), loadFonts(),
  ]);
  const SUN_PHI = Math.atan2(0.8, -0.55), SUN_EL = (41 * Math.PI) / 180;
  scene.environment = sun.env; scene.environmentIntensity = 0.5; scene.background = sun.bg; scene.backgroundIntensity = 0.9;
  aimSky(scene, sun, SUN_PHI);
  scene.fog = new THREE.FogExp2(0xe6cfae, 0.006);

  const m = {
    wood: woodM, plaster: plasterM, stone: tinted(plasterM, 0xf2e8d4, 1.1), dado: tinted(plasterM, 0xb4553a, 0.9),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0705, roughness: 1 }), brass: brass(0.3),
  };
  // floor
  tileM.color = new THREE.Color(2.5, 2.05, 1.65); r.toneMappingExposure = 1.25; const floorM = tileM; const floor = mesh(worldUV(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), 0.3), floorM, { cast: false }); scene.add(floor);

  scene.add(mesh(slab(40, 9.5, 0.35, 0, 4.75, -8.4), plasterM));
  // the wada: a back verandah with the door, and two side wings
  const back = verandah(m, 5, 3.0); back.position.set(0, 0, -5); scene.add(back);
  const door = doorway(m); door.position.set(0, 0, -5); scene.add(door);
  const wing = (x, ry) => { const w = verandah(m, 3, 3.2); w.position.set(x, 0, -0.2); w.rotation.y = ry; scene.add(w); };
  wing(-6, Math.PI / 2); wing(6, -Math.PI / 2);

  // garlands, mango toran
  const fl = [], leaves = [];
  const bayX = (i) => -7.5 + (i + 0.5) * 3;
  for (let i = 0; i < 5; i++) fl.push(...swag(new THREE.Vector3(bayX(i) - 1.35, 3.0, -5.45), new THREE.Vector3(bayX(i) + 1.35, 3.0, -5.45), 0.34, MOBILE ? 0.16 : 0.12));
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const za = -5 + i * 3.2, x = sx * 6 + sx * 0.45; fl.push(...swag(new THREE.Vector3(x, 3.0, za + 0.15), new THREE.Vector3(x, 3.0, za + 3.05), 0.3, MOBILE ? 0.17 : 0.13)); }
  const toran = []; for (let i = 0; i <= 26; i++) { const t = i / 26; toran.push(new THREE.Vector3(-1.05 + 2.1 * t, 2.95 - 0.1 * 4 * t * (1 - t), -7.8)); }
  const garlands = marigolds(fl, 0.07); scene.add(garlands);
  scene.add(leafString(toran, 0.3));
  // flower strands hanging in front of the door frame
  const hang = []; for (const x of [-0.7, 0.7, -0.25, 0.25]) for (let k = 0; k < 7; k++) hang.push([new THREE.Vector3(x, 2.88 - k * 0.1, -7.78), new THREE.Vector3(0, 1, 0.3)]);
  scene.add(marigolds(hang, 0.07));

  // kalash either side of the door
  for (const sx of [-1, 1]) {
    const k = potM.clone(); k.position.set(sx * 1.25, 0.45, -7.5); scene.add(k);
    const co = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18), new THREE.MeshStandardMaterial({ map: texOf(huskCanvas(256)), roughness: 0.9 })); co.position.set(sx * 1.25, 0.45 + 0.55 + 0.05, -7.5); co.castShadow = true; scene.add(co);
    const lv = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; lv.push(new THREE.Vector3(sx * 1.25 + Math.cos(a) * 0.12, 0.45 + 0.6, -7.5 + Math.sin(a) * 0.12)); }
    const ls = leafString(lv, 0.1); ls.scale.setScalar(1.0); scene.add(ls);
  }

  // tulsi vrindavan
  {
    const g = new THREE.Group(); g.position.set(0, 0, -3.3);
    const parts = [slab(1.1, 0.3, 1.1, 0, 0.15, 0), slab(0.8, 0.7, 0.8, 0, 0.65, 0), slab(1.0, 0.12, 1.0, 0, 1.06, 0)];
    g.add(mesh(merge(parts), m.stone)); g.add(mesh(slab(0.34, 0.4, 0.05, 0, 0.68, 0.41), m.dark));
    g.add(mesh(merge([slab(0.84, 0.08, 0.84, 0, 0.45, 0), slab(0.84, 0.08, 0.84, 0, 0.88, 0)]), tinted(m.dado, 0xffffff, 1)));
    const pot = planterM.clone(); pot.position.y = 1.12; g.add(pot);
    const geo = (() => { const q = new THREE.PlaneGeometry(0.07, 0.1, 1, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 5); q.translate(0, 0.05, 0); return q; })();
    const tl = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x3f7a2a, roughness: 0.6, side: THREE.DoubleSide }), 220), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 220; i++) { const a = rnd(0, TAU), rr = Math.sqrt(Math.random()) * 0.2, y = 1.32 + rnd(0, 0.6) * (1 - rr * 2); e.set(rnd(-1, 0.2) - 0.6, a, rnd(-0.5, 0.5), 'YXZ'); q.setFromEuler(e); mm.compose(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), q, new THREE.Vector3().setScalar(rnd(0.9, 1.5))); tl.setMatrixAt(i, mm); tl.setColorAt(i, new THREE.Color().setHSL(rnd(0.24, 0.31), 0.5, rnd(0.22, 0.38))); }
    tl.castShadow = true; g.add(tl); scene.add(g);
  }

  // the rangoli: powder on the floor, revealed ring by ring
  const rg = rangoliCanvas(1024), rtex = srgb(rg), grain = texOf(grainCanvas(256), 5); grain.colorSpace = THREE.NoColorSpace;
  const prog = { value: 0 };
  const rm = new THREE.MeshStandardMaterial({ map: rtex, transparent: true, roughness: 1, bumpMap: grain, bumpScale: 1.2, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  rm.onBeforeCompile = (s) => {
    s.uniforms.uProg = prog;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uProg;').replace('#include <map_fragment>', `#include <map_fragment>
      { float rr = length(vMapUv - .5) * 2.; float edge = uProg * 1.12; diffuseColor.a *= 1. - smoothstep(edge - .06, edge, rr); diffuseColor.a *= step(.001, uProg); }`);
  };
  const rangoli = mesh(new THREE.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2), rm, { cast: false }); rangoli.position.set(0, 0.006, canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.8 ? 0.2 : 1.4); rangoli.renderOrder = 1; scene.add(rangoli);

  // lamps: four brass samai. Unlit they hold a faint ember, a tap lights them.
  const lampMat = brass(0.28), lamps = [];
  const narrow = canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.8, lx = narrow ? 0.58 : 1;
  for (const [x, z, s] of [[-2.9 * lx, 2.2, 1.0], [2.9 * lx, 2.2, 1.0], [-4.2 * lx, -1.4, 0.85], [4.2 * lx, -1.4, 0.85]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s * 1.3);
    g.add(mesh(samaiGeo(), lampMat));
    const f = flame(0.2, 0.46); f.position.y = 1.0; f.scale.setScalar(0.3); f.material.uniforms.k.value = 0.2;
    const light = new THREE.PointLight(0xffa04a, 0, 9, 2); light.position.y = 1.25;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial()); hit.position.y = 0.8; hit.visible = false;
    g.add(f, light, hit); scene.add(g);
    lamps.push({ g, f, light, hit, lit: 0, on: false, base: 5 + s * 5 });
  }

  // antarpat
  const satin = new THREE.MeshPhysicalMaterial({ map: srgb(antarpatCanvas(1024, 650, ...words)), normalMap: Object.assign(satinN, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffd070), side: THREE.DoubleSide });
  satinN.repeat.set(6, 4); satin.normalScale.set(0.6, 0.6);
  const cloth = makeCloth(satin, canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.8 ? 0.5 : 1.5); scene.add(cloth.obj);

  // light
  const sd = dirOf(SUN_PHI, SUN_EL);
  const key = new THREE.DirectionalLight(0xffdfb0, 3.0); key.position.copy(sd).multiplyScalar(40).add(new THREE.Vector3(0, 0, -2)); key.target.position.set(0, 0, -2);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16, near: 1, far: 90 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05; key.shadow.radius = 3;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0xd9a878, 0.4));
  // warm bounce in the verandah, so the shade is deep but not black
  for (const [x, z] of [[-4.5, -6.5], [0, -6.5], [4.5, -6.5]]) { const p = new THREE.PointLight(0xffb878, 7, 9, 2); p.position.set(x, 2.2, z); scene.add(p); }

  // dust in the sunbeams
  const N = MOBILE ? 120 : 280, dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dp.set([rnd(-6, 6), rnd(0.4, 6), rnd(-6, 8)], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.035, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));

  const post = composer(r, scene, cam, { ao: false, bloom: [0.22, 0.6, 0.9], grade: { tint: new THREE.Color(1.05, 1.0, 0.93), lift: new THREE.Color(0, 0, 0.012), vig: 0.85, ca: 0.001 } });

  /* ---- input: one tap lowers the antarpat, then each tap lights a lamp ---- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const light = (l) => { if (l.on) return false; l.on = true; onLamp?.(lamps.filter((x) => x.on).length, lamps.length); return true; };
  canvas.addEventListener('click', (e) => {
    if (!opening) { onTap?.(); return; }
    if (open < 0.85) return;
    const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hit = lamps.find((l) => !l.on && ray.intersectObject(l.hit).length);
    if (hit) light(hit); else { const next = lamps.find((l) => !l.on); if (next) light(next); }
  });
  let pointer = { x: 0, y: 0 }, scroll = 0, open = 0, opening = false, active = true, raf = 0, t0 = performance.now(), prev = t0, onDone, openT = 0;
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.033, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, portrait = aspect < 0.8;
    cam.fov = portrait ? 64 : 40; cam.updateProjectionMatrix();
    if (opening) { openT += dt; open = Math.min(1, openT / 3.4); }
    const o = smooth(open), zc = portrait ? 3.2 : 0, intro = 1 - (1 - Math.min(1, t / 3)) ** 3;
    cam.position.set(pointer.x * 1.1 * (0.3 + o * 0.7), 1.95 - o * 0.25 + scroll * 1.4 - pointer.y * 0.15, 9.8 + zc - intro * 0.3 - o * (portrait ? 1.4 : 2.0));
    cam.lookAt(pointer.x * 0.6, 1.3 - o * 0.45 + (portrait ? 0.7 : 0) + scroll * 1.1 - pointer.y * 0.25, -4);
    post.grade.uniforms.t.value = t;
    rm.opacity = 1; prog.value = smooth(clamp((openT - 1.3) / 3.2));
    cloth.step(dt, t, clamp(openT / 3.0 - 0.0) * (opening ? 1 : 0));
    for (const l of lamps) {
      l.lit += ((l.on ? 1 : 0) - l.lit) * Math.min(1, dt * 4);
      const fl = 1 + Math.sin(t * 9 + l.base) * 0.08 + Math.sin(t * 23 + l.base * 2) * 0.05;
      l.f.material.uniforms.t.value = t + l.base; l.f.quaternion.copy(cam.quaternion);
      const ember = opening && !l.on ? 0.3 + Math.sin(t * 3 + l.base) * 0.06 : 0;
      l.f.scale.setScalar(ember + l.lit * 0.75); l.f.material.uniforms.k.value = l.on ? 1 : 0.55;
      l.f.visible = l.lit > 0.02 || ember > 0;
      l.light.intensity = l.lit * 14 * fl;
    }
    const p = dg.attributes.position.array;
    for (let i = 0; i < N; i++) { p[i * 3 + 1] += 0.0015 + Math.sin(t * 0.7 + i) * 0.0006; p[i * 3] += Math.sin(t * 0.3 + i * 1.7) * 0.0006; if (p[i * 3 + 1] > 6.5) p[i * 3 + 1] = 0.4; }
    dg.attributes.position.needsUpdate = true;
    post.c.render();
    if (open >= 1 && onDone) { const f = onDone; onDone = null; f(); }
  }
  raf = requestAnimationFrame(frame);

  return {
    open(now) { if (now) openT = 3.4; return new Promise((res) => { opening = true; onDone = res; }); },
    setScroll(v) { scroll = v; },
    setActive(v) { active = v; },
    get cloth() { return cloth.obj; },
    get lit() { return lamps.filter((l) => l.on).length; },
    lightAll() { lamps.forEach(light); },
    /** Redraw the antarpat's two lines (the invocation above the swastik, the blessing below). */
    setWords(top, bottom) { const c = satin.map.image; c.getContext('2d').drawImage(antarpatCanvas(c.width, c.height, top, bottom), 0, 0); satin.map.needsUpdate = true; },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}
