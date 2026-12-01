// EMBERFALL ISLE — render.js (part 1: world, nodes, structures)
// All art is hand-drawn in code: flat colours, dark outlines, no image
// assets. One job per function; main.js calls drawScene.
(function () {
  'use strict';

  // Deterministic per-tile variation from the tile coordinates alone,
  // so the same world always looks the same.
  function tileHash(gx, gy) {
    var h = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }

  function circle(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  function drawTiles(ctx, game, cam) {
    var world = game.world, cfg = window.CFG;
    var t = cfg.TILE;
    var x0 = Math.max(0, Math.floor(cam.x / t));
    var y0 = Math.max(0, Math.floor(cam.y / t));
    var x1 = Math.min(world.tx - 1, Math.ceil((cam.x + cfg.VIEW_W) / t));
    var y1 = Math.min(world.ty - 1, Math.ceil((cam.y + cfg.VIEW_H) / t));
    var time = game.time;
    for (var gy = y0; gy <= y1; gy++) {
      for (var gx = x0; gx <= x1; gx++) {
        var tile = world.grid[gy * world.tx + gx];
        var px = gx * t, py = gy * t;
        var h = tileHash(gx, gy);
        if (tile === 0) { // deep water
          ctx.fillStyle = '#2e6f8e';
          ctx.fillRect(px, py, t, t);
          ctx.strokeStyle = 'rgba(255,255,255,0.10)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          var wy = py + 12 + Math.sin(time * 0.8 + gx * 1.3 + gy) * 3;
          ctx.moveTo(px + 6, wy);
          ctx.quadraticCurveTo(px + t / 2, wy + 4, px + t - 6, wy);
          ctx.stroke();
        } else if (tile === 1) { // shallows
          ctx.fillStyle = '#7fc4c9';
          ctx.fillRect(px, py, t, t);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          var sy = py + 14 + Math.sin(time * 1.4 + gx * 2.1 + gy * 0.7) * 3;
          ctx.moveTo(px + 5, sy);
          ctx.quadraticCurveTo(px + t / 2, sy + 4, px + t - 5, sy);
          ctx.stroke();
          ctx.beginPath();
          var sy2 = py + 28 + Math.cos(time * 1.1 + gx + gy * 1.7) * 3;
          ctx.moveTo(px + 8, sy2);
          ctx.quadraticCurveTo(px + t / 2, sy2 + 3, px + t - 8, sy2);
          ctx.stroke();
        } else if (tile === 2) { // sand
          ctx.fillStyle = h > 0.5 ? '#e2cb92' : '#dec68c';
          ctx.fillRect(px, py, t, t);
          ctx.fillStyle = 'rgba(120,90,40,0.35)';
          ctx.fillRect(px + 8 + h * 16, py + 10 + h * 12, 2, 2);
          ctx.fillRect(px + 24 - h * 10, py + 26 - h * 8, 2, 2);
        } else if (tile === 3) { // grass
          ctx.fillStyle = h > 0.66 ? '#6da34f' : h > 0.33 ? '#67a04b' : '#639c48';
          ctx.fillRect(px, py, t, t);
          // grass tufts
          ctx.strokeStyle = 'rgba(40,90,30,0.5)';
          ctx.lineWidth = 1.5;
          var tx0 = px + 6 + h * 22, ty0 = py + 8 + h * 18;
          ctx.beginPath();
          ctx.moveTo(tx0, ty0); ctx.lineTo(tx0 - 2, ty0 - 6);
          ctx.moveTo(tx0 + 4, ty0); ctx.lineTo(tx0 + 4, ty0 - 7);
          ctx.moveTo(tx0 + 8, ty0); ctx.lineTo(tx0 + 10, ty0 - 5);
          ctx.stroke();
          if (h > 0.86) { // a flower
            circle(ctx, px + 28, py + 26, 3, '#e8e6f0', '#5a3d2b');
            circle(ctx, px + 28, py + 26, 1.5, '#f2c14e', null);
          }
        } else if (tile === 4) { // forest floor
          ctx.fillStyle = h > 0.5 ? '#4e7d3a' : '#4a7838';
          ctx.fillRect(px, py, t, t);
          ctx.strokeStyle = 'rgba(30,70,25,0.55)';
          ctx.lineWidth = 1.5;
          var fx0 = px + 10 + h * 18, fy0 = py + 12 + h * 14;
          ctx.beginPath();
          ctx.moveTo(fx0, fy0); ctx.lineTo(fx0 - 2, fy0 - 6);
          ctx.moveTo(fx0 + 4, fy0); ctx.lineTo(fx0 + 5, fy0 - 7);
          ctx.stroke();
        } else { // rock ground
          ctx.fillStyle = h > 0.5 ? '#8a8a7a' : '#84846f';
          ctx.fillRect(px, py, t, t);
          ctx.fillStyle = 'rgba(60,60,50,0.4)';
          ctx.beginPath();
          ctx.moveTo(px + 10, py + 26);
          ctx.lineTo(px + 18, py + 18);
          ctx.lineTo(px + 28, py + 26);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  function drawFishSpots(ctx, game) {
    var time = game.time;
    for (var i = 0; i < game.world.fish.length; i++) {
      var f = game.world.fish[i];
      var bob = Math.sin(time * 1.6 + f.bob) * 2;
      // ripple rings
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y + bob, 10 + ((time * 8 + i * 13) % 14), 0, Math.PI * 2);
      ctx.stroke();
      // two little fish
      ctx.fillStyle = '#3a6ea5';
      ctx.beginPath();
      ctx.ellipse(f.x - 4, f.y + bob, 5, 2.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(f.x + 6, f.y - 3 + bob, 4, 2, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawNodes(ctx, game) {
    var time = game.time;
    for (var i = 0; i < game.world.nodes.length; i++) {
      var n = game.world.nodes[i];
      if (!n.alive) continue;
      var sway = Math.sin(time * 1.2 + n.sway) * 2;
      var flash = n.flash > 0;
      if (n.kind === 'tree') {
        // trunk
        ctx.fillStyle = '#6b4a2f';
        ctx.fillRect(n.x - 4, n.y - 2, 8, 16);
        ctx.strokeStyle = '#3d2a1a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(n.x - 4, n.y - 2, 8, 16);
        // canopy: three overlapping circles, swaying gently
        var cx = n.x + sway;
        circle(ctx, cx - 8, n.y - 12, 11, flash ? '#ffffff' : '#3f7a33', '#2c5424');
        circle(ctx, cx + 8, n.y - 12, 11, flash ? '#ffffff' : '#4a8a3a', '#2c5424');
        circle(ctx, cx, n.y - 22, 12, flash ? '#ffffff' : '#55a047', '#2c5424');
        // hp pips while damaged
        if (n.hp < n.maxHp) {
          ctx.fillStyle = '#2c2c2c';
          ctx.fillRect(n.x - 10, n.y - 40, 20, 4);
          ctx.fillStyle = '#e07830';
          ctx.fillRect(n.x - 10, n.y - 40, 20 * (n.hp / n.maxHp), 4);
        }
      } else if (n.kind === 'rock') {
        ctx.fillStyle = flash ? '#ffffff' : '#9a9a92';
        ctx.strokeStyle = '#5c5c54';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(n.x - 13, n.y + 8);
        ctx.lineTo(n.x - 9, n.y - 10);
        ctx.lineTo(n.x + 2, n.y - 14);
        ctx.lineTo(n.x + 13, n.y - 4);
        ctx.lineTo(n.x + 10, n.y + 8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.moveTo(n.x - 6, n.y - 8);
        ctx.lineTo(n.x + 1, n.y - 11);
        ctx.lineTo(n.x + 4, n.y - 4);
        ctx.lineTo(n.x - 3, n.y - 2);
        ctx.closePath();
        ctx.fill();
        if (n.hp < n.maxHp) {
          ctx.fillStyle = '#2c2c2c';
          ctx.fillRect(n.x - 10, n.y - 22, 20, 4);
          ctx.fillStyle = '#e07830';
          ctx.fillRect(n.x - 10, n.y - 22, 20 * (n.hp / n.maxHp), 4);
        }
      } else { // bush
        circle(ctx, n.x - 7, n.y + 2, 9, flash ? '#ffffff' : '#4a8a3a', '#2c5424');
        circle(ctx, n.x + 7, n.y + 2, 9, flash ? '#ffffff' : '#55a047', '#2c5424');
        circle(ctx, n.x, n.y - 5, 10, flash ? '#ffffff' : '#5cb050', '#2c5424');
        // berries
        ctx.fillStyle = '#d23c3c';
        circle(ctx, n.x - 6, n.y - 4, 2.5, '#d23c3c', null);
        circle(ctx, n.x + 5, n.y - 6, 2.5, '#d23c3c', null);
        circle(ctx, n.x + 1, n.y + 3, 2.5, '#d23c3c', null);
      }
    }
  }

  function drawStructures(ctx, game) {
    var time = game.time;
    for (var i = 0; i < game.structures.length; i++) {
      var s = game.structures[i];
      if (s.kind === 'campfire') {
        // stone ring
        ctx.fillStyle = '#8a8a82';
        for (var k = 0; k < 7; k++) {
          var a = k / 7 * Math.PI * 2;
          circle(ctx, s.x + Math.cos(a) * 14, s.y + Math.sin(a) * 10, 4, '#8a8a82', '#5c5c54');
        }
        // logs
        ctx.strokeStyle = '#6b4a2f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.x - 9, s.y + 3); ctx.lineTo(s.x + 9, s.y - 3);
        ctx.moveTo(s.x - 9, s.y - 3); ctx.lineTo(s.x + 9, s.y + 3);
        ctx.stroke();
        // flame: three flickering tongues
        var f1 = 10 + Math.sin(time * 11 + i) * 2.5;
        var f2 = 7 + Math.cos(time * 13 + i * 2) * 2;
        ctx.fillStyle = '#e07830';
        ctx.beginPath();
        ctx.moveTo(s.x - 8, s.y);
        ctx.quadraticCurveTo(s.x - 4, s.y - f1 - 6, s.x, s.y - f1 - 8);
        ctx.quadraticCurveTo(s.x + 4, s.y - f1 - 6, s.x + 8, s.y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f2c14e';
        ctx.beginPath();
        ctx.moveTo(s.x - 5, s.y);
        ctx.quadraticCurveTo(s.x - 2, s.y - f2 - 3, s.x, s.y - f2 - 5);
        ctx.quadraticCurveTo(s.x + 2, s.y - f2 - 3, s.x + 5, s.y);
        ctx.closePath(); ctx.fill();
        // ghost-free: campfires are permanent once built
      } else if (s.kind === 'wall') {
        ctx.fillStyle = '#8a6238';
        ctx.fillRect(s.x - 20, s.y - 18, 40, 36);
        ctx.strokeStyle = '#5a3d22';
        ctx.lineWidth = 2;
        ctx.strokeRect(s.x - 20, s.y - 18, 40, 36);
        ctx.beginPath();
        ctx.moveTo(s.x - 20, s.y - 6); ctx.lineTo(s.x + 20, s.y - 6);
        ctx.moveTo(s.x - 20, s.y + 6); ctx.lineTo(s.x + 20, s.y + 6);
        ctx.stroke();
        ctx.fillStyle = '#3d2a1a';
        ctx.fillRect(s.x - 14, s.y - 14, 3, 3);
        ctx.fillRect(s.x + 11, s.y - 14, 3, 3);
        ctx.fillRect(s.x - 14, s.y + 11, 3, 3);
        ctx.fillRect(s.x + 11, s.y + 11, 3, 3);
        if (s.hp < window.CFG.WALL_HP) {
          ctx.fillStyle = '#2c2c2c';
          ctx.fillRect(s.x - 16, s.y - 26, 32, 4);
          ctx.fillStyle = '#e07830';
          ctx.fillRect(s.x - 16, s.y - 26, 32 * (s.hp / window.CFG.WALL_HP), 4);
        }
      } else if (s.kind === 'spike') {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(s.x - 16, s.y - 12, 32, 24);
        ctx.strokeStyle = '#4a3018';
        ctx.lineWidth = 2;
        ctx.strokeRect(s.x - 16, s.y - 12, 32, 24);
        ctx.fillStyle = '#d8d8c8';
        for (var j = -1; j <= 1; j++) {
          ctx.beginPath();
          ctx.moveTo(s.x + j * 11 - 5, s.y + 8);
          ctx.lineTo(s.x + j * 11, s.y - 10);
          ctx.lineTo(s.x + j * 11 + 5, s.y + 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    // Placement ghost (while the player is placing a build).
    if (game.placing) {
      var g = game.placing;
      var ok = g.valid;
      ctx.globalAlpha = 0.65;
      if (g.kind === 'wall') {
        ctx.fillStyle = ok ? '#8a6238' : '#c23c3c';
        ctx.fillRect(g.x - 20, g.y - 18, 40, 36);
        ctx.strokeStyle = ok ? '#5a3d22' : '#7a1e1e';
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x - 20, g.y - 18, 40, 36);
      } else if (g.kind === 'campfire') {
        circle(ctx, g.x, g.y, 16, ok ? '#8a8a82' : '#c23c3c', '#5c5c54');
        ctx.fillStyle = '#e07830';
        ctx.beginPath();
        ctx.moveTo(g.x - 6, g.y + 2);
        ctx.lineTo(g.x, g.y - 12);
        ctx.lineTo(g.x + 6, g.y + 2);
        ctx.closePath(); ctx.fill();
      } else if (g.kind === 'spike') {
        ctx.fillStyle = ok ? '#7a5230' : '#c23c3c';
        ctx.fillRect(g.x - 16, g.y - 12, 32, 24);
      }
      ctx.globalAlpha = 1;
      // validity hint
      if (!ok && g.why) {
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd9d9';
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = 3;
        ctx.strokeText(g.why, g.x, g.y - 26);
        ctx.fillText(g.why, g.x, g.y - 26);
      }
    }
  }

  window.RenderParts = {
    tileHash: tileHash, circle: circle,
    drawTiles: drawTiles, drawFishSpots: drawFishSpots,
    drawNodes: drawNodes, drawStructures: drawStructures
  };
})();

// ---- part 2: creatures, player, particles, lighting, weather, scene ----

function drawWolf(ctx, w, game) {
  var run = Math.sin(w.phase) * 3;
  var body = '#6f6f78', dark = '#4a4a52';
  ctx.save();
  ctx.translate(w.x, w.y);
  // tail
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.quadraticCurveTo(-22, -6 + run * 0.5, -24, 2);
  ctx.stroke();
  // legs (two pairs, alternating with the run phase)
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-8, 4); ctx.lineTo(-8 + run, 12);
  ctx.moveTo(8, 4); ctx.lineTo(8 - run, 12);
  ctx.moveTo(-4, 4); ctx.lineTo(-4 - run, 12);
  ctx.moveTo(4, 4); ctx.lineTo(4 + run, 12);
  ctx.stroke();
  // body
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // head, facing the player's side
  var dir = game.player.x >= w.x ? 1 : -1;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(15 * dir, -6, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // ears
  ctx.beginPath();
  ctx.moveTo(11 * dir, -12); ctx.lineTo(13 * dir, -19); ctx.lineTo(16 * dir, -12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(17 * dir, -12); ctx.lineTo(19 * dir, -19); ctx.lineTo(22 * dir, -11);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // snout + eye (red glint at night so the threat reads in the dark)
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(21 * dir, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = game.isNight ? '#ff5040' : '#1c1c22';
  ctx.beginPath();
  ctx.arc(15 * dir, -8, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // hp bar while hurt
  if (w.hp < window.CFG.WOLF_HP) {
    ctx.fillStyle = '#2c2c2c';
    ctx.fillRect(w.x - 14, w.y - 26, 28, 4);
    ctx.fillStyle = '#d23c3c';
    ctx.fillRect(w.x - 14, w.y - 26, 28 * (w.hp / window.CFG.WOLF_HP), 4);
  }
}

function drawDeer(ctx, d) {
  var run = Math.sin(d.phase) * 2.5;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, 2); ctx.lineTo(-8 + run, 11);
  ctx.moveTo(8, 2); ctx.lineTo(8 - run, 11);
  ctx.moveTo(-4, 2); ctx.lineTo(-4 - run, 11);
  ctx.moveTo(4, 2); ctx.lineTo(4 + run, 11);
  ctx.stroke();
  ctx.fillStyle = '#c49a62';
  ctx.beginPath();
  ctx.ellipse(0, -2, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 2;
  ctx.stroke();
  // neck + head
  ctx.fillStyle = '#c49a62';
  ctx.beginPath();
  ctx.ellipse(12, -10, 4, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(15, -16, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // antlers
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, -20); ctx.lineTo(10, -27); ctx.lineTo(7, -25);
  ctx.moveTo(12, -20); ctx.lineTo(14, -28); ctx.lineTo(17, -26);
  ctx.stroke();
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath();
  ctx.arc(16, -17, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, game) {
  var p = game.player;
  var legSwing = p.moving ? Math.sin(p.walkPhase) * 4 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing, 1);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-3, 2); ctx.lineTo(-3 + legSwing, 12);
  ctx.moveTo(3, 2); ctx.lineTo(3 - legSwing, 12);
  ctx.stroke();
  // ember-orange cloak (the player's signature colour)
  ctx.fillStyle = '#e07830';
  ctx.beginPath();
  ctx.moveTo(-9, 10);
  ctx.quadraticCurveTo(-12, -8, -6, -12);
  ctx.quadraticCurveTo(0, -16, 6, -12);
  ctx.quadraticCurveTo(12, -8, 9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a3d16';
  ctx.lineWidth = 2;
  ctx.stroke();
  // hood + face
  ctx.fillStyle = '#c05f22';
  ctx.beginPath();
  ctx.arc(0, -13, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(2, -12, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath();
  ctx.arc(4, -13, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // swinging arm with axe (or bare hand) — the gather swing reads here
  var armAngle = p.swingAnim > 0
    ? -1.9 + (1 - p.swingAnim / 0.45) * 2.4
    : -0.5 + Math.sin(p.walkPhase) * 0.15;
  ctx.save();
  ctx.translate(6, -6);
  ctx.rotate(armAngle);
  ctx.strokeStyle = '#f2c9a0';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(10, 0);
  ctx.stroke();
  if (p.tools.axe) {
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillStyle = '#b8b8b0';
    ctx.beginPath();
    ctx.moveTo(16, -5); ctx.lineTo(22, 0); ctx.lineTo(16, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c5c54';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
  // torch in the other hand, lit
  if (p.tools.torch && p.torchLit) {
    ctx.save();
    ctx.translate(-7, -4);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-3, -10);
    ctx.stroke();
    var fl = 5 + Math.sin(game.time * 12) * 1.5;
    ctx.fillStyle = '#f2a13c';
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.quadraticCurveTo(-3, -10 - fl - 4, 0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // fishing line while a cast is running
  if (p.fishing > 0 && p.fishSpot) {
    ctx.strokeStyle = 'rgba(240,240,230,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 6);
    ctx.lineTo(p.fishSpot.x, p.fishSpot.y);
    ctx.stroke();
    // bobber
    ctx.fillStyle = '#d23c3c';
    ctx.beginPath();
    ctx.arc(p.fishSpot.x, p.fishSpot.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, game) {
  for (var i = 0; i < game.particles.length; i++) {
    var pt = game.particles[i];
    var a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  for (var i = 0; i < game.floaters.length; i++) {
    var f = game.floaters[i];
    var a = Math.max(0, Math.min(1, f.life / 0.5));
    ctx.globalAlpha = a;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// Night darkness with warm holes of light. The offscreen canvas is filled
// with dark blue at the night alpha, then light radii are punched out with
// destination-out gradients, so campfires and torches genuinely light the
// dark instead of just drawing a glow sprite on top.
var _lightCanvas = null;
function drawLighting(ctx, game, cam) {
  var cfg = window.CFG;
  var night = game.nightAlpha; // 0 = full day, 1 = full night
  if (night <= 0.01) return;
  if (!_lightCanvas) {
    _lightCanvas = document.createElement('canvas');
    _lightCanvas.width = cfg.VIEW_W;
    _lightCanvas.height = cfg.VIEW_H;
  }
  var lc = _lightCanvas.getContext('2d');
  lc.clearRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = 'rgba(8,12,42,' + (night * 0.78).toFixed(3) + ')';
  lc.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  function hole(x, y, r) {
    var sx = x - cam.x, sy = y - cam.y;
    if (sx < -r || sx > cfg.VIEW_W + r || sy < -r || sy > cfg.VIEW_H + r) return;
    var g = lc.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, r, 0, Math.PI * 2);
    lc.fill();
  }
  for (var i = 0; i < game.structures.length; i++) {
    var s = game.structures[i];
    if (s.kind === 'campfire') hole(s.x, s.y, cfg.CAMPFIRE_LIGHT);
  }
  var p = game.player;
  if (p.tools.torch && p.torchLit) hole(p.x, p.y, cfg.TORCH_LIGHT);
  else hole(p.x, p.y, 52); // the player is always faintly visible
  ctx.drawImage(_lightCanvas, 0, 0);
  // Warm tint inside the firelight so the dark reads as fire, not fog.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (var j = 0; j < game.structures.length; j++) {
    var s2 = game.structures[j];
    if (s2.kind !== 'campfire') continue;
    var sx = s2.x - cam.x, sy = s2.y - cam.y;
    var g2 = ctx.createRadialGradient(sx, sy, 4, sx, sy, cfg.CAMPFIRE_LIGHT * 0.7);
    g2.addColorStop(0, 'rgba(242,150,50,0.20)');
    g2.addColorStop(1, 'rgba(242,150,50,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(sx, sy, cfg.CAMPFIRE_LIGHT * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain(ctx, game) {
  if (!game.raining) return;
  var cfg = window.CFG;
  ctx.strokeStyle = 'rgba(180,200,230,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (var i = 0; i < game.rainDrops.length; i++) {
    var d = game.rainDrops[i];
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + game.wind * 0.12, d.y + 14);
  }
  ctx.stroke();
}

function drawScene(ctx, game, cam) {
  var cfg = window.CFG;
  ctx.save();
  // Camera: smooth follow + trauma shake offset, applied last.
  var sx = cam.shakeX || 0, sy = cam.shakeY || 0;
  ctx.translate(-Math.round(cam.x + sx), -Math.round(cam.y + sy));
  var P = window.RenderParts;
  P.drawTiles(ctx, game, cam);
  P.drawFishSpots(ctx, game);
  P.drawNodes(ctx, game);
  P.drawStructures(ctx, game);
  for (var i = 0; i < game.deer.length; i++) drawDeer(ctx, game.deer[i]);
  for (var j = 0; j < game.wolves.length; j++) {
    if (!game.wolves[j].dead) drawWolf(ctx, game.wolves[j], game);
  }
  drawPlayer(ctx, game);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
  ctx.restore();
  // Screen-space passes: rain, then night lighting, then the hurt vignette.
  drawRain(ctx, game);
  drawLighting(ctx, game, cam);
  var p = game.player;
  if (p.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(200,30,30,' + (p.hurtFlash * 0.55).toFixed(3) + ')';
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
  }
  if (p.hunger <= cfg.HUNGER_WARN && !p.dead && Math.sin(game.time * 4) > 0) {
    ctx.fillStyle = 'rgba(200,120,20,0.10)';
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
  }
}

window.Render = {
  drawScene: drawScene, drawWolf: drawWolf, drawDeer: drawDeer,
  drawPlayer: drawPlayer
};
