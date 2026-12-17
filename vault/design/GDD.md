---
title: GDD — Yolk Ho!
date: 2026-12-17
tags: [design, gdd]
aliases: [Game design document]
---
# Yolk Ho! — sail, snatch, hatch

Browser 3D game (Three.js). Genre: "Steal a …" tycoon. Twist: the whole map is a **long sea canyon**; you **sail boats** instead of walking.

## Pillars
1. **Juicy boats** — every boat has its own animated rig (oars, sails, paddlewheel, foils…). See [boats](boats.md).
2. **Greedy runs** — heavier/rarer eggs = more money but slower boat; guardians wake and chase.
3. **Always progressing** — Power (speed stat) opens sea gates; income keeps ticking.
4. **Rivalry** — AI captains raid your dock and you raid theirs; lock your boom.

## Core loop
Train Power at the **Current Mill** → pass a **Sea Gate** → snatch eggs from islet nests → outrun the guardian → dock → egg incubates → pet earns $/s → collect at the Coin Buoy → buy boats/upgrades → farther gates.

## Systems (one note each)
- World & biomes: [world-and-biomes](world-and-biomes.md)
- Boats & animation: [boats](boats.md)
- Eggs, pets, index: [eggs-pets](eggs-pets.md)
- Training, economy, rebirth: [training-economy](training-economy.md)
- Rivals, stealing, lock, gear: [stealing-rivals](stealing-rivals.md)
- HUD, art direction: [ui-art](ui-art.md)

## Scope (v0.1)
Single-player vs 3 AI captains, 10 biomes, 11 boats, 40 pets, save in localStorage, desktop + touch.
Out of scope: real multiplayer, monetization, Roblox port (design notes are engine-agnostic for a later port).

Related: [genre research](../research/genre-steal-an-egg.md), [architecture](../tech/architecture.md)
