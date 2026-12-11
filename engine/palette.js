/* Sprite Lab — palette.js
 * Ramp warna 5 tingkat per material: 0 garis luar, 1 bayangan dalam, 2 bayangan,
 * 3 warna dasar, 4 highlight. Bayangan digeser ke ungu (hangat-dingin), highlight ke kuning.
 * UMD klasik: dimuat lewat <script> atau require() di Node; semua masuk ke globalThis.SpriteEngine.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgb2hsl(r, gg, b) {
    r /= 255; gg /= 255; b /= 255;
    var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (gg - b) / d + (gg < b ? 6 : 0);
      else if (mx === gg) h = (b - r) / d + 2;
      else h = (r - gg) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
    if (s === 0) { var v = Math.round(l * 255); return [v, v, v]; }
    function f(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [Math.round(f(p, q, h + 1 / 3) * 255), Math.round(f(p, q, h) * 255), Math.round(f(p, q, h - 1 / 3) * 255)];
  }
  // geser hue h menuju t sejauh amt derajat (lewat busur terpendek, tanpa melewati t)
  function toward(h, t, amt) {
    var d = ((t - h + 540) % 360) - 180;
    if (Math.abs(d) <= amt) return t;
    return (h + (d > 0 ? amt : -amt) + 360) % 360;
  }

  // Ramp dengan perkalian RGB + tint (bayangan ungu hangat, highlight kuning muda).
  // Perkalian menjaga kroma tetap wajar (HSL membuat bayangan kulit terlalu jenuh).
  function ramp(hex, o) {
    o = o || {};
    var c = hex2rgb(hex), sh = hex2rgb(o.tint || '#4b2f6b'), hi = hex2rgb('#fff3c4');
    function lvl(mul, tint, tc, add) {
      return c.map(function (v, i) {
        var x = v * mul + (add ? (255 - v) * add : 0);
        return Math.round(clamp(x * (1 - tint) + tc[i] * tint, 0, 255));
      });
    }
    var lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
    var k = lum < 0.25 ? 0.72 : 0.8;  // warna gelap butuh langkah lebih besar
    return [
      lvl(o.ol != null ? o.ol : 0.3, 0.32, sh),
      lvl(k - 0.2, 0.2, sh),
      lvl(k, 0.12, sh),
      c,
      lvl(1, 0.1, hi, lum < 0.25 ? 0.22 : 0.3)
    ];
  }

  // Palet dasar (dibuat sendiri). Hex = tingkat 3 (warna dasar).
  var PAL = {
    skin: {
      porselen: '#f6d2b8', terang: '#efc19d', kuning: '#e7b88a', sawo: '#c98d5f',
      cokelat: '#a8693f', gelap: '#7a4a2c'
    },
    hair: {
      hitam: '#2f2a33', cokelatTua: '#4e3326', cokelat: '#7a4b2e', pirang: '#d9a45a',
      merah: '#9c3f2c', abu: '#8d8a92', biru: '#33456e', ungu: '#5c3f6e'
    },
    eye: { cokelat: '#4a2f22', hitam: '#272233', hijau: '#2f5a44', biru: '#2c4a78' },
    cloth: {
      navy: '#2e3a5c', arang: '#3b3a42', putih: '#eeeae2', krem: '#e6d6b8', merah: '#c0453c',
      bata: '#b4583a', oranye: '#e08a3c', kuning: '#e7c04f', hijau: '#4f9a62', toska: '#2f9a96',
      biru: '#3f78c0', denim: '#4a6a9a', ungu: '#7a54a8', pink: '#e07a98', maroon: '#7d2f3f',
      zaitun: '#7a7f3e', abu: '#8e8c94', cokelat: '#8a5a3a', khaki: '#b89a6a', hitam: '#2b2830'
    },
    // aksen tim
    team: {
      amber: '#d9a441', teal: '#2fa39c', coral: '#e0704a', violet: '#8a63c9', green: '#5aa65a', gold: '#e0b04a'
    },
    env: {
      kayu: '#b7804e', kayuMuda: '#d6a36b', kayuTua: '#8a5a36', dinding: '#e9dcc4', dindingAtas: '#5b4660',
      plint: '#6e4f3e', karpet: '#6f8f8a', karpet2: '#7e9c96', ubin: '#e4d8c2', ubin2: '#d8c9ae',
      logam: '#9aa0ab', layar: '#5fd0c8', layarMati: '#2a3340', daun: '#4f9a4e', pot: '#c86a46',
      sofa: '#4f72a8', kaca: '#a8d8e8', kertas: '#f3ecdc', kursi: '#3d4a63', rak: '#9a6a42'
    }
  };

  SE.color = { hex2rgb: hex2rgb, rgb2hsl: rgb2hsl, hsl2rgb: hsl2rgb, ramp: ramp };
  SE.PAL = PAL;
})(typeof globalThis !== 'undefined' ? globalThis : this);
