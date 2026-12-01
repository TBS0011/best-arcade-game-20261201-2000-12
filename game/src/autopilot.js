// NOVA SWARM — autopilot. Flies the ship the way a decent player would: aim at
// the nearest hostile, chase cores, keep clear of what is about to hit it.
// Drives the same Input object a human uses, so it also powers the title-screen
// demo and the deterministic ?shot= screenshots.
import { CONFIG } from './config.js';

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best ? { enemy: best, dist: bestD } : null;
}

function nearestCore(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const c of state.cores) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best ? { core: best, dist: bestD } : null;
}

export function driveAutopilot(state, skill) {
  const input = state.input;
  const p = state.player;
  input.keys.clear();
  if (!p.alive) {
    input.mouse.down = false;
    return;
  }
  if (skill === 'none') {
    // A helpless pilot: no fire, no movement. Used by the game-over screenshot.
    input.mouse.down = false;
    return;
  }
  const foe = nearestEnemy(state);
  const core = nearestCore(state);

  // Aim and fire at the nearest hostile.
  if (foe) {
    const lead = 0.12;
    input.mouse.x = foe.enemy.x + foe.enemy.vx * lead;
    input.mouse.y = foe.enemy.y + foe.enemy.vy * lead;
    input.mouse.down = true;
  } else {
    input.mouse.down = false;
  }

  // Movement: chase a nearby core, flee a close hostile, else hold mid-field.
  let mx = 0;
  let my = 0;
  if (core && core.dist < 340) {
    mx = (core.core.x - p.x) / core.dist;
    my = (core.core.y - p.y) / core.dist;
  } else if (foe && foe.dist < 150) {
    mx = (p.x - foe.enemy.x) / foe.dist;
    my = (p.y - foe.enemy.y) / foe.dist;
  } else {
    const cx = CONFIG.width / 2;
    const cy = CONFIG.height / 2 + 60;
    const d = Math.hypot(cx - p.x, cy - p.y);
    if (d > 160) {
      mx = (cx - p.x) / d;
      my = (cy - p.y) / d;
    }
  }
  // Stay out of the HUD band.
  if (p.y < 130 && my < 0) my = 0;
  if (mx < -0.3) input.keys.add('KeyA');
  if (mx > 0.3) input.keys.add('KeyD');
  if (my < -0.3) input.keys.add('KeyW');
  if (my > 0.3) input.keys.add('KeyS');
}
