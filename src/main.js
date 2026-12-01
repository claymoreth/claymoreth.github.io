// EMBERFALL ISLE — main.js (part 1: boot, state, loop, camera, time)
// The one loop: fixed-dt update, then render. Game state lives in one
// plain object so the screenshot poses and the debug hook can set it up.
(function () {
  'use strict';

  var CFG = window.CFG;

  function params() {
    var q = new URLSearchParams(window.location.search);
    return {
      seed: parseInt(q.get('seed') || '', 10) || CFG.DEFAULT_SEED,
      shot: q.get('shot') || null,
      debug: q.get('debug') === '1'
    };
  }

  function createGame(canvas) {
    var p = params();
    var world = window.World.generateWorld(p.seed);
    var rng = window.makeRng(p.seed + 101);
    var game = {
      canvas: canvas,
      seed: p.seed,
      world: world,
      rng: rng,
      player: window.Player.createPlayer(world.spawn),
      wolves: [],
      deer: [],
      structures: [],
      particles: [],
      floaters: [],
      toasts: [],
      day: 1,
      dayT: CFG.START_TIME,
      time: 0,            // wall-clock seconds since boot (flames, sway)
      isDay: true,
      isNight: false,
      nightAlpha: 0,
      raining: false,
      rainT: 0,
      rainDrops: [],
      wind: 0,
      score: 0,
      stats: { wood: 0, stone: 0, eaten: 0, crafted: 0, repelled: 0 },
      state: 'title',     // title | playing | paused | gameover | shot
      craftOpen: false,
      craftSel: 0,
      hotbarSel: 0,
      placing: null,
      objective: '',
      camX: 0, camY: 0,
      camFocusX: world.spawn.x, camFocusY: world.spawn.y,
      trauma: 0,
      shakeX: 0, shakeY: 0,
      _shakeT: 0,
      fishCast: null,
      shot: p.shot,
      shotReady: false,
      _prevDayT: CFG.START_TIME,
      _wolvesSpawnedTonight: 0
    };
    game.camX = clampCam(game, game.camFocusX - CFG.VIEW_W / 2);
    game.camY = clampCamY(game, game.camFocusY - CFG.VIEW_H / 2);
    // A few deer already grazing when the game opens.
    for (var i = 0; i < 3; i++) {
      var d = window.Creatures.createDeer(
        world.spawn.x + rng.range(-260, 260),
        world.spawn.y + rng.range(-200, 200), rng.ai);
      d.home = { x: world.spawn.x, y: world.spawn.y };
      if (window.World.isWalkable(world, d.x, d.y)) game.deer.push(d);
    }
    return game;
  }

  function clampCam(game, x) {
    var max = Math.max(0, game.world.w - CFG.VIEW_W);
    return Math.max(0, Math.min(max, x));
  }
  function clampCamY(game, y) {
    var max = Math.max(0, game.world.h - CFG.VIEW_H);
    return Math.max(0, Math.min(max, y));
  }

  // Camera: deadzone + look-ahead, exponential smoothing (frame-rate
  // independent), view clamped to the island, trauma shake added last.
  function updateCamera(game, dt) {
    var p = game.player;
    var fx = game.camFocusX, fy = game.camFocusY;
    var dx = p.x - fx, dy = p.y - fy;
    if (Math.abs(dx) > CFG.CAM_DEADZONE_X) {
      fx += (Math.abs(dx) - CFG.CAM_DEADZONE_X) * (dx > 0 ? 1 : -1);
    }
    if (Math.abs(dy) > CFG.CAM_DEADZONE_Y) {
      fy += (Math.abs(dy) - CFG.CAM_DEADZONE_Y) * (dy > 0 ? 1 : -1);
    }
    game.camFocusX = fx;
    game.camFocusY = fy;
    var leadX = 0, leadY = 0;
    var vl = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (vl > 10) {
      leadX = p.vx / vl * CFG.CAM_LOOKAHEAD;
      leadY = p.vy / vl * CFG.CAM_LOOKAHEAD;
    }
    var tx = fx + leadX - CFG.VIEW_W / 2;
    var ty = fy + leadY - CFG.VIEW_H / 2;
    var t = 1 - Math.exp(-CFG.CAM_RATE * dt);
    game.camX = clampCam(game, game.camX + (tx - game.camX) * t);
    game.camY = clampCamY(game, game.camY + (ty - game.camY) * t);
    // Trauma shake: summed sines under a decaying trauma value, written
    // to the camera offset only — never to the simulation.
    game._shakeT += dt * 30;
    if (game.trauma > 0) {
      game.trauma = Math.max(0, game.trauma - CFG.SHAKE_DECAY * dt);
      var sh = game.trauma * game.trauma;
      game.shakeX = 12 * sh * Math.sin(game._shakeT * 1.7);
      game.shakeY = 8 * sh * Math.sin(game._shakeT * 2.3);
      if (game.trauma === 0) { game.shakeX = 0; game.shakeY = 0; }
    }
  }

  function addTrauma(game, amount) {
    game.trauma = Math.min(1, game.trauma + amount);
  }

  // Day/night: dayT runs 0..1 over DAY_LENGTH seconds. The first
  // DAY_FRACTION is day; the rest is night, with dawn/dusk ramps.
  function updateTime(game, dt) {
    var prev = game.dayT;
    game.dayT += dt / CFG.DAY_LENGTH;
    if (game.dayT >= 1) {
      game.dayT -= 1;
      game.day += 1;
      onDawn(game);
    }
    var wasDay = game.isDay;
    game.isDay = game.dayT < CFG.DAY_FRACTION;
    game.isNight = !game.isDay;
    // nightAlpha: 0 in full day, ramping across the dusk/dawn edges.
    var duskStart = CFG.DAY_FRACTION - CFG.DAWN_FRACTION;
    var dawnEnd = CFG.DAWN_FRACTION;
    if (game.dayT < dawnEnd) game.nightAlpha = 1 - game.dayT / dawnEnd;
    else if (game.dayT < duskStart) game.nightAlpha = 0;
    else if (game.dayT < CFG.DAY_FRACTION) game.nightAlpha = (game.dayT - duskStart) / CFG.DAWN_FRACTION;
    else game.nightAlpha = 1;
    if (wasDay && !game.isDay) onNightfall(game);
    game._prevDayT = prev;
  }

  function onNightfall(game) {
    game._wolvesSpawnedTonight = 0;
    window.AudioSys.play('night');
    toast(game, 'Night falls — the wolves are hunting', '#ffb0a0');
    spawnWolves(game);
    maybeStartRain(game);
  }

  function onDawn(game) {
    window.AudioSys.play('day');
    game.score += CFG.SCORE_DAY;
    toast(game, 'Day ' + game.day + ' — you survived the night  (+' + CFG.SCORE_DAY + ')', '#bfe8a8');
    // Top the deer back up to three.
    while (game.deer.length < 3) {
      var d = window.Creatures.createDeer(
        game.world.spawn.x + game.rng.range(-260, 260),
        game.world.spawn.y + game.rng.range(-200, 200), game.rng.ai);
      d.home = { x: game.world.spawn.x, y: game.world.spawn.y };
      if (window.World.isWalkable(game.world, d.x, d.y)) game.deer.push(d);
      else break;
    }
  }

  function spawnWolves(game) {
    var want = Math.min(1 + (game.day - 1) * CFG.WOLF_SPAWN_PER_DAY, CFG.WOLF_MAX);
    var alive = 0;
    for (var i = 0; i < game.wolves.length; i++) if (!game.wolves[i].dead) alive++;
    var toSpawn = Math.max(0, want - alive);
    var spawned = 0, tries = 0;
    while (spawned < toSpawn && tries < 60) {
      tries++;
      var a = game.rng.next() * Math.PI * 2;
      var r = game.rng.range(320, 460);
      var x = game.player.x + Math.cos(a) * r;
      var y = game.player.y + Math.sin(a) * r;
      if (x < 40 || y < 40 || x > game.world.w - 40 || y > game.world.h - 40) continue;
      if (!window.World.isWalkable(game.world, x, y)) continue;
      var w = window.Creatures.createWolf(x, y, game.rng.ai);
      w.home = { x: game.world.spawn.x, y: game.world.spawn.y };
      game.wolves.push(w);
      spawned++;
    }
    if (spawned > 0) window.AudioSys.play('howl');
    game._wolvesSpawnedTonight = spawned;
  }

  function maybeStartRain(game) {
    if (game.rng.weather.chance(CFG.RAIN_CHANCE)) {
      game.raining = true;
      game.rainT = game.rng.weather.range(CFG.RAIN_MIN, CFG.RAIN_MAX);
      game.wind = game.rng.weather.range(-CFG.WIND_MAX, CFG.WIND_MAX);
      game.rainDrops = [];
      for (var i = 0; i < 90; i++) {
        game.rainDrops.push({
          x: game.rng.weather.range(0, CFG.VIEW_W),
          y: game.rng.weather.range(0, CFG.VIEW_H)
        });
      }
      window.AudioSys.setRain(0.7);
    }
  }

  function updateWeather(game, dt) {
    if (!game.raining) return;
    game.rainT -= dt;
    for (var i = 0; i < game.rainDrops.length; i++) {
      var d = game.rainDrops[i];
      d.y += 520 * dt;
      d.x += game.wind * dt;
      if (d.y > CFG.VIEW_H + 16) {
        d.y = -16;
        d.x = game.rng.weather.range(0, CFG.VIEW_W);
      }
      if (d.x < -20) d.x = CFG.VIEW_W + 10;
      if (d.x > CFG.VIEW_W + 20) d.x = -10;
    }
    if (game.rainT <= 0) {
      game.raining = false;
      window.AudioSys.setRain(0);
    }
  }

  function toast(game, text, color) {
    game.toasts.push({ text: text, color: color || '#fff', life: 3 });
    if (game.toasts.length > 3) game.toasts.shift();
  }

  function floater(game, x, y, text, color) {
    game.floaters.push({ x: x, y: y, text: text, color: color, life: 1.2 });
  }

  function burst(game, x, y, color, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = game.rng.fx.next() * Math.PI * 2;
      var v = game.rng.fx.range(speed * 0.4, speed);
      game.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
        life: game.rng.fx.range(0.3, 0.7), maxLife: 0.7,
        color: color, size: game.rng.fx.range(2, 4.5)
      });
    }
  }

  function updateParticles(game, dt) {
    for (var i = game.particles.length - 1; i >= 0; i--) {
      var pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 90 * dt; // light gravity on chips
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
    for (var j = game.floaters.length - 1; j >= 0; j--) {
      var f = game.floaters[j];
      f.y -= 22 * dt;
      f.life -= dt;
      if (f.life <= 0) game.floaters.splice(j, 1);
    }
    for (var k = game.toasts.length - 1; k >= 0; k--) {
      game.toasts[k].life -= dt;
      if (game.toasts[k].life <= 0) game.toasts.splice(k, 1);
    }
    // Campfire embers rise while a fire burns.
    for (var s = 0; s < game.structures.length; s++) {
      var st = game.structures[s];
      if (st.kind !== 'campfire') continue;
      if (game.rng.fx.chance(dt * 6)) {
        game.particles.push({
          x: st.x + game.rng.fx.range(-6, 6), y: st.y - 6,
          vx: game.rng.fx.range(-6, 6), vy: game.rng.fx.range(-34, -20),
          life: game.rng.fx.range(0.5, 1.1), maxLife: 1.1,
          color: game.rng.fx.pick(['#f2a13c', '#e07830', '#f2c14e']), size: 2.5
        });
      }
    }
  }

  window.MainParts = {
    params: params, createGame: createGame,
    updateCamera: updateCamera, addTrauma: addTrauma,
    updateTime: updateTime, updateWeather: updateWeather,
    updateParticles: updateParticles,
    toast: toast, floater: floater, burst: burst,
    spawnWolves: spawnWolves
  };
})();

