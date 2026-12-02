# WHO GOT BARS? — rap draft (our version)

Back to [index](../index.md). Reference: [teardown](../research/make-the-stronger-anime.md).

**Pitch:** 1v1 draft where you slot random original rappers into 8 stat categories, then win the most categories in the showdown.

## Loop
1. Sit at a table (front row = Standard, back row = Reverse). A second player starts PvP; sitting alone for 8 s starts a match vs CPU.
2. Intro card: name + title, VS.
3. 16 alternating picks, 15 s each: a rapper is drawn and you pick an OPEN slot. A timeout auto-places in the best slot.
4. Showdown: categories revealed one by one with win FX. Majority wins; ties are broken by total power.
5. Credits (win 120 + 15/streak up to +150, loss 30, CPU pays half), streak, server King banner.
6. Spend on the wheel, titles and effects; buy packs and passes → back to 1.

## Categories
FLOW, LYRICS, DELIVERY, HITS, BEEF, DRIP, **MID** (lowest overall wins, our version of the reference's BUM), AURA.

## Roster
72 base + 4 pack rappers (24 Common / 18 Rare / 15 Epic / 9 Legendary / 10 Mythic, packs included). Meme portraits so far: Yung Toast 129105358121054 and Yung Bacon 75754925709363, made with ForgeGUI and uploaded to user 633834204. ForgeGUI image cost 1600 credits each; credits ran out. Each rapper has a signature idle animation (bounce, wobble, float, shake, spin, pulse, glitch, still). Rarity bases are C 38 / R 52 / E 64 / L 76 / M 86, plus 6 per spec digit away from 5. Draw weights are 45/28/16/8/3.

## Monetisation (IDs = 0 until created on the dashboard)
Passes: VIP 125, 2x Credits 60, Lightning FX 50, Mic Drop FX 50, Westside and Underground packs 100 each.
Products: 500/1000/3500 credits for 40/75/225, spins 25/100×5, Streak Saver 45 (offered only on the defeat screen when a streak was lost).

## Polish
Each rarity has its own reveal: Common scratch → Rare flash+whoosh → Epic shockwave rings+gong → Legendary gold sweep+banner → Mythic blackout, red strobe, slam, bass drop. Sounds come from licensed Roblox / ProSoundEffects / APM assets (`Config.Sounds`), with lobby music rotation and ticks in the last 5 s.

## Code map
- `src/shared`: Config (all tunables), Roster, MatchLogic (pure rules + CPU), Remotes
- `src/server/Systems`: Net, PlayerData (session lock), Shop, Rewards, Match, Lobby (world build + tables)
- `src/client/Controllers`: Net, UI (outline kit), State, WorldFX, HUD, Panels (shop/wheel/locker), Draft

## Not built yet (roadmap)
$20 bid mode, power draft, ranked, gacha, spectate, daily quests, playtime rewards, 3D rapper models / portrait art.
