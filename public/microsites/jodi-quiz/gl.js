// jodi: a photoreal three.js cafe table at golden hour. Assets are CC0 Poly Haven, see CREDITS.md.
// hero(): two coffee cups with steam, a vintage camera and scattered polaroids. One tap on the camera flashes and ejects a polaroid
// that develops into the couple's names and date.
import * as THREE from 'three';
import { MOBILE, TAU, loaders, pbr as pbrAt, renderer, composer, fitAll, disposeAll } from '../_shared/realism.js';
import { polaroid } from './photo.js';

const A = new URL('./assets/', import.meta.url).href;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const CW = 0.088, CH = 0.107, CT = 0.0012; // a real instant-film card, in metres

/** One polaroid: a thin card textured with `canvas`, plus a milky cover that fades away while it "develops". */
function card(canvas) {
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const side = new THREE.MeshStandardMaterial({ color: 0xf0e9da, roughness: 0.85 });
  const top = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(CW, CT, CH), [side, side, top, side, side, side]);
  m.castShadow = m.receiveShadow = true; g.add(m);
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.079, 0.079), new THREE.MeshStandardMaterial({ color: 0x5d6252, roughness: 0.6, transparent: true, opacity: 0, depthWrite: false }));
  cover.rotation.x = -Math.PI / 2; cover.position.set(0, CT / 2 + 0.00006, -0.008); g.add(cover);
  return { g, cover, tex };
}
/** Swap the picture on a card made by card(). */
const repaint = (c, canvas) => { c.tex.image = canvas; c.tex.needsUpdate = true; };

const softDisc = (stops) => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

