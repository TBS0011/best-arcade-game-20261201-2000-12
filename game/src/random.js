// NOVA SWARM — seeded random numbers. Deterministic per seed, so a screenshot
// taken with ?shot=...&seed=N always shows the same scene.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max].
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    // One element of an array.
    pick(array) {
      return array[Math.floor(next() * array.length)];
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
  };
}