// ---- part 2: actions, combat, crafting, creatures, render dispatch, boot ----

function canWalkFor(game, x, y, r) {
  if (!window.World.circleWalkable(game.world, x, y, r)) return false;
  if (window.Craft.blockedByStructures(game.structures, x, y, r)) return false;
  return true;
}

// Mouse click in the world: gather the nearest node, attack the nearest
// wolf, start fishing, or place the ghost structure — whichever the click
// means. The target must be within the player's reach; the click point
// only picks WHICH target when several are near.
function handleAttack(game) {
  var p = game.player;
  var input = game.input;
  if (p.dead) return;
  var wx = input.mouseX + game.camX + (game.shakeX || 0);
  var wy = input.mouseY + game.camY + (game.shakeY || 0);

  // Placing a structure is not a swing: it must never be blocked by the
  // gather swing cooldown.
  if (game.placing) { tryPlace(game, wx, wy); return; }
  if (p.swingCd > 0) return;

  // Fishing: clicking shallow water near a fish spot casts a line.
  if (window.World.tileAt(game.world, wx, wy) <= 1) {
    var spot = window.Items.nearestFishSpot(game.world, p.x, p.y, CFG.REACH);
    if (spot) {
      var ds = Math.hypot(spot.x - wx, spot.y - wy);
      if (ds < 90) {
        p.fishing = CFG.FISH_TIME;
        p.fishSpot = spot;
        window.AudioSys.play('splash');
        return;
      }
    }
  }

  // Nearest wolf in reach, nearest the CLICK point (the player clicks
  // what they want to hit; the nearest-to-player node was the wrong tree
  // whenever nodes clustered).
  var bestWolf = null, bestWD = 70 * 70;
  for (var i = 0; i < game.wolves.length; i++) {
    var w = game.wolves[i];
    if (w.dead) continue;
    var dp = Math.hypot(w.x - p.x, w.y - p.y);
    if (dp > CFG.REACH + 20) continue;
    var dc = Math.hypot(w.x - wx, w.y - wy);
    if (dc < bestWD) { bestWD = dc; bestWolf = w; }
  }
  // Nearest living node in reach, nearest the click point.
  var node = null, bestND = 70 * 70;
  for (var n = 0; n < game.world.nodes.length; n++) {
    var nd = game.world.nodes[n];
    if (!nd.alive) continue;
    if (Math.hypot(nd.x - p.x, nd.y - p.y) > CFG.REACH) continue;
    var nc = Math.hypot(nd.x - wx, nd.y - wy);
    if (nc < bestND) { bestND = nc; node = nd; }
  }
  var nodeClickD = node ? Math.hypot(node.x - wx, node.y - wy) : 1e9;
  var wolfClickD = bestWolf ? Math.hypot(bestWolf.x - wx, bestWolf.y - wy) : 1e9;

  p.swingCd = window.Player.swingInterval(p);
  p.swingAnim = 0.28;
  if (bestWolf && wolfClickD <= nodeClickD) {
    attackWolf(game, bestWolf);
    return;
  }
  if (node && nodeClickD < 70) {
    var drop = window.Items.hitNode(node);
    if (drop) {
      window.AudioSys.play(node.kind === 'rock' ? 'rock' : 'chop');
      window.MainParts.burst(game, node.x, node.y - 8,
        node.kind === 'tree' ? '#5cb050' : node.kind === 'rock' ? '#9a9a92' : '#d23c3c',
        8, 90);
      if (drop.broke) {
        window.AudioSys.play('pickup');
        if (drop.wood) { p.inv.wood += drop.wood; game.stats.wood += drop.wood; game.score += CFG.SCORE_GATHER * drop.wood; window.MainParts.floater(game, node.x, node.y - 30, '+' + drop.wood + ' Wood', '#f2c14e'); }
        if (drop.stone) { p.inv.stone += drop.stone; game.stats.stone += drop.stone; game.score += CFG.SCORE_GATHER * drop.stone; window.MainParts.floater(game, node.x, node.y - 30, '+' + drop.stone + ' Stone', '#d8d8c8'); }
        if (drop.berry) { p.inv.berry += drop.berry; game.score += CFG.SCORE_GATHER * drop.berry; window.MainParts.floater(game, node.x, node.y - 30, '+' + drop.berry + ' Berry', '#e8a0e8'); }
        updateObjective(game);
      }
    }
    return;
  }
  // Whiff: a swing at the air. Nothing breaks, nothing sounds.
}

