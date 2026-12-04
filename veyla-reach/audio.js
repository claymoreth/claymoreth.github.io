// audio.js — every sound is synthesized with WebAudio, no audio files.
// A low ambient pad runs under play, thrust is filtered noise, and
// each event (ping, chime, thud, alarm, clunk) is a small oscillator
// phrase. The context is created on the first user gesture; U mutes.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    padNodes: null,
    thrustGain: null,
    thrustSrc: null,
  };
}

function ensureCtx(a) {
  if (a.ctx) {
    if (a.ctx.state === 'suspended') a.ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    a.ctx = new AC();
    a.master = a.ctx.createGain();
    a.master.gain.value = a.muted ? 0 : 0.5;
    a.master.connect(a.ctx.destination);
  } catch {
    return false;
  }
  return true;
}

export function ensureAudio(a) {
  return ensureCtx(a);
}

export function setMuted(a, muted) {
  a.muted = muted;
  if (a.master) a.master.gain.value = muted ? 0 : 0.5;
}

// Short tone helper: oscillator with an exponential decay envelope.
// NOTE: tones never create the AudioContext themselves — the context is
// only created by ensureAudio() after a user gesture (see main.js).
// Creating it from a game event would trip the browser's autoplay block
// and spam console warnings on the deterministic ?shot= states.
function tone(a, freq, dur, type, vol, when = 0, slideTo = null) {
  if (!a.ctx || a.muted) return;
  const t0 = a.ctx.currentTime + when;
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(a.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playPing(a) {
  tone(a, 880, 0.5, 'sine', 0.25, 0, 440);
  tone(a, 1320, 0.35, 'sine', 0.12, 0.05);
}

export function playChime(a) {
  // Discovery arpeggio: C5 E5 G5 C6.
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(a, f, 0.6, 'triangle', 0.22, i * 0.09));
}

export function playThud(a) {
  tone(a, 90, 0.25, 'sine', 0.5, 0, 45);
  tone(a, 55, 0.3, 'triangle', 0.3, 0, 30);
}

export function playAlarm(a) {
  for (let i = 0; i < 3; i++) {
    tone(a, 660, 0.18, 'square', 0.12, i * 0.28);
    tone(a, 440, 0.18, 'square', 0.12, i * 0.28 + 0.14);
  }
}

export function playClunk(a) {
  tone(a, 180, 0.15, 'square', 0.2, 0, 90);
  tone(a, 120, 0.2, 'sine', 0.25, 0.05, 60);
}

// Thrust noise: a looping buffer of white noise through a low-pass
// filter; the gain follows the thrust level (0 = silent). Like tone(),
// this never creates the context — no context, no noise, no warning.
export function setThrust(a, level) {
  if (!a.ctx) return;
  if (!a.thrustSrc) {
    const len = a.ctx.sampleRate * 1;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = a.ctx.createGain();
    g.gain.value = 0;
    src.connect(filter);
    filter.connect(g);
    g.connect(a.master);
    src.start();
    a.thrustSrc = src;
    a.thrustGain = g;
  }
  const target = a.muted ? 0 : level * 0.16;
  a.thrustGain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.08);
}

// Ambient pad: two slow detuned triangles + a fifth, very quiet.
export function startPad(a) {
  if (!ensureCtx(a) || a.padNodes) return;
  const g = a.ctx.createGain();
  g.gain.value = 0.05;
  g.connect(a.master);
  const nodes = [110, 164.81, 220].map((f) => {
    const o = a.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 8;
    o.connect(g);
    o.start();
    return o;
  });
  a.padNodes = { nodes, gain: g };
}

export function stopPad(a) {
  if (!a.padNodes) return;
  for (const o of a.padNodes.nodes) {
    try { o.stop(); } catch { /* already stopped */ }
  }
  try { a.padNodes.gain.disconnect(); } catch { /* already disconnected */ }
  a.padNodes = null;
}
