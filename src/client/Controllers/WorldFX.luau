--!strict
-- Client-only world juice: black outlines on every character, spinning mic, pulsing speakers.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local WorldFX = {}

local function outline(char: Model)
	if char:FindFirstChild("Outline") then
		return
	end
	local hl = Instance.new("Highlight")
	hl.Name = "Outline"
	hl.FillTransparency = 1
	hl.OutlineColor = Config.Style.Outline
	hl.DepthMode = Enum.HighlightDepthMode.Occluded
	hl.Adornee = char
	hl.Parent = char
end

local function hookPlayer(p: Player)
	if p.Character then
		outline(p.Character)
	end
	p.CharacterAdded:Connect(outline)
end

function WorldFX.start()
	for _, p in Players:GetPlayers() do
		hookPlayer(p)
	end
	Players.PlayerAdded:Connect(hookPlayer)

	local lobby = workspace:WaitForChild("Lobby", 30)
	if not lobby then
		return
	end
	local spinners: { { part: BasePart, base: CFrame } } = {}
	local pulsers: { { part: BasePart, base: Vector3 } } = {}
	for _, d in lobby:GetDescendants() do
		if d:IsA("BasePart") then
			if d:GetAttribute("Spin") then
				table.insert(spinners, { part = d, base = d.CFrame })
			elseif d:GetAttribute("Pulse") then
				table.insert(pulsers, { part = d, base = d.Size })
			end
		end
	end
	RunService.RenderStepped:Connect(function()
		local t = os.clock()
		for _, s in spinners do
			s.part.CFrame = s.base * CFrame.new(0, math.sin(t * 2) * 0.6, 0) * CFrame.Angles(0, t * 1.2, 0)
		end
		local beat = 1 + math.max(0, math.sin(t * 2 * math.pi * 1.5)) ^ 8 * 0.35 -- ~90 BPM thump
		for _, p in pulsers do
			p.part.Size = Vector3.new(p.base.X, p.base.Y * beat, p.base.Z * beat)
		end
	end)
end

return WorldFX
