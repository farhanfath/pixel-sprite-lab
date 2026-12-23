// Pixel Sprite Lab: webp.mjs. A lossless WebP (VP8L) writer in plain JavaScript, beside the engine's PNG one: no dependency, and the same
// bytes on every computer. Made for pixel art: colour table when it fits, colour cache, matches in two dimensions; no predictors.
const MAXLEN = 4096, WINDOW = (1 << 20) - 120, CHAIN = 64;
// the 120 short distances of the format, as [columns to the left, rows up]
const NEAR = '01 10 11 -11 02 20 12 -12 21 -21 22 -22 03 30 13 -13 31 -31 23 -23 32 -32 04 40 14 -14 41 -41 33 -33 24 -24 42 -42 05 34 -34 43 -43 50 15 -15 51 -51 25 -25 52 -52 44 -44 35 -35 53 -53 06 60 16 -16 61 -61 26 -26 62 -62 45 -45 54 -54 36 -36 63 -63 07 70 17 -17 55 -55 71 -71 46 -46 64 -64 27 -27 72 -72 37 -37 73 -73 56 -56 65 -65 80 47 -47 74 -74 81 82 66 -66 83 57 -57 75 -75 84 67 -67 76 -76 85 77 -77 86 87'
  .split(' ').map((s) => [parseInt(s.slice(0, -1), 10), +s.at(-1)]);

