// The wild: egg nests on islets and their protectors. No gates — each area's protectors are faster,
// react sooner and chase farther, so your trained Speed decides how far out you can steal.
import * as THREE from 'three';
import { rng, wrapAngle, type Rng } from '../core/math';
import { BIOMES } from '../data/biomes';
import { protectorLeash, protectorReact, protectorSpeed, rollRarity, rollWeight } from '../data/economy';
import { buildGuardian, type GuardianModel } from '../entities/creatures';
import { buildEgg } from '../entities/eggs';
import type { Land } from '../world/land';
import type { NestSpot } from '../world/layout';
import { heightAt } from '../world/waves';
import type { EggItem } from './state';

export type PMode = 'sleep' | 'alert' | 'chase' | 'return' | 'stunned';

/** Anything a protector can chase (player or rival sailor). */
export interface Chaser { readonly id: number; readonly x: number; readonly z: number; readonly radius: number; readonly safe: boolean }

export interface NestEgg { item: EggItem; mesh: THREE.Mesh }

export class Nest {
  eggs: (NestEgg | null)[] = [null, null];
  respawn = [0, 0];
  protector!: Protector;
  constructor(readonly spot: NestSpot) {}
  slotPos(i: number, out = new THREE.Vector3()) { return out.set(this.spot.x + (i ? 0.62 : -0.62), 1.42, this.spot.z + (i ? 0.25 : -0.2)); }
  get count() { return (this.eggs[0] ? 1 : 0) + (this.eggs[1] ? 1 : 0); }
}

export class Protector {
  readonly model: GuardianModel;
  readonly top: number; readonly react: number; readonly leash: { dist: number; time: number };
  readonly homeX: number; readonly homeZ: number; readonly homeH = Math.PI;
  mode: PMode = 'sleep';
  x: number; z: number; heading = Math.PI; speed = 0;
  t = 0; stunT = 0; private resume: PMode = 'return';
  target: Chaser | null = null;

  constructor(readonly nest: Nest, scene: THREE.Scene, land: Land) {
    const b = BIOMES[nest.spot.biome];
    const g = b.guardian;
    // smaller per-nest protectors than the old single biome boss
    this.model = buildGuardian(g.kind, g.color, g.accent, g.scale * 0.62);
    this.model.radius *= 0.62;
    this.top = protectorSpeed(nest.spot.biome);
    this.react = protectorReact(nest.spot.biome);
    this.leash = protectorLeash(nest.spot.biome);
    const side = Math.sign(nest.spot.x) || 1;
    // sleeps behind the nest (far side from the harbor): sneak up from the front, then run
    const R = nest.spot.r + this.model.radius + 0.8;
    const tries: [number, number][] = [[-side * 0.45, -1], [-side, -0.6], [side * 0.6, -1], [-side, 0], [-side, 0.6], [0, 1]];
    let hx = nest.spot.x - side * nest.spot.r * 0.45, hz = nest.spot.z - R;
    for (const [ax, az] of tries) {
      const l = Math.hypot(ax, az), x = nest.spot.x + (ax / l) * R, z = nest.spot.z + (az / l) * R;
      if (land.sample(x, z) > this.model.radius + 0.6) { hx = x; hz = z; break; }
    }
    this.homeX = hx;
    this.homeZ = hz;
    this.x = this.homeX; this.z = this.homeZ;
    this.model.root.rotation.order = 'YXZ';
    scene.add(this.model.root);
  }

  get radius() { return this.model.radius; }
  get awake() { return this.mode === 'alert' || this.mode === 'chase'; }

  wake(target: Chaser) {
    if (this.mode === 'sleep' || this.mode === 'return') { this.mode = 'alert'; this.t = 0; }
    this.target = target;
  }

  stun(sec: number) {
    if (this.mode === 'sleep') return;
    if (this.mode !== 'stunned') this.resume = this.mode === 'return' ? 'return' : 'chase';
    this.mode = 'stunned'; this.stunT = sec; this.speed = 0;
  }

