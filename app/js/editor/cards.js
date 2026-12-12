/* 카드 탭: 카드(등급별·폴더별, 수치·문구·효과·범위·키워드·강화), 인챈트, 조합법 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const view = { by: 'rarity', q: '', closed: {}, sub: 'card' };
  const EFFECTS = [['damage', '피해'], ['block', '방어 얻기'], ['heal', '회복'], ['status', '기믹·상태 부여'], ['move', '고른 칸으로 이동'], ['push', '밀어내기'],
    ['pull', '끌어당기기'], ['draw', '카드 뽑기'], ['energy', '행동력 얻기'], ['mind', '정신력 회복'], ['trap', '설치 (덫·포탑·장애물·토템)'], ['summon', '소환'], ['sacrifice', '내 소환수 바치기'], ['cleanse', '기믹 모두 지우기'],
    ['light', '불빛 얻기 (전투 방식 "어둠")'], ['charm', '유혹 (전투 방식 "유혹")']]; // 뒤의 둘은 그 전투 방식이 걸린 전투에서만 뜻이 있다 (runtime/modes.js)
  const PER = [['', '그대로'], ['summons', '× 내 소환수 수'], ['sac', '× 방금 바친 수'], ['hand', '× 손패 장수'], ['traps', '× 내 설치물 수'], ['lost', '× 잃은 체력 5마다']];
  const TARGETS = {
    damage: [['foes', '범위 안의 적'], ['all', '범위 안의 모두'], ['self', '자신 (자해)']],
    heal: [['self', '자신'], ['allies', '범위 안의 아군'], ['summons', '내 소환수 모두']],
    block: [['self', '자신'], ['allies', '범위 안의 아군'], ['summons', '내 소환수 모두']],
    status: [['foes', '범위 안의 적'], ['self', '자신'], ['allies', '범위 안의 아군'], ['summons', '내 소환수 모두']],
    cleanse: [['self', '자신'], ['allies', '범위 안의 아군'], ['foes', '범위 안의 적']],
    charm: [['foes', '범위 안의 적']]
  };
  const NOTE = { pull: '범위 안의 적을 내 쪽으로', sacrifice: '범위 안의 내 소환수 (수치는 쓰지 않음)', push: '범위 안의 적 (낭떠러지로 밀면 추락 피해)', move: '빈 칸만 고를 수 있음', draw: '자신', energy: '자신', light: '우리 쪽 불빛 (어둠 방식에서만)', trap: '범위의 칸마다 (수치 = 위력)', summon: '범위의 빈 칸에 (수치 = 머무는 턴, 0이면 계속)' };
  const TYPES = Object.entries(CE.TYPE_NAMES);

  // 효과 목록 편집표. o.values 가 있으면 카드 수치 이름을 고르고, 없으면 숫자(n)를 직접 넣는다. o.types 로 종류를 줄일 수 있다.
  CE.effectTable = function (P, list, o) {
    o = o || {};
    const types = o.types ? EFFECTS.filter(t => o.types.includes(t[0])) : EFFECTS;
    const rer = { after: () => ed.render() }, aft = { after: o.after };
    const box = h('div'), t = h('table', { className: 't', style: 'width:auto' });
    list.forEach((e, i) => {
      // 고른 대상이 없으면 첫 번째 것으로 채운다
      if (e.type === 'status' && !CE.byId(P.statuses, e.status) && P.statuses[0]) e.status = P.statuses[0].id;
      if (e.type === 'trap' && !CE.byId(P.traps, e.trap) && P.traps[0]) e.trap = P.traps[0].id;
      if (e.type === 'summon' && !CE.byId(P.chars, e.char)) e.char = (P.chars.find(c => c.side === 'summon') || P.chars.find(c => c.side !== 'player') || {}).id || '';
      // 그 종류가 쓰지 않는 값은 남겨 두지 않는다 (예: 피해 효과에 기믹 id 가 붙어 다니지 않게)
      if (e.type !== 'status') delete e.status; if (e.type !== 'trap') delete e.trap; if (e.type !== 'summon') delete e.char;
      const cells = [h('td', null, U.sel(e, 'type', types, rer))];
      if (e.type === 'move' || e.type === 'sacrifice' || e.type === 'cleanse') cells.push(h('td'));
      else if (o.values) cells.push(h('td', null, o.values.length ? U.sel(e, 'value', o.values.map(v => [v.k, v.k + ' (' + v.v + ')']), aft) : h('span', { className: 'hint' }, '수치를 먼저 추가')));
      else cells.push(h('td', null, U.num(e, 'n', { min: 0, after: o.after })));
      if (e.type === 'status') cells.push(h('td', null, U.sel(e, 'status', P.statuses.map(s => [s.id, s.name]), aft)));
      else if (e.type === 'trap') cells.push(h('td', null, U.sel(e, 'trap', P.traps.map(s => [s.id, s.name]), aft)));
      else if (e.type === 'summon') cells.push(h('td', null, U.sel(e, 'char', P.chars.filter(c => c.side !== 'player').map(s => [s.id, s.name]), aft)));
      else cells.push(h('td'));
      if (TARGETS[e.type] && !o.noTarget) { if (!TARGETS[e.type].some(p => p[0] === e.target)) e.target = TARGETS[e.type][0][0]; cells.push(h('td', null, U.sel(e, 'target', TARGETS[e.type], aft))); }
      else cells.push(h('td', { className: 'hint' }, o.noTarget ? '' : (NOTE[e.type] || '')));
      cells.push(h('td', null, o.values && !['move', 'sacrifice', 'cleanse'].includes(e.type) ? U.sel(e, 'per', PER, aft) : ''));
      cells.push(h('td', null, U.btn('▲', () => { if (i) { list.splice(i - 1, 0, list.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'), U.btn('✕', () => { list.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad')));
      t.appendChild(h('tr', null, cells));
    });
    box.appendChild(t);
    box.appendChild(U.btn('+ 효과 추가', () => {
      const first = types[0][0];
      list.push({ type: first, value: o.values && o.values[0] ? o.values[0].k : 0, n: 1, target: TARGETS[first] ? TARGETS[first][0][0] : '' }); // 기믹·덫·소환 대상은 그 종류를 골랐을 때 채워진다
      ed.touch(); ed.render();
    }, 'mini'));
    return box;
  };

  function newCard(rarity, folder) {
    const P = ed.P;
    const c = { id: CE.uid('c'), name: '새 카드', rarity: rarity || P.rarities[0].id, folder: folder || '기본', type: 'attack', cost: 1, art: '',
      values: [{ k: '피해', v: 5 }], text: '{피해} 피해', effects: [{ type: 'damage', value: '피해', target: 'foes' }], reach: [[0, -1], [1, 0], [0, 1], [-1, 0]], area: [[0, 0]], rotate: true, effect: '', script: '', reward: true, keywords: [], upgrade: {}, maxLv: 3 };
    P.cards.push(c); ed.sel.card = c.id; view.sub = 'card'; ed.touch(); ed.render();
  }

  function rarityManager() {
    const P = ed.P, box = h('div', { style: 'width:600px' });
    const draw = () => {
      box.textContent = '';
      box.appendChild(h('div', { className: 'hint' }, '등급마다 쓸 카드 디자인을 고를 수 있습니다 (디자인은 카드 탭의 "카드 디자인"에서 만듭니다). 등급마다 카드 파일이 "카드/<등급 이름>/" 폴더에 따로 저장됩니다. 확률은 전투 보상에 나올 가중치입니다.'));
      const t = h('table', { className: 't' });
      P.rarities.forEach((r, i) => {
        const used = P.cards.filter(c => c.rarity === r.id).length;
        t.appendChild(h('tr', null,
          h('td', null, U.col(r, 'color')), h('td', null, U.txt(r, 'name', { cls: ' ' })),
          h('td', null, '확률 ', U.num(r, 'weight', { min: 0 })), h('td', { style: 'color:var(--dim)' }, '틀: ' + ((CE.byId(P.cardStyles, r.style) || {}).name || '기본')), h('td', { style: 'color:var(--dim)' }, used + '장'),
          h('td', null, U.btn('▲', () => { if (i) { P.rarities.splice(i - 1, 0, P.rarities.splice(i, 1)[0]); ed.touch(); draw(); } }, 'mini'),
            U.btn('삭제', () => { if (used) return U.status('이 등급을 쓰는 카드가 ' + used + '장 있어서 지울 수 없습니다', 'bad'); if (P.rarities.length > 1) { P.rarities.splice(i, 1); ed.touch(); draw(); } }, 'mini bad'))));
      });
      box.appendChild(t);
      box.appendChild(U.btn('+ 등급 추가', () => { P.rarities.push({ id: CE.uid('r'), name: '새 등급', color: '#7dd3a8', weight: 10 }); ed.touch(); draw(); }));
    };
    draw();
    U.modal('등급 관리', box, [['닫기']], { onClose: () => ed.render() });
  }

  function list(P) {
    const colEl = h('div', { className: 'col list' });
    const subBtn = (k, label) => U.btn(label, () => { view.sub = k; ed.render(); }, view.sub === k ? 'on' : '');
    colEl.appendChild(h('div', { className: 'bar' }, subBtn('card', '카드 ' + P.cards.length), subBtn('ench', '인챈트 ' + P.enchants.length), subBtn('recipe', '조합법 ' + P.recipes.length)));
    colEl.appendChild(h('div', { className: 'bar' }, subBtn('style', '카드 디자인 ' + P.cardStyles.length), subBtn('size', '카드 크기·화면'), subBtn('reward', '보상 규칙 ' + P.rewardRules.length)));
    if (view.sub === 'style') { CE.cardStyleList(P, colEl); return colEl; }
    if (view.sub === 'size') { CE.cardSizeList(P, colEl); return colEl; }
    if (view.sub === 'reward') { CE.rewardList(P, colEl); return colEl; }
    if (view.sub === 'ench') {
      colEl.appendChild(h('div', { className: 'bar' }, U.btn('+ 인챈트', () => { const e = { id: CE.uid('en'), name: '새 인챈트', color: '#c77dff', desc: '', key: '', add: 1, cost: 0, max: 0, effects: [], keywords: [] }; P.enchants.push(e); ed.sel.ench = e.id; ed.touch(); ed.render(); }, 'pri')));
      P.enchants.forEach(e => colEl.appendChild(U.item(ed.sel.ench === e.id, () => { ed.sel.ench = e.id; ed.render(); }, h('span', { style: 'color:' + (e.color || '#c77dff') }, '◆'), e.name, h('span', { className: 'sub' }, e.desc || ''))));
      colEl.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '인챈트는 카드 한 장에 여러 개 겹쳐 붙일 수 있는 강화입니다. 게임에서는 "인챈트 주문서" 아이템을 얻어 덱 화면에서 붙입니다. 카드당 붙일 수 있는 개수는 화면 탭의 "인챈트 칸"에서 정합니다.'));
      return colEl;
    }
    if (view.sub === 'recipe') {
      colEl.appendChild(h('div', { className: 'hint' }, '게임의 덱 화면에서 카드 두 장을 합성합니다. 조합법에 있는 짝이면 결과 카드가 되고, 아니면 바탕 카드의 주 수치(첫 번째 수치)만 조금 오릅니다. 재료 카드는 어느 쪽이든 사라집니다.'));
      return colEl;
    }
    colEl.appendChild(h('div', { className: 'bar' }, U.btn('+ 카드', () => newCard(), 'pri'), U.btn('등급 관리', rarityManager)));
    colEl.appendChild(h('div', { className: 'bar' },
      U.btn('등급별', () => { view.by = 'rarity'; ed.render(); }, 'mini' + (view.by === 'rarity' ? ' on' : '')),
      U.btn('폴더별', () => { view.by = 'folder'; ed.render(); }, 'mini' + (view.by === 'folder' ? ' on' : '')),
      h('input', { type: 'text', className: 'grow', placeholder: '찾기', value: view.q, oninput: (e) => { view.q = e.target.value; drawGroups(); } })));
    const groupsEl = h('div');
    colEl.appendChild(groupsEl);
    function drawGroups() {
      groupsEl.textContent = '';
      const cards = P.cards.filter(c => !view.q || (c.name + c.text).includes(view.q));
      const groups = view.by === 'rarity'
        ? P.rarities.map(r => ({ key: r.id, name: r.name, color: r.color, cards: cards.filter(c => c.rarity === r.id), add: () => newCard(r.id) }))
        : [...new Set(P.cards.map(c => c.folder || '기본'))].sort().map(f => ({ key: 'f:' + f, name: '📁 ' + f, cards: cards.filter(c => (c.folder || '기본') === f), add: () => newCard(null, f) }));
      const lost = cards.filter(c => !CE.byId(P.rarities, c.rarity));
      if (view.by === 'rarity' && lost.length) groups.push({ key: '?', name: '등급 없음', color: '#888', cards: lost });
      groups.forEach(gp => {
        const open = !view.closed[gp.key];
        const box = h('div', { className: 'group' },
          h('div', { className: 'gh', onclick: () => { view.closed[gp.key] = open; drawGroups(); } },
            open ? '▾' : '▸', gp.color && h('span', { className: 'dot', style: 'background:' + gp.color }), h('b', { style: gp.color ? 'color:' + gp.color : '' }, gp.name), ' ' + gp.cards.length + '장',
            gp.add && h('span', { style: 'margin-left:auto' }, U.btn('+', (e) => { e.stopPropagation(); gp.add(); }, 'mini', '여기에 카드 추가'))));
        if (open) gp.cards.forEach(c => {
          const r = CE.byId(P.rarities, c.rarity);
          box.appendChild(U.item(ed.sel.card === c.id, () => { ed.sel.card = c.id; ed.render(); },
            U.thumb(CE.byId(P.sprites, c.art), 20), h('span', { style: view.by === 'folder' && r ? 'color:' + r.color : '' }, c.name),
            h('span', { className: 'sub' }, (CE.TYPE_NAMES[c.type] || '') + ' ' + (c.cost || 0))));
        });
        groupsEl.appendChild(box);
      });
    }
    drawGroups();
    return colEl;
  }

  function form(P, c) {
    const f = h('div', { className: 'col form' });
    const prev = h('canvas', { width: 84 * 3, height: 116 * 3 });
    const mini = h('canvas', { width: 9 * 14, height: 9 * 14 });
    const upd = () => {
      // 게임과 똑같이: 설정한 카드 크기(V.CW × V.CH)를 3배 해상도로 바로 그린다 (예전에는 84×116 으로 작게 그린 것을 늘려서 흐렸고 카드 크기 설정도 반영되지 않았다)
      const V = CE.VIEW, k = 3, x = prev.getContext('2d'), img = CE.cardImage(P, c, {}, k); // 둘레 여백(CE.CARD_PAD)까지 보여 준다 — 틀 밖으로 튀어나온 코스트 보석이 잘리지 않게
      if (prev.width !== img.width || prev.height !== img.height) { prev.width = img.width; prev.height = img.height; }
      prev.style.width = Math.round(img.width / k * 1.5) + 'px';
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, prev.width, prev.height); x.imageSmoothingEnabled = false;
      x.drawImage(img, 0, 0);
      const m = mini.getContext('2d');
      m.fillStyle = '#101218'; m.fillRect(0, 0, mini.width, mini.height);
      CE.drawRangeMini(m, c, 0, 0, 14);
    };
    ed.onFont = upd;
    const o = { after: upd }, rer = { after: () => ed.render() };

    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '카드 편집'), h('span', { className: 'grow' }),
      U.btn('복제', () => { const n = JSON.parse(JSON.stringify(c)); n.id = CE.uid('c'); n.name += ' 복사'; P.cards.push(n); ed.sel.card = n.id; ed.touch(); ed.render(); }),
      U.btn('삭제', async () => {
        const users = P.chars.filter(ch => (ch.deck || []).some(d => d.card === c.id)).map(ch => ch.name);
        if (!await U.sure('"' + c.name + '" 카드를 지울까요?' + (users.length ? ' (덱에서 쓰는 캐릭터: ' + users.join(', ') + ')' : ''))) return;
        P.cards.splice(P.cards.indexOf(c), 1); P.chars.forEach(ch => { ch.deck = (ch.deck || []).filter(d => d.card !== c.id); });
        P.recipes = P.recipes.filter(r => r.rule || (r.a !== c.id && r.b !== c.id && r.c !== c.id && r.result !== c.id));
        ed.sel.card = null; ed.touch(); ed.render();
      }, 'bad')));

    f.appendChild(h('h3', null, '기본'));
    f.appendChild(U.row('이름', U.txt(c, 'name', { after: upd, attrs: { onchange: () => { if (!String(c.name || '').trim()) { c.name = '이름 없는 카드'; ed.touch(); U.status('카드 이름은 비울 수 없습니다', 'bad'); } ed.render(); } } })));
    const folders = h('datalist', { id: 'folders' }, [...new Set(P.cards.map(k => k.folder || '기본'))].map(v => h('option', { value: v })));
    f.appendChild(U.row('등급', U.sel(c, 'rarity', P.rarities.map(r => [r.id, r.name]), rer), h('span', { className: 'lbl' }, '폴더'), U.txt(c, 'folder', { attrs: { list: 'folders', onchange: () => ed.render() } }), folders));
    f.appendChild(U.row('종류', U.sel(c, 'type', TYPES, { after: () => {
      // 막 만든 카드(기본 "피해 5" 그대로)의 종류를 바꾸면 그 종류에 맞는 기본 효과·문구로 바꿔 준다 (예전에는 "방어" 카드가 "5 피해"로 남았다). 손댄 카드는 건드리지 않는다
      const fresh = c.values.length === 1 && c.values[0].k === '피해' && c.text === '{피해} 피해' && c.effects.length === 1 && c.effects[0].type === 'damage' && c.effects[0].value === '피해' && !c.script;
      const v = c.values[0] && c.values[0].v;
      if (fresh && c.type === 'guard') { c.values = [{ k: '방어', v }]; c.text = '방어 {방어}을 얻는다'; c.effects = [{ type: 'block', value: '방어', target: 'self' }]; c.reach = [[0, 0]]; c.area = [[0, 0]]; }
      if (fresh && c.type === 'skill') { c.values = [{ k: '회복', v }]; c.text = '체력 {회복} 회복'; c.effects = [{ type: 'heal', value: '회복', target: 'self' }]; c.reach = [[0, 0]]; c.area = [[0, 0]]; }
      ed.render();
    } }), h('span', { className: 'lbl' }, '코스트'), U.num(c, 'cost', { min: 0, max: 9, after: () => { c.cost = Math.round(Number(c.cost) || 0); upd(); }, attrs: { onblur: (e) => { e.target.value = c.cost; } } }), // 코스트는 정수만
      U.chk(c, 'reward', '전투 보상에 나옴', { def: true })));
    f.appendChild(U.row('디자인', U.pick(c, 'style', P.cardStyles, { none: '(등급·기본 디자인을 따름)', after: upd }), U.btn('디자인 고치기', () => { const st = CE.byId(P.cardStyles, c.style) || CE.byId(P.cardStyles, (CE.byId(P.rarities, c.rarity) || {}).style) || CE.byId(P.cardStyles, P.settings.cardStyle); if (st) ed.sel.cstyle = st.id; view.sub = 'style'; ed.render(); }, 'mini', '이 카드에 쓰이는 디자인(틀)을 고치러 갑니다. 없으면 새로 만드세요')));
    f.appendChild(U.row('그림', U.spritePick(c, 'art', { cat: 'card' }), P.elements.length ? [h('span', { className: 'lbl' }, '속성'), U.pick(c, 'element', P.elements, { none: '(쓰는 캐릭터의 속성)' })] : null));
    const kw = (k) => h('label', { className: 'chk', title: CE.KEYWORDS[k][1] }, h('input', { type: 'checkbox', checked: c.keywords.includes(k), onchange: (e) => { c.keywords = c.keywords.filter(z => z !== k); if (e.target.checked) c.keywords.push(k); ed.touch(); upd(); } }), CE.KEYWORDS[k][0]);
    f.appendChild(U.row('키워드', Object.keys(CE.KEYWORDS).map(kw), h('span', { className: 'lbl', title: '이번 턴에 이미 다른 카드를 쓴 뒤라면 주 수치에 더해지는 값. 0이면 없음' }, '연계 +'), U.num(c, 'combo', { min: 0, max: 99, after: upd })));

    // 수치
    f.appendChild(h('h3', null, '수치'));
    f.appendChild(h('div', { className: 'hint' }, '수치에 이름을 붙이고, 능력 문구 안에서 {이름} 을 쓰면 그 자리에 숫자가 들어갑니다. 첫 번째 수치가 "주 수치"입니다 (강화·합성·인챈트가 기본으로 올리는 값).'));
    const vt = h('table', { className: 't', style: 'width:auto' });
    vt.appendChild(h('tr', { className: 'hint' }, h('td', null, '이름'), h('td', null, '값'), h('td', null, '강화 1단계마다 +'), h('td'), h('td')));
    c.values.forEach((v, i) => {
      const nameIn = h('input', { type: 'text', value: v.k, style: 'width:110px', onchange: (e) => {
        const old = v.k, nw = e.target.value.trim().replace(/[{}]/g, '');
        if (!nw || c.values.some(z => z !== v && z.k === nw)) { e.target.value = old; return; }
        v.k = nw; c.text = c.text.split('{' + old + '}').join('{' + nw + '}');
        c.effects.forEach(ef => { if (ef.value === old) ef.value = nw; });
        if (old in c.upgrade) { c.upgrade[nw] = c.upgrade[old]; delete c.upgrade[old]; }
        ed.touch(); ed.render();
      } });
      vt.appendChild(h('tr', null, h('td', null, nameIn), h('td', null, U.num(v, 'v', { after: upd })),
        h('td', null, U.num(c.upgrade, v.k, { blank: true, ph: i === 0 ? '자동 ' + CE.upInc(Object.assign({}, c, { upgrade: {} }), v.k) : '0' })),
        h('td', null, U.btn('문구에 넣기', () => insert('{' + v.k + '}'), 'mini')),
        h('td', null, U.btn('✕', async () => { // 수치를 지우면 그 수치를 쓰던 문구의 {이름}과 효과도 함께 정리한다 (남겨 두면 게임에서 빨간 {이름}과 0짜리 효과가 된다)
          const inText = c.text.includes('{' + v.k + '}'), efs = c.effects.filter(ef => ef.value === v.k);
          if ((inText || efs.length) && !await U.sure('수치 "' + v.k + '"을(를) 지우면 ' + [inText ? '능력 문구의 {' + v.k + '}' : '', efs.length ? '이 수치를 쓰는 효과 ' + efs.length + '개' : ''].filter(Boolean).join('와 ') + '도 함께 지워집니다. 계속할까요?')) return;
          c.values.splice(i, 1); delete c.upgrade[v.k];
          c.text = c.text.split('{' + v.k + '}').join('').replace(/ {2,}/g, ' ');
          c.effects = c.effects.filter(ef => ef.value !== v.k);
          ed.touch(); ed.render();
        }, 'mini bad'))));
    });
    f.appendChild(vt);
    f.appendChild(U.btn('+ 수치 추가', async () => {
      const k = await U.ask('수치 이름', '', '예: 피해, 방어, 회복, 장수');
      if (!k || c.values.some(v => v.k === k)) return;
      c.values.push({ k: k.replace(/[{}]/g, ''), v: 1 }); ed.touch(); ed.render();
    }, 'mini'));
    f.appendChild(U.row('강화·진화', '최대 강화 ', U.num(c, 'maxLv', { min: 0, max: 20 }), h('span', { className: 'lbl', title: '끝까지 강화한 뒤 금을 내고 이 카드로 바꿀 수 있습니다' }, '끝까지 강화하면 진화 →'), U.pick(c, 'evolve', P.cards.filter(k => k !== c))));

    // 능력 문구
    f.appendChild(h('h3', null, '능력 문구'));
    const ta = U.txt(c, 'text', { area: true, rows: 3, after: upd });
    function insert(s) {
      const a = ta.selectionStart == null ? ta.value.length : ta.selectionStart, b = ta.selectionEnd == null ? a : ta.selectionEnd;
      ta.value = ta.value.slice(0, a) + s + ta.value.slice(b); c.text = ta.value; ta.focus(); ta.selectionStart = ta.selectionEnd = a + s.length; ed.touch(); upd();
    }
    f.appendChild(ta);
    f.appendChild(h('div', { className: 'chips' }, '넣기: ',
      c.values.map(v => h('span', { className: 'chip', onclick: () => insert('{' + v.k + '}') }, '{' + v.k + '}')),
      (P.glyphs || []).filter(gl => gl.key && gl.key[0] === ':').map(gl => h('span', { className: 'chip', style: 'background:#20303a;border-color:#2f5d73;color:#9fd0ff', onclick: () => insert(gl.key), title: '픽셀 글자' }, gl.key))));

    // 효과
    f.appendChild(h('h3', null, '효과 (위에서부터 차례로 실행)'));
    f.appendChild(CE.effectTable(P, c.effects, { values: c.values, after: upd }));
    f.appendChild(h('div', { className: 'hint' }, '"기믹·상태 부여"로 턴마다 피해·이동할 때 피해·공격할 때 추가 피해 같은 특수 효과를 겁니다. 기믹과 덫은 "이펙트" 탭에서, 소환수는 "캐릭터" 탭에서 만듭니다.'));

    // 범위
    f.appendChild(h('h3', null, '범위'));
    if (CE.cardExtraForm) f.appendChild(CE.cardExtraForm(c)); // 예고 단계·화면 밖 공격 (editor/misc.js)
    const g1 = U.cellGrid(c.reach, { color: '#3f8fc0', after: upd }), g2 = U.cellGrid(c.area, { color: '#ff5a5a', after: upd });
    const preset = (cells) => () => { c.reach.length = 0; cells.forEach(p => c.reach.push(p)); g1.refresh(); ed.touch(); upd(); };
    const dia = (r) => { const out = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.abs(x) + Math.abs(y); if (d && d <= r) out.push([x, y]); } return out; };
    const line = (n) => { const out = []; for (let i = 1; i <= n; i++) out.push([0, -i], [i, 0], [0, i], [-i, 0]); return out; };
    f.appendChild(h('div', { style: 'display:flex;gap:24px;flex-wrap:wrap' },
      h('div', null, h('div', { style: 'color:#7fc4ee' }, '쓸 수 있는 칸 (흰 테두리 = 나)'), g1,
        h('div', { className: 'bar', style: 'margin-top:4px' }, U.btn('자신', preset([[0, 0]]), 'mini'), U.btn('인접', preset(dia(1)), 'mini'), U.btn('직선 3', preset(line(3)), 'mini'), U.btn('거리 3', preset(dia(3)), 'mini'))),
      h('div', null, h('div', { style: 'color:#ff8d8d' }, '맞는 범위 (흰 테두리 = 고른 칸, 위쪽이 앞)'), g2,
        h('div', { style: 'margin-top:4px' }, U.chk(c, 'rotate', '겨눈 방향에 맞춰 회전', { def: true, after: upd })))));
    f.appendChild(U.row('이펙트', U.pick(c, 'effect', P.effects, o)));

    // 카드 코드
    f.appendChild(h('h3', null, '카드 코드 (선택)'));
    f.appendChild(h('div', { className: 'hint' }, '효과 뒤에 실행되는 자바스크립트. ctx.caster, ctx.targets, ctx.cells, ctx.value("이름"), api 를 쓸 수 있습니다. 예: ctx.targets.forEach(t => api.addStatus(t, "st_burn", 1))'));
    f.appendChild(U.txt(c, 'script', { area: true, rows: 3, cls: 'codebox', attrs: { style: 'height:70px;min-height:60px', spellcheck: false } }));

    upd();
    const inRecipes = P.recipes.filter(r => !r.rule && (r.a === c.id || r.b === c.id || r.c === c.id || r.result === c.id)).map(r => [r.a, r.b, r.c].filter(Boolean).map(id => (CE.byId(P.cards, id) || {}).name || '?').join(' + ') + ' → ' + ((CE.byId(P.cards, r.result) || {}).name || '?'));
    const side = h('div', { className: 'col side' }, h('h3', null, '게임에서 보이는 모습'), prev,
      h('h3', null, '범위 미리보기'), mini, h('div', { className: 'hint' }, '파랑: 쓸 수 있는 칸 · 빨강: 위쪽을 겨눴을 때 맞는 범위'),
      h('h3', null, '조합법'), h('div', { className: 'hint' }, inRecipes.length ? inRecipes.join('\n') : '이 카드가 들어간 조합법이 없습니다.'),
      h('h3', null, '저장 위치'), h('div', { className: 'hint', style: 'word-break:break-all' }, '카드/' + CE.Store.clean((CE.byId(P.rarities, c.rarity) || { name: '등급없음' }).name) + '/' + (c.folder && c.folder !== '기본' ? U.fnorm(c.folder) + '/' : '') + CE.Store.clean(c.name) + '.json'),
      h('div', { className: 'hint' }, '폴더는 보상 규칙(깬 방식에 따라 이 폴더의 카드가 더 잘 나옴)과 디자인 한꺼번에 입히기에 쓰입니다.'));
    return [f, side];
  }

  function enchantForm(P, e) {
    const f = h('div', { className: 'col form' });
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '인챈트 편집'), h('span', { className: 'grow' }), U.btn('삭제', async () => {
      if (!await U.sure('"' + e.name + '" 인챈트를 지울까요?')) return;
      P.enchants.splice(P.enchants.indexOf(e), 1); P.items.forEach(it => { if (it.enchant === e.id) it.enchant = ''; }); ed.sel.ench = null; ed.touch(); ed.render();
    }, 'bad')));
    const nd = { onchange: () => ed.render() };
    f.appendChild(U.row('이름', U.txt(e, 'name', { attrs: nd }), U.col(e, 'color')));
    f.appendChild(U.row('설명', U.txt(e, 'desc', { attrs: nd })));
    f.appendChild(h('h3', null, '수치 올리기'));
    f.appendChild(U.row('올릴 수치', U.txt(e, 'key', { ph: '비워 두면 그 카드의 주 수치 (첫 번째 수치)' })));
    f.appendChild(U.row('더하는 값', U.num(e, 'add', { min: -99, max: 99 }), h('span', { className: 'lbl' }, '코스트 변화'), U.num(e, 'cost', { min: -9, max: 9 }),
      h('span', { className: 'lbl', title: '같은 인챈트를 한 카드에 몇 번까지 겹칠 수 있나. 0이면 제한 없음' }, '겹치기 한도'), U.num(e, 'max', { min: 0, max: 99 })));
    const kw = (k) => h('label', { className: 'chk', title: CE.KEYWORDS[k][1] }, h('input', { type: 'checkbox', checked: e.keywords.includes(k), onchange: (ev) => { e.keywords = e.keywords.filter(z => z !== k); if (ev.target.checked) e.keywords.push(k); ed.touch(); } }), CE.KEYWORDS[k][0]);
    f.appendChild(U.row('키워드 부여', Object.keys(CE.KEYWORDS).map(kw)));
    f.appendChild(U.row('윗단계', U.pick(e, 'upgradeTo', P.enchants.filter(x => x !== e)), h('span', { className: 'lbl' }, '주문서'), U.num(e, 'need', { min: 2, max: 9, ph: '2' }), h('span', { className: 'hint' }, '장을 가방에서 합치면 윗단계 주문서 1장 (윗단계에도 주문서 아이템이 있어야 함)')));
    f.appendChild(h('h3', null, '추가 효과 (카드를 쓸 때 카드 효과 뒤에 함께 실행)'));
    f.appendChild(CE.effectTable(P, e.effects, { types: ['damage', 'block', 'heal', 'status', 'draw', 'energy', 'push'] }));
    f.appendChild(h('div', { className: 'hint' }, '추가 효과는 그 카드의 범위를 그대로 씁니다. 숫자는 고정값입니다.'));
    const items = P.items.filter(it => it.kind === 'enchant' && it.enchant === e.id);
    const side = h('div', { className: 'col side' }, h('h3', null, '얻는 방법'),
      h('div', { className: 'hint' }, items.length ? '이 인챈트를 주는 아이템: ' + items.map(it => it.name).join(', ') : '아직 이 인챈트를 주는 아이템이 없습니다.'),
      U.btn('주문서 아이템 만들기', () => { P.items.push({ id: CE.uid('it'), name: e.name + '의 주문서', icon: (P.sprites.find(s => s.id === 'sp_scroll') || {}).id || '', kind: 'enchant', enchant: e.id, price: 30, desc: e.desc || '' }); ed.touch(); ed.render(); U.status('아이템을 만들었습니다. "아이템·퀘스트" 탭에서 가격을 정하고 상점에 넣으세요.', 'ok'); }, 'mini'),
      h('h3', null, '코드에서'), h('div', { className: 'hint' }, "api.enchant(카드, '" + e.id + "')"));
    return [f, side];
  }

  function recipeForm(P) {
    const f = h('div', { className: 'col form' });
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '조합법'), h('span', { className: 'grow' }),
      U.btn('+ 카드 조합', () => { if (P.cards.length < 2) return U.status('카드를 먼저 만드세요', 'bad'); P.recipes.push({ a: P.cards[0].id, b: P.cards[1].id, c: '', result: P.cards[0].id }); ed.touch(); ed.render(); }, 'pri'),
      U.btn('+ 등급 규칙', () => { P.recipes.push({ rule: true, rarity: P.rarities[0].id, n: 3, resultRarity: (P.rarities[1] || P.rarities[0]).id }); ed.touch(); ed.render(); })));
    const opts = P.cards.map(c => [c.id, c.name + ' (' + ((CE.byId(P.rarities, c.rarity) || {}).name || '?') + ')']), rars = P.rarities.map(r => [r.id, r.name]);
    const del = (i) => U.btn('✕', () => { P.recipes.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad');
    f.appendChild(h('h3', null, '카드 조합 (정해 둔 카드끼리)'));
    const t = h('table', { className: 't', style: 'width:auto' });
    P.recipes.forEach((r, i) => { if (!r.rule) t.appendChild(h('tr', null,
      h('td', null, U.sel(r, 'a', opts)), h('td', null, '+'), h('td', null, U.sel(r, 'b', opts)), h('td', null, '+'), h('td', null, U.sel(r, 'c', [['', '(없음 — 2장 조합)']].concat(opts))),
      h('td', null, '→'), h('td', null, U.sel(r, 'result', opts)), h('td', null, del(i)))); });
    f.appendChild(t);
    f.appendChild(h('h3', null, '등급 규칙 (같은 등급 여러 장 → 윗등급 무작위 1장)'));
    const t2 = h('table', { className: 't', style: 'width:auto' });
    P.recipes.forEach((r, i) => { if (r.rule) t2.appendChild(h('tr', null,
      h('td', null, U.sel(r, 'rarity', rars)), h('td', null, U.sel(r, 'n', [[2, '2장'], [3, '3장']], { num: true })), h('td', null, '→'), h('td', null, U.sel(r, 'resultRarity', rars)), h('td', { className: 'hint' }, '카드 중 무작위 (보상에 나오는 카드만)'), h('td', null, del(i)))); });
    f.appendChild(t2);
    if (!P.recipes.length) f.appendChild(h('div', { className: 'empty' }, '조합법이 없습니다. 지금은 어떤 카드를 합쳐도 바탕 카드의 주 수치만 오릅니다.'));
    f.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '순서는 상관없습니다. 합성은 바탕 1장 + 재료 1~2장입니다. 결과 카드는 바탕 카드에 붙어 있던 인챈트를 물려받습니다. 한 번 성공한 카드 조합은 그 뒤로 결과가 미리 보입니다.'));
    return [f, h('div', { className: 'col side' }, h('h3', null, '틀린 조합일 때'), h('div', { className: 'hint' }, '바탕 카드의 주 수치가 "강화 1단계마다 +" 값 × 재료 수만큼 영구히 오릅니다. 강화 단계와는 따로 쌓입니다.'),
      h('h3', null, '어디서 합성하나'), h('div', { className: 'hint' }, '기본은 게임 메뉴의 덱 화면입니다. "화면·설정" 탭에서 "대장간에서만"을 켜면, NPC 이벤트의 "대장간 열기" 명령으로만 강화·합성·인챈트를 할 수 있습니다.'))];
  }

  CE.cardSubView = (k) => { view.sub = k; ed.tab = 'cards'; ed.render(); }; // 다른 화면에서 카드 탭의 하위 화면으로 건너가기
  ed.tabs.cards = {
    label: '카드',
    render(main, P) {
      main.appendChild(list(P));
      let parts;
      if (view.sub === 'size') parts = CE.cardSizeForm(P);
      else if (view.sub === 'style') {
        const st = CE.byId(P.cardStyles, ed.sel.cstyle) || P.cardStyles[0];
        if (st) { ed.sel.cstyle = st.id; parts = CE.cardStyleForm(P, st); }
      } else if (view.sub === 'reward') {
        const r = CE.byId(P.rewardRules, ed.sel.reward) || P.rewardRules[0];
        if (r) { ed.sel.reward = r.id; parts = CE.rewardForm(P, r); }
      } else if (view.sub === 'ench') {
        const e = CE.byId(P.enchants, ed.sel.ench) || P.enchants[0];
        if (e) { ed.sel.ench = e.id; parts = enchantForm(P, e); }
      } else if (view.sub === 'recipe') parts = recipeForm(P);
      else {
        const c = CE.byId(P.cards, ed.sel.card) || P.cards[0];
        if (c) { ed.sel.card = c.id; parts = form(P, c); }
      }
      if (parts) parts.forEach(e => main.appendChild(e));
      else main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '아직 없습니다. 왼쪽 위의 + 버튼으로 만들어 보세요.')));
    }
  };
  CE.cardsView = view;
})();
