// Ember Isles world: a procedural archipelago. The heightfield is a sum
// of island hills (gaussian bumps) plus wrinkled noise, flattened into a
// runway strip on the two airfields. Rings, clouds and airfields are fixed
// layouts, so every flight and every screenshot sees the same islands.
import { CONFIG } from './config.js';
import { mulberry32, smoothNoise } from './random.js';

// Island hills: [x, z, radius, height]. Home Island holds the main runway,
// Coral Isle the second strip, Ember Peak the volcano, plus small islets.
const ISLANDS = [
  { x: 0, z: 0, r: 420, h: 26 },
  { x: 0, z: -160, r: 300, h: 34 },
  { x: 620, z: 380, r: 380, h: 30 },
  { x: 620, z: 180, r: 260, h: 40 },
  { x: -640, z: 420, r: 430, h: 95 },
  { x: -640, z: 220, r: 300, h: 60 },
  { x: 150, z: 760, r: 220, h: 18 },
  { x: -420, z: -620, r: 260, h: 22 },
  { x: 900, z: -420, r: 240, h: 28 },
  { x: 320, z: -700, r: 200, h: 16 },
];

// Airfields: [centre x, centre z, heading radians, length, width, name].
// Heading 0 means the runway runs east (+x); both strips are flat ground.
export const RUNWAYS = [
  { x: 40, z: 60, heading: 0, length: 420, width: 26, name: 'HOME FIELD' },
  { x: 620, z: 330, heading: 0.35, length: 360, width: 24, name: 'CORAL STRIP' },
];

function gaussian(dx, dz, r) {
  const d2 = (dx * dx + dz * dz) / (r * r);
  return Math.exp(-d2 * 1.6);
}

function runwayFlatten(x, z) {
  // Returns {flat, height} for the runway under (x, z), or null.
  for (const r of RUNWAYS) {
    const cos = Math.cos(-r.heading);
    const sin = Math.sin(-r.heading);
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * cos - dz * sin;
    const across = dx * sin + dz * cos;
    if (Math.abs(along) < r.length / 2 + 60 && Math.abs(across) < r.width / 2 + 60) {
      const edge = Math.max(
        Math.abs(along) / (r.length / 2 + 60),
        Math.abs(across) / (r.width / 2 + 60),
      );
      const blend = Math.max(0, 1 - edge * edge);
      return { blend, height: 6.5 };
    }
  }
  return null;
}

export function heightAt(x, z) {
  let h = -4; // sea floor baseline, so open water reads as water
  for (const isl of ISLANDS) {
    h += isl.h * gaussian(x - isl.x, z - isl.z, isl.r);
  }
  h += (smoothNoise(x * 0.012, z * 0.012) - 0.5) * 7;
  h += (smoothNoise(x * 0.05, z * 0.05) - 0.5) * 1.6;
  const flat = runwayFlatten(x, z);
  if (flat) h = h * (1 - flat.blend) + flat.height * flat.blend;
  return h;
}

export function groundIsRunway(x, z) {
  const flat = runwayFlatten(x, z);
  if (!flat) return null;
  const r = RUNWAYS.find((rw) => {
    const cos = Math.cos(-rw.heading);
    const sin = Math.sin(-rw.heading);
    const dx = x - rw.x;
    const dz = z - rw.z;
    const along = dx * cos - dz * sin;
    const across = dx * sin + dz * cos;
    return Math.abs(along) < rw.length / 2 && Math.abs(across) < rw.width / 2;
  });
  return r ?? null;
}

// Ring courses, one per mission. A ring is a hoop in the sky the plane
// flies through; its facing is the direction of travel through it.
export function ringCourse(missionId) {
  if (missionId === 'ring-run') {
    return [
      { x: 240, y: 70, z: -40, face: 0.15 },
      { x: 480, y: 90, z: 120, face: 0.5 },
      { x: 620, y: 80, z: 330, face: 1.1 },
      { x: 380, y: 110, z: 560, face: 1.9 },
      { x: -40, y: 95, z: 620, face: 2.6 },
      { x: -420, y: 130, z: 420, face: -2.4 },
    ];
  }
  if (missionId === 'courier') {
    return [
      { x: 300, y: 75, z: -120, face: 0.3 },
      { x: 620, y: 85, z: 180, face: 0.9 },
      { x: 180, y: 120, z: 620, face: 2.2 },
      { x: -380, y: 150, z: 380, face: -2.2 },
    ];
  }
  return [];
}

export function buildClouds() {
  const rand = mulberry32(20261126);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      x: (rand() - 0.5) * 2600,
      y: 150 + rand() * 110,
      z: (rand() - 0.5) * 2600,
      s: 34 + rand() * 42,
    });
  }
  return clouds;
}

// Terrain colour by height and distance haze: sand at the waterline,
// grass on the low hills, dark rock high up, snow on Ember Peak.
export function terrainColour(h, dist) {
  let r, g, b;
  if (h < 1.5) { r = 58; g = 122; b = 150; } // shallow lagoon water
  else if (h < 3.5) { r = 226; g = 203; b = 148; } // sand beach
  else if (h < 14) { r = 96; g = 158; b = 78; } // grass
  else if (h < 34) { r = 74; g = 128; b = 66; } // deep green slopes
  else if (h < 62) { r = 112; g = 96; b = 84; } // rock
  else { r = 232; g = 228; b = 220; } // snow on the peak
  const haze = Math.min(0.72, dist / CONFIG.renderDistance);
  const hr = 168, hg = 198, hb = 222; // sea haze colour
  r = Math.round(r + (hr - r) * haze);
  g = Math.round(g + (hg - g) * haze);
  b = Math.round(b + (hb - b) * haze);
  return `rgb(${r},${g},${b})`;
}
