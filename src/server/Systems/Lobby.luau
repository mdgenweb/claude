--!strict
-- Builds the lobby island (cartoon style, black outline) and runs table matchmaking:
-- sit at a table -> 2 players = PvP, alone for BotWaitSeconds = vs CPU.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Match = require(script.Parent.Match)

local Lobby = {}
local S = Config.Style

local world: Model

local function part(props: { [string]: any }): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Material = Enum.Material.SmoothPlastic
	for k, v in props do
		(p :: any)[k] = v
	end
	p.Parent = props.Parent or world
	return p
end

local function label(parent: Instance, text: string, size: UDim2, offset: Vector3, color: Color3): TextLabel
	local bb = Instance.new("BillboardGui")
	bb.Size = size
	bb.StudsOffsetWorldSpace = offset
	bb.AlwaysOnTop = false
	bb.MaxDistance = 90
	bb.Parent = parent
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = UDim2.fromScale(1, 1)
	t.Font = S.Font
	t.TextScaled = true
	t.TextColor3 = color
	t.Text = text
	t.Parent = bb
	local st = Instance.new("UIStroke")
	st.Thickness = 3
	st.Color = S.Outline
	st.Parent = t
	return t
end

local function palm(pos: Vector3)
	local trunkH = 14
	for i = 0, 5 do
		part({
			Size = Vector3.new(1.6, trunkH / 6 + 0.2, 1.6),
			CFrame = CFrame.new(pos + Vector3.new(i * 0.35, i * trunkH / 6 + 1, 0)) * CFrame.Angles(0, 0, math.rad(-6)),
			Color = Color3.fromRGB(150, 100, 55),
		})
	end
	local top = pos + Vector3.new(2.1, trunkH + 1, 0)
	for a = 0, 4 do
		local ang = a * (math.pi * 2 / 5)
		part({
			Size = Vector3.new(9, 0.4, 2.4),
			CFrame = CFrame.new(top) * CFrame.Angles(0, ang, 0) * CFrame.new(4, -0.8, 0) * CFrame.Angles(0, 0, math.rad(-20)),
			Color = Color3.fromRGB(60, 200, 80),
		})
	end
end

local function speaker(pos: Vector3, rotY: number)
	local cf = CFrame.new(pos) * CFrame.Angles(0, rotY, 0)
	part({ Size = Vector3.new(5, 8, 4), CFrame = cf * CFrame.new(0, 4, 0), Color = Color3.fromRGB(30, 30, 40) })
	for _, y in { 2.4, 5.8 } do
		local cone = part({
			Shape = Enum.PartType.Cylinder,
			Size = Vector3.new(0.4, 3, 3),
			CFrame = cf * CFrame.new(0, y, -2.05) * CFrame.Angles(0, math.rad(90), 0),
			Color = S.Pink,
			Material = Enum.Material.Neon,
		})
		cone:SetAttribute("Pulse", true)
	end
end

local function goldMic(pos: Vector3)
	part({ Shape = Enum.PartType.Cylinder, Size = Vector3.new(2, 10, 10), CFrame = CFrame.new(pos + Vector3.new(0, 1, 0)) * CFrame.Angles(0, 0, math.rad(90)), Color = Color3.fromRGB(40, 35, 60) })
	part({ Size = Vector3.new(2.2, 12, 2.2), CFrame = CFrame.new(pos + Vector3.new(0, 8, 0)), Color = Color3.fromRGB(255, 200, 40), Material = Enum.Material.Metal })
	local head = part({ Shape = Enum.PartType.Ball, Size = Vector3.new(6, 6, 6), CFrame = CFrame.new(pos + Vector3.new(0, 16, 0)), Color = Color3.fromRGB(230, 230, 240), Material = Enum.Material.DiamondPlate })
	head:SetAttribute("Spin", true)
	label(head, Config.GameName, UDim2.fromScale(18, 4), Vector3.new(0, 7, 0), S.Yellow)
