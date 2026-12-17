// Procedural boats. Every boat: toon hull, ink outline, captain, and its own animated rig.
// Local space: bow at -z, starboard +x, waterline y=0.
import * as THREE from 'three';
import type { BoatId } from '../data/boats';
import { G, inked, merge, vcolMat, xf, type Part } from '../world/toon';
import { Captain, type CaptainLook, type Pose } from './captain';
import { clothGeometry, clothMaterial, type ClothUniforms } from './cloth';
import { buildHull, type HullOpts } from './hull';

export interface Scheme { a: number; b: number; sail: number; sailB: number; flag: number }
export interface AnimCtx { t: number; dt: number; speed: number; sf: number; throttle: number; steer: number; yaw: number; lean: number; wind: number; charge: number; air: number }
export interface BoatModel {
  root: THREE.Group;
  captain: Captain;
  cargoAnchor: THREE.Vector3;
  cargoSpread: number;
  bow: [THREE.Vector3, THREE.Vector3];
  stern: THREE.Vector3;
  beam: number;
  smoke?: THREE.Vector3;
  rooster?: THREE.Vector3;
  sparkle?: boolean;
  splashes: THREE.Vector3[]; // local points that just hit the water this frame
  lift: (sf: number) => number;
  plane: number;
  update(c: AnimCtx): void;
}

const WOOD = 0x9a6a3f, WOOD_D = 0x6f4a2a, WOOD_L = 0xc8955a, ROPE = 0xe8d6a8, IRON = 0x3a4250, GOLD = 0xffc93c;
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function mesh(parts: Part[], outline = 0.03): THREE.Mesh {
  const m = inked(merge(parts), vcolMat(), outline);
  m.castShadow = true;
  return m;
}

class Rig {
  root = new THREE.Group();
  cloths: ClothUniforms[] = [];
  flags: ClothUniforms[] = [];
  updaters: ((c: AnimCtx) => void)[] = [];
  splashes: THREE.Vector3[] = [];
  billowSign = 1;
  add(o: THREE.Object3D, p?: [number, number, number]) { if (p) o.position.set(...p); this.root.add(o); return o; }
  sail(w: number, h: number, shape: 'tri' | 'rect' | 'trap', pattern: (u: number, v: number) => number, mode: number, glow = false) {
    const { mat, u } = clothMaterial(mode, glow);
    const m = new THREE.Mesh(clothGeometry(w, h, shape, pattern), mat);
    m.castShadow = !glow;
    (mode === 2 ? this.flags : this.cloths).push(u);
    if (mode === 1) u.uBillow.value = -0.6;
    return m;
  }
  flag(w: number, h: number, c1: number, c2: number) {
    return this.sail(w, h, 'rect', (u, v) => ((v > 0.5) !== (u > 0.5) ? c1 : c2), 2);
  }
  animateCloth(c: AnimCtx, square: boolean) {
    // sails swap sides (tack) when you turn: smooth sign change
    const target = c.steer > 0.25 ? -1 : c.steer < -0.25 ? 1 : this.billowSign;
    this.billowSign += (target - this.billowSign) * Math.min(1, c.dt * 2.5);
    for (const u of this.cloths) {
      u.uTime.value = c.t;
      const mag = 0.18 + 0.75 * c.sf * c.wind;
      u.uBillow.value = square || u.uMode.value === 1 ? -mag * 1.1 : mag * this.billowSign;
      u.uFlutter.value = 0.15 + (1 - c.sf) * 0.5;
    }
    for (const u of this.flags) { u.uTime.value = c.t; u.uFlutter.value = 0.35 + c.sf * 0.5; }
  }
}

function captainOn(rig: Rig, look: CaptainLook, pose: Pose, p: [number, number, number], ry = 0): Captain {
  const cap = new Captain(look, pose);
  cap.root.position.set(...p);
  cap.root.rotation.y = ry;
  rig.root.add(cap.root);
  return cap;
}

function wheel(r = 0.45): THREE.Group {
  const g = new THREE.Group();
  const parts: Part[] = [{ g: xf(G.tor(r, 0.05, 4, 10), [0, 0, 0]), c: WOOD_D }, { g: G.cyl(0.08, 0.08, 0.12, 6).rotateX(Math.PI / 2), c: GOLD }];
  for (let i = 0; i < 4; i++) parts.push({ g: xf(G.cyl(0.03, 0.03, r * 2.4, 4), [0, 0, 0], [0, 0, (i * Math.PI) / 4]), c: WOOD });
  g.add(mesh(parts, 0.015));
  return g;
}

function oar(len: number, blade = 0x9a6a3f): THREE.Mesh {
  return mesh([
    { g: xf(G.cyl(0.05, 0.05, len, 5), [len / 2, 0, 0], [0, 0, Math.PI / 2]), c: WOOD_L },
    { g: xf(G.box(0.7, 0.05, 0.28), [len - 0.2, 0, 0]), c: blade },
  ], 0.012);
}

