---
title: Training, economy & rebirth
date: 2026-12-17
tags: [design, economy, training]
---
# Training, economy & rebirth

Source of truth: `src/data/economy.ts`. Pacing checked with a greedy sim (first gates in minutes, last gate ≈ 90 min).

## Power (the speed stat)
- `effPower = trainedPower × boat.mult`. Gates check effPower: 0 · 100 · 1.5K · 20K · 250K · 3M · 40M · 500M · 7B · 100B.
- Boat world speed = boat.base × (1 + 0.12·log10(1+effPower)) × cargo slowdown.

## Current Mill (water treadmill)
- Sail into your mill berth → boat holds position against a current, rollers spin, `+N` popups every 0.5 s.
- Gain/s = 6·1.72^(L−1) × rebirth bonus. Upgrade sign: cost 40·2.3^(L−1). **Pump!** button/Space on the beat = ×2 for that tick (rhythm bonus).

## Money
- Pets → Coin Buoy in your dock basin (touch to collect). Offline earnings 50%, capped 2 h.
- Sinks: boats, mill levels, pen unlocks (6 → 12), gear.

## Extras
- Gift chest `FREE!` every 4 min; boost card "2× hatch +5 min" every 7 min.
- **Rebirth**: needs $ and Power thresholds (×20 per rebirth). Resets $, Power, boats, mill. Grants ×(1+0.5n) income, ×(1+0.25n) training, +1 pen, +10 s lock.

Related: [boats](boats.md), [eggs-pets](eggs-pets.md)
