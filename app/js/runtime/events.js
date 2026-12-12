/* 게임 런타임 — 이벤트 (RPG 만들기 방식)
   맵 오브젝트 { type:'event', x, y, name, pages:[쪽], dlg }
   쪽 = { cond:{ sw1, sw2, v, vn, self, item, more }, sprite, dir, unit, scale, move: ''|random|approach|flee, freq(1~5), through, prio: same|below|above,
          trigger: action|touch|etouch|auto|parallel, list:[명령] }
   조건이 맞는 쪽 가운데 가장 뒤쪽이 쓰인다. 맞는 쪽이 없으면 그 이벤트는 맵에 없다.
   명령 = { c:'종류', … }. 갈래가 있는 명령은 안에 목록을 품는다: if{then,else} · choice{options:[{label,list}]} · loop{list}
   변수 G.vars.__v, 셀프 스위치 G.vars.__s (저장에 함께 들어간다). */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text, V = CE.VIEW;
  CE.EV_TRIGGERS = [['action', '결정 키 (말 걸기·조사)'], ['touch', '주인공이 닿으면'], ['etouch', '이벤트가 주인공에게 닿으면'], ['auto', '자동 실행 (쪽이 켜질 때 한 번, 그동안 조작 불가)'], ['parallel', '병렬 처리 (조작을 막지 않고 계속 되풀이)']];
  CE.EV_PRIOS = [['same', '캐릭터와 같은 높이 (길을 막음)'], ['below', '캐릭터 아래 (밟고 지나감)'], ['above', '캐릭터 위 (머리 위로 지나감)']];
  CE.EV_MOVES = [['', '제자리'], ['random', '무작위로 돌아다님'], ['approach', '주인공에게 다가옴'], ['flee', '주인공에게서 멀어짐']];
  CE.EV_STEPS = [['up', '위로 한 칸'], ['down', '아래로 한 칸'], ['left', '왼쪽으로 한 칸'], ['right', '오른쪽으로 한 칸'], ['toward', '주인공 쪽으로 한 칸'], ['away', '주인공 반대쪽으로 한 칸'], ['random', '아무 쪽으로 한 칸'],
    ['faceU', '위를 봄'], ['faceD', '아래를 봄'], ['faceL', '왼쪽을 봄'], ['faceR', '오른쪽을 봄'], ['faceP', '주인공을 봄'], ['wait', '잠깐 기다림'], ['jump', '제자리 뛰기']];
  CE.BALLOONS = ['!', '?', '♪', '♥', '…', '💢', '💧', 'Zzz'];
  // 명령 종류: [키, 이름, 묶음]
  CE.EV_CMDS = [
    ['text', '문장 보여 주기', '대화'], ['choice', '선택지', '대화'], ['dialog', '대화 장면 재생', '대화'], ['balloon', '말풍선 아이콘', '대화'],
    ['if', '조건 분기', '흐름'], ['loop', '되풀이', '흐름'], ['break', '되풀이 그만', '흐름'], ['stop', '이벤트 끝내기', '흐름'], ['common', '공통 이벤트 부르기', '흐름'], ['comment', '메모', '흐름'], ['wait', '기다리기', '흐름'],
    ['sw', '스위치 조작', '진행'], ['var', '변수 조작', '진행'], ['self', '셀프 스위치 조작', '진행'], ['quest', '퀘스트 시작', '진행'], ['questDone', '퀘스트 완료·보상', '진행'],
    ['gold', '금 주기·가져가기', '주고받기'], ['item', '아이템 주기', '주고받기'], ['take', '아이템 가져가기', '주고받기'], ['card', '카드 주기', '주고받기'], ['exp', '경험치 주기', '주고받기'], ['heal', '체력 모두 회복', '주고받기'], ['join', '동료로 합류', '주고받기'],
    ['transfer', '장소 이동', '이동'], ['move', '이동 경로 지정', '이동'], ['erase', '이 이벤트 잠시 없애기', '이동'], ['remove', '이 이벤트 영영 없애기', '이동'],
    ['battle', '전투 시작', '장면'], ['duel', '카드 대전 (맵 없이 카드만)', '장면'], ['shop', '상점 열기', '장면'], ['forge', '대장간 열기', '장면'], ['removeCard', '카드 없애기 서비스', '장면'], ['relicPick', '아티팩트 고르기', '장면'], ['win', '게임 승리', '장면'],
    ['anim', '이펙트 보여 주기', '연출'], ['fade', '화면 어둡게·밝게', '연출'], ['shake', '화면 흔들기', '연출'], ['cam', '카메라 옮기기', '연출'], ['sfx', '효과음', '연출'], ['code', '코드 실행', '연출']];
  const LEGACY = ['dialog', 'quest', 'questDone', 'gold', 'item', 'take', 'card', 'exp', 'heal', 'join', 'forge', 'removeCard', 'relicPick', 'win', 'fade', 'shake', 'cam', 'sfx', 'code', 'remove']; // 예전 이벤트 명령과 같은 것 (X.runActs 가 실행)
  CE.EV_LEGACY = LEGACY;
  CE.condText = function (P, k) {
    const nm = (l, id) => (CE.byId(l, id) || {}).name || '?';
    return k.k === 'sw' ? '스위치 [' + k.id + '] ' + (k.on === false ? '꺼짐' : '켜짐') : k.k === 'var' ? '변수 [' + k.id + '] ' + (k.op || '>=') + ' ' + (Number(k.n) || 0) : k.k === 'self' ? '셀프 스위치 ' + (k.id || 'A') + ' ' + (k.on === false ? '꺼짐' : '켜짐')
      : k.k === 'item' ? nm(P.items, k.id) + ' 가짐' : k.k === 'gold' ? '금 ' + (Number(k.n) || 0) + ' 이상' : k.k === 'chance' ? (Number(k.n) || 50) + '% 확률' : k.k === 'code' ? '코드: ' + (k.code || '') : '그 밖의 조건';
  };
  // 명령 한 줄을 글로 (편집 창의 목록에 쓴다)
  CE.cmdText = function (P, c) {
    const nm = (l, id) => (CE.byId(l, id) || {}).name || '?', n = Number(c.n) || 0, who = { '': '이 이벤트', player: '주인공', this: '이 이벤트' }[c.who || ''] || '이 이벤트';
    switch (c.c) {
      case 'text': return '문장: ' + (c.who === 'hero' ? '(주인공) ' : c.who === 'none' ? '(해설) ' : c.name ? '(' + c.name + ') ' : '') + String(c.text || '').replace(/\n/g, ' ⏎ ');
      case 'choice': return '선택지' + (c.text ? ': ' + c.text : '');
      case 'if': return '조건 분기: ' + CE.condText(P, c.cond || {});
      case 'loop': return '되풀이'; case 'break': return '되풀이 그만'; case 'stop': return '이벤트 끝내기';
      case 'common': return '공통 이벤트: ' + nm(P.commonEvents, c.k); case 'comment': return '// ' + (c.text || '');
      case 'wait': return '기다리기: ' + (n || 500) + ' 밀리초';
      case 'sw': return '스위치 [' + (c.k || '') + '] ' + (c.on === false ? '끄기' : '켜기');
      case 'var': return '변수 [' + (c.k || '') + '] ' + ({ set: '=', add: '+=', sub: '-=', mul: '×=', rand: '= 무작위 ' }[c.op || 'set']) + ' ' + n + (c.op === 'rand' ? ' ~ ' + (Number(c.m) || 0) : '');
      case 'self': return '셀프 스위치 ' + (c.k || 'A') + ' ' + (c.on === false ? '끄기' : '켜기');
      case 'transfer': return '장소 이동: ' + (c.map === '@next' ? '다음 방' : nm(P.maps, c.map)) + ' (' + (c.x | 0) + ', ' + (c.y | 0) + ')';
      case 'move': return '이동 경로 (' + who + '): ' + (c.route || []).map(s => (CE.EV_STEPS.find(q => q[0] === s) || ['', s])[1]).join(' → ');
      case 'balloon': return '말풍선 (' + who + '): ' + (c.k || '!');
      case 'anim': return '이펙트 (' + who + '): ' + nm(P.effects, c.k);
      case 'battle': return '전투 시작: ' + ((c.chars || []).map(id => nm(P.chars, id)).join(', ') || '(맵에 있는 적과)');
      case 'duel': return '카드 대전: ' + ((c.pool || []).map(id => nm(P.duels, id)).join(c.pick ? ' / ' : ', ') || '(고르지 않음)') + ((c.pool || []).length > 1 ? (c.pick ? ' 중에서 고르기' : ' 중 무작위') : '');
      case 'shop': return '상점 열기: 물건 ' + (c.goods || []).length + '가지';
      case 'erase': return '이 이벤트 잠시 없애기 (맵을 나갔다 오면 다시 나옴)'; case 'remove': return '이 이벤트 영영 없애기';
      case 'gold': return '금 ' + (n >= 0 ? '+' : '') + n; case 'exp': return '경험치 +' + n; case 'heal': return '체력 모두 회복';
      case 'item': return '아이템 주기: ' + nm(P.items, c.k) + ' × ' + (n || 1); case 'take': return '아이템 가져가기: ' + nm(P.items, c.k) + ' × ' + (n || 1);
      case 'card': return '카드 주기: ' + nm(P.cards, c.k); case 'join': return '동료 합류: ' + nm(P.chars, c.k);
      case 'quest': return '퀘스트 시작: ' + nm(P.quests, c.k); case 'questDone': return '퀘스트 완료: ' + nm(P.quests, c.k);
      case 'dialog': return '대화 장면: ' + nm(P.dialogs, c.k); case 'sfx': return '효과음: ' + nm(P.sounds, c.k);
      case 'fade': return '화면 ' + (c.k === 'in' ? '밝게' : '어둡게'); case 'shake': return '화면 흔들기'; case 'cam': return c.k === 'back' ? '카메라: 주인공에게' : '카메라: (' + (c.x | 0) + ', ' + (c.y | 0) + ')';
      case 'forge': return '대장간 열기'; case 'removeCard': return '카드 없애기 서비스 (금 ' + n + ')'; case 'relicPick': return '아티팩트 고르기'; case 'win': return '게임 승리';
      case 'code': return '코드: ' + (c.code || '');
    }
    return c.c;
  };

  CE.parts.push(function (X) {
    const { P, G, ctx } = X;
    const vars = () => G.vars.__v || (G.vars.__v = {}), selfs = () => G.vars.__s || (G.vars.__s = {});
    const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    let mapRef = null, pos = {}, erased = {}, started = {}, balloons = [];
    X.evs = [];
    // 영역(맵 디자인 탭에서 칠한 번호): 조건 "주인공이 이 영역에 있으면", 코드 api.region()
    X.regionAt = (x, y) => (G.map && G.map.region && X.inMap(x, y) ? G.map.region[y * G.map.w + x] | 0 : 0);
    const cond0 = X.cond;
    X.cond = (c) => (c && c.t === 'region' ? X.regionAt(G.player.x, G.player.y) === (Number(c.n) || 0) : cond0(c));
    if (X.api) X.api.region = (x, y) => (x == null ? X.regionAt(G.player.x, G.player.y) : X.regionAt(x, y));
    X.getVar = (k) => Number(vars()[k]) || 0;
    X.setVar = (k, n) => { if (k) vars()[k] = Number(n) || 0; };

    /* ---------- 쪽 고르기와 맵에 세우기 ---------- */
    function pageOk(key, pg) {
      const c = pg.cond || {};
      if (c.sw1 && !G.sw[c.sw1]) return false;
      if (c.sw2 && !G.sw[c.sw2]) return false;
      if (c.v && !(X.getVar(c.v) >= (Number(c.vn) || 0))) return false;
      if (c.self && !selfs()[key + ':' + c.self]) return false;
      if (c.item && !X.cond({ t: 'item', k: c.item, n: 1 })) return false;
      if (c.more && c.more.t && !X.cond(c.more)) return false;
      return true;
    }
    function syncEvents() {
      const map = G.map;
      if (mapRef !== map) { mapRef = map; pos = {}; erased = {}; started = {}; X.evs = []; balloons = []; }
      const gone = G.cleared[map.id] || {}, old = X.evs, p = G.player;
      X.evs = [];
      map.objects.forEach((o, i) => {
        if (o.type !== 'event' || gone[i] || erased[i]) return;
        const key = map.id + ':' + i;
        let pi = -1;
        (o.pages || []).forEach((pg, k) => { if (pageOk(key, pg)) pi = k; });
        if (pi < 0) { delete started[i]; return; }
        const pg = o.pages[pi], prev = old.find(e => e.i === i), at = pos[i] || (pos[i] = { x: o.x, y: o.y });
        const def = { name: o.name || '', sprite: pg.sprite || '', hp: 1, unit: pg.unit, scale: pg.scale, foot: pg.foot };
        let solid = !!pg.sprite && (pg.prio || 'same') === 'same' && !pg.through, u;
        if (solid && (X.unitAt(at.x, at.y) || (p && p.x === at.x && p.y === at.y))) solid = false; // 자리에 누가 서 있으면 이번에는 겹쳐 둔다
        if (solid) { u = X.mkUnit(def, at.x, at.y, 'npc', i); u.ev = true; G.units.push(u); }
        else u = { x: at.x, y: at.y, vx: at.x, vy: at.y, def, alive: true, pseudo: true };
        u.face = prev && prev.pi === pi ? prev.u.face : (pg.dir == null || pg.dir === '' ? 2 : Number(pg.dir));
        if (prev) { u.vx = prev.u.vx; u.vy = prev.u.vy; }
        const e = { i, o, pg, pi, u, solid, key, next: prev ? prev.next : X.now + 500 + Math.random() * 600 };
        X.evs.push(e);
        if (started[i] !== pi) { started[i] = pi; pageStart(e); }
      });
    }
    const sync0 = X.syncNpcs;
    X.syncNpcs = function () { sync0(); syncEvents(); X.checkGates(); };
    function pageStart(e) {
      if (e.pg.trigger === 'auto') Promise.resolve().then(() => waitFree(() => live(e) && X.runEventList(e, e.pg.list)));
      else if (e.pg.trigger === 'parallel') parallel(e);
    }
    const live = (e) => X.evs.some(q => q.i === e.i && q.pi === e.pi && q.o === e.o) && G.map === mapRef;
    function waitFree(fn, n) { if (X.dead || (n | 0) > 600) return; if (X.busy || G.dialog || G.scene !== 'field') return void setTimeout(() => waitFree(fn, (n | 0) + 1), 50); fn(); }
    async function parallel(e) {
      const token = mapRef;
      while (!X.dead && G.map === token && live(e)) {
        if (G.scene === 'field' && !X.busy) await runList(e.pg.list, { e, key: e.key, par: true });
        await X.wait(60);
      }
    }

    /* ---------- 명령 실행 ---------- */
    function testCond(k, c) {
      k = k || {};
      const want = k.on !== false;
      switch (k.k) {
        case 'sw': return !!G.sw[k.id] === want;
        case 'self': return !!selfs()[c.key + ':' + (k.id || 'A')] === want;
        case 'var': { const a = X.getVar(k.id), b = Number(k.n) || 0; return k.op === '==' ? a === b : k.op === '<=' ? a <= b : k.op === '>' ? a > b : k.op === '<' ? a < b : k.op === '!=' ? a !== b : a >= b; }
        case 'item': return X.cond({ t: 'item', k: k.id, n: Number(k.n) || 1 });
        case 'gold': return G.gold >= (Number(k.n) || 0);
        case 'chance': return Math.random() * 100 < (Number(k.n) || 50);
        case 'code': return !!X.runCode('조건 코드', 'return (' + (k.code || 'false') + ');', { api: X.api, game: G, v: vars() });
        default: return X.cond(k.more);
      }
    }
    const target = (c, cx) => (c.who === 'player' ? G.player : cx.e ? (X.evs.find(q => q.i === cx.e.i) || cx.e).u : G.player);
    function stepUnit(u, e, s) {
      const p = G.player, D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const face = (dx, dy) => { u.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0; };
      if (s === 'wait') return;
      if (s === 'jump') { u.bump = { t: X.now, d: 0 }; return; }
      if (s.indexOf('face') === 0) { if (s === 'faceP') face(Math.sign(p.x - u.x), Math.abs(p.x - u.x) >= Math.abs(p.y - u.y) ? 0 : Math.sign(p.y - u.y)); else u.face = { U: 0, R: 1, D: 2, L: 3 }[s[4]]; return; }
      let d = D[s];
      if (!d) {
        const dx = Math.sign(p.x - u.x), dy = Math.sign(p.y - u.y), k = s === 'away' ? -1 : 1;
        const opts = s === 'random' ? CE.DIRS.slice().sort(() => Math.random() - 0.5) : (Math.abs(p.x - u.x) >= Math.abs(p.y - u.y) ? [[dx * k, 0], [0, dy * k]] : [[0, dy * k], [dx * k, 0]]).filter(o => o[0] || o[1]);
        d = opts.find(o => canGo(u, e, o)) || opts[0];
      }
      if (!d) return;
      face(d[0], d[1]);
      if (!canGo(u, e, d)) return;
      u.x += d[0]; u.y += d[1];
      if (e && u !== p) pos[e.i] = { x: u.x, y: u.y };
    }
    function canGo(u, e, d) {
      const nx = u.x + d[0], ny = u.y + d[1], p = G.player, solid = u === p || (e && e.solid);
      if (!X.inMap(nx, ny) || !X.walkable(nx, ny)) return false;
      if (!(e && e.pg.through) && !CE.mapUtil.canCross(P, G.map, u.x, u.y, nx, ny)) return false;
      if (Math.abs(CE.mapUtil.cellH(G.map, nx, ny) - CE.mapUtil.cellH(G.map, u.x, u.y)) > 1) return false;
      if (solid && (X.unitAt(nx, ny) || (u !== p && p.x === nx && p.y === ny))) return false;
      return true;
    }
    async function runList(list, cx) {
      for (const c of list || []) {
        if (cx.stop || X.dead || G.scene === 'end' || G.scene === 'title') return 'stop';
        const r = await runCmd(c, cx);
        if (r) return r;
      }
    }
    async function runCmd(c, cx) {
      const p = G.player, e = cx.e, o = e && e.o;
      switch (c.c) {
        case 'text': {
          const sp = o && { sprite: c.face || o.portrait || (e.pg && e.pg.sprite), side: 'right' };
          if (c.who === 'hero') await X.say(p.name, c.text, null, X.heroSp());
          else if (c.who === 'none') await X.say('', c.text, null, { side: 'none' });
          else await X.say(c.name != null && c.name !== '' ? c.name : (o && o.name && o.name !== '이벤트' && o.name !== '자동 이벤트' ? o.name : ''), c.text, null, sp); // 이름을 붙이지 않은 이벤트의 기본 이름은 화자로 내놓지 않는다
          return;
        }
        case 'choice': {
          const ops = (c.options || []).filter(q => q.label);
          if (!ops.length) return;
          const k = await X.say((o && o.name) || '', c.text || '', ops.map(q => q.label), o && { sprite: o.portrait || (e.pg && e.pg.sprite), side: 'right' });
          return runList(ops[k] ? ops[k].list : [], cx);
        }
        case 'if': return runList(testCond(c.cond, cx) ? c.then : c.else, cx);
        case 'loop': for (let n = 0; n < 1000; n++) { const r = await runList(c.list, cx); if (r === 'break') return; if (r) return r; await X.wait(16); } return;
        case 'break': return 'break';
        case 'stop': return 'stop';
        case 'comment': return;
        case 'common': { const ce = CE.byId(P.commonEvents, c.k); if (ce && (cx.depth | 0) < 8) { cx.depth = (cx.depth | 0) + 1; const r = await runList(ce.list, cx); cx.depth--; if (r === 'stop') return r; } return; }
        case 'wait': await X.wait(Number(c.n) || 500); return;
        case 'sw': X.setSwitch(c.k, c.on !== false); return;
        case 'self': if (cx.key) selfs()[cx.key + ':' + (c.k || 'A')] = c.on !== false; return;
        case 'var': { const a = X.getVar(c.k), n = Number(c.n) || 0; X.setVar(c.k, c.op === 'add' ? a + n : c.op === 'sub' ? a - n : c.op === 'mul' ? a * n : c.op === 'rand' ? X.rand(Math.min(n, Number(c.m) || 0), Math.max(n, Number(c.m) || 0)) : n); return; }
        case 'transfer': {
          if (c.fade !== false && !X.opts.fast) { G.fade = { from: 0, to: 1, t: X.now, ms: 250 }; await X.wait(250); }
          if (c.map === '@next') { const d = G.map.objects.find(q => q.type === 'portal' && q.toMap === '@next'); if (d) X.usePortal(d); }
          else if (CE.byId(P.maps, c.map)) X.enterMap(c.map, c.x == null || c.x === '' ? null : Number(c.x), c.y == null || c.y === '' ? null : Number(c.y));
          if (c.dir != null && c.dir !== '') p.face = Number(c.dir);
          if (c.fade !== false && !X.opts.fast) G.fade = { from: 1, to: 0, t: X.now, ms: 250 };
          cx.e = null; // 맵이 바뀌었으므로 "이 이벤트"는 더 없다
          return;
        }
        case 'move': {
          const u = target(c, cx), ev = c.who === 'player' ? null : e && X.evs.find(q => q.i === e.i);
          const go = async () => { for (const s of c.route || []) { if (X.dead || G.map !== mapRef) break; stepUnit(u, ev, s); await X.wait(s === 'wait' ? 300 : s.indexOf('face') === 0 ? 60 : 170); } };
          if (c.wait === false) go(); else await go();
          return;
        }
        case 'balloon': { const u = target(c, cx); balloons.push({ u, k: c.k || '!', t: X.now }); X.sfx('click'); if (c.wait !== false) await X.wait(700); return; }
        case 'anim': { const u = target(c, cx); const ms = X.playEffect(c.k, [[u.x, u.y]]); if (c.wait !== false) await X.wait(ms); return; }
        case 'erase': if (e) { erased[e.i] = true; syncEvents2(); } return;
        case 'battle': {
          const ids = (c.chars || []).filter(id => CE.byId(P.chars, id)), at = e ? target({}, cx) : p;
          const spots = [...X.paths(at.x, at.y, 3).values()].filter(n => !(n.x === p.x && n.y === p.y) && !X.unitAt(n.x, n.y));
          ids.forEach(id => { const n = spots.shift(); if (n) X.spawnEnemy(id, n.x, n.y); });
          if (!G.units.some(u => u.alive && u.side === 'enemy' && !u.invul)) return;
          if (G.scene === 'field' && !G.battle) X.startBattle();
          while (!X.dead && (G.battle || ['battle', 'reward', 'relicPick', 'deck'].includes(G.scene))) await X.wait(120);
          if (G.scene === 'end') return 'stop';
          return;
        }
        case 'duel': { // 카드 대전: 맵을 떠나 마주 보고 카드만 낸다. 여럿을 골라 두면 플레이어가 상대를 고른다(pick) 또는 무작위. 끝나면 제자리로 돌아와 다음 명령을 잇는다
          const ds = (c.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean);
          if (!ds.length || !X.startDuel) return;
          let d = ds[0];
          if (ds.length > 1) d = c.pick ? ds[await X.say('', c.text || '누구와 겨룰까?', ds.map(q => q.name))] : ds[X.rand(0, ds.length - 1)];
          const win = await X.startDuel(d.id);
          if (G.scene === 'end') return 'stop';
          while (!X.dead && ['reward', 'relicPick', 'deck'].includes(G.scene)) await X.wait(120);
          if (c.sw) X.setSwitch(c.sw, !!win);
          return;
        }
        case 'shop': { X.openShop({ name: c.name || (o && o.name) || '상점', goods: c.goods || [], buys: !!c.buys, healPrice: c.healPrice, removePrice: c.removePrice }); while (!X.dead && ['shop', 'deck'].includes(G.scene)) await X.wait(120); return; }
        default:
          if (LEGACY.includes(c.c)) {
            const map = G.map;
            await X.runActs([Object.assign({}, c, { a: c.c })], e ? { o, i: e.i, name: o.name, sp: { sprite: o.portrait || e.pg.sprite, side: 'right' } } : null);
            if (['forge', 'removeCard', 'relicPick'].includes(c.c)) { while (!X.dead && ['deck', 'relicPick'].includes(G.scene)) await X.wait(120); }
            if (c.c === 'win' || G.map !== map) return 'stop';
          }
      }
    }
    function syncEvents2() { if (G.scene === 'field' || G.scene === 'battle') X.syncNpcs(); }
    // 이벤트 하나를 실행 (조작을 막는다). list 를 주지 않으면 지금 쪽의 명령
    X.runEventList = async function (e, list) {
      if (X.busy) return false;
      X.busy = true;
      const map = G.map, prev = X.stageBegin ? X.stageBegin(e.o.dlg) : null, st = G.stage;
      try {
        if (e.u && !e.u.pseudo && e.pg.trigger !== 'auto' && e.pg.dirFix !== true) { const p = G.player; if (man(p, e.u) === 1) e.u.face = p.x > e.u.x ? 1 : p.x < e.u.x ? 3 : p.y > e.u.y ? 2 : 0; } // 말을 걸면 돌아본다
        X.emit('event', { event: e.o, page: e.pi });
        await runList(list || e.pg.list, { e, key: e.key });
      } catch (err) { X.fail('이벤트 "' + (e.o.name || '') + '"', err); }
      finally { if (X.stageEnd && G.stage === st) X.stageEnd(prev); X.busy = false; }
      if (G.map === map) syncEvents2();
      return true;
    };
    X.runCommon = (id) => { const ce = CE.byId(P.commonEvents, id); return ce ? runList(ce.list, { key: 'common:' + id }) : Promise.resolve(); };
    if (X.api) { X.api.getVar = X.getVar; X.api.setVar = X.setVar; X.api.selfSwitch = (key, k, on) => { selfs()[key + ':' + k] = on !== false; }; X.api.commonEvent = X.runCommon; }

    /* ---------- 트리거 ---------- */
    const evAt = (x, y, f) => X.evs.find(e => e.u.x === x && e.u.y === y && (!f || f(e)));
    const runEvent0 = X.runEvent;
    X.runEvent = function (u) { // 부딪히거나 눌렀을 때
      const e = u && u.ev ? X.evs.find(q => q.u === u) : null;
      if (!e) return runEvent0(u);
      if (e.pg.trigger === 'action' || e.pg.trigger === 'touch' || e.pg.trigger === 'etouch') return X.runEventList(e);
    };
    X.on('step', (s) => { // 밟고 지나가는 이벤트
      const e = evAt(s.x, s.y, q => !q.solid && (q.pg.trigger === 'touch' || q.pg.trigger === 'etouch'));
      if (e) Promise.resolve().then(() => X.runEventList(e));
    });
    const field = X.scenes.field, key0 = field.key, draw0 = field.draw;
    field.key = function (k) { // 결정 키: 바라보는 칸이나 발밑의 이벤트를 조사한다
      if ((k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') && !X.busy) {
        const p = G.player, d = CE.DIRS[p.face] || [0, 1];
        const e = evAt(p.x + d[0], p.y + d[1], q => q.pg.trigger === 'action') || evAt(p.x, p.y, q => q.pg.trigger === 'action');
        if (e) { X.runEventList(e); return; }
        const u = X.unitAt(p.x + d[0], p.y + d[1]);
        if (u && X.group(u) === 'N') { X.runEvent(u); return; }
      }
      return key0.call(this, k);
    };
    // 스스로 움직이는 이벤트 (탐험 중, 실제 시간에 따라)
    const PACE = [2200, 1500, 1000, 650, 380];
    field.draw = function () {
      if (!X.busy && !G.dialog && !X.paused() && G.map === mapRef) for (const e of X.evs) {
        const mv = e.pg.move;
        if (!mv || X.now < e.next) continue;
        e.next = X.now + PACE[Math.max(1, Math.min(5, Number(e.pg.freq) || 3)) - 1] * (0.8 + Math.random() * 0.4);
        stepUnit(e.u, e, mv === 'approach' ? 'toward' : mv === 'flee' ? 'away' : 'random');
        if (e.pg.trigger === 'etouch' && man(e.u, G.player) <= (e.solid ? 1 : 0)) { X.runEventList(e); break; }
      }
      return draw0.call(this);
    };

    /* ---------- 그리기: 밟고 지나가는 이벤트(아래)·머리 위 이벤트(위)·말풍선 ---------- */
    // drawWorld 가 줄마다 부른다. pass 0 = 캐릭터보다 먼저, 1 = 캐릭터 다음
    X.drawEvs = function (y, camX, camY, pass) {
      const TW = V.TW || V.TS, TH = V.TH || V.TS, HS = V.HS;
      for (const e of X.evs) {
        const u = e.u;
        if (!u.pseudo || u.y !== y || ((e.pg.prio === 'above') ? 1 : 0) !== pass) continue;
        u.vx += (u.x - u.vx) * 0.3; u.vy += (u.y - u.vy) * 0.3;
        if (Math.abs(u.x - u.vx) < 0.02) u.vx = u.x; if (Math.abs(u.y - u.vy) < 0.02) u.vy = u.y;
        const sp = X.sprite(u.def.sprite);
        if (!sp) continue;
        const sx = Math.round(u.vx * TW - camX), sy = Math.round(u.vy * TH - camY - CE.mapUtil.cellH(G.map, u.x, u.y) * HS), b = CE.unitBox(P, u.def, sp);
        CE.drawSprite(ctx, sp, sx + b.dx, sy + b.dy, b.sc, u.face === 3, CE.animFrame(sp, X.now));
      }
      if (pass === 1) {
        balloons = balloons.filter(b => X.now - b.t < 900);
        for (const b of balloons) {
          if (b.u.y !== y) continue;
          const k = Math.min(1, (X.now - b.t) / 120), sx = Math.round((b.u.vx == null ? b.u.x : b.u.vx) * TW - camX), sy = Math.round((b.u.vy == null ? b.u.y : b.u.vy) * TH - camY - CE.mapUtil.cellH(G.map, b.u.x, b.u.y) * HS);
          const w = Math.max(18, T.measure(b.k, {}).w + 8), bx = sx + TW / 2 - w / 2, by = sy - 22 - k * 4;
          ctx.fillStyle = '#05060a'; ctx.fillRect(bx - 1, by - 1, w + 2, 18); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, w, 16); ctx.fillRect(sx + TW / 2 - 2, by + 16, 4, 3);
          T.draw(ctx, b.k, sx + TW / 2, by + 1, { color: '#1a1c2c', align: 'center' });
        }
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
