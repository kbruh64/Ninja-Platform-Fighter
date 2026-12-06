/* ═══════════════════════════════════════════════════════════════════════════
   POSE-SHEET EXPORTER  —  step 1 of the AI art pipeline (AI_ASSET_PIPELINE.md)

   Renders every character's procedural puppet, in every pose the game can
   request, into a transparent sprite sheet plus an ART.load() meta file.

   The sheet is the *conditioning input*: run it through img2img / ControlNet
   (Stable Diffusion, Scenario, Leonardo) to restyle it while keeping the exact
   frame grid, silhouette and origin the engine expects. Drop the result back
   in as art/<id>.png and the game uses it — no engine changes.

     node tools/export-pose-sheets.js
   ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs'), path = require('path');
const { boot } = require('./harness');
const { writePNG } = require('./rasterizer');

/* 80, not 72: the engine now stamps a 1px outline around every fighter, which
   pushed the widest poses onto the cell border at the old size. */
const CELL = +(process.env.CELL || 80);          // cell size (square)
/* 22px of room below the feet, not 16: dive and spin poses point a long
   weapon downward, and the outline stamp pushed them onto the bottom border. */
const OX = CELL >> 1, OY = CELL - 22;            // origin = feet centre

/* [poseName, frameCount, driver, stride]
   driver 'pose' steps poseT across the swing; 'anim' advances animT.        */
const POSES = [
  ['idle',        2, 'anim', 30], ['walk',        4, 'anim', 7],
  ['run',         4, 'anim', 5],  ['crouch',      1, 'anim', 0],
  ['jumpUp',      1, 'anim', 0],  ['fall',        1, 'anim', 0],
  ['glide',       1, 'anim', 0],  ['land',        2, 'pose', 0],
  ['hang',        1, 'anim', 0],
  ['shield',      1, 'anim', 0],  ['hurt',        2, 'anim', 3],
  ['tumble',      4, 'anim', 4],  ['grabbed',     1, 'anim', 0],
  ['jab',         3, 'pose', 0],  ['slash',       4, 'pose', 0],
  ['slashUp',     4, 'pose', 0],  ['slashDown',   3, 'pose', 0],
  ['thrust',      3, 'pose', 0],  ['kickBack',    3, 'pose', 0],
  ['spin',        4, 'pose', 0],  ['airspin',     4, 'pose', 0],
  ['flurry',      3, 'anim', 4],  ['uppercut',    3, 'pose', 0],
  ['dive',        3, 'pose', 0],  ['toss',        3, 'pose', 0],
  ['dashslash',   4, 'pose', 0],  ['shoulder',    1, 'anim', 0],
  ['chargeStance',2, 'anim', 5],  ['counter',     1, 'anim', 0],
  ['tele',        1, 'anim', 0],  ['grab',        2, 'pose', 0],
  ['hold',        1, 'anim', 0],  ['taunt',       3, 'anim', 10]
];
const COLS = POSES.reduce((m, p) => Math.max(m, p[1]), 1);

const outDir = path.join(__dirname, '..', 'art', 'pose-reference');
fs.mkdirSync(outDir, { recursive: true });

const h = boot({
  paint: true,
  size: { w: CELL * COLS, h: CELL * POSES.length },
  expose: 'globalThis.__x = { CHARS, drawFighter, setFrame: n => { frameCount = n; } };'
});
const { CHARS, drawFighter, setFrame } = h.g.__x;
setFrame(0);                                   // freeze blink / flicker timers

let total = 0; const overflow = [];
for (const c of CHARS) {
  const buf = h.canvas.__buf;
  buf.fill(0);                                 // transparent page per character

  const rows = {}, frames = {};
  POSES.forEach(([pose, n, driver, stride], row) => {
    rows[pose] = row; frames[pose] = n;
    for (let col = 0; col < n; col++) {
      const stub = {
        def: c, i: 0, face: 1, dead: false, state: 'idle',
        x: col * CELL + OX, y: row * CELL + OY,
        vx: 0, vy: 0, grounded: pose !== 'fall' && pose !== 'jumpUp' && pose !== 'glide',
        hitFlash: 0, armor: 0, invuln: 0, invis: false, shieldHP: 60, mv: null,
        spCharge: pose === 'chargeStance' ? 30 : 0,
        poseName: pose,
        poseT:  driver === 'pose' ? 0.15 + (0.8 * col) / Math.max(1, n - 1 || 1) : 0.5,
        animT:  driver === 'anim' ? col * stride : 0
      };
      drawFighter(stub);
      total++;
      /* clipping check: any ink on the cell border means the pose overflows */
      const bx = col * CELL, by = row * CELL, SW = h.canvas.width;
      let touch = false;
      for (let k = 0; k < CELL && !touch; k++) {
        const edges = [[bx + k, by], [bx + k, by + CELL - 1], [bx, by + k], [bx + CELL - 1, by + k]];
        for (const [ex, ey] of edges) if (buf[(ey * SW + ex) * 4 + 3] > 0) { touch = true; break; }
      }
      if (touch) overflow.push(`${c.id}:${pose}[${col}]`);
    }
  });

  writePNG(path.join(outDir, c.id + '.png'), buf, h.canvas.width, h.canvas.height, 1, true);
  fs.writeFileSync(path.join(outDir, c.id + '.meta.json'), JSON.stringify(
    { fw: CELL, fh: CELL, ox: OX, oy: OY, fps: 6, rows, frames }, null, 2));

  /* contact sheet: one frame per pose in an 8-wide grid, for quick review */
  const CC = 8, CR = Math.ceil(POSES.length / CC);
  const cw = CC * CELL, chh = CR * CELL;
  const cbuf = new Uint8ClampedArray(cw * chh * 4);
  POSES.forEach(([pose], row) => {
    const gx = (row % CC) * CELL, gy = ((row / CC) | 0) * CELL;
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const s = ((row * CELL + y) * h.canvas.width + x) * 4;
      const d = ((gy + y) * cw + gx + x) * 4;
      cbuf[d] = buf[s]; cbuf[d+1] = buf[s+1]; cbuf[d+2] = buf[s+2]; cbuf[d+3] = buf[s+3];
    }
  });
  writePNG(path.join(outDir, c.id + '-contact.png'), cbuf, cw, chh, 3, true);
  console.log(`  ${c.id.padEnd(7)} -> art/pose-reference/${c.id}.png  ` +
              `(${h.canvas.width}x${h.canvas.height}, ${POSES.length} poses)`);
}
console.log(`\n${total} frames exported at ${CELL}x${CELL} (origin ${OX},${OY}).`);
if (overflow.length) {
  console.log(`WARNING: ${overflow.length} frame(s) touch the cell border and may be clipped:`);
  console.log('  ' + overflow.slice(0, 12).join(', ') + (overflow.length > 12 ? ' ...' : ''));
  console.log('  re-run with a bigger cell:  CELL=64 node tools/export-pose-sheets.js');
} else {
  console.log('No frame touches a cell border - grid is clean.');
}
console.log(`\nRestyle the .png, keep the grid, then:`);
console.log(`  ART.load('kaede', 'art/kaede.png', <contents of kaede.meta.json>);`);
