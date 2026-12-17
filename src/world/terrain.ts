// Static world meshes: terraced canyon cliffs, nest islets, merged biome props, zone signposts.
import * as THREE from 'three';
import { WORLD, worldEndZ } from '../core/config';
import { fbm, rng } from '../core/math';
import { BIOMES } from '../data/biomes';
import type { Land } from './land';
import type { Layout } from './layout';
import { buildProp } from './props';
import { blendColor } from './regions';
import { G, jitter, merge, setFlat, toonMat, toonRamp, vcolMat, xf, type Part } from './toon';

const ISLET = [
  [0xf4d79a, 0xd8a868, 0x8fd65a], [0xffd6c8, 0xe58a7e, 0xff9fc6], [0x8fae6a, 0x5e7d5a, 0x4fae5a],
  [0x8a7a4a, 0x5a4a2a, 0x6f9a3f], [0xffffff, 0xbfe0ff, 0xe8f6ff], [0xffcf7f, 0xd9853f, 0xffe0a0],
  [0x4a3a3f, 0x2f2a2f, 0x5a4a4a], [0x6a7a8a, 0x3f4a5a, 0x8fa3b8], [0x24304a, 0x141a2a, 0x2a5a6a],
  [0x4a3a7a, 0x2a1f4a, 0xff9aff],
];

