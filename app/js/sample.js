/* 새 프로젝트를 만들 때 들어가는 샘플 게임. 엔진의 기능을 한 번씩 다 써 본다. 전부 엔진 안에서 고칠 수 있다. */
(function (g) {
  'use strict';
  const CE = g.CE;

  const grid = (rows) => { const w = rows.reduce((m, r) => Math.max(m, r.length), 0); return { w, h: rows.length, rows: rows.map(r => r.padEnd(w, '.')) }; };
  const pxOf = (pal, gr) => { const px = []; gr.rows.forEach(r => { for (const ch of r) px.push(pal[ch] || 0); }); return px; };
  function art(id, name, cat, pal, rows) { const gr = grid(rows); return { id, name, cat, w: gr.w, h: gr.h, px: pxOf(pal, gr) }; }
  // 여러 장면짜리 그림
  function anim(id, name, cat, pal, list, ms) {
    const s = art(id, name, cat, pal, list[0]);
    s.frames = list.slice(1).map(rows => pxOf(pal, grid(rows))); s.ms = ms || 160;
    return s;
  }
  function gen(id, name, cat, w, h, fn) {
    const px = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.push(fn(x, y) || 0);
    return { id, name, cat, w, h, px };
  }
  function rng(seed) { return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; }

  const BODY = [
    '................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '...khhsssshhk...',
    '...khsessesk.g..', '....kssssssk.g..', '.....kksskk..g..', '....kbbbbbbk.g..', '...kbbbyybbbkg..',
    '...ksbbbbbbskyk.', '...kkbbbbbbkk...', '....kBBBBBBk....', '....kBBkkBBk....', '....kBBk.kBBk...', '....kkkk.kkkk...'];
  const BACK = BODY.slice(0, 4).concat(['...khhhhhhhhk...', '...khhhhhhhk.g..', '....khhhhhhk.g..'], BODY.slice(7));
  const BACKSTEP = BACK.slice(0, 13).concat(['....kBBBBBBk....', '.....kBBBBk.....', '.....kkkkkk.....']);
  const STEP = BODY.slice(0, 13).concat(['....kBBBBBBk....', '.....kBBBBk.....', '.....kkkkkk.....']);
  // 검을 휘두르는 3장면 (머리 위로 들기 → 비스듬히 → 내려치기). 몸은 가운데, 검이 오른쪽으로 뻗는다.
  function swing(i) {
    const rows = BODY.map(r => ('....' + r.slice(0, 13)).padEnd(24, '.').split(''));
    rows[9][16] = 's'; rows[10][16] = 'k';
    const put = (x, y, ch) => { x = Math.floor(x); if (y >= 0 && y < 16 && x >= 0 && x < 24) rows[y][x] = ch; };
    if (i === 0) { for (let y = 0; y < 8; y++) put(17, y, 'g'); put(17, 8, 'y'); put(16, 8, 'y'); }
    else if (i === 1) { for (let k = 0; k < 7; k++) { put(17 + k, 8 - k, 'g'); put(18 + k, 8 - k, 'w'); } put(16, 9, 'y'); for (let k = 0; k < 5; k++) put(19 + k / 2, 1 + k, 'c'); }
    else { for (let x = 17; x < 24; x++) { put(x, 11, 'g'); put(x, 10, 'w'); } put(16, 11, 'y'); for (let k = 0; k < 7; k++) put(23 - k / 3, 3 + k, 'c'); }
    return rows.map(r => r.join(''));
  }
  const BLOB = [
    '................', '................', '................', '................', '......kkkk......', '....kkggggkk....',
    '...kgglgggggk...', '..kgglgggggggk..', '..kglggggggggk..', '.kggggkggkggggk.', '.kggggkggkggggk.', '.kggggggggggggk.',
    '.kgggggddggggdk.', '..kddddddddddk..', '...kkkkkkkkkk...', '................'];
  const BLOB2 = ['................'].concat(BLOB.slice(0, 5), BLOB.slice(6, 12), [BLOB[11]], BLOB.slice(12, 15));
  const K = '#1a1c2c';
  const heroPal = { k: K, h: '#b86f50', s: '#f4c9a0', e: K, b: '#3b5dc9', B: '#29366f', y: '#ffcd75', g: '#c0cbdc', w: '#f4f4f4', c: '#73eff7' };
  const allyPal = { k: K, h: '#ffcd75', s: '#f4c9a0', e: K, b: '#b13e53', B: '#5d275d', y: '#f4f4f4', g: '#c0cbdc', w: '#f4f4f4', c: '#ffcd75' };
  const gobPal = { k: K, h: '#257179', s: '#a7f070', e: '#b13e53', b: '#8f563b', B: '#5a3a2a', y: '#333c57' };

  CE.sampleProject = function () {
    const sprites = [
      art('sp_hero', '주인공', 'char', heroPal, BODY),
      anim('sp_hero_walk', '주인공 걷기', 'char', heroPal, [BODY, STEP], 110),
      anim('sp_hero_atk', '주인공 검 휘두르기', 'char', heroPal, [swing(0), swing(1), swing(2)], 110),
      art('sp_hero_back', '주인공 뒷모습', 'char', heroPal, BACK),
      anim('sp_hero_backwalk', '주인공 뒷모습 걷기', 'char', heroPal, [BACK, BACKSTEP], 110),
      art('sp_smith', '대장장이', 'char', { k: K, h: '#566c86', s: '#b86f50', e: K, b: '#333c57', B: '#1a1c2c', y: '#ef7d57', g: '#94b0c2' }, BODY),
      art('sp_ally', '동료 기사', 'char', allyPal, BODY),
      anim('sp_ally_walk', '동료 걷기', 'char', allyPal, [BODY, STEP], 110),
      anim('sp_ally_atk', '동료 검 휘두르기', 'char', allyPal, [swing(0), swing(1), swing(2)], 110),
      anim('sp_goblin', '고블린', 'char', gobPal, [BODY, BODY], 400),
      anim('sp_goblin_walk', '고블린 걷기', 'char', gobPal, [BODY, STEP], 110),
      art('sp_elder', '마을 어르신', 'char', { k: K, h: '#f4f4f4', s: '#f4c9a0', e: K, b: '#7b53a8', B: '#4b2d73', y: '#ffcd75' }, BODY),
      art('sp_merchant', '상인', 'char', { k: K, h: '#38b764', s: '#f4c9a0', e: K, b: '#ef7d57', B: '#733e39', y: '#ffcd75' }, BODY),
      anim('sp_slime', '슬라임', 'char', { k: K, g: '#38b764', l: '#a7f070', d: '#257179' }, [BLOB, BLOB2], 380),
      anim('sp_pslime', '독 슬라임', 'char', { k: K, g: '#9b5de5', l: '#e0b3ff', d: '#5a2d91' }, [BLOB, BLOB2], 340),
      anim('sp_boss', '왕슬라임', 'char', { k: K, g: '#e43b44', l: '#ffb3a7', d: '#9e2835' }, [BLOB, BLOB2], 460),
      anim('sp_spirit', '불 정령', 'char', { k: K, o: '#ef7d57', y: '#ffcd75', w: '#f4f4f4', r: '#b13e53' }, [[
        '................', '.......o........', '......oo..o.....', '.....ooo.oo.....', '....oooyooo.....', '....ooyyyoo.....', '...ooyywyyoo....', '...oyywkwkyo....',
        '...oyywwwwyo....', '...ooyywwyoo....', '....ooyyyyo.....', '....rooooor.....', '.....rooor......', '......rrr.......', '................', '................'], [
        '................', '......o.........', '.....oo...o.....', '.....ooo.oo.....', '....oooyooo.....', '....ooyyyoo.....', '...ooyywyyoo....', '...oyywkwkyo....',
        '...oyywwwwyo....', '...ooyywwyoo....', '....ooyyyyo.....', '....rooooor.....', '....rroooor.....', '.....rrrr.......', '................', '................']], 220),
      art('sp_chest', '보물상자', 'char', { k: K, b: '#8f563b', B: '#5a3a2a', y: '#ffcd75' }, [
        '................', '................', '................', '................', '..kkkkkkkkkkkk..', '.kbbbbbbbbbbbbk.', '.kbBBBBBBBBBBbk.', '.kbbbbbbbbbbbbk.',
        '.kyyyyykkyyyyyk.', '.kbbbbbyybbbbbk.', '.kbBBBBBBBBBBbk.', '.kbBBBBBBBBBBbk.', '.kbbbbbbbbbbbbk.', '.kkkkkkkkkkkkkk.', '................', '................']),
      art('sp_sword', '검', 'card', { w: '#f4f4f4', g: '#94b0c2', y: '#ffcd75', h: '#8f563b' }, [
        '..............ww', '.............wgw', '............wgw.', '...........wgw..', '..........wgw...', '.........wgw....',
        '........wgw.....', '..y....wgw......', '..yy..wgw.......', '...yywgw........', '....yyw.........', '...hhyy.........',
        '..hh..yy........', '.hh....y........', 'hh..............', '................']),
      art('sp_shield', '방패', 'card', { k: K, b: '#41a6f6', B: '#3b5dc9', y: '#ffcd75' }, [
        '................', '..kkkkkkkkkkkk..', '..kbbbbbBBBBBk..', '..kbbbbbBBBBBk..', '..kbbbbbBBBBBk..', '..kbbbbbBBBBBk..',
        '..kyyyyyyyyyyk..', '..kbbbbbBBBBBk..', '..kbbbbbBBBBBk..', '...kbbbbBBBBk...', '...kbbbbBBBBk...', '....kbbbBBBk....',
        '.....kbbBBk.....', '......kbBk......', '.......kk.......', '................']),
      art('sp_fire', '불', 'card', { r: '#b13e53', o: '#ef7d57', y: '#ffcd75', w: '#f4f4f4' }, [
        '................', '.......r........', '......rr........', '......rrr...r...', '.....rroor.rr...', '....rrooorrr....',
        '...rroooorrr....', '...rooyyoorr....', '..rrooyyyoorr...', '..rooyywyyoor...', '..rooywwwyoor...', '..rooywwwyoor...',
        '...rooywyoor....', '....rooooor.....', '.....rrrrr......', '................']),
      art('sp_dash', '돌진', 'card', { c: '#73eff7' }, [
        '................', '................', '........c.......', '........cc......', '.ccc....ccc.....', '........cccc....',
        'cccccccccccccc..', 'cccccccccccccccc', 'cccccccccccccc..', '........cccc....', '.ccc....ccc.....', '........cc......',
        '........c.......', '................']),
      art('sp_potion', '물약', 'card', { k: K, w: '#f4f4f4', p: '#38b764', P: '#257179' }, [
        '................', '......kkkk......', '......kwwk......', '.......kk.......', '......kwwk......', '......k..k......',
        '.....k....k.....', '....k......k....', '...kpppppppPk...', '...kppwppppPk...', '...kpwpppppPk...', '...kpppppppPk...',
        '...kpppppppPk...', '....kPPPPPPk....', '.....kkkkkk.....', '................']),
      art('sp_arrow', '화살', 'card', { w: '#f4f4f4', h: '#8f563b', r: '#b13e53' }, [
        '................', '...........wwww.', '.............ww.', '............hww.', '...........h..w.', '..........h.....',
        '.........h......', '........h.......', '.......h........', '......h.........', '.....h..........', '..r.h...........',
        '..rrh...........', '.rrrr...........', '.r.r............', '................']),
      art('sp_bite', '이빨', 'card', { w: '#f4f4f4', r: '#b13e53' }, [
        '................', '................', '.rrrrrrrrrrrrrr.', '.rwwrwwrrwwrwwr.', '.rwwrwwrrwwrwwr.', '..w..w....w..w..', '................',
        '................', '..w..w....w..w..', '.rwwrwwrrwwrwwr.', '.rwwrwwrrwwrwwr.', '.rrrrrrrrrrrrrr.', '................']),
      art('sp_vine', '가시덩굴', 'card', { g: '#38b764', d: '#257179', w: '#f4f4f4' }, [
        '................', '..w.....g....w..', '...g...gg...g...', '...gg..g...gg...', '....g.gg..gg....', 'w...gggd.gg....w', '.g...gdggg...g..', '.gg..gdgg...gg..',
        '..gggddg..ggg...', '...ggddgggg.....', '....gddgg....w..', '..w.gddg........', '....gddg........', '...ggddgg.......', '..gggddggg......', '................']),
      art('sp_scroll', '주문서', 'icon', { k: K, p: '#f4c9a0', P: '#b86f50', r: '#9b5de5' }, [
        '................', '..kkkkkkkkkkkk..', '.kPppppppppppPk.', '.kPppppppppppPk.', '..kpprrrrrrppk..', '..kpppppppppk...', '..kpprrrrpppk...', '..kpppppppppk...',
        '..kpprrrrrrpk...', '..kpppppppppk...', '..kpprrrppppk...', '..kpppppppppk...', '.kPppppppppppPk.', '.kPppppppppppPk.', '..kkkkkkkkkkkk..', '................']),
      art('sp_key', '열쇠', 'icon', { y: '#ffcd75', o: '#b86f50' }, [
        '................', '................', '....yyyy........', '...yy..yy.......', '...y....y.......', '...yy..yy.......', '....yyyy........', '.....yy.........',
        '.....yy.........', '.....yy.........', '.....yyyy.......', '.....yy.........', '.....yyy........', '.....yy.........', '................', '................']),
      art('sp_spike', '가시 덫', 'effect', { k: K, g: '#94b0c2', w: '#f4f4f4' }, [
        '................', '................', '................', '................', '................', '................', '...w....w....w..', '...g....g....g..',
        '..kgk..kgk..kgk.', '..ggg..ggg..ggg.', '.kgggkkgggkkgggk', '.ggggggggggggggg', '................', '................', '................', '................']),
      art('sp_snare', '올가미 덫', 'effect', { r: '#8f563b', y: '#d9a066' }, [
        '................', '................', '................', '................', '................', '.....rrrrrr.....', '...rry....yrr...', '..ry........yr..',
        '..r..........r..', '..ry........yr..', '...rry....yrr...', '.....rrrrrr.....', '................', '................', '................', '................']),
      art('sp_bomb', '폭탄 덫', 'effect', { k: K, r: '#b13e53', y: '#ffcd75', g: '#566c86' }, [
        '................', '................', '.........y......', '........y.......', '.......gg.......', '.....kkkkkk.....', '....krrrrrrk....', '...krryrrrrrk...',
        '...kryrrrrrrk...', '...krrrrrrrrk...', '...krrrrrrrrk...', '....krrrrrrk....', '.....kkkkkk.....', '................', '................', '................']),
      art('sp_hook', '갈고리', 'card', { g: '#94b0c2', w: '#f4f4f4', h: '#8f563b' }, [
        '................', '..........www...', '.........w...w..', '.........w...w..', '..........g..w..', '.........g..ww..', '........g.......', '.......g........',
        '......g.........', '.....g..........', '....g...........', '...h............', '..hh............', '.hh.............', '................', '................']),
      art('sp_ring', '반지', 'icon', { y: '#ffcd75', o: '#b86f50', r: '#e43b44' }, [
        '................', '................', '......rrr.......', '.....rrrrr......', '......rrr.......', '.....yyyyy......', '....yy...yy.....', '...yy.....yy....',
        '...y.......y....', '...y.......y....', '...yy.....yy....', '....yy...yy.....', '.....yyyyy......', '................', '................', '................']),
      art('sp_armor', '갑옷', 'icon', { k: K, b: '#8f563b', B: '#5a3a2a', y: '#d9a066' }, [
        '................', '..kk......kk....', '.kbbk....kbbk...', '.kbbbkkkkbbbk...', '.kbbbbbbbbbbk...', '..kbbyyyybbk....', '..kbbbbbbbbk....', '..kbByyyyBbk....',
        '..kbbbbbbbbk....', '..kbByyyyBbk....', '..kbbbbbbbbk....', '..kbbbbbbbbk....', '...kkkkkkkk.....', '................', '................', '................']),
      art('ic_root', '속박 아이콘', 'icon', { g: '#257179', l: '#38b764' }, ['g......g', '.g.ll.g.', '..gllg..', '..llll..', '..llll..', '..gllg..', '.g.ll.g.', 'g......g']),
      art('ic_ember', '불씨 아이콘', 'icon', { r: '#b13e53', y: '#ffcd75' }, ['........', '...y....', '..yyy...', '..yry...', '.yrrry..', '.yrrry..', '..yyy...', '........']),
      art('ic_dot', '독 아이콘', 'icon', { g: '#38b764', l: '#a7f070' }, ['...g....', '..ggg...', '..ggg...', '.ggggg..', '.glggg..', '.glggg..', '..ggg...', '........']),
      art('ic_burn', '화상 아이콘', 'icon', { r: '#ef7d57', y: '#ffcd75' }, ['...r....', '..rr.r..', '..rrrr..', '.rryyrr.', '.ryyyyr.', '.ryyyyr.', '..rrrr..', '........']),
      art('ic_stun', '기절 아이콘', 'icon', { y: '#ffcd75' }, ['...y....', '...y....', 'yyyyyyy.', '.yyyyy..', '..yyy...', '.yy.yy..', '.y...y..', '........']),
      art('ic_power', '힘 아이콘', 'icon', { r: '#e43b44' }, ['...r....', '..rrr...', '.rrrrr..', 'rrrrrrr.', '..rrr...', '..rrr...', '..rrr...', '........']),
      art('ic_thorn', '가시 아이콘', 'icon', { g: '#38b764', w: '#f4f4f4' }, ['w..g..w.', '.g.g.g..', '..ggg...', 'ggggggg.', '..ggg...', '.g.g.g..', 'w..g..w.', '........']),
      art('ic_blade', '독칼 아이콘', 'icon', { w: '#f4f4f4', g: '#38b764' }, ['......w.', '.....wg.', '....wg..', '...wg...', '.g.w....', '..g.....', '.g.g....', '........']),
      art('ic_counter', '반격 아이콘', 'icon', { b: '#41a6f6', w: '#f4f4f4' }, ['.bbbbb..', '.bwwwb..', '.bwbbb.w', '.bwwwbww', '.bbbbb.w', '..bbb...', '...b....', '........']),
      art('ic_blood', '출혈 아이콘', 'icon', { r: '#e43b44', w: '#ffb3a7' }, ['...r....', '...r....', '..rrr...', '..rrr...', '.rwrrr..', '.rwrrr..', '..rrr...', '........'])
    ];
    // 타일: 무작위 점을 찍어 만든다
    const speck = (id, name, base, a, b, seed) => { const r = rng(seed); return gen(id, name, 'tile', 16, 16, () => { const v = r(); return v < 0.08 ? a : v < 0.16 ? b : base; }); };
    sprites.push(speck('t_grass', '풀밭', '#3e8948', '#63c74d', '#265c42', 7));
    sprites.push(speck('t_path', '흙길', '#b8875a', '#d9a066', '#8f563b', 11));
    sprites.push(gen('t_stone', '돌바닥', 'tile', 16, 16, (x, y) => (y % 8 === 7 || (x + (y >> 3) * 4) % 8 === 7) ? '#3a4466' : ((x * 7 + y * 13) % 11 === 0 ? '#6b7a99' : '#5a6988')));
    // 벽·건물은 윗면과 앞면을 따로 그린다: 맨 아랫줄(아래 칸이 벽이 아닌 줄)은 앞면 그림으로 바뀌어 윗면과 앞면이 함께 보인다
    sprites.push(gen('t_wall', '벽 윗면', 'tile', 16, 16, (x, y) => (x === 0 || y === 0) ? '#6b7699' : (x === 15 || y === 15) ? '#3a4466' : ((x * 5 + y * 3) % 13 === 0 ? '#4a5578' : (x * 3 + y * 7) % 17 === 0 ? '#5d6a8f' : '#545f85')));
    sprites.push(gen('t_wall_f', '벽 앞면', 'tile', 16, 16, (x, y) => y === 0 ? '#6b7699' : y === 1 ? '#262b44' : y >= 14 ? '#181425' : (y % 4 === 1 || (x + ((y + 2) >> 2) * 4) % 8 === 7) ? '#181425' : (y % 4 === 2 ? '#4a5578' : '#333c57')));
    sprites.push(gen('t_house_f', '집 앞면', 'tile', 16, 16, (x, y) => y === 0 ? '#5d275d' : y === 1 ? '#3a2416' : y >= 14 ? '#3a2416' : (x >= 5 && x <= 10 && y >= 4 && y <= 10) ? ((x === 5 || x === 10 || y === 4 || y === 10) ? '#5a3a2a' : (x + y) % 5 === 0 ? '#bfe9ff' : '#58c7ff') : (x % 4 === 3 ? '#8f563b' : (x * 3 + y) % 11 === 0 ? '#a5744a' : '#b8875a')));
    sprites.push(gen('t_door', '문', 'tile', 16, 16, (x, y) => (x < 4 || x > 11 || y < 3) ? 0 : (x === 4 || x === 11 || y === 3) ? '#3a2416' : (x === 9 && y === 9) ? '#ffcd75' : (x === 7 || x === 8) && y > 3 ? '#733e39' : '#8f563b'));
    const water = (o) => (x, y) => ((x + o + y * 3) % 9 === 0 || (x + o + y * 3) % 9 === 1) && y % 4 === 1 ? '#73eff7' : (y % 4 === 3 ? '#0f7fb5' : '#0099db');
    const wt = gen('t_water', '물', 'tile', 16, 16, water(0));
    wt.frames = [gen('', '', '', 16, 16, water(2)).px, gen('', '', '', 16, 16, water(4)).px]; wt.ms = 420;
    sprites.push(wt);
    sprites.push(gen('t_tree', '나무', 'tile', 16, 16, (x, y) => {
      const d = Math.hypot(x - 7.5, y - 6);
      if (d < 6.3) return d > 5.2 ? '#193c3e' : ((x * 5 + y * 3) % 7 === 0 ? '#63c74d' : '#265c42');
      if (y >= 11 && x >= 6 && x <= 9) return '#733e39';
      return '#3e8948';
    }));
    sprites.push(gen('t_roof', '지붕', 'tile', 16, 16, (x, y) => (y % 4 === 3) ? '#5d275d' : ((x + (y >> 2) * 2) % 4 === 3 ? '#9e2835' : '#b13e53')));
    sprites.push(gen('t_flower', '꽃', 'tile', 16, 16, (x, y) => {
      const f = [[4, 4, '#ffcd75'], [11, 9, '#f4f4f4'], [6, 12, '#ff8fa3']];
      for (const [fx, fy, c] of f) { const d = Math.abs(x - fx) + Math.abs(y - fy); if (d === 0) return '#ef7d57'; if (d === 1) return c; }
      return 0;
    }));
    sprites.push(gen('t_fence', '울타리', 'tile', 16, 16, (x, y) => (x % 8 === 2 || x % 8 === 3) && y >= 4 && y <= 14 ? (x % 8 === 2 ? '#b86f50' : '#733e39') : ((y === 7 || y === 11) ? '#8f563b' : 0)));
    // 이펙트 장면
    const slash = (i) => gen('fx_slash' + i, '베기 ' + (i + 1), 'effect', 16, 16, (x, y) => {
      const dx = x - 7.5, dy = y - 9, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const a0 = -2.9 + i * 0.9; return d > 4.5 && d < 7.6 && a > a0 && a < a0 + 1.5 ? (d > 6.4 ? '#f4f4f4' : '#94b0c2') : 0;
    });
    const burst = (i) => gen('fx_burst' + i, '폭발 ' + (i + 1), 'effect', 16, 16, (x, y) => {
      const d = Math.hypot(x - 7.5, y - 7.5), r = 2.5 + i * 2.2; return Math.abs(d - r) < 1.3 ? '#ffcd75' : (d < r - 1.3 && i < 2 ? '#ef7d57' : 0);
    });
    const spark = (i) => { const r = rng(40 + i); return gen('fx_heal' + i, '반짝 ' + (i + 1), 'effect', 16, 16, (x, y) => (x % 5 === (2 + i) % 5 && y % 5 === (1 + i * 2) % 5) || (r() < 0.03) ? '#a7f070' : 0); };
    for (let i = 0; i < 3; i++) sprites.push(slash(i), burst(i), spark(i));

    const adj = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const diamond = (r, min) => { const o = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.abs(x) + Math.abs(y); if (d <= r && d >= (min || 0)) o.push([x, y]); } return o; };
    const lines = (n) => { const o = []; for (let i = 1; i <= n; i++) o.push([0, -i], [i, 0], [0, i], [-i, 0]); return o; };
    const ME = [[0, 0]];
    const card = (id, name, rarity, type, cost, artId, values, text, effects, reach, area, effect, extra) =>
      Object.assign({ id, name, rarity, folder: '기본', type, cost, art: artId, values, text, effects, reach, area, rotate: true, effect, script: '', reward: true, keywords: [], upgrade: {}, maxLv: 3 }, extra || {});
    const foe = { folder: '적 전용', reward: false };
    const cards = [
      card('c_slash', '베기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 5 }], '앞 3칸을 베어 {피해} 피해 :검:', [{ type: 'damage', value: '피해' }], adj, [[-1, 0], [0, 0], [1, 0]], 'fx_slash'),
      card('c_stab', '찌르기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 7 }], '일직선 2칸에 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[0, 0], [0, -1]], 'fx_slash'),
      card('c_combo', '연속 베기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 4 }], '{피해} 피해', [{ type: 'damage', value: '피해' }], adj, ME, 'fx_slash', { combo: 3 }),
      card('c_bleed', '베어 가르기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 3 }, { k: '출혈', v: 3 }], '{피해} 피해. 출혈 {출혈}턴 (턴마다 1 피해)', [{ type: 'damage', value: '피해' }, { type: 'status', value: '출혈', status: 'st_bleed', target: 'foes' }], adj, ME, 'fx_slash'),
      card('c_guard', '막기', 'common', 'guard', 1, 'sp_shield', [{ k: '방어', v: 6 }], '방어 {방어}을 얻는다', [{ type: 'block', value: '방어' }], ME, ME, 'fx_heal', { evolve: 'c_wall' }),
      card('c_roll', '구르기', 'common', 'move', 1, 'sp_dash', [{ k: '장수', v: 1 }], '3칸 안의 빈 곳으로 이동하고 카드 {장수}장을 뽑는다', [{ type: 'move', value: 0 }, { type: 'draw', value: '장수' }], diamond(3, 1), ME, ''),
      card('c_arrow', '화살', 'common', 'attack', 1, 'sp_arrow', [{ k: '피해', v: 4 }], '직선 5칸 안의 적 하나에게 {피해} 피해', [{ type: 'damage', value: '피해' }], lines(5), ME, 'fx_burst'),
      card('c_quick', '빠른 손', 'common', 'skill', 0, 'sp_dash', [{ k: '장수', v: 2 }], '카드 {장수}장을 뽑는다', [{ type: 'draw', value: '장수' }], ME, ME, 'fx_heal', { keywords: ['exhaust'] }),
      card('c_push', '밀쳐내기', 'rare', 'attack', 1, 'sp_shield', [{ k: '피해', v: 3 }, { k: '밀기', v: 2 }], '{피해} 피해를 주고 {밀기}칸 밀어낸다 (덫 쪽으로 밀어 보자)', [{ type: 'damage', value: '피해' }, { type: 'push', value: '밀기' }], adj, ME, 'fx_burst'),
      card('c_fire', '화염구', 'rare', 'attack', 2, 'sp_fire', [{ k: '피해', v: 6 }, { k: '화상', v: 2 }], '십자 범위에 {피해} 불 피해, 화상 {화상}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '화상', status: 'st_burn', target: 'foes' }], diamond(4, 1), [[0, 0], ...adj], 'fx_burst', { rotate: false, element: 'el_fire' }),
      card('c_heal', '응급 치료', 'rare', 'skill', 1, 'sp_potion', [{ k: '회복', v: 6 }], '체력을 {회복} 회복한다 :하트:', [{ type: 'heal', value: '회복', target: 'self' }], ME, ME, 'fx_heal'),
      card('c_shout', '기합', 'rare', 'skill', 1, 'sp_fire', [{ k: '힘', v: 2 }], '힘 {힘}을 얻는다. 힘만큼 피해가 늘고 턴마다 1 줄어든다', [{ type: 'status', value: '힘', status: 'st_power', target: 'self' }], ME, ME, 'fx_heal', { keywords: ['retain'] }),
      card('c_vine', '가시덩굴', 'rare', 'skill', 1, 'sp_vine', [{ k: '가시', v: 3 }], '3칸 안의 적에게 가시 {가시}. 움직일 때마다 가시만큼 피해', [{ type: 'status', value: '가시', status: 'st_thorn', target: 'foes' }], diamond(3, 1), ME, 'fx_heal'),
      card('c_venom', '독 바르기', 'rare', 'skill', 1, 'sp_potion', [{ k: '독칼', v: 2 }], '독칼 {독칼}. 공격이 맞을 때마다 독칼만큼 추가 피해', [{ type: 'status', value: '독칼', status: 'st_venom', target: 'self' }], ME, ME, 'fx_heal'),
      card('c_counter', '받아치기', 'rare', 'guard', 1, 'sp_shield', [{ k: '방어', v: 4 }, { k: '반격', v: 3 }], '방어 {방어}, 반격 {반격}. 맞으면 때린 적에게 반격만큼 피해', [{ type: 'block', value: '방어' }, { type: 'status', value: '반격', status: 'st_counter', target: 'self' }], ME, ME, 'fx_heal'),
      card('c_trap', '가시 덫', 'rare', 'trap', 1, 'sp_spike', [{ k: '위력', v: 5 }], '2칸 안에 가시 덫 설치. 밟은 적에게 {위력} 피해 (2번 발동, 내구도 6)', [{ type: 'trap', value: '위력', trap: 'tr_spike' }], diamond(2, 1), ME, ''),
      card('c_snare', '올가미 덫', 'rare', 'trap', 1, 'sp_snare', [{ k: '기절', v: 1 }], '2칸 안에 숨겨진 올가미 설치. 밟은 적을 {기절}턴 기절시킨다 (1번)', [{ type: 'trap', value: '기절', trap: 'tr_snare' }], diamond(2, 1), ME, ''),
      card('c_spin', '회전베기', 'epic', 'attack', 2, 'sp_sword', [{ k: '피해', v: 8 }], '주위 8칸 모두에게 {피해} 피해', [{ type: 'damage', value: '피해' }], ME, diamond(1, 1).concat([[-1, -1], [1, -1], [-1, 1], [1, 1]]), 'fx_slash', { rotate: false }),
      card('c_bash', '기절 일격', 'epic', 'attack', 2, 'sp_shield', [{ k: '피해', v: 4 }, { k: '기절', v: 1 }], '{피해} 피해를 주고 {기절}턴 기절시킨다', [{ type: 'damage', value: '피해' }, { type: 'status', value: '기절', status: 'st_stun', target: 'foes' }], adj, ME, 'fx_burst'),
      card('c_summon', '불 정령 소환', 'epic', 'summon', 2, 'sp_spirit', [{ k: '턴', v: 4 }], '2칸 안의 빈 칸에 불 정령을 {턴}턴 동안 소환한다', [{ type: 'summon', value: '턴', char: 'ch_spirit' }], diamond(2, 1), ME, 'fx_burst'),
      card('c_rally', '정령 고무', 'rare', 'skill', 1, 'sp_fire', [{ k: '힘', v: 2 }, { k: '회복', v: 4 }], '내 소환수 모두에게 힘 {힘}, 체력 {회복} 회복', [{ type: 'status', value: '힘', status: 'st_power', target: 'summons' }, { type: 'heal', value: '회복', target: 'summons' }], ME, ME, 'fx_heal'),
      card('c_bomb', '폭탄 덫', 'epic', 'trap', 2, 'sp_bomb', [{ k: '위력', v: 7 }], '2칸 안에 폭탄 설치. 밟으면 주변 1칸 모두에게 {위력} 피해 (1번)', [{ type: 'trap', value: '위력', trap: 'tr_bomb' }], diamond(2, 1), ME, ''),
      card('c_rootrap', '덩굴 덫', 'rare', 'trap', 1, 'sp_vine', [{ k: '속박', v: 2 }], '2칸 안에 숨겨진 덩굴 설치. 밟은 적을 {속박}턴 움직이지 못하게 한다', [{ type: 'trap', value: '속박', trap: 'tr_root' }], diamond(2, 1), ME, ''),
      card('c_hook', '갈고리', 'rare', 'attack', 1, 'sp_hook', [{ k: '피해', v: 3 }, { k: '당기기', v: 3 }], '직선 4칸 안의 적에게 {피해} 피해를 주고 {당기기}칸 끌어온다', [{ type: 'damage', value: '피해', target: 'foes' }, { type: 'pull', value: '당기기' }], lines(4), ME, 'fx_slash'),
      card('c_ember', '불씨 심기', 'rare', 'skill', 1, 'sp_fire', [{ k: '불씨', v: 2 }], '3칸 안의 적에게 불씨 {불씨}. 불씨가 꺼질 때 폭발해 주변에 3 피해', [{ type: 'status', value: '불씨', status: 'st_ember', target: 'foes' }], diamond(3, 1), ME, 'fx_burst', { element: 'el_fire' }),
      card('c_swarm', '정령의 군세', 'rare', 'attack', 1, 'sp_spirit', [{ k: '피해', v: 3 }], '직선 4칸 안의 적에게 {피해} × 내 소환수 수 만큼 피해', [{ type: 'damage', value: '피해', target: 'foes', per: 'summons' }], lines(4), ME, 'fx_burst', { element: 'el_fire' }),
      card('c_sacrifice', '정령 폭발', 'epic', 'attack', 1, 'sp_fire', [{ k: '피해', v: 9 }], '3칸 안의 한 곳과 그 주변의 내 소환수를 바친다. 바친 수마다 그 범위의 적에게 {피해} 피해', [{ type: 'sacrifice', value: '피해' }, { type: 'damage', value: '피해', target: 'foes', per: 'sac' }], diamond(3, 0), [[0, 0], ...adj], 'fx_burst', { rotate: false, element: 'el_fire' }),
      card('c_wave', '물벼락', 'common', 'attack', 1, 'sp_potion', [{ k: '피해', v: 5 }], '직선 3칸 안의 적에게 {피해} 물 피해', [{ type: 'damage', value: '피해', target: 'foes' }], lines(3), ME, 'fx_burst', { element: 'el_water' }),
      card('c_wall', '철벽', 'rare', 'guard', 1, 'sp_shield', [{ k: '방어', v: 12 }], '방어 {방어}을 얻는다', [{ type: 'block', value: '방어' }], ME, ME, 'fx_heal', { reward: false, folder: '진화·합성' }),
      card('c_great', '대검 가르기', 'epic', 'attack', 2, 'sp_sword', [{ k: '피해', v: 11 }], '앞 3칸과 그 너머 3칸에 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[-1, 0], [0, 0], [1, 0], [-1, -1], [0, -1], [1, -1]], 'fx_slash', { reward: false, folder: '진화·합성' }),
      card('c_inferno', '화염 폭풍', 'legend', 'attack', 3, 'sp_fire', [{ k: '피해', v: 10 }, { k: '화상', v: 3 }], '주위 2칸 모두에 {피해} 피해, 화상 {화상}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '화상', status: 'st_burn', target: 'foes' }], ME, diamond(2, 1), 'fx_burst', { rotate: false, reward: false, folder: '진화·합성' }),
      card('c_final', '종말의 일섬', 'legend', 'attack', 3, 'sp_sword', [{ k: '피해', v: 14 }], '일직선 5칸을 꿰뚫어 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[0, 0], [0, -1], [0, -2], [0, -3], [0, -4]], 'fx_slash'),
      card('e_bite', '깨물기', 'common', 'attack', 1, 'sp_bite', [{ k: '피해', v: 3 }], '{피해} 피해', [{ type: 'damage', value: '피해' }], adj, ME, 'fx_slash', foe),
      card('e_rock', '돌 던지기', 'common', 'attack', 1, 'sp_arrow', [{ k: '피해', v: 2 }], '직선 4칸 안에 {피해} 피해', [{ type: 'damage', value: '피해' }], lines(4), ME, 'fx_burst', foe),
      card('e_sting', '독침', 'common', 'attack', 1, 'sp_bite', [{ k: '피해', v: 2 }, { k: '독', v: 2 }], '{피해} 피해, 독 {독}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '독', status: 'st_poison', target: 'foes' }], adj, ME, 'fx_slash', foe),
      card('e_slam', '내려찍기', 'rare', 'attack', 2, 'sp_bite', [{ k: '피해', v: 6 }], '앞 3칸에 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[-1, 0], [0, 0], [1, 0]], 'fx_burst', foe),
      card('e_call', '부하 부르기', 'rare', 'summon', 2, 'sp_slime', [{ k: '턴', v: 0 }], '옆 칸에 슬라임을 부른다', [{ type: 'summon', value: '턴', char: 'ch_slime' }], adj, ME, 'fx_burst', foe)
    ];

    // 맵
    // 대화 배경: 숲 어귀. 64×36 이면 게임 화면(640×360)에 딱 맞게 10배로 커진다
    sprites.push(gen('bg_forest', '숲 어귀', 'bg', 64, 36, (x, y) => {
      const speck = (a, b, n) => (x * a + y * b) % n === 0;
      if (y >= 24) { // 풀밭과 가운데로 뻗은 길
        if (Math.abs(x - 31.5) < (y - 22) * 0.9) return speck(7, 13, 11) ? '#8f563b' : '#b8875a';
        return speck(5, 11, 9) ? '#265c42' : speck(3, 7, 13) ? '#63c74d' : '#3e8948';
      }
      if (y >= 15 + Math.abs((x % 8) - 4) && y >= 16) return speck(3, 5, 7) ? '#38b764' : '#265c42'; // 나무 줄
      if (y >= 15 + Math.round(3 * Math.sin(x / 7) + 2 * Math.sin(x / 3.1 + 1))) return '#257179';  // 먼 언덕
      if (y >= 3 && y <= 5 && ((x > 8 && x < 20 - (y === 3 ? 4 : 0)) || (x > 40 && x < 54 - (y === 5 ? 3 : 0)))) return '#f4f4f4'; // 구름
      return y < 5 ? '#3b5dc9' : y < 10 ? '#41a6f6' : '#73eff7';
    }));
    function mkMap(id, name, w, h, base, paint) {
      const m = { id, name, w, h, bg: '#0b0c12', bgm: '', cells: new Array(w * h).fill(base), heights: new Array(w * h).fill(0), deco: new Array(w * h).fill(''), roof: new Array(w * h).fill(''), objects: [], clearGoal: false };
      const set = (x, y, t, hh, layer) => { if (x < 0 || y < 0 || x >= w || y >= h) return; if (t != null) m[layer || 'cells'][y * w + x] = t; if (hh != null) m.heights[y * w + x] = hh; };
      const rect = (x0, y0, x1, y1, t, hh, layer) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t, hh, layer); };
      paint(m, set, rect);
      return m;
    }
    const say = (text) => ({ a: 'say', text });
    const forest = mkMap('m_forest', '시작의 숲', 22, 14, 'tl_grass', (m, set, rect) => {
      rect(0, 0, 21, 0, 'tl_tree'); rect(0, 13, 21, 13, 'tl_tree'); rect(0, 0, 0, 13, 'tl_tree'); rect(21, 0, 21, 13, 'tl_tree');
      rect(1, 7, 20, 7, 'tl_path'); rect(10, 2, 10, 7, 'tl_path');
      rect(3, 10, 6, 11, 'tl_water');
      rect(13, 2, 18, 5, 'tl_stone'); // 돌바닥 광장
      [[12, 10], [16, 10], [8, 11]].forEach(p => set(p[0], p[1], 'tl_tree'));
      // 지붕이 있는 가게: 들어가면 지붕이 비쳐 보인다
      // 가게 건물: 위 두 줄은 지붕(윗면), 아랫줄은 저절로 앞면(창문 벽)이 된다. 문은 중간 레이어에 얹는다. 주인은 가게 앞에 서 있다
      rect(5, 1, 8, 3, 'tl_roof'); rect(5, 4, 8, 4, 'tl_path'); set(6, 3, 'tl_door', null, 'deco');
      [[2, 3], [3, 5], [11, 11], [14, 9], [18, 11], [2, 9]].forEach(p => set(p[0], p[1], 'tl_flower', null, 'deco'));
      [[4, 2], [4, 3], [9, 2], [9, 3]].forEach(p => set(p[0], p[1], 'tl_fence', null, 'deco'));
      m.bgm = 'bgm_field'; m.waypoint = true; set(10, 1, 'tl_path');
      m.objects.push({ type: 'start', x: 2, y: 7 },
        { type: 'npc', x: 4, y: 6, name: '마을 어르신', sprite: 'sp_elder', text: '어서 오게.', pages: [
          { cond: { t: 'noquest', k: 'q_slime' }, text: '어서 오게. 요즘 숲길에 슬라임이 늘어서 유적으로 가는 문을 잠가 두었다네.\n슬라임 두 마리만 잡아 주겠나? :하트:', choices: [
            { label: '맡겨 주세요', acts: [{ a: 'quest', k: 'q_slime' }, { a: 'dialog', k: 'dl_request' }, say('카드를 고르고 파란 칸을 누르면 공격이야.\n위쪽 가게에서 덫이나 주문서도 사 가게.')] },
            { label: '조금 있다가요', acts: [say('준비되면 다시 오게.')] }] },
          { cond: { t: 'quest', k: 'q_slime' }, text: '아직 슬라임이 남아 있다네. 길을 따라 동쪽으로 가 보게.' },
          { cond: { t: 'questReady', k: 'q_slime' }, text: '벌써 다 잡았나! 약속한 보상일세.', acts: [{ a: 'questDone', k: 'q_slime' }, { a: 'sw', k: '유적 문', on: true }, say('유적으로 가는 문도 열어 두었네. 길 끝에 있다네.')] },
          { cond: { t: 'questDone', k: 'q_slime' }, text: '유적의 주인은 부하를 불러낸다네. 덫을 깔아 두고 싸우게.' }] },
        { type: 'shop', x: 7, y: 4, name: '숲속 가게', sprite: 'sp_merchant', text: '어서 오세요! 천천히 보세요.', goods: [
          { kind: 'item', id: 'it_potion', price: 15 }, { kind: 'item', id: 'it_sharp', price: 30 }, { kind: 'item', id: 'it_fire', price: 40 }, { kind: 'item', id: 'it_light', price: 60 },
          { kind: 'card', id: 'c_trap', price: 35 }, { kind: 'card', id: 'c_summon', price: 70 }, { kind: 'card', id: 'c_swarm', price: 45 }, { kind: 'item', id: 'it_sword', price: 60 }, { kind: 'item', id: 'it_ring', price: 80 }, { kind: 'item', id: 'it_thorn', price: 70 }, { kind: 'item', id: 'it_hourglass', price: 120 }, { kind: 'card', id: 'c_hook', price: 40 }, { kind: 'item', id: 'it_pack', price: 45, stock: 2, off: 20 }, { kind: 'item', id: 'it_drum', price: 90 }],
          buys: true, rate: 50, healPrice: 10, removePrice: 0, pick: 0 }, // 팔기 탭(반값에 사 줌), 금 10에 체력 회복. goods 의 stock 은 살 수 있는 개수(0이면 무제한)
        { type: 'npc', x: 5, y: 4, name: '대장장이', sprite: 'sp_smith', text: '뭘 손봐 줄까?', pages: [{ cond: { t: 'none' }, text: '뭘 손봐 줄까? 카드를 벼리고, 합치고, 주문서를 붙여 주지.', choices: [
          { label: '강화·합성·인챈트', acts: [{ a: 'forge' }] }, { label: '카드 없애기 (금 30)', acts: [{ a: 'removeCard', n: 30 }] }, { label: '그만두기', acts: [] }] }] },
        { type: 'portal', x: 10, y: 1, toMap: 'm_cave', tx: 1, ty: 1 },
        { type: 'npc', x: 2, y: 11, name: '보물상자', sprite: 'sp_chest', dlg: { cast: 'off' }, text: '상자를 열었다!', pages: [{ cond: { t: 'none' }, text: '상자를 열었다!', acts: [{ a: 'gold', n: 25 }, { a: 'item', k: 'it_fire', n: 1 }, { a: 'item', k: 'it_armor', n: 1 }, { a: 'remove' }] }] },
        { type: 'unit', x: 6, y: 8, char: 'ch_ally' },
        { type: 'unit', x: 11, y: 8, char: 'ch_slime' }, { type: 'unit', x: 12, y: 6, char: 'ch_slime' },
        { type: 'unit', x: 16, y: 3, char: 'ch_goblin' }, { type: 'unit', x: 17, y: 9, char: 'ch_pslime' },
        { type: 'portal', x: 1, y: 12, toMap: 'm_nest', tx: 1, ty: 4 },
        { type: 'npc', x: 2, y: 12, name: '낡은 팻말', sprite: '', dlg: { cast: 'off' }, text: '← 슬라임 굴. 둥지를 부수지 않으면 슬라임이 끝없이 나온다.' },
        { type: 'portal', x: 20, y: 7, toMap: 'm_ruin', tx: 1, ty: 5, cond: { t: 'sw', k: '유적 문' }, lockText: '문이 잠겨 있다. 마을 어르신과 이야기해 보자.' });
    });
    const ruin = mkMap('m_ruin', '무너진 유적', 16, 11, 'tl_stone', (m, set, rect) => {
      rect(0, 0, 15, 0, 'tl_wall'); rect(0, 10, 15, 10, 'tl_wall'); rect(0, 0, 0, 10, 'tl_wall'); rect(15, 0, 15, 10, 'tl_wall');
      rect(5, 1, 5, 3, 'tl_wall'); rect(5, 7, 5, 9, 'tl_wall'); rect(9, 4, 9, 6, 'tl_wall');
      rect(11, 2, 14, 8, null, 1); rect(12, 3, 14, 7, null, 2);
      m.clearGoal = true; m.bgm = 'bgm_battle'; m.waypoint = true; m.intro = 'dl_ruin'; m.introOnce = true; // 처음 들어올 때 한 번 나오는 대화
      m.objects.push({ type: 'start', x: 1, y: 5 }, { type: 'portal', x: 1, y: 8, toMap: 'm_forest', tx: 19, ty: 7 },
        { type: 'trigger', x: 1, y: 5, name: '', auto: 'enter', once: true, pages: [{ cond: { t: 'none' }, text: '', choices: [], acts: [{ a: 'cam', k: 'to', x: 13, y: 5 }, { a: 'wait', n: 500 }, { a: 'shake', n: 400 }, { a: 'say', name: '왕슬라임', text: '부글… 부글부글…!' }, { a: 'cam', k: 'back' }, { a: 'say', name: '', text: '유적의 주인이 이쪽을 노려본다. 높은 곳에서 때리면 피해가 늘고, 절벽으로 밀면 떨어뜨릴 수 있다.' }] }] },
        { type: 'trap', x: 3, y: 5, trap: 'tr_floor' }, { type: 'trap', x: 7, y: 5, trap: 'tr_floor' },
        { type: 'unit', x: 7, y: 3, char: 'ch_goblin' }, { type: 'unit', x: 7, y: 7, char: 'ch_pslime' }, { type: 'unit', x: 13, y: 5, char: 'ch_boss' },
        { type: 'npc', x: 2, y: 2, name: '낡은 표지판', sprite: '', dlg: { cast: 'off' }, text: '바닥의 가시를 조심할 것. 이 맵의 적을 모두 쓰러뜨리면 승리.' });
    });
    const cave = mkMap('m_cave', '수상한 동굴', 26, 15, 'tl_wall', (m) => {
      m.bgm = 'bgm_battle';
      m.gen = { live: true, rooms: 6, floor: 'tl_stone', wall: 'tl_wall', enemies: ['ch_slime', 'ch_pslime', 'ch_goblin'], enemyCount: 5, traps: ['tr_floor'], trapCount: 3, chestGold: 30, chestSprite: 'sp_chest', exitMap: '', exitX: 1, exitY: 1, backMap: 'm_forest', backX: 10, backY: 2 };
      m.objects.push({ type: 'start', x: 1, y: 1 });
    });
    // 스포너·통로·아티팩트·적 행동 규칙을 보여 주는 맵
    const nest = mkMap('m_nest', '슬라임 굴', 22, 9, 'tl_stone', (m, set, rect) => {
      rect(0, 0, 21, 0, 'tl_wall'); rect(0, 8, 21, 8, 'tl_wall'); rect(0, 0, 0, 8, 'tl_wall'); rect(21, 0, 21, 8, 'tl_wall');
      rect(5, 1, 5, 7, 'tl_wall'); set(5, 4, 'tl_stone');
      rect(10, 1, 15, 7, 'tl_wall'); // 가운데 방과 보물 방 사이는 통째로 벽. 둥지를 부수면 4번째 줄이 뚫린다
      m.bgm = 'bgm_battle';
      m.objects.push({ type: 'start', x: 1, y: 4 }, { type: 'portal', x: 1, y: 1, toMap: 'm_forest', tx: 1, ty: 11 },
        // 부술 수 있는 스포너: 전투 중 2턴마다, 탐험 중 5걸음마다 슬라임이 나온다 (동시에 2마리, 모두 5마리)
        { type: 'spawner', x: 8, y: 2, name: '슬라임 둥지', sprite: '', style: 'nest', color: '#38b764', chars: ['ch_slime'], every: 2, steps: 5, range: 7, max: 2, total: 5, radius: 2,
          grow: 20, growAtk: 0, breakable: true, hp: 12, gold: 15, exp: 10, aggro: 3, sw: '둥지 파괴', killKids: false, vanish: false, loot: true },
        // 부술 수 없는 스포너: 독 슬라임 2마리를 내보내면 스스로 사라진다
        { type: 'spawner', x: 8, y: 6, name: '차원의 틈', sprite: '', style: 'portal', color: '#b455ff', chars: ['ch_pslime'], every: 4, steps: 0, range: 0, max: 1, total: 2, radius: 2,
          breakable: false, hp: 1, gold: 0, exp: 0, sw: '', killKids: false, vanish: true, loot: false },
        // 통로: 부술 수 있는 스포너가 다 없어지면 벽 6칸이 돌바닥으로 바뀐다
        { type: 'gate', x: 10, y: 4, w: 6, h: 1, tile: 'tl_stone', height: '', keepDeco: false, cam: true, effect: 'fx_burst', sound: '', cond: { t: 'spawners', k: '' }, text: '둥지가 무너지자 벽이 갈라져 길이 생겼다!' },
        { type: 'unit', x: 19, y: 4, char: 'ch_shaman' },
        { type: 'npc', x: 19, y: 1, name: '보물상자', sprite: 'sp_chest', dlg: { cast: 'off' }, text: '상자를 열었다!', pages: [{ cond: { t: 'none' }, text: '상자를 열었다! 아티팩트가 들어 있다.', acts: [{ a: 'gold', n: 40 }, { a: 'remove' }, { a: 'relicPick', n: 3 }] }] },
        { type: 'npc', x: 3, y: 2, name: '낡은 표지판', sprite: '', dlg: { cast: 'off' }, text: '초록 둥지는 때려서 부술 수 있다. 보라색 틈은 부술 수 없지만 두 마리를 내보내면 닫힌다.\n머리 위 숫자는 다음 적이 나올 때까지 남은 턴이다.' });
    });
    const snd = (id, name, wave, f0, f1, dur, vol) => ({ id, name, wave, f0, f1, dur, vol });

    return {
      format: 3, name: '샘플 모험',
      settings: { startMap: 'm_forest', playerChar: 'ch_hero', handSize: 5, panelColor: '#1c2238', accentColor: '#e0b84a', startGold: 20, maxSummons: 3, enchantSlots: 3, upgradeCost: 20, deckMin: 5, deckMax: 30, showIntent: true, defaultDiff: 1, difficulties: [{ name: '쉬움', hp: 80, dmg: 70 }, { name: '보통', hp: 100, dmg: 100 }, { name: '어려움', hp: 130, dmg: 130 }], heightBonus: 1, fallDamage: 3, redraws: 1, battleItems: 1, expBase: 20, lvHp: 3, detectRange: 1, removeEnchantCost: 10, forgeOnly: false,
        dialog: { bg: 'keep', color: '#10121c', sprite: '', fit: 'cover', time: 'stop', cast: true, hero: true },
        titleBgm: 'bgm_title', fieldBgm: 'bgm_field', battleBgm: 'bgm_battle',
        sfx: { step: 's_step', card: 's_card', hit: 's_hit', block: 's_block', heal: 's_heal', die: 's_die', coin: 's_coin', click: 's_click', quest: 's_quest', trap: 's_trap', summon: 's_summon', battle: 's_battle', win: 's_win', lose: 's_lose', door: 's_door' } },
      screens: {
        title: { text: '카드와 픽셀의 모험', sub: '카드로 범위를 노려 싸우는 턴제 전략 RPG', bg: '#141a2e', bgSprite: 't_stone', color: '#ffd75e', startLabel: '새로 시작' },
        win: { text: '승리!', sub: '유적의 주인을 쓰러뜨렸다.', bg: '#10241a', bgSprite: '', color: '#ffd75e' },
        lose: { text: '쓰러졌다…', sub: '덱을 다시 짜서 도전해 보자.', bg: '#241014', bgSprite: '', color: '#ff7a7a' }
      },
      palette: ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57', '#f4c9a0', '#b86f50', '#733e39', '#e43b44'],
      rarities: [
        { id: 'common', name: '기본', color: '#9aa3b8', weight: 60 }, { id: 'rare', name: '숙련', color: '#58a6ff', weight: 25 },
        { id: 'epic', name: '비전', color: '#c77dff', weight: 10 }, { id: 'legend', name: '비기', color: '#ffb347', weight: 5 }],
      // 상태 = 기믹. kind 가 trigger 이면 "언제(when) → 무엇(do)"을 직접 정한다
      statuses: [
        { id: 'st_burn', name: '화상', icon: 'ic_burn', kind: 'dot', desc: '턴이 시작될 때 수치만큼 피해, 그 뒤 1 감소' },
        { id: 'st_poison', name: '독', icon: 'ic_dot', kind: 'dot', desc: '턴이 시작될 때 수치만큼 피해, 그 뒤 1 감소' },
        { id: 'st_stun', name: '기절', icon: 'ic_stun', kind: 'stun', desc: '수치만큼의 턴 동안 행동하지 못한다' },
        { id: 'st_power', name: '힘', icon: 'ic_power', kind: 'power', desc: '주는 피해가 수치만큼 늘어난다. 턴마다 1 감소' },
        { id: 'st_bleed', name: '출혈', icon: 'ic_blood', kind: 'trigger', when: 'turnStart', do: 'hurtSelf', fixed: 1, decay: 'turn', desc: '턴마다 1 피해. 수치는 남은 턴 수' },
        { id: 'st_thorn', name: '가시', icon: 'ic_thorn', kind: 'trigger', when: 'move', do: 'hurtSelf', fixed: 0, decay: 'turn', desc: '한 칸 움직일 때마다 수치만큼 피해. 턴마다 1 감소' },
        { id: 'st_venom', name: '독칼', icon: 'ic_blade', kind: 'trigger', when: 'attack', do: 'hurtFoe', fixed: 0, decay: 'turn', desc: '공격이 맞을 때마다 그 적에게 수치만큼 추가 피해. 턴마다 1 감소' },
        { id: 'st_root', name: '속박', icon: 'ic_root', kind: 'root', desc: '수치만큼의 턴 동안 움직이지 못한다 (카드는 쓸 수 있다)' },
        { id: 'st_ember', name: '불씨', icon: 'ic_ember', kind: 'trigger', when: 'expire', do: 'burst', fixed: 3, decay: 'turn', desc: '수치가 다 줄어 사라질 때 폭발해 주변 한 칸 모두에게 3 피해' },
        { id: 'st_deathburst', name: '폭발하는 몸', icon: 'ic_burn', kind: 'trigger', when: 'death', do: 'burst', fixed: 4, decay: 'none', hide: true, desc: '쓰러질 때 주변 한 칸 모두에게 4 피해 (소환수 패시브)' },
        { id: 'st_rage', name: '궁지', icon: 'ic_power', kind: 'power', cond: 'hpLow', decay: 'none', desc: '체력이 절반 이하일 때만 주는 피해가 수치만큼 늘어난다' },
        { id: 'st_counter', name: '반격', icon: 'ic_counter', kind: 'trigger', when: 'hurt', do: 'hurtFoe', fixed: 0, decay: 'use', desc: '맞으면 때린 상대에게 수치만큼 피해. 발동할 때마다 1 감소' }],
      traps: [
        { id: 'tr_spike', name: '가시 덫', sprite: 'sp_spike', when: 'enter', who: 'foe', effects: [{ type: 'damage', n: 5 }], uses: 2, hp: 6, turns: 0, hidden: false },
        { id: 'tr_snare', name: '올가미', sprite: 'sp_snare', when: 'enter', who: 'foe', effects: [{ type: 'status', n: 1, status: 'st_stun' }], uses: 1, hp: 0, turns: 0, hidden: true },
        { id: 'tr_bomb', name: '폭탄', sprite: 'sp_bomb', when: 'enter', who: 'foe', effects: [{ type: 'damage', n: 7 }], uses: 1, hp: 3, turns: 0, hidden: false, radius: 1, effect: 'fx_burst' },
        { id: 'tr_root', name: '덩굴 덫', sprite: 'sp_snare', when: 'enter', who: 'foe', effects: [{ type: 'status', n: 2, status: 'st_root' }], uses: 1, hp: 0, turns: 0, hidden: true },
        { id: 'tr_floor', name: '바닥 가시', sprite: 'sp_spike', when: 'enter', who: 'any', effects: [{ type: 'damage', n: 3 }], uses: 0, hp: 0, turns: 0, hidden: false }],
      enchants: [
        { id: 'en_sharp', name: '예리함', color: '#9fd0ff', desc: '주 수치 +2', key: '', add: 2, cost: 0, max: 0, effects: [], keywords: [], upgradeTo: 'en_sharp2', need: 2 },
        { id: 'en_sharp2', name: '예리함 II', color: '#58a6ff', desc: '주 수치 +5', key: '', add: 5, cost: 0, max: 0, effects: [], keywords: [] },
        { id: 'en_fire', name: '화염', color: '#ef7d57', desc: '범위 안의 적에게 화상 1', key: '', add: 0, cost: 0, max: 0, effects: [{ type: 'status', n: 1, status: 'st_burn', target: 'foes' }], keywords: [] },
        { id: 'en_light', name: '가벼움', color: '#a7f070', desc: '코스트 -1 (한 번만)', key: '', add: 0, cost: -1, max: 1, effects: [], keywords: [] }],
      recipes: [{ a: 'c_slash', b: 'c_stab', c: '', result: 'c_great' }, { a: 'c_fire', b: 'c_spin', c: '', result: 'c_inferno' }, { a: 'c_slash', b: 'c_stab', c: 'c_combo', result: 'c_final' }, { rule: true, rarity: 'common', n: 3, resultRarity: 'rare' }],
      elements: [{ id: 'el_fire', name: '불', color: '#ef7d57', strong: ['el_grass'] }, { id: 'el_water', name: '물', color: '#41a6f6', strong: ['el_fire'] }, { id: 'el_grass', name: '풀', color: '#38b764', strong: ['el_water'] }],
      items: [
        { id: 'it_potion', name: '회복 물약', icon: 'sp_potion', kind: 'heal', value: 12, price: 15, desc: '체력을 12 회복한다' },
        { id: 'it_sharp', name: '예리함의 주문서', icon: 'sp_scroll', kind: 'enchant', enchant: 'en_sharp', price: 30, desc: '카드에 붙이면 주 수치 +2. 여러 번 겹칠 수 있다' },
        { id: 'it_fire', name: '화염의 주문서', icon: 'sp_scroll', kind: 'enchant', enchant: 'en_fire', price: 40, desc: '카드에 붙이면 범위 안의 적에게 화상 1' },
        { id: 'it_light', name: '가벼움의 주문서', icon: 'sp_scroll', kind: 'enchant', enchant: 'en_light', price: 60, desc: '카드에 붙이면 코스트 -1 (카드마다 한 번)' },
        { id: 'it_sharp2', name: '예리함 II의 주문서', icon: 'sp_scroll', kind: 'enchant', enchant: 'en_sharp2', price: 90, desc: '카드에 붙이면 주 수치 +5. 예리함 주문서 2장을 가방에서 합쳐도 만들어진다' },
        { id: 'it_ring', name: '힘의 반지', icon: 'sp_ring', kind: 'relic', price: 80, bonus: { dmg: 1 }, status: '', n: 1, trigs: [], desc: '끼고 있으면 힘이 솟는다' },
        { id: 'it_hourglass', name: '모래시계', icon: 'sp_ring', kind: 'relic', price: 120, bonus: { hand: 1 }, status: '', n: 1, trigs: [], desc: '시간이 조금 느리게 흐른다' },
        // 발동 효과(trigs)가 있는 아티팩트: "언제 → 무엇". every 는 "N번째마다"
        { id: 'it_drum', name: '전투 북', icon: 'sp_shield', kind: 'relic', price: 90, bonus: {}, status: '', n: 1, trigs: [{ when: 'battleStart', every: 1, do: 'status', status: 'st_power', n: 2 }], desc: '전투가 시작되면 힘이 솟는다' },
        { id: 'it_fang', name: '흡혈 송곳니', icon: 'sp_bite', kind: 'relic', price: 90, bonus: {}, status: '', n: 1, trigs: [{ when: 'kill', every: 1, do: 'heal', n: 2 }], desc: '쓰러진 적의 기운을 빨아들인다' },
        { id: 'it_gear', name: '태엽 심장', icon: 'sp_ring', kind: 'relic', price: 110, bonus: {}, status: '', n: 1, trigs: [{ when: 'play', every: 3, do: 'energy', n: 1 }], desc: '카드를 쓸수록 태엽이 감긴다' },
        { id: 'it_coin', name: '행운의 동전', icon: 'sp_key', kind: 'relic', price: 70, bonus: {}, status: '', n: 1, trigs: [{ when: 'win', every: 1, do: 'gold', n: 5 }, { when: 'step', every: 20, do: 'gold', n: 1 }], desc: '걸을 때도 이길 때도 금이 굴러 들어온다' },
        { id: 'it_sword', name: '강철 검', icon: 'sp_sword', kind: 'equip', slot: 'weapon', price: 60, bonus: { dmg: 1 }, status: '', n: 1, desc: '무기. 주는 피해 +1' },
        { id: 'it_armor', name: '가죽 갑옷', icon: 'sp_armor', kind: 'equip', slot: 'armor', price: 50, bonus: { maxHp: 6, block: 1 }, status: '', n: 1, desc: '방어구. 최대 체력 +6, 턴 시작 방어 +1' },
        { id: 'it_thorn', name: '가시 부적', icon: 'sp_ring', kind: 'equip', slot: 'acc', price: 70, bonus: {}, status: 'st_counter', n: 2, desc: '장신구. 전투 시작 시 반격 2' },
        { id: 'it_pack', name: '카드 팩', icon: 'sp_scroll', kind: 'pack', count: 3, rarity: '', price: 45, desc: '열면 등급 확률에 따라 카드 3장이 나온다' },
        { id: 'it_key', name: '낡은 열쇠', icon: 'sp_key', kind: 'key', price: 0, desc: '어딘가의 문을 여는 열쇠. 이벤트 조건에 쓴다' }],
      quests: [
        { id: 'q_slime', name: '슬라임 퇴치', desc: '숲길의 슬라임 두 마리를 잡고 마을 어르신에게 돌아가자.', goal: { t: 'kill', k: 'ch_slime', n: 2 }, reward: { gold: 30, exp: 10, item: 'it_sharp', card: '' }, auto: false }],
      sounds: [
        snd('s_step', '발걸음', 'noise', 500, 300, 0.04, 0.12), snd('s_card', '카드 쓰기', 'triangle', 520, 880, 0.08, 0.3), snd('s_hit', '타격', 'noise', 1400, 300, 0.12, 0.45),
        snd('s_block', '막기', 'square', 180, 120, 0.08, 0.25), snd('s_heal', '회복', 'sine', 520, 1040, 0.25, 0.35), snd('s_die', '쓰러짐', 'sawtooth', 300, 50, 0.35, 0.35),
        snd('s_coin', '동전', 'square', 1200, 1800, 0.12, 0.22), snd('s_click', '딸깍', 'square', 700, 0, 0.03, 0.15), snd('s_quest', '알림', 'triangle', 660, 1320, 0.3, 0.35),
        snd('s_trap', '덫', 'sawtooth', 900, 200, 0.15, 0.3), snd('s_summon', '소환', 'sine', 300, 1200, 0.35, 0.35), snd('s_battle', '전투 시작', 'sawtooth', 200, 600, 0.3, 0.3),
        snd('s_win', '승리', 'square', 523, 1046, 0.6, 0.3), snd('s_lose', '패배', 'sawtooth', 300, 80, 0.8, 0.3), snd('s_door', '문', 'triangle', 200, 400, 0.2, 0.3)],
      music: [
        { id: 'bgm_title', name: '제목', bpm: 96, wave: 'triangle', vol: 0.22, tracks: ['E4 - G4 - B4 - G4 - D4 - F#4 - A4 - F#4 - C4 - E4 - G4 - E4 - D4 - - - . . . .', 'E2 - - - E2 - - - D2 - - - D2 - - - C2 - - - C2 - - - D2 - - - D2 - - -'] },
        { id: 'bgm_field', name: '숲길', bpm: 120, wave: 'square', vol: 0.16, tracks: ['C4 E4 G4 E4 A4 - G4 - F4 A4 C5 A4 G4 - . . E4 G4 C5 G4 D5 - C5 - B4 G4 D4 G4 C4 - . .', 'C2 - G2 - A2 - E2 - F2 - C2 - G2 - G2 - C2 - G2 - D2 - A2 - G2 - D2 - C2 - C2 -'] },
        { id: 'bgm_battle', name: '전투', bpm: 150, wave: 'sawtooth', vol: 0.14, tracks: ['A3 A3 C4 A3 E4 - D4 C4 A3 A3 C4 A3 G4 - E4 D4 F3 F3 A3 F3 C4 - A3 F3 G3 G3 B3 G3 D4 - B3 G3', 'A1 - A1 - A1 - A1 - A1 - A1 - A1 - A1 - F1 - F1 - F1 - F1 - G1 - G1 - G1 - G1 -'] }],
      tiles: [
        { id: 'tl_grass', name: '풀밭', sprite: 't_grass', color: '#3e8948', walk: true, tall: 0 },
        { id: 'tl_path', name: '흙길', sprite: 't_path', color: '#b8875a', walk: true, tall: 0, edge: true, edgeColor: '#8f563b' },
        { id: 'tl_stone', name: '돌바닥', sprite: 't_stone', color: '#5a6988', walk: true, tall: 0 },
        { id: 'tl_wall', name: '벽', sprite: 't_wall', front: 't_wall_f', color: '#333c57', walk: false, tall: 0 },
        { id: 'tl_water', name: '물', sprite: 't_water', color: '#0099db', walk: false, tall: 0, edge: true, edgeColor: '#0f5f8a' },
        { id: 'tl_tree', name: '나무', sprite: 't_tree', color: '#265c42', walk: false, tall: 0 },
        { id: 'tl_flower', name: '꽃 (장식)', sprite: 't_flower', color: '#ffcd75', walk: true, tall: 0 },
        { id: 'tl_fence', name: '울타리 (장식)', sprite: 't_fence', color: '#8f563b', walk: false, tall: 0 },
        { id: 'tl_roof', name: '지붕 (집)', sprite: 't_roof', front: 't_house_f', color: '#b13e53', walk: false, tall: 0 },
        { id: 'tl_door', name: '문 (장식)', sprite: 't_door', color: '#8f563b', walk: false, tall: 0, layer: 'deco' }],
      sprites,
      glyphs: [
        Object.assign(art('g_heart', '하트', 'glyph', { r: '#e43b44', w: '#ffb3a7' }, ['.rr...rr.', 'rwrr.rrrr', 'rwrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....']), { key: ':하트:', tint: false }),
        Object.assign(art('g_sword', '검', 'glyph', { w: '#f4f4f4', y: '#ffcd75' }, ['.......ww', '......ww.', '.....ww..', '....ww...', 'y..ww....', '.yww.....', '.yy......', 'y..y.....']), { key: ':검:', tint: false }),
        Object.assign(art('g_coin', '금화', 'glyph', { y: '#ffcd75', o: '#b86f50' }, ['..yyyy...', '.yyooyy..', 'yyoyyyyy.', 'yyoyyyyy.', 'yyoyyyyy.', 'yyoyyyyy.', '.yyooyy..', '..yyyy...']), { key: ':금:', tint: false })
      ],
      effects: [
        { id: 'fx_slash', name: '베기', kind: 'attack', frames: ['fx_slash0', 'fx_slash1', 'fx_slash2'], frameMs: 60, shake: false, flash: '', sound: '' },
        { id: 'fx_burst', name: '폭발', kind: 'attack', frames: ['fx_burst0', 'fx_burst1', 'fx_burst2'], frameMs: 70, shake: true, flash: '#ffcd75', sound: '' },
        { id: 'fx_heal', name: '반짝임', kind: 'buff', frames: ['fx_heal0', 'fx_heal1', 'fx_heal2'], frameMs: 90, shake: false, flash: '', sound: '' }],
      chars: [
        { id: 'ch_hero', name: '주인공', side: 'player', sprite: 'sp_hero', walkSprite: 'sp_hero_walk', attackSprite: 'sp_hero_atk', spriteBack: 'sp_hero_back', walkBack: 'sp_hero_backwalk', hp: 30, move: 3, energy: 3, aggro: 4, deck: [{ card: 'c_slash', n: 3 }, { card: 'c_stab', n: 2 }, { card: 'c_guard', n: 3 }, { card: 'c_roll', n: 1 }, { card: 'c_combo', n: 1 }, { card: 'c_trap', n: 1 }, { card: 'c_bleed', n: 1 }] },
        { id: 'ch_ally', name: '동료 기사', side: 'ally', sprite: 'sp_ally', walkSprite: 'sp_ally_walk', attackSprite: 'sp_ally_atk', hp: 18, move: 3, energy: 1, aggro: 4, ai: 'rush', follow: true, deck: [{ card: 'c_slash', n: 1 }] },
        { id: 'ch_spirit', name: '불 정령', side: 'summon', sprite: 'sp_spirit', hp: 8, move: 3, energy: 1, ai: 'rush', life: 4, element: 'el_fire', passives: [{ status: 'st_deathburst', n: 1 }], deck: [{ card: 'e_bite', n: 1 }] },
        { id: 'ch_slime', name: '슬라임', side: 'enemy', sprite: 'sp_slime', hp: 8, hpMax: 12, move: 2, energy: 1, aggro: 3, ai: 'rush', gold: 6, goldMax: 10, exp: 6, element: 'el_grass', deck: [{ card: 'e_bite', n: 1 }] }, // 체력 8~12, 금 6~10 사이에서 마리마다 다르게
        { id: 'ch_pslime', name: '독 슬라임', side: 'enemy', sprite: 'sp_pslime', hp: 9, move: 2, energy: 1, aggro: 3, ai: 'flee', gold: 10, exp: 8, element: 'el_water', deck: [{ card: 'e_sting', n: 1 }] },
        { id: 'ch_goblin', name: '고블린', side: 'enemy', sprite: 'sp_goblin', walkSprite: 'sp_goblin_walk', hp: 8, move: 2, energy: 1, aggro: 5, ai: 'ranged', gold: 12, exp: 8, deck: [{ card: 'e_rock', n: 1 }] },
        // 행동 규칙(rules): 위에서부터 처음 맞는 것 하나. 맞는 것이 없으면 "행동 방식"(ai)대로. roam 은 탐험 중 움직임
        { id: 'ch_shaman', name: '고블린 주술사', side: 'enemy', sprite: 'sp_goblin', walkSprite: 'sp_goblin_walk', hp: 12, hpMax: 16, atk: 0, atkMax: 1, guard: 0, guardMax: 2, move: 2, energy: 2, aggro: 4, ai: 'ranged', gold: 15, goldMax: 25, exp: 12, roam: 'paceV', relicDrop: true,
          rules: [{ if: 'hpLE', n: 35, do: 'flee', text: '히익!' }, { if: 'every', n: 3, do: 'card', card: 'e_call', text: '나와라, 슬라임!' }, { if: 'distLE', n: 1, do: 'card', card: 'e_sting' }],
          deck: [{ card: 'e_rock', n: 1 }, { card: 'e_sting', n: 1 }] },
        { id: 'ch_boss', name: '왕슬라임', side: 'enemy', sprite: 'sp_boss', hp: 34, move: 2, energy: 2, aggro: 5, ai: 'guard', gold: 60, exp: 40, element: 'el_fire', passives: [{ status: 'st_rage', n: 2 }],
          phases: [{ at: 50, text: '왕슬라임이 날뛰기 시작했다!', status: 'st_power', n: 2, heal: 0, ai: 'rush', summon: 'ch_slime', deck: [{ card: 'e_slam', n: 1 }, { card: 'e_bite', n: 1 }] }],
          deck: [{ card: 'e_slam', n: 1 }, { card: 'e_bite', n: 1 }, { card: 'e_call', n: 1 }] }],
      cards,
      maps: [forest, ruin, cave, nest],
      // 대화 장면: 배경·시간·인물·대사를 묶은 한 편의 대화. NPC 이벤트 명령 "대화 장면 재생", 맵의 "입장대화", 코드 api.playDialog 로 튼다.
      //  bg: sprite(배경 그림) · color(단색) · keep(배경 없이 대화 직전 화면 그대로) / time: stop(대화 중 게임 시간 멈춤) · flow(흐름)
      dialogs: [
        { id: 'dl_request', name: '어르신의 부탁', bg: 'sprite', color: '#141a2e', sprite: 'bg_forest', fit: 'cover', time: 'stop', cast: '', lines: [
          { who: '', text: '마을 어르신은 숲 어귀를 바라보며 이야기를 시작했다.' },
          { who: '*', name: '마을 어르신', sprite: 'sp_elder', side: 'right', text: '예전에는 이 길로 아이들도 다녔다네.\n슬라임이 늘고부터는 아무도 못 지나가.' },
          { who: 'ch_hero', side: 'left', text: '두 마리만 잡으면 되는 거죠? 금방 다녀올게요.' },
          { who: '*', name: '마을 어르신', sprite: 'sp_elder', side: 'right', text: '고맙네. 조심해서 다녀오게. :하트:' }] },
        { id: 'dl_ruin', name: '유적에 들어서며', bg: 'keep', color: '#10121c', sprite: '', fit: 'cover', time: 'flow', cast: '', lines: [
          { who: 'ch_hero', side: 'left', text: '여기가 유적인가… 바닥에 가시가 보인다. 조심해서 가자.' }] }],
      scripts: [
        { name: '기본 규칙', enabled: true, code: [
          '// 여기에 자바스크립트로 게임 규칙을 덧붙일 수 있습니다.',
          '// on(이벤트, 함수) 로 끼어들고, api 로 게임을 조작합니다. 오른쪽 설명서를 참고하세요.',
          '',
          "on('battleStart', (e) => {",
          "  log('전투가 시작됐다. 적 ' + e.battle.units.filter(u => u.side === 'enemy').length + '마리');",
          '});',
          '',
          '// 예: 적을 쓰러뜨릴 때마다 체력 1 회복',
          "on('unitDied', (e) => {",
          "  if (e.unit.side === 'enemy') api.heal(api.player(), 1);",
          '});', ''].join('\n') },
        { name: '산만함 (아이디어 노트)', enabled: false, code: [
          '// 아이디어 노트 "ADHD?" 메모를 규칙으로 옮겨 본 예시입니다. (해석이 다르면 고쳐 쓰세요)',
          '//  1) 같은 종류의 카드를 연달아 쓸 수 없다',
          '//  2) 턴마다 손에 든 공격 카드 2장에 무작위 수치(1~3)만큼 추가 보정',
          '//  3) 보정받은 카드를 안 쓰고 턴을 넘기면, 한 턴 쉬고(쿨) 다시 배정',
          '// 왼쪽 목록의 체크를 켜면 적용됩니다.',
          'let lastType = null, cool = 0, boosted = [];',
          '',
          "on('battleStart', () => { lastType = null; cool = 0; boosted = []; });",
          '',
          "on('turnStart', (e) => {",
          '  if (e.unit !== api.player()) return;',
          '  lastType = null;',
          '  api.deck().forEach(c => { c.bonus = {}; });',
          "  if (cool > 0) { cool--; api.toast('집중이 돌아오는 중…'); return; }",
          "  boosted = api.hand().filter(c => c.def.type === 'attack' && c.def.values.length).slice(0, 2);",
          '  boosted.forEach(c => { c.bonus[c.def.values[0].k] = api.rand(1, 3); });',
          '});',
          '',
          "on('beforeCardPlay', (e) => {",
          '  if (e.unit !== api.player()) return;',
          "  if (lastType === e.def.type) e.cancel = '같은 종류의 카드는 연달아 쓸 수 없다!';",
          '});',
          '',
          "on('cardPlayed', (e) => {",
          '  if (e.unit !== api.player()) return;',
          '  lastType = e.def.type;',
          '  boosted = boosted.filter(c => c !== e.card);',
          '});',
          '',
          "on('turnEnd', (e) => {",
          '  if (e.unit !== api.player()) return;',
          "  if (boosted.length) { cool = 1; api.toast('보정받은 카드를 쓰지 않았다. 한 턴 쉰다'); }",
          '  boosted = [];',
          '});', ''].join('\n') }
      ]
    };
  };

  /* ---------- 샘플 덧붙임: 방(룸) 방식 스테이지 "시험의 탑", 보상 규칙, 카드 디자인, 동료 연계, 난간·책장(이동 방향·가림) ---------- */
  const sample0 = CE.sampleProject;
  CE.sampleProject = function () {
    const P = sample0();
    const K = '#1a1c2c', FD = '시험의 탑';
    // 그림: 레버, 모닥불, 난간(앞 장식), 책장(세로로 긴 그림)
    P.sprites.push(
      art('sp_lever', '레버', 'char', { k: K, g: '#8b9bb4', r: '#e43b44', b: '#5a6988' }, [
        '................', '................', '.........rr.....', '.........rr.....', '........gg......', '........gg......', '.......gg.......', '.......gg.......',
        '......gg........', '......gg........', '....kkkkkkkk....', '...kbbbbbbbbk...', '...kbbbbbbbbk...', '...kkkkkkkkkk...', '................', '................']),
      anim('sp_fire2', '모닥불', 'char', { k: K, o: '#ef7d57', y: '#ffcd75', b: '#8f563b' }, [[
        '................', '................', '................', '.......o........', '......oyo.......', '......oyo.......', '.....oyyyo......', '.....oyyyo......',
        '....ooyyyoo.....', '....oyyyyyo.....', '.....oyyyo......', '...bb.ooo.bb....', '....bbbbbbb.....', '...bb.....bb....', '................', '................'], [
        '................', '................', '........o.......', '.......oy.......', '.......oyo......', '......oyyo......', '.....oyyyo......', '.....oyyyyo.....',
        '....ooyyyoo.....', '....oyyyyyo.....', '.....oyyyo......', '...bb.ooo.bb....', '....bbbbbbb.....', '...bb.....bb....', '................', '................']], 220),
      gen('t_rail', '난간', 'tile', 16, 16, (x, y) => (y === 8 || y === 9 ? '#b8875a' : y > 9 && y < 15 && x % 5 === 2 ? '#8f563b' : y === 15 ? (x % 5 === 2 ? '#5a3a2a' : 0) : 0)),
      gen('t_shelf', '책장', 'tile', 16, 32, (x, y) => (x === 0 || x === 15 || y === 0 || y === 31 || y % 8 === 7 ? '#5a3a2a' : y % 8 > 1 && x > 1 && x < 14 ? ['#b13e53', '#3b5dc9', '#38b764', '#ffcd75', '#8b9bb4'][(x + (y >> 3) * 2) % 5] : '#8f563b')));
    P.tiles.forEach(t => { t.folder = ['tl_grass', 'tl_path', 'tl_water', 'tl_tree', 'tl_flower'].includes(t.id) ? '자연' : '건물'; });
    P.tiles.push(
      { id: 'tl_rail', name: '난간', folder: '가구', sprite: 't_rail', color: '#a57a4a', walk: true, tall: 0, pass: 4 },   // 아래쪽 변으로는 못 지나간다. 앞 장식 겹에 칠해 그 칸에 선 캐릭터의 다리를 가린다
      { id: 'tl_shelf', name: '책장', folder: '가구', sprite: 't_shelf', color: '#7a4a2a', walk: false, tall: 0 });        // 16×32: 위 칸까지 솟아 뒤에 선 캐릭터를 가린다
    // 카드 폴더 (보상 규칙이 폴더를 본다) + 흡혈·자해 카드
    const folders = { '깡딜': ['c_slash', 'c_stab', 'c_combo', 'c_arrow', 'c_push', 'c_fire', 'c_spin', 'c_bash', 'c_hook', 'c_wave'], '방어': ['c_guard', 'c_roll', 'c_heal', 'c_shout', 'c_counter'],
      '흡혈·자해': ['c_bleed', 'c_venom'], '덫·소환': ['c_vine', 'c_trap', 'c_snare', 'c_summon', 'c_rally', 'c_bomb', 'c_rootrap', 'c_ember', 'c_swarm', 'c_sacrifice'] };
    P.cards.forEach(c => { for (const f in folders) if (folders[f].includes(c.id) && c.folder === '기본') c.folder = f; });
    const adj = [[0, -1], [1, 0], [0, 1], [-1, 0]], ME = [[0, 0]];
    const mk = (id, name, rarity, cost, art2, values, text, effects, o) => Object.assign({ id, name, rarity, folder: '흡혈·자해', type: 'attack', cost, art: art2, values, text, effects, reach: adj, area: ME, rotate: true, effect: 'fx_slash', script: '', reward: true, keywords: [], upgrade: {}, maxLv: 3 }, o || {});
    P.cards.push(
      mk('c_leech', '피 빨기', 'rare', 1, 'sp_sword', [{ k: '피해', v: 6 }, { k: '회복', v: 3 }], '{피해} 피해를 주고 체력을 {회복} 회복한다', [{ type: 'damage', value: '피해', target: 'foes' }, { type: 'heal', value: '회복', target: 'self' }]),
      mk('c_reckless', '무모한 일격', 'rare', 1, 'sp_sword', [{ k: '피해', v: 13 }, { k: '대가', v: 3 }], '{피해} 피해. 나도 {대가} 피해를 받는다', [{ type: 'damage', value: '피해', target: 'foes' }, { type: 'damage', value: '대가', target: 'self' }]),
      mk('c_bloodpact', '피의 계약', 'epic', 0, 'sp_fire', [{ k: '대가', v: 4 }, { k: '행동력', v: 2 }, { k: '장수', v: 1 }], '체력 {대가}을 바쳐 행동력 {행동력}, 카드 {장수}장', [{ type: 'damage', value: '대가', target: 'self' }, { type: 'energy', value: '행동력' }, { type: 'draw', value: '장수' }], { type: 'skill', reach: ME, effect: 'fx_heal' }));
    P.rewardRules = [
      { id: 'rw_blood', name: '피의 갈증', if: 'lowKill', n: 20, m: 5, span: 'run', folders: ['흡혈·자해'], mult: 4, sure: true },
      { id: 'rw_guard', name: '철벽의 길', if: 'guardStyle', n: 40, m: 3, span: 'room', folders: ['방어'], mult: 3, sure: false },
      { id: 'rw_attack', name: '맹공', if: 'attackStyle', n: 80, m: 3, span: 'room', folders: ['깡딜'], mult: 3, sure: false }];
    // 카드 디자인: 등급마다 틀을 하나씩 둔다 → 카드 탭 "카드 디자인"에서 어느 등급이든 바로 고칠 수 있다.
    // 틀의 금속 색은 카드 종류를 따르고(공격 빨강 · 방어 파랑 · 이동 청록 · 보조 남보라 · 소환 주황 · 설치 초록), 등급이 오를수록 안쪽 장식 선·모서리 장식·이름 띠가 화려해진다. 비기는 종류와 상관없이 통째로 금테.
    // 틀에 쓰는 그림(코스트 보석·모서리 장식)도 픽셀아트에 넣어 둔다("카드 틀 · …") — 거기서 고치면 카드에 그대로 나온다 (넣지 않아도 같은 기본 그림으로 그려진다)
    CE.setCard(null);
    if (CE.cardArtDefaults) P.sprites.push(...CE.cardArtDefaults());
    const frame = (id, name, o) => { const st = Object.assign(CE.cardStyleDefaults(), { id, name }); for (const k in o) { if (st[k] && typeof st[k] === 'object') Object.assign(st[k], o[k]); else st[k] = o[k]; } return st; };
    P.cardStyles = [
      frame('cs_gold', '금테 (비기)', { border: '#e8a93c', corner: 'cf_corner_legend', trim: '#fff1a8', bg: '#21170c', cost: { sprite: 'cf_gem_gold' }, title: { band: '#4a3010', color: '#fff1c9' }, art: { line: '#120c06' }, text: { panel: '#2b1e0e', color: '#f4e3b8', num: '#ffffff' } }),
      frame('cs_common', '기본 틀', {}),
      frame('cs_rare', '숙련 틀', { corner: 'cf_corner_rare', trim: '#58a6ff', title: { band: '#1c2c56' } }),
      frame('cs_epic', '비전 틀', { corner: 'cf_corner_epic', trim: '#c77dff', bg: '#191631', title: { band: '#2c2056', color: '#f1e4ff' }, text: { panel: '#231c44' } })];
    P.rarities.forEach(r => { const id = r.id === 'legend' ? 'cs_gold' : 'cs_' + r.id; if (P.cardStyles.some(q => q.id === id)) r.style = id; });
    P.rarities.forEach(r => { if (!r.style) { const st = Object.assign(CE.cardStyleDefaults(), { id: 'cs_' + r.id, name: r.name + ' 틀' }); P.cardStyles.push(st); r.style = st.id; } });
    // 카드 대전(맵 없이 마주 보고 카드만)과 진행(갈림길). 제목 화면의 "카드 대전" 단추로 들어간다
    P.duels = [
      { id: 'du_slime', name: '슬라임 무리', foes: ['ch_slime', 'ch_slime'], allies: [], rank: '', bg: '', color: '#16202a', bgm: '', reward: 'card', gold: 5 },
      { id: 'du_poison', name: '독 늪의 슬라임', foes: ['ch_pslime', 'ch_slime'], allies: [], rank: '', bg: '', color: '#182416', bgm: '', reward: 'card', gold: 8 },
      { id: 'du_goblin', name: '고블린 패거리', foes: ['ch_goblin', 'ch_shaman'], allies: [], rank: 'elite', bg: '', color: '#261c16', bgm: '', reward: 'card', gold: 15 },
      { id: 'du_boss', name: '왕슬라임', foes: ['ch_boss'], allies: [], rank: 'boss', bg: '', color: '#241626', bgm: '', reward: 'card', gold: 30 }];
    P.runs = [{ id: 'rn_trial', name: '시험의 길', title: true, label: '카드 대전', start: 'nd_1', bgm: '', nodes: [
      { id: 'nd_1', name: '첫 상대', kind: 'duel', pool: ['du_slime'], next: ['nd_2a', 'nd_2b'], goods: [] },
      { id: 'nd_2a', name: '늪길', kind: 'duel', pool: ['du_poison'], next: ['nd_3'], goods: [] },
      { id: 'nd_2b', name: '산적길', kind: 'duel', pool: ['du_goblin'], next: ['nd_3'], goods: [] },
      { id: 'nd_3', name: '모닥불', kind: 'rest', heal: 40, pool: [], next: ['nd_4', 'nd_5'], goods: [] },
      { id: 'nd_4', name: '떠돌이 상인', kind: 'shop', pool: [], next: ['nd_5'], healPrice: 15, removePrice: 20, goods: P.cards.filter(c => c.reward !== false).slice(0, 3).map(c => ({ kind: 'card', id: c.id, price: 30, stock: 1 })) },
      { id: 'nd_5', name: '연습 상대', kind: 'pick', pool: ['du_slime', 'du_poison', 'du_goblin'], next: ['nd_6'], goods: [] },
      { id: 'nd_6', name: '왕슬라임', kind: 'duel', pool: ['du_boss'], next: [], goods: [] }] }];
    // 동료 연계: 평소에는 베기, 주인공이 공격 카드를 쓰면 찌르기로 거든다
    Object.assign(P.chars.find(c => c.id === 'ch_ally') || {}, { basic: 'c_slash', skill: 'c_stab', skillOn: 'attack', skillPer: 1 });

    // 방 만들기: 13×9, 벽으로 두른 돌바닥. 왼쪽에서 들어와 오른쪽 문(★ 다음 방)으로 나간다
    const W = 13, H = 9;
    const room = (id, name, kind, extra, fill) => {
      const m = { id, name, folder: FD, w: W, h: H, bg: '#0b0c12', bgm: 'bgm_field', cells: [], heights: new Array(W * H).fill(0), deco: new Array(W * H).fill(''), top: new Array(W * H).fill(''), roof: new Array(W * H).fill(''), pass: new Array(W * H).fill(0),
        objects: [{ type: 'start', x: 1, y: 4 }], clearGoal: false, room: Object.assign({ kind }, extra || {}) };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m.cells.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'tl_wall' : 'tl_stone');
      const door = (y) => m.objects.push({ type: 'portal', x: W - 2, y, toMap: '@next', tx: 1, ty: 1, cond: { t: 'room', k: '' }, lockText: '' });
      fill(m, door, (x, y, t, layer) => { m[layer || 'cells'][y * W + x] = t; });
      return m;
    };
    const unit = (char, x, y) => ({ type: 'unit', char, x, y });
    const npc = (x, y, name, sprite, text, acts) => ({ type: 'npc', x, y, name, sprite, dlg: { cast: 'off' }, text, pages: [{ cond: { t: 'none', k: '' }, text, choices: [], acts: acts || [] }] });
    P.maps.push(
      room('t_start', '탑 입구', 'start', null, (m, door) => {
        door(2); door(6);
        m.objects.push({ type: 'npc', x: 4, y: 3, name: '탑지기', sprite: 'sp_elder', text: '시험의 탑일세.', pages: [{ cond: { t: 'none', k: '' }, choices: [], acts: [], text: '시험의 탑일세. 방을 하나 해결하면 문이 열리고, 고른 문에 따라 다음 방이 달라진다네.\n문 위의 글자를 보게: 전투, 기믹, 휴식… 방 셋을 지나면 탑의 주인이 기다린다네.' },
          { cond: { t: 'none', k: '' }, choices: [], acts: [], text: '전투 중에 F 를 누르면 탐험 모드가 되네. 카드는 못 쓰지만 레버를 당기거나 열린 문으로 빠져나갈 수 있지.\n다만 한번 바꾸면 한동안 전투 모드로 못 돌아오니, 적을 다 잡을지 기믹을 풀지 잘 고르게.' }].slice(0, 1) },
          { type: 'npc', x: 4, y: 5, name: '안내판', sprite: '', dlg: { cast: 'off' }, text: '전투 중 F: 탐험 모드 ↔ 전투 모드.\n탐험 모드에서는 카드를 못 쓰는 대신 레버·상자를 누르고 열린 문으로 나갈 수 있다.\n한번 탐험 모드로 바꾸면 10턴 동안 전투 모드로 돌아오지 못한다.' });
      }),
      room('t_b1', '슬라임 방', 'battle', null, (m, door) => { door(2); door(6); m.objects.push(unit('ch_slime', 8, 3), unit('ch_slime', 9, 5)); }),
      room('t_b2', '투석꾼의 방', 'battle', null, (m, door, set) => { door(4); [[5, 2], [5, 3], [5, 5], [5, 6]].forEach(p => set(p[0], p[1], 'tl_wall')); m.objects.push(unit('ch_goblin', 9, 2), unit('ch_goblin', 9, 6), unit('ch_slime', 7, 4)); }),
      room('t_b3', '독 늪의 방', 'elite', { from: 2 }, (m, door, set) => { door(2); door(6); [[6, 3], [6, 4], [6, 5]].forEach(p => set(p[0], p[1], 'tl_water')); m.objects.push(unit('ch_pslime', 9, 3), unit('ch_pslime', 9, 5), unit('ch_slime', 8, 4)); }),
      room('t_p1', '레버의 방', 'puzzle', { sw: '탑 레버' }, (m, door, set) => {
        door(4);
        // 위쪽 단: 난간(앞 장식 + 아래쪽 변 막힘)으로 막혀 있어 왼쪽 끝 계단 자리로만 오르내린다. 책장은 뒤에 선 캐릭터를 가린다
        for (let x = 3; x <= 9; x++) set(x, 2, 'tl_rail', 'top');
        set(10, 1, 'tl_shelf', 'deco'); set(11, 1, 'tl_shelf', 'deco');
        m.objects.push(npc(9, 1, '레버', 'sp_lever', '레버를 당겼다. 덜컹! 문이 열리는 소리가 났다.', [{ a: 'sw', k: '탑 레버', on: true }, { a: 'remove' }]),
          unit('ch_slime', 6, 5), unit('ch_slime', 8, 6), unit('ch_goblin', 10, 6));
      }),
      room('t_p2', '발판의 방', 'puzzle', { sw: '탑 발판', solve: 'sw', mode: 'explore' }, (m, door) => {
        door(4);
        m.objects.push({ type: 'trigger', x: 6, y: 1, name: '', auto: 'step', once: true, dlg: { cast: 'off' }, pages: [{ cond: { t: 'none', k: '' }, text: '발판이 내려앉았다. 문이 열렸다!', choices: [], acts: [{ a: 'sw', k: '탑 발판', on: true }] }] },
          { type: 'trap', trap: (P.traps[0] || {}).id, x: 6, y: 3 }, { type: 'trap', trap: (P.traps[0] || {}).id, x: 5, y: 2 }, unit('ch_slime', 8, 6),
          { type: 'npc', x: 2, y: 2, name: '쪽지', sprite: '', dlg: { cast: 'off' }, text: '"위쪽 한가운데 바닥을 밟아라. 적은 잡지 않아도 된다."' });
      }),
      room('t_rest', '쉼터', 'rest', null, (m, door) => {
        door(2); door(6);
        m.objects.push({ type: 'npc', x: 6, y: 4, name: '모닥불', sprite: 'sp_fire2', dlg: { cast: 'off' }, text: '모닥불이 따뜻하다.', pages: [{ cond: { t: 'none', k: '' }, text: '모닥불 곁에서 쉬어 갈까?', acts: [], choices: [
          { label: '쉰다 (체력 모두 회복)', acts: [{ a: 'heal' }, { a: 'remove' }] }, { label: '카드를 하나 없앤다', acts: [{ a: 'remove' }, { a: 'removeCard', n: 0 }] }] }] });
      }),
      room('t_boss', '탑의 주인', 'boss', { solve: 'kill' }, (m, door) => { door(4); m.objects.push(unit('ch_shaman', 9, 4), unit('ch_goblin', 10, 2), unit('ch_slime', 8, 6)); }));
    if (!P.traps.length) P.maps.forEach(m => { m.objects = m.objects.filter(o => o.type !== 'trap' || o.trap); });
    P.stages = [{ id: 'stg_tower', name: '시험의 탑', folder: FD, start: 't_start', boss: 't_boss', length: 3, exit: 'm_forest' }];
    // 숲에 탑으로 가는 문: 시작 지점 가까운 빈 길 위
    const forest = P.maps.find(m => m.id === 'm_forest');
    if (forest) {
      const free = (x, y) => (P.tiles.find(t => t.id === forest.cells[y * forest.w + x]) || {}).walk !== false && !forest.deco[y * forest.w + x] && !forest.objects.some(o => o.x === x && o.y === y);
      const spot = [[3, 8], [2, 8], [4, 8], [5, 8], [3, 6], [5, 6]].find(p => free(p[0], p[1]));
      if (spot) forest.objects.push({ type: 'portal', x: spot[0], y: spot[1], toMap: 't_start', tx: 1, ty: 4 },
        { type: 'npc', x: spot[0] + 1, y: spot[1] + 1, name: '표지판', sprite: '', dlg: { cast: 'off' }, text: '← 시험의 탑\n방을 하나씩 깨며 올라가는 곳. 문을 고르면 다음 방이 정해진다.' });
    }
    return P;
  };

  /* ---------- 샘플 덧붙임: 진행 "등불 아래의 판 — 첫째 밤" (탁자 시점 · 전투 방식: 어둠 / 지형 / 유혹) ----------
     비 오는 밤 나루터 주막, 탈을 쓴 판주와 마주 앉아 패를 겨룬다. 대전의 view·dealer·modes 와 진행의 view 는 runtime/table.js · runtime/modes.js 가 읽는다.
     · 불빛(light)·유혹(charm) 효과는 그 방식이 걸린 대전에서만 뜻이 있다. 그래서 새 카드마다 평범한 효과(뽑기·방어·피해·취기)를 하나씩 같이 달아 어느 전투에서든 쓸모가 있게 했다. */
  const sample1 = CE.sampleProject;
  CE.sampleProject = function () {
    const P = sample1();
    const K = '#1a1c2c', FD = '등불 아래의 판';
    const ME = [[0, 0]], adj = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const body = (id, name, pal) => anim(id, name, 'char', Object.assign({ k: K, e: K }, pal), [BODY, BODY], 420);
    P.sprites.push(
      // 탈 쓴 판주: 갓, 흰 탈(붉은 볼), 검은 도포. 대전 화면의 판주 그림으로도 쓴다
      anim('sp_dealer', '탈 쓴 판주', 'char', { k: K, g: '#333c57', w: '#f4f4f4', r: '#e43b44', d: '#29366f', D: '#1f2647', y: '#ffcd75', s: '#f4c9a0' }, [[
        '................', '.....gggggg.....', '.....gggggg.....', '.....gggggg.....', '..gggggggggggg..', '....kwwwwwwk....', '....wkwwwwkw....', '....wwwwwwww....',
        '....wrwwwwrw....', '....wwkkkkww....', '.....wwwwww.....', '....kddddddk....', '...kddddddddk...', '..kdddyyyydddk..', '..kdsddddddsdk..', '..kkddddddddkk..',
        '...kDDDDDDDDk...', '...kDDDDDDDDk...', '...kDDDDDDDDk...', '...kkkkkkkkkk...'], [
        '................', '.....gggggg.....', '.....gggggg.....', '.....gggggg.....', '..gggggggggggg..', '....kwwwwwwk....', '....wkwwwwkw....', '....wwwwwwww....',
        '....wrwwwwrw....', '....wkwwwwkw....', '.....wkkkkw.....', '....kddddddk....', '...kddddddddk...', '..kdddyyyydddk..', '..kdsddddddsdk..', '..kkddddddddkk..',
        '...kDDDDDDDDk...', '...kDDDDDDDDk...', '...kDDDDDDDDk...', '...kkkkkkkkkk...']], 900),
      body('sp_gaksuri', '각설이', { h: '#8f563b', s: '#d9a066', b: '#566c86', B: '#333c57', y: '#b86f50' }),
      body('sp_gambler', '노름꾼', { h: '#1a1c2c', s: '#f4c9a0', b: '#257179', B: '#333c57', y: '#ffcd75' }),
      body('sp_madam', '색주가 주모', { h: '#262b44', s: '#f4c9a0', b: '#b13e53', B: '#5d275d', y: '#ffcd75' }),
      anim('sp_wisp', '도깨비불', 'char', { c: '#41a6f6', l: '#73eff7', w: '#f4f4f4', d: '#29366f', k: K }, [[
        '................', '.......c........', '......cc........', '......ccc..c....', '.....ccllc.c....', '.....cllllc.....', '....cllwwllc....', '....clwkwkwc....',
        '....clwwwwlc....', '....cllwwllc....', '.....cllllc.....', '.....dccccd.....', '......dccd......', '.......dd.......', '................', '................'], [
        '................', '........c.......', '.......cc.......', '....c..ccc......', '....c.cllcc.....', '.....cllllc.....', '....cllwwllc....', '....clwkwkwc....',
        '....clwwwwlc....', '....cllwwllc....', '.....cllllc.....', '.....dccccd.....', '.....ddccd......', '......dd........', '................', '................']], 200),
      anim('sp_drowned', '물귀신', 'char', { k: K, h: '#193c3e', s: '#94b0c2', w: '#f4f4f4', b: '#3b5dc9', B: '#29366f', c: '#73eff7' }, [[
        '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhhsssshhh...', '...hhswsswshh...', '...hhsssssshh...', '...hh.skks.hh...', '...hh.bbbb.hh...',
        '..shhbbbbbbhhs..', '..s.hbbbbbbh.s..', '..s..bbbbbb..s..', '.....bbbbbb.....', '.....BBBBBB.....', '....BBBBBBBB....', '...cBBcBBcBBc...', '..cccccccccccc..'], [
        '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhhsssshhh...', '...hhswsswshh...', '...hhsssssshh...', '...hh.skks.hh...', '..shh.bbbb.hhs..',
        '..s.hbbbbbbh.s..', '..s.hbbbbbbh.s..', '.....bbbbbb.....', '.....bbbbbb.....', '.....BBBBBB.....', '....BBBBBBBB....', '..ccBBcBBcBBcc..', '...cccccccccc...']], 520),
      art('sp_jangseung', '장승', 'char', { k: K, b: '#8f563b', B: '#5a3a2a', w: '#f4f4f4', r: '#e43b44', y: '#d9a066' }, [
        '....kkkkkkkk....', '...kbbbbbbbbk...', '...kbyyyyyybk...', '...kbbbbbbbbk...', '...kbwwbbwwbk...', '...kbwkbbkwbk...', '...kbbbbbbbbk...', '...kbbbBBbbbk...',
        '...kbbbBBbbbk...', '...kbrrrrrrbk...', '...kbrwrwrwbk...', '...kbrrrrrrbk...', '...kbbbbbbbbk...', '....kbbbbbbk....', '....kbBbbBbk....', '....kbbBBbbk....',
        '....kbBbbBbk....', '....kbbBBbbk....', '....kbBbbBbk....', '....kbbbbbbk....', '....kbbbbbbk....', '...kkBBBBBBkk...', '..kBBBBBBBBBBk..', '..kkkkkkkkkkkk..']),
      art('sp_flint', '부싯돌', 'card', { g: '#566c86', G: '#333c57', y: '#ffcd75', o: '#ef7d57', w: '#f4f4f4' }, [
        '................', '........y.......', '.....y..w..y....', '......o.y.o.....', '.......oyo......', '....y.oywyo.y...', '.......oyo......', '......o...o.....',
        '..ggg.......GGG.', '.ggggg.....GGGGG', '.gggggg...GGGGGG', '.ggggggg.GGGGGGG', '..gggggg.GGGGGG.', '...gggg...GGGG..', '................', '................']),
      art('sp_lamp', '호롱불', 'card', { k: K, y: '#ffcd75', o: '#ef7d57', w: '#f4f4f4', b: '#b8875a', B: '#733e39' }, [
        '................', '.......o........', '......oyo.......', '......oyo.......', '.....oywyo......', '.....oywyo......', '......oyo.......', '.......k........',
        '.....bbbbbb.....', '....bbbbbbbbk...', '...bbbbbbbbbbkk.', '...bBBBBBBBbk.k.', '....bBBBBBbbkk..', '.....bbbbbb.....', '....BBBBBBBB....', '................']),
      art('sp_cup', '술잔', 'card', { k: K, w: '#f4f4f4', g: '#c0cbdc', p: '#b13e53', y: '#ffcd75' }, [
        '................', '................', '..........y.....', '.........y......', '..kkkkkkkkkkkk..', '..kwppppppppgk..', '..kwppppppppgk..', '...kwppppppgk...',
        '...kwwggggggk...', '....kwggggk.....', '.....kkkkkk.....', '.......kk.......', '.......kk.......', '.....kkkkkk.....', '....kggggggk....', '....kkkkkkkk....']),
      art('sp_whisper', '귓속말', 'card', { k: K, w: '#f4f4f4', r: '#e43b44', p: '#ffb3a7' }, [
        '................', '..kkkkkkkkkkk...', '.kwwwwwwwwwwwk..', '.kwwrrwwwrrwwk..', '.kwrprrwrrrrwk..', '.kwrrrrrrrrrwk..', '.kwwrrrrrrrwwk..', '.kwwwrrrrrwwwk..',
        '.kwwwwrrrwwwwk..', '.kwwwwwrwwwwwk..', '..kkkkkkwwkkk...', '.......kwwk.....', '........kwk.....', '.........kk.....', '................', '................']),
      art('ic_tipsy', '취기 아이콘', 'icon', { p: '#b13e53', w: '#f4f4f4' }, ['........', '.wwwwww.', '.wppppw.', '.wppppw.', '..wppw..', '...ww...', '...ww...', '..wwww..']),
      // 배경: 비 오는 밤의 주막 방. 가운데 등불, 왼쪽에 비 내리는 창
      gen('bg_tavern', '나루터 주막', 'bg', 64, 36, (x, y) => {
        const d = Math.hypot(x - 32, (y - 9) * 1.4);
        if (d < 1.6) return '#f4f4f4'; if (d < 3) return '#ffcd75';
        if (x >= 6 && x <= 17 && y >= 5 && y <= 16) return x === 6 || x === 17 || y === 5 || y === 16 || x === 12 || y === 11 ? '#3a2416' : (x * 3 + y * 2) % 7 === 0 ? '#94b0c2' : '#1f2647';
        if (y >= 27) return y === 27 ? '#8f563b' : (x + (y >> 1) * 5) % 16 === 0 ? '#3a2416' : '#5a3a2a';   // 평상
        if (x % 13 === 0) return '#241a14';                                                              // 기둥 틈
        return d < 9 ? '#4a3524' : d < 16 ? '#382818' : '#2a1e14';
      }));
    P.statuses.push({ id: 'st_tipsy', name: '취기', icon: 'ic_tipsy', kind: 'trigger', when: 'turnStart', do: 'hurtSelf', fixed: 1, decay: 'turn', desc: '비틀거려 턴마다 1 피해. 수치는 남은 턴 수' });

    const mk = (id, name, rarity, type, cost, artId, values, text, effects, o) => Object.assign({ id, name, rarity, folder: FD, type, cost, art: artId, values, text, effects, reach: ME, area: ME, rotate: true, effect: 'fx_heal', script: '', reward: true, keywords: [], upgrade: {}, maxLv: 3 }, o || {});
    const foe = (id, name, artId, values, text, effects, o) => mk(id, name, 'common', 'attack', 1, artId, values, text, effects, Object.assign({ folder: '적 전용', reward: false, reach: adj, effect: 'fx_slash' }, o || {}));
    P.cards.push(
      // 탁자 판의 기본 패: 이 진행은 자기 덱만 쓴다(run.own) — 맵 모험의 베기·막기와 섞이지 않는다
      mk('c_t_strike', '패 내려치기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 6 }], '패를 내려쳐 {피해} 피해', [{ type: 'damage', value: '피해', target: 'foes' }], { reach: adj, effect: 'fx_slash' }),
      mk('c_t_block', '소매로 가리기', 'common', 'guard', 1, 'sp_shield', [{ k: '방어', v: 6 }], '방어 {방어}을 얻는다', [{ type: 'block', value: '방어', target: 'self' }]),
      mk('c_t_cheat', '밑장 빼기', 'common', 'skill', 1, 'sp_dash', [{ k: '장수', v: 2 }], '카드 {장수}장을 뽑는다', [{ type: 'draw', value: '장수' }]),
      // 불빛: "어둠" 방식의 대전에서 밝은 자리를 넓힌다
      mk('c_flint', '부싯돌', 'common', 'skill', 0, 'sp_flint', [{ k: '불빛', v: 1 }, { k: '장수', v: 1 }], '불빛 +{불빛}. 카드 {장수}장을 뽑는다', [{ type: 'light', value: '불빛' }, { type: 'draw', value: '장수' }]),
      mk('c_lamp', '호롱불', 'rare', 'guard', 1, 'sp_lamp', [{ k: '불빛', v: 2 }, { k: '방어', v: 5 }], '불빛 +{불빛}. 방어 {방어}을 얻는다', [{ type: 'light', value: '불빛' }, { type: 'block', value: '방어', target: 'self' }]),
      // 유혹: "유혹" 방식의 대전에서 상대의 의지를 깎는다
      mk('c_sweet', '감언이설', 'common', 'skill', 1, 'sp_whisper', [{ k: '유혹', v: 4 }, { k: '피해', v: 2 }], '유혹 {유혹}. 빈틈을 찔러 {피해} 피해', [{ type: 'charm', value: '유혹', target: 'foes' }, { type: 'damage', value: '피해', target: 'foes' }], { reach: adj }),
      mk('c_drink', '술 한 잔', 'rare', 'skill', 1, 'sp_cup', [{ k: '유혹', v: 6 }, { k: '취기', v: 3 }], '유혹 {유혹}. 취기 {취기}턴 (턴마다 1 피해)', [{ type: 'charm', value: '유혹', target: 'foes' }, { type: 'status', value: '취기', status: 'st_tipsy', target: 'foes' }], { reach: adj }),
      mk('c_wink', '눈웃음', 'common', 'skill', 0, 'sp_whisper', [{ k: '유혹', v: 2 }, { k: '피해', v: 1 }], '유혹 {유혹}, {피해} 피해. 한 번 쓰면 이 전투에서 사라진다', [{ type: 'charm', value: '유혹', target: 'foes' }, { type: 'damage', value: '피해', target: 'foes' }], { reach: adj, keywords: ['exhaust'] }),
      // 지형과 어울리는 카드: 높은 자리에서 내려치기, 엄폐·제단 자리에서 버티기
      mk('c_downcut', '내리찍기', 'rare', 'attack', 2, 'sp_sword', [{ k: '피해', v: 11 }], '{피해} 피해. 높은 자리에 서면 더 아프다', [{ type: 'damage', value: '피해', target: 'foes' }], { reach: adj, effect: 'fx_slash' }),
      mk('c_brace', '버티고 서기', 'common', 'guard', 1, 'sp_shield', [{ k: '방어', v: 8 }], '방어 {방어}을 얻는다. 엄폐한 자리라면 더 단단하다', [{ type: 'block', value: '방어', target: 'self' }]),
      // 적 전용
      foe('e_ladle', '바가지 후려치기', 'sp_bite', [{ k: '피해', v: 5 }], '{피해} 피해', [{ type: 'damage', value: '피해' }]),
      foe('e_wispfire', '홀리는 불', 'sp_fire', [{ k: '피해', v: 3 }, { k: '화상', v: 2 }], '{피해} 피해, 화상 {화상}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '화상', status: 'st_burn', target: 'foes' }], { effect: 'fx_burst' }),
      foe('e_drag', '물속으로 끌기', 'sp_hook', [{ k: '피해', v: 7 }], '{피해} 피해', [{ type: 'damage', value: '피해' }]),
      foe('e_dice', '주사위 던지기', 'sp_arrow', [{ k: '피해', v: 6 }], '{피해} 피해', [{ type: 'damage', value: '피해' }], { effect: 'fx_burst' }),
      foe('e_pour', '독주 붓기', 'sp_cup', [{ k: '피해', v: 4 }, { k: '취기', v: 2 }], '{피해} 피해, 취기 {취기}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '취기', status: 'st_tipsy', target: 'foes' }]),
      foe('e_glare', '부릅뜬 눈', 'sp_bite', [{ k: '피해', v: 8 }], '{피해} 피해', [{ type: 'damage', value: '피해' }], { rarity: 'rare', effect: 'fx_burst' }),
      foe('e_lastcard', '마지막 패', 'sp_whisper', [{ k: '피해', v: 12 }], '{피해} 피해', [{ type: 'damage', value: '피해' }], { rarity: 'rare', cost: 2, effect: 'fx_burst' }),
      foe('e_bluff', '허세', 'sp_shield', [{ k: '방어', v: 5 }, { k: '힘', v: 1 }], '방어 {방어}, 힘 {힘}', [{ type: 'block', value: '방어', target: 'self' }, { type: 'status', value: '힘', status: 'st_power', target: 'self' }], { type: 'guard', reach: ME, effect: 'fx_heal' }));

    // 적. will = 의지(유혹이 이만큼 쌓이면 넘어온다. 비우면 최대 체력의 60%), noCharm = 유혹이 통하지 않는다
    const en = (id, name, sprite, hp, ai, gold, deck, o) => Object.assign({ id, name, side: 'enemy', sprite, hp, move: 2, energy: 1, aggro: 4, ai, gold, exp: Math.round(hp * 0.7), deck }, o || {});
    P.chars.push(
      en('ch_gaksuri', '각설이', 'sp_gaksuri', 14, 'rush', 6, [{ card: 'e_ladle', n: 1 }], { will: 7 }),
      en('ch_wisp', '도깨비불', 'sp_wisp', 9, 'ranged', 5, [{ card: 'e_wispfire', n: 1 }], { will: 5 }),
      en('ch_drowned', '물귀신', 'sp_drowned', 24, 'rush', 10, [{ card: 'e_drag', n: 1 }], { will: 13, element: 'el_water' }),
      en('ch_gambler', '노름꾼', 'sp_gambler', 16, 'rush', 12, [{ card: 'e_dice', n: 1 }, { card: 'e_ladle', n: 1 }], { will: 8 }),
      en('ch_madam', '색주가 주모', 'sp_madam', 18, 'ranged', 14, [{ card: 'e_pour', n: 1 }, { card: 'e_ladle', n: 1 }], { will: 10 }),
      en('ch_jangseung', '장승', 'sp_jangseung', 32, 'guard', 14, [{ card: 'e_glare', n: 1 }], { noCharm: true }),
      en('ch_dealer', '탈 쓴 판주', 'sp_dealer', 84, 'guard', 60, [{ card: 'e_lastcard', n: 1 }, { card: 'e_ladle', n: 1 }, { card: 'e_bluff', n: 1 }], { energy: 2, noCharm: true, will: 99, exp: 40,
        phases: [{ at: 50, text: '판주가 탈을 고쳐 쓴다. "이제 진짜 패를 보여 주지."', status: 'st_power', n: 2, heal: 0, ai: 'rush', summon: 'ch_wisp', deck: [{ card: 'e_lastcard', n: 2 }, { card: 'e_ladle', n: 1 }] }] }));
    // 주인공 시작 덱에 불빛·유혹 카드를 한 장씩
    const hero = P.chars.find(c => c.id === 'ch_hero');

    // 판주: 탁자 맞은편에 앉아 상황마다 한마디 한다. lines 의 hit/hurt/win/lose 는 판주 쪽에서 본 것 (hit = 판주 쪽이 때렸다, win = 판주가 이겼다)
    const dealer = (lines) => ({ name: '탈 쓴 판주', sprite: '', color: '#c9a24a', lines });
    const duel = (id, name, foes, rank, gold, modes, lines, o) => Object.assign({ id, name, foes, allies: [], rank, bg: 'bg_tavern', color: '#1c1410', bgm: '', reward: 'card', gold, view: 'table', modes, dealer: dealer(lines) }, o || {});
    const dark = (o) => Object.assign({ type: 'dark', light: 2, burn: 3, min: 1, miss: 50, hide: true }, o || {});
    const terrain = (o) => Object.assign({ type: 'terrain', layout: 'random', cells: {}, move: 1 }, o || {});
    const tempt = (o) => Object.assign({ type: 'tempt', will: 0, bribe: true, price: 3, offers: 2, fate: 'join' }, o || {});
    P.duels.push(
      duel('du_lamp_first', '첫 판', ['ch_gaksuri', 'ch_gaksuri'], '', 5, [], {
        start: ['앉게. 비는 밤새 올 걸세.', '판돈은 자네 목숨이면 족하네.'], hit: ['아프지? 패가 그런 걸세.', '한 끗 차이였네.'], hurt: ['허, 제법이군.', '그 패, 어디서 났나?'],
        win: ['판은 내가 가져가네.', '다음 생에 또 오게.'], lose: ['…첫 판은 원래 내주는 법이지.', '몸풀기는 끝났네.'] }),
      duel('du_lamp_dark', '꺼져 가는 등잔', ['ch_wisp', 'ch_wisp', 'ch_drowned'], '', 8, [dark()], {
        start: ['기름이 얼마 안 남았군.', '어두워지면 패가 안 보일 걸세.'], hit: ['어둠 속에서 뭐가 왔는지 보았나?', '불이 꺼지면 다들 그리 되지.'], hurt: ['용케 보고 쳤군.', '불빛을 아끼게.'],
        win: ['등잔이 먼저 꺼졌군.', '어둠은 늘 내 편이었네.'], lose: ['심지를 올렸나… 눈이 밝군.', '불은 자네 것이네. 오늘 밤은.'] }),
      duel('du_lamp_tilt', '기울어진 평상', ['ch_jangseung', 'ch_gaksuri'], '', 8, [terrain({ layout: 'fixed', cells: { '2,1': 'high', '3,0': 'cover', '3,2': 'altar', '4,0': 'fire', '4,1': 'mire', '5,1': 'high', '4,2': 'cover' } })], {
        start: ['평상이 좀 기울었네. 자리를 잘 고르게.', '높은 데 앉은 쪽이 판을 내려다보는 법.'], hit: ['발밑을 보게.', '거긴 자리가 나빴어.'], hurt: ['좋은 자리를 잡았군.', '장승도 아플 때가 있지.'],
        win: ['자리를 잘못 골랐네.', '기운 쪽으로 다 쏟아졌군.'], lose: ['평상을 바로 세웠군.', '자리 보는 눈은 있네.'] }),
      duel('du_lamp_tavern', '나루터 색주가 패거리', ['ch_madam', 'ch_gambler', 'ch_gambler'], '', 12, [tempt()], {
        start: ['저들은 엽전 소리에 귀가 밝네.', '칼보다 말이 빠른 판일세.', '주모의 술은 받지 말게. 권하는 건 괜찮고.'], hit: ['술값은 치르고 가야지.', '노름빚은 무섭다네.'], hurt: ['말로도 사람을 눕히는군.', '저 친구, 마음이 흔들리네.'],
        win: ['빈털터리가 됐군.', '색주가는 늘 이기는 장사지.'], lose: ['내 패거리를 다 꾀어 갔나.', '혀가 칼보다 낫군.'] }),
      duel('du_lamp_elite1', '도깨비 씨름판', ['ch_jangseung', 'ch_wisp', 'ch_wisp'], 'elite', 18, [dark(), terrain()], {
        start: ['불은 흐리고 바닥은 고르지 않네.', '도깨비는 왼다리가 약하다던가.'], hit: ['어디서 맞았는지도 모르겠지?', '씨름은 자리 싸움일세.'], hurt: ['그 어둠에서 용케.', '장승이 흔들리는군.'],
        win: ['밤새 씨름만 하다 가는군.', '도깨비한테 홀렸네.'], lose: ['허리띠를 잡아챘군.', '좋은 구경 했네.'] }),
      duel('du_lamp_elite2', '홀린 뱃사공들', ['ch_drowned', 'ch_madam', 'ch_wisp'], 'elite', 18, [tempt({ fate: 'leave' }), dark()], {
        start: ['강 건너던 이들일세. 아직 미련이 많지.', '달래 보내든, 베어 보내든.'], hit: ['물이 차지?', '미련은 무거운 법이네.'], hurt: ['마음이 풀리는 모양이군.', '보내 줄 셈인가.'],
        win: ['자네도 강을 못 건너겠군.', '미련 하나 더 늘었네.'], lose: ['다들 제 갈 길로 갔군.', '뱃삯은 자네가 치렀네.'] }),
      duel('du_lamp_boss', '판주의 마지막 패', ['ch_dealer', 'ch_gambler', 'ch_wisp'], 'boss', 40, [dark({ light: 3, burn: 4 }), terrain({ layout: 'fixed', cells: { '3,1': 'cover', '2,1': 'high', '3,0': 'altar', '4,1': 'high', '5,1': 'mire', '4,0': 'fire', '4,2': 'fire' } }), tempt({ offers: 3 })], {
        start: ['마지막 판일세. 탈은 벗지 않네.', '등잔도, 자리도, 사람 마음도 다 내 패일세.'], hit: ['이게 내 마지막 패는 아닐세.', '판주는 지지 않는다네.'], hurt: ['…탈에 금이 갔군.', '오랜만에 손이 떨리네.'],
        win: ['자네 자리는 이제 내 맞은편일세. 영영.', '첫째 밤이 끝났네.'], lose: ['허… 졌군. 둘째 밤에 다시 보세.', '등불은 자네가 들고 가게.'] }));

    P.dialogs.push({ id: 'dl_lamp_offer', name: '판주의 제안', bg: 'sprite', color: '#1c1410', sprite: 'bg_tavern', fit: 'cover', time: 'stop', cast: '', lines: [
      { who: '', text: '판주가 패를 엎어 놓고 등잔 심지를 낮춘다. 빗소리가 커진다.' },
      { who: '*', name: '탈 쓴 판주', sprite: 'sp_dealer', side: 'right', text: '여기서 일어나도 되네.\n딴 것은 다 가져가고, 잃은 것은 잊고.' },
      { who: 'ch_hero', side: 'left', text: '…마지막 판이 남았다고 들었는데.' },
      { who: '*', name: '탈 쓴 판주', sprite: 'sp_dealer', side: 'right', text: '남았지. 그 판에는 등잔도, 자리도, 사람 마음도 다 걸리네.\n그래도 앉겠나?' },
      { who: 'ch_hero', side: 'left', text: '패를 돌려.' }] });

    const price = { common: 25, rare: 40, epic: 70, legend: 110 };
    const good = (id, stock) => { const c = P.cards.find(q => q.id === id); return { kind: 'card', id, price: price[c.rarity] || 30, stock: stock || 1 }; };
    P.runs.push({ id: 'rn_lamp', name: '등불 아래의 판 — 첫째 밤', title: true, label: '등불 아래의 판', view: 'table', start: 'lp_1', bgm: '',
      own: true, deck: [{ card: 'c_t_strike', n: 5 }, { card: 'c_t_block', n: 4 }, { card: 'c_t_cheat', n: 1 }, { card: 'c_flint', n: 1 }, { card: 'c_sweet', n: 1 }, { card: 'c_wink', n: 1 }], // 자기 덱만: 주인공의 시작 덱(맵 모험용)은 쓰지 않는다
      pool: ['c_t_strike', 'c_t_block', 'c_t_cheat', 'c_flint', 'c_lamp', 'c_sweet', 'c_drink', 'c_wink', 'c_downcut', 'c_brace'], nodes: [
      { id: 'lp_1', name: '첫 판', kind: 'duel', pool: ['du_lamp_first'], next: ['lp_2a', 'lp_2b'], goods: [] },
      { id: 'lp_2a', name: '꺼져 가는 등잔', kind: 'duel', pool: ['du_lamp_dark'], next: ['lp_3'], goods: [] },
      { id: 'lp_2b', name: '기울어진 평상', kind: 'duel', pool: ['du_lamp_tilt'], next: ['lp_3'], goods: [] },
      { id: 'lp_3', name: '아랫목', kind: 'rest', heal: 50, mind: 3, pool: [], next: ['lp_4'], goods: [] },
      { id: 'lp_4', name: '나루터 색주가 패거리', kind: 'duel', pool: ['du_lamp_tavern'], next: ['lp_5'], goods: [] },
      { id: 'lp_5', name: '보부상', kind: 'shop', pool: [], next: ['lp_6'], healPrice: 12, removePrice: 20, goods: [good('c_lamp'), good('c_drink'), good('c_wink'), good('c_downcut'), good('c_brace', 2), good('c_flint')] },
      { id: 'lp_6', name: '판주의 내기', kind: 'pick', pool: ['du_lamp_elite1', 'du_lamp_elite2'], next: ['lp_7'], goods: [] },
      { id: 'lp_7', name: '판주의 제안', kind: 'event', dialog: 'dl_lamp_offer', desc: '판주가 패를 엎어 놓는다', pool: [], next: ['lp_8', 'lp_out'], goods: [] },
      { id: 'lp_8', name: '판주의 마지막 패', kind: 'duel', pool: ['du_lamp_boss'], next: [], goods: [] },
      { id: 'lp_out', name: '자리에서 일어난다', kind: 'win', pool: [], next: [], goods: [] }] }); // 판주의 제안대로 딴 것만 챙겨 일어설 수도 있다
    // 탁자 화면의 그림(판주·방·탁자·지형 깔개·길 지도…): 런타임이 구워 주는 기본 그림을 픽셀아트에 넣고 역할마다 이어 둔다 → 픽셀아트 탭("탁자 · …")에서 고치면 게임에 그대로 나온다.
    // 이어 두지 않아도(P.settings.tableArt 가 비어도) 같은 기본 그림으로 그려진다 — 여기 넣는 까닭은 오로지 "고칠 수 있게"다. 대전의 dealer.sprite 는 비워 두었으므로 판주는 tableArt.dealer 의 그림이다
    if (CE.tableArtDefaults) { P.settings.tableArt = {}; CE.tableArtDefaults().forEach(q => { P.sprites.push(q.sprite); P.settings.tableArt[q.role] = q.sprite.id; }); }
    // 마주 선 대전의 기본 배경(runtime/duel.js — 달·먼 성채·떠 있는 바위·폐허·돌 단상)의 부품도 같은 방식으로: 픽셀아트 탭("대전 · …")에서 고칠 수 있다
    if (CE.duelArtDefaults) { P.settings.duelArt = {}; CE.duelArtDefaults().forEach(q => { P.sprites.push(q.sprite); P.settings.duelArt[q.role] = q.sprite.id; }); }
    // 게임 화면 그림(runtime/skin.js — 하트·금화·톱니 아이콘, 행동력·정신력 구슬, 더미 상자…)도 같은 방식으로 픽셀아트에 넣고 역할에 잇는다
    if (CE.uiArtDefaults) { P.settings.uiArt = {}; CE.uiArtDefaults().forEach(q => { P.sprites.push(q.sprite); P.settings.uiArt[q.role] = q.sprite.id; }); }
    return P;
  };

  /* ---------- 샘플 덧붙임: 카드 그림 (장면) ----------
     카드의 그림 창(72×38)에 꼭 맞는 장면 그림. 붓(바탕·빛·선·호·다각형)으로 그린 뒤 색 단계를 줄이고 바탕에 점묘를 넣어 픽셀 그림으로 굽는다.
     톤: 남색 밤하늘 · 하늘색 궤적 · 금색 포인트. 그림은 모두 픽셀아트 탭("카드그림")에 들어가므로 거기서 고칠 수 있다. 예전의 16×16 아이콘(sp_sword…)은 아이템·적 카드가 그대로 쓴다. */
  function scene(id, name, cards, fn) {
    const W = 72, H = 38, R = new Float32Array(W * H * 3), S = new Uint8Array(W * H), TAU = Math.PI * 2;
    const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const put = (x, y, c, a, soft) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; a = a == null ? 1 : a; R[i] += (c[0] - R[i]) * a; R[i + 1] += (c[1] - R[i + 1]) * a; R[i + 2] += (c[2] - R[i + 2]) * a; S[y * W + x] = soft ? 0 : 1; };
    const box = (x0, y0, x1, y1, f) => { for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) f(x, y); };
    const A = {
      W, H,
      bg(top, bot) { const a = rgb(top), b = rgb(bot); box(0, 0, W, H, (x, y) => { const t = y / (H - 1); put(x, y, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], 1, true); }); },
      glow(cx, cy, r, col, s) { const c = rgb(col); box(cx - r, cy - r, cx + r, cy + r, (x, y) => { const d = Math.hypot(x - cx, y - cy) / r; if (d >= 1) return; const k = (1 - d) * (1 - d) * (s == null ? 1 : s), i = (y * W + x) * 3; R[i] += c[0] * k; R[i + 1] += c[1] * k; R[i + 2] += c[2] * k; }); },
      rays(cx, cy, n, r, col, s, rot) { const c = rgb(col); box(cx - r, cy - r, cx + r, cy + r, (x, y) => { const d = Math.hypot(x - cx, y - cy) / r; if (d >= 1 || d < 0.08) return; const q = ((Math.atan2(y - cy, x - cx) + (rot || 0)) / TAU + 1) * n % 1; if (q > 0.42) return; const k = (1 - d) * (s == null ? 1 : s), i = (y * W + x) * 3; R[i] += c[0] * k; R[i + 1] += c[1] * k; R[i + 2] += c[2] * k; }); },
      rect(x, y, w, h, col, a) { const c = rgb(col); box(x, y, x + w - 1, y + h - 1, (px, py) => put(px, py, c, a)); },
      ell(cx, cy, rx, ry, col, a) { const c = rgb(col); box(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => { const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1) put(x, y, c, a); }); },
      disc(cx, cy, r, col, a) { A.ell(cx, cy, r, r, col, a); },
      ring(cx, cy, rx, ry, w, col, a) { const c = rgb(col); box(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => { const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy, ix = (x - cx) / Math.max(0.5, rx - w), iy = (y - cy) / Math.max(0.5, ry - w); if (d <= 1 && ix * ix + iy * iy > 1) put(x, y, c, a); }); },
      line(x0, y0, x1, y1, w0, col, a, w1) { // 굵기 w0 → w1 로 가늘어지는 선
        const c = rgb(col), dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, m = Math.max(w0, w1 == null ? w0 : w1);
        box(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, (x, y) => { const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L)), w = w0 + ((w1 == null ? w0 : w1) - w0) * t; if (Math.hypot(x - x0 - dx * t, y - y0 - dy * t) <= w / 2) put(x, y, c, a); });
      },
      poly(pts, col, a) { // 꼭짓점 [x, y, x, y, …]
        const c = rgb(col), n = pts.length / 2; let x0 = 99, y0 = 99, x1 = -99, y1 = -99;
        for (let i = 0; i < n; i++) { x0 = Math.min(x0, pts[i * 2]); x1 = Math.max(x1, pts[i * 2]); y0 = Math.min(y0, pts[i * 2 + 1]); y1 = Math.max(y1, pts[i * 2 + 1]); }
        box(x0, y0, x1, y1, (x, y) => { let inn = false; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = pts[i * 2], yi = pts[i * 2 + 1], xj = pts[j * 2], yj = pts[j * 2 + 1]; if ((yi > y + 0.01) !== (yj > y + 0.01) && x + 0.01 < (xj - xi) * (y + 0.01 - yi) / (yj - yi) + xi) inn = !inn; } if (inn) put(x, y, c, a); });
      },
      arc(cx, cy, r, a0, a1, w, col, a, flat) { // 초승달 모양 궤적: 가운데가 굵고 양 끝이 뾰족하다 (flat = 굵기 그대로)
        const c = rgb(col), span = a1 - a0;
        box(cx - r - w, cy - r - w, cx + r + w, cy + r + w, (x, y) => { const t = (((Math.atan2(y - cy, x - cx) - a0) % TAU) + TAU) % TAU / span; if (t > 1) return; const hw = w / 2 * (flat ? 1 : Math.pow(Math.sin(Math.PI * t), 0.7)); if (Math.abs(Math.hypot(x - cx, y - cy) - r) <= hw) put(x, y, c, a); });
      },
      slash(cx, cy, r, a0, a1, w, col, core) { A.arc(cx, cy, r, a0, a1, w + 3, col, 0.35); A.arc(cx, cy, r, a0, a1, w, col); A.arc(cx, cy, r + w * 0.12, a0 + 0.08, a1 - 0.08, w * 0.45, core || '#ffffff'); },
      stars(seed, n, col, yMax) { const rnd = rng(seed), c = rgb(col || '#cfe4ff'); for (let i = 0; i < n; i++) put(Math.floor(rnd() * W), Math.floor(rnd() * (yMax || H)), c, 0.35 + rnd() * 0.65); },
      spark(x, y, r, col) { const c = rgb(col || '#ffffff'), w = rgb('#ffffff'); for (let i = -r; i <= r; i++) { put(x + i, y, c, 1 - Math.abs(i) / (r + 1)); put(x, y + i, c, 1 - Math.abs(i) / (r + 1)); } put(x, y, w); if (r > 1) { put(x - 1, y, w, 0.7); put(x + 1, y, w, 0.7); put(x, y - 1, w, 0.7); put(x, y + 1, w, 0.7); } },
      burst(cx, cy, n, r0, r1, col, rot) { const p = []; for (let i = 0; i < n * 2; i++) { const t = (rot || 0) + i * Math.PI / n, r = i % 2 ? r0 : r1; p.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r); } A.poly(p, col); },
      ground(y, c1, c2, seed) { A.rect(0, y, W, H - y, c1); A.rect(0, y, W, 1, c2); const rnd = rng(seed || 7); for (let i = 0; i < 14; i++) { const x = Math.floor(rnd() * W), yy = y + 2 + Math.floor(rnd() * Math.max(1, H - y - 3)); A.rect(x, yy, 2 + Math.floor(rnd() * 4), 1, c2, 0.55); } },
      // 물건들
      sword(x0, y0, x1, y1, w, o) { // 자루 끝 (x0,y0) → 칼끝 (x1,y1)
        o = o || {}; const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, g = 0.24, gx = x0 + dx * g, gy = y0 + dy * g;
        A.line(gx, gy, x1, y1, w + 2, o.edge || '#1a2452', 1, 2); A.line(gx, gy, x1, y1, w, o.blade || '#b9cdf2', 1, 0.6); A.line(gx - uy * w * 0.22, gy + ux * w * 0.22, x1, y1, w * 0.45, o.shine || '#ffffff', 1, 0.4);
        A.line(x0, y0, gx, gy, Math.max(2, w * 0.7), o.grip || '#8f563b'); A.line(gx - uy * (w + 2.5), gy + ux * (w + 2.5), gx + uy * (w + 2.5), gy - ux * (w + 2.5), Math.max(2, w * 0.7), o.guard || '#ffcd75'); A.disc(x0, y0, Math.max(1, w * 0.45), o.guard || '#ffcd75');
      },
      shield(cx, cy, s, c1, c2, trim) {
        const P5 = (k) => [cx - s * k, cy - s * k, cx + s * k, cy - s * k, cx + s * k, cy + s * 0.15 * k, cx, cy + s * 1.25 * k, cx - s * k, cy + s * 0.15 * k];
        A.poly(P5(1.16), '#101a44'); A.poly(P5(1), trim || '#ffcd75'); A.poly(P5(0.78), c1 || '#4fa8f8');
        A.poly([cx, cy - s * 0.78, cx + s * 0.78, cy - s * 0.78, cx + s * 0.78, cy + s * 0.12, cx, cy + s * 0.97], c2 || '#2f6fd8');
        A.rect(Math.round(cx - s * 0.6), Math.round(cy - s * 0.62), Math.max(1, Math.round(s * 0.2)), Math.round(s * 0.7), '#bfe6ff', 0.8); A.disc(cx, cy - s * 0.1, Math.max(1, s * 0.2), trim || '#ffcd75');
      },
      flame(cx, cy, s, cols) { // 밑동 (cx,cy), 높이 s*2
        (cols || ['#b13e53', '#ef7d57', '#ffcd75', '#ffffff']).forEach((c, i) => { const k = s * (1 - i * 0.24); A.ell(cx, cy - k * 0.6, k * 0.62, k * 0.62, c); A.poly([cx - k * 0.6, cy - k * 0.72, cx + k * 0.05 + (i % 2 ? -1 : 1) * k * 0.12, cy - k * 2, cx + k * 0.6, cy - k * 0.72], c); });
      },
      drop(x, y, r, col, hi) { A.poly([x - r, y, x - r * 0.2, y - r * 2.6, x + r * 0.2, y - r * 2.6, x + r, y], col); A.disc(x, y, r, col); if (hi) A.rect(Math.round(x - r * 0.5), Math.round(y - r * 0.3), 1, Math.max(1, Math.round(r * 0.6)), hi); },
      heart(cx, cy, s, col) { A.disc(cx - s * 0.5, cy - s * 0.3, s * 0.56, col); A.disc(cx + s * 0.5, cy - s * 0.3, s * 0.56, col); A.poly([cx - s * 1.02, cy - s * 0.1, cx + s * 1.02, cy - s * 0.1, cx, cy + s], col); A.rect(Math.round(cx - s * 0.7), Math.round(cy - s * 0.55), Math.max(1, Math.round(s * 0.3)), Math.max(1, Math.round(s * 0.3)), '#ffffff', 0.8); },
      moon(x, y, r, col) { A.glow(x, y, r * 2.6, col || '#8fb4ff', 0.5); A.disc(x, y, r, '#f4f1d8'); A.disc(x + r * 0.35, y - r * 0.2, r * 0.3, '#d8d2b0'); A.disc(x - r * 0.3, y + r * 0.35, r * 0.2, '#d8d2b0'); },
      night(seed, a, b) { A.bg(a || '#0f1848', b || '#2c479c'); A.stars(seed || 3, 16, '#cfe4ff', 22); }
    };
    fn(A);
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], px = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3, solid = S[y * W + x], st = solid ? 12 : 16, d = solid ? 0 : (B4[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * st * 0.55;
      const q = (v) => Math.max(0, Math.min(255, Math.round((v + d) / st) * st));
      px.push('#' + ((1 << 24) | (q(R[i]) << 16) | (q(R[i + 1]) << 8) | q(R[i + 2])).toString(16).slice(1));
    }
    return { cards, sprite: { id, name, cat: 'card', w: W, h: H, px } };
  }
  const cardScenes = () => [
    scene('ca_slash', '카드 · 베기', ['c_slash'], (A) => { A.night(3); A.glow(40, 14, 26, '#2f7be6', 0.7); A.slash(30, 36, 27, -2.75, -0.35, 8, '#58c7ff'); A.sword(20, 33, 50, 6, 3); A.spark(55, 8, 3, '#bfe6ff'); A.spark(12, 14, 1); A.spark(62, 26, 2, '#8fdcff'); }),
    scene('ca_stab', '카드 · 찌르기', ['c_stab', 'c_t_strike'], (A) => { A.night(5, '#101a4e', '#3454b0'); A.glow(58, 17, 20, '#58c7ff', 0.9); [[4, 9, 40], [10, 14, 44], [2, 24, 36], [12, 29, 46], [20, 5, 50]].forEach(q => A.line(q[0], q[1], q[2], q[1] - 1, 1.6, '#8fdcff', 0.75, 0.3)); A.poly([18, 13, 60, 16.5, 18, 22], '#58c7ff', 0.45); A.sword(6, 19.5, 63, 16, 2.6); A.spark(64, 16, 4, '#bfe6ff'); A.spark(50, 30, 1); }),
    scene('ca_combo', '카드 · 연속 베기', ['c_combo'], (A) => { A.night(9); A.glow(36, 18, 24, '#2f7be6', 0.7); A.slash(14, 40, 34, -1.95, -0.5, 7, '#58c7ff'); A.slash(58, 40, 34, -2.64, -1.19, 7, '#8fe0ff'); A.spark(36, 11, 4, '#ffffff'); A.spark(18, 27, 1); A.spark(56, 28, 2, '#ffcd75'); A.spark(8, 8, 1); }),
    scene('ca_bleed', '카드 · 베어 가르기', ['c_bleed'], (A) => { A.bg('#1c0c2a', '#5a1630'); A.stars(4, 8, '#ff9aa8', 14); A.glow(36, 18, 26, '#b13e53', 0.8); A.slash(40, 44, 34, -2.6, -1.0, 8, '#ff5a6a', '#ffe0e0'); A.sword(46, 34, 62, 12, 2.6); [[20, 27, 3], [30, 32, 2.4], [11, 31, 2]].forEach(q => A.drop(q[0], q[1], q[2], '#e43b44', '#ffb3b3')); A.spark(18, 9, 2, '#ffb3b3'); }),
    scene('ca_guard', '카드 · 막기', ['c_guard', 'c_t_block'], (A) => { A.night(11, '#0f1c58', '#2a4ea8'); A.rays(36, 19, 12, 40, '#58c7ff', 0.5, 0.2); A.glow(36, 19, 22, '#8fdcff', 0.8); A.shield(36, 16, 11); A.spark(52, 7, 2, '#ffcd75'); A.spark(18, 28, 1); A.spark(58, 28, 1); }),
    scene('ca_wall', '카드 · 철벽', ['c_wall'], (A) => { A.night(12, '#0c1640', '#263f8c'); for (let r = 0; r < 4; r++) for (let c = -1; c < 7; c++) { const x = c * 12 + (r % 2 ? 6 : 0), y = 8 + r * 8; A.rect(x, y, 11, 7, '#566c9c'); A.rect(x, y, 11, 1, '#8ea6dc'); A.rect(x, y + 6, 11, 1, '#333c6a'); } A.glow(36, 20, 22, '#58c7ff', 0.55); A.shield(36, 17, 11, '#8ea6dc', '#566c9c', '#e4edff'); A.spark(54, 6, 2, '#bfe6ff'); }),
    scene('ca_brace', '카드 · 버티고 서기', ['c_brace', 'e_bluff'], (A) => { A.night(13, '#101a4a', '#33509c'); A.ground(29, '#263058', '#4a5a94', 5); A.rays(36, 30, 10, 34, '#58c7ff', 0.35, 0.3); A.glow(36, 24, 18, '#58c7ff', 0.6); A.shield(36, 17, 10, '#4fa8f8', '#2f6fd8', '#c0cbdc'); A.poly([20, 30, 24, 24, 27, 30], '#566c9c'); A.poly([46, 30, 50, 25, 55, 30], '#566c9c'); [[10, 28, 16, 26], [62, 28, 56, 26], [6, 33, 13, 32], [66, 33, 59, 32]].forEach(q => A.line(q[0], q[1], q[2], q[3], 1.4, '#bfe6ff', 0.7, 0.4)); }),
    scene('ca_counter', '카드 · 받아치기', ['c_counter'], (A) => { A.night(14); A.glow(44, 15, 20, '#ffcd75', 0.6); A.shield(26, 17, 10); A.sword(64, 34, 36, 9, 2.8); A.burst(40, 12, 6, 2.5, 7, '#ffcd75', 0.3); A.burst(40, 12, 6, 1.2, 4, '#ffffff', 0.3); A.slash(40, 12, 14, -0.9, 0.9, 3, '#8fdcff'); A.spark(58, 8, 1); }),
    scene('ca_push', '카드 · 밀쳐내기', ['c_push'], (A) => { A.night(15, '#0c2048', '#2a5ea8'); A.glow(30, 19, 22, '#58c7ff', 0.6); A.shield(18, 16, 9); [[36, 1, 4], [47, 0.7, 3], [57, 0.45, 2.2]].forEach(q => { A.line(q[0], 7, q[0] + 8, 19, q[2], '#bfe6ff', q[1], q[2] * 0.6); A.line(q[0] + 8, 19, q[0], 31, q[2] * 0.6, '#bfe6ff', q[1], q[2]); }); A.spark(66, 19, 2, '#ffffff'); }),
    scene('ca_bash', '카드 · 기절 일격', ['c_bash', 'e_ladle'], (A) => { A.night(16, '#1a1250', '#4a3aa0'); A.glow(46, 18, 22, '#ffcd75', 0.7); A.burst(46, 19, 8, 6, 15, '#ef7d57', 0.2); A.burst(46, 19, 8, 4, 11, '#ffcd75', 0.2); A.burst(46, 19, 8, 2, 6, '#ffffff', 0.2); A.shield(24, 17, 10); A.spark(60, 6, 2, '#ffcd75'); A.spark(66, 26, 2, '#ffcd75'); A.spark(50, 34, 1); }),
    scene('ca_roll', '카드 · 구르기', ['c_roll'], (A) => { A.bg('#0c1c44', '#1f4a80'); A.stars(6, 10, '#cfe4ff', 12); A.glow(44, 19, 26, '#35c2d8', 0.6); [[7, 3, 0.3], [14, 4, 0.5], [22, 5, 0.75]].forEach(q => A.rect(q[0], 13, q[1], 12, '#58e0f0', q[2])); const P = [30, 12, 47, 12, 47, 5, 64, 19, 47, 33, 47, 26, 30, 26]; A.poly(P.map((v, i) => v + (i % 2 ? 1 : 1)), '#0a2a50'); A.poly(P, '#58e0f0'); A.poly([30, 12, 47, 12, 47, 5, 56, 12.5, 47, 15, 30, 15], '#b8f6ff'); A.poly([30, 23, 47, 23, 58, 19, 64, 19, 47, 33, 47, 26, 30, 26], '#2fa8c8'); A.spark(66, 8, 1); }),
    scene('ca_quick', '카드 · 빠른 손', ['c_quick', 'e_lastcard', 'c_t_cheat'], (A) => { A.bg('#1a1250', '#3d3aa8'); A.stars(8, 10, '#e0d0ff', 14); A.glow(36, 22, 24, '#8f7dff', 0.6); [[-0.5, '#566c9c'], [-0.17, '#8ea6dc'], [0.17, '#bfd4ff'], [0.5, '#f4f4ff']].forEach((q, i) => { const c = Math.cos(q[0]), s = Math.sin(q[0]), ox = 36 + q[0] * 22, oy = 36, R = (x, y) => [ox + x * c - y * s, oy + x * s + y * c], p = [].concat(R(-7, -27), R(7, -27), R(7, -5), R(-7, -5)), p2 = [].concat(R(-8, -28), R(8, -28), R(8, -4), R(-8, -4)); A.poly(p2, '#141a44'); A.poly(p, q[1]); const m = R(0, -17); A.disc(m[0], m[1], 2.4, i === 3 ? '#3d86e8' : '#333c6a'); }); A.spark(12, 10, 2, '#ffcd75'); A.spark(60, 8, 3, '#ffffff'); A.spark(64, 26, 1); }),
    scene('ca_arrow', '카드 · 화살', ['c_arrow'], (A) => { A.night(17); A.moon(12, 9, 5); A.line(6, 35, 46, 14, 4, '#8fdcff', 0.4, 0.5); A.line(14, 31, 52, 11, 1.8, '#b86f50'); A.poly([61, 5, 46, 8, 55, 17], '#16264a'); A.poly([59, 6.5, 48, 9, 54, 15], '#f4f4f4'); A.poly([59, 6.5, 48, 9, 53, 11], '#bfe6ff'); A.glow(58, 7, 10, '#8fdcff', 0.7); A.poly([10, 33, 12, 27, 18, 29], '#e43b44'); A.poly([10, 33, 17, 35, 19, 30], '#b13e53'); A.spark(64, 20, 1); [[26, 10, 36], [34, 32, 46], [44, 26, 54]].forEach(q => A.line(q[0], q[1], q[2], q[1] - 5, 1.2, '#bfe6ff', 0.6, 0.3)); }),
    scene('ca_hook', '카드 · 갈고리', ['c_hook', 'e_drag'], (A) => { A.bg('#0c2238', '#1f5a78'); A.stars(18, 8, '#cfe4ff', 12); A.glow(52, 14, 20, '#58c7ff', 0.6); for (let i = 0; i < 7; i++) { const x = 5 + i * 6, y = 33 - i * 2.6; A.ring(x, y, 3, 2.2, 1.1, i % 2 ? '#8ea6dc' : '#c0cbdc'); } A.line(44, 16, 50, 12, 2.4, '#c0cbdc'); A.arc(55, 15, 8, -1.2, 3.1, 3, '#16264a', 1, true); A.arc(55, 15, 8, -1.2, 3.1, 2.2, '#dfe9ff', 1, true); A.poly([47, 15, 44, 21, 50, 19], '#dfe9ff'); A.spark(62, 7, 2); }),
    scene('ca_wave', '카드 · 물벼락', ['c_wave'], (A) => { A.bg('#0c1a4a', '#1f4a9c'); A.stars(19, 10, '#cfe4ff', 10); A.glow(40, 16, 24, '#58c7ff', 0.5); for (let x = 0; x < 72; x++) { const y = 22 - Math.sin(x / 9) * 6 - (x > 30 && x < 56 ? Math.sin((x - 30) / 26 * Math.PI) * 9 : 0); A.rect(x, y, 1, 38 - y, '#2f7be6'); A.rect(x, y + 5, 1, 38, '#1b4bbc', 0.8); A.rect(x, y, 1, 2, '#ffffff'); A.rect(x, y + 2, 1, 1, '#8fdcff'); } A.arc(50, 17, 8, -2.9, 0.4, 4, '#ffffff'); [[60, 8], [64, 14], [24, 9], [56, 4], [16, 14]].forEach(q => A.disc(q[0], q[1], 1.2, '#bfe6ff')); A.spark(34, 6, 1); }),
    scene('ca_fire', '카드 · 화염구', ['c_fire'], (A) => { A.bg('#1c0c30', '#5a1a3a'); A.stars(20, 8, '#ffcd75', 12); A.glow(48, 16, 26, '#ef7d57', 0.9); A.poly([4, 34, 44, 7, 52, 24], '#b13e53', 0.8); A.poly([14, 30, 44, 10, 50, 22], '#ef7d57'); A.poly([26, 25, 45, 13, 49, 20], '#ffcd75'); A.disc(48, 16, 10, '#b13e53'); A.disc(48, 16, 8, '#ef7d57'); A.disc(49, 15, 5.5, '#ffcd75'); A.disc(50, 14, 2.8, '#ffffff'); [[10, 20], [20, 14], [30, 32], [62, 30], [64, 6]].forEach(q => A.rect(q[0], q[1], 2, 2, '#ffcd75')); }),
    scene('ca_inferno', '카드 · 화염 폭풍', ['c_inferno'], (A) => { A.bg('#200a1c', '#7a1f1c'); A.glow(36, 20, 30, '#ef7d57', 0.9); A.arc(36, 20, 16, 0.4, 5.2, 7, '#b13e53'); A.arc(36, 20, 12, 2.2, 7.2, 6, '#ef7d57'); A.arc(36, 20, 7, 4.2, 9.4, 5, '#ffcd75'); A.disc(36, 20, 3, '#ffffff'); [8, 22, 50, 64].forEach((x, i) => A.flame(x, 39, 5 + (i % 2) * 2)); A.spark(60, 8, 2, '#ffcd75'); A.spark(10, 10, 1, '#ffcd75'); }),
    scene('ca_ember', '카드 · 불씨 심기', ['c_ember', 'e_wispfire'], (A) => { A.bg('#120c2a', '#3a1630'); A.stars(21, 10, '#ff9a6a', 20); A.glow(36, 24, 18, '#ef7d57', 1); A.ground(31, '#2a1826', '#5a2a30', 3); A.flame(36, 31, 5); A.disc(36, 30, 2.5, '#ffcd75'); [[28, 20, 1], [44, 16, 1], [32, 10, 1], [40, 6, 1], [24, 12, 1]].forEach(q => A.rect(q[0], q[1], 1, 2, '#ffcd75')); A.spark(47, 22, 1, '#ffcd75'); }),
    scene('ca_shout', '카드 · 기합', ['c_shout'], (A) => { A.bg('#2a1408', '#8a4a14'); A.rays(36, 22, 14, 44, '#ffcd75', 0.75, 0.1); A.glow(36, 20, 20, '#ffe9a0', 0.9); A.poly([26, 38, 29, 22, 43, 22, 46, 38], '#2a1630'); A.disc(36, 17, 5, '#2a1630'); A.line(29, 24, 21, 12, 3, '#2a1630'); A.line(43, 24, 51, 12, 3, '#2a1630'); A.disc(21, 11, 2.2, '#2a1630'); A.disc(51, 11, 2.2, '#2a1630'); A.rect(33, 16, 2, 2, '#ffe9a0'); A.rect(37, 16, 2, 2, '#ffe9a0'); A.spark(10, 8, 2, '#ffffff'); A.spark(62, 9, 2, '#ffffff'); }),
    scene('ca_rally', '카드 · 정령 고무', ['c_rally'], (A) => { A.bg('#2a1010', '#7a3018'); A.glow(36, 20, 24, '#ef7d57', 0.8); A.flame(36, 33, 10); A.rect(32, 23, 2, 2, '#1a1c2c'); A.rect(38, 23, 2, 2, '#1a1c2c'); [[12, 22], [60, 22], [20, 12], [52, 12]].forEach((q, i) => { const s = i < 2 ? 1 : 0.7; A.poly([q[0], q[1] - 9 * s, q[0] + 6 * s, q[1] - 2 * s, q[0] + 2 * s, q[1] - 2 * s, q[0] + 2 * s, q[1] + 6 * s, q[0] - 2 * s, q[1] + 6 * s, q[0] - 2 * s, q[1] - 2 * s, q[0] - 6 * s, q[1] - 2 * s], i < 2 ? '#ffcd75' : '#ffe9a0'); }); }),
    scene('ca_summon', '카드 · 불 정령 소환', ['c_summon'], (A) => { A.bg('#180e40', '#4a2a80'); A.stars(22, 10, '#e0c8ff', 12); A.glow(36, 22, 26, '#c77dff', 0.6); A.ring(36, 31, 24, 6, 1.6, '#e0b3ff'); A.ring(36, 31, 17, 4, 1.2, '#c77dff'); A.glow(36, 18, 14, '#ef7d57', 0.9); A.flame(36, 29, 9); A.rect(32, 20, 2, 2, '#1a1c2c'); A.rect(38, 20, 2, 2, '#1a1c2c'); A.spark(12, 14, 2, '#e0b3ff'); A.spark(60, 12, 2, '#e0b3ff'); A.spark(54, 24, 1); }),
    scene('ca_swarm', '카드 · 정령의 군세', ['c_swarm'], (A) => { A.bg('#200c24', '#6a2228'); A.stars(23, 8, '#ffcd75', 10); A.glow(44, 20, 28, '#ef7d57', 0.7); A.ground(33, '#2a1020', '#5a2030', 19); [[12, 33, 7], [33, 34, 9], [56, 35, 11]].forEach(q => { A.glow(q[0], q[1] - q[2], q[2] * 2.2, '#ef7d57', 0.6); A.line(q[0] - q[2] * 1.9, q[1] - q[2] * 1.3, q[0] - q[2] * 0.7, q[1] - q[2] * 1.3, 1.4, '#ffcd75', 0.7, 0.4); A.line(q[0] - q[2] * 1.7, q[1] - q[2] * 0.6, q[0] - q[2] * 0.8, q[1] - q[2] * 0.6, 1.4, '#ffcd75', 0.6, 0.4); A.flame(q[0], q[1], q[2]); A.rect(q[0] - 2, q[1] - Math.round(q[2] * 0.9), 1, 1, '#1a1c2c'); A.rect(q[0] + 1, q[1] - Math.round(q[2] * 0.9), 1, 1, '#1a1c2c'); }); A.spark(66, 8, 2, '#ffcd75'); }),
    scene('ca_sacrifice', '카드 · 정령 폭발', ['c_sacrifice'], (A) => { A.bg('#1c0a1c', '#6a1a1a'); A.rays(36, 19, 16, 44, '#ef7d57', 0.8, 0); A.glow(36, 19, 22, '#ffcd75', 0.9); A.burst(36, 19, 10, 9, 17, '#b13e53', 0.1); A.burst(36, 19, 10, 7, 13, '#ef7d57', 0.3); A.burst(36, 19, 9, 5, 9, '#ffcd75', 0.2); A.disc(36, 19, 4, '#ffffff'); [[8, 8], [62, 6], [10, 30], [64, 30], [20, 4], [52, 34]].forEach(q => A.rect(q[0], q[1], 2, 2, '#ffcd75')); }),
    scene('ca_heal', '카드 · 응급 치료', ['c_heal'], (A) => { A.bg('#0c2428', '#1f6a4a'); A.rays(36, 19, 10, 40, '#a7f070', 0.35, 0.3); A.glow(36, 19, 22, '#a7f070', 0.7); A.rect(29, 6, 14, 26, '#0c3a2c'); A.rect(23, 12, 26, 14, '#0c3a2c'); A.rect(31, 8, 10, 22, '#a7f070'); A.rect(25, 14, 22, 10, '#a7f070'); A.rect(33, 10, 6, 18, '#eaffd8'); A.rect(27, 16, 18, 6, '#eaffd8'); A.heart(36, 19, 3.2, '#e43b6a'); [[12, 24, 2], [58, 10, 2], [16, 8, 1], [60, 28, 1], [8, 16, 1]].forEach(q => A.spark(q[0], q[1], q[2], '#eaffd8')); }),
    scene('ca_venom', '카드 · 독 바르기', ['c_venom', 'e_sting'], (A) => { A.bg('#141030', '#2a4a30'); A.stars(24, 8, '#a7f070', 12); A.glow(40, 16, 22, '#38b764', 0.7); A.sword(14, 31, 56, 7, 2.8, { blade: '#a7f070', shine: '#eaffd8', edge: '#14401c' }); [[36, 28, 3], [47, 24, 2.4], [53, 33, 2]].forEach(q => A.drop(q[0], q[1], q[2], '#38b764', '#eaffd8')); A.spark(58, 6, 2, '#eaffd8'); }),
    scene('ca_vine', '카드 · 가시덩굴', ['c_vine'], (A) => { A.bg('#0a1c24', '#1f4a36'); A.glow(36, 18, 26, '#38b764', 0.45); const V = (cx, cy, r, a0, a1) => { A.arc(cx, cy, r, a0, a1, 4.4, '#0c3020', 1, true); A.arc(cx, cy, r, a0, a1, 2.6, '#38b764', 1, true); for (let t = a0 + 0.3; t < a1; t += 0.55) { const x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r; A.line(x, y, cx + Math.cos(t + 0.15) * (r + 5), cy + Math.sin(t + 0.15) * (r + 5), 2, '#eaffd8', 1, 0.4); } }; V(14, 40, 22, -1.9, -0.2); V(50, -2, 20, 0.5, 2.6); V(62, 36, 14, -3.1, -1.2); [[10, 10], [30, 30], [58, 20]].forEach(q => { A.ell(q[0], q[1], 4, 2.2, '#a7f070'); A.rect(q[0] - 3, q[1], 6, 1, '#38b764'); }); }),
    scene('ca_rootrap', '카드 · 덩굴 덫', ['c_rootrap'], (A) => { A.bg('#0c1a30', '#1f4a44'); A.stars(25, 8, '#cfe4ff', 10); A.ground(24, '#1c3a2c', '#38684a', 9); A.glow(36, 26, 20, '#a7f070', 0.35); A.ring(36, 28, 20, 7, 3.4, '#0c3020'); A.ring(36, 28, 19, 6, 2, '#38b764'); for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI * 2, x = 36 + Math.cos(t) * 19, y = 28 + Math.sin(t) * 6; A.line(x, y, x + Math.cos(t) * 3, y - 4, 1.6, '#eaffd8', 1, 0.4); } A.ell(14, 20, 4, 2, '#a7f070'); A.ell(58, 21, 4, 2, '#a7f070'); A.spark(36, 12, 2, '#eaffd8'); }),
    scene('ca_trap', '카드 · 가시 덫', ['c_trap'], (A) => { A.bg('#101a44', '#33488c'); A.stars(26, 10, '#cfe4ff', 12); A.moon(60, 8, 4); A.ground(27, '#232c54', '#46568c', 11); A.rect(8, 27, 56, 4, '#141a3a'); A.rect(8, 27, 56, 1, '#566c9c'); [14, 25, 36, 47, 58].forEach((x, i) => { const h = i % 2 ? 15 : 12; A.poly([x - 5.5, 28, x, 28 - h - 1, x + 5.5, 28], '#141a3a'); A.poly([x - 4, 28, x, 28 - h, x, 28], '#e4edff'); A.poly([x, 28, x, 28 - h, x + 4, 28], '#8ea6dc'); }); A.spark(36, 11, 2); A.spark(14, 14, 1); }),
    scene('ca_snare', '카드 · 올가미 덫', ['c_snare'], (A) => { A.bg('#101a40', '#2c4a70'); A.stars(27, 10, '#cfe4ff', 10); A.ground(22, '#263a34', '#46684a', 13); A.ring(34, 28, 19, 7, 3.6, '#3a2418'); A.ring(34, 28, 18, 6, 2.2, '#d9a066'); A.line(52, 26, 66, 12, 2.2, '#d9a066'); A.rect(64, 6, 3, 18, '#8f563b'); A.rect(64, 6, 1, 18, '#b86f50'); for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; A.rect(Math.round(34 + Math.cos(t) * 18), Math.round(28 + Math.sin(t) * 6), 1, 1, '#8f563b'); } A.spark(20, 12, 1); A.spark(40, 8, 2, '#ffcd75'); }),
    scene('ca_bomb', '카드 · 폭탄 덫', ['c_bomb'], (A) => { A.bg('#1a1040', '#4a2a5a'); A.stars(28, 8, '#ffcd75', 10); A.ground(30, '#2a2040', '#4a3a68', 15); A.glow(48, 8, 14, '#ffcd75', 0.9); A.disc(34, 22, 11, '#0c0e1c'); A.disc(34, 22, 9.6, '#333c57'); A.disc(31, 19, 6, '#566c86', 0.7); A.rect(28, 15, 3, 2, '#c0cbdc'); A.rect(31, 9, 6, 4, '#566c86'); A.arc(42, 14, 7, -2.2, -0.6, 2, '#d9a066', 1, true); A.burst(48, 8, 6, 2, 5.5, '#ef7d57', 0.4); A.burst(48, 8, 6, 1, 3, '#ffffff', 0.4); A.rect(22, 21, 24, 3, '#b13e53', 0.9); }),
    scene('ca_spin', '카드 · 회전베기', ['c_spin'], (A) => { A.night(29, '#141250', '#3a3aa8'); A.glow(36, 19, 26, '#8f7dff', 0.6); A.arc(36, 19, 15, 0.3, 3.3, 8, '#58c7ff', 0.35); A.arc(36, 19, 15, 3.5, 6.4, 8, '#58c7ff', 0.35); A.arc(36, 19, 15, 0.3, 3.3, 6, '#58c7ff'); A.arc(36, 19, 15, 3.5, 6.4, 6, '#8fe0ff'); A.arc(36, 19, 16, 0.6, 3.0, 2.4, '#ffffff'); A.arc(36, 19, 16, 3.8, 6.1, 2.4, '#ffffff'); A.sword(30, 25, 46, 9, 2.4); A.spark(58, 10, 2); A.spark(12, 28, 2, '#bfe6ff'); }),
    scene('ca_great', '카드 · 대검 가르기', ['c_great'], (A) => { A.night(30, '#120c40', '#4a2a90'); A.glow(40, 16, 28, '#c77dff', 0.6); A.slash(26, 46, 40, -2.5, -0.6, 10, '#c77dff', '#ffffff'); A.sword(8, 36, 64, 3, 5.5, { guard: '#ffcd75', blade: '#cfd8ff' }); A.spark(64, 4, 3, '#e0b3ff'); A.spark(14, 8, 2); A.spark(60, 28, 1); }),
    scene('ca_final', '카드 · 종말의 일섬', ['c_final'], (A) => { A.bg('#0a0a20', '#2a1c50'); A.stars(31, 18, '#fff1c9', 36); A.glow(36, 17, 30, '#ffcd75', 0.45); A.disc(36, 17, 13, '#fff1c9'); A.disc(41, 13, 3, '#f0d890'); A.disc(31, 22, 2, '#f0d890'); A.poly([0, 19, 36, 15, 72, 19, 36, 23], '#ffcd75', 0.6); A.poly([0, 19, 36, 17, 72, 19, 36, 21], '#ffffff'); A.rect(0, 19, 72, 1, '#1a1030'); A.spark(8, 19, 3, '#ffcd75'); A.spark(64, 19, 3, '#ffcd75'); A.spark(54, 7, 1); A.spark(16, 30, 1); }),
    scene('ca_leech', '카드 · 피 빨기', ['c_leech'], (A) => { A.bg('#1c0a24', '#5a1430'); A.stars(32, 8, '#ff9aa8', 10); A.glow(48, 18, 22, '#e43b6a', 0.8); A.slash(22, 40, 28, -2.5, -0.9, 7, '#e43b44', '#ffd0d0'); A.heart(50, 17, 9, '#101a44'); A.heart(50, 17, 7.5, '#e43b6a'); [[36, 20], [30, 24], [26, 29]].forEach((q, i) => A.disc(q[0], q[1], 1.8 - i * 0.3, '#ff7a8a')); A.spark(62, 7, 2, '#ffd0d0'); }),
    scene('ca_reckless', '카드 · 무모한 일격', ['c_reckless'], (A) => { A.bg('#240a14', '#8a2218'); A.rays(40, 20, 12, 44, '#ef7d57', 0.6, 0.4); A.burst(40, 20, 9, 7, 17, '#b13e53', 0.2); A.burst(40, 20, 9, 5, 12, '#ef7d57', 0.5); A.burst(40, 20, 8, 3, 7, '#ffcd75', 0.1); A.sword(10, 34, 52, 8, 3.6); [[58, 30, 64, 34], [60, 8, 67, 5], [20, 8, 14, 4]].forEach(q => A.line(q[0], q[1], q[2], q[3], 1.6, '#ffcd75', 0.9, 0.4)); A.spark(53, 8, 2); }),
    scene('ca_bloodpact', '카드 · 피의 계약', ['c_bloodpact'], (A) => { A.bg('#14081c', '#4a1028'); A.glow(36, 20, 26, '#b13e53', 0.8); A.ring(36, 20, 26, 15, 1.4, '#e43b44'); A.ring(36, 20, 21, 12, 1, '#ff7a8a'); for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2 + 0.5; A.rect(Math.round(36 + Math.cos(t) * 23.5) - 1, Math.round(20 + Math.sin(t) * 13.5) - 1, 2, 2, '#ffcd75'); } A.poly([29, 22, 36, 5, 43, 22], '#101a44'); A.disc(36, 23, 8, '#101a44'); A.poly([31, 22, 36, 8, 41, 22], '#e43b44'); A.disc(36, 23, 6.5, '#e43b44'); A.disc(34, 22, 2, '#ffb3b3'); A.spark(10, 8, 1, '#ff9aa8'); A.spark(62, 30, 1, '#ff9aa8'); }),
    scene('ca_downcut', '카드 · 내리찍기', ['c_downcut', 'e_slam'], (A) => { A.night(33, '#0f1848', '#34509c'); A.ground(30, '#232c54', '#46568c', 17); A.glow(36, 28, 22, '#58c7ff', 0.8); A.poly([30, 0, 42, 0, 38, 28, 34, 28], '#58c7ff', 0.4); A.sword(36, -4, 36, 29, 4); A.ring(36, 31, 22, 5, 1.6, '#bfe6ff'); A.ring(36, 31, 13, 3, 1.2, '#ffffff'); [[20, 28, 14, 20], [52, 28, 58, 20], [27, 27, 24, 21], [45, 27, 48, 21]].forEach(q => A.line(q[0], q[1], q[2], q[3], 2, '#bfe6ff', 0.9, 0.4)); A.spark(12, 10, 1); A.spark(60, 8, 2, '#ffcd75'); }),
    // 적의 카드 (도감에 나온다)
    scene('ca_bite', '카드 · 깨물기', ['e_bite'], (A) => { A.bg('#1c0a24', '#6a1630'); A.glow(36, 19, 26, '#e43b44', 0.6); A.ell(36, 19, 27, 15, '#2a0a18'); A.ell(36, 19, 24, 12, '#7a1424'); A.ell(36, 22, 14, 6, '#b13e53'); for (let i = 0; i < 6; i++) { const x = 16 + i * 8, d = Math.abs(i - 2.5) * 1.6; A.poly([x - 3.5, 8 + d, x + 3.5, 8 + d, x, 17 + d * 0.4], '#f4f4f4'); A.poly([x, 8 + d, x + 3.5, 8 + d, x, 17 + d * 0.4], '#c0cbdc'); A.poly([x - 3.5, 31 - d, x + 3.5, 31 - d, x, 23 - d * 0.4], '#f4f4f4'); A.poly([x, 31 - d, x + 3.5, 31 - d, x, 23 - d * 0.4], '#c0cbdc'); } A.spark(62, 7, 2, '#ffb3b3'); A.spark(9, 30, 1, '#ffb3b3'); }),
    scene('ca_rock', '카드 · 돌 던지기', ['e_rock', 'e_dice'], (A) => { A.night(41, '#101a44', '#33488c'); A.glow(46, 15, 20, '#8fdcff', 0.5); [[6, 30, 30, 20], [10, 34, 32, 25], [4, 24, 26, 15]].forEach(q => A.line(q[0], q[1], q[2], q[3], 2.4, '#bfe6ff', 0.6, 0.5)); A.poly([32, 14, 44, 5, 58, 9, 61, 21, 50, 28, 36, 25], '#141a3a'); A.poly([34, 14, 44, 7, 57, 10, 59, 20, 50, 26, 37, 24], '#566c86'); A.poly([34, 14, 44, 7, 57, 10, 48, 15, 40, 18], '#94b0c2'); A.poly([44, 7, 50, 8, 46, 12], '#c0cbdc'); A.spark(64, 6, 2); A.spark(20, 8, 1); }),
    // 등불 아래의 판: 불빛 · 유혹 카드
    scene('ca_flint', '카드 · 부싯돌', ['c_flint'], (A) => { A.bg('#0c1030', '#2a2a5a'); A.stars(34, 8, '#cfe4ff', 10); A.glow(36, 18, 20, '#ffcd75', 0.9); A.poly([8, 34, 12, 20, 26, 16, 32, 26, 26, 36], '#141a3a'); A.poly([10, 33, 13, 21, 25, 18, 30, 26, 25, 34], '#566c86'); A.poly([13, 21, 25, 18, 22, 24], '#94b0c2'); A.poly([40, 12, 52, 4, 64, 10, 62, 22, 46, 22], '#141a3a'); A.poly([42, 12, 52, 6, 62, 11, 60, 20, 47, 20], '#333c57'); A.poly([42, 12, 52, 6, 54, 13], '#566c86'); A.burst(36, 18, 7, 2, 9, '#ffcd75', 0.2); A.burst(36, 18, 7, 1, 5, '#ffffff', 0.2); [[30, 8], [42, 28], [26, 12], [46, 30], [34, 30]].forEach(q => A.rect(q[0], q[1], 1, 1, '#ffe9a0')); }),
    scene('ca_lamp', '카드 · 호롱불', ['c_lamp'], (A) => { A.bg('#140c1c', '#3a2418'); A.glow(36, 13, 30, '#ffb347', 0.9); A.glow(36, 13, 12, '#ffe9a0', 0.9); A.rect(0, 32, 72, 6, '#3a2414'); A.rect(0, 32, 72, 1, '#6a4424'); A.rect(34, 22, 4, 8, '#8f563b'); A.rect(34, 22, 1, 8, '#d9a066'); A.ell(36, 31, 10, 2.4, '#5a3a1c'); A.ell(36, 30, 9, 1.8, '#b86f50'); A.ell(36, 22, 9, 3.2, '#5a3a1c'); A.ell(36, 21, 8, 2.4, '#d9a066'); A.ell(36, 20.4, 6, 1.4, '#ffcd75'); A.flame(36, 20, 5, ['#ef7d57', '#ffcd75', '#ffffff']); A.spark(14, 10, 1, '#ffe9a0'); A.spark(58, 16, 1, '#ffe9a0'); }),
    scene('ca_sweet', '카드 · 감언이설', ['c_sweet'], (A) => { A.bg('#24104a', '#7a2a6a'); A.stars(35, 10, '#ffd0e8', 12); A.glow(34, 17, 26, '#ff7ab8', 0.55); A.ell(34, 16, 21, 12.5, '#2a1040'); A.poly([40, 24, 54, 35, 47, 21], '#2a1040'); A.ell(34, 16, 19.5, 11, '#fff0f6'); A.poly([41, 23, 51, 32, 46, 21], '#fff0f6'); A.ell(34, 22, 15, 4, '#ffd0e0', 0.8); A.heart(34, 15, 6, '#e43b6a'); A.rect(19, 15, 3, 3, '#ff9ac0'); A.rect(46, 15, 3, 3, '#ff9ac0'); A.spark(62, 9, 3, '#ffd0e8'); A.spark(8, 28, 2, '#ffd0e8'); }),
    scene('ca_wink', '카드 · 눈웃음', ['c_wink'], (A) => { A.bg('#2a1050', '#8a3070'); A.stars(36, 10, '#ffd0e8', 10); A.glow(30, 20, 26, '#ff7ab8', 0.5); A.ell(27, 19, 19, 13, '#ffe0d0', 0.16); A.arc(27, 8, 14, 0.5, 2.64, 4.5, '#1a0c30'); [[16, 19, 12, 23], [23, 22, 21, 27], [31, 22, 33, 27], [38, 19, 42, 23]].forEach(q => A.line(q[0], q[1], q[2], q[3], 1.8, '#1a0c30', 1, 0.8)); A.ell(27, 30, 7, 2.4, '#ff7ab8', 0.55); A.heart(56, 12, 6.5, '#2a1040'); A.heart(56, 12, 5, '#e43b6a'); A.spark(48, 28, 3, '#ffffff'); A.spark(64, 26, 1); A.spark(8, 8, 2, '#ffd0e8'); }),
    scene('ca_drink', '카드 · 술 한 잔', ['c_drink', 'e_pour'], (A) => { A.bg('#1c1020', '#5a3418'); A.glow(36, 18, 26, '#ffb347', 0.65); A.rect(0, 31, 72, 7, '#3a2414'); A.rect(0, 31, 72, 1, '#6a4424'); A.poly([19, 12, 53, 12, 46, 31, 26, 31], '#1c1020'); A.poly([21, 13, 51, 13, 45, 30, 27, 30], '#e8e0d0'); A.poly([40, 13, 51, 13, 45, 30, 38, 30], '#b8ac98'); A.ell(36, 13, 16, 3.6, '#1c1020'); A.ell(36, 13, 14.5, 2.6, '#f4f0e4'); A.ell(36, 13.4, 12, 1.8, '#ffb347'); A.rect(30, 13, 5, 1, '#ffe9a0'); A.ell(36, 31, 8, 1.6, '#b8ac98'); [[14, 8, 1.6], [58, 6, 1.4], [62, 16, 1.2], [10, 18, 1]].forEach(q => { A.disc(q[0], q[1], q[2], '#ffb347'); A.rect(Math.round(q[0]), Math.round(q[1] - 1), 1, 1, '#ffe9a0'); }); A.spark(56, 24, 2, '#ffe9a0'); })];
  let SCENES = null; // 굽는 것은 한 번만 — 프로젝트마다 그 그림의 사본을 넣는다
  const sample2 = CE.sampleProject;
  CE.sampleProject = function () {
    const P = sample2();
    (SCENES || (SCENES = cardScenes())).forEach(q => { P.sprites.push(Object.assign({}, q.sprite, { px: q.sprite.px.slice() })); q.cards.forEach(id => { const c = P.cards.find(k => k.id === id); if (c) c.art = q.sprite.id; }); });
    return P;
  };

  /* ---------- 샘플 덧붙임: 그림체 — 타일·캐릭터·적·소품을 한 벌의 팔레트로 다시 그린다 ----------
     위에서 만든 그림을 id 는 그대로 두고 새 그림으로 바꾼다(맵·카드·캐릭터가 가리키는 id 가 그대로라 다른 데이터는 건드리지 않는다). 전부 픽셀아트 탭에서 고칠 수 있는 보통 스프라이트다.
     · 팔레트: 채도 있는 초록 풀, 따뜻한 흙색, 남보라 그림자. 외곽선은 순검정 대신 짙은 남색(OUT). 그림 하나에 명암 4~6단계
     · 캐릭터는 16×24 (머리가 큰 치비 비율): "한 칸 = 16픽셀" 그대로라 맵에서는 한 칸 반 높이로 서고 발은 칸 바닥에 놓인다 (CE.unitBox). 검 휘두르기는 24×24
     · 나무는 16×22 (잎이 윗칸으로 6픽셀 솟는다), 깃발·횃불 같은 장식은 중간 레이어(deco)에 얹는 투명 바탕 그림. 울타리는 16장면 이음 타일(auto)
     · 새 장식 타일(풀 변형·덤불·통·바위·풀포기·벽 깃발·벽 횃불·화로)을 더하고 샘플 맵에 조금 놓았다 — 통행은 tools/shot-art.js 가 확인한다 */
  const sample3 = CE.sampleProject;
  CE.sampleProject = function () {
    const P = sample3();
    const OUT = '#231b3a';
    const put = (s) => { const i = P.sprites.findIndex(q => q.id === s.id); if (i >= 0) P.sprites[i] = s; else P.sprites.push(s); return s; };
    const hs = (x, y, s) => { let n = (Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul((s | 0) + 3, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const tile = (id, name, w, h, fn, n, ms) => { const s = gen(id, name, 'tile', w, h, (x, y) => fn(x, y, 0)); if (n > 1) { s.frames = []; for (let f = 1; f < n; f++) s.frames.push(gen('', '', '', w, h, (x, y) => fn(x, y, f)).px); s.ms = ms || 200; } return put(s); };
    const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

    /* ===== 타일 ===== */
    // 풀밭: 바탕 + 짙고 밝은 얼룩 + 풀포기. v = 변형(0 보통 · 1 짙은 풀이 많은 곳 · 2 밝은 풀)
    const GR = { d2: '#2a6e3a', d: '#357f3a', m: '#479a3f', l: '#62b347', h: '#8ccb52' };
    const TUFT = [[[3, 4], [11, 2], [7, 10], [13, 13]], [[2, 3], [9, 5], [5, 11], [12, 12], [14, 6]], [[4, 6], [12, 10]]];
    const grass = (v) => (x, y) => {
      x &= 15; y &= 15;
      for (const [tx, ty] of TUFT[v]) { // 풀포기: 밝은 잎 셋과 그 아래 그늘
        if ((x === tx && y === ty) || (x === tx + 2 && y === ty) || (x === tx + 1 && y === ty - 1)) return v === 2 ? GR.h : GR.l;
        if (y === ty + 1 && x >= tx && x <= tx + 2) return GR.d;
      }
      const n = hs(x, y, 20 + v), b = Math.sin((x * 2 + y + v * 5) * Math.PI / 8) + Math.sin((y * 2 - x + v * 3) * Math.PI / 8 + 1.3);
      if (v === 1) return n < 0.06 ? GR.d2 : n < 0.3 ? GR.d : n > 0.97 ? GR.l : b > 0.7 ? '#3f8f3d' : GR.m;   // 짙은 점이 촘촘한 풀 (바탕색은 같아서 칸 경계가 드러나지 않는다)
      if (v === 2) return n < 0.05 ? GR.d : n < 0.3 ? GR.l : n > 0.95 ? GR.h : GR.m;
      return n < 0.07 ? GR.d : n < 0.13 ? GR.l : n > 0.985 ? GR.h : b > 1.25 ? '#3f8f3d' : GR.m;
    };
    tile('t_grass', '풀밭', 16, 16, grass(0));
    tile('t_grass2', '풀밭 (짙은 풀)', 16, 16, grass(1));
    tile('t_grass3', '풀밭 (밝은 풀)', 16, 16, grass(2));
    // 흙길: 따뜻한 흙색에 자갈 몇 알. 가장자리는 타일의 "거친 경계"(edge)가 풀과 섞어 준다
    tile('t_path', '흙길', 16, 16, (x, y) => {
      for (const [px, py] of [[4, 5], [11, 11], [13, 3]]) { if (x === px && y === py) return '#e8cf9c'; if ((x === px + 1 && y === py) || (x === px && y === py + 1) || (x === px + 1 && y === py + 1)) return '#a37c4e'; }
      const n = hs(x, y, 31);
      return n < 0.1 ? '#dcb97c' : n < 0.2 ? '#bb9058' : n > 0.975 ? '#a37c4e' : '#cfa567';
    });
    // 돌바닥: 크기가 다른 판석. 판석마다 왼쪽·위는 밝고 오른쪽·아래 틈은 어둡다
    const SLAB = [[0, 0, 7, 5], [7, 0, 9, 5], [0, 5, 4, 6], [4, 5, 8, 6], [12, 5, 4, 6], [0, 11, 10, 5], [10, 11, 6, 5]];
    tile('t_stone', '돌바닥', 16, 16, (x, y) => {
      const i = SLAB.findIndex(s => x >= s[0] && x < s[0] + s[2] && y >= s[1] && y < s[1] + s[3]), s = SLAB[i], lx = x - s[0], ly = y - s[1], n = hs(x, y, 40);
      if (lx === s[2] - 1 || ly === s[3] - 1) return '#565b78';
      if (ly === 0 || lx === 0) return i % 3 === 1 ? '#858aa2' : '#8e93aa';
      return n < 0.08 ? '#6f748e' : n > 0.95 ? '#8e93aa' : i % 3 === 1 ? '#767b95' : '#7d829b';
    });
    // 벽 윗면: 넓게 깔려도(동굴) 한 덩어리의 암벽처럼 보이게 어둡게. 벽 앞면: 밝은 벽돌, 맨 윗줄은 턱, 맨 아래는 그늘
    tile('t_wall', '벽 윗면', 16, 16, (x, y) => {
      const row = y >> 3, bx = (x + row * 5) % 10, by = y & 7, n = hs(x, y, 50);
      if (by === 7 || bx === 9) return '#2f3152';
      if (by === 0 || bx === 0) return '#555a7e';
      return n < 0.1 ? '#3c4064' : n > 0.94 ? '#555a7e' : '#454a6e';
    });
    tile('t_wall_f', '벽 앞면', 16, 16, (x, y) => {
      if (y === 0) return '#a3a8be'; if (y === 1) return '#7e84a2'; if (y >= 14) return y === 14 ? '#2c2e4e' : '#222340';
      const row = (y - 2) >> 2, by = (y - 2) & 3, bx = (x + row * 4) & 7, n = hs(x, y, 51);
      if (by === 3 || bx === 7) return '#34365a';
      if (by === 0) return '#7e84a2';
      if (by === 2) return '#565b7c';
      return n < 0.12 ? '#5c6182' : '#666b8a';
    });
    // 집 앞면: 회벽에 나무 기둥, 가운데 창. 지붕: 기왓장을 어긋나게
    tile('t_house_f', '집 앞면', 16, 16, (x, y) => {
      if (y === 0) return '#5a2a3c'; if (y === 1) return '#74452c';
      if (y >= 14) return y === 14 ? ((x + 3) % 6 === 0 ? '#52566e' : '#7b8098') : '#52566e';
      if (x === 0 || x === 15) return '#8a5a36'; if (x === 1 || x === 14) return '#5e3a24';
      if (inR(x, y, 4, 3, 11, 11)) {
        if (y === 11) return '#a8744a'; if (x === 4 || x === 11 || y === 3) return '#5e3a24'; if (x === 7 || x === 8 || y === 7) return '#74452c';
        return x + y < 13 ? '#bfe9ff' : (x + y) % 5 === 0 ? '#8fd0ff' : '#5fb0e0';
      }
      if (y === 12 && x >= 3 && x <= 12) return '#c9b184';
      return hs(x, y, 52) < 0.08 ? '#d8c598' : y === 2 ? '#d8c598' : '#ecdcb6';
    });
    tile('t_roof', '지붕', 16, 16, (x, y) => {
      const row = y >> 2, by = y & 3, bx = (x + row * 2) & 3;
      if (by === 3) return '#742c46';
      if (bx === 3) return by === 0 ? '#a8434e' : '#8a3548';
      return by === 0 ? '#d77a62' : by === 1 && bx === 0 ? '#c25a54' : '#b04a50';
    });
    tile('t_door', '문', 16, 16, (x, y) => {
      if (x < 4 || x > 11 || y < 2 || (y === 2 && (x < 6 || x > 9)) || (y === 3 && (x === 4 || x === 11))) return 0;
      if (x === 4 || x === 11 || y === 2 || (y === 3 && (x === 5 || x === 10))) return '#4a2a20';
      if (y === 15) return '#4a2a20';
      if (x === 9 && (y === 9 || y === 10)) return y === 9 ? '#ffe08a' : '#c8902e';
      if (y === 6 || y === 12) return '#3d2620';
      return x === 7 ? '#7a4a2c' : x === 5 || x === 8 ? '#b47a48' : '#9a6238';
    });
    // 물: 잔물결 세 장면. 밝은 물마루가 조금씩 옆으로 밀린다
    const WAVE = [[2, 2, 4], [10, 5, 4], [5, 9, 3], [12, 12, 3], [1, 13, 3]];
    tile('t_water', '물', 16, 16, (x, y, f) => {
      for (const [wx, wy, wl] of WAVE) {
        const d = (x - wx - f * 2 - (wy % 2 ? 1 : 0) * f + 32) & 15;
        if (y === wy && d < wl) return d === 0 ? '#e2f6ff' : '#8fd0ff';
        if (y === wy + 1 && d >= 1 && d < wl + 1) return '#2468be';
      }
      const n = hs(x, y, 60);
      return (y + (x >> 2)) % 8 === 7 ? '#2a72c8' : n < 0.05 ? '#3a8ce0' : '#2f7fd4';
    }, 3, 380);
    // 나무(16×22): 아래 16줄은 풀밭 + 줄기와 그늘, 위로 솟은 둥근 잎은 덩어리마다 왼쪽 위가 밝고 오른쪽 아래가 어둡다 (층진 잎)
    const LOBE = [[7.5, 4.6, 5.0], [4.3, 8.6, 4.4], [10.7, 8.6, 4.4], [7.5, 10.2, 4.3]];
    const leaf = (lobes, x, y, seed) => {
      const hit = (px, py) => { let w = -1; lobes.forEach((l, i) => { if (Math.hypot(px - l[0], py - l[1]) <= l[2]) w = i; }); return w; };
      const w = hit(x, y); if (w < 0) return 0;
      if (hit(x - 1, y) < 0 || hit(x + 1, y) < 0 || hit(x, y - 1) < 0 || hit(x, y + 1) < 0) return '#17402f';
      const l = lobes[w], t = ((x - l[0]) + (y - l[1]) * 1.2) / l[2] + (hs(x, y, seed) - 0.5) * 0.5;
      return t < -0.85 ? '#7fc04c' : t < -0.25 ? '#4c9c40' : t < 0.55 ? '#2f7a3b' : '#225a36';
    };
    tile('t_tree', '나무', 16, 22, (x, y) => {
      const c = leaf(LOBE, x, y, 70); if (c) return c;
      if (y < 6) return 0;
      if (y >= 13 && y <= 19 && x >= 6 && x <= 9) return x === 6 ? '#8a6038' : x === 9 || y === 14 ? '#4f3222' : '#6e4a2c';
      if (y === 20 && x >= 5 && x <= 10) return '#4f3222';
      if (Math.hypot((x - 7.5) / 6.5, (y - 19.5) / 2.2) < 1) return hs(x, y, 71) < 0.3 ? GR.d : GR.d2; // 나무 그늘
      return grass(0)(x, y - 6);
    });
    // 덤불 · 통 · 바위 · 풀포기 · 꽃 (중간 레이어에 얹는 투명 바탕 장식)
    tile('t_bush', '덤불', 16, 16, (x, y) => {
      const c = leaf([[5, 9.4, 4.2], [10.6, 9.4, 4.2], [7.6, 6.6, 4.3]], x, y, 72);
      if (c) return (x === 4 && y === 8) || (x === 10 && y === 6) || (x === 11 && y === 11) ? '#ff8fa3' : c;
      return y === 14 && x >= 2 && x <= 13 ? GR.d2 : 0;
    });
    tile('t_barrel', '통', 16, 18, (x, y) => {
      const hw = y < 2 ? 4 + y : y > 15 ? 5 : y < 5 || y > 12 ? 6 : 7, dx = x - 7.5;
      if (Math.abs(dx) > hw) return 0;
      if (Math.abs(dx) > hw - 1 || y === 0 || y === 17) return OUT;
      if (y <= 3) return y === 1 ? '#b98a56' : (x + y) % 3 === 0 ? '#7a5234' : '#946a40';          // 뚜껑
      if (y === 5 || y === 12) return x < 6 ? '#aeb3c8' : '#6e748c';                                 // 쇠테
      return dx < -3.5 ? '#c08a52' : dx > 3.5 ? '#6e4628' : x % 3 === 1 ? '#8a5a36' : '#a4703f';
    });
    tile('t_rock', '바위 (장식)', 16, 16, (x, y) => {
      const st = [[5, 10, 3.6, 2.6], [11, 12, 2.6, 1.9]];
      for (const [cx, cy, rx, ry] of st) { const d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d <= 1) return d > 0.74 ? (y > cy ? OUT : '#52566e') : x - cx + (y - cy) < -1.5 ? '#b9bdd0' : y > cy ? '#6e748c' : '#8e94a8'; }
      return 0;
    });
    tile('t_tuft', '풀포기 (장식)', 16, 16, (x, y) => {
      const bl = [[3, 12, 5], [5, 13, 7], [7, 12, 6], [11, 13, 4], [13, 12, 5], [9, 13, 3]];
      for (const [bx, by, bh] of bl) { if (x === bx && y <= by && y > by - bh) return y === by - bh + 1 ? GR.h : (bx + y) % 3 === 0 ? GR.l : '#57a843'; if (x === bx + 1 && y === by) return GR.d2; }
      return 0;
    });
    const flowers = (list) => (x, y) => {
      for (const [fx, fy, c, mid] of list) { const d = Math.abs(x - fx) + Math.abs(y - fy); if (d === 0) return mid; if (d === 1) return c; if (x === fx && (y === fy + 2 || y === fy + 3)) return '#2f7d3b'; if (y === fy + 3 && x === fx + 1) return '#57a843'; }
      return 0;
    };
    tile('t_flower', '꽃', 16, 16, flowers([[4, 4, '#ffffff', '#ffd75e'], [11, 8, '#ff9fb8', '#ffe9a8'], [6, 11, '#ffffff', '#ffd75e']]));
    tile('t_flower2', '꽃 (분홍)', 16, 16, flowers([[3, 9, '#ff9fb8', '#ffe9a8'], [9, 3, '#ffffff', '#ffd75e'], [12, 10, '#ffd75e', '#ef7d57'], [7, 7, '#c9a6ff', '#ffffff']]));
    // 울타리: 이음 타일(16장면 = 위1·오른쪽2·아래4·왼쪽8 에 울타리가 있는가). 옆으로 이어지면 가로대 두 줄, 위아래로 이어지면 기둥 사이를 세로 널로 잇는다
    {
      const WD = { l: '#d6a468', m: '#b07c48', d: '#7c5230' };
      const fence = (mask) => (x, y) => {
        const hor = (mask & 10) !== 0 || !(mask & 5), posts = hor ? [3, 11] : [7];
        for (const px of posts) if (x >= px && x <= px + 1) { if (y === 3) return '#4a2e22'; if (y >= 4 && y <= 13) return x === px ? (y === 4 ? '#ecc38a' : WD.l) : WD.m; if (y === 14) return '#4a2e22'; }
        for (const px of posts) if (x === px + 2 && y >= 4 && y <= 13) return '#4a2e22';
        if (hor) {
          const on = (x < 3 ? (mask & 8) || !(mask & 2) : x > 12 ? (mask & 2) || !(mask & 8) : true) || !(mask & 10);
          if (on) for (const ry of [6, 10]) { if (y === ry) return WD.l; if (y === ry + 1) return WD.d; if (y === ry + 2) return '#4a2e22'; }
        }
        if (x >= 7 && x <= 8 && (((mask & 1) && y < 3) || ((mask & 4) && y > 13))) return x === 7 ? WD.m : WD.d;
        if ((x === 6 || x === 9) && (((mask & 1) && y < 2) || ((mask & 4) && y > 14))) return OUT;
        return 0;
      };
      const s = gen('t_fence', '울타리', 'tile', 16, 16, fence(0)); s.frames = []; for (let m = 1; m < 16; m++) s.frames.push(gen('', '', '', 16, 16, fence(m)).px); s.ms = 100000;
      put(s);
    }
    // 벽에 거는 깃발(보라 바탕에 금 문양) · 벽 횃불 · 화로(16×24, 돌 받침 위의 불)
    tile('t_banner', '깃발 (벽 장식)', 16, 16, (x, y) => {
      if (y === 1) return x >= 2 && x <= 13 ? (x === 2 || x === 13 ? '#f2c14e' : '#7a5234') : 0;
      if (y === 0 || x < 4 || x > 11) return 0;
      const tip = y - 11, cut = tip > 0 && Math.abs(x - 7.5) < tip;       // 아래는 제비꼬리
      if (y > 14 || cut) return 0;
      if (x === 4 || x === 11 || y === 14 || (tip >= 0 && Math.abs(x - 7.5) < tip + 1)) return '#3c2470';
      if (y === 2) return '#f2c14e';
      const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7);
      if (dx + dy < 2.6) return dx + dy < 1.2 ? '#fff0b8' : '#f2c14e';        // 금 마름모
      if ((dy === 3 && dx < 1) || (dx > 2 && dx < 3 && dy < 0.5)) return '#c8902e';
      return x <= 6 ? '#8457cc' : x >= 10 ? '#55309a' : '#6a3fb0';
    });
    const flame = (cx, by, x, y, f) => { // 불꽃: by = 맨 아랫줄. 장면마다 끝이 흔들린다
      const hgt = 7, t = by - y; if (t < 0 || t > hgt) return 0;
      const sway = (f === 1 ? 1 : f === 2 ? -1 : 0) * (t > 3 ? 1 : 0), w = t < 2 ? 2.6 : t < 4 ? 2.2 - (f === 1 ? 0.3 : 0) : t < 6 ? 1.3 : 0.6, dx = Math.abs(x - cx - sway);
      if (dx > w) return 0;
      return dx < w - 1.6 && t < 4 ? '#fff6c8' : dx < w - 0.8 && t < 6 ? '#ffd75e' : t > 5 ? '#e4573a' : '#f58a3c';
    };
    tile('t_wtorch', '벽 횃불', 16, 16, (x, y, f) => {
      const c = flame(7.5, 9, x, y, f); if (c) return c;
      if (y >= 10 && y <= 11 && x >= 5 && x <= 10) return y === 10 ? '#8a90a6' : '#52566e';
      if (y >= 12 && y <= 14 && x >= 7 && x <= 8) return x === 7 ? '#8a6038' : '#5e3a24';
      return 0;
    }, 3, 150);
    tile('t_torch', '화로', 16, 24, (x, y, f) => {
      const c = flame(7.5, 9, x, y, f); if (c) return c;
      if (y >= 9 && y <= 11) { const hw = y === 9 ? 6 : y === 10 ? 5.5 : 4; if (Math.abs(x - 7.5) <= hw) return Math.abs(x - 7.5) > hw - 1 ? OUT : y === 9 ? '#b9bdd0' : x < 7 ? '#8e94a8' : '#6e748c'; }
      if (y >= 12 && y <= 22 && x >= 4 && x <= 11) {
        if (x === 4 || x === 11 || y === 22) return OUT;
        const row = (y - 12) >> 2, by = (y - 12) & 3, bx = (x + row * 3) % 6;
        return by === 3 || bx === 5 ? '#3d4160' : by === 0 ? '#9aa0b6' : x > 8 ? '#666b86' : '#7d829b';
      }
      if (y === 23 && x >= 3 && x <= 12) return x === 3 || x === 12 ? OUT : '#52566e';
      if (y === 22 && (x === 3 || x === 12)) return OUT;
      return 0;
    }, 3, 150);
    // 가구(시험의 탑): 난간 · 책장
    tile('t_rail', '난간', 16, 16, (x, y) => {
      if (y === 7 || y === 10) return OUT; if (y === 8) return '#d6a468'; if (y === 9) return '#b07c48';
      if (y > 10 && y <= 15 && x % 5 >= 1 && x % 5 <= 2) return y === 15 ? OUT : x % 5 === 1 ? '#b07c48' : '#7c5230';
      return 0;
    });
    tile('t_shelf', '책장', 16, 32, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 31) return '#4a2a20';
      if (y === 1 || x === 1) return '#a4703f'; if (x === 14) return '#6e4628';
      const by = (y - 2) % 7, sh = Math.floor((y - 2) / 7);
      if (by === 6 || by === 5) return by === 5 ? '#8a5a36' : '#4a2a20';
      const bk = x - 2, id = (bk + sh * 3) % 6, hgt = [5, 4, 5, 3, 5, 4][(bk + sh) % 6];
      if (5 - by > hgt) return '#3a2030';
      const col = ['#c0455a', '#3f6fc0', '#3f9a55', '#e2b24a', '#8457cc', '#aeb3c8'][id];
      return 5 - by === hgt ? CE.shade(col, 1.25) : by === 3 ? '#f2e2b0' : col;
    });

    /* ===== 캐릭터 (16×24 치비) =====
       글자: k 외곽선 · h/H/i 머리(중간·어두움·밝음) · s/S 살(밝음·그늘) · e 눈 · r 볼 · b/B/l 옷 · y/Y 장식 · c/C 망토 · p 바지 · f 신 · w 흰색 · g/G 쇠 · x 검기 */
    const skin = { k: OUT, e: '#2a2044', r: '#f29a8e', s: '#fcd7b0', S: '#e3a67e', w: '#ffffff', g: '#e4eaf6', G: '#9aa3c0', x: '#bfeaff' };
    const pal = (o) => Object.assign({}, skin, o);
    const FACE = (a) => ['.kHssssssssssHk.', '.kHssessssessHk.', '..kssessssessk..', '..kSrssssssrSk..', '...kkSssssSkk...'].map(r => r.replace(/H/g, a || 'H'));
    const TOP = {
      hero: ['......kk........', '....kkiikkkk....', '...kiiiiihhhk...', '..kiiihhhhhhhk..', '.kiihhhihhhhhHk.', '.kihhhiihhhhhHk.', '.khhhhihhihhhHk.', '.khhshhhsshhsHk.'],
      short: ['................', '....kkkkkkkk....', '...kiihhhhhhk...', '..kiihhhhhhhhk..', '.kiihhhhhhhhhHk.', '.kihhhhhhhhhhHk.', '.khhhhhhhhhhhHk.', '.khhshhsshhshHk.'],
      hood: ['................', '....kkkkkkkk....', '...kllbbbbbbk...', '..kllbbbbbbbbk..', '.klbbbbbbbbbbBk.', '.kwwwwwwwwwwwwk.', '.kbhhhhhhhhhhBk.', '.kbhhshhsshshBk.'],
      band: ['................', '....kkkkkkkk....', '...kyyyyyyyyk...', '..kyyyyyyyyyyk..', '.kyyyyyyyyyyyYk.', '.kYYYYYYYYYYYYk.', '.khssssssssshHk.', '.khssssssssssHk.'],
      knot: ['......kkkk......', '.....khhhhk.....', '....kkhhhhkk....', '..kkihhhhhhhkk..', '.kiihhhhhhhhhHk.', '.kyyyyyyyyyyyyk.', '.khhhhhhhhhhhHk.', '.khhshhsshhshHk.'],          // 상투 + 머리띠
      straw: ['................', '......kkkk......', '....kkyyyykk....', '..kkyyyYyyyykk..', 'kkyyyYyyyyYyyykk', 'kYYYYYYYYYYYYYYk', '.kkhhhhhhhhhhkk.', '.khhshhsshhshHk.'],          // 헤진 삿갓
      gache: ['....kkkkkkkk....', '..kkhhhhhhhhkk..', '.khhihhhhhhhhhk.', 'khhihhhyyhhhhhHk', 'khihhhhyyhhhhhHk', 'khhhhhhhhhhhhhHk', '.khhhhhhhhhhhHk.', '.khhhsshhsshhHk.'],          // 큰 가체 + 떨잠
      gat: ['................', '.....kkkkkk.....', '.....kggggk.....', '.....kgGGGk.....', '.....kgGGGk.....', 'kkkkkkyyyykkkkkk', 'kgggggggggGGGGGk', '.kkkkkkkkkkkkkk.']                // 갓
    };
    const BODY2 = {
      // 망토: 양어깨에서 내려와 옆으로 퍼진다
      cape: ['...kccyyyycck...', '..kccbbyybbcck..', '.kcckbbbbbbkcck.', '.kcCksbyybskCck.', '.kcCkkbbbbkkCck.', '.kcCCkBBBBkCCck.', '..kCCkppkppkCCk.', '..kkCkppkppkCkk.', '...kkkffkffkkk..', '....kfffkfffk...', '....kkkkkkkkk...'],
      tunic: ['....kklyylkk....', '...kllbyybbbk...', '..kslbbbbbbBsk..', '..kskbbyybbksk..', '..kkkbbbbbBkkk..', '....kyyyyyyk....', '....kBBBBBBk....', '....kppkkppk....', '....kppkkppk....', '...kfffkkfffk...', '...kkkkkkkkkk...'],
      apron: ['....kksssskk....', '..kkssyyyysskk..', '.ksssyyyyyysssk.', '.kssklyyyyykssk.', '.kSSklyyyyykSSk.', '..kkklyyyyyYkk..', '....kyyyyyYk....', '....kppkkppk....', '....kppkkppk....', '...kfffkkfffk...', '...kkkkkkkkkk...'],
      robe: ['....kklyylkk....', '...kllbyybbbk...', '..kllbbyybbbBk..', '..kslbbyybbBsk..', '..kkbbbyybbBkk..', '...klbbyybbBk...', '...klbbbbbbBk...', '..klbbbbbbbbBk..', '..klbbbbbbbBBk..', '..kBBBBBBBBBBk..', '..kkkkkkkkkkkk..'],
      rags: ['....kkbbbbkk....', '...kbbbyybbbk...', '..ksbbbbbbbBsk..', '..kskbByyBbksk..', '..kkkbbbbbBkkk..', '....kbBbbBBk....', '....kBkBBkBk....', '....ksskkssk....', '....ksskkssk....', '...kssskksssk...', '...kkkkkkkkkk...'],
      hanbok: ['....kklwwlkk....', '...kllbwwbbbk...', '..ksllbwybbBsk..', '..kskkbyybkksk..', '..kkkpppppppkk..', '...kpqpppppPk...', '..kpqppppppPPk..', '..kpqpppppppPk..', '.kpqppppppppPPk.', '.kPPPPPPPPPPPPk.', '.kkkkkkkkkkkkkk.']                      // 저고리 + 넓은 치마
    };
    const fig = (top, face, body) => top.concat(face, body);
    const bob = (rows) => ['................'].concat(rows.slice(0, 20), [rows[20], rows[22], rows[23]]).map(r => r.padEnd(rows[0].length, '.')); // 걷는 장면: 몸이 한 점 내려앉고 다리가 짧아진다
    const walk = (id, name, p, rows) => put(anim(id, name, 'char', p, [rows, bob(rows)], 120));
    const still = (id, name, p, rows) => put(art(id, name, 'char', p, rows));
    // 뒷모습: 얼굴 자리를 머리카락으로 덮고, 몸은 망토(또는 등)로
    const BACKHEAD = ['.kHhhHhhhHhhhHk.', '.kHhHhhHhhhHhHk.', '..kHhhHhhHhhHk..', '..kkHHhHhhHHkk..', '...kkkHHHHkkk...'];
    const CAPEBACK = ['...kcccccccck...', '..kcccccccccck..', '.kccccCccCcccck.', '.kcccCccccCccck.', '.kccCcccccCcCck.', '.kcCccCccCccCck.', '..kCcCCcCCcCCk..', '..kkCkppkppkCkk.', '...kkkffkffkkk..', '....kfffkfffk...', '....kkkkkkkkk...'];
    // 검 휘두르기 3장면(24×24): 몸은 가운데 그대로, 검이 오른쪽에서 머리 위 → 비스듬히 → 앞으로
    const swing24 = (rows, i) => {
      const g2 = rows.map(r => ('....' + r + '....').split(''));
      const dot = (x, y, ch) => { x = Math.round(x); y = Math.round(y); if (y >= 0 && y < 24 && x >= 0 && x < 24) g2[y][x] = ch; };
      if (i === 0) { for (let y = 3; y < 15; y++) { dot(18, y, 'g'); dot(19, y, 'G'); } dot(18, 2, 'w'); dot(17, 15, 'y'); dot(18, 15, 'y'); dot(19, 15, 'y'); dot(20, 15, 'y'); dot(18, 16, 'Y'); dot(18, 17, 'Y'); }
      else if (i === 1) { for (let k = 0; k < 8; k++) { dot(17 + k * 0.8, 15 - k, 'g'); dot(18 + k * 0.8, 15 - k, 'G'); } dot(16, 15, 'y'); dot(17, 16, 'y'); dot(16, 16, 'Y'); for (let k = 0; k < 7; k++) dot(20.5 + k * 0.45, 2 + k, 'x'); for (let k = 0; k < 5; k++) dot(21.5 + k * 0.4, 3 + k, 'w'); }
      else { for (let x = 17; x < 24; x++) { dot(x, 16, 'g'); dot(x, 17, 'G'); } dot(23, 16, 'w'); dot(16, 15, 'y'); dot(16, 16, 'y'); dot(16, 17, 'y'); dot(16, 18, 'y'); dot(15, 16, 'Y'); for (let k = 0; k < 9; k++) dot(23 - k * 0.25, 5 + k, 'x'); for (let k = 0; k < 6; k++) dot(22 - k * 0.2, 7 + k, 'w'); }
      return g2.map(r => r.join(''));
    };
    const swings = (id, name, p, rows) => put(anim(id, name, 'char', p, [swing24(rows, 0), swing24(rows, 1), swing24(rows, 2)], 110));

    // 주인공: 은발, 보라 망토, 남색 옷에 금 장식
    const heroP = pal({ h: '#c9d2ea', i: '#f6f8ff', H: '#8e98c0', b: '#3d3470', B: '#2a2452', y: '#f2c14e', Y: '#c8902e', c: '#8457cc', C: '#5a35a0', p: '#3a3560', f: '#6e4a36' });
    const HERO = fig(TOP.hero, FACE(), BODY2.cape), HEROBACK = fig(TOP.hero.slice(0, 7).concat(['.khhhhhhhhhhhHk.']), BACKHEAD, CAPEBACK);
    still('sp_hero', '주인공', heroP, HERO); walk('sp_hero_walk', '주인공 걷기', heroP, HERO); swings('sp_hero_atk', '주인공 검 휘두르기', heroP, HERO);
    still('sp_hero_back', '주인공 뒷모습', heroP, HEROBACK); walk('sp_hero_backwalk', '주인공 뒷모습 걷기', heroP, HEROBACK);
    // 동료 기사: 금발에 붉은 두건(흰 테), 붉은 옷
    const allyP = pal({ h: '#f5d26a', H: '#c79a3c', i: '#fff0b0', b: '#c8414e', B: '#8e2b44', l: '#e8706a', y: '#ffffff', Y: '#aeb3c8', p: '#f1e6d2', f: '#8a5a36' });
    const ALLY = fig(TOP.hood, FACE('b'), BODY2.tunic);
    still('sp_ally', '동료 기사', allyP, ALLY); walk('sp_ally_walk', '동료 걷기', allyP, ALLY); swings('sp_ally_atk', '동료 검 휘두르기', allyP, ALLY);
    // 마을 사람들
    still('sp_smith', '대장장이', pal({ s: '#c98f62', S: '#a06a44', h: '#4a3a3a', H: '#3a2c30', b: '#d9623e', B: '#a8412e', y: '#5c607e', Y: '#3d4160', l: '#9aa0b6', p: '#3a3560', f: '#3d2620', r: '#b87858' }), fig(TOP.band.map(r => r.replace(/y/g, 'b').replace(/Y/g, 'B')), FACE('h'), BODY2.apron));
    const elderRows = fig(TOP.short, FACE(), BODY2.robe); elderRows[11] = '..kSrhhhhhhrSk..'; elderRows[12] = '...kkhhhhhhkk...'; elderRows[13] = '....kkhhhhkk....'; elderRows[14] = '...kllbhhbbbk...'; // 흰 수염
    still('sp_elder', '마을 어르신', pal({ h: '#eef1fa', i: '#ffffff', H: '#b9bdd0', b: '#7a4cc4', B: '#55309a', l: '#9a72dc', y: '#f2c14e' }), elderRows);
    still('sp_merchant', '상인', pal({ h: '#3fae5a', i: '#7fd47a', H: '#2a7a48', b: '#ef7d57', B: '#b8503c', l: '#ffa07a', y: '#fff0b8', Y: '#c8902e', p: '#3d4a7a', f: '#6e4a36' }), fig(TOP.short, FACE(), BODY2.tunic));
    // 고블린: 초록 살갗, 뾰족한 귀, 붉은 눈, 누더기. 주술사는 보라 두건에 불꽃 지팡이
    const GOBHEAD = ['................', '................', '.....kkkkkk.....', '...kksssssskk...', '..kssssssssssk..', 'k.kssssssssssk.k', 'kskssssssssssksk', 'kssssssssssssSsk', '.kksssssssssSkk.', '..ksewsssswesk..', '..ksssssssssSk..', '..kSswkkkkwsSk..', '...kkSSSSSSkk...'];
    const gobP = pal({ s: '#8fce5a', S: '#5a9a44', e: '#d8344a', w: '#fff6c8', b: '#9a6a3c', B: '#6e4628', y: '#d6a468', r: '#5a9a44' });
    const GOB = GOBHEAD.concat(BODY2.rags);
    put(anim('sp_goblin', '고블린', 'char', gobP, [GOB, bob(GOB)], 460)); walk('sp_goblin_walk', '고블린 걷기', gobP, GOB);
    const SHAMAN = ['.......kk.......', '......kbbk......', '.....kbbbbk..o..', '....kblbbbbk.oo.', '...kblbbbbbbkok.', '..kblbbbbbbbBkyk', '..kbkkkkkkkkBkyk', '..kkseekkeeskkyk', '..kbkseksekkBkyk', '..kbBkkkkkkBBkyk', '..kbbBBBBBBbBkyk', '...kbbbyybbbkkyk', '..klbbbyybbbBkyk',
      '..klbbbbbbbbsskk', '..klbbbbbbbbBkyk', '..klbbbbbbbbBkyk', '..klbbbbbbbbBkyk', '.klbbbbbbbbbbByk', '.klbbbbbbbbbbByk', '.klbbBbbbbBbbByk', '.kbbBBbbbbBBbByk', '.kBBkkBBBBkkBByk', '.kkk..kkkk..kkk.', '................'];
    const shamP = pal({ b: '#6a3fb0', B: '#4a2a84', l: '#8457cc', s: '#8fce5a', e: '#ffe08a', y: '#8a5a36', o: '#ff9fe0' });
    const SHAMAN2 = SHAMAN.map((r, i) => i === 2 ? '.....kbbbbk.o...' : i === 3 ? '....kblbbbbk.oo.' : r); // 지팡이 끝의 불꽃이 흔들린다
    SHAMAN[23] = SHAMAN2[23] = '.kkk..kkkk..kkk.';
    put(anim('sp_shaman', '고블린 주술사', 'char', shamP, [SHAMAN, SHAMAN2], 300)); walk('sp_shaman_walk', '고블린 주술사 걷기', shamP, SHAMAN);
    Object.assign(P.chars.find(c => c.id === 'ch_shaman') || {}, { sprite: 'sp_shaman', walkSprite: 'sp_shaman_walk' });
    // 슬라임: 둥근 몸에 윤기 한 줄, 큰 눈, 아래로 갈수록 짙어진다. 둘째 장면은 납작하게 퍼진다
    const SLIME = ['................', '................', '................', '.....kkkkkk.....', '...kkllggggkk...', '..klwwlggggggk..', '.klwwlggggggggk.', '.klwlgggggggggk.', 'kglgggggggggggdk', 'kgggekgggekggddk', 'kgggewgggewggddk', 'kggggggggggggddk', 'kdgggggrrggggddk', '.kddggggggggddk.', '..kkddddddddkk..', '....kkkkkkkk....'];
    const SLIME2 = ['................', '................', '................', '................', '................', '....kkkkkkkk....', '..kkllggggggkk..', '.klwwlgggggggdk.', 'kglwlggggggggddk', 'kgggekgggekggddk', 'kgggewgggewggddk', 'kggggggggggggddk', 'kdgggggrrggggddk', 'kkddggggggggddkk', '.kkkddddddddkkk.', '...kkkkkkkkkk...'];
    const slimeP = (g2, l, d, r) => ({ k: OUT, g: g2, l, d, w: '#ffffff', e: '#231b3a', r });
    put(anim('sp_slime', '슬라임', 'char', slimeP('#4fc46a', '#9be88a', '#2f9460', '#2f9460'), [SLIME, SLIME2], 380));
    put(anim('sp_pslime', '독 슬라임', 'char', slimeP('#9b62e0', '#d0a8ff', '#6a3fb0', '#6a3fb0'), [SLIME, SLIME2], 340));
    // 왕슬라임(24×22): 금관을 쓴 큰 붉은 슬라임
    const KING = ['........y...y...y.......', '.......kyk.kyk.kyk......', '.......kyykyyykyyk......', '.......kyyyyyyyyyk......', '.......kyYrYyYrYyk......', '......kkkkkkkkkkkkk.....', '....kkllllgggggggkkk....', '...kllwwllgggggggggdk...', '..kllwwlggggggggggggdk..', '..klwwlgggggggggggggdk..', '.kglwlggggggggggggggddk.', '.kgglggggggggggggggggdk.',
      'kggggekkggggggekkggggddk', 'kggggewkggggggewkggggddk', 'kggggekkggggggekkggggddk', 'kgggggggggggggggggggdddk', 'kdggggggkkkkkkkgggggdddk', 'kdgggggggwwwwwgggggddddk', 'kddggggggggggggggggddddk', '.kdddggggggggggggdddddk.', '..kkdddddddddddddddkkk..', '....kkkkkkkkkkkkkkkk....'];
    const KING2 = ['........................'].concat(KING.slice(0, 11), KING.slice(12));
    put(anim('sp_boss', '왕슬라임', 'char', Object.assign(slimeP('#e2554e', '#ffa08a', '#a8323e', '#a8323e'), { y: '#f2c14e', Y: '#c8902e', r: '#58c7ff' }), [KING, KING2], 460));
    // 불 정령 · 도깨비불: 얼굴이 있는 불꽃. 바닥에서 조금 떠 있다
    const FLAME1 = ['.......o........', '......oo........', '......ooo...o...', '.....ooyo..oo...', '....ooyyoo.oo...', '....oyyyyooo....', '...ooyyyyyoo....', '...oyywyywyoo...', '..ooyywyywyyo...', '..oyyyyyyyyyo...', '..oyykwyykwyo...', '..oyykkyykkyo...', '..ooyyyyyyyoo...', '...ooyykkyoo....', '...rooyyyoor....', '....rroooorr....', '.....rrrrrr.....', '................'];
    const FLAME2 = ['................', '........o.......', '...o...oo.......', '...oo..ooo......', '...oo.ooyoo.....', '....oooyyyoo....', '....ooyyyyyoo...', '...ooywyywyyo...', '...oyywyywyyoo..', '...oyyyyyyyyyo..', '...oykwyykwyyo..', '...oykkyykkyyo..', '...ooyyyyyyyoo..', '....ooykkyyoo...', '....rooyyyoor...', '....rroooorr....', '.....rrrrrr.....', '................'];
    const fireP = { o: '#f58a3c', y: '#ffd75e', w: '#fff6c8', r: '#c8413a', k: '#5a2030' };
    put(anim('sp_spirit', '불 정령', 'char', fireP, [FLAME1, FLAME2], 200));
    put(anim('sp_wisp', '도깨비불', 'char', { o: '#3f8ae0', y: '#7fd0ff', w: '#eafaff', r: '#2a4fa8', k: '#1c2a6a' }, [FLAME1, FLAME2], 200));
    // 소품: 보물상자 · 레버 · 모닥불 · 팻말
    still('sp_chest', '보물상자', { k: OUT, b: '#b07c48', B: '#7c5230', l: '#d6a468', y: '#f2c14e', Y: '#c8902e', w: '#fff6c8' }, [
      '................', '................', '................', '................', '..kkkkkkkkkkkk..', '.kllllllllllllk.', 'kybbbbbyybbbbbyk', 'kyBBBBBYYBBBBByk', 'kyyyyyyyyyyyyyyk', 'kkkkkkkwwkkkkkkk', 'kybbbbkyykbbbbyk', 'kybbbbbYYbbbbbyk', 'kybbbbbbbbbbbbyk', 'kyBBBBBBBBBBBByk', 'kYYYYYYYYYYYYYYk', 'kkkkkkkkkkkkkkkk']);
    still('sp_lever', '레버', { k: OUT, g: '#aeb3c8', G: '#6e748c', r: '#e2554e', R: '#a8323e', w: '#ffb3a7', b: '#7d829b', B: '#52566e', l: '#9aa0b6' }, [
      '................', '..........kk....', '.........krrk...', '.........kwrRk..', '.........krRk...', '.........kgk....', '........kgGk....', '........kgk.....', '.......kgGk.....', '.......kgk......', '....kkkkGkkkk...', '...kllllllllBk..', '..klbbbbbbbbbBk.', '..kbbbbbbbbbBBk.', '..kBBBBBBBBBBBk.', '..kkkkkkkkkkkkk.']);
    const FIRE_A = ['................', '.......o........', '......ooo.......', '......oyo..o....', '.....ooyoo.o....', '.....oyyyo......', '....ooywyoo.....', '....oyywyyo.....', '....oyywyyo.....', '....ooyyyoo.....', '..kk.ooyoo.kk...', '.kbbkkoookkbbk..', '..kbbbkkkbbbk...', '.kBbbkBBBkbbBk..', '.kkkkk...kkkkk..', '................'];
    const FIRE_B = ['................', '................', '........o.......', '..o....ooo......', '..o...ooyo......', '.....ooyyoo.....', '.....oyywyo.....', '....ooywwyoo....', '....oyywwyyo....', '....ooyyyyoo....', '..kk.ooyyo.kk...', '.kbbkkoookkbbk..', '..kbbbkkkbbbk...', '.kBbbkBBBkbbBk..', '.kkkkk...kkkkk..', '................'];
    put(anim('sp_fire2', '모닥불', 'char', { k: OUT, o: '#f58a3c', y: '#ffd75e', w: '#fff6c8', b: '#9a6a3c', B: '#6e4628' }, [FIRE_A, FIRE_B], 200));
    still('sp_sign', '팻말', { k: OUT, b: '#c08a52', B: '#8a5a36', l: '#e0b47a', d: '#5e3a24' }, [
      '................', '.kkkkkkkkkkkkkk.', 'kllllllllllllllk', 'klbbbbbbbbbbbbBk', 'kbbddddbdddbbbBk', 'kbbbbbbbbbbbbbBk', 'kbbdddbbddddbbBk', 'kbBBBBBBBBBBBBBk', '.kkkkkkBBkkkkkk.', '......klBk......', '......klBk......', '......klBk......', '......klBk......', '......klBk......', '.....kkBBkk.....', '.....kkkkkk.....']);
    // 등불 아래의 판: 각설이(헤진 삿갓·누더기) · 노름꾼(상투·청록 저고리) · 색주가 주모(가체·다홍 치마) · 판주(갓·흰 탈·남색 도포) · 물귀신 · 장승
    const idle = (id, name, p, rows) => put(anim(id, name, 'char', p, [rows, bob(rows)], 460));
    idle('sp_gaksuri', '각설이', pal({ h: '#6e4a36', H: '#4a3028', y: '#d9b46a', Y: '#a07a3c', s: '#e8b88a', S: '#c08a62', b: '#7d829b', B: '#52566e', r: '#c08a62' }), fig(TOP.straw, FACE('h'), BODY2.rags.slice(0, 7).concat(BODY2.tunic.slice(7))));
    idle('sp_gambler', '노름꾼', pal({ h: '#2e2a44', i: '#4a4668', H: '#1e1a34', y: '#e2554e', b: '#2f9a8a', B: '#1f6a6a', l: '#5fc4a8', Y: '#f2c14e', p: '#e8e2d2', f: '#3d2620' }), fig(TOP.knot, FACE(), BODY2.tunic).map((r, i) => i === 18 ? '....kYYYYYYk....' : r));
    idle('sp_madam', '색주가 주모', pal({ h: '#2e2a44', i: '#565078', H: '#1e1a34', y: '#f2c14e', b: '#f0e2c0', B: '#c9b184', l: '#fff6dc', p: '#d8414e', P: '#9a2b44', q: '#f0707a', r: '#f07a8a', e: '#2a2044' }), fig(TOP.gache, FACE('h'), BODY2.hanbok));
    idle('sp_dealer', '탈 쓴 판주', pal({ g: '#3a3a52', G: '#23233a', y: '#c8902e', s: '#f6f2e6', S: '#c9c4b8', r: '#e2554e', e: '#231b3a', b: '#2f3a78', B: '#1f2652', l: '#4a58a0', h: '#231b3a', H: '#231b3a' }),
      fig(TOP.gat, ['..kssssssssssk..', '..kseesssseesk..', '..krrssssssrrk..', '..kssskkkksssk..', '...kksssssskk...'], BODY2.robe));
    put(anim('sp_drowned', '물귀신', 'char', { k: OUT, h: '#1f3a4a', H: '#14283a', i: '#2f566a', s: '#a9c4d6', S: '#7f9cb4', w: '#ffffff', e: '#c8f4ff', b: '#3f6fc0', B: '#2a4a94', l: '#6a9ae0', c: '#8fd0ff', C: '#2f7fd4' }, [[
      '................', '.....kkkkkk.....', '...kkhhhhhhkk...', '..khihhhhhhhhk..', '.khihhhhhhhhhHk.', '.khhhhhhhhhhhHk.', '.khhhssssshhhHk.', '.khhseessehhHHk.', '.khhsskksshhHHk.', '.khHhssssshHhHk.', '.khHkkSSkkkHhHk.', '.kHhklbbbbkhHHk.', 'kshHklbbbbBkHhsk', 'ksHkllbbbbBBkHsk', 'kSk.klbbbbBk.kSk', '.k..klbbbbBk..k.', '....klbbbbBk....', '...klbbbbbbBk...', '...klbbbbbBBk...', '..klbbbbbbbBBk..', '..kBBbBBbBBbBk..', '.CckBkkBkkBkkcC.', 'CcccccccccccccCC', '.CCCCCCCCCCCCCC.'], [
      '................', '.....kkkkkk.....', '...kkhhhhhhkk...', '..khihhhhhhhhk..', '.khihhhhhhhhhHk.', '.khhhhhhhhhhhHk.', '.khhhssssshhhHk.', '.khhseessehhHHk.', '.khhsskksshhHHk.', '.khHhssssshHhHk.', '.khHkkSSkkkHhHk.', 'kshHklbbbbkhHHsk', 'ksHhklbbbbBkHhsk', 'kSkkllbbbbBBkkSk', '.k..klbbbbBk..k.', '....klbbbbBk....', '....klbbbbBk....', '...klbbbbbbBk...', '...klbbbbbBBk...', '..klbbbbbbbBBk..', '..kBBbBBbBBbBk..', 'CcckBkkBkkBkkccC', '.CccccccccccccC.', '..CCCCCCCCCCCC..']], 520));
    still('sp_jangseung', '장승', { k: OUT, b: '#a4703f', B: '#7c5230', l: '#c9955a', d: '#5e3a24', w: '#f6f2e6', r: '#e2554e', e: '#231b3a', y: '#f2c14e' }, [
      '....kkkkkkkk....', '...kllllllllk...', '...klbbbbbbBk...', '...klddddddBk...', '...klbbbbbbBk...', '...kwwkbbkwwk...', '...kwekbbkewk...', '...klbbllbbBk...', '...klbbllbbBk...', '...klbdlldbBk...', '...krrrrrrrrk...', '...krwrwwrwrk...',
      '...krrrrrrrrk...', '...klbbbbbbBk...', '....klbbbbBk....', '....klbdbbBk....', '....klbbdbBk....', '....klbdbbBk....', '....klbbdbBk....', '....klbbbbBk....', '....klbbbbBk....', '...kklbbbbBkk...', '..kBBBBBBBBBBk..', '..kkkkkkkkkkkk..']);

    /* ===== 배경 그림 ===== */
    put(gen('bg_forest', '숲 어귀', 'bg', 64, 36, (x, y) => {
      const n = hs(x, y, 90);
      if (y >= 25) { // 풀밭과 가운데로 뻗은 길, 꽃 몇 송이
        const half = (y - 23) * 0.95;
        if (Math.abs(x - 31.5) < half) return Math.abs(x - 31.5) > half - 1 ? '#bb9058' : n < 0.15 ? '#dcb97c' : n < 0.25 ? '#bb9058' : '#cfa567';
        if (n > 0.975) return x % 2 ? '#ffffff' : '#ff9fb8';
        return n < 0.14 ? GR.d : n < 0.26 ? GR.l : y === 25 ? GR.d : GR.m;
      }
      // 앞 나무 줄: 둥근 나무가 겹쳐 서고(뒤 → 앞), 그 아래는 짙은 덤불 띠
      let c = 0;
      for (let i = 0; i < 9; i++) { const cx = i * 8 + (i % 2 ? 1 : 4), r = 5 + (i * 3) % 3, cy = 17 + (i * 5) % 3, d = Math.hypot(x - cx, (y - cy) * 1.05); if (d < r) { const t = ((x - cx) + (y - cy)) / r; c = t < -0.7 ? '#7fc04c' : t < -0.1 ? '#4c9c40' : t < 0.6 ? '#2f7a3b' : '#225a36'; } }
      if (c) return c;
      if (y >= 21) return y === 21 ? (x % 5 < 2 ? '#4c9c40' : '#2f7a3b') : n < 0.2 ? '#2f7a3b' : '#225a36';
      if (y >= 14 + Math.round(2.5 * Math.sin(x / 6) + 1.5 * Math.sin(x / 2.7 + 1))) return n < 0.2 ? '#2f7a6a' : '#3a8a78';              // 먼 숲
      if (y >= 11 + Math.round(2 * Math.sin(x / 9 + 2))) return '#6aa8b8';                                                                 // 먼 산
      const cloud = (cx, cy, w) => Math.abs(y - cy) <= 1 && Math.abs(x - cx) < w - Math.abs(y - cy) * 2 - (y < cy ? 2 : 0);
      if (cloud(13, 4, 7) || cloud(47, 6, 8) || cloud(30, 2, 4)) return y >= 5 && x > 40 ? '#dcebff' : '#ffffff';
      return y < 4 ? '#4a8ae0' : y < 8 ? '#6aa8f0' : '#9accf8';
    }));

    /* ===== 타일 등록 · 맵 꾸미기 ===== */
    const T0 = (id) => P.tiles.find(t => t.id === id) || {};
    Object.assign(T0('tl_grass'), { color: GR.m }); Object.assign(T0('tl_path'), { color: '#cfa567', edgeColor: '#a37c4e' }); Object.assign(T0('tl_stone'), { color: '#7d829b', edge: true, edgeColor: '#565b78' }); // 돌바닥도 풀밭과 만나는 가장자리는 들쭉날쭉하게
    Object.assign(T0('tl_wall'), { color: '#454a6e' }); Object.assign(T0('tl_water'), { color: '#2f7fd4', edgeColor: '#2468be' }); Object.assign(T0('tl_tree'), { color: '#2f7a3b' });
    Object.assign(T0('tl_roof'), { color: '#b04a50' }); Object.assign(T0('tl_fence'), { color: '#b07c48', auto: true });
    const deco = (id, name, sprite, color, walk, folder) => ({ id, name, folder: folder || '자연', sprite, color, walk, tall: 0, layer: 'deco' });
    P.tiles.push(
      { id: 'tl_grass2', name: '풀밭 (짙은 풀)', folder: '자연', sprite: 't_grass2', color: GR.d, walk: true, tall: 0 },
      { id: 'tl_grass3', name: '풀밭 (밝은 풀)', folder: '자연', sprite: 't_grass3', color: GR.l, walk: true, tall: 0 },
      deco('tl_flower2', '꽃 분홍 (장식)', 't_flower2', '#ff9fb8', true), deco('tl_tuft', '풀포기 (장식)', 't_tuft', GR.l, true), deco('tl_rock', '바위 (장식)', 't_rock', '#8e94a8', true),
      deco('tl_bush', '덤불 (장식)', 't_bush', '#2f7a3b', false), deco('tl_barrel', '통 (장식)', 't_barrel', '#a4703f', false, '건물'),
      deco('tl_banner', '깃발 (벽 장식)', 't_banner', '#6a3fb0', true, '건물'), deco('tl_wtorch', '벽 횃불 (장식)', 't_wtorch', '#f58a3c', true, '건물'), deco('tl_torch', '화로 (장식)', 't_torch', '#f58a3c', false, '건물'));
    // 팻말·표지판·안내판·쪽지: 그림이 없던 이벤트에 팻말 그림을 준다 (대화의 인물로는 서지 않는다 — dlg.cast 가 꺼져 있다)
    P.maps.forEach(m => m.objects.forEach(o => { if (o.type === 'npc' && !o.sprite && /팻말|표지판|안내판|쪽지/.test(o.name || '')) o.sprite = 'sp_sign'; }));
    const free = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && !m.deco[y * m.w + x] && !m.objects.some(o => o.x === x && o.y === y);
    const setD = (m, x, y, t) => { if (free(m, x, y)) m.deco[y * m.w + x] = t; };
    {
      const m = P.maps.find(q => q.id === 'm_forest');
      if (m) {
        // 돌바닥 광장 뒤에 성벽 한 줄(윗면 + 앞면)을 세우고 깃발과 횃불을 건다. 광장 앞에는 화로 둘
        for (let x = 13; x <= 18; x++) { if (m.cells[x] === 'tl_tree') m.cells[x] = 'tl_wall'; if (m.cells[m.w + x] === 'tl_grass' && free(m, x, 1)) m.cells[m.w + x] = 'tl_wall'; }
        [[14, 1, 'tl_banner'], [17, 1, 'tl_banner'], [13, 1, 'tl_wtorch'], [18, 1, 'tl_wtorch']].forEach(q => { if (m.cells[q[1] * m.w + q[0]] === 'tl_wall') setD(m, q[0], q[1], q[2]); });
        [[14, 6, 'tl_torch'], [17, 6, 'tl_torch'], [4, 4, 'tl_barrel'], [9, 1, 'tl_barrel'], [3, 1, 'tl_bush'], [11, 3, 'tl_bush'], [19, 9, 'tl_bush'], [14, 11, 'tl_bush'], [9, 10, 'tl_bush'], [1, 5, 'tl_bush'], [20, 2, 'tl_bush'], [7, 12, 'tl_bush']].forEach(q => { if (m.cells[q[1] * m.w + q[0]] === 'tl_grass') setD(m, q[0], q[1], q[2]); });
        // 풀밭: 칸마다 변형을 섞고(짙은 풀·밝은 풀), 빈 풀밭에 꽃·풀포기·바위를 뿌린다
        for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
          const k = y * m.w + x; if (m.cells[k] !== 'tl_grass') continue;
          const n = hs(x, y, 5), b = Math.sin(x * 0.9 + y * 0.5) + Math.sin(y * 1.1 - x * 0.4 + 2);
          if (b > 0.9 || n < 0.08) m.cells[k] = 'tl_grass2'; else if (b < -1.1 || n > 0.93) m.cells[k] = 'tl_grass3';
          const d = hs(x, y, 6);
          if (free(m, x, y)) m.deco[k] = d < 0.07 ? 'tl_flower' : d < 0.14 ? 'tl_flower2' : d < 0.24 ? 'tl_tuft' : d < 0.27 ? 'tl_rock' : '';
        }
      }
    }
    // 돌로 된 맵(유적·굴·시험의 탑): 맨 윗줄 벽 앞면에 횃불과 깃발을 번갈아 건다 (벽 칸이라 통행은 그대로다)
    P.maps.forEach(m => {
      if (m.id === 'm_forest' || (m.gen && m.gen.live) || m.cells[0] !== 'tl_wall') return;
      for (let x = 2; x < m.w - 1; x++) { if (m.cells[x] !== 'tl_wall' || m.cells[m.w + x] === 'tl_wall') continue; const q = (x - 2) % 6; if (q === 0 || q === 3) setD(m, x, 0, q === 0 ? 'tl_wtorch' : 'tl_banner'); }
    });
    return P;
  };

  CE.blankProject = function (name) {
    const s = CE.sampleProject();
    const hero = s.chars[0];
    hero.deck = [];
    const out = Object.assign(s, {
      name: name || '새 게임', cards: [], chars: [hero], dialogs: [], recipes: [], quests: [], enchants: [], items: [], traps: [], elements: [], stages: [], rewardRules: [], cardStyles: [], duels: [], runs: [],
      maps: [{ id: 'm_1', name: '첫 맵', w: 20, h: 12, bg: '#0b0c12', bgm: 'bgm_field', cells: new Array(240).fill('tl_grass'), heights: new Array(240).fill(0), deco: new Array(240).fill(''), roof: new Array(240).fill(''), objects: [{ type: 'start', x: 2, y: 5 }], clearGoal: false }],
      scripts: [s.scripts[0]], settings: Object.assign(s.settings, { startMap: 'm_1', startGold: 0 }),
      screens: Object.assign(s.screens, { title: Object.assign(s.screens.title, { text: name || '새 게임', sub: '' }) })
    });
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