/** Bank of rowing oars. Returns updater that also records blade splashes. */
function oarBank(rig: Rig, pivots: [number, number, number][], len: number, blade: number, amp = 0.5, rate = 1) {
  const groups = pivots.map(([x, y, z]) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const o = oar(len, blade);
    if (x < 0) o.rotation.y = Math.PI;
    g.add(o);
    rig.root.add(g);
    return { g, side: Math.sign(x) || 1, len };
  });
  let phase = 0, prevC = 1;
  const tip = new THREE.Vector3();
  return (c: AnimCtx) => {
    const effort = Math.max(Math.abs(c.throttle), c.sf * 0.6);
    phase += c.dt * (1.2 + 4.2 * effort) * rate;
    const s = Math.sin(phase), co = Math.cos(phase);
    const a = co * amp * (0.35 + 0.65 * Math.min(1, effort + 0.2)) * (c.throttle < -0.1 ? -1 : 1);
    const b = -0.12 - 0.24 * s;
    for (const o of groups) {
      o.g.rotation.set(0, o.side * a, o.side * b);
    }
    // catch: sin crosses from negative to positive -> blades enter the water
    if (prevC <= 0 && s > 0 && effort > 0.15) {
      for (const o of groups) {
        tip.set(o.side * o.len * 0.92, -0.5, 0).applyEuler(o.g.rotation).add(o.g.position);
        rig.splashes.push(tip.clone());
      }
    }
    prevC = s;
    return phase;
  };
}

function hullMesh(o: HullOpts) {
  const h = buildHull(o);
  const m = inked(h.geo, vcolMat(), 0.035);
  m.castShadow = true;
  return { mesh: m, info: h };
}

type Builder = (s: Scheme, look: CaptainLook) => BoatModel;

const base = (rig: Rig, cap: Captain, extra: Partial<BoatModel>): BoatModel => ({
  root: rig.root, captain: cap, cargoAnchor: new THREE.Vector3(0, 0.6, 0.5), cargoSpread: 0.8,
  bow: [new THREE.Vector3(-0.8, 0.1, -2), new THREE.Vector3(0.8, 0.1, -2)], stern: new THREE.Vector3(0, 0, 2),
  beam: 2, splashes: rig.splashes, lift: () => 0, plane: 0.02,
  update: (c) => { for (const u of rig.updaters) u(c); },
  ...extra,
});

// ---------------------------------------------------------------- boats
const raft: Builder = (s, look) => {
  const rig = new Rig();
  const logs: Part[] = [];
  for (let i = 0; i < 5; i++) {
    const x = -1.2 + i * 0.6;
    logs.push({ g: xf(G.cyl(0.32, 0.32, 4.4 - (i % 2) * 0.4, 7), [x, 0.12, 0], [Math.PI / 2, 0, 0]), c: i % 2 ? WOOD : WOOD_L });
    logs.push({ g: xf(G.cyl(0.33, 0.33, 0.05, 7), [x, 0.12, -2.2 + (i % 2) * 0.2], [Math.PI / 2, 0, 0]), c: 0xe8c08a });
  }
  for (const z of [-1.4, 1.4]) logs.push({ g: xf(G.box(3.4, 0.14, 0.3), [0, 0.45, z]), c: WOOD_D });
  logs.push({ g: xf(G.cyl(0.07, 0.09, 3.6, 5), [0, 2.2, -0.6]), c: WOOD_D });
  logs.push({ g: xf(G.cyl(0.32, 0.32, 0.7, 8), [0.9, 0.8, 0.9]), c: 0xb07a45 });
  logs.push({ g: xf(G.cyl(0.33, 0.33, 0.06, 8), [0.9, 0.95, 0.9]), c: IRON });
  const body = mesh(logs);
  rig.add(body);
  const sail = rig.sail(1.9, 1.9, 'rect', (u, v) => ((Math.floor(u * 3) + Math.floor(v * 3)) % 3 === 0 ? 0xe8d8b0 : (Math.floor(u * 3) + Math.floor(v * 3)) % 3 === 1 ? s.sail : 0xd8b890), 1);
  sail.position.set(-0.95, 1.4, -0.55);
  rig.add(sail);
  const fl = rig.flag(0.6, 0.35, s.flag, 0xffffff); fl.position.set(0, 3.7, -0.6); rig.add(fl);
  const cap = captainOn(rig, look, 'tiller', [0, 0.55, 1.2]);
  const tiller = mesh([{ g: xf(G.cyl(0.04, 0.04, 2.2, 4), [0, 0, 1.0], [Math.PI / 2 - 0.3, 0, 0]), c: WOOD_L }, { g: xf(G.box(0.08, 0.5, 0.4), [0, -0.3, 2.0]), c: WOOD }], 0.01);
  tiller.position.set(0, 0.7, 1.3); rig.add(tiller);
  rig.updaters.push((c) => {
    rig.animateCloth(c, true);
    body.rotation.z = Math.sin(c.t * 2.1) * 0.03;
    body.rotation.x = Math.sin(c.t * 1.7 + 1) * 0.02;
    tiller.rotation.y = -c.steer * 0.5;
    cap.update(c.dt, c.t, c.steer, c.lean, 0);
  });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(-0.6, 0.55, 0.5), bow: [new THREE.Vector3(-1.1, 0.1, -2.2), new THREE.Vector3(1.1, 0.1, -2.2)], stern: new THREE.Vector3(0, 0, 2.2), beam: 3 });
};

