// hud.js — everything drawn in screen space: fuel/hull bars, objective
// and storm clock, return margin, discovery log, minimap, banners,
// the star-chart overlay, and the title / pause / win / lose screens.
// All text uses the system font stack; nothing is loaded from the net.

import { atlasCount, atlasEntries, ATLAS_TOTAL } from './scan.js';
import { returnMargin, UPGRADES } from './resources.js';

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

export function drawHUD(ctx, G) {
  const W = G.view.w;
  const H = G.view.h;
  const res = G.res;

  // --- top-left: fuel, hull, salvage, cargo ---
  const fuelFrac = res.fuel / res.fuelMax;
  bar(ctx, 14, 14, 230, 20, fuelFrac, fuelFrac < 0.25 ? '#e84a3a' : '#3fae5a',
    'FUEL', `${Math.floor(res.fuel)} / ${res.fuelMax}`);
  const hullFrac = res.hull / res.hullMax;
  bar(ctx, 14, 40, 230, 20, hullFrac, hullFrac < 0.3 ? '#e84a3a' : '#4a90d8',
    'HULL', `${Math.floor(res.hull)} / ${res.hullMax}`);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`SALVAGE  ${Math.floor(res.salvage)}`, 14, 76);
  const cargoText = Object.entries(res.cargo)
    .map(([k, v]) => `${k} ${v}`).join('  ·  ') || 'Cargo empty';
  ctx.fillStyle = '#cfd8e8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`CARGO  ${cargoText}`, 14, 94);

  // --- top-center: objective + storm clock ---
  ctx.textAlign = 'center';
  const next = nextObjective(G);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(next, W / 2, 26);
  const stormLeft = G.hazards.storm;
  ctx.fillStyle = stormLeft < 120 ? '#ff6a5a' : '#ffd76a';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`STORM ${fmtTime(stormLeft)}`, W / 2, 50);
  if (G.hazards.flarePhase === 'warning') {
    ctx.fillStyle = '#ff6a5a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`FLARE IN ${Math.ceil(G.hazards.flareT)}s — SHELTER!`, W / 2, 70);
  } else if (G.hazards.flarePhase === 'active') {
    ctx.fillStyle = '#ff6a5a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('SOLAR FLARE — TAKE COVER', W / 2, 70);
  }
  ctx.textAlign = 'left';

  // --- top-right: return margin + mute ---
  const margin = returnMargin(G);
  const ok = res.fuel >= margin;
  ctx.textAlign = 'right';
  ctx.fillStyle = ok ? '#8fe8a8' : '#ff6a5a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`RETURN HOME ~${margin} fuel ${ok ? '✓' : '— SHORT!'}`, W - 14, 26);
  ctx.fillStyle = '#cfd8e8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(G.audio.muted ? 'MUTED (U)' : 'SOUND ON (U)', W - 14, 46);
  ctx.fillText('M — STAR CHART', W - 14, 64);
  ctx.textAlign = 'left';

  // --- right: discovery log (last 6 entries, wrapped, never trimmed) ---
  // Long entries used to be trimmed to one line, which cut scan results
  // and survey messages mid-information ("Scan: HELIO STATION — Home,
  // ric…") and hid exactly the fact the player had clicked to learn.
  // Entries now wrap onto a second line; the panel grows with the lines.
  const logW = 268;
  const logX = W - logW - 14;
  const logY = 84;
  ctx.font = '12px system-ui, sans-serif';
  const wrapLine = (text) => {
    const words = text.split(' ');
    const lines = [''];
    for (const w of words) {
      const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w;
      if (ctx.measureText(test).width > logW - 20 && lines[lines.length - 1]) lines.push(w);
      else lines[lines.length - 1] = test;
    }
    return lines.slice(0, 2); // at most two lines per entry
  };
  const logWrapped = G.logEntries.slice(-6).map((e) => ({
    kind: e.kind,
    lines: wrapLine(`${fmtTime(e.t)}  ${e.text}`),
  }));
  const logLines = logWrapped.reduce((n, w) => n + w.lines.length, 0);
  const logH = 36 + logLines * 17 + 8;
  ctx.fillStyle = 'rgba(8, 12, 24, 0.66)';
  ctx.fillRect(logX, logY, logW, logH);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.strokeRect(logX + 0.5, logY + 0.5, logW, logH);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', logX + 10, logY + 15);
  ctx.font = '12px system-ui, sans-serif';
  let logLineY = logY + 36;
  for (const { kind, lines } of logWrapped) {
    ctx.fillStyle = kind === 'gold' ? '#ffd76a' : kind === 'red' ? '#ff8a7a' : '#dfe6f2';
    for (const ln of lines) {
      ctx.fillText(ln, logX + 10, logLineY);
      logLineY += 17;
    }
  }

  // --- bottom-right: minimap ---
  drawMinimap(ctx, G);

  // --- bottom-left: context hint (hold-E action / docked upgrades) ---
  drawContextHint(ctx, G);

  // --- banner ---
  if (G.bannerText && G.time < G.bannerUntil) {
    const alpha = Math.min(1, (G.bannerUntil - G.time) / 0.8);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(G.bannerText, W / 2, H * 0.28);
    ctx.fillStyle = '#fff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(G.bannerSub, W / 2, H * 0.28 + 26);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function nextObjective(G) {
  const count = atlasCount(G);
  if (count >= ATLAS_TOTAL) return 'ATLAS COMPLETE — dock at Helio Station!';
  const entries = atlasEntries(G);
  const todo = entries.find((e) => !e.done && !e.hidden);
  if (!todo) return `Atlas ${count}/${ATLAS_TOTAL} — find the hidden world`;
  return `Survey ${todo.name} — Atlas ${count}/${ATLAS_TOTAL}`;
}

