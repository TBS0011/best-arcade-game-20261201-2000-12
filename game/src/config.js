// NOVA SWARM — tuning constants. One place for every number the game balances on.
export const CONFIG = {
  width: 1280,
  height: 720,
  // Player ship.
  playerRadius: 14,
  playerAccel: 2600,
  playerMaxSpeed: 360,
  playerDamping: 4.2,
  fireInterval: 0.125, // seconds between shots while firing
  bulletSpeed: 640,
  bulletRadius: 4,
  bulletDamage: 1,
  // Lives, bombs, combo.
  startLives: 3,
  maxLives: 5,
  startBombs: 2,
  maxBombs: 3,
  bombFragmentsPerBomb: 5,
  comboWindow: 2.5, // seconds a kill chain stays alive
  comboStep: 4, // kills per +1 multiplier
  maxMultiplier: 8,
  invulnSeconds: 2.0,
  // Enemy types: shape, size, health, speed, score, colour.
  enemies: {
    drone: { sides: 3, radius: 16, hp: 1, speed: 62, score: 100, color: '#ff4d6d', cost: 1 },
    darter: { sides: 4, radius: 12, hp: 1, speed: 96, score: 150, color: '#ff9f1c', cost: 2 },
    spinner: { sides: 6, radius: 20, hp: 2, speed: 48, score: 200, color: '#4cc9f0', cost: 2 },
    splitter: { sides: 4, radius: 27, hp: 3, speed: 36, score: 300, color: '#ffe66d', cost: 3 },
  },
  // Wave director: budget grows, speed creeps up, spawns come in bursts.
  waveBudgetBase: 6,
  waveBudgetPerWave: 4,
  waveSpeedPerWave: 0.05,
  waveSpeedCap: 1.9,
  spawnInterval: 0.55,
  spawnBatch: 2,
  betweenWavesSeconds: 3.0,
  waveClearBonus: 500,
  // Pickups dropped by destroyed enemies.
  coreChance: 0.45,
  coreScore: 25,
  coreRadius: 9,
  coreLifetime: 7,
  // Extra life every N points, and the score at which the first one is due.
  extraLifeEvery: 20000,
  // Juice.
  shakeOnHit: 14,
  shakeOnBomb: 22,
  flashOnBomb: 0.55,
};