function attackWolf(game, w) {
  var p = game.player;
  var dmg = p.tools.axe ? 12 : 6;
  w.hp -= dmg;
  // Knockback away from the player.
  var dx = w.x - p.x, dy = w.y - p.y;
  var l = Math.sqrt(dx * dx + dy * dy) || 1;
  var nx = w.x + dx / l * 26, ny = w.y + dy / l * 26;
  if (canWalkFor(game, nx, w.y, 12)) w.x = nx;
  if (canWalkFor(game, w.x, ny, 12)) w.y = ny;
  window.MainParts.burst(game, w.x, w.y - 6, '#d23c3c', 8, 100);
  window.MainParts.addTrauma(game, 0.25);
  window.AudioSys.play('chop');
  if (w.hp <= 0) {
    w.dead = true;
    w.repelled = true;
    game.stats.repelled += 1;
    game.score += CFG.SCORE_WOLF_REPEL;
    window.MainParts.toast(game, 'Wolf driven off  (+' + CFG.SCORE_WOLF_REPEL + ')', '#bfe8a8');
    updateObjective(game);
  } else {
    // A hurt wolf commits to the chase.
    w.state = 'chase';
    w.stateT = 0;
    w.lastKnown = { x: p.x, y: p.y };
  }
}

function tryPlace(game, wx, wy) {
  var g = game.placing;
  var check = window.Craft.validBuildSpot(game.world, game.structures, game.world.nodes, wx, wy);
  if (!check.ok) {
    g.valid = false; g.why = check.why;
    window.AudioSys.play('click');
    return;
  }
  var recipe = window.Craft.recipeById(g.kind === 'campfire' ? 'campfire' : g.kind);
  var res = window.Craft.craft(game.player.inv, game.player, recipe.id,
    !!window.Craft.nearestCampfire(game.structures, game.player.x, game.player.y, 160));
  if (!res.ok) {
    window.MainParts.toast(game, 'Cannot build: ' + res.why, '#ffb0a0');
    game.placing = null;
    return;
  }
  game.structures.push(window.Craft.createStructure(g.kind, wx, wy));
  game.stats.crafted += 1;
  game.score += CFG.SCORE_CRAFT;
  window.AudioSys.play('build');
  window.MainParts.burst(game, wx, wy - 8, '#c9a86a', 10, 80);
  window.MainParts.toast(game, 'Built ' + recipe.name + '  (+' + CFG.SCORE_CRAFT + ')', '#bfe8a8');
  game.placing = null;
  updateObjective(game);
}

