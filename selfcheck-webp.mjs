// node selfcheck-webp.mjs : the lossless WebP writer (webp.mjs) read back by a small reader of its own, on pictures of every kind it treats
// differently. PIL and Godot 4.8 read the same files the same (see PINNED). Also run by selfcheck.mjs.
import assert from 'node:assert';
import { encodeWebP } from './skills/pixel-sprite-lab/webp.mjs';
import { sha1 } from './skills/pixel-sprite-lab/fx-sheets.mjs';
import { rng } from './skills/pixel-sprite-lab/fx-forge.mjs';

const NEAR = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, 2], [2, 0], [1, 2], [-1, 2], [2, 1], [-2, 1], [2, 2], [-2, 2], [0, 3], [3, 0], [1, 3], [-1, 3], [3, 1], [-3, 1], [2, 3], [-2, 3], [3, 2], [-3, 2], [0, 4], [4, 0], [1, 4], [-1, 4], [4, 1], [-4, 1], [3, 3], [-3, 3], [2, 4], [-2, 4], [4, 2], [-4, 2], [0, 5], [3, 4], [-3, 4], [4, 3], [-4, 3], [5, 0], [1, 5], [-1, 5], [5, 1], [-5, 1], [2, 5], [-2, 5], [5, 2], [-5, 2], [4, 4], [-4, 4], [3, 5], [-3, 5], [5, 3], [-5, 3], [0, 6], [6, 0], [1, 6], [-1, 6], [6, 1], [-6, 1], [2, 6], [-2, 6], [6, 2], [-6, 2], [4, 5], [-4, 5], [5, 4], [-5, 4], [3, 6], [-3, 6], [6, 3], [-6, 3], [0, 7], [7, 0], [1, 7], [-1, 7], [5, 5], [-5, 5], [7, 1], [-7, 1], [4, 6], [-4, 6], [6, 4], [-6, 4], [2, 7], [-2, 7], [7, 2], [-7, 2], [3, 7], [-3, 7], [7, 3], [-7, 3], [5, 6], [-5, 6], [6, 5], [-6, 5], [8, 0], [4, 7], [-4, 7], [7, 4], [-7, 4], [8, 1], [8, 2], [6, 6], [-6, 6], [8, 3], [5, 7], [-5, 7], [7, 5], [-7, 5], [8, 4], [6, 7], [-6, 7], [7, 6], [-7, 6], [8, 5], [7, 7], [-7, 7], [8, 6], [8, 7]];
// reads what webp.mjs writes (a colour table or nothing, one set of prefix codes), not every WebP -> { w, h, data }
export function decodeWebP(b) {
  assert(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 16) === 'WEBPVP8L' && b.readUInt32LE(4) === b.length - 8 && b[20] === 0x2f && !(b.length & 1), 'not a WebP of ours');
  let p = 168; const bits = (n) => { let v = 0; for (let i = 0; i < n; i++, p++) v += (b[p >> 3] >> (p & 7) & 1) * 2 ** i; return v; };
  const tree = (L) => { const M = new Map(); let c = 0, last = 0, left = 1; const used = L.filter(Boolean).length; for (let n = 1; n <= 15; n++) { c <<= 1; left *= 2; for (let i = 0; i < L.length; i++) if (L[i] === n) { M.set((1 << n) + c++, i); last = i; left--; } } assert(used === 1 || left === 0, 'a prefix code with holes');
    return () => { if (used === 1) return last; let k = 1; for (let n = 0; n < 15; n++) { k = k * 2 + bits(1); if (M.has(k)) return M.get(k); } assert.fail('no such code'); }; };
  const code = (size) => {
    const L = new Array(size).fill(0);
    if (bits(1)) { const two = bits(1); L[bits(bits(1) ? 8 : 1)] = 1; if (two) L[bits(8)] = 1; return tree(L); }
    const l = new Array(19).fill(0), n = 4 + bits(4); [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].slice(0, n).forEach((s) => { l[s] = bits(3); });
    const next = tree(l); assert(!bits(1)); let was = 8;
    for (let i = 0; i < size;) { const s = next(); if (s < 16) { L[i++] = s; if (s) was = s; } else { const k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); assert(i + k <= size); if (s === 16) L.fill(was, i, i + k); i += k; } }
    return tree(L);
  };
  const value = (s) => { if (s < 4) return s + 1; const n = (s - 2) >> 1; return (2 + (s & 1)) * 2 ** n + bits(n) + 1; };
  const image = (w, h, main) => {
    const k = bits(1) ? bits(4) : 0, cache = new Uint32Array(k ? 1 << k : 0), slot = (v) => Math.imul(v, 0x1e35a7bd) >>> (32 - k); if (main) assert(!bits(1));
    const [G, R, B, A, D] = [280 + cache.length, 256, 256, 256, 40].map(code), px = new Uint32Array(w * h), set = (i, v) => { px[i] = v; if (k) cache[slot(px[i])] = v; };
    for (let i = 0; i < px.length;) { const g = G(); if (g < 256) { const r = R(), bl = B(), a = A(); set(i++, (a << 24 | r << 16 | g << 8 | bl) >>> 0); } else if (g >= 280) set(i++, cache[g - 280]); else { const n = value(g - 256), d = value(D()), far = d > 120 ? d - 120 : Math.max(1, NEAR[d - 1][0] + NEAR[d - 1][1] * w); assert(far <= i && i + n <= px.length, 'a copy from outside'); for (let e = i + n; i < e; i++) set(i, px[i - far]); } }
    return px;
  };
  const w = bits(14) + 1, h = bits(14) + 1; bits(1); assert.equal(bits(3), 0); let list = null;
  if (bits(1)) { assert.equal(bits(2), 3); const n = bits(8) + 1; list = image(n, 1, false); for (let i = 1; i < n; i++) list[i] = [0, 8, 16, 24].reduce((v, s) => v + ((list[i] >>> s & 255) + (list[i - 1] >>> s & 255) & 255) * 2 ** s, 0); assert(!bits(1)); }
  const s = !list || list.length > 16 ? 0 : list.length > 4 ? 1 : list.length > 2 ? 2 : 3, W = Math.ceil(w / (1 << s)), px = image(W, h, true), data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const x = i % w, y = (i - x) / w, q = px[y * W + (x >> s)], v = list ? list[q >>> 8 + (x & (1 << s) - 1) * (8 >> s) & (1 << (8 >> s)) - 1] : q; data.set([v >>> 16 & 255, v >>> 8 & 255, v & 255, v >>> 24], i * 4); }
  assert((p + 7) >> 3 <= b.length); return { w, h, data };
}

