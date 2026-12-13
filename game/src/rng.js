// SPDX-License-Identifier: MIT
// Seeded RNG (mulberry32) so battles, screenshots and Node simulations are
// repeatable: same seed, same hit rolls, same AI choices.

export class Rng {
  constructor(seed = 1) { this.state = (seed >>> 0) || 1; }
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  chance(pct) { return this.next() * 100 < pct; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
}
