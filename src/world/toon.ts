// Toon materials, ink outlines and geometry helpers shared by every model.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** MeshToonMaterial lacks a typed flatShading prop, but the renderer honours it on any material. */
export function setFlat<T extends THREE.Material>(m: T, flat: boolean): T {
  (m as unknown as { flatShading: boolean }).flatShading = flat;
  return m;
}

let gradient: THREE.DataTexture | null = null;
/** 3-band ramp for MeshToonMaterial (shadow / mid / lit). */
export function toonRamp(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([110, 110, 110, 255, 185, 185, 185, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const matCache = new Map<string, THREE.MeshToonMaterial>();
/** Shared flat-shaded toon material using vertex colours. */
export function vcolMat(opts: { emissive?: number; transparent?: boolean; opacity?: number; side?: THREE.Side } = {}) {
  const key = JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      vertexColors: true, gradientMap: toonRamp(),
      emissive: opts.emissive ?? 0x000000, transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
    });
    setFlat(m, true);
    matCache.set(key, m);
  }
  return m;
}

export function toonMat(color: number, opts: { emissive?: number; emissiveIntensity?: number; flat?: boolean; transparent?: boolean; opacity?: number; side?: THREE.Side } = {}) {
  const m = new THREE.MeshToonMaterial({
    color, gradientMap: toonRamp(),
    emissive: opts.emissive ?? 0, emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide,
  });
  return setFlat(m, opts.flat ?? true);
}

// ---------- ink outline (inverted hull, ~constant screen thickness) ----------
const outlineMats = new Map<string, THREE.ShaderMaterial>();
export function outlineMaterial(color = 0x123047, thickness = 0.035): THREE.ShaderMaterial {
  const key = color + ':' + thickness;
  let m = outlineMats.get(key);
  if (m) return m;
  m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(color) }, uThick: { value: thickness } }]),
    vertexShader: /* glsl */ `
      uniform float uThick;
      #include <fog_pars_vertex>
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        float d = -mvPosition.z;
        mvPosition.xyz += n * uThick * clamp(d * 0.02, 0.5, 4.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
        #include <fog_fragment>
      }`,
    side: THREE.BackSide,
    fog: true,
  });
  outlineMats.set(key, m);
  return m;
}

const outlineGeoCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Smooth-normal copy of a geometry so the extruded hull has no cracks at hard edges. */
export function outlineGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  let o = outlineGeoCache.get(g);
  if (o) return o;
  const pos = new THREE.BufferGeometry();
  pos.setAttribute('position', g.getAttribute('position').clone());
  if (g.index) pos.setIndex(g.index.clone());
  o = mergeVertices(pos, 1e-3);
  o.computeVertexNormals();
  outlineGeoCache.set(g, o);
  return o;
}

/** Mesh + ink outline child. */
export function inked(geom: THREE.BufferGeometry, mat: THREE.Material, thickness = 0.035, color = 0x123047): THREE.Mesh {
  const mesh = new THREE.Mesh(geom, mat);
  const ol = new THREE.Mesh(outlineGeometry(geom), outlineMaterial(color, thickness));
  ol.raycast = () => {};
  ol.name = 'outline';
  mesh.add(ol);
  return mesh;
}

// ---------- geometry building ----------
export type Part = { g: THREE.BufferGeometry; c: number | THREE.Color };
/** Apply a transform to a geometry (returns same geometry). */
export function xf(g: THREE.BufferGeometry, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
  g.applyMatrix4(m);
  return g;
}
export function paint(g: THREE.BufferGeometry, c: number | THREE.Color): THREE.BufferGeometry {
  const col = c instanceof THREE.Color ? c : new THREE.Color(c);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
/** Merge painted parts into one vertex-coloured geometry (all non-indexed for safety). */
export function merge(parts: Part[]): THREE.BufferGeometry {
  const gs = parts.map(({ g, c }) => {
    let gg = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(gg.attributes)) if (k !== 'position' && k !== 'normal') gg.deleteAttribute(k);
    gg = paint(gg, c);
    if (!gg.getAttribute('normal')) gg.computeVertexNormals();
    return gg;
  });
  const out = mergeGeometries(gs, false)!;
  out.computeBoundingSphere();
  return out;
}
/** Randomly push vertices for an organic low-poly look (keeps shared vertices together). */
export function jitter(g: THREE.BufferGeometry, amt: number, seed = 1): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const h = (x: number, y: number, z: number) => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.13) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 100;
    const qx = Math.round(x * k) / k, qy = Math.round(y * k) / k, qz = Math.round(z * k) / k;
    pos.setXYZ(i, x + h(qx, qy, qz) * amt, y + h(qy, qz, qx) * amt, z + h(qz, qx, qy) * amt);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// Shorthand primitive constructors (all centred, y-up)
export const G = {
  box: (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg),
  cone: (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg),
  sph: (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h),
  ico: (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d),
  dod: (r: number) => new THREE.DodecahedronGeometry(r, 0),
  tor: (r: number, t: number, rs = 6, ts = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
  cap: (r: number, l: number, cs = 4, rs = 8) => new THREE.CapsuleGeometry(r, l, cs, rs),
};