const rowboat: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull } = hullMesh({ len: 4.8, beam: 1.8, depth: 0.45, free: 0.45, sheer: 0.35, bowFine: 0.65, sternW: 0.55, colors: { top: s.a, stripe: 0xffffff, bottom: s.b, deck: WOOD_L, rail: WOOD } });
  rig.add(hull);
  rig.add(mesh([
    { g: xf(G.box(1.6, 0.08, 0.35), [0, 0.42, 0.2]), c: WOOD },
    { g: xf(G.box(1.2, 0.08, 0.35), [0, 0.42, -1.2]), c: WOOD },
    { g: xf(G.box(1.3, 0.08, 0.4), [0, 0.45, 1.7]), c: WOOD },
    { g: xf(G.cyl(0.03, 0.03, 0.6, 4), [0, 0.95, -2.2]), c: IRON },
    { g: xf(G.box(0.22, 0.26, 0.22), [0, 1.3, -2.2]), c: GOLD },
  ]));
  const row = oarBank(rig, [[-0.85, 0.62, 0.15], [0.85, 0.62, 0.15]], 2.6, s.b, 0.6);
  const cap = captainOn(rig, look, 'row', [0, 0.35, 0.55], Math.PI);
  rig.updaters.push((c) => { const ph = row(c); cap.update(c.dt, c.t, c.steer, c.lean, ph); });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, 0.5, 1.6), cargoSpread: 0.5, bow: [new THREE.Vector3(-0.5, 0.1, -2.2), new THREE.Vector3(0.5, 0.1, -2.2)], stern: new THREE.Vector3(0, 0, 2.3), beam: 1.8 });
};

const sloop: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 7.2, beam: 2.5, depth: 0.75, free: 0.6, sheer: 0.4, bowFine: 0.95, sternW: 0.6, colors: { top: s.a, stripe: GOLD, bottom: s.b, deck: WOOD_L, rail: 0xffffff } });
  rig.add(hull);
  const mz = -0.9, H = 7.5, dy = info.deckY(0.6);
  rig.add(mesh([
    { g: xf(G.cyl(0.08, 0.11, H, 6), [0, dy + H / 2, mz]), c: 0xf2e6c8 },
    { g: xf(G.box(1.3, 0.6, 1.8), [0, dy + 0.25, 0.9]), c: 0xffffff },
    { g: xf(G.box(1.4, 0.1, 1.9), [0, dy + 0.58, 0.9]), c: s.b },
    { g: xf(G.cyl(0.12, 0.12, 0.03, 8), [0.66, dy + 0.3, 0.6], [0, 0, Math.PI / 2]), c: 0x7ad8ff },
    { g: xf(G.cyl(0.12, 0.12, 0.03, 8), [-0.66, dy + 0.3, 0.6], [0, 0, Math.PI / 2]), c: 0x7ad8ff },
    { g: xf(G.cyl(0.02, 0.02, Math.hypot(H, 3.0), 3), [0, dy + H / 2, mz - 1.5], [-Math.atan2(3.0, H), 0, 0]), c: ROPE },
  ]));
  // boom + mainsail swing together
  const boom = new THREE.Group(); boom.position.set(0, dy + 0.9, mz); rig.add(boom);
  boom.add(mesh([{ g: xf(G.cyl(0.06, 0.06, 3.6, 5), [0, 0, 1.8], [Math.PI / 2, 0, 0]), c: 0xf2e6c8 }], 0.01));
  const main = rig.sail(3.4, H - 1.4, 'tri', (u, v) => (v < 0.12 ? s.sailB : u > 0.85 ? s.sailB : s.sail), 0);
  main.rotation.y = -Math.PI / 2; boom.add(main);
  const jibG = new THREE.Group(); jibG.position.set(0, dy + 0.2, -3.2); jibG.rotation.x = Math.atan2(2.3, H - 1.0); rig.add(jibG);
  const jib = rig.sail(1.8, H - 1.6, 'tri', (u) => (u > 0.8 ? s.sailB : s.sail), 0); jib.rotation.y = -Math.PI / 2; jibG.add(jib);
  const fl = rig.flag(0.9, 0.3, s.flag, s.flag); fl.position.set(0, dy + H + 0.05, mz); rig.add(fl);
  const cap = captainOn(rig, look, 'tiller', [0, dy - 0.1, 2.4]);
  rig.updaters.push((c) => {
    rig.animateCloth(c, false);
    boom.rotation.y = -rig.billowSign * (0.25 + 0.25 * (1 - c.sf)) + Math.sin(c.t * 0.9) * 0.04;
    jibG.rotation.y = -rig.billowSign * 0.12;
    cap.update(c.dt, c.t, c.steer, c.lean, 0);
  });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, dy + 0.1, -2.0), bow: [new THREE.Vector3(-0.6, 0.1, -3.2), new THREE.Vector3(0.6, 0.1, -3.2)], stern: new THREE.Vector3(0, 0, 3.4), beam: 2.5 });
};

