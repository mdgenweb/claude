// Boat entity: slingshot drive (pull back, aim, release -> launch + hop), glide drag, wave buoyancy,
// squash/stretch, lean/plane, FX hooks, cargo display.
import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../core/math';
import { boatById, type BoatDef, type BoatId } from '../data/boats';
import type { Land } from '../world/land';
import { heightAt } from '../world/waves';
import type { CaptainLook } from './captain';
import { buildBoatModel, type BoatModel, type Scheme } from './boatModels';
import { Wake, type Particles } from './fx';

export interface BoatFx { spray: Particles; glow: Particles }

const tmp = new THREE.Vector3();

/** Slingshot tuning. Steady auto-fire averages ~0.84 x launchSpeed (see economy LAUNCH_K). */
export const SLING = { hold: 0.12, drag: 0.62, grav: 22, perfect: 0.86, perfectMult: 1.15 };

export class Boat {
  def!: BoatDef;
  model!: BoatModel;
  readonly group = new THREE.Group();
  readonly cargoGroup = new THREE.Group();
  readonly wake: Wake;
  x = 0; z = 0; heading = 0; vx = 0; vz = 0; yawRate = 0;
  y = 0; vy = 0; pitch = 0; vp = 0; roll = 0; vr = 0;
  /** >0 pulls the slingshot (value = charge at which it auto-fires; 1 = full + short hold); <0 brakes/reverses. */
  throttle = 0; steer = 0;
  charge = 0;
  launchSpeed = 12;
  chargeTime = 0.7;
  air = 0; vAir = 0;
  sq = 0; vsq = 0;
  launches = 0; lastLaunch = -9; lastPerfect = false;
  onLaunch: ((charge: number, perfect: boolean) => void) | null = null;
  onLand: ((impact: number) => void) | null = null;
  /** AI boats only fire on their own thresholds; letting go never fires a half pull. */
  autoOnly = false;
  private full = 0; private queued = false; private spin = 0;
  rooted = 0; // seconds remaining caught in a snare net
  stun = 0;
  boost = 0;
  lastImpact = 0;
  onImpact: ((speed: number) => void) | null = null;
  private smokeT = 0; private sprayT = 0; private t = 0;

  constructor(id: BoatId, public scheme: Scheme, public look: CaptainLook, private fx: BoatFx) {
    this.group.rotation.order = 'YXZ';
    this.wake = new Wake(0xffffff);
    this.setBoat(id);
  }

  setBoat(id: BoatId) {
    if (this.model) this.group.remove(this.model.root);
    this.def = boatById(id);
    this.model = buildBoatModel(id, this.scheme, this.look);
    this.group.add(this.model.root);
    this.model.root.add(this.cargoGroup);
    this.cargoGroup.position.copy(this.model.cargoAnchor);
  }

  get speed() { return Math.hypot(this.vx, this.vz); }
  get maxSpeed() { return this.launchSpeed; }
  get pulling() { return this.charge > 0; }
  get forwardSpeed() { return -Math.sin(this.heading) * this.vx - Math.cos(this.heading) * this.vz; }
  fwd(out = tmp) { return out.set(-Math.sin(this.heading), 0, -Math.cos(this.heading)); }

  place(x: number, z: number, heading: number) {
    this.x = x; this.z = z; this.heading = heading; this.vx = this.vz = this.yawRate = 0;
    this.y = heightAt(x, z, this.t); this.vy = 0; this.air = this.vAir = 0; this.charge = 0; this.full = 0;
  }

  /** Arrange cargo meshes on deck in a little grid. */
  setCargo(items: THREE.Object3D[]) {
    this.cargoGroup.clear();
    const n = items.length, sp = this.model.cargoSpread;
    items.forEach((m, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      m.position.set(n > 1 ? (col - 0.5) * sp : 0, row * 0.15, row * sp * 0.9);
      this.cargoGroup.add(m);
    });
  }

