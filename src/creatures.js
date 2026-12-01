// EMBERFALL ISLE — creatures.js
// Wolf FSM (patrol / stalk / chase / attack / flee) and the passive deer.
// Layers are kept apart the way game-ai asks: perceive writes facts,
// decide picks a state, steer produces a velocity. Transitions live inside
// the states, with separate enter/exit ranges so the wolf never flickers
// at a boundary, and a minimum time in state of 0.4 s.
(function () {
  'use strict';

  var MIN_STATE_TIME = 0.4;

  function createWolf(x, y, rng) {
    return {
      kind: 'wolf', x: x, y: y, hp: CFG.WOLF_HP,
      state: 'patrol', stateT: 0,
      tx: x, ty: y,               // current waypoint
      lastKnown: null,           // last seen player position
      biteCd: 0, spikeCd: 0,
      wanderT: rng ? rng.range(2, 5) : 3,
      stuckT: 0, lastX: x, lastY: y,
      phase: Math.random() * Math.PI * 2, // walk-cycle phase
      repelled: false, dead: false
    };
  }

  function createDeer(x, y, rng) {
    return {
      kind: 'deer', x: x, y: y,
      state: 'graze', stateT: 0,
      tx: x, ty: y, grazeT: rng ? rng.range(2, 6) : 3,
      phase: Math.random() * Math.PI * 2
    };
  }

  function dist2(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  }

  function setState(w, next) {
    if (w.state === next) return;
    w.state = next;
    w.stateT = 0;
  }

  // Steer toward (tx, ty) at `speed`, with a stuck guard: if we make no
  // progress for 2 s, pick a new waypoint instead of pushing the wall.
  function steer(w, canWalk, dt, speed) {
    var dx = w.tx - w.x, dy = w.ty - w.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 4) return true; // arrived
    var vx = dx / d * speed, vy = dy / d * speed;
    var nx = w.x + vx * dt;
    if (canWalk(nx, w.y, 12)) w.x = nx;
    var ny = w.y + vy * dt;
    if (canWalk(w.x, ny, 12)) w.y = ny;
    w.phase += dt * speed * 0.09;
    var moved = dist2(w.x, w.y, w.lastX, w.lastY);
    if (moved < 0.6) {
      w.stuckT += dt;
      if (w.stuckT > 2) { w.stuckT = 0; return 'stuck'; }
    } else {
      w.stuckT = 0;
    }
    w.lastX = w.x; w.lastY = w.y;
    return false;
  }

  function randomWanderTarget(w, rng, cx, cy, radius) {
    var a = rng.next() * Math.PI * 2;
    var r = rng.range(radius * 0.3, radius);
    w.tx = cx + Math.cos(a) * r;
    w.ty = cy + Math.sin(a) * r;
  }

  // One wolf update. `ctx` carries the world, the player, the structures,
  // the time of day and the RNG. Returns events: { bit, damage } when the
  // wolf lands a bite, { howl } when it first notices the player.
  function updateWolf(w, ctx, dt) {
    if (w.dead) return null;
    var cfg = window.CFG;
    var ev = null;
    w.stateT += dt;
    if (w.biteCd > 0) w.biteCd -= dt;
    if (w.spikeCd > 0) w.spikeCd -= dt;

    var p = ctx.player;
    var d2p = dist2(w.x, w.y, p.x, p.y);
    var isDay = ctx.isDay;
    var perceive = isDay ? cfg.WOLF_PERCEIVE_DAY : cfg.WOLF_PERCEIVE_NIGHT;
    var canSee = !p.dead && d2p < perceive * perceive;
    if (canSee) w.lastKnown = { x: p.x, y: p.y };

    // Fire fear beats everything: a wolf inside a campfire's light
    // turns and runs. The torch only holds them at arm's length.
    var nearFire = false;
    for (var i = 0; i < ctx.structures.length; i++) {
      var s = ctx.structures[i];
      if (s.kind !== 'campfire') continue;
      if (dist2(w.x, w.y, s.x, s.y) < cfg.WOLF_FEAR_FIRE * cfg.WOLF_FEAR_FIRE) {
        nearFire = true; break;
      }
    }
    var torchHold = p.tools.torch && p.torchLit &&
      d2p < 90 * 90;

    var minT = w.stateT >= MIN_STATE_TIME;
    if (w.state === 'patrol') {
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        randomWanderTarget(w, ctx.rng, ctx.home.x, ctx.home.y, 260);
        w.wanderT = ctx.rng.range(3, 6);
      }
      var arrived = steer(w, ctx.canWalk, dt, cfg.WOLF_SPEED_PATROL);
      if (arrived === 'stuck') randomWanderTarget(w, ctx.rng, ctx.home.x, ctx.home.y, 260);
      if (minT && canSee) { setState(w, 'stalk'); ev = { howl: true }; }
      if (minT && nearFire) setState(w, 'flee');
    } else if (w.state === 'stalk') {
      // Close on the last known position; commit to the chase up close.
      if (w.lastKnown) { w.tx = w.lastKnown.x; w.ty = w.lastKnown.y; }
      steer(w, ctx.canWalk, dt, cfg.WOLF_SPEED_PATROL * 1.5);
      if (minT && nearFire) setState(w, 'flee');
      else if (minT && torchHold) setState(w, 'stalk'); // held at bay, circles
      else if (minT && canSee && d2p < 200 * 200) setState(w, 'chase');
      else if (minT && !canSee && d2p > cfg.WOLF_GIVE_UP * cfg.WOLF_GIVE_UP) setState(w, 'patrol');
    } else if (w.state === 'chase') {
      if (w.lastKnown) { w.tx = w.lastKnown.x; w.ty = w.lastKnown.y; }
      var res = steer(w, ctx.canWalk, dt, cfg.WOLF_SPEED_CHASE);
      if (res === 'stuck') randomWanderTarget(w, ctx.rng, w.x, w.y, 120);
      if (minT && nearFire) setState(w, 'flee');
      else if (minT && torchHold && d2p < 90 * 90) setState(w, 'stalk');
      else if (minT && d2p < cfg.WOLF_ATTACK_RANGE * cfg.WOLF_ATTACK_RANGE) setState(w, 'attack');
      else if (minT && d2p > cfg.WOLF_GIVE_UP * cfg.WOLF_GIVE_UP) setState(w, 'patrol');
    } else if (w.state === 'attack') {
      // Face the player and bite on cooldown; the player can break away.
      if (w.biteCd <= 0 && d2p < (cfg.WOLF_ATTACK_RANGE + 14) * (cfg.WOLF_ATTACK_RANGE + 14)) {
        w.biteCd = cfg.WOLF_BITE_CD;
        ev = { bit: true, damage: cfg.WOLF_BITE, fromX: w.x, fromY: w.y };
      }
      // The bite's knockback pushes the player just out of reach: close
      // the gap again instead of standing at arm's length forever.
      if (d2p >= (cfg.WOLF_ATTACK_RANGE + 14) * (cfg.WOLF_ATTACK_RANGE + 14)) {
        if (w.lastKnown) { w.tx = w.lastKnown.x; w.ty = w.lastKnown.y; }
        steer(w, ctx.canWalk, dt, cfg.WOLF_SPEED_CHASE);
      }
      if (minT && nearFire) setState(w, 'flee');
      else if (minT && d2p > (cfg.WOLF_ATTACK_RANGE + 60) * (cfg.WOLF_ATTACK_RANGE + 60)) setState(w, 'chase');
    } else if (w.state === 'flee') {
      // Run from the fire toward the treeline, then vanish at dawn.
      var fx = w.x - ctx.home.x, fy = w.y - ctx.home.y;
      var fl = Math.sqrt(fx * fx + fy * fy) || 1;
      w.tx = w.x + fx / fl * 200;
      w.ty = w.y + fy / fl * 200;
      steer(w, ctx.canWalk, dt, cfg.WOLF_SPEED_FLEE);
      if (minT && isDay && d2p > 500 * 500) { w.repelled = true; w.dead = true; }
      else if (minT && !nearFire && isDay) setState(w, 'patrol');
      else if (minT && !nearFire && !canSee) setState(w, 'patrol');
    }

    // Spike traps: stepping on one hurts, once per second per wolf.
    if (w.spikeCd <= 0) {
      for (var j = 0; j < ctx.structures.length; j++) {
        var sp = ctx.structures[j];
        if (sp.kind !== 'spike') continue;
        if (dist2(w.x, w.y, sp.x, sp.y) < 24 * 24) {
          w.hp -= cfg.SPIKE_DAMAGE;
          w.spikeCd = 1.0;
          ev = { spikeHit: true, wolf: w };
          if (w.hp <= 0) { w.dead = true; w.repelled = true; }
          break;
        }
      }
    }
    return ev;
  }

  function updateDeer(d, ctx, dt) {
    var cfg = window.CFG;
    d.stateT += dt;
    var p = ctx.player;
    var d2p = dist2(d.x, d.y, p.x, p.y);
    if (d.state === 'graze') {
      d.grazeT -= dt;
      if (d.grazeT <= 0) {
        randomWanderTarget(d, ctx.rng, ctx.home.x, ctx.home.y, 320);
        d.grazeT = ctx.rng.range(3, 7);
      }
      steer(d, ctx.canWalk, dt, 26);
      if (d2p < cfg.DEER_FLEE_RANGE * cfg.DEER_FLEE_RANGE) {
        d.state = 'flee'; d.stateT = 0;
      }
    } else {
      // Run directly away from the player.
      var dx = d.x - p.x, dy = d.y - p.y;
      var l = Math.sqrt(dx * dx + dy * dy) || 1;
      d.tx = d.x + dx / l * 160;
      d.ty = d.y + dy / l * 160;
      steer(d, ctx.canWalk, dt, cfg.DEER_SPEED);
      if (d.stateT > 2.2) { d.state = 'graze'; d.stateT = 0; }
    }
  }

  window.Creatures = {
    createWolf: createWolf, createDeer: createDeer,
    updateWolf: updateWolf, updateDeer: updateDeer
  };
})();