const steamer: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 8.4, beam: 3.0, depth: 0.6, free: 0.8, sheer: 0.25, bowFine: 0.7, sternW: 0.8, vee: 0.2, colors: { top: 0xffffff, stripe: s.a, bottom: s.b, deck: WOOD_L, rail: s.a } });
  rig.add(hull);
  const dy = info.deckY(0.5);
  const parts: Part[] = [
    { g: xf(G.box(2.2, 1.3, 3.6), [0, dy + 0.65, 0.6]), c: 0xfff6e6 },
    { g: xf(G.box(2.5, 0.14, 3.9), [0, dy + 1.35, 0.6]), c: s.a },
    { g: xf(G.box(1.6, 1.0, 1.6), [0, dy + 1.9, 1.2]), c: 0xfff6e6 },
    { g: xf(G.box(1.8, 0.12, 1.8), [0, dy + 2.45, 1.2]), c: s.a },
    { g: xf(G.cyl(0.42, 0.48, 2.4, 10), [0, dy + 2.6, -0.4]), c: 0xd94f3f },
    { g: xf(G.cyl(0.5, 0.5, 0.35, 10), [0, dy + 3.75, -0.4]), c: 0x2a2a35 },
  ];
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) parts.push({ g: xf(G.box(0.05, 0.42, 0.5), [sx * 1.11, dy + 0.75, -0.6 + i * 1.1]), c: 0x7ad8ff });
  for (const sx of [-1, 1]) parts.push({ g: xf(G.cyl(1.35, 1.35, 0.9, 12, ), [sx * 1.95, 0.75, 0.2], [0, 0, Math.PI / 2]).translate(0, 0, 0), c: s.a });
  rig.add(mesh(parts));
  // paddlewheels (outboard, half covered by housing)
  const wheels: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(sx * 2.0, 0.55, 0.2);
    const wp: Part[] = [{ g: xf(G.cyl(0.25, 0.25, 0.7, 8), [0, 0, 0], [0, 0, Math.PI / 2]), c: IRON }];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; wp.push({ g: xf(G.box(0.62, 0.08, 0.5), [0, Math.cos(a) * 1.05, Math.sin(a) * 1.05], [a, 0, 0]), c: i % 2 ? 0xd94f3f : WOOD_D }); wp.push({ g: xf(G.box(0.05, 1.1, 0.06), [0, Math.cos(a) * 0.55, Math.sin(a) * 0.55], [a, 0, 0]), c: IRON }); }
    wg.add(mesh(wp, 0.015));
    rig.add(wg); wheels.push(wg);
  }
  const cap = captainOn(rig, look, 'wheel', [0, dy + 1.45, 1.4]);
  const wh = wheel(0.35); wh.position.set(0, dy + 2.1, 0.75); rig.add(wh);
  const fl = rig.flag(0.8, 0.45, s.flag, 0xffffff); fl.position.set(0, dy + 3.2, 2.0); rig.add(fl);
  rig.add(mesh([{ g: xf(G.cyl(0.03, 0.03, 1.2, 4), [0, dy + 3.0, 2.0]), c: IRON }], 0.01));
  let ang = 0, last = 0;
  const splash = new THREE.Vector3();
  rig.updaters.push((c) => {
    rig.animateCloth(c, true);
    ang -= c.dt * (Math.abs(c.speed) / 1.05 + Math.abs(c.throttle) * 1.5) * (c.speed < -0.2 ? -1 : 1);
    for (const w of wheels) w.rotation.x = ang;
    if (Math.floor(ang / (Math.PI / 4)) !== last) {
      last = Math.floor(ang / (Math.PI / 4));
      for (const sx of [-1, 1]) rig.splashes.push(splash.set(sx * 2.1, -0.1, 0.9).clone());
    }
    wh.rotation.z = c.steer * 1.4;
    cap.update(c.dt, c.t, c.steer, c.lean, 0);
  });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, dy + 0.1, -2.6), cargoSpread: 0.9, smoke: new THREE.Vector3(0, dy + 4.0, -0.4), bow: [new THREE.Vector3(-0.7, 0.1, -3.8), new THREE.Vector3(0.7, 0.1, -3.8)], stern: new THREE.Vector3(0, 0, 4.0), beam: 3.6 });
};

const catamaran: Builder = (s, look) => {
  const rig = new Rig();
  const ho: HullOpts = { len: 8.4, beam: 0.95, depth: 0.55, free: 0.6, sheer: 0.35, bowFine: 1, sternW: 0.5, sections: 10, colors: { top: s.a, stripe: 0xffffff, bottom: s.b, deck: s.a, rail: 0xffffff } };
  for (const sx of [-1.7, 1.7]) { const { mesh: h } = hullMesh(ho); h.position.x = sx; rig.add(h); }
  const parts: Part[] = [
    { g: xf(G.box(3.6, 0.16, 0.25), [0, 0.75, -1.4]), c: 0xeaeaea },
    { g: xf(G.box(3.6, 0.16, 0.25), [0, 0.75, 2.2]), c: 0xeaeaea },
    { g: xf(G.cyl(0.09, 0.12, 9, 6), [0, 5.3, -0.4]), c: 0xeaeaea },
  ];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) parts.push({ g: xf(G.box(0.46, 0.04, 0.85), [-1.38 + j * 0.92, 0.78, -1.0 + i * 0.5 - 0.0], [0, 0, 0], [1, 1, 0.55]), c: (i + j) % 2 ? 0x2a3550 : s.b });
  rig.add(mesh(parts));
  const boom = new THREE.Group(); boom.position.set(0, 1.3, -0.4); rig.add(boom);
  boom.add(mesh([{ g: xf(G.cyl(0.06, 0.06, 3.2, 5), [0, 0, 1.6], [Math.PI / 2, 0, 0]), c: 0xeaeaea }], 0.01));
  const main = rig.sail(3.1, 8.4, 'tri', (u, v) => (Math.floor(v * 7) % 3 === 1 ? s.sailB : s.sail), 0); main.rotation.y = -Math.PI / 2; boom.add(main);
  const jibG = new THREE.Group(); jibG.position.set(0, 0.8, -3.9); jibG.rotation.x = Math.atan2(3.4, 8.6); rig.add(jibG);
  const jib = rig.sail(1.6, 8.6, 'tri', () => s.sailB, 0); jib.rotation.y = -Math.PI / 2; jibG.add(jib);
  for (const sx of [-1.7, 1.7]) { const f = rig.flag(0.7, 0.22, s.flag, s.flag); f.position.set(sx, 1.9, 3.6); rig.add(f); rig.add(mesh([{ g: xf(G.cyl(0.025, 0.025, 1.3, 4), [sx, 1.4, 3.6]), c: 0xeaeaea }], 0.01)); }
  const cap = captainOn(rig, look, 'tiller', [0.9, 0.8, 1.6]);
  rig.updaters.push((c) => {
    rig.animateCloth(c, false);
    boom.rotation.y = -rig.billowSign * (0.2 + 0.2 * (1 - c.sf));
    jibG.rotation.y = -rig.billowSign * 0.1;
    cap.update(c.dt, c.t, c.steer, c.lean, 0);
  });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(-0.6, 0.95, 0.5), cargoSpread: 1.0, bow: [new THREE.Vector3(-1.7, 0.1, -4), new THREE.Vector3(1.7, 0.1, -4)], stern: new THREE.Vector3(0, 0, 4.2), beam: 4.2 });
};

