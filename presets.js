/* Pixel Sprite Lab: presets.js
 * Example characters. Edit NAMES to rename them: entry i names preset i (same order as PRESETS below).
 * The preset id is the lowercased name; it is used for sheet file names (chars-32x48/<id>.png) and ?char=<id>.
 * accent = team colour (lanyard, prints, hair ties, etc.).
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  var NAMES = [
    'Aria',
    'Milo',
    'Nova',
    'Ezra',
    'Kai',
    'Luna',
    'Iris',
    'Maya',
    'Theo',
    'Zara',
    'Leo',
    'Nina',
    'Omar',
    'Ivy',
    'Sora',
    'Rafi',
    'Lena',
    'Jonas',
    'Dara',
    'Elio',
    'Mira',
    'Ada',
    'Basil',
    'Cleo',
    'Tomas',
    'Yuki',
    'Noor'
  ];

  var TEAMS = {
    sun: { name: 'Sun', accent: '#e8c25a' },
    amber: { name: 'Amber', accent: '#d9a441' },
    teal: { name: 'Teal', accent: '#2fa39c' },
    coral: { name: 'Coral', accent: '#e0704a' },
    violet: { name: 'Violet', accent: '#8a63c9' },
    green: { name: 'Green', accent: '#5aa65a' },
    gold: { name: 'Gold', accent: '#e8b04a' },
    slate: { name: 'Slate', accent: '#9aa0ab' }
  };

  function P(o) { o.accent = TEAMS[o.team].accent; o.teamName = TEAMS[o.team].name; return o; }

  var PRESETS = [
    P({ team: 'sun',
      skin: 'sawo', eye: 'hitam', hair: { style: 'sidepart', color: 'hitam' },
      top: { style: 'jacket', color: '#2e3a5c', color2: '#efe2c6' }, bottom: { style: 'jeans', color: '#33384a' }, shoes: { style: 'sneakers', color: '#eeeae2' },
      acc: ['watch'], prop: 'tablet', blush: false }),
    P({ team: 'amber',
      skin: 'sawo', eye: 'cokelat', hair: { style: 'sidepart', color: 'hitam' },
      top: { style: 'suit', color: '#2c3858' }, bottom: { style: 'slacks', color: '#2c3858' }, shoes: { style: 'formal', color: '#3a2620' },
      acc: ['tie', 'watch'], colors: { tie: '#b8363a' }, prop: 'tablet', blush: false }),
    P({ team: 'amber',
      skin: 'kuning', eye: 'cokelat', hair: { style: 'bun', color: 'cokelatTua' },
      top: { style: 'suit', color: '#7d2f3f', color2: '#efe2c6', inner: 'top2' }, bottom: { style: 'skirt', color: '#3b3a42' }, shoes: { style: 'flats', color: '#2b2830' },
      acc: ['lanyard', 'earrings'], prop: 'clipboard', lashes: true, blush: true }),
    P({ team: 'amber',
      skin: 'terang', eye: 'hitam', hair: { style: 'spiky', color: 'hitam' },
      top: { style: 'hoodie', color: '#3b3a46', color2: '#f2ede4' }, bottom: { style: 'jeans', color: '#41608f' }, shoes: { style: 'sneakers', color: '#c0453c' },
      acc: ['glasses', 'watch'], prop: 'tablet', blush: false }),
    P({ team: 'amber',
      skin: 'cokelat', eye: 'cokelat', hair: { style: 'buzz', color: 'hitam' },
      top: { style: 'jacket', color: '#5f6b46', color2: '#e08a3c' }, bottom: { style: 'cargo', color: '#a8916a' }, shoes: { style: 'boots', color: '#6b4630' },
      acc: ['headset'], prop: 'tablet', blush: false }),

    P({ team: 'teal',
      skin: 'kuning', eye: 'cokelat', hair: { style: 'ponytail', color: 'cokelatTua' },
      top: { style: 'kemeja', color: '#2f9a96', sleeve: { cover: 0.55, roll: true } }, bottom: { style: 'slacks', color: '#3b3a42' }, shoes: { style: 'sneakers', color: '#eeeae2' },
      acc: ['lanyard', 'watch'], prop: 'clipboard', lashes: true, blush: true }),
    P({ team: 'teal',
      skin: 'porselen', eye: 'hitam', hair: { style: 'bob', color: 'hitam' },
      top: { style: 'cardigan', color: '#e6d6b8', color2: '#2f9a96' }, bottom: { style: 'longskirt', color: '#2d5f63' }, shoes: { style: 'flats', color: '#6b4630' },
      acc: ['roundGlasses', 'hairclip'], prop: 'book', lashes: true, blush: true }),
    P({ team: 'teal',
      skin: 'sawo', eye: 'cokelat', hair: { style: 'hijab', color: '#2f9a96' },
      top: { style: 'kemeja', color: '#efe4cc', color2: '#d8efe9' }, bottom: { style: 'longskirt', color: '#4a4552' }, shoes: { style: 'flats', color: '#3b2a22' },
      acc: ['pen'], colors: { prop: '#2f9a96' }, prop: 'book', lashes: true, blush: true }),

    P({ team: 'coral',
      skin: 'cokelat', eye: 'hitam', hair: { style: 'curly', color: 'hitam' },
      top: { style: 'kemeja', color: '#d4643f' }, bottom: { style: 'slacks', color: '#2e3a5c' }, shoes: { style: 'formal', color: '#2b2830' },
      acc: ['lanyard'], prop: 'clipboard', blush: false }),
    P({ team: 'coral',
      skin: 'terang', eye: 'cokelat', hair: { style: 'crop', color: 'cokelatTua' },
      top: { style: 'vest', color: '#b8573a', shirt: '#eeeae2' }, bottom: { style: 'slacks', color: '#6e6a74' }, shoes: { style: 'formal', color: '#5a3a28' },
      acc: ['glasses'], prop: 'book', blush: false }),
    P({ team: 'coral',
      skin: 'terang', eye: 'cokelat', hair: { style: 'long', color: 'cokelat' },
      top: { style: 'tee', color: '#f09a6c' }, bottom: { style: 'jeans', color: '#4a6a9a' }, shoes: { style: 'sneakers', color: '#eeeae2' },
      acc: ['hairclip', 'earrings', 'pen'], colors: { prop: '#e0704a' }, prop: 'book', lashes: true, blush: true }),

    P({ team: 'violet',
      skin: 'kuning', eye: 'cokelat', hair: { style: 'hijab', color: '#b9a3dc' },
      top: { style: 'kemeja', color: '#7a54a8', color2: '#f0e8f8' }, bottom: { style: 'longskirt', color: '#2b2830' }, shoes: { style: 'flats', color: '#2b2830' },
      acc: ['lanyard', 'watch'], prop: 'clipboard', lashes: true, blush: true }),
    P({ team: 'violet',
      skin: 'sawo', eye: 'hitam', hair: { style: 'crop', color: 'cokelat' },
      top: { style: 'cardigan', color: '#6a4c96', color2: '#eeeae2' }, bottom: { style: 'slacks', color: '#b89a6a' }, shoes: { style: 'sneakers', color: '#3b3a42' },
      acc: ['roundGlasses'], prop: 'book', blush: false }),
    P({ team: 'violet',
      skin: 'cokelat', eye: 'cokelat', hair: { style: 'bun', color: 'hitam' },
      top: { style: 'batik', color: '#6a4c96', color2: '#e8c25a' }, bottom: { style: 'slacks', color: '#2b2830' }, shoes: { style: 'sneakers', color: '#eeeae2' },
      acc: ['pen', 'watch'], colors: { prop: '#8a63c9' }, prop: 'book', blush: false }),

    P({ team: 'green',
      skin: 'terang', eye: 'cokelat', hair: { style: 'long', color: 'hitam' },
      top: { style: 'jacket', color: '#4f9a62', color2: '#efe2c6' }, bottom: { style: 'jeans', color: '#33384a' }, shoes: { style: 'sneakers', color: '#eeeae2' },
      acc: ['beanie', 'earrings'], colors: { hat: '#e7c04f' }, prop: 'tablet', lashes: true, blush: true }),
    P({ team: 'green',
      skin: 'sawo', eye: 'hitam', hair: { style: 'crop', color: 'hitam' },
      top: { style: 'tee', color: '#e7c04f' }, bottom: { style: 'cargo', color: '#6f7442' }, shoes: { style: 'boots', color: '#7a5a3e' },
      acc: ['cap', 'backpack'], colors: { hat: '#4f9a62', bag: '#8a5a3a' }, prop: 'tablet', blush: false }),
    P({ team: 'green',
      skin: 'gelap', eye: 'cokelat', hair: { style: 'curly', color: 'cokelatTua' },
      top: { style: 'hoodie', color: '#8cc48c', color2: '#2b2830' }, bottom: { style: 'shorts', color: '#3b3a42' }, shoes: { style: 'sneakers', color: '#5aa65a' },
      acc: ['watch'], prop: 'tablet', lashes: true, blush: false }),
    P({ team: 'green',
      skin: 'kuning', eye: 'hitam', hair: { style: 'sidepart', color: 'abu' },
      top: { style: 'kemeja', color: '#eeeae2' }, bottom: { style: 'slacks', color: '#4a4552' }, shoes: { style: 'formal', color: '#2b2830' },
      acc: ['glasses', 'tie'], colors: { tie: '#3f7f4f' }, prop: 'clipboard', blush: false }),
    P({ team: 'green',
      skin: 'sawo', eye: 'hitam', hair: { style: 'ponytail', color: 'hitam' },
      top: { style: 'vest', color: '#3f7f4f', shirt: '#eeeae2' }, bottom: { style: 'slacks', color: '#3b3a42' }, shoes: { style: 'formal', color: '#2b2830' },
      acc: ['roundGlasses', 'watch'], prop: 'tablet', lashes: true, blush: true }),
    P({ team: 'green',
      skin: 'terang', eye: 'cokelat', hair: { style: 'hijab', color: '#e07a98' },
      top: { style: 'cardigan', color: '#e6d6b8', color2: '#5aa65a' }, bottom: { style: 'longskirt', color: '#5a6b4a' }, shoes: { style: 'flats', color: '#7a5a3e' },
      acc: ['lanyard'], prop: 'tablet', lashes: true, blush: true }),

    P({ team: 'gold',
      skin: 'sawo', eye: 'hitam', hair: { style: 'spiky', color: 'cokelatTua' },
      top: { style: 'batik', color: '#8a4f2c', color2: '#e8b04a' }, bottom: { style: 'jeans', color: '#33384a' }, shoes: { style: 'sneakers', color: '#2b2830' },
      acc: ['watch', 'scarf'], colors: { scarf: '#2f6f8a' }, prop: 'tablet', blush: false }),
    P({ team: 'slate', skin: 'kuning', eye: 'hitam', hair: { style: 'bob', color: 'cokelat' },
      top: { style: 'tee', color: '#c8484f' }, bottom: { style: 'jeans', color: '#3b4a6b' }, shoes: { style: 'sneakers', color: '#eeeae2' }, acc: ['backpack'], lashes: true, blush: true }),
    P({ team: 'slate', skin: 'gelap', eye: 'hitam', hair: { style: 'curly', color: 'hitam' },
      top: { style: 'hoodie', color: '#3f7fd8' }, bottom: { style: 'cargo', color: '#5a5a4a' }, shoes: { style: 'sneakers', color: '#2b2830' }, acc: [], blush: false }),
    P({ team: 'slate', skin: 'terang', eye: 'cokelat', hair: { style: 'hijab', color: '#5c9e6a' },
      top: { style: 'cardigan', color: '#e6d6b8', color2: '#5c9e6a' }, bottom: { style: 'longskirt', color: '#3b4a6b' }, shoes: { style: 'flats', color: '#7a5a3e' }, acc: [], lashes: true, blush: true }),
    P({ team: 'slate', skin: 'sawo', eye: 'hitam', hair: { style: 'buzz', color: 'hitam' },
      top: { style: 'kemeja', color: '#e8e4d8' }, bottom: { style: 'slacks', color: '#3a3f4b' }, shoes: { style: 'formal', color: '#3a2620' }, acc: ['watch'], blush: false }),
    P({ team: 'slate', skin: 'cokelat', eye: 'cokelat', hair: { style: 'long', color: 'cokelatTua' },
      top: { style: 'tee', color: '#f2c14e' }, bottom: { style: 'skirt', color: '#7d5ba6' }, shoes: { style: 'flats', color: '#2b2830' }, acc: ['earrings'], lashes: true, blush: true }),
    P({ team: 'slate', skin: 'porselen', eye: 'hitam', hair: { style: 'crop', color: 'abu' },
      top: { style: 'vest', color: '#2f8f8f', shirt: '#eeeae2' }, bottom: { style: 'slacks', color: '#4a4f5a' }, shoes: { style: 'formal', color: '#2b2830' }, acc: ['glasses'], blush: false })
  ];
  if (NAMES.length !== PRESETS.length) throw new Error('presets.js: NAMES has ' + NAMES.length + ' entries, PRESETS has ' + PRESETS.length);
  PRESETS.forEach(function (p, i) { p.name = NAMES[i]; p.id = NAMES[i].toLowerCase().replace(/[^a-z0-9]+/g, '-'); });

  SE.TEAMS = TEAMS;
  SE.PRESETS = PRESETS;
  SE.presetById = function (id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i]; return null; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
