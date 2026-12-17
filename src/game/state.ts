// Persistent player state (Save v1): localStorage (guarded) + claude.hot snapshot for live reloads.
import type { BoatId } from '../data/boats';
import { PEN_BASE, PEN_MAX } from '../data/economy';

export interface EggItem { k: 'egg'; uid: number; biome: number; rarity: number; kg: number }
export interface PetItem { k: 'pet'; uid: number; pet: string; biome: number; rarity: number; kg: number; mut: number }
export type Item = EggItem | PetItem;
/** A pen holds an egg that is hatching (left > 0) or a pet producing income. */
export interface PenSlot { item: Item; left: number; total: number }

export interface Settings { music: boolean; sfx: boolean; quality: 'high' | 'low'; shake: boolean }
export interface Stats { eggs: number; hatched: number; stolen: number; lost: number; earned: number; play: number }

export interface Save {
  v: 1;
  money: number; power: number;
  boat: BoatId; owned: BoatId[];
  mill: number; pens: number;
  slots: (PenSlot | null)[];
  cargo: Item[];
  coin: number;
  rebirths: number;
  index: string[];
  nets: number;
  giftAt: number; boostUntil: number; cardAt: number;
  stats: Stats;
  lastSeen: number;
  tut: number;
  uid: number;
  settings: Settings;
}

export const SAVE_KEY = 'yolkho.save.v1';

export function freshSave(): Save {
  const now = Date.now();
  return {
    v: 1, money: 0, power: 0, boat: 'raft', owned: ['raft'], mill: 1, pens: PEN_BASE,
    slots: new Array(PEN_MAX).fill(null), cargo: [], coin: 0, rebirths: 0, index: [], nets: 3,
    giftAt: now + 60_000, boostUntil: 0, cardAt: now + 150_000,
    stats: { eggs: 0, hatched: 0, stolen: 0, lost: 0, earned: 0, play: 0 },
    lastSeen: now, tut: 0, uid: 1,
    settings: { music: true, sfx: true, quality: 'high', shake: true },
  };
}

/** Merge a parsed save onto defaults so new fields always exist. */
export function normalize(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object' || (raw as { v?: number }).v !== 1) return null;
  const d = freshSave(), r = raw as Partial<Save>;
  const s: Save = { ...d, ...r, stats: { ...d.stats, ...(r.stats ?? {}) }, settings: { ...d.settings, ...(r.settings ?? {}) } };
  s.slots = Array.from({ length: PEN_MAX }, (_, i) => (r.slots?.[i] ?? null));
  if (!Array.isArray(s.cargo)) s.cargo = [];
  if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['raft'];
  if (!Number.isFinite(s.money)) s.money = 0;
  if (!Number.isFinite(s.power)) s.power = 0;
  return s;
}

export function loadSave(hot: unknown): { save: Save; fromHot: boolean } {
  const h = normalize((hot as { save?: unknown } | undefined)?.save);
  if (h) return { save: h, fromHot: true };
  try {
    const txt = localStorage.getItem(SAVE_KEY);
    if (txt) { const s = normalize(JSON.parse(txt)); if (s) return { save: s, fromHot: false }; }
  } catch { /* storage blocked */ }
  return { save: freshSave(), fromHot: false };
}

export function writeSave(s: Save) {
  s.lastSeen = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage blocked or full */ }
}

export function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
