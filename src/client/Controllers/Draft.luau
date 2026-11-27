--!strict
-- The match screen: intro card -> draft board with draw reveal + timer -> showdown -> result.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Config)
local Roster = require(ReplicatedStorage.Shared.Roster)
local MatchLogic = require(ReplicatedStorage.Shared.MatchLogic)
local UI = require(script.Parent.UI)
local State = require(script.Parent.State)
local Net = require(script.Parent.Net)
local Panels = require(script.Parent.Panels)

local S = UI.S
local Draft = {}

type Row = { frame: Frame, name: TextLabel, value: TextLabel, button: TextButton? }
type Ctx = {
	root: Frame,
	you: number,
	mode: string,
	sides: { any },
	totalPicks: number,
	boards: { MatchLogic.Board },
	rows: { { [string]: Row } },
	header: TextLabel,
	sub: TextLabel,
	timerBar: Frame,
	timerText: TextLabel,
	card: Frame,
	prompt: TextLabel,
	odds: TextLabel,
	oddsFill: Frame,
	deadline: number,
	myTurn: boolean,
	current: string?,
	tally: { number },
	conn: RBXScriptConnection?,
}

local ctx: Ctx? = nil

local function initials(name: string): string
	local out = ""
	for w in name:gmatch("%S+") do
		out ..= w:sub(1, 1)
		if #out >= 2 then
			break
		end
	end
	return string.upper(out)
end

local function rarityColor(id: string): Color3
	local r = Roster.ById[id]
	return if r then r.color else Color3.new(1, 1, 1)
end

