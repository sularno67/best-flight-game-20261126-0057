// Ember Isles tuning constants: every number that shapes how the plane
// feels lives here, so the flight model can be tuned without touching it.
export const CONFIG = {
  maxSpeed: 62, // m/s at full throttle, level flight
  cruiseSpeed: 38,
  stallSpeed: 17, // below this the wing gives up and the nose drops
  takeoffSpeed: 22, // rolling speed that lifts the plane off the runway
  accel: 14, // m/s^2 gained toward the throttle's target speed
  drag: 0.35, // extra speed bleed when the throttle is low
  pitchRate: 0.85, // rad/s of pitch authority
  rollRate: 1.9, // rad/s of roll authority
  maxPitch: 0.62,
  maxRoll: 1.15,
  turnAuthority: 0.55, // how hard a bank turns the nose
  gravitySink: 9.5, // m/s^2 of sink when stalled
  fuelCapacity: 100,
  fuelBurn: 0.30, // %/s at full throttle
  fuelIdleBurn: 0.05,
  cameraDistance: 23,
  cameraHeight: 6.5,
  cameraSmoothing: 4.5,
  terrainCell: 46, // metres per terrain mesh cell
  terrainRadius: 15, // cells out from the plane in each direction
  renderDistance: 2400,
  fov: 1.15, // radians, vertical field of view
  ringRadius: 16,
  ringScore: 500,
  landingScore: 1200,
  perfectLandingBonus: 600,
};

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Shortest signed turn from angle a to angle b, in (-PI, PI].
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatHeading(radians) {
  let deg = (radians * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  return Math.round(deg);
}

export function metresToFeet(m) {
  return Math.round(m * 3.28084);
}

export function msToKnots(v) {
  return Math.round(v * 1.94384);
}
