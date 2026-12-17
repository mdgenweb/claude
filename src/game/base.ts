// A captain's dock: 12 pens (eggs hatch → pets earn $/s), coin buoy, lock bell + bubble boom, Current Mill.
import * as THREE from 'three';
import { damp, rng, type Rng } from '../core/math';
import { PEN_MAX, petIncome, rollMutation, rollTier } from '../data/economy';
import { petById, petsOfBiome } from '../data/pets';
import { buildPet } from '../entities/creatures';
import { buildEgg } from '../entities/eggs';
import type { DockVisual } from '../world/harbor';
import { DOCK, dockToWorld } from '../world/layout';
import type { Item, PenSlot, PetItem } from './state';

export function itemMesh(item: Item): THREE.Object3D {
  if (item.k === 'egg') {
    const m = buildEgg(item.biome, item.rarity, item.kg);
    m.userData.penScale = m.scale.x; m.userData.cargoScale = m.scale.x * 0.9;
    return m;
  }
  const m = buildPet(petById(item.pet)!, item.mut);
  m.userData.penScale = 1; m.userData.cargoScale = 0.62;
  return m;
}

const LOCKED_RIM = 0x8a96a8;

export class Base {
  readonly meshes: (THREE.Object3D | null)[] = new Array(PEN_MAX).fill(null);
  lockUntil = 0;
  coin = 0;
  training = 0; // 0..1 how hard the mill is being used (visuals)
  private r: Rng;
  private tmp = new THREE.Vector3();

  constructor(readonly owner: number, public name: string, readonly vis: DockVisual, public slots: (PenSlot | null)[], public pens: number, readonly color: number) {
    this.r = rng(77 + owner * 31 + Date.now() % 1000);
    slots.forEach((s, i) => { if (s) this.attach(i, itemMesh(s.item)); });
    this.refreshRims();
  }

  get spot() { return this.vis.spot; }
  local(x: number, z: number): [number, number] { return [this.spot.edge - x * this.spot.side, z - this.spot.z]; }
  world(u: number, v: number, y = 0, out = new THREE.Vector3()) { const [x, z] = dockToWorld(this.spot, u, v); return out.set(x, y, z); }
  inBasin(x: number, z: number, m = 0) { const [u, v] = this.local(x, z); return u > DOCK.basinU[0] - 1 - m && u < DOCK.pierLen + m && Math.abs(v) < DOCK.basinHalfV + m; }
  /** Broad dock area (basin, mill, approach) used by AI navigation. */
  inDockZone(x: number, z: number) { const [u, v] = this.local(x, z); return u < DOCK.pierLen + 6 && v > -DOCK.halfV - 4 && v < DOCK.mill.v1 + 4; }
  inMill(x: number, z: number) { const [u, v] = this.local(x, z); const M = DOCK.mill; return Math.abs(u - M.u) < M.rail - 0.3 && v > M.v0 - 2 && v < M.v1; }
  mouth(out = new THREE.Vector3()) { return this.world(DOCK.pierLen + 12, 0, 0, out); }
  center(out = new THREE.Vector3()) { return this.world(22, 0, 0, out); }
  locked(t: number) { return this.lockUntil > t; }
  count() { return this.slots.reduce((a, s, i) => a + (s && i < this.pens ? 1 : 0), 0); }
  free() { for (let i = 0; i < this.pens; i++) if (!this.slots[i]) return i; return -1; }

  penWorld(i: number, out = this.tmp) { return this.vis.penHolders[i].getWorldPosition(out); }

  private attach(i: number, m: THREE.Object3D) {
    if (this.meshes[i]) this.vis.penHolders[i].remove(this.meshes[i]!);
    m.scale.setScalar((m.userData.penScale as number | undefined) ?? 1);
    m.position.set(0, 0, 0); m.rotation.set(0, Math.random() * 6, 0);
    this.vis.penHolders[i].add(m);
    this.meshes[i] = m;
  }

