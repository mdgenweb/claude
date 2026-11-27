--!strict
-- THE server entry point. Two-phase boot: init all systems, then start all.
local Systems = script.Systems
local ORDER = { "Net", "PlayerData", "Shop", "Rewards", "Match", "Lobby" }

local loaded: { any } = {}
for _, name in ORDER do
	table.insert(loaded, require(Systems:WaitForChild(name) :: ModuleScript))
end
for _, sys in loaded do
	if typeof(sys.init) == "function" then
		sys.init()
	end
end
for _, sys in loaded do
	if typeof(sys.start) == "function" then
		task.spawn(sys.start)
	end
end
