/* Sprite Lab — icons-elyvane.js (manifest 1.16, opt-in by name: --icons weapon,armor,accessory,node; never in "all")
 * ELYVANE wave 2 icons (GDD v0.5 sections 6 and 7), 16x16, original. Ids are the game's own: groups weapon, armor and accessory hold
 * data/equipment.json's items by slot; node holds every node of data/skill_tree.json, plus fireball and arrow (the skills two upgrades
 * grow from) and plus, a "+" on its own. An upgrade is its skill's icon with a smaller "+" on a plate; node.lindungi is skill.lindungi.
 * An icon is a 14x14 pixel map (the outer pixel is left for the outline): one letter = one part, shaded by the engine; a digit after
 * the colour name is a fixed ramp step. Loaded after icons.js.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, I = SE.Icons;
  var MAT = {
    iron: '#9aa3ad', steel: '#c6d3e4', gold: '#e6b13e', wood: '#b0713f', leather: '#9a6238', hide: '#6d4a3a', bone: '#f2e7cb', horn: '#d9b27c',
    moss: '#6fa83f', leaf: '#86cf56', root: '#94673f', crystal: '#62bdf2', ice: '#a6e4fa', stone: '#8e96aa', cave: '#5d7fae', red: '#d8483c',
    dragon: '#c4372f', flame: '#f2862a', ember: '#ffd65c', yellow: '#ffe26a', purple: '#a868dc', violet: '#7a55bc', dark: '#544a68', coal: '#463f50',
    white: '#f6f3ec', green: '#54c768', poison: '#97d93c', blue: '#4d8ae0', cloth: '#a99a84', navy: '#4a62b4', teal: '#46bfae', cord: '#c9a06a'
  };
  // draws a pixel map: key "s=steel g=gold3 ...", rows from (x, y), default (1, 1)
  function map(cv, key, rows, x, y) {
    if (x === undefined) x = y = 1;
    key.split(' ').forEach(function (kv) {
      var mt = /^([a-z]+)(\d?)$/.exec(kv.slice(2)), mk = cv.mask();
      rows.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (r[i] === kv[0]) mk.set(x + i, y + j); });
      cv.def(mt[1], MAT[mt[1]]);
      cv.commit(mk, mt[1], mt[2] ? { lv: +mt[2] } : { hi: 'tl', sh: 'br' });
    });
  }
  function px(key) { var rows = [].slice.call(arguments, 1); return function (cv) { map(cv, key, rows); }; }
  // a keris blade from the hilt (6, 10) to the tip (13.6, 2.2) with 5 waves (luk)
  function luk(cv, mat) {
    var dx = 8, dy = -8.2, L = Math.hypot(dx, dy), mk = cv.mask(), P = [], i, t, s;
    for (i = 0; i <= 24; i++) { t = i / 24; s = Math.sin(t * Math.PI * 4) * 1.7 * (1 - t * 0.5) / L; P.push([5.8 + dx * t - dy * s, 10.4 + dy * t + dx * s]); }
    for (i = 0; i < 24; i++) mk.seg(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 2.9 * (1 - 0.45 * i / 24));
    cv.def(mat, MAT[mat]); cv.commit(mk, mat, { hi: 'tl', sh: 'br' });
  }
  // a bow: limbs bulging to the top left, the string from the top right to the bottom left
  function bow(cv, limb, string, w) {
    var s = cv.mask(), mk = cv.mask(), P = [], i, t, u;
    for (i = 2; i <= 13; i++) s.set(i, 15 - i);
    for (i = 0; i <= 16; i++) { t = i / 16; u = 1 - t; P.push([13.5 * u * u + 2.4 * t * u + 2.5 * t * t, 2.5 * u * u + 2.4 * t * u + 13.5 * t * t]); }
    mk.path(P, w);
    cv.def(string, MAT[string]); cv.def(limb, MAT[limb]);
    cv.commit(s, string, { lv: 4 }); cv.commit(mk, limb, { hi: 'tl', sh: 'br' });
  }

  var WEAPON = {
    pedang_besi: px('s=iron g=leather w=wood',
      '............ss', '...........sss', '..........sss.', '.........sss..', '........sss...', '.......sss....', '......sss.....',
      '.g...sss......', '.gg.sss.......', '..ggss........', '...gg.........', '..wwgg........', '.ww..gg.......', 'ww............'),
    pedang_baja: px('s=steel d=blue g=gold b=navy',
      '..........ssss', '.........sssss', '........ssdsss', '.......ssdsss.', '......ssdsss..', '.....ssdsss...', 'g...ssdsss....',
      'gg.ssdsss.....', '.ggsdsss......', '..ggsss.......', '..bggs........', '.bb.ggg.......', 'gb...gg.......', 'gg............'),
    pedang_lumut: px('s=iron m=moss l=leaf r=root',
      '..........sss.', '.........sssmm', '........ssmmmm', '.......sssmmm.', '......ssssmm..', '.....ssmmss...', '....ssmmms.l..',
      '.l..sssmm.lll.', '.ll.ssss...l..', '..llss........', '...rl.........', '..rrll........', '.rr...ll......', 'rr............'),
    keris_naga: function (cv) {
      luk(cv, 'red');
      map(cv, 'g=gold n=dragon e=yellow4', ['', '', '', '', '', '', '.gg...........', '.ggg.g........', '..gggg........', '.ggegg........', '..gggggg......', '.nn.gggg......', 'nnn..gg.......', 'nn............']);
    },
    tongkat_kayu: px('w=cord k=root',
      '........wwww..', '.......wwwwww.', '......www.www.', '......ww...ww.', '......www.www.', '.......w.www..', '........www...',
      '.......www....', '......www.....', '.....kkk......', '....kkk.......', '...www........', '..www.........', '..ww..........'),
    tongkat_kristal: px('c=crystal g=gold w=navy',
      '..........cc..', '.........cccc.', '.........ccccc', '........cccccc', '......g.ccccc.', '......ggcccc.g', '.......ggcc.gg',
      '.......wgggg..', '......ww.g....', '.....ww.......', '....ww........', '...ww.........', '.ggw..........', '.gg...........'),
    tongkat_akar: px('r=root l=leaf o=green',
      '.......rrrr...', '......rr..rrr.', '.....rr.oo..r.', '..l..r.oooo.rr', '..ll.r.oooo.rr', '...ll.r.oo.rr.', '....l.rr..rr..',
      '.....rrr.r....', '....rrr..l....', '....rr..lll...', '...rrr...l....', '..rr..........', '.rrr..........', 'rr............'),
    tongkat_naga: px('n=dragon g=gold e=yellow4 o=ember w=dark f=bone4',
      '.....g..g.....', '....gg.gg.....', '....gnnnnnn...', '...gnnnennnnn.', '...gnnnnnnnnnn', '..ggnnn.f.f...', '...gnnn..oo...',
      '....nnnn.oooo.', '.....nnnnfoo..', '....wwnnnnnn..', '...ww.........', '..ww..........', '.gw...........', 'gg............'),
    busur_kayu: function (cv) { bow(cv, 'wood', 'white', 2.2); map(cv, 'l=hide', ['', '', '...ll', '..lll', '..ll']); },
    busur_tanduk: function (cv) {
      bow(cv, 'horn', 'white', 3);
      map(cv, 'h=hide g=gold', ['............hh', '............hh', '...gg', '..gggg', '..ggg', '...g', '', '', '', '', '', '', 'hh', 'hh']);
    },
    busur_gua: function (cv) {
      bow(cv, 'cave', 'ice', 3);
      map(cv, 'c=crystal m=moss', ['...c...c', '...cc..cc', '....c', 'cc', '.cc', '', '', 'cc', '.c', '', '.mm', '.m']);
    },
    busur_taring: function (cv) {
      bow(cv, 'bone', 'red', 2.8);
      map(cv, 'f=white r=red', ['......f...f', '......f...f', '...rr', '..rrr', '..rr', '', 'ff', '', '', '', 'ff']);
    }
  };

  // the three armour cuts; a tier is the same cut in its own materials with its own ornament on top
  var ZIRAH = ['..aaa....aaa..', '.aaaab..baaaa.', 'aaaabbbbbbaaaa', 'aaaabbbbbbaaaa', 'aa.bbbbbbbb.aa', '...bbbbbbbb...', '...bbbbbbbb...', '....bbbbbb....',
    '....cccccc....', '...tttttttt...', '..tttttttttt..', '..ttt.tt.ttt..', '..tt..tt..tt..', ''];
  var JUBAH = ['.....oooo.....', '....oo..oo....', '..rrooiioorr..', '.rrrroiiorrrr.', '.rrrrriirrrrr.', 'rrrrrriirrrrrr', 'rrr.rriirr.rrr', 'rrr.gggggg.rrr',
    'ttt.rriirr.ttt', '...rrriirrr...', '...rrriirrr...', '..rrrriirrrr..', '..rrrriirrrr..', '..tttttttttt..'];
  var KULIT = ['...vv....vv...', '..vvvv..vvvv..', '.vvvvvxxvvvvv.', 'vvvvvvxxvvvvvv', 'vvvvvvxxvvvvvv', 'vv.vvvxxvvv.vv', 'vv.vvvvvvvv.vv', '...bbbggbbb...',
    '...vvvvvvvv...', '..vvvvvvvvvv..', '..vvvvvvvvvv..', '..uuuuuuuuuu..', '..uu.uuuu.uu..', ''];
  function suit(cut, key, key2) { var rows = [].slice.call(arguments, 3); return function (cv) { map(cv, key, cut); if (key2) map(cv, key2, rows); }; }
  var ARMOR = {
    zirah_1: suit(ZIRAH, 'b=iron a=iron c=leather t=iron'),
    zirah_2: suit(ZIRAH, 'b=steel a=steel c=gold t=navy', 'g=gold d=blue', '', '', '.....g..g', '.....gggg', '......dd', '......dd'),
    zirah_3: suit(ZIRAH, 'b=iron a=moss c=root t=moss', 'l=leaf m=moss', '..l........l..', '.lll......lll.', '......m', '.....mmm', '......mm', '...m....mm', '...mm....m', '', '', '', '...l....l'),
    zirah_4: suit(ZIRAH, 'b=dragon a=gold c=gold t=dragon', 'h=bone g=gold e=yellow4', 'h............h', 'hh..........hh', '', '.....e..e', '......gg', '.....gggg', '......gg', '', '', '', '....g.gg.g'),
    jubah_1: suit(JUBAH, 'r=cloth i=hide o=cloth g=leather t=leather'),
    jubah_2: suit(JUBAH, 'r=navy i=ice o=navy g=steel t=crystal', 'c=crystal w=white4', '', '', '......cc', '.....cwcc', '......cc', '', '', '......cc'),
    jubah_3: suit(JUBAH, 'r=moss i=root o=root g=root t=root', 'l=leaf', '', '', '..l........l', '.lll......lll', '..l........l', '', '', '......ll', '', '', '....l....l', '...lll..lll', '....l....l'),
    jubah_4: suit(JUBAH, 'r=dragon i=coal o=gold g=gold t=flame', 'e=ember', '', '', '', '......ee', '......ee', '', '', '', '', '', '', '...e...e..e', '..e.e.e.ee.e'),
    baju_kulit_1: suit(KULIT, 'v=leather x=bone b=hide g=iron u=leather'),
    baju_kulit_2: suit(KULIT, 'v=hide x=horn b=horn g=gold u=horn', 'h=horn', 'h............h', 'hh..........hh', '.h..........h.'),
    baju_kulit_3: suit(KULIT, 'v=cave x=dark b=dark g=crystal u=moss', 'c=crystal m=moss', '', '..mm......mm', '.mmm......mmm', '', '', '', '', '', '....c....c', '....c....c'),
    baju_kulit_4: suit(KULIT, 'v=dragon x=coal b=coal g=gold u=bone', 'f=white', '', '', '', '...ff.ff.ff', '...f..ff..f', '......f')
  };
  var ACCESSORY = {
    jimat_es: px('k=cord g=gold c=ice w=white4 b=crystal',
      '....kkkkkk....', '...kk....kk...', '..kk......kk..', '..k........k..', '..kk......kk..', '...kkggggkk...', '....gcccca....',
      '...cccccbbb...', '..ccwcccbbbb..', '..ccwcccbbbb..', '...cccccbbb...', '....ccccbb....', '.....ccbb.....', '......cb......'),
    sabuk_tenaga: px('l=leather g=gold y=yellow4 r=dragon h=hide',
      '', '', 'll..gggggg..ll', 'lllggrrrrgglll', 'lllgrrryyrglll', 'lhlgrryyrrglhl', 'lllgryyyyrglll',
      'lllgrryyrrglll', 'lhlgryyrrrglhl', 'lllgryrrrrglll', 'lllggrrrrgglll', '.l..gggggg..l.'),
    gunungan_kecil: px('g=gold r=dragon y=yellow4 w=wood',
      '......gg......', '......gg......', '.....gggg.....', '....ggrrgg....', '....gryyrg....', '...grryyrrg...', '..ggryyyyrgg..',
      '..grryyyyrrg..', '..gryyyyyyrg..', '..grrryyrrrg..', '...grryyrrg...', '...gggggggg...', '......ww......', '......ww......'),
    cincin_lumut: px('m=moss l=leaf g=gold',
      '.....mmmm.....', '....mllmmm....', '...mmllmmmm...', '...mmmmmmmm...', '....mmmmmm....', '...ggmmmmgg...', '..ggg....ggg..',
      '..gg......gg..', '.lgg......gg..', '.lll......gg..', '..lgg....ggg..', '...gggggggg...', '.....gggg.....'),
    kalung_taring: px('k=cord f=bone r=red',
      'k............k', 'kk..........kk', '.k..........k.', '.kk........kk.', '..k........k..', '..kkk....kkk..', '..ffkkrrkkff..',
      '..ff.rrrr.ff..', '..ff.ffff.ff..', '..f..ffff..f..', '.....ffff.....', '......fff.....', '......ff......', '......f.......')
  };

  // the upgrade mark: a gold "+" in the bottom right corner on a dark plate, so it stands out from the icon under it
  function upgrade(base) {
    return function (cv) {
      base(cv);
      cv.def('plate', '#2b2638'); cv.def('yellow', MAT.yellow);
      cv.commit(cv.mask().rows(8, 8, ['.#####.', '#######', '#######', '#######', '#######', '#######', '.#####.']), 'plate', { lv: 0 });
      cv.commit(cv.mask().rect(11, 9, 1, 5).rect(9, 11, 5, 1), 'yellow', { lv: 3 });
    };
  }
  // three arrows falling point down
  function rain(key, rows) {
    return function (cv) { [[1, 1], [6, 5], [11, 2]].forEach(function (p) { map(cv, key, rows, p[0], p[1]); }); };
  }
  var KERIS = function (cv) {
    luk(cv, 'steel');
    map(cv, 'g=gold w=wood', ['', '', '', '', '', '', '..g...........', '..gg..........', '...ggg........', '....ggg.......', '...w.ggg......', '.www...g......', 'www...........', 'ww............']);
  };
  var FIREBALL = px('r=red f=flame y=ember w=yellow4',
    '............r.', '.........r.rr.', '........rrrr..', '......rrrrffr.', '....rrrffffr..', '...rffffffrr..', '..rfffyyfffr..',
    '.rrffyyyyffr..', '.rffyywwyffr..', '.rffyywwyfr...', '.rrffyyyffr...', '..rffffffr....', '...rrffrr.....', '.....rr.......');
  var HEAL = px('g=green w=white4 l=leaf',
    '.....gggg.....', '.....gwwg.....', '.....gwwg..l..', '.....gwwg.lll.', '.gggggwwggggg.', '.gwwwwwwwwwwg.', '.gwwwwwwwwwwg.',
    '.gggggwwggggg.', '.....gwwg.....', '..l..gwwg.....', '.lll.gwwg.....', '..l..gggg.....');
  var ARROW = px('s=steel w=cord f=white',
    '............ss', '.........sssss', '.......ssssss.', '........sssss.', '.........ssss.', '.......wwsss..', '......ww...s..',
    '.....ww.......', '....ww........', '..ffw.........', '.ffwf.........', 'ffwff.........', '.wff..........', 'w.f...........');
  var POISON = px('p=poison v=violet',
    '...vvvv.vvv...', '..vvvvvvvvvv..', '.vvvvvvvvvvvv.', '.vvvvvvvvvvvv.', '..vvvvvvvvvv..', '', '..p.......p...',
    '.ppp..p..ppp..', '.ppp.ppp.ppp..', '..p..ppp..p...', '......p.......', '', '..pppppppppp..', '.pppppppppppp.');
  function crescent(cv, mat) { cv.def(mat, MAT[mat]); cv.commit(cv.mask().ell(7.6, 8, 6.6, 6.9).cut().ell(4.4, 7.4, 6.6, 5.6), mat, { hi: 'tl', sh: 'br' }); }

  var NODE = {
    // Warrior, Paladin, Berserker
    keris: KERIS,
    kulit_baja: px('s=steel d=iron',
      '', '...sss.sss....', '..sssssssssss.', '..sssssssssss.', '.dssdssdssdss.', '.dssdssdssdss.', '.dssdssdssdss.',
      '.ddddddddddsss', '.sssssssssssss', '.sssssssssssss', '..sssssssssss.', '...ddddddddd..', '...sssssssss..', '...sssssssss..'),
    teriakan_perang: px('h=horn g=gold f=flame k=hide',
      '..........f...', '.......gg..f..', '......hgg.f.f.', '.....hhgg..f.f', '....hhhgg..f.f', '...hhhhgg..f.f', '..hhkhhgg..f.f',
      '..hhkhhgg.f.f.', '.hhhhkhgg..f..', '.hhhhk.gg.f...', 'ghhhh.........', 'gghh..........', 'gg............'),
    flashcut: px('a=white b=ice c=crystal',
      '............aa', 'b..........aa.', 'bb........aab.', '.bb..a...aab..', '..bba...aab...', '..abb..aab....', '.aa.bbaab.....',
      'aa...aabb...a.', '....aab.bb.aa.', '...aab...bba..', '..aab....abb..', '.aab....aa.bb.', 'aab....aa...bb', 'ab....a......b'),
    tebasan_suci: function (cv) { crescent(cv, 'gold'); map(cv, 'w=white4 y=yellow', ['', '', '...y', '...y', '..yw', 'yywwwyy', '...wy', '...y', '...y']); },
    perisai_doa: px('g=gold w=white r=green',
      '.gggggggggggg.', '.gwwwwwwwwwwg.', '.gwwwwrrwwwwg.', '.gwwwwrrwwwwg.', '.gwwrrrrrrwwg.', '.gwwrrrrrrwwg.', '.gwwwwrrwwwwg.',
      '..gwwwrrwwwg..', '..gwwwwwwwwg..', '...gwwwwwwg...', '....gwwwwg....', '.....gwwg.....', '......gg......'),
    bertahan_kokoh: px('s=stone d=iron m=moss',
      '.sss.ddd.sss..', '.sss.ddd.sss..', '.sssssssssss..', '.ssssdddddss..', '.dddddssssdd..', '.dddddssssdd..', '.ssssdddddss..',
      '.ssssdddddss..', '.dddssssssdd..', '.dddssssssdd..', '.ssssssdddss..', 'mssssssdddssm.', 'mmm..mmm..mmm.'),
    lindungi: I.GROUPS.skill.lindungi,
    aura_teguh: px('r=red w=white4 g=gold',
      '....gggggg....', '..ggg....ggg..', '.gg........gg.', '.g..rr..rr..g.', 'gg.rwwrrrrr.gg', 'g..rwrrrrrr..g', 'g..rrrrrrrr..g',
      'g..rrrrrrrr..g', 'gg..rrrrrr..gg', '.g...rrrr...g.', '.gg...rr...gg.', '..ggg....ggg..', '....gggggg....'),
    cahaya_penghakiman: px('g=gold y=yellow w=white4',
      '.....ywwy.....', '.....ywwy.....', '..g..ywwy..g..', '...g.ywwy.g...', '.....ywwy.....', '.....ywwy.....', '.g...ywwy...g.',
      '..g..ywwy..g..', '.....ywwy.....', '....yywwyy....', '..ggyywwyygg..', '.gggywwwwyggg.', '..gggggggggg..', '....gggggg....'),
    keris_plus: upgrade(KERIS),
    wayang: px('p=violet v=purple y=ember4 k=coal0 w=wood',
      '......vv......', '......vv......', '.....vppv.....', '....vppppv....', '...vppppppv...', '..vppppppppv..', '.vpyyppppyypv.', '.vppyyppyyppv.',
      '.vppppppppppv.', '.vpyyyyyyyypv.', '..vpykyykypv..', '...vvvvvvvv...', '......ww......', '......ww......'),
    tebasan_darah: function (cv) { crescent(cv, 'red'); map(cv, 'r=dragon', ['', '', '', '', '..r', '..r', '.rrr', '.rrr', '..r...r', '......r', '.....rrr', '......r']); },
    amukan: px('r=red k=coal1 y=yellow4 w=white4 g=gold',
      'g............g', 'gg..rrrrrr..gg', 'gggrrrrrrrrggg', '.grrrrrrrrrrg.', '.rkkrrrrrrkkr.', '.ryykkrrkkyyr.', '.ryyyyrryyyyr.',
      '.rrrrrrrrrrrr.', '.rrrrrkkrrrrr.', '.rwkkkkkkkkwr.', '.rwwkwkkwkwwr.', '..rwkkkkkkwr..', '...rrrrrrrr...', '.....rrrr.....'),
    haus_darah: px('g=gold r=red w=white4',
      '.gggggggggggg.', '.grrrrrrrrrrg.', '.grwrrrrrrrrg.', '.gggggggrrrgg.', '..ggggggrrgg..', '..ggggggrrgg..', '...gggggrrg...',
      '....ggggrr....', '.....gg..r....', '.....gg.......', '.....gg..rr...', '....gggg.rr...', '...gggggg.....', '...gggggg.....'),
    badai_pedang: px('s=steel g=gold r=red w=wood',
      '.rr........rr.', '.rr...rr...rr.', '.ww...rr...ww.', '.ww...rr...ww.', 'gggg..ww..gggg', '.ss...ww...ss.', '.ss..gggg..ss.',
      '.ss...ss...ss.', '.ss...ss...ss.', '.ss...ss...ss.', '.s....ss...s..', '......ss......', '......ss......', '......s.......'),
    // Mage, Wizard, Priest
    fireball: FIREBALL,
    icespike: px('c=ice b=crystal w=white4',
      '......c.......', '......cb......', '.....ccb......', '.....cwbb.....', '.c...cwbb...c.', '.cb..cwbb..cb.', '.ccb.cwbb.ccb.',
      '.cwb.cwbb.cwb.', '.cwbbcwbbbcwbb', 'ccwbbcwbbccwbb', 'ccwbbcwbbccwbb', 'cccbbccbbcccbb', '.ccbbccbbccbb.'),
    heal: HEAL,
    mana_tenang: px('b=blue c=crystal w=white4 i=ice',
      '......bb......', '......bb......', '.....bbbb.....', '....bbbbbb....', '....bwbbbb....', '...bwwbbbbb...', '...bwbbbbbb...',
      '...bbbbbbcb...', '....bbbccb....', '.....bbbb.....', '..iii....iii..', 'ii...iiii...ii', '..iii....iii..', '.....iiii.....'),
    meteor: px('s=stone d=dark r=red f=flame y=ember',
      '.........r..r.', '........rr.rr.', '.......rffrr.r', '......rffffrrr', '....rrffyffrr.', '...sssfyyffr..', '..sssssyyfr...',
      '.ssddssyfrr...', '.ssddsssfr....', '.ssssssssr....', '.sssssdss.....', '..sssssss.....', '...sssss......'),
    thunder: px('y=yellow w=white4 f=gold',
      '.......yyyyyy.', '......yywyyy..', '.....yywyyy...', '.....ywyyy....', '....ywyyy.....', '...yywyyyyyy..', '...ywwwyyyy...',
      '...yyyyyyy....', '......yyy.....', '.....yyy......', '.....yy.......', '....yy........', '....y.........', '...y..........'),
    fireball_plus: upgrade(FIREBALL),
    batu_bara: px('k=coal f=flame y=ember',
      '......f.......', '..f..ff...f...', '..ff.fyf..ff..', '...f.fyf.ff...', '....kkkkkk....', '..kkkfkkkkkk..', '.kkkkffkkkfkk.',
      '.kkkkkyfkffkk.', 'kkffkkkyyfkkkk', 'kkkfykkykkkkkk', 'kkkkyyykkffkkk', '.kkkkfkkkkfkk.', '..kkkffkkkkk..', '....kkkkkk....'),
    rantai_petir: px('y=yellow c=ice b=blue',
      '.ccc..........', 'ccbcc.........', 'cbbbcyy.......', 'ccbccyyyy.....', '.ccc...yyy....', '......yyy.....', '.....yyy......',
      '....yyyyyyy...', '......yyyyy...', '........yyccc.', '........yccbcc', '.........cbbbc', '.........ccbcc', '..........ccc.'),
    badai_es: px('i=ice w=white4',
      '......ii......', '...i..ii..i...', '..ii.iiii.ii..', '.iii..ii..iii.', '...ii.ii.ii...', '.i..iiwwii..i.', 'iiiiiwwwwiiiii',
      'iiiiiwwwwiiiii', '.i..iiwwii..i.', '...ii.ii.ii...', '.iii..ii..iii.', '..ii.iiii.ii..', '...i..ii..i...', '......ii......'),
    blackhole: px('p=purple k=coal0 w=white4',
      '.........ppp..', '....pppppp.pp.', '...ppppppppp..', '..pppkkkkppp..', '..ppkkkkkkpp..', '.wppkkkkkkppww', 'wwwwwkkkkwwwww',
      'pwwwwwwwwwwwp.', '.ppwwkkkwwpp..', '..pppkkkkppp..', '..pppppppppp..', '.pp.ppppppp...', '..ppp.........'),
    heal_plus: upgrade(HEAL),
    berkah: px('y=yellow g=gold w=white l=leaf',
      '......yy......', '.y....yy....y.', '..y........y..', '......ww......', '.....wwww.....', 'ww..wwwwww..ww', '.www.wwww.www.',
      '.wwwwwwwwwwww.', '..wwwwggwwww..', '...wwggggww...', '....wwwwww....', '.llllllllllll.', '...llllllll...'),
    penyucian: px('c=bone b=crystal w=white4 g=gold',
      '....gg........', '...cccc.......', '....cc....cc..', '....cc...cccb.', '...cccc.ccc.b.', '..ccccccccc.b.', '.ccwcccccc..bb',
      '.cwccccccc..bb', '.cwccccccc.bbb', '.ccccccccc.bwb', '..ccccccc..bwb', '...ccccc...bbb', '...ggggg....b.'),
    doa_bersama: px('g=green w=white4',
      '.....gggg.....', '.....gwwg.....', '...gggwwggg...', '...gwwwwwwg...', '...gggwwggg...', '.....gwwg.....', '.....gggg.....',
      '..gg......gg..', '..gg......gg..', 'gggggg..gggggg', 'gggggg..gggggg', '..gg......gg..', '..gg......gg..'),
    tongkat_suci: px('g=gold w=white y=yellow4 s=bone',
      '.......y..y...', '.......gggg..y', '......gwwwwg..', '.....gwwyywwg.', '.....gwyyyywg.', '..y..gwyyyywg.', '.....gwwyywwg.',
      '......gwwwwg..', '.....ssgggg..y', '....ss.y......', '...ss.........', '..ss..........', '.ss...........', 'gg............'),
    kebangkitan: px('w=white y=yellow g=gold',
      '....yyyyyy....', '....y....y....', '....yyyyyy....', '', 'w.....gg.....w', 'ww...gggg...ww', 'www..gggg..www',
      'wwww..gg..wwww', '.wwwwggggwwww.', 'wwwwwggggwwwww', '.wwwwggggwwww.', '..www.gg.www..', '...w..gg..w...', '......gg......'),
    // Archer, Hunter, Thief
    arrow: ARROW,
    poisonrain: POISON,
    mata_elang: px('b=root w=white y=ember k=coal1 f=gold',
      '', 'bb............', 'bbbbb.........', '.bbbbbbbb.....', '..bbbbbbbbbb..', '...wwbbbbbbbbb', '..wwyyyybbbbb.',
      '.wwyykkyybbbb.', '.wwyykkyyywb..', '..wwyyyywwf...', '...wwwwwff....', '.....fffff....', '.......fff....', '........f.....'),
    langkah_ringan: px('l=leather w=white h=hide g=gold',
      '.......lllll..', '.......lllll..', 'www....ggggg..', 'wwwww..lllll..', '.wwwwwwlllll..', 'wwwwwwwllll...', '.wwwwwwllll...',
      '..wwwwwlllll..', '...wwwllllllll', '.....lllllllll', '.....lllllllll', '.....hhhhhhhhh'),
    arrowrain: rain('w=cord f=white h=steel', ['f.f', 'fwf', '.w.', '.w.', '.w.', '.w.', 'hhh', 'hhh', '.h.']),
    arrow_plus: upgrade(ARROW),
    panah_api: px('r=red f=flame y=ember w=wood t=white',
      '.....r..r.....', '......r.rrrr..', '.....rrrffffr.', '....r.rffyyfrr', '......rfyyyfr.', '.......rfyyfrr', '......wwrfffr.',
      '.....ww..rrrr.', '....ww....r...', '.t.ww.........', '.tww..........', 'ttwtt.........', 'twtt..........', 'w.............'),
    panah_es: px('c=ice b=crystal x=white4 w=wood t=white',
      '........c..ccc', '.....c...ccccb', '......c.ccxxbb', '.......ccxxxb.', '......ccxxxbb.', '.......cxxbbc.', '......wwcbb.c.',
      '.....ww..b...c', '....ww....c...', '.t.ww.........', '.tww..........', 'ttwtt.........', 'twtt..........', 'w.............'),
    bidik_mantap: px('r=red w=white',
      '......rr......', '......rr......', '...rrrrrrrr...', '..rr..rr..rr..', '..r........r..', '..r..wwww..r..', 'rrrr.wrrw.rrrr',
      'rrrr.wrrw.rrrr', '..r..wwww..r..', '..r........r..', '..rr..rr..rr..', '...rrrrrrrr...', '......rr......', '......rr......'),
    naluri_pemburu: px('p=flame c=bone',
      '....c....c....', '....c....c....', '...pp...pp....', '.c.ppp..ppp.c.', '.c.ppp..ppp.c.', 'pp.ppp..ppp.pp', 'ppp........ppp',
      'ppp..pppp..ppp', '.pp.pppppp.pp.', '...pppppppp...', '..pppppppppp..', '..pppppppppp..', '..ppp....ppp..'),
    hujan_panah_api: rain('w=cord f=white r=red h=flame y=ember4', ['f.f', 'fwf', '.w.', 'rw.', 'rwr', 'hhr', 'hyh', 'hyh', '.h.']),
    racun_pekat: upgrade(POISON),
    tusukan_bayangan: px('p=purple w=white4 k=dark v=violet3 g=gold',
      '............pp', '...........pwp', '.......v..pwp.', '......v..pwp..', '.....v..pwp...', '....v..pwp....', '...v..pwp...v.',
      '.g...pwp...v..', '.gg.pwp...v...', '..ggpp...v....', '...gg...v.....', '..kkgg.v......', '.kk..gg.......', 'kk............'),
    curi: px('g=gold y=yellow4 s=horn c=violet',
      '....ggggg.....', '...gyyyggg....', '..gyygggggg...', '..gygggggsss..', '..gyggggssss..', '..ggggggggsss.', '...ggggggssss.',
      '.sssggggsssss.', '.sssss..sssss.', '...ssssssssss.', '.....sssssss..', '......cccccc..', '.....cccccccc.', '.....cccccccc.'),
    kantong_ramuan: px('l=leather h=hide r=red w=white4 c=ice k=cord',
      '.......kk.....', '......cccc....', '.......cc.....', '......crrc....', '..ll.crrrrc.l.', '..lllcrwrrclll', '...lllllllll..',
      '...kkkkkkkkk..', '..lllllllllll.', '.lllllllllllll', '.lllllllllllll', '.lllllllllllll', '.llllllllllll.', '..hhhhhhhhhh..'),
    lincah: px('t=teal a=ice2',
      '.........ttt..', '.........ttt..', 'aaaaaa...ttt..', '.......tttt...', '.aaa.ttttttt..', '.....tttttt.tt', 'aaaa.t.ttt..t.',
      '.......ttt....', '.aaaa..tttt...', '......ttttt...', '.....ttt.ttt..', 'aa..ttt....tt.', '....t......ttt'),
    tarian_bayangan: px('p=purple v=violet w=white4 g=gold k=dark',
      'p............p', 'pp..vvvvvv..pp', 'pwp.v....v.pwp', '.pwp......pwp.', '..pwp....pwp..', '...pwp..pwp...', 'v...pwppwp...v',
      'vv...pwpp...vv', '.v..pwppwp..v.', '.g.pwp..pwp.g.', '..gpp....ppg..', '..kgg....ggk..', '.kk..g..g..kk.', 'kk..........kk'),
    plus: px('g=yellow', '', '', '......gg......', '......gg......', '......gg......', '......gg......', '..gggggggggg..', '..gggggggggg..', '......gg......', '......gg......', '......gg......', '......gg......')
  };

  // 1.25, by name only (--icons hud): the battle result and the map's HUD line
  var HUD = {
    koin: px('r=gold f=ember3 m=gold1 w=white4',
      '.....rrrr.....', '...rrrrrrrr...', '..rrffffffrr..', '.rrffffffffrr.', '.rrwffmmfffrr.', 'rrfwfmmmmfffrr', 'rrfwmmmmmmffrr', 'rrffmmmmmmffrr',
      'rrfffmmmmfffrr', '.rrfffmmfffrr.', '.rrffffffffrr.', '..rrffffffrr..', '...rrrrrrrr...', '.....rrrr.....'),
    ramuan: px('k=cord g=ice l=red d=red1 w=white4',
      '.....kkkk.....', '.....kkkk.....', '....gggggg....', '.....gwwg.....', '.....gllg.....', '....gllllg....', '...gllllllg...', '..glwllllllg..',
      '..gwwllllldg..', '..glwllllldg..', '..gllllllddg..', '..gllllldddg..', '...gdddddddg..', '....gggggg....')
  };
  I.GROUPS.hud = HUD;

  var G = { weapon: WEAPON, armor: ARMOR, accessory: ACCESSORY, node: NODE };
  for (var k in G) I.GROUPS[k] = G[k];
  I.named = Object.keys(G);  // exported by name only: "--icons all" stays the 1.15 groups (I.groups)
  I.named125 = ['hud'];  // apart from I.named, whose groups make an export 1.16
  I.UPGRADES = { keris_plus: 'keris', fireball_plus: 'fireball', heal_plus: 'heal', arrow_plus: 'arrow', racun_pekat: 'poisonrain' };
})(typeof globalThis !== 'undefined' ? globalThis : this);