end

local function statBoard(cf: CFrame)
	local board = part({ Size = Vector3.new(16, 11, 1), CFrame = cf, Color = S.Panel })
	local sg = Instance.new("SurfaceGui")
	sg.Face = Enum.NormalId.Front
	sg.PixelsPerStud = 40
	sg.Parent = board
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0, 4)
	list.HorizontalAlignment = Enum.HorizontalAlignment.Center
	list.Parent = sg
	local rows = { "STAT GUIDE" }
	for _, c in Config.Categories do
		table.insert(rows, c.label .. "  -  " .. c.hint)
	end
	for i, text in rows do
		local t = Instance.new("TextLabel")
		t.BackgroundTransparency = 1
		t.Size = UDim2.new(1, -20, 0, if i == 1 then 70 else 40)
		t.Font = S.Font
		t.TextScaled = true
		t.TextColor3 = if i == 1 then S.Yellow else Color3.new(1, 1, 1)
		t.Text = text
		t.Parent = sg
		local st = Instance.new("UIStroke")
		st.Thickness = 3
		st.Parent = t
	end
end

type TableState = {
	seats: { Seat },
	mode: string,
	status: TextLabel,
	busy: boolean,
	waitToken: number,
}

local tables: { TableState } = {}

local function occupant(seat: Seat): Player?
	local h = seat.Occupant
	return if h then Players:GetPlayerFromCharacter(h.Parent) else nil
end

local function setStatus(t: TableState, text: string, color: Color3)
	t.status.Text = text
	t.status.TextColor3 = color
end

local function unseatAll(t: TableState)
	for _, seat in t.seats do
		local h = seat.Occupant
		seat.Disabled = true
		if h then
			h.Sit = false
			h.Jump = true
		end
	end
	task.delay(2, function()
		for _, seat in t.seats do
			seat.Disabled = false
		end
	end)
end

local function evaluate(t: TableState)
	if t.busy then
		return
	end
	local a, b = occupant(t.seats[1]), occupant(t.seats[2])
	if a and Match.inMatch(a) then
		a = nil
	end
	if b and Match.inMatch(b) then
		b = nil
	end
	t.waitToken += 1
	local token = t.waitToken
	local function begin(p1: Player, p2: Player?)
		t.busy = true
		setStatus(t, "IN MATCH", S.Red)
		for _, seat in t.seats do
			if seat.Occupant == nil then
				seat.Disabled = true
			end
		end
		Match.start(p1, p2, t.mode, function()
			unseatAll(t)
			t.busy = false
			setStatus(t, "SIT TO PLAY", S.Green)
		end)
	end
	if a and b then
		begin(a, b)
	elseif a or b then
		local solo = (a or b) :: Player
		task.spawn(function()
			for s = Config.Match.BotWaitSeconds, 1, -1 do
				if t.waitToken ~= token then
					return
				end
				setStatus(t, "WAITING... CPU IN " .. s, S.Yellow)
				task.wait(1)
			end
			if t.waitToken == token and not t.busy and solo.Parent and (occupant(t.seats[1]) == solo or occupant(t.seats[2]) == solo) then
				begin(solo, nil)
			end
		end)
	else
		setStatus(t, "SIT TO PLAY", S.Green)
	end
end

