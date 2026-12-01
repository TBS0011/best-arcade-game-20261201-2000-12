// NOVA SWARM — game entry: state, fixed-step loop, collisions, scoring, the
// state machine (title / playing / paused / game over) and the deterministic
// ?shot= modes used for the entry's screenshots.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Hud } from './hud.js';
import { WaveDirector } from './waves.js';
import { render } from './render.js';
import { driveAutopilot } from './autopilot.js';
import {
  createPlayer,
  resetEntities,
  spawnExplosion,
  spawnCore,
  addFloater,
  updatePlayer,
  updateBullets,
  updateEnemies,
  updateCores,
  updateParticles,
  splitEnemy,
} from './entities.js';

const STEP = 1 / 60;
const BEST_KEY = 'novaswarm.best';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '20261202') || 20261202;
const shot = params.get('shot'); // start | play | bomb | end | null
const SHOT_FREEZE = { start: 360, play: 300, bomb: 318, end: null };

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage may be unavailable; the best score is a nicety, not the game.
  }
}

const state = {
  mode: 'title',
  time: 0,
  tick: 0,
  rng: makeRng(seed),
  player: null,
  bullets: [],
  enemies: [],
  particles: [],
  cores: [],
  shockwaves: [],
  floaters: [],
  score: 0,
  combo: 0,
  comboTimer: 0,
  multiplier: 1,
  bestCombo: 1,
  kills: 0,
  shotsFired: 0,
  shotsHit: 0,
  lives: CONFIG.startLives,
  wave: 0,
  bombs: CONFIG.startBombs,
  bombFragments: 0,
  waveState: 'idle',
  shake: 0,
  flash: 0,
  best: loadBest(),
  nextExtraLife: CONFIG.extraLifeEvery,
  input: new Input(canvas),
  sound: new SoundBank(),
  hud: new Hud(),
  director: null,
  freezeTick: shot ? SHOT_FREEZE[shot] ?? null : null,
  frozen: false,
  bombFired: false,
  endTriggered: false,
  musicTimer: 0,
};
state.director = new WaveDirector(state);
state.player = createPlayer(state);
state.input.onFirstGesture = () => {
  state.sound.ensure();
  state.sound.resume();
};
state.hud.el.startBtn.addEventListener('click', () => startGame());
state.hud.el.retryBtn.addEventListener('click', () => startGame());

// --- scoring ----------------------------------------------------------------

function currentMultiplier() {
  return Math.min(1 + Math.floor(state.combo / CONFIG.comboStep), CONFIG.maxMultiplier);
}

function addScore(base, x, y, showFloater) {
  const gained = base * state.multiplier;
  state.score += gained;
  if (showFloater) addFloater(state, x, y, `+${gained}`, '#ffffff');
  if (state.score >= state.nextExtraLife && state.lives < CONFIG.maxLives) {
    state.lives += 1;
    state.nextExtraLife += CONFIG.extraLifeEvery;
    addFloater(state, state.player.x, state.player.y - 30, 'EXTRA SHIP', '#80ed99');
    state.sound.extraLife();
  }
  state.hud.setScore(state.score);
}

function registerKill() {
  state.combo += 1;
  state.comboTimer = CONFIG.comboWindow;
  state.multiplier = currentMultiplier();
  if (state.multiplier > state.bestCombo) state.bestCombo = state.multiplier;
  state.kills += 1;
}

// --- combat -----------------------------------------------------------------

function killEnemy(index, award) {
  const e = state.enemies[index];
  state.enemies.splice(index, 1);
  spawnExplosion(state, e.x, e.y, e.color, e.type === 'splitter' ? 26 : 16, 260);
  if (award) {
    registerKill();
    addScore(e.score, e.x, e.y, true);
    state.sound.explode(e.type === 'splitter');
    if (state.rng.chance(CONFIG.coreChance)) spawnCore(state, e.x, e.y);
  } else {
    state.sound.explode(false);
  }
  splitEnemy(state, e);
}

function damagePlayer(fromX, fromY) {
  const p = state.player;
  if (!p.alive || state.mode !== 'playing') return;
  if (state.time < p.invulnUntil) return;
  state.lives -= 1;
  state.combo = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  spawnExplosion(state, p.x, p.y, '#4cc9f0', 22, 300);
  state.shake = CONFIG.shakeOnHit;
  state.sound.hit();
  state.hud.setLives(state.lives, CONFIG.maxLives);
  if (state.lives <= 0) {
    p.alive = false;
    spawnExplosion(state, p.x, p.y, '#ffffff', 40, 380);
    state.shake = CONFIG.shakeOnBomb;
    endGame();
  } else {
    p.invulnUntil = state.time + CONFIG.invulnSeconds;
  }
}

