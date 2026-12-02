--!strict
-- All tunables in one place. Client-readable: never put secrets here.
local Config = {}

Config.GameName = "WHO GOT BARS?"

-- 8 draft slots. `inverse` = lower value wins; `overall` = compares the rapper's overall power.
export type Category = { key: string, label: string, short: string, inverse: boolean?, overall: boolean?, hint: string }
Config.Categories = {
	{ key = "FLOW", label = "FLOW", short = "FLW", hint = "Rhythm and switch-ups" },
	{ key = "LYRICS", label = "LYRICS", short = "LYR", hint = "Pen game and wordplay" },
	{ key = "DELIVERY", label = "DELIVERY", short = "DEL", hint = "Voice, breath, energy" },
	{ key = "HITS", label = "HITS", short = "HIT", hint = "Chart bangers" },
	{ key = "BEEF", label = "BEEF", short = "BEF", hint = "Diss-track damage" },
	{ key = "DRIP", label = "DRIP", short = "DRP", hint = "Fits and jewelry" },
	{ key = "MID", label = "MID", short = "MID", inverse = true, overall = true, hint = "Most mid wins! Put your worst here" },
	{ key = "AURA", label = "AURA", short = "AUR", hint = "Pure presence" },
} :: { Category }

Config.Match = {
	PicksPerPlayer = 8, -- one per category
	PickSeconds = 15,
	RevealSeconds = 1.6, -- per category during the showdown
	IntroSeconds = 4,
	BotWaitSeconds = 8, -- alone at a table this long -> CPU opponent
	ResultSeconds = 6,
}

-- Draw weights by rarity (percent-ish). Luck multiplies everything above Common.
Config.Rarities = {
	{ key = "Common", weight = 45, base = 38, color = Color3.fromRGB(200, 200, 200) },
	{ key = "Rare", weight = 28, base = 52, color = Color3.fromRGB(70, 170, 255) },
	{ key = "Epic", weight = 16, base = 64, color = Color3.fromRGB(190, 90, 255) },
	{ key = "Legendary", weight = 8, base = 76, color = Color3.fromRGB(255, 190, 40) },
	{ key = "Mythic", weight = 3, base = 86, color = Color3.fromRGB(255, 60, 90) },
}

Config.Modes = {
	Standard = { label = "STANDARD DRAFT", desc = "Highest stat wins each category" },
	Reverse = { label = "REVERSE DRAFT", desc = "Everything flipped: LOWEST stat wins (MID flips too)" },
}

Config.Rewards = {
	Win = 120,
	Loss = 30,
	StreakBonusPer = 15, -- extra credits per current streak step on a win
	StreakBonusCap = 150,
	VipMult = 1.5,
	DoubleCreditsMult = 2,
	StreakSaverWindow = 120, -- seconds after a loss the saver can be bought
}

-- Wheel: daily free spin (VIP +1). Weights sum is arbitrary.
export type WheelSlice = { kind: string, amount: number?, name: string?, weight: number, label: string }
Config.Wheel = {
	{ kind = "Credits", amount = 50, weight = 30, label = "50" },
	{ kind = "Credits", amount = 150, weight = 22, label = "150" },
	{ kind = "Credits", amount = 400, weight = 10, label = "400" },
	{ kind = "Title", name = "Ghostwriter", weight = 10, label = "TITLE" },
	{ kind = "Title", name = "Certified Plat", weight = 6, label = "TITLE" },
	{ kind = "Effect", name = "Gold Rain", weight = 4, label = "FX" },
	{ kind = "Credits", amount = 1000, weight = 3, label = "1K" },
	{ kind = "Title", name = "Mic Menace", weight = 15, label = "TITLE" },
} :: { WheelSlice }
Config.DailySeconds = 20 * 3600

Config.Titles = { "Rookie", "Mic Menace", "Ghostwriter", "Certified Plat", "Undefeated", "VIP" }
-- Victory/compare effects (cosmetic).
Config.Effects = { "Default", "Gold Rain", "Lightning", "Mic Drop" }