-- ===== Intro =====
local function intro(c: Ctx)
	local layer = UI.frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(10, 8, 20), ZIndex = 30, Parent = c.root })
	local function nameCard(side: number, fromLeft: boolean)
		local info = c.sides[side]
		local f = UI.frame({
			Size = UDim2.fromOffset(520, 150),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = UDim2.fromScale(if fromLeft then -0.4 else 1.4, if fromLeft then 0.32 else 0.7),
			BackgroundColor3 = if side == c.you then S.You else S.Opp,
			Rotation = if fromLeft then -3 else 3,
			ZIndex = 31,
			Parent = layer,
		})
		UI.corner(f, 20)
		UI.stroke(f, 6)
		UI.gradient(f, f.BackgroundColor3:Lerp(Color3.new(1, 1, 1), 0.2), f.BackgroundColor3:Lerp(Color3.new(0, 0, 0), 0.35))
		UI.text({ Text = if side == c.you then "YOU" else "OPPONENT", Size = UDim2.new(1, -30, 0, 26), Position = UDim2.fromOffset(15, 10), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = S.Yellow, ZIndex = 32, Parent = f })
		UI.text({ Text = string.upper(info.name), Size = UDim2.new(1, -30, 0, 66), Position = UDim2.fromOffset(15, 38), TextXAlignment = Enum.TextXAlignment.Left, Stroke = 5, ZIndex = 32, Parent = f })
		UI.text({ Text = string.upper(info.title) .. (if info.bot then "  (CPU)" else ""), Size = UDim2.new(1, -30, 0, 30), Position = UDim2.fromOffset(15, 108), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = S.Red, ZIndex = 32, Parent = f })
		UI.tween(f, 0.5, { Position = UDim2.fromScale(0.5, if fromLeft then 0.32 else 0.7) }, Enum.EasingStyle.Back)
		return f
	end
	nameCard(c.you, true)
	task.wait(0.7)
	local vs = UI.text({ Text = "VS", Size = UDim2.fromOffset(200, 120), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.51), TextColor3 = S.Yellow, Stroke = 7, Rotation = -8, ZIndex = 33, Parent = layer })
	UI.pop(vs, 0.35)
	UI.shake(layer, 10, 0.25)
	task.wait(0.4)
	nameCard(if c.you == 1 then 2 else 1, false)
	task.wait(0.5)
	UI.text({ Text = Config.Modes[c.mode].label .. "  -  " .. Config.Modes[c.mode].desc, Size = UDim2.fromOffset(800, 36), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0.88), TextColor3 = S.Cyan, ZIndex = 33, Parent = layer })
	task.wait(math.max(0.5, Config.Match.IntroSeconds - 2))
	UI.tween(layer, 0.35, { BackgroundTransparency = 1, Position = UDim2.fromScale(0, -1) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
	task.delay(0.4, function()
		layer:Destroy()
	end)
end

-- ===== Boards =====
local function buildBoard(c: Ctx, side: number)
	local isMe = side == c.you
	local color = if isMe then S.You else S.Opp
	local holder = UI.frame({
		Size = UDim2.new(0.25, 0, 0.74, 0),
		Position = if isMe then UDim2.fromScale(0.025, 0.17) else UDim2.fromScale(0.725, 0.17),
		BackgroundTransparency = 1,
		Parent = c.root,
	})
	UI.text({
		Text = if isMe then "YOU" else string.upper(c.sides[side].name),
		Size = UDim2.new(1, 0, 0, 34),
		Position = UDim2.fromOffset(0, -40),
		TextColor3 = color,
		TextXAlignment = if isMe then Enum.TextXAlignment.Left else Enum.TextXAlignment.Right,
		Parent = holder,
	})
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0.012, 0)
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.Parent = holder
	local rows: { [string]: Row } = {}
	for i, cat in Config.Categories do
		local f = UI.frame({ Size = UDim2.new(1, 0, 0.113, 0), BackgroundColor3 = Color3.fromRGB(45, 40, 75), LayoutOrder = i, Parent = holder })
		UI.corner(f, 12)
		UI.stroke(f, 3)
		local bar = UI.frame({ Size = UDim2.new(0, 8, 1, 0), BackgroundColor3 = color, Parent = f })
		UI.corner(bar, 4)
		UI.text({ Text = if isMe then cat.label else cat.short, Size = UDim2.new(0.42, 0, 0.5, 0), Position = UDim2.new(0, 16, 0.25, 0), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = if cat.inverse then S.Yellow else Color3.new(1, 1, 1), Parent = f })
		local name = UI.text({ Text = "OPEN", Size = UDim2.new(0.42, 0, 0.42, 0), Position = UDim2.new(0.44, 0, 0.12, 0), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = Color3.fromRGB(150, 150, 170), Stroke = 2, Parent = f })
		local value = UI.text({ Text = "", Size = UDim2.new(0.12, 0, 0.6, 0), Position = UDim2.new(0.87, 0, 0.2, 0), TextColor3 = S.Yellow, Parent = f })
		local row: Row = { frame = f, name = name, value = value, button = nil }
		if isMe then
			local b = Instance.new("TextButton")
			b.BackgroundTransparency = 1
			b.Text = ""
			b.Size = UDim2.fromScale(1, 1)
			b.ZIndex = 5
			b.Parent = f
			b.Activated:Connect(function()
				local cc = ctx
				if cc and cc.myTurn and cc.current and cc.boards[cc.you][cat.key] == nil then
					cc.myTurn = false
					Net.fire("Pick", cat.key)
					UI.pop(f, 0.25)
				end
			end)
			-- hover preview: show the drawn rapper's value for this slot
			b.MouseEnter:Connect(function()
				local cc = ctx
				if cc and cc.myTurn and cc.current and cc.boards[cc.you][cat.key] == nil then
					value.Text = tostring(MatchLogic.value(cc.current, cat.key))
				end
			end)
			b.MouseLeave:Connect(function()
				local cc = ctx
				if cc and cc.boards[cc.you][cat.key] == nil then
					value.Text = ""
				end
			end)
			row.button = b
		end
		rows[cat.key] = row
	end
	c.rows[side] = rows
end

local function setGlow(c: Ctx, on: boolean)
	for key, row in c.rows[c.you] do
		local open = c.boards[c.you][key] == nil
		local st = row.frame:FindFirstChildOfClass("UIStroke")
		if st then
			st.Color = if on and open then S.Yellow else S.Outline
			st.Thickness = if on and open then 4 else 3
		end
	end
end

local function updateOdds(c: Ctx)
	local opp = if c.you == 1 then 2 else 1
	local p = MatchLogic.winChance(c.boards[c.you], c.boards[opp], c.mode)
	c.odds.Text = ("P(WIN) %d%%"):format(math.floor(p * 100 + 0.5))
	UI.tween(c.oddsFill, 0.4, { Size = UDim2.fromScale(p, 1), BackgroundColor3 = S.Red:Lerp(S.Green, p) })
end

-- ===== Draw card =====
local function showCard(c: Ctx, id: string, side: number)
	for _, ch in c.card:GetChildren() do
		if not ch:IsA("UIScale") then
			ch:Destroy()
		end
	end
	local r = Roster.ById[id]
	if not r then
		return
	end
	local col = r.color
	-- rotating rays behind the portrait
	local rays = UI.frame({ Size = UDim2.fromOffset(300, 300), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.3), BackgroundTransparency = 1, Parent = c.card })
	for i = 1, 8 do
		local ray = UI.frame({ Size = UDim2.fromOffset(26, 300), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Rotation = i * 22.5, BackgroundColor3 = col, BackgroundTransparency = 0.65, Parent = rays })
		local _ = ray
	end
	task.spawn(function()
		while rays.Parent do
			rays.Rotation += 0.6
			task.wait()
		end
	end)
	local portrait = UI.frame({ Size = UDim2.fromOffset(190, 190), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.3), BackgroundColor3 = col, Parent = c.card })
	UI.corner(portrait, 95)
	UI.stroke(portrait, 6)
	UI.gradient(portrait, col:Lerp(Color3.new(1, 1, 1), 0.35), col:Lerp(Color3.new(0, 0, 0), 0.3))
	UI.text({ Text = "🎤", Size = UDim2.fromScale(0.35, 0.35), Position = UDim2.fromScale(0.6, 0.02), Stroke = 0, Parent = portrait })
	UI.text({ Text = initials(r.name), Size = UDim2.fromScale(0.7, 0.55), Position = UDim2.fromScale(0.15, 0.24), Stroke = 6, Parent = portrait })
	UI.text({ Text = string.upper(r.rarity), Size = UDim2.fromOffset(200, 26), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.3, 92), TextColor3 = col, Parent = c.card })
	UI.text({ Text = r.tagline, Size = UDim2.new(1, 0, 0, 30), Position = UDim2.fromScale(0, 0.56), TextColor3 = S.Yellow, Parent = c.card })
	local nm = UI.text({ Text = string.upper(r.name), Size = UDim2.new(1, 0, 0, 64), Position = UDim2.fromScale(0, 0.62), Stroke = 5, Parent = c.card })
	UI.text({ Text = r.crew, Size = UDim2.new(1, 0, 0, 22), Position = UDim2.fromScale(0, 0.75), TextColor3 = Color3.fromRGB(190, 190, 210), Stroke = 2, Parent = c.card })
	-- stat strip (helps placement; the reference game hides this)
	local strip = UI.frame({ Size = UDim2.new(0.9, 0, 0, 56), Position = UDim2.fromScale(0.05, 0.82), BackgroundTransparency = 1, Parent = c.card })
	local lay = Instance.new("UIListLayout")
	lay.FillDirection = Enum.FillDirection.Horizontal
	lay.HorizontalAlignment = Enum.HorizontalAlignment.Center
	lay.Padding = UDim.new(0, 6)
	lay.Parent = strip
	for _, cat in Config.Categories do
		local v = r.stats[cat.key] or 0
		local cell = UI.frame({ Size = UDim2.new(0.115, 0, 1, 0), BackgroundColor3 = S.Panel, Parent = strip })
		UI.corner(cell, 8)
		UI.stroke(cell, 2)
		UI.text({ Text = cat.short, Size = UDim2.fromScale(1, 0.42), TextColor3 = if cat.inverse then S.Yellow else Color3.fromRGB(200, 200, 220), Stroke = 2, Parent = cell })
		UI.text({ Text = tostring(v), Size = UDim2.fromScale(1, 0.55), Position = UDim2.fromScale(0, 0.43), TextColor3 = Color3.fromRGB(255, 80, 80):Lerp(S.Green, v / 100), Parent = cell })
	end
	UI.pop(c.card, 0.45)
	UI.burst(c.root, UDim2.fromScale(0.5, 0.35), col, if r.rarity == "Mythic" or r.rarity == "Legendary" then 30 else 14)
	if r.rarity == "Mythic" then
		UI.shake(c.root, 12, 0.45)
		UI.toast("MYTHIC PULL!", S.Red)
	elseif r.rarity == "Legendary" then
		UI.shake(c.root, 6, 0.3)
	end
	local _ = nm
	c.prompt.Text = if side == c.you then ("WHERE DOES %s RAP?"):format(string.upper(r.name)) else ("%s IS DECIDING..."):format(string.upper(c.sides[side].name))
