// main.js — bootstrap, fixed-timestep loop (60 Hz), state machine
// (TITLE / PLAYING / PAUSED / WIN / LOSE), input, world rendering,
// and the deterministic ?shot= states used for screenshots.
// Vanilla JS, no libraries, no network.

import { createSystem, visiblePlanets } from './system.js';
import { createShip, updateShip } from './ship.js';
import { createScan, updateScan, firePulse, atlasCount, ATLAS_TOTAL } from './scan.js';
import { createResources, createUpgrades, holdAction, buyUpgrade } from './resources.js';
import { createHazards, updateHazards } from './hazards.js';
import { createParticles, updateParticles, drawParticles, shakeOffset } from './particles.js';
import {
  createAudio, ensureAudio, setMuted, playPing, playChime, playThud,
  playAlarm, playClunk, setThrust, startPad, stopPad,
} from './audio.js';
import {
  drawHUD, drawTitle, drawPaused, drawWin, drawLose, drawStarChart,
  drawSurveyRing,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 1) || 1;
const SHOT = params.get('shot') || '';

function createGame() {
  const audioState = createAudio();
  const G = {
    seed: SEED,
    system: createSystem(SEED),
    ship: createShip(),
    res: createResources(),
    upgrades: createUpgrades(),
    scan: createScan(),
    hazards: createHazards(),
    particles: createParticles(),
    view: { w: 1280, h: 720 },
    camera: { x: 0, y: -280 },
    state: 'title',
    time: 0,
    discoveries: 0,
    bestAtlas: 0,
    logEntries: [],
    bannerText: '',
    bannerSub: '',
    bannerUntil: 0,
    chartOpen: false,
    holdHint: null,
    loseReason: '',
    finalScore: 0,
    finalStats: null,
    hitStop: 0,
    input: { keys: new Set(), thrustX: 0, thrustY: 0, eHeld: false },
    audioState,
    audio: {
      playPing: () => playPing(audioState),
      playChime: () => playChime(audioState),
      playThud: () => playThud(audioState),
      playAlarm: () => playAlarm(audioState),
      playClunk: () => playClunk(audioState),
      setMuted: (m) => setMuted(audioState, m),
      get muted() { return audioState.muted; },
    },
  };

  G.log = (text, kind = 'info') => {
    G.logEntries.push({ t: G.time, text, kind });
    if (G.logEntries.length > 40) G.logEntries.shift();
  };
  G.banner = (text, sub, dur) => {
    G.bannerText = text;
    G.bannerSub = sub;
    G.bannerUntil = G.time + dur;
  };
  G.atlasDone = () => atlasCount(G) >= ATLAS_TOTAL;
  G.win = () => {
    if (G.state !== 'playing') return;
    G.state = 'win';
    const timeLeft = Math.max(0, Math.round(G.hazards.storm));
    G.finalStats = {
      timeLeft,
      salvage: Math.floor(G.res.salvage),
      discoveries: G.discoveries,
      hull: G.res.hull,
      fuel: G.res.fuel,
    };
    G.finalScore = timeLeft * 2 + G.finalStats.salvage + G.discoveries * 25;
    G.bestAtlas = Math.max(G.bestAtlas, ATLAS_TOTAL);
    G.audio.playChime();
    stopPad(audioState);
  };
  G.lose = (reason) => {
    if (G.state !== 'playing') return;
    G.state = 'lose';
    G.loseReason = reason;
    G.bestAtlas = Math.max(G.bestAtlas, atlasCount(G));
    G.audio.playThud();
    stopPad(audioState);
  };

  G.log('Survey launch from Helio Station. Storm arrives in 15:00.', 'info');
  G.log('Objective: survey every world — Atlas 0/8.', 'info');
  return G;
}

let G = createGame();