local function buildTable(center: Vector3, mode: string, index: number)
	local model = Instance.new("Model")
	model.Name = "Table" .. index
	model.Parent = world
	local wood = if mode == "Reverse" then Color3.fromRGB(120, 70, 200) else Color3.fromRGB(170, 105, 55)
	part({ Size = Vector3.new(6, 0.8, 4), CFrame = CFrame.new(center + Vector3.new(0, 3.2, 0)), Color = wood, Parent = model })
	part({ Size = Vector3.new(1, 3, 1), CFrame = CFrame.new(center + Vector3.new(0, 1.5, 0)), Color = wood, Parent = model })
	local seats: { Seat } = {}
	for i, dz in { -4, 4 } do
		local seat = Instance.new("Seat")
		seat.Anchored = true
		seat.Size = Vector3.new(3, 1, 3)
		seat.CFrame = CFrame.lookAt(center + Vector3.new(0, 1.5, dz), center + Vector3.new(0, 1.5, 0))
		seat.Color = if i == 1 then S.Cyan else S.Pink
		seat.TopSurface = Enum.SurfaceType.Smooth
		seat.Parent = model
		part({ Size = Vector3.new(3, 3, 0.6), CFrame = seat.CFrame * CFrame.new(0, 1.8, 1.4), Color = seat.Color, Parent = model })
		table.insert(seats, seat)
	end
	local sign = part({ Size = Vector3.new(0.5, 0.5, 0.5), Transparency = 1, CanCollide = false, CFrame = CFrame.new(center + Vector3.new(0, 7.5, 0)), Parent = model })
	label(sign, Config.Modes[mode].label, UDim2.fromScale(9, 1.4), Vector3.new(0, 1.2, 0), if mode == "Reverse" then S.Pink else S.Cyan)
	local status = label(sign, "SIT TO PLAY", UDim2.fromScale(8, 1), Vector3.new(0, 0, 0), S.Green)
	local t: TableState = { seats = seats, mode = mode, status = status, busy = false, waitToken = 0 }
	table.insert(tables, t)
	for _, seat in seats do
		seat:GetPropertyChangedSignal("Occupant"):Connect(function()
			evaluate(t)
		end)
	end
end

function Lobby.init()
	world = Instance.new("Model")
	world.Name = "Lobby"
	-- island + water
	part({ Size = Vector3.new(170, 4, 170), CFrame = CFrame.new(0, -2, 0), Color = Color3.fromRGB(90, 210, 90), TopSurface = Enum.SurfaceType.Studs, Material = Enum.Material.Plastic })
	part({ Size = Vector3.new(180, 3, 180), CFrame = CFrame.new(0, -5, 0), Color = Color3.fromRGB(240, 210, 140) })
	local water = part({ Size = Vector3.new(900, 1, 900), CFrame = CFrame.new(0, -5.5, 0), Color = Color3.fromRGB(40, 170, 255), Transparency = 0.15, CanCollide = false })
	water.Name = "Water"
	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Size = Vector3.new(10, 1, 10)
	spawn.CFrame = CFrame.new(0, 0.5, 62)
	spawn.Color = S.Yellow
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.TopSurface = Enum.SurfaceType.Smooth
	spawn.Parent = world

	goldMic(Vector3.new(0, 0, -10))
	statBoard(CFrame.new(-45, 7, -40) * CFrame.Angles(0, math.rad(35), 0))
	speaker(Vector3.new(-18, 0, -22), math.rad(20))
	speaker(Vector3.new(18, 0, -22), math.rad(-20))
	for _, p in { Vector3.new(-70, 0, -70), Vector3.new(70, 0, -70), Vector3.new(-70, 0, 70), Vector3.new(70, 0, 70), Vector3.new(-75, 0, 0), Vector3.new(75, 0, 0) } do
		palm(p)
	end
	-- tables in two rows: front = Standard, back = Reverse
	local idx = 0
	for row, mode in { "Standard", "Reverse" } do
		for col = -2, 2 do
			idx += 1
			buildTable(Vector3.new(col * 16, 0, 2 + row * 18), mode, idx)
		end
	end

	-- Signature look: one Highlight outlines the whole lobby (1 of 31 allowed per client).
	local hl = Instance.new("Highlight")
	hl.FillTransparency = 1
	hl.OutlineColor = S.Outline
	hl.OutlineTransparency = 0
	hl.DepthMode = Enum.HighlightDepthMode.Occluded
	hl.Adornee = world
	hl.Parent = world
	world.Parent = workspace
	water.Parent = workspace -- keep the water out of the outline
end

return Lobby
