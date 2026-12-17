// GPU-light particle pools (spray, splash, smoke, coins, sparkles) and V-shaped foam wakes.
import * as THREE from 'three';
import { heightAt } from '../world/waves';

export interface EmitOpts { life?: number; size?: number; grav?: number; drag?: number; grow?: number; color?: number | THREE.Color }

export class Particles {
  readonly points: THREE.Points;
  private n: number;
  private pos: Float32Array; private col: Float32Array; private siz: Float32Array; private alp: Float32Array;
  private vel: Float32Array; private life: Float32Array; private max: Float32Array; private grav: Float32Array; private drag: Float32Array; private grow: Float32Array; private size0: Float32Array;
  private cursor = 0;
  private c = new THREE.Color();

  constructor(count: number, additive = false) {
    this.n = count;
    this.pos = new Float32Array(count * 3); this.col = new Float32Array(count * 3);
    this.siz = new Float32Array(count); this.alp = new Float32Array(count);
    this.vel = new Float32Array(count * 3); this.life = new Float32Array(count); this.max = new Float32Array(count);
    this.grav = new Float32Array(count); this.drag = new Float32Array(count); this.grow = new Float32Array(count); this.size0 = new Float32Array(count);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alp, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aAlpha; attribute vec3 color; uniform float uScale;
        varying vec3 vC; varying float vA;
        void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aAlpha <= 0.0 ? 0.0 : aSize * uScale / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA;
        void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p);
          if (d > 0.5 || vA <= 0.0) discard;
          float rim = smoothstep(0.32, 0.5, d);
          gl_FragColor = vec4(vC * (1.0 - rim * ${additive ? '0.6' : '0.18'}), vA * (1.0 - smoothstep(0.45, 0.5, d)));
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
  }

  setScale(viewportH: number) { (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = viewportH * 0.55; }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, o: EmitOpts = {}) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = this.max[i] = o.life ?? 1;
    this.size0[i] = this.siz[i] = o.size ?? 0.5;
    this.grav[i] = o.grav ?? 9.8; this.drag[i] = o.drag ?? 0.5; this.grow[i] = o.grow ?? 0;
    this.c.set(o.color ?? 0xffffff);
    this.col[i * 3] = this.c.r; this.col[i * 3 + 1] = this.c.g; this.col[i * 3 + 2] = this.c.b;
    this.alp[i] = 1;
  }

  burst(x: number, y: number, z: number, n: number, speed: number, o: EmitOpts & { up?: number } = {}) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = speed * (0.4 + Math.random() * 0.6);
      this.emit(x, y, z, Math.cos(a) * r, (o.up ?? speed) * (0.6 + Math.random() * 0.6), Math.sin(a) * r, { ...o, size: (o.size ?? 0.5) * (0.6 + Math.random() * 0.7), life: (o.life ?? 1) * (0.7 + Math.random() * 0.5) });
    }
  }

  update(dt: number) {
    const { pos, vel } = this;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { if (this.alp[i] !== 0) this.alp[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.exp(-this.drag[i] * dt);
      vel[i * 3] *= k; vel[i * 3 + 2] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - this.grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const t = Math.max(0, this.life[i] / this.max[i]);
      this.alp[i] = Math.min(1, t * 2.5);
      this.siz[i] = this.size0[i] * (1 + this.grow[i] * (1 - t));
      if (this.grav[i] > 0 && pos[i * 3 + 1] < -0.3) this.life[i] = 0;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true; g.attributes.aAlpha.needsUpdate = true;
  }
}

/** Foam ribbon trailing a boat: bright edges diverge like a Kelvin V. */
export class Wake {
  readonly mesh: THREE.Mesh;
  private N = 48;
  private xs: Float32Array; private zs: Float32Array; private ws: Float32Array; private ages: Float32Array; private dirx: Float32Array; private dirz: Float32Array;
  private head = 0; private count = 0; private acc = 0;
  private pos: Float32Array; private attr: Float32Array;

  constructor(color = 0xffffff) {
    const N = this.N;
    this.xs = new Float32Array(N); this.zs = new Float32Array(N); this.ws = new Float32Array(N); this.ages = new Float32Array(N);
    this.dirx = new Float32Array(N); this.dirz = new Float32Array(N);
    this.pos = new Float32Array(N * 2 * 3); this.attr = new Float32Array(N * 2 * 2);
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aWake', new THREE.BufferAttribute(this.attr, 2).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `attribute vec2 aWake; varying vec2 vW; varying vec3 vP; void main(){ vW = aWake; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uTime; varying vec2 vW; varying vec3 vP;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          float side = abs(vW.y); float age = vW.x;
          float n = h(floor(vP.xz * 1.6));
          float edge = smoothstep(0.62, 0.9, side) * (1.0 - smoothstep(0.97, 1.0, side));
          float core = (1.0 - smoothstep(0.0, 0.35, side)) * (1.0 - smoothstep(0.0, 0.35, age));
          float a = max(edge * (0.85 - age * 0.6), core * 0.7) * step(0.25 + age * 0.55, n + 0.35);
          a *= 1.0 - smoothstep(0.7, 1.0, age);
          if (a < 0.05) discard;
          gl_FragColor = vec4(uColor, a);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  update(dt: number, t: number, x: number, z: number, hx: number, hz: number, speed: number, beam: number) {
    this.acc += dt;
    const N = this.N;
    for (let i = 0; i < N; i++) this.ages[i] += dt;
    if (this.acc > 0.07) {
      this.acc = 0;
      this.head = (this.head + 1) % N;
      this.count = Math.min(N, this.count + 1);
      this.xs[this.head] = x; this.zs[this.head] = z; this.ages[this.head] = 0;
      this.ws[this.head] = Math.min(1, Math.abs(speed) / 6) * beam * 0.5;
      this.dirx[this.head] = hz; this.dirz[this.head] = -hx; // perpendicular
    } else {
      this.xs[this.head] = x; this.zs[this.head] = z;
    }
    const life = 3.2;
    for (let k = 0; k < N; k++) {
      const i = (this.head - k + N) % N;
      const valid = k < this.count;
      const age = valid ? Math.min(1, this.ages[i] / life) : 1;
      const w = this.ws[i] * (1 + age * 6) + 0.3;
      const px = this.xs[i], pz = this.zs[i];
      const y = heightAt(px, pz, t) + 0.12;
      for (let s = 0; s < 2; s++) {
        const sg = s ? 1 : -1, o = (k * 2 + s);
        this.pos[o * 3] = px + this.dirx[i] * w * sg; this.pos[o * 3 + 1] = y; this.pos[o * 3 + 2] = pz + this.dirz[i] * w * sg;
        this.attr[o * 2] = valid && this.ws[i] > 0.05 ? age : 1; this.attr[o * 2 + 1] = sg;
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.aWake.needsUpdate = true;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
  }
}

/** Expanding fading rings: launch shockwaves (upright, facing travel) and landing splashes (flat on water). */
export class Rings {
  readonly group = new THREE.Group();
  private items: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number; r0: number; r1: number }[] = [];
  constructor(count = 14) {
    const geo = new THREE.RingGeometry(0.82, 1, 40);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false; m.frustumCulled = false; m.renderOrder = 3;
      this.group.add(m);
      this.items.push({ m, mat, t: 0, life: 0, r0: 1, r1: 2 });
    }
  }
  /** flat = lies on the water; otherwise upright facing `heading`. */
  spawn(x: number, y: number, z: number, heading: number, flat: boolean, r0: number, r1: number, life: number, color = 0xffffff) {
    const it = this.items.find((i) => i.t >= i.life) ?? this.items[0];
    it.t = 0; it.life = life; it.r0 = r0; it.r1 = r1;
    it.mat.color.setHex(color);
    it.m.position.set(x, y, z);
    if (flat) it.m.rotation.set(-Math.PI / 2, 0, 0); else it.m.rotation.set(0, heading, 0);
    it.m.visible = true;
  }
  update(dt: number) {
    for (const it of this.items) {
      if (it.t >= it.life) { it.m.visible = false; continue; }
      it.t += dt;
      const k = Math.min(1, it.t / it.life), e = 1 - Math.pow(1 - k, 3);
      const r = it.r0 + (it.r1 - it.r0) * e;
      it.m.scale.set(r, r, r);
      it.mat.opacity = (1 - k) * 0.85;
    }
  }
}

/** Dotted aim line on the water while the slingshot is pulled: shows where the launch carries you. */
export class AimLine {
  readonly mesh: THREE.InstancedMesh;
  readonly marker: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private mm: THREE.MeshBasicMaterial;
  private o = new THREE.Object3D();
  private c = new THREE.Color();
  static readonly N = 18;
  constructor() {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
    const g = new THREE.CircleGeometry(0.42, 14); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(g, this.mat, AimLine.N);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(AimLine.N * 3), 3);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
    this.mm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const rg = new THREE.RingGeometry(0.9, 1.25, 32); rg.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(rg, this.mm);
    this.marker.frustumCulled = false; this.marker.renderOrder = 5; this.marker.visible = false;
  }
  /** dist: glide distance; hopAt: distance of the hop landing (0 = no hop). */
  update(on: boolean, x: number, z: number, heading: number, start: number, dist: number, hopAt: number, gold: boolean, t: number) {
    this.mesh.visible = on; this.marker.visible = on && hopAt > 0;
    if (!on) return;
    const fx = -Math.sin(heading), fz = -Math.cos(heading), N = AimLine.N;
    const step = Math.max(1.2, dist / N);
    const base = gold ? 0xffd23f : 0xffffff;
    for (let i = 0; i < N; i++) {
      const d = start + (i + ((t * 3) % 1)) * step;
      const px = x + fx * d, pz = z + fz * d;
      this.o.position.set(px, heightAt(px, pz, t) + 0.42, pz);
      const s = d - start > dist ? 0 : 1 - (i / N) * 0.55;
      this.o.scale.setScalar(s);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
      this.mesh.setColorAt(i, this.c.setHex(base));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (hopAt > 0) {
      const px = x + fx * (start + hopAt), pz = z + fz * (start + hopAt);
      this.marker.position.set(px, heightAt(px, pz, t) + 0.45, pz);
      const pulse = 1 + Math.sin(t * 10) * 0.08;
      this.marker.scale.setScalar(pulse * (gold ? 1.25 : 1));
      this.mm.color.setHex(base);
    }
  }
}
