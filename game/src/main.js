// Ember Isles: Sky Courier — bootstrap, game loop and state machine.
// States: menu (pick one of three sorties), flying, paused, crashed and
// complete. The loop renders the 3D scene every frame, steps the flight
// model and the mission while flying, and draws the HUD and the menu on
// top. In shot mode (?shot=...) the physics freeze on a preset scene so
// screenshots are deterministic renders of this same code.
import { CONFIG, clamp } from './config.js';
import { makeInput, attachInput } from './input.js';
import { makePlane, updatePlane } from './physics.js';
import { makeCamera, renderScene } from './render3d.js';
import { drawHud } from './hud.js';
import { MISSIONS, makeMissionState, missionObjective, nextTargetText, updateMission } from './missions.js';
import { makeAudio, initAudio, updateAudio, playRing, playLanding, playCrash } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = {
  state: 'menu',
  missionIndex: 0,
  missionState: makeMissionState(MISSIONS[0]),
  plane: makePlane(),
  camera: makeCamera(),
  input: makeInput(),
  audio: makeAudio(),
  score: 0,
  elapsed: 0,
  clockText: '00:00',
  objectiveText: '',
  nextTarget: null,
  flash: null,
  banner: null,
  bannerUntil: 0,
  shotMode: false,
  cameraInstant: false,
  menuCards: [],
  bestScore: 0,
};

function setStatus(text) {
  statusEl.textContent = text;
}

function startMission(index) {
  game.missionIndex = index;
  const mission = MISSIONS[index];
  game.missionState = makeMissionState(mission);
  game.plane = makePlane();
  game.plane.fuel = mission.fuelStart;
  game.score = 0;
  game.elapsed = 0;
  game.banner = `${mission.name.toUpperCase()} — ${mission.blurb}`;
  game.bannerUntil = performance.now() + 4000;
  game.state = 'flying';
  game.cameraInstant = true;
  initAudio(game.audio);
  setStatus(`${mission.name} started. Fly the courier plane.`);
}

function restart() {
  startMission(game.missionIndex);
}

function crashPlane() {
  game.state = 'crashed';
  game.banner = 'CRASHED — the courier is down. Press R to fly again.';
  game.bannerUntil = 0;
  playCrash(game.audio);
  setStatus('Crashed. Press R to fly again.');
}

function completeMission() {
  game.state = 'complete';
  game.bestScore = Math.max(game.bestScore, game.score);
  setStatus(`Sortie complete. Score ${game.score}. Press R to fly again.`);
}

function drawMenu() {
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = 'rgba(6,16,26,0.55)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('EMBER ISLES', cx, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('SKY COURIER', cx, 152);
  ctx.fillStyle = '#bfe3f5';
  ctx.font = '15px monospace';
  ctx.fillText('Fly the mail plane across a volcanic archipelago. Rings, runways, fuel — and no second chances.', cx, 184);
  game.menuCards = [];
  const cardW = Math.min(560, w - 60);
  const cardH = 64;
  MISSIONS.forEach((m, i) => {
    const y = 224 + i * (cardH + 14);
    const selected = i === game.missionIndex;
    ctx.fillStyle = selected ? 'rgba(255,178,66,0.92)' : 'rgba(10,26,40,0.85)';
    ctx.strokeStyle = selected ? '#ffd27a' : 'rgba(120,200,240,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - cardW / 2, y, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = selected ? '#1a1206' : '#ffd27a';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${m.name.toUpperCase()}`, cx - cardW / 2 + 18, y + 26);
    ctx.fillStyle = selected ? '#3a2a10' : '#d9edf7';
    ctx.font = '13px monospace';
    ctx.fillText(m.blurb, cx - cardW / 2 + 18, y + 48);
    game.menuCards.push({ x: cx - cardW / 2, y, w: cardW, h: cardH, index: i });
  });
  ctx.fillStyle = '#d9edf7';
  ctx.font = '14px monospace';
  ctx.textAlign = 'center';
  const helpY = 224 + 3 * (cardH + 14) + 16;
  ctx.fillText('CLICK a sortie, or press 1 / 2 / 3, then ENTER to fly', cx, helpY);
  ctx.fillText('ARROWS / WASD — pitch and bank    SHIFT / CTRL — throttle    DRAG mouse — steer    WHEEL — trim throttle', cx, helpY + 26);
  ctx.fillText('Land slow, level and on the strip. Below stall speed the wing gives up. Watch the fuel gauge.', cx, helpY + 52);
  if (game.bestScore > 0) {
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(`BEST SCORE THIS SESSION: ${game.bestScore}`, cx, helpY + 84);
  }
}

