// resources.js — fuel, hull, salvage, cargo, and the station economy.
// Fuel is the game's central decision: every burn spends it, and the
// only ways back are ice mining, gas scooping, or paying salvage at
// Helio Station. Hull is the second clock: hits and flares eat it.

export function createResources() {
  return {
    fuel: 100,
    fuelMax: 100,
    hull: 100,
    hullMax: 100,
    salvage: 0,
    cargo: {}, // resource name -> units
  };
}

export function createUpgrades() {
  return { tank: false, scanner: false, shield: false };
}

export const UPGRADES = [
  { key: '1', id: 'tank', name: 'Tank +40', cost: 60, desc: 'Max fuel +40, refilled +40.' },
  { key: '2', id: 'scanner', name: 'Scanner Mk II', cost: 50, desc: 'Scan range x2, richness shown on the chart.' },
  { key: '3', id: 'shield', name: 'Shield', cost: 80, desc: 'Flare and asteroid damage halved.' },
];

// Hull damage, with the shield halving it. Returns true if the ship died.
// Any real hit also freezes the simulation for one hit-stop beat (0.06 s),
// so impacts read instead of sliding past.
export function damageHull(G, amount, cause) {
  let dmg = amount;
  if (G.upgrades.shield) dmg = Math.max(1, Math.round(dmg / 2));
  G.res.hull = Math.max(0, G.res.hull - dmg);
  G.hitStop = 0.06;
  G.log(`${cause}: hull -${dmg}.`, 'red');
  if (G.res.hull <= 0) {
    G.lose(`Hull destroyed — ${cause.toLowerCase()}.`);
    return true;
  }
  return false;
}

// Hold-E context actions. One of these runs each frame while E is held:
// docked refuel (costs salvage), ice mining, or gas scooping at Korvac.
export function holdAction(G, dt) {
  const ship = G.ship;
  if (ship.docked) return refuelAtStation(G, dt);
  // Ice mining: near a live ice asteroid.
  for (const a of G.system.asteroids) {
    if (!a.ice || a.amount <= 0) continue;
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < a.r + 60) {
      const gain = Math.min(25 * dt, a.amount, G.res.fuelMax - G.res.fuel);
      if (gain > 0) {
        G.res.fuel += gain;
        a.amount -= gain;
        if (a.amount <= 0) {
          a.ice = false;
          G.log('Ice asteroid mined dry.', 'info');
        }
        return 'Mining ice… +fuel';
      }
      return 'Tank full';
    }
  }
  // Gas scooping: inside Korvac's scoop zone.
  const korvac = G.system.planets.find((p) => p.id === 'korvac');
  const kd = Math.hypot(ship.x - korvac.x, ship.y - korvac.y);
  if (kd < korvac.r + 90) {
    const gain = Math.min(40 * dt, G.res.fuelMax - G.res.fuel);
    if (gain > 0) {
      G.res.fuel += gain;
      return 'Scooping Helium-3… +fuel';
    }
    return 'Tank full';
  }
  return null;
}

function refuelAtStation(G, dt) {
  // 20 fuel/s, paid in salvage: 1 salvage per 8 fuel.
  const want = Math.min(20 * dt, G.res.fuelMax - G.res.fuel);
  if (want <= 0) return 'Tank full';
  const cost = (want / 8);
  if (G.res.salvage < cost) {
    if (!G._refuelWarned) {
      G._refuelWarned = true;
      G.log('Not enough salvage to buy fuel at the station.', 'red');
    }
    return 'Need salvage for fuel';
  }
  G.res.salvage -= cost;
  G.res.fuel += want;
  G._refuelWarned = false;
  return 'Refuelling at Helio… -salvage';
}

// Buy an upgrade while docked. Keys 1-3 at the station.
export function buyUpgrade(G, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return;
  if (!G.ship.docked) {
    G.log('Upgrades are only sold docked at Helio Station.', 'info');
    return;
  }
  if (G.upgrades[id]) {
    G.log(`${up.name} already installed.`, 'info');
    return;
  }
  if (G.res.salvage < up.cost) {
    G.log(`Not enough salvage for ${up.name} (${up.cost} needed).`, 'red');
    return;
  }
  G.res.salvage -= up.cost;
  G.upgrades[id] = true;
  if (id === 'tank') {
    G.res.fuelMax += 40;
    G.res.fuel = Math.min(G.res.fuelMax, G.res.fuel + 40);
  }
  G.log(`${up.name} installed. ${up.desc}`, 'gold');
  G.audio.playChime();
}

// Estimated fuel to fly home in a straight line — shown as the
// return margin so the pilot can see the point of no return.
export function returnMargin(G) {
  const helio = G.system.planets[0];
  const d = Math.hypot(G.ship.x - helio.x, G.ship.y - helio.y);
  return Math.ceil(d * 0.02);
}