const longship: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 11, beam: 2.9, depth: 0.7, free: 0.75, sheer: 1.1, sternRise: 1.3, bowFine: 0.8, sternW: 0.15, sections: 16, colors: { top: WOOD, stripe: WOOD_D, bottom: WOOD_D, deck: WOOD_L, rail: s.a } });
  rig.add(hull);
  const dy = info.deckY(0.5);
  const parts: Part[] = [];
  // serpent prow + tail
  const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(0, info.deckY(1) - 0.2, -5.4), new THREE.Vector3(0, info.deckY(1) + 1.2, -6.0), new THREE.Vector3(0, info.deckY(1) + 2.3, -5.6)]);
  parts.push({ g: new THREE.TubeGeometry(neck, 8, 0.28, 6), c: s.a });
  const hy = info.deckY(1) + 2.4;
  parts.push({ g: xf(G.box(0.62, 0.55, 1.0), [0, hy, -5.95]), c: s.a });
  parts.push({ g: xf(G.box(0.5, 0.2, 0.7), [0, hy - 0.25, -6.5]), c: s.a });
  parts.push({ g: xf(G.cone(0.12, 0.5, 4), [-0.2, hy + 0.45, -5.6], [-0.5, 0, 0]), c: GOLD });
  parts.push({ g: xf(G.cone(0.12, 0.5, 4), [0.2, hy + 0.45, -5.6], [-0.5, 0, 0]), c: GOLD });
  parts.push({ g: xf(G.sph(0.1, 6, 4), [-0.32, hy + 0.08, -6.1]), c: 0xfff06a });
  parts.push({ g: xf(G.sph(0.1, 6, 4), [0.32, hy + 0.08, -6.1]), c: 0xfff06a });
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0, info.deckY(0) - 0.2, 5.3), new THREE.Vector3(0, info.deckY(0) + 1.3, 5.9), new THREE.Vector3(0, info.deckY(0) + 1.8, 5.2)]);
  parts.push({ g: new THREE.TubeGeometry(tail, 8, 0.22, 6), c: s.a });
  // shields
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) {
    const u = 0.22 + i * 0.1, z = info.zOf(u), x = sx * (info.halfBeam(u) + 0.05);
    parts.push({ g: xf(G.cyl(0.42, 0.42, 0.08, 10), [x, info.deckY(u) + 0.1, z], [0, 0, Math.PI / 2]), c: i % 2 ? s.b : 0xffffff });
    parts.push({ g: xf(G.cyl(0.12, 0.12, 0.1, 6), [x + sx * 0.04, info.deckY(u) + 0.1, z], [0, 0, Math.PI / 2]), c: GOLD });
  }
  parts.push({ g: xf(G.cyl(0.11, 0.14, 7.5, 6), [0, dy + 3.75, -0.3]), c: WOOD_D });
  parts.push({ g: xf(G.cyl(0.07, 0.07, 4.6, 5), [0, dy + 6.4, -0.3], [0, 0, Math.PI / 2]), c: WOOD_D });
  rig.add(mesh(parts));
  const sail = rig.sail(4.4, 4.6, 'rect', (u) => (Math.floor(u * 6) % 2 ? s.sail : s.sailB), 1);
  sail.position.set(-2.2, dy + 1.8, -0.3); rig.add(sail);
  const piv: [number, number, number][] = [];
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const u = 0.27 + i * 0.1; piv.push([sx * (info.halfBeam(u) - 0.05), info.deckY(u) - 0.1, info.zOf(u)]); }
  const row = oarBank(rig, piv, 3.0, s.a, 0.45, 0.9);
  const cap = captainOn(rig, look, 'tiller', [0, info.deckY(0.12) - 0.05, 3.9]);
  rig.updaters.push((c) => { rig.animateCloth(c, true); row(c); cap.update(c.dt, c.t, c.steer, c.lean, 0); });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, dy + 0.1, 1.6), cargoSpread: 0.9, bow: [new THREE.Vector3(-0.8, 0.1, -5), new THREE.Vector3(0.8, 0.1, -5)], stern: new THREE.Vector3(0, 0, 5.4), beam: 3 });
};