// ---- deterministic screenshot states (?shot=start|play|discovery|end) ----
function applyShot(shot) {
  // Snap the camera to the ship at the end of every branch: the shot
  // states place the ship far from the spawn camera, and the eased
  // camera was still travelling when the screenshot was taken (the
  // ship was off-frame in 'discovery').
  const snapCamera = () => { G.camera.x = G.ship.x; G.camera.y = G.ship.y; };
  if (shot === 'start') {
    G.state = 'title';
    snapCamera();
    return;
  }
  if (shot === 'play') {
    G.state = 'playing';
    // Staged mid-survey approach on Korvac — parked where NOTHING can
    // move the ship, so the shot is identical whenever it is taken:
    // (560,420) is 420 px from Korvac (outside its 390 pull range),
    // outside every other well, out of the belt band and clear of every
    // rock, with zero velocity. The old spot (820,300) sat inside
    // Korvac's pull with an inward drift: gravity dragged the ship into
    // the planet in ~2 s and the hero screenshot showed a red
    // "Impact with KORVAC: hull -13" line with HULL 75/100.
    G.ship.x = 560; G.ship.y = 420;
    G.ship.vx = 0; G.ship.vy = 0;
    G.res.fuel = 62; G.res.hull = 100; G.res.salvage = 34;
    G.res.cargo = { Titanium: 6, 'Water Ice': 4 };
    G.system.planets.find((p) => p.id === 'cinder').surveyed = true;
    G.system.planets.find((p) => p.id === 'thalea').surveyed = true;
    G.discoveries = 2;
    G.time = 214;
    G.hazards.storm = 686;
    G.log('Surveyed: CINDER — Titanium secured, +16 salvage.', 'gold');
    G.log('Surveyed: THALEA — Water Ice secured, +20 salvage.', 'gold');
    G.log('Mined ice asteroid: fuel +25.', 'info');
    G.log('Scan: KORVAC — Helium-3, richness 4/5.', 'info');
    G.log('Objective: survey KORVAC — Atlas 3/8.', 'info');
    // A frozen banner: the shot must look identical every time it loads,
    // so the banner is pinned far into the future instead of expiring.
    G.banner('THALEA SURVEYED', 'Water Ice · richness 3/5 · Atlas 3/8', 99999);
    snapCamera();
    return;
  }
  if (shot === 'discovery') {
    G.state = 'playing';
    // Same staged-state trap as 'play' (fixed the same way): the old
    // spot (-920,560) sat 85 px from Vesk — inside its 220 pull range
    // and its survey ring — so gravity dragged the ship into Vesk and
    // the screenshot showed TWO red "Impact with VESK" lines with HULL
    // 79/100. Now parked at (-700,620): 280 px from Vesk (outside its
    // pull range), outside every other well and the belt, zero velocity
    // — the scene is frozen, hull stays 100, no red log lines.
    G.ship.x = -700; G.ship.y = 620;
    G.ship.vx = 0; G.ship.vy = 0;
    G.res.fuel = 48; G.res.hull = 100; G.res.salvage = 71;
    G.res.cargo = { Titanium: 6, 'Water Ice': 9, Crystals: 6 };
    for (const id of ['cinder', 'thalea', 'korvac']) {
      G.system.planets.find((p) => p.id === id).surveyed = true;
    }
    const vesk = G.system.planets.find((p) => p.id === 'vesk');
    vesk.surveyed = true;
    G.system.planets.find((p) => p.id === 'aurora').revealed = true;
    G.discoveries = 4;
    G.time = 480;
    G.hazards.storm = 420;
    G.log('Surveyed: VESK — Crystals secured, +24 salvage.', 'gold');
    G.log('ALIEN BEACON on VESK — a hidden world, AURORA, appears on the chart!', 'gold');
    G.banner('ALIEN BEACON', 'Hidden world AURORA revealed — richest find in the Reach', 99999);
    snapCamera();
    return;
  }
  if (shot === 'end') {
    for (const p of G.system.planets) p.surveyed = true;
    G.system.planets.find((p) => p.id === 'aurora').revealed = true;
    G.scan.beltDone = true;
    G.discoveries = 7; // max discoverable: 6 worlds + belt (Helio is pre-charted)
    G.res.salvage = 148;
    G.res.fuel = 41;
    G.res.hull = 76;
    G.ship.docked = true;
    G.state = 'win';
    G.finalStats = { timeLeft: 312, salvage: 148, discoveries: 7, hull: 76, fuel: 41 };
    G.finalScore = 312 * 2 + 148 + 7 * 25;
    G.bestAtlas = 8;
    // The HUD clock must match the win panel's "Time to spare 5:12":
    // the storm was left at its 15:00 initial value here.
    G.hazards.storm = 312;
    snapCamera();
  }
}

