// NOVA SWARM — entities: the player ship, bullets, swarm enemies, pickups and
// particles. Pure updates on the shared state; main.js owns the loop and scoring.
import { CONFIG } from './config.js';

export function createPlayer(state) {
  return {
    x: CONFIG.width / 2,
    y: CONFIG.height / 2 + 140,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: CONFIG.playerRadius,
    fireCooldown: 0,
    invulnUntil: 0,
    alive: true,
    thrust: 0,
  };
}

export function resetEntities(state) {
  state.bullets = [];
  state.enemies = [];
  state.particles = [];
  state.cores = [];
  state.shockwaves = [];
  state.floaters = [];
  state.player = createPlayer(state);
}

// --- spawning ---------------------------------------------------------------

export function spawnEnemy(state, type, x, y) {
  const def = CONFIG.enemies[type];
  const speedScale = Math.min(1 + (state.wave - 1) * CONFIG.waveSpeedPerWave, CONFIG.waveSpeedCap);
  state.enemies.push({
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * speedScale * state.rng.range(0.9, 1.1),
    score: def.score,
    color: def.color,
    sides: def.sides,
    angle: state.rng.range(0, Math.PI * 2),
    spin: state.rng.range(-2.4, 2.4),
    // Darter charge state.
    chargeTimer: state.rng.range(1.2, 2.4),
    charging: false,
    chargeVx: 0,
    chargeVy: 0,
    // Spinner orbit state.
    orbitAngle: state.rng.range(0, Math.PI * 2),
    flash: 0,
  });
}

export function spawnExplosion(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = state.rng.range(0, Math.PI * 2);
    const v = state.rng.range(speed * 0.3, speed);
    state.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: state.rng.range(0.3, 0.8),
      maxLife: 0.8,
      size: state.rng.range(2, 5),
      color,
    });
  }
  state.particles.push({
    kind: 'ring',
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.4,
    maxLife: 0.4,
    size: 6,
    color,
  });
}

export function spawnCore(state, x, y) {
  const angle = state.rng.range(0, Math.PI * 2);
  state.cores.push({
    x,
    y,
    vx: Math.cos(angle) * 40,
    vy: Math.sin(angle) * 40,
    radius: CONFIG.coreRadius,
    life: CONFIG.coreLifetime,
    maxLife: CONFIG.coreLifetime,
    pulse: state.rng.range(0, Math.PI * 2),
  });
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

// --- per-frame updates ------------------------------------------------------

export function updatePlayer(state, dt) {
  const p = state.player;
  if (!p.alive) return;
  const input = state.input;
  const move = input.moveVector();
  p.vx += move.x * CONFIG.playerAccel * dt;
  p.vy += move.y * CONFIG.playerAccel * dt;
  const damp = Math.exp(-CONFIG.playerDamping * dt);
  p.vx *= damp;
  p.vy *= damp;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > CONFIG.playerMaxSpeed) {
    p.vx = (p.vx / speed) * CONFIG.playerMaxSpeed;
    p.vy = (p.vy / speed) * CONFIG.playerMaxSpeed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(p.radius + 6, Math.min(CONFIG.width - p.radius - 6, p.x));
  p.y = Math.max(p.radius + 84, Math.min(CONFIG.height - p.radius - 6, p.y));
  p.thrust = Math.hypot(move.x, move.y);
  // Aim at the mouse.
  p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  // Fire while the trigger is held.
  p.fireCooldown -= dt;
  if (input.firing && p.fireCooldown <= 0) {
    p.fireCooldown = CONFIG.fireInterval;
    fireBullet(state);
  }
}

function fireBullet(state) {
  const p = state.player;
  const spread = state.rng.range(-0.045, 0.045);
  const angle = p.angle + spread;
  state.bullets.push({
    x: p.x + Math.cos(p.angle) * (p.radius + 8),
    y: p.y + Math.sin(p.angle) * (p.radius + 8),
    vx: Math.cos(angle) * CONFIG.bulletSpeed + p.vx * 0.35,
    vy: Math.sin(angle) * CONFIG.bulletSpeed + p.vy * 0.35,
    radius: CONFIG.bulletRadius,
    damage: CONFIG.bulletDamage,
    life: 1.1,
  });
  state.shotsFired += 1;
  state.sound.shoot();
  // Muzzle flash particle.
  state.particles.push({
    kind: 'spark',
    x: p.x + Math.cos(p.angle) * (p.radius + 10),
    y: p.y + Math.sin(p.angle) * (p.radius + 10),
    vx: Math.cos(angle) * 120,
    vy: Math.sin(angle) * 120,
    life: 0.12,
    maxLife: 0.12,
    size: 3,
    color: '#ffe66d',
  });
}

export function updateBullets(state, dt) {
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > CONFIG.width + 20 || b.y < -20 || b.y > CONFIG.height + 20) {
      state.bullets.splice(i, 1);
    }
  }
}

