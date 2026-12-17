// Chibi pets (15 archetypes) and the 7 guardian sea monsters. All procedural, toon + ink outline.
import * as THREE from 'three';
import type { Archetype, PetDef } from '../data/pets';
import type { GuardianKind } from '../data/biomes';
import { G, inked, merge, vcolMat, xf, type Part } from '../world/toon';

type V3 = [number, number, number];
const P = (g: THREE.BufferGeometry, c: number, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1): Part => ({ g: xf(g, p, r, s), c });
const INK = 0x1a1a2a;

/** Big shiny cartoon eyes at local (±x, y, z) facing -z. */
function eyes(x: number, y: number, z: number, r: number, white = 0xffffff): Part[] {
  const out: Part[] = [];
  for (const sx of [-1, 1]) {
    out.push(P(G.sph(r, 8, 6), white, [sx * x, y, z]));
    out.push(P(G.sph(r * 0.62, 8, 6), INK, [sx * x, y, z - r * 0.5]));
    out.push(P(G.sph(r * 0.22, 5, 4), 0xffffff, [sx * x + r * 0.2, y + r * 0.25, z - r * 0.95]));
  }
  return out;
}
const blush = (x: number, y: number, z: number, r: number): Part[] => [-1, 1].map((sx) => P(G.sph(r, 6, 4), 0xff9ab0, [sx * x, y, z], [0, 0, 0], [1, 0.6, 0.5]));

