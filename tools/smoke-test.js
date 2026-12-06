/* Drives the game for N frames with random input, failing on any thrown error
   or non-finite draw coordinate.   node tools/smoke-test.js [frames]         */
const { boot, startMatch, masher } = require('./harness');

const FRAMES = parseInt(process.argv[2] || '9000', 10);
const h = boot({ expose: `
globalThis.__s = () => ({ scene, intro: match.intro, winner: match.winner,
  f: fighters.map(x => ({ n:x.def.name, x:Math.round(x.x), y:Math.round(x.y),
      pct:Math.round(x.percent), st:x.stocks, state:x.state })),
  projs: projs.length, parts: parts.length });` });

startMatch(h);
const mash = masher(12345);
let errs = 0, seen = new Set();

for (let f = 0; f < FRAMES; f++) {
  mash(h);
  try { h.step(); } catch (e) {
    if (errs++ < 4) console.log(`THROW @${f}: ${e.message}\n${e.stack.split('\n').slice(1,4).join('\n')}`);
  }
  const s = h.g.__s();
  seen.add(s.scene);
  if (f % 1500 === 0) console.log(String(f).padStart(5), JSON.stringify(s));
}
console.log('\nFINAL', JSON.stringify(h.g.__s()));
console.log(`frames ${FRAMES} | throws ${errs} | non-finite draws ${h.bad.length} | scenes visited: ${[...seen].join(', ')}`);
if (h.bad.length) console.log('--- NaN samples ---\n' + h.bad.slice(0,3).join('\n---\n'));
process.exit(errs || h.bad.length ? 1 : 0);
