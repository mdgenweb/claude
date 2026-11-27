--!strict
-- Original fictional rappers only. No real artists' names or likenesses.
-- spec digits (1-9) = FLOW, LYRICS, DELIVERY, HITS, BEEF, DRIP, AURA; 5 = rarity baseline, each step = 6 points.
local Config = require(script.Parent.Config)

export type Rapper = {
	id: string,
	name: string,
	tagline: string,
	crew: string,
	rarity: string,
	pack: string?,
	color: Color3,
	stats: { [string]: number },
	overall: number,
}

local RAW: { { any } } = {
	-- name, tagline, crew, rarity, spec, pack?
	{ "Lil Pebble", "RAPS IN HIS MOM'S CAR", "Driveway Gang", "Common", "4342356" },
	{ "Yung Toast", "BURNT EVERY BEAT", "Breakfast Club", "Common", "5434243" },
	{ "MC Crumbs", "OPENED FOR A CLOWN", "Bakery Boyz", "Common", "3532424" },
	{ "Big Dumpling", "STEAMED ON THE TRACK", "Takeout Mob", "Common", "4255535" },
	{ "Kid Static", "MIC KEEPS CUTTING OUT", "Dial-Up", "Common", "3443262" },
	{ "Soggy Cereal", "LEFT IN THE MILK TOO LONG", "Breakfast Club", "Common", "2324121" },
	{ "Grandpa Grimez", "RHYMES ABOUT TAXES", "Retirement Home", "Common", "4623434" },
	{ "Tiny Tremor", "FIVE FEET OF FURY", "Quake Crew", "Common", "6343613" },
	{ "Lil Wi-Fi", "ONE BAR ONLY", "Dial-Up", "Common", "5232435" },
	{ "DJ Napkin", "WIPES THE FLOOR (LITERALLY)", "Takeout Mob", "Common", "3333333" },
	{ "Rapper Steve", "JUST... STEVE", "No Label", "Common", "4444444" },
	{ "Freestyle Fred", "FORGETS EVERY VERSE", "No Label", "Common", "6152242" },
	{ "Ice Cube Tray", "COLD BUT HOLLOW", "Freezer Gang", "Rare", "4535464" },
	{ "Santa Spitz", "DELIVERS BARS ONCE A YEAR", "North Pole Ent.", "Rare", "5456375" },
	{ "Ghost Pen", "WROTE YOUR FAVORITE'S HITS", "Invisible Ink", "Rare", "3825235" },
	{ "Hype Goblin", "ADLIBS ONLY", "Cave Records", "Rare", "6276456" },
	{ "Pastor Punchline", "PREACHES DISS TRACKS", "Sunday Service", "Rare", "4646714" },
	{ "Lil Thunder", "STORM IN A TEACUP", "Quake Crew", "Rare", "7456455" },
	{ "Velvet Vibez", "SMOOTH ENOUGH TO SLIP ON", "Lounge Kings", "Rare", "6563274" },
	{ "Bandana Bandit", "STOLE THE SHOW", "Outlaw Audio", "Rare", "6544565" },
	{ "Mumble Moth", "NOBODY KNOWS THE WORDS", "Porchlight", "Rare", "5165563" },
	{ "Queen Stinger", "STINGS ON EVERY TRACK", "Hive Mind", "Rare", "5457653" },
	{ "Chainz Galore", "NECK HURTS DAILY", "Bling Factory", "Epic", "4447385" },
	{ "Verse Viper", "BITES ON THE BEAT", "Snake Pit", "Epic", "7655736" },
	{ "Professor Flow", "HAS A PHD IN FLOWS", "Campus Cyphers", "Epic", "9744345" },
	{ "Night Shift", "ONLY RECORDS AT 3AM", "Moon Labels", "Epic", "6566457" },
	{ "Rocket Rhymez", "LAUNCHED FROM A MIXTAPE", "Orbit Ent.", "Epic", "7458456" },
	{ "Queen Quill", "WRITES IN GOLD INK", "Invisible Ink", "Epic", "5965564" },
	{ "Big Boss Bassline", "SHAKES THE BLOCK", "Subwoofer Inc.", "Epic", "5476567" },
	{ "Sir Spits-A-Lot", "KNIGHTED FOR BARS", "Round Table", "Epic", "6747545" },
	{ "Glacier Gold", "ICY AND EXPENSIVE", "Freezer Gang", "Legendary", "5556397" },
	{ "Mayor Of The Mic", "OWNS THE WHOLE CITY", "City Hall", "Legendary", "6676577" },
	{ "Vandal Verse", "SPRAYED BARS ON THE MOON", "Outlaw Audio", "Legendary", "7764666" },
	{ "Echo Emperor", "HIS ADLIBS HAVE ADLIBS", "Cave Records", "Legendary", "7578467" },
	{ "Diamond Dynasty", "BORN WITH A PLATINUM PLAQUE", "Bling Factory", "Legendary", "5487685" },
	{ "Eclipse", "BLOCKED OUT THE SUN", "Moon Labels", "Mythic", "6666668" },
	{ "The Final Verse", "NOBODY RAPS AFTER HIM", "Last Word", "Mythic", "7866657" },
	{ "Supernova Slim", "EXPLODED THE CHARTS", "Orbit Ent.", "Mythic", "8578576" },
	-- Packs (only in your draws if you own the pack)
	{ "Coastline Kingpin", "SUNSET ON EVERY FLOW", "Westside Pack", "Mythic", "8677677", "Westside" },
	{ "Palm Tree Prophet", "SAW EVERY HIT COMING", "Westside Pack", "Mythic", "7587768", "Westside" },
	{ "Basement Oracle", "NEVER LEFT THE STUDIO", "Underground Pack", "Mythic", "7966567", "Underground" },
	{ "Subway Phantom", "BARS FASTER THAN THE TRAIN", "Underground Pack", "Mythic", "9677586", "Underground" },
}

