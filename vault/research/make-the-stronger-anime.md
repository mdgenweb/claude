---
tags: [research, roblox, competitor]
source: Roblox public APIs (2026-11-27) + 5 user screenshots
---
# Make The Stronger Anime — teardown

Back to [index](../index.md). Our version: [Rap Draft design](../design/rap-draft.md).

**Measured** = Roblox API on 2026-11-27. **Seen** = user screenshots. **Unknown** = no evidence.

## Facts (measured)
| Field | Value |
|---|---|
| Creator | Group "Joe Is Ripped" |
| Created / updated | 2026-10-05 / 2026-11-27 |
| Visits / playing / favs | 1,011,409 / 1,364 / 6,145 |
| Votes | 2,210 up / 601 down (79%) |
| Max players | 18 · genre Strategy · R15 |

## Pitch and loop
Pitch: 1v1 draft where you assign random anime characters to stat slots, then compare them category by category against your opponent.
1. Sit at a lobby table (seen: tables + chairs, "MODE: FIRST PLAYER PICKS").
2. Intro card: player name + title, e.g. "GHOST OF THE UCHIHA" (seen).
3. Draft: 16 picks total, "PICK 01/16", per-pick timer 15–17 s (seen).
4. Each pick reveals a random character (name, joke tagline, series) → put it in an OPEN slot.
5. 8 slots: STRENGTH, SPEED, DURABILITY, IQ, BATTLE IQ, ABILITIES, BUM, AURA (seen).
6. Compare → win → credits, streak, "NEW KING" server banner (seen: "HEAVEN 2 WIN STREAK").
7. Spend credits/spins: gacha, wheel, cosmetics → back to 1.

Modes (description): standard draft, $20 bid, reverse draft, power draft. Ranked added in update 3.

## Milestones
Unknown. Needs footage (frames were too big to upload).

## Economy
| Currency | Sources | Sinks |
|---|---|---|
| Credits | wins, 500/1000/3500/10000 packs (R$40/75/225/600) | gacha (cost unknown) |
| Wheel spins | daily login (+1 VIP), R$25 each / 5 for R$100 | wheel |
| Win streak | consecutive wins | Streak Saver R$45 |
Reward amounts per match: unknown. Credit pack value: 13.3 (small) to 16.7 (large) credits per R$ (measured).

## Screens, in order seen
Lobby HUD → table → intro card → draft board → (result: unknown).
HUD always shows: left rail MENU, SHOP, GACHA(6), RANKED, WHEEL(70), SPECTATE; bottom-left credits; top-right INVITE, REWARDS CLAIM, UPDATE LOG; top center King banner; billboard boards STAT GUIDE + SERVER EVENTS (2x luck timer); 3D promo signs "2x LUCK R$50" and "2x CREDITS R$60" in the lobby.

## Monetisation (measured prices; first-offer moment unknown, except the lobby promo signs at t≈0)
Passes: 5× series DLC (2 characters + entrance + aura) R$100 · VIP R$125 (title, +1 daily spin, 1.5x cash, custom matches) · 2x Credits R$60 · 2x Luck R$50 · comparison effects R$50 ×3 · chair/table bundles R$60 ×2 · Skip Wheel R$25.
Products: spins R$25/R$100×5 · credits R$40/75/225/600 · Streak Saver R$45 · Jump scare all R$29 · skip daily R$10/R$35 · skip playtime R$20/R$125 · reset quests R$35 · gift versions of the DLC/effects/bundles.

## Keep / cut / improve
- Keep: 30-second-to-understand draft, timer pressure, joke categories (BUM), King banner, cosmetic-only monetisation, tables as matchmaking.
- Cut: the jump-scare product (griefing), the skip-timer products (they bloat the shop).
- Improve: a solo CPU opponent so empty servers still play; a clear results screen; a stat guide shown in-match.
- IP risk: they use real anime characters and art. **Ours must use original rappers only, with no real artists' names or likenesses.**
