---
title: Learnings (what worked, what didn't, user corrections)
date: 2026-12-17
tags: [log, learnings]
---
# Learnings

Newest first. One line each: the rule, then why.

- **No gates.** Areas stay open and visible (magma, ice… seen from afar); difficulty = each area's egg protectors get faster (speed, reaction, leash). Recommended Speed shown on signposts. *User correction, 2026-12-17.*
- **Loop = genre loop exactly**: train (Current Mill) → sail out → snatch egg → carry home → place in pen → hatch → pet earns $/s → upgrade. Don't add detours to it.
- Reference screenshots are third-party art: describe them in text, never commit them.
- MeshToonMaterial has no typed `flatShading`: set it after construction (`setFlat`).
- Allowlisted network only: guide sites fail through WebFetch; WebSearch summaries work.
- Headless WebGL needs `--use-angle=swiftshader --enable-unsafe-swiftshader`; wait for `window.__ready`.
- `THREE.PCFSoftShadowMap` is deprecated in r187: use `PCFShadowMap`.

Related: [DEVLOG](DEVLOG.md), [GDD](../design/GDD.md)
