--!strict
-- Pure match rules, shared by server (authoritative) and client (previews). No Instances.
local Config = require(script.Parent.Config)
local Roster = require(script.Parent.Roster)

local MatchLogic = {}

export type Board = { [string]: string } -- categoryKey -> rapperId

function MatchLogic.isInverse(catKey: string, mode: string): boolean
	local inverse = false
	for _, c in Config.Categories do
		if c.key == catKey then
			inverse = c.inverse == true
		end
	end
	if mode == "Reverse" then
		inverse = not inverse
	end
	return inverse
end

function MatchLogic.value(rapperId: string, catKey: string): number
	local r = Roster.ById[rapperId]
	return if r then (r.stats[catKey] or 0) else 0
end

-- Returns 1 if a wins, 2 if b wins, 0 tie.
function MatchLogic.compare(aId: string?, bId: string?, catKey: string, mode: string): number
	if aId == nil and bId == nil then
		return 0
	elseif aId == nil then
		return 2
	elseif bId == nil then
		return 1
	end
	local a, b = MatchLogic.value(aId, catKey), MatchLogic.value(bId, catKey)
	if a == b then
		return 0
	end
	local aWins = a > b
	if MatchLogic.isInverse(catKey, mode) then
		aWins = not aWins
	end
	return if aWins then 1 else 2
end

export type Result = { winner: number, wins: { number }, perCat: { [string]: number } }
function MatchLogic.resolve(boardA: Board, boardB: Board, mode: string): Result
	local wins = { 0, 0 }
	local perCat: { [string]: number } = {}
	for _, c in Config.Categories do
		local w = MatchLogic.compare(boardA[c.key], boardB[c.key], c.key, mode)
		perCat[c.key] = w
		if w > 0 then
			wins[w] += 1
		end
	end
	local winner = 0
	if wins[1] ~= wins[2] then
		winner = if wins[1] > wins[2] then 1 else 2
	else
		-- tiebreak: total non-MID power (higher wins in Standard, lower in Reverse)
		local function total(board: Board): number
			local t = 0
			for _, id in board do
				local r = Roster.ById[id]
				if r then
					t += r.overall
				end
			end
			return t
		end
		local ta, tb = total(boardA), total(boardB)
		if ta ~= tb then
			local aWins = ta > tb
			if mode == "Reverse" then
				aWins = not aWins
			end
			winner = if aWins then 1 else 2
		end
	end
	return { winner = winner, wins = wins, perCat = perCat }
end

-- Weighted random draw. `owned` = set of pack names; `exclude` = ids already drawn this match.
function MatchLogic.draw(rng: Random, owned: { [string]: boolean }, exclude: { [string]: boolean }, luck: number): string
	local weights: { [string]: number } = {}
	for _, r in Config.Rarities do
		weights[r.key] = if r.key == "Common" then r.weight else r.weight * luck
	end
	local pool: { Roster.Rapper } = {}
	local total = 0
	for _, r in Roster.List do
		if not exclude[r.id] and (r.pack == nil or owned[r.pack]) then
			table.insert(pool, r)
			total += weights[r.rarity]
		end
	end
	if #pool == 0 then
		return Roster.List[rng:NextInteger(1, #Roster.List)].id
	end
	local roll = rng:NextNumber() * total
	for _, r in pool do
		roll -= weights[r.rarity]
		if roll <= 0 then
			return r.id
		end
	end
	return pool[#pool].id
end

-- How much a rapper "fits" a slot: relative to an average rapper. Higher = better placement.
local function fit(rapperId: string, catKey: string, mode: string): number
	local v = MatchLogic.value(rapperId, catKey)
	local score = v - 55
	if MatchLogic.isInverse(catKey, mode) then
		score = -score
	end
	return score
end

-- CPU / timeout choice: best open slot, with a little noise so the CPU isn't perfect.
function MatchLogic.bestSlot(rapperId: string, board: Board, mode: string, rng: Random?): string
	local best, bestScore = nil :: string?, -math.huge
	for _, c in Config.Categories do
		if board[c.key] == nil then
			local s = fit(rapperId, c.key, mode) + (if rng then rng:NextNumber(-6, 6) else 0)
			if s > bestScore then
				best, bestScore = c.key, s
			end
		end
	end
	return best :: string
end

-- Rough P(win) for the HUD: share of decided categories won plus a bit for empty ones.
function MatchLogic.winChance(boardMe: Board, boardOpp: Board, mode: string): number
	local me, opp, open = 0, 0, 0
	for _, c in Config.Categories do
		local a, b = boardMe[c.key], boardOpp[c.key]
		if a and b then
			local w = MatchLogic.compare(a, b, c.key, mode)
			if w == 1 then
				me += 1
			elseif w == 2 then
				opp += 1
			else
				me += 0.5
				opp += 0.5
			end
		elseif a then
			me += math.clamp(0.5 + fit(a, c.key, mode) / 80, 0.05, 0.95)
			opp += 1 - math.clamp(0.5 + fit(a, c.key, mode) / 80, 0.05, 0.95)
		elseif b then
			opp += math.clamp(0.5 + fit(b, c.key, mode) / 80, 0.05, 0.95)
			me += 1 - math.clamp(0.5 + fit(b, c.key, mode) / 80, 0.05, 0.95)
		else
			open += 1
		end
	end
	local total = me + opp + open
	return (me + open * 0.5) / total
end

return MatchLogic
