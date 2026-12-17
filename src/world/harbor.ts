// Safe Harbor: captains' docks (pens, coin buoy, lock bell, bubble boom, Current Mill), plaza with
// lighthouse, Boat Shop + Egg Market stalls, gift chest raft, leaderboard billboard.
import * as THREE from 'three';
import { WORLD } from '../core/config';
import { G, inked, jitter, merge, vcolMat, xf, type Part } from './toon';
import { DOCK, HARBOR_SPOTS, dockToWorld, type DockSpot } from './layout';

const WOOD = 0xb07a45, WOOD_D = 0x7a5230, WOOD_L = 0xd6a46a, ROPE = 0xe8d6a8;

export interface DockVisual {
  spot: DockSpot;
  group: THREE.Group;
  penAnchors: THREE.Vector3[];
  penHolders: THREE.Group[];
  penRims: THREE.Mesh[];
  coin: THREE.Group; coinPos: THREE.Vector3;
  bell: THREE.Group; bellPos: THREE.Vector3; bellGlow: THREE.Mesh;
  boom: THREE.Mesh; boomU: Record<string, THREE.IUniform>;
  wheel: THREE.Group; rollers: THREE.Group[]; current: THREE.Mesh; currentU: Record<string, THREE.IUniform>;
  millCenter: THREE.Vector3; signPos: THREE.Vector3; namePos: THREE.Vector3;
  flagU?: unknown;
}

