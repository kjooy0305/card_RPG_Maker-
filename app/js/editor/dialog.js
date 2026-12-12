/* 대화 탭: 대화 장면(배경·시간·인물·대사) 만들기와 미리보기. 대화 연출 편집 부품(화면·설정 탭, 맵 탭의 NPC 와 함께 씀) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };
  const BG = [['keep', '없음 — 대화 직전 화면 그대로'], ['color', '단색'], ['sprite', '그림']];
  const TIME = [['stop', '대화 중에는 게임 시간이 멈춘다'], ['flow', '대화 중에도 게임 시간이 흐른다']];
  const DEF = ['', '기본 설정 따름'];

  /* ---------- 대화 연출 편집 부품 ---------- */
  // st = { bg, color, sprite, fit, time, cast }. o.base 면 게임 전체 기본값(화면·설정 탭), 아니면 "기본 설정 따름"을 고를 수 있다.
  CE.dlgStyleEdit = function (box, st, o) {
    o = o || {};
    const re = { after: o.after }, base = !!o.base;
    const bg = [U.sel(st, 'bg', base ? BG : [DEF].concat(BG), re)];
    if (st.bg === 'color' || st.bg === 'sprite') bg.push(U.col(st, 'color', o.live ? { after: o.live } : null));
    if (st.bg === 'sprite') bg.push(U.spritePick(st, 'sprite', { cat: 'bg' }), U.sel(st, 'fit', [['cover', '화면에 꽉 차게'], ['tile', '바둑판처럼 깔기']], o.live ? { after: o.live } : null));
    if (st.bg === 'sprite' && !st.fit) st.fit = 'cover';
    box.appendChild(U.row('대화 배경', bg));
    box.appendChild(U.row('게임 시간', U.sel(st, 'time', base ? TIME : [DEF].concat(TIME), o.live ? { after: o.live } : null)));
    if (base) {
      box.appendChild(U.row('글자 속도', U.num(st, 'typeMs', { min: 0, max: 200 }), h('span', { className: 'hint' }, '글자 하나가 나오는 시간(1/1000초). 0이면 한 번에 표시. 20~40 정도면 타자기처럼 나오고, 누르면 바로 다 보입니다')));
      box.appendChild(U.row('뒤 화면', '어둡게', U.num(st, 'dim', { min: 0, max: 0.9, step: 0.1 }), h('span', { className: 'hint' }, '배경이 "없음"일 때 대화 직전 화면을 얼마나 어둡게 할지. 0이면 그대로')));
      box.appendChild(U.row('대화 인물', U.chk(st, 'cast', '말하는 인물의 그림을 대화창 위에 크게 보여 준다', { def: true, after: o.live })));
      box.appendChild(U.row('', U.chk(st, 'hero', 'NPC 와 대화할 때 주인공도 왼쪽에 함께 선다', { def: true, after: o.live })));
    } else box.appendChild(U.row('대화 인물', U.sel(st, 'cast', [DEF, ['on', '보이기'], ['off', '숨기기 (표지판·상자 등)']], o.live ? { after: o.live } : null)));
  };

  // 플레이 전에 알려 줄 문제
  CE.dialogProblems = function (P) {
    const out = [], has = (id) => !!CE.byId(P.dialogs, id);
    P.dialogs.forEach(d => d.lines.forEach((l, i) => { if (l.who && l.who !== '*' && !CE.byId(P.chars, l.who)) out.push('대화 "' + d.name + '" ' + (i + 1) + '번째 줄: 말하는 캐릭터가 없습니다'); }));
    P.maps.forEach(m => {
      if (m.intro && !has(m.intro)) out.push('맵 "' + m.name + '": 입장 대화가 없습니다');
      const acts = (l, who) => (l || []).forEach(a => { if (a.a === 'dialog' && !has(a.k)) out.push('맵 "' + m.name + '"의 ' + who + ': 재생할 대화 장면을 고르지 않았습니다'); });
      m.objects.forEach(o => (o.pages || []).forEach(pg => { acts(pg.acts, o.name || 'NPC'); (pg.choices || []).forEach(ch => acts(ch.acts, o.name || 'NPC')); }));
    });
    return out;
  };
  function usedBy(P, id) {
    const out = [];
    P.maps.forEach(m => {
      if (m.intro === id) out.push('맵 "' + m.name + '"에 들어올 때');
      m.objects.forEach(o => { if ((o.pages || []).some(pg => (pg.acts || []).concat(...(pg.choices || []).map(ch => ch.acts || [])).some(a => a.a === 'dialog' && a.k === id))) out.push(m.name + ' / ' + (o.name || 'NPC')); });
    });
    return out;
  }

  /* ---------- 대화 탭 ---------- */
  const pv = { from: 0 };
  ed.tabs.dialogs = {
    label: '대화',
    render(main, P) {
      const cur = CE.byId(P.dialogs, ed.sel.dialog) || P.dialogs[0];
      if (cur) ed.sel.dialog = cur.id;
      const list = h('div', { className: 'col list' });
      const newDialog = (folder) => {
        const hero = CE.byId(P.chars, P.settings.playerChar) || P.chars.find(c => c.side === 'player');
        const d = { id: CE.uid('dl'), name: '새 대화', folder: typeof folder === 'string' ? folder : (cur ? cur.folder : ''), bg: '', color: '#10121c', sprite: '', fit: 'cover', time: '', cast: '', lines: [{ who: hero ? hero.id : '', side: 'left', text: '여기에 대사를 적습니다.' }] };
        P.dialogs.push(d); ed.sel.dialog = d.id; pv.from = 0; ed.touch(); ed.render();
      };
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 대화 장면', () => newDialog(), 'pri')));
      // 폴더별 목록: 주요 이벤트·맵별로 나눠 둔다 (예: 1스테이지/보스, 마을/상점). 파일도 대화/<폴더>/ 에 저장된다
      list.appendChild(U.folderList({ key: 'dialogs', items: P.dialogs, folderOf: d => d.folder, setFolder: (d, f) => { d.folder = f; }, isOn: d => d === cur, onAdd: newDialog,
        onPick: d => { ed.sel.dialog = d.id; pv.from = 0; ed.render(); }, text: d => d.name + ' ' + d.lines.map(l => l.text).join(' '),
        row: d => ['◆ ', d.name, h('span', { className: 'sub' }, d.lines.length + '줄')], empty: '대화 장면이 없습니다.' }));
      if (cur) list.appendChild(U.row('폴더', U.folderInput(cur, 'folder', P.dialogs)));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '대화 장면은 배경·인물·대사를 묶은 한 편의 대화입니다.\n\n트는 방법\n· 맵 이벤트 탭 → 맵 정보 → "입장대화"\n· NPC 이벤트 명령 "대화 장면 재생"\n· 코드 api.playDialog(\'id\')\n\n목록의 찾기는 대사 내용도 찾습니다. 폴더는 끌어다 놓아 옮깁니다.\n\nNPC 에게 말을 걸 때의 대화는 맵 이벤트 탭에서 NPC 를 골라 "대화 연출"로 꾸밉니다.'));
      main.appendChild(list);
      // 모든 대화의 기본값도 여기서 고친다 (예전에는 "화면·설정" 탭에 있었다). 장면마다의 값은 위쪽 "대화 배경·게임 시간·대화 인물"
      const baseBox = () => { const b = h('div', null, h('h3', null, '모든 대화의 기본값')); CE.dlgStyleEdit(b, P.settings.dialog, { base: true, after: () => ed.render() }); b.appendChild(h('div', { className: 'hint' }, '장면이나 NPC 에서 "기본값"으로 둔 항목은 이 값을 따릅니다.')); return b; };
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '대화 장면이 없습니다. "+ 대화 장면"으로 만드세요.'), baseBox()));

      // 오른쪽 미리보기: 진짜 게임 화면 위에 이 대화를 튼다
      const cv = h('canvas', { style: 'width:100%;border:1px solid var(--line);background:#000;cursor:pointer' });
      let game = null, timer = 0;
      const restart = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (game) game.stop();
          const copy = Object.assign({}, P, { scripts: [], maps: P.maps.map(m => Object.assign({}, m, { intro: '' })) });
          game = CE.Game(cv, copy, { skipTitle: true, mute: true, onError() {}, storage: { getItem: () => null, setItem() {} } });
          const loop = () => game.X.playDialog(cur.id, Math.min(pv.from, Math.max(0, cur.lines.length - 1))).then(() => { pv.from = 0; if (!game.X.dead) loop(); });
          if (cur.lines.length) loop();
        }, 200);
      };
      ed.cleanup = () => { clearTimeout(timer); if (game) game.stop(); };
      const live = { after: restart };

      const f = h('div', { className: 'col form' });
      f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '대화 장면 편집'), h('span', { className: 'grow' }),
        U.btn('복제', () => { const n = JSON.parse(JSON.stringify(cur)); n.id = CE.uid('dl'); n.name += ' 복사'; P.dialogs.push(n); ed.sel.dialog = n.id; ed.touch(); ed.render(); }),
        U.btn('삭제', async () => {
          if (!await U.sure('"' + cur.name + '" 대화 장면을 지울까요?')) return;
          P.dialogs.splice(P.dialogs.indexOf(cur), 1); P.maps.forEach(m => { if (m.intro === cur.id) m.intro = ''; });
          ed.sel.dialog = null; ed.touch(); ed.render();
        }, 'bad')));
      f.appendChild(U.row('이름', U.txt(cur, 'name', { attrs: nameDone })));
      CE.dlgStyleEdit(f, cur, { after: () => ed.render(), live: restart });
      f.appendChild(h('h3', null, '대사'));
      const chars = P.chars.map(c => [c.id, c.name]);
      cur.lines.forEach((l, i) => {
        const c = l.who && l.who !== '*' ? CE.byId(P.chars, l.who) : null;
        if (l.who && !l.side) l.side = c && c.side === 'player' ? 'left' : 'right';
        const head = h('div', { className: 'bar' }, h('b', null, (i + 1) + '. '), U.sel(l, 'who', [['', '해설 (인물 없음)']].concat(chars, [['*', '직접 정하기…']]), { after: () => {
          const nc = CE.byId(P.chars, l.who); if (nc) l.side = nc.side === 'player' ? 'left' : 'right'; else if (l.who === '*' && !l.side) l.side = 'right';
          ed.render();
        } }));
        if (l.who === '*') head.append(U.txt(l, 'name', { ph: '이름', cls: ' ', attrs: { style: 'width:110px' }, after: restart }), U.spritePick(l, 'sprite', { cat: 'portrait' }));
        if (l.who) head.appendChild(U.sel(l, 'side', [['left', '왼쪽에 선다'], ['right', '오른쪽에 선다']], live));
        if (c) head.appendChild(U.thumb(CE.byId(P.sprites, c.portrait || c.sprite), 24));
        head.append(h('span', { className: 'grow' }),
          U.btn('▶', () => { pv.from = i; restart(); }, 'mini', '이 줄부터 미리보기'),
          U.btn('▲', () => { if (i) { cur.lines.splice(i - 1, 0, cur.lines.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'),
          U.btn('▼', () => { if (i < cur.lines.length - 1) { cur.lines.splice(i + 1, 0, cur.lines.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'),
          U.btn('✕', () => { cur.lines.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'));
        f.appendChild(h('div', { className: 'page' }, head, U.txt(l, 'text', { area: true, rows: 2, ph: '대사 (줄바꿈 가능, :하트: 같은 픽셀 글자 사용 가능)', after: restart })));
      });
      f.appendChild(U.btn('+ 대사 추가', () => {
        const last = cur.lines[cur.lines.length - 1], prev = cur.lines[cur.lines.length - 2];
        const like = prev && last && prev.who !== last.who ? prev : last; // 두 사람이 번갈아 말하는 흐름을 이어 준다
        cur.lines.push(like ? { who: like.who, name: like.name, sprite: like.sprite, side: like.side, text: '' } : { who: '', text: '' });
        pv.from = cur.lines.length - 1; ed.touch(); ed.render();
      }, 'pri'));
      // 끝의 선택지 (분기)
      cur.choices = cur.choices || [];
      f.appendChild(h('h3', null, '끝의 선택지 ', h('span', { className: 'hint' }, '대사가 다 끝난 뒤 고르게 합니다. 고른 것에 따라 스위치를 켜거나 다른 대화 장면으로 이어집니다')));
      if (cur.choices.length) f.appendChild(U.row('묻는 말', U.txt(cur, 'ask', { ph: '예: 어떻게 할까?', after: restart })));
      cur.choices.forEach((c, j) => f.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' }, (j + 1) + '. ', U.txt(c, 'label', { ph: '선택지 글', after: restart }),
        ' → 이어질 대화 ', U.pick(c, 'next', P.dialogs.filter(d => d !== cur), { none: '(끝)' }), ' 켤 스위치 ', U.txt(c, 'sw', { ph: '(없음)', cls: ' ', attrs: { style: 'width:100px' } }),
        U.btn('✕', () => { cur.choices.splice(j, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      f.appendChild(U.btn('+ 선택지', () => { cur.choices.push({ label: '선택지', next: '', sw: '' }); ed.touch(); ed.render(); }, 'mini'));
      f.appendChild(baseBox());
      main.appendChild(f);

      const used = usedBy(P, cur.id);
      main.appendChild(h('div', { className: 'col side', style: 'width:42%' }, h('h3', null, '미리보기'), cv,
        h('div', { className: 'bar', style: 'margin-top:4px' }, U.btn('처음부터 보기', () => { pv.from = 0; restart(); }, 'mini'), h('span', { className: 'hint' }, '화면을 누르면 다음 대사로 넘어갑니다')),
        h('h3', null, '이 대화가 나오는 곳'), h('div', { className: 'hint' }, used.length ? used.join('\n') : '아직 없습니다. 맵 탭의 "입장 대화"나 NPC 이벤트 명령 "대화 장면 재생"에서 고르세요.'),
        h('h3', null, '코드에서'), h('div', { className: 'hint' }, "api.playDialog('" + cur.id + "')"),
        h('div', { className: 'hint', style: 'margin-top:8px' }, '배경을 "없음"으로 두면 대화 직전의 게임 화면이 그대로 뒤에 보입니다. 배경 그림은 픽셀아트 탭에서 분류 "배경"으로 그립니다 (64×36 이면 화면에 딱 맞습니다).')));
      restart();
    }
  };
})();
