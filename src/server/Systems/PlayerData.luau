--!strict
-- Player profiles: UpdateAsync with retries, soft session lock, autosave, BindToClose.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Net = require(script.Parent.Net)

export type Profile = {
	v: number,
	credits: number,
	wins: number,
	losses: number,
	streak: number,
	bestStreak: number,
	titles: { string },
	title: string,
	effects: { string },
	effect: string,
	packs: { [string]: boolean },
	spins: number,
	lastDaily: number,
	receipts: { string }, -- recent purchase ids (idempotency)
	lostStreak: number,
	lostStreakAt: number,
}

local SCHEMA = 1
local STORE_NAME = "RapDraft_v1"
local LOCK_TIMEOUT = 30 * 60 -- a lock older than this is considered dead
local AUTOSAVE = 90

local function default(): Profile
	return {
		v = SCHEMA,
		credits = 0,
		wins = 0,
		losses = 0,
		streak = 0,
		bestStreak = 0,
		titles = { "Rookie" },
		title = "Rookie",
		effects = { "Default" },
		effect = "Default",
		packs = {},
		spins = 1,
		lastDaily = 0,
		receipts = {},
		lostStreak = 0,
		lostStreakAt = 0,
	}
end

-- Fill missing fields from defaults (forward-compatible migration).
local function reconcile(data: any): Profile
	local d = default() :: any
	if typeof(data) ~= "table" then
		return d
	end
	for k, v in d do
		if data[k] == nil or typeof(data[k]) ~= typeof(v) then
			data[k] = v
		end
	end
	data.v = SCHEMA
	return data
end

local PlayerData = {}
local store: DataStore? = nil
local profiles: { [Player]: Profile } = {}
local loadedEvent = Instance.new("BindableEvent")
PlayerData.Loaded = loadedEvent.Event -- (player: Player)

local function retry<T>(label: string, fn: () -> T): (boolean, T?)
	for attempt = 1, 5 do
		local ok, res = pcall(fn)
		if ok then
			return true, res
		end
		warn(("[PlayerData] %s failed (try %d): %s"):format(label, attempt, tostring(res)))
		task.wait(2 ^ attempt * 0.5)
	end
	return false, nil
end

local function key(player: Player): string
	return "u_" .. player.UserId
end

local save: (Player, boolean) -> ()

local function load(player: Player)
	local profile: Profile
	if store then
		local ok, result = retry("load", function()
			return (store :: DataStore):UpdateAsync(key(player), function(old: any)
				old = if typeof(old) == "table" then old else { data = nil, lock = nil }
				local lock = old.lock
				if lock and lock.job ~= game.JobId and os.time() - lock.t < LOCK_TIMEOUT then
					return nil -- someone else holds it; abort write
				end
				old.lock = { job = game.JobId, t = os.time() }
				return old
			end)
		end)
		if not ok or result == nil then
			player:Kick("Your data is still saving from another server. Rejoin in a minute.")
			return
		end
		profile = reconcile((result :: any).data)
	else
		profile = default()
	end
	profiles[player] = profile
	if player.Parent == nil then
		-- left while loading: release the lock we just took
		save(player, true)
		profiles[player] = nil
		return
	end
	loadedEvent:Fire(player)
end

function save(player: Player, release: boolean)
	local profile = profiles[player]
	if not profile or not store then
		return
	end
	retry("save", function()
		return (store :: DataStore):UpdateAsync(key(player), function(old: any)
			old = if typeof(old) == "table" then old else {}
			if old.lock and old.lock.job ~= game.JobId then
				return nil -- lost the lock: never overwrite another server's data
			end
			old.data = profile
			old.lock = if release then nil else { job = game.JobId, t = os.time() }
			return old
		end)
	end)
end

function PlayerData.get(player: Player): Profile?
	return profiles[player]
end

-- Public snapshot for the client (no receipts).
function PlayerData.snapshot(p: Profile): any
	return {
		credits = p.credits,
		wins = p.wins,
		losses = p.losses,
		streak = p.streak,
		bestStreak = p.bestStreak,
		titles = p.titles,
		title = p.title,
		effects = p.effects,
		effect = p.effect,
		packs = p.packs,
		spins = p.spins,
		lastDaily = p.lastDaily,
		lostStreak = p.lostStreak,
		lostStreakAt = p.lostStreakAt,
		now = os.time(),
	}
end

function PlayerData.push(player: Player)
	local p = profiles[player]
	if p then
		Net.send(player, "Profile", PlayerData.snapshot(p))
	end
end

-- Mutate a profile and push the new snapshot. Returns false if not loaded.
function PlayerData.update(player: Player, fn: (Profile) -> ()): boolean
	local p = profiles[player]
	if not p then
		return false
	end
	fn(p)
	PlayerData.push(player)
	return true
end

function PlayerData.grantTitle(p: Profile, name: string): boolean
	if table.find(p.titles, name) then
		return false
	end
	table.insert(p.titles, name)
	return true
end

function PlayerData.grantEffect(p: Profile, name: string): boolean
	if table.find(p.effects, name) then
		return false
	end
	table.insert(p.effects, name)
	return true
end

function PlayerData.init()
	local ok, s = pcall(function()
		return DataStoreService:GetDataStore(STORE_NAME)
	end)
	if ok then
		store = s
	else
		warn("[PlayerData] DataStores unavailable (enable Studio API access). Using session-only data.")
	end
	Net.on("Ready", function(player)
		PlayerData.push(player)
	end)
end

function PlayerData.start()
	if store and RunService:IsStudio() then
		local ok = pcall(function()
			(store :: DataStore):GetAsync("probe")
		end)
		if not ok then
			warn("[PlayerData] Studio has no DataStore access (Game Settings > Security). Using session-only data.")
			store = nil
		end
	end
	Players.PlayerAdded:Connect(load)
	for _, p in Players:GetPlayers() do
		task.spawn(load, p)
	end
	Players.PlayerRemoving:Connect(function(player)
		save(player, true)
		profiles[player] = nil
	end)
	game:BindToClose(function()
		if RunService:IsStudio() and not store then
			return
		end
		local pending = 0
		for player in profiles do
			pending += 1
			task.spawn(function()
				save(player, true)
				pending -= 1
			end)
		end
		local t = os.clock()
		while pending > 0 and os.clock() - t < 25 do
			task.wait(0.1)
		end
	end)
	while true do
		task.wait(AUTOSAVE)
		for player in profiles do
			task.spawn(save, player, false)
		end
	end
end

return PlayerData
