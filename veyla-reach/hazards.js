// hazards.js — the storm clock, solar flares, and asteroid impacts.
// The storm arrives at 0:00. Flares come every ~90 s with a 10 s
// warning: shelter inside a planet's survey ring or stay docked, or
// the hull pays. The belt rocks drift and hurt when they hit.
import { damageHull } from './resources.js';
import { addTrauma, spawnBurst } from './particles.js';

export const STORM_SECONDS = 900; // 15:00 mission clock
const FLARE_INTERVAL = 90;
const FLARE_WARNING = 10;
const FLARE_ACTIVE = 6;
const FLARE_DAMAGE = 15;

export function createHazards() {
  return {
    storm: STORM_SECONDS,
    flareNext: 80, // first flare 80 s in, then every 90 s
    flarePhase: 'idle', // idle | warning | active
    flareT: 0,
    warned: false,
  };
}

// Called once when the ship docks. A complete Atlas + docking home
// before the storm is the win.
export function onDocked(G) {
  if (G.atlasDone()) {
    G.win();
  }
}

export function updateHazards(G, dt) {
  const h = G.hazards;

  // --- the storm clock always runs while playing ---
  h.storm -= dt;
  if (h.storm <= 0) {
    h.storm = 0;
    if (!G.atlasDone() || !G.ship.docked) {
      G.lose('The solar storm arrived with the Atlas incomplete.');
    }
    return;
  }

  // --- solar flare schedule ---
  if (h.flarePhase === 'idle') {
    h.flareNext -= dt;
    if (h.flareNext <= FLARE_WARNING) {
      h.flarePhase = 'warning';
      h.flareT = FLARE_WARNING;
      G.log('SOLAR FLARE INCOMING — shelter near a planet or dock!', 'red');
      G.banner('SOLAR FLARE INCOMING', 'Shelter within a planet ring or dock at Helio', 3);
      G.audio.playAlarm();
    }
  } else if (h.flarePhase === 'warning') {
    h.flareT -= dt;
    if (h.flareT <= 0) {
      h.flarePhase = 'active';
      h.flareT = FLARE_ACTIVE;
      G.log('Solar flare hits the Reach!', 'red');
      addTrauma(G, 0.4);
      if (!sheltered(G)) {
        damageHull(G, FLARE_DAMAGE, 'Solar flare');
      } else {
        G.log('Sheltered from the flare.', 'info');
      }
      // Korvac's flare-risk zone: scooping there during a flare hurts extra.
      const korvac = G.system.planets.find((p) => p.id === 'korvac');
      const kd = Math.hypot(G.ship.x - korvac.x, G.ship.y - korvac.y);
      if (kd < korvac.r + 150 && !sheltered(G)) {
        damageHull(G, 10, 'Flare surge near Korvac');
      }
    }
  } else if (h.flarePhase === 'active') {
    h.flareT -= dt;
    if (h.flareT <= 0) {
      h.flarePhase = 'idle';
      h.flareNext = FLARE_INTERVAL;
    }
  }

  // --- drifting asteroids: move, spin, and hurt on impact ---
  for (const a of G.system.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    // Keep the belt populated: a rock that drifts far out is nudged
    // back toward the belt centre instead of wandering off forever.
    const beltD = Math.hypot(a.x - G.system.belt.x, a.y - G.system.belt.y);
    if (beltD > G.system.belt.radius + 600) {
      a.vx += ((G.system.belt.x - a.x) / beltD) * 20 * dt;
      a.vy += ((G.system.belt.y - a.y) / beltD) * 20 * dt;
    }
    const dx = G.ship.x - a.x;
    const dy = G.ship.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const min = a.r + G.ship.radius;
    if (d < min && !G.ship.docked) {
      const nx = dx / d;
      const ny = dy / d;
      const impact = Math.abs(G.ship.vx * nx + G.ship.vy * ny);
      G.ship.x = a.x + nx * min;
      G.ship.y = a.y + ny * min;
      const dot = G.ship.vx * nx + G.ship.vy * ny;
      if (dot < 0) {
        G.ship.vx -= 1.6 * dot * nx;
        G.ship.vy -= 1.6 * dot * ny;
      }
      if (impact > 50) {
        const dmg = Math.min(25, Math.round(impact * 0.06));
        damageHull(G, dmg, 'Asteroid impact');
        spawnBurst(G, G.ship.x, G.ship.y, '#c9c9c9', 12);
        addTrauma(G, 0.45);
        G.audio.playThud();
      }
    }
  }
}

// Sheltered: docked, or inside any visible planet's survey ring
// (planet radius + 70 — the dashed circle the player can SEE).
// The old rule was 1.5x radius, which did not match the banner's
// "shelter within a planet ring": for small Meridian (r 30) the safe
// band was 42-45 px wide — 3 px — and a pilot sitting inside the
// dashed ring still took full flare damage. The ring is the rule now.
export function sheltered(G) {
  if (G.ship.docked) return true;
  for (const p of G.system.planets) {
    if (p.hidden && !p.revealed) continue;
    const d = Math.hypot(G.ship.x - p.x, G.ship.y - p.y);
    if (d < p.r + 70) return true;
  }
  return false;
}