// ---- input ----
function recomputeThrust() {
  const k = G.input.keys;
  let x = 0;
  let y = 0;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  G.input.thrustX = x;
  G.input.thrustY = y;
}

function startGame() {
  if (G.state !== 'title') return;
  ensureAudio(G.audioState);
  startPad(G.audioState);
  G.state = 'playing';
  G.log('Engines hot. Survey the Reach.', 'info');
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  ensureAudio(G.audioState);
  const k = e.code;
  if (k === 'Enter') {
    if (G.state === 'title') startGame();
    return;
  }
  if (k === 'KeyR') {
    G = createGame();
    applyShot(SHOT);
    // createGame resets the view to 1280x720; re-apply the real window
    // size or the HUD would lay out for the wrong viewport after restart.
    resize();
    return;
  }
  if (k === 'KeyU') {
    setMuted(G.audioState, !G.audioState.muted);
    G.log(G.audioState.muted ? 'Sound muted.' : 'Sound on.', 'info');
    return;
  }
  if (k === 'KeyP') {
    if (G.state === 'playing') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'playing';
    return;
  }
  if (k === 'KeyM' || k === 'Tab') {
    if (G.state === 'playing' || G.chartOpen) G.chartOpen = !G.chartOpen;
    return;
  }
  if (k === 'KeyE') { G.input.eHeld = true; return; }
  if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') {
    buyUpgrade(G, ['tank', 'scanner', 'shield'][Number(k.slice(-1)) - 1]);
    return;
  }
  G.input.keys.add(k);
  recomputeThrust();
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyE') { G.input.eHeld = false; return; }
  G.input.keys.delete(e.code);
  recomputeThrust();
});

canvas.addEventListener('mousedown', (e) => {
  ensureAudio(G.audioState);
  if (G.state === 'title') { startGame(); return; }
  if (G.state !== 'playing' || G.chartOpen) return;
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const wx = sx + G.camera.x - G.view.w / 2;
  const wy = sy + G.camera.y - G.view.h / 2;
  firePulse(G, wx, wy);
});

