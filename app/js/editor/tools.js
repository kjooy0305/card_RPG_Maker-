/* 번역 탭, 모의전(자동 전투로 밸런스 보기), 프로젝트 검사, 전체 되돌리기, 도움말 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h, PF = CE.Store.platform;

  /* ---------- 전체 되돌리기 / 다시 하기 ---------- */
  // 고칠 때마다(잠깐 멈추면) 프로젝트 전체를 글자로 떠 둔다. 어느 탭에서 고친 것이든 되돌릴 수 있다.
  const hist = { undo: [], redo: [], last: null, timer: 0, busy: false };
  const snapNow = () => {
    if (hist.busy || !ed.P) return;
    const cur = JSON.stringify(ed.P);
    if (hist.last != null && cur !== hist.last) { hist.undo.push(hist.last); if (hist.undo.length > 40) hist.undo.shift(); hist.redo = []; }
    hist.last = cur;
  };
  CE.history = {
    reset() { hist.undo = []; hist.redo = []; hist.last = ed.P ? JSON.stringify(ed.P) : null; },
    mark() { clearTimeout(hist.timer); hist.timer = setTimeout(snapNow, 350); },
    can: () => [hist.undo.length, hist.redo.length],
    step(dir) {
      clearTimeout(hist.timer); snapNow();
      const from = dir < 0 ? hist.undo : hist.redo, to = dir < 0 ? hist.redo : hist.undo;
      if (!from.length) return U.status(dir < 0 ? '되돌릴 것이 없습니다' : '다시 할 것이 없습니다');
      to.push(hist.last); hist.last = from.pop();
      hist.busy = true;
      try {
        const P = ed.P, o = JSON.parse(hist.last);
        Object.keys(P).forEach(k => delete P[k]); Object.assign(P, o);
        CE.normalize(P); P.sprites.forEach(CE.invalidateSprite); CE.Text.useProject(P);
        ed.touch(); ed.render();
      } finally { hist.busy = false; }
      U.status(dir < 0 ? '되돌렸습니다 (남은 ' + hist.undo.length + '단계)' : '다시 했습니다', 'ok');
    }
  };

  /* ---------- 프로젝트 검사 ---------- */
  CE.inspect = function (P) {
    const out = [], add = (level, text, go) => out.push({ level, text, go });
    CE.edTools.problems(P).forEach(t => add('bad', t));
    const used = new Set();
    const use = (id) => { if (id) used.add(id); };
    P.cards.forEach(c => use(c.art)); P.tiles.forEach(t => use(t.sprite)); P.statuses.forEach(s => use(s.icon)); P.traps.forEach(t => use(t.sprite)); P.items.forEach(i => use(i.icon));
    P.chars.forEach(c => ['sprite', 'walkSprite', 'attackSprite', 'spriteBack', 'walkBack'].forEach(k => use(c[k])));
    P.effects.forEach(e => (e.frames || []).forEach(use));
    P.maps.forEach(m => { m.objects.forEach(o => use(o.sprite)); if (m.gen) use(m.gen.chestSprite); });
    Object.values(P.screens).forEach(s => use(s.bgSprite));
    P.duels.forEach(d => { use(d.bg); if (d.dealer) { use(d.dealer.sprite); Object.values(d.dealer.anim || {}).forEach(use); } }); // 카드 대전의 배경과 판주
    P.runs.forEach(r => { if (r.dealer) use(r.dealer.sprite); });              // 길 지도의 판주
    { const ta = P.settings.tableArt; if (ta && typeof ta === 'object') Object.values(ta).forEach(v => { if (typeof v === 'string') use(v); }); } // 탁자 화면의 그림: settings.tableArt = { 역할: 그림 id }
    (P.cardStyles || []).forEach(cs => { if (cs && cs.corner) use(cs.corner); if (cs && cs.cost && cs.cost.sprite) use(cs.cost.sprite); }); // 카드 틀의 모서리 장식·코스트 보석 그림
    { const da = P.settings.duelArt; if (da && typeof da === 'object') Object.values(da).forEach(v => { if (typeof v === 'string') use(v); }); }   // 마주 선 대전의 배경 부품: settings.duelArt = { 역할: 그림 id } (runtime/duel.js)
    { const ua = P.settings.uiArt; if (ua && typeof ua === 'object') for (const role in ua) { const v = ua[role]; if (typeof v !== 'string' || !v) continue; use(v); // 게임 화면의 그림: settings.uiArt = { 역할: 그림 id } (runtime/skin.js)
      if (!CE.byId(P.sprites, v)) add('warn', '게임 화면 그림 "' + (((CE.UI_ART || []).find(q => q.role === role) || {}).name || role) + '": 이어 둔 그림이 없습니다 (지워진 그림 — 기본 그림으로 나옵니다)', () => { ed.tab = 'screens'; }); } }
    // 대화 장면·대화 연출·초상에 쓰인 그림 (다른 세션이 넣은 대화 기능)
    const deep = (o, d) => { if (!o || typeof o !== 'object' || d > 6) return; if (Array.isArray(o)) return o.forEach(x => deep(x, d + 1)); for (const k in o) { if ((k === 'sprite' || k === 'portrait') && typeof o[k] === 'string') use(o[k]); else deep(o[k], d + 1); } };
    deep(P.dialogs, 0); deep(P.settings.dialog, 0); deep(P.settings, 0); P.chars.forEach(c => use(c.portrait)); P.maps.forEach(m => m.objects.forEach(o => deep(o.dlg, 0)));
    P.sprites.filter(s => !used.has(s.id)).forEach(s => add('info', '안 쓰는 그림: ' + s.name, () => { ed.tab = 'art'; ed.sel.sprite = s.id; }));
    // 카드
    const inDeck = new Set(P.chars.flatMap(c => c.deck.map(d => d.card)).concat(P.runs.flatMap(r => (r.deck || []).map(d => d.card).concat(r.pool || [])), P.duels.flatMap(d => (d.deck || []).map(e => e.card))).concat(P.chars.flatMap(c => (c.phases || []).flatMap(p => (p.deck || []).map(d => d.card)))));
    const inShop = new Set(P.maps.flatMap(m => m.objects.flatMap(o => (o.goods || []).filter(gd => gd.kind === 'card').map(gd => gd.id))).concat(P.runs.flatMap(r => r.nodes.flatMap(n => (n.goods || []).filter(gd => gd.kind === 'card').map(gd => gd.id))))); // 맵의 상점 + 진행의 상점 칸
    const inRecipe = new Set(P.recipes.filter(r => !r.rule).map(r => r.result).concat(P.cards.map(c => c.evolve)));
    P.cards.forEach(c => {
      const go = () => { ed.tab = 'cards'; CE.cardsView.sub = 'card'; ed.sel.card = c.id; };
      if (c.reward === false && !inDeck.has(c.id) && !inShop.has(c.id) && !inRecipe.has(c.id)) add('warn', '얻을 방법이 없는 카드: ' + c.name + ' (보상·덱·상점·조합 결과 어디에도 없음)', go);
      if (!c.effects.length && !(c.script || '').trim()) add('warn', '효과가 없는 카드: ' + c.name, go);
      if (!c.reach.length || !c.area.length) add('bad', '범위가 비어 있는 카드: ' + c.name, go);
      if (!CE.byId(P.rarities, c.rarity)) add('bad', '등급이 없는 카드: ' + c.name, go);
      if (c.element && !CE.byId(P.elements, c.element)) add('warn', '없는 속성을 쓰는 카드: ' + c.name, go);
    });
    // 기믹·덫·인챈트·아이템
    const stUsed = new Set(P.cards.flatMap(c => c.effects.filter(e => e.type === 'status').map(e => e.status)).concat(P.traps.flatMap(t => t.effects.map(e => e.status)), P.enchants.flatMap(e => e.effects.map(x => x.status)), P.chars.flatMap(c => (c.passives || []).map(p => p.status).concat((c.phases || []).map(p => p.status))), P.items.map(i => i.status), P.statuses.map(s => s.give)));
    P.statuses.filter(s => !stUsed.has(s.id)).forEach(s => add('info', '아무도 걸지 않는 기믹: ' + s.name, () => { ed.tab = 'effects'; ed.sel.fx = 's:' + s.id; }));
    const trUsed = new Set(P.cards.flatMap(c => c.effects.filter(e => e.type === 'trap').map(e => e.trap)).concat(P.maps.flatMap(m => m.objects.filter(o => o.type === 'trap').map(o => o.trap).concat((m.gen && m.gen.traps) || []))));
    P.traps.filter(t => !trUsed.has(t.id)).forEach(t => add('info', '쓰이지 않는 덫: ' + t.name, () => { ed.tab = 'effects'; ed.sel.fx = 't:' + t.id; }));
    P.enchants.filter(e => !P.items.some(i => i.kind === 'enchant' && i.enchant === e.id)).forEach(e => add('warn', '주문서 아이템이 없는 인챈트: ' + e.name + ' (게임에서 얻을 수 없음)', () => { ed.tab = 'cards'; CE.cardsView.sub = 'ench'; ed.sel.ench = e.id; }));
    const itGiven = new Set(P.maps.flatMap(m => m.objects.flatMap(o => (o.goods || []).filter(gd => gd.kind === 'item').map(gd => gd.id).concat((o.pages || []).flatMap(pg => (pg.acts || []).concat((pg.choices || []).flatMap(ch => ch.acts || [])).filter(a => a.a === 'item').map(a => a.k))))).concat(P.quests.map(q => (q.reward || {}).item), P.settings.startRelics || []));
    P.items.filter(i => !itGiven.has(i.id) && !P.items.some(x => x.kind === 'enchant' && (CE.byId(P.enchants, x.enchant) || {}).upgradeTo === i.enchant && i.kind === 'enchant')).forEach(i => add('info', '얻을 곳이 없는 아이템: ' + i.name, () => { ed.tab = 'items'; ed.sel.iq = 'i:' + i.id; }));
    // 캐릭터·맵
    const placed = new Set(P.maps.flatMap(m => m.objects.filter(o => o.type === 'unit').map(o => o.char).concat((m.gen && m.gen.enemies) || [], m.objects.flatMap(o => (o.type === 'spawner' && o.chars) || []))).concat(P.duels.flatMap(d => (d.foes || []).concat(d.allies || [])))); // 카드 대전에만 나오는 캐릭터도 "놓인 것"으로 친다
    const summoned = new Set(P.cards.flatMap(c => c.effects.filter(e => e.type === 'summon').map(e => e.char)).concat(P.chars.flatMap(c => (c.phases || []).map(p => p.summon))));
    P.chars.forEach(c => {
      const go = () => { ed.tab = 'chars'; ed.sel.char = c.id; };
      if (c.side !== 'player' && !c.deck.length) add('warn', '쓸 카드가 없는 캐릭터: ' + c.name + ' (전투에서 아무것도 못 함)', go);
      if ((c.side === 'enemy' || c.side === 'ally') && !placed.has(c.id) && !summoned.has(c.id)) add('info', '어느 맵에도 없는 캐릭터: ' + c.name, go);
      if (c.side === 'summon' && !summoned.has(c.id)) add('info', '부르는 카드가 없는 소환수: ' + c.name, go);
    });
    P.maps.forEach(m => {
      const go = () => { ed.tab = 'events'; ed.sel.map = m.id; };
      m.objects.forEach(o => {
        if (o.type === 'portal' && !CE.byId(P.maps, o.toMap) && String(o.toMap || '')[0] !== '@') add('bad', '맵 "' + m.name + '": 없는 맵으로 가는 문', go); // '@next'(스테이지의 다음 방) 같은 약속된 이름은 맵 id 가 아니다
        if (o.type === 'unit' && !CE.byId(P.chars, o.char)) add('bad', '맵 "' + m.name + '": 없는 캐릭터가 놓여 있음', go);
        if (o.type === 'spawner' && !(o.chars || []).some(id => CE.byId(P.chars, id))) add('warn', '맵 "' + m.name + '": 나올 적을 고르지 않은 스포너 (' + o.x + ',' + o.y + ')', go);
        if (o.type === 'gate' && !CE.byId(P.tiles, o.tile) && (o.height === '' || o.height == null)) add('warn', '맵 "' + m.name + '": 바뀔 타일을 고르지 않은 통로 (' + o.x + ',' + o.y + ')', go);
        if (o.type !== 'start' && CE.mapUtil.blocked(P, m, o.x, o.y) && o.type !== 'trigger' && o.type !== 'gate') add('warn', '맵 "' + m.name + '": 걸을 수 없는 칸에 놓인 것 (' + o.x + ',' + o.y + ')', go);
      });
      const reach = !P.maps.some(o => o !== m && (o.objects.some(x => x.type === 'portal' && x.toMap === m.id) || (o.gen && (o.gen.exitMap === m.id || o.gen.backMap === m.id)) || o.objects.some(x => (x.pages || []).some(pg => (pg.acts || []).concat((pg.choices || []).flatMap(c => c.acts || [])).some(a => a.a === 'goto' && a.k === m.id)))));
      if (reach && P.settings.startMap !== m.id) add('warn', '갈 방법이 없는 맵: ' + m.name, go);
    });
    // 전투 방식(runtime/modes.js)이 다른 기능과 어긋나는 곳
    {
      const types = (l) => (Array.isArray(l) ? l : []).map(md => md && md.type).filter(Boolean);
      const all = new Set(types(P.settings.battleModes).concat(P.duels.flatMap(d => types(d.modes)), P.maps.flatMap(m => types(m.modes))));
      const NEED = { light: ['dark', '불빛', '어둠'], charm: ['tempt', '유혹', '유혹'] };
      P.cards.forEach(c => {
        const go = () => { ed.tab = 'cards'; CE.cardsView.sub = 'card'; ed.sel.card = c.id; };
        Object.keys(NEED).forEach(t => { if (c.effects.some(e => e.type === t) && !all.has(NEED[t][0])) add('warn', NEED[t][1] + ' 효과가 달린 카드 "' + c.name + '": 전투 방식 "' + NEED[t][2] + '"이 걸린 대전·맵이 하나도 없어 그 효과는 아무 일도 하지 않습니다', go); });
        if (c.effects.length && c.effects.every(e => NEED[e.type]) && !(c.script || '').trim()) add('info', '전투 방식이 걸린 전투에서만 쓸모 있는 카드: ' + c.name + ' (불빛·유혹 효과뿐 — 다른 효과를 함께 달아 두면 어느 전투에서나 쓸 수 있습니다)', go);
      });
      P.maps.forEach(m => {
        const go = () => { ed.tab = 'events'; ed.sel.map = m.id; }, ts = types(m.modes);
        if (ts.includes('terrain')) add('info', '맵 "' + m.name + '": 전투 방식 "지형"은 카드 대전 전용이라 맵 전투에서는 쓰이지 않습니다', go);
        if (ts.includes('tempt')) { // 넘어오거나 떠난 적은 처치로 세지 않는다 → 그 적을 잡으라는 퀘스트는 유혹·매수로는 끝나지 않는다
          const here = new Set(m.objects.filter(o => o.type === 'unit').map(o => o.char).concat(m.objects.flatMap(o => (o.type === 'spawner' && o.chars) || []), (m.gen && m.gen.enemies) || []));
          P.quests.forEach(q => { if (q.goal && q.goal.t === 'kill' && here.has(q.goal.k)) add('info', '맵 "' + m.name + '": 전투 방식 "유혹"으로 넘어오거나 떠난 적은 처치로 세지 않습니다 — 퀘스트 "' + q.name + '"의 대상이 이 맵에 있습니다', go); });
        }
      });
      if (types(P.settings.battleModes).includes('terrain') && !P.duels.length) add('info', '기본 전투 방식에 "지형"이 있지만 카드 대전이 없습니다 (지형은 카드 대전 전용)');
      // 단계가 있는 적(보스)이 유혹이 걸린 전투에 나오는데 면역이 아니면, 금으로 한 번에 넘어올 수 있다
      const base = types(P.settings.battleModes).includes('tempt'), boss = (id) => { const c = CE.byId(P.chars, id); return c && c.side === 'enemy' && (c.phases || []).length && !c.noCharm ? c : null; };
      const warnBoss = (ids, where, go) => [...new Set(ids)].map(boss).filter(Boolean).forEach(c => add('info', where + ': 단계가 있는 적 "' + c.name + '"도 유혹·매수로 넘어옵니다 (막으려면 캐릭터 탭에서 "유혹·매수가 통하지 않는다")', go));
      P.duels.forEach(d => { if (types(d.modes).includes('tempt') || (!types(d.modes).length && base)) warnBoss(d.foes || [], '대전 "' + d.name + '"', () => { ed.tab = 'duels'; ed.sel.duel = d.id; if (CE.duelView) CE.duelView.sub = 'duel'; }); });
      P.maps.forEach(m => { if (types(m.modes).includes('tempt') || (!types(m.modes).length && base)) warnBoss(m.objects.filter(o => o.type === 'unit').map(o => o.char), '맵 "' + m.name + '"', () => { ed.tab = 'events'; ed.sel.map = m.id; }); });
    }
    return out;
  };
  CE.showInspect = function () {
    const P = ed.P, list = CE.inspect(P), box = h('div', { style: 'width:640px;max-height:66vh;overflow:auto' });
    const C = { bad: ['문제', 'var(--bad)'], warn: ['확인', 'var(--acc2)'], info: ['참고', 'var(--dim)'] };
    let close = null;
    ['bad', 'warn', 'info'].forEach(lv => {
      const items = list.filter(x => x.level === lv); if (!items.length) return;
      box.appendChild(h('h3', { style: 'color:' + C[lv][1] }, C[lv][0] + ' ' + items.length + '건'));
      items.forEach(it => box.appendChild(h('div', { className: 'item', onclick: it.go ? () => { it.go(); close(); ed.render(); } : null, style: it.go ? '' : 'cursor:default' }, h('span', { style: 'color:' + C[lv][1] }, '● '), it.text, it.go && h('span', { className: 'sub' }, '가기 →'))));
    });
    if (!list.length) box.appendChild(h('div', { className: 'empty' }, '걸리는 것이 없습니다.'));
    close = U.modal('프로젝트 검사', box, [['닫기']]);
  };

  /* ---------- 모의전: 자동 전투를 여러 번 돌려 밸런스를 본다 ---------- */
  const tick = () => new Promise(r => setTimeout(r, 0));
  // mapId 맵에서, 주인공 시작 덱으로, 적 무리(그 맵에 놓인 적)와 n번 싸운다
  CE.simulate = async function (P0, mapId, n, onProgress) {
    const res = { n: 0, wins: 0, rounds: 0, hpLeft: 0, timeouts: 0, cards: {}, errors: [] };
    for (let i = 0; i < n; i++) {
      const P = JSON.parse(JSON.stringify(P0));
      P.settings.startMap = mapId; P.settings.maxRounds = 40; P.scripts = P.scripts || [];
      const cv = document.createElement('canvas');
      let bad = false;
      const game = CE.Game(cv, P, { headless: true, fast: true, auto: true, mute: true, skipTitle: true, storage: { getItem: () => null, setItem() {} }, onError: (w, e) => { bad = true; if (res.errors.length < 3) res.errors.push(w + ': ' + (e && e.message || e)); } });
      const G = game.state, X = game.X;
      try {
        const foes = G.units.filter(u => u.side === 'enemy');
        if (!foes.length) { game.stop(); throw new Error('이 맵에는 적이 없습니다'); }
        // 가장 가까운 적 무리 근처(3칸 거리)에서 시작
        const p = G.player, near = foes.slice().sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
        const spots = [...X.paths(near.x, near.y, 3, true).values()].filter(q => q.d === 3 && !X.unitAt(q.x, q.y));
        if (spots.length) { p.x = p.vx = spots[0].x; p.y = p.vy = spots[0].y; }
        X.startBattle();
        for (let t = 0; t < 4000 && G.battle; t++) await tick();
        const L = G.last || {};
        const broke = bad || !!G.battle; // 오류로 멈췄거나 끝나지 않은 판은 이긴 것으로 세지 않는다
        res.n++; if (!L.lost && p.alive && !broke) { res.wins++; res.hpLeft += p.hp / p.maxHp; } if (L.timeout) res.timeouts++;
        res.rounds += L.rounds || 0;
        for (const id in L.stats || {}) res.cards[id] = (res.cards[id] || 0) + L.stats[id].n;
      } finally { game.stop(); }
      if (onProgress) onProgress(i + 1, n);
      await tick();
    }
    CE.Text.useProject(P0);
    return res;
  };
  const sim = { map: '', n: 20, busy: false, out: null };
  CE.simPanel = function (P) {
    const box = h('div');
    const maps = P.maps.filter(m => m.objects.some(o => o.type === 'unit' && (CE.byId(P.chars, o.char) || {}).side === 'enemy'));
    if (!CE.byId(maps, sim.map)) sim.map = maps[0] ? maps[0].id : '';
    box.appendChild(h('h3', null, '모의전 (자동 전투)'));
    box.appendChild(h('div', { className: 'hint' }, '주인공의 시작 덱으로, 고른 맵의 가장 가까운 적 무리와 자동으로 여러 번 싸워 봅니다. 주인공도 컴퓨터가 조종하므로 사람보다 못 싸웁니다. 수치를 바꾸기 전후를 견주는 용도로 쓰세요.'));
    const prog = h('span', { className: 'hint' });
    box.appendChild(h('div', { className: 'bar' }, U.pick(sim, 'map', maps, { none: '(적이 놓인 맵 없음)' }), U.sel(sim, 'n', [[10, '10번'], [20, '20번'], [50, '50번']], { num: true }),
      U.btn(sim.busy ? '돌리는 중…' : '▶ 돌리기', async () => {
        if (sim.busy || !sim.map) return;
        sim.busy = true; sim.out = null; ed.render();
        try { sim.out = await CE.simulate(P, sim.map, sim.n, (a, b) => { const el = document.getElementById('simprog'); if (el) el.textContent = a + ' / ' + b; }); }
        catch (e) { sim.out = { error: e.message }; }
        sim.busy = false; if (ed.tab === 'balance') ed.render();
      }, 'go'), h('span', { id: 'simprog', className: 'hint' }), prog));
    const o = sim.out;
    if (o && o.error) box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, o.error));
    else if (o && o.n) {
      const pct = Math.round(o.wins / o.n * 100);
      box.appendChild(h('div', { className: 'simout' }, h('b', { style: 'font-size:18px;color:' + (pct >= 70 ? 'var(--ok)' : pct >= 40 ? 'var(--acc2)' : 'var(--bad)') }, '승률 ' + pct + '%'),
        ' (' + o.wins + '/' + o.n + ') · 평균 ' + (o.rounds / o.n).toFixed(1) + '턴 · 이겼을 때 남은 체력 ' + (o.wins ? Math.round(o.hpLeft / o.wins * 100) : 0) + '%' + (o.timeouts ? ' · 40턴 넘김 ' + o.timeouts + '번' : '')));
      const rows = Object.entries(o.cards).sort((a, b) => b[1] - a[1]);
      box.appendChild(h('div', { className: 'hint' }, '카드 사용 횟수 (한 판 평균): ' + rows.map(([id, k]) => ((CE.byId(P.cards, id) || {}).name || id) + ' ' + (k / o.n).toFixed(1)).join(' · ')));
      const hero = CE.byId(P.chars, P.settings.playerChar);
      const never = hero ? hero.deck.map(d => CE.byId(P.cards, d.card)).filter(c => c && !o.cards[c.id]).map(c => c.name) : [];
      if (never.length) box.appendChild(h('div', { className: 'hint' }, '한 번도 안 쓴 카드: ' + never.join(', ') + ' (자동 조종이 못 쓰는 카드일 수도 있습니다: 이동·코드 카드)'));
      if (o.errors.length) box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '오류: ' + o.errors.join(' / ')));
    }
    return box;
  };

  /* ---------- 번역 ---------- */
  const tv = { q: '', empty: false, page: 0 };
  function collect(P) {
    const s = new Set(), add = (v) => { if (v && typeof v === 'string' && /[^\x00-\x7f]/.test(v)) s.add(v); };
    P.cards.forEach(c => { add(c.name); add(c.text); c.values.forEach(v => add(v.k)); });
    P.chars.forEach(c => { add(c.name); (c.phases || []).forEach(p => add(p.text)); });
    P.items.forEach(i => { add(i.name); add(i.desc); }); P.quests.forEach(q => { add(q.name); add(q.desc); });
    P.statuses.forEach(x => add(x.name)); P.enchants.forEach(x => { add(x.name); add(x.desc); }); P.traps.forEach(x => add(x.name));
    P.rarities.forEach(x => add(x.name)); P.elements.forEach(x => add(x.name));
    Object.values(P.screens).forEach(sc => { add(sc.text); add(sc.sub); add(sc.startLabel); });
    const acts = (l) => (l || []).forEach(a => { if (a.a === 'say') { add(a.text); add(a.name); } });
    P.maps.forEach(m => { add(m.name); m.objects.forEach(o => { add(o.name); add(o.text); add(o.lockText); (o.pages || []).forEach(pg => { add(pg.text); acts(pg.acts); (pg.choices || []).forEach(ch => { add(ch.label); acts(ch.acts); }); }); }); });
    // 카드 대전·진행: 대전 이름, 판주의 이름과 대사(탁자 화면), 진행·칸의 이름과 설명
    const dealer = (d) => { if (!d) return; add(d.name); Object.values(d.lines || {}).forEach(l => (Array.isArray(l) ? l : []).forEach(add)); };
    (P.duels || []).forEach(d => { add(d.name); dealer(d.dealer); });
    (P.runs || []).forEach(r => { add(r.name); add(r.label); dealer(r.dealer); (r.nodes || []).forEach(n => { add(n.name); add(n.desc); }); });
    return [...s];
  }
  ed.tabs.i18n = {
    label: '번역',
    render(main, P) {
      const I = P.i18n || (P.i18n = { base: '한국어', langs: [], table: {} });
      I.langs = I.langs || []; I.table = I.table || {};
      const sync = () => { CE.Text.setTable(I); };
      const list = h('div', { className: 'col list' });
      list.appendChild(h('h3', null, '언어'));
      list.appendChild(U.row('기본', U.txt(I, 'base', { after: sync })));
      I.langs.forEach((l, i) => list.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.txt(l, 'name', { after: sync }), h('span', { className: 'hint' }, l.id),
        U.btn('✕', async () => { if (!await U.sure(l.name + ' 번역을 모두 지울까요?')) return; I.langs.splice(i, 1); Object.values(I.table).forEach(r => delete r[l.id]); sync(); ed.touch(); ed.render(); }, 'mini bad'))));
      list.appendChild(U.btn('+ 언어 추가', async () => {
        const name = await U.ask('언어 이름', 'English', '게임 제목 화면의 언어 버튼에 보일 이름'); if (!name) return;
        const id = ({ English: 'en', 日本語: 'ja', 中文: 'zh' })[name] || ('l' + (I.langs.length + 1));
        if (I.langs.some(l => l.id === id)) return U.status('이미 있는 언어입니다', 'bad');
        I.langs.push({ id, name }); sync(); ed.touch(); ed.render();
      }, 'mini'));
      list.appendChild(h('h3', null, '문구 모으기'));
      list.appendChild(h('div', { className: 'bar' }, U.btn('내 게임 문구', () => { let n = 0; collect(P).forEach(k => { if (!I.table[k]) { I.table[k] = {}; n++; } }); sync(); ed.touch(); ed.render(); U.status('문구 ' + n + '개를 새로 넣었습니다', 'ok'); }, 'mini', '카드·대사·아이템 등 내가 쓴 글'),
        U.btn('엔진 기본 문구', async () => {
          const src = (await PF.runtime()).slice(3).join('\n'), found = new Set();
          (src.match(/'[^'\n]*[가-힣][^'\n]*'/g) || []).forEach(m => { const t = m.slice(1, -1).trim().replace(/^[:·\s(]+|[:·\s(]+$/g, ''); if (t.length >= 2 && t.length <= 40 && !/[{}\\]|^\/\//.test(t)) found.add(t); });
          let n = 0; found.forEach(k => { if (!I.table[k]) { I.table[k] = {}; n++; } }); sync(); ed.touch(); ed.render(); U.status('엔진 문구 ' + n + '개를 넣었습니다 (턴 종료, 메뉴 같은 화면 글자)', 'ok');
        }, 'mini', '턴 종료·메뉴·상점 같은 화면 글자')));
      if (PF.isDesktop && I.langs.length) list.appendChild(h('div', { className: 'bar' }, U.btn('AI로 빈 칸 채우기', async () => {
        const L = I.langs[0], todo = Object.keys(I.table).filter(k => !I.table[k][L.id]).slice(0, 120);
        if (!todo.length) return U.status('빈 칸이 없습니다', 'ok');
        U.status(L.name + ' 번역 ' + todo.length + '개를 AI에게 맡기는 중…');
        try {
          const r = await PF.aiAsk({ system: '너는 게임 번역가다. 한국어 게임 문구를 ' + L.name + '로 옮긴다. {이름} 같은 중괄호 표시와 :이름: 같은 쌍점 표시, 줄바꿈은 그대로 둔다. 짧고 게임답게. JSON 객체 하나만 출력한다: {"원문": "번역", ...}', messages: [{ role: 'user', content: JSON.stringify(todo) }] });
          const a = r.text.indexOf('{'), b = r.text.lastIndexOf('}'), o = JSON.parse(r.text.slice(a, b + 1));
          let n = 0; for (const k in o) if (I.table[k] && typeof o[k] === 'string') { I.table[k][L.id] = o[k]; n++; }
          sync(); ed.touch(); ed.render(); U.status(n + '개를 채웠습니다. 한 번에 120개씩 채웁니다.', 'ok');
        } catch (e) { U.status('AI 번역 실패: ' + e.message, 'bad'); }
      }, 'mini', '첫 번째 언어의 빈 칸을 120개씩 채웁니다')));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:8px' }, '게임이 글자를 찍기 직전에 바꿉니다. 문장이 통째로 표에 있으면 그 번역을 쓰고, 없으면 표에 있는 낱말·구절(이름 등)을 찾아 바꿉니다. 언어가 하나라도 있으면 제목 화면 오른쪽 아래에 언어 버튼이 생깁니다.'));
      main.appendChild(list);

      const f = h('div', { className: 'col form' });
      let keys = Object.keys(I.table).sort();
      if (tv.q) keys = keys.filter(k => k.includes(tv.q) || I.langs.some(l => (I.table[k][l.id] || '').includes(tv.q)));
      if (tv.empty) keys = keys.filter(k => I.langs.some(l => !I.table[k][l.id]));
      const per = 60, pages = Math.max(1, Math.ceil(keys.length / per)); tv.page = Math.min(tv.page, pages - 1);
      f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '번역표'), h('input', { type: 'text', placeholder: '찾기', value: tv.q, onchange: (e) => { tv.q = e.target.value; tv.page = 0; ed.render(); } }),
        U.chk(tv, 'empty', '빈 칸만', { after: () => { tv.page = 0; ed.render(); } }), h('span', { className: 'grow' }), h('span', { className: 'hint' }, keys.length + '개 · ' + (tv.page + 1) + '/' + pages + '쪽'),
        U.btn('◀', () => { tv.page = Math.max(0, tv.page - 1); ed.render(); }, 'mini'), U.btn('▶', () => { tv.page = Math.min(pages - 1, tv.page + 1); ed.render(); }, 'mini')));
      if (!I.langs.length) f.appendChild(h('div', { className: 'empty' }, '왼쪽에서 언어를 추가하세요.'));
      else {
        const t = h('table', { className: 't grid' });
        t.appendChild(h('tr', null, h('th', null, I.base || '원문'), I.langs.map(l => h('th', null, l.name)), h('th')));
        keys.slice(tv.page * per, tv.page * per + per).forEach(k => t.appendChild(h('tr', null, h('td', { style: 'max-width:340px;white-space:pre-wrap;color:var(--dim)' }, k),
          I.langs.map(l => h('td', null, h('input', { type: 'text', value: I.table[k][l.id] || '', style: 'width:300px', oninput: (e) => { I.table[k][l.id] = e.target.value; ed.touch(); }, onchange: sync }))),
          h('td', null, U.btn('✕', () => { delete I.table[k]; sync(); ed.touch(); ed.render(); }, 'mini bad')))));
        f.appendChild(t);
        if (!keys.length) f.appendChild(h('div', { className: 'empty' }, '문구가 없습니다. 왼쪽 "문구 모으기"를 눌러 채우세요.'));
      }
      main.appendChild(f);
    }
  };

  /* ---------- 어디서나 찾기 ---------- */
  // 이름이나 글 내용으로 카드·캐릭터·맵·아이템·기믹·그림·코드 등을 찾아 그 편집 화면으로 간다
  CE.showFind = function () {
    const P = ed.P, box = h('div', { style: 'width:560px' }), out = h('div', { className: 'scroll', style: 'max-height:54vh;margin-top:8px' });
    const inp = h('input', { type: 'text', placeholder: '이름이나 글 내용 (예: 화상, 슬라임, 피해)', style: 'width:100%' });
    let close = null;
    const src = () => {
      const L = [], add = (kind, name, text, go) => L.push({ kind, name: name || '', text: (name || '') + ' ' + (text || ''), go });
      P.cards.forEach(c => add('카드', c.name, c.text + ' ' + c.id + ' ' + (c.script || ''), () => { ed.tab = 'cards'; CE.cardsView.sub = 'card'; ed.sel.card = c.id; }));
      P.enchants.forEach(c => add('인챈트', c.name, c.desc + ' ' + c.id, () => { ed.tab = 'cards'; CE.cardsView.sub = 'ench'; ed.sel.ench = c.id; }));
      P.chars.forEach(c => add('캐릭터', c.name, c.id, () => { ed.tab = 'chars'; ed.sel.char = c.id; }));
      P.maps.forEach(m => { add('맵', m.name, m.id, () => { ed.tab = 'maps'; ed.sel.map = m.id; }); m.objects.forEach(o => { if (o.name || o.text) add('맵 "' + m.name + '"의 ' + (o.type === 'shop' ? '상점' : 'NPC'), o.name, (o.text || '') + ' ' + JSON.stringify(o.pages || ''), () => { ed.tab = 'events'; ed.sel.map = m.id; }); }); });
      P.statuses.forEach(c => add('기믹', c.name, c.desc + ' ' + c.id, () => { ed.tab = 'effects'; ed.sel.fx = 's:' + c.id; }));
      P.traps.forEach(c => add('덫', c.name, c.id, () => { ed.tab = 'effects'; ed.sel.fx = 't:' + c.id; }));
      P.effects.forEach(c => add('이펙트', c.name, c.id, () => { ed.tab = 'effects'; ed.sel.fx = 'e:' + c.id; }));
      P.elements.forEach(c => add('속성', c.name, c.id, () => { ed.tab = 'effects'; ed.sel.fx = 'l:' + c.id; }));
      P.items.forEach(c => add('아이템', c.name, c.desc + ' ' + c.id, () => { ed.tab = 'items'; ed.sel.iq = 'i:' + c.id; }));
      P.quests.forEach(c => add('퀘스트', c.name, c.desc + ' ' + c.id, () => { ed.tab = 'items'; ed.sel.iq = 'q:' + c.id; }));
      P.sprites.forEach(c => add('그림', c.name, c.id, () => { ed.tab = 'art'; ed.sel.sprite = c.id; ed.sel.frame = 0; }));
      P.sounds.forEach(c => add('효과음', c.name, c.id, () => { ed.tab = 'sound'; ed.sel.snd = 's:' + c.id; }));
      P.music.forEach(c => add('배경음', c.name, c.id, () => { ed.tab = 'sound'; ed.sel.snd = 'm:' + c.id; }));
      P.scripts.forEach((c, i) => add('코드', c.name, c.code, () => { ed.tab = 'code'; ed.sel.script = i; }));
      return L;
    };
    const all = src();
    const draw = () => {
      out.textContent = '';
      const q = inp.value.trim().toLowerCase();
      const hits = (q ? all.filter(x => x.text.toLowerCase().includes(q)) : all.slice(0, 0)).sort((a, b) => (b.name.toLowerCase().includes(q) ? 1 : 0) - (a.name.toLowerCase().includes(q) ? 1 : 0)).slice(0, 60);
      hits.forEach(x => out.appendChild(h('div', { className: 'item', onclick: () => { x.go(); close(); ed.render(); } }, h('span', { className: 'hint', style: 'width:110px;flex:none;overflow:hidden;text-overflow:ellipsis' }, x.kind), x.name || '(이름 없음)')));
      if (q && !hits.length) out.appendChild(h('div', { className: 'empty' }, '찾지 못했습니다.'));
      if (!q) out.appendChild(h('div', { className: 'hint' }, '모두 ' + all.length + '개 항목에서 찾습니다. 이름뿐 아니라 능력 문구·대사·코드 내용도 찾습니다.'));
    };
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && out.firstChild && out.firstChild.click) out.firstChild.click(); });
    box.appendChild(inp); box.appendChild(out); draw();
    close = U.modal('찾기', box, [['닫기']]);
    setTimeout(() => inp.focus(), 0);
  };

  /* ---------- 카드 그림 시트 (모든 카드를 한 장의 PNG로) ---------- */
  CE.exportCardSheet = function (P, cards) {
    const CW = CE.VIEW.CW, CH = CE.VIEW.CH, cols = Math.min(8, Math.max(1, cards.length)), rows = Math.ceil(cards.length / cols), k = 3, pad = 6;
    const small = document.createElement('canvas'); small.width = cols * (CW + pad) + pad; small.height = rows * (CH + pad) + pad;
    const x = small.getContext('2d'); x.fillStyle = '#12131c'; x.fillRect(0, 0, small.width, small.height);
    cards.forEach((c, i) => CE.drawCard(x, P, c, pad + (i % cols) * (CW + pad), pad + ((i / cols) | 0) * (CH + pad), {}));
    const big = document.createElement('canvas'); big.width = small.width * k; big.height = small.height * k;
    const bx = big.getContext('2d'); bx.imageSmoothingEnabled = false; bx.drawImage(small, 0, 0, big.width, big.height);
    const a = document.createElement('a'); a.href = big.toDataURL('image/png'); a.download = CE.Store.clean(P.name) + '_카드.png'; a.click();
  };

  /* ---------- 기획 문서 내보내기 (게임 내용을 한눈에 보는 HTML) ---------- */
  CE.designDoc = function (P) {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const nm = (list, id) => (CE.byId(list, id) || {}).name || '';
    const table = (heads, rows) => '<table><tr>' + heads.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr>' + rows.map(r => '<tr>' + r.map(x => '<td>' + x + '</td>').join('') + '</tr>').join('') + '</table>';
    const pic = (sp, k) => { if (!sp) return ''; const c = document.createElement('canvas'); c.width = sp.w * k; c.height = sp.h * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(CE.spriteCanvas(sp), 0, 0, c.width, c.height); return '<img src="' + c.toDataURL() + '">'; };
    const cardPic = (c) => { const s = document.createElement('canvas'); const pad = CE.CARD_PAD || 2; s.width = 84 + pad * 2; s.height = 116 + pad * 2; CE.drawCard(s.getContext('2d'), P, c, pad, pad, {}); const b = document.createElement('canvas'); b.width = s.width * 2; b.height = s.height * 2; const x = b.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, b.width, b.height); return '<img src="' + b.toDataURL() + '">'; };
    const fx = (c) => c.effects.map(e => ({ damage: '피해', block: '방어', heal: '회복', status: '기믹 ' + nm(P.statuses, e.status), move: '이동', push: '밀기', pull: '당기기', draw: '뽑기', energy: '행동력', trap: '덫 ' + nm(P.traps, e.trap), summon: '소환 ' + nm(P.chars, e.char), sacrifice: '희생', cleanse: '정화', mind: '정신력', light: '불빛', charm: '유혹' }[e.type] || e.type) + (e.type === 'move' || e.type === 'sacrifice' || e.type === 'cleanse' ? '' : ' ' + CE.cardValue(c, e.value))).join(', ');
    let html = '<!doctype html><html lang="ko"><meta charset="utf-8"><title>' + esc(P.name) + ' 기획 문서</title><style>body{font:14px/1.6 "Malgun Gothic",sans-serif;background:#1b1d27;color:#dfe2ee;max-width:1100px;margin:24px auto;padding:0 16px}h1{color:#ffd75e}h2{color:#ffd75e;border-bottom:1px solid #3a3f55;margin-top:32px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2c3041;padding:4px 8px;text-align:left;vertical-align:top}th{color:#8e94ab;font-weight:normal}img{image-rendering:pixelated;vertical-align:middle}.cards{display:flex;flex-wrap:wrap;gap:8px}.dim{color:#8e94ab}</style>';
    html += '<h1>' + esc(P.name) + '</h1><p class="dim">카드픽셀 엔진 v' + CE.VERSION + ' 에서 내보낸 문서 · 카드 ' + P.cards.length + '장 · 캐릭터 ' + P.chars.length + ' · 맵 ' + P.maps.length + '</p>';
    P.rarities.forEach(r => { const cs = P.cards.filter(c => c.rarity === r.id); if (!cs.length) return; html += '<h2 style="color:' + r.color + '">카드 — ' + esc(r.name) + ' (' + cs.length + '장, 보상 확률 ' + r.weight + ')</h2><div class="cards">' + cs.map(cardPic).join('') + '</div>' +
      table(['이름', '종류', '코스트', '수치', '효과', '키워드', '문구'], cs.map(c => [esc(c.name), CE.TYPE_NAMES[c.type] || '', c.cost, esc(c.values.map(v => v.k + ' ' + v.v).join(', ')), esc(fx(c)), esc((c.keywords || []).map(k => CE.KEYWORDS[k] ? CE.KEYWORDS[k][0] : k).join(' ') + (c.combo ? ' 연계+' + c.combo : '')), esc(CE.cardText(c).map(s => s.t).join(''))])); });
    html += '<h2>캐릭터</h2>' + table(['', '이름', '진영', '체력', '이동', '행동력', '행동', '카드', '패시브·단계'], P.chars.map(c => [pic(CE.byId(P.sprites, c.sprite), 2), esc(c.name), { player: '주인공', ally: '아군', enemy: '적', summon: '소환수' }[c.side] || '', c.hp, c.move, c.energy, c.side === 'player' ? '' : esc((CE.AI_NAMES[c.ai] || '').split(' (')[0]), esc(c.deck.map(d => nm(P.cards, d.card) + (d.n > 1 ? '×' + d.n : '')).join(', ')), esc((c.passives || []).map(p => nm(P.statuses, p.status) + ' ' + p.n).concat((c.phases || []).map(p => '체력 ' + p.at + '%: ' + (p.text || '단계 변화'))).join(' / '))]));
    html += '<h2>기믹</h2>' + table(['', '이름', '설명'], P.statuses.map(s => [pic(CE.byId(P.sprites, s.icon), 3), esc(s.name), esc(s.desc || '')]));
    if (P.traps.length) html += '<h2>덫</h2>' + table(['', '이름', '횟수', '내구도', '반경', '효과'], P.traps.map(t => [pic(CE.byId(P.sprites, t.sprite), 2), esc(t.name), t.uses || '계속', t.hp || '-', t.radius || 0, esc(t.effects.map(e => (e.type === 'status' ? nm(P.statuses, e.status) : e.type === 'heal' ? '회복' : '피해') + ' ' + e.n).join(', '))]));
    if (P.enchants.length) html += '<h2>인챈트</h2>' + table(['이름', '설명', '수치', '코스트', '겹치기'], P.enchants.map(e => ['<b style="color:' + e.color + '">◆ ' + esc(e.name) + '</b>', esc(e.desc || ''), e.add ? '+' + e.add : '', e.cost || '', e.max || '제한 없음']));
    if (P.recipes.length) html += '<h2>조합법</h2>' + table(['재료', '결과'], P.recipes.map(r => r.rule ? [esc(nm(P.rarities, r.rarity) + ' ' + r.n + '장'), esc(nm(P.rarities, r.resultRarity) + ' 무작위 1장')] : [esc([r.a, r.b, r.c].filter(Boolean).map(id => nm(P.cards, id)).join(' + ')), esc(nm(P.cards, r.result))]));
    if (P.items.length) html += '<h2>아이템</h2>' + table(['', '이름', '가격', '설명'], P.items.map(i => [pic(CE.byId(P.sprites, i.icon), 2), esc(i.name), i.price || 0, esc(i.desc || CE.bonusText(P, i))]));
    if (P.quests.length) html += '<h2>퀘스트</h2>' + table(['이름', '설명', '보상'], P.quests.map(qq => [esc(qq.name), esc(qq.desc || ''), esc([(qq.reward || {}).gold ? '금 ' + qq.reward.gold : '', nm(P.items, (qq.reward || {}).item), nm(P.cards, (qq.reward || {}).card)].filter(Boolean).join(', '))]));
    html += '<h2>맵</h2>' + table(['이름', '크기', '놓인 것'], P.maps.map(m => [esc(m.name), m.w + '×' + m.h + (m.gen && m.gen.live ? ' (무작위)' : ''), esc(Object.entries(m.objects.reduce((a, o) => { const k = o.type === 'unit' ? nm(P.chars, o.char) : o.type === 'npc' ? 'NPC ' + (o.name || '') : o.type === 'shop' ? '상점 ' + (o.name || '') : o.type === 'portal' ? '문 → ' + nm(P.maps, o.toMap) : o.type === 'trap' ? '덫 ' + nm(P.traps, o.trap) : ''; if (k) a[k] = (a[k] || 0) + 1; return a; }, {})).map(([k, n]) => k + (n > 1 ? ' ×' + n : '')).join(', '))]));
    return html + '</html>';
  };

  /* ---------- 도움말 ---------- */
  const HELP = [
    ['개발 모드 · 카드 대전 (0.7.0)', [
      '위쪽 막대의 "모드"로 만들 게임의 종류를 고릅니다. 전체 = 맵을 돌아다니는 게임(지금까지의 모습). 카드 게임만 = 맵 탭을 숨기고, 시작 단추가 맵 대신 "진행"으로 들어갑니다. 언제든 바꿀 수 있고 숨겨진 탭의 내용은 지워지지 않습니다.',
      '"대전·진행" 탭: 대전 = 맵·이동 없이 마주 서서 카드만 내는 전투 한 판(상대·배경·보상). 진행 = 대전·상점·휴식·이야기 칸을 이은 길. 다음 칸을 둘 이상 고르면 갈림길, "상대 고르기" 칸은 목록에서 골라 한 판.',
      '전체 모드에서도 쓸 수 있습니다: 진행의 "제목 화면에 단추로 내놓기"를 켜면 제목에서 바로 카드 게임만 할 수 있고, 이벤트 명령 "카드 대전"으로 게임 도중에 한 판을 끼워 넣습니다 (끝나면 제자리로).',
      '카드 탭 "카드 크기·화면": 카드 한 장의 가로×세로와, 손패·보상·덱·도감·카드 팩 화면마다의 배율을 정합니다. 오른쪽의 진짜 게임 화면에서 원하는 화면을 곧바로 띄워 확인합니다. ▶ 플레이 화면 위쪽의 "화면 바로 열기"로도 됩니다.',
      '카드 탭 "카드 디자인"의 "등급별 틀": 등급 줄을 누르면 그 등급의 틀을 바로 고칩니다. 부품마다 글자 크기도 정할 수 있습니다.',
      '주인공 진영 캐릭터가 둘 이상이면 시작할 때 캐릭터 선택 화면이 나옵니다 (5명부터는 쪽을 넘김). 캐릭터의 "선택 화면에 내놓지 않는다"로 아직 열리지 않은 캐릭터를 숨깁니다.']],
    ['처음 시작', ['켜면 샘플 게임이 열려 있습니다. 오른쪽 위 ▶ 플레이(F5)로 해 보고, 왼쪽 탭에서 고친 뒤 다시 ▶ 를 누르면 바로 반영됩니다.', '"저장"을 누르면 폴더를 고릅니다. 그 뒤로는 자동 저장됩니다. ↶ ↷ 는 어느 탭에서 고친 것이든 되돌립니다.', '"검사"는 끊어진 연결·안 쓰는 것·얻을 수 없는 카드를 찾아 줍니다.']],
    ['카드 만들기', ['① 카드 탭 → + 카드 ② 수치에 이름을 붙입니다(피해 5) ③ 능력 문구에 {피해} 를 쓰면 숫자가 들어갑니다 ④ 효과에서 그 수치를 고릅니다 ⑤ 범위 격자를 칠합니다: 파랑 = 쓸 수 있는 칸, 빨강 = 맞는 범위.', '첫 번째 수치가 "주 수치"입니다. 강화·합성 실패·인챈트가 기본으로 올리는 값입니다.', '효과의 "×" 칸으로 "내 소환수 수마다", "손패 장수마다" 같은 배수를 걸 수 있습니다.']],
    ['기믹 (특수 효과)', ['이펙트·기믹 탭 → 기믹 +. "언제 → 무엇"을 고릅니다. 예: 한 칸 움직일 때마다 → 자신이 피해.', '카드의 효과 "기믹·상태 부여"로 적·자신·아군·내 소환수에게 겁니다.', '조건(체력 절반 이하일 때만 등)과 연쇄(사라질 때 폭발, 옆으로 번짐, 다른 기믹 걸기)를 붙일 수 있습니다.', '캐릭터의 "패시브 기믹"에 넣으면 전투 시작부터 걸려 있습니다 (보스, 소환수).']],
    ['덫', ['이펙트·기믹 탭 → 덫 +. 사용 횟수, 내구도, 지속 턴, 숨김, 폭발 반경을 정합니다.', '카드의 효과 "덫 설치"로 놓습니다. 카드 수치가 덫의 위력이 됩니다. 밀쳐내기·갈고리로 적을 덫 위로 옮기세요.', '맵 탭 → 오브젝트 → 바닥 덫으로 미리 깔아 둘 수 있습니다. 숨겨진 덫은 옆 칸에 가면 보이고, "덫 해제" 버튼으로 없앱니다.']],
    ['인챈트와 합성', ['카드 탭 → 인챈트: 수치 올리기, 코스트 변화, 추가 효과, 키워드. "주문서 아이템 만들기"를 눌러야 게임에서 얻을 수 있습니다.', '카드 탭 → 조합법: 카드 2~3장 조합, 또는 "같은 등급 N장 → 윗등급" 규칙. 조합이 틀리면 바탕 카드의 주 수치만 오릅니다.', '게임에서는 메뉴 → 덱 편집, 또는 "대장간 열기" 명령을 넣은 NPC에서 합니다.']],
    ['소환수', ['캐릭터 탭 → 소환수 +. 체력·카드·머무는 턴·패시브를 정합니다.', '카드의 효과 "소환"으로 부릅니다. "내 소환수 모두"를 대상으로 하는 강화, "내 소환수 바치기", "× 내 소환수 수" 로 소환 덱을 짭니다.', '전투에서 적을 누르면 "집중 공격" 대상이 되어 아군·소환수가 그 적부터 노립니다.']],
    ['맵과 이벤트', ['타일 칠하기(바닥·장식·지붕 3겹), 층 올리기로 높낮이를 만듭니다. 높은 곳에서 때리면 피해가 늘고, 절벽 아래로 밀면 추락 피해를 줍니다(설정에서 조절).', '오브젝트: 시작 지점, 적·아군, NPC·이벤트, 상점, 문, 바닥 덫, 자동 이벤트, 적 스포너, 통로.', 'NPC의 "이벤트 편집": 쪽마다 조건·대사·선택지·명령. 스위치와 퀘스트로 이야기를 진행시킵니다. 연출 명령(어둡게, 카메라, 걷기)으로 컷신을 만듭니다.', '"무작위 던전 설정"으로 들어올 때마다 달라지는 맵을 만듭니다.']],
    ['16×16 타일과 색으로 맵 만들기', ['맵의 한 칸은 16×16 픽셀 그림 한 장입니다. 맵 탭 → 타일 종류 관리에서 타일마다 그림과 "색"을 정합니다. "타일 시트 가져오기"는 PNG 한 장을 16×16씩 잘라 타일을 한꺼번에 만듭니다.', '맵 탭 → "색으로 맵 만들기": 점 하나가 한 칸인 작은 그림(PNG·픽셀아트 탭의 그림)이나 색 코드 글을 넣으면, 그 색을 가진 타일의 그림이 자동으로 깔립니다. 바닥·장식·지붕 겹마다 따로 넣을 수 있습니다.', '타일의 "이음"을 켜고 "16장면 만들기"를 누르면 이웃 모양에 맞는 장면이 자동으로 골라져 벽·길·물이 이어져 보입니다. 장면은 픽셀아트 탭에서 고쳐 그립니다.', '"색 ↔ 놓을 것"에 색을 등록하면 그 색의 점에는 타일 대신 시작 지점·적·덫·스포너·상자가 놓입니다.', '타일 칠하기 도구의 "색으로 고르기"에 색을 넣으면 그 색의 타일이 골라집니다. "색 그림으로 저장"은 지금 맵을 색 그림으로 꺼냅니다.']],
    ['적 행동·스탯·스포너·통로', ['캐릭터 탭 → 적: "~" 뒤 칸으로 체력·금·경험치·추가 피해·방어를 범위로 정하면 마리마다 달라집니다.', '"행동 규칙"에 이럴 때 → 이렇게 를 차례로 넣습니다 (체력 30% 이하 → 달아난다, 3턴마다 → 이 카드, 상대가 1칸 이내 → 이 카드). 맞는 규칙이 없으면 "행동 방식"대로 움직입니다. "탐험 중"으로 맵에서 어슬렁거리거나 쫓아오게 합니다.', '맵 탭 → 오브젝트 → 적 스포너: 나오는 적, 간격(전투 N턴·탐험 N걸음), 동시에·모두 몇 마리, 부술 수 있는지(내구도), 모양(그림 또는 기본 모양 5가지)을 정합니다.', '맵 탭 → 오브젝트 → 통로: 조건(적 전멸, 스포너 파괴, 스위치, 퀘스트, 아이템 등)이 되면 점선 칸들이 고른 타일로 바뀌어 새 길이 열립니다. 이펙트·효과음을 고를 수 있고, "조건이 풀리면 다시 닫힌다"도 됩니다. 문에는 "숨은 문" 옵션이 있습니다.', '맵 정보의 "적 체력 %·적 피해 %"로 그 맵의 적 전체를 강하게·약하게 합니다. 규칙 "체력이 가장 적은 상대를 노린다"로 약한 쪽부터 무는 적을 만듭니다. 돌아다니는 적은 맵을 나갔다 와도 그 자리에 있습니다.', '스포너의 "갈수록 강하게"는 나올 때마다 다음 적의 체력·피해를 올립니다. 퀘스트 목표 "스포너 부수기"도 있습니다.']],
    ['방(룸) 방식: 스테이지와 다음 방', ['맵을 폴더에 모읍니다 (맵 목록의 "+ 폴더", 끌어다 놓기, 또는 맵 정보의 "폴더" 칸. 예: 1스테이지/전투방).', '맵 디자인·맵 이벤트 탭의 "스테이지…"에서 스테이지를 만들고 방 폴더·시작 방·보스 방·길이·끝난 뒤 갈 곳을 정합니다.', '방마다 맵 이벤트 탭에서 "다른 맵으로 가는 문"을 놓고 도착 맵을 "★ 다음 방"으로 둡니다. 문을 2~3개 놓으면 갈림길이 되고, 게임에서는 문 위에 다음 방의 종류(전투·기믹·휴식·보스)가 보입니다. 문의 조건 "이 방을 해결했으면"은 적을 다 잡거나 방의 기믹 스위치가 켜지면 열립니다.', '맵 이벤트 탭 → 방 설정: 방 종류, 해결 방법(적 전멸 / 기믹 / 둘 다), 기믹 스위치, 탐험 모드로 시작, 몇 번째 방부터 나올지, 비중.']],
    ['탐험 모드와 전투 모드', ['적이 없을 때는 카드 없이 걷는 탐험입니다. 적과 마주치면 전투 모드(카드)가 됩니다.', '전투 중 F(또는 오른쪽 "탐험 모드" 버튼)를 누르면 탐험 모드: 손패를 내려놓고 카드를 못 쓰는 대신 더 멀리 걷고, 옆 칸의 레버·상자·사람을 누르고, 열린 문 위에 서서 방을 빠져나갈 수 있습니다. 적은 계속 공격합니다.', '한번 탐험 모드로 바꾸면 정해 둔 턴(기본 10턴) 동안 전투 모드로 못 돌아옵니다 — 적을 다 잡을지, 위험을 안고 기믹을 풀지 고르게 됩니다. 턴 수와 탐험 모드 추가 이동은 화면·설정 탭의 "탐험 모드 · 전투 모드"에서 바꿉니다.', '동료: 캐릭터 탭 → 아군 → "동료 연계". 평소에는 일반 공격만 하고, 주인공이 카드를 쓰는 순간 연계 스킬로 거듭니다.']],
    ['보상 규칙 (깬 방식에 맞는 카드)', ['카드 편집의 "폴더" 칸에 흡혈, 방어, 깡딜처럼 적어 카드를 묶습니다.', '카드 탭 → "보상 규칙": 이럴 때(체력 20% 이하로 적 5마리 처치, 방어 카드 비율, 공격 카드 비율, 무피해, 빠른 클리어 …) → 고른 폴더의 확률 × 배수. "이번 방"만 셀지 여러 방에 걸쳐 누적할지 고릅니다.', '보상 화면에 발동한 규칙의 이름과 "▲ 확률 증가" 표시가 나옵니다.']],
    ['카드 디자인 새로 짜기', ['카드 탭 → "카드 디자인" → + 디자인. 바탕색·테두리·머리띠, 그리고 코스트·이름·그림·문구·종류·등급 이름의 자리와 크기·색을 정합니다. 오른쪽 미리보기에서 부품을 끌어 옮길 수 있습니다.', '"틀 그림"에 84×116 픽셀 그림을 넣으면 카드 전체를 직접 그린 틀로 덮습니다.', '쓰이는 순서: 카드 편집의 "디자인" → 등급 관리의 디자인 → "게임 기본으로 쓰기". 폴더째 한꺼번에 입힐 수도 있습니다.']],
    ['맵 디자인과 맵 이벤트', ['맵 디자인 탭: 타일(오른쪽 격자, 폴더별)·겹·높이·이동만 다룹니다. 겹은 바닥 → 장식(발밑) → 캐릭터 → 앞 장식(같은 칸의 캐릭터를 가림) → 지붕 순서이고, 세로로 긴 그림(16×32)은 뒤에 선 캐릭터를 가립니다.', '"이동 (통행)" 도구: 칸의 가장자리를 눌러 그 방향을 막거나(계단 난간·울타리), 못 가는 칸 / 벽이어도 갈 수 있는 칸을 칠합니다. 타일 종류 관리의 "막힌 방향"은 그 타일이 놓인 모든 칸에 적용됩니다.', '맵 이벤트 탭: 같은 맵에 대화·NPC·적·스포너·문·덫·자동 이벤트·통로를 놓고 고칩니다. 배경음·입장대화·방 설정도 여기 있습니다.', '캐릭터 크기: 캐릭터 탭 → 그림 → 크기. "한 칸 = 몇 픽셀"이 같으면 그림을 늘려도 작아지지 않고 키만 커집니다.']],
    ['에셋 가져오기 (받아 둔 타일셋·캐릭터 시트 쓰기)', ['에셋 탭 → "+ 그림 파일" / "폴더" / "ZIP". ZIP 은 풀지 않고 그대로 고르면 안의 그림이 폴더 구조대로 들어옵니다.', '그림을 고르고 쓰임새를 정합니다. ① 타일셋: 한 칸 크기(16·32…)를 정하면 칸마다 타일이 됩니다. RPG Maker 의 A2 식 이음 타일(2×3칸 묶음)도 고를 수 있습니다. ② 장면 시트: 한 장면 크기를 정하면 걷기·공격 같은 애니메이션 그림이 됩니다(캐릭터는 여백을 재서 발과 키를 자동으로 맞춤). ③ 한 장 그대로: 아이콘·배경·큰 장식(나무·집).', '만든 타일은 맵 디자인 탭의 타일 폴더에, 캐릭터 그림은 캐릭터 탭과 이벤트의 "그림"에, 배경은 맵 디자인 탭의 "배경 그림"에서 고릅니다. 그림 파일은 프로젝트 폴더의 이미지/ 에 PNG 로 저장됩니다.']],
    ['맵 그리기 (RPG 만들기 방식)', ['맵 디자인 탭 → 오른쪽에서 타일 폴더를 고릅니다. 타일셋 폴더는 원래 그림 배치 그대로 보이고, 끌어서 여러 칸을 한꺼번에 고르면 그 모양대로 찍힙니다(집·나무).', '도구: ✏ 연필 · ▭ 사각형 · ◯ 원 · 🪣 채우기 · 💧 스포이드(Alt+클릭). 우클릭은 지우기입니다. "겹 자동"을 켜 두면 타일에 정해 둔 겹(바닥/장식/앞 장식)에 알아서 칠해집니다.', '타일셋 위의 "통행 ○ ✕"로 칸을 눌러 걸을 수 있는지를, "☆ 캐릭터 위"로 캐릭터를 가리는 타일을 정합니다. 방향별 통행은 "이동 (통행)" 도구로 맵에 직접 칠합니다.', '"영역" 도구로 칸에 번호를 칠해 두면 조건 "주인공이 이 번호의 영역에 있으면"과 코드 api.region() 으로 씁니다. 맵 정보의 "배경 그림"은 바닥을 지운 칸으로 비쳐 보입니다.']],
    ['이벤트 만들기 (쪽 · 조건 · 명령 목록)', ['맵 이벤트 탭에서 빈 칸을 누르면 이벤트가 놓이고 편집 창이 열립니다. 놓인 이벤트는 잇달아 두 번 누르면 열립니다. "빠른 이벤트"(말하는 사람·장소 이동·보물상자·쉼터·표지판·싸움)로 틀을 바로 만들 수 있습니다.', '이벤트는 여러 쪽을 가집니다. 쪽마다 조건(스위치 2개·변수·셀프 스위치·아이템·그 밖의 조건)이 있고, 조건이 맞는 가장 뒤쪽이 쓰입니다. 쪽마다 그림·움직임·높이(같은 높이/아래/위)·시작 조건(결정 키/닿으면/이벤트가 닿으면/자동 실행/병렬 처리)이 다를 수 있습니다.', '실행 내용: "+ 명령 추가"로 문장·선택지·조건 분기·되풀이·스위치·변수·셀프 스위치·장소 이동·이동 경로·말풍선·전투 시작·상점·아이템·연출을 차례로 넣습니다. 조건 분기와 선택지는 갈래마다 따로 명령을 넣습니다.', '셀프 스위치는 그 이벤트만의 스위치입니다(한 번 연 상자). 변수는 숫자를 담습니다(말 건 횟수, 점수). 여러 이벤트가 같이 쓰는 명령 묶음은 "공통…"에서 공통 이벤트로 만듭니다.', '예전 방식의 NPC·자동 이벤트는 고른 뒤 "새 방식 이벤트로 바꾸기"로 옮길 수 있습니다.']],
    ['상점과 아티팩트', ['상점(맵 오브젝트): 물건마다 살 수 있는 개수, 무작위 진열, 팔기 탭(아이템과 보관함의 카드를 사 줌), 체력 회복·카드 없애기 서비스를 정합니다. 아티팩트·장비의 보너스 "상점 할인 %"로 값을 깎을 수 있습니다.', '아티팩트 = 아이템 종류 "아티팩트·유물". 보너스 수치와 "발동 효과(언제 → 무엇)"를 붙입니다. 장비에도 같은 효과를 붙일 수 있습니다.', '이벤트 명령 "아티팩트 고르기"나 캐릭터의 "쓰러뜨리면 아티팩트 셋 중 하나"로 셋 중 하나를 고르게 합니다.']],
    ['성장', ['화면·설정 탭: 레벨(필요 경험치), 덱 장수, 강화 비용, 인챈트 칸, 소환수 한도.', '아이템·퀘스트 탭: 회복약, 주문서, 아티팩트·유물(얻으면 계속 효과, 발동 효과), 장비(무기·방어구·장신구).', '캐릭터의 "단계"로 체력이 줄면 패턴이 바뀌는 보스를 만듭니다.']],
    ['카드 게임 살림', ['아이템 종류 "카드 팩": 가방에서 열면 등급 확률대로 카드 여러 장이 나옵니다. 상점에 넣어 파세요.', '게임 메뉴의 "도감"은 지금까지 얻어 본 카드와 알아낸 조합을 보여 줍니다.', '화면·설정 탭의 "난이도"를 둘 이상 만들면 제목 화면에서 고릅니다 (적 체력·피해 배율).', '전투에서 지면 "이 전투 다시"로 전투 직전으로 돌아갑니다. 전투 중 "기록" 버튼으로 무슨 일이 있었는지 봅니다.']],
    ['한꺼번에 고치기', ['밸런스 탭 → CSV 내보내기: 카드 표를 엑셀·구글 시트에서 고친 뒤 CSV 가져오기로 다시 넣습니다. id 가 같으면 고치고, 비어 있으면 새 카드가 됩니다.', '픽셀아트 탭 → 시트 가져오기: 여러 장면이 그려진 PNG 한 장을 잘라 애니메이션 그림으로 만듭니다. "PNG로 저장"은 그 반대입니다.']],
    ['밸런스 보기', ['밸런스 탭: 카드 전체를 표로 보고 고칩니다. 아래 "모의전"은 자동 전투를 여러 번 돌려 승률과 카드 사용 횟수를 보여 줍니다.']],
    ['코드와 AI', ['코드 탭: on(이벤트, 함수) 로 규칙을 덧붙입니다. api. 을 치면 쓸 수 있는 기능이 뜹니다.', 'AI 탭: 말로 요청하면 카드·기믹·덫·그림·맵·코드를 만들어 줍니다. "적용"을 눌러야 들어가고 되돌릴 수 있습니다.']],
    ['게임 내보내기', ['HTML 한 파일(브라우저에서 실행) 또는 exe 폴더(엔진 없이 실행). 화면·설정 탭에서 창 크기와 전체 화면을 정합니다.', '게임 조작: 방향키·클릭 이동, Esc 메뉴, 전투는 카드 → 파란 칸, E 턴 종료, Q 위험 칸, R 다시 뽑기. 터치와 게임패드도 됩니다.']]
  ];
  CE.showHelp = function () {
    const box = h('div', { style: 'width:720px;max-height:70vh;overflow:auto' });
    HELP.forEach(sec => { box.appendChild(h('h3', null, sec[0])); sec[1].forEach(t => box.appendChild(h('p', { style: 'margin:4px 0;line-height:1.6' }, t))); });
    box.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '카드픽셀 엔진 v' + CE.VERSION));
    U.modal('도움말', box, [['닫기', null, 'pri']]);
  };
})();
