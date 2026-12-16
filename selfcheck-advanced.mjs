// Pixel Sprite Lab: selfcheck-advanced.mjs, called by selfcheck.mjs (npm test).
// Advanced classes (engine/rpg-advanced.js, manifest 1.13): Paladin, Berserker (warrior), Archmage, Priest (wizard), Hunter, Thief
// (archer). Checks: the registry (base class, same weapon, gear from the base, exactly one head piece: a new head accessory, or
// the Archmage's wizard hat from the base gear; base class list and accessory list untouched so the pages do not change); applyClass
// adds that one accessory (if any) and keeps the preset; every pose x
// direction x frame x size on the class test characters and examples/advanced.json stays inside the frame, on the palette and on
// the anchor (idle on every preset); the head piece is drawn in every direction and size and only on the head; the face is the base
// class's face (Thief: down to the nose, the veil covers the rest); the Archmage's hat is the stage 13 concept (pointed, wide
// brim, tall peak) with the Mage's silhouette (XOR 0, measured) and another colour; nothing on the frame's top row; Thief carries bright accents while staying dark, and its key colours (gold-tan straps, the veil's gold edge, the cream
// bag) are there; every class wears exactly one head piece, its own, even when the preset lists others in acc (they are replaced);
// the 1.13 export (baseClass, 6 x 464 frames, a weapon of the character's own), 1.13 only when asked, "gear" with an advanced class
// refused, prototype names ("constructor", "__proto__") refused as unknown, and the 1.13 sample is exact. Each render rule is shown
// to fail on a mutated render, each manifest rule on a mutated manifest.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export function checkAdvanced(T) {
  const { SE, HERE, need, offPalette, vErrors, buildAll, loadChars, withClass, parseVfx, SIZES } = T;
  const ADV = { paladin: 'warrior', berserker: 'warrior', archmage: 'wizard', priest: 'wizard', hunter: 'archer', thief: 'archer' };
  const DIRS = SE.Poses.DIRS, idle = (p, size, dir) => SE.renderCharacter(p, { size, pose: 'idle', dir, frame: 0 });
  const ex = (f) => loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples', f));
  const farhan = ex('farhan.json').find((e) => e.id === 'farhan'), advEx = ex('advanced.json'), rpgEx = ex('rpg.json');
  let frames = 0, mutations = 0;

  /* ---------- rules: each returns '' (ok) or what is wrong, so the mutations below can show it failing ---------- */
  // the class's one head piece: its new accessory, or (Archmage, the stage 13 concept) the base's own wizard hat in its gear
  const headOf = (C) => C.acc || C.gear.find((g) => SE.Rpg.headwear.includes(g));
  const without = (Q, h) => ({ ...Q, acc: Q.acc.filter((a) => a !== h), gear: Q.gear.filter((g) => g !== h) });
  // shape of a class definition: grows from its base class with the same weapon, gear taken from the base, exactly one head piece:
  // a new head accessory, or no accessory and the base's own head gear
  function ruleShape(id, C, accList = SE.Acc.list) {
    const B = SE.Rpg.classes[C.base];
    if (C.base !== ADV[id] || !B || B.base) return `base ${C.base}, expected ${ADV[id]}`;
    if (C.weapon !== B.weapon) return `weapon ${C.weapon}, the base has ${B.weapon}`;
    if (!C.gear.length || !C.gear.every((g) => B.gear.includes(g))) return `gear ${C.gear} is not taken from ${B.gear}`;
    const heads = C.gear.concat(C.acc ? [C.acc] : []).filter((h) => SE.Rpg.headwear.includes(h));
    if (heads.length !== 1) return `head pieces ${JSON.stringify(heads)} in gear and acc, expected exactly one`;
    if (C.acc !== undefined && (typeof C.acc !== 'string' || !SE.Acc.items[C.acc] || SE.Acc.items[C.acc].layer !== 'head')) return `accessory ${C.acc} is not one head accessory`;
    if (C.acc && accList.includes(C.acc)) return `accessory ${C.acc} is in SE.Acc.list (the Lab's picker would change)`;
    const miss = SE.Rpg.headwear.filter((h) => SE.Acc.items[h] && h !== C.acc && !C.replace.includes(h));
    if (miss.length) return `replace misses the head pieces ${miss.join(', ')} (a preset could stack them)`;
    return '';
  }
  // applyClass: the preset's accessories minus the ones the class replaces, plus exactly the class accessory (if any); weapon and gear as the class says
  function ruleApply(P, id) {
    const C = SE.Rpg.classes[id], Q = SE.Rpg.applyClass(P, id), want = (P.acc || []).filter((a) => !C.replace.includes(a) && a !== C.acc).concat(C.acc ? [C.acc] : []);
    if (JSON.stringify(Q.acc) !== JSON.stringify(want)) return `accessories ${JSON.stringify(Q.acc)}, expected ${JSON.stringify(want)}`;
    if (Q.weapon !== (P.weapon || C.weapon) || JSON.stringify(Q.gear) !== JSON.stringify(C.gear) || Q.class !== id) return 'class, weapon or gear';
    return '';
  }
  // exactly one head piece (SE.Rpg.headwear: wizard hat, cap, beanie, headset and the five new ones), the class's own, whatever the
  // preset lists in acc
  function ruleHeadwear(P, id) {
    const C = SE.Rpg.classes[id], Q = SE.Rpg.applyClass(P, id), heads = [...Q.gear, ...Q.acc].filter((h) => SE.Rpg.headwear.includes(h));
    return heads.length === 1 && heads[0] === headOf(C) ? '' : `head pieces ${JSON.stringify(heads)}, expected exactly ["${headOf(C)}"]`;
  }
  const diff = (a, b, M) => { let n = 0, maxY = -1; for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) { n++; maxY = Math.max(maxY, Math.floor(i / 4 / M.W)); } return { n, maxY }; };
  // the accessory shows in every direction (enough pixels) and only on the head (no change below the neck + 4 rows)
  function ruleDrawn(P, id, size) {
    const C = SE.Rpg.classes[id], h = headOf(C), M = SE.METRICS[size], Q = SE.Rpg.applyClass(P, id), N = without(Q, h);
    for (const dir of DIRS) {
      const d = diff(idle(Q, size, dir), idle(N, size, dir), M);
      if (d.n < (M.big ? 40 : 20)) return `${dir}: head piece ${h} not drawn (${d.n} px)`;
      if (d.maxY > M.neckY + 4) return `${dir}: head piece ${h} changes row ${d.maxY}, below the head`;
    }
    return '';
  }
  // the face is the base class's face: eyes to mouth (Thief: eyes to just above the nose, the veil covers the rest)
  function ruleFace(P, id, size) {
    const C = SE.Rpg.classes[id], M = SE.METRICS[size], x0 = M.cx - M.eyeIn - M.eyeW - 1, x1 = M.cx + M.eyeIn + M.eyeW + 1, y1 = C.acc === 'cadar' ? M.noseY - 1 : M.mouthY;
    const face = (r) => { let o = ''; for (let y = M.eyeY; y <= y1; y++) o += Buffer.from(r.data.subarray((y * M.W + x0) * 4, (y * M.W + x1) * 4)).toString('hex'); return o; };
    return face(idle(SE.Rpg.applyClass(P, C.base), size, 'down')) === face(idle(SE.Rpg.applyClass(P, id), size, 'down')) ? '' : 'the class changes the face';
  }
  // only the class's own head piece draws pixels: the render equals the render with every other head piece's draw stubbed out
  // (a layer that also calls another piece's draw, like a jamang drawing the ikat too, is caught here, not only in the acc list)
  function ruleOwnHead(P, id, size) {
    const C = SE.Rpg.classes[id], Q = SE.Rpg.applyClass(P, id);
    const others = SE.Rpg.headwear.filter((h) => h !== headOf(C)).map((h) => SE.Acc.items[h] || SE.Rpg.gear[h]).filter(Boolean);
    for (const dir of DIRS) {
      const a = idle(Q, size, dir), keep = others.map((o) => o.draw);
      let b; try { others.forEach((o) => { o.draw = function () {}; }); b = idle(Q, size, dir); } finally { others.forEach((o, i) => { o.draw = keep[i]; }); }
      let n = 0; for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) n++;
      if (n) return `${dir}: another head piece draws on the ${id} (${n} channel values differ)`;
    }
    return '';
  }
  // the Archmage's hat is the stage 13 concept (Farhan's call): pointed, a wide brim, a tall peak, at both sizes. Per row above the
  // eyes, the width of the pixels the hat changes; measured on the five test characters: top row 1-3 px (24x32: 1-2), widest row
  // (the brim) 21-22 px on a 16 px head (24x32: 16-17 on 12), 7-8 rows from the top row to the brim (24x32: 5)
  function ruleHatShape(P, size) {
    const M = SE.METRICS[size], Q = SE.Rpg.applyClass(P, 'archmage'), N = without(Q, headOf(SE.Rpg.classes.archmage));
    for (const dir of DIRS) {
      const b = idle(Q, size, dir), n = idle(N, size, dir), w = [];
      for (let y = 0; y < M.eyeY; y++) {
        let x0 = M.W, x1 = -1;
        for (let x = 0; x < M.W; x++) { const k = (y * M.W + x) * 4; if (b.data[k + 3] === 255 && (n.data[k + 3] !== 255 || b.data[k] !== n.data[k] || b.data[k + 1] !== n.data[k + 1] || b.data[k + 2] !== n.data[k + 2])) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
        w.push(x1 < 0 ? 0 : x1 - x0 + 1);
      }
      const top = w.findIndex((v) => v > 0), brim = Math.max(...w), peak = w.indexOf(brim) - top;
      if (top < 0 || w[top] * 4 > brim) return `${dir}: hat top row ${w[top]} px on a brim of ${brim} px: not pointed`;
      if (brim < M.head.w + (M.big ? 5 : 4)) return `${dir}: hat ${brim} px wide on a ${M.head.w} px head: no wide brim (needs ${M.head.w + (M.big ? 5 : 4)})`;
      if (peak < (M.big ? 7 : 5)) return `${dir}: hat peak ${peak} rows above the brim (needs ${M.big ? 7 : 5})`;
    }
    return '';
  }
  // Archmage vs Mage, measured on every character (44) in 4 directions: the opaque silhouette is the same (XOR 0 over the whole
  // frame: the concept hat is the Mage's hat, same robe and staff), so no XOR threshold is possible and this pins XOR 0 (a changed
  // silhouette must update this and docs/reference.md). What tells them apart is colour: 231+ px of the frame change colour at 32x48
  // (24x32: 106+), blue robe and hat for purple, gold gem for cyan; the rule asks 220 (24x32: 100)
  function ruleSilhouette(P, size) {
    const M = SE.METRICS[size];
    for (const dir of DIRS) {
      const a = idle(SE.Rpg.applyClass(P, 'wizard'), size, dir), b = idle(SE.Rpg.applyClass(P, 'archmage'), size, dir);
      let x = 0, col = 0;
      for (let k = 0; k < a.data.length; k += 4) {
        const oa = a.data[k + 3] === 255;
        if (oa !== (b.data[k + 3] === 255)) x++;
        else if (oa && (a.data[k] !== b.data[k] || a.data[k + 1] !== b.data[k + 1] || a.data[k + 2] !== b.data[k + 2])) col++;
      }
      if (x) return `${dir}: Archmage silhouette differs from the Mage's by ${x} px (measured 0: the concept hat is the Mage's hat)`;
      if (col < (M.big ? 220 : 100)) return `${dir}: only ${col} px differ in colour from the Mage (needs ${M.big ? 220 : 100})`;
    }
    return '';
  }
  // nothing opaque on the frame's top row (the outline included): the head pieces stop at the bare quiff's height
  const row0 = (r) => { for (let x = 0; x < r.w; x++) if (r.data[x * 4 + 3] === 255) return true; return false; };
  // Thief (Farhan's call): bright accents that read in a dark cave (pixels with luma >= 140 from the head to the hips, skin and eye
  // whites left out, summed over the 4 directions) while staying a shadow (at least half of those body pixels darker than luma 80)
  const ramp = (hex) => new Set(SE.color.ramp(hex).map((c) => c.join()));
  function ruleThief(P, size) {
    const M = SE.METRICS[size], skin = ramp(SE.PAL.skin[P.skin] || P.skin), white = ramp('#f6f1e8');
    let bright = 0, dark = 0, all = 0;
    for (const dir of DIRS) {
      const r = idle(P, size, dir);
      for (let y = M.head.y; y <= M.hipY; y++) for (let x = 0; x < M.W; x++) {
        const k = (y * M.W + x) * 4; if (r.data[k + 3] !== 255) continue;
        const c = `${r.data[k]},${r.data[k + 1]},${r.data[k + 2]}`; if (skin.has(c) || white.has(c)) continue;
        const l = 0.299 * r.data[k] + 0.587 * r.data[k + 1] + 0.114 * r.data[k + 2];
        all++; if (l >= 140) bright++; if (l < 80) dark++;
      }
    }
    if (bright < (M.big ? 160 : 85)) return `only ${bright} bright accent px over 4 directions (needs ${M.big ? 160 : 85}): too dark for a dark cave`;
    if (dark * 2 < all) return `${dark} of ${all} body px dark: no longer a shadow`;
    return '';
  }
  // the key colours behind that rule are there and bright: gold-tan straps and quiver (class leather, luma 120+) in every direction,
  // the cream bag (luma 180+) in every direction, the veil's gold top edge on the nose row (front and sides)
  const luma = (hex) => { const c = SE.color.hex2rgb(hex); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  function ruleThiefKeys(P, size) {
    const M = SE.METRICS[size], leather = (P.colors && P.colors.leather) || SE.Rpg.classes.thief.colors.leather, bag = P.colors && P.colors.bag;
    if (luma(leather) < 120) return `straps ${leather}: luma ${luma(leather).toFixed(0)}, needs 120+`;
    if (!bag || luma(bag) < 180) return `bag ${bag}: not cream (needs luma 180+)`;
    const count = (r, set, y0, y1, x0, x1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y * M.W + x) * 4; if (r.data[k + 3] === 255 && set.has(`${r.data[k]},${r.data[k + 1]},${r.data[k + 2]}`)) n++; } return n; };
    for (const dir of DIRS) {
      const r = idle(P, size, dir), nl = count(r, ramp(leather), 0, M.H - 1, 0, M.W - 1), nb = count(r, ramp(bag), 0, M.H - 1, 0, M.W - 1);
      const ng = count(r, ramp('#e8c25a'), M.noseY, M.noseY, M.head.x - 2, M.head.x + M.head.w);
      if (nl < (M.big ? 15 : 6)) return `${dir}: ${nl} px of gold-tan straps/quiver`;
      if (nb < (M.big ? 10 : 5)) return `${dir}: ${nb} px of cream bag`;
      if (dir !== 'up' && ng < (M.big ? 8 : 6)) return `${dir}: ${ng} px of the veil's gold edge`;
    }
    return '';
  }

  /* ---------- the checks ---------- */
  need(SE.Rpg.advancedList.join() === Object.keys(ADV).join(), `advanced: SE.Rpg.advancedList should be ${Object.keys(ADV).join(', ')}`);
  need(SE.Rpg.classList.join() === 'wizard,warrior,archer', 'advanced: SE.Rpg.classList must stay the three base classes (the pages list it)');
  const accs = SE.Rpg.advancedList.map((id) => headOf(SE.Rpg.classes[id]));
  need(new Set(accs).size === accs.length, 'advanced: two classes share a head piece');
  need(['wizardHat', 'cap', 'beanie', 'headset', ...accs].every((h) => SE.Rpg.headwear.includes(h)), 'advanced: SE.Rpg.headwear misses a head piece');
  for (const id of SE.Rpg.advancedList) {
    const e = ruleShape(id, SE.Rpg.classes[id]); need(!e, `advanced ${id}: ${e}`);
    need(SE.Rpg.skills[SE.Rpg.classes[id].skill] || ['slash', 'arrow'].includes(SE.Rpg.classes[id].skill), `advanced ${id}: unknown skill`);
  }
  // examples/advanced.json: the six classes once each, on Farhan (skin, eyes, hair as in rpg.json), ids apart from rpg.json's
  const fr = rpgEx.find((p) => p.id === 'farhan-warrior');
  need(advEx.map((p) => p.class).join() === Object.keys(ADV).join() && advEx.every((p) => p.skin === fr.skin && p.eye === fr.eye && JSON.stringify(p.hair) === JSON.stringify(fr.hair) && !rpgEx.some((q) => q.id === p.id)),
    'examples/advanced.json: one Farhan per advanced class, ids apart from rpg.json');
  const exHead = (P) => (P.gear !== undefined || (P.acc || []).some((a) => SE.Rpg.headwear.includes(a)) ? 'lists gear or a head piece of its own' : ruleHeadwear(P, P.class));
  for (const P of advEx) { const e = exHead(P); need(!e, `examples/advanced.json ${P.id}: ${e}`); }
  const BASES = [farhan, ...['maya', 'rafi', 'sora', 'nova'].map((id) => SE.presetById(id))];
  for (const P of [...BASES, ...SE.PRESETS.filter((p) => !BASES.includes(p))]) {
    const before = JSON.stringify(P), full = BASES.includes(P);
    for (const id of SE.Rpg.advancedList) {
      const e = ruleApply(P, id); need(!e, `${P.id}+${id}: ${e}`);
      // stacking: the preset also lists every head piece in acc; the class still wears only its own
      for (const Pp of [P, { ...P, acc: (P.acc || []).concat(SE.Rpg.headwear.filter((h) => SE.Acc.items[h])) }]) { const e3 = ruleHeadwear(Pp, id); need(!e3, `${P.id}+${id}${Pp === P ? '' : ' (+ every head piece in acc)'}: ${e3}`); }
      const Q = SE.Rpg.applyClass(P, id);
      for (const size of Object.keys(SIZES)) {
        const M = SE.METRICS[size];
        // every pose on the 5 test characters, idle in 4 directions on every other preset
        for (const pose of full ? SE.Poses.list : ['idle']) for (const dir of DIRS) SE.Poses.POSES[pose].frames.forEach((_, f) => {
          if (!full && f) return;
          frames++;
          const tag = `${P.id}+${id}/${SIZES[size]}/${pose}_${dir}#${f}`, r = SE.renderCharacter(Q, { size, pose, dir, frame: f });
          need(!r.oob && !r.edge && !row0(r), `${tag}: pixels outside the frame, on its edge or on its top row`);
          offPalette(tag, r.data, r.w, r.palette);
          const air = (SE.Poses.POSES[pose].air || []).includes(f) || ((pose === 'sit' || pose === 'type') && dir === 'up');
          if (!air) { let feet = 0; for (let y = M.footY - 1; y <= M.footY + 1; y++) for (let x = 0; x < M.W; x++) if (r.data[(y * M.W + x) * 4 + 3] === 255) feet++; need(feet > 0, `${tag}: feet not on the anchor`); }
        });
        if (!full) continue;
        let e2 = ruleDrawn(P, id, size); need(!e2, `${P.id}+${id}/${SIZES[size]}: ${e2}`);
        e2 = ruleFace(P, id, size); need(!e2, `${P.id}+${id}/${SIZES[size]}: ${e2}`);
        e2 = ruleOwnHead(P, id, size); need(!e2, `${P.id}+${id}/${SIZES[size]}: ${e2}`);
      }
    }
    need(JSON.stringify(P) === before, `${P.id}: an advanced class modified the base preset`);
  }
  // the example sheets themselves: every pose, both sizes
  for (const P of advEx) for (const size of Object.keys(SIZES)) for (const pose of SE.Poses.list) for (const dir of DIRS) SE.Poses.POSES[pose].frames.forEach((_, f) => {
    frames++;
    const tag = `${P.id}/${SIZES[size]}/${pose}_${dir}#${f}`, r = SE.renderCharacter(P, { size, pose, dir, frame: f });
    need(!r.oob && !r.edge && !row0(r), `${tag}: pixels outside the frame, on its edge or on its top row`);
    offPalette(tag, r.data, r.w, r.palette);
  });
  const SIL = [...SE.PRESETS, farhan, ...ex('characters.json'), ...rpgEx, ...advEx];
  for (const size of Object.keys(SIZES)) {
    // the silhouette and colour vs the Mage on every character (presets and every example), the hat's shape on the five test characters
    for (const P of SIL) { const e = ruleSilhouette(P, size); need(!e, `${P.id || P.name}/${SIZES[size]}: ${e}`); }
    for (const P of BASES) { const e = ruleHatShape(P, size); need(!e, `${P.id}/${SIZES[size]}: ${e}`); }
    const e = ruleThief(advEx.find((p) => p.class === 'thief'), size); need(!e, `farhan-thief/${SIZES[size]}: ${e}`);
    const e4 = ruleThiefKeys(advEx.find((p) => p.class === 'thief'), size); need(!e4, `farhan-thief/${SIZES[size]}: ${e4}`);
  }

  /* ---------- render and registry rules fail on a mutated engine (restored after each) ---------- */
  const swap = (o, k, v, fn) => { const old = o[k]; o[k] = v; try { return fn(); } finally { o[k] = old; } };
  const thiefEx = advEx.find((p) => p.class === 'thief');
  // the 0ece3da kuluk's box (fill from row 0.6 at 32x48, so its outline sat on row 0), kept so the top-row rule is shown catching it
  const BOX_KULUK = (topL, topS) => function (cv, M, V) {
    const u = M.big ? 1 : 0.72, Y = (y) => M.head.y + (y - 6) * u, c = V.side ? M.cx + 0.8 * u : M.cx, half = V.side ? 6.2 : 6.6, top = M.big ? topL : topS;
    cv.commit(cv.mask().poly([[-half, 10], [-half - 0.8, top + 1], [-half + 0.4, top], [half - 0.4, top], [half + 0.8, top + 1], [half, 10]].map(([x, y]) => [c + x * u, Y(y)])), 'robe', { hi: 'tl', sh: 'br' });
  };
  const OLD_KULUK = BOX_KULUK(0.6, 3.5);
  // the 64d4f27 (S1) kuluk's outline: upright body and a pointed roof, no brim
  const S1_KULUK = function (cv, M, V) {
    const u = M.big ? 1 : 0.72, Y = (y) => M.head.y + (y - 6) * u, c = V.side ? M.cx + 0.8 * u : M.cx, w = V.side ? 0.94 : 1, half = (M.big ? 6.6 : 6.4) * w, ht = (M.big ? 6.2 : 6) * w, apex = M.big ? 2.2 : 3.4;
    const P = (l) => l.map(([x, y]) => [c + x * u, Y(y)]);
    cv.commit(cv.mask().poly(P([[-half, 10.4], [-ht, 5.6], [ht, 5.6], [half, 10.4]])).or(cv.mask().poly(P([[-ht, 5.8], [-0.6 * w, apex], [0.6 * w, apex], [ht, 5.8]]))), 'robe', { hi: 'tl', sh: 'br' });
  };
  // the Mage hat's brim (front: an ellipse; side: a bar), for the pillbox and the low cone below
  const BRIM = (cv, M, V, by) => cv.commit(V.side ? cv.mask().rrect(M.head.x - (M.big ? 3 : 2), by, M.head.w + (M.big ? 5 : 3), M.big ? 2 : 1, 0) : cv.mask().ell(M.cx, by + 0.6, M.big ? 10.4 : 7.6, M.big ? 1.8 : 1.2), 'robe');
  const PILLBOX = function (cv, M, V) { BOX_KULUK(5.6, 5.6)(cv, M, V); BRIM(cv, M, V, M.head.y + (M.big ? 3.4 : 2.4)); };
  const LOW_CONE = function (cv, M, V) {
    const by = M.head.y + (M.big ? 3.4 : 2.4), r = M.big ? 6 : 4.4;
    for (let i = 0; i < Math.floor(by + 0.6) * cv.w; i++) if (cv.m[i] === cv.idx.hair) cv.m[i] = -1;  // hair cleared above the brim, as the Mage hat does
    cv.commit(cv.mask().poly([[M.cx - r, by + 0.4], [M.cx, by - (M.big ? 3 : 2)], [M.cx + r, by + 0.4]]), 'robe'); BRIM(cv, M, V, by);
  };
  // the Mage hat with its second commit (the brim) skipped
  const NO_BRIM = function (cv, M, V) { const c = cv.commit; let k = 0; cv.commit = function (...a) { return k++ === 1 ? cv : c.apply(cv, a); }; try { HAT.call(this, cv, M, V); } finally { cv.commit = c; } };
  const HAT = SE.Rpg.gear.wizardHat.draw, hat = (d, fn) => swap(SE.Rpg.gear.wizardHat, 'draw', d, fn);
  for (const [what, run] of [
    ['caping not drawn at 24x32', () => { const d = SE.Acc.items.caping.draw; return swap(SE.Acc.items.caping, 'draw', function (cv, M, V) { if (M.big) d(cv, M, V); }, () => ruleDrawn(farhan, 'hunter', 'S')); }],
    ['ikat drawn on the chest', () => { const d = SE.Acc.items.ikat.draw; return swap(SE.Acc.items.ikat, 'draw', function (cv, M, V) { d(cv, M, V); cv.commit(cv.mask().rect(M.torso.x, M.torso.y + 2, 4, 2), 'hat'); }, () => ruleDrawn(farhan, 'berserker', 'L')); }],
    ['jamang over the eyes', () => { const d = SE.Acc.items.jamang.draw; return swap(SE.Acc.items.jamang, 'draw', function (cv, M, V) { d(cv, M, V); cv.hdots(M.cx - 4, M.cx + 3, M.eyeY, 'gold', 3); }, () => ruleFace(farhan, 'paladin', 'L')); }],
    ['cadar up to the eyes', () => { const d = SE.Acc.items.cadar.draw; return swap(SE.Acc.items.cadar, 'draw', function (cv, M, V) { d(cv, M, V); cv.hdots(M.head.x, M.head.x + M.head.w, M.eyeY + 1, 'scarf', 3, true); }, () => ruleFace(farhan, 'thief', 'S')); }],
    ['Archmage in the 0ece3da box kuluk (outline on row 0)', () => hat(OLD_KULUK, () => { for (const dir of DIRS) if (row0(idle(SE.Rpg.applyClass(farhan, 'archmage'), 'L', dir))) return dir + ': top row'; return ''; })],
    ['hat flattened to a pillbox with a brim', () => hat(PILLBOX, () => ruleHatShape(farhan, 'L') + ruleHatShape(farhan, 'S')).match(/not pointed[\s\S]*not pointed/) ? 'caught at both sizes' : ''],
    ['hat without its brim', () => hat(NO_BRIM, () => ruleHatShape(farhan, 'L') + ruleHatShape(farhan, 'S')).match(/no wide brim[\s\S]*no wide brim/) ? 'caught at both sizes' : ''],
    ['hat as a low cone with a brim', () => hat(LOW_CONE, () => ruleHatShape(farhan, 'L') + ruleHatShape(farhan, 'S')).match(/peak[\s\S]*peak/) ? 'caught at both sizes' : ''],
    ['hat back to the S1 kuluk (64d4f27)', () => hat(S1_KULUK, () => ruleHatShape(farhan, 'L') + ruleHatShape(farhan, 'S')).match(/no wide brim[\s\S]*no wide brim/) ? 'caught at both sizes' : ''],
    ['Archmage in the S1 kuluk, the Mage keeps its hat', () => swap(SE.Acc.items, 's1kuluk', { name: 'S1', layer: 'head', draw: S1_KULUK }, () => swap(SE.Rpg.classes, 'archmage', { ...SE.Rpg.classes.archmage, gear: ['robe'], acc: 's1kuluk' }, () => ruleSilhouette(SE.presetById('theo'), 'S')))],
    ['Archmage in the Mage colours', () => swap(SE.Rpg.classes, 'archmage', { ...SE.Rpg.classes.archmage, colors: SE.Rpg.classes.wizard.colors }, () => ruleSilhouette(farhan, 'L'))],
    ['jamang also draws the ikat (m02)', () => { const d = SE.Acc.items.jamang.draw; return swap(SE.Acc.items.jamang, 'draw', function (cv, M, V) { d(cv, M, V); SE.Acc.items.ikat.draw(cv, M, V); }, () => ruleOwnHead(farhan, 'paladin', 'S')); }],
    ['priest draws the wizard hat under the udeng', () => { const d = SE.Acc.items.udeng.draw; return swap(SE.Acc.items.udeng, 'draw', function (cv, M, V) { SE.Rpg.gear.wizardHat.draw(cv, M, V); d(cv, M, V); }, () => ruleOwnHead(SE.presetById('maya'), 'priest', 'L')); }],
    ['Thief in the concept colours', () => swap(SE.Rpg.classes, 'thief', { ...SE.Rpg.classes.thief, colors: { leather: '#2f2536', scarf: '#8a5ab8' } }, () => ruleThief({ ...thiefEx, colors: { ...thiefEx.colors, bag: '#2f2536' } }, 'L'))],
    ['Thief all bright', () => ruleThief({ ...thiefEx, top: { ...thiefEx.top, color: '#efe0b0', color2: '#d9c28a', shirt: '#ffffff' }, bottom: { ...thiefEx.bottom, color: '#c8b07a' } }, 'L')],
    ['Paladin gains the wizard hat', () => ruleShape('paladin', { ...SE.Rpg.classes.paladin, gear: ['armor', 'pauldrons', 'wizardHat'] })],
    ['Hunter on the wrong base', () => ruleShape('hunter', { ...SE.Rpg.classes.hunter, base: 'warrior', weapon: 'sword', gear: ['armor'] })],
    ['Priest with another weapon', () => ruleShape('priest', { ...SE.Rpg.classes.priest, weapon: 'bow' })],
    ['an accessory in the Lab picker', () => ruleShape('thief', SE.Rpg.classes.thief, SE.Acc.list.concat(['cadar']))],
    ['Archmage wears the udeng over its hat', () => swap(SE.Rpg.classes, 'archmage', { ...SE.Rpg.classes.archmage, acc: 'udeng' }, () => ruleHeadwear(farhan, 'archmage'))],
    ['Archmage hat and udeng (registry)', () => ruleShape('archmage', { ...SE.Rpg.classes.archmage, acc: 'udeng' })],
    ['Archmage without a head piece (registry)', () => ruleShape('archmage', { ...SE.Rpg.classes.archmage, gear: ['robe'] })],
    ['Paladin replace empty, on Rafi (cap)', () => swap(SE.Rpg.classes, 'paladin', { ...SE.Rpg.classes.paladin, replace: [] }, () => ruleHeadwear(SE.presetById('rafi'), 'paladin'))],
    ['Paladin jamang + ikat through the preset', () => swap(SE.Rpg.classes, 'paladin', { ...SE.Rpg.classes.paladin, replace: SE.Rpg.classes.paladin.replace.filter((h) => h !== 'ikat') }, () => ruleHeadwear({ ...farhan, acc: farhan.acc.concat(['ikat']) }, 'paladin'))],
    ['Paladin replace without ikat (registry)', () => ruleShape('paladin', { ...SE.Rpg.classes.paladin, replace: SE.Rpg.classes.paladin.replace.filter((h) => h !== 'ikat') })],
    ['example Paladin lists ikat', () => exHead({ ...advEx[0], acc: advEx[0].acc.concat(['ikat']) })],
    ['veil without its gold edge', () => { const d = SE.Acc.items.cadar.draw; return swap(SE.Acc.items.cadar, 'draw', function (cv, M, V) { const h = cv.hdots; cv.hdots = function (a, b, y, m, ...r) { return h.call(cv, a, b, y, m === 'gold' ? 'scarf' : m, ...r); }; try { d(cv, M, V); } finally { cv.hdots = h; } }, () => ruleThiefKeys(thiefEx, 'L')); }],
    ['Thief straps dark again', () => swap(SE.Rpg.classes, 'thief', { ...SE.Rpg.classes.thief, colors: { ...SE.Rpg.classes.thief.colors, leather: '#2f2536' } }, () => ruleThiefKeys(thiefEx, 'S'))],
    ['Thief bag dark again', () => ruleThiefKeys({ ...thiefEx, colors: { ...thiefEx.colors, bag: '#2f2536' } }, 'L')],
    ['applyClass adds the accessory twice', () => { const a = SE.Rpg.applyClass; return swap(SE.Rpg, 'applyClass', (P, id) => { const Q = a(P, id); return { ...Q, acc: Q.acc.concat([SE.Rpg.classes[id].acc]) }; }, () => ruleApply(farhan, 'berserker')); }],
    ['applyClass drops a preset accessory', () => { const a = SE.Rpg.applyClass; return swap(SE.Rpg, 'applyClass', (P, id) => { const Q = a(P, id); return { ...Q, acc: Q.acc.slice(1) }; }, () => ruleApply(farhan, 'berserker')); }]
  ]) {
    mutations++;
    let e; try { e = run(); } catch (err) { e = 'CRASH ' + err.message; }
    need(e && !e.startsWith('CRASH'), `advanced render/registry mutation not caught: ${what} (${e || 'no error'})`);
  }

  /* ---------- export: 1.13 with an advanced class, the base export untouched ---------- */
  const dims = (g) => (rel) => (g.files[rel] ? { w: g.files[rel].w, h: g.files[rel].h } : null);
  const g = buildAll(advEx, parseVfx('none')), m = g.manifest;
  need(m.minorVersion === 13 && Object.keys(m.characters).length === 6, 'advanced export: 1.13 with 6 characters');
  let n = 0;
  for (const P of advEx) {
    const ch = m.characters[P.id];
    need(ch && ch.class === P.class && ch.baseClass === ADV[P.class] && ch.weapon === SE.Rpg.classes[P.class].weapon, `advanced export ${P.id}: class, baseClass or weapon`);
    for (const label of Object.values(SIZES)) {
      const s = ch.sizes[label], A = Object.values(s.animations);
      need(A.length === SE.Poses.list.length * DIRS.length && g.files[s.sheet], `advanced export ${P.id}/${label}: 18 poses x 4 directions and a sheet`);
      n += A.reduce((k, a) => k + a.frames.length, 0);
    }
  }
  need(n === 2784, `advanced export: ${n} frames, expected 2784 (6 classes x 2 sizes x 232)`);
  need(vErrors(m, dims(g), 6).length === 0, `advanced export: 1.13 manifest invalid (${vErrors(m, dims(g), 6).slice(0, 2).join('; ')})`);
  // a weapon on an advanced class is written like on any character (the class weapon unless the preset sets one), events to match
  const armed = [{ ...advEx[0], id: 'paladin-staff', weapon: 'staff' }, { ...advEx[4], id: 'hunter-sword', weapon: 'sword' }, { ...advEx[5], id: 'thief-bow', weapon: 'bow' }];
  const ga = buildAll(armed, parseVfx('none')), gaE = vErrors(ga.manifest, dims(ga), 3);
  need(gaE.length === 0 && ga.manifest.characters['paladin-staff'].weapon === 'staff' && ga.manifest.characters['hunter-sword'].baseClass === 'archer', `advanced export with a weapon of its own: invalid (${gaE.slice(0, 2).join('; ')})`);
  // --chars: "gear" with an advanced class is refused (gear skips the class and its head piece); on a base class it still loads.
  // "constructor", "__proto__", "toString" are no class, weapon or style (unknown, not a TypeError)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-adv-'));
  const load = (c) => { const f = path.join(tmp, 'c.json'); fs.writeFileSync(f, JSON.stringify([c])); try { loadChars(f); return ''; } catch (e) { return (e instanceof TypeError ? 'TypeError ' : '') + e.message; } };
  try {
    need(/"gear" cannot be combined with the advanced class "paladin"/.test(load({ ...advEx[0], gear: ['armor', 'pauldrons'] })), '--chars: gear + an advanced class should be refused');
    need(load({ ...rpgEx[0], gear: ['robe'] }) === '', '--chars: gear on a base class should still load');
    for (const [k, v] of [['class', 'constructor'], ['class', '__proto__'], ['weapon', 'toString'], ['hair', { ...advEx[0].hair, style: 'constructor' }], ['shoes', { ...advEx[0].shoes, style: '__proto__' }]]) {
      const e = load({ ...advEx[0], [k]: v }); need(/unknown/.test(e) && !e.startsWith('TypeError'), `--chars ${k} ${JSON.stringify(v)}: should be refused as unknown (${e || 'loaded'})`);
    }
    // with "gear" the class is never applied, so only loadChars' own check stands between "constructor" and the manifest
    for (const cls of ['constructor', '__proto__', 'toString']) {
      const e = load({ ...rpgEx[0], class: cls, gear: ['robe'] }); need(/unknown class/.test(e), `--chars class ${cls} with gear: should be refused as unknown (${e || 'loaded'})`);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  for (const [what, fn] of [['--class constructor', () => withClass(SE.PRESETS.slice(0, 1), 'constructor')], ['applyClass toString', () => SE.Rpg.applyClass(farhan, 'toString')]]) {
    let e = ''; try { fn(); } catch (err) { e = (err instanceof TypeError ? 'TypeError ' : '') + err.message; } need(/unknown class/.test(e) && !e.startsWith('TypeError'), `${what}: ${e || 'accepted'}`);
  }
  const base = buildAll(rpgEx, parseVfx('none')).manifest;
  need(base.minorVersion === 8 && Object.values(base.characters).every((c) => c.baseClass === undefined) && !base.conventions.baseClass, 'base classes: still 1.8, no baseClass');
  const viaFlag = buildAll(withClass(SE.PRESETS.slice(0, 2), 'thief'), parseVfx('none')).manifest;
  need(viaFlag.minorVersion === 13 && Object.values(viaFlag.characters).every((c) => c.class === 'thief' && c.baseClass === 'archer'), '--class thief: 1.13, class thief, baseClass archer');
  need(buildAll(advEx.slice(0, 1), [], undefined, null, null, null, null, null, true).manifest.minorVersion === 13, 'advanced + --godot: 1.13 (a 1.13 reader knows 1.11)');
  need(buildAll(advEx.slice(0, 1), [], undefined, null, ['level-up']).manifest.minorVersion === 13, 'advanced + level-up (1.12): 1.13 (a 1.13 reader knows 1.12)');
  // the 1.13 sample: the Thief alone, exact
  const fx = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.13.json'), 'utf8')), gt = buildAll(advEx.filter((p) => p.class === 'thief'), parseVfx('none'));
  need(JSON.stringify(gt.manifest) === JSON.stringify(fx), 'fixtures/manifest-v1.13.json differs from the current advanced export (regenerate it if the change is intended)');
  need(vErrors(fx, dims(gt), 1).length === 0, 'fixtures/manifest-v1.13.json: invalid');
  for (const [what, fn, re] of [
    ['baseClass missing', (x) => { delete x.characters['farhan-thief'].baseClass; }, /baseClass/],
    ['baseClass wrong', (x) => { x.characters['farhan-thief'].baseClass = 'warrior'; }, /baseClass/],
    ['baseClass on a base class', (x) => { x.characters['farhan-thief'].class = 'archer'; }, /baseClass/],
    ['1.11 with an advanced class', (x) => { x.minorVersion = 11; }, /baseClass|1\.13/],
    ['1.12 (wave 1) with an advanced class', (x) => { x.minorVersion = 12; }, /baseClass/],
    ['1.13 without an advanced class', (x) => { x.characters['farhan-thief'].class = 'archer'; delete x.characters['farhan-thief'].baseClass; }, /1\.13 without/],
    ['unknown class', (x) => { x.characters['farhan-thief'].class = 'ninja'; }, /unknown class/],
    ['weapon changed without its events', (x) => { x.characters['farhan-thief'].weapon = 'staff'; }, /release event|hit event/]
  ]) {
    mutations++;
    const x = JSON.parse(JSON.stringify(fx)); fn(x);
    const E = vErrors(x, dims(gt), 1);
    need(E.length > 0 && !E.some((e) => e.startsWith('CRASH')) && E.some((e) => re.test(e)), `advanced manifest mutation not caught: ${what} (${E.slice(0, 3).join('; ') || 'no error'})`);
  }
  return { frames, mutations };
}
