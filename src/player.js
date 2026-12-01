// EMBERFALL ISLE — player.js
// The survivor: movement, needs, inventory, tools. No drawing here;
// render.js draws the player from this state.
(function () {
  'use strict';

  function createPlayer(spawn) {
    return {
      x: spawn.x, y: spawn.y,
      vx: 0, vy: 0,           // velocity, px/s (used for camera look-ahead)
      facing: 1,              // -1 left, 1 right (for the sprite flip)
      moving: false, sprinting: false,
      hp: CFG.PLAYER_HP_MAX,
      hunger: CFG.PLAYER_HUNGER_MAX,
      inv: { wood: 0, stone: 0, berry: 0, rawFish: 0, cookedFish: 0 },
      tools: { axe: false, torch: false },
      torchLit: false,        // torch equipped and lit
      swingCd: 0,             // seconds until the next gather swing
      swingAnim: 0,           // swing animation timer (render reads it)
      fishing: 0,             // >0 while a fishing cast is running
      fishSpot: null,
      hurtFlash: 0,           // red flash timer after taking damage
      walkPhase: 0,           // walk-cycle phase for the leg animation
      dead: false
    };
  }

  // Move with axis-aligned collision: try x, then y, so the player slides
  // along the shoreline instead of sticking on it.
  function movePlayer(p, world, ix, iy, dt) {
    var cfg = window.CFG;
    var speed = p.sprinting ? cfg.PLAYER_SPRINT : cfg.PLAYER_SPEED;
    var len = Math.sqrt(ix * ix + iy * iy);
    if (len > 1) { ix /= len; iy /= len; }
    p.vx = ix * speed; p.vy = iy * speed;
    p.moving = len > 0.01;
    if (p.moving) {
      p.walkPhase += dt * (p.sprinting ? 13 : 9);
      if (ix !== 0) p.facing = ix > 0 ? 1 : -1;
    }
    var nx = p.x + p.vx * dt;
    if (window.World.circleWalkable(world, nx, p.y, cfg.PLAYER_RADIUS)) p.x = nx;
    var ny = p.y + p.vy * dt;
    if (window.World.circleWalkable(world, p.x, ny, cfg.PLAYER_RADIUS)) p.y = ny;
  }

  // Needs tick on the game clock (never per rendered frame, so the drain
  // is the same at 30 fps and 144 fps). Returns events for the HUD/sound.
  function updateNeeds(p, dt) {
    var cfg = window.CFG;
    var ev = { warned: false, starving: false };
    if (p.dead) return ev;
    var drain = cfg.HUNGER_DRAIN_IDLE;
    if (p.sprinting && p.moving) drain = cfg.HUNGER_DRAIN_SPRINT;
    else if (p.moving) drain = cfg.HUNGER_DRAIN_MOVE;
    var before = p.hunger;
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (before > cfg.HUNGER_WARN && p.hunger <= cfg.HUNGER_WARN) ev.warned = true;
    if (p.hunger <= 0) {
      p.hp = Math.max(0, p.hp - cfg.STARVE_DPS * dt);
      ev.starving = true;
      if (p.hp <= 0) p.dead = true;
    }
    if (p.swingCd > 0) p.swingCd -= dt;
    if (p.swingAnim > 0) p.swingAnim -= dt;
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    return ev;
  }

  function heal(p, amount) {
    if (p.dead) return;
    p.hp = Math.min(CFG.PLAYER_HP_MAX, p.hp + amount);
  }

  function hurt(p, amount) {
    if (p.dead) return;
    p.hp = Math.max(0, p.hp - amount);
    p.hurtFlash = 0.35;
    if (p.hp <= 0) p.dead = true;
  }

  // Swing cooldown depends on the tool: the axe is the first rung of the
  // progression ladder (wood -> axe -> faster wood and stone).
  function swingInterval(p) {
    return p.tools.axe ? CFG.SWING_TIME_AXE : CFG.SWING_TIME;
  }

  function totalItems(inv) {
    return inv.wood + inv.stone + inv.berry + inv.rawFish + inv.cookedFish;
  }

  window.Player = {
    createPlayer: createPlayer, movePlayer: movePlayer,
    updateNeeds: updateNeeds, heal: heal, hurt: hurt,
    swingInterval: swingInterval, totalItems: totalItems
  };
})();
