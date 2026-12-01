// EMBERFALL ISLE — shots.js
// Deterministic screenshot poses. Each pose plays the REAL game state —
// no fake scene, no borrowed art — it just sets the world, the inventory
// and the creatures to a fixed arrangement and lets the normal renderer
// draw one frame. ?shot=cover|night|build|gather&seed=N stages a scene;
// main.js sets window.__shotReady once the first frame is drawn.
(function () {
  'use strict';

  function findNodeNear(world, kind, x, y, maxR) {
    var best = null, bestD = maxR * maxR;
    for (var i = 0; i < world.nodes.length; i++) {
      var n = world.nodes[i];
      if (!n.alive || n.kind !== kind) continue;
      var dx = n.x - x, dy = n.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function placePlayer(game, x, y) {
    game.player.x = x;
    game.player.y = y;
    game.player.vx = 0; game.player.vy = 0;
    game.player.moving = false;
    game.camFocusX = x; game.camFocusY = y;
    game.camX = x - window.CFG.VIEW_W / 2;
    game.camY = y - window.CFG.VIEW_H / 2;
  }

  function addCampfire(game, x, y) {
    game.structures.push(window.Craft.createStructure('campfire', x, y));
  }

  function addWall(game, x, y) {
    game.structures.push(window.Craft.createStructure('wall', x, y));
  }

  function addWolf(game, x, y, state) {
    var w = window.Creatures.createWolf(x, y, game.rng.ai);
    w.state = state || 'patrol';
    w.stateT = 1; // past the minimum state time, so the pose is stable
    w.home = { x: x, y: y };
    game.wolves.push(w);
    return w;
  }

  function addDeer(game, x, y) {
    var d = window.Creatures.createDeer(x, y, game.rng.ai);
    d.home = { x: x, y: y };
    game.deer.push(d);
    return d;
  }

  function setTime(game, day, dayT) {
    game.day = day;
    game.dayT = dayT;
    game.isDay = dayT < window.CFG.DAY_FRACTION;
    game.isNight = !game.isDay;
    game.nightAlpha = game.isDay ? 0 : 1;
    game.raining = false;
  }

  function applyShot(game, name) {
    var cfg = window.CFG;
    var world = game.world;
    var sx = world.spawn.x, sy = world.spawn.y;
    game.wolves = [];
    game.deer = [];
    game.structures = [];
    game.particles = [];
    game.floaters = [];
    game.toasts = [];
    game.placing = null;
    game.craftOpen = false;
    game.player.dead = false;
    game.player.hp = cfg.PLAYER_HP_MAX;
    game.player.hunger = cfg.PLAYER_HUNGER_MAX;

    if (name === 'cover') {
      // Bright day: chopping a tree by the campfire, full HUD, a deer
      // grazing and a wolf watching from the treeline.
      setTime(game, 1, 0.30);
      var tree = findNodeNear(world, 'tree', sx, sy, 320);
      var tx = tree ? tree.x : sx + 80, ty = tree ? tree.y : sy;
      placePlayer(game, tx - 70, ty + 10);
      game.player.tools.axe = true;
      game.player.swingAnim = 0.25; // mid-swing, the hit reads
      game.player.inv = { wood: 7, stone: 4, berry: 3, rawFish: 1, cookedFish: 0 };
      addCampfire(game, sx + 130, sy + 60);
      addDeer(game, sx - 180, sy - 120);
      addWolf(game, sx + 330, sy - 180, 'patrol');
      game.objective = 'Gather wood — build a campfire before dark';
      game.floaters.push({ x: tx, y: ty - 46, text: '+3 Wood', color: '#f2c14e', life: 1.2 });
    } else if (name === 'night') {
      // Night: the player behind a wall ring, torch lit, campfire burning,
      // three wolves closing in through the dark.
      setTime(game, 1, 0.82);
      placePlayer(game, sx, sy);
      game.player.tools.axe = true;
      game.player.tools.torch = true;
      game.player.torchLit = true;
      game.player.inv = { wood: 12, stone: 8, berry: 2, rawFish: 0, cookedFish: 2 };
      addCampfire(game, sx, sy + 40);
      addWall(game, sx - 90, sy - 60);
      addWall(game, sx + 90, sy - 60);
      addWall(game, sx - 90, sy + 110);
      addWall(game, sx + 90, sy + 110);
      addWall(game, sx, sy - 90);
      var w1 = addWolf(game, sx - 260, sy - 140, 'chase');
      w1.lastKnown = { x: sx, y: sy };
      var w2 = addWolf(game, sx + 280, sy + 40, 'stalk');
      w2.lastKnown = { x: sx, y: sy };
      var w3 = addWolf(game, sx + 120, sy + 300, 'chase');
      w3.lastKnown = { x: sx, y: sy };
      game.objective = 'Night falls — hold the fireline';
      game.toasts.push({ text: 'A wolf howls in the dark...', color: '#ffb0a0', life: 3 });
    } else if (name === 'build') {
      // Day, craft menu open: campfire built, two walls up, ghost wall
      // preview at the mouse, inventory visible.
      setTime(game, 1, 0.45);
      placePlayer(game, sx + 40, sy + 90);
      game.player.tools.axe = true;
      game.player.inv = { wood: 14, stone: 9, berry: 4, rawFish: 2, cookedFish: 1 };
      addCampfire(game, sx - 60, sy - 40);
      addWall(game, sx - 140, sy - 40);
      addWall(game, sx - 140, sy + 10);
      addDeer(game, sx + 220, sy - 160);
      game.craftOpen = true;
      game.craftSel = 3; // Wooden Wall highlighted
      game.placing = { kind: 'wall', x: sx - 140, y: sx * 0 + sy + 60, valid: true, why: '' };
      game.placing.x = sx - 140;
      game.placing.y = sy + 60;
      game.objective = 'Build a wall ring before dark';
      game.toasts.push({ text: 'Crafted Campfire  ·  +10 score', color: '#bfe8a8', life: 3 });
    } else if (name === 'gather') {
      // Shore at day: fishing with the line in the water, a fresh
      // "+1 Fish" popup, a wolf stalking in from the treeline.
      setTime(game, 1, 0.55);
      var spot = null;
      var bestD = 1e12;
      for (var i = 0; i < world.fish.length; i++) {
        var f = world.fish[i];
        var dx = f.x - sx, dy = f.y - sy;
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; spot = f; }
      }
      var fx = spot ? spot.x : sx + 200, fy = spot ? spot.y : sy + 200;
      // stand on the nearest land next to the spot
      var px = fx, py = fy;
      for (var r = 20; r < 200; r += 10) {
        if (window.World.isWalkable(world, fx - r, fy)) { px = fx - r; py = fy; break; }
        if (window.World.isWalkable(world, fx + r, fy)) { px = fx + r; py = fy; break; }
        if (window.World.isWalkable(world, fx, fy - r)) { px = fx; py = fy - r; break; }
        if (window.World.isWalkable(world, fx, fy + r)) { px = fx; py = fy + r; break; }
      }
      placePlayer(game, px, py);
      game.player.tools.axe = true;
      game.player.inv = { wood: 5, stone: 2, berry: 6, rawFish: 1, cookedFish: 0 };
      game.player.fishing = 0.8;
      game.player.fishSpot = spot;
      addWolf(game, px + 300, py - 160, 'stalk');
      var bush = findNodeNear(world, 'bush', px, py, 260);
      if (bush) game.floaters.push({ x: bush.x, y: bush.y - 30, text: '+2 Berry', color: '#e8a0e8', life: 1.2 });
      game.floaters.push({ x: fx, y: fy - 30, text: '+1 Fish', color: '#8fd0e8', life: 1.2 });
      game.objective = 'Fish the shallows — watch the treeline';
    } else {
      return false;
    }
    // Snap the camera exactly (no smoothing drift in a still frame).
    game.camX = Math.max(0, Math.min(game.world.w - cfg.VIEW_W, game.player.x - cfg.VIEW_W / 2));
    game.camY = Math.max(0, Math.min(game.world.h - cfg.VIEW_H, game.player.y - cfg.VIEW_H / 2));
    game.camFocusX = game.player.x;
    game.camFocusY = game.player.y;
    return true;
  }

  window.Shots = { applyShot: applyShot };
})();
