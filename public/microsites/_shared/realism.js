// Shared realism kit for the invite sites: Poly Haven PBR + HDRI loading, AgX renderer,
// post chain (GTAO, light shafts, bloom, bokeh, film grade). Used by noor/ and mandap/.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const MOBILE = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
export const DPR = Math.min(devicePixelRatio, MOBILE ? 1.5 : 2);
export const TAU = Math.PI * 2;

/* ---------------- loading ---------------- */

export function loaders(onProgress) {
  const m = new THREE.LoadingManager();
  if (onProgress) m.onProgress = (_, done, total) => onProgress(done / total);
  return { tex: new THREE.TextureLoader(m), hdr: new RGBELoader(m), gltf: new GLTFLoader(m) };
}
/** A Poly Haven PBR set: diffuse, OpenGL normal, and ARM (AO / roughness / metal). */
export async function pbr(L, base, name, repeat = 1, extra = {}) {
  const [map, normalMap, arm] = await Promise.all(['diff', 'nor', 'arm'].map((k) => L.tex.loadAsync(`${base}tex/${name}_${k}.jpg`)));
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normalMap, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; }
  return new THREE.MeshStandardMaterial({ map, normalMap, aoMap: arm, roughnessMap: arm, metalnessMap: arm, metalness: 1, ...extra });
}
export async function envFrom(r, L, base, file) {
  const hdr = await L.hdr.loadAsync(`${base}hdri/${file}`);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromEquirectangular(hdr).texture;
  hdr.dispose(); pm.dispose();
  return env;
}

export function renderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  r.setPixelRatio(DPR);
  r.toneMapping = THREE.AgXToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

/* ---------------- post: grade, grain, vignette (display space, last pass) ---------------- */

export const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
export const GradeShader = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.9 }, grain: { value: 0.04 }, ca: { value: 0.0018 }, lift: { value: new THREE.Color(0, 0, 0) } },
  vertexShader: VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float t, vig, grain, ca; uniform vec3 tint, lift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d, d);
      vec3 c = vec3(texture2D(tDiffuse, vUv - d * ca * r2 * 8.).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * ca * r2 * 8.).b);
      c = c * tint + lift * (1. - c);                        // split-tone
      c = mix(c, c * c * (3. - 2. * c), .22);                // gentle S-curve
      c *= mix(1., smoothstep(.85, .2, r2 * 1.6), vig);      // lens vignette
      c += (h(vUv * 1000. + t) - .5) * grain;                // film grain
      gl_FragColor = vec4(c, 1.);
    }`,
};

/* Light shafts: radial blur of an occlusion buffer from the light's screen position (GPU Gems 3, ch. 13). */
export const ShaftShader = {
  uniforms: { tDiffuse: { value: null }, tOcc: { value: null }, light: { value: new THREE.Vector2(0.5, 0.5) }, strength: { value: 0.6 }, decay: { value: 0.955 }, density: { value: 0.8 } },
  vertexShader: VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse, tOcc; uniform vec2 light; uniform float strength, decay, density; varying vec2 vUv;
    void main(){
      const int N = 72;
      vec2 uv = vUv, st = (vUv - light) * density / float(N);
      float w = 1.; vec3 acc = vec3(0.);
      for (int i = 0; i < N; i++){ uv -= st; acc += texture2D(tOcc, uv).rgb * w; w *= decay; }
      gl_FragColor = texture2D(tDiffuse, vUv) + vec4(acc / float(N) * strength, 0.);
    }`,
};

export function composer(r, scene, cam, { ao = !MOBILE, bloom = [0.55, 0.6, 0.82], dof = null, shafts = false, grade = {} } = {}) {
  const c = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: MOBILE ? 0 : 4 }));
  c.addPass(new RenderPass(scene, cam));
  const out = { c, gtao: null, shaft: null, bok: null };
  if (ao) { out.gtao = new GTAOPass(scene, cam, 1, 1); out.gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1.2, scale: 1.1 }); out.gtao.blendIntensity = 0.9; c.addPass(out.gtao); }
  if (shafts) { out.shaft = new ShaderPass(ShaftShader); c.addPass(out.shaft); }
  out.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), ...bloom); c.addPass(out.bloom);
  if (dof && !MOBILE) { out.bok = new BokehPass(scene, cam, dof); c.addPass(out.bok); }
  c.addPass(new OutputPass());
  out.grade = new ShaderPass(GradeShader); Object.entries(grade).forEach(([k, v]) => (out.grade.uniforms[k].value = v)); c.addPass(out.grade);
  return out;
}

export function fitAll(r, cam, canvas, post, extra) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * DPR) || canvas.height !== Math.round(h * DPR)) {
    r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    post.c.setPixelRatio(DPR); post.c.setSize(w, h); extra?.(w, h);
  }
  return w / h;
}

export function disposeAll(scene, r, post) {
  scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose(); }); });
  scene.environment?.dispose(); if (scene.background?.isTexture) scene.background.dispose();
  post.c.passes.forEach((p) => p.dispose?.()); post.c.dispose?.();
  r.dispose(); r.forceContextLoss();
}