function startPlacing(game, kind) {
  var id = kind === 'campfire' ? 'campfire' : kind;
  var check = window.Craft.canCraft(game.player.inv, game.player, id,
    !!window.Craft.nearestCampfire(game.structures, game.player.x, game.player.y, 160));
  if (!check.ok) {
    window.MainParts.toast(game, 'Cannot build ' + id + ': ' + check.why, '#ffb0a0');
    window.AudioSys.play('click');
    return;
  }
  game.placing = { kind: kind, x: game.player.x + 60, y: game.player.y, valid: true, why: '' };
  game.hotbarSel = kind === 'wall' ? 2 : 3;
}

function eatBestFood(game) {
  var p = game.player;
  var got = null;
  if (p.inv.cookedFish > 0) got = window.Items.eatFood(p.inv, 'cookedFish');
  else if (p.inv.berry > 0) got = window.Items.eatFood(p.inv, 'berry');
  else if (p.inv.rawFish > 0) got = window.Items.eatFood(p.inv, 'rawFish');
  if (!got) {
    window.MainParts.toast(game, 'Nothing to eat — pick berries or fish', '#ffb0a0');
    return;
  }
  p.hunger = Math.min(CFG.PLAYER_HUNGER_MAX, p.hunger + got.hunger);
  window.Player.heal(p, got.hp);
  game.stats.eaten += 1;
  window.AudioSys.play('eat');
  window.MainParts.floater(game, p.x, p.y - 30, '+' + got.hunger + ' ' + got.name, '#e8a0e8');
  updateObjective(game);
}

