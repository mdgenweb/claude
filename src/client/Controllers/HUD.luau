--!strict
-- Always-on lobby HUD: credits, left rail (Shop / Wheel / Locker), King banner, streak.
local UI = require(script.Parent.UI)
local State = require(script.Parent.State)
local Panels = require(script.Parent.Panels)
local Net = require(script.Parent.Net)
local Audio = require(script.Parent.Audio)

local S = UI.S
local HUD = {}
local root: Frame
local creditsLabel: TextLabel
local streakLabel: TextLabel
local spinBadge: TextLabel
local kingFrame: Frame
local kingName: TextLabel
local shown = 0

local function fmt(n: number): string
	local s = tostring(math.floor(n))
	local out = s:reverse():gsub("(%d%d%d)", "%1,"):reverse()
	return (out:gsub("^,", ""))
end

local function railButton(y: number, text: string, color: Color3, onClick: () -> ()): TextButton
	return UI.button({
		Text = text,
		Color = color,
		Size = UDim2.fromOffset(96, 62),
		Position = UDim2.new(0, 16, 0.5, y),
		AnchorPoint = Vector2.new(0, 0.5),
		Parent = root,
	}, onClick)
end

local function refresh()
	local p = State.profile
	if not p then
		return
	end
	-- count-up animation for credits
	local target = p.credits
	local from = shown
	shown = target
	task.spawn(function()
		local steps = 15
		for i = 1, steps do
			creditsLabel.Text = "$ " .. fmt(from + (target - from) * i / steps)
			task.wait(0.02)
		end
	end)
	if target > from and from > 0 then
		UI.pop(creditsLabel, 0.3)
		Audio.play("Coins")
	end
	streakLabel.Text = ("STREAK %d  |  W %d  L %d"):format(p.streak, p.wins, p.losses)
	spinBadge.Text = tostring(p.spins)
	spinBadge.Visible = p.spins > 0
	root.Visible = not State.inMatch
end

function HUD.init()
	root = UI.frame({ Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Name = "HUD" })

	local pill = UI.frame({
		Size = UDim2.fromOffset(240, 58),
		Position = UDim2.new(0, 16, 1, -16),
		AnchorPoint = Vector2.new(0, 1),
		BackgroundColor3 = S.Green,
		Parent = root,
	})
	UI.corner(pill, 16)
	UI.stroke(pill, 4)
	UI.gradient(pill, S.Green:Lerp(Color3.new(1, 1, 1), 0.3), S.Green:Lerp(Color3.new(0, 0, 0), 0.2))
	creditsLabel = UI.text({ Text = "$ 0", Size = UDim2.new(1, -20, 0.8, 0), Position = UDim2.fromScale(0.04, 0.1), TextXAlignment = Enum.TextXAlignment.Left, Parent = pill })
	UI.button({ Text = "+", Color = S.Yellow, Size = UDim2.fromOffset(44, 44), Position = UDim2.new(1, 8, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5), Parent = pill }, function()
		Panels.open("Shop")
	end)

	railButton(-80, "SHOP", S.Pink, function()
		Panels.open("Shop")
	end)
	local wheel = railButton(0, "WHEEL", S.Cyan, function()
		Panels.open("Wheel")
	end)
	railButton(80, "LOCKER", S.Yellow, function()
		Panels.open("Locker")
	end)
	spinBadge = UI.text({ Text = "1", Size = UDim2.fromOffset(30, 30), Position = UDim2.new(1, -10, 0, -10), BackgroundTransparency = 0, BackgroundColor3 = S.Red, Parent = wheel })
	UI.corner(spinBadge, 15)

	streakLabel = UI.text({ Text = "", Size = UDim2.fromOffset(340, 32), Position = UDim2.new(1, -16, 0, 16), AnchorPoint = Vector2.new(1, 0), TextXAlignment = Enum.TextXAlignment.Right, Parent = root })

	kingFrame = UI.frame({ Size = UDim2.fromOffset(300, 64), Position = UDim2.new(0.5, 0, 0, 10), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = S.Panel, Visible = false, Parent = root })
	UI.corner(kingFrame, 14)
	UI.stroke(kingFrame, 4)
	UI.text({ Text = "👑 SERVER KING", Size = UDim2.new(1, 0, 0.36, 0), Position = UDim2.fromScale(0, 0.05), TextColor3 = S.Yellow, Parent = kingFrame })
	kingName = UI.text({ Text = "", Size = UDim2.new(1, -16, 0.5, 0), Position = UDim2.new(0, 8, 0.44, 0), Parent = kingFrame })

	UI.text({ Text = "SIT AT A TABLE TO PLAY", Size = UDim2.fromOffset(420, 34), Position = UDim2.new(0.5, 0, 1, -24), AnchorPoint = Vector2.new(0.5, 1), TextColor3 = S.Yellow, Parent = root })
end

function HUD.start()
	State.Changed:Connect(function(what: string)
		if what == "King" then
			local k = State.king
			kingFrame.Visible = k ~= nil
			if k then
				local text = ("%s - %d WIN STREAK"):format(string.upper(k.name), k.streak)
				if kingName.Text ~= text then
					kingName.Text = text
					UI.pop(kingFrame)
				end
			end
		else
			refresh()
		end
	end)
	Net.on("Toast", function(text: string)
		UI.toast(text)
	end)
	refresh()
end

return HUD