  /** Returns true when it touched its target this frame. */
  update(dt: number, time: number, land: Land, visible: boolean): boolean {
    let caught = false;
    this.t += dt;
    const tg = this.target;
    switch (this.mode) {
      case 'alert':
        if (this.t >= this.react) { this.mode = 'chase'; this.t = 0; }
        if (tg) this.heading = turn(this.heading, Math.atan2(-(tg.x - this.x), -(tg.z - this.z)), 4, dt);
        break;
      case 'chase': {
        if (!tg || tg.safe || this.t > this.leash.time || Math.hypot(this.x - this.homeX, this.z - this.homeZ) > this.leash.dist) { this.mode = 'return'; break; }
        const gap = Math.hypot(tg.x - this.x, tg.z - this.z) - this.radius - tg.radius;
        this.steerTo(tg.x, tg.z, this.top * (gap < 7 ? 1.22 : 1), dt, land); // lunge when close
        if (gap < 0.3) { caught = true; this.mode = 'return'; this.speed *= 0.3; }
        break;
      }
      case 'return': {
        const d = Math.hypot(this.homeX - this.x, this.homeZ - this.z);
        if (d < 1.6) { this.mode = 'sleep'; this.target = null; this.speed = 0; break; }
        this.steerTo(this.homeX, this.homeZ, Math.min(this.top, 9 + d * 0.2), dt, land);
        break;
      }
      case 'stunned':
        this.stunT -= dt;
        if (this.stunT <= 0) { this.mode = this.resume; this.t = Math.min(this.t, this.leash.time * 0.6); }
        break;
      case 'sleep':
        this.heading = turn(this.heading, this.homeH, 1.5, dt);
        break;
    }
    if (visible) {
      const r = this.model.root;
      const y = heightAt(this.x, this.z, time);
      r.position.set(this.x, y - 0.2 + (this.mode === 'sleep' ? Math.sin(time * 1.3 + this.nest.spot.id) * 0.12 : 0), this.z);
      r.rotation.set(this.mode === 'chase' ? -0.08 : 0, this.heading, this.mode === 'stunned' ? Math.sin(time * 14) * 0.25 : 0);
      const anim = this.mode === 'alert' ? 'chase' : this.mode;
      this.model.update(time, dt, anim, this.speed);
    }
    r_visible(this.model.root, visible);
    return caught;
  }

  private steerTo(tx: number, tz: number, top: number, dt: number, land: Land) {
    let hd = Math.atan2(-(tx - this.x), -(tz - this.z));
    // whisker avoidance around islets / props
    const look = this.radius + 3 + this.speed * 0.35;
    const fx = -Math.sin(hd), fz = -Math.cos(hd);
    if (land.sample(this.x + fx * look, this.z + fz * look) < this.radius + 0.8) {
      const l = land.sample(this.x + (fx * 0.7 - fz * 0.7) * look, this.z + (fz * 0.7 + fx * 0.7) * look);
      const rr = land.sample(this.x + (fx * 0.7 + fz * 0.7) * look, this.z + (fz * 0.7 - fx * 0.7) * look);
      hd += l > rr ? 0.9 : -0.9;
    }
    this.heading = turn(this.heading, hd, 3.2, dt);
    this.speed = Math.min(top, this.speed + top * 0.55 * dt);
    this.x += -Math.sin(this.heading) * this.speed * dt;
    this.z += -Math.cos(this.heading) * this.speed * dt;
    const sd = land.sample(this.x, this.z);
    if (sd < this.radius) {
      const [nx, nz] = land.grad(this.x, this.z);
      this.x += nx * (this.radius - sd); this.z += nz * (this.radius - sd);
      this.speed *= 0.97;
    }
  }
}

function r_visible(o: THREE.Object3D, v: boolean) { if (o.visible !== v) o.visible = v; }
function turn(h: number, target: number, rate: number, dt: number) {
  const d = wrapAngle(target - h);
  const step = rate * dt;
  return wrapAngle(h + Math.max(-step, Math.min(step, d)));
}

export class Wild {
  readonly nests: Nest[] = [];
  readonly eggHome = new Map<number, Nest>();
  private r: Rng = rng(4242);
  luck = 1;
  private tmp = new THREE.Vector3();

