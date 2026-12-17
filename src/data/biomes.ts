// Biome table — source of truth for zones along the sea canyon. See vault/design/world-and-biomes.md
export type PropKind =
  | 'palm' | 'sandbar' | 'rock' | 'coral' | 'anemone' | 'kelp' | 'mangrove' | 'lily'
  | 'iceberg' | 'floe' | 'dune' | 'arch' | 'lavarock' | 'smoke' | 'stormrock' | 'glowshroom'
  | 'crystal' | 'buoy';
export type EggPattern = 'spots' | 'stripes' | 'zigzag' | 'swirl' | 'stars' | 'cracks' | 'scales' | 'bands';
export type GuardianKind = 'crab' | 'puffer' | 'serpent' | 'gator' | 'walrus' | 'shark' | 'angler';

export interface Palette {
  deep: number; shallow: number; foam: number;
  skyTop: number; skyHorizon: number; fog: number; sun: number; sunIntensity: number;
  hemiSky: number; hemiGround: number;
  cliffBase: number; cliffBand: number; cliffCap: number;
  wave: number; // wave amplitude scale
  fogNear: number; fogFar: number;
}

export interface Biome extends Palette {
  id: string;
  name: string;
  req: number; // effective Power needed to pass this biome's gate
  props: PropKind[];
  egg: { name: string; a: number; b: number; pattern: EggPattern };
  guardian: { kind: GuardianKind; name: string; color: number; accent: number; scale: number; speed: number };
  baseWeight: number; // kg
}

export const HARBOR: Palette = {
  deep: 0x1d8fb3, shallow: 0x5fe3d6, foam: 0xffffff,
  skyTop: 0x4fb6ff, skyHorizon: 0xcdf3ff, fog: 0xbfeaff, sun: 0xfff1d6, sunIntensity: 2.4,
  hemiSky: 0xcfefff, hemiGround: 0x6b8f6a,
  cliffBase: 0xc9935c, cliffBand: 0xe2b27a, cliffCap: 0x7fd25a,
  wave: 0.35, fogNear: 210, fogFar: 640,
};