end

-- ===== Win effects =====
local function playEffect(c: Ctx, effect: string, at: UDim2)
	if effect == "Gold Rain" then
		for _ = 1, 26 do
			local coin = UI.text({ Text = "$", Size = UDim2.fromOffset(30, 30), Position = UDim2.new(math.random(), 0, -0.05, 0), TextColor3 = S.Yellow, ZIndex = 40, Parent = c.root })
			UI.tween(coin, 1 + math.random(), { Position = UDim2.new(coin.Position.X.Scale, 0, 1.1, 0), Rotation = math.random(-200, 200) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
			task.delay(2.2, function()
				coin:Destroy()
			end)
		end
	elseif effect == "Lightning" then
		local flash = UI.frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 0.2, ZIndex = 45, Parent = c.root })
		UI.tween(flash, 0.35, { BackgroundTransparency = 1 })
		UI.shake(c.root, 14, 0.35)
		task.delay(0.4, function()
			flash:Destroy()
		end)
	elseif effect == "Mic Drop" then
		local mic = UI.text({ Text = "🎤", Size = UDim2.fromOffset(110, 110), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(at.X.Scale, at.X.Offset, -0.1, 0), Stroke = 0, ZIndex = 45, Parent = c.root })
		UI.tween(mic, 0.45, { Position = at, Rotation = 25 }, Enum.EasingStyle.Bounce)
		task.delay(0.45, function()
			UI.shake(c.root, 16, 0.3)
		end)
		task.delay(1.4, function()
			mic:Destroy()
		end)
	end
	UI.burst(c.root, at, S.Green, 16)
