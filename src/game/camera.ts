// Third-person follow camera: trails the boat heading, drag to orbit (drifts back), wheel zoom,
// slingshot wind-up (camera tightens while pulling), launch punch (FOV + pull-back), impact shake, keeps out of cliffs.
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/math';
import type { Boat } from '../entities/boat';
import type { Land } from '../world/land';
import { heightAt } from '../world/waves';
import type { Input } from './input';

export class FollowCam {
  yaw = Math.PI; pitch = 0.34; zoom = 1;
  private yawOff = 0; private pitchOff = 0;
  private shakeT = 0; private shakeA = 0;
  private kickV = 0;
  readonly focus = new THREE.Vector3();
  private pos = new THREE.Vector3();
  intro = 0;

  constructor(readonly cam: THREE.PerspectiveCamera) {}

  shake(a: number) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = 0.45; }
  /** Launch punch: brief FOV widen + pull-back. */
  kick(a: number) { this.kickV = Math.max(this.kickV, a); }

  snap(b: Boat) { this.yaw = b.heading; this.focus.set(b.x, b.y + 2, b.z); this.update(0, b, null, null, 0, true); }

  update(dt: number, b: Boat, input: Input | null, land: Land | null, time: number, snap = false) {
    const now = performance.now() / 1000;
    if (input) {
      this.yawOff -= input.orbitX; this.pitchOff = clamp(this.pitchOff + input.orbitY, -0.25, 0.75);
      this.zoom = clamp(this.zoom + input.zoom, 0.55, 1.9);
      const idle = now - input.lastOrbit > 1.6;
      if (idle && b.speed > 2) { this.yawOff = damp(this.yawOff, 0, 1.2, dt); this.pitchOff = damp(this.pitchOff, 0, 1.2, dt); }
    }
    const L = b.def.length;
    this.kickV = damp(this.kickV, 0, 3.2, dt);
    const dist = (11 + L * 1.05) * this.zoom * (1 + this.intro * 1.6) * (1 - b.charge * 0.08 + this.kickV * 0.14);
    const pitch = clamp(this.pitch + this.pitchOff + this.intro * 0.25, 0.08, 1.25);
    this.yaw = snap ? b.heading + this.yawOff : dampAngle(this.yaw, b.heading + this.yawOff, 3.2, dt);
    const fx = b.x - Math.sin(b.heading) * Math.min(6, b.speed * 0.25), fz = b.z - Math.cos(b.heading) * Math.min(6, b.speed * 0.25);
    const fy = b.y + b.air * 0.55 + 2.2;
    if (snap) this.focus.set(fx, fy, fz);
    else { this.focus.x = damp(this.focus.x, fx, 8, dt); this.focus.z = damp(this.focus.z, fz, 8, dt); this.focus.y = damp(this.focus.y, fy, 4, dt); }
    const back = Math.cos(pitch) * dist, up = Math.sin(pitch) * dist;
    this.pos.set(this.focus.x + Math.sin(this.yaw) * back, this.focus.y + up, this.focus.z + Math.cos(this.yaw) * back);
    if (land) {
      // keep the camera out of the canyon walls: pull in toward the boat
      for (let i = 0; i < 6 && land.sample(this.pos.x, this.pos.z) < 1.5 && Math.abs(this.pos.x) > 30; i++) {
        this.pos.lerp(this.focus, 0.25); this.pos.y += 1.2;
      }
    }
    this.pos.y = Math.max(this.pos.y, heightAt(this.pos.x, this.pos.z, time) + 1.6);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeA * Math.max(0, this.shakeT / 0.45);
      this.pos.x += (Math.random() - 0.5) * a; this.pos.y += (Math.random() - 0.5) * a; this.pos.z += (Math.random() - 0.5) * a;
    }
    this.cam.position.copy(this.pos);
    this.cam.lookAt(this.focus);
    const sf = clamp(b.speed / Math.max(10, b.maxSpeed), 0, 1.4);
    const fov = 55 + sf * 6 - b.charge * 4 + this.kickV * 11;
    if (Math.abs(this.cam.fov - fov) > 0.05) { this.cam.fov = damp(this.cam.fov, fov, this.kickV > 0.3 ? 9 : 3, dt || 1); this.cam.updateProjectionMatrix(); }
  }
}
