/* Contact sheet of the game's pixelfx effects, staged in a real arena.
   Each row is one game event (a hit, a swing, a KO...) fired between two
   still fighters; each column is the same moment in time on every row, so
   rows can be compared and judged at the scale they actually play at.

     node tools/vfx-sheet.js [filter]        -> shots/vfx-sheet.png (2x)
     node tools/vfx-sheet.js swing,ko        only rows whose name contains "swing" or "ko"

   The fight itself is never stepped: the effects are advanced on their own
   clock and the scene redrawn, so nothing walks out of frame.             */
const path = require('path'), fs = require('fs');
const { boot, startMatch } = require('./harness');
const { makeCanvas, writePNG } = require('./rasterizer');

const FILTER = process.argv[2] || '';
const COLS = [1, 3, 6, 10, 16, 24, 36, 54];      // frames after the event (60 fps)
const CW = 168, CH = 104;                         // crop per cell
const SCALE = 2;

const h = boot({ paint: true, expose: `
  globalThis.__g = {
    get fighters() { return fighters; }, get vfxs() { return vfxs; }, set vfxs(v) { vfxs = v; },
    get projs() { return projs; }, set projs(v) { projs = v; },
    CHAR_BY_ID, BOSSES, makeFighter, skel, vfx, vfxOn, hitVfx, swingVfx, chargeVfx, fx, impactAt,
    updateVfx, drawFight, spawnProj, startMove, livePal, vfxRamp, PFX, respawn, koFighter,
    clearParts() { parts = []; }, get match() { return match; }, set hitStop(v) { hitStopAll = v; }
  };` });
startMatch(h, { p1: 0, p2: 1 });
for (let i = 0; i < 120; i++) h.step();            // through the countdown
const g = h.g.__g;

/* Stage two fighters: `a` at x facing right, `b` a little to its right. */
function stage(aId = 'kaede', bId = 'tetsu', ax = 200, bx = 232) {
  const [A, B] = g.fighters;
  const swap = (f, id) => {
    const nf = g.makeFighter(g.CHAR_BY_ID[id] || g.BOSSES.find(b => b.id === id), f.i, f.cpu, 3, 3, f.team);
    Object.assign(f, nf);
  };
  swap(A, aId); swap(B, bId);
  for (const [f, x, face] of [[A, ax, 1], [B, bx, -1]]) {
    Object.assign(f, { x, y: 200, vx: 0, vy: 0, face, grounded: true, state: 'idle', mv: null,
                       invuln: 0, hitFlash: 0, dead: false, poseName: 'idle', poseT: 0 });
  }
  g.vfxs = []; g.projs = []; g.clearParts(); g.hitStop = 0;
  g.match.banner = ''; g.match.bannerT = 0;
  return [A, B];
}