  constructor(private scene: THREE.Scene, spots: NestSpot[], land: Land, private nextUid: () => number) {
    for (const s of spots) {
      const n = new Nest(s);
      n.protector = new Protector(n, scene, land);
      this.nests.push(n);
      this.fill(n, 0);
      if (this.r.chance(0.55)) this.fill(n, 1);
      else n.respawn[1] = this.r.range(4, 20);
    }
  }

  private fill(n: Nest, slot: number) {
    const b = n.spot.biome;
    const item: EggItem = { k: 'egg', uid: this.nextUid(), biome: b, rarity: rollRarity(this.r, this.luck), kg: rollWeight(this.r, b) };
    const mesh = buildEgg(b, item.rarity, item.kg);
    n.slotPos(slot, mesh.position);
    mesh.rotation.z = (slot ? -1 : 1) * 0.15;
    this.scene.add(mesh);
    n.eggs[slot] = { item, mesh };
    this.eggHome.set(item.uid, n);
  }

  /** Nest with an egg whose edge is within `reach` of (x, z). */
  nestAt(x: number, z: number, reach: number): Nest | null {
    let best: Nest | null = null, bd = reach;
    for (const n of this.nests) {
      if (!n.count) continue;
      const d = Math.hypot(n.spot.x - x, n.spot.z - z) - n.spot.r;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  /** Take the most valuable egg from a nest. The mesh stays in the scene for the flight animation. */
  take(n: Nest): NestEgg | null {
    let slot = -1;
    for (let i = 0; i < 2; i++) { const e = n.eggs[i]; if (e && (slot < 0 || e.item.rarity * 100 + e.item.kg > n.eggs[slot]!.item.rarity * 100 + n.eggs[slot]!.item.kg)) slot = i; }
    if (slot < 0) return null;
    const e = n.eggs[slot]!;
    n.eggs[slot] = null;
    n.respawn[slot] = this.r.range(22, 38);
    return e;
  }

  /** A dropped egg flies back to its nest (or vanishes if the nest is full again). */
  giveBack(item: EggItem, mesh: THREE.Object3D): Nest | null {
    const n = this.eggHome.get(item.uid);
    if (!n) return null;
    const slot = n.eggs[0] ? (n.eggs[1] ? -1 : 1) : 0;
    if (slot < 0) return null;
    n.eggs[slot] = { item, mesh: mesh as THREE.Mesh };
    n.respawn[slot] = 0;
    return n;
  }

  update(dt: number, time: number, land: Land, camZ: number, onCatch: (p: Protector) => void) {
    for (const n of this.nests) {
      const vis = Math.abs(n.spot.z - camZ) < 320;
      const p = n.protector;
      if (vis || p.mode !== 'sleep') { if (p.update(dt, time, land, vis)) onCatch(p); }
      for (let i = 0; i < 2; i++) {
        const e = n.eggs[i];
        if (e) {
          if (vis) {
            n.slotPos(i, this.tmp);
            e.mesh.position.lerp(this.tmp, Math.min(1, dt * 10));
            e.mesh.rotation.y += dt * 0.4;
            e.mesh.rotation.z = (i ? -1 : 1) * 0.15 + (p.awake ? Math.sin(time * 18) * 0.12 : 0);
            const aura = e.mesh.getObjectByName('aura');
            if (aura) { aura.rotation.z += dt; aura.scale.setScalar(1 + Math.sin(time * 3) * 0.08); }
          }
          if (e.mesh.visible !== vis) e.mesh.visible = vis;
        } else if (n.respawn[i] > 0) {
          n.respawn[i] -= dt;
          if (n.respawn[i] <= 0 && p.mode === 'sleep') this.fill(n, i);
          else if (n.respawn[i] <= 0) n.respawn[i] = 3;
        }
      }
    }
  }

  /** For labels: nests within `range` of z. */
  near(z: number, range: number) { return this.nests.filter((n) => Math.abs(n.spot.z - z) < range); }
}
