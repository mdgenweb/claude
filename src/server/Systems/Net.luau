--!strict
-- Server side of the remote boundary: creates remotes, type-checks and rate-limits every action.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Net = {}
type Handler = (player: Player, arg: any) -> ()
local handlers: { [string]: Handler } = {}
local push: RemoteEvent
local budget: { [Player]: { tokens: number, last: number } } = {}

local RATE = 8 -- actions per second sustained
local BURST = 16

local function allow(player: Player): boolean
	local b = budget[player]
	local now = os.clock()
	if not b then
		b = { tokens = BURST, last = now }
		budget[player] = b
	end
	b.tokens = math.min(BURST, b.tokens + (now - b.last) * RATE)
	b.last = now
	if b.tokens < 1 then
		return false
	end
	b.tokens -= 1
	return true
end

function Net.init()
	local folder = Instance.new("Folder")
	folder.Name = Remotes.FolderName
	local action = Instance.new("RemoteEvent")
	action.Name = Remotes.Action
	action.Parent = folder
	push = Instance.new("RemoteEvent")
	push.Name = Remotes.Push
	push.Parent = folder
	folder.Parent = ReplicatedStorage

	action.OnServerEvent:Connect(function(player: Player, kind: unknown, arg: unknown)
		if typeof(kind) ~= "string" then
			return
		end
		local expected = (Remotes.Actions :: any)[kind]
		if expected == nil or typeof(arg) ~= expected then
			return
		end
		if typeof(arg) == "string" and #(arg :: string) > 64 then
			return
		end
		if not allow(player) then
			return
		end
		local h = handlers[kind]
		if h then
			local ok, err = pcall(h, player, arg)
			if not ok then
				warn("[Net] handler", kind, "failed:", err)
			end
		end
	end)
	Players.PlayerRemoving:Connect(function(p)
		budget[p] = nil
	end)
end

function Net.on(kind: string, handler: Handler)
	assert((Remotes.Actions :: any)[kind] ~= nil, "unknown action " .. kind)
	handlers[kind] = handler
end

function Net.send(player: Player, kind: string, payload: any)
	if player.Parent then
		push:FireClient(player, kind, payload)
	end
end

function Net.sendAll(kind: string, payload: any)
	push:FireAllClients(kind, payload)
end

return Net