local STAT_KEYS = { "FLOW", "LYRICS", "DELIVERY", "HITS", "BEEF", "DRIP", "AURA" }

local rarityBase: { [string]: number } = {}
local rarityColor: { [string]: Color3 } = {}
for _, r in Config.Rarities do
	rarityBase[r.key] = r.base
	rarityColor[r.key] = r.color
end

local Roster = {}
Roster.List = {} :: { Rapper }
Roster.ById = {} :: { [string]: Rapper }
Roster.StatKeys = STAT_KEYS

for i, row in RAW do
	local name: string, tagline: string, crew: string, rarity: string, spec: string = row[1], row[2], row[3], row[4], row[5]
	assert(#spec == #STAT_KEYS, "bad spec for " .. name)
	assert(rarityBase[rarity], "bad rarity for " .. name)
	local stats: { [string]: number } = {}
	local sum = 0
	for s, key in STAT_KEYS do
		local digit = tonumber(string.sub(spec, s, s)) :: number
		-- small deterministic jitter so equal digits aren't exact ties
		local jitter = ((i * 7 + s * 13) % 5) - 2
		local v = math.clamp(rarityBase[rarity] + (digit - 5) * 6 + jitter, 1, 100)
		stats[key] = v
		sum += v
	end
	local overall = math.floor(sum / #STAT_KEYS + 0.5)
	stats.MID = overall
	local id = string.lower((string.gsub(name, "[^%w]", "")))
	local r: Rapper = {
		id = id,
		name = name,
		tagline = tagline,
		crew = crew,
		rarity = rarity,
		pack = row[6],
		color = rarityColor[rarity],
		stats = stats,
		overall = overall,
	}
	table.insert(Roster.List, r)
	assert(Roster.ById[id] == nil, "duplicate id " .. id)
	Roster.ById[id] = r
end

return Roster
