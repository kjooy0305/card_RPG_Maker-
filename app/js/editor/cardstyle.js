/* 카드 탭의 하위 화면: 카드 디자인(틀을 통째로 새로 짜기), 보상 규칙(깬 방식에 따라 폴더별 확률 올리기) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const V = CE.VIEW; // 카드 크기 V.CW × V.CH 는 설정(카드 크기·화면)에 따라 바뀐다
  const pv = { card: '', part: 'title' }, M = 8; // M = 미리보기에서 카드 둘레에 두는 여백 (틀 밖으로 튀어나온 코스트 보석이 보이게)
  const users = (P, st) => ({ rar: P.rarities.filter(r => r.style === st.id), cards: P.cards.filter(c => c.style === st.id) });

  /* ---------- 카드 디자인 ---------- */
  function newStyle(P, from) {
    const st = Object.assign(from ? JSON.parse(JSON.stringify(from)) : CE.cardStyleDefaults(), { id: CE.uid('cs'), name: from ? from.name + ' 복사' : '새 디자인' });
    P.cardStyles.push(st); ed.sel.cstyle = st.id; ed.touch(); ed.render();
  }
  CE.cardStyleList = function (P, colEl) {
    colEl.appendChild(h('div', { className: 'bar' }, U.btn('+ 디자인', () => newStyle(P), 'pri')));
    P.cardStyles.forEach(st => {
      const u = users(P, st);
      colEl.appendChild(U.item(ed.sel.cstyle === st.id, () => { ed.sel.cstyle = st.id; ed.render(); }, h('span', { style: 'color:' + (st.border || '#aab0c8') }, '▣'), st.name,
        h('span', { className: 'sub' }, (P.settings.cardStyle === st.id ? '기본 ' : '') + (u.rar.length ? u.rar.map(r => r.name).join('·') + ' ' : '') + (u.cards.length ? u.cards.length + '장' : ''))));
    });
    // 등급별 틀: 등급마다 디자인이 하나씩 붙는다. 아직 없는 등급은 누르면 엔진 기본 모양을 그대로 옮긴 디자인이 만들어져 바로 고칠 수 있다
    colEl.appendChild(h('h3', { style: 'margin:14px 0 4px' }, '등급별 틀'));
    const make = (name, color, assign) => { const st = Object.assign(CE.cardStyleDefaults(), { id: CE.uid('cs'), name }); if (color) st.border = ''; P.cardStyles.push(st); assign(st.id); ed.sel.cstyle = st.id; ed.touch(); ed.render(); };
    const slotRow = (label, color, id, assign) => {
      const st = CE.byId(P.cardStyles, id);
      colEl.appendChild(U.item(!!st && ed.sel.cstyle === st.id, () => { if (st) { ed.sel.cstyle = st.id; ed.render(); } else make(label + ' 틀', color, assign); },
        h('span', { style: 'color:' + color }, '■'), label, h('span', { className: 'sub' }, st ? st.name : '엔진 기본 — 눌러서 고치기')));
    };
    slotRow('게임 기본', '#aab0c8', P.settings.cardStyle, (id) => { P.settings.cardStyle = id; });
    P.rarities.forEach(r => slotRow(r.name, r.color, r.style, (id) => { r.style = id; }));
    colEl.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '등급 줄을 누르면 그 등급에 걸린 틀로 건너갑니다(없으면 기본 모양으로 하나 만들어 줍니다). 다른 틀로 바꿔 걸려면 그 틀의 "이 디자인을 쓰는 곳"에서 고릅니다.\n\n카드의 모양(틀)을 통째로 새로 짭니다: 바탕·테두리, 직접 그린 틀 그림, 그리고 코스트·이름·그림·문구가 놓이는 자리와 크기·색. 디자인은 ① 카드 한 장 ② 등급 ③ 게임 기본 순서로 정해집니다. 캐릭터별·테마별로 디자인을 여러 개 만들어 두고 카드마다 골라 쓸 수 있습니다. 하나도 없으면 엔진 기본 모양입니다.'));
  };
  CE.cardStyleForm = function (P, st) {
    const v2 = st.v >= 2, base = CE.cardStyleDefaults(v2 ? 2 : 1); // 예전 디자인(v 없음)은 예전 기본값으로 채운다 — 새 틀의 값이 섞이지 않게
    for (const k in base) { if (base[k] && typeof base[k] === 'object') st[k] = Object.assign(base[k], st[k] || {}); else if (st[k] == null) st[k] = base[k]; } // 빠진 값 채우기
    const f = h('div', { className: 'col form' }), Z = Math.max(2, Math.min(4, Math.floor(360 / (V.CW + M * 2)))); // 미리보기 배율
    const sample = () => CE.byId(P.cards, pv.card) || P.cards.find(c => c.style === st.id) || P.cards.find(c => (CE.byId(P.rarities, c.rarity) || {}).style === st.id) || P.cards[0];
    const cv = h('canvas', { width: (V.CW + M * 2) * Z, height: (V.CH + M * 2) * Z, className: 'stylecv', style: 'width:' + (V.CW + M * 2) * Z + 'px;height:' + (V.CH + M * 2) * Z + 'px' });
    const box = (k) => { const b = st[k]; return k === 'cost' || k === 'art' || k === 'text' ? [b.x, b.y, b.w, b.h] : k === 'title' ? [b.x, b.y - 1, b.w, 14] : b.align === 'center' ? [b.x - 20, b.y - 1, 40, 14] : b.align === 'right' ? [b.x - 40, b.y - 1, 40, 14] : [b.x, b.y - 1, 40, 14]; };
    const upd = () => {
      const x = cv.getContext('2d'), c = sample();
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(Z, 0, 0, Z, 0, 0); x.imageSmoothingEnabled = false;
      if (c) CE.drawCard(x, P, c, M, M, { style: st });
      CE.CARD_PARTS.forEach(p => { // 부품 자리: 점선 네모 (고른 것은 노랑)
        if (!st[p[0]].show) return;
        const b = box(p[0]);
        x.setLineDash([2, 2]); x.lineWidth = 0.5; x.strokeStyle = pv.part === p[0] ? '#ffe27a' : 'rgba(255,255,255,.35)'; x.strokeRect(M + b[0] + 0.25, M + b[1] + 0.25, b[2] - 0.5, b[3] - 0.5); x.setLineDash([]);
      });
    };
    ed.onFont = upd;
    const o = { after: upd }, rer = { after: () => ed.render() };
    // 미리보기에서 부품을 끌어 옮긴다
    let drag = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / Z - M, (e.clientY - r.top) / Z - M]; };
    cv.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const [mx, my] = at(e), hit = CE.CARD_PARTS.map(p => p[0]).reverse().find(k => { const b = box(k); return st[k].show && mx >= b[0] && my >= b[1] && mx < b[0] + b[2] && my < b[1] + b[3]; });
      if (!hit) return;
      pv.part = hit; drag = { k: hit, mx, my, x: st[hit].x, y: st[hit].y }; upd();
    });
    const move = (e) => { if (!drag) return; const [mx, my] = at(e), b = st[drag.k]; b.x = Math.round(drag.x + mx - drag.mx); b.y = Math.round(drag.y + my - drag.my); upd(); };
    const up = () => { if (drag) { drag = null; ed.touch(); ed.render(); } };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    ed.cleanup = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };

    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '카드 디자인'), h('span', { className: 'grow' }),
      U.btn('복제', () => newStyle(P, st)),
      U.btn('삭제', async () => {
        if (!await U.sure('"' + st.name + '" 디자인을 지울까요? 이 디자인을 쓰던 카드는 등급·기본 디자인으로 돌아갑니다.')) return;
        P.cardStyles.splice(P.cardStyles.indexOf(st), 1); P.rarities.forEach(r => { if (r.style === st.id) r.style = ''; }); P.cards.forEach(c => { if (c.style === st.id) c.style = ''; });
        if (P.settings.cardStyle === st.id) P.settings.cardStyle = ''; ed.sel.cstyle = null; ed.touch(); ed.render();
      }, 'bad')));
    f.appendChild(U.row('이름', U.txt(st, 'name', { attrs: { onchange: () => ed.render() } })));
    f.appendChild(h('h3', null, '바탕'));
    const edgeOwn = { on: !!st.border };
    f.appendChild(U.row('바탕색', U.col(st, 'bg', o), h('span', { className: 'lbl' }, '테두리'), U.chk(edgeOwn, 'on', '직접 고른 색', { after: (v) => { st.border = v ? '#c0cbdc' : ''; ed.render(); } }), st.border ? U.col(st, 'border', o) : v2 ? U.sel(st, 'edgeBy', [['type', '카드 종류의 색'], ['rar', '등급 색']], rer) : h('span', { className: 'hint' }, '(등급 색을 따름)'),
      h('span', { className: 'lbl' }, '두께'), U.num(st, 'bw', { min: 0, max: 8, after: upd }), U.chk(st, 'shadow', '그림자', { def: true, after: upd })));
    if (v2) { // 새 틀(빛나는 금속 틀)의 값
      if (!st.border && st.edgeBy === 'type') { st.types = Object.assign({}, CE.CARD_TYPE_COLORS, st.types || {}); f.appendChild(U.row('종류별 색', Object.keys(CE.TYPE_NAMES).map(k => [h('span', { className: 'lbl' }, CE.TYPE_NAMES[k]), U.col(st.types, k, o)]))); }
      f.appendChild(U.row('틀 모양', U.chk(st, 'glow', '빛 선 (바깥의 밝은 선)', { def: true, after: upd }), h('span', { className: 'lbl' }, '안쪽 장식 선'), U.chk({ on: !!st.trim }, 'on', '직접 고른 색', { after: (v) => { st.trim = v ? '#c0cbdc' : ''; ed.render(); } }), st.trim ? U.col(st, 'trim', o) : h('span', { className: 'hint' }, '(등급 색을 따름)'),
        h('span', { className: 'lbl' }, '모서리 깎기'), U.num(st, 'round', { min: 0, max: 3, after: upd })));
      f.appendChild(U.row('모서리 장식', U.spritePick(st, 'corner', { cat: 'ui', after: upd }), h('span', { className: 'hint' }, '왼쪽 위 모양 하나를 그리면 나머지 세 모서리는 뒤집어 그립니다. 비우면 장식이 없습니다.')));
      const miss = (CE.CARD_ART || []).filter(a => !CE.byId(P.sprites, a.id));
      f.appendChild(h('div', { className: 'bar' }, U.btn('틀 그림(보석·모서리 장식)을 픽셀아트에 넣기', () => { CE.cardArtDefaults().forEach(sp => { if (!CE.byId(P.sprites, sp.id)) P.sprites.push(sp); }); ed.touch(); ed.render(); U.status('픽셀아트 탭에 "카드 틀 · …" 그림을 넣었습니다. 거기서 고치면 카드에 그대로 나옵니다', 'ok'); }, miss.length ? '' : 'mini'),
        h('span', { className: 'hint' }, miss.length ? '지금은 엔진에 든 기본 그림 ' + miss.length + '개로 그려지고 있습니다. 넣어 두면 픽셀아트 탭에서 고칠 수 있습니다.' : '틀 그림은 모두 픽셀아트 탭("카드 틀 · …")에 있습니다.')));
    } else f.appendChild(h('div', { className: 'bar' }, U.btn('새 틀 모양으로 바꾸기 (빛나는 금속 틀 · 보석 코스트)', async () => { if (!await U.sure('이 디자인의 바탕·부품 자리·색을 새 기본 틀로 바꿉니다. 이름과 쓰는 곳은 그대로입니다. 바꿀까요?')) return; const d = CE.cardStyleDefaults(); Object.keys(d).forEach(k => { st[k] = d[k]; }); ed.touch(); ed.render(); }, ''), h('span', { className: 'hint' }, '예전 방식의 디자인입니다 (단색 테두리 · 네모 코스트). 그대로 써도 됩니다.')));
    f.appendChild(U.row('머리띠', U.chk(st.head, 'show', '이름 뒤의 띠', { after: () => ed.render() }), st.head.show ? [h('span', { className: 'lbl' }, '높이'), U.num(st.head, 'h', { min: 0, max: V.CH, after: upd }), h('span', { className: 'lbl' }, '색'),
      U.chk({ on: !!st.head.color }, 'on', '직접 고른 색', { after: (v) => { st.head.color = v ? '#3a3f5c' : ''; ed.render(); } }), st.head.color ? U.col(st.head, 'color', o) : h('span', { className: 'hint' }, '(등급 색을 어둡게)')] : ''));
    f.appendChild(U.row('틀 그림', U.spritePick(st, 'frame', { cat: 'ui', after: upd }), U.btn(V.CW + '×' + V.CH + ' 틀 그림 새로 그리기', () => {
      const sp = { id: CE.uid('sp'), name: st.name + ' 틀', cat: 'ui', w: V.CW, h: V.CH, px: new Array(V.CW * V.CH).fill(0) };
      for (let i = 0; i < V.CW * V.CH; i++) { const x = i % V.CW, y = (i / V.CW) | 0; if (x < 2 || y < 2 || x >= V.CW - 2 || y >= V.CH - 2) sp.px[i] = '#c0cbdc'; }
      P.sprites.push(sp); st.frame = sp.id; ed.sel.sprite = sp.id; ed.sel.frame = 0; ed.tab = 'art'; ed.touch(); ed.render();
    }, 'mini', '테두리만 있는 빈 틀을 만들어 픽셀아트 탭으로 갑니다. 투명한 곳으로 바탕과 카드 그림이 비쳐 보입니다')));
    f.appendChild(h('div', { className: 'hint' }, '틀 그림은 카드 전체(' + V.CW + '×' + V.CH + ')를 덮는 픽셀 그림입니다. 크기가 다른 그림은 카드에 맞춰 늘려 그립니다. 바탕·카드 그림 위, 글자 아래에 그려지므로 장식 테두리·무늬·칸막이를 마음대로 그릴 수 있습니다. 틀 그림을 쓰면 테두리 두께 0, 머리띠 끄기, 그림 바탕색 지우기를 함께 쓰면 깔끔합니다.'));

    f.appendChild(h('h3', null, '부품 (오른쪽 미리보기에서 끌어서 옮길 수 있습니다)'));
    const t = h('table', { className: 't', style: 'width:auto' });
    t.appendChild(h('tr', { className: 'hint' }, ['', '보이기', '가로', '세로', '너비', '높이', '글자 크기 (0 = 자동)', '색', ''].map(s => h('td', null, s))));
    CE.CARD_PARTS.forEach(([k, label]) => {
      const b = st[k], sized = k === 'cost' || k === 'art' || k === 'text', wide = sized || k === 'title', n = (key, mx) => U.num(b, key, { min: -20, max: mx, after: upd, attrs: { style: 'width:52px' } });
      const extra = [];
      if (k === 'cost') extra.push('칸 ', U.col(b, 'bg', o), ' 모양 ', U.sel(b, 'shape', (v2 ? [['gem', '보석 (그림)']] : []).concat([['box', '네모'], ['round', '둥근 네모'], ['none', '숫자만']]), rer), v2 && b.shape === 'gem' ? [' 보석 그림 ', U.spritePick(b, 'sprite', { cat: 'ui', after: upd })] : '');
      const tone = (key, label, def) => [' ' + label + ' ', U.chk({ on: !!b[key] }, 'on', '', { after: (v) => { b[key] = v ? def : ''; ed.render(); } }), b[key] ? U.col(b, key, o) : ''];
      if (v2 && k === 'title') extra.push(tone('band', '띠', '#1d2440'));
      if (v2 && k === 'art') extra.push(tone('line', '테', '#070a18'));
      if (v2 && k === 'text') extra.push(tone('panel', '판', '#1b2242'));
      if (k === 'art') extra.push('바탕 ', U.chk({ on: !!b.bg }, 'on', '', { after: (v) => { b.bg = v ? '#0d0e15' : ''; ed.render(); } }), b.bg ? U.col(b, 'bg', o) : '');
      if (k === 'text') extra.push('숫자 ', U.col(b, 'num', o));
      if (k !== 'cost' && k !== 'art') extra.push(' 정렬 ', U.sel(b, 'align', [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']], o));
      t.appendChild(h('tr', { style: pv.part === k ? 'background:#2a2a1c' : '', onclick: () => { if (pv.part !== k) { pv.part = k; upd(); } } },
        h('td', null, label), h('td', null, U.chk(b, 'show', '', o)), h('td', null, n('x', V.CW)), h('td', null, n('y', V.CH)), h('td', null, wide ? n('w', V.CW) : ''), h('td', null, sized ? n('h', V.CH) : ''), h('td', null, k === 'art' ? '' : U.num(b, 'size', { min: 0, max: 40, step: 0.5, blank: true, ph: '자동', after: upd, attrs: { style: 'width:56px' } })),
        h('td', null, k === 'art' ? '' : k === 'rar' ? [U.chk({ on: !!b.color }, 'on', '', { after: (v) => { b.color = v ? '#ffffff' : ''; ed.render(); } }), b.color ? U.col(b, 'color', o) : h('span', { className: 'hint' }, '등급 색')] : U.col(b, 'color', o)), h('td', null, extra)));
    });
    f.appendChild(t);
    f.appendChild(h('div', { className: 'hint' }, (v2 ? '코스트 보석은 가로·세로를 음수로 두면 틀 밖으로 튀어나옵니다. ' : '') + '자리는 카드 왼쪽 위에서부터의 픽셀입니다 (카드 한 장 = ' + V.CW + '×' + V.CH + ' — "카드 크기·화면"에서 바꿉니다). 글자 크기를 비우면 카드 크기에 맞춘 자동 크기입니다. 문구 칸을 넓히고 글자색을 밝게 하면 읽기 쉬워집니다. 그림 칸을 카드 전체로 키우고 틀 그림을 얹으면 전면 그림 카드가 됩니다.'));
    f.appendChild(U.btn('엔진 기본 배치로 되돌리기', () => { const d = CE.cardStyleDefaults(v2 ? 2 : 1); CE.CARD_PARTS.forEach(p => { st[p[0]] = d[p[0]]; }); ed.touch(); ed.render(); }, 'mini'));

    f.appendChild(h('h3', null, '이 디자인을 쓰는 곳'));
    // 어느 등급·기본에 쓸지는 여기 한 곳에서만 정한다 (왼쪽 "등급별 틀"은 지금 무엇이 걸려 있는지 보여 주고 그 틀로 건너가는 목록)
    f.appendChild(h('div', { className: 'chips' }, h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: P.settings.cardStyle === st.id, onchange: (e) => { P.settings.cardStyle = e.target.checked ? st.id : ''; ed.touch(); ed.render(); } }), '게임 기본'), ' 등급: ', P.rarities.map(r => h('label', { className: 'chk', style: 'color:' + r.color }, h('input', { type: 'checkbox', checked: r.style === st.id, onchange: (e) => { r.style = e.target.checked ? st.id : ''; ed.touch(); ed.render(); } }), r.name))));
    const mine = users(P, st).cards;
    f.appendChild(h('div', { className: 'hint' }, '카드 한 장씩 고르기: 카드 편집의 "디자인" 칸. ' + (mine.length ? '지금 이 디자인을 직접 고른 카드: ' + mine.slice(0, 12).map(c => c.name).join(', ') + (mine.length > 12 ? ' 외 ' + (mine.length - 12) + '장' : '') : '아직 직접 고른 카드는 없습니다.')));
    const folders = [...new Set(P.cards.map(c => c.folder || '기본'))].sort();
    f.appendChild(h('div', { className: 'bar' }, '폴더째 입히기: ', folders.map(fd => U.btn('📁 ' + fd, () => { P.cards.forEach(c => { if ((c.folder || '기본') === fd) c.style = st.id; }); ed.touch(); ed.render(); U.status('"' + fd + '" 폴더의 카드에 이 디자인을 입혔습니다', 'ok'); }, 'mini'))));

    upd();
    const side = h('div', { className: 'col side', style: 'width:' + ((V.CW + M * 2) * Z + 24) + 'px' }, h('h3', null, '미리보기'), cv,
      U.row('보기 카드', U.sel(pv, 'card', [['', '(자동)']].concat(P.cards.map(c => [c.id, c.name])), { after: upd })),
      h('div', { className: 'hint' }, '점선 네모가 부품의 자리입니다. 끌어서 옮기고, 크기·색은 왼쪽 표에서 고칩니다.'));
    return [f, side];
  };

  /* ---------- 보상 규칙 ---------- */
  const NEED = { lowKill: 'nm', guardStyle: 'nm', attackStyle: 'nm', blockGE: 'n', dmgGE: 'n', hurtGE: 'n', fastLE: 'n', kills: 'n', summonGE: 'n', trapGE: 'n', noHurt: '', always: '' };
  CE.rewardList = function (P, colEl) {
    colEl.appendChild(h('div', { className: 'bar' }, U.btn('+ 보상 규칙', () => { const r = { id: CE.uid('rw'), name: '새 규칙', if: 'attackStyle', n: 70, m: 3, span: 'room', folders: [], mult: 3, sure: false }; P.rewardRules.push(r); ed.sel.reward = r.id; ed.touch(); ed.render(); }, 'pri')));
    P.rewardRules.forEach(r => colEl.appendChild(U.item(ed.sel.reward === r.id, () => { ed.sel.reward = r.id; ed.render(); }, h('span', { style: 'color:' + (r.off ? '#5d6278' : '#ffb347') }, '◆'), r.name, h('span', { className: 'sub' }, (r.folders || []).join('·')))));
    colEl.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '방(전투)을 깬 뒤 나오는 보상 카드 3장을, 플레이어가 그 방을 어떻게 깼는지에 맞춰 줍니다. 규칙이 발동하면 고른 폴더의 카드가 나올 확률이 배수만큼 오릅니다. 카드에 꼬리표를 붙이지 않고 카드 폴더만으로 묶습니다 — 카드 편집의 "폴더" 칸에 흡혈, 방어, 깡딜처럼 적어 두세요.'));
  };
  CE.rewardForm = function (P, r) {
    const f = h('div', { className: 'col form' }), rer = { after: () => ed.render() }, need = NEED[r.if] || '';
    r.folders = r.folders || [];
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '보상 규칙'), h('span', { className: 'grow' }), U.chk(r, 'off', '끄기', rer),
      U.btn('삭제', () => { P.rewardRules.splice(P.rewardRules.indexOf(r), 1); ed.sel.reward = null; ed.touch(); ed.render(); }, 'bad')));
    f.appendChild(U.row('이름', U.txt(r, 'name', { ph: '보상 화면에 나오는 이름 (예: 피의 갈증)', attrs: { onchange: () => ed.render() } })));
    f.appendChild(h('h3', null, '이럴 때'));
    f.appendChild(U.row('조건', U.sel(r, 'if', CE.REWARD_IFS, rer)));
    if (need) f.appendChild(U.row('숫자', 'n =', U.num(r, 'n', { min: 0, max: 9999, after: () => sum() }), need === 'nm' ? [h('span', { className: 'lbl' }, 'm ='), U.num(r, 'm', { min: 1, max: 999, after: () => sum() })] : ''));
    f.appendChild(U.row('세는 범위', U.sel(r, 'span', [['room', '이번 방 안에서만'], ['run', '여러 방에 걸쳐 누적 (발동하면 다시 0부터)']], { after: () => sum() })));
    f.appendChild(h('h3', null, '이렇게'));
    const folders = [...new Set(P.cards.filter(c => c.reward !== false).map(c => c.folder || '기본'))].sort();
    f.appendChild(h('div', { className: 'hint' }, '확률을 올릴 카드 폴더 (보상에 나오는 카드가 든 폴더만 보입니다)'));
    f.appendChild(h('div', { className: 'chips' }, folders.map(fd => h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: r.folders.includes(fd), onchange: (e) => { const i = r.folders.indexOf(fd); if (e.target.checked && i < 0) r.folders.push(fd); else if (!e.target.checked && i >= 0) r.folders.splice(i, 1); ed.touch(); ed.render(); } }), '📁 ' + fd + ' (' + P.cards.filter(c => c.reward !== false && (c.folder || '기본') === fd).length + '장)'))));
    r.folders.filter(fd => !folders.includes(fd)).forEach(fd => f.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '폴더 "' + fd + '"에는 보상으로 나오는 카드가 없습니다. ', U.btn('빼기', () => { r.folders.splice(r.folders.indexOf(fd), 1); ed.touch(); ed.render(); }, 'mini'))));
    f.appendChild(U.row('확률', '×', U.num(r, 'mult', { min: 1, max: 50, step: 0.5, after: () => sum() }), U.chk(r, 'sure', '보상 3장 중 첫 장은 반드시 이 폴더에서')));
    const s = h('div', { className: 'hint', style: 'margin-top:8px;color:#ffb347' });
    const sum = () => { s.textContent = '요약: ' + CE.rewardRuleText(r); };
    sum(); f.appendChild(s);
    const side = h('div', { className: 'col side' }, h('h3', null, '어떻게 세나'),
      h('div', { className: 'hint' }, '전투 중 주인공이 쓴 카드의 종류(공격·방어·보조…), 쌓은 방어, 준 피해, 받은 피해, 쓰러뜨린 적 수, 걸린 턴 수를 방마다 그리고 게임 전체로 기록합니다. "체력 n% 이하로 처치"는 적이 쓰러지는 순간 주인공의 체력을 봅니다.'),
      h('h3', null, '확률 계산'), h('div', { className: 'hint' }, '카드가 뽑힐 비중 = 등급의 확률 × 발동한 규칙들의 배수. 규칙이 여럿 발동하면 곱해집니다. 캐릭터의 "나올 카드 목록"에 없는 카드는 여전히 나오지 않습니다.'),
      h('h3', null, '예시'), h('div', { className: 'hint' }, '· 체력 20% 이하로 적 5마리 처치(누적) → 흡혈·자해 ×4\n· 방어 카드 50% 이상 → 방어 ×3\n· 공격 카드 80% 이상 → 깡딜 ×3'));
    return [f, side];
  };
  /* ---------- 카드 크기 · 화면마다의 배율 · 화면 바로 보기 ---------- */
  const sz = { view: 'hand' };
  const PRESETS = [[64, 88, '작게'], [84, 116, '기본'], [96, 132, '조금 크게'], [108, 150, '크게'], [124, 172, '아주 크게']];
  CE.cardSizeList = function (P, colEl) {
    colEl.appendChild(h('div', { className: 'hint', style: 'margin-top:8px' }, '카드가 화면에 얼마나 크게 보이는지를 정합니다.\n\n① 카드 한 장의 크기 — 게임 속 모든 카드의 가로×세로. 바꾸면 만들어 둔 카드 디자인의 부품 자리도 같은 비율로 따라옵니다.\n\n② 화면마다의 배율 — 손패·보상·덱·도감·카드 팩에서 따로 키우거나 줄입니다.\n\n오른쪽은 진짜 게임 화면입니다. 값을 바꾸면 바로 다시 그려지고, 위의 단추로 보고 싶은 화면을 곧바로 띄웁니다. 직접 눌러 볼 수도 있습니다.\n\n게임 화면은 640×360 좌표입니다. 손패 5장이 겹치지 않으려면 (가로 × 손패 배율)이 100 안팎까지입니다.'));
  };
  CE.cardSizeForm = function (P) {
    const S = P.settings, C = S.card, f = h('div', { className: 'col form' });
    const cv = h('canvas', { style: 'width:100%;aspect-ratio:16/9;border:1px solid var(--line);background:#000;outline:none' });
    let game = null, timer = 0;
    const restart = (now) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (game) game.stop();
        CE.setCard(P);
        try { game = CE.Game(cv, Object.assign({}, P, { scripts: [] }), { skipTitle: !['title', 'pick', 'hub'].includes(sz.view), preview: sz.view, mute: true, onError() {}, storage: { getItem: () => null, setItem() {} } }); }
        catch (e) { game = null; U.status('미리보기를 띄우지 못했습니다: ' + e.message, 'bad'); }
      }, now ? 0 : 220);
    };
    ed.cleanup = () => { clearTimeout(timer); if (game) game.stop(); CE.setCard(P); };
    const setSize = (w, h2) => {
      const w0 = CE.VIEW.CW, h0 = CE.VIEW.CH;
      C.w = Math.max(40, Math.min(200, Math.round(w))); C.h = Math.max(56, Math.min(260, Math.round(h2)));
      CE.rescaleCardStyles(P, w0, h0, C.w, C.h); CE.setCard(P); ed.touch();
    };
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '카드 크기·화면')));
    f.appendChild(h('h3', null, '① 카드 한 장의 크기'));
    const wIn = h('input', { type: 'number', min: 40, max: 200, value: C.w, style: 'width:64px', onchange: (e) => { setSize(Number(e.target.value) || 84, C.h); ed.render(); } });
    const hIn = h('input', { type: 'number', min: 56, max: 260, value: C.h, style: 'width:64px', onchange: (e) => { setSize(C.w, Number(e.target.value) || 116); ed.render(); } });
    f.appendChild(U.row('가로 × 세로', wIn, '×', hIn, h('span', { className: 'hint' }, '화면 좌표 (게임 화면 = 640×360)')));
    f.appendChild(h('div', { className: 'bar' }, PRESETS.map(p => U.btn(p[2] + ' ' + p[0] + '×' + p[1], () => { setSize(p[0], p[1]); ed.render(); }, C.w === p[0] && C.h === p[1] ? 'on' : 'mini'))));
    f.appendChild(h('div', { className: 'hint' }, '가로·세로 비율도 자유롭게 바꿀 수 있습니다. 글자 크기는 카드 크기에 맞춰 자동으로 커지고, 카드 디자인에서 부품마다 따로 정할 수도 있습니다.'));
    f.appendChild(h('h3', null, '② 화면마다 보이는 배율'));
    CE.CARD_SCREENS.forEach(([k, label]) => {
      const val = h('span', { style: 'display:inline-block;width:150px;color:var(--dim)' });
      const show = () => { const v = Number(C[k]) || 1; val.textContent = '× ' + v.toFixed(2) + '  →  ' + Math.round(C.w * v) + '×' + Math.round(C.h * v); };
      const rg = h('input', { type: 'range', min: 0.5, max: 2, step: 0.05, value: Number(C[k]) || 1, style: 'width:180px', oninput: (e) => { C[k] = Number(e.target.value); show(); sz.view = k; ed.touch(); restart(); mark(); } });
      show();
      f.appendChild(U.row(label, rg, val, U.btn('1배로', () => { C[k] = 1; ed.touch(); ed.render(); }, 'mini'), U.btn('이 화면 보기', () => { sz.view = k; mark(); restart(true); }, 'mini')));
    });
    f.appendChild(h('div', { className: 'hint' }, '배율을 움직이면 오른쪽이 그 화면으로 바뀝니다. 덱·도감은 카드 크기에 맞춰 한 쪽에 놓이는 장수가 자동으로 달라집니다.'));
    // 카드 손맛(runtime/feel.js): 손패가 보이고 움직이는 방식 — 크기와 한 화면에서 보며 고친다 (예전에는 "화면·설정" 탭에 있었다)
    f.appendChild(h('h3', null, '③ 카드 손맛 (손패의 모양과 조작)'));
    const FL = S.feel, fo = { after: () => { sz.view = 'hand'; mark(); restart(); } };
    f.appendChild(U.row('손맛 연출', U.chk(FL, 'on', '켜기 (끄면 카드가 한 줄로 서고, 눌러서 고른 뒤 대상을 눌러 씁니다)', { after: () => { sz.view = 'hand'; ed.render(); } })));
    if (FL.on !== false) {
      f.appendChild(U.row('손패 모양', U.sel(FL, 'hand', [['fan', '부채꼴 (양 끝이 기울고, 올린 카드가 커지며 떠오름)'], ['flat', '한 줄 (기울지 않음)']], fo)));
      f.appendChild(U.row('카드 내기', U.chk(FL, 'drag', '끌어서 내기', fo), U.chk(FL, 'arrow', '조준 화살표', fo)));
      f.appendChild(U.row('움직임', U.chk(FL, 'anim', '뽑기·내기·버리기 때 카드가 날아다님', fo), '빠르기', U.num(FL, 'speed', Object.assign({ min: 0.3, max: 3, step: 0.1 }, fo))));
    }
    f.appendChild(h('div', { className: 'hint' }, '규칙은 바뀌지 않고 보이는 것과 조작만 달라집니다.'));
    f.appendChild(h('h3', null, '카드의 모양'));
    f.appendChild(h('div', { className: 'bar' }, U.btn('카드 디자인 (틀) 고치기', () => { CE.cardSubView('style'); }, ''), h('span', { className: 'hint' }, '등급마다의 틀, 부품 자리·색·글자 크기')));
    // 오른쪽: 진짜 게임 화면
    const tabs = h('div', { className: 'bar', style: 'flex-wrap:wrap' });
    const mark = () => { tabs.textContent = ''; (CE.PREVIEWS || []).forEach(v => tabs.appendChild(U.btn(v[1], () => { sz.view = v[0]; mark(); restart(true); }, sz.view === v[0] ? 'on' : 'mini'))); };
    mark();
    const side = h('div', { className: 'col side', style: 'width:min(52%, 700px)' }, h('h3', null, '화면 바로 보기 (진짜 게임 화면)'), tabs, cv,
      h('div', { className: 'bar', style: 'margin-top:6px' }, U.btn('↻ 다시', () => restart(true), 'mini'), U.btn('창 전체로 해 보기', () => ed.play('skip', sz.view), 'mini', '같은 화면을 창 전체 플레이 화면으로 엽니다'),
        h('span', { className: 'hint' }, '화면을 직접 눌러 볼 수 있습니다 (카드 끌어 내기, 보상 고르기…)')));
    restart(true);
    return [f, side];
  };
})();
