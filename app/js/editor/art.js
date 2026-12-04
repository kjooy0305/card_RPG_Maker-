/* 픽셀아트 탭, 글자(픽셀 글자) 탭 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };
  let pxEd = null;
  const mount = (target, onChange) => { if (pxEd && pxEd.dispose) pxEd.dispose(); pxEd = U.pixelEditor(target, { onChange }); return pxEd; };
  const sizeRow = (t) => {
    const tmp = { w: t.w, h: t.h };
    return U.row('크기', U.num(tmp, 'w', { min: 1, max: 64 }), '×', U.num(tmp, 'h', { min: 1, max: 64 }),
      U.btn('적용', () => { U.resizePx(t, tmp.w, tmp.h); ed.touch(); ed.render(); }, 'mini'));
  };

  /* ---------- 픽셀아트 ---------- */
  ed.tabs.art = {
    label: '픽셀아트',
    render(main, P) {
      const cur = CE.byId(P.sprites, ed.sel.sprite) || P.sprites[0];
      if (cur) ed.sel.sprite = cur.id;
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 새 그림', (e) => U.menu(e.target, [16, 8, 24, 32].map(n => [n + ' × ' + n, () => {
        const s = { id: CE.uid('sp'), name: '새 그림', cat: cur ? cur.cat : 'char', w: n, h: n, px: new Array(n * n).fill(0) };
        P.sprites.push(s); ed.sel.sprite = s.id; ed.touch(); ed.render();
      }])), 'pri')));
      Object.entries(CE.CATS).forEach(([cat, label]) => {
        const items = P.sprites.filter(s => (s.cat || 'etc') === cat);
        if (!items.length) return;
        const box = h('div', { className: 'group' }, h('div', { className: 'gh' }, h('b', null, label), ' ' + items.length));
        items.forEach(s => box.appendChild(U.item(cur === s, () => { ed.sel.sprite = s.id; ed.render(); }, U.thumb(s, 24), s.name)));
        list.appendChild(box);
      });
      main.appendChild(list);
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '그림이 없습니다. "+ 새 그림"으로 시작하세요.')));
      const pv = h('div', { style: 'display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap' });
      const drawPv = () => { pv.textContent = ''; [1, 2, 4].forEach(k => pv.appendChild(U.thumb(cur, Math.max(cur.w, cur.h) * k))); };
      drawPv();
      main.appendChild(h('div', { className: 'col form' }, mount(cur, drawPv)));
      const users = [];
      P.cards.forEach(c => c.art === cur.id && users.push('카드 ' + c.name));
      P.chars.forEach(c => c.sprite === cur.id && users.push('캐릭터 ' + c.name));
      P.tiles.forEach(c => c.sprite === cur.id && users.push('타일 ' + c.name));
      P.effects.forEach(c => (c.frames || []).includes(cur.id) && users.push('이펙트 ' + c.name));
      P.statuses.forEach(c => c.icon === cur.id && users.push('상태 ' + c.name));
      main.appendChild(h('div', { className: 'col side' },
        h('h3', null, '그림 정보'),
        U.row('이름', U.txt(cur, 'name', { attrs: nameDone })),
        U.row('분류', U.sel(cur, 'cat', Object.entries(CE.CATS), { after: () => ed.render() })),
        sizeRow(cur),
        h('div', { className: 'bar' },
          U.btn('복제', () => { const n = JSON.parse(JSON.stringify(cur)); n.id = CE.uid('sp'); n.name += ' 복사'; P.sprites.push(n); ed.sel.sprite = n.id; ed.touch(); ed.render(); }),
          U.btn('삭제', async () => {
            if (!await U.sure('"' + cur.name + '" 그림을 지울까요?' + (users.length ? ' 쓰는 곳: ' + users.join(', ') : ''))) return;
            P.sprites.splice(P.sprites.indexOf(cur), 1); ed.sel.sprite = null; ed.touch(); ed.render();
          }, 'bad')),
        h('h3', null, '미리보기 (1배 · 2배 · 4배)'), pv,
        h('h3', null, '쓰는 곳'), h('div', { className: 'hint' }, users.length ? users.join(', ') : '아직 쓰는 곳이 없습니다.')));
    }
  };

  /* ---------- 글자 ---------- */
  const test = { text: '' };
  ed.tabs.font = {
    label: '글자',
    render(main, P) {
      const cur = CE.byId(P.glyphs, ed.sel.glyph) || P.glyphs[0];
      if (cur) ed.sel.glyph = cur.id;
      if (!test.text) test.text = '체력 :하트: 30  검 :검: 공격 ★ 가나다 ABC 123';
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 글자 추가', async () => {
        const key = await U.ask('어떤 글자를 픽셀로 그릴까요?', '', '글자 하나(예: 검, A, ★)를 넣으면 게임 속 그 글자가 내 그림으로 바뀝니다. :이름: 처럼 쌍점으로 감싸면 문장 안에 넣는 그림 글자가 됩니다 (예: :코인:).');
        if (!key) return;
        if (P.glyphs.some(gl => gl.key === key)) return U.status('이미 있는 글자입니다: ' + key, 'bad');
        if (key[0] !== ':' && [...key].length !== 1) return U.status('글자 하나만 넣거나 :이름: 형태로 넣어 주세요', 'bad');
        const gl = { id: CE.uid('g'), name: key.replace(/:/g, ''), key, tint: key[0] !== ':', w: 12, h: 12, px: new Array(144).fill(0) };
        P.glyphs.push(gl); ed.sel.glyph = gl.id; ed.touch(); ed.render();
      }, 'pri')));
      P.glyphs.forEach(gl => list.appendChild(U.item(cur === gl, () => { ed.sel.glyph = gl.id; ed.render(); }, U.thumb(gl, 24), h('b', null, gl.key), h('span', { className: 'sub' }, gl.tint ? '글자색' : '고유색'))));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '여기에 없는 글자는 기본 글꼴을 픽셀처럼 또렷하게 찍어서 보여 줍니다. 자주 쓰는 글자나 기호만 골라 직접 그리면 됩니다.'));
      main.appendChild(list);

      const pv = h('canvas', { width: 280, height: 150, style: 'width:280px;background:#161824;border:1px solid var(--line)' });
      const drawPv = () => {
        CE.Text.setGlyphs(P.glyphs);
        const tmp = document.createElement('canvas'); tmp.width = 140; tmp.height = 75;
        CE.Text.draw(tmp.getContext('2d'), test.text, 4, 4, { maxW: 132, color: '#ffffff' });
        const x = pv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 280, 150); x.drawImage(tmp, 0, 0, 280, 150);
      };
      const side = h('div', { className: 'col side' });
      if (cur) {
        main.appendChild(h('div', { className: 'col form' }, mount(cur, drawPv)));
        side.appendChild(h('h3', null, '글자 정보'));
        side.appendChild(U.row('글자', h('input', { type: 'text', value: cur.key, className: 'grow', onchange: (e) => {
          const k = e.target.value.trim();
          if (!k || P.glyphs.some(gl => gl !== cur && gl.key === k) || (k[0] !== ':' && [...k].length !== 1)) { e.target.value = cur.key; return; }
          cur.key = k; ed.touch(); ed.render();
        } })));
        side.appendChild(U.row('메모', U.txt(cur, 'name')));
        side.appendChild(sizeRow(cur));
        side.appendChild(h('div', { className: 'row' }, U.chk(cur, 'tint', '글자색을 따라간다 (한 가지 색 글자용)', { after: () => { CE.invalidateGlyph(cur); drawPv(); } })));
        side.appendChild(h('div', { className: 'hint' }, '체크를 끄면 내가 칠한 색 그대로 나옵니다 (그림 아이콘용).'));
        side.appendChild(h('div', { className: 'bar' }, U.btn('삭제', async () => {
          if (!await U.sure('"' + cur.key + '" 글자를 지울까요?')) return;
          P.glyphs.splice(P.glyphs.indexOf(cur), 1); ed.sel.glyph = null; ed.touch(); ed.render();
        }, 'bad')));
      } else main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '직접 그린 글자가 없습니다. "+ 글자 추가"로 시작하세요.')));
      side.appendChild(h('h3', null, '써 보기'));
      side.appendChild(U.txt(test, 'text', { area: true, rows: 3, after: drawPv }));
      side.appendChild(h('div', { style: 'height:6px' }));
      side.appendChild(pv);
      side.appendChild(h('div', { className: 'hint' }, '카드 문구, 대사, 화면 제목 등 게임의 모든 글자에 적용됩니다.'));
      main.appendChild(side);
      drawPv();
    }
  };
})();
