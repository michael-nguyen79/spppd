-- Opus songs for the radio. LÖVE can't decode Opus, so this calls the system's
-- libopusfile through the FFI and feeds what it decodes into a queueable
-- source. Where there's no FFI (the browser) or no libopusfile (most phones,
-- Windows and macOS unless it's been installed), opus.available is false and
-- the radio leaves .opus files alone.
local opus = { available = false }

local RATE = 48000      -- opusfile always decodes at 48 kHz
local FRAMES = 4096     -- per buffer, about 85 ms
local BUFFERS = 8       -- queued ahead, about 0.7 s, to ride out a slow frame

local ffi, lib

local function load()
  local ok
  ok, ffi = pcall(require, "ffi")
  if not ok then return end
  ok = pcall(ffi.cdef, [[
    typedef struct OggOpusFile OggOpusFile;
    OggOpusFile *op_open_file(const char *path, int *error);
    int op_read_stereo(OggOpusFile *of, int16_t *pcm, int buf_size);
    void op_free(OggOpusFile *of);
  ]])
  if not ok then return end
  for _, name in ipairs({ "libopusfile.so.0", "opusfile", "libopusfile.0.dylib", "libopusfile-0" }) do
    local loaded, found = pcall(ffi.load, name)
    if loaded then
      lib = found
      opus.available = true
      return
    end
  end
end

load()

-- The few Source calls the radio makes, on a queueable source that has to be
-- pumped: update() decodes into whatever buffers have been played out.
local Song = {}
Song.__index = Song

function Song:update()
  if self.finished or self.state ~= "playing" then return end
  while not self.ended and self.source:getFreeBufferCount() > 0 do
    local pcm = ffi.cast("int16_t *", self.data:getFFIPointer())
    local filled = 0
    while filled < FRAMES do
      local got = lib.op_read_stereo(self.file, pcm + filled * 2, (FRAMES - filled) * 2)
      if got > 0 then
        filled = filled + got
      elseif got == -3 then
        -- OP_HOLE: a gap in the file, which opusfile steps over.
      else
        self.ended = true
        break
      end
    end
    if filled > 0 then self.source:queue(self.data, 0, filled * 4) end
  end
  if not self.source:isPlaying() then
    if self.ended and self.source:getFreeBufferCount() >= BUFFERS then
      self.finished = true
    else
      -- Queued audio that ran dry stops the source, so start it again.
      self.source:play()
    end
  end
end

function Song:play()
  if self.finished then return end
  self.state = "playing"
  self:update()
  self.source:play()
end

function Song:pause()
  if self.state == "playing" then self.state = "paused" end
  self.source:pause()
end

function Song:stop()
  self.state = "stopped"
  self.source:stop()
end

-- Playing until the last of the song is heard, gaps in the queue included.
function Song:isPlaying()
  return self.state == "playing" and not self.finished
end

function Song:setVolume(volume)
  self.source:setVolume(volume)
end

function Song:release()
  self:stop()
  if self.file ~= nil then lib.op_free(ffi.gc(self.file, nil)) end
  self.file = nil
  self.source:release()
  self.data:release()
end

-- path is in the save directory, as love.filesystem names it.
function opus.newSong(path)
  assert(opus.available, "no libopusfile")
  local dir = love.filesystem.getRealDirectory(path)
  assert(dir, "no such file")
  local err = ffi.new("int[1]")
  local file = lib.op_open_file(dir .. "/" .. path, err)
  assert(file ~= nil, "not an Opus file (" .. err[0] .. ")")
  return setmetatable({
    file = ffi.gc(file, lib.op_free),
    data = love.sound.newSoundData(FRAMES, RATE, 16, 2),
    source = love.audio.newQueueableSource(RATE, 16, 2, BUFFERS),
    state = "stopped",
    ended = false,
    finished = false,
  }, Song)
end

return opus