function fireNova() {
  if (state.mode !== 'playing' || state.bombs <= 0) return;
  state.bombs -= 1;
  state.flash = CONFIG.flashOnBomb;
  state.shake = CONFIG.shakeOnBomb;
  state.sound.bomb();
  state.shockwaves.push({
    x: state.player.x,
    y: state.player.y,
    radius: 10,
    speed: 1400,
    life: 0.7,
    maxLife: 0.7,
    color: '#ffe66d',
  });
  // Every hostile on screen detonates for half its score, no combo.
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    state.enemies.splice(i, 1);
    spawnExplosion(state, e.x, e.y, e.color, 14, 300);
    addScore(Math.floor(e.score / 2), e.x, e.y, false);
    state.kills += 1;
    if (state.rng.chance(CONFIG.coreChance)) spawnCore(state, e.x, e.y);
  }
  addFloater(state, state.player.x, state.player.y - 44, 'NOVA!', '#ffe66d');
  state.hud.setBombs(state.bombs, CONFIG.maxBombs, state.bombFragments, CONFIG.bombFragmentsPerBomb);
}

function collideBullets() {
  for (let bi = state.bullets.length - 1; bi >= 0; bi--) {
    const b = state.bullets[bi];
    for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
      const e = state.enemies[ei];
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const rr = b.radius + e.radius;
      if (dx * dx + dy * dy < rr * rr) {
        state.bullets.splice(bi, 1);
        state.shotsHit += 1;
        e.hp -= b.damage;
        e.flash = 0.08;
        e.vx += (b.vx / 640) * 60;
        e.vy += (b.vy / 640) * 60;
        spawnExplosion(state, b.x, b.y, '#ffe66d', 3, 120);
        if (e.hp <= 0) killEnemy(ei, true);
        break;
      }
    }
  }
}

function collidePlayer() {
  const p = state.player;
  if (!p.alive) return;
  for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
    const e = state.enemies[ei];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const rr = p.radius + e.radius - 4;
    if (dx * dx + dy * dy < rr * rr) {
      spawnExplosion(state, e.x, e.y, e.color, 14, 240);
      state.enemies.splice(ei, 1);
      if (state.mode === 'title') continue; // attract mode: no damage
      damagePlayer(e.x, e.y);
      if (!p.alive) return;
    }
  }
  for (let i = state.cores.length - 1; i >= 0; i--) {
    const c = state.cores[i];
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    if (dx * dx + dy * dy < 28 * 28) {
      state.cores.splice(i, 1);
      addScore(CONFIG.coreScore, c.x, c.y, true);
      state.bombFragments += 1;
      if (state.bombFragments >= CONFIG.bombFragmentsPerBomb && state.bombs < CONFIG.maxBombs) {
        state.bombFragments = 0;
        state.bombs += 1;
        addFloater(state, p.x, p.y - 30, '+1 NOVA', '#ffe66d');
      }
      state.sound.pickup();
      state.hud.setBombs(state.bombs, CONFIG.maxBombs, state.bombFragments, CONFIG.bombFragmentsPerBomb);
    }
  }
}

// --- flow -------------------------------------------------------------------

function startGame() {
  state.sound.ensure();
  state.sound.resume();
  state.mode = 'playing';
  state.score = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.multiplier = 1;
  state.bestCombo = 1;
  state.kills = 0;
  state.shotsFired = 0;
  state.shotsHit = 0;
  state.lives = CONFIG.startLives;
  state.bombs = CONFIG.startBombs;
  state.bombFragments = 0;
  state.wave = 0;
  state.waveState = 'idle';
  state.shake = 0;
  state.flash = 0;
  state.nextExtraLife = CONFIG.extraLifeEvery;
  state.musicTimer = 0;
  resetEntities(state);
  state.hud.hideOverlays();
  state.hud.hideWaveBanner();
  state.hud.showHud();
  state.hud.setScore(0);
  state.hud.setLives(state.lives, CONFIG.maxLives);
  state.hud.setBombs(state.bombs, CONFIG.maxBombs, 0, CONFIG.bombFragmentsPerBomb);
  state.hud.setCombo(1, 0);
  state.director.startWave(1);
}

function endGame() {
  state.mode = 'gameover';
  state.hud.hideHud();
  state.hud.hideWaveBanner();
  const accuracy = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  const newBest = state.score > state.best;
  if (newBest) {
    state.best = state.score;
    saveBest(state.best);
  }
  state.hud.showGameOver({
    score: state.score,
    wave: state.wave,
    kills: state.kills,
    bestCombo: state.bestCombo,
    accuracy,
    newBest,
  });
  state.sound.gameOver();
  if (shot === 'end' && state.freezeTick === null) {
    state.freezeTick = state.tick + 90;
  }
}

