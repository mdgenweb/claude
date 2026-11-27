--!strict
-- Authoritative 1v1 draft: intro -> 16 alternating picks (timer) -> category showdown -> rewards.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local MatchLogic = require(ReplicatedStorage.Shared.MatchLogic)
local Net = require(script.Parent.Net)
local PlayerData = require(script.Parent.PlayerData)
local Rewards = require(script.Parent.Rewards)

type Side = {
	player: Player?,
	bot: boolean,
	name: string,
	title: string,
	effect: string,
	packs: { [string]: boolean },
	board: MatchLogic.Board,
}

type MatchState = {
	mode: string,
	sides: { Side },
	drawn: { [string]: boolean },
	pick: number,
	turn: number,
	current: string?, -- rapper id waiting to be placed
	choice: string?,
	forfeit: number?, -- side that forfeited/left
	over: boolean,
}

local Match = {}
local byPlayer: { [Player]: MatchState } = {}
local rng = Random.new()

local BOT_NAMES = { "DJ ROBO", "MC CIRCUIT", "LIL CPU", "BEATBOT 3000", "AUTO-TUNE ANDY" }
local BOT_TITLES = { "Practice Partner", "Glitch In The Matrix", "Built Different" }

local function humans(m: MatchState): { Player }
	local list = {}
	for _, s in m.sides do
		if s.player and s.player.Parent then
			table.insert(list, s.player)
		end
	end
	return list
end

local function broadcast(m: MatchState, kind: string, payload: any)
	for _, p in humans(m) do
		Net.send(p, kind, payload)
	end
end

local function sideOf(m: MatchState, player: Player): number?
	for i, s in m.sides do
		if s.player == player then
			return i
		end
	end
	return nil
end

