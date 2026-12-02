// random.js — tiny deterministic random numbers for the Sunset Coast circuit.
// One job: seeded RNG so the track decorations and rival behaviour look the
// same on every load, which keeps screenshots reproducible.

/** mulberry32: a small fast seeded PRNG. Returns a function yielding [0, 1). */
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

/** Integer in [min, max] from a next() function. */
export function intBetween(next, min, max) {
  return min + Math.floor(next() * (max - min + 1));
}

/** Pick one element of an array from a next() function. */
export function pickOne(next, items) {
  return items[Math.floor(next() * items.length)];
}
