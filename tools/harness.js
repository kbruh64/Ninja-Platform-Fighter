/* Boots index.html's game script in Node against a mocked DOM.
   Every tool in this folder builds on it. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const { makeCanvas } = require('./rasterizer');

const W = 480, H = 270;
/* GAME_HTML lets a tool run against a different build (e.g. a reverted copy)
   so a suspected regression can be A/B'd without touching the working tree. */
const GAME = process.env.GAME_HTML || path.join(__dirname, '..', 'index.html');

function source(expose = '') {
  const m = fs.readFileSync(GAME, 'utf8').match(/<script>([\s\S]*)<\/script>/);
  if (!m) throw new Error('no <script> block found in index.html');
  /* Always publish the game's own default bindings so the tools follow them
     instead of duplicating a copy that silently rots when they change. */
  return m[1] + '\nglobalThis.__keys = KEYMAP_DEFAULT;\n' + (expose ? '\n' + expose : '');
}

/**
 * boot({ paint, expose }) -> { canvas, step, down, up, tap, frames, bad, g }
 *   paint  : rasterise pixels (needed for screenshots; slower)
 *   expose : extra JS appended to the game so internals can be read back
 */
/* Deterministic Math.random, so a failing run can actually be reproduced.
   The host Math object is shared with Node, so shadow random on a derived
   object rather than mutating the real one. */
function seededMath(seed) {
  /* mulberry32 over a hashed seed. The previous plain LCG gave *correlated*
     streams for neighbouring seeds -- a survey over seeds 300,397,494,... drew
     the same value a few steps in every time, so multi-seed sweeps were far
     less independent than they looked. */
  let s = (seed >>> 0) || 1;
  s = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  s = (s ^ (s >>> 13)) >>> 0;
  const M = Object.create(Math);
  M.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return M;
}

function boot(opts = {}) {
  const bad = [];
  const cw = (opts.size && opts.size.w) || W, chh = (opts.size && opts.size.h) || H;
  const canvas = makeCanvas(cw, chh, {
    paint: !!opts.paint,
    onBad: args => { if (bad.length < 8) bad.push(args.join(',') + '\n' + new Error().stack.split('\n').slice(3, 6).join('\n')); }
  });
  const L = {};
  let t = 0, raf = null, frames = 0;
  const g = {
    document: { getElementById: () => canvas, createElement: () => makeCanvas(W, H, { paint: !!opts.paint }) },
    window: {}, navigator: {}, performance: { now: () => t },
    addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); },
    requestAnimationFrame: cb => { raf = cb; return 1; },
    console, Math: seededMath(opts.seed == null ? 12345 : opts.seed),
    Date, JSON, Set, Map, Object, Array, String, Number, Boolean,
    Error, isNaN, parseInt, parseFloat, Uint8ClampedArray, Int32Array
  };
  g.globalThis = g;
  vm.createContext(g);
  vm.runInContext(source(opts.expose || ''), g, { filename: 'momiji-clash.js' });

  const fire = (k, e) => { for (const f of (L[k] || [])) f(e); };
  const down = c => fire('keydown', { code: c, key: c, preventDefault() {} });
  const up   = c => fire('keyup',   { code: c, key: c, preventDefault() {} });
  /* The game drives updates off a fixed-timestep accumulator. Advancing the
     clock by exactly 1000/60 lets rounding in the accumulated total leave dt a
     hair under STEP, so that frame runs *zero* updates -- and a one-frame key
     press is never sampled, silently swallowing the tap. The epsilon keeps dt
     above STEP so one step is always exactly one update; at 1e-6/frame it
     cannot accumulate into a second update inside any realistic test. */
  const step = () => { t += 1000 / 60 + 1e-6; const cb = raf; raf = null; if (!cb) throw new Error('rAF not re-registered'); cb(t); frames++; };
  const tap  = c => { down(c); step(); up(c); step(); step(); };
  return { canvas, g, down, up, step, tap, bad, get frames() { return frames; } };
}

/** Drives title -> character select -> match start. */
function startMatch(h, { p1 = 0, p2 = 1, cpuLevel = 3, taps = 3 } = {}) {
  const K = h.g.__keys[0];
  for (let i = 0; i < taps; i++) h.step();
  h.tap(K.atk);                                    // title: highlight START
  h.tap(K.atk);                                    // -> character select
  for (let i = 0; i < p1; i++) h.tap(K.right);     // P1 cursor
  for (let i = 0; i < p2; i++) h.tap('ArrowRight');// P2 / CPU cursor
  for (let i = 0; i < (cpuLevel - 3 + 5) % 5; i++) h.tap(K.sp); // cycle CPU level
  h.tap(K.atk);                                    // lock in; CPU auto-locks
  for (let i = 0; i < 50; i++) h.step();
}

/** Deterministic pseudo-random button masher, for shaking out edge cases. */
function masher(seed = 1) {
  let s = seed;
  const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return h => {
    const K = h.g.__keys[0];
    for (const k of [K.left, K.right, K.up, K.down, K.atk, K.sp, K.sh]) {
      if (r() < 0.08) h.down(k); if (r() < 0.28) h.up(k);
    }
  };
}

module.exports = { boot, startMatch, masher, source, W, H, GAME };
