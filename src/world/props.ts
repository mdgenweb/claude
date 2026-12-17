// Low-poly prop builders. Each returns painted parts in local space (y=0 is the waterline).
import * as THREE from 'three';
import type { Rng } from '../core/math';
import type { PropKind } from '../data/biomes';
import { G, jitter, xf, type Part } from './toon';

export interface PropParts { lit: Part[]; glow: Part[]; sway: Part[] }
const mk = (): PropParts => ({ lit: [], glow: [], sway: [] });

function palm(o: PropParts, r: Rng, x = 0, z = 0, base = 0.5) {
  const h = r.range(6, 9), lean = r.range(-0.35, 0.35);
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    o.lit.push({ g: xf(G.cyl(0.32 - t * 0.12, 0.38 - t * 0.12, h / segs + 0.1, 6), [x + Math.sin(lean) * t * t * h * 0.8, base + h * (t + 0.5 / segs), z], [0, 0, -lean * t * 1.4]), c: i % 2 ? 0xa8743f : 0x8f5f30 });
  }
  const tx = x + Math.sin(lean) * h * 0.8, ty = base + h;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r.range(0, 0.5);
    const leaf = xf(G.cone(0.9, 4.2, 4), [0, 2.1, 0]);
    leaf.scale(1, 1, 0.25);
    o.lit.push({ g: xf(leaf, [tx, ty, z], [Math.cos(a) * 1.25, 0, Math.sin(a) * -1.25 + Math.PI * 0.0]), c: i % 2 ? 0x4fbf4a : 0x3fa83f });
  }
  o.lit.push({ g: xf(G.sph(0.35, 6, 4), [tx + 0.3, ty - 0.3, z]), c: 0x6a4a2a });
  o.lit.push({ g: xf(G.sph(0.35, 6, 4), [tx - 0.2, ty - 0.35, z + 0.3]), c: 0x6a4a2a });
}

function rock(o: PropParts, r: Rng, c1: number, c2: number, s = 1) {
  const n = r.int(1, 3);
  for (let i = 0; i < n; i++) {
    const rr = r.range(1.4, 2.6) * s * (i ? 0.6 : 1);
    o.lit.push({ g: xf(jitter(G.dod(rr), rr * 0.25, r.next() * 99), [r.range(-1.5, 1.5) * s * (i ? 1 : 0), rr * 0.35, r.range(-1.5, 1.5) * s * (i ? 1 : 0)], [r.range(0, 3), r.range(0, 3), 0], [1, r.range(0.7, 1.3), 1]), c: i ? c2 : c1 });
  }
}

