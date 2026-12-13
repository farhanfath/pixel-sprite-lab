/* Sprite Lab — skills.js
 * Skill presets (stage 4): one JSON object ties a caster pose, a projectile and/or an effect, the impact feel (hit-stop,
 * screen shake, damage numbers) and a status effect into one move, in three phases with editable per-frame timing:
 *   windup   = caster pose frames before the trigger frame (cast: "release", attack: "hit" or, with a bow, "release")
 *   impact   = from the trigger frame: caster frames, projectile flight, the effect and its damage frames
 *   recovery = the remaining caster frames, then `rest` ms of idle before the next actor moves
 * Format "pixel-sprite-skill" version 1 (see README "Skill presets"). Validate with Skills.validate(obj) -> [errors];
 * Skills.timeline(preset, {travel, dir}) turns a preset into absolute times (ms) for players and engines (Godot mapping:
 * docs/godot-mapping.md). BUILTIN holds the built-in presets; examples/skills.json is the same list as a file (npm test
 * checks they match, and that each agrees with SE.Rpg.skills and the effect/pose registries). The optional `sfx`
 * { cast, travel, impact } holds procedural sounds (engine/sfx.js); a preset without it uses its element's kit.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  var FORMAT = 'pixel-sprite-skill', VERSION = 1;
  var CAST = { windup: { frames: [180, 140] }, impact: { frames: [120] }, recovery: { frames: [260], rest: 240 } };
  var ATTACK = { windup: { frames: [130, 70] }, impact: { frames: [110] }, recovery: { frames: [220], rest: 240 } };
  function P(o, ph, kit) { return Object.assign({ format: FORMAT, version: VERSION }, o, { phases: JSON.parse(JSON.stringify(ph)), sfx: JSON.parse(JSON.stringify(SE.Sfx.KITS[kit])) }); }
  // key order matters only for readability; examples/skills.json holds the same objects
  var BUILTIN = [
    P({ id: 'fireball', name: 'Fireball', element: 'fire', target: 'enemy', pose: 'cast', trigger: 'release', projectile: { effect: 'fireball', speed: 150 }, effect: { id: 'explosion', at: 'contact', delay: 0, frames: [60, 80, 90, 110, 130, 150] }, hitStop: 70, shake: { amp: 2, ms: 220 }, damage: { kind: 'damage', power: 26, crit: 0.1 }, status: { id: 'burn', chance: 0.5, turns: 3 }, react: 'hit' }, CAST, 'fire'),
    P({ id: 'icespike', name: 'Ice spike', element: 'ice', target: 'enemy', pose: 'cast', trigger: 'release', effect: { id: 'icespike', at: 'target', delay: 160, frames: [70, 70, 110, 160, 90, 110] }, hitStop: 90, shake: { amp: 1, ms: 160 }, damage: { kind: 'damage', power: 22, crit: 0.1 }, status: { id: 'freeze', chance: 0.35, turns: 1 }, react: 'freeze' }, CAST, 'ice'),
    P({ id: 'thunder', name: 'Thunder bolt', element: 'electric', target: 'enemy', pose: 'cast', trigger: 'release', effect: { id: 'thunder', at: 'target', delay: 160, frames: [70, 60, 70, 90, 120] }, hitStop: 110, shake: { amp: 3, ms: 260 }, damage: { kind: 'damage', power: 28, crit: 0.15 }, status: { id: 'stun', chance: 0.3, turns: 1 }, react: 'shock' }, CAST, 'electric'),
    P({ id: 'poisonrain', name: 'Poison rain', element: 'poison', target: 'enemy', pose: 'cast', trigger: 'release', effect: { id: 'poisonrain', at: 'target', delay: 160, frames: [90, 90, 100, 100, 120, 150] }, hitStop: 0, shake: { amp: 1, ms: 120 }, damage: { kind: 'damage', power: 18, crit: 0.05 }, status: { id: 'poison', chance: 0.9, turns: 3 }, react: 'poison' }, CAST, 'poison'),
    P({ id: 'heal', name: 'Heal', element: 'light', target: 'self', pose: 'cast', trigger: 'release', effect: { id: 'heal', at: 'self', delay: 0, frames: [80, 80, 90, 100, 110, 130] }, hitStop: 0, shake: { amp: 0, ms: 0 }, damage: { kind: 'heal', power: 30, crit: 0 }, status: { id: 'buff', chance: 0.5, turns: 2 }, react: 'heal' }, CAST, 'light'),
    P({ id: 'slash', name: 'Slash', element: '#d3dae3', target: 'enemy', pose: 'attack', trigger: 'hit', effect: { id: 'slash', at: 'contact', delay: 0, frames: [50, 60, 70, 90] }, hitStop: 60, shake: { amp: 1, ms: 120 }, damage: { kind: 'damage', power: 20, crit: 0.2 }, react: 'hit' }, ATTACK, 'slash'),
    P({ id: 'arrow', name: 'Arrow', element: '#d3dae3', target: 'enemy', pose: 'attack', trigger: 'release', weapon: 'bow', projectile: { effect: 'arrow', speed: 200 }, hitStop: 40, shake: { amp: 1, ms: 100 }, damage: { kind: 'damage', power: 16, crit: 0.25 }, react: 'hit' }, ATTACK, 'arrow')
  ];
  /* opt-in presets for the original sheet effects (engine/vfx-sheet.js): not built-in (examples/skills.json, the Skill Editor's
     list and the battle's default skills stay as they were). The RPG Kit battle hands them out only with "Sheet effects" on;
     their engine effect is the fallback when a game draws no sheet. keris: a warrior's keris with a batik trail (its warangan,
     the arsenic treatment of the blade, may poison); wayang: a wizard's shadow-puppet spell that may leave the target stunned. */
  var OPTIN = [
    P({ id: 'keris', name: 'Keris', element: '#a8642f', target: 'enemy', pose: 'attack', trigger: 'hit', effect: { id: 'slash', at: 'contact', delay: 0, frames: [50, 60, 70, 90] }, hitStop: 80, shake: { amp: 2, ms: 160 }, damage: { kind: 'damage', power: 24, crit: 0.2 }, status: { id: 'poison', chance: 0.3, turns: 2 }, react: 'hit' }, ATTACK, 'slash'),
    P({ id: 'wayang', name: 'Wayang shadow', element: '#5d4a92', target: 'enemy', pose: 'cast', trigger: 'release', effect: { id: 'thunder', at: 'target', delay: 560, frames: [70, 60, 70, 90, 120] }, hitStop: 100, shake: { amp: 2, ms: 240 }, damage: { kind: 'damage', power: 27, crit: 0.1 }, status: { id: 'stun', chance: 0.3, turns: 1 }, react: 'shock' }, CAST, 'poison')
  ];

  // allowed values; ranges are inclusive [min, max]
  var LIMIT = { frame: [16, 2000], delay: [0, 2000], rest: [0, 3000], hitStop: [0, 500], amp: [0, 8], shakeMs: [0, 1500], speed: [40, 800], power: [0, 999], turns: [1, 9] };
  var TARGETS = ['enemy', 'ally', 'self'], ATS = ['contact', 'target', 'self'], KINDS = ['damage', 'heal'], REACTS = ['hit', 'freeze', 'shock', 'poison', 'heal'];
  var KEYS = {
    top: ['format', 'version', 'id', 'name', 'element', 'target', 'pose', 'trigger', 'weapon', 'phases', 'projectile', 'effect', 'hitStop', 'shake', 'damage', 'status', 'react', 'sfx'],
    phases: ['windup', 'impact', 'recovery'], phase: ['frames'], recovery: ['frames', 'rest'], projectile: ['effect', 'speed'],
    effect: ['id', 'at', 'delay', 'frames'], shake: ['amp', 'ms'], damage: ['kind', 'power', 'crit'], status: ['id', 'chance', 'turns']
  };
  // pose -> index of its trigger frame and the events it can raise there
  function triggerOf(pose) {
    var PD = SE.Poses.POSES[pose];
    if (!PD) return null;
    if (PD.release != null) return { index: PD.release, events: ['release'] };
    if (PD.hit != null) return { index: PD.hit, events: ['hit', 'release'] };
    return null;
  }

  /* Strict check: every field known, every reference real, every number in range. -> array of "path: problem" strings. */
  function validate(S) {
    var E = [];
    function err(p, m) { E.push(p + ': ' + m); }
    function obj(v, p) { if (!v || typeof v !== 'object' || Array.isArray(v)) { err(p, 'must be an object'); return false; } return true; }
    function keys(v, list, p) { Object.keys(v).forEach(function (k) { if (list.indexOf(k) < 0) err(p ? p + '.' + k : k, 'unknown field'); }); }
    function int(v, r, p) { if (typeof v !== 'number' || !Number.isInteger(v) || v < r[0] || v > r[1]) err(p, JSON.stringify(v) + ' must be a whole number from ' + r[0] + ' to ' + r[1]); }
    function unit(v, p) { if (typeof v !== 'number' || !(v >= 0 && v <= 1)) err(p, JSON.stringify(v) + ' must be a number from 0 to 1'); }
    function one(v, list, p) { if (list.indexOf(v) < 0) err(p, JSON.stringify(v) + ' must be one of: ' + list.join(', ')); return list.indexOf(v) >= 0; }
    function frames(v, n, p) {
      if (!Array.isArray(v) || !v.length) { err(p, 'must be a non-empty array of ms'); return; }
      if (n != null && v.length !== n) err(p, 'needs ' + n + ' frame' + (n === 1 ? '' : 's') + ', has ' + v.length);
      v.forEach(function (ms, i) { int(ms, LIMIT.frame, p + '[' + i + ']'); });
    }
    if (!obj(S, 'skill')) return E;
    keys(S, KEYS.top, '');
    if (S.format !== FORMAT) err('format', 'must be "' + FORMAT + '"');
    if (S.version !== VERSION) err('version', 'must be ' + VERSION);
    if (typeof S.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(S.id)) err('id', 'lowercase letters, digits and "-", up to 32');
    if (typeof S.name !== 'string' || !S.name.trim() || S.name.length > 32) err('name', 'a name of 1 to 32 characters');
    try { SE.Vfx.element(S.element); } catch (e) { err('element', e.message); }
    one(S.target, TARGETS, 'target');
    var T = triggerOf(S.pose);
    if (!T || S.pose === 'ko') err('pose', JSON.stringify(S.pose) + ' must be a pose with a trigger frame: cast, attack');
    else if (T.events.indexOf(S.trigger) < 0) err('trigger', JSON.stringify(S.trigger) + ' is not raised by ' + S.pose + ' (one of: ' + T.events.join(', ') + ')');
    if (S.weapon !== undefined && !SE.Rpg.weapons[S.weapon]) err('weapon', JSON.stringify(S.weapon) + ' must be one of: ' + SE.Rpg.weaponList.join(', '));
    if (S.pose === 'attack' && S.trigger === 'release' && S.weapon !== 'bow') err('weapon', 'an attack that releases needs "weapon": "bow"');
    if (obj(S.phases, 'phases')) {
      keys(S.phases, KEYS.phases, 'phases');
      var n = 0;
      KEYS.phases.forEach(function (ph) {
        var v = S.phases[ph], p = 'phases.' + ph;
        if (!obj(v, p)) return;
        keys(v, ph === 'recovery' ? KEYS.recovery : KEYS.phase, p);
        frames(v.frames, ph === 'windup' && T ? T.index : null, p + '.frames');
        if (Array.isArray(v.frames)) n += v.frames.length;
        if (ph === 'recovery' && v.rest !== undefined) int(v.rest, LIMIT.rest, p + '.rest');
      });
      if (T && n !== SE.Poses.POSES[S.pose].frames.length) err('phases', 'windup + impact + recovery must hold the ' + SE.Poses.POSES[S.pose].frames.length + ' frames of ' + S.pose + ', has ' + n);
    }
    var EF = SE.Vfx.EFFECTS;
    if (S.projectile !== undefined && obj(S.projectile, 'projectile')) {
      keys(S.projectile, KEYS.projectile, 'projectile');
      if (!EF[S.projectile.effect] || !EF[S.projectile.effect].projectile) err('projectile.effect', JSON.stringify(S.projectile.effect) + ' must be a projectile effect: ' + SE.Vfx.list.filter(function (f) { return EF[f].projectile; }).join(', '));
      int(S.projectile.speed, LIMIT.speed, 'projectile.speed');
      if (S.trigger !== 'release') err('projectile', 'needs trigger "release"');
      if (S.target === 'self') err('projectile', 'a projectile cannot target self');
    }
    if (S.effect !== undefined && obj(S.effect, 'effect')) {
      keys(S.effect, KEYS.effect, 'effect');
      var F = EF[S.effect.id];
      if (!F || F.projectile) err('effect.id', JSON.stringify(S.effect.id) + ' must be one of: ' + SE.Vfx.list.filter(function (f) { return !EF[f].projectile; }).join(', '));
      if (one(S.effect.at, ATS, 'effect.at') && F) {
        if (F.ground && S.effect.at === 'contact') err('effect.at', S.effect.id + ' stands on the ground: use target or self');
        if (!F.ground && S.effect.at === 'self') err('effect.at', S.effect.id + ' is not a ground effect: use contact or target');
        if (S.effect.at === 'contact' && !S.projectile && S.trigger !== 'hit') err('effect.at', '"contact" needs a projectile or trigger "hit"');
        if (S.effect.at === 'self' && S.projectile) err('effect.at', 'a projectile hits the target, not self');
      }
      if (S.effect.delay !== undefined) int(S.effect.delay, LIMIT.delay, 'effect.delay');
      frames(S.effect.frames, F ? F.frames.length : null, 'effect.frames');
    }
    if (S.projectile === undefined && S.effect === undefined) err('skill', 'needs a projectile, an effect or both');
    int(S.hitStop, LIMIT.hitStop, 'hitStop');
    if (obj(S.shake, 'shake')) { keys(S.shake, KEYS.shake, 'shake'); int(S.shake.amp, LIMIT.amp, 'shake.amp'); int(S.shake.ms, LIMIT.shakeMs, 'shake.ms'); }
    if (obj(S.damage, 'damage')) {
      keys(S.damage, KEYS.damage, 'damage');
      if (one(S.damage.kind, KINDS, 'damage.kind')) {
        if (S.damage.kind === 'heal' && S.target === 'enemy') err('target', 'a heal targets self or ally');
        if (S.damage.kind === 'damage' && S.target !== 'enemy') err('target', 'damage targets an enemy');
        if ((S.damage.kind === 'heal') !== (S.react === 'heal')) err('react', 'a heal reacts with "heal", damage never does');
      }
      int(S.damage.power, LIMIT.power, 'damage.power');
      unit(S.damage.crit, 'damage.crit');
    }
    if (S.status !== undefined && obj(S.status, 'status')) {
      keys(S.status, KEYS.status, 'status');
      one(S.status.id, SE.Status.list, 'status.id');
      unit(S.status.chance, 'status.chance');
      int(S.status.turns, LIMIT.turns, 'status.turns');
    }
    one(S.react, REACTS, 'react');
    if (S.sfx !== undefined) E = E.concat(SE.Sfx.validate(S.sfx, S));
    return E;
  }
  // JSON text -> { skill, errors }
  function parse(text) {
    var S;
    try { S = JSON.parse(text); } catch (e) { return { skill: null, errors: ['JSON: ' + e.message] }; }
    return { skill: S, errors: validate(S) };
  }

  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
  // which frames of an effect raise impact/tick events (cached; the effect registry decides, not the preset)
  var evCache = {};
  function eventFrames(fx) {
    if (!evCache[fx]) evCache[fx] = SE.Vfx.EFFECTS[fx].frames.map(function (_, f) { return SE.Vfx.render(fx, { frame: f }).events.length > 0; });
    return evCache[fx];
  }
  function hitCount(S) { if (!S.effect) return 1; var n = eventFrames(S.effect.id).filter(Boolean).length; return n || 1; }

  /* Absolute times (ms from the start of the windup) for a valid preset. o.travel: projectile flight in px (default 96),
     o.dir: facing (animation names). Times are without hit-stop; hitStop.at/ms says where playback pauses (see clock). */
  function timeline(S, o) {
    o = o || {};
    var dir = o.dir || 'right', EF = SE.Vfx.EFFECTS, ph = S.phases;
    var trig = sum(ph.windup.frames), poseImpactEnd = trig + sum(ph.impact.frames);
    var travel = S.projectile ? Math.round(Math.max(0, o.travel == null ? 96 : o.travel) / S.projectile.speed * 1000) : 0;
    var arrive = trig + travel, fx = null, hits = [];
    if (S.effect) {
      var start = arrive + (S.effect.delay || 0), t = start, ev = eventFrames(S.effect.id);
      var times = S.effect.frames.map(function (d) { var a = t; t += d; return a; });
      ev.forEach(function (e, i) { if (e) hits.push(times[i]); });
      if (!hits.length) hits.push(start);
      fx = { id: S.effect.id, at: S.effect.at, start: start, end: t, times: times, frames: S.effect.frames.slice(), anim: S.effect.id + (EF[S.effect.id].dirs ? '_' + dir : '') };
    } else hits.push(arrive);
    var impactEnd = Math.max(poseImpactEnd, arrive, fx ? fx.end : 0), pose = [], tt = 0;
    ph.windup.frames.concat(ph.impact.frames).forEach(function (ms, i) { pose.push({ frame: i, at: tt, ms: ms }); tt += ms; });
    tt = impactEnd;
    ph.recovery.frames.forEach(function (ms, i) { pose.push({ frame: ph.windup.frames.length + ph.impact.frames.length + i, at: tt, ms: ms }); tt += ms; });
    var end = tt + (ph.recovery.rest || 0), kit = SE.Sfx.forSkill(S), sounds = [];
    // sounds (the preset's sfx, else its element's kit): cast as the wind-up starts, travel as the projectile leaves, impact on each hit
    if (kit.cast) sounds.push({ event: 'cast', at: 0 });
    if (kit.travel && S.projectile) sounds.push({ event: 'travel', at: trig });
    if (kit.impact) hits.forEach(function (h) { sounds.push({ event: 'impact', at: h }); });
    return {
      dir: dir, casterAnim: S.pose + '_' + dir, trigger: trig, pose: pose, poseIdle: tt,
      phases: { windup: [0, trig], impact: [trig, impactEnd], recovery: [impactEnd, end] },
      projectile: S.projectile ? { from: trig, to: arrive, anim: S.projectile.effect + '_' + dir } : null,
      effect: fx, hits: hits, hitStop: { at: hits[0], ms: S.hitStop }, shake: { at: hits[0], amp: S.shake.amp, ms: S.shake.ms },
      sounds: sounds, end: end, total: end + S.hitStop
    };
  }
  // wall-clock ms since the skill started -> timeline ms (playback stands still for hitStop.ms at the first hit)
  function clock(tl, t) { var h = tl.hitStop.at, s = tl.hitStop.ms; return t < h ? t : t < h + s ? h : t - s; }
  // caster frame at timeline ms u: -1 = idle (before the start or after the recovery frames); between the last impact
  // frame and the end of the impact phase the caster holds that frame
  function poseFrame(tl, u) {
    if (u < 0 || u >= tl.poseIdle) return -1;
    var last = -1;
    for (var i = 0; i < tl.pose.length; i++) { var p = tl.pose[i]; if (u >= p.at && u < p.at + p.ms) return p.frame; if (p.at <= u) last = p.frame; }
    return last;
  }

  SE.Skills = {
    FORMAT: FORMAT, VERSION: VERSION, BUILTIN: BUILTIN, OPTIN: OPTIN, LIMIT: LIMIT, TARGETS: TARGETS, ATS: ATS, KINDS: KINDS, REACTS: REACTS,
    byId: function (id) { return BUILTIN.concat(OPTIN).filter(function (s) { return s.id === id; })[0] || null; },
    validate: validate, parse: parse, timeline: timeline, clock: clock, poseFrame: poseFrame, hitCount: hitCount, eventFrames: eventFrames
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