  /** Catapulted by a protector: big arcing flight with a spin, no control until it lands. */
  fling(nx: number, nz: number, speed: number, up: number) {
    this.vx = nx * speed; this.vz = nz * speed;
    this.vAir = up; this.air = Math.max(this.air, 0.05);
    this.spin = (Math.random() > 0.5 ? 1 : -1) * (Math.PI * 2) / Math.max(0.5, (2 * up) / SLING.grav);
    this.stun = Math.max(this.stun, (2 * up) / SLING.grav + 0.35);
    this.charge = 0; this.full = 0; this.queued = false;
  }

  knock(nx: number, nz: number, strength: number, stun = 0) {
    this.vx += nx * strength; this.vz += nz * strength; this.vy += strength * 0.4;
    this.vr += (Math.random() - 0.5) * strength * 0.25;
    this.stun = Math.max(this.stun, stun);
  }

  update(dt: number, t: number, land: Land) {
    this.t = t;
    const d = this.def, m = this.model;
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    const fx = -s, fz = -c, rx = c, rz = -s;
    let vF = this.vx * fx + this.vz * fz;
    let vR = this.vx * rx + this.vz * rz;
    const ctl = this.stun > 0 || this.rooted > 0 ? 0 : 1;
    this.stun = Math.max(0, this.stun - dt);
    this.rooted = Math.max(0, this.rooted - dt);
    if (this.rooted > 0) { this.vx *= Math.exp(-6 * dt); this.vz *= Math.exp(-6 * dt); }
    this.boost = Math.max(0, this.boost - dt);
    if (!ctl) { this.charge = 0; this.full = 0; this.queued = false; }
    const th = this.throttle * ctl;
    // --- slingshot: pull back, auto-fire at the requested charge (or full + hold), release fires ---
    const pulling = th > 0.05;
    if (pulling) {
      this.charge = Math.min(1, this.charge + dt / (this.chargeTime * (this.boost > 0 ? 0.55 : 1)));
      const auto = th >= 0.99 ? 1 : th;
      if (this.charge >= auto - 1e-6) {
        this.full += dt;
        if ((auto < 1 || this.full >= SLING.hold) && this.air <= 0) vF = this.fire(vF, auto >= 1);
      }
    } else if (this.charge > 0) {
      if (this.charge > 0.1 && !this.autoOnly) this.queued = true; else { this.charge = 0; this.full = 0; }
    }
    if (this.queued && this.air <= 0) { this.queued = false; vF = this.fire(vF, false); }
    // glide drag: launches decay smoothly; airborne hops barely slow down
    const L0 = this.launchSpeed;
    if (this.air > 0) vF *= Math.exp(-0.2 * dt);
    else if (th < 0) vF = vF > 0.4 ? vF * Math.exp(-2.6 * dt) : damp(vF, 3.2 * th, 2.2, dt);
    else { vF *= Math.exp(-SLING.drag * dt); if (!pulling && Math.abs(vF) < 2.5) vF = damp(vF, 0, 1.1, dt); }
    if (vF > L0 * 1.7) vF = damp(vF, L0 * 1.7, 3, dt);
    vR *= Math.exp(-3.2 * dt);
    const sf = clamp(Math.abs(vF) / Math.max(1, L0), 0, 1);
    const grip = clamp(0.62 + sf * 0.7, 0, 1.15) * (this.air > 0 ? 0.6 : 1) * (vF < -0.3 ? -1 : 1);
    this.yawRate = damp(this.yawRate, -this.steer * ctl * d.turn * grip, 5, dt);
    if (this.spin !== 0) {
      // tumbling through the air: keep the flight path, spin the hull
      const vx = this.vx * Math.exp(-0.15 * dt), vz = this.vz * Math.exp(-0.15 * dt);
      this.heading = wrapAngle(this.heading + this.spin * dt);
      this.vx = vx; this.vz = vz;
      this.x += this.vx * dt; this.z += this.vz * dt;
      if (this.air <= 0) this.spin = 0;
      vF = this.forwardSpeed; vR = 0;
    } else this.heading = wrapAngle(this.heading + this.yawRate * dt);
    if (this.spin === 0) {
      // re-project velocity onto the new heading (keel bites)
      const s2 = Math.sin(this.heading), c2 = Math.cos(this.heading);
      this.vx = -s2 * vF + c2 * vR;
      this.vz = -c2 * vF - s2 * vR;
      this.x += this.vx * dt; this.z += this.vz * dt;
    }

    // collisions with land SDF
    const r = d.radius;
    const sd = land.sample(this.x, this.z);
    if (sd < r) {
      const [nx, nz] = land.grad(this.x, this.z);
      const push = r - sd;
      this.x += nx * push; this.z += nz * push;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        this.vx -= nx * vn * 1.4; this.vz -= nz * vn * 1.4;
        this.vx *= 0.8; this.vz *= 0.8;
        if (-vn > 2.5 && t - this.lastImpact > 0.4) {
          this.lastImpact = t;
          this.vy += -vn * 0.25; this.vr += (Math.random() - 0.5) * 0.6;
          this.fx.spray.burst(this.x - nx * r, 0.3, this.z - nz * r, 14, 4, { size: 0.7, life: 0.8, color: 0xffffff });
          this.onImpact?.(-vn);
        }
      }
    }