/** coffee surface: dark roast, a crema rim and a milk swirl */
function coffeeTex(seed) {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#2b130a'); g.addColorStop(0.6, '#4a2410'); g.addColorStop(0.9, '#8a5a30'); g.addColorStop(1, '#c79a63');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(245,225,190,.85)'; x.lineCap = 'round';
  if (seed) { // a rosetta
    for (let i = 0; i < 6; i++) { x.lineWidth = 22 - i * 2.5; x.beginPath(); x.ellipse(128, 100 + i * 13, 56 - i * 8, 18 - i, 0, 0, TAU); x.stroke(); }
    x.lineWidth = 6; x.beginPath(); x.moveTo(128, 70); x.lineTo(128, 200); x.stroke();
  } else { x.lineWidth = 14; x.beginPath(); for (let a = 0; a < 11; a += 0.1) x.lineTo(128 + Math.cos(a) * a * 8, 128 + Math.sin(a) * a * 8); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function hero(canvas, { onProgress, onFlash, names, caption = '', captions = [] } = {}) {
  const r = renderer(canvas); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const L = loaders(onProgress);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.05, 30);
  const [hdr, wood, tea, camGltf] = await Promise.all([
    L.hdr.loadAsync(`${A}hdri/venice_sunset_1k.hdr`),
    pbrAt(L, A, 'brown_planks_03', 5.5, { roughness: 1 }),
    L.gltf.loadAsync(`${A}models/tea_set_01/tea_set_01_1k.gltf`),
    L.gltf.loadAsync(`${A}models/Camera_01/Camera_01_1k.gltf`),
  ]);
  try { await document.fonts.load('38px Caveat'); } catch {}
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(hdr).texture; pm.dispose();
  hdr.mapping = THREE.EquirectangularReflectionMapping; scene.background = hdr; scene.backgroundBlurriness = 0.35; scene.backgroundIntensity = 0.9; scene.environmentIntensity = 0.55;
  scene.backgroundRotation.y = scene.environmentRotation.y = 0.9;

  // the cafe table: warm worn planks
  wood.color = new THREE.Color(0xffdfba);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), wood); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  const P = canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.8; // portrait phone: a tighter arrangement
  // two cups on saucers, with coffee
  const part = (n) => tea.scene.getObjectByName('tea_set_01_' + n);
  const cups = [];
  for (const [i, cupN, sauN, x, z, ry] of [[0, 'cup_small_01', 'saucer_circular_03', P ? -0.14 : -0.2, P ? -0.14 : -0.11, 0.5], [1, 'cup_small_02', 'saucer_circular_04', P ? 0.11 : 0.1, -0.26, 3.5]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const cup = part(cupN).clone(), sau = part(sauN).clone(); [cup, sau].forEach((o) => { o.position.set(0, 0, 0); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); });
    cup.position.y = 0.0075; g.add(sau, cup); // the cup stands in the saucer well
    const cf = new THREE.Mesh(new THREE.CircleGeometry(0.046, 48), new THREE.MeshPhysicalMaterial({ map: coffeeTex(i), roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.2, envMapIntensity: 0.4 }));
    cf.rotation.x = -Math.PI / 2; cf.position.y = 0.0075 + 0.054; g.add(cf);
    g.scale.setScalar(1.25); scene.add(g); cups.push(g);
  }

  // steam
  const steamTex = (() => { // a thin S-shaped curl, blurred; drawn once
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(2.5px)'; x.lineCap = 'round';
    for (const [w, a] of [[7, 0.18], [3, 0.5]]) { x.strokeStyle = `rgba(255,246,232,${a})`; x.lineWidth = w; x.beginPath(); for (let y = 250; y >= 6; y -= 4) { const k = 1 - y / 256, px = 32 + Math.sin(k * 7) * (4 + k * 14); y === 250 ? x.moveTo(px, y) : x.lineTo(px, y); } x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const puffs = [];
  cups.forEach((g) => { for (let i = 0; i < (MOBILE ? 3 : 5); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { g, life: i * 0.9, max: rnd(3.2, 4.2), ph: rnd(0, TAU), dx: rnd(-0.03, 0.03) }; scene.add(s); puffs.push(s);
  } });

  // the camera: lens faces the viewer, slightly turned
  const cm = camGltf.scene; cm.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const camG = new THREE.Group(); camG.add(cm); camG.scale.setScalar(1.7); camG.position.set(P ? 0.1 : 0.27, 0, P ? 0.03 : 0.0); camG.rotation.y = -0.45; scene.add(camG);
  cm.position.set(0.0, 0, 0); // origin sits at the body base; strap hangs behind

  // scattered polaroids (decor), captioned with the quiz memories
  const capOf = (list, i) => (list.length ? list[i % list.length] : '');
  const decor = [[-0.42, 0.08, 0.5, 1], [-0.34, 0.28, -0.35, 2], [0.62, 0.2, 0.9, 3], [0.26, -0.2, -0.7, 4], [-0.52, -0.2, -0.1, 5], [0.0, -0.45, 0.35, 0]].map(([x, z, ry, i]) => {
    if (P) x *= 0.5;
    const c = card(polaroid(i, capOf(captions, i), { people: i % 2 === 0 })); c.g.position.set(x, CT / 2 + 0.0004 * i, z); c.g.rotation.y = ry; c.g.scale.setScalar(1.35); scene.add(c.g);
    c.i = i; return c;
  });

  // the polaroid that ejects from the camera and develops into the names
  const hero = card(polaroid(0, caption, { img: names?.(), people: false })); hero.g.visible = false; hero.g.rotation.order = 'YXZ'; scene.add(hero.g);
  hero.g.userData.restY = 0.0;

  // light: low warm sun from behind, soft fill, a flash at the lens
  const sun = new THREE.DirectionalLight(0xffa95c, 5.2); sun.position.set(-1.4, 0.75, -1.3); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048); sun.shadow.camera.left = sun.shadow.camera.bottom = -0.9; sun.shadow.camera.right = sun.shadow.camera.top = 0.9; sun.shadow.camera.far = 6;
  sun.shadow.bias = -0.0004; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xffd9b0, 0.7); fill.position.set(1.2, 1.2, 1.6); scene.add(fill);
  const flashL = new THREE.PointLight(0xffffff, 0, 3, 2); scene.add(flashL);

  // far bokeh: warm city lights behind the cafe
  const bp = []; for (let i = 0; i < 60; i++) bp.push(rnd(-2.6, 2.6), rnd(0.05, 0.9), rnd(-3.4, -1.6));
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const bokeh = new THREE.Points(bg, new THREE.PointsMaterial({ map: softDisc([[0, 'rgba(255,200,120,.7)'], [0.8, 'rgba(255,170,80,.5)'], [1, 'rgba(255,170,80,0)']]), size: 0.17, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scene.add(bokeh);

  const post = composer(r, scene, cam, { ao: false, bloom: [0.35, 0.7, 0.85], dof: { focus: 0.86, aperture: 0.012, maxblur: 0.011 }, grade: { tint: new THREE.Color(1.07, 1.0, 0.9), lift: new THREE.Color(0.012, 0.004, 0), vig: 0.8, ca: 0.001, grain: 0.035 } });

  // tap on the camera (after the gate) flashes again
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const onCam = (e) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.intersectObject(camG, true).length > 0; };
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10 && opened && onCam(e)) flash(); down = null; });
  const pointer = { x: 0, y: 0 };
  const move = (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', move);

  let active = true, raf = 0, prev = performance.now(), t0 = prev, opened = false, ot = -1, flashK = 0, bloomBase = post.bloom.strength;
  function flash() { flashK = 1; onFlash?.(); }
  const slot = V(0, 0.022, 0.04), fwd = V(0, 0, 1), restPos = V(P ? -0.07 : 0.0, 0.0, P ? 0.27 : 0.22);
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qa = new THREE.Quaternion(), tmp = new THREE.Vector3(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { prev = now; return; }
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; const t = (now - t0) / 1000;
    const aspect = fitAll(r, cam, canvas, post), portrait = aspect < 0.8;
    cam.fov = portrait ? 50 : 32; cam.updateProjectionMatrix();
    const dolly = ot < 0 ? 0 : smooth(clamp(ot / 5));
    const dist = (portrait ? 1.08 : 1.02) - dolly * 0.06 - Math.min(1, t / 3) * 0.03;
    const ang = 0.12 + pointer.x * 0.3;
    cam.position.set(Math.sin(ang) * dist, 0.52 - pointer.y * 0.1 + (portrait ? 0.3 : 0), Math.cos(ang) * dist);
    cam.lookAt(0.02, 0.03, portrait ? -0.02 : -0.1);

    // steam
    for (const s of puffs) {
      const u = s.userData; u.life += dt; if (u.life > u.max) { u.life = 0; u.max = rnd(2.8, 3.8); u.ph = rnd(0, TAU); u.dx = rnd(-0.01, 0.01); }
      const k = u.life / u.max; s.position.copy(u.g.position); s.position.y = 0.1 + k * 0.1; s.position.x += u.dx + Math.sin(u.ph + t * 0.7 + k * 3) * 0.012 * k; s.position.z += Math.cos(u.ph + t * 0.6 + k * 2) * 0.006 * k;
      s.scale.set(0.04, 0.16, 1); s.material.rotation = Math.sin(u.ph + t * 0.5) * 0.12; s.material.opacity = Math.sin(Math.PI * k) ** 1.5 * 0.3;
    }

    // the polaroid: slide out of the camera, tip toward the viewer, then develop
    if (ot >= 0) {
      ot += dt; hero.g.visible = true;
      camG.updateMatrixWorld(); p0.copy(slot).applyMatrix4(camG.matrixWorld); const f = tmp.copy(fwd).transformDirection(camG.matrixWorld).setY(0).normalize();
      const head = Math.atan2(f.x, f.z);
      const a = smooth(clamp((ot - 0.2) / 0.9)), b = smooth(clamp((ot - 1.3) / 1.3));
      p1.copy(p0).addScaledVector(f, 0.01 + 0.13 * a);
      q0.setFromEuler(new THREE.Euler(0, head, 0, 'YXZ'));
      const lean = 0.75; q1.setFromEuler(new THREE.Euler(lean, 0.1, 0, 'YXZ'));
      qa.slerpQuaternions(q0, q1, b); hero.g.quaternion.copy(qa);
      hero.g.position.lerpVectors(p1, tmp.set(restPos.x, Math.sin(lean) * CH * 1.5 / 2 + CT, restPos.z), b); hero.g.position.y += Math.sin(Math.PI * b) * 0.05;
      hero.g.scale.setScalar(1 + 0.5 * b);
      hero.cover.material.opacity = ot < 1.4 ? 1 : 1 - smooth(clamp((ot - 1.4) / 4.2));
    }

    // flash
    flashK *= Math.pow(0.02, dt); flashL.position.copy(camG.position).add(V(0.0, 0.12, 0.2)); flashL.intensity = flashK * 6;
    post.bloom.strength = bloomBase + flashK * 1.2; r.toneMappingExposure = 1.2 + flashK * 0.5;
    bokeh.material.opacity = 0.5 + Math.sin(t * 0.7) * 0.06;
    post.grade.uniforms.t.value = t;
    post.c.render();
  }
  raf = requestAnimationFrame(frame);
  return {
    open() { opened = true; ot = 0; flash(); },
    flash,
    /** The couple's words changed: redraw the names polaroid and the captions on the table. */
    retext({ names: img, caption: cap = '', captions: caps = [] }) {
      repaint(hero, polaroid(0, cap, { img, people: false }));
      decor.forEach((c) => repaint(c, polaroid(c.i, capOf(caps, c.i), { people: c.i % 2 === 0 })));
    },
    setActive(v) { active = v; },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', move); disposeAll(scene, r, post); },
  };
}
