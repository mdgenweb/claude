// World layout constants. The sea canyon runs along -Z; the harbor sits at the +Z end.
export const WORLD = {
  halfWidth: 70, // cliff walls at x = ±70
  harborStart: 190, // z where the harbor (safe zone) begins (back wall)
  harborEnd: -20, // z of the first sea gate
  biomeLen: 200,
  biomeCount: 10,
} as const;

export const zOfBiomeStart = (i: number): number => WORLD.harborEnd - i * WORLD.biomeLen;
export const worldEndZ = (): number => zOfBiomeStart(WORLD.biomeCount) - 40;

/** Which biome index a z-position is in; -1 = harbor. */
export function biomeAt(z: number): number {
  if (z > WORLD.harborEnd) return -1;
  return Math.min(WORLD.biomeCount - 1, Math.floor((WORLD.harborEnd - z) / WORLD.biomeLen));
}

export const QUALITY = {
  low: { pixelRatio: 1, shadows: false, waterSegs: 120, particles: 600 },
  high: { pixelRatio: 2, shadows: true, waterSegs: 200, particles: 1500 },
};