// w x h in n colours: patches, repeated rows, some noise; the first colour is clear
function picture(w, h, n, seed) {
  const r = rng(seed), C = Array.from({ length: n }, (_, i) => (i ? [i & 255, i >> 8 & 255, r() * 256 | 0, i % 7 ? 255 : 1 + (r() * 254 | 0)] : [0, 0, 0, 0])), d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(C[(y % 9 === 4 && r() < 0.8 ? r() * n : (x >> 3) * 5 + (y >> 2) * 3 + (r() < 0.05 ? 1 : 0)) % n | 0], (y * w + x) * 4);
  return d;
}
let last, n = 0;
for (const [w, h, c] of [[1, 1, 1], [1, 1, 2], [3, 1, 2], [9, 7, 1], [9, 7, 2], [17, 5, 3], [33, 40, 4], [31, 20, 5], [64, 64, 16], [65, 63, 17], [128, 90, 200], [200, 160, 256], [200, 160, 257], [300, 200, 3000], [1500, 40, 2], [2, 900, 300], [7, 300, 600]]) {
  const d = picture(w, h, c, w * 31 + h + c), b = encodeWebP(w, h, d), r = decodeWebP(b); n++;
  assert(r.w === w && r.h === h && Buffer.from(r.data).equals(Buffer.from(d)), `${w} x ${h}, ${c} colours: other pixels`);
  if (c === 3000) last = b;
}
// at the limits of the format: the widest picture (two colours, so packed eight to a word: no copy in it comes near the limit of 4096), a red channel
// whose rarest values need codes past 15 bits, a block that comes back at the farthest distance there is (2^20, 120 of them the short codes; the plain
// ground between holds the copies of 4096), and the same block one pixel farther, which may not be copied
{ const same = (what, w, h, px) => { const d = new Uint8Array(px.buffer), r = decodeWebP(encodeWebP(w, h, d)); n++; assert(r.w === w && r.h === h && Buffer.from(r.data).equals(Buffer.from(d)), `${what}: other pixels`); }, r = rng(7);
  const wide = new Uint32Array(16384 * 2).fill(0xff102030); wide.fill(0xff405060, 9000, 20000); same('16384 wide', 16384, 2, wide);
  const reds = []; for (let i = 0, a = 1, b = 1; i < 20; i++, [a, b] = [b, a + b]) for (let k = 0; k < a; k++) reds.push(i);
  same('codes past 15 bits', 1771, 10, Uint32Array.from(reds, (v) => (0xff000000 | (r() * 65536) << 8 | v) >>> 0));
  const far = new Uint32Array(1024 * 1025).fill(0xff102030), FAR = 2 ** 20 - 120; for (let i = 0; i < 300; i++) far[i] = far[i + FAR] = (0xff000000 | r() * 2 ** 24) >>> 0; same('the farthest copy', 1024, 1025, far);
  far.copyWithin(FAR + 1, FAR, FAR + 300); far[FAR] = 0xff102030; same('one past it', 1024, 1025, far); }
assert.throws(() => encodeWebP(16385, 1, new Uint8Array(16385 * 4)), /no WebP/);
// the colour under a clear pixel goes; one long run; a wrong size is refused
{ const d = new Uint8ClampedArray(20000 * 4); d.set([9, 9, 9, 0]); assert(decodeWebP(encodeWebP(200, 100, d)).data.every((v) => v === 0)); assert(encodeWebP(200, 100, d).length < 60); }
assert.throws(() => encodeWebP(2, 2, new Uint8Array(4)), /no WebP/); assert.throws(() => encodeWebP(0, 2, []), /no WebP/);
// the bytes of the 3000 colour picture, which PIL and Godot 4.8 read the same. Changed on purpose? Let both read it again, then pin it
const PINNED = 'fdeb7e499396a189d76eafc5bf8fa82020a776b7';
assert.equal(sha1(last), PINNED, 'webp.mjs writes other bytes');
console.log(`selfcheck-webp OK: ${n} pictures`);
