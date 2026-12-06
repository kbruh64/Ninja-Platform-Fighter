/* Balance table: the lowest damage % at which each move KOs *during hitstun*
   (i.e. the victim never gets a chance to act).   node tools/ko-table.js     */
const { boot } = require('./harness');

const h = boot({ expose:
  'globalThis.__api = { CHARS, makeFighter, damageFighter, physics, setF: a => { fighters = a; } };' });
const A = h.g.__api;

function koPct(cid, key, x, y, charged) {
  const def = A.CHARS.find(c => c.id === cid);
  let m = def.moves[key];
  if (!m) return '-';
  /* A multi-hit ultra only launches on its finisher; the 2-4 dmg chip hits it
     opens with would read as "never KOs" and hide the real number. */
  if (m.ultra && m.fin) m = Object.assign({}, m, m.fin);
  if (charged) m = Object.assign({}, m, { dmg: m.dmg*1.55, base: m.base*1.25, growth: m.growth*1.20 });
  for (let pct = 0; pct <= 300; pct += 5) {
    const a = A.makeFighter(def, 0, false, 9), b = A.makeFighter(def, 1, false, 9);
    A.setF([a, b]);
    a.x = x; a.y = y; a.face = 1; a.grounded = true;
    b.x = x + 14; b.y = y; b.grounded = y >= 200; b.percent = pct;
    A.damageFighter(a, b, m, 1, x + 10, y - 10, false);
    b.hitlag = 0;
    let grace = 6;
    while ((b.hitstun > 0 || grace-- > 0) && !b.dead) {
      if (b.hitstun > 0) { b.hitstun--; b.vx *= 0.972; b.vy *= 0.985; }
      A.physics(b);
      if (b.grounded) break;
    }
    if (b.dead) return pct;
  }
  return '-';
}
const P = (v, n) => String(v).padStart(n);
const IDS = A.CHARS.map(c => c.id);

console.log('Lowest KO% (killed while still in hitstun). "-" = no KO under 300%.\n');
console.log('  char      fsmash  charged | usmash  charged |  uair   bair  dsmash | dair* | ULTRA');
for (const c of IDS)
  console.log('  ' + c.padEnd(9) +
    P(koPct(c,'fsmash',240,200,0),5) + P(koPct(c,'fsmash',240,200,1),9) + '  |' +
    P(koPct(c,'usmash',240,200,0),6) + P(koPct(c,'usmash',240,200,1),9) + '  |' +
    P(koPct(c,'uair',240,108,0),6) + P(koPct(c,'bair',240,200,0),7) +
    P(koPct(c,'dsmash',240,200,0),7) + '  |' + P(koPct(c,'dair',420,150,0),6) +
    ' |' + P(koPct(c,'ultra',240,200,0),6));
console.log('  * dair is a spike: measured off-stage (x=420) where a spike actually kills.');

console.log('\nNear the right ledge (x=360):');
console.log('  char      fsmash  charged   bair   ftilt');
for (const c of IDS)
  console.log('  ' + c.padEnd(9) +
    P(koPct(c,'fsmash',360,200,0),5) + P(koPct(c,'fsmash',360,200,1),9) +
    P(koPct(c,'bair',360,200,0),7) + P(koPct(c,'ftilt',360,200,0),7));

/* sanity gate: every character needs at least one reliable ground kill move */
let fail = 0;
for (const c of IDS) {
  const f = koPct(c,'fsmash',240,200,0), u = koPct(c,'usmash',240,200,0);
  if (f === '-' || u === '-' || f > 180 || u > 180) {
    console.log(`\nFAIL: ${c} lacks a reliable kill move (fsmash ${f}, usmash ${u})`); fail++;
  }
}
console.log(fail ? '' : '\nall characters have kill power inside a sane range');
process.exit(fail ? 1 : 0);
