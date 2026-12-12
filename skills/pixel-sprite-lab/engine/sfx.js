/* Sprite Lab — sfx.js
 * Procedural retro sound effects (stage 4), no samples and no audio files: one sound is a small object
 *   { wave, freq, slide, attack, hold, release, noise, filter, volume }
 * wave: square | saw | triangle | sine | noise (noise = random level held for one period of freq, so it has a pitch);
 * freq Hz at the start, slide = semitones of pitch change over the whole sound (negative falls); attack / hold / release
 * ms (linear rise, full level, squared fall: the duration is their sum); noise 0..1 = white noise mixed into the wave;
 * filter = one-pole low-pass cutoff in Hz; volume 0..1.
 * Sfx.synth(sound) -> Float32Array at 44.1 kHz in [-1, 1], the same samples on every run and in every JS engine
 * (noise from a fixed-seed generator), so the browser plays and the CLI writes exactly what npm test checks.
 * Sfx.wav(samples) -> 16-bit PCM mono WAV bytes. A skill preset's optional `sfx` is { cast, travel, impact }: cast plays
 * when the wind-up starts, travel when the projectile leaves, impact on every hit (Skills.timeline lists the times).
 * KITS holds a kit per element plus slash and arrow; statuses carry their own sound in engine/status.js.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  var RATE = 44100, WAVES = ['square', 'saw', 'triangle', 'sine', 'noise'], EVENTS = ['cast', 'travel', 'impact'];
  var KEYS = ['wave', 'freq', 'slide', 'attack', 'hold', 'release', 'noise', 'filter', 'volume'];
  var LIMIT = { freq: [20, 8000], slide: [-48, 48], attack: [0, 1000], hold: [0, 2000], release: [0, 2000], filter: [100, 20000], total: [10, 3000] };
  function snd(wave, freq, slide, attack, hold, release, noise, filter, volume) { return { wave: wave, freq: freq, slide: slide, attack: attack, hold: hold, release: release, noise: noise, filter: filter, volume: volume }; }

  // one kit per element (fire, ice, electric, poison, light) plus the two plain weapon moves; travel only where a projectile flies
  var KITS = {
    fire: { cast: snd('saw', 180, 12, 30, 80, 180, 0.3, 2200, 0.45), travel: snd('noise', 700, -5, 40, 220, 220, 0.6, 1600, 0.3), impact: snd('noise', 420, -24, 2, 50, 420, 1, 2600, 0.8) },
    ice: { cast: snd('triangle', 880, 12, 10, 60, 220, 0.1, 7000, 0.4), impact: snd('square', 1568, -2, 0, 20, 300, 0.35, 9000, 0.4) },
    electric: { cast: snd('square', 220, 24, 20, 140, 120, 0.2, 3000, 0.3), impact: snd('noise', 2400, -40, 0, 90, 560, 0.8, 6000, 0.8) },
    poison: { cast: snd('triangle', 260, -7, 20, 80, 200, 0.2, 1800, 0.45), impact: snd('square', 150, -12, 10, 120, 320, 0.45, 900, 0.6) },
    light: { cast: snd('sine', 523, 12, 40, 120, 260, 0, 6000, 0.45), impact: snd('triangle', 784, 12, 10, 160, 480, 0.05, 8000, 0.5) },
    slash: { cast: snd('noise', 3200, -12, 10, 20, 130, 1, 7000, 0.35), impact: snd('square', 170, -24, 0, 30, 150, 0.6, 2400, 0.6) },
    arrow: { cast: snd('triangle', 620, -24, 0, 20, 110, 0.1, 5000, 0.45), travel: snd('noise', 4200, -12, 20, 60, 160, 1, 5000, 0.18), impact: snd('square', 300, -36, 0, 15, 110, 0.4, 3000, 0.55) }
  };
  // the kit a preset uses when it carries no `sfx` of its own (presets made before sounds existed stay valid and still sound)
  function kitFor(S) {
    var k = SE.Vfx.ELEMENTS[S.element] ? S.element : S.weapon === 'bow' ? 'arrow' : S.pose === 'attack' ? 'slash' : 'light';
    var o = {}; EVENTS.forEach(function (e) { if (KITS[k][e] && (e !== 'travel' || S.projectile)) o[e] = KITS[k][e]; });
    return o;
  }
  function forSkill(S) { return S.sfx || kitFor(S); }
  function duration(s) { return s.attack + s.hold + s.release; }

  /* "path: problem" strings for one sound (p = its path, e.g. "sfx.impact") */
  function validateSound(s, p) {
    var E = [];
    function err(q, m) { E.push(p + (q ? '.' + q : '') + ': ' + m); }
    function num(k, r) { var v = s[k]; if (typeof v !== 'number' || !isFinite(v) || v < r[0] || v > r[1]) err(k, JSON.stringify(v) + ' must be a number from ' + r[0] + ' to ' + r[1]); }
    if (!s || typeof s !== 'object' || Array.isArray(s)) { err('', 'must be an object'); return E; }
    Object.keys(s).forEach(function (k) { if (KEYS.indexOf(k) < 0) err(k, 'unknown field'); });
    if (WAVES.indexOf(s.wave) < 0) err('wave', JSON.stringify(s.wave) + ' must be one of: ' + WAVES.join(', '));
    num('freq', LIMIT.freq); num('slide', LIMIT.slide); num('attack', LIMIT.attack); num('hold', LIMIT.hold); num('release', LIMIT.release);
    num('noise', [0, 1]); num('filter', LIMIT.filter); num('volume', [0, 1]);
    var d = duration(s);
    if (isFinite(d) && (d < LIMIT.total[0] || d > LIMIT.total[1])) err('', 'attack + hold + release is ' + d + ' ms, must be ' + LIMIT.total[0] + ' to ' + LIMIT.total[1]);
    return E;
  }
  /* a preset's `sfx` field (S = the whole preset, for the projectile rule) */
  function validate(sfx, S) {
    if (!sfx || typeof sfx !== 'object' || Array.isArray(sfx)) return ['sfx: must be an object'];
    var E = [];
    Object.keys(sfx).forEach(function (k) { if (EVENTS.indexOf(k) < 0) E.push('sfx.' + k + ': unknown event (one of: ' + EVENTS.join(', ') + ')'); });
    if (!Object.keys(sfx).length) E.push('sfx: needs at least one of: ' + EVENTS.join(', '));
    EVENTS.forEach(function (k) { if (sfx[k] !== undefined) E = E.concat(validateSound(sfx[k], 'sfx.' + k)); });
    if (sfx.travel !== undefined && S && !S.projectile) E.push('sfx.travel: plays when a projectile leaves; this skill has none');
    return E;
  }

  // mulberry32: fixed seed, so every noise sample is the same on every run
  function rng(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function synth(s, rate) {
    rate = rate || RATE;
    var n = Math.max(1, Math.round(duration(s) / 1000 * rate)), out = new Float32Array(n), r = rng(0x5eed);
    var a = s.attack / 1000 * rate, h = a + s.hold / 1000 * rate, k = 1 - Math.exp(-2 * Math.PI * s.filter / rate);
    var phase = 0, held = r() * 2 - 1, lp = 0;
    for (var i = 0; i < n; i++) {
      var f = s.freq * Math.pow(2, s.slide * i / n / 12), prev = phase, tone;
      phase = (phase + f / rate) % 1;
      if (s.wave === 'square') tone = phase < 0.5 ? 1 : -1;
      else if (s.wave === 'saw') tone = 2 * phase - 1;
      else if (s.wave === 'triangle') tone = 1 - 4 * Math.abs(phase - 0.5);
      else if (s.wave === 'sine') tone = Math.sin(2 * Math.PI * phase);
      else { if (phase < prev) held = r() * 2 - 1; tone = held; }
      var x = tone * (1 - s.noise) + (r() * 2 - 1) * s.noise;
      lp += k * (x - lp);  // stays inside [-1, 1]: each step moves part of the way towards x
      var env = i < a ? i / a : i < h ? 1 : Math.pow(1 - (i - h) / (n - h), 2);
      out[i] = lp * env * s.volume;
    }
    return out;
  }
  // 16-bit PCM mono WAV (RIFF) -> Uint8Array
  function wav(samples, rate) {
    rate = rate || RATE;
    var n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), o = 0;
    function str(s) { for (var i = 0; i < s.length; i++) v.setUint8(o++, s.charCodeAt(i)); }
    function u32(x) { v.setUint32(o, x, true); o += 4; }
    function u16(x) { v.setUint16(o, x, true); o += 2; }
    str('RIFF'); u32(36 + n * 2); str('WAVE'); str('fmt '); u32(16); u16(1); u16(1); u32(rate); u32(rate * 2); u16(2); u16(16); str('data'); u32(n * 2);
    for (var i = 0; i < n; i++) { v.setInt16(o, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true); o += 2; }
    return new Uint8Array(buf);
  }

  SE.Sfx = { sound: snd, RATE: RATE, WAVES: WAVES, EVENTS: EVENTS, KEYS: KEYS, LIMIT: LIMIT, KITS: KITS, kitFor: kitFor, forSkill: forSkill, duration: duration, validate: validate, validateSound: validateSound, synth: synth, wav: wav };
})(typeof globalThis !== 'undefined' ? globalThis : this);