const speedboat: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 7.6, beam: 2.6, depth: 0.55, free: 0.75, sheer: 0.3, bowFine: 1, sternW: 0.92, vee: 1, colors: { top: s.a, stripe: s.b, bottom: 0xffffff, deck: 0xf2f2f2, rail: s.b } });
  rig.add(hull);
  const dy = info.deckY(0.5);
  const parts: Part[] = [
    { g: xf(G.box(1.9, 0.45, 0.5), [0, dy + 0.2, 0.9]), c: 0xf2f2f2 },
    { g: xf(G.box(0.7, 0.55, 0.7), [-0.5, dy + 0.25, 1.4]), c: s.b },
    { g: xf(G.box(0.7, 0.55, 0.7), [0.5, dy + 0.25, 1.4]), c: s.b },
    { g: xf(G.box(2.0, 0.06, 0.9), [0, dy + 0.65, 0.2], [-0.95, 0, 0]), c: 0xa8e6ff },
    { g: xf(G.box(0.6, 1.1, 0.7), [0, 0.35, 3.95]), c: IRON },
    { g: xf(G.box(0.7, 0.5, 0.8), [0, 1.05, 3.95]), c: s.b },
    { g: xf(G.box(0.12, 0.12, 3.4), [-0.65, dy - 0.15, -1.2]), c: 0xffffff },
    { g: xf(G.box(0.12, 0.12, 3.4), [0.65, dy - 0.15, -1.2]), c: 0xffffff },
  ];
  rig.add(mesh(parts));
  const prop = new THREE.Group(); prop.position.set(0, -0.35, 4.25);
  prop.add(mesh([0, 1, 2].map((i) => ({ g: xf(G.box(0.08, 0.5, 0.06), [0, 0.18, 0], [0, 0.4, 0]).rotateZ((i * Math.PI * 2) / 3), c: GOLD })), 0.01));
  rig.add(prop);
  const wh = wheel(0.3); wh.position.set(-0.5, dy + 0.75, 0.75); wh.rotation.x = -0.5; rig.add(wh);
  const cap = captainOn(rig, look, 'wheel', [-0.5, dy + 0.05, 1.35]);
  const fl = rig.flag(0.6, 0.3, s.flag, 0xffffff); fl.position.set(0, 1.6, 3.95); rig.add(fl);
  rig.updaters.push((c) => {
    rig.animateCloth(c, false);
    prop.rotation.z += c.dt * (10 + 60 * Math.abs(c.throttle));
    wh.rotation.z = c.steer * 1.5;
    cap.update(c.dt, c.t, c.steer, c.lean, 0);
  });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0.5, dy + 0.05, -1.6), cargoSpread: 0.6, plane: 0.13, rooster: new THREE.Vector3(0, 0.2, 4.4), bow: [new THREE.Vector3(-0.9, 0.1, -2.6), new THREE.Vector3(0.9, 0.1, -2.6)], stern: new THREE.Vector3(0, 0, 3.9), beam: 2.6 });
};

const galleon: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 15, beam: 4.6, depth: 1.2, free: 1.6, sheer: 0.8, sternRise: 2.2, bowFine: 0.7, sternW: 0.72, sections: 16, railH: 0.3, colors: { top: s.a, stripe: GOLD, bottom: WOOD_D, deck: WOOD_L, rail: WOOD_D } });
  rig.add(hull);
  const dy = info.deckY(0.5);
  const parts: Part[] = [
    { g: xf(G.box(3.6, 1.6, 3.2), [0, info.deckY(0.08) + 0.2, 5.6]), c: s.a },
    { g: xf(G.box(3.9, 0.2, 3.5), [0, info.deckY(0.08) + 1.05, 5.6]), c: GOLD },
    { g: xf(G.cyl(0.1, 0.14, 5, 6), [0, info.deckY(1) + 0.7, -8.6], [Math.PI / 2 - 0.35, 0, 0]), c: WOOD_D },
  ];
  for (let i = 0; i < 4; i++) parts.push({ g: xf(G.box(0.5, 0.55, 0.06), [-1.2 + i * 0.8, info.deckY(0.08) + 0.3, 7.22]), c: 0xfff06a });
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const u = 0.25 + i * 0.11; parts.push({ g: xf(G.box(0.08, 0.42, 0.5), [sx * (info.halfBeam(u) + 0.01), info.deckY(u) * 0.62, info.zOf(u)]), c: 0x1a1a22 }); }
  const masts = [{ z: -3.6, h: 12 }, { z: 0.6, h: 14 }, { z: 4.0, h: 10 }];
  for (const m of masts) {
    parts.push({ g: xf(G.cyl(0.15, 0.2, m.h, 6), [0, dy + m.h / 2, m.z]), c: WOOD_D });
    for (const yy of [0.42, 0.78]) parts.push({ g: xf(G.cyl(0.07, 0.07, 5.2 * (yy > 0.5 ? 0.8 : 1), 5), [0, dy + m.h * yy + 0.2, m.z], [0, 0, Math.PI / 2]), c: WOOD_D });
  }
  parts.push({ g: xf(G.cyl(0.55, 0.45, 0.5, 8), [0, dy + 14 * 0.88, 0.6]), c: WOOD });
  rig.add(mesh(parts, 0.04));
  rig.add(new THREE.Mesh(merge([0, 1].map((i) => ({ g: xf(G.box(0.3, 0.4, 0.3), [i ? 1.5 : -1.5, info.deckY(0.08) + 1.5, 7.0]), c: 0xfff3a0 }))), new THREE.MeshBasicMaterial({ vertexColors: true })));
  for (const m of masts) {
    for (const [yy, w] of [[0.42, 5], [0.78, 4]] as const) {
      const sl = rig.sail(w, m.h * 0.32, 'trap', (u, v) => (v > 0.82 ? s.sailB : s.sail), 1);
      sl.position.set(-w / 2, dy + m.h * yy - m.h * 0.32 + 0.15, m.z + 0.2);
      rig.add(sl);
    }
    const f = rig.flag(1.2, 0.6, s.flag, s.b); f.position.set(0, dy + m.h + 0.05, m.z); rig.add(f);
  }
  const jibG = new THREE.Group(); jibG.position.set(0, info.deckY(1) + 0.5, -8.4); jibG.rotation.x = 0.55; rig.add(jibG);
  const jib = rig.sail(2.4, 6.5, 'tri', () => s.sail, 0); jib.rotation.y = -Math.PI / 2; jibG.add(jib);
  const wh = wheel(0.5); wh.position.set(0, info.deckY(0.08) + 1.85, 4.5); rig.add(wh);
  const cap = captainOn(rig, look, 'wheel', [0, info.deckY(0.08) + 1.15, 5.15]);
  rig.updaters.push((c) => { rig.animateCloth(c, true); wh.rotation.z = c.steer * 1.2; cap.update(c.dt, c.t, c.steer, c.lean, 0); });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, dy + 0.05, -1.4), cargoSpread: 1.4, bow: [new THREE.Vector3(-1.4, 0.1, -6.8), new THREE.Vector3(1.4, 0.1, -6.8)], stern: new THREE.Vector3(0, 0, 7.4), beam: 4.6 });
};

