// EMBERFALL ISLE — craft.js
// Recipes are data, crafting is atomic: validate everything first, then
// consume and add in one step, so a failed craft never eats materials
// (survival-crafting Pattern 1). Structures live here too.
(function () {
  'use strict';

  // Every recipe the game knows. `kind`: tool (goes to the player),
  // build (placed on the ground), cook (needs a campfire nearby).
  function recipes() { return window.CFG.RECIPES; }

  function recipeById(id) {
    var list = window.CFG.RECIPES;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function canCraft(inv, player, id, nearCampfire) {
    var r = recipeById(id);
    if (!r) return { ok: false, why: 'no recipe' };
    if (r.kind === 'cook' && !nearCampfire) return { ok: false, why: 'needs a campfire' };
    // A tool you already own cannot be crafted twice — the resources
    // would vanish for nothing.
    if (r.kind === 'tool' && player && player.tools) {
      if (r.id === 'axe' && player.tools.axe) return { ok: false, why: 'already owned' };
      if (r.id === 'torch' && player.tools.torch) return { ok: false, why: 'already owned' };
    }
    for (var k in r.cost) {
      if ((inv[k] || 0) < r.cost[k]) return { ok: false, why: 'missing ' + k };
    }
    return { ok: true, recipe: r };
  }

  // Atomic craft. Returns { ok, why } and only mutates on success.
  // Tools set a flag on the player; builds return a ghost to place;
  // cooking converts the fish immediately.
  function craft(inv, player, id, nearCampfire) {
    var check = canCraft(inv, player, id, nearCampfire);
    if (!check.ok) return check;
    var r = check.recipe;
    for (var k in r.cost) inv[k] -= r.cost[k];
    if (r.kind === 'tool') {
      if (r.id === 'axe') player.tools.axe = true;
      if (r.id === 'torch') { player.tools.torch = true; player.torchLit = true; }
    } else if (r.kind === 'cook') {
      inv.cookedFish = (inv.cookedFish || 0) + 1;
    }
    return { ok: true, recipe: r };
  }

  // ---- structures ----
  function createStructure(kind, x, y) {
    return {
      kind: kind, x: x, y: y,
      hp: kind === 'wall' ? window.CFG.WALL_HP : Infinity,
      born: 0
    };
  }

  // A build spot is valid when it is on land, not in the water, not on
  // top of another structure, and not inside the player or a node.
  function validBuildSpot(world, structures, nodes, x, y) {
    if (!window.World.isWalkable(world, x, y)) return { ok: false, why: 'needs dry land' };
    for (var i = 0; i < structures.length; i++) {
      var s = structures[i];
      var dx = s.x - x, dy = s.y - y;
      if (dx * dx + dy * dy < 38 * 38) return { ok: false, why: 'too close to another build' };
    }
    for (var j = 0; j < nodes.length; j++) {
      var n = nodes[j];
      if (!n.alive) continue;
      var nx = n.x - x, ny = n.y - y;
      if (nx * nx + ny * ny < 34 * 34) return { ok: false, why: 'blocked by a tree or rock' };
    }
    return { ok: true };
  }

  function nearestCampfire(structures, x, y, range) {
    var best = null, bestD = range * range;
    for (var i = 0; i < structures.length; i++) {
      var s = structures[i];
      if (s.kind !== 'campfire') continue;
      var dx = s.x - x, dy = s.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  // Walls block movement: a circle of radius r may not overlap a wall's
  // square footprint.
  function blockedByStructures(structures, x, y, r) {
    for (var i = 0; i < structures.length; i++) {
      var s = structures[i];
      if (s.kind !== 'wall') continue;
      var hw = window.CFG.WALL_W / 2, hh = window.CFG.WALL_H / 2;
      var cx = Math.max(s.x - hw, Math.min(x, s.x + hw));
      var cy = Math.max(s.y - hh, Math.min(y, s.y + hh));
      var dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  window.Craft = {
    recipes: recipes, recipeById: recipeById,
    canCraft: canCraft, craft: craft,
    createStructure: createStructure,
    validBuildSpot: validBuildSpot,
    nearestCampfire: nearestCampfire,
    blockedByStructures: blockedByStructures
  };
})();
