/* 이벤트 편집 창 (RPG 만들기 방식): 쪽 · 조건 · 모습 · 움직임 · 시작 조건 · 명령 목록. 빠른 이벤트, 예전 NPC → 이벤트 바꾸기, 공통 이벤트 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let clip = null; // 복사해 둔 명령

  const newPage = (o) => Object.assign({ cond: {}, sprite: '', dir: 2, move: '', freq: 3, through: false, prio: 'same', trigger: 'action', list: [] }, o || {});
  CE.QUICK_EVENTS = [['talk', '말하는 사람', '말을 걸면 대사를 하는 사람'], ['move', '장소 이동', '밟으면 다른 맵(또는 같은 맵의 다른 칸)으로 옮겨 가는 칸'], ['chest', '보물상자', '한 번 열면 비는 상자 (셀프 스위치 A)'], ['inn', '쉼터', '쉬어 가면 체력이 모두 회복되는 곳'], ['sign', '표지판', '조사하면 글이 나오는 것'], ['fight', '싸움', '말을 걸면 적이 나타나 전투가 시작되고, 이기면 사라지는 상대']];
  CE.quickEvent = function (P, kind, map, x, y) {
    const sp = (re) => (P.sprites.find(s => re.test(s.name)) || {}).id || '', other = P.maps.find(m => m !== map) || map, foe = P.chars.find(c => c.side === 'enemy');
    const o = { type: 'event', x, y, name: '이벤트', pages: [newPage()] };
    if (kind === 'talk') { o.name = '마을 사람'; o.pages = [newPage({ sprite: sp(/어르신|상인|사람|주민/) || (P.sprites.find(s => s.cat === 'char') || {}).id || '', move: 'random', freq: 2, list: [{ c: 'text', who: '', name: '', text: '안녕하세요.' }] })]; }
    else if (kind === 'move') { o.name = '이동'; o.pages = [newPage({ trigger: 'touch', prio: 'below', list: [{ c: 'sfx', k: P.settings.sfx.door || '' }, { c: 'transfer', map: other.id, x: 1, y: 1, fade: true }] })]; }
    else if (kind === 'chest') { o.name = '보물상자'; o.pages = [newPage({ sprite: sp(/상자/), list: [{ c: 'text', who: 'none', text: '상자를 열었다!' }, { c: 'gold', n: 20 }, { c: 'self', k: 'A', on: true }] }), newPage({ cond: { self: 'A' }, sprite: sp(/상자/), list: [{ c: 'text', who: 'none', text: '비어 있다.' }] })]; }
    else if (kind === 'inn') { o.name = '쉼터'; o.pages = [newPage({ sprite: sp(/모닥불|침대|여관/), list: [{ c: 'choice', text: '쉬어 갈까?', options: [{ label: '쉰다', list: [{ c: 'fade', k: 'out', n: 500 }, { c: 'heal' }, { c: 'wait', n: 400 }, { c: 'fade', k: 'in', n: 500 }, { c: 'text', who: 'none', text: '푹 쉬었다.' }] }, { label: '그만둔다', list: [] }] }] })]; }
    else if (kind === 'sign') { o.name = '표지판'; o.pages = [newPage({ sprite: sp(/표지|간판/), list: [{ c: 'text', who: 'none', text: '여기에 글을 적습니다.' }] })]; }
    else if (kind === 'fight') { o.name = foe ? foe.name : '적'; o.pages = [newPage({ sprite: foe ? foe.sprite : '', list: [{ c: 'text', who: '', text: '덤벼라!' }, { c: 'battle', chars: foe ? [foe.id] : [] }, { c: 'remove' }] })]; }
    return o;
  };
  // 예전 NPC·자동 이벤트(쪽마다 조건·대사·선택지·명령)를 새 이벤트로
  CE.npcToEvent = function (o) {
    const cmds = (acts) => (acts || []).map(a => {
      if (a.a === 'say') return { c: 'text', who: a.who || '', name: a.name || '', text: a.text || '' };
      if (a.a === 'sw') return { c: 'sw', k: a.k, on: a.on !== false };
      if (a.a === 'wait') return { c: 'wait', n: a.n };
      if (a.a === 'goto') return { c: 'transfer', map: a.k, x: a.x, y: a.y, fade: true };
      if (a.a === 'moveNpc' || a.a === 'movePlayer') { const route = []; for (let i = 0; i < Math.abs(a.x || 0); i++) route.push(a.x > 0 ? 'right' : 'left'); for (let i = 0; i < Math.abs(a.y || 0); i++) route.push(a.y > 0 ? 'down' : 'up'); return { c: 'move', who: a.a === 'movePlayer' ? 'player' : '', route, wait: true }; }
      return Object.assign({}, a, { c: a.a });
    });
    const auto = o.type === 'trigger', base = { sprite: o.sprite || '', unit: o.unit, scale: o.scale, trigger: auto ? (o.auto === 'enter' ? 'auto' : 'touch') : 'action', prio: auto ? 'below' : 'same' };
    const more = (c) => (c && c.t && c.t !== 'none' ? { more: clone(c) } : o.cond && o.cond.t && o.cond.t !== 'none' ? { more: clone(o.cond) } : {});
    const tail = auto && o.once !== false ? [{ c: 'remove' }] : [];
    const pages = [];
    if (o.text && !auto) pages.push(newPage(Object.assign({}, base, { cond: more(null), list: [{ c: 'text', who: '', text: o.text }] })));
    (o.pages || []).forEach(pg => {
      const list = pg.choices && pg.choices.length ? [{ c: 'choice', text: pg.text || '', options: pg.choices.map(ch => ({ label: ch.label, list: cmds(ch.acts) })) }] : (pg.text ? [{ c: 'text', who: '', text: pg.text }] : []).concat(cmds(pg.acts));
      pages.push(newPage(Object.assign({}, base, { cond: more(pg.cond), list: list.concat(tail) })));
    });
    ['text', 'auto', 'once', 'sprite', 'cond', 'unit', 'scale'].forEach(k => { delete o[k]; });
    o.type = 'event'; o.name = o.name || (auto ? '자동 이벤트' : '이벤트'); o.pages = pages.length ? pages : [newPage(base)];
    return o;
  };

  /* ---------- 명령 만들기 · 고치기 ---------- */
  const NOPARAM = ['break', 'stop', 'heal', 'erase', 'remove', 'forge', 'win', 'loop'];
  function mkCmd(P, c) {
    const first = (l) => (l && l[0] ? l[0].id : '');
    return ({ text: { who: '', name: '', text: '' }, choice: { text: '', options: [{ label: '예', list: [] }, { label: '아니오', list: [] }] }, if: { cond: { k: 'sw', id: '', on: true }, then: [], else: [] }, loop: { list: [] }, wait: { n: 500 },
      sw: { k: '', on: true }, var: { k: '', op: 'set', n: 0, m: 0 }, self: { k: 'A', on: true }, transfer: { map: (CE.byId(P.maps, ed.sel.map) || P.maps[0]).id, x: 1, y: 1, dir: '', fade: true }, move: { who: '', route: ['down'], wait: true },
      balloon: { who: '', k: '!' }, anim: { who: '', k: first(P.effects) }, battle: { chars: [] }, duel: { pool: [], pick: false, sw: '' }, shop: { name: '', goods: [], buys: false }, gold: { n: 10 }, exp: { n: 10 }, item: { k: first(P.items), n: 1 }, take: { k: first(P.items), n: 1 }, card: { k: first(P.cards) },
      quest: { k: first(P.quests) }, questDone: { k: first(P.quests) }, dialog: { k: first(P.dialogs) }, sfx: { k: first(P.sounds) }, join: { k: first(P.chars.filter(q => q.side === 'ally')) }, common: { k: first(P.commonEvents) }, comment: { text: '' },
      fade: { k: 'out', n: 500 }, shake: { n: 300 }, cam: { k: 'to', x: 0, y: 0 }, removeCard: { n: 0 }, relicPick: { n: 3 }, code: { code: '' } }[c] || {});
  }
  function pickCmd(P, done) {
    const box = h('div', { style: 'width:680px' }), groups = {};
    CE.EV_CMDS.forEach(c => { (groups[c[2]] = groups[c[2]] || []).push(c); });
    let close = null;
    Object.keys(groups).forEach(gk => box.appendChild(h('div', { className: 'row' }, h('label', { style: 'width:64px' }, gk), h('div', { className: 'bar', style: 'flex-wrap:wrap' }, groups[gk].map(c => U.btn(c[1], () => { close(); done(Object.assign({ c: c[0] }, clone(mkCmd(P, c[0])))); }, 'mini'))))));
    if (clip) box.appendChild(h('div', { className: 'bar' }, U.btn('복사해 둔 명령 붙이기: ' + CE.cmdText(P, clip).slice(0, 40), () => { close(); done(clone(clip), true); })));
    close = U.modal('명령 추가', box, [['취소']]);
  }
  const WHO = [['', '이 이벤트'], ['player', '주인공']];
  function editCmd(P, c, done) {
    if (NOPARAM.includes(c.c)) return done();
    const box = h('div', { style: 'width:640px;max-height:66vh;overflow:auto' }), M = CE.mapEdit;
    const draw = () => {
      box.textContent = '';
      const row = (l, ...k) => box.appendChild(U.row(l, ...k));
      if (c.c === 'text') { row('누가', U.sel(c, 'who', [['', '이 이벤트'], ['hero', '주인공'], ['none', '해설 (이름 없음)']]), h('span', { className: 'lbl' }, '이름 바꿔 표시'), U.txt(c, 'name', { ph: '(이벤트 이름)' })); box.appendChild(U.txt(c, 'text', { area: true, rows: 5, ph: '대사. 줄을 바꿀 수 있습니다' })); row('얼굴 그림', U.spritePick(c, 'face', { cat: 'portrait' }), h('span', { className: 'hint' }, '비우면 이벤트의 그림')); }
      else if (c.c === 'choice') {
        row('물음', U.txt(c, 'text', { ph: '선택지와 함께 보일 글 (없어도 됨)' }));
        c.options.forEach((op, i) => row((i + 1) + '번', U.txt(op, 'label'), U.btn('✕', () => { if (c.options.length > 1) { c.options.splice(i, 1); draw(); } }, 'mini bad')));
        box.appendChild(U.btn('+ 선택지', () => { if (c.options.length < 6) { c.options.push({ label: '선택지', list: [] }); draw(); } }, 'mini'));
        box.appendChild(h('div', { className: 'hint' }, '선택지마다 실행할 명령은 창을 닫은 뒤 명령 목록에서 그 아래에 넣습니다.'));
      } else if (c.c === 'if') {
        const k = c.cond;
        row('무엇을', U.sel(k, 'k', [['sw', '스위치'], ['var', '변수'], ['self', '셀프 스위치'], ['item', '아이템을 가졌나'], ['gold', '금'], ['chance', '확률'], ['more', '그 밖의 조건 (퀘스트·레벨·방 해결·영역…)'], ['code', '코드']], { after: draw }));
        if (k.k === 'sw') row('스위치', M.swInput(P, k, 'id'), U.sel(k, 'on', [[true, '켜져 있으면'], [false, '꺼져 있으면']], { after: () => { k.on = String(k.on) !== 'false'; } }));
        else if (k.k === 'var') row('변수', U.txt(k, 'id', { ph: '변수 이름', cls: ' ' }), U.sel(k, 'op', [['>=', '≥ 이상'], ['<=', '≤ 이하'], ['==', '= 같으면'], ['>', '> 크면'], ['<', '< 작으면'], ['!=', '≠ 다르면']]), U.num(k, 'n'));
        else if (k.k === 'self') row('셀프 스위치', U.sel(k, 'id', ['A', 'B', 'C', 'D'].map(s => [s, s])), U.sel(k, 'on', [[true, '켜져 있으면'], [false, '꺼져 있으면']], { after: () => { k.on = String(k.on) !== 'false'; } }));
        else if (k.k === 'item') row('아이템', U.pick(k, 'id', P.items), ' × ', U.num(k, 'n', { min: 1 }));
        else if (k.k === 'gold') row('금', U.num(k, 'n', { min: 0 }), '이상');
        else if (k.k === 'chance') row('확률', U.num(k, 'n', { min: 1, max: 100 }), '%');
        else if (k.k === 'code') row('코드', U.txt(k, 'code', { ph: 'v.점수 >= 3 && api.gold() > 10', attrs: { spellcheck: false } }));
        else { const hold = { cond: k.more || (k.more = { t: 'none', k: '' }) }; box.appendChild(h('div', { className: 'bar' }, M.condEdit(P, hold, draw))); }
        box.appendChild(h('div', { className: 'hint' }, '맞을 때와 아닐 때 실행할 명령은 창을 닫은 뒤 명령 목록에서 넣습니다.'));
      } else if (c.c === 'wait') row('시간', U.num(c, 'n', { min: 50, step: 50 }), '밀리초 (1000 = 1초)');
      else if (c.c === 'sw') { if (c.on == null) c.on = true; row('스위치', M.swInput(P, c, 'k'), U.sel(c, 'on', [[true, '켜기'], [false, '끄기']], { after: () => { c.on = String(c.on) !== 'false'; } })); }
      else if (c.c === 'var') { row('변수', U.txt(c, 'k', { ph: '변수 이름 (예: 점수)', cls: ' ' }), U.sel(c, 'op', [['set', '= 넣기'], ['add', '+ 더하기'], ['sub', '− 빼기'], ['mul', '× 곱하기'], ['rand', '무작위 (두 수 사이)']], { after: draw }), U.num(c, 'n'), c.op === 'rand' ? ['~', U.num(c, 'm')] : ''); box.appendChild(h('div', { className: 'hint' }, '변수는 숫자를 담는 이름표입니다. 조건 분기와 쪽 조건에서 "변수 ≥ 값"으로 씁니다. 코드에서는 api.getVar("이름")')); }
      else if (c.c === 'self') { row('셀프 스위치', U.sel(c, 'k', ['A', 'B', 'C', 'D'].map(s => [s, s])), U.sel(c, 'on', [[true, '켜기'], [false, '끄기']], { after: () => { c.on = String(c.on) !== 'false'; } })); box.appendChild(h('div', { className: 'hint' }, '셀프 스위치는 이 이벤트만의 스위치입니다. "한 번 연 상자"처럼 이벤트마다 따로 기억해야 할 때, 2쪽의 조건을 "셀프 스위치 A"로 두고 1쪽 끝에서 A 를 켭니다.')); }
      else if (c.c === 'transfer') { row('어디로', U.sel(c, 'map', [['@next', '★ 다음 방 (스테이지가 고름)']].concat(P.maps.map(m => [m.id, (m.folder ? m.folder + '/' : '') + m.name])), { after: draw })); if (c.map !== '@next') row('칸', U.num(c, 'x', { min: 0, blank: true, ph: '시작' }), ',', U.num(c, 'y', { min: 0, blank: true, ph: '지점' }), h('span', { className: 'lbl' }, '방향'), U.sel(c, 'dir', [['', '그대로'], [0, '위'], [1, '오른쪽'], [2, '아래'], [3, '왼쪽']])); row('', U.chk(c, 'fade', '화면을 어둡게 했다가 밝히며 이동', { def: true })); }
      else if (c.c === 'move') {
        row('누구를', U.sel(c, 'who', WHO), U.chk(c, 'wait', '다 움직일 때까지 기다린다', { def: true }));
        c.route.forEach((s, i) => box.appendChild(h('div', { className: 'bar', style: 'margin-bottom:2px' }, (i + 1) + '. ', h('select', { onchange: (e) => { c.route[i] = e.target.value; } }, CE.EV_STEPS.map(q => h('option', { value: q[0], selected: q[0] === s }, q[1]))), U.btn('✕', () => { c.route.splice(i, 1); draw(); }, 'mini bad'))));
        box.appendChild(h('div', { className: 'bar' }, CE.EV_STEPS.slice(0, 7).map(q => U.btn('+ ' + q[1].replace(' 한 칸', ''), () => { c.route.push(q[0]); draw(); }, 'mini')), U.btn('+ 그 밖', () => { c.route.push('wait'); draw(); }, 'mini')));
      } else if (c.c === 'balloon') row('누구 위에', U.sel(c, 'who', WHO), U.sel(c, 'k', CE.BALLOONS.map(b => [b, b])));
      else if (c.c === 'anim') row('누구에게', U.sel(c, 'who', WHO), U.pick(c, 'k', P.effects), U.chk(c, 'wait', '끝날 때까지 기다린다', { def: true }));
      else if (c.c === 'battle') {
        box.appendChild(h('div', { className: 'hint' }, '이 이벤트 둘레에 적을 불러내고 전투를 시작합니다. 전투가 끝나면 다음 명령으로 이어집니다 (지면 게임 오버). 비워 두면 맵에 이미 놓인 가까운 적과 싸웁니다.'));
        c.chars.forEach((id, i) => box.appendChild(h('div', { className: 'bar', style: 'margin-bottom:2px' }, h('select', { onchange: (e) => { c.chars[i] = e.target.value; } }, P.chars.filter(q => q.side === 'enemy').map(q => h('option', { value: q.id, selected: q.id === id }, q.name))), U.btn('✕', () => { c.chars.splice(i, 1); draw(); }, 'mini bad'))));
        box.appendChild(U.btn('+ 적', () => { const f = P.chars.find(q => q.side === 'enemy'); if (f) { c.chars.push(f.id); draw(); } }, 'mini'));
      } else if (c.c === 'duel') {
        c.pool = c.pool || [];
        box.appendChild(h('div', { className: 'hint' }, '맵을 잠시 떠나 마주 보고 카드만 내는 대전을 합니다 (이동·사거리 없음). 끝나면 제자리로 돌아와 다음 명령으로 이어집니다 (지면 게임 오버). 대전은 "대전·진행" 탭에서 만듭니다.'));
        if (!P.duels.length) box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '아직 만든 대전이 없습니다.'));
        box.appendChild(h('div', { className: 'chips' }, P.duels.map(d => h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: c.pool.includes(d.id), onchange: (e) => { const i = c.pool.indexOf(d.id); if (e.target.checked && i < 0) c.pool.push(d.id); else if (!e.target.checked && i >= 0) c.pool.splice(i, 1); draw(); } }), d.name))));
        if (c.pool.length > 1) row('여럿일 때', U.chk(c, 'pick', '플레이어가 상대를 고른다 (끄면 무작위로 하나)'), c.pick ? U.txt(c, 'text', { ph: '누구와 겨룰까?' }) : '');
        row('이기면 켤 스위치', U.txt(c, 'sw', { ph: '(없음)', cls: ' ' }));
      } else if (c.c === 'shop') {
        row('이름', U.txt(c, 'name', { ph: '(이벤트 이름)' }));
        c.goods.forEach((gd, i) => box.appendChild(h('div', { className: 'bar', style: 'margin-bottom:2px' }, U.sel(gd, 'kind', [['item', '아이템'], ['card', '카드']], { after: () => { gd.id = ''; draw(); } }), U.pick(gd, 'id', gd.kind === 'card' ? P.cards : P.items), '금', U.num(gd, 'price', { min: 0 }), U.btn('✕', () => { c.goods.splice(i, 1); draw(); }, 'mini bad'))));
        box.appendChild(U.btn('+ 물건', () => { c.goods.push({ kind: 'item', id: P.items[0] ? P.items[0].id : '', price: 10, stock: 0 }); draw(); }, 'mini'));
        row('', U.chk(c, 'buys', '손님의 물건도 사 준다'), h('span', { className: 'lbl' }, '체력 회복 값'), U.num(c, 'healPrice', { min: 0, blank: true, ph: '없음' }));
      } else if (c.c === 'common') row('공통 이벤트', U.pick(c, 'k', P.commonEvents), U.btn('공통 이벤트 관리…', () => CE.commonEvents(), 'mini'));
      else if (c.c === 'comment') box.appendChild(U.txt(c, 'text', { area: true, rows: 3, ph: '메모 (게임에는 아무 일도 하지 않습니다)' }));
      else { c.a = c.c; const r = h('div', { className: 'bar' }, h('b', null, (CE.EV_CMDS.find(q => q[0] === c.c) || ['', c.c])[1] + ' ')); M.actFields(P, c, r, draw); box.appendChild(r); }
    };
    draw();
    U.modal((CE.EV_CMDS.find(q => q[0] === c.c) || ['', '명령'])[1], box, [['확인', null, 'pri']], { sticky: true, onClose: () => { ed.touch(); done(); } });
  }
  // 명령 목록 (들여쓰기된 줄들). redraw: 목록이 바뀌면 다시 그리는 함수
  function listView(P, list, redraw) {
    const box = h('div', { className: 'cmdlist' });
    const walk = (l, depth) => {
      const pad = 'padding-left:' + (6 + depth * 18) + 'px';
      l.forEach((c, i) => {
        const edit = () => editCmd(P, c, redraw);
        box.appendChild(h('div', { className: 'cmd' + (c.c === 'comment' ? ' note' : ''), style: pad, ondblclick: edit, title: '두 번 누르면 고칩니다' }, h('span', { className: 'dia' }, '◆'), h('span', { className: 'tx' }, CE.cmdText(P, c)),
          h('span', { className: 'ops' }, NOPARAM.includes(c.c) ? '' : U.btn('✎', edit, 'mini', '고치기'), U.btn('▲', () => { if (i) { l.splice(i - 1, 0, l.splice(i, 1)[0]); ed.touch(); redraw(); } }, 'mini'), U.btn('▼', () => { if (i < l.length - 1) { l.splice(i + 1, 0, l.splice(i, 1)[0]); ed.touch(); redraw(); } }, 'mini'),
            U.btn('＋', () => pickCmd(P, (n, pasted) => { l.splice(i, 0, n); ed.touch(); if (pasted) redraw(); else editCmd(P, n, redraw); }), 'mini', '이 줄 위에 명령 넣기'), U.btn('복사', () => { clip = clone(c); U.status('명령을 복사했습니다. "명령 추가" 창 아래의 "붙이기"로 넣습니다.', 'ok'); }, 'mini', '복사'),
            U.btn('✕', () => { l.splice(i, 1); ed.touch(); redraw(); }, 'mini bad'))));
        const sub = (label, kids) => { box.appendChild(h('div', { className: 'cmd br', style: pad }, '： ' + label)); walk(kids, depth + 1); };
        if (c.c === 'if') { sub('맞으면', c.then = c.then || []); sub('아니면', c.else = c.else || []); box.appendChild(h('div', { className: 'cmd br', style: pad }, '： 분기 끝')); }
        else if (c.c === 'choice') { (c.options || []).forEach(op => sub('[' + op.label + '] 을(를) 골랐을 때', op.list = op.list || [])); box.appendChild(h('div', { className: 'cmd br', style: pad }, '： 선택지 끝')); }
        else if (c.c === 'loop') { sub('되풀이할 것', c.list = c.list || []); box.appendChild(h('div', { className: 'cmd br', style: pad }, '： 위로 돌아가 되풀이 ("되풀이 그만"을 만나면 나옴)')); }
      });
      box.appendChild(h('div', { className: 'cmd add', style: pad, onclick: () => pickCmd(P, (n, pasted) => { l.push(n); ed.touch(); if (pasted) redraw(); else editCmd(P, n, redraw); }) }, '◆ + 명령 추가'));
    };
    walk(list, 0);
    return box;
  }
  CE.cmdListView = listView;

  /* ---------- 이벤트 편집 창 ---------- */
  CE.eventEditor = function (P, map, o) {
    o.pages = o.pages && o.pages.length ? o.pages : [newPage()];
    let pi = 0;
    const box = h('div', { style: 'width:1060px;max-width:92vw' }), M = CE.mapEdit;
    const draw = () => {
      box.textContent = '';
      pi = Math.min(pi, o.pages.length - 1);
      const pg = o.pages[pi]; pg.cond = pg.cond || {}; pg.list = pg.list || [];
      box.appendChild(h('div', { className: 'bar' }, '이름 ', U.txt(o, 'name', { cls: ' ', attrs: { style: 'width:200px' } }), h('span', { className: 'hint' }, '위치 ' + o.x + ', ' + o.y + ' · ' + map.name), h('span', { className: 'grow' }),
        o.pages.map((q, k) => U.btn((k + 1) + '쪽', () => { pi = k; draw(); }, k === pi ? 'on' : '')),
        U.btn('+ 새 쪽', () => { o.pages.splice(pi + 1, 0, newPage({ sprite: pg.sprite })); pi++; ed.touch(); draw(); }, 'mini'), U.btn('쪽 복사', () => { o.pages.splice(pi + 1, 0, clone(pg)); pi++; ed.touch(); draw(); }, 'mini'),
        U.btn('쪽 삭제', () => { if (o.pages.length > 1) { o.pages.splice(pi, 1); ed.touch(); draw(); } }, 'mini bad')));
      const left = h('div', { style: 'width:330px;flex:none' }), right = h('div', { style: 'flex:1;min-width:0' });
      const c = pg.cond;
      left.appendChild(h('h3', null, '이 쪽이 쓰이는 조건'));
      left.appendChild(U.row('스위치', M.swInput(P, c, 'sw1')));
      left.appendChild(U.row('스위치', M.swInput(P, c, 'sw2')));
      left.appendChild(U.row('변수', U.txt(c, 'v', { ph: '변수 이름', cls: ' ', attrs: { style: 'width:110px' } }), '≥', U.num(c, 'vn', { attrs: { style: 'width:60px' } })));
      left.appendChild(U.row('셀프 스위치', U.sel(c, 'self', [['', '(안 봄)'], ['A', 'A 가 켜져 있으면'], ['B', 'B 가 켜져 있으면'], ['C', 'C 가 켜져 있으면'], ['D', 'D 가 켜져 있으면']])));
      left.appendChild(U.row('아이템', U.pick(c, 'item', P.items, { none: '(안 봄)' })));
      left.appendChild(h('div', { className: 'bar' }, M.condEdit(P, { cond: c.more || (c.more = { t: 'none', k: '' }) }, draw)));
      left.appendChild(h('div', { className: 'hint' }, '적어 둔 조건이 모두 맞아야 합니다. 맞는 쪽이 여럿이면 가장 뒤쪽이 쓰이고, 하나도 없으면 이벤트가 맵에 나타나지 않습니다.'));
      left.appendChild(h('h3', null, '모습'));
      left.appendChild(U.row('그림', U.spritePick(pg, 'sprite', { cat: 'char' }), U.sel(pg, 'dir', [[2, '아래를 봄'], [0, '위를 봄'], [3, '왼쪽을 봄'], [1, '오른쪽을 봄']], { num: true })));
      left.appendChild(U.row('크기', '한 칸 =', U.num(pg, 'unit', { min: 4, max: 256, blank: true, ph: '자동', attrs: { style: 'width:54px' } }), '픽셀 ×', U.num(pg, 'scale', { min: 0.25, max: 6, step: 0.25, blank: true, ph: '1', attrs: { style: 'width:50px' } })));
      left.appendChild(h('div', { className: 'hint' }, '그림을 비우면 보이지 않는 이벤트입니다 (발판, 장소 이동, 자동 진행).'));
      left.appendChild(h('h3', null, '스스로 움직이기'));
      left.appendChild(U.row('방식', U.sel(pg, 'move', CE.EV_MOVES, { after: draw }), pg.move ? [h('span', { className: 'lbl' }, '잦기'), U.sel(pg, 'freq', [[1, '아주 가끔'], [2, '가끔'], [3, '보통'], [4, '자주'], [5, '아주 자주']], { num: true })] : ''));
      left.appendChild(h('div', { className: 'row' }, U.chk(pg, 'through', '벽·캐릭터를 뚫고 지나간다'), U.chk(pg, 'dirFix', '말을 걸어도 돌아보지 않는다')));
      left.appendChild(h('h3', null, '놓이는 높이'));
      left.appendChild(U.row('', U.sel(pg, 'prio', CE.EV_PRIOS)));
      right.appendChild(h('h3', null, '시작 조건 (언제 실행되나)'));
      right.appendChild(U.row('', U.sel(pg, 'trigger', CE.EV_TRIGGERS, { after: draw })));
      right.appendChild(h('div', { className: 'hint' }, { action: '주인공이 부딪히거나, 바라보고 결정 키(Enter·Space·Z)를 누르면 실행됩니다.', touch: '주인공이 이 칸을 밟으면(같은 높이면 부딪히면) 실행됩니다.', etouch: '이 이벤트가 움직이다가 주인공에게 닿으면 실행됩니다. 쫓아오는 것에 씁니다.',
        auto: '이 쪽이 켜지는 순간 한 번 실행되고, 끝날 때까지 주인공을 조작할 수 없습니다. 컷신에 씁니다. 다시 실행되지 않게 하려면 끝에서 스위치나 셀프 스위치를 켜 다음 쪽으로 넘기세요.', parallel: '조작을 막지 않고 뒤에서 계속 되풀이합니다. 시간이 흐르면 바뀌는 것, 감시에 씁니다. 안에 "기다리기"를 넣어 두세요.' }[pg.trigger] || ''));
      right.appendChild(h('h3', null, '실행 내용 (' + (pi + 1) + '쪽)'));
      right.appendChild(h('div', { className: 'cmdwrap' }, listView(P, pg.list, draw)));
      right.appendChild(h('div', { className: 'hint' }, '줄을 두 번 누르면 고칩니다. ＋ 는 그 줄 위에 넣기입니다. 조건 분기·선택지·되풀이 안쪽의 "+ 명령 추가"로 갈래마다 다른 명령을 넣습니다.'));
      box.appendChild(h('div', { style: 'display:flex;gap:16px;align-items:flex-start;max-height:70vh;overflow:auto' }, left, right));
    };
    draw();
    U.modal('이벤트 편집', box, [['이 이벤트를 다른 칸에 복사', () => { const n = clone(o); for (let d = 1; d < 40; d++) { const sp = [[d, 0], [0, d], [-d, 0], [0, -d]].map(q => [o.x + q[0], o.y + q[1]]).find(q => q[0] >= 0 && q[1] >= 0 && q[0] < map.w && q[1] < map.h && !map.objects.some(z => z.x === q[0] && z.y === q[1])); if (sp) { n.x = sp[0]; n.y = sp[1]; map.objects.push(n); ed.touch(); U.status('(' + sp[0] + ', ' + sp[1] + ') 칸에 복사했습니다', 'ok'); break; } } return false; }], ['확인', null, 'pri']], { sticky: true, onClose: () => { ed.touch(); ed.render(); } });
  };

  // 공통 이벤트: 여러 이벤트가 불러 쓰는 명령 묶음
  CE.commonEvents = function () {
    const P = ed.P, box = h('div', { style: 'width:860px;max-height:72vh;overflow:auto' });
    let cur = P.commonEvents[0] || null;
    const draw = () => {
      box.textContent = '';
      box.appendChild(h('div', { className: 'bar' }, P.commonEvents.map(ce => U.btn(ce.name, () => { cur = ce; draw(); }, cur === ce ? 'on' : '')), U.btn('+ 공통 이벤트', () => { cur = { id: CE.uid('ce'), name: '공통 이벤트 ' + (P.commonEvents.length + 1), list: [] }; P.commonEvents.push(cur); ed.touch(); draw(); }, 'pri')));
      if (!cur) return box.appendChild(h('div', { className: 'hint' }, '여러 이벤트에서 똑같이 쓰는 명령 묶음(예: 함정에 걸렸을 때의 연출, 여관 주인의 인사)을 한 번만 만들어 두고 "공통 이벤트 부르기" 명령으로 불러 씁니다. 코드에서는 api.commonEvent("id").'));
      box.appendChild(U.row('이름', U.txt(cur, 'name', { attrs: { onchange: draw } }), U.btn('삭제', () => { P.commonEvents.splice(P.commonEvents.indexOf(cur), 1); cur = P.commonEvents[0] || null; ed.touch(); draw(); }, 'mini bad'), h('span', { className: 'hint' }, 'id: ' + cur.id)));
      box.appendChild(h('div', { className: 'cmdwrap' }, listView(P, cur.list, draw)));
    };
    draw();
    U.modal('공통 이벤트', box, [['닫기']], { sticky: true, onClose: () => ed.render() });
  };
})();
