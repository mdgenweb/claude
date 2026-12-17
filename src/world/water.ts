// Stylised toon ocean: Gerstner displacement, region-tinted colours, animated shore-foam rings,
// crest foam, hard sun glints. Grid is dense near the camera and snapped to avoid swimming.
import * as THREE from 'three';
import { GLSL_REGION, REGIONS, regionUniforms } from './regions';
import { GLSL_WAVES, waveUniforms } from './waves';
import type { Land } from './land';

const N = REGIONS.length;
const flat = (key: 'deep' | 'shallow' | 'foam') =>
  REGIONS.flatMap((r) => { const c = new THREE.Color(r[key]); return [c.r, c.g, c.b]; });

const NOISE = /* glsl */ `
  float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
  }
`;

export class Water {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  private step: number;

  constructor(land: Land, segs = 180, half = 460) {
    // Non-linear grid: ~half*0.35*2/segs metres spacing at the centre, coarse at the rim.
    const geo = new THREE.PlaneGeometry(2, 2, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const map = (t: number) => Math.sign(t) * (0.35 * Math.abs(t) + 0.65 * Math.abs(t) ** 3) * half;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, map(pos.getX(i)), 0, map(pos.getZ(i)));
    geo.computeBoundingSphere();
    geo.boundingSphere!.radius = half * 2;
    this.step = (0.35 * half * 2) / segs;

    this.uniforms = {
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.45).normalize() },
      uSunColor: { value: new THREE.Color(0xfff2d8) },
      uSkyColor: { value: new THREE.Color(0xcdf3ff) },
      uFogColor: { value: new THREE.Color(0xbfeaff) },
      uFogNear: { value: 140 },
      uFogFar: { value: 520 },
      uDeep: { value: flat('deep') },
      uShallow: { value: flat('shallow') },
      uFoamC: { value: flat('foam') },
      uWaveS: { value: REGIONS.map((r) => r.wave) },
      uShore: { value: land.tex },
      uShoreRect: { value: land.rectUniform() },
      uShoreMax: { value: land.maxD },
      ...regionUniforms(),
      ...waveUniforms(),
    };

    const common = /* glsl */ `
      #define NREG ${N}
      uniform float uTime; uniform vec3 uCamPos;
      uniform float uWaveS[NREG];
      uniform sampler2D uShore; uniform vec4 uShoreRect; uniform float uShoreMax;
      ${GLSL_REGION}
      ${GLSL_WAVES}
      ${NOISE}
      float shoreDist(vec2 g) {
        vec2 uv = vec2((g.x - uShoreRect.x) / uShoreRect.z, (uShoreRect.y - g.y) / uShoreRect.w);
        return texture(uShore, uv).r * uShoreMax;
      }
      float waveScale(vec2 g, float dShore) {
        int a, b; float t; regionBlend(g.y, a, b, t);
        float s = mix(uWaveS[a], uWaveS[b], t);
        return s * (0.35 + 0.65 * smoothstep(0.0, 8.0, dShore));
      }
    `;

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        ${common}
        varying vec3 vWorld; varying vec2 vGrid; varying float vFade;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec2 g = wp.xz;
          float fade = 1.0 - smoothstep(150.0, 300.0, length(g - uCamPos.xz));
          float s = waveScale(g, shoreDist(g)) * fade;
          vec3 n; vec3 p = gerstner(g, uTime, s, n);
          vWorld = p; vGrid = g; vFade = fade;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${common}
        uniform vec3 uDeep[NREG]; uniform vec3 uShallow[NREG]; uniform vec3 uFoamC[NREG];
        uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSkyColor;
        uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
        varying vec3 vWorld; varying vec2 vGrid; varying float vFade;
        void main() {
          int a, b; float t; regionBlend(vGrid.y, a, b, t);
          vec3 deep = mix(uDeep[a], uDeep[b], t);
          vec3 shallow = mix(uShallow[a], uShallow[b], t);
          vec3 foamC = mix(uFoamC[a], uFoamC[b], t);
          float d = shoreDist(vGrid);
          float s = waveScale(vGrid, d) * vFade;
          vec3 n; vec3 P = gerstner(vGrid, uTime, s, n);
          // fine ripples
          float r1 = vnoise(vGrid * 0.9 + vec2(uTime * 0.6, uTime * 0.3));
          float r2 = vnoise(vGrid * 0.9 + vec2(0.37, 0.0) + vec2(uTime * 0.6, uTime * 0.3));
          float r3 = vnoise(vGrid * 0.9 + vec2(0.0, 0.37) + vec2(uTime * 0.6, uTime * 0.3));
          n = normalize(n + vec3(r2 - r1, 0.0, r3 - r1) * 0.9 * vFade);

          float shallowF = 1.0 - smoothstep(1.5, 24.0, d);
          vec3 base = mix(deep, shallow, shallowF * 0.9);
          float hN = P.y / max(0.25, s * 1.15);
          base = mix(base, shallow * 1.1, smoothstep(0.2, 0.7, hN) * 0.3);

          float ndl = dot(n, uSunDir);
          float band = ndl > 0.6 ? 1.0 : (ndl > 0.25 ? 0.9 : 0.8);
          vec3 col = base * band;

          vec3 V = normalize(uCamPos - vWorld);
          float fr = pow(1.0 - max(dot(n, V), 0.0), 4.0);
          col = mix(col, uSkyColor, fr * 0.5);

          vec3 R = reflect(-uSunDir, n);
          float sp = max(dot(R, V), 0.0);
          float glint = step(0.985, sp) * 0.7;
          float sparkle = step(0.83, vnoise(vGrid * 2.3 + uTime * 0.9)) * step(0.9, sp) * vFade;
          col += uSunColor * (glint + sparkle);

          // foam: shore edge, travelling rings, crests
          float n1 = vnoise(vGrid * 0.3 + uTime * 0.08);
          float edge = 1.0 - smoothstep(0.5, 1.6 + n1 * 1.6, d);
          float ring = step(0.8, fract(d * 0.17 - uTime * 0.3 + n1 * 0.5)) * (1.0 - smoothstep(3.0, 11.0, d));
          float crest = step(0.78, hN + (vnoise(vGrid * 0.7 + uTime * 0.25) - 0.5) * 0.55) * smoothstep(0.25, 0.6, s);
          float foam = max(max(edge, ring * 0.85), crest * 0.8);
          col = mix(col, foamC, foam);

          float dist = length(uCamPos - vWorld);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  update(t: number, cam: THREE.Camera, focus: THREE.Vector3) {
    this.uniforms.uTime.value = t;
    (this.uniforms.uCamPos.value as THREE.Vector3).copy(cam.position);
    this.mesh.position.set(Math.round(focus.x / this.step) * this.step, 0, Math.round(focus.z / this.step) * this.step);
  }
}
