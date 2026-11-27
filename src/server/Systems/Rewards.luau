--!strict
-- Credits payout, win streaks + server "King", daily spins and the wheel, cosmetics equip.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Net = require(script.Parent.Net)
local PlayerData = require(script.Parent.PlayerData)
local Shop = require(script.Parent.Shop)

local Rewards = {}
local rng = Random.new()
local king: Player? = nil

local function updateKing()
	local best, bestStreak = nil :: Player?, 0
	for _, pl in Players:GetPlayers() do
		local p = PlayerData.get(pl)
		if p and p.streak > bestStreak then
			best, bestStreak = pl, p.streak
		end
	end
	if best ~= king then
		king = best
		Net.sendAll("King", if best then { name = best.DisplayName, streak = bestStreak } else nil)
	elseif best then
		Net.sendAll("King", { name = best.DisplayName, streak = bestStreak })
	end
end

-- Called by Match. Returns credits given.
function Rewards.matchResult(player: Player, won: boolean, vsBot: boolean): number
	local gained = 0
	PlayerData.update(player, function(p)
		if won then
			p.wins += 1
			p.streak += 1
			p.bestStreak = math.max(p.bestStreak, p.streak)
			gained = Config.Rewards.Win + math.min(p.streak * Config.Rewards.StreakBonusPer, Config.Rewards.StreakBonusCap)
			if p.streak >= 10 then
				PlayerData.grantTitle(p, "Undefeated")
			end
		else
			p.losses += 1
			if p.streak > 0 then
				p.lostStreak = p.streak
				p.lostStreakAt = os.time()
			end
			p.streak = 0
			gained = Config.Rewards.Loss
		end
		if vsBot then
			gained = math.floor(gained * 0.5) -- CPU matches pay half, so farming bots isn't optimal
		end
		if Shop.has(player, "VIP") then
			gained = math.floor(gained * Config.Rewards.VipMult)
		end
		if Shop.has(player, "DoubleCredits") then
			gained *= Config.Rewards.DoubleCreditsMult
		end
		p.credits += gained
	end)
	updateKing()
	return gained
end

local function refreshDaily(player: Player)
	PlayerData.update(player, function(p)
		local now = os.time()
		if now - p.lastDaily >= Config.DailySeconds then
			p.lastDaily = now
			p.spins += if Shop.has(player, "VIP") then 2 else 1
		end
	end)
end

local function spin(player: Player)
	local p = PlayerData.get(player)
	if not p or p.spins <= 0 then
		Net.send(player, "Toast", "No spins left. Come back tomorrow!")
		return
	end
	local total = 0
	for _, s in Config.Wheel do
		total += s.weight
	end
	local roll = rng:NextNumber() * total
	local index = #Config.Wheel
	for i, s in Config.Wheel do
		roll -= s.weight
		if roll <= 0 then
			index = i
			break
		end
	end
	local slice = Config.Wheel[index]
	local text = ""
	PlayerData.update(player, function(prof)
		prof.spins -= 1
		if slice.kind == "Credits" then
			prof.credits += slice.amount :: number
			text = "+" .. tostring(slice.amount) .. " CREDITS"
		elseif slice.kind == "Title" then
			local name = slice.name :: string
			if PlayerData.grantTitle(prof, name) then
				text = "NEW TITLE: " .. name
			else
				prof.credits += 100
				text = "DUPLICATE TITLE: +100 CREDITS"
			end
		elseif slice.kind == "Effect" then
			local name = slice.name :: string
			if PlayerData.grantEffect(prof, name) then
				text = "NEW EFFECT: " .. name
			else
				prof.credits += 200
				text = "DUPLICATE EFFECT: +200 CREDITS"
			end
		end
	end)
	Net.send(player, "WheelResult", { index = index, text = text })
end

function Rewards.init()
	Net.on("Spin", spin)
	Net.on("EquipTitle", function(player, name: string)
		PlayerData.update(player, function(p)
			if table.find(p.titles, name) then
				p.title = name
			end
		end)
	end)
	Net.on("EquipEffect", function(player, name: string)
		PlayerData.update(player, function(p)
			if table.find(p.effects, name) then
				p.effect = name
			end
		end)
	end)
end

function Rewards.start()
	PlayerData.Loaded:Connect(function(player: Player)
		refreshDaily(player)
		updateKing()
	end)
	Players.PlayerRemoving:Connect(function(player)
		if player == king then
			king = nil
			task.defer(updateKing)
		end
	end)
	while true do
		task.wait(60)
		for _, pl in Players:GetPlayers() do
			refreshDaily(pl)
		end
	end
end

return Rewards
