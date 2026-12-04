// particles.js — thrust exhaust, impact bursts, scan pulses, and the
// trauma-based screen shake. Trauma is squared, so small bumps barely
// move the camera and hard hits really do.

export function createParticles() {
  return { list: [], trauma: 0 };
}

export function spawnThrust(G) {
  const ship = G.ship;
  const back = ship.angle + Math.PI;
  const px = ship.x + Math.cos(back) * 14;
  const py = ship.y + Math.sin(back) * 14;
  for (let i = 0; i < 2; i++) {
    G.particles.list.push({
      x: px + (Math.random() - 0.5) * 6,
      y: py + (Math.random() - 0.5) * 6,
      vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 40 - ship.vx * 0.2,
      vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 40 - ship.vy * 0.2,
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.55,
      size: 2 + Math.random() * 2,
      color: Math.random() < 0.5 ? '#ffb060' : '#ffe08a',
    });
  }
}

export function spawnBurst(G, x, y, color, n) {
  const count = Math.min(40, Math.max(1, Math.round(n)));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 160;
    G.particles.list.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

export function addTrauma(G, amount) {
  G.particles.trauma = Math.min(1, G.particles.trauma + amount);
}

export function updateParticles(G, dt) {
  const p = G.particles;
  p.trauma = Math.max(0, p.trauma - dt * 1.6);
  for (let i = p.list.length - 1; i >= 0; i--) {
    const pt = p.list[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
    pt.life -= dt;
    if (pt.life <= 0) p.list.splice(i, 1);
  }
  if (p.list.length > 400) p.list.splice(0, p.list.length - 400);
}

// Camera shake offset for this frame: trauma squared, summed sines.
export function shakeOffset(G, time) {
  const t = G.particles.trauma;
  if (t <= 0) return { x: 0, y: 0 };
  const s = t * t * 14;
  return {
    x: s * (Math.sin(time * 47.3) + Math.sin(time * 23.7) * 0.6),
    y: s * (Math.cos(time * 39.1) + Math.sin(time * 29.3) * 0.6),
  };
}

export function drawParticles(ctx, G) {
  for (const pt of G.particles.list) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
