---
title: Stealing, rivals, lock & gear
date: 2026-12-17
tags: [design, ai, pvp]
---
# Stealing, rivals, lock & gear

Source of truth: `src/game/rivals.ts`, `src/game/game.ts`.

- **Guardians** sleep (Zzz) by their nests. Snatching wakes the biome guardian → chases at biome speed; leash 140 m / 14 s. Touch = you drop the newest egg (returns to nest) + knockback.
- **Rival captains** (3 AI: Barnacle Bea, Captain Kipper, Sir Squall): farm eggs within their Power, upgrade boats, and every 60–120 s try to **raid your dock** if unlocked. Alarm toast + red marker.
- **Recover**: bonk with the Oar (tool 1) or ram them above 6 m/s → stolen item flies home.
- **Raid them**: sail into a rival basin when unlocked → `E Snatch` a pet/egg → carry home. Owner chases.
- **Lock (Bubble Boom)**: pad in your basin → shimmering wall across your basin mouth for 60 s (+10 s/rebirth). Must be home to re-lock.
- **Gear (hotbar)**: 1 Bonk Oar (stun + drop), 2 Snare Net ×3 (floating net, roots boats 3 s), 3 Turbo (short burst, cooldown).

Related: [GDD](GDD.md), [training-economy](training-economy.md)