function onMenuKey(code) {
  if (game.state === 'menu') {
    if (code === 'Enter' || code === 'Space') startMission(game.missionIndex);
    else if (code === 'Digit1') game.missionIndex = 0;
    else if (code === 'Digit2') game.missionIndex = 1;
    else if (code === 'Digit3') game.missionIndex = 2;
    else if (code === 'KeyM') game.missionIndex = (game.missionIndex + 1) % MISSIONS.length;
    return;
  }
  if (code === 'KeyR') restart();
  else if (code === 'KeyP') {
    if (game.state === 'flying') { game.state = 'paused'; game.banner = 'PAUSED — press P to keep flying'; }
    else if (game.state === 'paused') { game.state = 'flying'; game.banner = null; }
  } else if (code === 'KeyM' && (game.state === 'crashed' || game.state === 'complete')) {
    game.state = 'menu';
  } else if (code === 'Escape') {
    game.state = 'menu';
    game.plane = makePlane();
    game.cameraInstant = true;
  }
}

attachInput(game.input, canvas, onMenuKey);

canvas.addEventListener('click', (e) => {
  initAudio(game.audio);
  if (game.state !== 'menu') return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  for (const card of game.menuCards) {
    if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
      startMission(card.index);
      return;
    }
  }
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function ringsForGame() {
  return game.missionState.mission.rings;
}

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  frames += 1;
  const input = game.input;
  const plane = game.plane;

  // Mouse-wheel throttle trim, consumed once per frame.
  if (input.wheelDelta) {
    plane.throttle = clamp(plane.throttle + input.wheelDelta, 0, 1);
    input.wheelDelta = 0;
  }

  if (game.state === 'flying' && !game.shotMode) {
    game.elapsed += dt;
    const event = updatePlane(plane, input, dt);    const mission = game.missionState;
    mission.elapsed = game.elapsed;
    let banner = updateMission(mission, plane, event);
    if (event && event.type === 'crashed') {
      crashPlane();
    } else if (event && event.type === 'landed') {
      playLanding(game.audio);
      if (mission.finished) completeMission();
    }
    if (banner) {
      game.banner = banner;
      game.bannerUntil = performance.now() + 3200;
      if (banner.startsWith('RING')) playRing(game.audio);
    }
    game.score = mission.score;
    if (game.banner && performance.now() > game.bannerUntil && game.state === 'flying') {
      game.banner = null;
    }
  }

  // Warnings.
  if (game.state === 'flying') {
    if (plane.stalled) game.flash = 'STALL — PUSH THE NOSE DOWN, ADD POWER';
    else if (plane.fuel <= 0) game.flash = 'FUEL EMPTY — GLIDE TO A RUNWAY';
    else if (plane.fuel < 25) game.flash = 'LOW FUEL — PLAN YOUR LANDING';
    else game.flash = null;
  } else {
    game.flash = null;
  }

  // Engine hum and wind follow the plane whenever it is flying.
  updateAudio(game.audio, plane, game.state === 'flying');

  game.clockText = `${String(Math.floor(game.elapsed / 60)).padStart(2, '0')}:${String(Math.floor(game.elapsed % 60)).padStart(2, '0')}`;
  game.objectiveText = missionObjective(game.missionState);
  game.nextTarget = game.state === 'flying' ? nextTargetText(game.missionState, plane) : null;

  const w = canvas.width, h = canvas.height;
  const nextRing = game.missionState.ringsDone ? -1 : game.missionState.ringIndex;
  renderScene(ctx, w, h, game.camera, plane, ringsForGame(), nextRing, dt, game.cameraInstant);
  game.cameraInstant = false;

  if (game.state === 'menu') drawMenu();
  else drawHud(ctx, w, h, game);

  if (frames === 3) window.__gameReady = true;
  requestAnimationFrame(frame);
}

// Screenshot presets freeze the scene before the first frame.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) applyShot(game, shot);

requestAnimationFrame(frame);
