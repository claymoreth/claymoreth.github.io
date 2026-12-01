// EMBERFALL ISLE — ui.js
// Canvas HUD and menus, drawn in the same flat parchment-and-ink art as
// the world (game-ui-ux: one style, readable at a glance, colour never
// the only signal — every bar has an icon and a label).
(function () {
  'use strict';

  var PARCH = '#f2e6c8', INK = '#2c2c2c', BROWN = '#5a3d22', RED = '#c23c3c';

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(242,230,200,0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = BROWN;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    ctx.strokeStyle = 'rgba(90,61,34,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
  }

  function bar(ctx, x, y, w, h, ratio, fill) {
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#1c1410';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * ratio), h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, y, Math.max(0, w * ratio), 3);
  }

  // Clock text from the cycle: day starts at 06:00, one cycle = 24 h.
  function clockText(game) {
    var hours = 6 + game.dayT * 24;
    if (hours >= 24) hours -= 24;
    var hh = Math.floor(hours);
    var mm = Math.floor((hours - hh) * 60);
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function drawHUD(ctx, game) {
    var cfg = window.CFG;
    var p = game.player;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // ---- top-left: health + hunger ----
    panel(ctx, 10, 10, 216, 64);
    // heart icon
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(24, 32);
    ctx.bezierCurveTo(14, 22, 14, 14, 22, 14);
    ctx.bezierCurveTo(26, 14, 28, 17, 28, 19);
    ctx.bezierCurveTo(28, 17, 30, 14, 34, 14);
    ctx.bezierCurveTo(42, 14, 42, 22, 32, 32);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = INK;
    ctx.fillText('HEALTH', 46, 24);
    bar(ctx, 46, 28, 160, 12, p.hp / cfg.PLAYER_HP_MAX, '#c23c3c');
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(Math.ceil(p.hp) + '', 52, 38);
    // hunger: berry icon
    ctx.fillStyle = '#7a4a9e';
    ctx.beginPath();
    ctx.arc(24, 56, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d23c3c';
    ctx.beginPath();
    ctx.arc(27, 53, 2, 0, Math.PI * 2);
    ctx.fill();
    var lowHunger = p.hunger <= cfg.HUNGER_WARN;
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = lowHunger && Math.sin(game.time * 5) > 0 ? '#c23c3c' : INK;
    ctx.fillText('HUNGER' + (lowHunger ? ' — EAT!' : ''), 46, 54);
    bar(ctx, 46, 58, 160, 12, p.hunger / cfg.PLAYER_HUNGER_MAX, '#e07830');
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(Math.ceil(p.hunger) + '', 52, 68);

    // ---- top-right: day dial ----
    panel(ctx, cfg.VIEW_W - 176, 10, 166, 64);
    var cx = cfg.VIEW_W - 148, cy = 42;
    ctx.fillStyle = '#22304a';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BROWN;
    ctx.lineWidth = 2;
    ctx.stroke();
    // sun / moon marker around the dial by time of day
    var ang = -Math.PI / 2 + game.dayT * Math.PI * 2;
    var mx = cx + Math.cos(ang) * 20, my = cy + Math.sin(ang) * 20;
    ctx.fillStyle = game.isDay ? '#f2c14e' : '#e8e6f0';
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
    if (!game.isDay) {
      ctx.fillStyle = '#22304a';
      ctx.beginPath();
      ctx.arc(mx + 2, my - 1, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = INK;
    ctx.fillText('DAY ' + game.day, cx + 30, 34);
    ctx.font = '12px monospace';
    ctx.fillText(clockText(game), cx + 30, 52);
    if (game.raining) {
      ctx.fillStyle = '#3a6ea5';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('RAIN', cx + 30, 68);
    }

    // ---- objective line (bottom-left, above the hotbar so it never
    // slides underneath the slots) ----
    ctx.font = 'bold 13px monospace';
    var obj = game.objective || '';
    if (obj) {
      var w = ctx.measureText(obj).width + 20;
      panel(ctx, 10, cfg.VIEW_H - 98, w, 24);
      ctx.fillStyle = INK;
      ctx.fillText(obj, 20, cfg.VIEW_H - 81);
    }

    // ---- hotbar (bottom-centre): Axe, Torch, Wall, Campfire, Food ----
    var slots = [
      { key: '1', name: 'Axe', icon: 'axe', count: p.tools.axe ? 1 : 0, owned: p.tools.axe },
      { key: '2', name: 'Torch', icon: 'torch', count: p.tools.torch ? 1 : 0, owned: p.tools.torch },
      { key: '3', name: 'Wall', icon: 'wall', count: p.inv.wood, cost: 4 },
      { key: '4', name: 'Fire', icon: 'fire', count: p.inv.wood, cost: 5 },
      { key: '5', name: 'Food', icon: 'food', count: p.inv.berry + p.inv.cookedFish + p.inv.rawFish }
    ];
    var bw = 52, bh = 52, gap = 6;
    var totalW = slots.length * bw + (slots.length - 1) * gap;
    var bx = (cfg.VIEW_W - totalW) / 2, by = cfg.VIEW_H - 64;
    for (var i = 0; i < slots.length; i++) {
      var sx = bx + i * (bw + gap);
      var sel = game.hotbarSel === i;
      ctx.fillStyle = sel ? 'rgba(242,193,78,0.95)' : 'rgba(242,230,200,0.9)';
      ctx.fillRect(sx, by, bw, bh);
      ctx.strokeStyle = sel ? '#c23c3c' : BROWN;
      ctx.lineWidth = sel ? 3 : 2;
      ctx.strokeRect(sx + 1, by + 1, bw - 2, bh - 2);
      drawSlotIcon(ctx, slots[i].icon, sx + bw / 2, by + 22);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.fillText(slots[i].key + ' ' + slots[i].name, sx + bw / 2, by + 38);
      ctx.font = 'bold 13px monospace';
      var cnt = slots[i].count;
      var affordable = slots[i].cost === undefined || cnt >= slots[i].cost;
      ctx.fillStyle = affordable ? INK : '#c23c3c';
      ctx.fillText(slots[i].owned === false && slots[i].count === 0 ? '—' : String(cnt), sx + bw / 2, by + 50);
      ctx.textAlign = 'left';
    }
    // placement hint
    if (game.placing) {
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      var msg = 'Click to place ' + game.placing.kind + ' — right-click / Esc to cancel';
      ctx.strokeText(msg, cfg.VIEW_W / 2, by - 10);
      ctx.fillText(msg, cfg.VIEW_W / 2, by - 10);
      ctx.textAlign = 'left';
    }

    // ---- toasts (centre-top, fading) ----
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    for (var t = 0; t < game.toasts.length; t++) {
      var toast = game.toasts[t];
      var a = Math.max(0, Math.min(1, toast.life / 0.6));
      ctx.globalAlpha = a;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(toast.text, cfg.VIEW_W / 2, 96 + t * 20);
      ctx.fillStyle = toast.color || '#fff';
      ctx.fillText(toast.text, cfg.VIEW_W / 2, 96 + t * 20);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawSlotIcon(ctx, kind, x, y) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'axe') {
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(6, -8); ctx.stroke();
      ctx.fillStyle = '#b8b8b0';
      ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(12, -2); ctx.lineTo(4, -2); ctx.closePath(); ctx.fill();
    } else if (kind === 'torch') {
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -4); ctx.stroke();
      ctx.fillStyle = '#f2a13c';
      ctx.beginPath(); ctx.moveTo(-4, -4); ctx.quadraticCurveTo(0, -14, 4, -4); ctx.closePath(); ctx.fill();
    } else if (kind === 'wall') {
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(-10, -8, 20, 16);
      ctx.strokeStyle = '#5a3d22';
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -8, 20, 16);
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke();
    } else if (kind === 'fire') {
      ctx.fillStyle = '#e07830';
      ctx.beginPath(); ctx.moveTo(-7, 6); ctx.quadraticCurveTo(0, -12, 7, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.moveTo(-4, 6); ctx.quadraticCurveTo(0, -6, 4, 6); ctx.closePath(); ctx.fill();
    } else { // food: berry
      ctx.fillStyle = '#7a4a9e';
      ctx.beginPath(); ctx.arc(0, 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d23c3c';
      ctx.beginPath(); ctx.arc(2, -1, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawStart(ctx, game) {
    var cfg = window.CFG;
    ctx.fillStyle = '#1d2b1d';
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
    // ember glow at the bottom
    var g = ctx.createRadialGradient(cfg.VIEW_W / 2, cfg.VIEW_H, 40, cfg.VIEW_W / 2, cfg.VIEW_H, 420);
    g.addColorStop(0, 'rgba(224,120,48,0.55)');
    g.addColorStop(1, 'rgba(224,120,48,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'bold 54px monospace';
    ctx.fillText('EMBERFALL ISLE', cfg.VIEW_W / 2, 130);
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#f2c14e';
    ctx.fillText('Gather by day. Build before dark. Survive the wolves.', cfg.VIEW_W / 2, 168);
    panel(ctx, cfg.VIEW_W / 2 - 300, 200, 600, 210);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px monospace';
    var lines = [
      'WASD / arrows — move       Shift — sprint (hungry work)',
      'Mouse — aim, click — chop / mine / pick / fish',
      'E — eat food       C — craft menu       M — mute',
      '1-5 — hotbar: axe, torch, wall, campfire, food',
      'P — pause',
      '',
      'Goal: gather wood and stone, craft a stone axe,',
      'build a campfire and walls, and live through',
      'as many nights as you can. Wolves hunt at night',
      'and fear firelight. Hunger empties — eat berries',
      'and cooked fish, or starve.'
    ];
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cfg.VIEW_W / 2 - 284, 228 + i * 17);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = Math.sin(game.time * 3) > 0 ? '#f2e6c8' : '#f2c14e';
    ctx.fillText('— Press ENTER to begin —', cfg.VIEW_W / 2, 440);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#c9bd9d';
    ctx.fillText('Seed ' + game.world.seed + '  ·  a new island every run — press R on the title screen for a new seed', cfg.VIEW_W / 2, 470);
    ctx.textAlign = 'left';
  }

  function drawPause(ctx, game) {
    var cfg = window.CFG;
    ctx.fillStyle = 'rgba(10,14,30,0.6)';
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
    panel(ctx, cfg.VIEW_W / 2 - 150, cfg.VIEW_H / 2 - 60, 300, 120);
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = 'bold 26px monospace';
    ctx.fillText('PAUSED', cfg.VIEW_W / 2, cfg.VIEW_H / 2 - 16);
    ctx.font = '15px monospace';
    ctx.fillText('P or Esc — resume', cfg.VIEW_W / 2, cfg.VIEW_H / 2 + 16);
    ctx.fillText('M — mute sound', cfg.VIEW_W / 2, cfg.VIEW_H / 2 + 38);
    ctx.textAlign = 'left';
  }

  function drawGameOver(ctx, game) {
    var cfg = window.CFG;
    ctx.fillStyle = 'rgba(20,8,8,0.82)';
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('THE ISLE CLAIMS YOU', cfg.VIEW_W / 2, 150);
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#f2c14e';
    ctx.fillText('You survived ' + game.day + (game.day === 1 ? ' day' : ' days') + ' — score ' + game.score, cfg.VIEW_W / 2, 190);
    panel(ctx, cfg.VIEW_W / 2 - 220, 220, 440, 130);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = '15px monospace';
    var rows = [
      'Wood gathered:  ' + game.stats.wood,
      'Stone gathered: ' + game.stats.stone,
      'Food eaten:     ' + game.stats.eaten,
      'Items crafted:  ' + game.stats.crafted,
      'Wolves repelled: ' + game.stats.repelled,
      'Nights survived: ' + Math.max(0, game.day - 1)
    ];
    for (var i = 0; i < rows.length; i++) {
      ctx.fillText(rows[i], cfg.VIEW_W / 2 - 200, 248 + i * 19);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = Math.sin(game.time * 3) > 0 ? '#f2e6c8' : '#f2c14e';
    ctx.fillText('— Press R to try again —', cfg.VIEW_W / 2, 400);
    ctx.textAlign = 'left';
  }

  function drawCraftMenu(ctx, game) {
    var cfg = window.CFG;
    ctx.fillStyle = 'rgba(10,14,30,0.55)';
    ctx.fillRect(0, 0, cfg.VIEW_W, cfg.VIEW_H);
    var w = 560, h = 300;
    var x = (cfg.VIEW_W - w) / 2, y = (cfg.VIEW_H - h) / 2;
    panel(ctx, x, y, w, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = 'bold 20px monospace';
    ctx.fillText('CRAFT — spend resources to answer the night', x + 20, y + 34);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#5a3d22';
    ctx.fillText('Keys 1-6 craft · C / Esc closes · cooking needs a campfire nearby', x + 20, y + 54);
    var list = window.Craft.recipes();
    var nearFire = !!window.Craft.nearestCampfire(game.structures, game.player.x, game.player.y, 160);
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var ry = y + 74 + i * 36;
      var sel = game.craftSel === i;
      if (sel) {
        ctx.fillStyle = 'rgba(242,193,78,0.5)';
        ctx.fillRect(x + 12, ry - 20, w - 24, 32);
      }
      var check = window.Craft.canCraft(game.player.inv, game.player, r.id, nearFire);
      ctx.font = 'bold 15px monospace';
      ctx.fillStyle = check.ok ? INK : '#8a6a4a';
      ctx.fillText((i + 1) + '. ' + r.name, x + 20, ry);
      // cost with have/need colour
      var costStr = '';
      for (var k in r.cost) costStr += k + ' ' + r.cost[k] + '  ';
      ctx.font = '13px monospace';
      ctx.fillStyle = check.ok ? '#3d6b2f' : '#c23c3c';
      ctx.fillText(costStr, x + 220, ry);
      ctx.fillStyle = '#5a3d22';
      ctx.font = '12px monospace';
      ctx.fillText(r.desc, x + 20, ry + 13);
      if (!check.ok) {
        ctx.fillStyle = '#c23c3c';
        ctx.fillText('— ' + check.why, x + 420, ry);
      }
    }
    ctx.textAlign = 'left';
  }

  window.UI = {
    drawHUD: drawHUD, drawStart: drawStart, drawPause: drawPause,
    drawGameOver: drawGameOver, drawCraftMenu: drawCraftMenu,
    clockText: clockText
  };
})();