const curtainMat = (color: number) => {
  const u = { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uOn: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime, uOn; varying vec2 vUv; varying vec3 vW;
      void main(){ float b = 0.5 + 0.5 * sin(vW.z * 2.0 + vW.y * 3.0 - uTime * 4.0);
        float bub = step(0.93, fract(sin(dot(floor(vec2(vW.z * 3.0, vW.y * 3.0 - uTime * 2.0)), vec2(12.9898,78.233))) * 43758.5453));
        float a = uOn * (0.25 + 0.25 * b + bub * 0.5) * smoothstep(1.0, 0.7, vUv.y) ;
        if (a < 0.02) discard; gl_FragColor = vec4(uColor + bub * 0.4, a);
        #include <colorspace_fragment>
      }`,
  });
  return { m, u };
};

export function buildDock(spot: DockSpot, color: number, roof: number): DockVisual {
  const g = new THREE.Group();
  g.position.set(spot.side * spot.edge, 0, spot.z);
  if (spot.side > 0) g.scale.x = -1;
  const Y = 1.2;
  const parts: Part[] = [];
  const deck = (u0: number, u1: number, v0: number, v1: number) => {
    const n = Math.max(1, Math.round((v1 - v0) / 1.2));
    for (let i = 0; i < n; i++) {
      const a = v0 + (i / n) * (v1 - v0), b = v0 + ((i + 1) / n) * (v1 - v0);
      parts.push({ g: xf(G.box(u1 - u0, 0.4, b - a - 0.06), [(u0 + u1) / 2, Y - 0.2, (a + b) / 2]), c: i % 3 === 0 ? WOOD_L : i % 3 === 1 ? WOOD : 0xc48d55 });
    }
    for (let u = u0 + 1; u < u1; u += 4.5) for (const v of [v0 + 0.6, v1 - 0.6]) parts.push({ g: xf(G.cyl(0.32, 0.36, 5, 6), [u, Y - 2.8, v]), c: WOOD_D });
  };
  deck(-6, DOCK.deckU[1], -DOCK.halfV, DOCK.halfV);
  deck(DOCK.basinU[0], DOCK.pierLen, -DOCK.halfV, -DOCK.basinHalfV);
  deck(DOCK.basinU[0], DOCK.pierLen, DOCK.basinHalfV, DOCK.halfV);
  // rope rails on pier outer edges
  for (const v of [-DOCK.halfV + 0.3, DOCK.halfV - 0.3]) {
    for (let u = DOCK.basinU[0]; u <= DOCK.pierLen; u += 3.1) parts.push({ g: xf(G.cyl(0.12, 0.12, 1.2, 5), [u, Y + 0.6, v]), c: WOOD_D });
    parts.push({ g: xf(G.cyl(0.05, 0.05, DOCK.pierLen - DOCK.basinU[0], 4), [(DOCK.pierLen + DOCK.basinU[0]) / 2, Y + 1.05, v], [0, 0, Math.PI / 2]), c: ROPE });
  }
  // pier-end mooring bollards
  for (const v of [-DOCK.basinHalfV - 0.6, DOCK.basinHalfV + 0.6]) parts.push({ g: xf(G.cyl(0.35, 0.45, 0.8, 7), [DOCK.pierLen - 0.8, Y + 0.4, v]), c: 0x3a4250 });
  // shack
  parts.push({ g: xf(G.box(4.2, 3.6, 9), [-3.2, Y + 1.8, 0]), c: color });
  parts.push({ g: xf(G.box(4.4, 0.3, 9.2), [-3.2, Y + 0.15, 0]), c: WOOD_D });
  const roofG = new THREE.CylinderGeometry(3.4, 3.4, 10, 3, 1);
  parts.push({ g: xf(roofG, [-3.2, Y + 4.4, 0], [Math.PI / 2, 0, Math.PI / 2], [1, 1, 0.75]), c: roof });
  parts.push({ g: xf(G.box(0.1, 2.0, 1.4), [-1.08, Y + 1.0, 0]), c: WOOD_D });
  for (const v of [-2.8, 2.8]) parts.push({ g: xf(G.box(0.1, 1.0, 1.0), [-1.08, Y + 2.0, v]), c: 0x9ad8ff });
  parts.push({ g: xf(G.cyl(0.08, 0.08, 4, 5), [-3.2, Y + 7.4, 3.6]), c: WOOD_D });
  // pens
  const penAnchors: THREE.Vector3[] = [];
  for (const [u, v] of DOCK.pens) {
    parts.push({ g: xf(G.cyl(1.55, 1.7, 0.35, 10), [u, Y + 0.17, v]), c: 0xf2e6d0 });
    penAnchors.push(new THREE.Vector3(...worldOf(spot, u, Y + 0.4, v)));
  }
  // mill housing + rails
  const M = DOCK.mill;
  parts.push({ g: xf(G.box(9, 6, 6), [M.u - 5.5, 3, M.v1 + 3]), c: WOOD });
  parts.push({ g: xf(G.box(10, 0.4, 7), [M.u - 5.5, 6.2, M.v1 + 3]), c: roof });
  parts.push({ g: xf(G.box(M.rail * 2 + 1.6, 1.6, 6), [M.u, 0.8, M.v1 + 3]), c: WOOD_D });
  for (const s of [-1, 1]) {
    parts.push({ g: xf(G.cyl(0.55, 0.55, M.v1 - M.v0, 8), [M.u + s * M.rail, 0.35, (M.v0 + M.v1) / 2], [Math.PI / 2, 0, 0]), c: WOOD_D });
    for (let v = M.v0 + 1; v < M.v1; v += 3) parts.push({ g: xf(G.cyl(0.25, 0.3, 2.4, 5), [M.u + s * M.rail, 0.3, v]), c: WOOD });
  }
  const body = new THREE.Mesh(merge(parts), vcolMat());
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // pen rims (owner colour) + holders
  const penRims: THREE.Mesh[] = [];
  const penHolders: THREE.Group[] = [];
  for (const [u, v] of DOCK.pens) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 4, 16), new THREE.MeshBasicMaterial({ color }));
    rim.rotation.x = Math.PI / 2; rim.position.set(u, Y + 0.36, v);
    g.add(rim); penRims.push(rim);
    const h = new THREE.Group(); h.position.set(u, Y + 0.38, v); g.add(h); penHolders.push(h);
  }

  // coin buoy
  const coin = new THREE.Group();
  coin.add(inked(merge([
    { g: xf(G.cyl(1.0, 1.3, 1.4, 10), [0, 0.2, 0]), c: 0xffffff },
    { g: xf(G.cyl(1.05, 1.05, 0.35, 10), [0, 0.55, 0]), c: color },
    { g: xf(G.cyl(0.12, 0.12, 1.4, 5), [0, 1.5, 0]), c: 0x3a4250 },
  ]), vcolMat(), 0.03));
  const disc = inked(merge([{ g: xf(G.cyl(0.85, 0.85, 0.2, 14), [0, 0, 0], [Math.PI / 2, 0, 0]), c: 0xffc93c }, { g: xf(G.box(0.25, 0.9, 0.24), [0, 0, 0]), c: 0xf0a800 }]), vcolMat({ emissive: 0x332200 }), 0.03);
  disc.position.y = 2.7; disc.name = 'disc';
  coin.add(disc);
  const coinPos = new THREE.Vector3(...worldOf(spot, DOCK.coin[0], 0, DOCK.coin[1]));
  coin.position.copy(coinPos);

  // lock bell
  const bell = new THREE.Group();
  bell.add(inked(merge([
    { g: xf(G.cyl(1.3, 1.4, 0.5, 8), [0, 0.1, 0]), c: WOOD },
    { g: xf(G.box(0.15, 2.2, 0.15), [-0.8, 1.3, 0]), c: WOOD_D }, { g: xf(G.box(0.15, 2.2, 0.15), [0.8, 1.3, 0]), c: WOOD_D },
    { g: xf(G.box(1.9, 0.2, 0.3), [0, 2.4, 0]), c: WOOD_D },
    { g: xf(G.cyl(0.25, 0.6, 0.8, 8), [0, 1.85, 0]), c: 0xc0c8d8 },
  ]), vcolMat(), 0.03));
  const bellGlow = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 4, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  bellGlow.rotation.x = Math.PI / 2; bellGlow.position.y = 0.4;
  bell.add(bellGlow);
  const bellPos = new THREE.Vector3(...worldOf(spot, DOCK.bell[0], 0, DOCK.bell[1]));
  bell.position.copy(bellPos);

  // bubble boom across the basin mouth
  const { m: bm, u: boomU } = curtainMat(color);
  const boom = new THREE.Mesh(new THREE.PlaneGeometry(DOCK.basinHalfV * 2, 7), bm);
  boom.rotation.y = Math.PI / 2; boom.position.set(DOCK.pierLen + 0.4, 3, 0);
  g.add(boom);

  // waterwheel in the mill house, facing the channel
  const wheel = new THREE.Group();
  const wp: Part[] = [{ g: xf(G.cyl(0.4, 0.4, 2.2, 8), [0, 0, 0], [0, 0, Math.PI / 2]), c: 0x3a4250 }];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; wp.push({ g: xf(G.box(2.0, 0.18, 1.3), [0, Math.cos(a) * 2.6, Math.sin(a) * 2.6], [a, 0, 0]), c: i % 2 ? WOOD_L : color }); wp.push({ g: xf(G.box(0.2, 2.6, 0.2), [0, Math.cos(a) * 1.3, Math.sin(a) * 1.3], [a, 0, 0]), c: WOOD_D }); }
  wheel.add(inked(merge(wp), vcolMat(), 0.03));
  wheel.position.set(M.u, 2.2, M.v1 - 0.6);
  g.add(wheel);
  const rollers: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const r = new THREE.Group(); r.position.set(M.u + s * M.rail, 1.0, (M.v0 + M.v1) / 2);
    const rp: Part[] = [];
    for (let i = 0; i < 6; i++) rp.push({ g: xf(G.box(0.18, 0.18, M.v1 - M.v0 - 1), [0, Math.cos(i) * 0.32, Math.sin(i) * 0.32]), c: i % 2 ? color : 0xffffff });
    r.add(new THREE.Mesh(merge(rp), vcolMat()));
    g.add(r); rollers.push(r);
  }
  const currentU = { uTime: { value: 0 }, uOn: { value: 0.3 }, uColor: { value: new THREE.Color(0xffffff) } };
  const current = new THREE.Mesh(new THREE.PlaneGeometry(M.rail * 2 - 1.4, M.v1 - M.v0), new THREE.ShaderMaterial({
    uniforms: currentU, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime, uOn; uniform vec3 uColor; varying vec2 vUv;
      void main(){ float chev = fract(vUv.y * 5.0 + abs(vUv.x - 0.5) * 1.4 + uTime * (0.4 + uOn * 1.6));
        float a = step(0.78, chev) * (0.25 + 0.55 * uOn) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        if (a < 0.02) discard; gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  }));
  current.rotation.x = -Math.PI / 2; current.position.set(M.u, 0.45, (M.v0 + M.v1) / 2);
  g.add(current);

  const millCenter = new THREE.Vector3(...worldOf(spot, M.u, 0, (M.v0 + M.v1) / 2 + 2));
  const signPos = new THREE.Vector3(...worldOf(spot, M.u, 7.5, M.v1 + 0.2));
  const namePos = new THREE.Vector3(...worldOf(spot, -3.2, 8.6, 0));
  return { spot, group: g, penAnchors, penHolders, penRims, coin, coinPos, bell, bellPos, bellGlow, boom, boomU, wheel, rollers, current, currentU, millCenter, signPos, namePos };
}

function worldOf(spot: DockSpot, u: number, y: number, v: number): [number, number, number] {
  const [x, z] = dockToWorld(spot, u, v);
  return [x, y, z];
}

export interface Ring { mesh: THREE.Mesh; pos: THREE.Vector3; color: number }
function ring(x: number, z: number, color: number, r = 5): Ring {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.28, 6, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  mesh.rotation.x = Math.PI / 2; mesh.position.set(x, 0.35, z);
  return { mesh, pos: new THREE.Vector3(x, 0, z), color };
}

function stall(c1: number, c2: number, z: number, face: 1 | -1): THREE.Mesh {
  const parts: Part[] = [
    { g: xf(G.box(7, 1.2, 2.2), [0, 1.8, 0]), c: WOOD },
    { g: xf(G.box(7.3, 0.2, 2.5), [0, 2.45, 0]), c: WOOD_D },
  ];
  for (const x of [-3.3, 3.3]) parts.push({ g: xf(G.box(0.3, 4.4, 0.3), [x, 3.0, face * 1.4]), c: WOOD_D }, { g: xf(G.box(0.3, 4.4, 0.3), [x, 3.0, -face * 1.0]), c: WOOD_D });
  for (let i = 0; i < 7; i++) parts.push({ g: xf(G.box(1.0, 0.25, 3.8), [-3 + i, 5.25 - Math.abs(i - 3) * 0.0, face * 0.3], [face * 0.35, 0, 0]), c: i % 2 ? c1 : c2 });
  for (let i = 0; i < 7; i++) parts.push({ g: xf(G.cone(0.5, 0.6, 3), [-3 + i, 4.45, face * 2.05], [face * Math.PI, 0, 0]), c: i % 2 ? c1 : c2 });
  const m = new THREE.Mesh(merge(parts), vcolMat());
  m.position.set(0, 0, z); m.castShadow = true;
  return m;
}

export interface HarborVisual {
  group: THREE.Group;
  shopRing: Ring; marketRing: Ring; giftRing: Ring;
  chestLid: THREE.Group; chestPos: THREE.Vector3;
  beam: THREE.Mesh;
  board: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture };
}

export function buildHarbor(): HarborVisual {
  const group = new THREE.Group();
  const P = HARBOR_SPOTS.plaza;
  const parts: Part[] = [
    { g: xf(jitter(G.cyl(P.r, P.r + 1.5, 5, 12), 0.4, 3), [P.x, -1.5, P.z]), c: 0xb8a890 },
    { g: xf(jitter(G.cyl(P.r - 0.3, P.r, 0.6, 12), 0.2, 4), [P.x, 1.1, P.z]), c: 0x86d65b },
  ];
  // lighthouse
  for (let i = 0; i < 6; i++) parts.push({ g: xf(G.cyl(2.2 - i * 0.18, 2.35 - i * 0.18, 3, 10), [P.x, 2.9 + i * 3, P.z]), c: i % 2 ? 0xffffff : 0xff6f59 });
  parts.push({ g: xf(G.cyl(1.9, 1.9, 0.4, 10), [P.x, 19.6, P.z]), c: 0x123047 });
  parts.push({ g: xf(G.cone(1.9, 2.2, 10), [P.x, 23.3, P.z]), c: 0xff6f59 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push({ g: xf(G.box(0.2, 2.2, 0.2), [P.x + Math.cos(a) * 1.6, 21, P.z + Math.sin(a) * 1.6]), c: 0x123047 }); }
  // boardwalks to shop / market
  const S = HARBOR_SPOTS;
  for (const [z0, z1] of [[P.z + P.r - 2, S.shopRing.z - 7], [S.marketRing.z + 7, P.z - P.r + 2]] as const) {
    const n = Math.round((z1 - z0) / 1.1);
    for (let i = 0; i < n; i++) parts.push({ g: xf(G.box(5, 0.35, 1.0), [0, 1.0, z0 + (i + 0.5) * ((z1 - z0) / n)]), c: i % 2 ? WOOD : WOOD_L });
    for (let z = z0 + 1; z < z1; z += 3.5) for (const x of [-2.2, 2.2]) parts.push({ g: xf(G.cyl(0.25, 0.3, 4, 6), [x, -1, z]), c: WOOD_D });
  }
  const body = new THREE.Mesh(merge(parts), vcolMat());
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2, 10), new THREE.MeshBasicMaterial({ color: 0xfff3a0 }));
  glass.position.set(P.x, 21, P.z); group.add(glass);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  beam.geometry.translate(0, -20, 0); beam.geometry.rotateZ(Math.PI / 2);
  const beamPivot = new THREE.Group(); beamPivot.position.set(P.x, 21, P.z); beamPivot.add(beam); group.add(beamPivot);

  group.add(stall(0x16b5a5, 0xffffff, S.shopRing.z - 7.5, -1));
  const mk = stall(0xff6f59, 0xffffff, S.marketRing.z + 7.5, 1); group.add(mk);
  // egg crates at the market
  const crates: Part[] = [];
  for (let i = 0; i < 3; i++) {
    crates.push({ g: xf(G.box(1.4, 0.9, 1.1), [-2.2 + i * 2.2, 1.65, S.marketRing.z + 6.0]), c: WOOD_L });
    for (let k = 0; k < 3; k++) crates.push({ g: xf(G.sph(0.32, 7, 6), [-2.6 + i * 2.2 + k * 0.4, 2.25, S.marketRing.z + 6.0], [0, 0, 0], [1, 1.3, 1]), c: [0xfff0c9, 0xffc2d8, 0xc9f29b][i] });
  }
  group.add(new THREE.Mesh(merge(crates), vcolMat()));
  // display boat at the shop
  const shopRing = ring(S.shopRing.x, S.shopRing.z, 0x16e0c8);
  const marketRing = ring(S.marketRing.x, S.marketRing.z, 0xff8a6a);
  group.add(shopRing.mesh, marketRing.mesh);

  // gift chest raft
  const gpos = new THREE.Vector3(S.gift.x, 0, S.gift.z);
  const raft: Part[] = [];
  for (let i = 0; i < 5; i++) raft.push({ g: xf(G.cyl(0.4, 0.4, 5, 7), [-1.6 + i * 0.8, 0.2, 0], [Math.PI / 2, 0, 0]), c: i % 2 ? WOOD : WOOD_L });
  raft.push({ g: xf(G.box(2.4, 1.2, 1.6), [0, 1.2, 0]), c: 0xd9483a }, { g: xf(G.box(2.5, 0.25, 1.7), [0, 1.2, 0]), c: 0xffc93c }, { g: xf(G.box(0.4, 0.5, 0.2), [0, 1.3, -0.85]), c: 0xffc93c });
  const chest = inked(merge(raft), vcolMat(), 0.04);
  chest.position.copy(gpos);
  group.add(chest);
  const chestLid = new THREE.Group(); chestLid.position.set(gpos.x, 1.8, gpos.z + 0.8);
  const lid = inked(merge([{ g: xf(G.cyl(0.85, 0.85, 2.4, 8, ), [0, 0, -0.8], [0, 0, Math.PI / 2], [1, 1, 1]), c: 0xd9483a }, { g: xf(G.box(2.5, 0.2, 0.2), [0, 0.0, -0.8]), c: 0xffc93c }]), vcolMat(), 0.04);
  lid.scale.set(1, 0.6, 1); chestLid.add(lid);
  group.add(chestLid);
  const giftRing = ring(gpos.x, gpos.z, 0xffd84f, 4.5);
  group.add(giftRing.mesh);

  // leaderboard on the back wall
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 384;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const frame = inked(merge([{ g: xf(G.box(30, 23, 1), [0, 0, 0]), c: 0x123047 }, { g: xf(G.box(31, 1.5, 1.4), [0, 12, 0]), c: 0xffc93c }]), vcolMat(), 0.05);
  frame.position.set(-38, 26, WORLD.harborStart - 3);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(28, 21), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, -0.3, -0.55); screen.rotation.y = Math.PI;
  frame.add(screen);
  group.add(frame);

  return { group, shopRing, marketRing, giftRing, chestLid, chestPos: gpos, beam: beamPivot as unknown as THREE.Mesh, board: { canvas, tex } };
}
