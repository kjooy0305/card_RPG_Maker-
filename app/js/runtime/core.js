/* 게임 런타임 1/5 — 공용 규칙(맵·카드 계산), 게임 뼈대(입력·화면·대화창·저장·스크립트) */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const VW = 640, VH = 360, TS = 32, HS = 10, CW = 84, CH = 116;
  CE.VIEW = { W: VW, H: VH, TS, HS, CW, CH };
  CE.DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  CE.VERSION = '0.4.1';
  CE.parts = [];
  CE.TYPE_NAMES = { attack: '공격', guard: '방어', move: '이동', skill: '보조', summon: '소환', trap: '덫' };
  CE.KEYWORDS = {
    exhaust: ['소멸', '쓰면 이번 전투에서 사라진다'],
    retain: ['보존', '턴이 끝나도 손에 남는다'],
    innate: ['선천', '전투를 시작할 때 반드시 손에 들어온다']
  };
  CE.AI_NAMES = { rush: '돌격 (가까이 붙어 싸운다)', ranged: '원거리 (멀리서 쏘고 물러난다)', flee: '겁쟁이 (체력이 절반 아래면 도망친다)', guard: '자리 지킴 (닿을 때만 공격)' };
  // 적 행동 규칙: "이럴 때(if) → 이렇게(do)". 위에서부터 처음 맞는 규칙 하나가 그 행동을 정한다 (runtime/systems.js 의 X.pickRule)
  CE.RULE_IFS = [['always', '항상'], ['hpLE', '내 체력이 %  이하'], ['hpGE', '내 체력이 % 이상'], ['distLE', '상대가 칸 이내'], ['distGE', '상대가 칸 이상 멀리'],
    ['every', '턴마다 (N번째 턴마다)'], ['roundEQ', '정확히 N번째 턴'], ['roundGE', 'N번째 턴부터'], ['alliesLE', '같은 편이 마리 이하'], ['foeHpLE', '상대 체력이 % 이하'],
    ['status', '내게 기믹이 걸려 있으면'], ['foeStatus', '상대에게 기믹이 걸려 있으면'], ['chance', '확률 %']];
  CE.RULE_DOS = [['card', '이 카드를 쓴다'], ['ai', '이 방식으로 행동'], ['weak', '체력이 가장 적은 상대를 노린다'], ['flee', '멀리 달아난다'], ['approach', '다가가기만 한다'], ['wait', '아무것도 안 한다 (힘 모으기)']];
  // 규칙 한 줄을 글로 (에디터 요약, 도움말용)
  CE.ruleText = function (P, r) {
    const n = Number(r.n) || 0, st = (CE.byId(P.statuses, r.k) || {}).name || '기믹';
    const c = { always: '항상', hpLE: '내 체력 ' + n + '% 이하', hpGE: '내 체력 ' + n + '% 이상', distLE: '상대가 ' + n + '칸 이내', distGE: '상대가 ' + n + '칸 이상', every: n + '턴마다', roundEQ: n + '번째 턴', roundGE: n + '번째 턴부터',
      alliesLE: '같은 편 ' + n + '마리 이하', foeHpLE: '상대 체력 ' + n + '% 이하', status: '내게 ' + st, foeStatus: '상대에게 ' + st, chance: n + '% 확률' }[r.if] || '?';
    const d = r.do === 'card' ? '"' + ((CE.byId(P.cards, r.card) || {}).name || '?') + '" 사용' : r.do === 'ai' ? (CE.AI_NAMES[r.ai] || '?').split(' (')[0] : { weak: '가장 약한 상대 노림', flee: '달아남', approach: '다가감', wait: '힘 모으기' }[r.do] || '?';
    return c + ' → ' + d + (r.text ? ' "' + r.text + '"' : '');
  };
  CE.ROAM_NAMES = { '': '가만히 서 있음', wander: '어슬렁거림', paceH: '좌우로 왔다 갔다', paceV: '위아래로 왔다 갔다', chase: '주인공을 쫓아옴' };
  // 아티팩트(유물·장비)의 발동 효과: "언제(when) → 무엇(do)"
  CE.TRIG_WHENS = [['battleStart', '전투가 시작될 때'], ['turnStart', '내 턴이 시작될 때'], ['turnEnd', '내 턴이 끝날 때'], ['play', '카드를 쓸 때'], ['kill', '적이 쓰러질 때'], ['hurt', '피해를 받을 때'], ['win', '전투에서 이겼을 때'], ['step', '탐험 중 걸을 때']];
  CE.TRIG_DOS = [['heal', '체력 회복'], ['block', '방어 얻기'], ['energy', '에너지 얻기'], ['draw', '카드 뽑기'], ['dmgAll', '모든 적에게 피해'], ['dmgRand', '무작위 적 하나에게 피해'], ['status', '내게 기믹'], ['statusFoes', '모든 적에게 기믹'], ['gold', '금 얻기'], ['exp', '경험치 얻기']];
  CE.trigText = function (P, t) {
    const w = (CE.TRIG_WHENS.find(x => x[0] === t.when) || ['', '?'])[1], st = CE.byId(P.statuses, t.status), n = Number(t.n) || 1, ev = Number(t.every) || 1;
    const d = { heal: '체력 ' + n + ' 회복', block: '방어 ' + n, energy: '에너지 +' + n, draw: '카드 ' + n + '장 뽑기', dmgAll: '모든 적에게 ' + n + ' 피해', dmgRand: '무작위 적에게 ' + n + ' 피해',
      status: (st ? st.name : '기믹') + ' ' + n, statusFoes: '모든 적에게 ' + (st ? st.name : '기믹') + ' ' + n, gold: '금 +' + n, exp: '경험치 +' + n }[t.do] || '?';
    return w + (ev > 1 ? ' (' + ev + '번째마다)' : '') + ' ' + d;
  };
  // 범위 스탯: b 가 있고 a 보다 크면 a~b 사이에서 고른다
  CE.rollStat = function (a, b) { a = Number(a) || 0; b = Number(b); return b > a ? a + Math.floor(Math.random() * (b - a + 1)) : a; };
  // 스포너 기본 모양 (그림을 고르지 않았을 때). 32×32 한 칸에 그린다
  CE.SPAWNER_STYLES = { portal: '소용돌이 문', nest: '둥지', grave: '비석', crystal: '수정', pit: '구덩이', cave: '동굴 입구', tent: '천막', totem: '토템' };
  CE.drawSpawner = function (ctx, style, color, sx, sy, now) {
    const c = color || '#b455ff', dk = CE.shade(c, 0.45), lt = CE.shade(c, 1.5), r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(sx + x, sy + y, w, h); };
    const t = Math.floor((now || 0) / 180) % 4;
    if (style === 'nest') {
      r(4, 20, 24, 8, '#5a3a2a'); r(2, 18, 28, 4, '#8f563b'); r(6, 16, 20, 2, '#b8875a');
      [[8, 8], [16, 6], [20, 11]].forEach((e, i) => { const b = (t === i ? -1 : 0); r(e[0], e[1] + b, 6, 9, c); r(e[0] + 1, e[1] + b + 1, 2, 3, lt); r(e[0], e[1] + b + 7, 6, 2, dk); });
    } else if (style === 'grave') {
      r(6, 26, 20, 3, '#3a3a44'); r(9, 8, 14, 18, '#7b8296'); r(11, 5, 10, 3, '#7b8296'); r(9, 8, 2, 18, '#9aa3b8'); r(14, 11, 4, 2, '#3a3a44'); r(15, 9, 2, 8, '#3a3a44');
      r(4 + t * 2, 22 - t, 3, 3, c); r(24 - t * 2, 20 - t, 2, 2, lt);
    } else if (style === 'crystal') {
      r(8, 26, 16, 3, '#1a1c2c'); r(13, 4 - (t & 1), 6, 22, c); r(13, 4 - (t & 1), 2, 22, lt); r(17, 6 - (t & 1), 2, 20, dk); r(7, 14, 5, 12, c); r(7, 14, 2, 12, lt); r(20, 12, 5, 14, c); r(23, 12, 2, 14, dk);
    } else if (style === 'pit') {
      r(4, 12, 24, 16, '#3a3a44'); r(6, 14, 20, 12, '#0b0c12'); r(8, 16, 16, 8, dk); r(10 + t * 2, 18, 3, 3, c); r(18 - t, 20, 2, 2, lt);
    } else if (style === 'cave') {
      r(2, 10, 28, 20, '#4a4f63'); r(5, 6, 22, 6, '#4a4f63'); r(8, 3, 16, 4, '#5d6278'); r(2, 10, 3, 20, '#5d6278'); r(8, 12, 16, 18, '#0b0c12'); r(10, 10, 12, 3, '#0b0c12');
      r(11 + (t & 1), 18, 3, 3, c); r(18 - (t & 1), 18, 3, 3, c); r(12 + (t & 1), 19, 1, 1, lt); r(19 - (t & 1), 19, 1, 1, lt);
    } else if (style === 'tent') {
      r(14, 2, 4, 3, dk); r(12, 5, 8, 4, c); r(9, 9, 14, 5, c); r(6, 14, 20, 6, c); r(3, 20, 26, 8, c); r(3, 26, 26, 2, dk);
      r(12, 5, 2, 23, lt); r(13, 14, 6, 14, '#0b0c12'); r(15, 12, 2, 2, '#0b0c12'); r(15, 0 - (t & 1), 2, 3, lt);
    } else if (style === 'totem') {
      r(8, 27, 16, 3, '#1a1c2c'); r(11, 4, 10, 24, '#8f563b'); r(11, 4, 2, 24, '#b8875a'); r(7, 8, 18, 3, '#733e39'); r(7, 18, 18, 3, '#733e39');
      r(13, 12, 2, 3, t < 2 ? c : lt); r(17, 12, 2, 3, t < 2 ? c : lt); r(13, 22, 6, 2, c); r(14, 1, 4, 3, c); r(15, 0, 2, 1, lt);
    } else { // portal
      r(6, 4, 20, 24, dk); r(4, 8, 24, 16, dk); r(8, 6, 16, 20, c); r(6, 10, 20, 12, c);
      const o = [[10, 8], [18, 10], [16, 18], [8, 16]][t]; r(o[0], o[1], 6, 6, lt); r(13, 13, 6, 6, '#0b0c12'); r(15, 15, 2, 2, lt);
    }
  };

  /* ---------- 빠진 값 채우기 (에디터·게임 공용) ---------- */
  CE.normalize = function (P) {
    ['cards', 'chars', 'maps', 'effects', 'sprites', 'glyphs', 'scripts', 'tiles', 'statuses', 'rarities', 'palette',
      'enchants', 'traps', 'recipes', 'items', 'quests', 'sounds', 'music', 'elements'].forEach(k => { if (!Array.isArray(P[k])) P[k] = []; });
    P.settings = Object.assign({ handSize: 5, maxSummons: 3, enchantSlots: 3, upgradeCost: 20, deckMin: 5, deckMax: 30, startGold: 0, showIntent: true,
      detectRange: 1, fallDamage: 3, heightBonus: 0, redraws: 1, battleItems: 1, expBase: 20, lvHp: 3, removeEnchantCost: 10, forgeOnly: false, elemStrong: 1.5, elemWeak: 0.5, sellRate: 50 }, P.settings || {});
    P.settings.sfx = P.settings.sfx || {};
    P.screens = P.screens || {};
    // 대화 연출 기본값. bg: keep(대화 직전 화면 그대로) | color | sprite · time: stop(대화 중 게임 시간 멈춤) | flow(흐름)
    if (!Array.isArray(P.dialogs)) P.dialogs = [];
    P.settings.dialog = Object.assign({ bg: 'keep', color: '#10121c', sprite: '', fit: 'cover', time: 'stop', cast: true, hero: true }, P.settings.dialog || {});
    P.dialogs.forEach(d => { d.lines = d.lines || []; d.lines.forEach(l => { l.who = l.who || ''; l.text = l.text == null ? '' : String(l.text); }); });
    P.cards.forEach(c => {
      c.values = c.values || []; c.effects = c.effects || []; c.text = c.text || '';
      c.reach = c.reach || [[0, 0]]; c.area = c.area || [[0, 0]];
      c.keywords = c.keywords || []; c.upgrade = c.upgrade || {};
      if (c.maxLv == null) c.maxLv = 3;
      c.effects.forEach(e => {
        if (e.target === 'area') e.target = e.type === 'heal' ? 'allies' : 'foes';
        if (!e.target) { if (e.type === 'damage' || e.type === 'status') e.target = 'foes'; else if (e.type === 'heal' || e.type === 'block') e.target = 'self'; }
      });
    });
    P.chars.forEach(c => { c.deck = c.deck || []; c.ai = c.ai || 'rush'; c.passives = c.passives || []; c.phases = c.phases || []; c.rules = c.rules || []; });
    P.maps.forEach(m => {
      m.objects = m.objects || [];
      m.objects.forEach(o => { if (o.type === 'spawner') o.chars = o.chars || []; if (o.type === 'shop') o.goods = o.goods || []; });
      ['heights', 'deco', 'roof'].forEach(k => { if (!Array.isArray(m[k]) || m[k].length !== m.w * m.h) m[k] = new Array(m.w * m.h).fill(k === 'heights' ? 0 : ''); });
    });
    P.statuses.forEach(s => { s.kind = s.kind || 'mark'; });
    P.traps.forEach(t => { t.effects = t.effects || []; });
    P.enchants.forEach(e => { e.effects = e.effects || []; e.keywords = e.keywords || []; });
    P.items.forEach(it => { if (it.kind === 'relic' || it.kind === 'equip') { it.bonus = it.bonus || {}; it.trigs = it.trigs || []; } });
    P.sprites.forEach(s => { if (s.frames && !s.frames.length) delete s.frames; });
    return P;
  };

  /* ---------- 맵 ---------- */
  const tileOf = (P, map, x, y) => CE.byId(P.tiles, map.cells[y * map.w + x]) || P.tiles[0];
  const layerOf = (P, map, k, x, y) => { const id = map[k] && map[k][y * map.w + x]; return id ? CE.byId(P.tiles, id) : null; };
  const cellH = (map, x, y) => (map.heights && map.heights[y * map.w + x]) || 0;
  const visH = (P, map, x, y) => cellH(map, x, y) + (tileOf(P, map, x, y).tall || 0);
  const blocked = (P, map, x, y) => { const d = layerOf(P, map, 'deco', x, y); return tileOf(P, map, x, y).walk === false || !!(d && d.walk === false); };
  CE.mapUtil = { tileOf, layerOf, cellH, visH, blocked };
  // 이음 타일(t.auto): 그림이 16장면이면 이웃(위1·오른쪽2·아래4·왼쪽8)에 같은 타일이 있는지에 따라 장면을 고른다
  const autoMask = (map, k, x, y) => { const g = map[k], id = g[y * map.w + x], same = (ax, ay) => ax < 0 || ay < 0 || ax >= map.w || ay >= map.h || g[ay * map.w + ax] === id; return (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0); };
  CE.mapUtil.autoMask = autoMask;
  function tileDraw(ctx, P, t, sx, sy, now, mask) {
    const sp = CE.byId(P.sprites, t.sprite);
    if (sp) ctx.drawImage(CE.spriteCanvas(sp, mask != null && CE.frameCount(sp) >= 16 ? mask : CE.animFrame(sp, now)), sx, sy, TS, TS);
    else { ctx.fillStyle = t.color || '#555555'; ctx.fillRect(sx, sy, TS, TS); }
  }
  // o: { onTile(x,y,sx,sy,h), onRow(y), grid, now, roofAlpha, hide:{deco,roof} }
  CE.drawMap = function (ctx, P, map, camX, camY, vw, vh, o) {
    o = o || {};
    const hide = o.hide || {}, now = o.now || 0;
    const x0 = Math.max(0, Math.floor(camX / TS)), x1 = Math.min(map.w - 1, Math.floor((camX + vw) / TS));
    for (let y = 0; y < map.h; y++) {
      const baseY = y * TS - camY;
      if (baseY < -TS * 2 || baseY > vh + TS * 4) continue;
      for (let x = x0; x <= x1; x++) {
        const t = tileOf(P, map, x, y), h = visH(P, map, x, y);
        const sx = x * TS - camX, sy = baseY - h * HS, col = t.color || '#555555';
        if (h > 0) { // 높이가 있는 칸은 아래쪽에 어두운 옆면을 그려 입체처럼 보이게 한다
          ctx.fillStyle = CE.shade(col, 0.5); ctx.fillRect(sx, sy + TS, TS, h * HS);
          ctx.fillStyle = CE.shade(col, 0.36); ctx.fillRect(sx, sy + TS + h * HS - 2, TS, 2);
        }
        tileDraw(ctx, P, t, sx, sy, now, t.auto ? autoMask(map, 'cells', x, y) : null);
        if (t.edge) { // 가장자리: 옆 칸이 다른 타일이면 테두리를 그려 자연스럽게 이어 붙인다
          const id = map.cells[y * map.w + x], ec = t.edgeColor || CE.shade(col, 0.6);
          ctx.fillStyle = ec;
          if (y > 0 && map.cells[(y - 1) * map.w + x] !== id) ctx.fillRect(sx, sy, TS, 3);
          if (y < map.h - 1 && map.cells[(y + 1) * map.w + x] !== id) ctx.fillRect(sx, sy + TS - 3, TS, 3);
          if (x > 0 && map.cells[y * map.w + x - 1] !== id) ctx.fillRect(sx, sy, 3, TS);
          if (x < map.w - 1 && map.cells[y * map.w + x + 1] !== id) ctx.fillRect(sx + TS - 3, sy, 3, TS);
        }
        if (h > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.2, 0.06 * h) + ')'; ctx.fillRect(sx, sy, TS, TS); }
        const d = !hide.deco && layerOf(P, map, 'deco', x, y);
        if (d) tileDraw(ctx, P, d, sx, sy, now, d.auto ? autoMask(map, 'deco', x, y) : null);
        if (o.grid) { ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1); }
        if (o.onTile) o.onTile(x, y, sx, sy, h);
      }
      if (o.onRow) o.onRow(y);
    }
    if (hide.roof || !map.roof) return;
    ctx.globalAlpha = o.roofAlpha == null ? 1 : o.roofAlpha;
    for (let y = 0; y < map.h; y++) for (let x = x0; x <= x1; x++) {
      const r = layerOf(P, map, 'roof', x, y);
      if (r) tileDraw(ctx, P, r, x * TS - camX, y * TS - camY - visH(P, map, x, y) * HS, now, r.auto ? autoMask(map, 'roof', x, y) : null);
    }
    ctx.globalAlpha = 1;
  };
  // 화면(월드 픽셀) 좌표 → 칸. 높은 칸이 위로 솟아 있으므로 아래 줄부터 찾는다.
  CE.tileAt = function (P, map, wx, wy) {
    const x = Math.floor(wx / TS);
    if (x < 0 || x >= map.w) return null;
    for (let y = map.h - 1; y >= 0; y--) {
      const h = visH(P, map, x, y), top = y * TS - h * HS;
      if (wy >= top && wy < top + TS + h * HS) return { x, y };
    }
    return null;
  };

  /* ---------- 무작위 던전 ---------- */
  // map.gen = { rooms, floor, wall, enemies:[캐릭터 id], enemyCount, traps:[덫 id], trapCount, chestGold, exitMap, exitX, exitY, backMap, backX, backY }
  // 방 여러 개를 놓고 복도로 이은 뒤 시작점·출구·적·상자·덫을 배치해 map 을 직접 고친다.
  CE.genDungeon = function (P, map, rnd) {
    rnd = rnd || Math.random;
    const gcfg = map.gen || {}, W = map.w, H = map.h, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const floor = CE.byId(P.tiles, gcfg.floor) ? gcfg.floor : (P.tiles.find(t => t.walk !== false) || P.tiles[0]).id;
    const wall = CE.byId(P.tiles, gcfg.wall) ? gcfg.wall : (P.tiles.find(t => t.walk === false) || P.tiles[0]).id;
    map.cells = new Array(W * H).fill(wall); map.heights = new Array(W * H).fill(0); map.deco = new Array(W * H).fill(''); map.roof = new Array(W * H).fill('');
    const rooms = [], dig = (x, y) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) map.cells[y * W + x] = floor; };
    for (let tries = 0; tries < 200 && rooms.length < (Number(gcfg.rooms) || 5); tries++) {
      const w = ri(3, 6), h = ri(3, 5), x = ri(1, Math.max(1, W - w - 2)), y = ri(1, Math.max(1, H - h - 2));
      if (rooms.some(r => x <= r.x + r.w && x + w >= r.x && y <= r.y + r.h && y + h >= r.y)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dig(i, j);
    }
    if (!rooms.length) { rooms.push({ x: 1, y: 1, w: W - 2, h: H - 2, cx: W >> 1, cy: H >> 1 }); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) dig(i, j); }
    rooms.sort((a, b) => a.cx - b.cx);
    const halls = [];
    for (let k = 1; k < rooms.length; k++) {
      const a = rooms[k - 1], b = rooms[k];
      for (let x = Math.min(a.cx, b.cx); x <= Math.max(a.cx, b.cx); x++) { dig(x, a.cy); halls.push([x, a.cy]); }
      for (let y = Math.min(a.cy, b.cy); y <= Math.max(a.cy, b.cy); y++) { dig(b.cx, y); halls.push([b.cx, y]); }
    }
    const used = {}, objs = [], first = rooms[0], last = rooms[rooms.length - 1];
    const put = (o) => { const k = o.x + ',' + o.y; if (used[k] || map.cells[o.y * W + o.x] !== floor) return false; used[k] = 1; objs.push(o); return true; };
    const inRoom = (r) => ({ x: ri(r.x, r.x + r.w - 1), y: ri(r.y, r.y + r.h - 1) });
    put({ type: 'start', x: first.cx, y: first.cy });
    if (CE.byId(P.maps, gcfg.backMap)) put({ type: 'portal', x: first.x, y: first.y, toMap: gcfg.backMap, tx: Number(gcfg.backX) || 1, ty: Number(gcfg.backY) || 1 });
    if (CE.byId(P.maps, gcfg.exitMap)) put({ type: 'portal', x: last.x + last.w - 1, y: last.y + last.h - 1, toMap: gcfg.exitMap, tx: Number(gcfg.exitX) || 1, ty: Number(gcfg.exitY) || 1 });
    const foes = (gcfg.enemies || []).filter(id => CE.byId(P.chars, id)), others = rooms.length > 1 ? rooms.slice(1) : rooms;
    for (let i = 0, t = 0; i < (Number(gcfg.enemyCount) || 0) && foes.length && t < 200; t++) { const r = others[ri(0, others.length - 1)]; if (put(Object.assign({ type: 'unit', char: foes[ri(0, foes.length - 1)] }, inRoom(r)))) i++; }
    const traps = (gcfg.traps || []).filter(id => CE.byId(P.traps, id)), spots = halls.filter(c => !rooms.some(r => c[0] >= r.x && c[0] < r.x + r.w && c[1] >= r.y && c[1] < r.y + r.h));
    for (let i = 0, t = 0; i < (Number(gcfg.trapCount) || 0) && traps.length && spots.length && t < 100; t++) { const c = spots[ri(0, spots.length - 1)]; if (put({ type: 'trap', trap: traps[ri(0, traps.length - 1)], x: c[0], y: c[1] })) i++; }
    if (Number(gcfg.chestGold) > 0) { const r = others[ri(0, others.length - 1)]; for (let t = 0; t < 30; t++) if (put(Object.assign({ type: 'npc', name: '보물상자', sprite: gcfg.chestSprite || '', text: '상자를 열었다!', pages: [{ cond: { t: 'none' }, text: '상자를 열었다!', acts: [{ a: 'gold', n: Number(gcfg.chestGold) }, { a: 'remove' }] }] }, inRoom(r)))) break; }
    map.objects = objs;
    return map;
  };

  /* ---------- 카드 계산 ---------- */
  // 카드 한 장(inst) = { def, lv(강화), ench[인챈트 id], plus{수치: 영구 보정}, bonus{수치: 전투 중 보정} }
  CE.primaryKey = (def) => (def.values && def.values[0] ? def.values[0].k : null);
  CE.upInc = function (def, k) { // 강화 1단계마다 그 수치가 얼마나 오르나
    const u = def.upgrade && def.upgrade[k];
    if (u != null && u !== '') return Number(u) || 0;
    if (k !== CE.primaryKey(def)) return 0;
    return Math.max(1, Math.round((Number(def.values[0].v) || 0) * 0.2));
  };
  CE.instBonus = function (P, inst) {
    const def = inst.def, b = {};
    const add = (k, n) => { if (k && n) b[k] = (b[k] || 0) + n; };
    (def.values || []).forEach(v => add(v.k, (inst.lv || 0) * CE.upInc(def, v.k)));
    for (const k in inst.plus || {}) add(k, inst.plus[k]);
    (inst.ench || []).forEach(id => {
      const e = CE.byId(P.enchants, id);
      if (e) add(e.key && def.values.some(v => v.k === e.key) ? e.key : CE.primaryKey(def), Number(e.add) || 0);
    });
    for (const k in inst.bonus || {}) add(k, inst.bonus[k]);
    return b;
  };
  CE.instCost = (P, inst) => Math.max(0, (inst.def.cost || 0) + (inst.ench || []).reduce((s, id) => s + (Number((CE.byId(P.enchants, id) || {}).cost) || 0), 0));
  CE.instKeywords = function (P, inst) {
    const s = new Set(inst.def.keywords || []);
    (inst.ench || []).forEach(id => ((CE.byId(P.enchants, id) || {}).keywords || []).forEach(k => s.add(k)));
    return s;
  };
  CE.cardValue = function (def, key, bonus) {
    if (typeof key === 'number') return key;
    const v = (def.values || []).find(o => o.k === key);
    let n = v ? Number(v.v) || 0 : (Number(key) || 0);
    if (bonus && bonus[key]) n += bonus[key];
    return n;
  };
  // 능력 문구의 {수치이름} 자리에 실제 숫자를 끼워 넣는다
  CE.cardText = function (def, bonus) {
    const out = [], re = /\{([^}]+)\}/g, s = T.tr(def.text || '');
    let m, last = 0;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ t: s.slice(last, m.index), color: '#d8dbe8' });
      const known = (def.values || []).some(o => o.k === m[1]);
      out.push(known ? { t: String(CE.cardValue(def, m[1], bonus)), color: bonus && bonus[m[1]] ? '#7dff8a' : '#ffd75e', bold: true } : { t: m[0], color: '#ff7a7a' });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ t: s.slice(last), color: '#d8dbe8' });
    return out;
  };
  // 키워드 + 문구 + 연계 + 인챈트까지 합친 전체 문구
  CE.cardSegs = function (P, def, inst) {
    const out = [], kws = inst ? [...CE.instKeywords(P, inst)] : (def.keywords || []);
    kws.forEach(k => { if (CE.KEYWORDS[k]) out.push({ t: CE.KEYWORDS[k][0] + ' ', color: '#8fd3ff' }); });
    out.push(...CE.cardText(def, inst ? CE.instBonus(P, inst) : null));
    if (def.combo) out.push({ t: '\n연계 +' + def.combo, color: '#ffb86b' });
    if (inst) (inst.ench || []).forEach(id => { const e = CE.byId(P.enchants, id); if (e) out.push({ t: '\n◆' + e.name, color: e.color || '#c77dff' }); });
    return out;
  };
  CE.drawCard = function (ctx, P, def, x, y, o) {
    o = o || {};
    const inst = o.inst || null;
    const rar = CE.byId(P.rarities, def.rarity) || { color: '#888888', name: '?' };
    x |= 0; y |= 0;
    ctx.fillStyle = '#000000'; ctx.fillRect(x + 2, y + 3, CW, CH);
    ctx.fillStyle = rar.color; ctx.fillRect(x, y, CW, CH);
    ctx.fillStyle = '#1c1e2b'; ctx.fillRect(x + 2, y + 2, CW - 4, CH - 4);
    ctx.fillStyle = CE.shade(rar.color, 0.45); ctx.fillRect(x + 2, y + 2, CW - 4, 16);
    ctx.fillStyle = '#10121a'; ctx.fillRect(x + 3, y + 3, 14, 14);
    ctx.fillStyle = '#58c7ff'; ctx.fillRect(x + 4, y + 4, 12, 12);
    T.draw(ctx, String(inst ? CE.instCost(P, inst) : (def.cost || 0)), x + 10, y + 4, { color: '#06202e', align: 'center' });
    ctx.save(); ctx.beginPath(); ctx.rect(x + 19, y + 2, CW - 22, 16); ctx.clip();
    T.draw(ctx, [{ t: def.name || '' }, inst && inst.lv ? { t: '+' + inst.lv, color: '#7dff8a' } : { t: '' }], x + 20, y + 4, { color: '#ffffff' });
    ctx.restore();
    ctx.fillStyle = '#0d0e15'; ctx.fillRect(x + 4, y + 20, CW - 8, 36);
    const sp = CE.byId(P.sprites, def.art);
    if (sp) { const sc = Math.max(1, Math.floor(34 / Math.max(sp.w, sp.h))); CE.drawSprite(ctx, sp, x + ((CW - sp.w * sc) >> 1), y + 20 + ((36 - sp.h * sc) >> 1), sc, false, CE.animFrame(sp, o.now)); }
    if (inst) (inst.ench || []).forEach((id, i) => { const e = CE.byId(P.enchants, id); ctx.fillStyle = '#000000'; ctx.fillRect(x + 5 + i * 7, y + 49, 6, 6); ctx.fillStyle = (e && e.color) || '#c77dff'; ctx.fillRect(x + 6 + i * 7, y + 50, 4, 4); });
    ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 57, CW - 6, CH - 60); ctx.clip();
    T.draw(ctx, CE.cardSegs(P, def, inst), x + 5, y + 59, { maxW: CW - 10, gap: 1 });
    ctx.restore();
    if (o.disabled) { ctx.fillStyle = 'rgba(8,8,14,.55)'; ctx.fillRect(x, y, CW, CH); }
    if (o.selected) { ctx.strokeStyle = o.selected === true ? '#ffffff' : o.selected; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, CW + 2, CH + 2); ctx.lineWidth = 1; }
  };
  const rot = (c, d) => d === 0 ? [c[0], c[1]] : d === 1 ? [-c[1], c[0]] : d === 2 ? [-c[0], -c[1]] : [c[1], -c[0]];
  CE.cardArea = function (def, ux, uy, tx, ty, face) {
    let d = 0;
    if (def.rotate !== false) {
      const dx = tx - ux, dy = ty - uy;
      if (dx === 0 && dy === 0) d = face == null ? 0 : face;
      else if (Math.abs(dx) > Math.abs(dy)) d = dx > 0 ? 1 : 3;
      else d = dy > 0 ? 2 : 0;
    }
    return (def.area && def.area.length ? def.area : [[0, 0]]).map(c => { const r = rot(c, d); return [tx + r[0], ty + r[1]]; });
  };
  // 범위 미니맵: 파랑 = 쓸 수 있는 곳, 빨강 = 위쪽을 겨눴을 때 맞는 범위
  CE.drawRangeMini = function (ctx, def, gx, gy, cs) {
    const mid = 4;
    const put = (c, col) => { const i = c[0] + mid, j = c[1] + mid; if (i >= 0 && j >= 0 && i < 9 && j < 9) { ctx.fillStyle = col; ctx.fillRect(gx + i * cs, gy + j * cs, cs - 1, cs - 1); } };
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) put([i, j], '#242736');
    const reach = def.reach && def.reach.length ? def.reach : [[0, 0]];
    reach.forEach(c => put(c, '#3f8fc0'));
    const pick = reach.find(c => c[0] === 0 && c[1] < 0) || reach[0];
    CE.cardArea(def, 0, 0, pick[0], pick[1], 0).forEach(c => put(c, '#ff5a5a'));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(gx + mid * cs + 1, gy + mid * cs + 1, cs - 3, cs - 3);
  };

  /* ================= 게임 ================= */
  CE.Game = function (canvas, P, opts) {
    opts = opts || {};
    CE.normalize(P);
    canvas.width = VW; canvas.height = VH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    T.useProject(P);
    const S = P.settings;
    const G = {
      P, scene: 'title', map: null, units: [], traps: [], player: null, deck: [], box: [], cam: { x: 0, y: 0 }, battle: null,
      gold: 0, items: {}, sw: {}, quests: {}, party: [], known: {}, trail: [], relics: [], equip: {}, level: 1, exp: 0, visited: {}, codex: {}, diff: S.defaultDiff | 0, retry: null, fade: null, camLock: null,
      stock: {}, spawn: {}, opened: {}, shopPick: {},
      time: 0, seen: {}, stage: null,
      dialog: null, dialogQ: [], toasts: [], floats: [], anims: [], flash: null, shakeT: 0, cleared: {}, vars: {}, end: null, reward: null
    };
    const X = {
      P, S, G, ctx, canvas, opts, now: 10000, real: (g.performance && g.performance.now()) || 0, lock: 0, dead: false, btns: [], scenes: {}, mouse: { x: -1, y: -1, tile: null },
      UI: { panel: S.panelColor || '#161824', accent: S.accentColor || '#ffd75e' }
    };
    const UI = X.UI, mouse = X.mouse;
    let raf = 0, last = 0;
    X.log = (m) => { if (opts.onLog) opts.onLog(String(m)); };
    X.fail = (where, e) => { if (opts.onError) opts.onError(where, e); else console.error(where, e); };
    // 게임 시계(X.now)는 대화가 시간을 멈추면 함께 멈춘다. 기다리기(X.wait)도 게임 시계를 따르므로 적의 행동·이펙트·걷기·연출이 같이 멈춘다.
    // 화면 장식(알림, 깜빡임)은 멈추지 않는 진짜 시계(X.real)를 쓴다. 화면 없이 도는 게임(headless)은 프레임이 없으므로 진짜 시계로 기다린다.
    const waits = [];
    X.wait = (ms) => opts.fast ? Promise.resolve() : opts.headless ? new Promise(r => setTimeout(() => { if (!X.dead) r(); }, ms)) : new Promise(r => waits.push({ t: X.now + (Number(ms) || 0), r }));
    X.paused = () => !!(G.dialog && G.dialog.stop);
    X.toast = (text, color) => { G.toasts.push({ text: String(text), color: color || '#ffffff', t: X.real }); };
    X.sprite = (id) => CE.byId(P.sprites, id);
    X.rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    X.sfx = (name) => { if (!opts.mute) CE.Audio.sfx(P, S.sfx[name]); };
    X.sfxId = (id) => { if (!opts.mute && id) CE.Audio.sfx(P, id); };

    /* ---------- 스크립트 ---------- */
    const handlers = {};
    X.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
    X.emit = function (ev, e) {
      e = e || {};
      for (const fn of handlers[ev] || []) { try { fn(e); } catch (err) { X.fail('스크립트 이벤트 ' + ev, err); } }
      return e;
    };
    X.runCode = function (label, code, args) {
      try { return new Function(...Object.keys(args), code)(...Object.values(args)); }
      catch (e) { X.fail(label, e); }
    };

    /* ---------- 대화창 (선택지 포함) ---------- */
    // 배경·인물·시간 같은 대화 연출은 runtime/dialog.js 가 맡는다 (X.stageFor, X.dialogShown, X.drawStage)
    const nextDialog = () => { const d = G.dialog = G.dialogQ.shift() || null; if (d) d.t0 = X.real; if (d && X.dialogShown) X.dialogShown(d); };
    // 대사를 띄우고, 닫히면(또는 선택지를 고르면) 끝나는 약속을 돌려준다. 값 = 고른 선택지 번호
    // sp = { sprite: 인물 그림 id, side: left|right|none } — 그 자리에 인물이 서고, 말하는 쪽이 밝게 보인다
    X.say = (name, text, choices, sp) => new Promise(res => {
      G.dialogQ.push({ name: name || '', text: String(text == null ? '' : text), choices: choices && choices.length ? choices : null, res, sp: sp || null, stage: X.stageFor ? X.stageFor(sp) : null });
      if (!G.dialog) nextDialog();
    });
    function closeDialog(i) {
      const d = G.dialog;
      if (!d || (d.choices && i == null)) return;
      if (d.typing && i == null) { d.t0 = -1e9; d.typing = false; return; } // 글자가 나오는 중이면 먼저 끝까지 보여 준다
      nextDialog(); X.sfx('click'); d.res(i == null ? 0 : i);
    }

    /* ---------- 저장 ---------- */
    const store = opts.storage || (function () { try { return g.localStorage; } catch (e) { return null; } })();
    const saveKey = 'cardengine.save.' + (P.name || 'game');
    X.readSave = () => { try { const s = store && store.getItem(saveKey); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
    X.writeSave = (d) => { try { store.setItem(saveKey, JSON.stringify(d)); return true; } catch (e) { return false; } };

    /* ---------- 그리기 도우미 ---------- */
    X.panel = function (x, y, w, h, col) { ctx.fillStyle = '#05060a'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = col || UI.panel; ctx.fillRect(x, y, w, h); };
    X.hot = (x, y, w, h) => mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
    X.button = function (x, y, w, h, label, fn, o) {
      o = o || {};
      const hot = !o.off && X.hot(x, y, w, h);
      const base = o.color || UI.accent;
      X.panel(x, y, w, h, o.off ? '#2a2c38' : hot ? CE.shade(base, 0.95) : CE.shade(base, o.on ? 0.9 : 0.72));
      T.draw(ctx, label, x + (w >> 1), y + ((h - 12) >> 1), { color: o.off ? '#777a88' : '#1a1405', align: 'center' });
      if (!o.off) X.btns.push({ x, y, w, h, fn: () => { X.sfx('click'); fn(); } });
    };
    X.zone = (x, y, w, h, fn) => X.btns.push({ x, y, w, h, fn });
    X.bigText = function (str, cx, y, scale, color) {
      const m = T.measure(str, {}), c = document.createElement('canvas');
      c.width = Math.max(1, m.w); c.height = Math.max(1, m.h);
      T.draw(c.getContext('2d'), str, 0, 0, { color });
      ctx.drawImage(c, (cx - m.w * scale / 2) | 0, y | 0, m.w * scale, m.h * scale);
    };
    X.backdrop = function (sc) {
      ctx.fillStyle = (sc && sc.bg) || '#12131c'; ctx.fillRect(0, 0, VW, VH);
      const sp = sc && X.sprite(sc.bgSprite);
      if (sp) { const c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now)); for (let y = 0; y < VH; y += sp.h * 2) for (let x = 0; x < VW; x += sp.w * 2) ctx.drawImage(c, x, y, sp.w * 2, sp.h * 2); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, VW, VH); }
    };
    X.dim = (a) => { ctx.fillStyle = 'rgba(5,6,10,' + (a == null ? 0.78 : a) + ')'; ctx.fillRect(0, 0, VW, VH); };
    // 카드 설명 풍선 (범위 미니맵 포함)
    X.cardTip = function (def, inst, x, bottom) {
      const W = 220, segs = CE.cardSegs(P, def, inst);
      const kws = inst ? [...CE.instKeywords(P, inst)] : (def.keywords || []);
      const notes = kws.filter(k => CE.KEYWORDS[k]).map(k => CE.KEYWORDS[k][0] + ': ' + CE.KEYWORDS[k][1]);
      if (inst) (inst.ench || []).forEach(id => { const e = CE.byId(P.enchants, id); if (e && e.desc) notes.push('◆' + e.name + ': ' + e.desc); });
      const th = T.measure(segs, { maxW: W - 70 }).h, nh = notes.length ? T.measure(notes.join('\n'), { maxW: W - 12 }).h + 4 : 0;
      const h = Math.max(74, 34 + th + 4) + nh;
      const px = Math.max(4, Math.min(VW - W - 4, x)), py = Math.max(4, bottom - h);
      const rar = CE.byId(P.rarities, def.rarity) || { name: '?', color: '#888888' };
      X.panel(px, py, W, h);
      T.draw(ctx, def.name + (inst && inst.lv ? ' +' + inst.lv : ''), px + 6, py + 5, { color: rar.color, bold: true });
      T.draw(ctx, rar.name + ' · ' + (CE.TYPE_NAMES[def.type] || '') + ' · 코스트 ' + (inst ? CE.instCost(P, inst) : def.cost || 0), px + 6, py + 19, { color: '#8e94ab' });
      T.draw(ctx, segs, px + 6, py + 34, { maxW: W - 70 });
      CE.drawRangeMini(ctx, def, px + W - 58, py + 8, 6);
      if (nh) T.draw(ctx, notes.join('\n'), px + 6, py + h - nh, { maxW: W - 12, color: '#8e94ab' });
    };
    function drawOverlay() {
      if (G.fade) { // 화면 어둡게/밝게 (컷신)
        const k = Math.min(1, (X.now - G.fade.t) / Math.max(1, G.fade.ms)), a = G.fade.from + (G.fade.to - G.fade.from) * k;
        if (a > 0.01) { ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.fillRect(0, 0, VW, VH); }
        if (k >= 1 && G.fade.to === 0) G.fade = null;
      }
      if (X.drawStage) X.drawStage(VH - 80); // 대화 배경과 인물 (대화창 바로 뒤)
      G.toasts = G.toasts.filter(t => X.real - t.t < 1900);
      G.toasts.slice(-3).forEach((t, i) => {
        const w = T.measure(t.text, {}).w + 16;
        X.panel((VW - w) >> 1, 64 + i * 20, w, 17, 'rgba(10,11,18,.9)');
        T.draw(ctx, t.text, VW / 2, 66 + i * 20, { color: t.color, align: 'center' });
      });
      const d = G.dialog;
      if (!d) return;
      const h = 74, y = VH - h - 6;
      X.panel(20, y, VW - 40, h);
      ctx.fillStyle = UI.accent; ctx.fillRect(20, y, VW - 40, 2);
      if (d.name) T.draw(ctx, d.name, 30, y + 8, { color: UI.accent, bold: true });
      let shown = d.text; // 타자기 효과: 글자가 하나씩 나온다 (화면·설정 탭의 글자 속도, 0이면 한 번에)
      const tm = Number(S.dialog && S.dialog.typeMs) || 0;
      d.typing = false;
      if (tm > 0) {
        let n = Math.floor((X.real - d.t0) / tm);
        if (n < d.text.length) {
          (P.glyphs || []).forEach(gl => { if (!gl.key) return; for (let at = d.text.indexOf(gl.key); at >= 0; at = d.text.indexOf(gl.key, at + 1)) if (at < n && n < at + gl.key.length) n = at; }); // 픽셀 글자(:하트:)는 통째로
          shown = d.text.slice(0, Math.max(0, n)); d.typing = true;
        }
      }
      T.draw(ctx, shown, 30, y + (d.name ? 25 : 10), { color: '#ffffff', maxW: VW - 60 });
      if (d.choices) {
        const w = Math.min(360, Math.max(140, ...d.choices.map(c => T.measure(c, {}).w + 44)));
        d.choices.forEach((c, i) => {
          const by = y - 8 - (d.choices.length - i) * 24, hot = X.hot(VW - 30 - w, by, w, 20);
          X.panel(VW - 30 - w, by, w, 20, hot ? '#2b3a5c' : UI.panel);
          T.draw(ctx, [{ t: (i + 1) + '. ', color: UI.accent }, { t: c }], VW - 22 - w, by + 4, {});
          X.zone(VW - 30 - w, by, w, 20, () => closeDialog(i));
        });
      } else if (!d.typing && Math.floor(X.real / 400) % 2) T.draw(ctx, '▼', VW - 36, y + h - 16, { color: UI.accent });
    }

    /* ---------- 입력 ---------- */
    function toView(e) {
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * VW / r.width; mouse.y = (e.clientY - r.top) * VH / r.height;
      mouse.tile = G.map ? CE.tileAt(P, G.map, mouse.x + G.cam.x, mouse.y + G.cam.y) : null;
    }
    const scene = () => X.scenes[G.scene] || {};
    function onDown(e) {
      toView(e); canvas.focus(); CE.Audio.unlock();
      if (e.button === 2) { if (scene().cancel) scene().cancel(); return; }
      if (G.dialog && !G.dialog.choices) return closeDialog();
      for (let i = X.btns.length - 1; i >= 0; i--) {
        const b = X.btns[i];
        if (X.hot(b.x, b.y, b.w, b.h)) { b.fn(); return; }
      }
      if (!G.dialog && scene().click) scene().click(mouse.tile);
    }
    function onKey(e) {
      if (X.dead || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) || (document.activeElement && document.activeElement.closest && document.activeElement.closest('.CodeMirror'))) return;
      const k = e.key;
      if (/^Arrow|^[ wasd]$|^Enter$|^Tab$/.test(k)) e.preventDefault();
      CE.Audio.unlock();
      if (G.dialog) {
        if (G.dialog.choices) { if (/^[1-9]$/.test(k) && G.dialog.choices[k - 1] != null) closeDialog(k - 1); }
        else if (k === ' ' || k === 'Enter') closeDialog();
        return;
      }
      if (scene().key) scene().key(k);
    }
    function onWheel(e) { if (scene().wheel) { e.preventDefault(); scene().wheel(e.deltaY > 0 ? 1 : -1); } }
    const noMenu = (e) => e.preventDefault();
    // 터치: 손가락으로 누른 곳을 마우스 클릭처럼 다룬다
    function onTouch(e) { const t = e.touches[0]; if (!t) return; e.preventDefault(); onDown({ clientX: t.clientX, clientY: t.clientY, button: 0 }); }
    // 게임패드: 방향 패드·왼쪽 스틱 = 이동, A = 확인, B = 취소/메뉴, X = 턴 종료
    const padHeld = {};
    function pollPad() {
      const pads = g.navigator && g.navigator.getGamepads ? g.navigator.getGamepads() : [];
      const gp = [...pads].find(Boolean); if (!gp) return;
      const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes || [];
      const map = { ArrowUp: b(12) || ax[1] < -0.5, ArrowDown: b(13) || ax[1] > 0.5, ArrowLeft: b(14) || ax[0] < -0.5, ArrowRight: b(15) || ax[0] > 0.5, Enter: b(0), Escape: b(1), e: b(2), q: b(3) };
      for (const k in map) {
        const rep2 = k.indexOf('Arrow') === 0 && padHeld[k] && X.now - padHeld[k] > 180;
        if (map[k] && (!padHeld[k] || rep2)) { padHeld[k] = X.now; onKey({ key: k, preventDefault() {} }); }
        else if (!map[k]) padHeld[k] = 0;
      }
    }

    /* ---------- 한 장면 그리기 ---------- */
    function frame(t) {
      if (X.dead) return;
      const dt = last ? Math.max(0, Math.min(100, t - last)) : 0;
      last = t; X.real = t; X.btns = [];
      try {
        pollPad();
        if (!X.paused()) { // 게임 시간이 흐른다 (대화가 시간을 멈추면 건너뛴다)
          X.now += dt;
          const due = waits.filter(w => w.t <= X.now);
          due.forEach(w => { waits.splice(waits.indexOf(w), 1); w.r(); });
          if (G.scene === 'field' || G.scene === 'battle') {
            const sec = Math.floor(G.time / 1000);
            G.time += dt;
            if (Math.floor(G.time / 1000) > sec) X.emit('second', { time: Math.floor(G.time / 1000) });
          }
        }
        const sc = scene();
        if (sc.draw) sc.draw();
        drawOverlay();
        if (!opts.mute) CE.Audio.music(P, typeof sc.music === 'function' ? sc.music() : sc.music);
      } catch (e) { X.fail('그리기', e); X.dead = true; return; }
      raf = requestAnimationFrame(frame);
    }

    /* ---------- 조립 ---------- */
    for (const part of CE.parts) part(X);
    for (const s of P.scripts || []) {
      if (s.enabled !== false) X.runCode('스크립트 ' + s.name, s.code, { on: X.on, api: X.api, game: G, log: X.log });
    }
    if (!opts.headless) {
      canvas.tabIndex = 0;
      canvas.addEventListener('mousemove', toView);
      canvas.addEventListener('mousedown', onDown);
      canvas.addEventListener('contextmenu', noMenu);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('touchstart', onTouch, { passive: false });
      g.addEventListener('keydown', onKey);
    }
    if (opts.skipTitle) X.newGame();
    if (!opts.headless) raf = requestAnimationFrame(frame);
    return {
      state: G, api: X.api, X,
      stop() {
        X.dead = true; cancelAnimationFrame(raf); CE.Audio.stopMusic();
        canvas.removeEventListener('mousemove', toView); canvas.removeEventListener('mousedown', onDown);
        canvas.removeEventListener('contextmenu', noMenu); canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('touchstart', onTouch); g.removeEventListener('keydown', onKey);
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