function updateObjective(game) {
  var p = game.player;
  var hasFire = game.structures.some(function (s) { return s.kind === 'campfire'; });
  var walls = game.structures.filter(function (s) { return s.kind === 'wall'; }).length;
  if (game.isNight) game.objective = 'Night falls — hold the fireline';
  else if (!hasFire) game.objective = 'Gather wood + stone — craft a campfire (C)';
  else if (walls < 3) game.objective = 'Build walls around the fire (hotbar 3)';
  else if (p.hunger < 40) game.objective = 'Eat something — berries or cooked fish (E)';
  else game.objective = 'Explore, gather, survive — day ' + game.day;
}

function updatePlaying(game, dt) {
  var p = game.player;
  var input = game.input;

  // ---- pause / menus ----
  if (input.consume('pause')) {
    if (game.craftOpen) { game.craftOpen = false; }
    else if (game.placing) { game.placing = null; }
    else { game.state = 'paused'; window.AudioSys.play('click'); }
    return;
  }
  if (input.consume('mute')) {
    window.AudioSys.setMuted(!window.AudioSys.muted);
    window.MainParts.toast(game, window.AudioSys.muted ? 'Sound off (M)' : 'Sound on (M)', '#fff');
  }
  if (game.craftOpen) {
    // C closes the menu WITHOUT crafting; Enter/Space crafts the
    // selected recipe; digits select; E also closes.
    if (input.consume('craft')) {
      game.craftOpen = false;
      window.AudioSys.play('click');
      input.endFrame();
      return;
    }
    for (var k = 0; k < 6; k++) {
      if (input.consume('slot' + (k + 1))) game.craftSel = k;
    }
    if (input.consume('confirm')) {
      var r = window.Craft.recipes()[game.craftSel];
      var nearFire = !!window.Craft.nearestCampfire(game.structures, p.x, p.y, 160);
      if (r.kind === 'build') {
        // Builds pay at placement, not in the menu: check affordability
        // now, consume once when the ghost is placed (atomic craft).
        var chk = window.Craft.canCraft(p.inv, p, r.id, nearFire);
        if (!chk.ok) {
          window.MainParts.toast(game, 'Cannot build: ' + chk.why, '#ffb0a0');
          window.AudioSys.play('click');
        } else {
          game.craftOpen = false;
          startPlacing(game, r.id);
        }
      } else {
        var res = window.Craft.craft(p.inv, p, r.id, nearFire);
        if (res.ok) {
          game.stats.crafted += 1;
          game.score += CFG.SCORE_CRAFT;
          window.AudioSys.play('craft');
          window.MainParts.toast(game, 'Crafted ' + r.name + '  (+' + CFG.SCORE_CRAFT + ')', '#bfe8a8');
          updateObjective(game);
        } else {
          window.MainParts.toast(game, 'Cannot craft: ' + res.why, '#ffb0a0');
          window.AudioSys.play('click');
        }
      }
    }
    if (input.consume('use')) game.craftOpen = false;
    input.endFrame();
    return;
  }
  if (input.consume('craft')) {
    game.craftOpen = true;
    game.craftSel = 0;
    window.AudioSys.play('click');
    input.endFrame();
    return;
  }

  // ---- hotbar ----
  if (input.consume('slot1')) { game.hotbarSel = 0; game.placing = null; }
  if (input.consume('slot2')) {
    game.hotbarSel = 1;
    game.placing = null;
    if (p.tools.torch) { p.torchLit = !p.torchLit; window.AudioSys.play('click'); }
    else window.MainParts.toast(game, 'No torch yet — craft one (C)', '#ffb0a0');
  }
  if (input.consume('slot3')) { game.placing ? game.placing = null : startPlacing(game, 'wall'); }
  if (input.consume('slot4')) { game.placing ? game.placing = null : startPlacing(game, 'campfire'); }
  if (input.consume('slot5')) eatBestFood(game);

  // ---- movement ----
  var axis = input.moveAxis();
  p.sprinting = input.sprint() && (axis.x !== 0 || axis.y !== 0);
  window.Player.movePlayer(p, game.world, axis.x, axis.y, dt);

  // ---- actions ----
  if (input.consume('attack') || input.mouseDown) handleAttack(game);
  if (input.consume('use')) eatBestFood(game);

  // Placement ghost follows the mouse.
  if (game.placing) {
    var wx = input.mouseX + game.camX + (game.shakeX || 0);
    var wy = input.mouseY + game.camY + (game.shakeY || 0);
    game.placing.x = wx;
    game.placing.y = wy;
    var v = window.Craft.validBuildSpot(game.world, game.structures, game.world.nodes, wx, wy);
    game.placing.valid = v.ok;
    game.placing.why = v.why || '';
  }

  // ---- fishing timer ----
  if (p.fishing > 0) {
    p.fishing -= dt;
    if (p.fishing <= 0) {
      p.inv.rawFish += 1;
      game.score += CFG.SCORE_FISH;
      window.AudioSys.play('pickup');
      window.MainParts.burst(game, p.fishSpot.x, p.fishSpot.y, '#8fd0e8', 10, 110);
      window.MainParts.floater(game, p.fishSpot.x, p.fishSpot.y - 24, '+1 Fish', '#8fd0e8');
      p.fishSpot = null;
      updateObjective(game);
    }
    // Moving cancels the cast.
    if (p.moving) { p.fishing = 0; p.fishSpot = null; }
  }

  // ---- needs, regen near fire ----
  var ev = window.Player.updateNeeds(p, dt);
  if (ev.warned) {
    window.AudioSys.play('warn');
    window.MainParts.toast(game, 'You are hungry — eat (E)', '#ffb0a0');
  }
  var fire = window.Craft.nearestCampfire(game.structures, p.x, p.y, CFG.CAMPFIRE_HEAL_RADIUS);
  window.AudioSys.fireNear = !!fire;
  if (fire && p.hunger > 0 && !p.dead) window.Player.heal(p, CFG.REGEN_NEAR_FIRE * dt);

  // ---- world systems ----
  window.MainParts.updateTime(game, dt);
  window.MainParts.updateWeather(game, dt);
  window.Items.updateNodes(game.world, dt);

  // ---- creatures ----
  var ctx = {
    player: p, world: game.world, structures: game.structures,
    isDay: game.isDay, rng: game.rng, home: game.world.spawn,
    canWalk: function (x, y, r) { return canWalkFor(game, x, y, r); }
  };
  for (var i = game.wolves.length - 1; i >= 0; i--) {
    var w = game.wolves[i];
    var wev = window.Creatures.updateWolf(w, ctx, dt);
    if (wev && wev.bit) {
      window.Player.hurt(p, wev.damage);
      // Knock the player away from the bite.
      var kdx = p.x - wev.fromX, kdy = p.y - wev.fromY;
      var kl = Math.sqrt(kdx * kdx + kdy * kdy) || 1;
      var kx = p.x + kdx / kl * 18, ky = p.y + kdy / kl * 18;
      if (canWalkFor(game, kx, p.y, CFG.PLAYER_RADIUS)) p.x = kx;
      if (canWalkFor(game, p.x, ky, CFG.PLAYER_RADIUS)) p.y = ky;
      window.MainParts.addTrauma(game, 0.55);
      window.AudioSys.play('hurt');
      if (p.fishing > 0) { p.fishing = 0; p.fishSpot = null; }
    }
    if (wev && wev.howl) window.AudioSys.play('howl');
    if (wev && wev.spikeHit) {
      window.MainParts.burst(game, w.x, w.y, '#d8d8c8', 8, 90);
      window.AudioSys.play('rock');
    }
    if (w.dead) {
      if (w.repelled && !w.counted) {
        w.counted = true;
        game.stats.repelled += 1;
        game.score += CFG.SCORE_WOLF_REPEL;
      }
      game.wolves.splice(i, 1);
    }
  }
  for (var j = 0; j < game.deer.length; j++) {
    window.Creatures.updateDeer(game.deer[j], ctx, dt);
  }

  window.MainParts.updateParticles(game, dt);
  window.MainParts.updateCamera(game, dt);
  window.AudioSys.tick(dt);

  if (p.dead) {
    game.state = 'gameover';
    window.AudioSys.play('night');
    window.AudioSys.setRain(0);
  }
  updateObjective(game);
  input.endFrame();
}

