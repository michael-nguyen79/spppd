-- The selectable cars, in menu order. Settings save a position in this list,
-- so new cars go on the end. Each file is plain data; the schema checks it and
-- turns it into the spec the game drives (see CARS.md).
local schema = require("src.entities.vehicles.schema")

local FILES = {
  "hot_hatch",
  "4wd_monster",
  "rocket",
  "samurai",
  "big_bull",
  "muscle_monster",
  "cyber",
  "tofu_runner",
  "wedge",
  "quad_turbo",
  "baja_beast",
  "open_wheeler",
  "formula_kid",
  "smiley",
  "apex",
}

local garage = {}
local DATA = {}
for i, name in ipairs(FILES) do
  DATA[i] = require("src.entities.vehicles." .. name)
  garage[i] = schema.define(DATA[i])
end

-- Take A drives as master did: without the fields take B added, and on the
-- grip they average to. Rebuilds every spec in place, so whoever holds one
-- keeps it. Temporary, while the takes are judged.
local TAKE_B_ONLY = {
  chassis = { "layout", "inertiaScale" }, tyres = { "frontGrip", "rearGrip", "frontPeakSlip", "rearPeakSlip" },
  engine = { "curve", "spool" }, drivetrain = { "diff", "lsdLock" }, aero = { "front" }, handling = { "driftAngle" },
}
local TAKE_A_GRIP = {
  ["hot_hatch"] = 1.24,
  ["4wd_monster"] = 1.29,
  ["rocket"] = 1.23,
  ["samurai"] = 1.18,
  ["big_bull"] = 1.21,
  ["muscle_monster"] = 1.18,
  ["cyber"] = 1.2,
  ["tofu_runner"] = 1.3,
  ["wedge"] = 1.18,
  ["quad_turbo"] = 1.18,
  ["baja_beast"] = 1.18,
  ["open_wheeler"] = 1.2,
  ["formula_kid"] = 1.295,
  ["smiley"] = 1.32,
  ["apex"] = 1.24,
}
function garage.retake(take)
  for i, data in ipairs(DATA) do
    local use = data
    if take == "a" then
      use = {}
      for k, v in pairs(data) do
        if type(v) == "table" then
          use[k] = {}
          for f, x in pairs(v) do use[k][f] = x end
        else
          use[k] = v
        end
      end
      use.tyres = use.tyres or {}
      use.tyres.grip = TAKE_A_GRIP[data.id]
      local motor = use.engine and use.engine.curve == "motor"
      for section, fields in pairs(TAKE_B_ONLY) do
        for _, f in ipairs(fields) do
          if use[section] then use[section][f] = nil end
        end
      end
      if motor then use.engine.curve = "motor" end
    end
    local fresh = schema.define(use)
    local spec = garage[i]
    for k in pairs(spec) do spec[k] = nil end
    for k, v in pairs(fresh) do spec[k] = v end
  end
end

if os.getenv("SPPPD_TAKE") == "a" then garage.retake("a") end

function garage.byId(id)
  for _, spec in ipairs(garage) do
    if spec.id == id then return spec end
  end
  return garage[1]
end

return garage
