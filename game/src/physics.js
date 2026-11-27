// Flight model for the courier plane: arcade lift with real trade-offs.
// Throttle sets a target speed; pitch trades speed for altitude; a bank
// turns the nose; below stall speed the wing gives up and the nose drops.
// Fuel burns with throttle, damage comes from hard ground contact, and a
// landing only counts when it is slow, gentle, level and on a runway.
import { CONFIG, angleDelta, clamp, lerp } from './config.js';
import { groundIsRunway, heightAt } from './world.js';

export function makePlane() {
  return {
    x: 40, y: 8.2, z: 60, // parked on Home Field, nose east
    yaw: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    fuel: CONFIG.fuelCapacity,
    damage: 0,
    verticalSpeed: 0,
    onGround: true,
    airborne: false,
    stalled: false,
    propAngle: 0,
  };
}

export function planeForward(p) {
  return {
    x: Math.cos(p.pitch) * Math.cos(p.yaw),
    y: Math.sin(p.pitch),
    z: -Math.cos(p.pitch) * Math.sin(p.yaw),
  };
}

export function updatePlane(p, input, dt) {
  // Throttle: Shift up, Control down, mouse wheel, or number keys.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.7, 0, 1);
  if (input.throttleSet !== null) {
    p.throttle = clamp(input.throttleSet, 0, 1);
    input.throttleSet = null;
  }
  if (p.fuel <= 0) p.throttle = 0;

  const targetSpeed = p.throttle * CONFIG.maxSpeed;
  const accel = p.onGround ? CONFIG.accel * 1.4 : CONFIG.accel;
  if (p.speed < targetSpeed) p.speed = Math.min(targetSpeed, p.speed + accel * dt);
  else p.speed = Math.max(targetSpeed, p.speed - CONFIG.drag * 22 * dt);

  // Pitch and roll from the stick; authority fades at very low speed.
  const authority = clamp(p.speed / 24, 0.25, 1);
  const pitchIn = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0) + input.mousePitch;
  const rollIn = (input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0) + input.mouseRoll;
  p.pitch = clamp(
    p.pitch + pitchIn * CONFIG.pitchRate * authority * dt,
    -CONFIG.maxPitch, CONFIG.maxPitch,
  );
  p.roll = clamp(
    p.roll + rollIn * CONFIG.rollRate * authority * dt,
    -CONFIG.maxRoll, CONFIG.maxRoll,
  );
  // The stick recentres the wings when released; the nose follows a bank.
  if (rollIn === 0) p.roll = lerp(p.roll, 0, Math.min(1, dt * 1.6));
  if (pitchIn === 0) p.pitch = lerp(p.pitch, 0, Math.min(1, dt * 0.5));
  p.yaw += -Math.sin(p.roll) * CONFIG.turnAuthority * (0.4 + p.speed / 60) * dt;
  // Climbing bleeds speed; diving gains a little back.
  p.speed = clamp(p.speed - Math.sin(p.pitch) * 6 * dt, 0, CONFIG.maxSpeed + 12);

  // Stall: below stall speed the nose drops and the plane sinks.
  p.stalled = !p.onGround && p.speed < CONFIG.stallSpeed;
  if (p.stalled) {
    p.pitch = lerp(p.pitch, -0.35, Math.min(1, dt * 1.4));
    p.verticalSpeed = -CONFIG.gravitySink * (1 - p.speed / CONFIG.stallSpeed) - 2;
  } else {
    p.verticalSpeed = p.speed * Math.sin(p.pitch);
  }

  const fwd = planeForward(p);
  p.x += fwd.x * p.speed * dt;
  p.y += p.verticalSpeed * dt;
  p.z += fwd.z * p.speed * dt;

  // Take-off: fast enough on the runway and the wheels leave the ground.
  const ground = heightAt(p.x, p.z);
  if (p.onGround) {
    p.y = ground + 1.7;
    if (p.speed > CONFIG.takeoffSpeed && p.pitch > 0.04) {
      p.onGround = false;
      p.airborne = true;
    }
  }

  // Fuel burns with throttle; empty tanks mean a glide, not a crash.
  const burn = CONFIG.fuelIdleBurn + p.throttle * CONFIG.fuelBurn;
  p.fuel = Math.max(0, p.fuel - burn * dt);

  // Ground contact: a gentle, slow, level touchdown on a runway is a
  // landing; anything else is a crash, harder the faster it hits.
  let event = null;
  if (!p.onGround && p.y <= ground + 1.7) {
    const runway = groundIsRunway(p.x, p.z);
    const vs = p.verticalSpeed;
    // A runway's heading is measured in world (x, z) space; the plane's
    // yaw uses the flight convention (forward z = -sin yaw), so a plane
    // lined up with the strip flies at yaw -heading (or that plus PI).
    const runwayYaw = runway ? -runway.heading : 0;
    const aligned = runway ? Math.abs(angleDelta(p.yaw, runwayYaw)) < 0.5 ||
      Math.abs(angleDelta(p.yaw, runwayYaw + Math.PI)) < 0.5 : false;
    const gentle = vs > -4.5 && p.speed < 34 && Math.abs(p.roll) < 0.45;
    if (runway && aligned && gentle) {
      p.onGround = true;
      p.y = ground + 1.7;
      p.pitch = 0;
      p.roll = 0;
      event = { type: 'landed', runway, verticalSpeed: vs, speed: p.speed };
    } else {
      p.damage = 100;
      p.y = ground + 1.7;
      event = { type: 'crashed', verticalSpeed: vs, speed: p.speed, runway: !!runway };
    }
  }
  if (p.onGround && p.speed > 0.5) {
    p.speed = Math.max(0, p.speed - 9 * dt); // rolling resistance
    const g2 = heightAt(p.x, p.z);
    p.y = g2 + 1.7;
  }
  if (p.y > 420) { p.y = 420; p.pitch = Math.min(p.pitch, 0); }

  p.propAngle += (2 + p.throttle * 38) * dt;
  return event;
}
