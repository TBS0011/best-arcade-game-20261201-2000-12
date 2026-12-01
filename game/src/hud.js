// NOVA SWARM — the DOM HUD and overlays. Score at the top, ships and nova
// bombs in the left corner, wave at the right, and the title / game-over /
// pause screens. Updates only touch the DOM when a value actually changes.
export class Hud {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      lives: document.getElementById('lives'),
      bombs: document.getElementById('bombs'),
      score: document.getElementById('score'),
      combo: document.getElementById('combo'),
      wave: document.getElementById('wave'),
      hostiles: document.getElementById('hostiles'),
      banner: document.getElementById('wavebanner'),
      title: document.getElementById('title'),
      gameover: document.getElementById('gameover'),
      pause: document.getElementById('pause'),
      best: document.getElementById('best'),
      finalScore: document.getElementById('finalScore'),
      statWave: document.getElementById('statWave'),
      statKills: document.getElementById('statKills'),
      statCombo: document.getElementById('statCombo'),
      statAccuracy: document.getElementById('statAccuracy'),
      newBest: document.getElementById('newBest'),
      startBtn: document.getElementById('startBtn'),
      retryBtn: document.getElementById('retryBtn'),
    };
    this.last = {};
    this.bannerTimer = null;
  }

  setScore(score) {
    const text = String(score);
    if (this.last.score !== text) {
      this.last.score = text;
      this.el.score.textContent = text;
    }
  }

  setLives(lives, maxLives) {
    const key = `${lives}/${maxLives}`;
    if (this.last.lives === key) return;
    this.last.lives = key;
    let html = '';
    for (let i = 0; i < maxLives; i++) {
      html += `<span class="${i < lives ? '' : 'lost'}">▲</span>`;
    }
    this.el.lives.innerHTML = html;
  }

  setBombs(bombs, maxBombs, fragments, perBomb) {
    const key = `${bombs}/${fragments}`;
    if (this.last.bombs === key) return;
    this.last.bombs = key;
    let html = '';
    for (let i = 0; i < maxBombs; i++) {
      html += `<span class="${i < bombs ? '' : 'empty'}">◆</span>`;
    }
    if (fragments > 0) html += `<span style="color:#8fa9cc;font-size:12px"> +${fragments}/${perBomb}</span>`;
    this.el.bombs.innerHTML = html;
  }

  setCombo(multiplier, combo) {
    const text = multiplier > 1 ? `COMBO ×${multiplier} · ${combo} CHAIN` : '';
    if (this.last.combo !== text) {
      this.last.combo = text;
      this.el.combo.textContent = text;
    }
  }

  setWave(wave, hostilesLeft) {
    const text = String(wave).padStart(2, '0');
    if (this.last.wave !== text) {
      this.last.wave = text;
      this.el.wave.textContent = text;
    }
    const hostiles = hostilesLeft > 0 ? `${hostilesLeft} HOSTILE${hostilesLeft === 1 ? '' : 'S'} LEFT` : '';
    if (this.last.hostiles !== hostiles) {
      this.last.hostiles = hostiles;
      this.el.hostiles.textContent = hostiles;
    }
  }

  showWaveBanner(text) {
    this.el.banner.textContent = text;
    this.el.banner.classList.remove('hidden');
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.el.banner.classList.add('hidden'), 2200);
  }

  hideWaveBanner() {
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.el.banner.classList.add('hidden');
  }

  showHud() {
    this.el.hud.classList.remove('hidden');
  }

  hideHud() {
    this.el.hud.classList.add('hidden');
  }

  showTitle(best) {
    this.el.title.classList.remove('hidden');
    this.el.gameover.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.best.textContent = best > 0 ? `BEST SCORE ${best}` : 'NO BEST SCORE YET — FLY, PILOT';
  }

  showGameOver(stats) {
    this.el.title.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.gameover.classList.remove('hidden');
    this.el.finalScore.textContent = String(stats.score);
    this.el.statWave.textContent = String(stats.wave);
    this.el.statKills.textContent = String(stats.kills);
    this.el.statCombo.textContent = `×${stats.bestCombo}`;
    this.el.statAccuracy.textContent = `${stats.accuracy}%`;
    if (stats.newBest) this.el.newBest.classList.remove('hidden');
    else this.el.newBest.classList.add('hidden');
  }

  hideOverlays() {
    this.el.title.classList.add('hidden');
    this.el.gameover.classList.add('hidden');
    this.el.pause.classList.add('hidden');
  }

  showPause() {
    this.el.pause.classList.remove('hidden');
  }

  hidePause() {
    this.el.pause.classList.add('hidden');
  }
}
