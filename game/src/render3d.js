// Software 3D renderer: a chase camera behind the courier plane, a
// projected terrain mesh over the islands, the built-up plane model, the
// glowing rings, drifting clouds and a gradient sky. Everything is drawn
// with plain canvas 2D paths — no library, no assets, no network.
import { CONFIG, clamp, lerp } from './config.js';
import { heightAt, terrainColour, RUNWAYS, buildClouds } from './world.js';
import { planeForward } from './physics.js';

const CLOUDS = buildClouds();

export function makeCamera() {
  return { x: 0, y: 20, z: -20, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0 };
}

function updateCamera(cam, plane, dt, instant) {
  const fwd = planeForward(plane);
  const tx = plane.x - fwd.x * CONFIG.cameraDistance;
  const ty = plane.y - fwd.y * CONFIG.cameraDistance + CONFIG.cameraHeight;
  const tz = plane.z - fwd.z * CONFIG.cameraDistance;
  const k = instant ? 1 : Math.min(1, dt * CONFIG.cameraSmoothing);
  cam.x = lerp(cam.x, tx, k);
  cam.y = lerp(cam.y, ty, k);
  cam.z = lerp(cam.z, tz, k);
  // Look a little ahead of the plane and a little above it, so the plane
  // sits in the lower half of the frame and the sky ahead stays in view.
  const lx = plane.x + fwd.x * 30;
  const ly = plane.y + fwd.y * 30 + 5;
  const lz = plane.z + fwd.z * 30;
  let fx = lx - cam.x, fy = ly - cam.y, fz = lz - cam.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  cam.fx = fx; cam.fy = fy; cam.fz = fz;
  // Camera basis: right = fwd x world-up, up = right x fwd.
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  cam.rx = rx / rl; cam.ry = 0; cam.rz = rz / rl;
  cam.ux = cam.ry * cam.fz - cam.rz * cam.fy;
  cam.uy = cam.rz * cam.fx - cam.rx * cam.fz;
  cam.uz = cam.rx * cam.fy - cam.ry * cam.fx;
}

export function makeProjector(cam, w, h) {
  const focal = (h / 2) / Math.tan(CONFIG.fov / 2);
  return function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    const cy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    const cz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (cz < 0.8) return null;
    return { x: w / 2 + (cx * focal) / cz, y: h / 2 - (cy * focal) / cz, d: cz, s: focal / cz };
  };
}

