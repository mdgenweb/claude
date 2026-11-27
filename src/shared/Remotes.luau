--!strict
-- Two remotes total. Server creates them; client waits. All payloads are validated server-side.
--   Action (client -> server): kind: string, arg: any
--   Push   (server -> client): kind: string, payload: any
local Remotes = {}
Remotes.FolderName = "Net"
Remotes.Action = "Action"
Remotes.Push = "Push"
-- Allowed client actions and their arg type (checked on the server).
Remotes.Actions = {
	Pick = "string", -- category key
	Forfeit = "nil",
	Spin = "nil",
	EquipTitle = "string",
	EquipEffect = "string",
	Buy = "string", -- pass/product key from Config
	Ready = "nil", -- client loaded, wants a profile snapshot
}
return Remotes
