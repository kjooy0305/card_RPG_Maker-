/* 카드 탭의 하위 화면: 카드 디자인(틀을 통째로 새로 짜기), 보상 규칙(깬 방식에 따라 폴더별 확률 올리기) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const { CW, CH } = CE.VIEW;
  const Z = 4; // 미리보기 배율
  const pv = { card: '', part: 'title' };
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
    colEl.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '카드의 모양(틀)을 통째로 새로 짭니다: 바탕·테두리, 직접 그린 틀 그림, 그리고 코스트·이름·그림·문구가 놓이는 자리와 크기·색. 디자인은 ① 카드 한 장 ② 등급 ③ 게임 기본 순서로 정해집니다. 캐릭터별·테마별로 디자인을 여러 개 만들어 두고 카드마다 골라 쓸 수 있습니다. 하나도 없으면 엔진 기본 모양입니다.'));
  };
  CE.cardStyleForm = function (P, st) {
    const base = CE.cardStyleDefaults();
    for (const k in base) { if (base[k] && typeof base[k] === 'object') st[k] = Object.assign(base[k], st[k] || {}); else if (st[k] == null) st[k] = base[k]; } // 빠진 값 채우기
    const f = h('div', { className: 'col form' });
    const sample = () => CE.byId(P.cards, pv.card) || P.cards.find(c => c.style === st.id) || P.cards.find(c => (CE.byId(P.rarities, c.rarity) || {}).style === st.id) || P.cards[0];
    const cv = h('canvas', { width: (CW + 8) * Z, height: (CH + 8) * Z, className: 'stylecv', style: 'width:' + (CW + 8) * Z + 'px;height:' + (CH + 8) * Z + 'px' });
    const box = (k) => { const b = st[k]; return k === 'cost' || k === 'art' || k === 'text' ? [b.x, b.y, b.w, b.h] : k === 'title' ? [b.x, b.y - 1, b.w, 14] : b.align === 'center' ? [b.x - 20, b.y - 1, 40, 14] : b.align === 'right' ? [b.x - 40, b.y - 1, 40, 14] : [b.x, b.y - 1, 40, 14]; };
    const upd = () => {
      const x = cv.getContext('2d'), c = sample();
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(Z, 0, 0, Z, 0, 0); x.imageSmoothingEnabled = false;
      if (c) CE.drawCard(x, P, c, 4, 4, { style: st });
      CE.CARD_PARTS.forEach(p => { // 부품 자리: 점선 네모 (고른 것은 노랑)
        if (!st[p[0]].show) return;
        const b = box(p[0]);
        x.setLineDash([2, 2]); x.lineWidth = 0.5; x.strokeStyle = pv.part === p[0] ? '#ffe27a' : 'rgba(255,255,255,.35)'; x.strokeRect(4 + b[0] + 0.25, 4 + b[1] + 0.25, b[2] - 0.5, b[3] - 0.5); x.setLineDash([]);
      });
    };
    ed.onFont = upd;
    const o = { after: upd }, rer = { after: () => ed.render() };
    // 미리보기에서 부품을 끌어 옮긴다
    let drag = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / Z - 4, (e.clientY - r.top) / Z - 4]; };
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
      U.btn(P.settings.cardStyle === st.id ? '✔ 게임 기본 디자인' : '게임 기본으로 쓰기', () => { P.settings.cardStyle = P.settings.cardStyle === st.id ? '' : st.id; ed.touch(); ed.render(); }, P.settings.cardStyle === st.id ? 'on' : ''),
      U.btn('복제', () => newStyle(P, st)),
      U.btn('삭제', async () => {
        if (!await U.sure('"' + st.name + '" 디자인을 지울까요? 이 디자인을 쓰던 카드는 등급·기본 디자인으로 돌아갑니다.')) return;
        P.cardStyles.splice(P.cardStyles.indexOf(st), 1); P.rarities.forEach(r => { if (r.style === st.id) r.style = ''; }); P.cards.forEach(c => { if (c.style === st.id) c.style = ''; });
        if (P.settings.cardStyle === st.id) P.settings.cardStyle = ''; ed.sel.cstyle = null; ed.touch(); ed.render();
      }, 'bad')));
    f.appendChild(U.row('이름', U.txt(st, 'name', { attrs: { onchange: () => ed.render() } })));
    f.appendChild(h('h3', null, '바탕'));
    const edgeOwn = { on: !!st.border };
    f.appendChild(U.row('바탕색', U.col(st, 'bg', o), h('span', { className: 'lbl' }, '테두리'), U.chk(edgeOwn, 'on', '직접 고른 색', { after: (v) => { st.border = v ? '#c0cbdc' : ''; ed.render(); } }), st.border ? U.col(st, 'border', o) : h('span', { className: 'hint' }, '(등급 색을 따름)'),
      h('span', { className: 'lbl' }, '두께'), U.num(st, 'bw', { min: 0, max: 8, after: upd }), U.chk(st, 'shadow', '그림자', { def: true, after: upd })));
    f.appendChild(U.row('머리띠', U.chk(st.head, 'show', '이름 뒤의 띠', { after: () => ed.render() }), st.head.show ? [h('span', { className: 'lbl' }, '높이'), U.num(st.head, 'h', { min: 0, max: CH, after: upd }), h('span', { className: 'lbl' }, '색'),
      U.chk({ on: !!st.head.color }, 'on', '직접 고른 색', { after: (v) => { st.head.color = v ? '#3a3f5c' : ''; ed.render(); } }), st.head.color ? U.col(st.head, 'color', o) : h('span', { className: 'hint' }, '(등급 색을 어둡게)')] : ''));
    f.appendChild(U.row('틀 그림', U.spritePick(st, 'frame', { cat: 'ui', after: upd }), U.btn('84×116 틀 그림 새로 그리기', () => {
      const sp = { id: CE.uid('sp'), name: st.name + ' 틀', cat: 'ui', w: CW, h: CH, px: new Array(CW * CH).fill(0) };
      for (let i = 0; i < CW * CH; i++) { const x = i % CW, y = (i / CW) | 0; if (x < 2 || y < 2 || x >= CW - 2 || y >= CH - 2) sp.px[i] = '#c0cbdc'; }
      P.sprites.push(sp); st.frame = sp.id; ed.sel.sprite = sp.id; ed.sel.frame = 0; ed.tab = 'art'; ed.touch(); ed.render();
    }, 'mini', '테두리만 있는 빈 틀을 만들어 픽셀아트 탭으로 갑니다. 투명한 곳으로 바탕과 카드 그림이 비쳐 보입니다')));
    f.appendChild(h('div', { className: 'hint' }, '틀 그림은 카드 전체(84×116)를 덮는 픽셀 그림입니다. 바탕·카드 그림 위, 글자 아래에 그려지므로 장식 테두리·무늬·칸막이를 마음대로 그릴 수 있습니다. 틀 그림을 쓰면 테두리 두께 0, 머리띠 끄기, 그림 바탕색 지우기를 함께 쓰면 깔끔합니다.'));

    f.appendChild(h('h3', null, '부품 (오른쪽 미리보기에서 끌어서 옮길 수 있습니다)'));
    const t = h('table', { className: 't', style: 'width:auto' });
    t.appendChild(h('tr', { className: 'hint' }, ['', '보이기', '가로', '세로', '너비', '높이', '색', ''].map(s => h('td', null, s))));
    CE.CARD_PARTS.forEach(([k, label]) => {
      const b = st[k], sized = k === 'cost' || k === 'art' || k === 'text', wide = sized || k === 'title', n = (key, mx) => U.num(b, key, { min: -20, max: mx, after: upd, attrs: { style: 'width:52px' } });
      const extra = [];
      if (k === 'cost') extra.push('칸 ', U.col(b, 'bg', o), ' 모양 ', U.sel(b, 'shape', [['box', '네모'], ['round', '둥근 네모'], ['none', '숫자만']], o));
      if (k === 'art') extra.push('바탕 ', U.chk({ on: !!b.bg }, 'on', '', { after: (v) => { b.bg = v ? '#0d0e15' : ''; ed.render(); } }), b.bg ? U.col(b, 'bg', o) : '');
      if (k === 'text') extra.push('숫자 ', U.col(b, 'num', o));
      if (k !== 'cost' && k !== 'art') extra.push(' 정렬 ', U.sel(b, 'align', [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']], o));
      t.appendChild(h('tr', { style: pv.part === k ? 'background:#2a2a1c' : '', onclick: () => { if (pv.part !== k) { pv.part = k; upd(); } } },
        h('td', null, label), h('td', null, U.chk(b, 'show', '', o)), h('td', null, n('x', CW)), h('td', null, n('y', CH)), h('td', null, wide ? n('w', CW) : ''), h('td', null, sized ? n('h', CH) : ''),
        h('td', null, k === 'art' ? '' : k === 'rar' ? [U.chk({ on: !!b.color }, 'on', '', { after: (v) => { b.color = v ? '#ffffff' : ''; ed.render(); } }), b.color ? U.col(b, 'color', o) : h('span', { className: 'hint' }, '등급 색')] : U.col(b, 'color', o)), h('td', null, extra)));
    });
    f.appendChild(t);
    f.appendChild(h('div', { className: 'hint' }, '자리는 카드 왼쪽 위에서부터의 픽셀입니다 (카드 한 장 = 84×116). 문구 칸을 넓히고 글자색을 밝게 하면 읽기 쉬워집니다. 그림 칸을 카드 전체로 키우고 틀 그림을 얹으면 전면 그림 카드가 됩니다.'));
    f.appendChild(U.btn('엔진 기본 배치로 되돌리기', () => { const d = CE.cardStyleDefaults(); CE.CARD_PARTS.forEach(p => { st[p[0]] = d[p[0]]; }); ed.touch(); ed.render(); }, 'mini'));

    f.appendChild(h('h3', null, '이 디자인을 쓰는 곳'));
    f.appendChild(h('div', { className: 'chips' }, '등급: ', P.rarities.map(r => h('label', { className: 'chk', style: 'color:' + r.color }, h('input', { type: 'checkbox', checked: r.style === st.id, onchange: (e) => { r.style = e.target.checked ? st.id : ''; ed.touch(); ed.render(); } }), r.name))));
    const mine = users(P, st).cards;
    f.appendChild(h('div', { className: 'hint' }, '카드 한 장씩 고르기: 카드 편집의 "디자인" 칸. ' + (mine.length ? '지금 이 디자인을 직접 고른 카드: ' + mine.slice(0, 12).map(c => c.name).join(', ') + (mine.length > 12 ? ' 외 ' + (mine.length - 12) + '장' : '') : '아직 직접 고른 카드는 없습니다.')));
    const folders = [...new Set(P.cards.map(c => c.folder || '기본'))].sort();
    f.appendChild(h('div', { className: 'bar' }, '폴더째 입히기: ', folders.map(fd => U.btn('📁 ' + fd, () => { P.cards.forEach(c => { if ((c.folder || '기본') === fd) c.style = st.id; }); ed.touch(); ed.render(); U.status('"' + fd + '" 폴더의 카드에 이 디자인을 입혔습니다', 'ok'); }, 'mini'))));

    upd();
    const side = h('div', { className: 'col side', style: 'width:' + ((CW + 8) * Z + 24) + 'px' }, h('h3', null, '미리보기'), cv,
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
})();
