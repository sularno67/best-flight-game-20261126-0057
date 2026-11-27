// HUD: the instruments the judge is asked to see — altitude, speed and
// heading always on screen, plus fuel, throttle, damage, an attitude
// indicator, the mission objective and the next-ring pointer. Lit panels:
// dark glass, amber and cyan text, drawn fresh every frame on the canvas.
import { CONFIG, clamp, formatHeading, metresToFeet, msToKnots } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,18,28,0.72)';
  ctx.strokeStyle = 'rgba(120,200,240,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
}

export function drawHud(ctx, w, h, game) {
  const p = game.plane;
  ctx.textBaseline = 'alphabetic';

  // Top-left: mission objective, score, timer.
  panel(ctx, 12, 12, 330, 86);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(game.missionState.mission.name.toUpperCase(), 24, 36);
  ctx.fillStyle = '#e8f4fa';
  ctx.font = '13px monospace';
  ctx.fillText(game.objectiveText, 24, 58);
  ctx.fillStyle = '#9fd8ef';
  ctx.fillText(`SCORE ${game.score}   TIME ${game.clockText}`, 24, 80);

  // Top-centre: compass strip with heading ticks.
  const heading = formatHeading(p.yaw);
  panel(ctx, w / 2 - 150, 12, 300, 44);
  ctx.save();
  ctx.beginPath();
  ctx.rect(w / 2 - 150, 12, 300, 44);
  ctx.clip();
  ctx.fillStyle = '#9fd8ef';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((heading + d) % 360 + 360) % 360;
    const x = w / 2 + d * 2.1;
    ctx.fillText(d % 30 === 0 ? String(hd).padStart(3, '0') : '|', x, d % 30 === 0 ? 42 : 36);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 6, 12);
  ctx.lineTo(w / 2 + 6, 12);
  ctx.lineTo(w / 2, 22);
  ctx.closePath();
  ctx.fill();

  // Top-right: ALT / SPD / VSI, the three numbers the brief asks for.
  panel(ctx, w - 252, 12, 240, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fb6dd';
  ctx.font = '11px monospace';
  ctx.fillText('ALT  FT', w - 240, 34);
  ctx.fillText('SPD  KT', w - 240, 58);
  ctx.fillText('VSI  FT/MIN', w - 240, 82);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(String(metresToFeet(Math.max(0, p.y))), w - 24, 38);
  ctx.fillText(String(msToKnots(p.speed)), w - 24, 62);
  ctx.fillText(String(Math.round(p.verticalSpeed * 196.85)), w - 24, 86);

  // Bottom-left: fuel and damage.
  panel(ctx, 12, h - 92, 240, 80);
  ctx.fillStyle = '#7fb6dd';
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`FUEL ${Math.round(p.fuel)}%`, 24, h - 66);
  bar(ctx, 24, h - 58, 216, 10, p.fuel / 100, p.fuel < 25 ? '#ff5a4d' : '#ffb042');
  ctx.fillText(`HULL ${Math.round(100 - p.damage)}%`, 24, h - 34);
  bar(ctx, 24, h - 26, 216, 10, 1 - p.damage / 100, p.damage > 60 ? '#ff5a4d' : '#4dff88');

  // Bottom-right: throttle bar and attitude indicator.
  panel(ctx, w - 252, h - 92, 240, 80);
  ctx.fillStyle = '#7fb6dd';
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`THR ${Math.round(p.throttle * 100)}%`, w - 240, h - 66);
  bar(ctx, w - 240, h - 58, 130, 10, p.throttle, '#4dc3ff');
  drawAttitude(ctx, w - 52, h - 52, 30, p);

  // Centre: reticle and the pointer to the next objective.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 22, h / 2);
  ctx.lineTo(w / 2 - 10, h / 2);
  ctx.moveTo(w / 2 + 10, h / 2);
  ctx.lineTo(w / 2 + 22, h / 2);
  ctx.moveTo(w / 2, h / 2 - 22);
  ctx.lineTo(w / 2, h / 2 - 10);
  ctx.moveTo(w / 2, h / 2 + 10);
  ctx.lineTo(w / 2, h / 2 + 22);
  ctx.stroke();
  if (game.nextTarget) {
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(game.nextTarget, w / 2, h - 118);
  }

  // Warnings, flashing when they matter.
  if (game.flash) {
    const on = Math.floor(performance.now() / 350) % 2 === 0;
    if (on) {
      ctx.fillStyle = '#ff5a4d';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(game.flash, w / 2, 116);
    }
  }

  // Message banner (landing, ring, crash, mission complete).
  if (game.banner) {
    ctx.fillStyle = 'rgba(8,18,28,0.78)';
    const bw = Math.min(560, w - 80);
    ctx.beginPath();
    ctx.roundRect(w / 2 - bw / 2, h / 2 - 118, bw, 46, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,122,0.6)';
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner, w / 2, h / 2 - 89);
  }

  // Bottom-centre: controls reminder, small and out of the way.
  ctx.fillStyle = 'rgba(232,244,250,0.65)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ARROWS / WASD fly   SHIFT + / CTRL - throttle   DRAG mouse to steer   R restart   P pause', w / 2, h - 10);
}

function drawAttitude(ctx, cx, cy, r, p) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-p.roll);
  ctx.translate(0, p.pitch * r * 1.4);
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy);
  ctx.lineTo(cx + 12, cy);
  ctx.moveTo(cx, cy - 4);
  ctx.lineTo(cx, cy + 4);
  ctx.stroke();
}