/* name, setup -> fires the event and returns the crop centre [x, y] */
const ROWS = [
  ['hit', () => { const [A, B] = stage(); g.hitVfx({}, 218, 186, false, -0.5, 5); return [216, 176]; }],
  ['hit strong', () => { stage(); g.hitVfx({}, 218, 186, true, -0.6, 9); return [216, 176]; }],
  ['hit freeze', () => { stage('yuki'); g.hitVfx({ freeze: 40 }, 218, 186, false, -0.5, 5); return [216, 176]; }],
  ...['jab', 'ftilt', 'utilt', 'dtilt', 'dash', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair']
    .map(k => ['swing kaede ' + k, () => swing('kaede', k)]),
  ['swing tetsu fsmash', () => swing('tetsu', 'fsmash')],
  ['swing shuten dsmash', () => swing('shuten', 'dsmash')],
  ['swing yuki fsmash', () => swing('yuki', 'fsmash')],
  ['swing hozuki fsmash', () => swing('hozuki', 'fsmash')],
  ['swing akane fsmash', () => swing('akane', 'fsmash')],
  ['shield hit', () => { stage(); g.fx(232, 188, 'shieldhit', 12, { flip: true }); return [226, 176]; }],
  ['clank', () => { stage(); g.fx(232, 186, 'clank', 12, { flip: true }); return [226, 176]; }],
  ['counter', () => { stage(); g.fx(232, 186, 'counter', 20); return [226, 176]; }],
  ['shield break', () => { const [A, B] = stage(); B.state = 'broken';
      g.impactAt('impacts/crit-hit', B.x, B.y - 12, { palette: g.PFX.PAL.ice, aim: -Math.PI / 2, light: 0.6 });
      g.vfxOn(B, 'status/stunned', {}, v => v.state === 'broken'); return [228, 172]; }],
  ['ko blast', () => { const [A] = stage(); g.fx(474, 150, 'blast', 26, { palette: g.vfxRamp(g.livePal(A).accent, 8) }); return [400, 150]; }],
  ['respawn', () => { const [A] = stage(); A.y = 150; g.vfxOn(A, 'spawn/respawn-beam', { palette: g.vfxRamp(g.livePal(A).accent, 8), width: 9 }); return [200, 120]; }],
  ['blink out/in', () => { const [A] = stage(); const o = { palette: g.vfxRamp(g.livePal(A).accent, 8) };
      g.vfxOn(A, 'arcane/blink-out', o); A.x = 250; g.vfxOn(A, 'arcane/blink-in', o); return [226, 172]; }],
  ['charge', () => { const [A] = stage(); A.state = 'charging'; g.chargeVfx(A, () => true); return [206, 176]; }],
  ['ultra', () => { const [A] = stage(); g.vfx('arcane/mana-burst', A.x, A.y, { palette: g.vfxRamp(g.livePal(A).accent, 8) }); return [206, 160]; }],
  ['heavy landing', () => { const [A] = stage(); g.impactAt('impacts/heavy-landing', A.x, A.y - 1, { palette: g.PFX.PAL.dust, light: 0.6 }); return [206, 176]; }],
  ['smoke veil', () => { const [A] = stage(); g.vfx('spawn/poof', A.x, A.y, { palette: g.PFX.PAL.smoke }); return [206, 170]; }],
  ['proj arrow/flame', () => { const [A] = stage('azusa');
      g.spawnProj(A, 'arrow', 190, 170, 6, -0.4, {}); g.spawnProj(A, 'flame', 240, 186, 2.4, 0, { big: 0 }); return [216, 176]; }],
  ['proj frost/mud', () => { const [A] = stage('yuki');
      g.spawnProj(A, 'frost', 190, 170, 3, 0.5, {}); g.spawnProj(A, 'mud', 240, 176, 2.6, -1, {}); return [216, 176]; }],
  ['proj shuriken/wave', () => { const [A] = stage('kaede', 'shuten');
      g.spawnProj(A, 'shuriken', 190, 176, 4.6, 0, {});
      g.spawnProj(g.fighters[1], 'wave', 260, 182, -3.6, 0, { big: 0.6 }); return [226, 176]; }],
  ['proj feather/skewer', () => { stage('karasu');
      g.spawnProj(g.fighters[0], 'feather', 190, 172, 4, -0.3, {});
      g.spawnProj(g.fighters[0], 'skewer', 200, 186, 5, 0, {}); return [226, 176]; }],
  ['proj ofuda/ward', () => { const [A] = stage('akane');
      g.spawnProj(A, 'ofuda', 190, 176, 2.8, 0, {});
      g.spawnProj(A, 'ofuda', 246, 180, 0, 0, { ward: true, life: 240 }); return [226, 176]; }],
  ['proj bog/chain', () => { stage('numa');
      g.spawnProj(g.fighters[0], 'mud', 240, 194, 0, 0, { ward: true, life: 240 });
      g.spawnProj(g.fighters[0], 'chain', 206, 186, 5.4, 0, { life: 26 }); return [226, 176]; }],
  ['guard counter/store/absorb', () => { const [A, B] = stage('tetsu', 'ishi', 200, 252);
      g.startMove(A, 'dsp'); g.startMove(B, 'dsp'); return [226, 172]; }],
  ['boss phase', () => { stage('kaede', 'gashadokuro', 150, 260); const B = g.fighters[1]; B.phase = 1;
      g.vfx('explosions/implosion', B.x, B.y - B.def.h * 0.5, { palette: g.vfxRamp(B.def.pal.accent, 8) });
      g.vfxOn(B, 'status/rage', {}, b => b.phase > 0); return [256, 160]; }],
];

function swing(id, key) {
  const [A] = stage(id, 'tetsu', 200, 250);
  const m = A.def.moves[key];
  if (!m) return [216, 176];
  A.mv = m; A.mvName = key; A.state = 'attack'; A.poseName = m.pose; A.poseT = 0.5;
  g.swingVfx(A, m);
  return [216, 176];
}

const rows = ROWS.filter(r => FILTER.split(',').some(w => r[0].includes(w)));
const out = makeCanvas(CW * COLS.length, CH * rows.length);
const octx = out.getContext();
const legend = [];
rows.forEach(([name, setup], r) => {
  const [cx, cy] = setup();
  legend.push(`${String(r + 1).padStart(2)}  ${name}`);
  let t = 0;
  for (let c = 0; c < COLS.length; c++) {
    while (t < COLS[c]) { g.updateVfx(); t++; }
    g.drawFight();
    const x0 = Math.round(cx - CW / 2), y0 = Math.round(cy - CH / 2);
    const src = { width: 480, height: 270, __buf: h.canvas.__buf };
    octx.drawImage(src, x0, y0, CW, CH, c * CW, r * CH);
    octx.fillStyle = '#000'; octx.fillRect(c * CW, r * CH, CW, 1); octx.fillRect(c * CW, r * CH, 1, CH);
  }
});
const dir = path.join(__dirname, '..', 'shots');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, FILTER ? `vfx-sheet-${FILTER.replace(/\W+/g, '_')}.png` : 'vfx-sheet.png');
writePNG(file, out.__buf, out.width, out.height, SCALE);
console.log(legend.join('\n'));
console.log(`columns: frames ${COLS.join(' ')}\n-> ${path.relative(process.cwd(), file)}`);