    // buoyancy from 4 wave samples
    const L = d.length * 0.4, B = m.beam * 0.45;
    const hb = heightAt(this.x + fx * L, this.z + fz * L, t), hs = heightAt(this.x - fx * L, this.z - fz * L, t);
    const hp = heightAt(this.x - rx * B, this.z - rz * B, t), hst = heightAt(this.x + rx * B, this.z + rz * B, t);
    const hc = (hb + hs + hp + hst) * 0.25;
    const lift = m.lift(sf);
    const ty = hc + lift - 0.02;
    this.vy += ((ty - this.y) * 38 - this.vy * 7.5) * dt;
    this.y += this.vy * dt;
    if (this.air > 0) {
      this.vAir -= SLING.grav * dt; this.air += this.vAir * dt;
      if (this.air <= 0) {
        const imp = -this.vAir;
        this.air = 0; this.vAir = 0;
        this.vy -= imp * 0.32; this.vsq -= imp * 0.22; this.vp -= imp * 0.05;
        this.vx *= 0.97; this.vz *= 0.97;
        this.onLand?.(imp);
      }
    }
    const sqT = pulling ? -0.07 * this.charge : 0;
    this.vsq += ((sqT - this.sq) * 240 - this.vsq * 13) * dt; this.sq += this.vsq * dt;
    m.root.scale.set(1 - this.sq * 0.45, 1 - this.sq * 0.3, 1 + this.sq);
    const tp = this.air > 0 ? clamp(this.vAir * 0.035, -0.18, 0.24)
      : Math.atan2(hb - hs, L * 2) * (lift > 0.5 ? 0.3 : 1) + m.plane * sf * sf + (pulling ? 0.05 * this.charge : 0);
    this.vp += ((tp - this.pitch) * 30 - this.vp * 7) * dt;
    this.pitch += this.vp * dt;
    const lean = this.yawRate * Math.abs(vF) * 0.035;
    const tr = Math.atan2(hst - hp, B * 2) * (lift > 0.5 ? 0.3 : 1) + clamp(lean, -0.28, 0.28);
    this.vr += ((tr - this.roll) * 26 - this.vr * 6) * dt;
    this.roll += this.vr * dt;

    this.group.position.set(this.x, this.y + this.air, this.z);
    this.group.rotation.set(this.pitch, this.heading, this.roll);

    m.update({ t, dt, speed: vF, sf, throttle: pulling ? this.charge : th < 0 ? th : Math.max(0, sf - 0.2), steer: this.steer * ctl, yaw: this.yawRate, lean, wind: 1, charge: this.charge, air: this.air });
    this.cargoGroup.children.forEach((o, i) => { o.rotation.z = Math.sin(t * 3 + i) * 0.08; o.position.y = Math.floor(i / 2) * 0.15 + Math.abs(Math.sin(t * 2.5 + i)) * 0.05; });

