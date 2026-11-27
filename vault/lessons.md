# Lessons learned

Back to [index](index.md).

- Get evidence before designing. I guessed "simulator" from the title and was wrong; it's a draft battler. Ask for screenshots or hit the APIs first.
- The Roblox web is blocked by default. A personal env with `www/games/apis.roblox.com` unlocks the APIs. Useful endpoints:
  - `apis.roblox.com/universes/v1/places/{place}/universe`
  - `games.roblox.com/v1/games?universeIds=`
  - `apis.roblox.com/game-passes/v1/universes/{u}/game-passes?passView=Full`
  - `apis.roblox.com/developer-products/v2/universes/{u}/developerproducts`
- Roblox itself can't be played from the cloud (no Linux client). Gameplay facts need user footage. Videos are too big to upload, so extract frames with ffmpeg at 1 frame per 10 s.
- Downloading the Luau analyzer binary was denied in auto mode. Type-check in Studio/CI instead.
- Copy mechanics, never IP. Use original characters and no real rappers' names or likenesses.
