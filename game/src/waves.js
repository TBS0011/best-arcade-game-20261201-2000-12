// NOVA SWARM — the wave director. Spends a points budget on enemy types, deals
// them out in spawn bursts from the arena edges, and calls the wave clear when
// the queue and the field are both empty.
import { CONFIG } from './config.js';
import { spawnEnemy } from './entities.js';

const TYPE_COST = { drone: 1, darter: 2, spinner: 2, splitter: 3 };

export class WaveDirector {
  constructor(state) {
    this.state = state;
    this.queue = [];
    this.spawnTimer = 0;
    this.betweenTimer = 0;
  }

  startWave(n) {
    const state = this.state;
    state.wave = n;
    let budget = CONFIG.waveBudgetBase + n * CONFIG.waveBudgetPerWave;
    const available = ['drone'];
    if (n >= 2) available.push('darter');
    if (n >= 3) available.push('spinner');
    if (n >= 4) available.push('splitter');
    const picks = [];
    while (budget > 0) {
      const type = state.rng.pick(available);
      const cost = TYPE_COST[type];
      if (cost > budget && picks.length > 0) break;
      picks.push(type);
      budget -= cost;
    }
    // Shuffle so the wave never arrives in type order.
    for (let i = picks.length - 1; i > 0; i--) {
      const j = Math.floor(state.rng.next() * (i + 1));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    this.queue = picks;
    this.spawnTimer = 0.4;
    state.waveState = 'spawning';
    if (state.mode === 'playing') state.hud.showWaveBanner(`WAVE ${String(n).padStart(2, '0')}`);
    state.sound.waveHorn();
  }

  // Edge spawn point away from the player, so nothing appears on top of them.
  edgePoint() {
    const state = this.state;
    const margin = 30;
    const side = Math.floor(state.rng.next() * 4);
    let x;
    let y;
    if (side === 0) { x = state.rng.range(margin, CONFIG.width - margin); y = 84 + margin; }
    else if (side === 1) { x = state.rng.range(margin, CONFIG.width - margin); y = CONFIG.height - margin; }
    else if (side === 2) { x = margin; y = state.rng.range(110, CONFIG.height - margin); }
    else { x = CONFIG.width - margin; y = state.rng.range(110, CONFIG.height - margin); }
    const p = state.player;
    if (Math.hypot(x - p.x, y - p.y) < 220) {
      // Push to the opposite edge instead.
      x = CONFIG.width - x;
      y = CONFIG.height - y + 84;
      y = Math.max(110, Math.min(CONFIG.height - 30, y));
    }
    return { x, y };
  }

  update(dt) {
    const state = this.state;
    if (state.waveState === 'between') {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) this.startWave(state.wave + 1);
      return;
    }
    if (state.waveState === 'spawning') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.queue.length > 0) {
        this.spawnTimer = CONFIG.spawnInterval;
        const batch = Math.min(CONFIG.spawnBatch, this.queue.length);
        for (let i = 0; i < batch; i++) {
          const type = this.queue.shift();
          const at = this.edgePoint();
          spawnEnemy(state, type, at.x, at.y);
        }
      }
      if (this.queue.length === 0) state.waveState = 'fighting';
      return;
    }
    if (state.waveState === 'fighting' && state.enemies.length === 0) {
      state.waveState = 'between';
      this.betweenTimer = CONFIG.betweenWavesSeconds;
      const bonus = CONFIG.waveClearBonus * state.wave;
      state.score += bonus;
      if (state.mode === 'playing') state.hud.showWaveBanner(`WAVE CLEAR  +${bonus}`);
      state.hud.setScore(state.score);
    }
  }
}
