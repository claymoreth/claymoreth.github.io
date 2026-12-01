// EMBERFALL ISLE — items.js
// Gatherable nodes: hit them, they drop resources, they regrow.
// Rules live here, drawing lives in render.js.
(function () {
  'use strict';

  // Find the nearest living node of any kind within reach of (x, y).
  // Returns the node or null. Reach is measured centre to centre.
  function nearestNode(world, x, y, reach) {
    var best = null, bestD = reach * reach;
    for (var i = 0; i < world.nodes.length; i++) {
      var n = world.nodes[i];
      if (!n.alive) continue;
      var dx = n.x - x, dy = n.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  // One swing at a node. Returns a drop object {wood, stone, berry} (or
  // null when the node survived the hit). Atomic: the node only pays out
  // when its hp actually reaches zero.
  function hitNode(node) {
    if (!node.alive) return null;
    node.hp -= 1;
    node.flash = 0.12; // render.js draws a white flash while this ticks down
    if (node.hp > 0) return { kind: node.kind, broke: false };
    node.alive = false;
    node.regrow = window.CFG.NODE_REGROW;
    if (node.kind === 'tree') return { kind: 'tree', broke: true, wood: window.CFG.TREE_WOOD };
    if (node.kind === 'rock') return { kind: 'rock', broke: true, stone: window.CFG.ROCK_STONE };
    return { kind: 'bush', broke: true, berry: window.CFG.BUSH_BERRY };
  }

  // Nearest fish spot within reach (shallow water). Fishing is a timed
  // action handled by main.js; this only finds the spot.
  function nearestFishSpot(world, x, y, reach) {
    var best = null, bestD = reach * reach;
    for (var i = 0; i < world.fish.length; i++) {
      var f = world.fish[i];
      var dx = f.x - x, dy = f.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = f; }
    }
    return best;
  }

  // Regrow felled trees / mined rocks / picked bushes over time, and tick
  // hit flashes down. Nodes regrow whole (no half states to track).
  function updateNodes(world, dt) {
    for (var i = 0; i < world.nodes.length; i++) {
      var n = world.nodes[i];
      if (n.flash > 0) n.flash -= dt;
      if (!n.alive) {
        n.regrow -= dt;
        if (n.regrow <= 0) {
          n.alive = true;
          n.hp = n.maxHp;
          n.regrow = 0;
        }
      }
    }
  }

  // Food values, kept next to the items they describe.
  function eatFood(inv, kind) {
    var cfg = window.CFG;
    if (kind === 'berry' && inv.berry > 0) {
      inv.berry -= 1;
      return { hunger: cfg.BERRY_HUNGER, hp: cfg.BERRY_HP, name: 'Berry' };
    }
    if (kind === 'cookedFish' && inv.cookedFish > 0) {
      inv.cookedFish -= 1;
      return { hunger: cfg.FISH_COOKED_HUNGER, hp: cfg.FISH_COOKED_HP, name: 'Cooked Fish' };
    }
    if (kind === 'rawFish' && inv.rawFish > 0) {
      inv.rawFish -= 1;
      return { hunger: cfg.FISH_RAW_HUNGER, hp: 0, name: 'Raw Fish' };
    }
    return null;
  }

  window.Items = {
    nearestNode: nearestNode, hitNode: hitNode,
    nearestFishSpot: nearestFishSpot, updateNodes: updateNodes,
    eatFood: eatFood
  };
})();