function drawGame(ctx, game) {
  var cam = { x: game.camX, y: game.camY, shakeX: game.shakeX, shakeY: game.shakeY };
  window.Render.drawScene(ctx, game, cam);
  if (game.state === 'playing' || game.state === 'paused' || game.state === 'shot') {
    window.UI.drawHUD(ctx, game);
    if (game.craftOpen) window.UI.drawCraftMenu(ctx, game);
    if (game.state === 'paused') window.UI.drawPause(ctx, game);
  } else if (game.state === 'title') {
    window.UI.drawStart(ctx, game);
  } else if (game.state === 'gameover') {
    window.UI.drawGameOver(ctx, game);
  }
}

function boot(canvas) {
  var ctx = canvas.getContext('2d');
  var game = window.MainParts.createGame(canvas);
  game.input = window.createInput(canvas);
  game.ctx = ctx;
  window.__game = game; // inspectable for playtesting

  var p = window.MainParts.params();
  if (p.shot) {
    // Screenshot pose: stage the scene, draw one frame, signal readiness.
    game.state = 'shot';
    window.Shots.applyShot(game, p.shot);
    updateObjective(game);
    drawGame(ctx, game);
    window.__shotReady = true;
    return game;
  }

  // Debug hook for headless playtests (only with ?debug=1). Drives the
  // game through the REAL input listeners (real KeyboardEvent /
  // MouseEvent dispatches), so a passing test means the real controls work.
  if (p.debug) {
    window.__debug = {
      game: game,
      teleport: function (x, y) { game.player.x = x; game.player.y = y; },
      setTime: function (dayT) { game.dayT = dayT; },
      setDay: function (d) { game.day = d; },
      give: function (inv) { for (var k in inv) game.player.inv[k] = inv[k]; },
      setHunger: function (v) { game.player.hunger = v; },
      hurt: function (n) { window.Player.hurt(game.player, n); },
      spawnWolf: function (x, y) {
        var w = window.Creatures.createWolf(x, y, game.rng.ai);
        w.home = { x: game.world.spawn.x, y: game.world.spawn.y };
        game.wolves.push(w);
        return w;
      },
      start: function () { game.state = 'playing'; },
      key: function (code) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: code }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: code }));
      },
      holdKey: function (code, on) {
        window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: code }));
      },
      mouseAt: function (wx, wy) {
        var r = canvas.getBoundingClientRect();
        var sx = r.left + (wx - game.camX) * (r.width / canvas.width);
        var sy = r.top + (wy - game.camY) * (r.height / canvas.height);
        canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: sx, clientY: sy }));
        return { sx: sx, sy: sy };
      },
      clickAt: function (wx, wy) {
        var pos = this.mouseAt(wx, wy);
        canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: pos.sx, clientY: pos.sy, button: 0, bubbles: true }));
        window.dispatchEvent(new MouseEvent('mouseup', { clientX: pos.sx, clientY: pos.sy, button: 0, bubbles: true }));
      },
      state: function () {
        return {
          state: game.state, day: game.day, dayT: game.dayT,
          hp: game.player.hp, hunger: game.player.hunger,
          inv: game.player.inv, tools: game.player.tools,
          wolves: game.wolves.map(function (w) { return { state: w.state, hp: w.hp, x: Math.round(w.x), y: Math.round(w.y) }; }),
          structures: game.structures.map(function (s) { return s.kind; }),
          score: game.score, raining: game.raining
        };
      }
    };
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.time += dt;
    var input = game.input;
    if (game.state === 'title') {
      // The world idles behind the title screen.
      window.MainParts.updateCamera(game, dt);
      if (input.consume('confirm') || input.consume('restart')) {
        game.state = 'playing';
        window.AudioSys.init();
        window.AudioSys.play('click');
        window.MainParts.toast(game, 'Day 1 — gather wood and stone before dark', '#fff');
      }
      if (input.consume('restart')) {
        // New seed from the title screen.
        var ng = window.MainParts.createGame(canvas);
        ng.input = input;
        ng.ctx = ctx;
        window.__game = ng;
        game = ng;
      }
      input.endFrame();
    } else if (game.state === 'playing') {
      updatePlaying(game, dt);
    } else if (game.state === 'paused') {
      if (input.consume('pause') || input.consume('confirm')) {
        game.state = 'playing';
        window.AudioSys.play('click');
      }
      input.endFrame();
    } else if (game.state === 'gameover') {
      if (input.consume('restart')) {
        var rg = window.MainParts.createGame(canvas);
        rg.input = input;
        rg.ctx = ctx;
        rg.state = 'playing';
        window.__game = rg;
        game = rg;
        if (window.__debug) window.__debug.game = rg;
      }
      input.endFrame();
    }
    drawGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}

window.boot = boot;
