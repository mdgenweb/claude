// Chibi captain who rides every boat: steers a wheel, holds a tiller or rows.
import * as THREE from 'three';
import { G, inked, merge, vcolMat, xf } from '../world/toon';

export type Pose = 'wheel' | 'tiller' | 'row' | 'sit';
export interface CaptainLook { coat: number; hat: number; trim: number; skin?: number }

export class Captain {
  root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  pose: Pose;
  private cheer = 0;

  constructor(look: CaptainLook, pose: Pose) {
    this.pose = pose;
    const skin = look.skin ?? 0xffd2b0;
    const m = vcolMat();
    const torso = merge([
      { g: xf(G.cyl(0.32, 0.42, 0.75, 8), [0, 0.55, 0]), c: look.coat },
      { g: xf(G.cyl(0.43, 0.43, 0.12, 8), [0, 0.22, 0]), c: look.trim },
      { g: xf(G.box(0.08, 0.45, 0.05), [0, 0.6, -0.33]), c: look.trim },
      { g: xf(G.cyl(0.22, 0.26, 0.26, 7), [0, 0.03, 0]), c: 0x2a3550 },
    ]);
    this.body.add(inked(torso, m, 0.02));
    const headGeo = merge([
      { g: xf(G.sph(0.36, 10, 8), [0, 0, 0]), c: skin },
      { g: xf(G.sph(0.06, 6, 4), [-0.12, 0.03, -0.32]), c: 0x1a1a2a },
      { g: xf(G.sph(0.06, 6, 4), [0.12, 0.03, -0.32]), c: 0x1a1a2a },
      { g: xf(G.sph(0.05, 5, 4), [-0.2, -0.08, -0.28]), c: 0xff9a9a },
      { g: xf(G.sph(0.05, 5, 4), [0.2, -0.08, -0.28]), c: 0xff9a9a },
      // tricorn-ish hat
      { g: xf(G.cyl(0.5, 0.5, 0.08, 3), [0, 0.24, 0.02], [0, Math.PI, 0]), c: look.hat },
      { g: xf(G.cyl(0.28, 0.33, 0.28, 8), [0, 0.38, 0]), c: look.hat },
      { g: xf(G.cyl(0.335, 0.335, 0.07, 8), [0, 0.28, 0]), c: look.trim },
    ]);
    this.head.add(inked(headGeo, m, 0.02));
    this.head.position.y = 1.2;
    const arm = () => merge([
      { g: xf(G.cyl(0.09, 0.11, 0.5, 6), [0, -0.25, 0]), c: look.coat },
      { g: xf(G.sph(0.1, 6, 5), [0, -0.52, 0]), c: skin },
    ]);
    this.armL.add(inked(arm(), m, 0.015)); this.armR.add(inked(arm(), m, 0.015));
    this.armL.position.set(-0.38, 0.85, 0); this.armR.position.set(0.38, 0.85, 0);
    this.body.add(this.head, this.armL, this.armR);
    this.root.add(this.body);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name !== 'outline') o.castShadow = true; });
  }

  celebrate() { this.cheer = 1.6; }

  /** phase: rowing phase (radians) for row pose; steer -1..1; lean: radians */
  update(dt: number, t: number, steer: number, lean: number, phase: number) {
    this.cheer = Math.max(0, this.cheer - dt);
    const bob = Math.sin(t * 2.2) * 0.03;
    this.body.position.y = bob;
    this.body.rotation.z = -lean * 0.6;
    this.head.rotation.y = -steer * 0.5;
    this.head.rotation.z = Math.sin(t * 1.3) * 0.05;
    if (this.cheer > 0) {
      const w = Math.sin(t * 18) * 0.4;
      this.armL.rotation.set(0, 0, -2.6 + w); this.armR.rotation.set(0, 0, 2.6 - w);
      this.body.position.y = Math.abs(Math.sin(t * 9)) * 0.25;
      return;
    }
    switch (this.pose) {
      case 'wheel':
        this.armL.rotation.set(-1.2, 0, -0.3 + steer * 0.5); this.armR.rotation.set(-1.2, 0, 0.3 + steer * 0.5);
        break;
      case 'tiller':
        this.armR.rotation.set(0.9, 0, 0.5 + steer * 0.4); this.armL.rotation.set(-0.2 + Math.sin(t * 2) * 0.1, 0, -0.35);
        break;
      case 'row': {
        const s = Math.sin(phase), c = Math.cos(phase);
        this.armL.rotation.set(-1.1 - s * 0.6, 0, -0.5 - c * 0.15); this.armR.rotation.set(-1.1 - s * 0.6, 0, 0.5 + c * 0.15);
        this.body.rotation.x = s * 0.25;
        break;
      }
      case 'sit':
        this.armL.rotation.set(-0.8, 0, -0.5); this.armR.rotation.set(-0.8, 0, 0.5);
        break;
    }
  }
}
