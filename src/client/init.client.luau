--!strict
-- THE client entry point. Two-phase boot like the server.
local Controllers = script:WaitForChild("Controllers")
local ORDER = { "Net", "UI", "State", "Audio", "WorldFX", "HUD", "Panels", "Draft" }

local loaded: { any } = {}
for _, name in ORDER do
	table.insert(loaded, require(Controllers:WaitForChild(name) :: ModuleScript))
end
for _, c in loaded do
	if typeof(c.init) == "function" then
		c.init()
	end
end
for _, c in loaded do
	if typeof(c.start) == "function" then
		task.spawn(c.start)
	end
end
