// Screenshot presets: deterministic frozen scenes for the entry's
// screenshots, chosen with ?shot=cover|takeoff|lagoon|landing. Each preset
// places the plane, picks a mission and a moment in it, snaps the camera
// behind the plane, and freezes the physics, so a headless browser render
// is the same shot every time. These are the game's own code paths — the
// same scene a player sees mid-flight.
import { CONFIG } from './config.js';
import { MISSIONS, makeMissionState } from './missions.js';
import { heightAt } from './world.js';

function place(plane, x, y, z, yaw, pitch, roll, speed, throttle, fuel) {
  plane.x = x; plane.y = y; plane.z = z;
  plane.yaw = yaw; plane.pitch = pitch; plane.roll = roll;
  plane.speed = speed; plane.throttle = throttle; plane.fuel = fuel;
  plane.onGround = false;
  plane.airborne = true;
  plane.stalled = false;
  plane.propAngle = 0.7;
}

export function applyShot(game, name) {
  const plane = game.plane;
  game.shotMode = true;
  game.state = 'flying';
  if (name === 'takeoff') {
    game.missionState = makeMissionState(MISSIONS[1]);
    // Parked on Home Field's strip: wheels on the flattened runway.
    place(plane, -120, heightAt(-120, 60) + 1.7, 60, 0, 0.1, 0, 26, 1, 96);
    plane.onGround = true;
    plane.airborne = false;
    game.banner = 'HOME FIELD — FULL THROTTLE, EASE BACK AND CLIMB';
  } else if (name === 'lagoon') {
    game.missionState = makeMissionState(MISSIONS[1]);
    // On final approach to Coral Strip, aligned with its heading, so
    // the runway reads ahead of the nose instead of crossing the frame.
    // (A strip's world heading h is flown at plane yaw -h.)
    place(plane, 338, 55, 228, -0.35, -0.04, 0, 38, 0.55, 78);
  } else if (name === 'landing') {
    game.missionState = makeMissionState(MISSIONS[2]);
    game.missionState.ringIndex = game.missionState.mission.rings.length;
    game.missionState.ringsDone = true;
    place(plane, -180, 42, 60, 0, -0.09, 0, 30, 0.32, 41);
    game.banner = 'FINAL — HOME FIELD AHEAD, SLOW AND LEVEL';
  } else {
    // cover: Ring Run, chasing the first ring over the home lagoon.
    // The plane flies below the ring's height, so the hoop reads clear
    // above the nose instead of hiding behind the propeller.
    game.missionState = makeMissionState(MISSIONS[0]);
    place(plane, 90, 62, -120, -0.49, 0.03, -0.12, 40, 0.72, 84);
  }
  game.cameraInstant = true;
  game.score = game.missionState.score;
}