function petParts(a: Archetype, c1: number, c2: number, c3: number): Part[] {
  switch (a) {
    case 'crab': return [
      P(G.sph(0.55, 10, 7), c1, [0, 0.5, 0], [0, 0, 0], [1.25, 0.75, 1]),
      P(G.sph(0.5, 8, 6), c2, [0, 0.38, -0.05], [0, 0, 0], [1.1, 0.5, 0.9]),
      ...[-1, 1].flatMap((sx) => [
        P(G.cyl(0.05, 0.05, 0.35, 4), c1, [sx * 0.22, 0.9, -0.25]),
        P(G.sph(0.32, 8, 6), c1, [sx * 0.85, 0.55, -0.35], [0, 0, 0], [1, 0.8, 0.8]),
        P(G.cone(0.14, 0.35, 5), c2, [sx * 1.0, 0.75, -0.55], [-0.8, 0, sx * 0.3]),
        ...[0, 1, 2].map((i) => P(G.cyl(0.05, 0.04, 0.5, 4), c3, [sx * 0.6, 0.25, -0.1 + i * 0.22], [0, 0, sx * 1.1])),
      ]),
      ...eyes(0.22, 1.08, -0.25, 0.13),
    ];
    case 'star': return [
      ...[0, 1, 2, 3, 4].map((i) => P(G.cone(0.32, 0.85, 5), c1, [Math.sin((i * Math.PI * 2) / 5) * 0.42, 0.6 + Math.cos((i * Math.PI * 2) / 5) * 0.42, 0], [0, 0, -(i * Math.PI * 2) / 5], [1, 1, 0.55])),
      P(G.sph(0.42, 10, 8), c1, [0, 0.6, 0], [0, 0, 0], [1, 1, 0.55]),
      ...[0, 1, 2, 3, 4].map((i) => P(G.sph(0.07, 5, 4), c3, [Math.sin((i * Math.PI * 2) / 5) * 0.62, 0.6 + Math.cos((i * Math.PI * 2) / 5) * 0.62, -0.18])),
      ...eyes(0.15, 0.7, -0.22, 0.11), ...blush(0.28, 0.52, -0.2, 0.07),
      P(G.cyl(0.4, 0.5, 0.12, 8), c2, [0, 0.06, 0]),
    ];
    case 'turtle': return [
      P(G.sph(0.62, 9, 6), c1, [0, 0.55, 0.05], [0, 0, 0], [1, 0.65, 1.1]),
      ...[0, 1, 2, 3, 4, 5].map((i) => P(G.cyl(0.18, 0.2, 0.08, 6), c2, [Math.cos(i * 1.05) * 0.38, 0.88, 0.05 + Math.sin(i * 1.05) * 0.42], [0.25 * Math.sin(i * 1.05), 0, -0.25 * Math.cos(i * 1.05)])),
      P(G.cyl(0.66, 0.66, 0.12, 10), c3, [0, 0.35, 0.05], [0, 0, 0], [1, 1, 1.1]),
      P(G.sph(0.33, 9, 7), c3, [0, 0.62, -0.72]),
      ...eyes(0.15, 0.72, -0.95, 0.1), ...blush(0.24, 0.56, -0.92, 0.06),
      ...[-1, 1].flatMap((sx) => [P(G.sph(0.18, 6, 4), c3, [sx * 0.55, 0.25, -0.4], [0, 0, 0], [1.4, 0.5, 1]), P(G.sph(0.16, 6, 4), c3, [sx * 0.5, 0.25, 0.55], [0, 0, 0], [1.3, 0.5, 1])]),
    ];
    case 'bird': return [
      P(G.sph(0.5, 10, 8), c1, [0, 0.62, 0], [0, 0, 0], [1, 1.05, 1.1]),
      P(G.sph(0.35, 8, 6), c1, [0, 1.15, -0.15]),
      P(G.cone(0.13, 0.36, 5), c2, [0, 1.08, -0.55], [-Math.PI / 2, 0, 0]),
      ...[-1, 1].map((sx) => P(G.sph(0.3, 7, 5), c3, [sx * 0.48, 0.68, 0.05], [0, 0, sx * 0.4], [0.45, 0.85, 1.1])),
      P(G.cone(0.22, 0.4, 4), c3, [0, 0.6, 0.55], [Math.PI / 2 + 0.4, 0, 0]),
      ...[-1, 1].map((sx) => P(G.cyl(0.04, 0.04, 0.3, 4), c2, [sx * 0.18, 0.12, 0])),
      ...eyes(0.15, 1.22, -0.38, 0.09),
    ];
    case 'fish': return [
      P(G.sph(0.5, 10, 8), c1, [0, 0.7, 0], [0, 0, 0], [0.75, 0.95, 1.2]),
      P(G.cone(0.42, 0.55, 4), c2, [0, 0.7, 0.75], [Math.PI / 2, 0, 0], [0.3, 1, 1]),
      P(G.cone(0.25, 0.5, 4), c3, [0, 1.2, 0], [0, 0, 0], [0.25, 1, 1]),
      ...[-1, 1].map((sx) => P(G.cone(0.15, 0.32, 4), c2, [sx * 0.38, 0.6, -0.05], [0, 0, sx * 1.6], [1, 1, 0.4])),
      P(G.box(0.76, 0.12, 0.1), c2, [0, 0.72, -0.2]), P(G.box(0.76, 0.12, 0.1), c2, [0, 0.72, 0.25]),
      ...eyes(0.24, 0.82, -0.4, 0.12),
      P(G.cyl(0.35, 0.42, 0.12, 8), c3, [0, 0.06, 0]), P(G.cyl(0.05, 0.05, 0.25, 4), c3, [0, 0.22, 0]),
    ];
    case 'puffer': return [
      P(G.sph(0.62, 10, 8), c1, [0, 0.72, 0]),
      P(G.sph(0.5, 8, 6), c2, [0, 0.55, -0.1], [0, 0, 0], [1.05, 0.7, 1]),
      ...Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, b = (i % 5) / 4 - 0.5; const d = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b) + 0.1, Math.sin(a) * Math.cos(b)).normalize(); return P(G.cone(0.07, 0.25, 4), c3, [d.x * 0.68, 0.72 + d.y * 0.68, d.z * 0.68], [Math.atan2(Math.hypot(d.x, d.z), d.y) * 0 + d.z * 1.2, 0, -d.x * 1.2]); }),
      P(G.cone(0.3, 0.35, 4), c3, [0, 0.72, 0.72], [Math.PI / 2, 0, 0], [0.3, 1, 1]),
      ...eyes(0.25, 0.88, -0.5, 0.13),
      P(G.tor(0.08, 0.03, 4, 8), INK, [0, 0.62, -0.6]),
    ];
    case 'snail': return [
      P(G.cap(0.2, 0.9, 3, 8), c2, [0, 0.25, -0.1], [Math.PI / 2, 0, 0], [1.2, 1, 0.7]),
      P(G.tor(0.32, 0.2, 6, 12), c1, [0, 0.72, 0.15], [0, Math.PI / 2, 0]),
      P(G.tor(0.14, 0.12, 5, 10), c3, [0.02, 0.72, 0.15], [0, Math.PI / 2, 0]),
      P(G.sph(0.25, 8, 6), c2, [0, 0.45, -0.6]),
      ...[-1, 1].map((sx) => P(G.cyl(0.03, 0.03, 0.35, 4), c2, [sx * 0.1, 0.78, -0.62], [0, 0, sx * -0.3])),
      ...eyes(0.17, 0.95, -0.66, 0.08),
    ];
    case 'ray': return [
      P(G.sph(0.85, 10, 6), c1, [0, 0.45, 0], [0, Math.PI / 4, 0], [1, 0.22, 1]),
      P(G.sph(0.7, 9, 5), c2, [0, 0.38, 0.05], [0, Math.PI / 4, 0], [0.9, 0.15, 0.9]),
      P(G.cyl(0.04, 0.02, 1.1, 4), c1, [0, 0.42, 1.05], [Math.PI / 2 + 0.15, 0, 0]),
      ...[0, 1, 2].map((i) => P(G.sph(0.08, 5, 4), c3, [-0.3 + i * 0.3, 0.58, 0.05])),
      ...eyes(0.22, 0.6, -0.55, 0.1),
      P(G.cyl(0.35, 0.42, 0.12, 8), c3, [0, 0.06, 0]), P(G.cyl(0.05, 0.05, 0.3, 4), c3, [0, 0.22, 0]),
    ];
    case 'seal': return [
      P(G.sph(0.55, 10, 8), c1, [0, 0.55, 0.15], [0, 0, 0], [1, 0.9, 1.3]),
      P(G.sph(0.4, 9, 7), c1, [0, 1.0, -0.35]),
      P(G.sph(0.42, 8, 6), c2, [0, 0.5, -0.12], [0, 0, 0], [0.85, 0.8, 0.9]),
      P(G.sph(0.17, 7, 5), c2, [0, 0.92, -0.68], [0, 0, 0], [1.2, 0.8, 1]),
      P(G.sph(0.06, 5, 4), INK, [0, 0.98, -0.82]),
      ...[-1, 1].map((sx) => P(G.sph(0.18, 6, 4), c1, [sx * 0.5, 0.3, -0.2], [0, 0, sx * 0.5], [1.4, 0.4, 0.8])),
      P(G.cone(0.22, 0.35, 4), c1, [0, 0.35, 0.85], [Math.PI / 2, 0, 0], [1, 1, 0.3]),
      ...eyes(0.16, 1.1, -0.62, 0.09), ...blush(0.26, 0.92, -0.62, 0.06),
    ];
    case 'octopus': return [
      P(G.sph(0.55, 10, 8), c1, [0, 0.95, 0.05], [0, 0, 0], [1, 1.1, 1]),
      ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return P(G.cap(0.11, 0.55, 2, 6), i % 2 ? c1 : c2, [Math.cos(a) * 0.38, 0.32, Math.sin(a) * 0.38], [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]); }),
      ...[0, 1, 2].map((i) => P(G.sph(0.07, 5, 4), c3, [-0.25 + i * 0.25, 1.35, -0.3])),
      ...eyes(0.2, 0.92, -0.45, 0.13), ...blush(0.34, 0.75, -0.42, 0.07),
    ];
    case 'frog': return [
      P(G.sph(0.55, 10, 8), c1, [0, 0.52, 0], [0, 0, 0], [1.15, 0.85, 1]),
      P(G.sph(0.42, 8, 6), c2, [0, 0.4, -0.18], [0, 0, 0], [1, 0.7, 0.8]),
      ...[-1, 1].flatMap((sx) => [P(G.sph(0.2, 8, 6), c1, [sx * 0.28, 0.98, -0.2]), P(G.sph(0.2, 7, 5), c1, [sx * 0.5, 0.18, 0.15], [0, 0, 0], [1.3, 0.5, 1.4])]),
      ...eyes(0.28, 1.0, -0.32, 0.13),
      P(G.tor(0.18, 0.03, 4, 10, Math.PI), INK, [0, 0.6, -0.55], [0, 0, Math.PI]),
      ...blush(0.38, 0.62, -0.45, 0.07),
      P(G.cyl(0.65, 0.7, 0.1, 9), c3, [0, 0.05, 0]),
    ];
    case 'axolotl': return [
      P(G.cap(0.32, 0.7, 3, 9), c1, [0, 0.45, 0.2], [Math.PI / 2, 0, 0]),
      P(G.sph(0.45, 10, 8), c1, [0, 0.75, -0.45], [0, 0, 0], [1.2, 0.9, 1]),
      ...[-1, 1].flatMap((sx) => [0, 1, 2].map((i) => P(G.cone(0.08, 0.42, 4), c3, [sx * 0.52, 0.95 - i * 0.18, -0.35], [0, 0, sx * (1.1 + i * 0.35)]))),
      P(G.cone(0.2, 0.7, 4), c2, [0, 0.55, 0.95], [Math.PI / 2, 0, 0], [0.3, 1, 1]),
      ...eyes(0.24, 0.82, -0.82, 0.1), ...blush(0.36, 0.66, -0.78, 0.07),
      ...[-1, 1].flatMap((sx) => [P(G.sph(0.12, 5, 4), c1, [sx * 0.32, 0.12, -0.3]), P(G.sph(0.12, 5, 4), c1, [sx * 0.3, 0.12, 0.55])]),
    ];
    case 'penguin': return [
      P(G.sph(0.5, 10, 8), c1, [0, 0.72, 0], [0, 0, 0], [1, 1.35, 0.95]),
      P(G.sph(0.4, 9, 7), c2, [0, 0.66, -0.16], [0, 0, 0], [0.95, 1.25, 0.7]),
      P(G.cone(0.1, 0.25, 4), c3, [0, 1.05, -0.52], [-Math.PI / 2, 0, 0]),
      ...[-1, 1].map((sx) => P(G.sph(0.2, 6, 4), c1, [sx * 0.5, 0.72, 0], [0, 0, sx * 0.4], [0.4, 1.1, 0.8])),
      ...[-1, 1].map((sx) => P(G.sph(0.14, 6, 4), c3, [sx * 0.2, 0.08, -0.15], [0, 0, 0], [1, 0.4, 1.5])),
      ...eyes(0.16, 1.18, -0.4, 0.09), ...blush(0.27, 1.02, -0.38, 0.06),
    ];
    case 'whale': return [
      P(G.sph(0.65, 12, 8), c1, [0, 0.75, 0.1], [0, 0, 0], [1, 0.85, 1.35]),
      P(G.sph(0.55, 10, 6), c2, [0, 0.55, -0.1], [0, 0, 0], [0.9, 0.55, 1.15]),
      P(G.cone(0.35, 0.45, 4), c1, [0, 0.95, 0.95], [Math.PI / 2 - 0.5, 0, 0], [1.6, 1, 0.35]),
      ...[-1, 1].map((sx) => P(G.sph(0.2, 6, 4), c1, [sx * 0.62, 0.5, -0.2], [0, 0, sx * 0.6], [1.5, 0.35, 0.8])),
      P(G.cone(0.06, 0.9, 5), c3, [0, 0.95, -1.15], [-Math.PI / 2 + 0.2, 0, 0]),
      ...eyes(0.36, 0.85, -0.72, 0.1), ...blush(0.45, 0.68, -0.68, 0.07),
      ...[0, 1, 2].map((i) => P(G.sph(0.06, 4, 3), 0xbfe8ff, [0, 1.45 + i * 0.18, -0.25 - i * 0.05])),
    ];
    case 'jelly': return [
      P(G.sph(0.58, 12, 8, ), c1, [0, 1.05, 0], [0, 0, 0], [1, 0.8, 1]),
      P(G.cyl(0.58, 0.58, 0.12, 12), c2, [0, 0.82, 0]),
      ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return P(G.cyl(0.05, 0.02, 0.9, 4), i % 2 ? c2 : c3, [Math.cos(a) * 0.35, 0.35, Math.sin(a) * 0.35], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]); }),
      ...eyes(0.2, 1.05, -0.48, 0.11), ...blush(0.33, 0.92, -0.45, 0.07),
    ];
  }
}

