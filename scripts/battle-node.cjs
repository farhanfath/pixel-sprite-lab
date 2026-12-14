/* Pixel Sprite Lab: scripts/battle-node.cjs, runs the RPG Kit battle (rpg-skills.js) in Node for npm test, without a browser.
 * The page's own code plays the fight; only its surroundings are stand-ins: a DOM that accepts anything and draws nothing,
 * window.RpgKit (rpg.js) with sprites that are plain objects, and a 2D context that records every drawImage. So the tests
 * check what the battle does (who acts when, which sprite it draws, where a hero stands), not how its source reads.
 *   const { H, draws } = load('?foes=naga');  H = window.__rpgSkills (battle loop, fight(), newBattle(seed));
 *   draws(): the drawImage calls since the last draws() as { key, args } (key: the rpg-skills cache key of the image). */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const SE = require(path.join(ROOT, 'skills/pixel-sprite-lab/engine/node-load.cjs'));

const cache = new Map();  // sprites are pure: shared by every load
function load(search) {
  let rec = [];
  const ctx2d = () => new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'drawImage') return (img, ...args) => { rec.push({ key: img && typeof img.key === 'string' ? img.key : null, img, args }); };
      if (k === 'createImageData' || k === 'getImageData') return (a, b, w, h) => { w = w || a; h = h || b; return { width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4) || 0) }; };
      if (k === 'measureText') return () => ({ width: 0 });
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  // a DOM node that takes any property, call or child and keeps what is set on it
  const node = () => {
    const store = Object.create(null);
    return new Proxy(function () {}, {
      get(t, k) {
        if (k in store) return store[k];
        if (typeof k === 'symbol') return k === Symbol.toPrimitive ? () => '' : undefined;
        if (k === 'then') return undefined;
        if (k === 'getContext') return () => (store.__ctx = store.__ctx || ctx2d());
        if (k === 'checked' || k === 'disabled' || k === 'hidden') return false;
        if (k === 'value' || k === 'textContent' || k === 'innerHTML' || k === 'className') return '';
        if (k === 'children' || k === 'childNodes') return [];
        if (k === 'querySelectorAll' || k === 'getElementsByTagName') return () => [];
        if (k === 'length' || /^(width|height|client|offset|scroll)/.test(k)) return 0;
        return (store[k] = node());
      },
      set(t, k, v) { store[k] = v; return true; },
      apply() { return node(); },
      construct() { return node(); }
    });
  };
  const total = (fr) => fr.reduce((a, b) => a + b, 0);
  const frameIn = (fr, t, loop) => {  // as rpg.js
    if (loop) t = ((t % total(fr)) + total(fr)) % total(fr);
    for (let i = 0; i < fr.length; i++) { if (t < fr[i]) return i; t -= fr[i]; }
    return fr.length - 1;
  };
  const pic = (w, h, extra) => Object.assign({ width: w, height: h, events: [] }, extra);
  const K = {
    SE, still: false, MASCOT: JSON.parse(fs.readFileSync(path.join(ROOT, 'skills/pixel-sprite-lab/examples/farhan.json'), 'utf8'))[0],
    sprite: () => pic(32, 48), fxSprite: (fx, el, dir, f) => K.cached('v|' + fx + el + dir + f, () => { const r = SE.Vfx.render(fx, { element: el, size: 'L', dir, frame: f }); return pic(r.w, r.h, { meta: r }); }), envSprite: () => pic(32, 32), dummy: () => pic(32, 48), tinted: (src) => src,
    toCanvas: (r) => pic(r.w, r.h, { r }),
    cached: (key, make) => { let c = cache.get(key); if (!c) { c = make(); if (c && typeof c === 'object') c.key = key; cache.set(key, c); } return c; },
    loop: (el, draw, at) => { const L = { playing: false, at: at || 0, update() {}, redraw() { draw(L.at); } }; draw(L.at); return L; },
    frameIn, total, play() {}, cue() {}, showErr(e) { throw new Error(e); },
    Sheet: { get: () => null, load: () => Promise.resolve([]) }
  };
  const doc = node();
  doc.getElementById = () => node(); doc.createElement = () => node(); doc.querySelector = () => node(); doc.hidden = false;
  const win = { RpgKit: K, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  const g = {
    window: win, document: doc, location: { search: search || '' }, URLSearchParams, localStorage: { getItem: () => null, setItem() {} },
    getComputedStyle: () => ({ paddingLeft: '0', paddingRight: '0', paddingTop: '0', paddingBottom: '0' }), performance: { now: () => 0 }, requestAnimationFrame: () => 0, setTimeout: () => 0, clearTimeout() {}, Blob: function () {}, URL: { createObjectURL: () => '' },
    console, Math, JSON, Object, Array, String, Number, Promise, Map, Set, Uint8ClampedArray, Error
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'rpg-skills.js'), 'utf8'), g, { filename: 'rpg-skills.js' });
  const H = win.__rpgSkills;
  return { H, draws: () => { const r = rec; rec = []; return r; } };
}
module.exports = { load };