export const BIOMES: Biome[] = [
  {
    id: 'shallows', name: 'Sunny Shallows', req: 0,
    deep: 0x139fc0, shallow: 0x62f0d8, foam: 0xffffff,
    skyTop: 0x47b2ff, skyHorizon: 0xd4f6ff, fog: 0xc4efff, sun: 0xfff3d9, sunIntensity: 2.4,
    hemiSky: 0xd2f1ff, hemiGround: 0x9a8a5a,
    cliffBase: 0xd29b5e, cliffBand: 0xedc189, cliffCap: 0x86d65b, wave: 0.7, fogNear: 210, fogFar: 640,
    props: ['sandbar', 'palm', 'rock', 'buoy'],
    egg: { name: 'Sandy Egg', a: 0xfff0c9, b: 0xf2a65a, pattern: 'spots' },
    guardian: { kind: 'crab', name: 'Snoozy Crab', color: 0xff6f4e, accent: 0xffd2a8, scale: 3.4, speed: 9 },
    baseWeight: 2,
  },
  {
    id: 'coral', name: 'Coral Gardens', req: 100,
    deep: 0x1a7fc4, shallow: 0x7ad9f0, foam: 0xfff7fb,
    skyTop: 0x6aa8ff, skyHorizon: 0xffe0f0, fog: 0xf5dcf0, sun: 0xfff0e6, sunIntensity: 2.3,
    hemiSky: 0xffe4f2, hemiGround: 0x8a6b80,
    cliffBase: 0xe58a7e, cliffBand: 0xf7b6a6, cliffCap: 0xff9fc6, wave: 0.8, fogNear: 195, fogFar: 640,
    props: ['coral', 'anemone', 'rock', 'sandbar'],
    egg: { name: 'Coral Egg', a: 0xffc2d8, b: 0xff5f8f, pattern: 'zigzag' },
    guardian: { kind: 'puffer', name: 'Grumpy Puffer', color: 0xffc94d, accent: 0xff7a3d, scale: 3.2, speed: 11 },
    baseWeight: 3,
  },
  {
    id: 'kelp', name: 'Kelp Forest', req: 1.5e3,
    deep: 0x0f6a6a, shallow: 0x3fb59a, foam: 0xeafff4,
    skyTop: 0x5bb3d9, skyHorizon: 0xd6f5e3, fog: 0xb9e6cf, sun: 0xf6ffe0, sunIntensity: 2.1,
    hemiSky: 0xd6ffe9, hemiGround: 0x3c6b4a,
    cliffBase: 0x5e7d5a, cliffBand: 0x7e9e6a, cliffCap: 0x3fae5a, wave: 0.85, fogNear: 165, fogFar: 598,
    props: ['kelp', 'rock', 'kelp', 'anemone'],
    egg: { name: 'Kelp Egg', a: 0xc9f29b, b: 0x2f8f5a, pattern: 'stripes' },
    guardian: { kind: 'serpent', name: 'Kelp Eel', color: 0x3fa86a, accent: 0xd6ff7a, scale: 1.0, speed: 13 },
    baseWeight: 4.5,
  },
  {
    id: 'bayou', name: 'Mangrove Bayou', req: 2e4,
    deep: 0x2e5a3a, shallow: 0x6f9a52, foam: 0xf0f6d8,
    skyTop: 0x8fb39a, skyHorizon: 0xe9edc2, fog: 0xc9d6a8, sun: 0xfff2c2, sunIntensity: 1.9,
    hemiSky: 0xeef5cf, hemiGround: 0x4a4a2a,
    cliffBase: 0x6b5a3a, cliffBand: 0x8a7650, cliffCap: 0x4f8a3a, wave: 0.45, fogNear: 120, fogFar: 494,
    props: ['mangrove', 'lily', 'lily', 'rock'],
    egg: { name: 'Bayou Egg', a: 0xd9e8a0, b: 0x6a5a2a, pattern: 'cracks' },
    guardian: { kind: 'gator', name: 'Bayou Gator', color: 0x4f7a3a, accent: 0xe8f0a0, scale: 1.0, speed: 15 },
    baseWeight: 6,
  },
  {
    id: 'frost', name: 'Frostbite Fjord', req: 2.5e5,
    deep: 0x1d4f8f, shallow: 0x8fd3f0, foam: 0xffffff,
    skyTop: 0x8fb8f0, skyHorizon: 0xf2f8ff, fog: 0xe3efff, sun: 0xf2f7ff, sunIntensity: 2.2,
    hemiSky: 0xf2f8ff, hemiGround: 0x8a9ab0,
    cliffBase: 0x8a9ab8, cliffBand: 0xb8c8e0, cliffCap: 0xffffff, wave: 0.8, fogNear: 165, fogFar: 572,
    props: ['iceberg', 'floe', 'floe', 'rock'],
    egg: { name: 'Frost Egg', a: 0xe8f6ff, b: 0x6fb8ff, pattern: 'cracks' },
    guardian: { kind: 'walrus', name: 'Walrus Warden', color: 0x9a7058, accent: 0xfff6e0, scale: 1.0, speed: 17 },
    baseWeight: 8,
  },
  {
    id: 'dunes', name: 'Sunset Dunes', req: 3e6,
    deep: 0x1f6f9a, shallow: 0x6fd0c8, foam: 0xfff6e0,
    skyTop: 0xff9a6a, skyHorizon: 0xffe1a8, fog: 0xffd9a8, sun: 0xffc98a, sunIntensity: 2.3,
    hemiSky: 0xffe0b8, hemiGround: 0xa86a3a,
    cliffBase: 0xd9853f, cliffBand: 0xf2b062, cliffCap: 0xffd27f, wave: 0.75, fogNear: 180, fogFar: 624,
    props: ['dune', 'arch', 'rock', 'dune'],
    egg: { name: 'Dune Egg', a: 0xffe2a0, b: 0xd96a2a, pattern: 'bands' },
    guardian: { kind: 'shark', name: 'Sand Shark', color: 0xd9a066, accent: 0xfff0d0, scale: 1.0, speed: 19 },
    baseWeight: 10,
  },
  {
    id: 'ember', name: 'Ember Isles', req: 4e7,
    deep: 0x2a1f2f, shallow: 0x8a3f3a, foam: 0xffd2a0,
    skyTop: 0x3a2030, skyHorizon: 0xff7a4a, fog: 0x8a4a3a, sun: 0xffa060, sunIntensity: 1.8,
    hemiSky: 0xffb08a, hemiGround: 0x2a1a1a,
    cliffBase: 0x2f2a2f, cliffBand: 0x4a3a3f, cliffCap: 0xff5a2a, wave: 0.9, fogNear: 135, fogFar: 520,
    props: ['lavarock', 'smoke', 'lavarock', 'rock'],
    egg: { name: 'Ember Egg', a: 0x3a2a2a, b: 0xff6a2a, pattern: 'cracks' },
    guardian: { kind: 'serpent', name: 'Magma Serpent', color: 0x3a2a2a, accent: 0xff7a2a, scale: 1.25, speed: 21 },
    baseWeight: 13,
  },
  {
    id: 'storm', name: 'Thunderhead Sea', req: 5e8,
    deep: 0x16324a, shallow: 0x4a7a8f, foam: 0xe6f4ff,
    skyTop: 0x2a3550, skyHorizon: 0x8fa3b8, fog: 0x6f8296, sun: 0xd8e6ff, sunIntensity: 1.5,
    hemiSky: 0xb8c8e0, hemiGround: 0x2a3040,
    cliffBase: 0x3f4a5a, cliffBand: 0x5a6a7a, cliffCap: 0x8fa3b8, wave: 1.9, fogNear: 105, fogFar: 442,
    props: ['stormrock', 'rock', 'buoy', 'stormrock'],
    egg: { name: 'Storm Egg', a: 0xc8d8f0, b: 0xffe14a, pattern: 'zigzag' },
    guardian: { kind: 'shark', name: 'Storm Shark', color: 0x5a6a8a, accent: 0xffe14a, scale: 1.35, speed: 23 },
    baseWeight: 16,
  },
  {
    id: 'abyss', name: 'Abyssal Glow', req: 7e9,
    deep: 0x06142a, shallow: 0x0f4a6a, foam: 0x7affea,
    skyTop: 0x050a1a, skyHorizon: 0x1a3a5a, fog: 0x0a1a2f, sun: 0x9ad8ff, sunIntensity: 1.1,
    hemiSky: 0x5a8aff, hemiGround: 0x0a0a1a,
    cliffBase: 0x141a2a, cliffBand: 0x1f2a40, cliffCap: 0x3affd0, wave: 0.8, fogNear: 90, fogFar: 416,
    props: ['glowshroom', 'rock', 'glowshroom', 'anemone'],
    egg: { name: 'Glow Egg', a: 0x1a2a4a, b: 0x3affd0, pattern: 'spots' },
    guardian: { kind: 'angler', name: 'Deep Angler', color: 0x2a3a5a, accent: 0x7affea, scale: 1.0, speed: 25 },
    baseWeight: 20,
  },
  {
    id: 'starfall', name: 'Starfall Current', req: 1e11,
    deep: 0x1a0f3a, shallow: 0x6a4ac8, foam: 0xffd6ff,
    skyTop: 0x120a2a, skyHorizon: 0x9a5ad8, fog: 0x4a2a7a, sun: 0xffd6ff, sunIntensity: 1.5,
    hemiSky: 0xd8a8ff, hemiGround: 0x1a0a2a,
    cliffBase: 0x2a1f4a, cliffBand: 0x4a3a7a, cliffCap: 0xff9aff, wave: 0.9, fogNear: 135, fogFar: 546,
    props: ['crystal', 'rock', 'crystal', 'glowshroom'],
    egg: { name: 'Star Egg', a: 0x2a1a5a, b: 0xffe6ff, pattern: 'stars' },
    guardian: { kind: 'serpent', name: 'Star Serpent', color: 0x6a4ac8, accent: 0xffe6ff, scale: 1.4, speed: 27 },
    baseWeight: 25,
  },
];
