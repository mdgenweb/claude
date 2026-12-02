--!strict
-- SFX one-shots + lobby music rotation that ducks during matches.
local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local State = require(script.Parent.State)

local Audio = {}
local cache: { [string]: Sound } = {}
local music: Sound

function Audio.play(name: string, pitch: number?)
	local def = (Config.Sounds :: any)[name]
	if not def then
		return
	end
	local base = cache[name]
	if not base then
		base = Instance.new("Sound")
		base.SoundId = "rbxassetid://" .. def.id
		base.Volume = def.volume
		base.Parent = SoundService
		cache[name] = base
	end
	local s = base:Clone()
	s.PlaybackSpeed = pitch or 1
	s.Parent = SoundService
	s:Play()
	task.delay(8, function()
		s:Destroy()
	end)
end

function Audio.init()
	music = Instance.new("Sound")
	music.Name = "Music"
	music.Volume = 0.25
	music.Parent = SoundService
end

function Audio.start()
	local i = math.random(1, #Config.Music)
	local function nextTrack()
		if State.inMatch then
			music.SoundId = "rbxassetid://" .. Config.MatchMusic
		else
			i = i % #Config.Music + 1
			music.SoundId = "rbxassetid://" .. Config.Music[i]
		end
		music.TimePosition = 0
		music:Play()
	end
	music.Ended:Connect(nextTrack)
	local wasInMatch = false
	State.Changed:Connect(function()
		if State.inMatch ~= wasInMatch then
			wasInMatch = State.inMatch
			music.Volume = if State.inMatch then 0.15 else 0.25
			nextTrack()
		end
	end)
	nextTrack()
end

return Audio