function drawSky(ctx, w, h, cam) {
  const horizon = h / 2 - (cam.fy / Math.max(0.25, Math.hypot(cam.fx, cam.fz))) * (h / 2) / Math.tan(CONFIG.fov / 2);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2f6fb4');
  sky.addColorStop(0.45, '#7fb6dd');
  sky.addColorStop(0.62, '#cfe8f2');
  sky.addColorStop(0.63, '#3f7ea6');
  sky.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Sun: a warm disc high in the sky, ahead-left of the plane.
  const sunX = w * 0.78, sunY = Math.max(40, horizon - h * 0.28);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  glow.addColorStop(0, 'rgba(255,244,200,0.95)');
  glow.addColorStop(0.25, 'rgba(255,220,130,0.55)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();
  return horizon;
}

function drawSea(ctx, project, w, h, cam) {
  // A huge flat sheet at sea level, drawn before the terrain mesh.
  const R = 4200;
  const pts = [
    project(cam.x - R, 0.4, cam.z - R), project(cam.x + R, 0.4, cam.z - R),
    project(cam.x + R, 0.4, cam.z + R), project(cam.x - R, 0.4, cam.z + R),
  ];
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = '#2a6d94';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawTerrain(ctx, project, plane) {
  const cell = CONFIG.terrainCell;
  const n = CONFIG.terrainRadius;
  const cx0 = Math.floor(plane.x / cell) - n;
  const cz0 = Math.floor(plane.z / cell) - n;
  const quads = [];
  for (let i = 0; i < n * 2; i++) {
    for (let j = 0; j < n * 2; j++) {
      const x0 = (cx0 + i) * cell;
      const z0 = (cz0 + j) * cell;
      const h00 = heightAt(x0, z0);
      const h10 = heightAt(x0 + cell, z0);
      const h01 = heightAt(x0, z0 + cell);
      const h11 = heightAt(x0 + cell, z0 + cell);
      const dcx = x0 + cell / 2 - plane.x;
      const dcz = z0 + cell / 2 - plane.z;
      quads.push({ x0, z0, h00, h10, h01, h11, d: dcx * dcx + dcz * dcz });
    }
  }
  quads.sort((a, b) => b.d - a.d); // far to near: painter's order
  const cell2 = cell;
  for (const q of quads) {
    const p00 = project(q.x0, q.h00, q.z0);
    const p10 = project(q.x0 + cell2, q.h10, q.z0);
    const p01 = project(q.x0, q.h01, q.z0 + cell2);
    const p11 = project(q.x0 + cell2, q.h11, q.z0 + cell2);
    if (!p00 || !p10 || !p01 || !p11) continue;
    const hm = (q.h00 + q.h10 + q.h01 + q.h11) / 4;
    ctx.fillStyle = terrainColour(hm, Math.sqrt(q.d));
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y);
    ctx.lineTo(p10.x, p10.y);
    ctx.lineTo(p11.x, p11.y);
    ctx.lineTo(p01.x, p01.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, project, plane) {
  for (const r of RUNWAYS) {
    const dx = r.x - plane.x, dz = r.z - plane.z;
    if (dx * dx + dz * dz > 1600 * 1600) continue;
    const cos = Math.cos(r.heading), sin = Math.sin(r.heading);
    const hw = r.width / 2, hl = r.length / 2;
    // Draw the strip in short segments: a segment with a corner behind
    // the camera is skipped, but the rest of the strip still draws, so
    // the runway never vanishes when it runs past the camera.
    const stripPoint = (a, b) => {
      const x = r.x + a * cos - b * sin;
      const z = r.z + a * sin + b * cos;
      return project(x, heightAt(x, z) + 0.35, z);
    };
    const SEGMENTS = 10;
    for (let k = 0; k < SEGMENTS; k++) {
      const a0 = -hl + (k * r.length) / SEGMENTS;
      const a1 = -hl + ((k + 1) * r.length) / SEGMENTS;
      const corners = [stripPoint(a0, -hw), stripPoint(a1, -hw), stripPoint(a1, hw), stripPoint(a0, hw)];
      if (corners.some((p) => !p)) continue;
      ctx.fillStyle = '#3a3f46';
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fill();
    }
    // Centre dashes and threshold bars, so the strip reads as a runway.
    ctx.strokeStyle = '#f4f6f0';
    ctx.lineWidth = 2;
    for (let d = -hl + 30; d < hl - 10; d += 40) {
      const a = project(r.x + d * cos, 7.1, r.z + d * sin);
      const b = project(r.x + (d + 20) * cos, 7.1, r.z + (d + 20) * sin);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#f4f6f0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    const label = project(r.x, 8.5, r.z);
    if (label) ctx.fillText(r.name, label.x, label.y);
  }
}

function drawRings(ctx, project, rings, nextIndex) {
  rings.forEach((ring, i) => {
    const passed = i < nextIndex;
    const isNext = i === nextIndex;
    const dist = Math.hypot(ring.x - 0, ring.y - 0, ring.z - 0);
    void dist;
    const cx = project(ring.x, ring.y, ring.z);
    if (!cx) return;
    const radiusPx = CONFIG.ringRadius * cx.s;
    if (radiusPx < 2 || radiusPx > 4000) return;
    const base = passed ? '90,220,130' : isNext ? '255,176,66' : '200,214,224';
    const alpha = isNext ? 1 : 0.55;
    ctx.strokeStyle = `rgba(${base},${0.35 * alpha})`;
    ctx.lineWidth = Math.max(3, radiusPx * 0.16);
    ctx.beginPath();
    ctx.arc(cx.x, cx.y, radiusPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${base},${alpha})`;
    ctx.lineWidth = Math.max(1.5, radiusPx * 0.045);
    ctx.beginPath();
    ctx.arc(cx.x, cx.y, radiusPx, 0, Math.PI * 2);
    ctx.stroke();
    if (isNext) {
      ctx.fillStyle = 'rgba(255,176,66,0.9)';
      ctx.font = `bold ${Math.max(12, Math.min(20, radiusPx * 0.28))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`RING ${i + 1}`, cx.x, cx.y - radiusPx - 10);
    }
  });
}

function drawClouds(ctx, project) {
  for (const c of CLOUDS) {
    const p = project(c.x, c.y, c.z);
    if (!p || p.d < 5) continue;
    const r = Math.min(240, c.s * p.s);
    if (r < 2) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (const [ox, oy, s] of [[-0.5, 0, 0.55], [0, -0.18, 0.7], [0.5, 0.05, 0.5], [0.1, 0.12, 0.45]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * r, p.y + oy * r, r * s, r * s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The courier plane, built from projected polygons in plane-local space:
// a high-wing bush plane with a warm orange fuselage, cream wings and a
// spinning prop. Local axes: +x right wing, +y up, +z nose.
function drawPlane(ctx, project, plane) {
  // Yaw basis chosen so local +z maps to the physics forward vector
  // (cos yaw, sin pitch, -sin yaw); pitch lifts the nose; a positive
  // roll drops the right wing, as a right bank should.
  const cy = -Math.sin(plane.yaw), sy = Math.cos(plane.yaw);
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const cr = Math.cos(plane.roll), sr = Math.sin(plane.roll);
  function local(x, y, z) {
    // Roll around z (nose axis), then pitch around x, then yaw around y.
    let X = x * cr + y * sr;
    let Y = -x * sr + y * cr;
    let Z = z;
    const Y2 = Y * cp + Z * sp;
    const Z2 = -Y * sp + Z * cp;
    Y = Y2; Z = Z2;
    const X2 = X * cy + Z * sy;
    const Z2b = -X * sy + Z * cy;
    return project(plane.x + X2, plane.y + Y, plane.z + Z2b);
  }
  function poly(points, fill) {
    const pts = points.map(([x, y, z]) => local(x, y, z));
    if (pts.some((p) => !p)) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }
  // Wings (cream, high-mounted) and tailplane.
  poly([[-7.2, 0.9, 1.2], [7.2, 0.9, 1.2], [7.2, 0.9, -0.6], [-7.2, 0.9, -0.6]], '#f2e8d5');
  poly([[-7.2, 0.9, 1.2], [-6.4, 0.9, 2.4], [6.4, 0.9, 2.4], [7.2, 0.9, 1.2]], '#e8dcc2');
  poly([[-2.6, 0.7, -4.6], [2.6, 0.7, -4.6], [2.2, 0.7, -5.6], [-2.2, 0.7, -5.6]], '#f2e8d5');
  // Fuselage: top, sides and belly in warm ember orange.
  poly([[-0.9, 0.9, 5.6], [0.9, 0.9, 5.6], [0.7, 0.7, -5.2], [-0.7, 0.7, -5.2]], '#e8702a');
  poly([[-0.9, 0.9, 5.6], [-0.9, -0.5, 5.2], [-0.7, -0.4, -5.2], [-0.7, 0.7, -5.2]], '#c85a1e');
  poly([[0.9, 0.9, 5.6], [0.9, -0.5, 5.2], [0.7, -0.4, -5.2], [0.7, 0.7, -5.2]], '#f08340');
  poly([[-0.9, -0.5, 5.2], [0.9, -0.5, 5.2], [0.7, -0.4, -5.2], [-0.7, -0.4, -5.2]], '#8f4212');
  // Tail fin and cockpit glass.
  poly([[-0.1, 0.7, -4.2], [0.1, 0.7, -4.2], [0.1, 2.6, -5.4], [-0.1, 2.6, -5.4]], '#e8702a');
  poly([[-0.75, 0.9, 3.4], [0.75, 0.9, 3.4], [0.6, 1.35, 1.6], [-0.6, 1.35, 1.6]], '#9fd8ef');
  // Propeller: spinning disc and two blades.
  const hub = local(0, 0.2, 6.1);
  if (hub) {
    const a = plane.propAngle;
    const bl = 2.6 * hub.s;
    ctx.strokeStyle = 'rgba(40,30,20,0.85)';
    ctx.lineWidth = Math.max(2, 0.35 * hub.s);
    ctx.beginPath();
    ctx.moveTo(hub.x - Math.cos(a) * bl, hub.y - Math.sin(a) * bl);
    ctx.lineTo(hub.x + Math.cos(a) * bl, hub.y + Math.sin(a) * bl);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, Math.max(3, 2.4 * hub.s), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, Math.max(2, 0.5 * hub.s), 0, Math.PI * 2);
    ctx.fill();
  }
  // Wingtip navigation lights.
  const left = local(-7.2, 0.9, 0.4);
  const right = local(7.2, 0.9, 0.4);
  if (left) { ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(left.x, left.y, 3, 0, Math.PI * 2); ctx.fill(); }
  if (right) { ctx.fillStyle = '#4dff88'; ctx.beginPath(); ctx.arc(right.x, right.y, 3, 0, Math.PI * 2); ctx.fill(); }
}

export function renderScene(ctx, w, h, cam, plane, rings, nextRing, dt, instant) {
  updateCamera(cam, plane, dt, instant);
  const project = makeProjector(cam, w, h);
  drawSky(ctx, w, h, cam);
  drawSea(ctx, project, w, h, cam);
  drawTerrain(ctx, project, plane);
  drawRunway(ctx, project, plane);
  drawClouds(ctx, project);
  drawRings(ctx, project, rings, nextRing);
  drawPlane(ctx, project, plane);
}
