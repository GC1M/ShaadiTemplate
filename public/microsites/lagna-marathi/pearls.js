// mundavalya(): two strings of pearls hang from a brass rod, each from its own hook. One tap ties them together
// at the centre (the way mundavalya are tied across the brow), with a gold tassel and a marigold at the knot.
import * as THREE from 'three';
import { MOBILE, TAU, loaders, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';
import { pbr, clamp, smooth, rnd, sunEnv, aimSky, dirOf, mesh, brass, marigolds } from './kit.js';

const N = 32, SEG = 0.098, ROD_Y = 2.85;

class Strand {
  constructor(a, b) {
    this.a = a; this.b = b; this.P = new Float32Array(N * 3); this.Q = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const t = i / (N - 1); this.P.set([a.x + (b.x - a.x) * t, a.y - Math.sin(Math.PI * t) * 0.5, 0], i * 3); this.Q.set(this.P.subarray(i * 3, i * 3 + 3), i * 3); }
  }
  step(dt, t, kick) {
    const { P, Q, a, b } = this, g = -9.8 * dt * dt;
    for (let i = 1; i < N - 1; i++) {
      const k = i * 3;
      const vx = (P[k] - Q[k]) * 0.985, vy = (P[k + 1] - Q[k + 1]) * 0.985, vz = (P[k + 2] - Q[k + 2]) * 0.985;
      Q[k] = P[k]; Q[k + 1] = P[k + 1]; Q[k + 2] = P[k + 2];
      P[k] += vx; P[k + 1] += vy + g; P[k + 2] += vz + Math.sin(t * 0.8 + i * 0.3) * 0.00005 + kick * Math.sin(i * 0.5) * 0.0009;
    }
    for (let it = 0; it < 30; it++) {
      P.set([a.x, a.y, a.z], 0); P.set([b.x, b.y, b.z], (N - 1) * 3);
      for (let i = 0; i < N - 1; i++) {
        const ia = i * 3, ib = ia + 3, x = P[ib] - P[ia], y = P[ib + 1] - P[ia + 1], z = P[ib + 2] - P[ia + 2], d = Math.hypot(x, y, z) || 1e-6, f = (d - SEG) / d * 0.5;
        const wa = i === 0 ? 0 : 1, wb = i === N - 2 ? 0 : 1, s = wa + wb || 1;
        P[ia] += x * f * 2 * wa / s; P[ia + 1] += y * f * 2 * wa / s; P[ia + 2] += z * f * 2 * wa / s;
        P[ib] -= x * f * 2 * wb / s; P[ib + 1] -= y * f * 2 * wb / s; P[ib + 2] -= z * f * 2 * wb / s;
      }
    }
  }
}