export function buildProp(kind: PropKind, r: Rng, biome: number): PropParts {
  const o = mk();
  switch (kind) {
    case 'palm':
      o.lit.push({ g: xf(jitter(G.ico(2.6, 1), 0.3, r.next() * 9), [0, -0.6, 0], [0, 0, 0], [1, 0.45, 1]), c: 0xf4d79a });
      palm(o, r, 0, 0, 0.3);
      break;
    case 'sandbar': {
      o.lit.push({ g: xf(jitter(G.ico(5, 1), 0.5, r.next() * 9), [0, -1.3, 0], [0, 0, 0], [1.3, 0.35, 0.8]), c: 0xf6dca0 });
      o.lit.push({ g: xf(jitter(G.ico(2.4, 1), 0.3, r.next() * 9), [r.range(-1, 1), 0.2, 0], [0, 0, 0], [1.2, 0.3, 0.8]), c: 0x8fd65a });
      if (r.chance(0.5)) o.lit.push({ g: xf(G.cone(0.8, 1.6, 5), [2.5, 0.6, 1]), c: 0xff7a5a });
      break;
    }
    case 'rock':
      rock(o, r, [0xb8a890, 0xff9a8a, 0x6f8a6a, 0x7a6a4a, 0xd8e6f6, 0xd89a5a, 0x3a3236, 0x4a5568, 0x24304a, 0x3a2f5a][biome], [0xd8c8a8, 0xffc0b0, 0x8fae7a, 0x8f7f5a, 0xffffff, 0xf2b062, 0x5a4a4a, 0x6a7a8a, 0x34405a, 0x6a4aa8][biome]);
      break;
    case 'coral': {
      const cols = [0xff6f9a, 0xff9f4a, 0xb87aff, 0xffd84f];
      for (let i = 0; i < 6; i++) {
        const c = r.pick(cols), a = r.range(0, Math.PI * 2), d = r.range(0, 1.8), h = r.range(1.5, 3.6);
        o.lit.push({ g: xf(G.cyl(0.18, 0.45, h, 5), [Math.cos(a) * d, h / 2 - 0.4, Math.sin(a) * d], [r.range(-0.5, 0.5), 0, r.range(-0.5, 0.5)]), c });
        o.lit.push({ g: xf(G.ico(0.42, 0), [Math.cos(a) * d, h - 0.3, Math.sin(a) * d]), c });
      }
      o.lit.push({ g: xf(jitter(G.ico(2, 1), 0.3, r.next()), [0, -0.9, 0], [0, 0, 0], [1.2, 0.5, 1.2]), c: 0xffb8a8 });
      break;
    }
    case 'anemone': {
      const c = r.pick([0xff5fa8, 0x7affea, 0xffd84f, 0xb87aff]);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, d = 0.7;
        o.lit.push({ g: xf(G.cyl(0.1, 0.16, 1.4, 4), [Math.cos(a) * d, 0.5, Math.sin(a) * d], [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4]), c });
        (biome >= 8 ? o.glow : o.lit).push({ g: xf(G.ico(0.2, 0), [Math.cos(a) * d * 1.5, 1.15, Math.sin(a) * d * 1.5]), c: 0xffffff });
      }
      o.lit.push({ g: xf(G.cyl(0.8, 1, 0.8, 7), [0, 0, 0]), c: 0x8a5a8a });
      break;
    }
    case 'kelp': {
      const n = r.int(3, 5);
      for (let k = 0; k < n; k++) {
        const ox = r.range(-2, 2), oz = r.range(-2, 2), h = r.range(5, 10);
        for (let i = 0; i < 6; i++) {
          const y = -2 + (i / 6) * h;
          o.sway.push({ g: xf(G.cyl(0.12, 0.16, h / 6 + 0.1, 4), [ox, y + h / 12, oz]), c: 0x2f8f4a });
          const leaf = xf(G.cone(0.5, 1.8, 3), [0, 0.9, 0]);
          leaf.scale(1, 1, 0.2);
          o.sway.push({ g: xf(leaf, [ox, y + 0.4, oz], [0, (i * 2.1) % 6.28, (i % 2 ? 1 : -1) * 0.9]), c: i % 2 ? 0x5fbf4a : 0x7fd85a });
        }
        o.sway.push({ g: xf(G.ico(0.35, 0), [ox, -2 + h + 0.2, oz]), c: 0xc8f05a });
      }
      break;
    }
    case 'mangrove': {
      const h = r.range(4, 6);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        o.lit.push({ g: xf(G.cyl(0.12, 0.18, 3.4, 4), [Math.cos(a) * 1.3, 0.8, Math.sin(a) * 1.3], [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]), c: 0x5a4028 });
      }
      o.lit.push({ g: xf(G.cyl(0.35, 0.5, h, 6), [0, h / 2 + 1, 0]), c: 0x6a4a2a });
      for (let i = 0; i < 4; i++) {
        o.lit.push({ g: xf(jitter(G.ico(2.2, 1), 0.35, r.next()), [r.range(-1.5, 1.5), h + 1.5 + r.range(0, 1.2), r.range(-1.5, 1.5)], [0, 0, 0], [1, 0.7, 1]), c: i % 2 ? 0x3f7a3a : 0x4f8f3f });
      }
      break;
    }
    case 'lily': {
      for (let i = 0; i < 5; i++) {
        const x = r.range(-3, 3), z = r.range(-3, 3), s = r.range(0.7, 1.3);
        const pad = G.cyl(1.1 * s, 1.1 * s, 0.12, 9, );
        o.lit.push({ g: xf(pad, [x, 0.15, z]), c: i % 2 ? 0x5fae4a : 0x4f9a3f });
        if (r.chance(0.45)) {
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            const pet = xf(G.cone(0.22, 0.6, 4), [x + Math.cos(a) * 0.2, 0.45, z + Math.sin(a) * 0.2], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]);
            o.lit.push({ g: pet, c: 0xff8fc8 });
          }
          o.glow.push({ g: xf(G.ico(0.12, 0), [x, 0.55, z]), c: 0xfff6a0 });
        }
      }
      break;
    }
    case 'iceberg': {
      o.lit.push({ g: xf(jitter(G.ico(4, 1), 0.9, r.next() * 9), [0, 1.5, 0], [0, r.range(0, 3), 0], [1, r.range(1.2, 1.9), 0.9]), c: 0xf2f8ff });
      o.lit.push({ g: xf(jitter(G.ico(2.6, 0), 0.5, r.next() * 9), [2.5, 0.4, 1], [0, 1, 0], [1, 0.8, 1]), c: 0xbfe0ff });
      o.lit.push({ g: xf(jitter(G.ico(4.6, 1), 0.4, r.next() * 9), [0, -1.8, 0], [0, 0, 0], [1.1, 0.4, 1.1]), c: 0x9fd0f6 });
      break;
    }
    case 'floe':
      o.lit.push({ g: xf(jitter(G.cyl(3, 3.4, 0.8, 7), 0.4, r.next() * 9), [0, 0.15, 0], [0, r.range(0, 3), 0], [1, 1, r.range(0.6, 1)]), c: 0xf6fbff });
      if (r.chance(0.4)) o.lit.push({ g: xf(jitter(G.ico(0.9, 0), 0.2, 3), [0.5, 0.9, 0]), c: 0xdfeeff });
      break;
    case 'dune':
      o.lit.push({ g: xf(jitter(G.sph(5, 9, 5), 0.5, r.next() * 9), [0, -1.4, 0], [0, r.range(0, 3), 0], [1.3, 0.55, 0.9]), c: 0xf2b062 });
      o.lit.push({ g: xf(jitter(G.sph(3, 8, 4), 0.4, r.next() * 9), [2, 0.4, 0.5], [0, 0, 0], [1.2, 0.5, 0.8]), c: 0xffc97a });
      if (r.chance(0.6)) {
        o.lit.push({ g: xf(G.cyl(0.35, 0.4, 2.6, 6), [-1.5, 2.4, 0]), c: 0x4f9a5a });
        o.lit.push({ g: xf(G.cyl(0.22, 0.25, 1.2, 6), [-1.0, 2.8, 0], [0, 0, -1.2]), c: 0x4f9a5a });
      }
      break;
    case 'arch': {
      const tor = G.tor(4, 1.1, 5, 10, Math.PI);
      o.lit.push({ g: xf(jitter(tor, 0.25, r.next() * 9), [0, 0, 0], [0, 0, 0], [1, 1.25, 1]), c: 0xd9853f });
      o.lit.push({ g: xf(jitter(G.ico(1.8, 0), 0.3, 2), [4, 0, 0], [0, 0, 0], [1, 0.6, 1]), c: 0xc8743a });
      o.lit.push({ g: xf(jitter(G.ico(1.8, 0), 0.3, 3), [-4, 0, 0], [0, 0, 0], [1, 0.6, 1]), c: 0xc8743a });
      break;
    }
    case 'lavarock': {
      rock(o, r, 0x2f2a2f, 0x3f3438, 1.2);
      for (let i = 0; i < 4; i++) o.glow.push({ g: xf(G.box(0.25, r.range(1.2, 2.4), 0.25), [r.range(-1.2, 1.2), 0.9, r.range(-1.2, 1.2)], [r.range(-0.6, 0.6), r.range(0, 3), r.range(-0.6, 0.6)]), c: 0xff6a2a });
      o.glow.push({ g: xf(G.cyl(2.6, 2.8, 0.1, 9), [0, 0.12, 0]), c: 0xff7a2a });
      break;
    }
    case 'smoke': {
      o.lit.push({ g: xf(jitter(G.cyl(2.2, 7, 9, 9, ), 0.5, r.next() * 9), [0, 3.8, 0]), c: 0x3a3236 });
      o.lit.push({ g: xf(jitter(G.cyl(2.6, 2.2, 1, 9), 0.2, 2), [0, 8.6, 0]), c: 0x2a2226 });
      o.glow.push({ g: xf(G.cyl(1.9, 1.9, 0.2, 9), [0, 9.05, 0]), c: 0xff5a1a });
      for (let i = 0; i < 3; i++) o.glow.push({ g: xf(G.box(0.4, 5, 0.3), [Math.cos(i * 2.1) * 3.4, 3.5, Math.sin(i * 2.1) * 3.4], [0, -i * 2.1, 0.35]), c: 0xff7a2a });
      break;
    }
    case 'stormrock': {
      for (let i = 0; i < 3; i++) {
        const h = r.range(5, 11);
        o.lit.push({ g: xf(jitter(G.cone(1.6, h, 5), 0.35, r.next() * 9), [r.range(-2, 2), h / 2 - 0.8, r.range(-2, 2)], [r.range(-0.2, 0.2), 0, r.range(-0.2, 0.2)]), c: i % 2 ? 0x3f4a5a : 0x4f5a6a });
      }
      break;
    }
    case 'glowshroom': {
      for (let i = 0; i < 4; i++) {
        const h = r.range(1.6, 4.4), x = r.range(-2, 2), z = r.range(-2, 2);
        o.lit.push({ g: xf(G.cyl(0.25, 0.35, h, 6), [x, h / 2 - 0.3, z]), c: 0xc8d8f0 });
        o.glow.push({ g: xf(G.sph(r.range(0.9, 1.6), 8, 4, ), [x, h, z], [0, 0, 0], [1, 0.5, 1]), c: r.pick([0x3affd0, 0xff6aff, 0x6ab8ff]) });
      }
      break;
    }
    case 'crystal': {
      for (let i = 0; i < 5; i++) {
        const h = r.range(2, 6);
        const g = xf(new THREE.OctahedronGeometry(1, 0), [r.range(-1.6, 1.6), h * 0.45, r.range(-1.6, 1.6)], [r.range(-0.4, 0.4), r.range(0, 3), r.range(-0.4, 0.4)], [0.6, h * 0.5, 0.6]);
        o.glow.push({ g, c: r.pick([0xff9aff, 0xb88aff, 0x8fd8ff, 0xffe6ff]) });
      }
      o.lit.push({ g: xf(jitter(G.ico(2, 1), 0.3, 5), [0, -0.6, 0], [0, 0, 0], [1.2, 0.5, 1.2]), c: 0x2a1f4a });
      break;
    }
    case 'buoy': {
      o.lit.push({ g: xf(G.cyl(0.6, 0.9, 1.6, 8), [0, 0.4, 0]), c: 0xff4f4f });
      o.lit.push({ g: xf(G.cyl(0.62, 0.62, 0.4, 8), [0, 0.7, 0]), c: 0xffffff });
      o.lit.push({ g: xf(G.cyl(0.08, 0.08, 1.4, 4), [0, 1.8, 0]), c: 0x333333 });
      o.glow.push({ g: xf(G.ico(0.25, 0), [0, 2.6, 0]), c: 0xfff06a });
      break;
    }
  }
  return o;
}