class Bits {
  constructor() { this.out = []; this.v = 0; this.n = 0; }
  put(v, n) { this.v += v * 2 ** this.n; this.n += n; while (this.n >= 8) { this.out.push(this.v % 256); this.v = Math.floor(this.v / 256); this.n -= 8; } }
  end() { if (this.n) this.out.push(this.v); return Buffer.from(this.out); }
}
// code lengths of at most max bits: a plain Huffman tree, with the rare symbols levelled up until it fits
function lengths(freq, max) {
  const L = new Uint8Array(freq.length), S = []; freq.forEach((f, i) => { if (f) S.push(i); });
  for (let floor = 1; ; floor *= 2) {
    let q = S.map((i) => ({ f: Math.max(freq[i], floor), i })).sort((a, b) => a.f - b.f || a.i - b.i); const up = []; let a = 0, b = 0;
    const take = () => (b >= up.length || (a < q.length && q[a].f <= up[b].f) ? q[a++] : up[b++]);
    for (let k = 1; k < q.length; k++) { const l = take(), r = take(); up.push({ f: l.f + r.f, l, r }); }
    let deep = 0; const walk = (n, d) => { if (n.l) { walk(n.l, d + 1); walk(n.r, d + 1); } else { L[n.i] = d; deep = Math.max(deep, d); } }; if (up.length) walk(up.at(-1), 0);
    if (deep <= max) return L;
  }
}
// canonical codes, first bit lowest as the format reads them
function codes(L) {
  const C = new Uint32Array(L.length); let c = 0;
  for (let n = 1; n <= 15; n++, c <<= 1) for (let i = 0; i < L.length; i++) if (L[i] === n) { let r = 0; for (let k = 0; k < n; k++) r |= (c >> k & 1) << (n - 1 - k); C[i] = r; c++; }
  return C;
}
// writes one prefix code; -> put(symbol)
function prefix(B, freq) {
  const used = []; freq.forEach((f, i) => { if (f) used.push(i); }); if (!used.length) used.push(0);
  if (used.length <= 2 && used.at(-1) < 256) {
    B.put(1, 1); B.put(used.length - 1, 1); B.put(1, 1); for (const s of used) B.put(s, 8);
    return used.length === 1 ? () => {} : (s) => B.put(s === used[0] ? 0 : 1, 1);
  }
  if (used.length === 1) freq[0]++;  // a lone symbol past 255 needs a second one
  const L = lengths(freq, 15), C = codes(L), T = []; B.put(0, 1);
  for (let i = 0; i < L.length;) {
    let n = 1; while (i + n < L.length && L[i + n] === L[i]) n++;
    if (L[i] === 0 && n >= 3) { n = Math.min(n, 138); T.push(n < 11 ? [17, n - 3, 3] : [18, n - 11, 7]); i += n; continue; }
    T.push([L[i], 0, 0]); i++; n--; if (T.at(-1)[0]) while (n >= 3) { const k = Math.min(n, 6); T.push([16, k - 3, 2]); i += k; n -= k; }
  }
  const F = new Array(19).fill(0); T.forEach(([s]) => F[s]++); if (F.filter(Boolean).length === 1) F[F[0] ? 1 : 0]++;
  const l = lengths(F, 7), c = codes(l), order = [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; let n = 19; while (n > 4 && !l[order[n - 1]]) n--;
  B.put(n - 4, 4); for (let i = 0; i < n; i++) B.put(l[order[i]], 3); B.put(0, 1);
  for (const [s, x, b] of T) { B.put(c[s], l[s]); if (b) B.put(x, b); }
  return (s) => B.put(C[s], L[s]);
}
// a length or distance: [code, extra bits, how many]
function split(v) { const x = v - 1; if (x < 4) return [x, 0, 0]; const h = 31 - Math.clz32(x), n = h - 1; return [2 * h + (x >> n & 1), x & ((1 << n) - 1), n]; }

// the pixels as words 0xaarrggbb, w wide, into B; main = the picture itself, not the colour table
function image(B, px, w, main, cacheBits) {
  const N = px.length, near = new Map(); NEAR.forEach(([x, y], i) => { const d = x + y * w; if (d >= 1 && !near.has(d)) near.set(d, i + 1); });
  const code = (d) => near.get(d) || d + 120, head = new Int32Array(1 << 16).fill(-1), prev = new Int32Array(N), hash = (i) => (Math.imul(px[i], 0x9e3779b1) ^ Math.imul(px[i + 1], 0x85ebca6b) ^ Math.imul(px[i + 2], 0xc2b2ae35)) >>> 16;
  const add = (i) => { if (i + 2 < N) { const h = hash(i); prev[i] = head[h]; head[h] = i; } }, same = (i, j) => { let n = 0; while (n < MAXLEN && i + n < N && px[i + n] === px[j + n]) n++; return n; };
  // bits saved, roughly: a copied pixel is worth 6, a distance costs its extra bits
  const find = (i) => { let best = 0, len = 0, dist = 0; const tryAt = (j) => { if (j < 0 || (len && px[i + len] !== px[j + len])) return; const n = same(i, j), v = n * 6 - split(code(i - j))[2] - 12; if (n > 1 && v > best) { best = v; len = n; dist = i - j; } };
    tryAt(i - 1); tryAt(i - w); if (i + 2 < N) for (let j = head[hash(i)], k = 0; j >= 0 && i - j <= WINDOW && k < CHAIN && len < MAXLEN; j = prev[j], k++) tryAt(j); return { best, len, dist }; };
  const T = []; let i = 0, m = find(0);
  while (i < N) {
    add(i); if (!m.len) { T.push(i++); if (i < N) m = find(i); continue; }
    if (m.len < 64 && i + 1 < N) { const next = find(i + 1); if (next.best > m.best) { T.push(i++); m = next; continue; } }
    T.push([m.len, code(m.dist), i]); for (let k = 1; k < m.len; k++) add(i + k); i += m.len; if (i < N) m = find(i);
  }
  const size = cacheBits ? 1 << cacheBits : 0, cache = new Uint32Array(size), slot = (v) => Math.imul(v, 0x1e35a7bd) >>> (32 - cacheBits), F = [280 + size, 256, 256, 256, 40].map((n) => new Array(n).fill(0)), out = [];
  for (const t of T) {
    if (typeof t !== 'number') { const l = split(t[0]), d = split(t[1]); F[0][256 + l[0]]++; F[4][d[0]]++; out.push([l, d]); if (size) for (let k = 0; k < t[0]; k++) cache[slot(px[t[2] + k])] = px[t[2] + k]; continue; }
    const v = px[t]; if (size && cache[slot(v)] === v) { F[0][280 + slot(v)]++; out.push(280 + slot(v)); continue; }
    if (size) cache[slot(v)] = v; const p = [v >>> 8 & 255, v >>> 16 & 255, v & 255, v >>> 24]; p.forEach((c, k) => F[k][c]++); out.push(p);
  }
  B.put(size ? 1 : 0, 1); if (size) B.put(cacheBits, 4); if (main) B.put(0, 1);
  const P = F.map((f) => prefix(B, f));
  for (const o of out) { if (typeof o === 'number') P[0](o); else if (o.length === 4) o.forEach((c, k) => P[k](c)); else { P[0](256 + o[0][0]); B.put(o[0][1], o[0][2]); P[4](o[1][0]); B.put(o[1][1], o[1][2]); } }
}
// w x h RGBA -> a WebP file. The colour under a clear pixel is not kept
export function encodeWebP(w, h, data) {
  if (!(w > 0 && h > 0 && w <= 16384 && h <= 16384 && data.length === w * h * 4)) throw new Error(`no WebP of ${w} x ${h}`);
  const px = new Uint32Array(w * h), colours = new Set(); let clear = 0;
  for (let i = 0; i < px.length; i++) { const p = i * 4, a = data[p + 3]; if (a < 255) clear = 1; colours.add(px[i] = a ? (a << 24 | data[p] << 16 | data[p + 1] << 8 | data[p + 2]) >>> 0 : 0); }
  const start = () => { const B = new Bits(); B.put(0x2f, 8); B.put(w - 1, 14); B.put(h - 1, 14); B.put(clear, 1); B.put(0, 3); return B; }, tries = [];
  if (colours.size <= 256) {
    const list = [...colours].sort((a, b) => a - b), at = new Map(list.map((c, i) => [c, i])), bits = list.length <= 2 ? 3 : list.length <= 4 ? 2 : list.length <= 16 ? 1 : 0, W = Math.ceil(w / (1 << bits)), q = new Uint32Array(W * h).fill(0xff000000);
    for (let i = 0; i < px.length; i++) { const x = i % w, y = (i - x) / w; q[y * W + (x >> bits)] += at.get(px[i]) << 8 + (x & (1 << bits) - 1) * (8 >> bits); }
    const B = start(), step = (v, u) => [24, 16, 8, 0].reduce((n, s) => n + ((v >>> s & 255) - (u >>> s & 255) & 255) * 2 ** s, 0);
    B.put(1, 1); B.put(3, 2); B.put(list.length - 1, 8); image(B, Uint32Array.from(list, (v, i) => (i ? step(v, list[i - 1]) : v)), list.length, false, 0); B.put(0, 1); image(B, q, W, true, 0); tries.push(B.end());
  } else for (const cache of [10]) { const B = start(); B.put(0, 1); image(B, px, w, true, cache); tries.push(B.end()); }
  const body = tries.reduce((a, b) => (b.length < a.length ? b : a)), odd = body.length & 1, H = Buffer.alloc(20);
  H.write('RIFF', 0); H.writeUInt32LE(12 + body.length + odd, 4); H.write('WEBPVP8L', 8); H.writeUInt32LE(body.length, 16);
  return Buffer.concat([H, body, Buffer.alloc(odd)]);
}
