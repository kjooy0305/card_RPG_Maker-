/* 카드 탭: 등급별·폴더별 관리, 수치와 능력 문구, 효과, 범위 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const view = { by: 'rarity', q: '', closed: {} };
  const EFFECTS = [['damage', '피해'], ['block', '방어 얻기'], ['heal', '회복'], ['move', '고른 칸으로 이동'], ['push', '밀어내기'], ['status', '상태 부여'], ['draw', '카드 뽑기'], ['energy', '에너지 얻기']];
  const TYPES = Object.entries(CE.TYPE_NAMES);

  function newCard(rarity, folder) {
    const P = ed.P;
    const c = { id: CE.uid('c'), name: '새 카드', rarity: rarity || P.rarities[0].id, folder: folder || '기본', type: 'attack', cost: 1, art: '',
      values: [{ k: '피해', v: 5 }], text: '{피해} 피해', effects: [{ type: 'damage', value: '피해' }], reach: [[0, -1], [1, 0], [0, 1], [-1, 0]], area: [[0, 0]], rotate: true, effect: '', script: '', reward: true };
    P.cards.push(c); ed.sel.card = c.id; ed.touch(); ed.render();
  }

  function rarityManager() {
    const P = ed.P, box = h('div', { style: 'width:460px' });
    const draw = () => {
      box.textContent = '';
      box.appendChild(h('div', { className: 'hint' }, '등급마다 카드 파일이 "카드/<등급 이름>/" 폴더에 따로 저장됩니다. 확률은 전투 보상에 나올 가중치입니다.'));
      const t = h('table', { className: 't' });
      P.rarities.forEach((r, i) => {
        const used = P.cards.filter(c => c.rarity === r.id).length;
        t.appendChild(h('tr', null,
          h('td', null, U.col(r, 'color')), h('td', null, U.txt(r, 'name', { cls: ' ' })),
          h('td', null, '확률 ', U.num(r, 'weight', { min: 0 })), h('td', { style: 'color:var(--dim)' }, used + '장'),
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
    colEl.appendChild(h('div', { className: 'bar' },
      U.btn('+ 카드', () => newCard(), 'pri'), U.btn('등급 관리', rarityManager)));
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
      const x = prev.getContext('2d'); x.imageSmoothingEnabled = false;
      const tmp = document.createElement('canvas'); tmp.width = 90; tmp.height = 122;
      CE.Text.setGlyphs(P.glyphs);
      CE.drawCard(tmp.getContext('2d'), P, c, 2, 2, {});
      x.clearRect(0, 0, prev.width, prev.height); x.drawImage(tmp, 2, 2, 84, 116, 0, 0, prev.width, prev.height);
      // 범위 미리보기: 위쪽 칸을 겨눴을 때
      const m = mini.getContext('2d'), cs = 14;
      m.fillStyle = '#101218'; m.fillRect(0, 0, mini.width, mini.height);
      const put = (p, colr) => { const i = p[0] + 4, j = p[1] + 4; if (i >= 0 && j >= 0 && i < 9 && j < 9) { m.fillStyle = colr; m.fillRect(i * cs + 1, j * cs + 1, cs - 2, cs - 2); } };
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) put([i, j], '#242736');
      const reach = c.reach.length ? c.reach : [[0, 0]];
      reach.forEach(p => put(p, '#3f8fc0'));
      const pick = reach.find(p => p[0] === 0 && p[1] < 0) || reach[0];
      CE.cardArea(c, 0, 0, pick[0], pick[1], 0).forEach(p => put(p, '#ff5a5a'));
      m.fillStyle = '#fff'; m.fillRect(4 * cs + 4, 4 * cs + 4, cs - 8, cs - 8);
    };
    const o = { after: upd };
    const full = { after: () => { upd(); } };
    const rer = { after: () => ed.render() };

    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '카드 편집'), h('span', { className: 'grow' }),
      U.btn('복제', () => { const n = JSON.parse(JSON.stringify(c)); n.id = CE.uid('c'); n.name += ' 복사'; P.cards.push(n); ed.sel.card = n.id; ed.touch(); ed.render(); }),
      U.btn('삭제', async () => {
        const users = P.chars.filter(ch => (ch.deck || []).some(d => d.card === c.id)).map(ch => ch.name);
        if (!await U.sure('"' + c.name + '" 카드를 지울까요?' + (users.length ? ' (덱에서 쓰는 캐릭터: ' + users.join(', ') + ')' : ''))) return;
        P.cards.splice(P.cards.indexOf(c), 1); P.chars.forEach(ch => { ch.deck = (ch.deck || []).filter(d => d.card !== c.id); });
        ed.sel.card = null; ed.touch(); ed.render();
      }, 'bad')));

    f.appendChild(h('h3', null, '기본'));
    f.appendChild(U.row('이름', U.txt(c, 'name', { after: upd, attrs: { onchange: () => ed.render() } })));
    const folders = h('datalist', { id: 'folders' }, [...new Set(P.cards.map(k => k.folder || '기본'))].map(v => h('option', { value: v })));
    f.appendChild(U.row('등급', U.sel(c, 'rarity', P.rarities.map(r => [r.id, r.name]), rer), h('label', { style: 'width:auto;color:var(--dim)' }, '폴더'), U.txt(c, 'folder', { attrs: { list: 'folders' } }), folders));
    f.appendChild(U.row('종류', U.sel(c, 'type', TYPES, o), h('label', { style: 'width:auto;color:var(--dim)' }, '코스트'), U.num(c, 'cost', { min: 0, max: 9, after: upd }),
      U.chk(c, 'reward', '전투 보상에 나옴', { def: true })));
    f.appendChild(U.row('그림', U.spritePick(c, 'art', { cat: 'card' })));

    // 수치
    f.appendChild(h('h3', null, '수치'));
    f.appendChild(h('div', { className: 'hint' }, '수치에 이름을 붙이고, 능력 문구 안에서 {이름} 을 쓰면 그 자리에 숫자가 들어갑니다. 아래 효과도 같은 수치를 씁니다.'));
    const vt = h('table', { className: 't', style: 'width:auto' });
    c.values.forEach((v, i) => {
      const nameIn = h('input', { type: 'text', value: v.k, style: 'width:110px', onchange: (e) => {
        const old = v.k, nw = e.target.value.trim().replace(/[{}]/g, '');
        if (!nw || c.values.some(z => z !== v && z.k === nw)) { e.target.value = old; return; }
        v.k = nw; c.text = c.text.split('{' + old + '}').join('{' + nw + '}');
        c.effects.forEach(ef => { if (ef.value === old) ef.value = nw; });
        ed.touch(); ed.render();
      } });
      vt.appendChild(h('tr', null, h('td', null, nameIn), h('td', null, U.num(v, 'v', { after: upd })),
        h('td', null, U.btn('문구에 넣기', () => insert('{' + v.k + '}'), 'mini')),
        h('td', null, U.btn('✕', () => { c.values.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
    });
    f.appendChild(vt);
    f.appendChild(U.btn('+ 수치 추가', async () => {
      const k = await U.ask('수치 이름', '', '예: 피해, 방어, 회복, 장수');
      if (!k || c.values.some(v => v.k === k)) return;
      c.values.push({ k: k.replace(/[{}]/g, ''), v: 1 }); ed.touch(); ed.render();
    }, 'mini'));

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
    const valOpts = c.values.map(v => [v.k, v.k + ' (' + v.v + ')']);
    const et = h('table', { className: 't', style: 'width:auto' });
    c.effects.forEach((e, i) => {
      const cells = [h('td', null, U.sel(e, 'type', EFFECTS, rer))];
      if (e.type !== 'move') cells.push(h('td', null, valOpts.length ? U.sel(e, 'value', valOpts, o) : h('span', { className: 'hint' }, '수치를 먼저 추가')));
      else cells.push(h('td', { className: 'hint' }, '빈 칸만 고를 수 있음'));
      if (e.type === 'status') cells.push(h('td', null, U.sel(e, 'status', P.statuses.map(s => [s.id, s.name]), o)), h('td', null, U.sel(e, 'target', [['area', '범위 안의 적'], ['self', '자신']], o)));
      else if (e.type === 'heal') cells.push(h('td', null, U.sel(e, 'target', [['self', '자신'], ['area', '범위 안의 아군']], o)), h('td'));
      else cells.push(h('td', { className: 'hint' }, e.type === 'damage' || e.type === 'push' ? '범위 안의 적' : e.type === 'move' ? '' : '자신'), h('td'));
      cells.push(h('td', null, U.btn('▲', () => { if (i) { c.effects.splice(i - 1, 0, c.effects.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'), U.btn('✕', () => { c.effects.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad')));
      et.appendChild(h('tr', null, cells));
    });
    f.appendChild(et);
    f.appendChild(U.btn('+ 효과 추가', () => {
      c.effects.push({ type: 'damage', value: c.values[0] ? c.values[0].k : 0, target: 'area', status: P.statuses[0] ? P.statuses[0].id : '' }); ed.touch(); ed.render();
    }, 'mini'));

    // 범위
    f.appendChild(h('h3', null, '범위'));
    const g1 = U.cellGrid(c.reach, { color: '#3f8fc0', after: upd }), g2 = U.cellGrid(c.area, { color: '#ff5a5a', after: upd });
    const preset = (cells) => () => { c.reach.length = 0; cells.forEach(p => c.reach.push(p)); g1.refresh(); ed.touch(); upd(); };
    const dia = (r) => { const out = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.abs(x) + Math.abs(y); if (d && d <= r) out.push([x, y]); } return out; };
    const line = (n) => { const out = []; for (let i = 1; i <= n; i++) out.push([0, -i], [i, 0], [0, i], [-i, 0]); return out; };
    f.appendChild(h('div', { style: 'display:flex;gap:24px;flex-wrap:wrap' },
      h('div', null, h('div', { style: 'color:#7fc4ee' }, '쓸 수 있는 칸 (흰 테두리 = 나)'), g1,
        h('div', { className: 'bar', style: 'margin-top:4px' }, U.btn('자신', preset([[0, 0]]), 'mini'), U.btn('인접', preset(dia(1)), 'mini'), U.btn('직선 3', preset(line(3)), 'mini'), U.btn('거리 3', preset(dia(3)), 'mini'))),
      h('div', null, h('div', { style: 'color:#ff8d8d' }, '맞는 범위 (흰 테두리 = 고른 칸, 위쪽이 앞)'), g2,
        h('div', { style: 'margin-top:4px' }, U.chk(c, 'rotate', '겨눈 방향에 맞춰 회전', { def: true, after: upd })))));
    f.appendChild(U.row('이펙트', U.sel(c, 'effect', [['', '(없음)']].concat(P.effects.map(e => [e.id, e.name])), o)));

    // 카드 코드
    f.appendChild(h('h3', null, '카드 코드 (선택)'));
    f.appendChild(h('div', { className: 'hint' }, '효과 뒤에 실행되는 자바스크립트. ctx.caster, ctx.targets, ctx.value("이름"), api 를 쓸 수 있습니다. 예: ctx.targets.forEach(t => api.addStatus(t, "st_burn", 1))'));
    f.appendChild(U.txt(c, 'script', { area: true, rows: 3, cls: 'codebox', attrs: { style: 'height:70px;min-height:60px', spellcheck: false } }));

    upd();
    const side = h('div', { className: 'col side' }, h('h3', null, '게임에서 보이는 모습'), prev,
      h('h3', null, '범위 미리보기'), mini, h('div', { className: 'hint' }, '파랑: 쓸 수 있는 칸 · 빨강: 위쪽을 겨눴을 때 맞는 범위'),
      h('h3', null, '저장 위치'), h('div', { className: 'hint', style: 'word-break:break-all' }, '카드/' + CE.Store.clean((CE.byId(P.rarities, c.rarity) || { name: '등급없음' }).name) + '/' + CE.Store.clean(c.name) + '.json'));
    return [f, side];
  }

  ed.tabs.cards = {
    label: '카드',
    render(main, P) {
      main.appendChild(list(P));
      const c = CE.byId(P.cards, ed.sel.card) || P.cards[0];
      if (c) { ed.sel.card = c.id; form(P, c).forEach(e => main.appendChild(e)); }
      else main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '카드가 없습니다. 왼쪽의 "+ 카드"로 만들어 보세요.')));
    }
  };
})();
