// EMBERFALL ISLE — world.js
// Seeded island generation. Pure data: a tile grid plus placed nodes.
// Rendering never happens here, so the generator can be tested headless.
// One root RNG in, child streams per system, so adding a decoration roll
// never reshuffles the layout (procedural-gen rule).
(function () {
  'use strict';

  var T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, ROCK: 5 };

  // Walkable for the player and the creatures: anything that is land.
  function isLandTile(t) { return t >= T.SAND; }
  function isWaterTile(t) { return t <= T.SHALLOW; }

  function generateWorld(seed) {
    var cfg = window.CFG;
    var rng = window.makeRng(seed);
    var tx = cfg.WORLD_TILES_X, ty = cfg.WORLD_TILES_Y;
    var tile = cfg.TILE;
    var w = tx * tile, h = ty * tile;

    // Two noise fields from separate child streams: elevation and moisture
    // must not correlate, or biomes line up in bands.
    var elevNoise = window.makeValueNoise(rng.terrain, 24);
    var moistNoise = window.makeValueNoise(rng.terrain.child(), 24);
    var grid = new Uint8Array(tx * ty);

    var cx = tx / 2, cy = ty / 2;
    var maxR = Math.sqrt(cx * cx + cy * cy);
    var i, x, y;
    for (y = 0; y < ty; y++) {
      for (x = 0; x < tx; x++) {
        // Radial falloff makes an island instead of a continent.
        var dx = (x - cx) / cx, dy = (y - cy) / cy;
        var r = Math.sqrt(dx * dx + dy * dy);
        var falloff = 1 - Math.pow(Math.min(r, 1.25) / 1.25, 2) * 0.85;
        // Two octaves of value noise, sampled at a non-integer frequency
        // (raw noise at whole tile coordinates is flat).
        var e = elevNoise(x * 0.11, y * 0.11) * 0.65
              + elevNoise(x * 0.031 + 7.3, y * 0.031 + 2.9) * 0.35;
        var elev = e * falloff;
        var m = moistNoise(x * 0.09 + 3.1, y * 0.09 + 8.7);
        var t;
        if (elev < 0.30) t = T.DEEP;
        else if (elev < 0.38) t = T.SHALLOW;
        else if (elev < 0.45) t = T.SAND;
        else if (elev > 0.74) t = T.ROCK;
        else if (m > 0.56) t = T.FOREST;
        else t = T.GRASS;
        grid[y * tx + x] = t;
      }
    }

    // ---- spawn: a grass clearing near the island centre ----
    var spawn = null;
    var best = null, bestScore = -1;
    for (y = 2; y < ty - 2; y++) {
      for (x = 2; x < tx - 2; x++) {
        if (grid[y * tx + x] !== T.GRASS) continue;
        var open = 0;
        for (var oy = -2; oy <= 2; oy++)
          for (var ox = -2; ox <= 2; ox++)
            if (isLandTile(grid[(y + oy) * tx + (x + ox)])) open++;
        var dc = Math.abs(x - cx) + Math.abs(y - cy);
        var score = open * 10 - dc;
        if (score > bestScore) { bestScore = score; best = { x: x, y: y }; }
      }
    }
    if (!best) best = { x: Math.floor(cx), y: Math.floor(cy) };
    spawn = { x: (best.x + 0.5) * tile, y: (best.y + 0.5) * tile };

    // ---- scatter nodes with the scatter child stream ----
    var s = rng.scatter;
    var nodes = [];
    function farEnough(px, py, minD) {
      for (var k = 0; k < nodes.length; k++) {
        var dx = nodes[k].x - px, dy = nodes[k].y - py;
        if (dx * dx + dy * dy < minD * minD) return false;
      }
      return true;
    }
    function scatter(kind, want, tileOk, minD) {
      var placed = 0, tries = 0;
      while (placed < want && tries < want * 40) {
        tries++;
        var gx = s.int(tx), gy = s.int(ty);
        var t = grid[gy * tx + gx];
        if (!tileOk(t)) continue;
        var px = (gx + 0.5) * tile + s.range(-8, 8);
        var py = (gy + 0.5) * tile + s.range(-8, 8);
        if (!farEnough(px, py, minD)) continue;
        // Never block the spawn clearing.
        var dsx = px - spawn.x, dsy = py - spawn.y;
        if (dsx * dsx + dsy * dsy < 120 * 120) continue;
        nodes.push({ kind: kind, x: px, y: py, hp: kind === 'tree' ? CFG.TREE_HP
          : kind === 'rock' ? CFG.ROCK_HP : CFG.BUSH_HP,
          maxHp: kind === 'tree' ? CFG.TREE_HP
          : kind === 'rock' ? CFG.ROCK_HP : CFG.BUSH_HP,
          alive: true, regrow: 0, sway: s.next() * Math.PI * 2 });
        placed++;
      }
      return placed;
    }
    var treeCount = scatter('tree', 120, function (t) { return t === T.FOREST || t === T.GRASS; }, 46);
    var rockCount = scatter('rock', 46, function (t) { return t === T.ROCK || t === T.GRASS; }, 60);
    var bushCount = scatter('bush', 58, function (t) { return t === T.GRASS || t === T.FOREST; }, 54);

    // ---- fish spots in the shallows (fishing nodes, not gather nodes) ----
    var fish = [];
    var fishTries = 0;
    while (fish.length < 14 && fishTries < 600) {
      fishTries++;
      var fx = s.int(tx), fy = s.int(ty);
      if (grid[fy * tx + fx] !== T.SHALLOW) continue;
      var fpx = (fx + 0.5) * tile, fpy = (fy + 0.5) * tile;
      var ok = true;
      for (var fi = 0; fi < fish.length; fi++) {
        var fdx = fish[fi].x - fpx, fdy = fish[fi].y - fpy;
        if (fdx * fdx + fdy * fdy < 90 * 90) { ok = false; break; }
      }
      if (ok) fish.push({ x: fpx, y: fpy, bob: s.next() * Math.PI * 2 });
    }

    var world = {
      seed: seed, w: w, h: h, tx: tx, ty: ty, tile: tile,
      grid: grid, spawn: spawn, nodes: nodes, fish: fish,
      counts: { tree: treeCount, rock: rockCount, bush: bushCount, fish: fish.length }
    };
    world.validation = validateWorld(world);
    return world;
  }

  // Flood-fill from the spawn over land: every land tile must be reachable
  // (the island is open by construction; this catches a bad seed early).
  function validateWorld(world) {
    var tx = world.tx, ty = world.ty, grid = world.grid;
    var sx = Math.floor(world.spawn.x / world.tile);
    var sy = Math.floor(world.spawn.y / world.tile);
    var seen = new Uint8Array(tx * ty);
    var stack = [sy * tx + sx];
    seen[sy * tx + sx] = 1;
    var reached = 0;
    while (stack.length) {
      var cur = stack.pop();
      reached++;
      var cx = cur % tx, cy = (cur / tx) | 0;
      var nb = [cur - 1, cur + 1, cur - tx, cur + tx];
      for (var k = 0; k < 4; k++) {
        var n = nb[k];
        var nx = n % tx, ny = (n / tx) | 0;
        if (nx < 0 || nx >= tx || ny < 0 || ny >= ty) continue;
        if (n < 0 || n >= tx * ty) continue;
        if (seen[n]) continue;
        // No diagonal leaks: only step onto land tiles.
        if (!isLandTile(grid[n])) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    var land = 0;
    for (var i = 0; i < grid.length; i++) if (isLandTile(grid[i])) land++;
    return {
      landTiles: land,
      reachableTiles: reached,
      ratio: land ? reached / land : 0,
      ok: land > 0 && reached / land >= 0.9
    };
  }

  function tileAt(world, px, py) {
    var gx = Math.floor(px / world.tile), gy = Math.floor(py / world.tile);
    if (gx < 0 || gx >= world.tx || gy < 0 || gy >= world.ty) return T.DEEP;
    return world.grid[gy * world.tx + gx];
  }
  function isWalkable(world, px, py) {
    return isLandTile(tileAt(world, px, py));
  }
  // Circle vs land test used by movement: all four corners of the
  // bounding square must be land, so the player cannot clip into water.
  function circleWalkable(world, px, py, r) {
    return isWalkable(world, px - r, py - r) && isWalkable(world, px + r, py - r) &&
           isWalkable(world, px - r, py + r) && isWalkable(world, px + r, py + r);
  }

  window.World = {
    T: T, generateWorld: generateWorld, tileAt: tileAt,
    isWalkable: isWalkable, circleWalkable: circleWalkable,
    isLandTile: isLandTile, isWaterTile: isWaterTile
  };
})();