const hydrofoil: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 9, beam: 2.6, depth: 0.5, free: 0.85, sheer: 0.35, bowFine: 1, sternW: 0.85, vee: 0.9, colors: { top: 0xf6fbff, stripe: s.a, bottom: s.b, deck: 0xdfe8f0, rail: s.a } });
  rig.add(hull);
  const dy = info.deckY(0.5);
  const parts: Part[] = [
    { g: xf(G.sph(1.1, 10, 6, ), [0, dy + 0.3, 0.2], [0, 0, 0], [1, 0.65, 1.8]), c: 0x7ad8ff },
    { g: xf(G.box(2.2, 0.14, 0.5), [0, dy + 0.1, 3.4]), c: s.a },
  ];
  for (const [z, w] of [[-2.4, 2.6], [2.8, 3.2]] as const) {
    for (const sx of [-1, 1]) parts.push({ g: xf(G.box(0.12, 1.6, 0.35), [sx * w * 0.32, -0.9, z], [0, 0, -sx * 0.12]), c: IRON });
    parts.push({ g: xf(G.box(w, 0.08, 0.6), [0, -1.7, z]), c: s.a });
  }
  rig.add(mesh(parts));
  const cap = captainOn(rig, look, 'wheel', [0, dy - 0.15, 0.4]);
  const fl = rig.flag(0.7, 0.3, s.flag, 0xffffff); fl.position.set(0, dy + 1.4, 3.4); rig.add(fl);
  rig.add(mesh([{ g: xf(G.cyl(0.03, 0.03, 1.4, 4), [0, dy + 0.8, 3.4]), c: IRON }], 0.01));
  rig.updaters.push((c) => { rig.animateCloth(c, false); cap.update(c.dt, c.t, c.steer, c.lean, 0); });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, dy + 0.05, -2.4), cargoSpread: 0.6, lift: (sf) => ss(0.4, 0.85, sf) * 1.45, plane: 0.05, rooster: new THREE.Vector3(0, -1.2, 3.2), bow: [new THREE.Vector3(-0.9, -1.6, -2.4), new THREE.Vector3(0.9, -1.6, -2.4)], stern: new THREE.Vector3(0, 0, 4.4), beam: 2.6 });
};

const duck: Builder = (s, look) => {
  const rig = new Rig();
  const Y = 0xffd84f;
  const bodyM = mesh([
    { g: xf(G.sph(2.2, 14, 10), [0, 0.6, 0.4], [0, 0, 0], [1, 0.62, 1.5]), c: Y },
    { g: xf(G.sph(1.0, 10, 8), [0, 1.0, 2.9], [0.5, 0, 0], [1, 0.7, 0.9]), c: Y },
    { g: xf(G.cyl(2.25, 2.35, 0.35, 16), [0, 0.0, 0.4], [0, 0, 0], [1, 1, 1.5]), c: s.a },
  ], 0.04);
  rig.add(bodyM);
  const wings: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sx * 1.95, 1.05, 0.5);
    w.add(mesh([{ g: xf(G.sph(0.9, 10, 6), [sx * 0.15, 0, 0.2], [0, 0, 0], [0.35, 0.7, 1.3]), c: 0xffc93c }], 0.03));
    rig.add(w); wings.push(w);
  }
  const head = new THREE.Group(); head.position.set(0, 1.8, -2.0); rig.add(head);
  head.add(mesh([
    { g: xf(G.cyl(0.7, 0.9, 1.4, 10), [0, 0.2, 0]), c: Y },
    { g: xf(G.sph(1.15, 12, 10), [0, 1.5, -0.1]), c: Y },
    { g: xf(G.sph(0.5, 10, 6), [0, 1.25, -1.2], [0, 0, 0], [1.3, 0.45, 1.3]), c: 0xff8a2a },
    { g: xf(G.sph(0.22, 8, 6), [-0.55, 1.85, -0.85]), c: 0xffffff },
    { g: xf(G.sph(0.22, 8, 6), [0.55, 1.85, -0.85]), c: 0xffffff },
    { g: xf(G.sph(0.12, 6, 5), [-0.58, 1.87, -1.04]), c: 0x1a1a2a },
    { g: xf(G.sph(0.12, 6, 5), [0.58, 1.87, -1.04]), c: 0x1a1a2a },
    { g: xf(G.cyl(0.6, 0.65, 0.25, 8), [0, 2.55, -0.05], [0, 0, 0.15]), c: s.b },
    { g: xf(G.cyl(0.4, 0.45, 0.5, 8), [0, 2.85, -0.05], [0, 0, 0.15]), c: s.b },
  ], 0.035));
  const feet: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(sx * 1.1, -0.2, 1.4);
    f.add(mesh([{ g: xf(G.cyl(0.12, 0.12, 0.9, 5), [0, -0.45, 0]), c: 0xff8a2a }, { g: xf(G.box(0.9, 0.08, 0.9), [0, -0.92, -0.25]), c: 0xff8a2a }], 0.015));
    rig.add(f); feet.push(f);
  }
  const cap = captainOn(rig, look, 'wheel', [0, 1.45, 1.2]);
  const wh = wheel(0.3); wh.position.set(0, 2.05, 0.55); rig.add(wh);
  let ph = 0;
  rig.updaters.push((c) => {
    ph += c.dt * (3 + 7 * Math.abs(c.throttle));
    head.rotation.x = Math.sin(c.t * 2.6) * 0.06 + c.sf * 0.18;
    head.rotation.z = Math.sin(c.t * 1.3) * 0.08 - c.steer * 0.15;
    head.position.y = 1.8 + Math.abs(Math.sin(c.t * 2.6)) * 0.08;
    wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (Math.sin(c.t * 3 + i) * 0.06 + (c.throttle > 0.9 ? Math.sin(c.t * 14) * 0.3 : 0)); });
    feet.forEach((f, i) => { f.rotation.x = Math.sin(ph + i * Math.PI) * 0.9; });
    if (Math.sin(ph) > 0.95 && Math.abs(c.throttle) > 0.2) rig.splashes.push(new THREE.Vector3(1.1 * (Math.random() > 0.5 ? 1 : -1), -0.2, 1.8));
    wh.rotation.z = c.steer * 1.4;
    cap.update(c.dt, c.t, c.steer, c.lean, 0);
  });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, 1.65, 2.6), cargoSpread: 0.6, bow: [new THREE.Vector3(-1.4, 0.1, -2.6), new THREE.Vector3(1.4, 0.1, -2.6)], stern: new THREE.Vector3(0, 0, 3.6), beam: 4.4 });
};