end

-- ===== Lifecycle =====
local function teardown()
	local c = ctx
	if not c then
		return
	end
	if c.conn then
		c.conn:Disconnect()
	end
	c.root:Destroy()
	ctx = nil
	State.setInMatch(false)
end

local function onStart(data: any)
	teardown()
	Panels.close()
	State.setInMatch(true)
	local root = UI.frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(22, 16, 42), Name = "Draft", ZIndex = 1 })
	UI.gradient(root, Color3.fromRGB(40, 25, 80), Color3.fromRGB(12, 10, 24))
	-- drifting background squares (ambient)
	for _ = 1, 18 do
		local sq = UI.frame({ Size = UDim2.fromOffset(10, 10), Position = UDim2.fromScale(math.random(), math.random()), Rotation = 45, BackgroundColor3 = Color3.fromRGB(150, 150, 220), BackgroundTransparency = 0.6, Parent = root })
		task.spawn(function()
			while sq.Parent do
				UI.tween(sq, 6, { Position = UDim2.fromScale(math.random(), math.random()), Rotation = sq.Rotation + 90 }, Enum.EasingStyle.Sine)
				task.wait(6)
			end
		end)
	end

	local top = UI.frame({ Size = UDim2.fromOffset(420, 104), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 12), Parent = root })
	UI.corner(top, 18)
	UI.stroke(top, 4)
	UI.text({ Text = "THE DRAFT", Size = UDim2.new(1, 0, 0, 20), Position = UDim2.fromOffset(0, 6), TextColor3 = S.Yellow, Stroke = 2, Parent = top })
	local header = UI.text({ Text = "GET READY", Size = UDim2.new(1, -20, 0, 38), Position = UDim2.fromOffset(10, 26), Parent = top })
	local sub = UI.text({ Text = "", Size = UDim2.new(1, 0, 0, 16), Position = UDim2.fromOffset(0, 64), TextColor3 = Color3.fromRGB(200, 200, 220), Stroke = 2, Parent = top })
	local barBg = UI.frame({ Size = UDim2.new(0.8, 0, 0, 12), Position = UDim2.new(0.06, 0, 0, 84), BackgroundColor3 = Color3.fromRGB(20, 20, 30), Parent = top })
	UI.corner(barBg, 6)
	UI.stroke(barBg, 2)
	local timerBar = UI.frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = S.Green, Parent = barBg })
	UI.corner(timerBar, 6)
	local timerText = UI.text({ Text = "", Size = UDim2.fromOffset(40, 24), Position = UDim2.new(0.88, 0, 0, 78), Parent = top })

	local card = UI.frame({ Size = UDim2.fromOffset(460, 470), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 128), BackgroundTransparency = 1, Parent = root })
	local prompt = UI.text({ Text = "", Size = UDim2.fromOffset(640, 36), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -64), TextColor3 = S.Cyan, Parent = root })
	local oddsBg = UI.frame({ Size = UDim2.fromOffset(360, 30), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -18), BackgroundColor3 = Color3.fromRGB(20, 20, 30), Parent = root })
	UI.corner(oddsBg, 10)
	UI.stroke(oddsBg, 3)
	local oddsFill = UI.frame({ Size = UDim2.fromScale(0.5, 1), BackgroundColor3 = S.Yellow, Parent = oddsBg })
	UI.corner(oddsFill, 10)
	local odds = UI.text({ Text = "P(WIN) 50%", Size = UDim2.fromScale(1, 0.85), Position = UDim2.fromScale(0, 0.08), ZIndex = 3, Parent = oddsBg })
	UI.button({ Text = "FORFEIT", Color = S.Red, Size = UDim2.fromOffset(120, 40), Position = UDim2.new(0, 16, 1, -16), AnchorPoint = Vector2.new(0, 1), Parent = root }, function()
		Net.fire("Forfeit")
	end)

	local c: Ctx = {
		root = root,
		you = data.you,
		mode = data.mode,
		sides = data.sides,
		totalPicks = data.totalPicks,
		boards = { {}, {} },
		rows = {},
		header = header,
		sub = sub,
		timerBar = timerBar,
		timerText = timerText,
		card = card,
		prompt = prompt,
		odds = odds,
		oddsFill = oddsFill,
		deadline = 0,
		myTurn = false,
		current = nil,
		tally = { 0, 0 },
		conn = nil,
	}
	ctx = c
	buildBoard(c, 1)
	buildBoard(c, 2)
	c.conn = RunService.RenderStepped:Connect(function()
		if c.deadline > 0 then
			local left = math.max(0, c.deadline - workspace:GetServerTimeNow())
			local frac = left / Config.Match.PickSeconds
			c.timerBar.Size = UDim2.fromScale(frac, 1)
			c.timerBar.BackgroundColor3 = S.Red:Lerp(S.Green, frac)
			c.timerText.Text = tostring(math.ceil(left))
		end
	end)
	intro(c)
