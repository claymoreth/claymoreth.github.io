// EMBERFALL ISLE — random.js
// One seeded RNG we own (SplitMix64). Same seed, same numbers, on every
// browser and every version — the seed is the world, so it must never drift.
// Child streams are derived per system so adding a decoration roll never
// reshuffles the layout (procedural-gen rule).
(function () {
  'use strict';

  var MASK64 = (1n << 64n) - 1n;
  var GOLDEN = 0x9E3779B97F4A7C15n;

  // SplitMix64. `state` is a BigInt; keep everything in BigInt land so the
  // arithmetic is exact (JS numbers lose integer precision past 2^53).
  function SplitMix64(seed) {
    this.state = BigInt(seed) & MASK64;
  }
  SplitMix64.prototype.nextU64 = function () {
    this.state = (this.state + GOLDEN) & MASK64;
    var z = this.state;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & MASK64;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & MASK64;
    return z ^ (z >> 31n);
  };
  // Uniform double in [0, 1): take the top 53 bits.
  SplitMix64.prototype.next = function () {
    var v = this.nextU64() >> 11n;
    return Number(v) / 9007199254740992; // 2^53
  };
  SplitMix64.prototype.int = function (n) {
    // 0 <= result < n, without modulo bias for the ranges we use.
    return Math.floor(this.next() * n);
  };
  SplitMix64.prototype.range = function (a, b) {
    return a + this.next() * (b - a);
  };
  SplitMix64.prototype.pick = function (arr) {
    return arr[this.int(arr.length)];
  };
  SplitMix64.prototype.chance = function (p) {
    return this.next() < p;
  };
  // Derive an independent child stream: the child's seed comes from the
  // parent's stream, so call order between systems never matters.
  SplitMix64.prototype.child = function () {
    return new SplitMix64(this.nextU64());
  };

  // Convenience wrapper used by the game: one root RNG plus named children.
  function makeRng(seed) {
    var root = new SplitMix64(seed);
    return {
      root: root,
      terrain: root.child(),
      scatter: root.child(),
      weather: root.child(),
      ai: root.child(),
      fx: root.child(),
      next: function () { return root.next(); },
      int: function (n) { return root.int(n); },
      range: function (a, b) { return root.range(a, b); },
      pick: function (arr) { return root.pick(arr); },
      chance: function (p) { return root.chance(p); }
    };
  }

  // Deterministic 2D value noise on a seeded lattice. Used by world.js for
  // elevation and moisture. `grid` is a pre-rolled table of values in [0,1).
  function makeValueNoise(rng, size) {
    var grid = new Float32Array(size * size);
    for (var i = 0; i < grid.length; i++) grid[i] = rng.next();
    function smooth(t) { return t * t * (3 - 2 * t); }
    return function (x, y) {
      var xi = Math.floor(x), yi = Math.floor(y);
      var xf = x - xi, yf = y - yi;
      var x0 = ((xi % size) + size) % size;
      var y0 = ((yi % size) + size) % size;
      var x1 = (x0 + 1) % size, y1 = (y0 + 1) % size;
      var a = grid[y0 * size + x0], b = grid[y0 * size + x1];
      var c = grid[y1 * size + x0], d = grid[y1 * size + x1];
      var u = smooth(xf), v = smooth(yf);
      return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    };
  }

  window.SplitMix64 = SplitMix64;
  window.makeRng = makeRng;
  window.makeValueNoise = makeValueNoise;
})();
