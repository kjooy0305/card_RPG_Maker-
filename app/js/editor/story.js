/* 에디터 — 스토리 흐름: 게임 전체(맵 이벤트·NPC·문·통로·퀘스트·대화·진행)를 읽어 "무엇이 무엇을 열어 주는가"를 따라가 이야기의 순서를 뽑아 보여 준다.
   · 진행 순서: 처음부터 할 수 있는 것 → 그것이 열어 주는 것 → … 단계별로. 끝까지 닿을 수 없는 것과 그 까닭.
   · 맵 지도: 맵들이 문·장소 이동으로 어떻게 이어지는지, 어느 길이 무엇으로 잠겨 있는지.
   · 스위치·퀘스트: 이름마다 켜는 곳과 필요한 곳 (켜는 곳이 없는 스위치, 아무도 안 쓰는 스위치).
   · 줄거리: 장과 장면을 직접 적어 두는 메모 (P.story). 장면에 스위치·퀘스트·맵·대화를 이어 두면 게임에 이미 들어갔는지 표시된다.
   읽기만 하는 분석은 CE.storyScan(P) 하나에 모여 있다 (화면 없이도 돈다). */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const view = { sub: 'flow', all: false, ch: null, q: '' };
  const nm = (l, id) => (CE.byId(l, id) || {}).name || (id ? '?(' + id + ')' : '?');
  const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

  /* ---------- 분석 ---------- */
  // 사실(fact): 'sw:이름' 스위치 켜짐 · 'q:id' 퀘스트 받음 · 'qr:id' 목표 달성 · 'qd:id' 완료 · 'seen:id' 대화 장면 봄 · 'map:id' 그 맵에 갈 수 있음 · 'var:이름' 변수가 바뀜 · 'self:열쇠' 셀프 스위치
  CE.storyScan = function (P) {
    const nodes = [], keys = {}, S = P.settings || {};
    const keyOf = (f, label) => (keys[f] = keys[f] || { f, label, set: [], use: [] });
    const need = (f, label, o) => Object.assign({ f, label }, o || {});
    const give = (f, label, kind, o) => Object.assign({ f, label, kind: kind || '', needs: [] }, o || {});
    const swName = (k) => '스위치 [' + k + ']';
    // 예전 방식 조건 { t, k, n }
    const legacyCond = (c) => {
      if (!c || !c.t || c.t === 'none') return [];
      const q = () => '퀘스트 "' + nm(P.quests, c.k) + '"';
      switch (c.t) {
        case 'sw': return [need('sw:' + c.k, swName(c.k) + ' 켜짐')];
        case 'nosw': return [need('sw:' + c.k, swName(c.k) + ' 꺼짐', { neg: true })];
        case 'quest': return [need('q:' + c.k, q() + ' 진행 중')];
        case 'questReady': return [need('qr:' + c.k, q() + ' 목표 달성')];
        case 'questDone': return [need('qd:' + c.k, q() + ' 완료')];
        case 'noquest': return [need('q:' + c.k, q() + ' 받기 전', { neg: true })];
        case 'seen': return [need('seen:' + c.k, '대화 "' + nm(P.dialogs, c.k) + '" 을 봄')];
        case 'noseen': return [need('seen:' + c.k, '대화 "' + nm(P.dialogs, c.k) + '" 을 보기 전', { neg: true })];
        case 'item': return [need('it:' + c.k, '아이템 "' + nm(P.items, c.k) + '" 가짐', { soft: true })];
        case 'level': return [need(null, '레벨 ' + (Number(c.n) || 1) + ' 이상', { soft: true })];
        case 'gold': return [need(null, '금 ' + (Number(c.n) || 0) + ' 이상', { soft: true })];
        case 'clear': return [need(null, '이 맵의 적을 모두 쓰러뜨림', { soft: true })];
        case 'spawners': return [need(null, '스포너를 모두 부숨', { soft: true })];
        case 'room': return [need(null, '이 방을 해결함', { soft: true })];
        case 'region': return [need(null, '영역 ' + (Number(c.n) || 0) + ' 안에 있음', { soft: true })];
      }
      return [need(null, '그 밖의 조건', { soft: true })];
    };
    // 이벤트 명령 "조건 분기"의 조건 { k, id, on, op, n, more }
    const evCond = (k, selfKey) => {
      k = k || {};
      const on = k.on !== false;
      switch (k.k) {
        case 'sw': return [need('sw:' + k.id, swName(k.id) + (on ? ' 켜짐' : ' 꺼짐'), { neg: !on })];
        case 'self': return [need('self:' + selfKey + ':' + (k.id || 'A'), '셀프 스위치 ' + (k.id || 'A') + (on ? ' 켜짐' : ' 꺼짐'), { neg: !on })];
        case 'var': return [need('var:' + k.id, '변수 [' + k.id + '] ' + (k.op || '>=') + ' ' + (Number(k.n) || 0), { soft: !(Number(k.n) > 0) || /[<!]/.test(k.op || '') })];
        case 'item': return [need('it:' + k.id, '아이템 "' + nm(P.items, k.id) + '" 가짐', { soft: true })];
        case 'gold': return [need(null, '금 ' + (Number(k.n) || 0) + ' 이상', { soft: true })];
        case 'chance': return [need(null, (Number(k.n) || 50) + '% 확률', { soft: true })];
        case 'code': return [need(null, '코드 조건', { soft: true })];
        default: return legacyCond(k.more);
      }
    };
    const negate = (ns) => ns.map(n => Object.assign({}, n, { neg: !n.neg, label: '아님: ' + n.label }));
    const codeGives = (code) => { const out = []; String(code || '').replace(/setSwitch\(\s*['"]([^'"]+)['"]\s*(?:,\s*(false))?/g, (m, k, off) => { if (!off) out.push(give('sw:' + k, swName(k) + ' 켬 (코드)', 'sw')); return m; }); return out; };

    function mkNode(o) { const n = Object.assign({ needs: [], gives: [], sum: '', auto: false }, o); n.id = nodes.length; nodes.push(n); return n; }
    // 예전 방식 행동 목록 (NPC·트리거의 acts)
    function legacyActs(n, acts, extra, tag) {
      (acts || []).forEach(a => {
        const g = (x) => { x.needs = extra.slice(); if (tag) x.label = tag + ' → ' + x.label; n.gives.push(x); };
        if (a.a === 'say' && !n.sum) n.sum = a.text;
        else if (a.a === 'sw') { if (a.on !== false) g(give('sw:' + a.k, swName(a.k) + ' 켬', 'sw')); else g(give(null, swName(a.k) + ' 끔', 'swoff', { off: 'sw:' + a.k })); }
        else if (a.a === 'quest') g(give('q:' + a.k, '퀘스트 시작: ' + nm(P.quests, a.k), 'quest'));
        else if (a.a === 'questDone') g(give('qd:' + a.k, '퀘스트 완료: ' + nm(P.quests, a.k), 'quest'));
        else if (a.a === 'dialog') g(give('seen:' + a.k, '대화 장면: ' + nm(P.dialogs, a.k), 'dialog', { ref: { t: 'dialog', id: a.k } }));
        else if (a.a === 'item') g(give('it:' + a.k, '아이템: ' + nm(P.items, a.k), 'item'));
        else if (a.a === 'card') g(give(null, '카드: ' + nm(P.cards, a.k), 'item'));
        else if (a.a === 'join') g(give(null, '동료 합류: ' + nm(P.chars, a.k), 'join'));
        else if (a.a === 'goto') g(give('map:' + a.k, '장소 이동: ' + nm(P.maps, a.k), 'map', { ref: { t: 'map', id: a.k } }));
        else if (a.a === 'win') g(give('win', '게임 승리', 'win'));
        else if (a.a === 'intrude') g(give(null, '등장 → 전투: ' + nm(P.chars, a.k), 'battle'));
        else if (a.a === 'title' && !n.sum) n.sum = a.text;
        else if (a.a === 'code') codeGives(a.code).forEach(g);
      });
    }
    // 이벤트 명령 목록 (갈래를 따라 들어간다)
    function evList(n, list, extra, tag, depth) {
      (list || []).forEach(c => {
        const g = (x) => { x.needs = extra.slice(); if (tag) x.label = tag + ' → ' + x.label; n.gives.push(x); };
        switch (c.c) {
          case 'text': if (!n.sum) n.sum = c.text; break;
          case 'if': { const cs = evCond(c.cond, n.selfKey); evList(n, c.then, extra.concat(cs), tag, depth); evList(n, c.else, extra.concat(negate(cs)), tag, depth); break; }
          case 'choice': if (!n.sum) n.sum = c.text; (c.options || []).forEach(op => evList(n, op.list, extra, (tag ? tag + ' · ' : '') + '선택 "' + short(op.label, 14) + '"', depth)); break;
          case 'loop': evList(n, c.list, extra, tag, depth); break;
          case 'common': { const ce = CE.byId(P.commonEvents, c.k); if (ce && depth < 4) evList(n, ce.list, extra, tag, depth + 1); break; }
          case 'sw': if (c.on !== false) g(give('sw:' + c.k, swName(c.k) + ' 켬', 'sw')); else g(give(null, swName(c.k) + ' 끔', 'swoff', { off: 'sw:' + c.k })); break;
          case 'var': g(give('var:' + c.k, '변수 [' + c.k + '] 바꿈', 'var')); break;
          case 'self': if (c.on !== false) g(give('self:' + n.selfKey + ':' + (c.k || 'A'), '셀프 스위치 ' + (c.k || 'A') + ' 켬', 'self')); break;
          case 'transfer': if (c.map === '@next') g(give('next:' + n.map, '다음 방으로', 'map')); else g(give('map:' + c.map, '장소 이동: ' + nm(P.maps, c.map), 'map', { ref: { t: 'map', id: c.map } })); break;
          case 'battle': g(give(null, '전투: ' + ((c.chars || []).map(id => nm(P.chars, id)).join(', ') || '맵의 적'), 'battle')); break;
          case 'duel': g(give(null, '카드 대전: ' + ((c.pool || []).map(id => nm(P.duels, id)).join(', ') || '?'), 'battle')); break;
          case 'shop': g(give(null, '상점', 'shop')); break;
          default: legacyActs(n, [Object.assign({}, c, { a: c.c })], extra, tag);
        }
      });
    }

    (P.maps || []).forEach(map => {
      const inMap = need('map:' + map.id, '맵 "' + map.name + '" 에 갈 수 있음', { hidden: true });
      (map.objects || []).forEach((o, oi) => {
        const base = { map: map.id, oi, o, name: o.name || '' };
        if (o.type === 'event') {
          const selfKey = map.id + ':' + oi;
          (o.pages || []).forEach((pg, pi) => {
            const c = pg.cond || {}, n = mkNode(Object.assign({ kind: 'event', pi, selfKey, auto: pg.trigger === 'auto' || pg.trigger === 'parallel', touch: pg.trigger === 'touch' || pg.trigger === 'etouch' }, base));
            n.needs.push(inMap);
            if (c.sw1) n.needs.push(need('sw:' + c.sw1, swName(c.sw1) + ' 켜짐'));
            if (c.sw2) n.needs.push(need('sw:' + c.sw2, swName(c.sw2) + ' 켜짐'));
            if (c.v) n.needs.push(need('var:' + c.v, '변수 [' + c.v + '] ' + (Number(c.vn) || 0) + ' 이상', { soft: !(Number(c.vn) > 0) }));
            if (c.self) n.needs.push(need('self:' + selfKey + ':' + c.self, '셀프 스위치 ' + c.self + ' 켜짐'));
            if (c.item) n.needs.push(need('it:' + c.item, '아이템 "' + nm(P.items, c.item) + '" 가짐', { soft: true }));
            if (c.more && c.more.t) legacyCond(c.more).forEach(x => n.needs.push(x));
            evList(n, pg.list, [], '', 0);
          });
        } else if (o.type === 'npc' || o.type === 'trigger' || o.type === 'shop' || o.type === 'chest') {
          const pages = o.pages && o.pages.length ? o.pages : [{ cond: { t: 'none' }, text: o.text, acts: o.acts }];
          pages.forEach((pg, pi) => {
            const n = mkNode(Object.assign({ kind: o.type, pi, auto: o.type === 'trigger', sum: pg.text || o.text || '' }, base));
            n.needs.push(inMap);
            legacyCond(pg.cond).forEach(x => n.needs.push(x));
            if (pg.choices && pg.choices.length) pg.choices.forEach(ch => legacyActs(n, ch.acts, [], '선택 "' + short(ch.label, 14) + '"'));
            else legacyActs(n, pg.acts, [], '');
            if (o.type === 'shop' && pi === 0) (o.goods || []).forEach(gd => { if (gd.kind === 'item') n.gives.push(give('it:' + gd.id, '판다: ' + nm(P.items, gd.id), 'item', { quiet: true })); });
          });
        } else if (o.type === 'portal') {
          const n = mkNode(Object.assign({ kind: 'portal', sum: o.lockText || '' }, base));
          n.needs.push(inMap); legacyCond(o.cond).forEach(x => n.needs.push(x));
          if (o.toMap === '@next') n.gives.push(give('next:' + map.id, '다음 방으로 (스테이지)', 'map'));
          else if (o.toMap) n.gives.push(give('map:' + o.toMap, '갈 수 있는 곳: ' + nm(P.maps, o.toMap), 'map', { ref: { t: 'map', id: o.toMap } }));
          n.name = n.name || '문';
        } else if (o.type === 'gate') {
          const n = mkNode(Object.assign({ kind: 'gate', sum: o.text || '' }, base));
          n.needs.push(inMap); legacyCond(o.cond).forEach(x => n.needs.push(x));
          n.gives.push(give(null, '통로가 열림', 'gate')); n.name = n.name || '통로';
        }
      });
      if (map.room && map.room.sw) { const n = mkNode({ kind: 'room', map: map.id, name: '방의 기믹을 풂', sum: '' }); n.needs.push(inMap); n.needs.push(need('sw:' + map.room.sw, swName(map.room.sw) + ' 켜짐')); n.gives.push(give(null, '방이 해결됨', 'gate')); }
      if (map.clearGoal) { const n = mkNode({ kind: 'goal', map: map.id, name: '이 맵의 적을 모두 쓰러뜨림', sum: '' }); n.needs.push(inMap); n.gives.push(give('win', '게임 승리', 'win')); }
    });
    // 퀘스트: 받으면 목표를 이룰 수 있다고 본다. 저절로 완료되는 퀘스트는 완료까지 간다
    (P.quests || []).forEach(q => {
      const n = mkNode({ kind: 'quest', quest: q.id, name: '퀘스트 목표: ' + q.name, sum: q.desc || '' });
      n.needs.push(need('q:' + q.id, '퀘스트 "' + q.name + '" 받음'));
      n.gives.push(give('qr:' + q.id, '목표 달성: ' + q.name, 'quest'));
      if (q.auto !== false) n.gives.push(give('qd:' + q.id, '퀘스트 완료(저절로): ' + q.name, 'quest'));
    });
    // 진행(맵 없는 카드 게임의 갈림길): 칸에서 다음 칸으로
    (P.runs || []).forEach(r => (r.nodes || []).forEach(nd => {
      const n = mkNode({ kind: 'run', run: r.id, name: '진행 "' + r.name + '" — ' + (nd.name || nd.kind || '칸'), sum: '' });
      n.needs.push(need('rn:' + r.id + ':' + nd.id, '앞 칸을 지남', { hidden: nd.id === r.start }));
      if (nd.dialog) n.gives.push(give('seen:' + nd.dialog, '대화 장면: ' + nm(P.dialogs, nd.dialog), 'dialog', { ref: { t: 'dialog', id: nd.dialog } }));
      if ((nd.pool || []).length) n.gives.push(give(null, '카드 대전: ' + nd.pool.map(id => nm(P.duels, id)).join(' / '), 'battle'));
      (nd.next || []).forEach(id => n.gives.push(give('rn:' + r.id + ':' + id, '다음 칸: ' + (((r.nodes || []).find(x => x.id === id) || {}).name || '?'), 'map', { quiet: true })));
      if (!(nd.next || []).length) n.gives.push(give(null, '진행의 끝', 'win'));
    }));
    (P.scripts || []).forEach((s, i) => { if (s.enabled === false) return; const gs = codeGives(s.code); if (gs.length) { const n = mkNode({ kind: 'code', script: i, name: '코드 "' + s.name + '"', sum: '' }); n.gives = gs; } });

    // 이름표: 켜는 곳 · 필요한 곳
    nodes.forEach(n => {
      n.needs.forEach(x => { if (x.f && !x.hidden) keyOf(x.f, x.label).use.push(n); });
      n.gives.forEach(gv => { if (gv.f) keyOf(gv.f, gv.label).set.push(n); if (gv.off) keyOf(gv.off, gv.label).set.length; gv.needs.forEach(x => { if (x.f) keyOf(x.f, x.label).use.push(n); }); });
    });

    // 진행 순서: 지금까지 얻은 사실로 할 수 있는 것을 한 단계씩 풀어 간다 (꺼짐·받기 전 같은 "아님" 조건과 아이템·레벨 조건은 언제든 맞출 수 있다고 본다)
    const facts = new Set(), stepOf = new Map(), factStep = {};
    const start = CE.byId(P.maps, S.startMap) || (P.maps || [])[0];
    const add = (f, st) => { if (f && !facts.has(f)) { facts.add(f); factStep[f] = st; return true; } return false; };
    if (start && S.mode !== 'card') add('map:' + start.id, 0);
    (P.runs || []).forEach(r => { if (r.start) add('rn:' + r.id + ':' + r.start, 0); });
    const ok = (ns) => ns.every(x => x.neg || x.soft || !x.f || facts.has(x.f));
    const steps = [];
    for (let st = 1; st < 200; st++) {
      const now = nodes.filter(n => !stepOf.has(n) && ok(n.needs));
      now.forEach(n => stepOf.set(n, st));
      let grew = false;
      const fresh = [];
      nodes.forEach(n => { if (!stepOf.has(n)) return; n.gives.forEach(gv => { if (gv.at || !ok(gv.needs)) return; gv.at = Math.max(st, stepOf.get(n)); fresh.push(gv); }); });
      fresh.forEach(gv => {
        if (gv.f && gv.f.indexOf('next:') === 0) { const m = CE.byId(P.maps, gv.f.slice(5)); (P.maps || []).forEach(q => { if (m && q !== m && (q.folder || '') === (m.folder || '') && (m.folder || '') && add('map:' + q.id, st)) { gv.first = true; grew = true; } }); }
        else if (add(gv.f, st)) { gv.first = true; grew = true; } // first: 이 일이 그것을 처음으로 열었다
      });
      if (now.length) steps.push(now);
      if (!now.length && !grew) break;
    }
    const producers = (f) => nodes.filter(n => n.gives.some(gv => gv.f === f));
    const lost = nodes.filter(n => !stepOf.has(n) && n.kind !== 'code').map(n => ({ node: n, miss: n.needs.filter(x => x.f && !x.neg && !x.soft && !facts.has(x.f)).map(x => ({ label: x.label, f: x.f, none: !producers(x.f).length })) }));
    // 맵과 맵 사이의 길
    const edges = [];
    nodes.forEach(n => n.gives.forEach(gv => { if (n.map && gv.f && gv.f.indexOf('map:') === 0 && gv.f.slice(4) !== n.map) edges.push({ from: n.map, to: gv.f.slice(4), node: n, locks: n.needs.concat(gv.needs).filter(x => !x.hidden) }); }));
    const mapStep = {}; (P.maps || []).forEach(m => { mapStep[m.id] = factStep['map:' + m.id]; });
    const wins = nodes.filter(n => n.gives.some(gv => gv.kind === 'win'));
    return { nodes, keys, steps, stepOf, lost, edges, mapStep, facts, wins, start: start ? start.id : null };
  };

  /* ---------- 그 화면으로 가기 ---------- */
  function goNode(n) {
    const P = ed.P;
    if (n.map) { ed.tab = 'events'; ed.sel.map = n.map; ed.render(); const m = CE.byId(P.maps, n.map); if (m && n.o && n.o.type === 'event' && CE.eventEditor) CE.eventEditor(P, m, n.o); else if (n.o) U.status('"' + (m ? m.name : '') + '" 의 (' + n.o.x + ', ' + n.o.y + ') 칸에 있습니다: ' + (n.name || n.kind)); }
    else if (n.quest) { ed.tab = 'items'; ed.sel.iq = 'q:' + n.quest; ed.render(); }
    else if (n.run) { ed.tab = 'duels'; ed.sel.run = n.run; if (CE.duelView) CE.duelView.sub = 'run'; ed.render(); }
    else if (n.script != null) { ed.tab = 'code'; ed.sel.script = n.script; ed.render(); }
  }
  function goRef(r) {
    if (!r) return;
    if (r.t === 'map') { ed.tab = 'events'; ed.sel.map = r.id; }
    else if (r.t === 'dialog') { ed.tab = 'dialogs'; ed.sel.dialog = r.id; }
    else if (r.t === 'quest') { ed.tab = 'items'; ed.sel.iq = 'q:' + r.id; }
    ed.render();
  }

  /* ---------- 그리기 ---------- */
  const KIND = { room: '방', event: '이벤트', npc: '사람', trigger: '자동', shop: '상점', chest: '상자', portal: '문', gate: '통로', goal: '목표', quest: '퀘스트', run: '진행', code: '코드' };
  const COL = { sw: '#ffd75e', quest: '#8fd3ff', dialog: '#d7a8ff', map: '#7dff8a', win: '#ff9a5a', battle: '#ff8d8d', item: '#c8cce0', self: '#8e94ab', var: '#ffd75e', swoff: '#8e94ab', gate: '#7dff8a', join: '#8fd3ff', shop: '#c8cce0' };
  const chip = (text, color, fn, title) => h('span', { title: title || '', onclick: fn ? (e) => { e.stopPropagation(); fn(); } : null, style: 'display:inline-block;border:1px solid ' + (color || '#555') + ';color:' + (color || '#ccc') + ';border-radius:10px;padding:0 7px;margin:1px 3px 1px 0;font-size:12px;white-space:nowrap;' + (fn ? 'cursor:pointer' : '') }, text);
  const story = (P) => { const s = P.story = P.story || {}; s.chapters = Array.isArray(s.chapters) ? s.chapters : []; s.chapters.forEach(c => { c.beats = Array.isArray(c.beats) ? c.beats : []; }); return s; };
  // 이야기에 영향을 주는가: 스위치·퀘스트·대화·전투·끝. 문은 조건이 있거나 새 맵을 처음 여는 것만 (돌아가는 문은 뺀다)
  const important = (n) => (n.kind === 'portal' || n.kind === 'gate' || n.kind === 'room')
    ? n.needs.some(x => !x.hidden && !x.soft) || n.gives.some(gv => gv.first && gv.kind === 'map')
    : n.gives.some(gv => !gv.quiet && gv.kind !== 'self' && gv.kind !== 'item' && gv.kind !== 'shop' && gv.kind !== 'swoff' && !(gv.kind === 'map' && /^rn:/.test(gv.f || '')));

  function nodeRow(P, n, extra) {
    const m = n.map && CE.byId(P.maps, n.map), needs = n.needs.filter(x => !x.hidden);
    return h('div', { className: 'item', style: 'white-space:normal;align-items:flex-start;border-bottom:1px solid var(--line);border-radius:0;padding:6px 8px', onclick: () => goNode(n), title: '누르면 그 화면으로 갑니다' },
      h('span', { style: 'flex:none;width:150px;color:var(--dim);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, (m ? m.name : n.kind === 'quest' ? '퀘스트' : n.kind === 'run' ? '진행' : '') + ' · ' + (KIND[n.kind] || n.kind) + (n.auto ? '(자동)' : '')),
      h('span', { style: 'flex:1;min-width:0' },
        h('b', null, n.name || '(이름 없음)'), n.o && (n.o.pages || []).length > 1 ? h('span', { className: 'hint', style: 'margin-left:6px' }, (n.pi + 1) + '쪽') : '',
        n.sum ? h('span', { style: 'color:var(--dim);margin-left:8px' }, '“' + short(n.sum, 46) + '”') : '',
        h('div', null, needs.map(x => chip((x.soft ? '· ' : '필요: ') + x.label, x.neg || x.soft ? '#8e94ab' : '#ffb347')), n.gives.filter(gv => !gv.quiet).map(gv => chip('→ ' + gv.label, COL[gv.kind] || '#c8cce0', gv.ref ? () => goRef(gv.ref) : null, gv.needs.length ? '조건: ' + gv.needs.map(x => x.label).join(', ') : ''))),
        extra || ''));
  }

  function renderFlow(f, P, R) {
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '진행 순서'), U.chk(view, 'all', '이야기에 영향이 없는 것도 보기 (그냥 말하는 사람, 상점, 한 번 여는 상자…)', { after: () => ed.render() }),
      h('span', { className: 'grow' }), U.btn('이 순서로 줄거리 뼈대 만들기', () => draftOutline(P, R), 'mini', '아래 단계들을 "줄거리"의 장과 장면으로 옮겨 적습니다 (이미 적어 둔 줄거리 뒤에 붙습니다)')));
    f.appendChild(h('div', { className: 'hint' }, '게임을 처음부터 따라가며 "지금 할 수 있는 것 → 그것이 열어 주는 것"을 단계로 묶었습니다. 주황색 = 필요한 것, 색 있는 화살표 = 그 일이 일으키는 것. 줄을 누르면 그 이벤트로 갑니다.'));
    if (!R.steps.length) f.appendChild(h('div', { className: 'empty' }, '아직 따라갈 것이 없습니다. 맵에 이벤트·문·사람을 놓거나, 진행(대전·진행 탭)을 만들면 여기에 순서가 나타납니다.'));
    R.steps.forEach((list, i) => {
      const show = list.filter(n => view.all || important(n));
      if (!show.length) return;
      f.appendChild(h('h3', null, (i + 1) + '단계', h('span', { className: 'hint', style: 'margin-left:8px;font-weight:normal' }, i === 0 ? '처음부터 할 수 있는 것' : '앞 단계가 열어 준 것')));
      show.forEach(n => f.appendChild(nodeRow(P, n)));
    });
    if (!R.wins.length) f.appendChild(h('div', { className: 'hint', style: 'color:var(--bad);margin-top:10px' }, '⚠ 게임이 끝나는 곳이 없습니다 ("게임 승리" 명령, 또는 맵 설정의 "적을 모두 쓰러뜨리면 승리").'));
    else if (!R.wins.some(n => R.stepOf.has(n))) f.appendChild(h('div', { className: 'hint', style: 'color:var(--bad);margin-top:10px' }, '⚠ 끝나는 곳은 있지만 거기까지 닿을 수 없습니다. 아래 "닿을 수 없는 것"을 보세요.'));
    const lost = R.lost.filter(l => view.all || important(l.node) || l.node.kind === 'portal');
    if (lost.length) {
      f.appendChild(h('h3', { style: 'color:var(--bad)' }, '닿을 수 없는 것 (' + lost.length + ')'));
      f.appendChild(h('div', { className: 'hint' }, '필요한 것을 아무도 주지 않거나, 주는 곳 자체에 닿을 수 없습니다. 일부러 막아 둔 것이 아니라면 이야기가 여기서 끊깁니다.'));
      lost.forEach(l => f.appendChild(nodeRow(P, l.node, h('div', { style: 'color:var(--bad);font-size:12px' }, l.miss.length ? l.miss.map(m => '✕ ' + m.label + (m.none ? ' — 이렇게 만드는 곳이 게임에 없습니다' : ' — 만드는 곳에 닿을 수 없습니다')).join('  ') : '✕ 이 맵에 갈 수 없습니다'))));
    }
  }

  function renderMaps(f, P, R) {
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '맵 지도')));
    f.appendChild(h('div', { className: 'hint' }, '맵이 문·장소 이동으로 이어지는 모습입니다. 왼쪽이 시작이고 오른쪽으로 갈수록 뒤에 열립니다. 점선 = 조건이 있는 길. 상자를 누르면 그 맵으로 갑니다.'));
    const maps = P.maps || [];
    if (!maps.length) { f.appendChild(h('div', { className: 'empty' }, '맵이 없습니다.')); return; }
    const colOf = {}, cols = [];
    const order = [...new Set(maps.map(m => R.mapStep[m.id]).filter(v => v != null))].sort((a, b) => a - b);
    maps.forEach(m => { const c = R.mapStep[m.id] == null ? order.length : order.indexOf(R.mapStep[m.id]); colOf[m.id] = c; (cols[c] = cols[c] || []).push(m); });
    const BW = 168, BH = 46, GX = 92, GY = 18, pos = {};
    let H = 0;
    cols.forEach((list, c) => (list || []).forEach((m, r) => { pos[m.id] = { x: 12 + c * (BW + GX), y: 12 + r * (BH + GY) }; H = Math.max(H, 12 + (r + 1) * (BH + GY)); }));
    const W = 24 + cols.length * (BW + GX), esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + (H + 10) + '" style="font:12px sans-serif"><defs><marker id="sarr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#8e94ab"/></marker></defs>';
    const seen = {};
    R.edges.forEach(e => {
      const a = pos[e.from], b = pos[e.to]; if (!a || !b) return;
      const k = e.from + '>' + e.to, lock = e.locks.filter(x => !x.soft || x.f).map(x => x.label);
      if (seen[k] && !lock.length) return; seen[k] = 1;
      const back = b.x <= a.x, x0 = back ? a.x : a.x + BW, x1 = back ? b.x + BW : b.x, y0 = a.y + BH / 2 + (back ? 9 : -4), y1 = b.y + BH / 2 + (back ? 9 : -4), mx = (x0 + x1) / 2;
      svg += '<path d="M' + x0 + ',' + y0 + ' C' + (back ? x0 - 40 : mx) + ',' + (back ? y0 + 26 : y0) + ' ' + (back ? x1 + 40 : mx) + ',' + (back ? y1 + 26 : y1) + ' ' + x1 + ',' + y1 + '" fill="none" stroke="' + (lock.length ? '#ffb347' : '#8e94ab') + '" stroke-width="1.3" ' + (lock.length ? 'stroke-dasharray="5 4" ' : '') + (back ? 'opacity=".45" ' : '') + 'marker-end="url(#sarr)"><title>' + esc(nm(maps, e.from) + ' → ' + nm(maps, e.to) + (lock.length ? '\n필요: ' + lock.join(', ') : '')) + '</title></path>';
      if (lock.length && !back) svg += '<text x="' + mx + '" y="' + ((y0 + y1) / 2 - 4) + '" fill="#ffb347" text-anchor="middle">' + esc(short(lock[0].replace(/ 켜짐$/, ''), 16)) + '</text>';
    });
    maps.forEach(m => {
      const p = pos[m.id], lostMap = R.mapStep[m.id] == null, ns = R.nodes.filter(n => n.map === m.id), foes = (m.objects || []).filter(o => o.type === 'unit' && (CE.byId(P.chars, o.char) || {}).side === 'enemy').length;
      svg += '<g data-map="' + esc(m.id) + '" style="cursor:pointer"><rect x="' + p.x + '" y="' + p.y + '" width="' + BW + '" height="' + BH + '" rx="6" fill="' + (m.id === R.start ? '#24425f' : '#2c3041') + '" stroke="' + (lostMap ? '#ff7a7a' : m.id === R.start ? '#5aa9ff' : '#3a3f55') + '" stroke-width="1.4"/>' +
        '<text x="' + (p.x + 9) + '" y="' + (p.y + 18) + '" fill="#dfe2ee" font-weight="bold">' + esc(short(m.name, 15)) + (m.id === R.start ? ' ★' : '') + '</text>' +
        '<text x="' + (p.x + 9) + '" y="' + (p.y + 35) + '" fill="' + (lostMap ? '#ff7a7a' : '#8e94ab') + '">' + esc(lostMap ? '갈 수 없음' : '이벤트 ' + new Set(ns.filter(n => n.kind !== 'portal' && n.kind !== 'gate').map(n => n.oi)).size + (foes ? ' · 적 ' + foes : '') + (m.clearGoal ? ' · 끝' : '')) + '</text></g>';
    });
    svg += '</svg>';
    const box = h('div', { className: 'scroll', style: 'overflow:auto;border:1px solid var(--line);background:#1f222d;border-radius:6px;max-height:62vh', onclick: (e) => { const g2 = e.target.closest && e.target.closest('[data-map]'); if (g2) goRef({ t: 'map', id: g2.getAttribute('data-map') }); } });
    box.innerHTML = svg;
    f.appendChild(box);
    (P.runs || []).forEach(r => {
      f.appendChild(h('h3', null, '진행: ' + r.name));
      const byId = {}; (r.nodes || []).forEach(n => { byId[n.id] = n; });
      const line = [], walk = (id, d, seen2) => { const n = byId[id]; if (!n || seen2[id] || d > 40) return; seen2[id] = 1; line.push(h('div', { style: 'padding-left:' + (d * 18) + 'px' }, (d ? '└ ' : '') + (n.name || n.kind || '칸'), n.dialog ? chip('대화: ' + nm(P.dialogs, n.dialog), COL.dialog, () => goRef({ t: 'dialog', id: n.dialog })) : '', (n.next || []).length > 1 ? chip('갈림길 ' + n.next.length, COL.map) : '')); (n.next || []).forEach(x => walk(x, d + 1, seen2)); };
      walk(r.start, 0, {});
      f.appendChild(h('div', { onclick: () => goNode({ run: r.id }), style: 'cursor:pointer' }, line.length ? line : h('div', { className: 'hint' }, '칸이 없습니다.')));
    });
  }

  function renderKeys(f, P, R) {
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '스위치 · 퀘스트 · 대화'), h('input', { type: 'text', placeholder: '이름으로 찾기', value: view.q, onchange: (e) => { view.q = e.target.value; ed.render(); } })));
    f.appendChild(h('div', { className: 'hint' }, '이야기를 앞으로 미는 것들입니다. 이름마다 "어디서 켜지고(주어지고) 어디서 필요한가". 곳을 누르면 그 화면으로 갑니다.'));
    const groups = [['sw:', '스위치'], ['q:', '퀘스트 — 받기'], ['qd:', '퀘스트 — 완료'], ['seen:', '대화 장면'], ['var:', '변수']];
    const title = (k) => k.f.indexOf('sw:') === 0 ? k.f.slice(3) : k.f.indexOf('var:') === 0 ? k.f.slice(4) : k.f.indexOf('seen:') === 0 ? nm(P.dialogs, k.f.slice(5)) : nm(P.quests, k.f.replace(/^q[rd]?:/, ''));
    const where = (n) => chip(((n.map && nm(P.maps, n.map) + ' · ') || '') + (n.name || KIND[n.kind] || ''), R.stepOf.has(n) ? '#c8cce0' : '#ff7a7a', () => goNode(n), R.stepOf.has(n) ? R.stepOf.get(n) + '단계' : '닿을 수 없는 곳');
    groups.forEach(gp => {
      let list = Object.values(R.keys).filter(k => k.f.indexOf(gp[0]) === 0);
      if (view.q) list = list.filter(k => title(k).includes(view.q));
      if (!list.length) return;
      f.appendChild(h('h3', null, gp[1] + ' (' + list.length + ')'));
      const t = h('table', { className: 't grid' });
      t.appendChild(h('tr', null, h('th', null, '이름'), h('th', null, gp[0] === 'seen:' ? '보여 주는 곳' : gp[0] === 'sw:' ? '켜는 곳' : gp[0] === 'var:' ? '바꾸는 곳' : '주는 곳'), h('th', null, '필요한 곳'), h('th', null, '')));
      list.sort((a, b) => title(a).localeCompare(title(b))).forEach(k => {
        const set = [...new Set(k.set)], use = [...new Set(k.use)];
        const warn = !set.length && use.length ? '켜는 곳이 없음 — 이 조건은 영영 맞지 않습니다' : set.length && !use.length && gp[0] === 'sw:' ? '아무 데서도 쓰지 않음' : set.length && !R.facts.has(k.f) ? '켜는 곳에 닿을 수 없음' : '';
        t.appendChild(h('tr', null, h('td', { style: 'white-space:nowrap' }, h('b', null, title(k))), h('td', null, set.map(where)), h('td', null, use.map(where)), h('td', { style: 'color:' + (/쓰지 않음/.test(warn) ? 'var(--dim)' : 'var(--bad)') + ';font-size:12px' }, warn)));
      });
      f.appendChild(t);
    });
    if (!Object.keys(R.keys).length) f.appendChild(h('div', { className: 'empty' }, '아직 스위치·퀘스트·대화 장면을 쓰는 곳이 없습니다.'));
  }

  /* ---------- 줄거리 (직접 적는 메모) ---------- */
  const STATUS = [['', '구상'], ['draft', '만드는 중'], ['done', '게임에 들어감']];
  function draftOutline(P, R) {
    const s = story(P);
    let made = 0;
    R.steps.forEach((list, i) => {
      const show = list.filter(important); if (!show.length) return;
      const ch = { id: CE.uid('ch'), name: (i + 1) + '단계', note: '', beats: [] };
      show.forEach(n => ch.beats.push({ id: CE.uid('bt'), text: ((n.map && nm(P.maps, n.map) + ' — ') || '') + (n.name || KIND[n.kind]) + ': ' + n.gives.filter(gv => !gv.quiet).map(gv => gv.label).join(', '), note: n.sum ? '“' + short(n.sum, 80) + '”' : '', status: 'done', sw: (n.gives.find(gv => gv.kind === 'sw') || { f: '' }).f.replace(/^sw:/, ''), map: n.map || '', quest: (n.gives.find(gv => /^q:/.test(gv.f || '')) || { f: '' }).f.replace(/^q:/, ''), dialog: (n.gives.find(gv => /^seen:/.test(gv.f || '')) || { f: '' }).f.replace(/^seen:/, '') }));
      s.chapters.push(ch); made++;
    });
    view.sub = 'outline'; view.ch = null; ed.touch(); ed.render();
    U.status(made ? '진행 순서를 줄거리의 장 ' + made + '개로 옮겨 적었습니다. 이름과 글을 고쳐 쓰세요.' : '옮겨 적을 단계가 없습니다.', made ? 'ok' : '');
  }
  function renderOutline(f, P, R) {
    const s = story(P), move = (l, i, d) => { const j = i + d; if (j < 0 || j >= l.length) return; l.splice(j, 0, l.splice(i, 1)[0]); ed.touch(); ed.render(); };
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '줄거리'), U.btn('+ 장', () => { s.chapters.push({ id: CE.uid('ch'), name: (s.chapters.length + 1) + '장', note: '', beats: [] }); ed.touch(); ed.render(); }, 'pri'),
      h('span', { className: 'grow' }), h('span', { className: 'hint' }, '장 ' + s.chapters.length + ' · 장면 ' + s.chapters.reduce((a, c) => a + c.beats.length, 0) + ' (게임에 들어감 ' + s.chapters.reduce((a, c) => a + c.beats.filter(b => beatState(P, R, b).ok).length, 0) + ')')));
    f.appendChild(h('div', { className: 'hint' }, '이야기를 장과 장면으로 먼저 적어 두는 곳입니다. 게임에는 나오지 않습니다. 장면에 스위치·퀘스트·대화·맵을 이어 두면, 그것이 게임에 실제로 들어갔는지(몇 단계에서 일어나는지)가 옆에 표시됩니다.'));
    if (!s.chapters.length) f.appendChild(h('div', { className: 'empty' }, '아직 적은 줄거리가 없습니다. "+ 장"으로 시작하거나, "진행 순서" 화면의 "이 순서로 줄거리 뼈대 만들기"로 지금 게임에서 뽑아 오세요.'));
    s.chapters.forEach((ch, ci) => {
      const box = h('div', { style: 'border:1px solid var(--line);border-radius:6px;margin:10px 0;padding:8px 10px;background:#1f222d' });
      box.appendChild(h('div', { className: 'bar' }, U.txt(ch, 'name', { cls: ' ', ph: '장 이름' }), U.txt(ch, 'note', { ph: '이 장에서 일어나는 일 한 줄' }), U.btn('▲', () => move(s.chapters, ci, -1), 'mini'), U.btn('▼', () => move(s.chapters, ci, 1), 'mini'),
        U.btn('✕', async () => { if (ch.beats.length && !await U.sure('"' + ch.name + '" 과 그 안의 장면 ' + ch.beats.length + '개를 지울까요?')) return; s.chapters.splice(ci, 1); ed.touch(); ed.render(); }, 'mini bad')));
      ch.beats.forEach((b, bi) => {
        const stt = beatState(P, R, b);
        box.appendChild(h('div', { style: 'border-top:1px solid var(--line);padding:6px 0 4px 14px' },
          h('div', { className: 'bar' }, h('span', { style: 'color:var(--dim);flex:none' }, (bi + 1) + '.'), U.txt(b, 'text', { ph: '장면: 누가 어디서 무엇을 한다' }), U.sel(b, 'status', STATUS, { after: () => ed.render() }),
            U.btn('▲', () => move(ch.beats, bi, -1), 'mini'), U.btn('▼', () => move(ch.beats, bi, 1), 'mini'), U.btn('✕', () => { ch.beats.splice(bi, 1); ed.touch(); ed.render(); }, 'mini bad')),
          h('div', { className: 'bar', style: 'margin-top:3px' }, h('span', { className: 'lbl' }, '끝나면 켜지는 스위치'), U.txt(b, 'sw', { cls: ' ', ph: '(없음)', attrs: { onchange: () => ed.render() } }),
            h('span', { className: 'lbl' }, '퀘스트'), U.pick(b, 'quest', P.quests, { after: () => ed.render() }), h('span', { className: 'lbl' }, '대화'), U.pick(b, 'dialog', P.dialogs, { after: () => ed.render() }), h('span', { className: 'lbl' }, '맵'), U.pick(b, 'map', P.maps, { after: () => ed.render() })),
          h('div', { className: 'bar', style: 'margin-top:3px' }, U.txt(b, 'note', { ph: '메모 (대사 초안, 연출 생각…)' })),
          stt.rows.length ? h('div', { style: 'margin-top:2px' }, stt.rows.map(r => chip(r.text, r.ok ? '#7dff8a' : '#ff7a7a', r.go))) : ''));
      });
      box.appendChild(h('div', { className: 'bar', style: 'padding-left:14px;margin-top:4px' }, U.btn('+ 장면', () => { ch.beats.push({ id: CE.uid('bt'), text: '', note: '', status: '', sw: '', quest: '', dialog: '', map: '' }); ed.touch(); ed.render(); }, 'mini')));
      f.appendChild(box);
    });
  }
  // 장면에 이어 둔 것이 게임에 들어가 있는가
  function beatState(P, R, b) {
    const rows = [], first = (f) => { const ns = R.nodes.filter(n => n.gives.some(gv => gv.f === f)); return ns.sort((a, c) => (R.stepOf.get(a) || 999) - (R.stepOf.get(c) || 999))[0]; };
    const one = (f, label, missing) => { const n = first(f); if (n) rows.push({ ok: R.stepOf.has(n), text: label + ': ' + (R.stepOf.has(n) ? R.stepOf.get(n) + '단계 — ' : '닿을 수 없는 곳 — ') + ((n.map && nm(P.maps, n.map) + ' · ') || '') + (n.name || ''), go: () => goNode(n) }); else rows.push({ ok: false, text: label + ': ' + missing }); };
    if (b.sw) one('sw:' + b.sw, '스위치 [' + b.sw + ']', '켜는 곳이 아직 게임에 없음');
    if (b.quest) one('q:' + b.quest, '퀘스트 "' + nm(P.quests, b.quest) + '"', '주는 곳이 아직 게임에 없음');
    if (b.dialog) one('seen:' + b.dialog, '대화 "' + nm(P.dialogs, b.dialog) + '"', '보여 주는 곳이 아직 게임에 없음');
    if (b.map) rows.push({ ok: R.mapStep[b.map] != null, text: '맵 "' + nm(P.maps, b.map) + '": ' + (R.mapStep[b.map] != null ? (R.mapStep[b.map] ? R.mapStep[b.map] + '단계에 열림' : '처음부터 갈 수 있음') : '갈 수 없음'), go: () => goRef({ t: 'map', id: b.map }) });
    return { rows, ok: rows.length > 0 && rows.every(r => r.ok) };
  }

  ed.tabs.story = {
    label: '스토리 흐름',
    render(main, P) {
      const R = CE.storyScan(P), s = story(P);
      const list = h('div', { className: 'col list' });
      list.appendChild(h('h3', null, '보기'));
      [['flow', '진행 순서', R.steps.length + '단계'], ['maps', '맵 지도', (P.maps || []).length + '개'], ['keys', '스위치 · 퀘스트', Object.keys(R.keys).filter(k => /^(sw|q):/.test(k)).length + '개'], ['outline', '줄거리 (메모)', s.chapters.length + '장']].forEach(v =>
        list.appendChild(h('div', { className: 'item' + (view.sub === v[0] ? ' on' : ''), onclick: () => { view.sub = v[0]; ed.render(); } }, v[1], h('span', { className: 'sub' }, v[2]))));
      list.appendChild(h('h3', null, '한눈에'));
      const lostN = R.lost.filter(l => important(l.node) || l.node.kind === 'portal').length, noSet = Object.values(R.keys).filter(k => /^sw:/.test(k.f) && !k.set.length && k.use.length).length;
      const line = (t, bad) => list.appendChild(h('div', { className: 'hint', style: bad ? 'color:var(--bad)' : '' }, t));
      line('시작: ' + (P.settings.mode === 'card' ? '카드 게임 모드 (진행에서 시작)' : nm(P.maps, R.start)));
      line('끝나는 곳: ' + (R.wins.length ? R.wins.map(n => (n.map ? nm(P.maps, n.map) + ' · ' : '') + (n.name || '')).slice(0, 3).join(' / ') + (R.wins.some(n => R.stepOf.has(n)) ? ' (' + Math.min(...R.wins.filter(n => R.stepOf.has(n)).map(n => R.stepOf.get(n))) + '단계)' : '') : '없음'), !R.wins.length || !R.wins.some(n => R.stepOf.has(n)));
      line('닿을 수 없는 것: ' + lostN + '개', lostN > 0);
      line('켜는 곳이 없는 스위치: ' + noSet + '개', noSet > 0);
      line('갈 수 없는 맵: ' + (P.maps || []).filter(m => R.mapStep[m.id] == null).length + '개', P.settings.mode !== 'card' && (P.maps || []).some(m => R.mapStep[m.id] == null));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '이 화면은 게임을 고치지 않고 읽기만 합니다(줄거리 메모는 빼고). 조건 가운데 "꺼져 있으면"·아이템·레벨·확률은 언제든 맞출 수 있다고 보고 따라갑니다.'));
      main.appendChild(list);
      const f = h('div', { className: 'col form' });
      if (view.sub === 'maps') renderMaps(f, P, R); else if (view.sub === 'keys') renderKeys(f, P, R); else if (view.sub === 'outline') renderOutline(f, P, R); else renderFlow(f, P, R);
      main.appendChild(f);
    }
  };

  /* ---------- 기획 문서에 줄거리와 진행 순서를 덧붙인다 ---------- */
  const doc0 = CE.designDoc;
  if (doc0) CE.designDoc = function (P) {
    let html = doc0.apply(this, arguments);
    try {
      const esc = (x) => String(x == null ? '' : x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), R = CE.storyScan(P), s = story(P);
      let add = '';
      if (s.chapters.length) add += '<h2>줄거리</h2>' + s.chapters.map(ch => '<h3>' + esc(ch.name) + (ch.note ? ' — ' + esc(ch.note) : '') + '</h3><ol>' + ch.beats.map(b => '<li>' + esc(b.text) + (b.note ? '<br><span class="dim">' + esc(b.note) + '</span>' : '') + '</li>').join('') + '</ol>').join('');
      if (R.steps.length) add += '<h2>진행 순서 (게임에서 뽑음)</h2>' + R.steps.map((list, i) => { const show = list.filter(important); return show.length ? '<h3>' + (i + 1) + '단계</h3><ul>' + show.map(n => '<li><b>' + esc(((n.map && nm(P.maps, n.map) + ' · ') || '') + (n.name || KIND[n.kind])) + '</b> → ' + esc(n.gives.filter(gv => !gv.quiet).map(gv => gv.label).join(', ')) + '</li>').join('') + '</ul>' : ''; }).join('');
      const at = html.lastIndexOf('</body>') >= 0 ? html.lastIndexOf('</body>') : html.lastIndexOf('</html>');
      html = at >= 0 ? html.slice(0, at) + add + html.slice(at) : html + add;
    } catch (e) { console.error(e); }
    return html;
  };
})();
