// deterministic-rng.js — seeded pseudo-random numbers, identical on every run and machine.
// The same seed always produces the same order sequence and the same bot decisions.

export function hashSeedString(text) {
  let hash = 2166136261 >>> 0;
  const value = String(text);
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createDeterministicRng(seed) {
  let state = hashSeedString(`neon-colosseum:${seed}`) || 1;
  return function nextUnitInterval() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngIntegerInRange(rng, minimum, maximum) {
  return minimum + Math.floor(rng() * (maximum - minimum + 1));
}

export function seededUnitInterval(...parts) {
  const rng = createDeterministicRng(parts.join(':'));
  return rng();
}
