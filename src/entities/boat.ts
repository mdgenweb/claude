// Boat entity: arcade sailing physics, wave buoyancy (spring-damped), lean/plane, FX hooks, cargo display.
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

export class Boat {
  def!: BoatDef;
  model!: BoatModel;
  readonly group = new THREE.Group();
  readonly cargoGroup = new THREE.Group();
  readonly wake: Wake;
  x = 0; z = 0; heading = 0; vx = 0; vz = 0; yawRate = 0;
  y = 0; vy = 0; pitch = 0; vp = 0; roll = 0; vr = 0;
  throttle = 0; steer = 0;
  maxSpeed = 10;
  accelMul = 1;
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
  get forwardSpeed() { return -Math.sin(this.heading) * this.vx - Math.cos(this.heading) * this.vz; }
  fwd(out = tmp) { return out.set(-Math.sin(this.heading), 0, -Math.cos(this.heading)); }

  place(x: number, z: number, heading: number) {
    this.x = x; this.z = z; this.heading = heading; this.vx = this.vz = this.yawRate = 0;
    this.y = heightAt(x, z, this.t); this.vy = 0;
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
    const vmax = this.maxSpeed * (this.boost > 0 ? 1.45 : 1);
    const th = this.throttle * ctl;
    if (th > 0) vF += d.accel * this.accelMul * th * dt * Math.max(0, 1 - vF / vmax) * 1.6;
    else if (th < 0) vF += d.accel * th * dt * 0.6 * Math.max(0, 1 + vF / (vmax * 0.35));
    vF *= Math.exp(-(th === 0 ? 0.55 : 0.12) * dt);
    if (vF > vmax * 1.02) vF = damp(vF, vmax, 3, dt);
    vR *= Math.exp(-3.2 * dt);
    const sf = clamp(Math.abs(vF) / Math.max(1, vmax), 0, 1);
    const grip = clamp(0.35 + sf * 1.1, 0, 1.15) * (vF < -0.3 ? -1 : 1);
    this.yawRate = damp(this.yawRate, -this.steer * ctl * d.turn * grip, 5, dt);
    this.heading = wrapAngle(this.heading + this.yawRate * dt);
    // re-project velocity onto the new heading (keel bites)
    const s2 = Math.sin(this.heading), c2 = Math.cos(this.heading);
    this.vx = -s2 * vF + c2 * vR;
    this.vz = -c2 * vF - s2 * vR;
    this.x += this.vx * dt; this.z += this.vz * dt;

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
    const tp = Math.atan2(hb - hs, L * 2) * (lift > 0.5 ? 0.3 : 1) + m.plane * sf * sf;
    this.vp += ((tp - this.pitch) * 30 - this.vp * 7) * dt;
    this.pitch += this.vp * dt;
    const lean = this.yawRate * Math.abs(vF) * 0.035;
    const tr = Math.atan2(hst - hp, B * 2) * (lift > 0.5 ? 0.3 : 1) + clamp(lean, -0.28, 0.28);
    this.vr += ((tr - this.roll) * 26 - this.vr * 6) * dt;
    this.roll += this.vr * dt;

    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.set(this.pitch, this.heading, this.roll);

    m.update({ t, dt, speed: vF, sf, throttle: th, steer: this.steer * ctl, yaw: this.yawRate, lean, wind: 1 });
    this.cargoGroup.children.forEach((o, i) => { o.rotation.z = Math.sin(t * 3 + i) * 0.08; o.position.y = Math.floor(i / 2) * 0.15 + Math.abs(Math.sin(t * 2.5 + i)) * 0.05; });

    this.emitFx(dt, sf, vF);
  }

  private toWorld(v: THREE.Vector3, out = tmp) { return out.copy(v).applyMatrix4(this.group.matrixWorld); }

  private emitFx(dt: number, sf: number, vF: number) {
    const m = this.model, sp = this.fx.spray;
    this.group.updateMatrixWorld();
    const spd = Math.abs(vF);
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
    this.wake.update(dt, t, st.x, st.z, -Math.sin(this.heading), -Math.cos(this.heading), this.forwardSpeed, this.model.beam);
  }
}
