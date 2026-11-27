// Procedural sound: no audio assets, just WebAudio oscillators and noise.
// Engine hum follows throttle and speed, wind rises with airspeed, and
// rings, landings and crashes get their own short cues. Everything is
// guarded, so a browser without audio (or a headless screenshot run)
// simply stays silent.
export function makeAudio() {
  return { ctx: null, engine: null, engineGain: null, wind: null, windGain: null, enabled: false };
}

export function initAudio(audio) {
  if (audio.ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 55;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engine.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engine.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    wind.start();
    audio.ctx = ctx;
    audio.engine = engine;
    audio.engineGain = engineGain;
    audio.wind = wind;
    audio.windGain = windGain;
    audio.enabled = true;
  } catch {
    audio.enabled = false;
  }
}

export function updateAudio(audio, plane, flying) {
  if (!audio.enabled || !audio.ctx) return;
  try {
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    const t = audio.ctx.currentTime;
    const target = flying ? 0.03 + plane.throttle * 0.06 : 0;
    audio.engineGain.gain.setTargetAtTime(target, t, 0.1);
    audio.engine.frequency.setTargetAtTime(48 + plane.throttle * 55 + plane.speed * 0.5, t, 0.1);
    audio.windGain.gain.setTargetAtTime(flying ? Math.min(0.09, plane.speed * 0.0016) : 0, t, 0.2);
  } catch { /* silent */ }
}

function beep(audio, freq, dur, when, type, vol) {
  if (!audio.enabled || !audio.ctx) return;
  try {
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* silent */ }
}

export function playRing(audio) {
  beep(audio, 660, 0.12, 0, 'sine', 0.14);
  beep(audio, 990, 0.22, 0.1, 'sine', 0.14);
}

export function playLanding(audio) {
  beep(audio, 180, 0.25, 0, 'triangle', 0.2);
  beep(audio, 520, 0.3, 0.12, 'sine', 0.12);
}

export function playCrash(audio) {
  beep(audio, 70, 0.6, 0, 'sawtooth', 0.2);
  beep(audio, 45, 0.8, 0.1, 'square', 0.12);
}
