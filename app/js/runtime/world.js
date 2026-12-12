/* 게임 런타임 2/5 — 맵 위의 세계: 캐릭터, 탐험, 동료, 이벤트(대화·선택지·연출), 퀘스트, 아이템·유물·장비, 레벨, 저장, 맵 그리기 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH, HS } = CE.VIEW, V = CE.VIEW, DIRS = CE.DIRS; // 칸 크기(V.TW × V.TH)는 프로젝트 설정에 따라 바뀐다
  const cellH = CE.mapUtil.cellH;

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    let uidN = 1;
    const group = X.group = (u) => u.side === 'enemy' ? 'E' : (u.side === 'npc' || u.side === 'shop') ? 'N' : 'P';

    X.mkCard = (def, o) => Object.assign({ uid: uidN++, def, lv: 0, ench: [], plus: {}, bonus: {} }, o || {});
    const diff = () => (S.difficulties || [])[G.diff | 0] || null;
    X.diff = diff;
    // 스탯 범위: 주인공이 아닌 캐릭터는 hp~hpMax 처럼 "최대" 칸이 있으면 그 사이에서 하나를 고른다 (난이도 배율은 그 뒤에 곱한다)
    const hpOf = (def, side) => Math.max(1, Math.round(((side || def.side) === 'player' ? (def.hp || 10) : CE.rollStat(def.hp || 10, def.hpMax)) * ((side || def.side) === 'enemy' && diff() ? (Number(diff().hp) || 100) / 100 : 1) * ((side || def.side) === 'enemy' && G.map && Number(G.map.foeHp) > 0 ? Number(G.map.foeHp) / 100 : 1))); // 맵마다의 적 체력 배율(foeHp %)
    X.mkUnit = (def, x, y, side, obj) => {
      const hp = hpOf(def, side);
      const u = { uid: uidN++, def, name: def.name, side: side || def.side, x, y, vx: x, vy: y, hp, maxHp: hp,
        block: 0, st: {}, alive: true, face: 2, flashT: 0, atkT: -9999, obj, bump: null };
      if (u.side !== 'player') { // atk: 주는 피해 보정, guard: 턴 시작 방어, gold·exp: 쓰러뜨리면 주는 양
        u.atk = CE.rollStat(def.atk, def.atkMax); u.guard = CE.rollStat(def.guard, def.guardMax);
        u.gold = CE.rollStat(def.gold, def.goldMax); u.exp = CE.rollStat(def.exp, def.expMax);
      }
      return u;
    };
    X.unitAt = (x, y) => G.units.find(u => u.alive && u.x === x && u.y === y) || null;
    X.inMap = (x, y) => x >= 0 && y >= 0 && x < G.map.w && y < G.map.h;
    // invul = 부술 수 없는 스포너: 누구의 적도 아니어서 아무도 노리지 않는다
    X.hostile = (a, b) => !a.invul && !b.invul && group(a) !== 'N' && group(b) !== 'N' && group(a) !== group(b);
    X.walkable = (x, y) => X.inMap(x, y) && !CE.mapUtil.blocked(P, G.map, x, y);
    // fx, fy(떠나는 칸)를 주면 이동 레이어의 "막힌 방향"도 따진다 (난간·절벽 가장자리처럼 칸 사이를 막는 것)
    X.canStep = (x, y, fromH, pass, fx, fy) => X.walkable(x, y) && Math.abs(cellH(G.map, x, y) - fromH) <= 1 && (fx == null || CE.mapUtil.canCross(P, G.map, fx, fy, x, y)) && (pass === true || !X.unitAt(x, y) || (pass && pass(X.unitAt(x, y))));
    // 너비 우선 탐색: 갈 수 있는 칸과 거리
    X.paths = function (sx, sy, max, pass) {
      const out = new Map(), q = [[sx, sy]];
      out.set(sx + ',' + sy, { d: 0, p: null, x: sx, y: sy });
      while (q.length) {
        const [x, y] = q.shift(), cur = out.get(x + ',' + y);
        if (cur.d >= max) continue;
        for (const [dx, dy] of DIRS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (out.has(k) || !X.canStep(nx, ny, cellH(G.map, x, y), pass, x, y)) continue;
          out.set(k, { d: cur.d + 1, p: cur, x: nx, y: ny }); q.push([nx, ny]);
        }
      }
      return out;
    };
    X.pathTo = (node) => { const p = []; while (node && node.p) { p.unshift(node); node = node.p; } return p; };
    X.float = (u, text, color) => { G.floats.push({ x: u.x, y: u.y, h: cellH(G.map, u.x, u.y), text: String(text), color: color || '#ffffff', t: X.now }); };

    /* ---------- 유물 · 장비 보너스, 레벨 ---------- */
    // 유물(얻으면 계속 적용)과 장비(칸에 낀 것)의 보너스를 모두 더한다
    X.bonus = function () {
      const b = { maxHp: 0, energy: 0, move: 0, hand: 0, dmg: 0, block: 0, shop: 0, statuses: [] };
      const add = (id) => {
        const it = CE.byId(P.items, id); if (!it) return;
        const o = it.bonus || {};
        ['maxHp', 'energy', 'move', 'hand', 'dmg', 'block', 'shop'].forEach(k => { b[k] += Number(o[k]) || 0; });
        if (it.status && CE.byId(P.statuses, it.status)) b.statuses.push({ id: it.status, n: Number(it.n) || 1 });
      };
      G.relics.forEach(add);
      Object.keys(G.equip).forEach(slot => add(G.equip[slot]));
      // 스탯: 힘 = 주는 피해, 민첩 = 한 번에 움직이는 칸(2마다 +1)·설치물 회수 확률, 행동력 = 최대 행동력, 정신력 = 최대 정신력(X.mindMax)
      const st = G.stats || {}, k = X.statRule();
      b.dmg += (st.str || 0) * k.str; b.move += Math.floor((st.agi || 0) / k.agi); b.energy += (st.ap || 0) * k.ap;
      return b;
    };
    // 스탯 규칙(settings.stats): on · points(레벨마다 받는 점수) · str(힘 1당 피해) · agi(민첩 몇 점마다 이동 +1칸) · ap(행동력 1당 최대 행동력) · mind(정신력 1당 최대 정신력) · mindBase
    X.statRule = () => Object.assign({ on: true, points: 2, str: 1, agi: 2, ap: 1, mind: 2, mindBase: 3 }, S.stats || {});
    X.STATS = [['str', '힘', '주는 피해가 늘어난다'], ['agi', '민첩', '한 번에 움직이는 칸이 늘고, 설치물을 회수할 확률이 오른다'], ['mind', '정신력', '정신력을 쓰는 카드를 더 많이 쓸 수 있다'], ['ap', '행동력', '카드를 쓰는 데 드는 행동력의 최대치가 늘어난다']];
    X.mindMax = () => { const k = X.statRule(); return Math.max(0, (G.player && G.player.def.mind != null ? Number(G.player.def.mind) : k.mindBase) + ((G.stats && G.stats.mind) || 0) * k.mind); };
    X.addStat = function (key) { if (!(G.statPts > 0) || !X.STATS.some(s => s[0] === key)) return false; G.statPts--; G.stats[key] = (G.stats[key] || 0) + 1; X.sfx('quest'); X.emit('statUp', { stat: key, value: G.stats[key] }); return true; };
    X.recalcHp = function () {
      const p = G.player; if (!p) return;
      const max = Math.max(1, (p.def.hp || 10) + (G.level - 1) * (Number(S.lvHp) || 0) + X.bonus().maxHp), d = max - p.maxHp;
      p.maxHp = max; p.hp = Math.max(1, Math.min(max, p.hp + Math.max(0, d)));
    };
    X.expNeed = () => (Number(S.expBase) || 0) * G.level;
    X.addExp = function (n) {
      if (!(Number(S.expBase) > 0) || !(n > 0)) return;
      G.exp += n;
      while (G.exp >= X.expNeed()) {
        G.exp -= X.expNeed(); G.level++;
        X.recalcHp(); G.player.hp = G.player.maxHp;
        const sp = X.statRule().on ? Number(X.statRule().points) || 0 : 0; G.statPts = (G.statPts || 0) + sp;
        X.toast('레벨 ' + G.level + '! 최대 체력 +' + (Number(S.lvHp) || 0) + ', 체력 회복' + (sp ? ' · 스탯 점수 +' + sp + ' (메뉴 → 스탯)' : ''), '#7dff8a'); X.sfx('quest');
        X.emit('levelUp', { level: G.level });
      }
    };
    X.addRelic = function (id) {
      const d = CE.byId(P.items, id); if (!d) return;
      G.relics.push(id); X.recalcHp();
      X.toast('아티팩트를 얻었다: ' + d.name, '#ffb347'); X.sfx('quest'); X.emit('relic', { item: d });
    };
    X.equipItem = function (id) {
      const d = CE.byId(P.items, id); if (!d || d.kind !== 'equip' || !(G.items[id] > 0)) return;
      const slot = d.slot || 'weapon', old = G.equip[slot];
      if (old) G.items[old] = (G.items[old] || 0) + 1;
      G.equip[slot] = id; if (--G.items[id] <= 0) delete G.items[id];
      X.recalcHp(); X.sfx('click');
    };
    X.unequip = function (slot) { const id = G.equip[slot]; if (!id) return; G.items[id] = (G.items[id] || 0) + 1; delete G.equip[slot]; X.recalcHp(); G.player.hp = Math.min(G.player.hp, G.player.maxHp); };

    /* ---------- 조건 · 스위치 · 돈 · 아이템 · 카드 ---------- */
    // 조건 = { t: none|sw|nosw|quest|questReady|questDone|noquest|item|level|clear|spawners|gold, k, n }
    X.cond = function (c) {
      if (!c || !c.t || c.t === 'none') return true;
      const q = G.quests[c.k];
      if (c.t === 'sw') return !!G.sw[c.k];
      if (c.t === 'nosw') return !G.sw[c.k];
      if (c.t === 'quest') return !!q && q.s !== 'done';
      if (c.t === 'questReady') return !!q && q.s === 'ready';
      if (c.t === 'questDone') return !!q && q.s === 'done';
      if (c.t === 'noquest') return !q;
      if (c.t === 'item') return (G.items[c.k] || 0) + (G.relics.includes(c.k) ? 1 : 0) + (Object.values(G.equip).includes(c.k) ? 1 : 0) >= (Number(c.n) || 1);
      if (c.t === 'level') return G.level >= (Number(c.n) || 1);
      if (c.t === 'seen') return !!G.seen['d:' + c.k];    // 그 대화 장면을 본 적이 있으면
      if (c.t === 'noseen') return !G.seen['d:' + c.k];
      if (c.t === 'clear') return !G.units.some(u => u.alive && u.side === 'enemy' && !u.invul);             // 이 맵의 적을 모두 쓰러뜨렸으면
      if (c.t === 'spawners') return !G.units.some(u => u.alive && u.spawner && !u.invul);                   // 부술 수 있는 스포너를 모두 부쉈으면
      if (c.t === 'gold') return G.gold >= (Number(c.n) || 0);
      if (c.t === 'room') return X.roomSolved();                                                            // 이 방을 해결했으면: 적을 모두 쓰러뜨렸거나, 방의 기믹 스위치가 켜졌으면
      return true;
    };
    X.setSwitch = (k, on) => { if (!k) return; G.sw[k] = !!on; X.questEvent('sw', k, 0); };
    X.addGold = (n) => { n = Math.round(n) || 0; G.gold = Math.max(0, G.gold + n); if (n > 0) { X.toast('금 +' + n, '#ffd75e'); X.sfx('coin'); } };
    X.addItem = function (id, n) {
      const d = CE.byId(P.items, id); if (!d) return;
      n = n == null ? 1 : n;
      if (d.kind === 'relic' && n > 0) { for (let i = 0; i < n; i++) X.addRelic(id); return; }
      G.items[id] = Math.max(0, (G.items[id] || 0) + n);
      if (!G.items[id]) delete G.items[id];
      if (n > 0) { X.toast('얻었다: ' + d.name + (n > 1 ? ' ×' + n : ''), UI.accent); X.questEvent('item', id, n); }
    };
    // 캐릭터마다 고유한 카드 규칙: 주인공 캐릭터에 값이 있으면 그 값, 비어 있으면 게임 설정값
    //  handSize 턴마다 채우는 손패 · handMax 손에 들 수 있는 최대 · deckMin/deckMax 덱 장수 · drawRule 카드가 나오는 순서 · opening 첫 손패 · pool 나올 카드 목록
    X.rule = function (k, def) {
      const v = G.player && G.player.def ? G.player.def[k] : null;
      if (v != null && v !== '' && !isNaN(Number(v))) return Number(v);
      return S[k] != null && S[k] !== '' ? Number(S[k]) : def;
    };
    // 이 캐릭터에게 나올 수 있는 카드(보상·카드 팩). 캐릭터에 목록이 있으면 그 목록만, 없으면 보상으로 나오는 모든 카드
    X.cardPool = function () {
      const ids = G.player && G.player.def && G.player.def.pool;
      if (ids && ids.length) { const l = P.cards.filter(c => ids.includes(c.id)); if (l.length) return l; }
      return P.cards.filter(c => c.reward !== false);
    };
    X.giveCard = function (id, quiet) {
      const d = CE.byId(P.cards, id); if (!d) return null;
      const c = X.mkCard(d);
      G.codex[d.id] = 1;
      (G.deck.length < X.rule('deckMax', 30) ? G.deck : G.box).push(c);
      if (!quiet) X.toast('카드 획득: ' + d.name, UI.accent);
      return c;
    };
    X.useItem = function (id) {
      const d = CE.byId(P.items, id);
      if (!d || !(G.items[id] > 0)) return false;
      const p = G.player;
      if (d.kind === 'heal') { if (p.hp >= p.maxHp) { X.toast('체력이 이미 가득하다'); return false; } X.heal(p, Number(d.value) || 0); }
      else if (d.kind === 'card') X.giveCard(d.card);
      else if (d.kind === 'code') X.runCode('아이템 ' + d.name, d.code || '', { api: X.api, game: G, log: X.log });
      else if (d.kind === 'equip') { X.equipItem(id); return true; }
      else if (d.kind === 'pack') { if (G.battle) { X.toast('전투 중에는 열 수 없다'); return false; } if (!X.openPack(d)) return false; }
      else { X.toast(d.kind === 'enchant' ? '덱 화면에서 카드에 붙인다' : '여기서는 쓸 수 없다'); return false; }
      X.addItem(id, -1); X.sfx('heal'); X.emit('itemUsed', { item: d });
      return true;
    };

    /* ---------- 퀘스트 ---------- */
    X.startQuest = function (id) {
      const q = CE.byId(P.quests, id);
      if (!q || G.quests[id]) return;
      G.quests[id] = { s: 'on', n: 0 };
      X.toast('퀘스트 시작: ' + q.name, '#8fd3ff'); X.sfx('quest');
      X.checkQuest(id);
    };
    X.questEvent = function (t, k, n) {
      for (const id in G.quests) {
        const st = G.quests[id], q = CE.byId(P.quests, id);
        if (!q || st.s === 'done' || !q.goal || q.goal.t !== t || (t !== 'spawner' && q.goal.k !== k)) continue;
        if (t === 'kill' || t === 'spawner') st.n += n;
        X.checkQuest(id);
      }
    };
    X.questProgress = function (id) { // [지금, 목표]
      const q = CE.byId(P.quests, id), st = G.quests[id] || { n: 0 }, gl = (q && q.goal) || {}, need = Number(gl.n) || 1;
      if (gl.t === 'kill' || gl.t === 'spawner') return [Math.min(st.n, need), need];
      if (gl.t === 'item') return [Math.min(G.items[gl.k] || 0, need), need];
      if (gl.t === 'sw') return [G.sw[gl.k] ? 1 : 0, 1];
      return [0, 0];
    };
    X.checkQuest = function (id) {
      const q = CE.byId(P.quests, id), st = G.quests[id];
      if (!q || !st || st.s !== 'on') return;
      const [a, b] = X.questProgress(id);
      if (!b || a < b) return;
      if (q.auto === false) { st.s = 'ready'; X.toast('목표 달성: ' + q.name + ' — 돌아가서 알리자', '#8fd3ff'); }
      else X.completeQuest(id);
    };
    X.completeQuest = function (id) {
      const q = CE.byId(P.quests, id); if (!q) return;
      const st = G.quests[id] || (G.quests[id] = { n: 0 });
      if (st.s === 'done') return;
      st.s = 'done';
      X.toast('퀘스트 완료: ' + q.name, '#7dff8a'); X.sfx('quest');
      const r = q.reward || {};
      if (r.gold) X.addGold(Number(r.gold));
      if (r.exp) X.addExp(Number(r.exp));
      if (r.item) X.addItem(r.item, 1);
      if (r.card) X.giveCard(r.card);
      X.emit('questDone', { quest: q });
    };

    /* ---------- 새 게임 · 저장 · 불러오기 ---------- */
    const reset = () => {
      G.deck = []; G.box = []; G.gold = Number(S.startGold) || 0; G.items = {}; G.sw = {}; G.quests = {}; G.party = []; G.known = {}; G.cleared = {}; G.end = null;
      G.relics = []; G.equip = {}; G.stats = { str: 0, agi: 0, mind: 0, ap: 0 }; G.statPts = 0; G.mind = null; G.mindStep = 0; G.level = 1; G.exp = 0; G.visited = {}; G.fade = null; G.camLock = null; G.gen = {}; G.codex = {}; G.retry = null;
      G.stock = {}; G.spawn = {}; G.opened = {}; G.shopPick = {}; G.pendingRelic = 0; G.pos = {}; G.posSkip = true;
      for (const k in G.vars) delete G.vars[k];
      G.time = 0; G.seen = {}; G.stage = null;
      G.run = null; G.track = {}; G.tb = {}; G.rc = {}; // rc = 아티팩트 "N번째마다" 카운터 (전투 밖)
    };
    // heroId: 캐릭터 선택 화면에서 고른 주인공 (주인공 진영 캐릭터가 여럿일 때). 캐릭터마다 덱·카드 규칙·나올 카드 목록이 다르다
    X.newGame = function (heroId) {
      if (typeof heroId === 'string') G.hero = heroId;
      const d = CE.byId(P.chars, G.hero) || CE.byId(P.chars, S.playerChar) || P.chars.find(c => c.side === 'player') || { name: '주인공', hp: 20, move: 3, energy: 3, deck: [] };
      reset();
      G.player = X.mkUnit(d, 0, 0, 'player');
      (d.deck || []).forEach(e => { const cd = CE.byId(P.cards, e.card); for (let i = 0; cd && i < (e.n || 1); i++) { G.deck.push(X.mkCard(cd)); G.codex[cd.id] = 1; } });
      (S.startRelics || []).forEach(id => { if (CE.byId(P.items, id)) G.relics.push(id); });
      if (d.startGold != null && d.startGold !== '') G.gold = Number(d.startGold) || 0; // 캐릭터마다 다른 시작 금
      X.recalcHp(); G.player.hp = G.player.maxHp;
      X.enterMap(S.startMap, null, null, true);
      X.emit('gameStart', {});
    };
    const pack = (c) => ({ id: c.def.id, lv: c.lv, ench: c.ench, plus: c.plus, wear: c.wear || undefined }); // wear = 설치 카드가 닳은 정도
    const unpack = (o) => { const d = CE.byId(P.cards, o.id); return d ? X.mkCard(d, { lv: o.lv || 0, ench: (o.ench || []).filter(id => CE.byId(P.enchants, id)), plus: o.plus || {}, wear: o.wear || null }) : null; };
    // 돌아다니는 적(roam)이 지금 서 있는 칸을 맵마다 기억한다 → 맵을 나갔다 오거나 저장을 이어 해도 그 자리에 있다
    X.keepPos = function () {
      if (!G.map) return G.pos;
      const m = G.pos[G.map.id] = {};
      G.units.forEach(u => { if (u.alive && u.obj != null && u.side === 'enemy' && u.def.roam && !u.spawner) m[u.obj] = [u.x, u.y]; });
      return G.pos;
    };
    X.snapshot = () => ({
      v: 2, hero: G.player.def.id, map: G.map.id, x: G.player.x, y: G.player.y, hp: G.player.hp, gold: G.gold,
      deck: G.deck.map(pack), box: G.box.map(pack), items: G.items, sw: G.sw, quests: G.quests, cleared: G.cleared, vars: G.vars, known: G.known,
      party: G.party.map(u => ({ char: u.def.id, hp: u.hp })), relics: G.relics, equip: G.equip, stats: G.stats, statPts: G.statPts, mind: G.mind, level: G.level, exp: G.exp, visited: G.visited, gen: G.gen, codex: G.codex, diff: G.diff | 0,
      time: G.time, seen: G.seen, stock: G.stock, spawn: G.spawn, opened: G.opened, pos: X.keepPos(), run: G.run, track: G.track, tb: G.tb, rc: G.rc
    });
    X.save = function (quiet) {
      if (G.battle) { X.toast('전투 중에는 저장할 수 없다'); return false; }
      const ok = X.writeSave(X.snapshot());
      if (!quiet) X.toast(ok ? '저장했다' : '저장하지 못했다', ok ? '#7dff8a' : '#ff9a9a');
      return ok;
    };
    X.loadGame = function (data) {
      const d = data || X.readSave(); if (!d) return false;
      G.diff = d.diff | 0;
      G.hero = d.hero || null;
      const def = CE.byId(P.chars, G.hero) || CE.byId(P.chars, S.playerChar) || P.chars.find(c => c.side === 'player');
      reset();
      G.player = X.mkUnit(def || { name: '주인공', hp: 20 }, 0, 0, 'player');
      G.deck = (d.deck || []).map(unpack).filter(Boolean); G.box = (d.box || []).map(unpack).filter(Boolean);
      G.gold = d.gold || 0; G.items = d.items || {}; G.sw = d.sw || {}; G.quests = d.quests || {}; G.cleared = d.cleared || {}; G.known = d.known || {};
      G.relics = (d.relics || []).filter(id => CE.byId(P.items, id)); G.equip = d.equip || {}; G.stats = Object.assign({ str: 0, agi: 0, mind: 0, ap: 0 }, d.stats || {}); G.statPts = d.statPts || 0; G.mind = d.mind == null ? null : d.mind; G.level = d.level || 1; G.exp = d.exp || 0; G.visited = d.visited || {}; G.gen = d.gen || {}; G.codex = d.codex || {};
      Object.assign(G.vars, d.vars || {});
      G.deck.concat(G.box).forEach(c => { G.codex[c.def.id] = 1; });
      X.recalcHp(); G.player.hp = Math.max(1, Math.min(G.player.maxHp, d.hp || G.player.maxHp));
      G.time = d.time || 0; G.seen = d.seen || {};
      G.stock = d.stock || {}; G.spawn = d.spawn || {}; G.opened = d.opened || {}; G.pos = d.pos || {};
      G.run = d.run || null; G.track = d.track || {}; G.tb = d.tb || {}; G.rc = d.rc || {};
      G.party = (d.party || []).map(o => { const c = CE.byId(P.chars, o.char); if (!c) return null; const u = X.mkUnit(c, 0, 0, 'ally'); u.hp = Math.max(1, o.hp); u.follower = true; return u; }).filter(Boolean);
      X.enterMap(d.map, d.x, d.y, true);
      X.emit('gameLoad', {});
      return true;
    };

    /* ---------- 맵 들어가기 ---------- */
    X.enterMap = function (id, x, y, first) {
      let map = CE.byId(P.maps, id) || P.maps[0];
      if (!map) { X.fail('맵', new Error('맵이 없습니다')); return; }
      if (G.map && !G.posSkip) X.keepPos(); // 떠나는 맵의 돌아다니는 적 위치를 기억
      G.posSkip = false;
      // 무작위 던전: 들어올 때마다 새로 만든다 (저장을 이어 할 때는 만들어 둔 모양을 그대로 쓴다)
      if (map.gen && map.gen.live) {
        const saved = first && G.gen[map.id];
        if (saved) Object.assign(map, saved);
        else { CE.genDungeon(P, map); G.cleared[map.id] = {}; delete G.pos[map.id]; G.gen[map.id] = { cells: map.cells, heights: map.heights, deco: map.deco, roof: map.roof, top: map.top, pass: map.pass, objects: map.objects }; x = null; y = null; }
      }
      // 게임 중에 맵이 바뀌는 일(통로가 열림)이 프로젝트 원본을 건드리지 않도록 칸 정보는 복사본으로 돈다
      map = Object.assign({}, map, { region: (map.region || []).slice(), cells: map.cells.slice(), heights: map.heights.slice(), deco: map.deco.slice(), roof: map.roof.slice(), top: (map.top || []).slice(), pass: (map.pass || []).slice() });
      if (G.battle && X.leaveBattle) X.leaveBattle(); // 전투 중에 문으로 빠져나간 경우의 뒷정리
      G.map = map; G.battle = null; G.trail = []; G.camLock = null; G.shopPick = {};
      G.visited[map.id] = true;
      X.runEnter(map, first); // 스테이지(방 묶음) 진행: 이 방의 '다음 방' 문들이 어디로 이어질지 정한다
      const gone = G.cleared[map.id] || (G.cleared[map.id] = {}), posOf = G.pos[map.id] || {};
      G.units = []; G.traps = [];
      let start = null;
      map.objects.forEach((o, i) => {
        if (o.type === 'start') start = o;
        else if (o.type === 'unit' && !gone[i]) {
          const d = CE.byId(P.chars, o.char);
          const at = posOf[i] && d && d.roam && !CE.mapUtil.blocked(P, map, posOf[i][0], posOf[i][1]) ? posOf[i] : [o.x, o.y];
          if (d && d.side !== 'player') G.units.push(X.mkUnit(d, at[0], at[1], d.side === 'summon' ? 'ally' : d.side, i));
        } else if (o.type === 'trap' && !gone[i]) {
          const d = CE.byId(P.traps, o.trap);
          if (d) G.traps.push(X.mkTrap(d, o.x, o.y, 'none', 0, i));
        } else if (o.type === 'spawner' && !gone[i]) G.units.push(X.mkSpawner(o, i));
      });
      X.applyGates();
      const p = G.player;
      p.x = p.vx = x != null ? x : (start ? start.x : 1);
      p.y = p.vy = y != null ? y : (start ? start.y : 1);
      G.units.push(p);
      G.units.forEach(u => { if (u !== p && u.obj != null && u.x === p.x && u.y === p.y) { const o = map.objects[u.obj]; u.x = u.vx = o.x; u.y = u.vy = o.y; } }); // 주인공이 서는 칸에 와 있던 적은 제자리로
      X.syncNpcs();
      // 동료는 주인공 가까운 빈 칸에 선다
      const near = [...X.paths(p.x, p.y, 4).values()].filter(n => n.d > 0);
      G.party.forEach(f => { const n = near.shift(); if (!n) return; f.x = f.vx = n.x; f.y = f.vy = n.y; f.alive = true; G.units.push(f); });
      G.scene = 'field';
      X.reveal();
      X.emit('mapEnter', { map });
      X.log('맵 입장: ' + map.name);
      if (!first) X.save(true);
      X.autoEvents('enter');
      X.checkGates();
    };
    // 조건이 바뀌면 NPC·상점이 나타나거나 사라진다
    X.syncNpcs = function () {
      const map = G.map, gone = G.cleared[map.id];
      G.units = G.units.filter(u => group(u) !== 'N');
      map.objects.forEach((o, i) => {
        if ((o.type !== 'npc' && o.type !== 'shop') || gone[i] || !X.cond(o.cond) || X.unitAt(o.x, o.y)) return;
        G.units.push(X.mkUnit({ name: o.name || '???', sprite: o.sprite, hp: 1, unit: o.unit, scale: o.scale, foot: o.foot }, o.x, o.y, o.type, i));
      });
      X.checkGates();
    };
    X.recruit = function (u) {
      if (u.follower) return;
      u.follower = true; u.side = 'ally'; G.party.push(u);
      if (u.obj != null) { G.cleared[G.map.id][u.obj] = true; u.obj = null; }
      X.toast(u.name + '이(가) 동료가 되었다!', '#7dff8a'); X.sfx('quest');
      X.emit('join', { unit: u });
    };

    /* ---------- 이벤트 (NPC 대화 · 선택지 · 명령 · 연출) ---------- */
    X.runActs = async function (acts, c) {
      const p = G.player, me = () => c && G.units.find(u => u.obj === c.i && group(u) === 'N');
      for (const a of acts || []) {
        if (a.a === 'say') { // who: '' 이 NPC · hero 주인공 · none 해설
          if (a.who === 'hero') await X.say(p.name, a.text, null, X.heroSp());
          else if (a.who === 'none') await X.say('', a.text, null, { side: 'none' });
          else await X.say(a.name != null && a.name !== '' ? a.name : (c && c.name) || '', a.text, null, c && c.sp);
        }
        else if (a.a === 'dialog') await X.playDialog(a.k);
        else if (a.a === 'sw') X.setSwitch(a.k, a.on !== false);
        else if (a.a === 'quest') X.startQuest(a.k);
        else if (a.a === 'questDone') X.completeQuest(a.k);
        else if (a.a === 'gold') X.addGold(Number(a.n) || 0);
        else if (a.a === 'exp') X.addExp(Number(a.n) || 0);
        else if (a.a === 'item') X.addItem(a.k, Number(a.n) || 1);
        else if (a.a === 'take') X.addItem(a.k, -(Number(a.n) || 1));
        else if (a.a === 'card') X.giveCard(a.k);
        else if (a.a === 'heal') { p.hp = p.maxHp; X.toast('체력이 모두 회복됐다', '#7dff8a'); X.sfx('heal'); }
        else if (a.a === 'remove') { if (c && c.i != null) G.cleared[G.map.id][c.i] = true; }
        else if (a.a === 'join') { const d = CE.byId(P.chars, a.k); if (d && c) { const u = X.mkUnit(d, c.o.x, c.o.y, 'ally'); G.cleared[G.map.id][c.i] = true; X.syncNpcs(); if (!X.unitAt(u.x, u.y)) { G.units.push(u); X.recruit(u); } } }
        else if (a.a === 'code') X.runCode('이벤트 코드', a.code || '', { api: X.api, game: G, log: X.log });
        else if (a.a === 'forge') { X.openDeck('forge'); return; }
        else if (a.a === 'removeCard') { X.openDeck('remove', Number(a.n) || 0); return; }
        else if (a.a === 'relicPick') { X.openRelicPick(Number(a.n) || 3); return; }
        // 연출
        else if (a.a === 'wait') await X.wait(Number(a.n) || 500);
        else if (a.a === 'fade') { const ms = Number(a.n) || 500, out = a.k !== 'in'; G.fade = { from: out ? 0 : 1, to: out ? 1 : 0, t: X.now, ms }; await X.wait(ms); }
        else if (a.a === 'shake') { G.shakeT = X.now + (Number(a.n) || 300); await X.wait(Number(a.n) || 300); }
        else if (a.a === 'sfx') X.sfxId(a.k);
        else if (a.a === 'cam') { G.camLock = a.k === 'back' ? null : { x: Number(a.x) || 0, y: Number(a.y) || 0 }; await X.wait(700); }
        else if (a.a === 'moveNpc' || a.a === 'movePlayer') {
          const u = a.a === 'movePlayer' ? p : me();
          for (let i = 0, n = Math.abs(Number(a.x) || 0) + Math.abs(Number(a.y) || 0); u && i < n; i++) {
            const dx = i < Math.abs(a.x || 0) ? Math.sign(a.x) : 0, dy = dx ? 0 : Math.sign(a.y || 0);
            if (!X.walkable(u.x + dx, u.y + dy) || X.unitAt(u.x + dx, u.y + dy) || !CE.mapUtil.canCross(P, G.map, u.x, u.y, u.x + dx, u.y + dy)) break;
            u.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0; u.x += dx; u.y += dy;
            if (c && u !== p) { c.o.x = u.x; c.o.y = u.y; }
            await X.wait(140);
          }
        }
        else if (a.a === 'goto') { X.enterMap(a.k, a.x, a.y); return; }
        else if (a.a === 'win') { X.endGame(true); return; }
      }
      if (G.scene === 'field' || G.scene === 'battle') X.syncNpcs(); // 전투 중 탐험 모드에서 기믹(레버·상자)을 건드린 경우도
    };
    async function runObject(o, i, unit) {
      if (X.busy) return;
      X.busy = true;
      try {
        const c = { o, i, name: o.name, sp: { sprite: o.portrait || o.sprite, side: 'right' } };
        let page = null;
        (o.pages || []).forEach(pg => { if (X.cond(pg.cond)) page = pg; });
        const text = page ? page.text : o.text;
        const choices = page && page.choices && page.choices.length ? page.choices : null;
        let acts = page ? page.acts : null;
        if (unit) X.emit('talk', { npc: unit, object: o });
        // 이 오브젝트의 대화 연출(배경·인물·시간)로 장면을 열고, 이벤트가 끝나면 닫는다
        const prev = X.stageBegin(o.dlg), st = G.stage;
        if (st.cast && S.dialog.hero !== false && (o.portrait || o.sprite)) st.left = { sprite: X.heroSp().sprite, t: -1e9 }; // 마주 선 상대가 있을 때만 주인공도 선다
        try {
          if (text || choices) {
            const k = await X.say(o.name, text || '', choices && choices.map(ch => ch.label), c.sp);
            if (choices) acts = choices[k].acts;
          }
          await X.runActs(acts, c);
        } finally { if (G.stage === st) X.stageEnd(prev); }
        if (o.type === 'shop' && G.scene === 'field') X.openShop(o);
      } finally { X.busy = false; }
    }
    X.runEvent = (u) => runObject(G.map.objects[u.obj], u.obj, u);
    // 보이지 않는 자동 이벤트 칸: 맵에 들어올 때 / 그 칸을 밟을 때
    X.autoEvents = function (when, x, y) {
      const gone = G.cleared[G.map.id];
      G.map.objects.forEach((o, i) => {
        if (o.type !== 'trigger' || gone[i] || (o.auto || 'step') !== when || !X.cond(o.cond)) return;
        if (when === 'step' && (o.x !== x || o.y !== y)) return;
        if (o.once !== false) gone[i] = true;
        runObject(o, i, null);
      });
    };

    /* ---------- 탐험 ---------- */
    X.endGame = function (win) { G.end = { win }; G.scene = 'end'; G.battle = null; X.sfx(win ? 'win' : 'lose'); X.emit('gameEnd', { win }); };
    let walking = false;
    X.fieldStep = function (dx, dy) {
      const p = G.player, map = G.map;
      const dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
      p.face = dir;
      const nx = p.x + dx, ny = p.y + dy;
      if (!X.inMap(nx, ny)) return false;
      const other = X.unitAt(nx, ny);
      if (other && group(other) === 'N') { X.runEvent(other); return false; }
      if (other && !other.follower) return false;
      if (!X.canStep(nx, ny, cellH(map, p.x, p.y), true, p.x, p.y)) return false;
      const ox = p.x, oy = p.y;
      if (other) { other.x = ox; other.y = oy; } // 동료와 자리 바꾸기
      p.x = nx; p.y = ny; X.sfx('step');
      G.trail.unshift([ox, oy]); if (G.trail.length > 8) G.trail.length = 8;
      G.party.forEach((f, i) => {
        const t = G.trail[i];
        if (!f.alive || !t) return;
        const o2 = X.unitAt(t[0], t[1]);
        if (o2 && o2 !== f) return;
        f.face = t[0] > f.x ? 1 : t[0] < f.x ? 3 : t[1] > f.y ? 2 : 0; f.x = t[0]; f.y = t[1];
      });
      X.emit('step', { x: nx, y: ny });
      X.stepOn(p);
      if (!p.alive) { X.endGame(false); return false; }
      X.relicFire('step');
      const portal = map.objects.find(o => o.type === 'portal' && o.x === nx && o.y === ny && !(o.hide && !X.cond(o.cond))); // hide: 조건이 될 때까지 없는 문
      if (portal && X.portalDest(portal)) { X.usePortal(portal); return false; } // 고정된 문 또는 스테이지의 '다음 방' 문 (runtime/rooms.js)
      X.autoEvents('step', nx, ny);
      if (X.busy || G.scene !== 'field') return false;
      G.units.filter(u => u.alive && u.side === 'ally' && !u.follower && u.def.follow && Math.abs(u.x - nx) + Math.abs(u.y - ny) <= 1).forEach(X.recruit);
      X.fieldTick(); // 스포너가 적을 내보내고, 돌아다니는 적이 움직이고, 조건이 된 통로가 열린다
      const foe = G.units.find(u => u.alive && u.side === 'enemy' && !u.invul && Math.abs(u.x - p.x) + Math.abs(u.y - p.y) <= (u.def.aggro || 4));
      if (foe) { X.startBattle(); return false; }
      return true;
    };
    X.walkTo = async function (tx, ty) {
      if (walking || X.busy) return;
      const p = G.player;
      const node = X.paths(p.x, p.y, 40, u => !!u.follower).get(tx + ',' + ty);
      if (!node || !node.d) { // 옆 칸의 NPC는 눌러서 말 걸기
        if (Math.abs(tx - p.x) + Math.abs(ty - p.y) === 1) X.fieldStep(tx - p.x, ty - p.y);
        return;
      }
      walking = true;
      try { for (const s of X.pathTo(node)) { if (G.scene !== 'field' || G.dialog || !X.fieldStep(s.x - p.x, s.y - p.y)) break; await X.wait(85); } }
      finally { walking = false; }
    };
    X.scenes.field = {
      music: () => G.map.bgm || S.fieldBgm,
      draw() { X.drawWorld(VH); X.fieldHud(); },
      click(t) { if (t && !X.busy) X.walkTo(t.x, t.y); },
      key(k) {
        const dir = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
        if (dir && !walking && !X.busy) X.fieldStep(dir[0], dir[1]);
        else if (k === 'Escape' || k === 'm' || k === 'Tab') X.openMenu();
      }
    };

    /* ---------- 스크립트에서 쓰는 api ---------- */
    X.api = {
      state: G.vars, rand: X.rand, toast: X.toast, log: X.log,
      player: () => G.player,
      units: (side) => G.units.filter(u => u.alive && (!side || u.side === side)),
      enemies: () => G.units.filter(u => u.alive && u.side === 'enemy'),
      summons: (side) => G.units.filter(u => u.alive && u.summoned && (!side || u.side === side)),
      battle: () => G.battle,
      hand: () => G.battle ? G.battle.hand : [],
      deck: () => G.deck,
      damage: (u, n, src) => X.dealDamage(src || null, u, n),
      heal: (u, n) => X.heal(u, n),
      block: (u, n) => X.addBlock(u, n),
      addStatus: (u, id, n) => X.addStatus(u, id, n),
      draw: (n) => X.drawCards(n),
      gainEnergy: (n) => { if (G.battle) G.battle.energy += n; },
      giveCard: (id) => X.giveCard(id),
      card: (id) => CE.byId(P.cards, id),
      enchant: (card, id) => { if (card && CE.byId(P.enchants, id)) card.ench.push(id); },
      upgrade: (card) => { if (card) card.lv = (card.lv || 0) + 1; },
      summon: (charId, x, y, side) => X.summon(charId, x, y, side === 'enemy' ? { side: 'enemy' } : G.player, 0),
      placeTrap: (trapId, x, y, power) => X.placeTrap(trapId, x, y, G.player, power || 0),
      // 화면 밖 공격: 칸들을 붉게 예고한 뒤 stages 번째 단계에서 타격한다. o = { cells:[[x,y]], dmg, status, statusN, stages, name, effect, side:'E'(적의 공격)|'P'|'none' }
      telegraph: (o) => X.telegraph(Object.assign({ free: true }, o, o && o.stages ? { n: Number(o.stages) } : {})),
      gold: () => G.gold, addGold: (n) => X.addGold(n),
      level: () => G.level, addExp: (n) => X.addExp(n),
      addItem: (id, n) => X.addItem(id, n), hasItem: (id) => G.items[id] || 0,
      addRelic: (id) => X.addRelic(id), relics: () => G.relics.slice(), relicPick: (n) => X.openRelicPick(n || 3),
      spawn: (charId, x, y) => X.spawnEnemy(charId, x, y), openShop: (o) => X.openShop(o), setTile: (x, y, tileId) => X.setTile(x, y, tileId),
      setSwitch: (k, on) => X.setSwitch(k, on !== false), getSwitch: (k) => !!G.sw[k],
      startQuest: (id) => X.startQuest(id), completeQuest: (id) => X.completeQuest(id),
      say: (text, name, choices) => X.say(name || '', text, choices),
      goto: (mapId, x, y) => X.enterMap(mapId, x, y),
      sfx: (id) => X.sfxId(id),
      save: () => X.save(),
      win: () => X.endGame(true), lose: () => X.endGame(false)
    };

    /* ---------- 맵과 캐릭터 그리기 ---------- */
    // 부드럽게 따라가는 움직임(캐릭터·카메라)은 화면 주사율과 상관없이 같은 빠르기여야 한다: 60Hz 한 장면 기준 비율 f 를 지난 시간만큼으로 바꾼다
    let lerpN = 1, lerpT = 0;
    const ease = (f) => 1 - Math.pow(1 - f, lerpN);
    function drawUnit(u, camX, camY) {
      const B = G.battle;
      // 실제 칸(x,y)으로 화면 위치(vx,vy)가 부드럽게 따라간다
      const ddx = u.x - u.vx, ddy = u.y - u.vy;
      if (Math.abs(ddx) + Math.abs(ddy) > 3) { u.vx = u.x; u.vy = u.y; }
      else { const e = ease(0.3); u.vx += ddx * e; u.vy += ddy * e; if (Math.abs(ddx) < 0.02) u.vx = u.x; if (Math.abs(ddy) < 0.02) u.vy = u.y; }
      const moving = Math.abs(ddx) + Math.abs(ddy) > 0.06;
      const sx = Math.round(u.vx * V.TW - camX), sy = Math.round(u.vy * V.TH - camY - cellH(G.map, u.x, u.y) * HS);
      const back = u.face === 0; // 위를 볼 때는 뒷모습 그림이 있으면 그것을 쓴다
      const atk = X.sprite(u.def.attackSprite), since = X.now - u.atkT;
      const walkSp = X.sprite(back && u.def.walkBack ? u.def.walkBack : u.def.walkSprite);
      let sp = X.sprite(back && u.def.spriteBack ? u.def.spriteBack : u.def.sprite), f = sp ? CE.animFrame(sp, X.now) : 0;
      if (atk && since < 330) { sp = atk; f = Math.min(CE.frameCount(atk) - 1, Math.floor(since / (330 / CE.frameCount(atk)))); }
      else if (moving && walkSp) { sp = walkSp; f = Math.floor(X.now / (sp.ms || 110)) % CE.frameCount(sp); }
      let ox = 0, oy = moving && !walkSp ? -Math.abs(Math.sin(X.now / 60)) * 2 : 0;
      if (u.bump && X.now - u.bump.t < 160) { const k = Math.sin((X.now - u.bump.t) / 160 * Math.PI) * 7; ox += DIRS[u.bump.d][0] * k; oy += DIRS[u.bump.d][1] * k; }
      const b = sp ? CE.unitBox(P, u.def, sp) : null, top = b ? Math.round(sy + b.dy) : sy + 4; // top = 그림의 위끝 (머리 위 표시가 여기서부터 올라간다)
      { // 발밑 그림자: 남보라빛 타원 (그림이 칸보다 넓으면 그만큼 넓게)
        const sw = Math.round(Math.max(V.TW - 12, Math.min(b ? b.w - 8 : 0, V.TW * 1.5))), x0 = Math.round(sx + (V.TW - sw) / 2);
        ctx.fillStyle = 'rgba(24,16,48,.34)'; ctx.fillRect(x0 + 3, sy + V.TH - 6, sw - 6, 1); ctx.fillRect(x0, sy + V.TH - 5, sw, 3); ctx.fillRect(x0 + 3, sy + V.TH - 2, sw - 6, 1);
      }
      if (B && B.focus === u) corners(sx + 1, sy + 1, V.TW - 2, V.TH - 2, 'rgba(255,90,90,' + (0.75 + 0.25 * Math.sin(X.real / 160)) + ')', 7, 2); // 집중 공격 대상: 붉은 꺾쇠
      if (u.spawnT && X.now - u.spawnT < 300) ctx.globalAlpha = (X.now - u.spawnT) / 300;
      if (X.fxUnit && X.fxUnit(u, sx + ox, sy + oy, sp, f)) { /* 픽셀 그림 대신 다른 화질로 그린다 (runtime/fx.js) */ }
      else if (sp) CE.drawSprite(ctx, sp, sx + ox + b.dx, sy + oy + b.dy, b.sc, u.face === 3, f); // 그림 크기와 상관없이 픽셀 비율 그대로, 발이 칸 바닥에
      else if (u.spawner) CE.drawSpawner(ctx, u.spo.style, u.spo.color, sx, sy, X.now);
      else { ctx.fillStyle = u.side === 'enemy' ? '#d9534f' : group(u) === 'N' ? '#ffd75e' : '#5bc0de'; ctx.fillRect(sx + 8 + ox, sy + 6 + oy, 16, 22); }
      ctx.globalAlpha = 1;
      if (X.now - u.flashT < 110) { const fy = Math.min(top, sy + 2); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(sx + 4, fy, V.TW - 8, sy + V.TH - 2 - fy); }
      tagQ.push([u, sx, sy, Math.min(top, sy + 4)]);
    }
    /* ---------- 판 위의 표시: 캐릭터 머리 위의 체력 띠·방어 칩·기믹·행동 꼬리표, 주인공 발밑의 긴 체력 띠, 지금 차례 표시(▼) ----------
       맵을 다 그린 뒤 한꺼번에 얹는다(tagQ) → 아랫줄의 타일·나무·캐릭터에 가려지지 않는다. 아래 도우미들은 마주 선 대전 화면(duel.js)도 같이 쓴다. */
    const tagQ = [], INK = '#15121f', RIM = '#3a3552';
    const HPC = { enemy: ['#e2554e', '#ff9a8a', '#4a1424'], ally: ['#59d36a', '#b4f59a', '#143a24'], summon: ['#58c7ff', '#c2ecff', '#14304a'] };
    // 모서리 꺾쇠 (칸 강조·가리킨 칸·집중 대상). len = 꺾쇠 길이, lw = 굵기
    const corners = X.corners = function (x, y, w, h, col, len, lw) {
      len = len || 6; lw = lw || 2; ctx.fillStyle = col;
      ctx.fillRect(x, y, len, lw); ctx.fillRect(x, y, lw, len); ctx.fillRect(x + w - len, y, len, lw); ctx.fillRect(x + w - lw, y, lw, len);
      ctx.fillRect(x, y + h - lw, len, lw); ctx.fillRect(x, y + h - len, lw, len); ctx.fillRect(x + w - len, y + h - lw, len, lw); ctx.fillRect(x + w - lw, y + h - len, lw, len);
    };
    // 검은 꼬리표: 모서리를 한 점씩 깎은 네모 (rim = 테두리 색)
    const tagBox = X.tagBox = function (x, y, w, h, col, rim) { ctx.fillStyle = rim || RIM; ctx.fillRect(x, y - 1, w, h + 2); ctx.fillRect(x - 1, y, w + 2, h); ctx.fillStyle = col || INK; ctx.fillRect(x, y, w, h); };
    // 체력 띠: 짙은 테두리 안에 채워진 띠(윗줄은 밝게). 적 = 빨강, 우리 편 = 초록, 소환수 = 파랑 (o.col 로 바꿀 수 있다). o.hid = 어둠에 가려 알 수 없음(빈 띠), o.text = 띠 위에 얹는 글
    X.hpBar = function (u, x, y, w, h, o) {
      o = o || {};
      const c = HPC[o.col || (u.side === 'enemy' ? 'enemy' : u.summoned ? 'summon' : 'ally')] || HPC.ally, fw = o.hid ? 0 : Math.max(u.hp > 0 ? 1 : 0, Math.min(w, Math.round(w * u.hp / Math.max(1, u.maxHp))));
      ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = o.hid ? '#2a2838' : c[2]; ctx.fillRect(x, y, w, h);
      if (fw > 0) { ctx.fillStyle = c[0]; ctx.fillRect(x, y, fw, h); ctx.fillStyle = c[1]; ctx.fillRect(x, y, fw, 1); if (h > 3) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x, y + h - 1, fw, 1); } }
      if (o.text) T.draw(ctx, o.text, x + w / 2, y + (h - (o.size || 9)) / 2 - 0.5, { align: 'center', size: o.size || 9, color: o.hid ? '#8e94ab' : '#ffffff', shadow: '#1a0c14' });
    };
    // 방어 칩: 파란 방패 + 숫자. rx = 칩의 오른쪽 끝, cy = 세로 가운데 → 칩의 폭
    X.blockChip = function (rx, cy, n) {
      const isz = X.icon && X.iconSize ? X.iconSize('ic_shield') : [0, 0], tw = T.measure(String(n), { size: 10 }).w, w = (isz[0] ? isz[0] + 2 : 0) + tw + 5, x = Math.round(rx - w), y = Math.round(cy - 6);
      tagBox(x, y, w, 12, '#2f5fb8', INK); ctx.fillStyle = '#5a8ee0'; ctx.fillRect(x, y, w, 1);
      if (isz[0]) X.icon('ic_shield', x + 2, y + Math.round((12 - isz[1]) / 2));
      T.draw(ctx, String(n), x + w - 2, y + 0.5, { align: 'right', size: 10, color: '#ffffff', shadow: '#12284f' });
      return w + 2;
    };
    // 걸린 기믹: 아이콘과 수치를 왼쪽부터 한 줄로. (x, y) = 첫 아이콘의 왼쪽 위 → 그린 것이 있으면 true
    X.statusRow = function (u, x, y) {
      let ix = x, any = false;
      for (const id in u.st) {
        const d = CE.byId(P.statuses, id), isp = d && X.sprite(d.icon);
        if (!d || d.hide) continue;
        const tw = T.measure(String(u.st[id]), { size: 10 }).w;
        tagBox(ix, y, 13 + tw + 2, 12, 'rgba(21,18,31,.82)', 'rgba(21,18,31,.82)');
        if (isp) ctx.drawImage(CE.spriteCanvas(isp), ix, y, 12, 12); else { ctx.fillStyle = '#a66bd6'; ctx.fillRect(ix + 2, y + 2, 8, 8); }
        T.draw(ctx, String(u.st[id]), ix + 13, y + 0.5, { color: '#ffffff', size: 10 }); ix += 13 + tw + 5; any = true;
      }
      return any;
    };
    // 적이 다음에 할 행동: 검은 꼬리표에 아이콘 + 숫자. cx = 가로 가운데, by = 꼬리(아래 끝)가 닿는 높이 → 차지한 높이 (안 그렸으면 0)
    //  예고한 공격이면 "피해 · 타격까지 남은 턴"을 붉은 꼬리표로, 아직 예고 전이면 다음에 할 행동을 보여 준다
    //  아이콘: 피해를 주는 행동 = 칼, 다가오기 = 장화 (화면 스킨 runtime/skin.js 의 아이콘이 있을 때) · 그 밖에는 그 카드의 그림(작은 그림일 때만)
    X.intentTag = function (u, cx, by) {
      const B = G.battle, it = u.intent;
      if (!it || S.showIntent === false || !B || !(B.turn === 'player' || it.tele) || u.side !== 'enemy') return 0;
      const hot = it.tele && it.left <= 1, isp = it.def && X.sprite(it.def.art), plain = !it.stun && !it.custom;
      const role = !X.icon || !X.iconSize || !plain ? '' : it.def && it.dmg ? 'ic_sword' : it.go && !it.def ? 'ic_move' : '';
      const isz = role ? X.iconSize(role) : [0, 0], useSp = !isz[0] && plain && isp && isp.w <= 24 && isp.h <= 24, iw = isz[0] || (useSp ? 11 : 0);
      const lab = it.stun ? '기절' : it.custom ? it.custom : it.def ? (it.dmg ? String(it.dmg) : '!') + (it.tele ? ' ⏳' + it.left : '') : it.go ? (iw ? '' : '→') : '…';
      const tw = lab ? T.measure(lab, { size: 11 }).w : 0, inner = iw + tw + (iw && tw ? 3 : 0), w = Math.max(20, Math.ceil(inner) + 8), h = 14;
      const x = Math.round(cx - w / 2), y = Math.round(by - 3 - h + Math.sin(X.now / 300 + u.uid) * 1.5), rim = it.tele ? '#ff8d8d' : RIM;
      tagBox(x, y, w, h, it.tele ? (hot && Math.floor(X.real / 220) % 2 ? '#aa1c1c' : '#6e1414') : INK, rim);
      ctx.fillStyle = rim; ctx.fillRect(Math.round(cx) - 2, y + h + 1, 4, 1); ctx.fillRect(Math.round(cx) - 1, y + h + 2, 2, 1); // 아래로 난 꼬리
      let ix = x + Math.round((w - inner) / 2);
      if (isz[0]) { X.icon(role, ix, y + Math.round((h - isz[1]) / 2)); ix += iw + 3; }
      else if (useSp) { ctx.drawImage(CE.spriteCanvas(isp), ix, y + 1, 11, 11); ix += iw + 3; }
      if (lab) T.draw(ctx, lab, ix, y + 1, { size: 11, color: it.tele ? '#ffffff' : it.dmg ? '#ff9a8a' : '#ffd75e' });
      return h + 5;
    };
    // 지금 차례 표시: 머리 위에서 까딱이는 ▼ (cx = 가로 가운데, by = 아래 꼭짓점)
    X.turnMark = function (cx, by) {
      cx = Math.round(cx); by = Math.round(by - 1 + Math.sin(X.now / 220) * 1.5);
      ctx.fillStyle = INK; for (let i = 0; i < 6; i++) ctx.fillRect(cx - i - 1, by - i - 1, i * 2 + 2, 1); ctx.fillRect(cx - 6, by - 7, 12, 1);
      ctx.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) ctx.fillRect(cx - i - 1, by - i - 2, i * 2 + 2, 1);
    };
    function unitTags(u, sx, sy, top) {
      const B = G.battle, cx = sx + V.TW / 2;
      if (group(u) === 'N') { // 상점: 머리 위 말풍선
        if (u.side === 'shop') { const w = T.measure('상점', { size: 10 }).w + 8, x = Math.round(cx - w / 2), y = top - 17; tagBox(x, y, w, 13, '#f6f2e6', INK); ctx.fillStyle = INK; ctx.fillRect(Math.round(cx) - 2, y + 14, 4, 1); ctx.fillRect(Math.round(cx) - 1, y + 15, 2, 1); ctx.fillStyle = '#f6f2e6'; ctx.fillRect(Math.round(cx) - 1, y + 13, 2, 1); T.draw(ctx, '상점', cx, y + 1, { color: INK, align: 'center', size: 10 }); }
        return;
      }
      if (u.spawner) { // 스포너: 다음 적이 나올 때까지 남은 수
        const left = X.spawnLeft(u);
        if (left != null) { tagBox(sx + 4, sy - 21, 24, 13, INK, RIM); T.draw(ctx, '+' + left, cx, sy - 20, { color: left <= 1 ? '#ff8d8d' : '#d7a8ff', align: 'center', size: 11 }); }
        if (u.invul && B && mouse.tile && mouse.tile.x === u.x && mouse.tile.y === u.y) T.draw(ctx, '부술 수 없다', cx, sy - 34, { color: '#aab0c8', align: 'center' });
      }
      const me = u === G.player, hid = !!(B && X.unitHidden && X.unitHidden(u)); // 어둠 속의 적(modes.js): 체력을 알 수 없다
      let y = top - 3; // 여기서부터 위로 쌓아 올린다: 체력 띠 → 기믹 → 행동 꼬리표 / 차례 표시
      u._tagY = null;
      if (!u.invul && (B || u.hp < u.maxHp)) {
        if (me) { // 주인공: 발밑의 긴 체력 띠 + 숫자, 방어 칩은 그 왼쪽
          const bw = 44, bx = Math.round(cx - bw / 2), by = sy + V.TH - 1;
          X.hpBar(u, bx, by, bw, 7, { text: u.hp + '/' + u.maxHp, size: 8 });
          if (B && u.block) X.blockChip(bx - 2, by + 3.5, u.block);
        } else {
          const bw = V.TW - 6, bx = sx + 3; y -= 4;
          X.hpBar(u, bx, y, bw, 4, { hid }); u._tagY = y;
          const el = CE.byId(P.elements, u.def.element);
          if (el) { ctx.fillStyle = INK; ctx.fillRect(bx + bw, y - 2, 6, 8); ctx.fillStyle = el.color || '#ffffff'; ctx.fillRect(bx + bw + 1, y - 1, 4, 6); } // 속성 표시
          if (B && u.block && !hid) X.blockChip(bx - 2, y + 2, u.block);
          y -= 3;
        }
      }
      if (!B) return;
      if (X.statusRow(u, sx + 1, y - 12)) y -= 15;
      if (u.summoned && u.life > 0) T.draw(ctx, u.life + '턴', sx + V.TW - 2, sy + V.TH - 12, { color: '#bfe9ff', align: 'right', shadow: INK });
      if (!hid && X.intentTag(u, cx, y)) return;
      if (me && B.turn === 'player' && !B.duel) X.turnMark(cx, y - 1);
    }
    X.drawWorld = function (areaH) {
      const map = G.map, p = G.player;
      const fx = G.camLock ? G.camLock.x : p.vx, fy = G.camLock ? G.camLock.y : p.vy;
      const tx = fx * V.TW + V.TW / 2 - VW / 2, ty = fy * V.TH + V.TH / 2 - areaH / 2;
      const lim = (v, max) => max < 0 ? max / 2 : Math.max(0, Math.min(max, v));
      const cx = lim(tx, map.w * V.TW - VW), cy = lim(ty, map.h * V.TH - areaH);
      { const gap = X.real - lerpT; lerpN = lerpT && gap > 0 && gap < 250 ? gap / (1000 / 60) : 1; lerpT = X.real; }
      { const e = ease(G.camLock ? 0.08 : 0.2); G.cam.x += (cx - G.cam.x) * e; G.cam.y += (cy - G.cam.y) * e; }
      let camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
      if (X.now < G.shakeT) { camX += X.rand(-2, 2); camY += X.rand(-2, 2); }
      ctx.fillStyle = map.bg || '#0b0c12'; ctx.fillRect(0, 0, VW, VH);
      if (X.drawBg) X.drawBg(camX, camY, areaH); // 맵 배경 그림 (runtime/assets.js)
      const hi = G.battle && X.battleHi ? X.battleHi() : {};
      const portals = map.objects.filter(o => o.type === 'portal' && !(o.hide && !X.cond(o.cond)));
      const underRoof = CE.mapUtil.layersOf(map).some(l => l.roof && CE.mapUtil.layerOf(P, map, l.k, p.x, p.y)), doorTags = [];
      CE.drawMap(ctx, P, map, camX, camY, VW, VH, {
        now: X.now, roofAlpha: underRoof ? 0.12 : 1,
        onTile(x, y, sx, sy) {
          const c = hi[x + ',' + y];
          if (c) { if (X.drawHi) X.drawHi(c, sx, sy); else if (typeof c === 'string') { ctx.fillStyle = c; ctx.fillRect(sx + 1, sy + 1, V.TW - 2, V.TH - 2); } } // 이동·카드 범위·적 공격 예고 (battle.js)
          if (mouse.tile && mouse.tile.x === x && mouse.tile.y === y) { corners(sx, sy, V.TW, V.TH, 'rgba(21,18,31,.55)', 8, 3); corners(sx + 1, sy + 1, V.TW - 2, V.TH - 2, 'rgba(255,255,255,.9)', 6, 1); } // 가리킨 칸: 흰 꺾쇠
          const po = portals.find(o => o.x === x && o.y === y);
          if (po) { // 문: 바닥에 깔린 보랏빛 마법진 (조건이 안 된 문은 잿빛). 바깥 테가 숨 쉬듯 커졌다 작아진다
            const k = Math.round((Math.sin(X.now / 250) + 1) * 1.5), open = X.cond(po.cond);
            const oct = (m, col) => { ctx.fillStyle = col; ctx.fillRect(sx + m + 3, sy + m, V.TW - m * 2 - 6, V.TH - m * 2); ctx.fillRect(sx + m, sy + m + 3, V.TW - m * 2, V.TH - m * 2 - 6); };
            oct(5 - k, open ? 'rgba(132,87,204,.5)' : 'rgba(120,120,140,.4)'); oct(7, open ? '#b48cff' : '#8e94ab'); oct(9, '#231b3a');
            ctx.fillStyle = open ? '#e6d4ff' : '#aab0c8'; ctx.fillRect(sx + V.TW / 2 - 2, sy + V.TH / 2 - 2, 4, 4);
            doorTags.push([po, sx, sy, open]);
          }
          for (const t of G.traps) {
            if (t.x !== x || t.y !== y || !X.trapVisible(t)) continue;
            X.drawStruct(t, sx, sy); // 설치물(덫·포탑·장애물·토템) 그리기는 battle.js
          }
        },
        onRow(y) {
          if (X.drawEvs) X.drawEvs(y, camX, camY, 0); // 밟고 지나가는 이벤트 (runtime/events.js)
          for (const u of G.units) if (u.alive && u.y === y) drawUnit(u, camX, camY);
          if (X.drawEvs) X.drawEvs(y, camX, camY, 1); // 머리 위 이벤트 · 말풍선
          for (const a of G.anims) {
            const fr = a.frames, i = Math.floor((X.now - a.t) / a.ms);
            if (i >= fr.length) continue;
            for (const c of a.cells) if (c[1] === y && X.inMap(c[0], c[1])) ctx.drawImage(fr[i], c[0] * V.TW - camX, y * V.TH - camY - cellH(map, c[0], y) * HS, V.TW, V.TH);
          }
        }
      });
      G.anims = G.anims.filter(a => X.now - a.t < a.frames.length * a.ms);
      tagQ.sort((a, b) => a[2] - b[2]).forEach(q => unitTags(q[0], q[1], q[2], q[3])); tagQ.length = 0; // 캐릭터 위의 표시는 맵 위에 얹는다 (위쪽 줄부터)
      doorTags.forEach(d => { const tag = X.doorTag(d[0]); if (tag) { const w = T.measure(tag[0], {}).w + 8; X.panel(d[1] + V.TW / 2 - w / 2, d[2] - 16, w, 14, 'rgba(10,11,18,.85)'); T.draw(ctx, tag[0], d[1] + V.TW / 2, d[2] - 15, { color: d[3] ? tag[1] : '#8e94ab', align: 'center' }); } }); // 다음 방이 어떤 방인지
      for (const f of G.floats) {
        const k = (X.now - f.t) / 900;
        T.draw(ctx, f.text, f.x * V.TW - camX + V.TW / 2, f.y * V.TH - camY - f.h * HS - 10 - k * 24, { color: f.color, align: 'center', bold: true });
      }
      G.floats = G.floats.filter(f => X.now - f.t < 900);
      if (G.flash) { const k = 1 - (X.now - G.flash.t) / 180; if (k > 0) { ctx.globalAlpha = k * 0.35; ctx.fillStyle = G.flash.color; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; } else G.flash = null; }
    };
    // 이펙트 재생: 장면 목록(스프라이트 여러 개 또는 여러 장면짜리 스프라이트 하나)을 칸마다 그린다
    X.playEffect = function (effId, cells) {
      const eff = CE.byId(P.effects, effId);
      if (!eff) return 120;
      const frames = [];
      (eff.frames || []).forEach(id => { const sp = X.sprite(id); if (sp) for (let i = 0; i < CE.frameCount(sp); i++) frames.push(CE.spriteCanvas(sp, i)); });
      const ms = eff.frameMs || 70;
      if (frames.length) G.anims.push({ frames, cells, ms, t: X.now });
      if (eff.shake) G.shakeT = X.now + 160;
      if (eff.flash) G.flash = { color: eff.flash, t: X.now };
      X.sfxId(eff.sound);
      return Math.max(120, frames.length * ms);
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
