// Rival captains: farm eggs within their Speed, raid your dock when it's unlocked, chase thieves.
import * as THREE from 'three';
import { clamp, wrapAngle } from '../core/math';
import { BOATS } from '../data/boats';
import { reachableArea } from '../data/economy';
import type { Land } from '../world/land';
import type { Base } from './base';
import type { Sailor } from './sailor';
import type { Nest, Wild } from './wild';

export type RState = 'idle' | 'farm' | 'home' | 'raid' | 'chase';

export interface RivalHooks {
  snatchEgg(s: Sailor, n: Nest): boolean;
  raidPen(s: Sailor, victim: Base, slot: number): boolean;
  unload(s: Sailor, base: Base): void;
  touchPlayer(s: Sailor): void;
}

export interface RivalCtx {
  time: number; land: Land; wild: Wild; bases: Base[]; player: Sailor; playerBase: Base;
  hooks: RivalHooks; allowRaid: boolean; playerStat: number;
}

const SPINE = { z0: 56, z1: 128 };
const tmpV = new THREE.Vector3();

export class Rival {
  state: RState = 'idle';
  timer: number;
  nest: Nest | null = null;
  raidSlot = -1;
  raidCd: number;
  chaseT = 0;
  private goal = new THREE.Vector3();
  private stuck = 0; private reverse = 0; private dt = 1 / 60;
  constructor(readonly s: Sailor, readonly base: Base, readonly k: number, readonly lockChance: number, readonly greed: number) {
    this.timer = 2 + Math.random() * 6;
    this.raidCd = 100 + Math.random() * 90;
  }

  get label() {
    switch (this.state) {
      case 'farm': return 'Hunting eggs';
      case 'raid': return 'Raiding!';
      case 'chase': return 'Chasing you!';
      case 'home': return this.s.cargo.length ? 'Heading home' : 'Returning';
      default: return 'At dock';
    }
  }

  chasePlayer() { this.state = 'chase'; this.chaseT = 0; }

  update(dt: number, c: RivalCtx) {
    this.dt = dt;
    const s = this.s;
    // Speed keeps pace with the player so the harbor stays lively
    const want = Math.max(8, (c.playerStat + 12) * this.k);
    s.stat += (want - s.stat) * Math.min(1, dt * 0.05);
    const reach = reachableArea(s.stat);
    const bid = BOATS[Math.min(BOATS.length - 1, reach + (this.k > 1.1 ? 1 : 0))].id;
    if (bid !== s.boat.def.id && this.state === 'idle') s.setBoat(bid);
    s.applySpeed();
    this.raidCd -= dt;
    this.timer -= dt;

    switch (this.state) {
      case 'idle': {
        s.boat.throttle = 0; s.boat.steer = 0;
        this.goal.copy(this.base.center(tmpV));
        if (!this.base.inBasin(s.x, s.z, 2)) { this.drive(c, 3); }
        if (this.timer > 0) break;
        if (c.allowRaid && this.raidCd <= 0 && c.playerBase.count() > 0 && !c.playerBase.locked(c.time) && Math.random() < this.greed) {
          this.state = 'raid'; this.raidCd = 110 + Math.random() * 120; this.raidSlot = -1;
        } else {
          this.state = 'farm'; this.nest = this.pickNest(c, reach);
          if (!this.nest) { this.state = 'idle'; this.timer = 5; }
        }
        break;
      }
      case 'farm': {
        if (!this.nest || !this.nest.count) { this.nest = this.pickNest(c, reach); if (!this.nest) { this.state = 'home'; break; } }
        const n = this.nest;
        this.goal.set(n.spot.x, 0, n.spot.z);
        this.drive(c, n.spot.r + s.radius + 2);
        if (Math.hypot(n.spot.x - s.x, n.spot.z - s.z) - n.spot.r < s.radius + 3.2) {
          c.hooks.snatchEgg(s, n);
          if (s.full || Math.random() < 0.5) this.state = 'home';
          else this.nest = this.pickNest(c, reach, n.spot.biome);
        }
        break;
      }
      case 'home': {
        this.goal.copy(this.base.center(tmpV));
        this.drive(c, 4);
        if (this.base.inBasin(s.x, s.z)) {
          if (s.cargo.length) c.hooks.unload(s, this.base);
          if (Math.random() < this.lockChance) this.base.lockUntil = c.time + 60;
          this.state = 'idle'; this.timer = 4 + Math.random() * 8;
        }
        break;
      }
      case 'raid': {
        const pb = c.playerBase;
        if (pb.locked(c.time) || pb.count() === 0 || s.full) { this.state = 'home'; break; }
        if (this.raidSlot < 0 || !pb.slots[this.raidSlot]) {
          let best = -1, bv = -1;
          pb.slots.forEach((sl, i) => { if (sl && i < pb.pens) { const v = sl.item.rarity * 10 + sl.item.biome * 30 + Math.random() * 5; if (v > bv) { bv = v; best = i; } } });
          this.raidSlot = best;
          if (best < 0) { this.state = 'home'; break; }
        }
        const pw = pb.penWorld(this.raidSlot, tmpV);
        const [u, v] = pb.local(pw.x, pw.z);
        pb.world(Math.max(u, 12), clamp(v, -8.5, 8.5), 0, this.goal);
        this.drive(c, 2.5);
        if (pb.inBasin(s.x, s.z) && Math.hypot(pw.x - s.x, pw.z - s.z) < 9) {
          c.hooks.raidPen(s, pb, this.raidSlot);
          this.state = 'home';
        }
        break;
      }
      case 'chase': {
        this.chaseT += dt;
        const p = c.player;
        if (this.chaseT > 30 || c.playerBase.inBasin(p.x, p.z, 4) || !p.stolen.size) { this.state = 'home'; break; }
        this.goal.set(p.x, 0, p.z);
        this.drive(c, 0);
        if (Math.hypot(p.x - s.x, p.z - s.z) < p.radius + s.radius + 0.6) { c.hooks.touchPlayer(s); this.state = 'home'; }
        break;
      }
    }
  }

