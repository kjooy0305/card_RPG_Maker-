/* 새 프로젝트를 만들 때 들어가는 샘플 게임. 전부 엔진 안에서 고칠 수 있다. */
(function (g) {
  'use strict';
  const CE = g.CE;

  function art(id, name, cat, pal, rows) {
    const w = rows.reduce((m, r) => Math.max(m, r.length), 0), px = [];
    rows.forEach(r => { r = r.padEnd(w, '.'); for (const ch of r) px.push(pal[ch] || 0); });
    return { id, name, cat, w, h: rows.length, px };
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
  const BLOB = [
    '................', '................', '................', '................', '......kkkk......', '....kkggggkk....',
    '...kgglgggggk...', '..kgglgggggggk..', '..kglggggggggk..', '.kggggkggkggggk.', '.kggggkggkggggk.', '.kggggggggggggk.',
    '.kgggggddggggdk.', '..kddddddddddk..', '...kkkkkkkkkk...', '................'];
  const K = '#1a1c2c';

  CE.sampleProject = function () {
    const sprites = [
      art('sp_hero', '주인공', 'char', { k: K, h: '#b86f50', s: '#f4c9a0', e: K, b: '#3b5dc9', B: '#29366f', y: '#ffcd75', g: '#c0cbdc' }, BODY),
      art('sp_ally', '동료 기사', 'char', { k: K, h: '#ffcd75', s: '#f4c9a0', e: K, b: '#b13e53', B: '#5d275d', y: '#f4f4f4', g: '#c0cbdc' }, BODY),
      art('sp_goblin', '고블린', 'char', { k: K, h: '#257179', s: '#a7f070', e: '#b13e53', b: '#8f563b', B: '#5a3a2a', y: '#333c57' }, BODY),
      art('sp_elder', '마을 어르신', 'char', { k: K, h: '#f4f4f4', s: '#f4c9a0', e: K, b: '#7b53a8', B: '#4b2d73', y: '#ffcd75' }, BODY),
      art('sp_slime', '슬라임', 'char', { k: K, g: '#38b764', l: '#a7f070', d: '#257179' }, BLOB),
      art('sp_pslime', '독 슬라임', 'char', { k: K, g: '#9b5de5', l: '#e0b3ff', d: '#5a2d91' }, BLOB),
      art('sp_boss', '왕슬라임', 'char', { k: K, g: '#e43b44', l: '#ffb3a7', d: '#9e2835' }, BLOB),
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
      art('ic_dot', '독 아이콘', 'icon', { g: '#38b764', l: '#a7f070' }, ['...g....', '..ggg...', '..ggg...', '.ggggg..', '.glggg..', '.glggg..', '..ggg...', '........']),
      art('ic_burn', '화상 아이콘', 'icon', { r: '#ef7d57', y: '#ffcd75' }, ['...r....', '..rr.r..', '..rrrr..', '.rryyrr.', '.ryyyyr.', '.ryyyyr.', '..rrrr..', '........']),
      art('ic_stun', '기절 아이콘', 'icon', { y: '#ffcd75' }, ['...y....', '...y....', 'yyyyyyy.', '.yyyyy..', '..yyy...', '.yy.yy..', '.y...y..', '........']),
      art('ic_power', '힘 아이콘', 'icon', { r: '#e43b44' }, ['...r....', '..rrr...', '.rrrrr..', 'rrrrrrr.', '..rrr...', '..rrr...', '..rrr...', '........'])
    ];
    // 타일: 무작위 점을 찍어 만든다
    const speck = (id, name, base, a, b, seed) => { const r = rng(seed); return gen(id, name, 'tile', 16, 16, () => { const v = r(); return v < 0.08 ? a : v < 0.16 ? b : base; }); };
    sprites.push(speck('t_grass', '풀밭', '#3e8948', '#63c74d', '#265c42', 7));
    sprites.push(speck('t_path', '흙길', '#b8875a', '#d9a066', '#8f563b', 11));
    sprites.push(gen('t_stone', '돌바닥', 'tile', 16, 16, (x, y) => (y % 8 === 7 || (x + (y >> 3) * 4) % 8 === 7) ? '#3a4466' : ((x * 7 + y * 13) % 11 === 0 ? '#6b7a99' : '#5a6988')));
    sprites.push(gen('t_wall', '벽', 'tile', 16, 16, (x, y) => (y % 4 === 3 || (x + (y >> 2) * 4) % 8 === 7) ? '#181425' : (y % 4 === 0 ? '#4a5578' : '#333c57')));
    sprites.push(gen('t_water', '물', 'tile', 16, 16, (x, y) => ((x + y * 3) % 9 === 0 || (x + y * 3) % 9 === 1) && y % 4 === 1 ? '#73eff7' : (y % 4 === 3 ? '#0f7fb5' : '#0099db')));
    sprites.push(gen('t_tree', '나무', 'tile', 16, 16, (x, y) => {
      const d = Math.hypot(x - 7.5, y - 6);
      if (d < 6.3) return d > 5.2 ? '#193c3e' : ((x * 5 + y * 3) % 7 === 0 ? '#63c74d' : '#265c42');
      if (y >= 11 && x >= 6 && x <= 9) return '#733e39';
      return '#3e8948';
    }));
    // 이펙트 프레임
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
    const card = (id, name, rarity, type, cost, art, values, text, effects, reach, area, effect, extra) =>
      Object.assign({ id, name, rarity, folder: '기본', type, cost, art, values, text, effects, reach, area, rotate: true, effect, script: '', reward: true }, extra || {});
    const cards = [
      card('c_slash', '베기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 5 }], '앞 3칸을 베어 {피해} 피해 :검:', [{ type: 'damage', value: '피해' }], adj, [[-1, 0], [0, 0], [1, 0]], 'fx_slash'),
      card('c_stab', '찌르기', 'common', 'attack', 1, 'sp_sword', [{ k: '피해', v: 7 }], '일직선 2칸에 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[0, 0], [0, -1]], 'fx_slash'),
      card('c_guard', '막기', 'common', 'guard', 1, 'sp_shield', [{ k: '방어', v: 6 }], '방어 {방어}을 얻는다', [{ type: 'block', value: '방어' }], [[0, 0]], [[0, 0]], 'fx_heal'),
      card('c_roll', '구르기', 'common', 'move', 1, 'sp_dash', [{ k: '장수', v: 1 }], '3칸 안의 빈 곳으로 이동하고 카드 {장수}장을 뽑는다', [{ type: 'move', value: 0 }, { type: 'draw', value: '장수' }], diamond(3, 1), [[0, 0]], ''),
      card('c_arrow', '화살', 'common', 'attack', 1, 'sp_arrow', [{ k: '피해', v: 4 }], '직선 5칸 안의 적 하나에게 {피해} 피해', [{ type: 'damage', value: '피해' }], lines(5), [[0, 0]], 'fx_burst'),
      card('c_push', '밀쳐내기', 'rare', 'attack', 1, 'sp_shield', [{ k: '피해', v: 3 }, { k: '밀기', v: 2 }], '{피해} 피해를 주고 {밀기}칸 밀어낸다', [{ type: 'damage', value: '피해' }, { type: 'push', value: '밀기' }], adj, [[0, 0]], 'fx_burst'),
      card('c_fire', '화염구', 'rare', 'attack', 2, 'sp_fire', [{ k: '피해', v: 6 }, { k: '화상', v: 2 }], '십자 범위에 {피해} 피해, 화상 {화상}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '화상', status: 'st_burn', target: 'area' }], diamond(4, 1), [[0, 0], ...adj], 'fx_burst', { rotate: false }),
      card('c_heal', '응급 치료', 'rare', 'skill', 1, 'sp_potion', [{ k: '회복', v: 6 }], '체력을 {회복} 회복한다 :하트:', [{ type: 'heal', value: '회복', target: 'self' }], [[0, 0]], [[0, 0]], 'fx_heal'),
      card('c_shout', '기합', 'rare', 'skill', 1, 'sp_fire', [{ k: '힘', v: 2 }], '힘 {힘}을 얻는다. 힘만큼 피해가 늘고 턴마다 1 줄어든다', [{ type: 'status', value: '힘', status: 'st_power', target: 'self' }], [[0, 0]], [[0, 0]], 'fx_heal'),
      card('c_spin', '회전베기', 'epic', 'attack', 2, 'sp_sword', [{ k: '피해', v: 8 }], '주위 8칸 모두에게 {피해} 피해', [{ type: 'damage', value: '피해' }], [[0, 0]], diamond(1, 1).concat([[-1, -1], [1, -1], [-1, 1], [1, 1]]), 'fx_slash', { rotate: false }),
      card('c_bash', '기절 일격', 'epic', 'attack', 2, 'sp_shield', [{ k: '피해', v: 4 }, { k: '기절', v: 1 }], '{피해} 피해를 주고 {기절}턴 기절시킨다', [{ type: 'damage', value: '피해' }, { type: 'status', value: '기절', status: 'st_stun', target: 'area' }], adj, [[0, 0]], 'fx_burst'),
      card('c_final', '종말의 일섬', 'legend', 'attack', 3, 'sp_sword', [{ k: '피해', v: 14 }], '일직선 5칸을 꿰뚫어 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[0, 0], [0, -1], [0, -2], [0, -3], [0, -4]], 'fx_slash'),
      card('e_bite', '깨물기', 'common', 'attack', 1, 'sp_bite', [{ k: '피해', v: 3 }], '{피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[0, 0]], 'fx_slash', { folder: '적 전용', reward: false }),
      card('e_rock', '돌 던지기', 'common', 'attack', 1, 'sp_arrow', [{ k: '피해', v: 2 }], '직선 4칸 안에 {피해} 피해', [{ type: 'damage', value: '피해' }], lines(4), [[0, 0]], 'fx_burst', { folder: '적 전용', reward: false }),
      card('e_sting', '독침', 'common', 'attack', 1, 'sp_bite', [{ k: '피해', v: 2 }, { k: '독', v: 2 }], '{피해} 피해, 독 {독}', [{ type: 'damage', value: '피해' }, { type: 'status', value: '독', status: 'st_poison', target: 'area' }], adj, [[0, 0]], 'fx_slash', { folder: '적 전용', reward: false }),
      card('e_slam', '내려찍기', 'rare', 'attack', 2, 'sp_bite', [{ k: '피해', v: 6 }], '앞 3칸에 {피해} 피해', [{ type: 'damage', value: '피해' }], adj, [[-1, 0], [0, 0], [1, 0]], 'fx_burst', { folder: '적 전용', reward: false })
    ];

    // 맵
    function mkMap(id, name, w, h, base, paint) {
      const m = { id, name, w, h, bg: '#0b0c12', cells: new Array(w * h).fill(base), heights: new Array(w * h).fill(0), objects: [], clearGoal: false };
      const set = (x, y, t, hh) => { if (x < 0 || y < 0 || x >= w || y >= h) return; if (t) m.cells[y * w + x] = t; if (hh != null) m.heights[y * w + x] = hh; };
      const rect = (x0, y0, x1, y1, t, hh) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t, hh); };
      paint(m, set, rect);
      return m;
    }
    const forest = mkMap('m_forest', '시작의 숲', 22, 14, 'tl_grass', (m, set, rect) => {
      rect(0, 0, 21, 0, 'tl_tree'); rect(0, 13, 21, 13, 'tl_tree'); rect(0, 0, 0, 13, 'tl_tree'); rect(21, 0, 21, 13, 'tl_tree');
      rect(1, 7, 20, 7, 'tl_path'); rect(10, 2, 10, 7, 'tl_path');
      rect(3, 10, 6, 11, 'tl_water');
      rect(13, 2, 18, 5, null, 1); rect(15, 2, 17, 4, null, 2); rect(13, 2, 18, 5, 'tl_stone'); // 3층 언덕
      [[4, 3], [7, 4], [12, 10], [16, 10], [8, 11]].forEach(p => set(p[0], p[1], 'tl_tree'));
      m.objects.push({ type: 'start', x: 2, y: 7 },
        { type: 'npc', x: 4, y: 6, name: '마을 어르신', sprite: 'sp_elder', text: '어서 오게. 길을 따라가면 슬라임이 나온다네.\n카드를 고르고 파란 칸을 누르면 공격이야. 언덕 위 고블린은 돌을 던지니 조심하게 :하트:' },
        { type: 'unit', x: 6, y: 8, char: 'ch_ally' },
        { type: 'unit', x: 11, y: 8, char: 'ch_slime' }, { type: 'unit', x: 12, y: 6, char: 'ch_slime' },
        { type: 'unit', x: 16, y: 3, char: 'ch_goblin' }, { type: 'unit', x: 17, y: 9, char: 'ch_pslime' },
        { type: 'portal', x: 20, y: 7, toMap: 'm_ruin', tx: 1, ty: 5 });
    });
    const ruin = mkMap('m_ruin', '무너진 유적', 16, 11, 'tl_stone', (m, set, rect) => {
      rect(0, 0, 15, 0, 'tl_wall'); rect(0, 10, 15, 10, 'tl_wall'); rect(0, 0, 0, 10, 'tl_wall'); rect(15, 0, 15, 10, 'tl_wall');
      rect(5, 1, 5, 3, 'tl_wall'); rect(5, 7, 5, 9, 'tl_wall'); rect(9, 4, 9, 6, 'tl_wall');
      rect(11, 2, 14, 8, null, 1); rect(12, 3, 14, 7, null, 2);
      m.clearGoal = true;
      m.objects.push({ type: 'start', x: 1, y: 5 }, { type: 'portal', x: 1, y: 8, toMap: 'm_forest', tx: 19, ty: 7 },
        { type: 'unit', x: 7, y: 3, char: 'ch_goblin' }, { type: 'unit', x: 7, y: 7, char: 'ch_pslime' }, { type: 'unit', x: 13, y: 5, char: 'ch_boss' },
        { type: 'npc', x: 2, y: 2, name: '낡은 표지판', sprite: '', text: '이 맵의 적을 모두 쓰러뜨리면 승리.' });
    });

    return {
      format: 1, name: '샘플 모험',
      settings: { startMap: 'm_forest', playerChar: 'ch_hero', handSize: 5, panelColor: '#161824', accentColor: '#ffd75e' },
      screens: {
        title: { text: '카드와 픽셀의 모험', sub: '카드로 범위를 노려 싸우는 턴제 전략 RPG', bg: '#141a2e', bgSprite: 't_stone', color: '#ffd75e', startLabel: '시작하기' },
        win: { text: '승리!', sub: '유적의 주인을 쓰러뜨렸다.', bg: '#10241a', bgSprite: '', color: '#ffd75e' },
        lose: { text: '쓰러졌다…', sub: '덱을 다시 짜서 도전해 보자.', bg: '#241014', bgSprite: '', color: '#ff7a7a' }
      },
      palette: ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#333c57', '#f4c9a0', '#b86f50', '#733e39', '#e43b44'],
      rarities: [
        { id: 'common', name: '일반', color: '#9aa3b8', weight: 60 }, { id: 'rare', name: '희귀', color: '#58a6ff', weight: 25 },
        { id: 'epic', name: '영웅', color: '#c77dff', weight: 10 }, { id: 'legend', name: '전설', color: '#ffb347', weight: 5 }],
      statuses: [
        { id: 'st_burn', name: '화상', icon: 'ic_burn', kind: 'dot', desc: '턴이 시작될 때 수치만큼 피해, 그 뒤 1 감소' },
        { id: 'st_poison', name: '독', icon: 'ic_dot', kind: 'dot', desc: '턴이 시작될 때 수치만큼 피해, 그 뒤 1 감소' },
        { id: 'st_stun', name: '기절', icon: 'ic_stun', kind: 'stun', desc: '수치만큼의 턴 동안 행동하지 못한다' },
        { id: 'st_power', name: '힘', icon: 'ic_power', kind: 'power', desc: '주는 피해가 수치만큼 늘어난다. 턴마다 1 감소' }],
      tiles: [
        { id: 'tl_grass', name: '풀밭', sprite: 't_grass', color: '#3e8948', walk: true, tall: 0 },
        { id: 'tl_path', name: '흙길', sprite: 't_path', color: '#b8875a', walk: true, tall: 0 },
        { id: 'tl_stone', name: '돌바닥', sprite: 't_stone', color: '#5a6988', walk: true, tall: 0 },
        { id: 'tl_wall', name: '벽', sprite: 't_wall', color: '#333c57', walk: false, tall: 2 },
        { id: 'tl_water', name: '물', sprite: 't_water', color: '#0099db', walk: false, tall: 0 },
        { id: 'tl_tree', name: '나무', sprite: 't_tree', color: '#265c42', walk: false, tall: 1 }],
      sprites,
      glyphs: [
        Object.assign(art('g_heart', '하트', 'glyph', { r: '#e43b44', w: '#ffb3a7' }, ['.rr...rr.', 'rwrr.rrrr', 'rwrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....']), { key: ':하트:', tint: false }),
        Object.assign(art('g_sword', '검', 'glyph', { w: '#f4f4f4', y: '#ffcd75' }, ['.......ww', '......ww.', '.....ww..', '....ww...', 'y..ww....', '.yww.....', '.yy......', 'y..y.....']), { key: ':검:', tint: false }),
        Object.assign(art('g_star', '별', 'glyph', { x: '#ffffff' }, ['....x....', '....x....', '...xxx...', 'xxxxxxxxx', '.xxxxxxx.', '..xxxxx..', '.xxx.xxx.', '.x.....x.']), { key: '★', tint: true })
      ],
      effects: [
        { id: 'fx_slash', name: '베기', kind: 'attack', frames: ['fx_slash0', 'fx_slash1', 'fx_slash2'], frameMs: 60, shake: false, flash: '' },
        { id: 'fx_burst', name: '폭발', kind: 'attack', frames: ['fx_burst0', 'fx_burst1', 'fx_burst2'], frameMs: 70, shake: true, flash: '#ffcd75' },
        { id: 'fx_heal', name: '반짝임', kind: 'buff', frames: ['fx_heal0', 'fx_heal1', 'fx_heal2'], frameMs: 90, shake: false, flash: '' }],
      chars: [
        { id: 'ch_hero', name: '주인공', side: 'player', sprite: 'sp_hero', hp: 30, move: 3, energy: 3, aggro: 4, deck: [{ card: 'c_slash', n: 3 }, { card: 'c_stab', n: 2 }, { card: 'c_guard', n: 3 }, { card: 'c_roll', n: 1 }, { card: 'c_arrow', n: 1 }] },
        { id: 'ch_ally', name: '동료 기사', side: 'ally', sprite: 'sp_ally', hp: 18, move: 2, energy: 1, aggro: 4, deck: [{ card: 'c_slash', n: 1 }] },
        { id: 'ch_slime', name: '슬라임', side: 'enemy', sprite: 'sp_slime', hp: 10, move: 2, energy: 1, aggro: 3, deck: [{ card: 'e_bite', n: 1 }] },
        { id: 'ch_pslime', name: '독 슬라임', side: 'enemy', sprite: 'sp_pslime', hp: 9, move: 2, energy: 1, aggro: 3, deck: [{ card: 'e_sting', n: 1 }] },
        { id: 'ch_goblin', name: '고블린', side: 'enemy', sprite: 'sp_goblin', hp: 8, move: 2, energy: 1, aggro: 5, deck: [{ card: 'e_rock', n: 1 }] },
        { id: 'ch_boss', name: '왕슬라임', side: 'enemy', sprite: 'sp_boss', hp: 30, move: 2, energy: 2, aggro: 5, deck: [{ card: 'e_slam', n: 1 }, { card: 'e_bite', n: 1 }] }],
      cards,
      maps: [forest, ruin],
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
          '// 왼쪽 목록의 "켜기"에 체크하면 적용됩니다.',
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

  CE.blankProject = function (name) {
    const s = CE.sampleProject();
    return Object.assign(s, {
      name: name || '새 게임', cards: [], chars: [{ id: 'ch_hero', name: '주인공', side: 'player', sprite: 'sp_hero', hp: 30, move: 3, energy: 3, aggro: 4, deck: [] }],
      maps: [{ id: 'm_1', name: '첫 맵', w: 16, h: 10, bg: '#0b0c12', cells: new Array(160).fill('tl_grass'), heights: new Array(160).fill(0), objects: [{ type: 'start', x: 2, y: 5 }], clearGoal: false }],
      scripts: [s.scripts[0]], settings: Object.assign(s.settings, { startMap: 'm_1' }),
      screens: Object.assign(s.screens, { title: Object.assign(s.screens.title, { text: name || '새 게임', sub: '' }) })
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
