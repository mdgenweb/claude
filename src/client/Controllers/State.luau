--!strict
-- Latest server snapshots (profile, owned passes, king) + a Changed signal.
local Net = require(script.Parent.Net)

local State = {}
State.profile = nil :: any
State.owned = {} :: { [string]: boolean }
State.king = nil :: any
State.inMatch = false
local changed = Instance.new("BindableEvent")
State.Changed = changed.Event

function State.setInMatch(v: boolean)
	State.inMatch = v
	changed:Fire("Match")
end

function State.init()
	Net.on("Profile", function(p)
		State.profile = p
		changed:Fire("Profile")
	end)
	Net.on("Owned", function(o)
		State.owned = o or {}
		changed:Fire("Owned")
	end)
	Net.on("King", function(k)
		State.king = k
		changed:Fire("King")
	end)
end

function State.start()
	Net.fire("Ready")
end

return State