const petGeoCache = new Map<string, THREE.BufferGeometry>();
export function petGeometry(def: PetDef, mutation: number): THREE.BufferGeometry {
  const key = def.id + ':' + mutation;
  let g = petGeoCache.get(key);
  if (!g) {
    let [c1, c2, c3] = [def.c1, def.c2, def.c3];
    if (mutation === 1) { const gold = new THREE.Color(0xffc93c); const t = (c: number) => new THREE.Color(c).lerp(gold, 0.65).getHex(); c1 = t(c1); c2 = t(c2); c3 = 0xfff6c8; }
    g = merge(petParts(def.arch, c1, c2, c3));
    petGeoCache.set(key, g);
  }
  return g;
}

let rainbowMat: THREE.MeshToonMaterial | null = null;
export const rainbowUniform = { value: 0 };
function getRainbowMat() {
  if (rainbowMat) return rainbowMat;
  rainbowMat = vcolMat({ emissive: 0x222222 }).clone();
  rainbowMat.onBeforeCompile = (sh) => {
    sh.uniforms.uRb = rainbowUniform;
    sh.fragmentShader = 'uniform float uRb;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 hsv = vec3(fract(uRb * 0.25 + vViewPosition.y * 0.15), 0.65, 1.0);
      vec3 rgb = clamp(abs(mod(hsv.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, rgb, 0.6);`);
  };
  rainbowMat.customProgramCacheKey = () => 'rainbow';
  return rainbowMat;
}

export function buildPet(def: PetDef, mutation: number): THREE.Mesh {
  const mat = mutation === 2 ? getRainbowMat() : def.glow ? vcolMat({ emissive: 0x333333 }) : vcolMat();
  const outlineCol = mutation === 1 ? 0x8a5a00 : mutation === 2 ? 0x6a2aa8 : 0x123047;
  const m = inked(petGeometry(def, mutation), mat, 0.03, outlineCol);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- guardians
export interface GuardianModel { root: THREE.Group; radius: number; update(t: number, dt: number, mode: 'sleep' | 'chase' | 'return' | 'stunned', speed: number): void }

function eyesGroup(x: number, y: number, z: number, r: number): { g: THREE.Group; lids: THREE.Mesh } {
  const g = new THREE.Group();
  g.add(inked(merge(eyes(x, y, z, r)), vcolMat(), 0.02));
  const lids = new THREE.Mesh(merge([-1, 1].map((sx) => P(G.sph(r * 1.08, 8, 6, ), 0x000000, [sx * x, y, z], [0, 0, 0], [1, 1, 1])) as Part[]), vcolMat());
  g.add(lids);
  return { g, lids };
}

export function buildGuardian(kind: GuardianKind, color: number, accent: number, scale: number): GuardianModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const lidCol = (m: THREE.Mesh) => { const c = m.geometry.getAttribute('color') as THREE.BufferAttribute; const cc = new THREE.Color(color); for (let i = 0; i < c.count; i++) c.setXYZ(i, cc.r, cc.g, cc.b); };
  let radius = 3.5;
  let upd: (t: number, dt: number, mode: string, speed: number) => void = () => {};
  const brows = (x: number, y: number, z: number, w: number) => merge([-1, 1].map((sx) => P(G.box(w, w * 0.25, w * 0.25), INK, [sx * x, y, z], [0, 0, sx * 0.35])));

  if (kind === 'crab') {
    radius = 4.2 * scale / 3.4;
    const shell = inked(merge([
      P(G.sph(1.6, 12, 8), color, [0, 1.1, 0], [0, 0, 0], [1.3, 0.7, 1]),
      P(G.sph(1.45, 10, 6), accent, [0, 0.8, -0.1], [0, 0, 0], [1.2, 0.45, 0.9]),
      ...[-1, 1].flatMap((sx) => [0, 1, 2].map((i) => P(G.cyl(0.14, 0.1, 1.6, 5), color, [sx * 1.8, 0.4, -0.5 + i * 0.6], [0, 0, sx * 1.0]))),
      ...[-1, 1].map((sx) => P(G.cyl(0.12, 0.12, 0.8, 5), color, [sx * 0.55, 2.0, -0.7])),
    ]), vcolMat(), 0.05);
    body.add(shell);
    const { g: eg, lids } = eyesGroup(0.55, 2.45, -0.7, 0.36); lidCol(lids); body.add(eg);
    body.add(inked(brows(0.55, 2.85, -0.85, 0.5), vcolMat(), 0.02));
    const claws: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const cg = new THREE.Group(); cg.position.set(sx * 2.0, 1.2, -1.2);
      cg.add(inked(merge([P(G.sph(0.8, 9, 7), color, [sx * 0.4, 0.3, -0.5], [0, 0, 0], [1, 0.8, 1.2]), P(G.cone(0.35, 0.9, 5), accent, [sx * 0.55, 0.75, -1.1], [-1.1, 0, 0])]), vcolMat(), 0.04));
      body.add(cg); claws.push(cg);
    }
    upd = (t, _dt, mode) => {
      const chase = mode === 'chase';
      claws.forEach((c, i) => { c.rotation.x = chase ? Math.sin(t * 12 + i) * 0.35 - 0.2 : Math.sin(t * 0.8 + i) * 0.05; c.rotation.z = (i ? -1 : 1) * (chase ? 0.4 : 0.1); });
      body.position.x = chase ? Math.sin(t * 9) * 0.25 : 0;
      lids.visible = mode === 'sleep';
    };
  } else if (kind === 'puffer') {
    radius = 3.6;
    const spikes = Array.from({ length: 26 }, (_, i) => { const a = i * 2.39996, yy = 1 - (i / 25) * 2, rr = Math.sqrt(1 - yy * yy); const d = new THREE.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); const e = new THREE.Euler().setFromQuaternion(q); return P(G.cone(0.18, 0.7, 4), accent, [d.x * 1.75, 1.4 + d.y * 1.75, d.z * 1.75], [e.x, e.y, e.z]); });
    const puff = inked(merge([P(G.sph(1.8, 14, 10), color, [0, 1.4, 0]), P(G.sph(1.5, 10, 8), 0xfff6d8, [0, 1.0, -0.3], [0, 0, 0], [1.05, 0.7, 1]), ...spikes, P(G.cone(0.9, 1.1, 4), accent, [0, 1.4, 2.0], [Math.PI / 2, 0, 0], [0.35, 1, 1]), P(G.tor(0.3, 0.1, 4, 8), INK, [0, 1.0, -1.75])]), vcolMat(), 0.05);
    body.add(puff);
    const { g: eg, lids } = eyesGroup(0.75, 1.9, -1.45, 0.38); lidCol(lids); body.add(eg);
    body.add(inked(brows(0.75, 2.4, -1.6, 0.55), vcolMat(), 0.02));
    let inf = 1;
    upd = (t, dt, mode) => {
      inf += ((mode === 'chase' ? 1.35 : 1) - inf) * Math.min(1, dt * 4);
      body.scale.setScalar(inf * (1 + Math.sin(t * 2) * 0.03));
      lids.visible = mode === 'sleep';
    };
  } else if (kind === 'serpent') {
    radius = 3.4 * scale;
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const r = (1.1 - i * 0.08) * scale;
      const m = inked(merge([P(G.sph(r, 10, 8), i % 2 ? color : accent, [0, 0, 0]), P(G.cone(r * 0.45, r * 0.9, 4), accent, [0, r * 0.9, 0])]), vcolMat(), 0.04);
      body.add(m); segs.push(m);
    }
    const head = new THREE.Group();
    head.add(inked(merge([
      P(G.sph(1.3 * scale, 12, 9), color, [0, 0, 0], [0, 0, 0], [1, 0.85, 1.3]),
      P(G.box(1.6 * scale, 0.5 * scale, 1.4 * scale), color, [0, -0.45 * scale, -1.1 * scale]),
      ...[-1, 1].map((sx) => P(G.cone(0.35 * scale, 1.1 * scale, 4), accent, [sx * 0.95 * scale, 0.5 * scale, 0.4 * scale], [0.6, 0, sx * -0.9])),
      ...[0, 1, 2].map((i) => P(G.cone(0.12 * scale, 0.35 * scale, 4), 0xffffff, [-0.45 * scale + i * 0.45 * scale, -0.62 * scale, -1.6 * scale], [Math.PI, 0, 0])),
    ]), vcolMat(), 0.05));
    const { g: eg, lids } = eyesGroup(0.55 * scale, 0.45 * scale, -1.0 * scale, 0.32 * scale); lidCol(lids); head.add(eg);
    head.add(inked(brows(0.55 * scale, 0.85 * scale, -1.15 * scale, 0.5 * scale), vcolMat(), 0.02));
    body.add(head);
    let ph = 0;
    upd = (t, dt, mode, speed) => {
      ph += dt * (1.5 + speed * 0.25);
      const chase = mode === 'chase';
      const amp = chase ? 2.2 : 1.0;
      for (let i = 0; i < segs.length; i++) {
        const z = (i + 1) * 1.55 * scale;
        segs[i].position.set(Math.sin(ph * 1.3 - i * 0.7) * 0.8 * scale, Math.sin(ph - i * 0.65) * amp * scale - 0.3, z);
      }
      head.position.set(Math.sin(ph * 1.3 + 0.7) * 0.5 * scale, (chase ? 2.2 : 0.6) * scale + Math.sin(ph + 0.6) * 0.4 * scale, 0);
      head.rotation.x = chase ? -0.25 : 0.15;
      lids.visible = mode === 'sleep';
    };
  } else if (kind === 'gator') {
    radius = 3.8;
    const g1 = inked(merge([
      P(G.sph(1.2, 10, 7), color, [0, 0.1, 1.6], [0, 0, 0], [1.2, 0.5, 2.2]),
      P(G.box(1.5, 0.45, 2.8), color, [0, 0.15, -1.6]),
      P(G.box(1.3, 0.3, 2.4), accent, [0, -0.15, -1.75]),
      ...Array.from({ length: 7 }, (_, i) => P(G.cone(0.22, 0.5, 4), 0x2f5a2a, [0, 0.7 - i * 0.02, 0.0 + i * 0.75])),
      ...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((sx) => P(G.cone(0.08, 0.25, 4), 0xffffff, [sx * 0.62, -0.05, -2.6 + i * 0.6], [Math.PI, 0, 0]))),
      ...[-1, 1].map((sx) => P(G.sph(0.35, 8, 6), color, [sx * 0.5, 0.55, -0.6])),
    ]), vcolMat(), 0.05);
    body.add(g1);
    const { g: eg, lids } = eyesGroup(0.5, 0.75, -0.75, 0.25); lidCol(lids); body.add(eg);
    body.add(inked(brows(0.5, 1.05, -0.85, 0.4), vcolMat(), 0.02));
    upd = (t, _dt, mode) => { body.position.y = mode === 'chase' ? Math.sin(t * 8) * 0.15 : Math.sin(t * 1.2) * 0.05 - 0.15; body.rotation.y = mode === 'chase' ? Math.sin(t * 6) * 0.08 : 0; lids.visible = mode === 'sleep'; };
  } else if (kind === 'walrus') {
    radius = 3.8;
    body.add(inked(merge([
      P(G.sph(1.8, 12, 9), color, [0, 0.8, 0.6], [0, 0, 0], [1.15, 0.85, 1.35]),
      P(G.sph(1.2, 10, 8), color, [0, 1.6, -1.1]),
      P(G.sph(0.6, 8, 6), accent, [-0.35, 1.25, -2.05], [0, 0, 0], [1, 0.75, 0.8]),
      P(G.sph(0.6, 8, 6), accent, [0.35, 1.25, -2.05], [0, 0, 0], [1, 0.75, 0.8]),
      P(G.sph(0.22, 6, 4), INK, [0, 1.55, -2.25]),
      ...[-1, 1].map((sx) => P(G.cone(0.15, 1.3, 5), 0xfff6e0, [sx * 0.35, 0.45, -2.2], [Math.PI - 0.15, 0, 0])),
      ...[-1, 1].map((sx) => P(G.sph(0.5, 7, 5), color, [sx * 1.6, 0.4, -0.3], [0, 0, sx * 0.6], [1.6, 0.4, 0.9])),
    ]), vcolMat(), 0.05));
    const { g: eg, lids } = eyesGroup(0.45, 2.05, -1.85, 0.22); lidCol(lids); body.add(eg);
    body.add(inked(brows(0.45, 2.35, -1.95, 0.4), vcolMat(), 0.02));
    upd = (t, _dt, mode) => { body.rotation.x = mode === 'chase' ? Math.sin(t * 7) * 0.12 : 0; body.position.y = Math.sin(t * (mode === 'chase' ? 7 : 1.1)) * 0.15 - 0.2; lids.visible = mode === 'sleep'; };
  } else if (kind === 'shark') {
    radius = 3.6 * scale;
    body.add(inked(merge([
      P(G.sph(1.3, 12, 8), color, [0, -0.2, 0], [0, 0, 0], [0.9, 0.65, 2.4]),
      P(G.sph(1.1, 10, 6), accent, [0, -0.55, -0.4], [0, 0, 0], [0.8, 0.4, 1.9]),
      P(G.cone(0.75, 1.9, 4), color, [0, 1.1, 0.1], [0.35, 0, 0], [0.35, 1, 1]),
      P(G.cone(0.6, 1.3, 4), color, [0, 0.0, 3.2], [Math.PI / 2 + 0.6, 0, 0], [0.3, 1, 1]),
      ...[0, 1, 2, 3, 4].map((i) => P(G.cone(0.1, 0.3, 4), 0xffffff, [-0.5 + i * 0.25, -0.5, -2.65], [Math.PI, 0, 0])),
    ]), vcolMat(), 0.05));
    body.scale.setScalar(scale);
    const { g: eg, lids } = eyesGroup(0.6, 0.15, -2.2, 0.22); lidCol(lids); body.add(eg);
    body.add(inked(brows(0.6, 0.45, -2.3, 0.4), vcolMat(), 0.02));
    upd = (t, _dt, mode) => { body.position.y = mode === 'chase' ? 0.6 + Math.sin(t * 9) * 0.1 : -0.6; body.rotation.z = Math.sin(t * (mode === 'chase' ? 10 : 2)) * 0.06; lids.visible = mode === 'sleep'; };
  } else {
    // angler
    radius = 3.8;
    body.add(inked(merge([
      P(G.sph(1.7, 12, 9), color, [0, 0.4, 0], [0, 0, 0], [1, 0.85, 1.2]),
      P(G.box(2.6, 0.5, 1.2), color, [0, -0.45, -1.4]),
      ...[0, 1, 2, 3, 4, 5].map((i) => P(G.cone(0.13, 0.55, 4), 0xeef6ff, [-1.0 + i * 0.4, -0.05, -1.95], [Math.PI, 0, 0])),
      P(G.cone(0.9, 1.2, 4), color, [0, 0.4, 2.0], [Math.PI / 2, 0, 0], [0.3, 1, 1]),
      P(G.cyl(0.06, 0.06, 2.0, 4), color, [0, 2.6, -1.0], [-0.6, 0, 0]),
    ]), vcolMat(), 0.05));
    const lure = new THREE.Mesh(merge([P(G.sph(0.4, 8, 6), accent)]), new THREE.MeshBasicMaterial({ vertexColors: true }));
    lure.position.set(0, 3.4, -1.9); body.add(lure);
    const { g: eg, lids } = eyesGroup(0.7, 1.2, -1.35, 0.32); lidCol(lids); body.add(eg);
    upd = (t, _dt, mode) => { lure.position.y = 3.4 + Math.sin(t * 2.5) * 0.25; lure.scale.setScalar(1 + Math.sin(t * 6) * (mode === 'chase' ? 0.3 : 0.1)); body.position.y = Math.sin(t * 1.4) * 0.2 - 0.3; lids.visible = mode === 'sleep'; };
  }
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name !== 'outline') o.castShadow = true; });
  return { root, radius, update: (t, dt, mode, speed) => upd(t, dt, mode, speed) };
}
