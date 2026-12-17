// Region blending along the canyon: index 0 = harbor, 1..10 = biomes. Shared by CPU + shaders.
import * as THREE from 'three';
import { WORLD } from '../core/config';
import { BIOMES, HARBOR, type Palette } from '../data/biomes';
import { smooth } from '../core/math';

export const REGIONS: Palette[] = [HARBOR, ...BIOMES];
export const BLEND_W = 28 / WORLD.biomeLen; // fraction of a biome used for cross-fades

/** Returns [indexA, indexB, t] so value = mix(R[a], R[b], t). */
export function regionBlend(z: number): [number, number, number] {
  const c = (WORLD.harborEnd - z) / WORLD.biomeLen;
  if (c < -BLEND_W) return [0, 0, 0];
  if (c < 0) return [0, 1, smooth((c + BLEND_W) / BLEND_W)];
  const n = REGIONS.length - 1;
  const r0 = Math.min(n, Math.floor(c) + 1);
  if (r0 >= n) return [n, n, 0];
  const f = c - Math.floor(c);
  const t = f > 1 - BLEND_W ? smooth((f - (1 - BLEND_W)) / BLEND_W) : 0;
  return [r0, r0 + 1, t];
}

const ca = new THREE.Color(), cb = new THREE.Color();
export function blendColor(key: keyof Palette, z: number, out: THREE.Color): THREE.Color {
  const [a, b, t] = regionBlend(z);
  ca.set(REGIONS[a][key] as number); cb.set(REGIONS[b][key] as number);
  return out.copy(ca).lerp(cb, t);
}
export function blendNum(key: keyof Palette, z: number): number {
  const [a, b, t] = regionBlend(z);
  return (REGIONS[a][key] as number) * (1 - t) + (REGIONS[b][key] as number) * t;
}

/** GLSL twin of regionBlend; expects uniforms uHarborEnd, uBiomeLen, uBlendW. */
export const GLSL_REGION = /* glsl */ `
  uniform float uHarborEnd; uniform float uBiomeLen; uniform float uBlendW;
  void regionBlend(float z, out int a, out int b, out float t) {
    float c = (uHarborEnd - z) / uBiomeLen;
    a = 0; b = 0; t = 0.0;
    if (c < -uBlendW) return;
    if (c < 0.0) { a = 0; b = 1; t = smoothstep(-uBlendW, 0.0, c); return; }
    int r0 = int(min(10.0, floor(c) + 1.0));
    if (r0 >= 10) { a = 10; b = 10; return; }
    float f = fract(c);
    a = r0; b = r0 + 1; t = smoothstep(1.0 - uBlendW, 1.0, f);
  }
`;
export const regionUniforms = () => ({
  uHarborEnd: { value: WORLD.harborEnd },
  uBiomeLen: { value: WORLD.biomeLen },
  uBlendW: { value: BLEND_W },
});
