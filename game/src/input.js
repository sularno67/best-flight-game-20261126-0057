// Keyboard and mouse input: one shared state object the flight model
// reads every frame. Arrows / WASD fly, Shift-Ctrl work the throttle,
// the mouse steers while dragged, the wheel trims the throttle, and the
// menu keys (Enter, 1-3, M, R, P) are read by the game state machine.
export function makeInput() {
  return {
    pitchUp: false, pitchDown: false,
    rollLeft: false, rollRight: false,
    throttleUp: false, throttleDown: false,
    throttleSet: null,
    mousePitch: 0, mouseRoll: 0,
    dragging: false,
    pressed: {}, // edge-triggered keys, consumed by main.js each frame
  };
}

const KEYMAP = {
  ArrowUp: 'pitchUp', KeyW: 'pitchUp',
  ArrowDown: 'pitchDown', KeyS: 'pitchDown',
  ArrowLeft: 'rollLeft', KeyA: 'rollLeft',
  ArrowRight: 'rollRight', KeyD: 'rollRight',
  ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
  ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
};

export function attachInput(input, canvas, onMenuKey) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const mapped = KEYMAP[e.code];
    if (mapped) { input[mapped] = true; e.preventDefault(); return; }
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 0 && n <= 9) input.throttleSet = n / 9;
    }
    if (!e.repeat) {
      input.pressed[e.code] = true;
      if (onMenuKey) onMenuKey(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.values(KEYMAP)) input[k] = false;
    input.dragging = false;
    input.mousePitch = 0;
    input.mouseRoll = 0;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.dragging = true;
    input.dragX = e.clientX;
    input.dragY = e.clientY;
  });
  window.addEventListener('mouseup', () => {
    input.dragging = false;
    input.mousePitch = 0;
    input.mouseRoll = 0;
  });
  window.addEventListener('mousemove', (e) => {
    if (!input.dragging) return;
    input.mouseRoll = Math.max(-1, Math.min(1, (e.clientX - input.dragX) / 140));
    input.mousePitch = Math.max(-1, Math.min(1, -(e.clientY - input.dragY) / 140));
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.throttleSet = null;
    input.wheelDelta = (input.wheelDelta ?? 0) - Math.sign(e.deltaY) * 0.06;
  }, { passive: false });
}
