// scan.js — surveying, scan pulses, discoveries, and the alien beacon.
// A survey finishes by dwelling inside a world's survey ring for 1.5 s.
// The Atlas has 8 entries: Helio (charted at launch), Cinder, Thalea,
// Korvac, Vesk, the Meridian wreck, the asteroid belt, and Aurora —
// the hidden world the VESK beacon reveals.
import { spawnBurst } from './particles.js';

export const ATLAS_TOTAL = 8;
const SURVEY_TIME = 1.5;
const SURVEY_RING = 70; // extra radius beyond a planet's edge

export function createScan() {
  return {
    target: null, // planet or belt object currently being surveyed
    progress: 0,
    pulse: null, // {x, y, r, max} expanding scan ring
    pulseCooldown: 0,
    pulseRange: 320,
  };
}

// The eight Atlas entries, in chart order, with their survey state.
export function atlasEntries(G) {
  const byId = (id) => G.system.planets.find((p) => p.id === id);
  return [
    { id: 'helio', name: 'HELIO STATION', done: true },
    { id: 'cinder', name: 'CINDER', done: byId('cinder').surveyed },
    { id: 'thalea', name: 'THALEA', done: byId('thalea').surveyed },
    { id: 'korvac', name: 'KORVAC', done: byId('korvac').surveyed },
    { id: 'vesk', name: 'VESK', done: byId('vesk').surveyed },
    { id: 'meridian', name: 'MERIDIAN WRECK', done: byId('meridian').surveyed },
    { id: 'belt', name: 'ASTEROID BELT', done: G.scan.beltDone === true },
    { id: 'aurora', name: 'AURORA', done: byId('aurora').surveyed, hidden: !byId('aurora').revealed },
  ];
}

export function atlasCount(G) {
  return atlasEntries(G).filter((e) => e.done).length;
}

// Click: a scan pulse that pings nearby worlds and shows their richness
// in the log. 3 s cooldown; Scanner Mk II doubles the range.
export function firePulse(G, x, y) {
  const scan = G.scan;
  if (scan.pulseCooldown > 0 || G.state !== 'playing' || G.ship.docked) return;
  scan.pulseCooldown = 3;
  const range = G.upgrades.scanner ? scan.pulseRange * 2 : scan.pulseRange;
  scan.pulse = { x, y, r: 10, max: range };
  G.audio.playPing();
  let found = 0;
  for (const p of G.system.planets) {
    if (p.hidden && !p.revealed) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < range + p.r) {
      found++;
      const rich = p.surveyed || G.upgrades.scanner
        ? ` — ${p.resource}, richness ${p.richness}/5`
        : '';
      G.log(`Scan: ${p.name}${rich}.`, 'info');
    }
  }
  if (found === 0) G.log('Scan pulse: nothing in range.', 'info');
}

export function updateScan(G, dt) {
  const scan = G.scan;
  if (scan.pulseCooldown > 0) scan.pulseCooldown -= dt;
  if (scan.pulse) {
    scan.pulse.r += 900 * dt;
    if (scan.pulse.r >= scan.pulse.max) scan.pulse = null;
  }
  if (G.state !== 'playing' || G.ship.docked) {
    scan.target = null;
    scan.progress = 0;
    return;
  }

  // Find what we are dwelling in: a planet's survey ring, or the belt.
  let target = null;
  for (const p of G.system.planets) {
    if (p.hidden && !p.revealed) continue;
    if (p.surveyed || p.id === 'helio') continue;
    const d = Math.hypot(G.ship.x - p.x, G.ship.y - p.y);
    if (d < p.r + SURVEY_RING) { target = p; break; }
  }
  if (!target && !scan.beltDone) {
    const b = G.system.belt;
    const d = Math.hypot(G.ship.x - b.x, G.ship.y - b.y);
    // The belt only counts when the ship is actually among the rocks:
    // the bare ring band passed within ~300 px of Helio, so the Atlas
    // entry completed itself in the first seconds after launch.
    const nearRock = G.system.asteroids.some(
      (a) => Math.hypot(G.ship.x - a.x, G.ship.y - a.y) < a.r + 90,
    );
    if (Math.abs(d - b.radius) < b.width / 2 + 40 && nearRock) target = { id: 'belt', name: 'ASTEROID BELT' };
  }

  if (!target) {
    scan.target = null;
    scan.progress = 0;
    return;
  }
  // Compare by id, not by object identity: the belt target is a fresh
  // object literal every frame, so an identity check reset progress
  // to 0 on every frame and the belt survey could NEVER complete —
  // Atlas 8/8 (and the win) was unreachable. Three autopilot runs
  // sat in the belt for 150 s+ each with progress stuck at 1%.
  if (!scan.target || scan.target.id !== target.id) {
    scan.target = target;
    scan.progress = 0;
  }
  scan.progress += dt;
  if (scan.progress >= SURVEY_TIME) {
    scan.target = null;
    scan.progress = 0;
    completeSurvey(G, target);
  }
}

function completeSurvey(G, target) {
  if (target.id === 'belt') {
    G.scan.beltDone = true;
    G.res.salvage += 12;
    G.log('Surveyed: ASTEROID BELT — ice and rock mapped, +12 salvage.', 'gold');
    G.banner('BELT CHARTED', 'Asteroid belt added to the Atlas', 3);
    G.audio.playChime();
    G.discoveries++;
    return;
  }

  const p = target;
  p.surveyed = true;
  const salvageGain = 8 + p.richness * 4;
  G.res.salvage += salvageGain;
  G.res.cargo[p.resource] = (G.res.cargo[p.resource] || 0) + 2 + p.richness;
  G.discoveries++;
  G.log(`Surveyed: ${p.name} — ${p.resource} secured, +${salvageGain} salvage.`, 'gold');
  G.audio.playChime();
  spawnBurst(G, p.x, p.y, '#ffd76a', 24);

  if (p.id === 'meridian') {
    G.res.fuelMax += 40;
    G.res.fuel = Math.min(G.res.fuelMax, G.res.fuel + 40);
    G.log('Meridian tanks salvaged: +40 max fuel tank.', 'gold');
    G.banner('MERIDIAN SALVAGED', 'Tank capacity +40 — the old ship still provides', 3.5);
  } else if (p.id === 'vesk' && p.beacon) {
    const aurora = G.system.planets.find((q) => q.id === 'aurora');
    aurora.revealed = true;
    G.log('ALIEN BEACON on VESK — a hidden world, AURORA, appears on the chart!', 'gold');
    G.banner('ALIEN BEACON', 'Hidden world AURORA revealed — richest find in the Reach', 4);
  } else {
    G.banner(`${p.name} SURVEYED`, `${p.resource} · richness ${p.richness}/5 · Atlas ${atlasCount(G)}/${ATLAS_TOTAL}`, 2.5);
  }

  if (atlasCount(G) >= ATLAS_TOTAL) {
    G.log('ATLAS COMPLETE — return to Helio Station and dock before the storm!', 'gold');
    G.banner('ATLAS COMPLETE', 'Return to Helio Station and dock', 4);
  }
}
