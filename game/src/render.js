// NOVA SWARM — canvas rendering: starfield, cores, enemies, bullets, the player
// ship, particles, shockwaves and floating score text. One function, one frame.
import { CONFIG } from './config.js';

let stars = null;

function getStars(rng) {
  if (stars) return stars;
  stars = [];
  const layers = [
    { count: 70, size: 1, speed: 6, alpha: 0.5 },
    { count: 40, size: 1.6, speed: 14, alpha: 0.75 },
    { count: 18, size: 2.4, speed: 26, alpha: 1 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x: rng.range(0, CONFIG.width),
        y: rng.range(0, CONFIG.height),
        size: layer.size,
        speed: layer.speed,
        alpha: layer.alpha,
      });
    }
  }
  return stars;
}

function drawPolygon(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function render(state, ctx) {
  const { width, height } = CONFIG;
  // Screen shake: offset the whole scene briefly after a hit or a bomb.
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate(
      state.rng.range(-state.shake, state.shake) * 0.5,
      state.rng.range(-state.shake, state.shake) * 0.5,
    );
  }
  // Background: deep navy gradient.
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#070d1f');
  bg.addColorStop(1, '#03040a');
  ctx.fillStyle = bg;
  ctx.fillRect(-30, -30, width + 60, height + 60);

  // Starfield drifts slowly downward.
  const starList = getStars(state.rng);
  for (const s of starList) {
    const y = (s.y + state.time * s.speed) % height;
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(s.x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Nebula blobs: two soft radial gradients, fixed in place.
  const neb1 = ctx.createRadialGradient(240, 180, 10, 240, 180, 320);
  neb1.addColorStop(0, 'rgba(76, 201, 240, 0.07)');
  neb1.addColorStop(1, 'rgba(76, 201, 240, 0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, width, height);
  const neb2 = ctx.createRadialGradient(1060, 560, 10, 1060, 560, 360);
  neb2.addColorStop(0, 'rgba(255, 77, 109, 0.06)');
  neb2.addColorStop(1, 'rgba(255, 77, 109, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, width, height);

  // Arena frame under the HUD.
  ctx.strokeStyle = 'rgba(127, 168, 217, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(10.5, 82.5, width - 21, height - 93);

  // Cores (pickups): pulsing gold diamonds.
  for (const c of state.cores) {
    const blink = 0.65 + 0.35 * Math.sin(c.pulse);
    const fade = Math.min(1, c.life / 2);
    ctx.save();
    ctx.globalAlpha = blink * fade;
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffe66d';
    ctx.shadowColor = '#ffe66d';
    ctx.shadowBlur = 12;
    const r = c.radius * (0.85 + 0.15 * Math.sin(c.pulse));
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
    ctx.restore();
  }

  // Enemies: bright polygons with a dark core and a white flash on hit.
  for (const e of state.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 14;
    drawPolygon(ctx, 0, 0, e.radius, e.sides, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(3, 4, 10, 0.85)';
    drawPolygon(ctx, 0, 0, e.radius * 0.45, e.sides, 0);
    ctx.fill();
    // Health pips for tough enemies.
    if (e.maxHp > 1) {
      ctx.rotate(-e.angle);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.hp; i++) {
        ctx.fillRect(-((e.hp - 1) * 7) / 2 + i * 7 - 2, -e.radius - 12, 4, 4);
      }
    }
    ctx.restore();
  }

  // Bullets: hot yellow-white streaks.
  ctx.save();
  ctx.fillStyle = '#fff3b0';
  ctx.shadowColor = '#ffe66d';
  ctx.shadowBlur = 8;
  for (const b of state.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Player ship: a cyan dart with a white core and engine flame.
  const p = state.player;
  if (p.alive && state.mode !== 'gameover') {
    const blink = state.time < p.invulnUntil;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (blink && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    // Engine flame.
    const flame = 10 + p.thrust * 8 + Math.sin(state.time * 40) * 3;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-p.radius - 2, 5);
    ctx.lineTo(-p.radius - flame, 0);
    ctx.lineTo(-p.radius - 2, -5);
    ctx.closePath();
    ctx.fill();
    // Hull.
    ctx.fillStyle = '#4cc9f0';
    ctx.shadowColor = '#4cc9f0';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(p.radius + 6, 0);
    ctx.lineTo(-p.radius, 10);
    ctx.lineTo(-p.radius + 5, 0);
    ctx.lineTo(-p.radius, -10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Particles: sparks and expanding rings.
  for (const pt of state.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    if (pt.kind === 'spark') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    } else {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size + (1 - a) * 46, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Shockwaves from nova bombs.
  for (const s of state.shockwaves) {
    const a = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Floating score text.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
  for (const f of state.floaters) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();

  // Nova flash: a white veil that fades right after the bomb.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${state.flash})`;
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  // Low-lives warning: a red edge pulse when one ship is left.
  if (state.mode === 'playing' && state.lives === 1 && p.alive) {
    const pulse = 0.10 + 0.06 * Math.sin(state.time * 5);
    const edge = ctx.createLinearGradient(0, 0, 0, height);
    edge.addColorStop(0, `rgba(255, 77, 109, ${pulse})`);
    edge.addColorStop(0.12, 'rgba(255, 77, 109, 0)');
    edge.addColorStop(0.88, 'rgba(255, 77, 109, 0)');
    edge.addColorStop(1, `rgba(255, 77, 109, ${pulse})`);
    ctx.fillStyle = edge;
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  ctx.restore();
}
