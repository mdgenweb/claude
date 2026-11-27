--!strict
-- Game passes + developer products. Receipts are idempotent via profile.receipts.
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Net = require(script.Parent.Net)
local PlayerData = require(script.Parent.PlayerData)

local Shop = {}
local owned: { [Player]: { [string]: boolean } } = {}

local passByKey: { [string]: Config.PassDef } = {}
local passById: { [number]: Config.PassDef } = {}
for _, p in Config.Passes do
	passByKey[p.key] = p
	if p.id ~= 0 then
		passById[p.id] = p
	end
end
local productByKey: { [string]: Config.ProductDef } = {}
local productById: { [number]: Config.ProductDef } = {}
for _, p in Config.Products do
	productByKey[p.key] = p
	if p.id ~= 0 then
		productById[p.id] = p
	end
end

function Shop.has(player: Player, passKey: string): boolean
	local o = owned[player]
	return o ~= nil and o[passKey] == true
end

-- Apply pass perks that live in the profile (packs, effects, VIP title).
local function applyPass(player: Player, def: Config.PassDef)
	owned[player] = owned[player] or {}
	;(owned[player] :: any)[def.key] = true
	PlayerData.update(player, function(p)
		if def.grantsPack then
			p.packs[def.grantsPack] = true
		end
		if def.grantsEffect then
			PlayerData.grantEffect(p, def.grantsEffect)
		end
		if def.key == "VIP" then
			PlayerData.grantTitle(p, "VIP")
		end
	end)
	Net.send(player, "Owned", owned[player])
end

local function checkPasses(player: Player)
	owned[player] = {}
	for _, def in Config.Passes do
		if def.id ~= 0 then
			local ok, has = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, def.id)
			if ok and has then
				applyPass(player, def)
			end
		end
	end
	Net.send(player, "Owned", owned[player])
end

local function grantProduct(player: Player, def: Config.ProductDef): boolean
	return PlayerData.update(player, function(p)
		if def.credits then
			p.credits += def.credits
		end
		if def.spins then
			p.spins += def.spins
		end
		if def.key == "StreakSaver" and p.lostStreak > 0 then
			p.streak = p.lostStreak
			p.lostStreak = 0
		end
	end)
end

function Shop.init()
	Net.on("Buy", function(player, key: string)
		local pass = passByKey[key]
		if pass then
			if pass.id == 0 then
				Net.send(player, "Toast", pass.name .. " is coming soon!")
			elseif not Shop.has(player, key) then
				MarketplaceService:PromptGamePassPurchase(player, pass.id)
			end
			return
		end
		local prod = productByKey[key]
		if prod then
			if prod.id == 0 then
				Net.send(player, "Toast", prod.name .. " is coming soon!")
				return
			end
			if key == "StreakSaver" then
				local p = PlayerData.get(player)
				if not p or p.lostStreak <= 0 or os.time() - p.lostStreakAt > Config.Rewards.StreakSaverWindow then
					Net.send(player, "Toast", "No streak to save right now")
					return
				end
			end
			MarketplaceService:PromptProductPurchase(player, prod.id)
		end
	end)

	MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, passId, purchased)
		local def = passById[passId]
		if purchased and def then
			applyPass(player, def)
			Net.send(player, "Toast", "Unlocked " .. def.name .. "!")
		end
	end)

	MarketplaceService.ProcessReceipt = function(info)
		local player = Players:GetPlayerByUserId(info.PlayerId)
		local def = productById[info.ProductId]
		local profile = player and PlayerData.get(player)
		if not player or not def or not profile then
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end
		if table.find(profile.receipts, info.PurchaseId) then
			return Enum.ProductPurchaseDecision.PurchaseGranted
		end
		if not grantProduct(player, def) then
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end
		table.insert(profile.receipts, info.PurchaseId)
		while #profile.receipts > 50 do
			table.remove(profile.receipts, 1)
		end
		Net.send(player, "Toast", "+" .. def.name)
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
end

function Shop.start()
	PlayerData.Loaded:Connect(function(player: Player)
		checkPasses(player)
	end)
	Players.PlayerRemoving:Connect(function(player)
		owned[player] = nil
	end)
end

return Shop
