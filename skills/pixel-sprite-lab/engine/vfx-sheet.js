/* Sprite Lab — vfx-sheet.js
 * Sheet effects (stage 5): big one-shot spell effects at 15 fps, 1:1, facing right (mirror for left), in our element ramps
 * plus a white tip. Two sources: lib 'pixelfx', rendered offline from pixelfx (MIT, credits in fx-sheets/NOTICE.md), and
 * lib 'spritelab', our own original effects drawn by skills/pixel-sprite-lab/fx-forge.mjs (no third-party code or design;
 * they need no notice). Both write the same sheet layout. They sit next to the engine's own
 * effects (engine/vfx.js), which stay the source for small and on-body effects, status overlays and every live skill.
 * The repo holds only the rendered sheets (fx-sheets/<id>.png + <id>.json) and scripts/render-fx-sheets.mjs, which renders
 * them from an external pixelfx clone. Timing stays with our skill presets: a sheet's impact/tick events (from pixelfx's
 * act.hits, or the frame named here when the effect has no act) are lined up with the preset's hits.
 * SHEETS[id]: { src: pixelfx effect, element, skill: the built-in skill it suits (null = none), at: 'contact' when the pivot is
 *   a contact point, 'group' for an area skill's sheet played once on the middle of its targets' feet (default: a ground point,
 *   put it on the target's feet; an area skill plays it on each target), hit: event type,
 *   hits: pixelfx frames (at 15 fps) that strike when the effect has no act, from: first pixelfx frame kept (skips a long lead-in), ms: cut length (the last two frames fade out), opts: extra pixelfx
 *   options ('ramp' = our ramp, 'dark' = its darkest step), why: the reason it was picked, lib: 'pixelfx' | 'spritelab' }.
 *   Original entries (lib 'spritelab') have no src: hits are the frames fx-forge.mjs draws the strike on, vs names the pixelfx
 *   sheet they are compared with, origin the culture or idea behind them; element may be a sheet-only ramp (RAMPS).
 *   ui: true (1.12) = a UI effect, not a spell: skill null, hit null, no events, never in "all" (named only, e.g. level-up).
 * VfxSheet.load(id) (browser) fetches the sheet the first time it is asked for: nothing loads with the page.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});
  var FPS = 15, DIR = 'skills/pixel-sprite-lab/fx-sheets/';
  /* original effects (lib 'spritelab'): vs = the pixelfx sheet it is shown against, origin = where the idea comes from */
  var OWN = {
    'fireball-blast': { lib: 'spritelab', element: 'fire', skill: 'fireball', hit: 'impact', hits: [1], vs: 'fire-burst', why: 'our fireball landing: a white-hot flash, a boiling dome of fire that cools into a column and cap of smoke, tongues of flame and small fires left on the ground, sharp sparks, a ring of dust and stone chips rolling out, embers and glowing cracks' },
    'keris-batik': { lib: 'spritelab', element: 'batik', skill: 'keris', at: 'contact', hit: 'impact', hits: [1], origin: 'Javanese keris (wavy luk blade with pamor steel) and batik: the trail is printed with parang, the blade motif of Yogyakarta and Surakarta, and breaks into kawung flowers, in sogan brown and mori cream', why: 'a warrior\'s keris thrust-slash whose wavy trail is cloth printed with batik' },
    'wayang-gunungan': { lib: 'spritelab', element: 'shadow', skill: 'wayang', hit: 'impact', hits: [9], origin: 'wayang kulit, the Javanese shadow play: a blencong oil lamp lights the screen, and the gunungan (kayon), the tree-of-life puppet that opens and closes scenes, rises, sways, is twirled and falls apart into shadow', why: 'a wizard\'s shadow spell told the way a dalang would: lamp, gunungan, twirl, strike' },
    // round 5: an area skill plays its sheet on every target (the preset staggers them) unless at is 'group' (once, on the
    // middle of the targets' feet); flash-cut draws its cuts from the points in its preset's moves
    'meteor-rain': { lib: 'spritelab', element: 'meteor', skill: 'meteor', hit: 'impact', hits: [9], why: 'a meteor on each foe: a shadow spreads and heats where it will land, the meteor drops in steeply on a flame tail, then a crown of flame, a ring of fire and dust along the ground, rock chunks that bounce and a smoking crater', origin: 'a meteor shower called down by the wizard: the telegraph is the shadow of what falls, each foe struck in turn, the ground shaken at every impact' },
    'flash-cut': { lib: 'spritelab', element: 'flash', skill: 'flashcut', hit: 'impact', hits: [1, 3, 5, 7], origin: 'the flash-step duel cut: the swordsman blinks from point to point, each cut a line of light left in the air, and the cuts burst together once the blade is home', why: 'four cuts of blue light through one foe from the points the warrior blinks to, a flash at each arrival and a streak along each dash, then a flare that shatters them' },
    'arrow-rain': { lib: 'spritelab', element: 'gale', skill: 'arrowrain', hit: 'impact', hits: [4, 6, 8], origin: 'the archer\'s volley: one arrow loosed straight up that splits high above and comes down as many', why: 'a pale burst high above each foe, then three salvos on the three hits: three parallel arrows each (white barbed head, dark shaft with a light rim, pale fletching) on one crisp streak, one striking with a white spark and staying stuck, two in the ground beside it with a notch and dust' },
    // 1.12 (ELYVANE wave 1): the "Level Up!" flourish over the hero; the game writes the text, the sheet has none (unreadable at 1x)
    'level-up': { lib: 'spritelab', element: 'gold', skill: null, hit: null, hits: [], ui: true, origin: 'the RPG level-up moment: a burst of light from the ground that rises through the hero, with a few small stars twinkling above the head', why: 'a ring of gold light at the feet, a column of rising streaks and motes through the body, then four-point stars that pop and twinkle above the head and drift up; mostly translucent glow so the hero stays visible under it' },
    'black-hole': { lib: 'spritelab', element: 'void', skill: 'blackhole', at: 'group', hit: 'impact', hits: [17], origin: 'a black hole: a dark disc with a bright photon edge and a tilted disc of matter that orbits faster as it falls in', why: 'the wizard\'s finisher in the middle of the foes: it grows, pulls dust, sparks and the foes in, collapses to a point and bursts outward on all of them' },
    // ELYVANE wave 2 (GDD v0.5): two new original effects for the opt-in presets cahaya and kebangkitan (engine/skills.js
    // ELYVANE); named only (never in "all"), so an --fx-sheets all export stays as it was
    'pilar-cahaya': { lib: 'spritelab', element: 'gold', skill: 'cahaya', hit: 'impact', hits: [8], named: true, origin: 'a pillar of light that rises from the ground under the foe: a sacred seal is drawn on the ground first, then the light climbs out of it', why: 'a gold seal ring and a thin thread at the feet, then a column of light that shoots up from the ground with streaks running up it, a ring along the ground, shards thrown out and motes rising after it fades' },
    'sinar-turun': { lib: 'spritelab', element: 'white', skill: 'kebangkitan', hit: 'tick', hits: [10, 11], named: true, origin: 'a ray that comes down from above onto the one it is sent to: a halo opens high over the head, then the light descends', why: 'a white halo high above, a cone of light that grows down to the feet with drops falling through it, a pool of light on the ground and a cross glint, then small stars' }
  };
  // sheet-only element ramps (the engine's elements stay as they are): batik = soga brown + mori cream, shadow = indigo + lamp amber
  // round 5: meteor = molten red + gold, flash = steel blue + white-blue, gale = arrow wood + pale air, void = violet + pink
  // 1.12: gold = warm gold + pale cream (level-up)
  var RAMPS = { gold: { base: '#d9a23a', core: '#fff3c0' }, batik: { base: '#a8642f', core: '#f6e7c8' }, shadow: { base: '#5d4a92', core: '#ffc65e' }, meteor: { base: '#c64a2a', core: '#ffd27a' }, flash: { base: '#3f7fd6', core: '#e2f3ff' }, gale: { base: '#8a6a3a', core: '#e4f1d2' }, void: { base: '#5b2d8e', core: '#ff8fd8' } };
  var SHEETS = {
    'fire-burst': { src: 'explosions/small-explosion', element: 'fire', skill: 'fireball', hit: 'impact', hits: [1], ms: 1400, opts: { stone: 'dark' }, why: 'a fireball blast where it lands: flash, fire puffs and debris that fall back, smoke rising' },
    'fire-ring': { src: 'fire/fire-ring', element: 'fire', skill: null, hit: 'impact', ms: 1000, why: 'a ring of flame around the target, two hits from pixelfx act timing (the one effect here that has act data)' },
    'ice-fall': { src: 'ice/icicle-fall', element: 'ice', skill: 'icespike', hit: 'impact', hits: [15], from: 9, ms: 1000, why: 'an icicle drops onto the target and shatters: the same idea as our ice spike, from above' },
    'thunder-strike': { src: 'lightning/lightning-strike', element: 'electric', skill: 'thunder', hit: 'impact', hits: [12], from: 6, ms: 1200, opts: { sparks: 'ramp' }, why: 'a bolt from the sky with a ground flash and sparks: the spectacle our thunder bolt only hints at' },
    'acid-splash': { src: 'nature/acid-splash', element: 'poison', skill: 'poisonrain', hit: 'tick', hits: [7, 13, 19], ms: 1600, why: 'a drop that bursts into a bubbling pool on the ground: three ticks like poison rain' },
    'heal-pillar': { src: 'holy/holy-pillar', element: 'light', skill: 'heal', hit: 'tick', hits: [10], ms: 1400, why: 'a pillar of light on the caster with a ground ring: reads as healing at any distance' },
    'hit-spark': { src: 'impacts/hit-spark', element: '#d3dae3', skill: 'slash', at: 'contact', hit: 'impact', ms: 600, why: 'a generic weapon hit: sparks and a flash at the contact point, steel-grey like our slash' }
  };
  Object.keys(SHEETS).forEach(function (id) { SHEETS[id].lib = 'pixelfx'; });
  Object.keys(OWN).forEach(function (id) { SHEETS[id] = OWN[id]; });
  // ELYVANE skill variants (GDD v0.5 6c, "varian": the same preset in another colour or with other numbers, no new frames):
  // [base, element, class, GDD name]. base = one of our sheets above (re-drawn by fx-forge.mjs with the same seed and this
  // element's ramp) or an engine effect (engine/vfx.js, drawn in the element's colours, '/S' = its small size). An element that
  // is the base's own is a numbers-only variant (same look, its own name). Named only (never in "all"), like level-up.
  // Panah Api and Panah Es (arrow, fire / ice) are projectiles, not one-shot sheets: vfx.fire and vfx.ice arrow_<dir>.
  RAMPS.blood = { base: '#b8262e', core: '#ffb09a' };   // merah: Berserker
  RAMPS.yellow = { base: '#e3c62e', core: '#fffad2' };  // kuning: Berkah
  RAMPS.white = { base: '#b9c2d2', core: '#ffffff' };   // putih: Penyucian
  RAMPS.purple = { base: '#8a3fc0', core: '#ecc8ff' };  // ungu: Thief
  var VARIANTS = {
    'tebasan-suci': ['slash', 'gold', 'paladin', 'Tebasan Suci'], 'perisai-doa': ['heal', 'gold', 'paladin', 'Perisai Doa'],
    'tebasan-darah': ['slash', 'blood', 'berserker', 'Tebasan Darah'], 'badai-pedang': ['flash-cut', 'blood', 'berserker', 'Badai Pedang'],
    'rantai-petir': ['thunder', 'electric', 'archmage', 'Rantai Petir'], 'badai-es': ['icespike', 'ice', 'archmage', 'Badai Es'],
    'berkah': ['heal', 'yellow', 'priest', 'Berkah'], 'penyucian': ['heal', 'white', 'priest', 'Penyucian'], 'doa-bersama': ['heal', 'light', 'priest', 'Doa Bersama'],
    'hujan-panah-api': ['arrow-rain', 'fire', 'hunter', 'Hujan Panah Api'],
    'tusukan-bayangan': ['keris-batik', 'purple', 'thief', 'Tusukan Bayangan'], 'curi': ['slash/S', '#d3dae3', 'thief', 'Curi'], 'tarian-bayangan': ['wayang-gunungan', 'purple', 'thief', 'Tarian Bayangan']
  };
  // an engine effect as a sheet: its skill, where it plays, its hit, and the sheet frames that strike (each engine frame is held
  // round(ms / 67) sheet frames, at least 1: slash 1,1,1,1; icespike 1,1,2,2,1,2; thunder 1,1,1,1,2; heal 1,1,1,1,2,2)
  var ENGINE = { slash: { skill: 'slash', at: 'contact', hit: 'impact', hits: [0] }, icespike: { skill: 'icespike', hit: 'impact', hits: [2] }, thunder: { skill: 'thunder', hit: 'impact', hits: [1] }, heal: { skill: 'heal', hit: 'tick', hits: [2, 3] } };
  Object.keys(VARIANTS).forEach(function (id) {
    var v = VARIANTS[id], b = v[0].split('/'), B = OWN[b[0]] || ENGINE[b[0]];
    var R = SHEETS[id] = { lib: 'spritelab', element: v[1], skill: B.skill, hit: B.hit, hits: B.hits, named: true, of: b[0], variant: { name: v[3], class: v[2] } };
    if (B.at) R.at = B.at;
    if (ENGINE[b[0]]) R.size = b[1] || 'L';
    R.origin = 'ELYVANE GDD v0.5 6c, ' + v[2] + ': ' + v[3] + ', ' + v[0] + ' in ' + v[1];
  });
  // the battle swaps these in when "Sheet effects" is on (opt-in): fireball gets our own blast, keris and wayang are opt-in skills
  var DEMO = { fireball: 'fireball-blast', thunder: 'thunder-strike', keris: 'keris-batik', wayang: 'wayang-gunungan', meteor: 'meteor-rain', flashcut: 'flash-cut', arrowrain: 'arrow-rain', blackhole: 'black-hole', cahaya: 'pilar-cahaya', kebangkitan: 'sinar-turun' };

  // the effect ramp: our element ramp (5 steps), its core colour, then white
  function ramp(el) {
    var E = RAMPS[el] || SE.Vfx.element(el), h = function (c) { return '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); };
    return SE.color.ramp(E.base).map(h).concat([E.core.toLowerCase(), '#ffffff']);
  }
  // events of a sheet JSON: [{ frame, type, x, y }]
  function events(json) {
    var out = [];
    json.frames.forEach(function (f, i) { (f.events || []).forEach(function (e) { out.push({ frame: i, type: e.type, x: e.x, y: e.y }); }); });
    return out;
  }

  var loaded = {};
  // browser: -> Promise<{ id, json, img }>, fetched once; base defaults to the page's path to the skill folder
  function load(id, base) {
    if (!SHEETS[id]) return Promise.reject(new Error('unknown sheet effect: ' + id));
    if (!loaded[id]) {
      var dir = base || DIR;
      loaded[id] = fetch(dir + id + '.json').then(function (r) { if (!r.ok) throw new Error(id + '.json: HTTP ' + r.status); return r.json(); }).then(function (json) {
        return new Promise(function (ok, no) {
          var img = new Image();
          img.onload = function () { ok({ id: id, json: json, img: img }); };
          img.onerror = function () { no(new Error(json.meta.image + ' did not load')); };
          img.src = dir + json.meta.image;
        });
      });
      loaded[id].catch(function () { delete loaded[id]; });
    }
    return loaded[id];
  }

  // a sheet JSON's layout block: { fps, loop, frames, frameSize, pivot, columns } (meta.sheet; pixelfx renders keep meta.pixelfx)
  function info(json) { return json.meta.sheet || json.meta.pixelfx; }
  var list = Object.keys(SHEETS);
  SE.VfxSheet = {
    FPS: FPS, DIR: DIR, SHEETS: SHEETS, RAMPS: RAMPS, list: list, DEMO: DEMO, ramp: ramp, events: events, load: load, info: info,
    pixelfx: list.filter(function (id) { return SHEETS[id].lib === 'pixelfx'; }), own: list.filter(function (id) { return SHEETS[id].lib === 'spritelab'; }),
    variants: list.filter(function (id) { return SHEETS[id].variant; }),
    spells: list.filter(function (id) { return !SHEETS[id].ui && !SHEETS[id].named; })  // what --fx-sheets all exports
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