/** Terraced cliff strip along a path; `out` is the direction into the rock. */
function cliffStrip(path: { x: number; z: number; ox: number; oz: number }[], seed: number): THREE.BufferGeometry {
  const rows = (z: number, k: number) => {
    const H = 44 + 16 * fbm(z * 0.008 + seed, seed);
    const base: [number, number][] = [[-2, -9], [0, 0.8], [0.4, 6], [3.6, 7], [4.1, 15], [8.2, 16], [8.8, 25], [13.4, 26], [14, H * 0.82], [19, H * 0.85], [19.6, H], [90, H + 4]];
    const [o, y] = base[k];
    const n = (fbm(z * 0.06 + k * 3.1 + seed, k * 1.7) - 0.5) * 3.2;
    return [o + (k > 0 && k < base.length - 1 ? n : 0), y + (k > 1 ? n * 0.6 : 0)] as const;
  };
  const R = 12;
  const pos: number[] = [], col: number[] = [];
  const cRock = new THREE.Color(), cBand = new THREE.Color(), cCap = new THREE.Color(), c = new THREE.Color();
  const P = (i: number, k: number) => {
    const p = path[i];
    const [o, y] = rows(p.z + p.x * 0.01, k);
    return new THREE.Vector3(p.x + p.ox * o, y, p.z + p.oz * o);
  };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), nrm = new THREE.Vector3();
  for (let i = 0; i < path.length - 1; i++) {
    const zc = (path[i].z + path[i + 1].z) / 2;
    blendColor('cliffBase', zc, cRock); blendColor('cliffBand', zc, cBand); blendColor('cliffCap', zc, cCap);
    const tint = 0.94 + 0.12 * fbm(i * 0.37, seed);
    for (let k = 0; k < R - 1; k++) {
      const a = P(i, k), b = P(i + 1, k), cc = P(i + 1, k + 1), d = P(i, k + 1);
      nrm.crossVectors(v1.subVectors(b, a), v2.subVectors(d, a)).normalize();
      // want normal facing out of the rock (opposite of `out`) or up
      const facing = -nrm.x * path[i].ox - nrm.z * path[i].oz + nrm.y;
      const quad = facing >= 0 ? [a, b, cc, a, cc, d] : [a, cc, b, a, d, cc];
      const flatTop = Math.abs(nrm.y) > 0.55;
      c.copy(flatTop ? cCap : k % 2 ? cBand : cRock).multiplyScalar(flatTop ? 1 : tint);
      if (k === 0) c.copy(cRock).multiplyScalar(0.7);
      for (const v of quad) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function buildCliffs(land: Land): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  const zTop = WORLD.harborStart + 2, zBot = worldEndZ() - 40;
  // split into chunks so frustum culling works
  const CH = 120;
  for (const side of [-1, 1] as const) {
    for (let z0 = zTop; z0 > zBot; z0 -= CH) {
      const path = [];
      for (let z = z0; z >= Math.max(zBot, z0 - CH) - 0.01; z -= 4) {
        const e = Math.max(land.wallEdge(z, side), WORLD.halfWidth - 14);
        path.push({ x: side * e, z, ox: side, oz: 0 });
      }
      if (side === 1) path.reverse();
      const m = new THREE.Mesh(cliffStrip(path, side > 0 ? 11 : 3), vcolMat());
      m.receiveShadow = true;
      meshes.push(m);
    }
  }
  // back wall of the harbor
  const back = [];
  for (let x = -WORLD.halfWidth - 30; x <= WORLD.halfWidth + 30; x += 4) back.push({ x, z: WORLD.harborStart, ox: 0, oz: 1 });
  const bm = new THREE.Mesh(cliffStrip(back, 7), vcolMat());
  bm.receiveShadow = true;
  meshes.push(bm);
  // far end wall
  const end = [];
  for (let x = WORLD.halfWidth + 30; x >= -WORLD.halfWidth - 30; x -= 4) end.push({ x, z: zBot, ox: 0, oz: -1 });
  meshes.push(new THREE.Mesh(cliffStrip(end, 9), vcolMat()));
  return meshes;
}

let swayMat: THREE.MeshToonMaterial | null = null;
export const swayUniforms = { uTime: { value: 0 } };
function getSwayMat() {
  if (swayMat) return swayMat;
  swayMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
  setFlat(swayMat, true);
  swayMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = swayUniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 wpS = modelMatrix * vec4(transformed, 1.0);
       float hS = max(0.0, transformed.y + 2.0);
       float ph = uTime * 1.3 + wpS.x * 0.15 + wpS.z * 0.11;
       transformed.x += sin(ph) * hS * hS * 0.012;
       transformed.z += cos(ph * 0.8) * hS * hS * 0.008;`,
    );
  };
  return swayMat;
}
let glowMat: THREE.MeshBasicMaterial | null = null;
export const getGlowMat = () => (glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true }));

/** Per-biome merged meshes: islets (with nest bowls) + props. */
export function buildBiomeMeshes(layout: Layout): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  for (let b = 0; b < WORLD.biomeCount; b++) {
    const r = rng(500 + b * 13);
    const lit: Part[] = [], glow: Part[] = [], sway: Part[] = [];
    const place = (parts: Part[], target: Part[], x: number, z: number, rot: number, s: number) => {
      for (const p of parts) target.push({ g: xf(p.g, [0, 0, 0], [0, rot, 0], s).translate(x, 0, z), c: p.c });
    };
    const [top, side, accent] = ISLET[b];
    for (const n of layout.nests.filter((q) => q.biome === b)) {
      const parts: Part[] = [
        { g: xf(jitter(G.cyl(n.r * 0.92, n.r * 1.08, 3.2, 9), 0.35, n.id), [0, -0.9, 0]), c: side },
        { g: xf(jitter(G.ico(n.r * 0.95, 1), 0.3, n.id + 5), [0, 0.5, 0], [0, 0, 0], [1, 0.32, 1]), c: top },
        // nest bowl
        { g: xf(jitter(G.tor(1.25, 0.42, 5, 10), 0.12, n.id), [0, 1.35, 0], [Math.PI / 2, 0, 0]), c: 0x9a6a3a },
        { g: xf(G.cyl(1.2, 0.9, 0.3, 9), [0, 1.2, 0]), c: 0xe8c878 },
      ];
      for (let i = 0; i < 3; i++) parts.push({ g: xf(jitter(G.ico(0.7, 0), 0.15, i + n.id), [Math.cos(i * 2.3) * (n.r - 1.2), 0.9, Math.sin(i * 2.3) * (n.r - 1.2)]), c: accent });
      place(parts, lit, n.x, n.z, r.range(0, 6), 1);
    }
    for (const p of layout.props.filter((q) => q.biome === b)) {
      const pp = buildProp(p.kind, r, b);
      place(pp.lit, lit, p.x, p.z, p.rot, p.s);
      place(pp.glow, glow, p.x, p.z, p.rot, p.s);
      place(pp.sway, sway, p.x, p.z, p.rot, p.s);
    }
    const grp = new THREE.Group();
    grp.name = 'biome-' + BIOMES[b].id;
    if (lit.length) { const m = new THREE.Mesh(merge(lit), vcolMat()); m.castShadow = m.receiveShadow = true; grp.add(m); }
    if (glow.length) grp.add(new THREE.Mesh(merge(glow), getGlowMat()));
    if (sway.length) grp.add(new THREE.Mesh(merge(sway), getSwayMat()));
    out.push(grp);
  }
  return out;
}

// ---------- zone signposts (areas are open: no gates) ----------
export interface ZoneSign { biome: number; z: number; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; ok: boolean | null; group: THREE.Group }


export function drawZoneSign(zs: ZoneSign, ok: boolean, reqText: string) {
  zs.ok = ok;
  const b = BIOMES[zs.biome], c = zs.canvas, g = c.getContext('2d')!;
  const W = c.width, H = c.height;
  const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#fff6e6'; g.fillRect(0, 0, W, H);
  g.fillStyle = hex(b.cliffBand); g.fillRect(0, 0, W, 64);
  g.lineWidth = 12; g.strokeStyle = '#123047'; g.strokeRect(6, 6, W - 12, H - 12);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = '40px "Lilita One", Nunito, sans-serif';
  g.fillText(`AREA ${zs.biome + 1}`, W / 2, 38);
  g.fillStyle = '#123047'; g.font = '62px "Lilita One", Nunito, sans-serif';
  g.fillText(b.name, W / 2, 112, W - 40);
  // danger pips
  const n = zs.biome + 1, pw = 22, x0 = W / 2 - (n * pw) / 2 + pw / 2;
  for (let i = 0; i < n; i++) { g.fillStyle = i < 3 ? '#ffc93c' : i < 6 ? '#ff8a3d' : '#ff4f6a'; g.beginPath(); g.arc(x0 + i * pw, 166, 8, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = ok ? '#1f9a55' : '#e2304a'; g.font = '40px "Lilita One", Nunito, sans-serif';
  g.fillText(reqText, W / 2, 218, W - 40);
  zs.tex.needsUpdate = true;
}

export function buildZoneSigns(land: Land, layout: Layout): ZoneSign[] {
  const out: ZoneSign[] = [];
  for (const gt of layout.gates) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const face = new THREE.MeshBasicMaterial({ map: tex });
    const wood = toonMat(0x8a5a30);
    const group = new THREE.Group();
    const zs: ZoneSign = { biome: gt.biome, z: gt.z, canvas, tex, ok: null, group };
    for (const s of [-1, 1] as const) {
      const e = land.wallEdge(gt.z, s);
      const x = s * (e - 1);
      const parts: Part[] = [
        { g: xf(jitter(G.dod(4.6), 0.5, gt.biome * 7 + s), [0, -0.6, 0], [0, 0, 0], [1, 0.55, 1]), c: BIOMES[gt.biome].cliffBase },
        { g: xf(G.cyl(0.32, 0.4, 11, 7), [s * 1.2, 5.5, 0]), c: 0x7a5230 },
        { g: xf(G.cyl(0.32, 0.4, 11, 7), [s * 1.2 - s * 7.4, 5.5, 0]), c: 0x7a5230 },
        { g: xf(G.box(9.2, 0.5, 0.5), [s * 1.2 - s * 3.7, 10.8, 0]), c: 0x5a3a20 },
        { g: xf(G.sph(0.55, 8, 6), [s * 1.2 - s * 7.4, 11.4, 0]), c: 0xffe08a },
      ];
      const post = new THREE.Mesh(merge(parts), vcolMat());
      post.position.set(x, 0, gt.z); post.castShadow = true;
      group.add(post);
      const board = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.2, 0.35), [wood, wood, wood, wood, face, wood]);
      board.position.set(x + (s * 1.2 - s * 3.7), 7.6, gt.z + 0.3);
      board.rotation.y = -s * 0.35;
      group.add(board);
    }
    out.push(zs);
  }
  return out;
}
