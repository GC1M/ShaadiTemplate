// mandap(): the same wada courtyard in the golden hour, with the marriage mandap set up in it. Scroll walks the camera
// through four rituals (Ganpati pujan, Mangalashtak, Saptapadi, Ashirwad). A tap showers akshata (rice) and petals.
import * as THREE from 'three';
import { MOBILE, TAU, loaders, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';
import { pbr, clamp, smooth, rnd, srgb, sunEnv, aimSky, dirOf, model, worldUV, slab, merge, mesh, brass, tinted, marigolds, flame, samaiGeo } from './kit.js';
import { paithaniCanvas, rangoliCanvas, grainCanvas, riceCanvas, huskCanvas, texOf } from './art.js';
import { pillarGeo, archGeo, verandah, doorway } from './hero.js';
import { leafString } from './kit.js';
const brighten = (o, k) => o.traverse((x) => { if (x.isMesh) { x.material = x.material.clone(); x.material.color.multiplyScalar(k); x.material.roughness = Math.min(x.material.roughness, 0.6); } });

const FLOOR = 0.18;
const STAGES = [
  { pos: [-0.25, 0.82, 2.45], look: [-0.45, 0.3, 0.85] },
  { pos: [-0.2, 1.75, 7.2], look: [0, 0.2, 0] },
  { pos: [0.7, 0.5, 4.7], look: [0.55, 0.26, 1.1] },
  { pos: [3.9, 2.5, 6.6], look: [0, 1.5, -0.2] },
];

export async function mandap(canvas, { onProgress, onShower } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  const [sun, plasterM, woodM, tileM, potM, plateM, bowlM, stoolM] = await Promise.all([
    sunEnv(r, L, 'qwantani_late_afternoon_puresky_1k.hdr'),
    pbr(L, 'yellow_plaster', 1, { roughness: 1 }), pbr(L, 'dark_wood', 1, { roughness: 1 }), pbr(L, 'red_sandstone_tiles', 1, { roughness: 1 }),
    model(L, 'brass_pot_01', 0.29 * 1.5), model(L, 'carved_wooden_plate', 0.036 * 1.2), model(L, 'wooden_bowl_01', 0.094), model(L, 'painted_wooden_stool', 0.4),
  ]);
  const PHI = Math.atan2(0.62, 0.75), EL = (23 * Math.PI) / 180;
  scene.environment = sun.env; scene.environmentIntensity = 0.42; scene.background = sun.bg; scene.backgroundIntensity = 0.7;
  aimSky(scene, sun, PHI);
  scene.fog = new THREE.FogExp2(0xe2b98a, 0.007);

  const m = { wood: woodM, plaster: plasterM, stone: tinted(plasterM, 0xf2e8d4, 1.1), dado: tinted(plasterM, 0xb4553a, 0.9), dark: new THREE.MeshStandardMaterial({ color: 0x0b0705, roughness: 1 }), brass: brass(0.3) };
  tileM.color = new THREE.Color(2.5, 2.05, 1.65); brighten(potM, 2.2); r.toneMappingExposure = 1.2;
  scene.add(mesh(slab(40, 9.5, 0.35, 0, 4.75, -9.6), plasterM));
  scene.add(mesh(worldUV(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), 0.3), tileM, { cast: false }));

  // the wada round the chowk
  const back = verandah(m, 5, 3.2); back.position.set(0, 0, -6.2); scene.add(back);
  const door = doorway(m); door.position.set(0, 0, -6.2); scene.add(door);
  for (const [x, ry] of [[-8.2, Math.PI / 2], [8.2, -Math.PI / 2]]) { const w = verandah(m, 3, 3.4); w.position.set(x, 0, -1.2); w.rotation.y = ry; scene.add(w); }

  /* ---- the mandap: platform, four posts, canopy, flowers ---- */
  const PX = 2.5;
  scene.add(mesh(slab(7.2, FLOOR, 7.2, 0, FLOOR / 2, 0, 0.5), woodM));
  const pil = pillarGeo().scale(1.15, 1.55, 1.15), posts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) posts.push(pil.clone().translate(sx * PX, FLOOR, sz * PX));
  scene.add(mesh(merge(posts), woodM));
  const TOPY = FLOOR + 2.52 * 1.55;
  scene.add(mesh(merge([slab(5.6, 0.18, 0.2, 0, TOPY + 0.09, -PX), slab(5.6, 0.18, 0.2, 0, TOPY + 0.09, PX), slab(0.2, 0.18, 5.6, -PX, TOPY + 0.09, 0), slab(0.2, 0.18, 5.6, PX, TOPY + 0.09, 0)]), woodM));
  { // canopy of magenta silk, sagging a little
    const g = new THREE.PlaneGeometry(5.5, 5.5, 24, 24).rotateX(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 2.75, z = p.getZ(i) / 2.75; p.setY(i, -0.22 * (1 - x * x) * (1 - z * z) + Math.sin(x * 9) * 0.015); }
    g.computeVertexNormals();
    const cm = srgb(paithaniCanvas(1024, 1024, { peacocks: false })), c = mesh(g, new THREE.MeshPhysicalMaterial({ map: cm, roughness: 0.55, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xff8ac0), emissive: 0xffffff, emissiveMap: cm, emissiveIntensity: 0.32, side: THREE.DoubleSide }), { cast: false });
    c.position.y = TOPY + 0.02; scene.add(c);
  }
  const fl = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < (MOBILE ? 52 : 84); k++) { const a = k * 0.85, y = FLOOR + 0.3 + (k / (MOBILE ? 52 : 84)) * (TOPY - FLOOR - 0.5); const o = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); fl.push([new THREE.Vector3(sx * PX, y, sz * PX).addScaledVector(o, 0.2), o.clone().add(new THREE.Vector3(0, 0.4, 0))]); }
  for (let e = 0; e < 4; e++) for (let k = 0; k <= 10; k++) {
    const t = -2.5 + (k / 10) * 5, x = e < 2 ? t : (e === 2 ? -PX : PX), z = e < 2 ? (e === 0 ? -PX : PX) : t, len = rnd(2, 6);
    for (let q = 0; q < len; q++) fl.push([new THREE.Vector3(x, TOPY - 0.12 - q * 0.115, z), new THREE.Vector3(rnd(-0.5, 0.5), 1, rnd(-0.5, 0.5))]);
  }
  scene.add(marigolds(fl, 0.065));
  // mango leaf toran along the front beam
  { const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new THREE.Vector3(-PX + t * 2 * PX, TOPY - 0.02 - 0.08 * 4 * t * (1 - t), PX + 0.12)); } scene.add(leafString(pts, 0.25)); }

  /* ---- the ritual objects ---- */
  const riceTex = texOf(riceCanvas(512, false), 2.5), rice = new THREE.MeshStandardMaterial({ map: riceTex, bumpMap: riceTex, bumpScale: 2.2, roughness: 0.7 });
  const accTex = texOf(riceCanvas(512, true), 2.5), akshata = new THREE.MeshStandardMaterial({ map: accTex, bumpMap: accTex, bumpScale: 2.2, roughness: 0.7 });
  const heap = (rad, h, mat) => { const pr = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pr.push(new THREE.Vector2(rad * Math.cos(t * Math.PI / 2) + 0.0005, h * Math.sin(t * Math.PI / 2) ** 0.8)); } return mesh(new THREE.LatheGeometry(pr, 36), mat); };
  const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); return o; };

  // rangoli under the whole set
  { const rg = new THREE.MeshStandardMaterial({ map: srgb(rangoliCanvas(1024)), color: 0x9a9a9a, transparent: true, roughness: 1, bumpMap: Object.assign(texOf(grainCanvas(256), 5), { colorSpace: THREE.NoColorSpace }), bumpScale: 1.2, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const p = mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), rg, { cast: false }); p.position.set(0, FLOOR + 0.004, 0); p.renderOrder = 1; scene.add(p); }

  // the kalash: brass pot on a heap of rice, mango leaves and a coconut
  const kal = new THREE.Group(); kal.position.set(0, FLOOR, -0.3); scene.add(kal);
  kal.add(heap(0.3, 0.07, rice)); { const k = potM.clone(); k.position.y = 0.05; kal.add(k); }
  const kt = 0.05 + 0.29 * 1.5;
  { const lv = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; lv.push(new THREE.Vector3(Math.cos(a) * 0.1, kt - 0.01, Math.sin(a) * 0.1)); }
    const ls = leafString(lv, 0.1); ls.rotation.set(0, 0, 0); kal.add(ls);
    const co = mesh(new THREE.SphereGeometry(0.1, 32, 24), new THREE.MeshStandardMaterial({ map: texOf(huskCanvas(512)), roughness: 0.92, bumpMap: texOf(huskCanvas(512)), bumpScale: 3 })); co.scale.y = 1.12; co.position.y = kt + 0.07; kal.add(co);
    const cloth = mesh(new THREE.TorusGeometry(0.095, 0.012, 8, 28), new THREE.MeshStandardMaterial({ color: 0xb3121b, roughness: 0.8 })); cloth.rotation.x = Math.PI / 2; cloth.position.y = kt + 0.01; kal.add(cloth); }

  // Ganpati as a supari on rice, on a carved plate, with a red flower and durva grass
  { const g = new THREE.Group(); g.position.set(-0.5, FLOOR, 0.9); scene.add(g);
    const pl = plateM.clone(); pl.scale.setScalar(1.3); g.add(pl);
    const h = heap(0.1, 0.055, rice); h.position.y = 0.04; g.add(h);
    const su = mesh(new THREE.SphereGeometry(0.019, 20, 16), new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.55 })); su.scale.set(1, 1.25, 1); su.position.y = 0.105; su.rotation.z = 0.2; g.add(su);
    const dot = mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb3121b, roughness: 0.6 })); dot.position.set(0.0, 0.113, 0.017); g.add(dot);
    for (let i = 0; i < 9; i++) { const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0016, 0.1, 4), new THREE.MeshStandardMaterial({ color: 0x4f8a2c, roughness: 0.6 })); const a = i * 0.7; bl.position.set(Math.cos(a) * 0.05, 0.075, Math.sin(a) * 0.05); bl.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(bl); }
    const jp = marigolds([[new THREE.Vector3(0.115, 0.03, 0.05), new THREE.Vector3(0, 1, 0)], [new THREE.Vector3(-0.1, 0.03, 0.07), new THREE.Vector3(0.2, 1, 0)], [new THREE.Vector3(0.0, 0.03, 0.12), new THREE.Vector3(0, 1, 0)]], 0.035); g.add(jp); }
  // bowl of akshata and a plate of flowers
  { const b = bowlM.clone(); at(b, 0.05, FLOOR, 1.35, 0.4); const ak = heap(0.12, 0.05, akshata); ak.position.set(0.05, FLOOR + 0.05, 1.35); scene.add(ak);
    const pl = plateM.clone(); pl.scale.setScalar(1.4); at(pl, -1.05, FLOOR, 1.25);
    const fs = []; for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), rr = Math.sqrt(Math.random()) * 0.1; fs.push([new THREE.Vector3(-1.05 + Math.cos(a) * rr, FLOOR + 0.05 + Math.random() * 0.03, 1.25 + Math.sin(a) * rr), new THREE.Vector3(rnd(-0.4, 0.4), 1, rnd(-0.4, 0.4))]); }
    scene.add(marigolds(fs, 0.04)); }
  // seats for the couple
  at(stoolM.clone(), -1.35, FLOOR, 0.1, 0.4); at(stoolM.clone(), 1.35, FLOOR, 0.1, -0.4);

  // seven heaps of rice for the Saptapadi, each crowned with a flower that opens as the walk reaches it
  const steps = []; const sf = [];
  for (let i = 0; i < 7; i++) { const x = 0.55, z = 1.0 + i * 0.38; at(heap(0.09, 0.07, rice), x, FLOOR, z); sf.push([new THREE.Vector3(x, FLOOR + 0.07, z), new THREE.Vector3(0, 1, 0)]); }
  const stepFlowers = marigolds(sf, 0.045); scene.add(stepFlowers);
  const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), sp = new THREE.Vector3(), ss = new THREE.Vector3(), base = sf.map(([p]) => p.clone());

  // lamps
  const lamps = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * 1.75, FLOOR, -0.9); g.scale.setScalar(1.25); g.add(mesh(samaiGeo(), brass(0.28)));
    const f = flame(0.2, 0.46); f.position.y = 1.0; const li = new THREE.PointLight(0xffa04a, 14, 8, 2); li.position.y = 1.3; g.add(f, li); scene.add(g); lamps.push({ f, li, ph: sx });
  }

  // light
  const sd = dirOf(PHI, EL);
  const key = new THREE.DirectionalLight(0xffc88a, 3.4); key.position.copy(sd).multiplyScalar(30); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.setScalar(MOBILE ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 70 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04; key.shadow.radius = 3;
  const spot = new THREE.SpotLight(0xffd9a8, 45, 12, 0.7, 0.8, 1.6); spot.position.set(0, TOPY - 0.3, 0.4); spot.target.position.set(0, FLOOR, 0.2);
  scene.add(key, key.target, spot, spot.target, new THREE.HemisphereLight(0xbcc8ee, 0xc99870, 0.35));

  /* ---- akshata and petals: a pooled rain that settles on the floor ---- */
  const NG = MOBILE ? 420 : 900, NP = MOBILE ? 80 : 180, grainGeo = new THREE.CapsuleGeometry(0.0055, 0.016, 2, 6).rotateZ(Math.PI / 2);
  const gm = new THREE.InstancedMesh(grainGeo, new THREE.MeshStandardMaterial({ roughness: 0.55 }), NG), pm = new THREE.InstancedMesh((() => { const q = new THREE.PlaneGeometry(0.03, 0.05, 1, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 30); return q; })(), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), NP);
  const cols = [0xf7f0dd, 0xf1e2b3, 0xf2d27a, 0xe9b45a, 0xe2704a].map((c) => new THREE.Color(c));
  const pc = [0xff8a0f, 0xf5a300, 0xe8650a, 0xffb21a, 0xd6347f].map((c) => new THREE.Color(c));
  const fall = (n) => ({ p: new Float32Array(n * 3), v: new Float32Array(n * 3), e: new Float32Array(n * 3), w: new Float32Array(n * 3), on: new Uint8Array(n), next: 0 });
  const G = fall(NG), Pt = fall(NP);
  const park = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NG; i++) { gm.setMatrixAt(i, park); gm.setColorAt(i, cols[i % 5]); }
  for (let i = 0; i < NP; i++) { pm.setMatrixAt(i, park); pm.setColorAt(i, pc[i % 5]); }
  gm.castShadow = pm.castShadow = true; gm.frustumCulled = pm.frustumCulled = false; scene.add(gm, pm);
  const spawn = (S, n, cx, cz, spread) => {
    for (let k = 0; k < n; k++) {
      const i = S.next++ % (S === G ? NG : NP), a = i * 3;
      S.p[a] = cx + rnd(-spread, spread); S.p[a + 1] = 3.4 + rnd(-0.6, 1.2); S.p[a + 2] = cz + rnd(-spread, spread);
      S.v[a] = rnd(-0.5, 0.5); S.v[a + 1] = rnd(-2.2, 0); S.v[a + 2] = rnd(-0.5, 0.5);
      S.e[a] = rnd(0, TAU); S.e[a + 1] = rnd(0, TAU); S.e[a + 2] = rnd(0, TAU); S.w[a] = rnd(-9, 9); S.w[a + 1] = rnd(-9, 9); S.w[a + 2] = rnd(-9, 9);
      S.on[i] = 1;
    }
  };
  const dummy = new THREE.Object3D();
  const stepFall = (S, im, n, dt, petal) => {
    let any = false;
    for (let i = 0; i < n; i++) {
      if (!S.on[i]) continue; any = true; const a = i * 3;
      S.v[a + 1] -= (petal ? 1.6 : 9.8) * dt; const drag = petal ? 0.96 : 0.995;
      S.v[a] *= drag; S.v[a + 2] *= drag; if (petal) S.v[a + 1] = Math.max(S.v[a + 1], -0.9);
      S.p[a] += S.v[a] * dt; S.p[a + 1] += S.v[a + 1] * dt; S.p[a + 2] += S.v[a + 2] * dt;
      if (petal) { S.v[a] += Math.sin(S.p[a + 1] * 6 + i) * 0.04; S.e[a] += S.w[a] * dt * 0.4; S.e[a + 1] += S.w[a + 1] * dt * 0.4; }
      else { S.e[a] += S.w[a] * dt; S.e[a + 1] += S.w[a + 1] * dt; S.e[a + 2] += S.w[a + 2] * dt; }
      const floor = FLOOR + (petal ? 0.003 : 0.006);
      if (S.p[a + 1] <= floor) {
        S.p[a + 1] = floor;
        if (petal || Math.abs(S.v[a + 1]) < 0.7) { S.on[i] = 0; S.e[a] = petal ? -Math.PI / 2 + rnd(-0.2, 0.2) : 0; S.e[a + 2] = rnd(0, TAU); }
        else { S.v[a + 1] *= -0.28; S.v[a] *= 0.55; S.v[a + 2] *= 0.55; S.w[a] *= 0.5; S.w[a + 1] *= 0.5; S.w[a + 2] *= 0.5; }
      }
      dummy.position.set(S.p[a], S.p[a + 1], S.p[a + 2]); dummy.rotation.set(S.e[a], S.e[a + 1], S.e[a + 2]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    }
    if (any) im.instanceMatrix.needsUpdate = true;
  };

  const post = composer(r, scene, cam, { ao: false, bloom: [0.22, 0.6, 0.9], grade: { tint: new THREE.Color(1.06, 1.0, 0.92), lift: new THREE.Color(0.01, 0, 0.012), vig: 0.9, ca: 0.001 } });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR), hit = new THREE.Vector3();
  const shower = (e) => {
    let cx = 0, cz = 0.4;
    if (e) { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam); if (ray.ray.intersectPlane(plane, hit) && Math.abs(hit.x) < 3 && Math.abs(hit.z) < 3.2) { cx = hit.x; cz = hit.z; } }
    spawn(G, MOBILE ? 150 : 260, cx, cz, 0.7); spawn(Pt, MOBILE ? 24 : 50, cx, cz, 0.8); onShower?.();
  };
  canvas.addEventListener('click', shower);

  let prog = 0, active = true, raf = 0, t0 = performance.now(), prev = t0, pointer = { x: 0, y: 0 };
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.033, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, portrait = aspect < 0.8;
    cam.fov = portrait ? 58 : 40; cam.updateProjectionMatrix();
    const s = prog * 3, i = clamp(Math.floor(s), 0, 2), f = smooth(clamp(s - i)), S0 = STAGES[i], S1 = STAGES[i + 1];
    camPos.set(...S0.pos).lerp(A.set(...S1.pos), f); camLook.set(...S0.look).lerp(B.set(...S1.look), f);
    if (portrait) camPos.sub(camLook).multiplyScalar(1.25).add(camLook);
    cam.position.set(camPos.x + pointer.x * 0.35, camPos.y - pointer.y * 0.12 + Math.sin(t * 0.4) * 0.015, camPos.z); cam.lookAt(camLook);
    post.grade.uniforms.t.value = t;
    for (const l of lamps) { l.f.material.uniforms.t.value = t + l.ph; l.f.quaternion.copy(cam.quaternion); l.li.intensity = 14 * (1 + Math.sin(t * 9 + l.ph) * 0.07 + Math.sin(t * 23 + l.ph * 2) * 0.04); }
    stepFall(G, gm, NG, dt, false); stepFall(Pt, pm, NP, dt, true);
    // step flowers open one by one during the Saptapadi stage (progress 1/3 .. 2/3)
    const w = clamp((prog - 0.33) / 0.3) * 7;
    for (let k = 0; k < 7; k++) { const o = smooth(clamp(w - k)); sm.compose(sp.copy(base[k]).setY(base[k].y + 0.002), sq.identity(), ss.setScalar(Math.max(0.001, o))); stepFlowers.setMatrixAt(k, sm); }
    stepFlowers.instanceMatrix.needsUpdate = true;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);

  return {
    setProgress(v) { prog = v; },
    setActive(v) { active = v; },
    shower,
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}