    this.emitFx(dt, sf, vF);
  }

  /** Release the slingshot: speed jumps to the launch speed (charge-scaled), hop + stretch kick. */
  private fire(vF: number, auto: boolean) {
    const c = this.charge;
    const perfect = !auto && c >= SLING.perfect;
    const mult = perfect ? SLING.perfectMult : c >= 0.999 ? 1 : 0.22 + 0.74 * c;
    const target = this.launchSpeed * mult * (this.boost > 0 ? 1.3 : 1);
    const nv = vF >= target ? vF + target * 0.04 : target;
    if (c > 0.5) { this.vAir = (1.4 + 5.2 * c) * clamp(6.5 / this.def.length, 0.5, 1.15); this.air = 0.01; }
    this.vsq += 2.4 * (0.4 + c);
    this.vp += 1.2 * c;
    this.charge = 0; this.full = 0;
    this.launches++; this.lastLaunch = this.t; this.lastPerfect = perfect;
    this.onLaunch?.(c, perfect);
    return nv;
  }

  private toWorld(v: THREE.Vector3, out = tmp) { return out.copy(v).applyMatrix4(this.group.matrixWorld); }

  private emitFx(dt: number, sf: number, vF: number) {
    const m = this.model, sp = this.fx.spray;
    this.group.updateMatrixWorld();
    const spd = this.air > 0.12 ? 0 : Math.abs(vF);
    this.sprayT += dt * spd * 2.2;
    const lift = m.lift(sf) > 0.8;
    while (this.sprayT > 1) {
      this.sprayT -= 1;
      for (let i = 0; i < 2; i++) {
        const b = this.toWorld(m.bow[i]);
        const side = i ? 1 : -1;
        const c = Math.cos(this.heading), s = Math.sin(this.heading);
        const out = 1.5 + spd * 0.25;
        sp.emit(b.x, b.y + 0.1, b.z, c * side * out + this.vx * 0.3, 1.6 + spd * 0.22, -s * side * out + this.vz * 0.3,
          { size: 0.35 + sf * 0.45, life: 0.6, grav: 9, drag: 1.2, color: 0xffffff });
      }
      if (lift) break;
    }
    if (m.rooster && sf > 0.45) {
      const r = this.toWorld(m.rooster);
      const n = Math.ceil(dt * 60 * sf);
      for (let i = 0; i < n; i++) sp.emit(r.x, r.y, r.z, -this.vx * 0.35 + (Math.random() - 0.5) * 2, 4 + sf * 5 * Math.random(), -this.vz * 0.35 + (Math.random() - 0.5) * 2, { size: 0.5 + Math.random() * 0.5, life: 0.9, grav: 9, drag: 0.6, color: 0xf6fdff });
    }
    if (m.smoke) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.16 - Math.abs(this.throttle) * 0.08;
        const p = this.toWorld(m.smoke);
        sp.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 0.5 - this.vx * 0.2, 2.2, (Math.random() - 0.5) * 0.5 - this.vz * 0.2, { size: 0.7, life: 2.2, grav: -0.3, drag: 0.9, grow: 3, color: 0x8a8f99 });
      }
    }
    for (const lp of m.splashes) {
      const p = this.toWorld(lp);
      sp.burst(p.x, Math.max(p.y, 0), p.z, 5, 2.2, { size: 0.32, life: 0.55, up: 2.4, color: 0xffffff });
    }
    m.splashes.length = 0;
    if (m.sparkle && Math.random() < dt * 30) {
      const st = this.toWorld(m.stern);
      this.fx.glow.emit(st.x + (Math.random() - 0.5) * 2, st.y + 0.5 + Math.random() * 2, st.z + (Math.random() - 0.5) * 2, 0, 0.6, 0, { size: 0.5, life: 1.6, grav: 0, drag: 0, color: Math.random() > 0.5 ? 0xff9aff : 0x9ad8ff });
    }
  }

  updateWake(dt: number, t: number) {
    const st = this.toWorld(this.model.stern);
    this.wake.update(dt, t, st.x, st.z, -Math.sin(this.heading), -Math.cos(this.heading), this.air > 0.25 ? 0 : this.forwardSpeed, this.model.beam);
  }
}
