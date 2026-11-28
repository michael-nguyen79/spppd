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
for i, name in ipairs(FILES) do
  garage[i] = schema.define(require("src.entities.vehicles." .. name))
end

function garage.byId(id)
  for _, spec in ipairs(garage) do
    if spec.id == id then return spec end
  end
  return garage[1]
end

return garage
