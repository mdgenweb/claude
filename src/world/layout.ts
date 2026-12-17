// Deterministic world layout: harbor docks, gates, nest islets, props. Feeds land SDF + meshes.
import { WORLD, zOfBiomeStart } from '../core/config';
import { rng } from '../core/math';
import { BIOMES, type PropKind } from '../data/biomes';
import type { Land } from './land';

export interface NestSpot { id: number; biome: number; x: number; z: number; r: number }
export interface PropSpot { biome: number; kind: PropKind; x: number; z: number; s: number; rot: number; collide: number }
export interface DockSpot { owner: number; side: -1 | 1; z: number; edge: number }

/** Dock-local (u = metres out from the cliff, v = along z) -> world. */
export const dockToWorld = (d: DockSpot, u: number, v: number): [number, number] => [d.side * (d.edge - u), d.z + v];

export const DOCK = {
  deckU: [-3, 9] as const, halfV: 17, pierV: 5, pierLen: 34,
  basinU: [9, 34] as const, basinHalfV: 12,
  pens: [
    [4.5, -12], [4.5, -4], [4.5, 4], [4.5, 12],
    [13, -14.5], [19.5, -14.5], [26, -14.5], [32.5, -14.5],
    [13, 14.5], [19.5, 14.5], [26, 14.5], [32.5, 14.5],
  ] as [number, number][],
  coin: [14, -5.5] as [number, number],
  bell: [14, 5.5] as [number, number],
  mill: { u: 9, v0: 22, v1: 44, rail: 5.5 },
};

export const HARBOR_SPOTS = {
  plaza: { x: 0, z: 95, r: 9 },
  shopRing: { x: 0, z: 124 },
  marketRing: { x: 0, z: 66 },
  gift: { x: -24, z: 96 },
};

export interface Layout {
  docks: DockSpot[];
  nests: NestSpot[];
  props: PropSpot[];
  guardianHome: { x: number; z: number }[];
  gates: { biome: number; z: number }[];
}

const COLLIDE: Partial<Record<PropKind, number>> = {
  rock: 2.6, sandbar: 5, palm: 1.2, coral: 2.2, mangrove: 3.2, iceberg: 6, floe: 3.5, dune: 6,
  arch: 2.5, lavarock: 3, smoke: 9, stormrock: 3.2, glowshroom: 2, crystal: 2.4, buoy: 0.8,
};

export function buildLayout(land: Land): Layout {
  const docks: DockSpot[] = [
    { owner: 0, side: -1, z: 130, edge: land.wallEdge(130, -1) },
    { owner: 1, side: 1, z: 130, edge: land.wallEdge(130, 1) },
    { owner: 2, side: -1, z: 42, edge: land.wallEdge(42, -1) },
    { owner: 3, side: 1, z: 42, edge: land.wallEdge(42, 1) },
  ];
  // flatten the cliff edge locally so docks sit flush
  for (const d of docks) d.edge = Math.min(d.edge, WORLD.halfWidth - 2);

  // land rects for decks/piers, mill rails
  for (const d of docks) {
    const rect = (u0: number, u1: number, v0: number, v1: number) => {
      const [xa, za] = dockToWorld(d, u0, v0), [xb, zb] = dockToWorld(d, u1, v1);
      land.rects.push({ x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb), wood: true });
    };
    rect(-12, DOCK.deckU[1], -DOCK.halfV, DOCK.halfV);
    rect(DOCK.basinU[0], DOCK.pierLen, -DOCK.halfV, -DOCK.basinHalfV);
    rect(DOCK.basinU[0], DOCK.pierLen, DOCK.basinHalfV, DOCK.halfV);
    const m = DOCK.mill;
    rect(m.u - m.rail - 0.6, m.u - m.rail + 0.6, m.v0, m.v1);
    rect(m.u + m.rail - 0.6, m.u + m.rail + 0.6, m.v0, m.v1);
    rect(-12, m.u - m.rail, m.v0, m.v1 + 6); // machine housing against the wall
    rect(-12, m.u + m.rail, m.v1, m.v1 + 6);
  }
  const P = HARBOR_SPOTS.plaza;
  land.circles.push({ x: P.x, z: P.z, r: P.r });
  land.rects.push({ x0: -2.5, x1: 2.5, z0: P.z + P.r - 2, z1: HARBOR_SPOTS.shopRing.z - 7, wood: true });
  land.rects.push({ x0: -2.5, x1: 2.5, z0: HARBOR_SPOTS.marketRing.z + 7, z1: P.z - P.r + 2, wood: true });

  const gates: { biome: number; z: number }[] = [];
  for (let i = 0; i < WORLD.biomeCount; i++) {
    const z = zOfBiomeStart(i);
    gates.push({ biome: i, z });
    for (const s of [-1, 1] as const) {
      const e = land.wallEdge(z, s);
      land.circles.push({ x: s * (e - 1), z, r: 4.5 });
    }
  }

  const nests: NestSpot[] = [];
  const props: PropSpot[] = [];
  const guardianHome: { x: number; z: number }[] = [];
  let nid = 0;
  for (let b = 0; b < WORLD.biomeCount; b++) {
    const r = rng(1000 + b * 77);
    const zs = zOfBiomeStart(b);
    for (let k = 0; k < 7; k++) {
      let side = k % 2 === 0 ? -1 : 1;
      if (r.chance(0.2)) side = -side;
      const z = zs - 24 - k * 25 + r.range(-4, 4);
      const e = Math.min(land.wallEdge(z, -1), land.wallEdge(z, 1));
      const x = side * r.range(20, Math.max(24, e - 14));
      const rad = r.range(4.2, 6.2);
      nests.push({ id: nid++, biome: b, x, z, r: rad });
      land.circles.push({ x, z, r: rad });
    }
    guardianHome.push({ x: r.range(-8, 8), z: zs - 100 });
    const kinds = BIOMES[b].props;
    let tries = 0;
    while (props.filter((p) => p.biome === b).length < 20 && tries++ < 400) {
      const z = zs - r.range(10, WORLD.biomeLen - 10);
      const e = Math.min(land.wallEdge(z, -1), land.wallEdge(z, 1));
      const x = (r.chance(0.5) ? -1 : 1) * r.range(14, e - 3);
      if (nests.some((n) => Math.hypot(n.x - x, n.z - z) < n.r + 9)) continue;
      if (props.some((p) => Math.hypot(p.x - x, p.z - z) < 9)) continue;
      if (Math.abs(z - zs) < 10) continue;
      const kind = r.pick(kinds);
      const s = r.range(0.8, 1.5) * (r.chance(0.12) ? 1.8 : 1);
      const collide = (COLLIDE[kind] ?? 0) * s;
      props.push({ biome: b, kind, x, z, s, rot: r.range(0, Math.PI * 2), collide });
      if (collide > 0) land.circles.push({ x, z, r: collide });
    }
  }
  return { docks, nests, props, guardianHome, gates };
}