const clipper: Builder = (s, look) => {
  const rig = new Rig();
  const { mesh: hull, info } = hullMesh({ len: 13, beam: 3.2, depth: 0.9, free: 1.0, sheer: 0.7, sternRise: 0.8, bowFine: 1, sternW: 0.5, sections: 16, colors: { top: 0x1f1a4a, stripe: GOLD, bottom: 0x3a2a8a, deck: 0x4a3a7a, rail: GOLD } });
  rig.add(hull);
  const dy = info.deckY(0.5);
  const parts: Part[] = [
    { g: xf(G.cyl(0.1, 0.14, 5.5, 6), [0, info.deckY(1) + 0.6, -7.8], [Math.PI / 2 - 0.3, 0, 0]), c: GOLD },
    { g: xf(G.cyl(0.13, 0.17, 13, 6), [0, dy + 6.5, -1.8]), c: 0xe8e0ff },
    { g: xf(G.cyl(0.12, 0.16, 11, 6), [0, dy + 5.5, 2.6]), c: 0xe8e0ff },
    { g: xf(G.box(2.2, 1.0, 2.4), [0, info.deckY(0.1) + 0.4, 4.6]), c: 0x2a2060 },
  ];
  rig.add(mesh(parts, 0.04));
  const star = new THREE.Mesh(merge([{ g: xf(new THREE.OctahedronGeometry(0.7, 0), [0, 0, 0], [0, 0, 0], [1, 1.4, 0.4]), c: 0xfff6a0 }]), new THREE.MeshBasicMaterial({ vertexColors: true }));
  star.position.set(0, info.deckY(1) + 1.9, -10.0); rig.add(star);
  for (const m of [{ z: -1.8, h: 13 }, { z: 2.6, h: 11 }]) {
    for (const [yy, w] of [[0.3, 5.2], [0.62, 4.2]] as const) {
      const sl = rig.sail(w, m.h * 0.3, 'trap', (u, v) => (v > 0.85 || u < 0.08 || u > 0.92 ? 0xfff6ff : (Math.floor(u * 5 + v * 3) % 2 ? 0xff9aff : 0x9ad8ff)), 1, true);
      sl.position.set(-w / 2, dy + m.h * yy, m.z + 0.25); rig.add(sl);
    }
    const f = rig.flag(1.1, 0.5, 0xffe6ff, 0x9a5ad8); f.position.set(0, dy + m.h + 0.05, m.z); rig.add(f);
  }
  const wh = wheel(0.45); wh.position.set(0, info.deckY(0.1) + 1.5, 3.4); rig.add(wh);
  const cap = captainOn(rig, look, 'wheel', [0, info.deckY(0.1) + 0.9, 4.1]);
  rig.updaters.push((c) => { rig.animateCloth(c, true); star.rotation.y += c.dt * 1.5; wh.rotation.z = c.steer * 1.2; cap.update(c.dt, c.t, c.steer, c.lean, 0); });
  return base(rig, cap, { cargoAnchor: new THREE.Vector3(0, dy + 0.05, -4.2), cargoSpread: 1.1, sparkle: true, bow: [new THREE.Vector3(-1, 0.1, -5.6), new THREE.Vector3(1, 0.1, -5.6)], stern: new THREE.Vector3(0, 0, 6.4), beam: 3.2 });
};

const BUILDERS: Record<BoatId, Builder> = { raft, rowboat, sloop, steamer, catamaran, longship, speedboat, galleon, hydrofoil, duck, clipper };
export const buildBoatModel = (id: BoatId, s: Scheme, look: CaptainLook) => BUILDERS[id](s, look);
export const PLAYER_SCHEME: Scheme = { a: 0x16b5a5, b: 0xff6f59, sail: 0xfff8ec, sailB: 0xff6f59, flag: 0xffc93c };