-- Monetisation. IDs are 0 until you create them on the Creator Dashboard; 0 = shown as "coming soon".
export type PassDef = { key: string, id: number, price: number, name: string, desc: string, grantsPack: string?, grantsEffect: string? }
Config.Passes = {
	{ key = "VIP", id = 0, price = 125, name = "VIP", desc = "VIP title, +1 daily spin, 1.5x credits" },
	{ key = "DoubleCredits", id = 0, price = 60, name = "2x Credits", desc = "Double every credit reward" },
	{ key = "Lightning", id = 0, price = 50, name = "Lightning FX", desc = "Lightning comparison effect", grantsEffect = "Lightning" },
	{ key = "MicDrop", id = 0, price = 50, name = "Mic Drop FX", desc = "Mic Drop comparison effect", grantsEffect = "Mic Drop" },
	{ key = "PackWestside", id = 0, price = 100, name = "Westside Pack", desc = "Adds 2 Mythic rappers to your draws", grantsPack = "Westside" },
	{ key = "PackUnderground", id = 0, price = 100, name = "Underground Pack", desc = "Adds 2 Mythic rappers to your draws", grantsPack = "Underground" },
} :: { PassDef }

export type ProductDef = { key: string, id: number, price: number, name: string, desc: string, credits: number?, spins: number? }
Config.Products = {
	{ key = "Credits500", id = 0, price = 40, name = "500 Credits", desc = "", credits = 500 },
	{ key = "Credits1000", id = 0, price = 75, name = "1,000 Credits", desc = "", credits = 1000 },
	{ key = "Credits3500", id = 0, price = 225, name = "3,500 Credits", desc = "Best value", credits = 3500 },
	{ key = "Spin1", id = 0, price = 25, name = "1 Spin", desc = "", spins = 1 },
	{ key = "Spin5", id = 0, price = 100, name = "5 Spins", desc = "", spins = 5 },
	{ key = "StreakSaver", id = 0, price = 45, name = "Streak Saver", desc = "Keep the streak you just lost" },
} :: { ProductDef }

-- Sounds: Roblox-licensed libraries (Roblox / ProSoundEffects / APM), usable in any experience.
Config.Sounds = {
	Click = { id = 15675059323, volume = 0.6 },
	Whoosh = { id = 15674975792, volume = 0.5 },
	Draw = { id = 1846552051, volume = 0.7 }, -- DJ scratch
	Place = { id = 1837830314, volume = 0.8 }, -- thump
	Tick = { id = 1839847326, volume = 0.5 },
	Vs = { id = 1843519314, volume = 0.7 }, -- bass drop hit
	Mythic = { id = 1843519314, volume = 1 },
	Legendary = { id = 9119447936, volume = 0.8 }, -- sparkle chimes
	Epic = { id = 9114630316, volume = 0.5 }, -- gong
	CatWin = { id = 9113849492, volume = 0.7 }, -- coins jingle
	CatLose = { id = 9113263649, volume = 0.6 }, -- balloon pop
	Showdown = { id = 9114630316, volume = 0.8 },
	Victory = { id = 1836473422, volume = 0.8 },
	Crowd = { id = 9112766203, volume = 0.6 },
	Defeat = { id = 1845298408, volume = 0.7 },
	Coins = { id = 9113704038, volume = 0.6 },
}
Config.Music = { 1838028467, 9047105533, 9044508438, 1838489774 } -- lobby rotation (APM)
Config.MatchMusic = 1843492223

-- Style: viral cartoon look, thick black outlines everywhere.
Config.Style = {
	Font = Enum.Font.FredokaOne,
	Outline = Color3.new(0, 0, 0),
	StrokeThickness = 3,
	Yellow = Color3.fromRGB(255, 214, 10),
	Pink = Color3.fromRGB(255, 70, 150),
	Cyan = Color3.fromRGB(40, 220, 255),
	Green = Color3.fromRGB(70, 230, 100),
	Red = Color3.fromRGB(255, 70, 70),
	Panel = Color3.fromRGB(35, 30, 60),
	You = Color3.fromRGB(40, 220, 255),
	Opp = Color3.fromRGB(255, 70, 150),
}

return Config