function startAttract() {
  state.mode = 'title';
  state.score = 0;
  state.combo = 0;
  state.multiplier = 1;
  state.lives = CONFIG.startLives;
  state.bombs = CONFIG.startBombs;
  state.wave = 0;
  state.waveState = 'idle';
  resetEntities(state);
  state.hud.hideHud();
  state.hud.hideWaveBanner();
  state.hud.showTitle(state.best);
  state.director.startWave(1);
}

// --- fixed-step update ------------------------------------------------------

function update(dt) {
  state.tick += 1;
  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);

  if (state.mode === 'title') {
    driveAutopilot(state, 'full');
    updatePlayer(state, dt);
    updateBullets(state, dt);
    updateEnemies(state, dt);
    updateCores(state, dt);
    updateParticles(state, dt);
    collideBullets();
    collidePlayer();
    state.director.update(dt);
    // Keep the demo cycling: restart at wave 1 once wave 4 begins.
    if (state.wave >= 4) {
      resetEntities(state);
      state.director.startWave(1);
    }
    return;
  }

  if (state.mode === 'gameover') {
    updateParticles(state, dt);
    updateCores(state, dt);
    return;
  }

  if (state.mode !== 'playing') return;

  // Shot scripts: the bomb goes off, and the game-over shot dooms the pilot.
  if (shot === 'bomb' && !state.bombFired && state.tick >= 300) {
    state.bombFired = true;
    fireNova();
  }
  if (shot === 'end' && !state.endTriggered && state.tick >= 420) {
    state.endTriggered = true;
    driveAutopilot(state, 'none');
    state.lives = 1;
    state.player.invulnUntil = 0;
    damagePlayer(state.player.x, state.player.y - 10);
  }

  // In shot modes the autopilot flies; a human player drives otherwise.
  if (shot) driveAutopilot(state, shot === 'end' && state.endTriggered ? 'none' : 'full');

  // Music pulse.
  state.musicTimer -= dt;
  if (state.musicTimer <= 0) {
    state.musicTimer = 1;
    state.sound.musicTick();
  }

  // Combo decay.
  if (state.combo > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.multiplier = 1;
    }
  }

  updatePlayer(state, dt);
  updateBullets(state, dt);
  updateEnemies(state, dt);
  updateCores(state, dt);
  updateParticles(state, dt);
  state.director.update(dt);
  collideBullets();
  collidePlayer();

  state.hud.setScore(state.score);
  state.hud.setLives(state.lives, CONFIG.maxLives);
  state.hud.setBombs(state.bombs, CONFIG.maxBombs, state.bombFragments, CONFIG.bombFragmentsPerBomb);
  state.hud.setCombo(state.multiplier, state.combo);
  state.hud.setWave(state.wave, state.enemies.length + state.director.queue.length);
}

// --- frame loop -------------------------------------------------------------

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (state.frozen) {
    render(state, ctx);
    return;
  }
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  if (dt < 0) dt = 0;

  // One-shot key actions, handled once per frame.
  const input = state.input;
  if (input.wasPressed('Enter')) {
    if (state.mode === 'title' || state.mode === 'gameover') startGame();
  }
  if (input.wasPressed('KeyR')) {
    if (state.mode !== 'title') startGame();
  }
  if (input.wasPressed('KeyP')) {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      state.hud.showPause();
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      state.hud.hidePause();
    }
  }
  if (input.wasPressed('Space')) {
    if (state.mode === 'playing') fireNova();
    else if (state.mode === 'title') startGame();
  }

  if (state.mode !== 'paused') {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      update(STEP);
      acc -= STEP;
      steps += 1;
      if (state.freezeTick !== null && state.tick >= state.freezeTick) {
        state.frozen = true;
        document.title = 'SHOT READY';
        break;
      }
    }
    if (steps === 5) acc = 0;
  }

  render(state, ctx);
  input.endFrame();
}

// --- boot -------------------------------------------------------------------

// In shot modes no human input is read: the autopilot flies, deterministically.
if (shot) state.input.enabled = false;
if (shot === 'play' || shot === 'bomb' || shot === 'end') {
  startGame();
} else {
  startAttract();
}
if (shot === 'start') {
  // Title screen over the attract demo; the freeze captures it mid-demo.
  state.hud.showTitle(state.best);
}
requestAnimationFrame(frame);
