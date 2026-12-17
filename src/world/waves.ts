// Gerstner waves shared by the GPU water shader and CPU buoyancy so boats ride the visible surface.
import { REGIONS, regionBlend } from './regions';

const G = 9.8;
const SPEED = 0.8; // global time scale (calmer, toy-like)
const RAW = [
  { dir: [1, 0.35], len: 34, amp: 0.55, q: 0.5 },
  { dir: [-0.45, 1], len: 21, amp: 0.32, q: 0.55 },
  { dir: [0.75, -0.65], len: 13, amp: 0.18, q: 0.6 },
  { dir: [-0.9, -0.35], len: 8, amp: 0.09, q: 0.6 },
];
export const WAVES = RAW.map((w) => {
  const l = Math.hypot(w.dir[0], w.dir[1]);
  const k = (Math.PI * 2) / w.len;
  return { dx: w.dir[0] / l, dz: w.dir[1] / l, k, w: Math.sqrt(G * k) * SPEED, a: w.amp, q: w.q };
});

export function waveScaleAt(z: number): number {
  const [a, b, t] = regionBlend(z);
  return REGIONS[a].wave * (1 - t) + REGIONS[b].wave * t;
}

const tmp = { x: 0, y: 0, z: 0 };
/** Displaced surface point of the undisplaced grid point (x,z). */
export function displace(x: number, z: number, t: number, s: number, out = tmp) {
  let ox = x, oy = 0, oz = z;
  for (const w of WAVES) {
    const ph = w.k * (w.dx * x + w.dz * z) - w.w * t;
    const c = Math.cos(ph), sn = Math.sin(ph);
    const a = w.a * s;
    ox += w.q * a * w.dx * c;
    oz += w.q * a * w.dz * c;
    oy += a * sn;
  }
  out.x = ox; out.y = oy; out.z = oz;
  return out;
}

let shore: ((x: number, z: number) => number) | null = null;
/** Hook the land SDF so CPU waves are damped near shores exactly like the shader. */
export function setShoreSampler(fn: (x: number, z: number) => number) { shore = fn; }
const sstep = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Water height at world (x,z): inverts the horizontal Gerstner shift with 3 fixed-point steps. */
export function heightAt(x: number, z: number, t: number): number {
  let s = waveScaleAt(z);
  if (shore) s *= 0.35 + 0.65 * sstep(0, 8, Math.max(0, shore(x, z)));
  let px = x, pz = z;
  for (let i = 0; i < 3; i++) {
    const d = displace(px, pz, t, s);
    px -= d.x - x; pz -= d.z - z;
  }
  return displace(px, pz, t, s).y;
}

export const GLSL_WAVES = /* glsl */ `
  uniform vec4 uWaveA[4]; // dx, dz, k, omega
  uniform vec2 uWaveB[4]; // amp, steepness
  vec3 gerstner(vec2 p, float t, float s, out vec3 nrm) {
    vec3 o = vec3(p.x, 0.0, p.y);
    vec3 n = vec3(0.0, 1.0, 0.0);
    for (int i = 0; i < 4; i++) {
      vec4 A = uWaveA[i]; vec2 B = uWaveB[i];
      float ph = A.z * dot(A.xy, p) - A.w * t;
      float c = cos(ph), sn = sin(ph);
      float a = B.x * s;
      o.x += B.y * a * A.x * c;
      o.z += B.y * a * A.y * c;
      o.y += a * sn;
      float wa = A.z * a;
      n.x -= A.x * wa * c;
      n.z -= A.y * wa * c;
      n.y -= B.y * wa * sn;
    }
    nrm = normalize(n);
    return o;
  }
`;
export const waveUniforms = () => ({
  uWaveA: { value: WAVES.map((w) => [w.dx, w.dz, w.k, w.w]).flat() },
  uWaveB: { value: WAVES.map((w) => [w.a, w.q]).flat() },
});
