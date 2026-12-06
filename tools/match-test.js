/* Plays a full match per matchup in a fresh VM. Verifies every character can
   actually take stocks off an opponent.       node tools/match-test.js       */
const { boot, startMatch, masher } = require('./harness');

const EXPOSE = `
globalThis.__s = () => ({ scene, f: fighters.map(x => ({ n:x.def.name, st:x.stocks,
  falls:x.falls, ko:x.ko, dmg:Math.round(x.dmgDealt), pct:Math.round(x.percent) })) });`;
/* Roster size, read from the game so a new fighter is covered automatically. */
const N = boot({ expose: 'globalThis.__n = CHARS.length;' }).g.__n;

function play({ p1, p2, cpuLevel, frames, active, seed }) {
  const h = boot({ expose: EXPOSE, seed: (seed || 7) * 31 + p1 * 7 + p2 });
  startMatch(h, { p1, p2, cpuLevel });
  const mash = active ? masher(seed || 7) : null;
  for (let i = 0; i < frames; i++) {
    if (mash) mash(h);
    h.step();
    if (h.g.__s().scene !== 'fight') break;
  }
  return { s: h.g.__s(), bad: h.bad.length };
}

let fail = 0;
/* 18000 frames = 5 min. A 3-stock match needs ~20 clean hits per stock for the
   low-damage characters, and the idle target respawns at 0% with i-frames. */
console.log('Idle P1 vs each CPU (lv3, 3 stocks, <=18000 frames). CPU must win:');
for (let c = 0; c < N; c++) {
  const { s, bad } = play({ p1: 0, p2: c, cpuLevel: 3, frames: 18000, active: false });
  const [p, q] = s.f;
  const won = p.st <= 0;
  if (!won || bad) fail++;
  console.log(`  vs ${q.n.padEnd(7)} P1 stocks ${p.st} @${String(p.pct).padStart(3)}%` +
              ` | CPU dmg ${String(q.dmg).padStart(4)} KOs ${q.ko} | ${won ? 'PASS' : 'FAIL (no win)'}`);
}
console.log('\nRandom-input P1 vs CPU lv5 (stress; just must not crash or stall):');
for (let c = 0; c < N; c++) {
  const { s, bad } = play({ p1: c, p2: (c+1)%N, cpuLevel: 5, frames: 9000, active: true, seed: 100+c });
  if (bad) fail++;
  console.log(`  ${s.f.map(x => `${x.n} st${x.st} dmg${String(x.dmg).padStart(3)} ko${x.ko}`).join(' | ')}` +
              ` | scene:${s.scene} | ${bad ? 'FAIL (NaN)' : 'PASS'}`);
}
console.log(fail ? `\n${fail} check(s) FAILED` : '\nall matchup checks passed');
process.exit(fail ? 1 : 0);
