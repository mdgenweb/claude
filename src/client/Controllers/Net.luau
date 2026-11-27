--!strict
-- Client side of the two-remote boundary.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Net = {}
local listeners: { [string]: { (any) -> () } } = {}
local action: RemoteEvent

function Net.init()
	local folder = ReplicatedStorage:WaitForChild(Remotes.FolderName)
	action = folder:WaitForChild(Remotes.Action) :: RemoteEvent
	local push = folder:WaitForChild(Remotes.Push) :: RemoteEvent
	push.OnClientEvent:Connect(function(kind: string, payload: any)
		local list = listeners[kind]
		if list then
			for _, fn in list do
				task.spawn(fn, payload)
			end
		end
	end)
end

function Net.on(kind: string, fn: (any) -> ())
	listeners[kind] = listeners[kind] or {}
	table.insert(listeners[kind], fn)
end

function Net.fire(kind: string, arg: any?)
	action:FireServer(kind, arg)
end

return Net
