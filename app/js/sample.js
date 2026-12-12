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
      settings: { startMap: 'm_forest', playerChar: 'ch_hero', handSize: 5, panelColor: '#161824', accentColor: '#ffd75e', startGold: 20, maxSummons: 3, enchantSlots: 3, upgradeCost: 20, deckMin: 5, deckMax: 30, showIntent: true, defaultDiff: 1, difficulties: [{ name: '쉬움', hp: 80, dmg: 70 }, { name: '보통', hp: 100, dmg: 100 }, { name: '어려움', hp: 130, dmg: 130 }], heightBonus: 1, fallDamage: 3, redraws: 1, battleItems: 1, expBase: 20, lvHp: 3, detectRange: 1, removeEnchantCost: 10, forgeOnly: false,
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
    // 카드 디자인 예시: 비기 등급에 금테 디자인
    P.cardStyles = [Object.assign(CE.cardStyleDefaults(), { id: 'cs_gold', name: '금테 (비기)', bg: '#241a0e', border: '#ffcd75', bw: 3,
      head: { show: true, color: '#5a3a12', h: 17 }, cost: { show: true, x: 4, y: 4, w: 14, h: 14, bg: '#ffcd75', color: '#3a2406', shape: 'round' },
      title: { show: true, x: 21, y: 5, w: 59, color: '#fff1c9', align: 'left' }, art: { show: true, x: 5, y: 22, w: 74, h: 36, bg: '#120c06' },
      text: { show: true, x: 6, y: 61, w: 72, h: 50, color: '#f4e3b8', num: '#ffffff', align: 'left' } })];
    (P.rarities.find(r => r.id === 'legend') || {}).style = 'cs_gold';
    // 등급마다 틀을 하나씩 둔다 → 카드 탭 "카드 디자인"에서 어느 등급이든 바로 고칠 수 있다 (비기만 금테로 꾸며 둔 예시)
    CE.setCard(null);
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
    if (hero) hero.deck.push({ card: 'c_flint', n: 1 }, { card: 'c_sweet', n: 1 });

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
    P.runs.push({ id: 'rn_lamp', name: '등불 아래의 판 — 첫째 밤', title: true, label: '등불 아래의 판', view: 'table', start: 'lp_1', bgm: '', nodes: [
      { id: 'lp_1', name: '첫 판', kind: 'duel', pool: ['du_lamp_first'], next: ['lp_2a', 'lp_2b'], goods: [] },
      { id: 'lp_2a', name: '꺼져 가는 등잔', kind: 'duel', pool: ['du_lamp_dark'], next: ['lp_3'], goods: [] },
      { id: 'lp_2b', name: '기울어진 평상', kind: 'duel', pool: ['du_lamp_tilt'], next: ['lp_3'], goods: [] },
      { id: 'lp_3', name: '아랫목', kind: 'rest', heal: 50, pool: [], next: ['lp_4'], goods: [] },
      { id: 'lp_4', name: '나루터 색주가 패거리', kind: 'duel', pool: ['du_lamp_tavern'], next: ['lp_5'], goods: [] },
      { id: 'lp_5', name: '보부상', kind: 'shop', pool: [], next: ['lp_6'], healPrice: 12, removePrice: 20, goods: [good('c_lamp'), good('c_drink'), good('c_wink'), good('c_downcut'), good('c_brace', 2), good('c_flint')] },
      { id: 'lp_6', name: '판주의 내기', kind: 'pick', pool: ['du_lamp_elite1', 'du_lamp_elite2'], next: ['lp_7'], goods: [] },
      { id: 'lp_7', name: '판주의 제안', kind: 'event', dialog: 'dl_lamp_offer', desc: '판주가 패를 엎어 놓는다', pool: [], next: ['lp_8'], goods: [] },
      { id: 'lp_8', name: '판주의 마지막 패', kind: 'duel', pool: ['du_lamp_boss'], next: [], goods: [] }] });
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
