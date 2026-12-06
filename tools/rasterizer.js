/* Minimal software canvas + PNG writer.
   Implements exactly the 2D-context surface MOMIJI CLASH uses: fillRect,
   put/createImageData, the additive "lighter" composite (the VFX layer),
   save/restore, translate, x-flip scale, rect+clip, and drawImage (3- and
   9-arg). Lets the game be rendered and inspected outside a browser. */
const fs = require('fs'), zlib = require('zlib');

/* ───────── PNG ───────── */
const CRCT = (() => { const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** Writes RGBA. alpha:true keeps transparency (needed for sprite sheets). */
function writePNG(file, rgba, w, h, scale = 1, alpha = false) {
  const sw = w * scale, sh = h * scale, bpp = alpha ? 4 : 3;
  const raw = Buffer.alloc((sw * bpp + 1) * sh);
  let o = 0;
  for (let y = 0; y < sh; y++) {
    raw[o++] = 0;
    const sy = (y / scale) | 0;
    for (let x = 0; x < sw; x++) {
      const i = (sy * w + ((x / scale) | 0)) * 4;
      raw[o++] = rgba[i]; raw[o++] = rgba[i + 1]; raw[o++] = rgba[i + 2];
      if (alpha) raw[o++] = rgba[i + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(sw, 0); ihdr.writeUInt32BE(sh, 4);
  ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]));
}

/* ───────── colour ───────── */
function parseColor(s) {
  if (typeof s !== 'string') return [255, 0, 255, 1];
  if (s[0] === '#') {
    if (s.length === 4) return [parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16), parseInt(s[3] + s[3], 16), 1];
    return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) { const p = m[1].split(',').map(Number); return [p[0] | 0, p[1] | 0, p[2] | 0, p.length > 3 ? p[3] : 1]; }
  return [255, 0, 255, 1];
}

/* ───────── canvas ─────────
   paint:false = validate arguments only (fast; used by the long-running
   simulation tests, which just need NaN detection). */
function makeCanvas(w, h, opts = {}) {
  const paint = opts.paint !== false;
  const onBad = opts.onBad || (() => {});
  const buf = paint ? new Uint8ClampedArray(w * h * 4) : null;
  const st = { alpha: 1, fill: '#000', op: 'source-over', tx: 0, ty: 0, sx: 1, c0: 0, c1: 0, c2: w, c3: h };
  const stack = [];
  const cvs = { width: w, height: h, __buf: buf, getContext() { return ctx; } };
  const MX = x => st.tx + st.sx * x, MY = y => st.ty + y;
  const finite = a => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) { onBad(a); return false; } return true; };

  const ctx = {
    canvas: cvs, _p: null,
    get fillStyle() { return st.fill; }, set fillStyle(v) { st.fill = v; },
    get globalAlpha() { return st.alpha; }, set globalAlpha(v) { st.alpha = v; },
    get globalCompositeOperation() { return st.op; }, set globalCompositeOperation(v) { st.op = v; },
    imageSmoothingEnabled: false,
    save() { stack.push({ ...st }); },
    restore() { const s = stack.pop(); if (s) Object.assign(st, s); },
    beginPath() { this._p = null; },
    rect(x, y, rw, rh) { this._p = [x, y, rw, rh]; },
    clip() {
      if (!this._p || !paint) return;
      const [x, y, rw, rh] = this._p;
      let a = MX(x), b = MX(x + rw); if (b < a) { const t = a; a = b; b = t; }
      st.c0 = Math.max(st.c0, Math.round(a)); st.c2 = Math.min(st.c2, Math.round(b));
      st.c1 = Math.max(st.c1, Math.round(MY(y))); st.c3 = Math.min(st.c3, Math.round(MY(y + rh)));
    },
    translate(x, y) { if (!finite([x, y])) return; st.tx = MX(x); st.ty = MY(y); },
    scale(x) { st.sx *= x; },
    fillRect(x, y, rw, rh) {
      if (!finite([x, y, rw, rh]) || !paint) return;
      const [r, g, b, ca] = parseColor(st.fill);
      const a = st.alpha * ca; if (a <= 0) return;
      let x0 = Math.round(MX(x)), x1 = Math.round(MX(x + rw));
      let y0 = Math.round(MY(y)), y1 = Math.round(MY(y + rh));
      if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
      if (y1 < y0) { const t = y0; y0 = y1; y1 = t; }
      x0 = Math.max(x0, st.c0, 0); y0 = Math.max(y0, st.c1, 0);
      x1 = Math.min(x1, st.c2, w); y1 = Math.min(y1, st.c3, h);
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * w + xx) * 4;
        buf[i] += (r - buf[i]) * a; buf[i + 1] += (g - buf[i + 1]) * a;
        buf[i + 2] += (b - buf[i + 2]) * a; buf[i + 3] = 255;
      }
    },
    createImageData(iw, ih) { return { width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }; },
    /* replaces pixels outright, ignoring alpha, transform and clip -- as the real one does */
    putImageData(img, dx, dy) {
      if (!paint) return;
      for (let yy = 0; yy < img.height; yy++) for (let xx = 0; xx < img.width; xx++) {
        const tx = dx + xx, ty = dy + yy;
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const si = (yy * img.width + xx) * 4, di = (ty * w + tx) * 4;
        buf[di] = img.data[si]; buf[di + 1] = img.data[si + 1]; buf[di + 2] = img.data[si + 2]; buf[di + 3] = img.data[si + 3];
      }
    },
    drawImage(img, a1 = 0, a2 = 0, a3, a4, a5, a6) {
      if (!paint || !img || !img.__buf) return;
      const src = img.__buf, iw = img.width, ih = img.height;
      let sx0, sy0, sw, sh, dx, dy;
      if (a5 === undefined) { sx0 = 0; sy0 = 0; sw = iw; sh = ih; dx = a1; dy = a2; }
      else { sx0 = a1; sy0 = a2; sw = a3; sh = a4; dx = a5; dy = a6; }
      if (!finite([sx0, sy0, sw, sh, dx, dy])) return;
      for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) {
        const sxx = sx0 + xx, syy = sy0 + yy;
        if (sxx < 0 || syy < 0 || sxx >= iw || syy >= ih) continue;
        const si = (syy * iw + sxx) * 4;
        if (src[si + 3] === 0) continue;
        const tx = Math.round(MX(dx + xx + (st.sx < 0 ? 1 : 0))), ty = Math.round(MY(dy + yy));
        if (tx < st.c0 || ty < st.c1 || tx >= st.c2 || ty >= st.c3 || tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const di = (ty * w + tx) * 4, al = st.alpha * src[si + 3] / 255;
        if (st.op === 'lighter') {           // additive: how the VFX layer's light lands
          buf[di] += src[si] * al; buf[di + 1] += src[si + 1] * al; buf[di + 2] += src[si + 2] * al;
        } else {
          buf[di] += (src[si] - buf[di]) * al; buf[di + 1] += (src[si + 1] - buf[di + 1]) * al;
          buf[di + 2] += (src[si + 2] - buf[di + 2]) * al;
        }
        buf[di + 3] = 255;
      }
    }
  };
  return cvs;
}

module.exports = { makeCanvas, writePNG, parseColor };
