---
title: Boats & animation
date: 2026-12-17
tags: [design, boats, animation]
---
# Boats & animation

Boats replace trails: each multiplies **Power** and sets base speed, cargo slots, handling. Source of truth: `src/data/boats.ts`, models `src/entities/boatModels.ts`.

| Boat | ×Power | Cargo | Signature animation |
|---|---|---|---|
| Driftwood Raft | 1 | 1 | wobbly logs, patched sail flaps |
| Rowboat | 1.5 | 1 | oars row in sync w/ throttle, blade splashes |
| Gull Sloop | 2.5 | 2 | mainsail+jib billow, boom swings on turns |
| Paddle Steamer | 4 | 2 | side wheels spin, smoke puffs |
| Catamaran | 6 | 3 | twin hulls, tall sail, pennants |
| Serpent Longship | 9 | 3 | oar banks, striped sail, serpent prow |
| Speedboat | 14 | 2 | planes (bow up), rooster-tail spray |
| Galleon | 20 | 5 | 3 masts, stacked sails, flags, lanterns |
| Hydrofoil | 30 | 3 | lifts out of water on foils |
| Duck Paddler | 45 | 4 | bobbing head, paddling feet |
| Star Clipper | 70 | 5 | glowing sails, sparkle wake |

## Shared motion (every boat)
- Buoyancy: height/pitch/roll from 4 wave samples (same Gerstner as GPU), spring-damped.
- Lean into turns, squash on bumps, bow spray + V-wake ribbon, captain figure animates (wheel/tiller/row).
- Cargo is visible on deck (eggs/pet crates).

Related: [training-economy](training-economy.md), [architecture](../tech/architecture.md)
