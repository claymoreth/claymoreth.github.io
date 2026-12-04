// system.js — builds the Veyla Reach: planets, asteroid belt, derelict,
// hidden world, and the seeded starfield. Fixed layout; only the belt
// rocks and the stars come from the seed, so every run looks the same
// unless ?seed=N is given.

// Small deterministic PRNG (mulberry32). Seed 1 is the default.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Gravity strength scales with planet size: pull = grav / dist^2.
// Korvac (r 78) is the heavyweight; the rest are gentle slingshots.
function gravityFor(radius) {
  return radius * radius * 900;
}

export function createSystem(seed) {
  const rng = mulberry32(seed);

  // The eight Atlas entries: Helio (charted at launch), five worlds,
  // the Meridian wreck, the belt, and Aurora once its beacon is found.
  const planets = [
    {
      id: 'helio', name: 'HELIO STATION', x: 0, y: 0, r: 46, kind: 'station',
      resource: 'Home', richness: 0, color: '#8fb8ff', atmosphere: '#3a6fd8',
      gravity: gravityFor(46), surveyed: true, desc: 'Home port. Dock to refuel and upgrade.',
    },
    {
      id: 'cinder', name: 'CINDER', x: 520, y: -260, r: 40, kind: 'rocky',
      resource: 'Titanium', richness: 2, color: '#c96a3b', atmosphere: '#7a3a1e',
      gravity: gravityFor(40), surveyed: false, desc: 'Scorched rock. Easy first survey.',
    },
    {
      id: 'thalea', name: 'THALEA', x: -480, y: -420, r: 52, kind: 'ocean',
      resource: 'Water Ice', richness: 3, color: '#3fa8c9', atmosphere: '#1d6f8f',
      gravity: gravityFor(52), surveyed: false, desc: 'Ocean world. Ice asteroids drift nearby.',
    },
    {
      id: 'korvac', name: 'KORVAC', x: 980, y: 420, r: 78, kind: 'gas',
      resource: 'Helium-3', richness: 4, color: '#d8a24a', atmosphere: '#a8762c',
      gravity: gravityFor(78), surveyed: false, flareRisk: true,
      desc: 'Gas giant. Scoop Helium-3 — and mind the flare zone.',
    },
    {
      id: 'vesk', name: 'VESK', x: -980, y: 620, r: 44, kind: 'ice',
      resource: 'Crystals', richness: 4, color: '#9fd8e8', atmosphere: '#5a9ab0',
      gravity: gravityFor(44), surveyed: false, beacon: true,
      desc: 'Frozen world. Something alien pings from its ice.',
    },
    {
      id: 'meridian', name: 'MERIDIAN WRECK', x: 420, y: 980, r: 30, kind: 'wreck',
      resource: 'Salvage', richness: 5, color: '#b8b0a0', atmosphere: '#6e685c',
      gravity: gravityFor(30), surveyed: false,
      desc: 'Lost colony ship. Her tanks still hold fuel.',
    },
    {
      id: 'aurora', name: 'AURORA', x: -300, y: -1050, r: 48, kind: 'relic',
      resource: 'Relic', richness: 5, color: '#b78fe8', atmosphere: '#7a4fc0',
      gravity: gravityFor(48), surveyed: false, hidden: true, revealed: false,
      desc: 'The hidden world. Richest find in the Reach.',
    },
  ];

  // Asteroid belt: a ring between Thalea and Korvac, centred near (250, 0).
  // Three of the eight rocks are ice — mineable fuel, the rest are hazards.
  const belt = { x: 250, y: 0, radius: 380, width: 170 };
  const asteroids = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + rng() * 0.5;
    const dist = belt.radius + (rng() - 0.5) * belt.width;
    const ice = i < 3;
    const rock = {
      x: belt.x + Math.cos(angle) * dist,
      y: belt.y + Math.sin(angle) * dist,
      r: 14 + rng() * 12,
      vx: (rng() - 0.5) * 6,
      vy: (rng() - 0.5) * 6,
      angle: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.4,
      ice,
      amount: ice ? 60 : 0,
    };
    // Guard: never spawn a rock on top of a planet or the station —
    // a collision at launch would read as a bug, not a hazard.
    const crowded = planets.some((p) => Math.hypot(rock.x - p.x, rock.y - p.y) < p.r + rock.r + 60);
    if (crowded) {
      rock.x = belt.x + Math.cos(angle + 0.6) * dist;
      rock.y = belt.y + Math.sin(angle + 0.6) * dist;
    }
    asteroids.push(rock);
  }

  // Three parallax star layers, spread over a field larger than the system.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 90 - layer * 25;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: (rng() - 0.5) * 5200,
        y: (rng() - 0.5) * 5200,
        size: 0.6 + rng() * (1.6 - layer * 0.4),
        layer,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }

  return { planets, asteroids, belt, stars, worldRadius: 1500 };
}

// Look a planet up by id; Aurora is only findable once revealed.
export function findPlanet(system, id) {
  return system.planets.find((p) => p.id === id);
}

export function visiblePlanets(system) {
  return system.planets.filter((p) => !p.hidden || p.revealed);
}
