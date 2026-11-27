--!strict
-- Modal panels: Shop, Wheel, Locker. One open at a time.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local UI = require(script.Parent.UI)
local State = require(script.Parent.State)
local Net = require(script.Parent.Net)

local S = UI.S
local Panels = {}
local current: Frame? = nil
local builders: { [string]: (Frame) -> () } = {}

local function close()
	if current then
		local c = current
		current = nil
		UI.tween(c, 0.15, { Position = UDim2.fromScale(0.5, 0.55) })
		task.delay(0.15, function()
			c:Destroy()
		end)
	end
end

local function shell(title: string, color: Color3): (Frame, Frame)
	close()
	local f = UI.frame({
		Size = UDim2.fromOffset(640, 460),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = S.Panel,
		ZIndex = 20,
	})
	UI.corner(f, 22)
	UI.stroke(f, 5)
	local header = UI.frame({ Size = UDim2.new(1, 0, 0, 66), BackgroundColor3 = color, ZIndex = 21, Parent = f })
	UI.corner(header, 22)
	UI.stroke(header, 4)
	UI.gradient(header, color:Lerp(Color3.new(1, 1, 1), 0.3), color)
	UI.text({ Text = title, Size = UDim2.new(1, -140, 0.7, 0), Position = UDim2.fromScale(0.05, 0.15), TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 22, Parent = header })
	UI.button({ Text = "X", Color = S.Red, Size = UDim2.fromOffset(52, 52), Position = UDim2.new(1, 14, 0, -14), AnchorPoint = Vector2.new(1, 0), ZIndex = 23, Parent = f }, close)
	local body = UI.frame({ Size = UDim2.new(1, -30, 1, -90), Position = UDim2.fromOffset(15, 80), BackgroundTransparency = 1, ZIndex = 21, Parent = f })
	current = f
	UI.pop(f, 0.35)
	return f, body
end

local function grid(body: Frame, cell: Vector2): ScrollingFrame
	local sc = Instance.new("ScrollingFrame")
	sc.Size = UDim2.fromScale(1, 1)
	sc.BackgroundTransparency = 1
	sc.BorderSizePixel = 0
	sc.ScrollBarThickness = 8
	sc.AutomaticCanvasSize = Enum.AutomaticSize.Y
	sc.CanvasSize = UDim2.new()
	sc.ZIndex = 21
	sc.Parent = body
	local g = Instance.new("UIGridLayout")
	g.CellSize = UDim2.fromOffset(cell.X, cell.Y)
	g.CellPadding = UDim2.fromOffset(12, 12)
	g.SortOrder = Enum.SortOrder.LayoutOrder
	g.Parent = sc
	local pad = Instance.new("UIPadding")
	pad.PaddingTop = UDim.new(0, 8)
	pad.PaddingLeft = UDim.new(0, 8)
	pad.Parent = sc
	return sc
end

local function card(parent: Instance, title: string, desc: string, priceText: string, color: Color3, onBuy: () -> (), order: number)
	local c = UI.frame({ BackgroundColor3 = color:Lerp(S.Panel, 0.55), ZIndex = 22, LayoutOrder = order, Parent = parent })
	UI.corner(c, 16)
	UI.stroke(c, 4)
	UI.text({ Text = title, Size = UDim2.new(1, -12, 0, 30), Position = UDim2.fromOffset(6, 8), ZIndex = 23, Parent = c })
	UI.text({ Text = desc, Size = UDim2.new(1, -16, 0, 40), Position = UDim2.fromOffset(8, 42), Stroke = 2, TextColor3 = Color3.fromRGB(230, 230, 240), ZIndex = 23, Parent = c })
	UI.button({ Text = priceText, Color = color, Size = UDim2.new(1, -24, 0, 40), Position = UDim2.new(0, 12, 1, -50), ZIndex = 24, Parent = c }, onBuy)
end

builders.Shop = function(body)
	local sc = grid(body, Vector2.new(185, 150))
	for i, p in Config.Passes do
		local owned = State.owned[p.key] == true
		card(sc, p.name, p.desc, if owned then "OWNED" else "R$ " .. p.price, if owned then S.Green else S.Pink, function()
			if not owned then
				Net.fire("Buy", p.key)
			end
		end, i)
	end
	for i, p in Config.Products do
		local desc = if p.desc ~= "" then p.desc elseif p.credits then "Credits for spins and more" else "Wheel spins"
		card(sc, p.name, desc, "R$ " .. p.price, S.Cyan, function()
			Net.fire("Buy", p.key)
		end, 100 + i)
	end
end

