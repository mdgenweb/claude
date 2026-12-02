--!strict
-- Tiny UI kit for the viral cartoon look: chunky font, thick black strokes, bouncy tweens.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)

local S = Config.Style
local UI = {}
UI.S = S

local gui: ScreenGui

function UI.init()
	gui = Instance.new("ScreenGui")
	gui.Name = "RapDraftUI"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.Parent = (Players.LocalPlayer :: Player):WaitForChild("PlayerGui")
	local scale = Instance.new("UIScale")
	scale.Parent = gui
	local function rescale()
		local cam = workspace.CurrentCamera
		local y = if cam then cam.ViewportSize.Y else 720
		scale.Scale = math.clamp(y / 820, 0.55, 1.25)
	end
	rescale()
	if workspace.CurrentCamera then
		(workspace.CurrentCamera :: Camera):GetPropertyChangedSignal("ViewportSize"):Connect(rescale)
	end
end

function UI.root(): ScreenGui
	return gui
end

function UI.stroke(obj: GuiObject, thickness: number?, color: Color3?): UIStroke
	local s = Instance.new("UIStroke")
	s.Thickness = thickness or S.StrokeThickness
	s.Color = color or S.Outline
	s.LineJoinMode = Enum.LineJoinMode.Round
	if obj:IsA("TextButton") or obj:IsA("Frame") or obj:IsA("ImageLabel") then
		s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	end
	s.Parent = obj
	return s
end

function UI.corner(obj: GuiObject, px: number?)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, px or 14)
	c.Parent = obj
end

function UI.gradient(obj: GuiObject, top: Color3, bottom: Color3)
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new(top, bottom)
	g.Rotation = 90
	g.Parent = obj
end

function UI.frame(props: { [string]: any }): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundColor3 = S.Panel
	for k, v in props do
		if k ~= "Parent" then
			(f :: any)[k] = v
		end
	end
	f.Parent = props.Parent or gui
	return f
end

-- Outlined text: white fill + black stroke, like every viral sim.
function UI.text(props: { [string]: any }): TextLabel
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Font = S.Font
	t.TextScaled = true
	t.TextColor3 = Color3.new(1, 1, 1)
	for k, v in props do
		if k ~= "Parent" and k ~= "Stroke" then
			(t :: any)[k] = v
		end
	end
	UI.stroke(t, props.Stroke or S.StrokeThickness)
	t.Parent = props.Parent or gui
	return t
end

function UI.button(props: { [string]: any }, onClick: () -> ()): TextButton
	local b = Instance.new("TextButton")
	b.AutoButtonColor = false
	b.Font = S.Font
	b.TextScaled = true
	b.TextColor3 = Color3.new(1, 1, 1)
	b.BorderSizePixel = 0
	b.BackgroundColor3 = props.Color or S.Yellow
	for k, v in props do
		if k ~= "Parent" and k ~= "Color" then
			(b :: any)[k] = v
		end
	end
	UI.corner(b, 12)
	UI.stroke(b, 4)
	local c = props.Color or S.Yellow
	UI.gradient(b, c:Lerp(Color3.new(1, 1, 1), 0.25), c:Lerp(Color3.new(0, 0, 0), 0.15))
	-- text stroke needs its own label because the button's stroke is Border mode
	local inner = UI.text({ Text = b.Text, Size = UDim2.fromScale(0.86, 0.7), Position = UDim2.fromScale(0.07, 0.15), Parent = b })
	inner.Name = "Label"
	b.Text = ""
	local scale = Instance.new("UIScale")
	scale.Parent = b
	b.MouseEnter:Connect(function()
		TweenService:Create(scale, TweenInfo.new(0.12), { Scale = 1.07 }):Play()
	end)
	b.MouseLeave:Connect(function()
		TweenService:Create(scale, TweenInfo.new(0.12), { Scale = 1 }):Play()
	end)
	b.Activated:Connect(function()
		local okAudio, Audio = pcall(require, script.Parent:FindFirstChild("Audio") :: ModuleScript)
		if okAudio then
			(Audio :: any).play("Click")
		end
		scale.Scale = 0.88
		TweenService:Create(scale, TweenInfo.new(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = 1 }):Play()
		onClick()
	end)
	b.Parent = props.Parent or gui
	return b
end

function UI.setButtonText(b: TextButton, text: string)
	local l = b:FindFirstChild("Label") :: TextLabel?
	if l then
		l.Text = text
	end
end

-- Pop-in: scale from 0 with an overshoot.
function UI.pop(obj: GuiObject, duration: number?)
	local s = obj:FindFirstChildOfClass("UIScale") or Instance.new("UIScale")
	s.Parent = obj
	s.Scale = 0
	TweenService:Create(s, TweenInfo.new(duration or 0.4, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = 1 }):Play()
end

function UI.tween(obj: Instance, t: number, goal: { [string]: any }, style: Enum.EasingStyle?, dir: Enum.EasingDirection?): Tween
	local tw = TweenService:Create(obj, TweenInfo.new(t, style or Enum.EasingStyle.Quad, dir or Enum.EasingDirection.Out), goal)
	tw:Play()
	return tw
end

-- Floating toast at top-center.
function UI.toast(text: string, color: Color3?)
	local t = UI.text({
		Text = text,
		Size = UDim2.fromOffset(520, 44),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.2),
		TextColor3 = color or S.Yellow,
		ZIndex = 50,
	})
	UI.pop(t)
	task.delay(1.6, function()
		UI.tween(t, 0.5, { Position = UDim2.fromScale(0.5, 0.14), TextTransparency = 1 })
		local st = t:FindFirstChildOfClass("UIStroke")
		if st then
			UI.tween(st, 0.5, { Transparency = 1 })
		end
		task.wait(0.5)
		t:Destroy()
	end)
end

-- Confetti-ish squares bursting from a point (the floating squares look from the reference).
function UI.burst(parent: GuiObject, at: UDim2, color: Color3, count: number?)
	for _ = 1, count or 14 do
		local sz = math.random(8, 16)
		local f = UI.frame({
			Size = UDim2.fromOffset(sz, sz),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = at,
			BackgroundColor3 = color:Lerp(Color3.new(1, 1, 1), math.random() * 0.5),
			Rotation = math.random(0, 90),
			ZIndex = 40,
			Parent = parent,
		})
		UI.stroke(f, 2)
		local ang = math.random() * math.pi * 2
		local dist = math.random(80, 220)
		UI.tween(f, 0.7 + math.random() * 0.4, {
			Position = at + UDim2.fromOffset(math.cos(ang) * dist, math.sin(ang) * dist),
			Rotation = f.Rotation + math.random(-180, 180),
			BackgroundTransparency = 1,
		}, Enum.EasingStyle.Quart)
		task.delay(1.2, function()
			f:Destroy()
		end)
	end
end

-- Screen shake on a container frame.
function UI.shake(obj: GuiObject, strength: number?, duration: number?)
	local base = obj.Position
	local s = strength or 8
	task.spawn(function()
		local t = os.clock()
		while os.clock() - t < (duration or 0.3) do
			obj.Position = base + UDim2.fromOffset(math.random(-s, s), math.random(-s, s))
			task.wait()
		end
		obj.Position = base
	end)
end

return UI