local function makeSide(player: Player?): Side
	if player then
		local prof = PlayerData.get(player)
		return {
			player = player,
			bot = false,
			name = player.DisplayName,
			title = if prof then prof.title else "Rookie",
			effect = if prof then prof.effect else "Default",
			packs = if prof then table.clone(prof.packs) else {},
			board = {},
		}
	end
	return {
		player = nil,
		bot = true,
		name = BOT_NAMES[rng:NextInteger(1, #BOT_NAMES)],
		title = BOT_TITLES[rng:NextInteger(1, #BOT_TITLES)],
		effect = "Default",
		packs = {},
		board = {},
	}
end

-- Wait until predicate is true or `seconds` pass; aborts early on forfeit.
local function waitFor(m: MatchState, seconds: number, pred: () -> boolean)
	local t = os.clock()
	while os.clock() - t < seconds and not pred() and m.forfeit == nil do
		task.wait(0.1)
	end
end

local function run(m: MatchState)
	local totalPicks = Config.Match.PicksPerPlayer * 2
	for i, p in m.sides do
		if p.player then
			Net.send(p.player, "MatchStart", {
				you = i,
				mode = m.mode,
				totalPicks = totalPicks,
				sides = {
					{ name = m.sides[1].name, title = m.sides[1].title, bot = m.sides[1].bot, effect = m.sides[1].effect },
					{ name = m.sides[2].name, title = m.sides[2].title, bot = m.sides[2].bot, effect = m.sides[2].effect },
				},
			})
		end
	end
	waitFor(m, Config.Match.IntroSeconds, function()
		return false
	end)

	for pick = 1, totalPicks do
		if m.forfeit then
			break
		end
		local turn = ((pick - 1) % 2) + 1
		local side = m.sides[turn]
		local id = MatchLogic.draw(rng, side.packs, m.drawn, 1)
		m.drawn[id] = true
		m.pick, m.turn, m.current, m.choice = pick, turn, id, nil
		broadcast(m, "Draw", {
			pick = pick,
			side = turn,
			rapper = id,
			deadline = workspace:GetServerTimeNow() + Config.Match.PickSeconds,
		})
		if side.bot then
			local think = rng:NextNumber(1.4, 3.2)
			waitFor(m, think, function()
				return false
			end)
			m.choice = MatchLogic.bestSlot(id, side.board, m.mode, rng)
		else
			waitFor(m, Config.Match.PickSeconds + 0.5, function()
				return m.choice ~= nil
			end)
		end
		if m.forfeit then
			break
		end
		local cat = m.choice
		if cat == nil or side.board[cat] ~= nil then
			cat = MatchLogic.bestSlot(id, side.board, m.mode) -- timeout: auto-place
		end
		side.board[cat :: string] = id
		m.current = nil
		broadcast(m, "Placed", { pick = pick, side = turn, cat = cat, rapper = id })
		task.wait(0.6)
	end

	local winner: number
	local result: MatchLogic.Result? = nil
	if m.forfeit then
		winner = if m.forfeit == 1 then 2 else 1
	else
		broadcast(m, "Showdown", nil)
		task.wait(1.2)
		result = MatchLogic.resolve(m.sides[1].board, m.sides[2].board, m.mode)
		for _, c in Config.Categories do
			broadcast(m, "Reveal", {
				cat = c.key,
				a = m.sides[1].board[c.key],
				b = m.sides[2].board[c.key],
				w = (result :: MatchLogic.Result).perCat[c.key],
			})
			task.wait(Config.Match.RevealSeconds)
		end
		winner = (result :: MatchLogic.Result).winner
	end

	m.over = true
	local vsBot = m.sides[1].bot or m.sides[2].bot
	for i, s in m.sides do
		local pl = s.player
		if pl and pl.Parent then
			local won = winner == i
			local credits = 0
			if winner ~= 0 then
				credits = Rewards.matchResult(pl, won, vsBot)
			end
			Net.send(pl, "MatchEnd", {
				winner = winner,
				you = i,
				wins = if result then result.wins else nil,
				credits = credits,
				forfeit = m.forfeit ~= nil,
			})
		end
	end
	task.wait(Config.Match.ResultSeconds)
	for _, s in m.sides do
		if s.player then
			byPlayer[s.player] = nil
		end
	end
end

-- Lobby entry point. `p2 == nil` = CPU opponent. Calls onEnd when the match is fully over.
function Match.start(p1: Player, p2: Player?, mode: string, onEnd: () -> ())
	local m: MatchState = {
		mode = mode,
		sides = { makeSide(p1), makeSide(p2) },
		drawn = {},
		pick = 0,
		turn = 1,
		current = nil,
		choice = nil,
		forfeit = nil,
		over = false,
	}
	byPlayer[p1] = m
	if p2 then
		byPlayer[p2] = m
	end
	task.spawn(function()
		local ok, err = pcall(run, m)
		if not ok then
			warn("[Match] crashed:", err)
			broadcast(m, "MatchEnd", { winner = 0, you = 0, credits = 0, forfeit = true })
			for _, s in m.sides do
				if s.player then
					byPlayer[s.player] = nil
				end
			end
		end
		onEnd()
	end)
end

function Match.inMatch(player: Player): boolean
	return byPlayer[player] ~= nil
end

function Match.init()
	Net.on("Pick", function(player, cat: string)
		local m = byPlayer[player]
		if not m or m.over or m.current == nil or m.choice ~= nil then
			return
		end
		local side = sideOf(m, player)
		if side ~= m.turn then
			return
		end
		local valid = false
		for _, c in Config.Categories do
			if c.key == cat then
				valid = true
			end
		end
		if valid and m.sides[side :: number].board[cat] == nil then
			m.choice = cat
		end
	end)
	Net.on("Forfeit", function(player)
		local m = byPlayer[player]
		if m and not m.over and m.forfeit == nil then
			m.forfeit = sideOf(m, player)
		end
	end)
	Players.PlayerRemoving:Connect(function(player)
		local m = byPlayer[player]
		if m and not m.over and m.forfeit == nil then
			m.forfeit = sideOf(m, player)
		end
		byPlayer[player] = nil
	end)
end

return Match
