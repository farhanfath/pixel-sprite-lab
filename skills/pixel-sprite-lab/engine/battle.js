/* Sprite Lab — battle.js
 * Turn-based battle rules for the RPG Kit arena (stage 4), without any drawing, so they run (and are tested) in Node.
 * Deterministic: every random roll comes from a seeded generator, so the same seed and the same choices replay the same
 * fight. Speed decides the order inside a round; statuses come from SE.Status (tick, skip, atk) and skills from skill
 * presets (SE.Skills). The page animates what these functions return; it never changes the numbers itself.
 *   b = Battle.create({ party: [unit], enemies: [unit], skills: { id: preset }, seed })   unit: { name, hp, spd, attack, skills }
 *   Battle.begin(b) -> { unit, ticks, skip }   start of the current unit's turn (status damage, frozen/stunned)
 *   Battle.act(b, key, skillId | 'defend', targetKey) -> result (an area skill: result.all, one per target)   Battle.ai(b, key) -> { skill, target }
 *   Battle.next(b) -> next unit's key (new round when everyone moved)   Battle.winner(b) -> 'party' | 'enemy' | null
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  // mulberry32: small, fast, good enough for dice
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function alive(u) { return u.hp > 0; }
  function unit(b, key) { return b.units.filter(function (u) { return u.key === key; })[0]; }

  function create(o) {
    var units = [];
    [['party', o.party, 'p'], ['enemy', o.enemies, 'e']].forEach(function (s) {
      s[1].forEach(function (u, i) { units.push(Object.assign({}, u, { key: s[2] + i, side: s[0], maxHp: u.hp, status: {}, defend: false, skills: (u.skills || []).slice() })); });
    });
    var b = { units: units, skills: o.skills, seed: o.seed >>> 0, rand: rng(o.seed), round: 0, order: [], turn: 0, log: [] };
    newRound(b);
    return b;
  }
  function newRound(b) {
    b.round++; b.turn = 0;
    b.order = b.units.filter(alive).sort(function (x, y) { return y.spd - x.spd || b.units.indexOf(x) - b.units.indexOf(y); }).map(function (u) { return u.key; });
  }
  function current(b) { return unit(b, b.order[b.turn]); }
  function winner(b) {
    var p = b.units.some(function (u) { return u.side === 'party' && alive(u); }), e = b.units.some(function (u) { return u.side === 'enemy' && alive(u); });
    return p && e ? null : p ? 'party' : 'enemy';
  }
  function next(b) {
    if (winner(b)) return null;
    do { if (++b.turn >= b.order.length) newRound(b); } while (!alive(current(b)));
    return current(b).key;
  }

  // start of the current unit's turn: defending ends, damage-over-time statuses tick, a skip status loses the turn,
  // and every status counts down one turn
  function begin(b) {
    var u = current(b), r = { unit: u.key, ticks: [], skip: null };
    u.defend = false;
    Object.keys(u.status).forEach(function (id) {
      var S = SE.Status.STATUS[id];
      if (S.tick && alive(u)) { var d = Math.max(1, Math.round(u.maxHp * S.tick)); u.hp = Math.max(0, u.hp - d); r.ticks.push({ status: id, amount: d }); }
      if (S.skip && !r.skip) r.skip = id;
      if (--u.status[id] <= 0) delete u.status[id];
    });
    if (!alive(u)) { u.status = {}; r.ko = true; }
    b.log.push(u.key + ' begins' + r.ticks.map(function (t) { return ' ' + t.status + '-' + t.amount; }).join('') + (r.skip ? ' skips (' + r.skip + ')' : ''));
    return r;
  }

  function targets(b, actor, S) {
    if (S.target === 'self') return [actor];
    var side = S.target === 'ally' ? actor.side : actor.side === 'party' ? 'enemy' : 'party';
    return b.units.filter(function (u) { return u.side === side && alive(u); });
  }
  // damage split over the skill's hits (poison rain ticks three times): the parts add up to the total
  function split(n, k) { var a = [], q = Math.floor(n / k); for (var i = 0; i < k; i++) a.push(i < k - 1 ? q : n - q * (k - 1)); return a; }

  // an area skill (preset `area`) hits every living unit of the side, each with its own damage, crit and status roll, in
  // unit order; the result is the first target's, with every target's in `all` (the page shows each)
  function act(b, key, skillId, targetKey) {
    var u = unit(b, key);
    if (skillId === 'defend') { u.defend = true; b.log.push(key + ' defends'); return { actor: key, defend: true }; }
    var S = b.skills[skillId]; if (!S) throw new Error('unknown skill: ' + skillId);
    var ok = targets(b, u, S), t = S.target === 'self' ? u : unit(b, targetKey);
    if (S.area ? !ok.length || (targetKey != null && ok.indexOf(t) < 0) : !t || ok.indexOf(t) < 0) throw new Error(skillId + ': bad target ' + targetKey);
    var atk = 1;
    Object.keys(u.status).forEach(function (id) { atk *= SE.Status.STATUS[id].atk || 1; });
    u.last = skillId;
    var all = (S.area ? ok : [t]).map(function (t) {
      var heal = S.damage.kind === 'heal', crit = b.rand() < S.damage.crit, roll = 0.9 + b.rand() * 0.2;
      var amount = Math.max(heal || S.damage.power ? 1 : 0, Math.round(S.damage.power * (heal ? 1 : atk) * roll * (crit ? 1.5 : 1) * (!heal && t.defend ? 0.5 : 1)));
      t.hp = heal ? Math.min(t.maxHp, t.hp + amount) : Math.max(0, t.hp - amount);
      var res = { actor: key, skill: skillId, target: t.key, amount: amount, parts: split(amount, SE.Skills.hitCount(S)), crit: crit, heal: heal, status: null, ko: !alive(t) };
      if (S.status && alive(t) && b.rand() < S.status.chance) { t.status[S.status.id] = S.status.turns; res.status = S.status.id; }
      if (!alive(t)) t.status = {};
      b.log.push(key + ' ' + skillId + ' ' + t.key + (heal ? ' +' : ' -') + amount + (crit ? '!' : '') + (res.status ? ' ' + res.status : '') + (res.ko ? ' KO' : ''));
      return res;
    });
    return S.area ? Object.assign({}, all[0], { all: all }) : all[0];
  }

  // simple AI: heal when below 40% (and able to, never twice in a row, so two healers cannot stall), otherwise a random damaging move at the weakest foe 60% of the time
  function ai(b, key) {
    var u = unit(b, key), all = [u.attack].concat(u.skills).filter(function (id) { return b.skills[id]; });
    var heals = all.filter(function (id) { return b.skills[id].damage.kind === 'heal'; });
    if (heals.length && u.hp < u.maxHp * 0.4 && u.last !== heals[0]) {
      var H = b.skills[heals[0]], hs = targets(b, u, H).sort(function (x, y) { return x.hp / x.maxHp - y.hp / y.maxHp; });
      return { skill: heals[0], target: hs[0].key };
    }
    var dmg = all.filter(function (id) { return b.skills[id].damage.kind === 'damage'; });
    if (!dmg.length) return { skill: 'defend', target: null };
    var id = dmg[Math.floor(b.rand() * dmg.length)], ts = targets(b, u, b.skills[id]);
    var t = b.rand() < 0.6 ? ts.slice().sort(function (x, y) { return x.hp - y.hp; })[0] : ts[Math.floor(b.rand() * ts.length)];
    return { skill: id, target: t.key };
  }

  SE.Battle = { rng: rng, create: create, current: current, unit: unit, begin: begin, act: act, ai: ai, next: next, winner: winner, targets: targets, alive: alive };
})(typeof globalThis !== 'undefined' ? globalThis : this);
