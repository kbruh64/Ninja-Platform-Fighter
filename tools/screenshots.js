/* Renders the game to PNGs in shots/ so the art can be reviewed without a
   browser. Also exercises the AI sprite-sheet override.
     node tools/screenshots.js                                               */
const fs = require('fs'), path = require('path');
const { boot, startMatch, masher, W, H } = require('./harness');
const { makeCanvas, writePNG } = require('./rasterizer');

const dir = path.join(__dirname, '..', 'shots');
fs.mkdirSync(dir, { recursive: true });

const h = boot({ paint: true, expose: 'globalThis.__scene = () => scene; globalThis.__ART = ART;' });
const shot = n => { writePNG(path.join(dir, n + '.png'), h.canvas.__buf, W, H, 2);
                    console.log(`  shots/${n}.png  (scene=${h.g.__scene()})`); };
const run = n => { for (let i = 0; i < n; i++) h.step(); };
const K = h.g.__keys[0];       // P1's default bindings, straight from the game

run(20);                       shot('1-title');
h.tap(K.atk); h.tap(K.atk);
run(10);                       shot('2-select');
h.tap('ArrowRight'); run(6);   shot('3-select-yuzu');
h.tap(K.atk); run(40);         shot('4-countdown');
run(90);                       shot('5-fight-start');

const mash = masher(7);
for (let i = 0; i < 240; i++) { mash(h); h.step(); }
shot('6-fight-action');
h.down(K.right); run(30); h.down(K.atk); run(8);   shot('7-attack');
h.up(K.atk); h.up(K.right);
h.down(K.sh); run(10);                              shot('8-shield');
h.up(K.sh);

/* ── AI sprite-sheet override: register a placeholder sheet and confirm the
      alternate render path is actually used (see AI_ASSET_PIPELINE.md) ── */
{
  const sheet = makeCanvas(128, 128), sc = sheet.getContext();
  const col = ['#ff5566','#66dd88','#5599ff','#ffdd55'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    sc.fillStyle = col[r];  sc.fillRect(c*32+10, r*32+8, 12, 23);
    sc.fillStyle = '#fff';  sc.fillRect(c*32+12, r*32+4, 8, 6);
    sc.fillStyle = '#000';  sc.fillRect(c*32+18+c, r*32+6, 2, 2);
  }
  h.g.__ART.sheets['kaede'] = { img: sheet, meta: { fw:32, fh:32, ox:16, oy:31, fps:6,
    rows:   { idle:0, walk:1, run:1, jumpUp:2, fall:2, slash:3, jab:3 },
    frames: { idle:2, walk:4, run:4, jumpUp:1, fall:1, slash:3, jab:3 } } };
  h.g.__ART.enabled = true;
  const before = h.canvas.__buf.slice();
  h.down(K.right); run(14); h.up(K.right);
  shot('9-sprite-override');
  let diff = 0;
  for (let i = 0; i < before.length; i += 4) if (before[i] !== h.canvas.__buf[i]) diff++;
  console.log(`  sprite override: ${diff > 500 ? 'ACTIVE (' + diff + ' px changed)' : 'NOT RENDERING - broken'}`);
  h.g.__ART.enabled = false; delete h.g.__ART.sheets['kaede'];
}

/* play on to a finished match for the results screen */
for (let i = 0; i < 2400; i++) {
  mash(h); h.step();
  if (h.g.__scene() !== 'fight') { run(20); shot('10-results'); break; }
}
if (h.g.__scene() === 'fight') shot('10-fight-late');
console.log(`non-finite draws: ${h.bad.length}`);