export async function mundavalya(canvas, { onProgress, onTied } = {}) {
  const r = renderer(canvas);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const [sun, woodM, velvet] = await Promise.all([sunEnv(r, L, 'qwantani_late_afternoon_puresky_1k.hdr'), pbr(L, 'dark_wood', 2, { roughness: 1 }), pbr(L, 'velour_velvet', 6, { roughness: 1 })]);
  scene.environment = sun.env; scene.environmentIntensity = 0.7; aimSky(scene, sun, 0.6);
  scene.background = new THREE.Color(0x120a08); scene.fog = new THREE.Fog(0x120a08, 9, 18);
  velvet.color = new THREE.Color(0.4, 0.04, 0.1);

  r.toneMappingExposure = 0.9;
  const rig = new THREE.Group(); scene.add(rig);
  // a carved wooden wall and a velvet-covered floor
  const dg = new THREE.PlaneGeometry(18, 8, 160, 2), dp = dg.attributes.position;
  for (let i = 0; i < dp.count; i++) { const x = dp.getX(i); dp.setZ(i, Math.sin(x * 2.2) * 0.2 + Math.sin(x * 5.3 + 1) * 0.06); } dg.computeVertexNormals();
  const drape = mesh(dg, velvet, { cast: false }); drape.position.set(0, 3, -1.8); drape.material = velvet.clone(); drape.material.color = new THREE.Color(0.5, 0.045, 0.12); scene.add(drape);
  const floor = mesh(new THREE.PlaneGeometry(16, 10).rotateX(-Math.PI / 2), velvet, { cast: false }); floor.position.set(0, 0, 3); scene.add(floor);
  // brass rod, finials and hooks
  const bm = brass(0.25);
  const rod = mesh(new THREE.CylinderGeometry(0.035, 0.035, 5.6, 24).rotateZ(Math.PI / 2), bm); rod.position.set(0, ROD_Y + 0.05, 0); rig.add(rod);
  for (const sx of [-1, 1]) { const f = mesh(new THREE.SphereGeometry(0.095, 24, 18), bm); f.position.set(sx * 2.8, ROD_Y + 0.05, 0); rig.add(f); const cap = mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.3, 14), bm); cap.position.set(sx * 2.8, ROD_Y - 0.06, -0.3); cap.rotation.x = Math.PI / 2; rig.add(cap); }
  const hooks = []; for (const x of [-2.4, -0.7, 0.7, 2.4]) { const h = mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), bm); h.position.set(x, ROD_Y, 0); hooks.push(h); rig.add(h); }

  // two strands
  const A = { a: new THREE.Vector3(-2.4, ROD_Y - 0.03, 0), b: new THREE.Vector3(-0.7, ROD_Y - 0.03, 0) }, B = { a: new THREE.Vector3(2.4, ROD_Y - 0.03, 0), b: new THREE.Vector3(0.7, ROD_Y - 0.03, 0) };
  const sa = new Strand(A.a, A.b), sb = new Strand(B.a, B.b);
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xf6efe4, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 1, sheenColor: new THREE.Color(0xffc9dc), sheenRoughness: 0.3, iridescence: 0.4, iridescenceIOR: 1.3 });
  const pg = new THREE.SphereGeometry(0.054, 28, 20), gg = new THREE.SphereGeometry(0.03, 16, 12).scale(1, 0.7, 1);
  const pa = new THREE.InstancedMesh(pg, pearl, N), pb = new THREE.InstancedMesh(pg, pearl, N);
  const gold = new THREE.InstancedMesh(gg, bm, 2 * Math.ceil(N / 5)); let gi = 0;
  [pa, pb, gold].forEach((o) => { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; rig.add(o); });
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const draw = (S, im) => {
    for (let i = 0; i < N; i++) {
      pos.set(S.P[i * 3], S.P[i * 3 + 1], S.P[i * 3 + 2]); const isGold = i % 5 === 2;
      sc.setScalar(isGold ? 0.001 : 1); mtx.compose(pos, q.identity(), sc); im.setMatrixAt(i, mtx);
      if (isGold) { mtx.compose(pos, q, sc.setScalar(1)); gold.setMatrixAt(gi++, mtx); }
    }
    im.instanceMatrix.needsUpdate = true;
  };

  // tassels hang from the inner hooks
  const tassels = [A.b, B.b].map((p) => {
    const g = new THREE.Group(), th = new THREE.MeshStandardMaterial({ color: 0xd9a63f, metalness: 0.8, roughness: 0.4 });
    const head = mesh(new THREE.SphereGeometry(0.05, 20, 14), bm); head.position.y = -0.1; g.add(head);
    const neck = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.06, 14), bm); neck.position.y = -0.17; g.add(neck);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, l = rnd(0.3, 0.38), s = mesh(new THREE.CylinderGeometry(0.003, 0.003, l, 4), th); s.position.set(Math.cos(a) * 0.035, -0.2 - l / 2, Math.sin(a) * 0.035); s.rotation.set(Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06); g.add(s); }
    rig.add(g); return g;
  });
  // the marigold at the knot, hidden until the strands are tied
  const bloom = marigolds([[new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1)]], 0.2); bloom.position.set(0, ROD_Y - 0.12, 0.08); bloom.scale.setScalar(0.001); rig.add(bloom);
  const knot = mesh(new THREE.TorusGeometry(0.06, 0.014, 10, 24), bm); knot.position.set(0, ROD_Y - 0.03, 0.02); knot.scale.setScalar(0.001); rig.add(knot);

  const key = new THREE.SpotLight(0xffd2a0, 120, 22, 0.55, 0.7, 1.6); key.position.set(3.4, 5.4, 4.2); key.target.position.set(0, 2.2, 0); key.castShadow = true;
  key.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
  const rim = new THREE.PointLight(0xff9a5a, 22, 12, 2); rim.position.set(-3.2, 3.4, 2.5);
  scene.add(key, key.target, rim, new THREE.HemisphereLight(0xb8c4ee, 0x6a2a20, 0.35));

  const post = composer(r, scene, cam, { ao: false, bloom: [0.3, 0.6, 0.88], dof: { focus: 5.6, aperture: 0.0004, maxblur: 0.012 }, grade: { tint: new THREE.Color(1.05, 1.0, 0.93), lift: new THREE.Color(0.01, 0, 0.012), vig: 0.95, ca: 0.0015 } });

  let tied = 0, tying = false, kick = 0, active = true, raf = 0, t0 = performance.now(), prev = t0, pointer = { x: 0, y: 0 };
  const tie = () => { if (!tying) { tying = true; onTied?.(true); } else { kick = 1; } };
  canvas.addEventListener('click', tie);
  const onMove = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', onMove);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.033, (now - prev) / 1000); prev = now;
    const aspect = fitAll(r, cam, canvas, post), t = (now - t0) / 1000, portrait = aspect < 0.85;
    cam.fov = portrait ? 46 : 36; cam.updateProjectionMatrix();
    const s = portrait ? Math.min(1, aspect * 0.8) : 1; rig.scale.setScalar(s);
    if (tying) tied = Math.min(1, tied + dt / 1.6);
    const e = smooth(tied);
    A.b.x = -0.7 + 0.64 * e; B.b.x = 0.7 - 0.64 * e;
    kick *= 0.9;
    for (let k = 0; k < 2; k++) { sa.step(dt / 2, t, kick); sb.step(dt / 2, t, kick); }
    gi = 0; draw(sa, pa); draw(sb, pb); gold.instanceMatrix.needsUpdate = true; gold.count = gi;
    tassels[0].position.set(A.b.x, ROD_Y - 0.03, 0); tassels[1].position.set(B.b.x, ROD_Y - 0.03, 0);
    for (const [i, g] of tassels.entries()) g.rotation.z = Math.sin(t * 1.1 + i) * 0.04 + (tying ? (i ? -1 : 1) * (1 - e) * 0.2 : 0);
    const bl = smooth(clamp((tied - 0.7) / 0.3)); bloom.scale.setScalar(Math.max(0.001, bl)); knot.scale.setScalar(Math.max(0.001, bl));
    cam.position.set(pointer.x * 0.5, 2.1 * s - pointer.y * 0.15 + 0.1, 5.6); cam.lookAt(0, 2.4 * s + 0.2, 0);
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);

  return {
    tie,
    get tied() { return tying; },
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); disposeAll(scene, r, post); },
  };
}
