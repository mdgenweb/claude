---
title: Eggs, pets & index
date: 2026-12-17
tags: [design, eggs, pets]
---
# Eggs, pets & index

Source of truth: `src/data/pets.ts`, `src/data/economy.ts`.

- **Egg** = biome type + rarity + weight (kg). Shown on hover prompt: name, rarity colour, kg, value.
- **Rarity** (chance → value/income ×): Common 55% ×1 · Uncommon 25% ×1.8 · Rare 12% ×3.5 · Epic 5.5% ×7 · Legendary 2% ×16 · Mythic 0.5% ×40.
- **Weight** w = base·(0.6 + 1.6·r^2.2) → most eggs light, few heavy. Heavier = more value/income (×(w/base)^0.75) but slows the boat: speed × 1/(1 + cargoKg/capacityKg).
- **Value (sell)** = 30·7^biome × rarity × weightFactor. Sold at the Egg Market ring.
- **Hatch**: in a dock pen, timer = (20 + 12·biome) s × rarity factor (1 → 2.2). Free "2× hatch" boost card.
- **Pet income** = 3·5.5^biome × rarity × weightFactor × mutation (Golden 6% ×2, Rainbow 1.5% ×5).
- **Pets**: 4 per biome (40). Procedural chibi sea critters (fish, crab, turtle, penguin, seal, octopus, jelly, frog, star, whale archetypes), idle bob/blink/hop.
- **Index**: collection book, silhouettes until hatched; completing a biome row = +10% income.

Related: [training-economy](training-economy.md), [world-and-biomes](world-and-biomes.md)