builders.Wheel = function(body)
	local wheel = UI.frame({ Size = UDim2.fromOffset(300, 300), Position = UDim2.fromOffset(20, 20), BackgroundColor3 = S.Yellow, ZIndex = 22, Parent = body })
	UI.corner(wheel, 150)
	UI.stroke(wheel, 6)
	local n = #Config.Wheel
	local colors = { S.Pink, S.Cyan, S.Yellow, S.Green }
	for i, slice in Config.Wheel do
		local ang = (i - 1) / n * 360
		local arm = UI.frame({ Size = UDim2.fromOffset(4, 150), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.fromScale(0.5, 0.5), Rotation = ang + 180 / n, BackgroundColor3 = Color3.new(0, 0, 0), ZIndex = 23, Parent = wheel })
		local _ = arm
		local rad = math.rad(ang - 90)
		local lbl = UI.text({
			Text = slice.label,
			Size = UDim2.fromOffset(70, 34),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = UDim2.new(0.5, math.cos(rad) * 100, 0.5, math.sin(rad) * 100),
			Rotation = ang,
			TextColor3 = colors[(i - 1) % #colors + 1],
			ZIndex = 24,
			Parent = wheel,
		})
		local _2 = lbl
	end
	UI.text({ Text = "▼", Size = UDim2.fromOffset(50, 50), Position = UDim2.fromOffset(145, -10), TextColor3 = S.Red, ZIndex = 25, Parent = body })
	local p = State.profile
	local spins = if p then p.spins else 0
	local info = UI.text({ Text = "SPINS: " .. spins, Size = UDim2.fromOffset(240, 44), Position = UDim2.fromOffset(350, 40), ZIndex = 22, Parent = body })
	local result = UI.text({ Text = "Free spin every day!", Size = UDim2.fromOffset(240, 70), Position = UDim2.fromOffset(350, 200), TextColor3 = S.Yellow, ZIndex = 22, Parent = body })
	local spinning = false
	UI.button({ Text = "SPIN!", Color = S.Green, Size = UDim2.fromOffset(220, 70), Position = UDim2.fromOffset(360, 110), ZIndex = 23, Parent = body }, function()
		if spinning then
			return
		end
		local prof = State.profile
		if not prof or prof.spins <= 0 then
			Net.fire("Buy", "Spin1")
			return
		end
		spinning = true
		result.Text = "..."
		Net.fire("Spin")
	end)
	UI.button({ Text = "+5 SPINS  R$100", Color = S.Pink, Size = UDim2.fromOffset(220, 50), Position = UDim2.fromOffset(360, 300), ZIndex = 23, Parent = body }, function()
		Net.fire("Buy", "Spin5")
	end)
	local conn: RBXScriptConnection
	conn = State.Changed:Connect(function()
		if not wheel.Parent then
			conn:Disconnect()
			return
		end
		local pr = State.profile
		if pr then
			info.Text = "SPINS: " .. pr.spins
		end
	end)
	Panels.onWheelResult = function(index: number, text: string)
		if not wheel.Parent then
			UI.toast(text)
			return
		end
		-- land so the slice is under the pointer (pointer at top = -90deg)
		local target = 360 * 5 - (index - 1) / n * 360
		wheel.Rotation = 0
		UI.tween(wheel, 3, { Rotation = target }, Enum.EasingStyle.Quint)
		task.wait(3.05)
		result.Text = text
		UI.pop(result)
		UI.burst(body, UDim2.fromOffset(470, 235), S.Yellow, 24)
		spinning = false
	end
end

builders.Locker = function(body)
	local p = State.profile
	if not p then
		return
	end
	UI.text({ Text = "TITLES", Size = UDim2.fromOffset(200, 34), ZIndex = 22, TextXAlignment = Enum.TextXAlignment.Left, Parent = body })
	local titles = UI.frame({ Size = UDim2.new(1, 0, 0, 150), Position = UDim2.fromOffset(0, 40), BackgroundTransparency = 1, ZIndex = 22, Parent = body })
	local sc = grid(titles, Vector2.new(190, 44))
	for i, name in Config.Titles do
		local has = table.find(p.titles, name) ~= nil
		local eq = p.title == name
		UI.button({ Text = if has then name else "🔒 " .. name, Color = if eq then S.Green elseif has then S.Cyan else Color3.fromRGB(90, 90, 100), LayoutOrder = i, ZIndex = 23, Parent = sc }, function()
			if has then
				Net.fire("EquipTitle", name)
				task.delay(0.3, function()
					Panels.open("Locker")
				end)
			end
		end)
	end
	UI.text({ Text = "WIN EFFECTS", Size = UDim2.fromOffset(260, 34), Position = UDim2.fromOffset(0, 200), ZIndex = 22, TextXAlignment = Enum.TextXAlignment.Left, Parent = body })
	local fx = UI.frame({ Size = UDim2.new(1, 0, 0, 120), Position = UDim2.fromOffset(0, 240), BackgroundTransparency = 1, ZIndex = 22, Parent = body })
	local sc2 = grid(fx, Vector2.new(190, 44))
	for i, name in Config.Effects do
		local has = table.find(p.effects, name) ~= nil
		local eq = p.effect == name
		UI.button({ Text = if has then name else "🔒 " .. name, Color = if eq then S.Green elseif has then S.Pink else Color3.fromRGB(90, 90, 100), LayoutOrder = i, ZIndex = 23, Parent = sc2 }, function()
			if has then
				Net.fire("EquipEffect", name)
				task.delay(0.3, function()
					Panels.open("Locker")
				end)
			else
				Panels.open("Shop")
			end
		end)
	end
end

Panels.onWheelResult = nil :: ((number, string) -> ())?

function Panels.open(name: string)
	if State.inMatch then
		return
	end
	local colors = { Shop = S.Pink, Wheel = S.Cyan, Locker = S.Yellow }
	local _, body = shell(string.upper(name), colors[name] or S.Yellow)
	builders[name](body)
end

Panels.close = close

function Panels.init()
	Net.on("WheelResult", function(r)
		local cb = Panels.onWheelResult
		if cb then
			cb(r.index, r.text)
		else
			UI.toast(r.text)
		end
	end)
end

return Panels
