--!strict
-- Original fictional rappers only. No real artists' names or likenesses.
-- spec digits (1-9) = FLOW, LYRICS, DELIVERY, HITS, BEEF, DRIP, AURA; 5 = rarity baseline, each step = 6 points.
local Config = require(script.Parent.Config)

export type Rapper = {
	image: string?, -- rbxassetid for a meme portrait (else animated initials badge)
	anim: string, -- signature idle animation on the draw card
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
	{ "Lil Stapler", "CLICKS ON EVERY BEAT", "Office Gang", "Common", "4342452" },
	{ "MC Microwave", "BEEPS AT 3AM", "Kitchen Crew", "Common", "3443353" },
	{ "Big Couch", "NEVER LEAVES THE STUDIO", "Living Room Ent.", "Common", "3334234" },
	{ "Lil Homework", "DUE TOMORROW", "School Daze", "Common", "4523222" },
	{ "Kid Cardboard", "FOLDS UNDER PRESSURE", "Box Gang", "Common", "3324131" },
	{ "Lil Lag", "800 PING FLOW", "Dial-Up", "Common", "2343464" },
	{ "Baby Bluetooth", "DISCONNECTS MID-VERSE", "Dial-Up", "Common", "5333345" },
	{ "Yung Bacon", "DEFAULT AVATAR, BIG DREAMS", "Noob Nation", "Common", "4334546" },
	{ "Sir Skip-Intro", "ALL HOOK NO VERSE", "Speedrun Ent.", "Common", "6262433" },
	{ "MC Moist", "SWEATS EVERY BATTLE", "Gym Rats", "Common", "4443514" },
	{ "Uncle Rhymes", "THANKSGIVING FREESTYLER", "Family Reunion", "Common", "3633424" },
	{ "DJ Dial Tone", "BEEEEEEEEP", "Dial-Up", "Common", "2232223" },
	{ "NPC Nate", "REPEATS ONE LINE FOREVER", "Background Ent.", "Rare", "4444444" },
	{ "Mewing Marcus", "JAWLINE DOES THE TALKING", "Glow Up Inc.", "Rare", "3446387" },
	{ "Rizzlord Rex", "W RIZZ, L LYRICS", "Charm School", "Rare", "5265485" },
	{ "Sigma Steve", "NEVER SMILES, NEVER MISSES", "Grindset", "Rare", "6545537" },
	{ "Lil Aura Farmer", "+1000 AURA PER BAR", "Aura Farm", "Rare", "4446259" },
	{ "Captain Copium", "\"I WON THAT BATTLE\"", "Cope Records", "Rare", "5456451" },
	{ "Yung Delulu", "THINKS HE'S PLATINUM", "Dream Big Ent.", "Rare", "6343366" },
	{ "Grim Flow", "BARS FROM THE AFTERLIFE", "Graveyard Shift", "Rare", "6646345" },
	{ "Chef Bars-dee", "COOKS EVERY BEAT", "Kitchen Crew", "Epic", "6766546" },
	{ "Lil Crypto", "UP 1000%, DOWN 1001%", "Blockchain Boyz", "Epic", "5378363" },
	{ "Brainrot Baron", "TERMINALLY ONLINE", "Feed Lords", "Epic", "7447566" },
	{ "Doctor Diss", "PRESCRIBES L's", "Clinic Cyphers", "Epic", "5657945" },
	{ "Pharaoh Flow", "BURIED WITH HIS PLAQUES", "Pyramid Ent.", "Epic", "7556476" },
	{ "Neon Ninja", "SILENT BUT DEADLY BARS", "Shadow Dojo", "Epic", "8554556" },
	{ "Sergeant Subwoofer", "RATTLES EVERY WINDOW", "Subwoofer Inc.", "Epic", "5486655" },
	{ "Sigma Supreme", "THE GRINDSET NEVER STOPS", "Grindset", "Legendary", "6666758" },
	{ "Ohio Overlord", "ONLY IN OHIO", "Cornfield Kings", "Legendary", "7577666" },
	{ "Cosmic Kingpin", "RAPS IN ZERO GRAVITY", "Orbit Ent.", "Legendary", "8666567" },
	{ "Aura Emperor", "INFINITE AURA, ZERO EFFORT", "Aura Farm", "Legendary", "5565589" },
	{ "Meme Lord Supreme", "BREAKS THE INTERNET WEEKLY", "Feed Lords", "Mythic", "7676888" },
	{ "Glitch King", "EXISTS BETWEEN FRAMES", "Dial-Up", "Mythic", "9567677" },
	{ "God Of Bars", "WROTE THE FIRST RHYME", "Last Word", "Mythic", "8977669" },
	-- Packs (only in your draws if you own the pack)
	{ "Coastline Kingpin", "SUNSET ON EVERY FLOW", "Westside Pack", "Mythic", "8677677", "Westside" },
	{ "Palm Tree Prophet", "SAW EVERY HIT COMING", "Westside Pack", "Mythic", "7587768", "Westside" },
	{ "Basement Oracle", "NEVER LEFT THE STUDIO", "Underground Pack", "Mythic", "7966567", "Underground" },
	{ "Subway Phantom", "BARS FASTER THAN THE TRAIN", "Underground Pack", "Mythic", "9677586", "Underground" },
}

-- Meme portraits uploaded to Roblox (ForgeGUI). Add more ids here as they are made.
local IMAGES: { [string]: string } = {
	yungtoast = "rbxassetid://129105358121054",
	yungbacon = "rbxassetid://75754925709363",
}
local ANIMS = { "bounce", "wobble", "float", "shake", "spin", "pulse" }
local ANIM_OVERRIDE: { [string]: string } = {
	lillag = "glitch", glitchking = "glitch", npcnate = "still", kidstatic = "glitch",
	eclipse = "float", godofbars = "float", sigmasupreme = "still", sigmasteve = "still",
	memelordsupreme = "spin", tinytremor = "shake", lilthunder = "shake",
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
		image = IMAGES[id],
		anim = ANIM_OVERRIDE[id] or ANIMS[(i % #ANIMS) + 1],
		color = rarityColor[rarity],
		stats = stats,
		overall = overall,
	}
	table.insert(Roster.List, r)
	assert(Roster.ById[id] == nil, "duplicate id " .. id)
	Roster.ById[id] = r
end

return Roster