  place(i: number, item: Item, mesh: THREE.Object3D, left: number, total: number) {
    this.slots[i] = { item, left, total };
    this.attach(i, mesh);
  }

  take(i: number): { slot: PenSlot; mesh: THREE.Object3D } | null {
    const s = this.slots[i], m = this.meshes[i];
    if (!s || !m) return null;
    this.slots[i] = null; this.meshes[i] = null;
    this.vis.penHolders[i].remove(m);
    return { slot: s, mesh: m };
  }

  setPens(n: number) { this.pens = n; this.refreshRims(); }
  refreshRims() { this.vis.penRims.forEach((r, i) => (r.material as THREE.MeshBasicMaterial).color.setHex(i < this.pens ? this.color : LOCKED_RIM)); }

  incomePerSec(mult = 1) {
    let s = 0;
    for (let i = 0; i < this.pens; i++) { const p = this.slots[i]; if (p && p.item.k === 'pet') s += petIncome(p.item.biome, p.item.rarity, p.item.kg, p.item.mut); }
    return s * mult;
  }

  /** Count down hatching eggs; returns hatched pens. */
  hatch(dt: number, rate: number, onHatch: (i: number, pet: PetItem) => void) {
    for (let i = 0; i < PEN_MAX; i++) {
      const s = this.slots[i];
      if (!s || s.item.k !== 'egg' || i >= this.pens) continue;
      s.left -= dt * rate;
      if (s.left > 0) continue;
      const egg = s.item;
      const pool = petsOfBiome(egg.biome);
      const def = pool[Math.min(pool.length - 1, rollTier(this.r, egg.rarity))];
      const pet: PetItem = { k: 'pet', uid: egg.uid, pet: def.id, biome: egg.biome, rarity: egg.rarity, kg: egg.kg, mut: rollMutation(this.r) };
      this.slots[i] = { item: pet, left: 0, total: s.total };
      this.attach(i, itemMesh(pet));
      onHatch(i, pet);
    }
  }

  anim(time: number, dt: number, visible: boolean) {
    const v = this.vis;
    v.coin.getObjectByName('disc')!.rotation.y += dt * 2.2;
    v.coin.position.y = Math.sin(time * 1.6 + this.owner) * 0.15;
    const locked = this.locked(time);
    v.boomU.uTime.value = time;
    v.boomU.uOn.value = damp(v.boomU.uOn.value as number, locked ? 1 : 0, 4, dt);
    v.boom.visible = (v.boomU.uOn.value as number) > 0.02;
    (v.bellGlow.material as THREE.MeshBasicMaterial).opacity = locked ? 0.25 : 0.55 + Math.sin(time * 4) * 0.35;
    v.bell.rotation.z = locked ? 0 : Math.sin(time * 1.4) * 0.05;
    this.training = damp(this.training, 0, 1.5, dt);
    const spin = 0.5 + this.training * 5;
    v.wheel.rotation.x -= dt * spin;
    for (const r of v.rollers) r.rotation.z += dt * spin * 3;
    v.currentU.uTime.value = time;
    v.currentU.uOn.value = 0.25 + this.training * 0.75;
    if (!visible) return;
    for (let i = 0; i < PEN_MAX; i++) {
      const m = this.meshes[i], s = this.slots[i];
      if (!m || !s) continue;
      if (s.item.k === 'egg') {
        const urgency = 1 - Math.max(0, s.left) / Math.max(1, s.total);
        const w = urgency > 0.8 ? Math.sin(time * 22 + i) * 0.18 : Math.sin(time * 3 + i) * 0.05 * (1 + urgency);
        m.rotation.z = w; m.position.y = urgency > 0.8 ? Math.abs(Math.sin(time * 11 + i)) * 0.15 : 0;
      } else {
        m.position.y = Math.abs(Math.sin(time * 2.2 + i * 1.7)) * 0.25;
        m.rotation.y += dt * 0.35;
      }
    }
  }
}
