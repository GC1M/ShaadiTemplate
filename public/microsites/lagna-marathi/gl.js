// lagna: photoreal three.js scenes for a Marathi wedding invitation, built from CC0 Poly Haven scans (see CREDITS.md).
export { hero } from './hero.js';
export { mandap } from './mandap.js';
export { mundavalya } from './pearls.js';
export { paithaniURL, paithaniCanvas } from './art.js';

// files for the second and third scenes, fetched quietly while the guest is still on the gate
const A = new URL('./assets/', import.meta.url).href;
export const WARM = [
  'hdri/qwantani_late_afternoon_puresky_1k.hdr',
  ...['velour_velvet'].flatMap((t) => ['diff', 'nor', 'arm'].map((k) => `tex/${t}_${k}.jpg`)),
  ...['wooden_bowl_01', 'carved_wooden_plate', 'painted_wooden_stool'].flatMap((m) => [`models/${m}/${m}.gltf`, `models/${m}/${m}.bin`, ...['diff', 'nor_gl', 'arm'].map((k) => `models/${m}/textures/${m}_${k}_1k.jpg`)]),
].map((p) => A + p);