// Steer each enemy toward the player by its type's behaviour.
export function updateEnemies(state, dt) {
  const p = state.player;
  for (const e of state.enemies) {
    e.angle += e.spin * dt;
    if (e.flash > 0) e.flash -= dt;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (e.type === 'drone') {
      e.vx += (dx / dist) * e.speed * 2.4 * dt;
      e.vy += (dy / dist) * e.speed * 2.4 * dt;
    } else if (e.type === 'darter') {
      e.chargeTimer -= dt;
      if (!e.charging && e.chargeTimer <= 0 && dist < 420) {
        e.charging = true;
        e.chargeVx = (dx / dist) * e.speed * 3.4;
        e.chargeVy = (dy / dist) * e.speed * 3.4;
        e.chargeTimer = 0.55; // charge lasts 0.55 s, then a cooldown follows
      } else if (e.charging && e.chargeTimer <= 0) {
        e.charging = false;
        e.chargeTimer = state.rng.range(1.4, 2.6);
      }
      if (e.charging) {
        e.vx = e.chargeVx;
        e.vy = e.chargeVy;
      } else {
        e.vx += (dx / dist) * e.speed * 1.4 * dt;
        e.vy += (dy / dist) * e.speed * 1.4 * dt;
      }
    } else if (e.type === 'spinner') {
      // Spiral in: orbit around the player while closing the distance.
      e.orbitAngle += dt * 1.5;
      const orbitR = Math.max(120, dist * 0.995);
      const tx = p.x + Math.cos(e.orbitAngle) * orbitR;
      const ty = p.y + Math.sin(e.orbitAngle) * orbitR;
      e.vx += ((tx - e.x) / 60) * dt * 8;
      e.vy += ((ty - e.y) / 60) * dt * 8;
    } else if (e.type === 'splitter') {
      e.vx += (dx / dist) * e.speed * 2.0 * dt;
      e.vy += (dy / dist) * e.speed * 2.0 * dt;
    }
    // Gentle drag so steering stays bounded.
    const drag = Math.exp(-1.6 * dt);
    e.vx *= drag;
    e.vy *= drag;
    const espeed = Math.hypot(e.vx, e.vy);
    const cap = e.type === 'darter' && e.charging ? e.speed * 3.4 : e.speed * 1.6;
    if (espeed > cap) {
      e.vx = (e.vx / espeed) * cap;
      e.vy = (e.vy / espeed) * cap;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // Keep inside the arena (below the HUD).
    if (e.x < e.radius) { e.x = e.radius; e.vx = Math.abs(e.vx); }
    if (e.x > CONFIG.width - e.radius) { e.x = CONFIG.width - e.radius; e.vx = -Math.abs(e.vx); }
    if (e.y < e.radius + 78) { e.y = e.radius + 78; e.vy = Math.abs(e.vy); }
    if (e.y > CONFIG.height - e.radius) { e.y = CONFIG.height - e.radius; e.vy = -Math.abs(e.vy); }
  }
}

export function updateCores(state, dt) {
  for (let i = state.cores.length - 1; i >= 0; i--) {
    const c = state.cores[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= Math.exp(-2.5 * dt);
    c.vy *= Math.exp(-2.5 * dt);
    c.life -= dt;
    c.pulse += dt * 6;
    if (c.life <= 0) state.cores.splice(i, 1);
    // Drift toward the player when close: collecting feels magnetic.
    const p = state.player;
    if (p.alive) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 1) {
        c.vx += (dx / d) * 320 * dt;
        c.vy += (dy / d) * 320 * dt;
      }
    }
  }
}

export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'spark') {
      pt.vx *= Math.exp(-3 * dt);
      pt.vy *= Math.exp(-3 * dt);
    }
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const s = state.shockwaves[i];
    s.life -= dt;
    s.radius += s.speed * dt;
    if (s.life <= 0) state.shockwaves.splice(i, 1);
  }
}

// Split a splitter into drones, a spinner into drones; called on death.
export function splitEnemy(state, e) {
  if (e.type === 'splitter') {
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2 + state.rng.range(-0.3, 0.3);
      spawnEnemy(state, 'drone', e.x + Math.cos(angle) * 20, e.y + Math.sin(angle) * 20);
    }
  } else if (e.type === 'spinner') {
    for (let k = 0; k < 2; k++) {
      const angle = state.rng.range(0, Math.PI * 2);
      spawnEnemy(state, 'drone', e.x + Math.cos(angle) * 18, e.y + Math.sin(angle) * 18);
    }
  }
}