function drawMinimap(ctx, G) {
  const W = G.view.w;
  const H = G.view.h;
  const size = 168;
  const x0 = W - size - 14;
  const y0 = H - size - 14;
  const range = 2600; // world units across the map
  const toMap = (wx, wy) => [
    x0 + size / 2 + (wx / range) * size,
    y0 + size / 2 + (wy / range) * size,
  ];
  ctx.fillStyle = 'rgba(8, 12, 24, 0.66)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
  // Belt ring.
  ctx.strokeStyle = 'rgba(200,200,200,0.25)';
  ctx.beginPath();
  const [bcx, bcy] = toMap(G.system.belt.x, G.system.belt.y);
  ctx.arc(bcx, bcy, (G.system.belt.radius / range) * size, 0, Math.PI * 2);
  ctx.stroke();
  // Planets.
  for (const p of G.system.planets) {
    if (p.hidden && !p.revealed) continue;
    const [mx, my] = toMap(p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(mx, my, p.id === 'helio' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (!p.surveyed && p.id !== 'helio') {
      ctx.strokeStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ship.
  const [sx, sy] = toMap(G.ship.x, G.ship.y);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawContextHint(ctx, G) {
  const H = G.view.h;
  let lines = [];
  if (G.holdHint) lines.push(`Hold E — ${G.holdHint}`);
  if (G.ship.docked) {
    lines.push('DOCKED — upgrades (salvage):');
    for (const u of UPGRADES) {
      const owned = G.upgrades[u.id];
      lines.push(`  [${u.key}] ${u.name} — ${owned ? 'INSTALLED' : `${u.cost} salvage`}`);
    }
    lines.push('Thrust (WASD) to undock.');
  } else if (G.scan.target) {
    lines.push(`Surveying ${G.scan.target.name}… ${Math.round((G.scan.progress / 1.5) * 100)}%`);
  }
  if (lines.length === 0) return;
  ctx.fillStyle = 'rgba(8, 12, 24, 0.66)';
  const w = 300;
  const h = lines.length * 18 + 12;
  ctx.fillRect(14, H - h - 14, w, h);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '13px system-ui, sans-serif';
  lines.forEach((ln, i) => ctx.fillText(ln, 24, H - h - 14 + 22 + i * 18));
}

// Survey progress ring around the target, drawn in world space.
export function drawSurveyRing(ctx, G) {
  if (!G.scan.target || !G.scan.target.r) return;
  const p = G.scan.target;
  const frac = G.scan.progress / 1.5;
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r + 84, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// ---- overlays ----

function panel(ctx, G, title) {
  const W = G.view.w;
  const H = G.view.h;
  ctx.fillStyle = 'rgba(4, 6, 14, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, W / 2, H * 0.24);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, G) {
  panel(ctx, G, 'VEYLA REACH');
  const W = G.view.w;
  const H = G.view.h;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Chart the unmapped Reach. Survey every world, find the lost', W / 2, H * 0.24 + 44);
  ctx.fillText('colony ship Meridian and the hidden world Aurora — then come home', W / 2, H * 0.24 + 68);
  ctx.fillText('before the solar storm arrives in 15:00.', W / 2, H * 0.24 + 92);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const lines = [
    'WASD / Arrows — thrust (Newtonian drift, gravity slingshots)',
    'Mouse click — scan pulse (reveals richness)    E (hold) — refuel at dock / mine ice / scoop gas',
    'M / Tab — star chart    P — pause    R — restart    U — mute',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, H * 0.24 + 140 + i * 26));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('ENTER or CLICK to launch', W / 2, H * 0.24 + 240);
  ctx.fillStyle = '#8fa0b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Best Atlas this session: ${G.bestAtlas}/${ATLAS_TOTAL}`, W / 2, H * 0.24 + 272);
  ctx.textAlign = 'left';
}

export function drawPaused(ctx, G) {
  panel(ctx, G, 'PAUSED');
  const W = G.view.w;
  const H = G.view.h;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('P — resume    R — restart mission', W / 2, H * 0.24 + 60);
  ctx.textAlign = 'left';
}

export function drawWin(ctx, G) {
  panel(ctx, G, 'ATLAS COMPLETE');
  const W = G.view.w;
  const H = G.view.h;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('You charted the Veyla Reach and brought the survey home.', W / 2, H * 0.24 + 44);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE  ${G.finalScore}`, W / 2, H * 0.24 + 96);
  ctx.fillStyle = '#fff';
  ctx.font = '16px system-ui, sans-serif';
  const s = G.finalStats;
  // Discoveries max out at 7, not 8: Helio Station is charted at
  // launch and never goes through a survey, so a completed game
  // always showed "Discoveries 7/8" — as if one were missing.
  ctx.fillText(`Time to spare ${fmtTime(s.timeLeft)}  ·  Salvage ${s.salvage}  ·  Discoveries ${s.discoveries}/7`, W / 2, H * 0.24 + 132);
  ctx.fillText(`Hull ${Math.floor(s.hull)}%  ·  Fuel ${Math.floor(s.fuel)} left`, W / 2, H * 0.24 + 158);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('R — fly again', W / 2, H * 0.24 + 204);
  ctx.textAlign = 'left';
}

export function drawLose(ctx, G) {
  panel(ctx, G, 'MISSION LOST');
  const W = G.view.w;
  const H = G.view.h;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(G.loseReason || 'The Reach keeps its secrets.', W / 2, H * 0.24 + 44);
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Atlas ${atlasCount(G)}/${ATLAS_TOTAL}  ·  Survived ${fmtTime(G.time)}`, W / 2, H * 0.24 + 80);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('R — try again', W / 2, H * 0.24 + 126);
  ctx.textAlign = 'left';
}

// Full star chart: every world, its survey state, resource and richness.
export function drawStarChart(ctx, G) {
  const W = G.view.w;
  const H = G.view.h;
  ctx.fillStyle = 'rgba(4, 6, 14, 0.88)';
  ctx.fillRect(0, 0, W, H);
  const pw = Math.min(560, W - 80);
  const px = (W - pw) / 2;
  const py = Math.max(40, H * 0.12);
  ctx.fillStyle = '#0c1424';
  ctx.fillRect(px, py, pw, 430);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.5, py + 0.5, pw, 430);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR CHART — VEYLA REACH', W / 2, py + 36);
  ctx.textAlign = 'left';
  ctx.font = '14px system-ui, sans-serif';
  const entries = atlasEntries(G);
  entries.forEach((e, i) => {
    const y = py + 70 + i * 38;
    const p = e.id === 'belt' ? null : G.system.planets.find((q) => q.id === e.id);
    const dist = p ? Math.round(Math.hypot(G.ship.x - p.x, G.ship.y - p.y)) : null;
    ctx.fillStyle = e.done ? '#8fe8a8' : '#dfe6f2';
    ctx.fillText(e.done ? '✓' : '○', px + 18, y);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(e.hidden ? '??? — HIDDEN WORLD' : e.name, px + 44, y);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8e8';
    let detail = '';
    if (e.hidden) detail = 'Find the alien beacon on VESK.';
    else if (p) {
      const rich = (p.surveyed || G.upgrades.scanner) ? `richness ${p.richness}/5` : 'richness ?';
      detail = `${p.resource} · ${rich}${dist !== null ? ` · ${dist} away` : ''}`;
    } else {
      detail = 'Ice + rock · mine fuel with E';
    }
    ctx.fillText(detail, px + 44, y + 17);
  });
  ctx.fillStyle = '#8fa0b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('M / Tab — close chart', px + 18, py + 430 - 16);
}