// ---- resize ----
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  G.view.w = window.innerWidth;
  G.view.h = window.innerHeight;
  canvas.width = Math.round(G.view.w * dpr);
  canvas.height = Math.round(G.view.h * dpr);
  canvas.style.width = `${G.view.w}px`;
  canvas.style.height = `${G.view.h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- update ----
function update(dt) {
  G.time += dt;
  updateShip(G, dt);
  updateScan(G, dt);
  updateHazards(G, dt);
  updateParticles(G, dt);
  if (G.input.eHeld && G.state === 'playing') {
    G.holdHint = holdAction(G, dt);
  } else {
    G.holdHint = null;
  }
  // Camera eases toward the ship.
  G.camera.x += (G.ship.x - G.camera.x) * Math.min(1, dt * 4);
  G.camera.y += (G.ship.y - G.camera.y) * Math.min(1, dt * 4);
  // Thrust noise only once an AudioContext exists (created by a user
  // gesture); calling setThrust earlier would create the context
  // without a gesture and trip the autoplay warning.
  if (G.audioState.ctx) setThrust(G.audioState, G.ship.thrusting && G.state === 'playing' ? 1 : 0);
}

// ---- render ----
function render() {
  const W = G.view.w;
  const H = G.view.h;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, W, H);
  const shake = shakeOffset(G, G.time);
  const camX = G.camera.x + shake.x;
  const camY = G.camera.y + shake.y;

  // Parallax starfield: three layers, nearer layers move faster.
  for (const s of G.system.stars) {
    const f = 0.15 + s.layer * 0.25;
    const spanX = W + 80;
    const spanY = H + 80;
    const px = (((s.x - camX * f) % spanX) + spanX) % spanX - 40;
    const py = (((s.y - camY * f) % spanY) + spanY) % spanY - 40;
    const tw = 0.55 + 0.45 * Math.sin(G.time * 1.5 + s.twinkle);
    ctx.globalAlpha = tw * (1 - s.layer * 0.25);
    ctx.fillStyle = '#dfe6f2';
    ctx.fillRect(px, py, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(W / 2 - camX, H / 2 - camY);

  // Asteroid belt band.
  const b = G.system.belt;
  ctx.strokeStyle = 'rgba(170, 175, 190, 0.10)';
  ctx.lineWidth = b.width;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;

  // Asteroids.
  for (const a of G.system.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = a.ice ? '#9fc8d8' : '#8a8f98';
    ctx.beginPath();
    ctx.arc(0, 0, a.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.3, -a.r * 0.2, a.r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Planets.
  for (const p of visiblePlanets(G.system)) {
    // Gravity well hint ring.
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 2, 0, Math.PI * 2);
    ctx.stroke();
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.6, p.x, p.y, p.r * 2.2);
    glow.addColorStop(0, p.atmosphere);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    if (p.kind === 'gas') {
      // Gas giant bands.
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = -2; i <= 2; i++) ctx.fillRect(p.x - p.r, p.y + i * p.r * 0.36, p.r * 2, p.r * 0.14);
      ctx.restore();
    }
    if (p.kind === 'station') {
      ctx.strokeStyle = '#e8eef8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#e8eef8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.kind === 'wreck') {
      ctx.fillStyle = '#d8cfb8';
      ctx.fillRect(p.x - p.r, p.y - 6, p.r * 2, 12);
      ctx.fillStyle = Math.sin(G.time * 4) > 0 ? '#ff5a4a' : '#7a2a22';
      ctx.beginPath();
      ctx.arc(p.x + p.r * 0.5, p.y - 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Survey ring for unsurveyed worlds.
    if (!p.surveyed && p.id !== 'helio') {
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.55)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 70, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Flare-risk zone around Korvac during a flare.
    if (p.flareRisk && G.hazards.flarePhase !== 'idle') {
      ctx.strokeStyle = 'rgba(255, 90, 70, 0.6)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // (Name labels are drawn in a second pass after the ship — see below.)
  }

  // Scan pulse ring.
  if (G.scan.pulse) {
    ctx.strokeStyle = `rgba(255, 215, 106, ${1 - G.scan.pulse.r / G.scan.pulse.max})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(G.scan.pulse.x, G.scan.pulse.y, G.scan.pulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  drawSurveyRing(ctx, G);
  drawParticles(ctx, G);

  // Ship: distinct dart silhouette, nose along velocity.
  const ship = G.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 8;
    ctx.fillStyle = '#ffb060';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f2f5fa';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Planet name labels, in a second pass AFTER the ship so a label is
  // never covered by the ship sprite: when docked, the ship sits at
  // (0,-62) — exactly where HELIO STATION's label hangs (0,-58) — and
  // the sprite covered the middle of the text ("HELIO⚪TATION").
  // Labels stay hidden on the title screen (the panel already covers
  // the centre and the labels bled through its text) and when the label
  // would land on a screen-space HUD panel: a world-space label over
  // the discovery log or the cargo line reads as text on text —
  // CINDER's label sat on the log every time the ship docked at Helio,
  // the camera putting Cinder behind the log panel.
  if (G.state !== 'title') {
    for (const p of visiblePlanets(G.system)) {
      const lsx = p.x - camX + W / 2;
      const lsy = p.y - p.r - 12 - camY + H / 2;
      const onHUD = lsy < 125
        || (lsx > W - 345 && lsy > 70 && lsy < 365) // discovery log
        || (lsx > W - 245 && lsy > H - 203) // minimap
        || (lsx < 385 && lsy > H - 193); // context hint
      if (!onHUD) {
        ctx.fillStyle = p.surveyed ? '#8fe8a8' : '#fff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.name, p.x, p.y - p.r - 12);
      }
    }
    ctx.textAlign = 'left';
  }

  ctx.restore();

  // ---- screen-space UI ----
  if (G.state === 'title') { drawTitle(ctx, G); return; }
  drawHUD(ctx, G);
  if (G.chartOpen) drawStarChart(ctx, G);
  else if (G.state === 'paused') drawPaused(ctx, G);
  else if (G.state === 'win') drawWin(ctx, G);
  else if (G.state === 'lose') drawLose(ctx, G);
}

// ---- fixed-timestep loop ----
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (G.state === 'playing' && !G.chartOpen) {
    if (G.hitStop > 0) {
      G.hitStop -= dt;
    } else {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        update(STEP);
        acc -= STEP;
        steps++;
      }
      if (steps === 5) acc = 0;
    }
  }
  render();
  requestAnimationFrame(frame);
}

applyShot(SHOT);
requestAnimationFrame(frame);
