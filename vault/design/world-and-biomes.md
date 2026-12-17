---
title: World & biomes
date: 2026-12-17
tags: [design, world]
---
# World & biomes

Long sea canyon along **−Z**. Cliff walls at x = ±70 (corridor 140 m). Source of truth: `src/data/biomes.ts`, layout `src/core/config.ts`.

- **Safe Harbor** z ∈ [+170, −20]: 4 docks (you + 3 rivals) built into the cliffs, Current Mills, Boat Shop pier, Egg Market, gift chest, leaderboard. Calm water.
- **Sea Gates** (arches with curtain) at each biome start. Curtain red + `REQUIRES X POWER` if your Power is too low → bounce back.
- **Biomes** 240 m each, 10 total. Each: palette (water/sky/fog/cliff), props, egg type, guardian, wave scale.

| # | Biome | Req Power | Guardian | Mood |
|---|---|---|---|---|
| 0 | Sunny Shallows | 0 | Snoozy Crab | turquoise, sandbars, palms |
| 1 | Coral Gardens | 300 | Puffer | pink coral heads |
| 2 | Kelp Forest | 3K | Eel | swaying kelp, mossy rocks |
| 3 | Mangrove Bayou | 30K | Gator | murky green, lily pads |
| 4 | Frostbite Fjord | 300K | Walrus | icebergs, snow cliffs |
| 5 | Sunset Dunes | 3M | Sand Shark | orange dunes, arches |
| 6 | Ember Isles | 30M | Magma Serpent | black rock, lava glow |
| 7 | Thunderhead Sea | 300M | Storm Shark | big waves, lightning |
| 8 | Abyssal Glow | 3B | Angler | dark, bioluminescent |
| 9 | Starfall Current | 30B | Star Serpent | violet sky, crystals |

Nests: 6–8 islet nests per biome, 1–2 eggs each, respawn 25–40 s.

Related: [GDD](GDD.md), [eggs-pets](eggs-pets.md), [water tech](../tech/architecture.md#water)
