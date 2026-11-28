local base = require("src.entities.vehicles.base")

-- A low front-mid-engined coupe with a twin-rotor engine and two turbos that come
-- in one after the other. The rotors and the turbos' order set the sound only.
return base.define({
  id = "apex",
  name = "APEX",
  blurb = "Two rotors, two turbos, one after the other. Revs like a siren.",
  bodyStyle = "rotary",
  color = { 0.94, 0.94, 0.92 },
  mass = 1280,
  weightFront = 0.5,
  cgHeight = 0.46,
  wheelbase = 2.43,
  track = 1.46,
  length = 4.29,
  width = 1.76,
  rollBalance = 0.52,
  grip = 1.24,
  driftHold = 3.1,
  looseDrag = 0.9,
  cylinders = 2,        -- rotors
  rotary = true,
  turbos = 2,
  sequential = true,
  peakTorque = 400,
  redline = 8500,
  gears = { 3.48, 2.02, 1.39, 1.0, 0.75 },
  finalDrive = 4.1,
  dragArea = 0.66,
  liftArea = 0.26,
  brakeG = 1.4,
  steerSpeed = math.rad(450),
  boostPower = 140000,
})
