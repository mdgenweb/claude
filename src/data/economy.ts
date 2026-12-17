// Economy formulas — tuned with a greedy pacing sim (see vault/design/training-economy.md).
import { BIOMES } from './biomes';
import type { Rng } from '../core/math';

export const RARITIES = [
  { name: 'Common', color: '#cfd8e3', chance: 0.55, mult: 1, hatch: 1 },
  { name: 'Uncommon', color: '#6fe08a', chance: 0.25, mult: 1.8, hatch: 1.15 },
  { name: 'Rare', color: '#4fb6ff', chance: 0.12, mult: 3.5, hatch: 1.3 },
  { name: 'Epic', color: '#c77dff', chance: 0.055, mult: 7, hatch: 1.5 },
  { name: 'Legendary', color: '#ffc93c', chance: 0.02, mult: 16, hatch: 1.8 },
  { name: 'Mythic', color: '#ff5fa2', chance: 0.005, mult: 40, hatch: 2.2 },
] as const;

export const MUTATIONS = [
  { name: '', mult: 1, chance: 1 },
  { name: 'Golden', mult: 2, chance: 0.06 },
  { name: 'Rainbow', mult: 5, chance: 0.015 },
] as const;

export function rollRarity(r: Rng, luck = 1): number {
  const x = r.next() / luck;
  let acc = 0;
  for (let i = RARITIES.length - 1; i > 0; i--) { acc += RARITIES[i].chance; if (x < acc) return i; }
  return 0;
}

export function rollWeight(r: Rng, biome: number): number {
  const base = BIOMES[biome].baseWeight;
  return +(base * (0.6 + 1.6 * Math.pow(r.next(), 2.2))).toFixed(1);
}

export const weightFactor = (biome: number, kg: number) => Math.pow(kg / BIOMES[biome].baseWeight, 0.75);
export const eggValue = (biome: number, rarity: number, kg: number) =>
  30 * Math.pow(7, biome) * RARITIES[rarity].mult * weightFactor(biome, kg);
export const petIncome = (biome: number, rarity: number, kg: number, mutation: number) =>
  3 * Math.pow(5.5, biome) * RARITIES[rarity].mult * weightFactor(biome, kg) * MUTATIONS[mutation].mult;
export const hatchTime = (biome: number, rarity: number) => (20 + 12 * biome) * RARITIES[rarity].hatch;

/** Pet tier by egg rarity: common eggs mostly hatch tier 0, mythic eggs tier 3. */
export function rollTier(r: Rng, rarity: number): number {
  const t = [[0.75, 0.25, 0, 0], [0.3, 0.6, 0.1, 0], [0, 0.45, 0.55, 0], [0, 0.1, 0.75, 0.15], [0, 0, 0.3, 0.7], [0, 0, 0, 1]][rarity];
  let x = r.next();
  for (let i = 0; i < 4; i++) { x -= t[i]; if (x <= 0) return i; }
  return 3;
}
export function rollMutation(r: Rng): number {
  const x = r.next();
  if (x < MUTATIONS[2].chance) return 2;
  if (x < MUTATIONS[2].chance + MUTATIONS[1].chance) return 1;
  return 0;
}

// Current Mill (water treadmill)
export const millGainPerSec = (level: number) => 6 * Math.pow(1.72, level - 1);
export const millUpgradeCost = (level: number) => 40 * Math.pow(2.3, level - 1);

// Dock pens
export const PEN_BASE = 6;
export const PEN_MAX = 12;
export const penUnlockCost = (pens: number) => 120 * Math.pow(9, pens - PEN_BASE);

// Rebirth
export const rebirthCost = (n: number) => ({ money: 2.5e6 * Math.pow(20, n), power: 4e5 * Math.pow(20, n) });
export const rebirthIncomeMult = (n: number) => 1 + 0.5 * n;
export const rebirthTrainMult = (n: number) => 1 + 0.25 * n;

export const speedFromPower = (base: number, effPower: number) => base * (1 + 0.12 * Math.log10(1 + Math.max(0, effPower)));

// ---- Speed model (no gates): trained Speed × boat multiplier → m/s; each area's protectors get faster ----
/** Boat top speed in m/s for an effective Speed stat (trained × boat mult): +17% per area of requirement. */
export const statSpeed = (stat: number) => 9 * Math.pow(1 + Math.max(0, stat), 0.06);
/** Protector top speed: 95% of a boat that has exactly the area's recommended Speed. */
export const protectorSpeed = (b: number) => (b === 0 ? 7.2 : 0.95 * statSpeed(BIOMES[b].req));
/** Seconds a protector needs to wake up and react. */
export const protectorReact = (b: number) => 1.4 - 0.08 * b;
/** How far (m from its nest) and how long (s) a protector chases. */
export const protectorLeash = (b: number) => ({ dist: 140 + 10 * b, time: 16 + 0.6 * b });
/** Cargo weight slows the boat: up to −12% when overloaded. */
export const cargoSlow = (kg: number, capacityKg: number) => 1 - 0.08 * Math.min(1.5, kg / Math.max(1, capacityKg));
/** Best area whose protectors you can outrun. */
export function reachableArea(stat: number): number {
  let a = 0;
  for (let i = 0; i < BIOMES.length; i++) if (stat >= BIOMES[i].req) a = i;
  return a;
}
export const petSellValue = (income: number) => income * 40;

// ---- Slingshot drive: launch speed chosen so steady auto-fire averages statSpeed ----
/** Average speed over one auto-fire cycle as a fraction of launch speed (hop time glides, water drags). */
export function slingAvg(len: number, chargeTime = 0.7, hold = 0.12, drag = 0.62, grav = 22) {
  const hop = (1.4 + 5.2) * Math.min(1.15, Math.max(0.5, 6.5 / len));
  const T = chargeTime + hold, tAir = Math.min(T, (2 * hop) / grav);
  const k = 0.2 * tAir + drag * (T - tAir) - Math.log(0.97);
  return (1 - Math.exp(-k)) / k;
}