  private pickNest(c: RivalCtx, reach: number, prefer = -1): Nest | null {
    let area = prefer >= 0 ? prefer : Math.max(0, reach - (Math.random() < 0.45 ? 1 : 0));
    if (prefer < 0 && Math.random() < 0.12) area = Math.min(9, reach + 1); // sometimes greedy, sometimes caught
    const list = c.wild.nests.filter((n) => n.spot.biome === area && n.count > 0 && n.protector.mode === 'sleep');
    if (!list.length) return area > 0 ? this.pickNest(c, area - 1) : null;
    const s = this.s;
    list.sort((a, b) => Math.hypot(a.spot.x - s.x, a.spot.z - s.z) - Math.hypot(b.spot.x - s.x, b.spot.z - s.z));
    return list[Math.floor(Math.random() * Math.min(3, list.length))];
  }

  /** Waypoint navigation (dock mouths, harbor spine) + whisker obstacle avoidance. */
  private drive(c: RivalCtx, arrive: number) {
    const s = this.s, b = s.boat;
    let gx = this.goal.x, gz = this.goal.z;
    const my = c.bases.find((q) => q.inDockZone(s.x, s.z));
    const gd = c.bases.find((q) => q.inDockZone(gx, gz));
    if (my && my !== gd) { const m = my.mouth(tmpV); gx = m.x; gz = m.z; }
    else if (gd && my !== gd) { const m = gd.mouth(tmpV); if (Math.hypot(m.x - s.x, m.z - s.z) > 12) { gx = m.x; gz = m.z; } }
    // the plaza + boardwalk spine runs along x = 0 through the harbor
    if ((s.x < -1) !== (gx < -1) && Math.abs(s.x) > 1 && Math.abs(gx) > 1) {
      const t = s.x / (s.x - gx), zc = s.z + (gz - s.z) * t;
      if (zc > SPINE.z0 && zc < SPINE.z1) { const zn = SPINE.z1 + 6, zs = SPINE.z0 - 6; gz = Math.abs(zc - zn) < Math.abs(zc - zs) ? zn : zs; gx = 0; }
    }
    const dx = gx - s.x, dz = gz - s.z, dist = Math.hypot(dx, dz);
    let hd = Math.atan2(-dx, -dz);
    const look = s.radius + 5 + Math.abs(b.forwardSpeed) * 0.5;
    const fx = -Math.sin(b.heading), fz = -Math.cos(b.heading);
    if (c.land.sample(s.x + fx * look, s.z + fz * look) < s.radius + 1.2) {
      const lx = fx * 0.7 - fz * 0.7, lz = fz * 0.7 + fx * 0.7, rx = fx * 0.7 + fz * 0.7, rz = fz * 0.7 - fx * 0.7;
      const l = c.land.sample(s.x + lx * look, s.z + lz * look), r = c.land.sample(s.x + rx * look, s.z + rz * look);
      hd = b.heading + (l > r ? 1.1 : -1.1);
    }
    const delta = wrapAngle(hd - b.heading);
    if (this.reverse > 0) {
      this.reverse -= this.dt;
      b.throttle = -0.8; b.steer = delta > 0 ? 1 : -1;
      return;
    }
    b.steer = clamp(-delta * 2.2, -1, 1);
    b.throttle = dist < arrive ? 0 : Math.abs(delta) > 1.7 ? 0.35 : dist < arrive + 10 ? 0.55 : 1;
    if (b.throttle > 0.3 && b.speed < 0.8) { this.stuck += this.dt; if (this.stuck > 2.2) { this.stuck = 0; this.reverse = 1.1; } }
    else this.stuck = 0;
  }
}
