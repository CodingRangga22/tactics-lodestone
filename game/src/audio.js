// Sound: every effect synthesised live with WebAudio (no sound files), a soft quarry drone, and the mute switch (M).

let ctx = null;
let master = null;
let muted = false;
let drone = null;

function ensure() {
  if (ctx || typeof window === 'undefined') return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
}

export function toggleMute() {
  setMuted(!muted);
  return muted;
}

/** Resume audio after the first user gesture (browsers start it suspended). */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

function tone(freq, dur, opts = {}) {
  const c = ensure();
  if (!c || muted) return;
  const t = c.currentTime + (opts.delay ?? 0);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(opts.vol ?? 0.25, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, opts = {}) {
  const c = ensure();
  if (!c || muted) return;
  const t = c.currentTime + (opts.delay ?? 0);
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < len; i += 1) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    data[i] = ((seed / 4294967296) * 2 - 1) * (1 - i / len);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = opts.filter ?? 'lowpass';
  filter.frequency.value = opts.freq ?? 1200;
  const gain = c.createGain();
  gain.gain.value = opts.vol ?? 0.3;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

/** Play a named effect. */
export function sfx(name) {
  switch (name) {
    case 'select': tone(660, 0.08, { vol: 0.12 }); tone(990, 0.08, { vol: 0.08, delay: 0.05 }); break;
    case 'click': tone(520, 0.05, { vol: 0.1, type: 'square' }); break;
    case 'move': noise(0.12, { freq: 700, vol: 0.12 }); break;
    case 'hit': noise(0.14, { freq: 2400, vol: 0.35 }); tone(140, 0.16, { type: 'square', vol: 0.18, slide: 70 }); break;
    case 'miss': tone(900, 0.12, { vol: 0.12, slide: 500 }); break;
    case 'clang': tone(820, 0.3, { type: 'square', vol: 0.12 }); tone(1230, 0.25, { vol: 0.08 }); break;
    case 'pull': tone(70, 0.9, { type: 'sawtooth', vol: 0.16, slide: 140 }); tone(420, 0.7, { vol: 0.06, slide: 840 }); break;
    case 'slide': noise(0.25, { freq: 900, vol: 0.14, filter: 'bandpass' }); break;
    case 'fall': tone(420, 0.7, { vol: 0.18, slide: 60 }); noise(0.3, { freq: 300, vol: 0.2, delay: 0.6 }); break;
    case 'sink': noise(0.5, { freq: 500, vol: 0.25 }); tone(300, 0.5, { vol: 0.1, slide: 90 }); break;
    case 'crash': noise(0.2, { freq: 1600, vol: 0.4 }); tone(95, 0.2, { type: 'square', vol: 0.2 }); break;
    case 'burn': noise(0.4, { freq: 3000, vol: 0.18, filter: 'highpass' }); break;
    case 'magnet': tone(330, 0.35, { vol: 0.12, slide: 660 }); tone(495, 0.35, { vol: 0.08, delay: 0.08, slide: 990 }); break;
    case 'end': tone(392, 0.12, { vol: 0.12 }); tone(294, 0.18, { vol: 0.12, delay: 0.1 }); break;
    case 'victory': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { vol: 0.16, delay: i * 0.12 })); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, { vol: 0.14, delay: i * 0.16, type: 'sawtooth' })); break;
    default: break;
  }
}

/** A low quarry drone with a slow shimmer, under the battle. */
export function startDrone() {
  const c = ensure();
  if (!c || drone) return;
  const g = c.createGain();
  g.gain.value = 0.035;
  const a = c.createOscillator();
  a.type = 'sine';
  a.frequency.value = 55;
  const b = c.createOscillator();
  b.type = 'triangle';
  b.frequency.value = 82.4;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.08;
  const lg = c.createGain();
  lg.gain.value = 0.02;
  lfo.connect(lg);
  lg.connect(g.gain);
  a.connect(g);
  b.connect(g);
  g.connect(master);
  a.start();
  b.start();
  lfo.start();
  drone = { a, b, lfo, g };
}