end

local function onDraw(d: any)
	local c = ctx
	if not c then
		return
	end
	c.current = d.rapper
	c.deadline = d.deadline
	c.myTurn = d.side == c.you
	c.header.Text = if c.myTurn then "YOUR DRAW" else string.upper(c.sides[d.side].name) .. " DRAWS"
	c.header.TextColor3 = if c.myTurn then S.You else S.Opp
	c.sub.Text = ("PICK %02d / %02d"):format(d.pick, c.totalPicks)
	showCard(c, d.rapper, d.side)
	setGlow(c, c.myTurn)
end

local function onPlaced(d: any)
	local c = ctx
	if not c then
		return
	end
	c.boards[d.side][d.cat] = d.rapper
	c.current = nil
	c.myTurn = false
	c.deadline = 0
	setGlow(c, false)
	local row = c.rows[d.side][d.cat]
	local r = Roster.ById[d.rapper]
	if row and r then
		row.name.Text = string.upper(r.name)
		row.name.TextColor3 = r.color
		row.value.Text = tostring(MatchLogic.value(d.rapper, d.cat))
		row.frame.BackgroundColor3 = r.color:Lerp(Color3.fromRGB(45, 40, 75), 0.7)
		UI.pop(row.frame, 0.3)
		local abs = row.frame.AbsolutePosition + row.frame.AbsoluteSize / 2
		UI.burst(c.root, UDim2.fromOffset(abs.X, abs.Y), r.color, 10)
	end
	-- card flies toward the board
	UI.tween(c.card, 0.25, { Position = UDim2.new(if d.side == c.you then 0.2 else 0.8, 0, 0, 160) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
	task.delay(0.3, function()
		if ctx == c then
			c.card.Position = UDim2.new(0.5, 0, 0, 128)
			for _, ch in c.card:GetChildren() do
				if not ch:IsA("UIScale") then
					ch:Destroy()
				end
			end
		end
	end)
	updateOdds(c)
end

local function onShowdown()
	local c = ctx
	if not c then
		return
	end
	c.header.Text = "SHOWDOWN!"
	c.header.TextColor3 = S.Yellow
	c.sub.Text = ""
	c.prompt.Text = Config.Modes[c.mode].desc
	c.deadline = 0
	c.timerBar.Size = UDim2.fromScale(0, 1)
	c.timerText.Text = ""
	local big = UI.text({ Text = "SHOWDOWN", Size = UDim2.fromOffset(560, 110), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.42), TextColor3 = S.Yellow, Stroke = 7, Rotation = -4, ZIndex = 30, Parent = c.root })
	UI.pop(big, 0.4)
	UI.shake(c.root, 10, 0.3)
	task.delay(1.1, function()
		big:Destroy()
	end)
end

local function onReveal(d: any)
	local c = ctx
	if not c then
		return
	end
	local opp = if c.you == 1 then 2 else 1
	local mine, theirs = c.rows[c.you][d.cat], c.rows[opp][d.cat]
	local winnerSide = d.w
	if winnerSide > 0 then
		c.tally[winnerSide] += 1
	end
	for side, row in { [c.you] = mine, [opp] = theirs } do
		if row then
			local won = winnerSide == side
			local lost = winnerSide ~= 0 and not won
			UI.tween(row.frame, 0.25, { BackgroundColor3 = if won then S.Green elseif lost then Color3.fromRGB(70, 30, 40) else Color3.fromRGB(90, 90, 110) })
			if won then
				UI.pop(row.frame, 0.3)
			end
		end
	end
	local myTally, oppTally = c.tally[c.you], c.tally[opp]
	c.header.Text = ("%d  -  %d"):format(myTally, oppTally)
	local catLabel = d.cat
	for _, cat in Config.Categories do
		if cat.key == d.cat then
			catLabel = cat.label
		end
	end
	local verdict = if winnerSide == c.you then "YOU MOG " elseif winnerSide == 0 then "TIE IN " else "THEY TAKE "
	c.prompt.Text = verdict .. catLabel
	if winnerSide > 0 then
		local row = if winnerSide == c.you then mine else theirs
		if row then
			local abs = row.frame.AbsolutePosition + row.frame.AbsoluteSize / 2
			playEffect(c, c.sides[winnerSide].effect or "Default", UDim2.fromOffset(abs.X, abs.Y))
		end
	end
end

local function onEnd(d: any)
	local c = ctx
	if not c then
		return
	end
	c.deadline = 0
	local won = d.winner == c.you
	local draw = d.winner == 0
	local layer = UI.frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.35, ZIndex = 35, Parent = c.root })
	local title = UI.text({
		Text = if draw then "DRAW" elseif won then "VICTORY!" else "DEFEAT",
		Size = UDim2.fromOffset(700, 150),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.38),
		TextColor3 = if draw then Color3.new(1, 1, 1) elseif won then S.Yellow else S.Red,
		Stroke = 8,
		Rotation = if won then -4 else 3,
		ZIndex = 36,
		Parent = layer,
	})
	UI.pop(title, 0.5)
	if d.forfeit then
		UI.text({ Text = if won then "OPPONENT FORFEITED" else "FORFEIT", Size = UDim2.fromOffset(500, 36), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.52), ZIndex = 36, Parent = layer })
	end
	if (d.credits or 0) > 0 then
		local cr = UI.text({ Text = "+ $" .. tostring(d.credits) .. " CREDITS", Size = UDim2.fromOffset(500, 50), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.6), TextColor3 = S.Green, ZIndex = 36, Parent = layer })
		UI.pop(cr, 0.6)
	end
	if won then
		UI.burst(layer, UDim2.fromScale(0.5, 0.38), S.Yellow, 40)
		UI.shake(c.root, 12, 0.4)
	else
		local p = State.profile
		local _ = p
		-- Streak Saver is offered only at the moment it matters (and only if there was a streak).
		task.delay(0.8, function()
			local prof = State.profile
			if layer.Parent and prof and prof.lostStreak and prof.lostStreak > 0 then
				UI.button({ Text = ("SAVE %d STREAK - R$45"):format(prof.lostStreak), Color = S.Pink, Size = UDim2.fromOffset(340, 56), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.72), ZIndex = 37, Parent = layer }, function()
					Net.fire("Buy", "StreakSaver")
				end)
			end
		end)
	end
	task.delay(Config.Match.ResultSeconds, function()
		if ctx == c then
			teardown()
		end
	end)
end

function Draft.init()
	Net.on("MatchStart", onStart)
	Net.on("Draw", onDraw)
	Net.on("Placed", onPlaced)
	Net.on("Showdown", onShowdown)
	Net.on("Reveal", onReveal)
	Net.on("MatchEnd", onEnd)
end

return Draft
