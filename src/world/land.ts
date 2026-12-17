// One land representation for everything: rasterised land mask -> exact signed distance field.
// Used for shore foam (GPU texture), wave damping near shores, and boat collisions (CPU).
import * as THREE from 'three';
import { WORLD, worldEndZ } from '../core/config';
import { fbm } from '../core/math';

export interface Circle { x: number; z: number; r: number }
export interface Rect { x0: number; x1: number; z0: number; z1: number; wood?: boolean }

const MAXD = 40; // metres encoded in the texture

function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, zz: Float64Array) {
  let k = 0; v[0] = 0; zz[0] = -1e20; zz[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= zz[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; zz[k] = s; zz[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (zz[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
/** Squared Euclidean distance to the nearest `true` cell (Felzenszwalb–Huttenlocher). */
function edt2d(mask: Uint8Array, w: number, h: number, want: number): Float64Array {
  const INF = 1e12, n = Math.max(w, h);
  const out = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = mask[i] === want ? 0 : INF;
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), zz = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = out[y * w + x];
    edt1d(f, h, d, v, zz);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = out[y * w + x];
    edt1d(f, w, d, v, zz);
    for (let x = 0; x < w; x++) out[y * w + x] = d[x];
  }
  return out;
}

export class Land {
  circles: Circle[] = [];
  rects: Rect[] = [];
  readonly res = 1;
  readonly x0 = -WORLD.halfWidth - 12;
  readonly zTop = WORLD.harborStart + 12;
  readonly w = Math.ceil((WORLD.halfWidth * 2 + 24) / this.res);
  readonly h = Math.ceil((this.zTop - (worldEndZ() - 30)) / this.res);
  sd = new Float32Array(0);
  tex!: THREE.DataTexture;

  /** Inner x-extent of the cliff at the waterline (positive number; walls at ±edge). */
  wallEdge(z: number, side: -1 | 1): number {
    const o = side > 0 ? 0 : 77.7;
    let inset = 2 + 7 * fbm(z * 0.012 + o, o) + 2.5 * fbm(z * 0.06 + o, 3 + o);
    if (z > WORLD.harborEnd + 10) inset = 1 + 2 * fbm(z * 0.03 + o, o); // harbor walls are straighter
    if (z > WORLD.harborStart - 4) inset = 99; // back wall of the harbor
    return WORLD.halfWidth - inset;
  }

  isLand(x: number, z: number, visual = false): boolean {
    if (z > WORLD.harborStart) return true;
    if (x <= -this.wallEdge(z, -1) || x >= this.wallEdge(z, 1)) return true;
    for (const c of this.circles) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r) return true; }
    for (const r of this.rects) if ((!visual || !r.wood) && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true;
    return false;
  }

  build() {
    const { w, h, res } = this;
    const mask = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) {
      const z = this.zTop - (j + 0.5) * res;
      for (let i = 0; i < w; i++) mask[j * w + i] = this.isLand(this.x0 + (i + 0.5) * res, z) ? 1 : 0;
    }
    const toLand = edt2d(mask, w, h, 1);
    const toWater = edt2d(mask, w, h, 0);
    this.sd = new Float32Array(w * h);
    const tex = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const d = mask[i] ? -Math.sqrt(toWater[i]) * res : Math.sqrt(toLand[i]) * res;
      this.sd[i] = d;
      tex[i] = Math.round(Math.max(0, Math.min(1, d / MAXD)) * 255);
    }
    // Shore foam/shallows texture: wooden docks and piers stand on stilts, so they get no surf ring.
    const hc = Math.min(h, Math.ceil((this.zTop + 30) / res));
    const vmask = new Uint8Array(w * hc);
    for (let j = 0; j < hc; j++) {
      const z = this.zTop - (j + 0.5) * res;
      for (let i = 0; i < w; i++) vmask[j * w + i] = this.isLand(this.x0 + (i + 0.5) * res, z, true) ? 1 : 0;
    }
    const vLand = edt2d(vmask, w, hc, 1);
    for (let i = 0; i < w * (hc - 8); i++) tex[i] = vmask[i] ? 0 : Math.round(Math.max(0, Math.min(1, (Math.sqrt(vLand[i]) * res) / MAXD)) * 255);
    this.tex = new THREE.DataTexture(tex, w, h, THREE.RedFormat, THREE.UnsignedByteType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
    this.tex.needsUpdate = true;
  }

  /** Signed distance in metres (positive = open water). Bilinear. */
  sample(x: number, z: number): number {
    const fx = (x - this.x0) / this.res - 0.5, fz = (this.zTop - z) / this.res - 0.5;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) return -10;
    const tx = fx - i, tz = fz - j, w = this.w, s = this.sd;
    const a = s[j * w + i], b = s[j * w + i + 1], c = s[(j + 1) * w + i], d = s[(j + 1) * w + i + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  grad(x: number, z: number): [number, number] {
    const e = 0.75;
    const gx = this.sample(x + e, z) - this.sample(x - e, z);
    const gz = this.sample(x, z + e) - this.sample(x, z - e);
    const l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  }
  /** GPU mapping: uv = ((x - x0)/W, (zTop - z)/H) */
  rectUniform(): THREE.Vector4 { return new THREE.Vector4(this.x0, this.zTop, this.w * this.res, this.h * this.res); }
  get maxD() { return MAXD; }
}
