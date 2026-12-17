// A captain on the water (player or rival): boat + cargo hold. Implements Chaser for protectors.
import * as THREE from 'three';
import { WORLD } from '../core/config';
import type { BoatId } from '../data/boats';
import { cargoSlow, slingAvg, statSpeed } from '../data/economy';
import { Boat, type BoatFx } from '../entities/boat';
import type { Scheme } from '../entities/boatModels';
import type { CaptainLook } from '../entities/captain';
import type { Chaser } from './wild';
import type { Item } from './state';

/** Extra info for an item carried in cargo that was stolen from a dock. */
export interface Stolen { from: number; left: number; total: number }

export class Sailor implements Chaser {
  readonly boat: Boat;
  readonly cargo: Item[] = [];
  readonly meshes = new Map<number, THREE.Object3D>();
  readonly stolen = new Map<number, Stolen>();
  stat = 0;
  bonkCd = 0; turboCd = 0;
  constructor(readonly id: number, public name: string, boat: BoatId, scheme: Scheme, look: CaptainLook, fx: BoatFx, public color: number) {
    this.boat = new Boat(boat, scheme, look, fx);
  }
  get x() { return this.boat.x; }
  get z() { return this.boat.z; }
  get radius() { return this.boat.def.radius; }
  /** The harbor is a safe zone: protectors give up there. */
  get safe() { return this.boat.z > WORLD.harborEnd + 4; }
  get cargoKg() { return this.cargo.reduce((a, i) => a + i.kg, 0); }
  get full() { return this.cargo.length >= this.boat.def.cargo; }

  add(item: Item, mesh: THREE.Object3D, stolen?: Stolen) {
    this.cargo.push(item);
    this.meshes.set(item.uid, mesh);
    if (stolen) this.stolen.set(item.uid, stolen);
    this.refresh();
  }

  remove(uid: number): { item: Item; mesh: THREE.Object3D; stolen?: Stolen } | null {
    const i = this.cargo.findIndex((c) => c.uid === uid);
    if (i < 0) return null;
    const item = this.cargo.splice(i, 1)[0];
    const mesh = this.meshes.get(uid)!;
    this.meshes.delete(uid);
    const stolen = this.stolen.get(uid);
    this.stolen.delete(uid);
    this.refresh();
    return { item, mesh, stolen };
  }

  refresh() {
    const list = this.cargo.map((c) => this.meshes.get(c.uid)!).filter(Boolean);
    for (const m of list) { m.scale.setScalar(m.userData.cargoScale ?? 0.75); m.rotation.set(0, 0, 0); }
    this.boat.setCargo(list);
  }

  setBoat(id: BoatId) { this.boat.setBoat(id); this.refresh(); }

  /** Slingshot launch speed: average cruise = Power curve + small boat bonus, minus cargo weight. */
  applySpeed() {
    const d = this.boat.def;
    const cruise = (statSpeed(this.stat) + (d.speed - 11) * 0.2) * cargoSlow(this.cargoKg, d.capacityKg);
    this.boat.launchSpeed = cruise / slingAvg(d.length, this.boat.chargeTime);
  }
}
