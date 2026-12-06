/* The whole cast side by side, for judging character design.
   One column per fighter, one row per pose, drawn by the real renderer with
   its outline pass, on a plain dusk ground so the silhouettes read.

     node tools/roster-sheet.js [ids] [--bosses]   -> shots/roster.png (4x)
     node tools/roster-sheet.js kaede,tetsu        just those two          */
const path = require('path'), fs = require('fs');
const { boot } = require('./harness');
const { writePNG } = require('./rasterizer');

const args = process.argv.slice(2);
const BOSSES = args.includes('--bosses');
const only = (args.find(a => !a.startsWith('--')) || '').split(',').filter(Boolean);
const SCALE = +(process.env.SCALE || 4);

/* [label, poseName, poseT, animT] -- poseT drives swings, animT cycles */
const ALL_ROWS = [
  ['idle', 'idle', 0, 0], ['run', 'run', 0, 7], ['slash', 'slash', 0.62, 0],
  ['jump', 'jumpUp', 0, 0], ['hurt', 'hurt', 0, 3], ['shield', 'shield', 0, 0],
];

const h = boot({ paint: true, expose: `globalThis.__g = { CHARS, BOSSES, drawFighter, px, get ctx() { return ctx; } };` });
const g = h.g.__g;
let cast = BOSSES ? g.BOSSES : g.CHARS;
if (only.length) cast = g.CHARS.concat(g.BOSSES).filter(c => only.includes(c.id));
/* the full cast only fits the frame in three poses; a few fighters get all six */
const ROWS = cast.length > 8 ? ALL_ROWS.slice(0, 3) : ALL_ROWS;

const CW = BOSSES ? 64 : 40, CH = BOSSES ? 70 : 44;
const perRow = Math.min(cast.length, Math.floor(480 / CW));
const bands = Math.ceil(cast.length / perRow);
if (bands * ROWS.length * CH > 270) {
  console.error(`too many to fit one 480x270 frame (${cast.length} x ${ROWS.length}); pass fewer ids`);
  process.exit(1);
}
const W = perRow * CW, H = bands * ROWS.length * CH;
const ctx = g.ctx;
ctx.fillStyle = '#3a2a38'; ctx.fillRect(0, 0, 480, 270);
cast.forEach((def, i) => {
  const col = i % perRow, band = (i / perRow) | 0;
  ROWS.forEach(([, pose, poseT, animT], r) => {
    const x = col * CW + CW / 2, y = (band * ROWS.length + r) * CH + CH - 6;
    g.px(col * CW, y, CW, 1, '#5a4652');                         // the ground line
    const stub = { def, animT, poseName: pose, poseT, face: 1, x, y, vx: 0, vy: 0,
                   hitFlash: 0, armor: 0, grounded: pose !== 'jumpUp', i: 0, phase: 0, stance: 0,
                   state: pose === 'shield' ? 'shield' : 'idle', shieldHP: 60,
                   invuln: 0, invis: false, mv: pose === 'slash' ? { pose: 'slash' } : null, dead: false };
    g.drawFighter(stub);
  });
});
/* crop to the used area */
const src = h.canvas.__buf, out = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) out.set(src.subarray(y * 480 * 4, y * 480 * 4 + W * 4), y * W * 4);
const dir = path.join(__dirname, '..', 'shots');
fs.mkdirSync(dir, { recursive: true });
const name = only.length ? `roster-${only.join('_')}.png` : BOSSES ? 'roster-bosses.png' : 'roster.png';
writePNG(path.join(dir, name), out, W, H, SCALE);
console.log(`${cast.map(c => c.id).join(' ')}\nrows: ${ROWS.map(r => r[0]).join(' ')}\n-> shots/${name}`);
