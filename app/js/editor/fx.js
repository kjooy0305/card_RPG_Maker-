/* 에디터 — 연출 (runtime/fx.js): 이벤트 명령의 입력 칸(화면 효과·큰 글자·맵 뜯어고치기·이질적인 존재 등장),
   캐릭터의 "화질"과 기믹 "뜯어고치는 자", 화면·설정 탭의 연출 설정, 샘플 게임의 "연출 시험장".
   다른 파일을 고치지 않고 열려 있는 자리(CE.mapEdit.actFields · CE.bossForm · CE.sampleProject)를 감싼다. */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h, M = CE.mapEdit;
  const hint = (t) => h('div', { className: 'hint', style: 'flex-basis:100%' }, t);

  /* ---------- 이벤트 명령의 입력 칸 ---------- */
  const fields0 = M.actFields;
  M.actFields = function (P, a, r, redraw) {
    const tiles = (P.tiles || []).map(t => [t.id, t.name]);
    r.style.flexWrap = 'wrap';
    if (a.a === 'fx') {
      if (!a.k) a.k = 'bars';
      if (a.n == null) a.n = 100;
      r.append(U.sel(a, 'k', CE.FX_KINDS, { after: redraw }));
      if (a.k === 'stop') r.append(U.num(a, 'ms', { min: 20, max: 600, step: 10, blank: true, ph: '80' }), '밀리초');
      else if (a.k !== 'off') {
        r.append('세기', U.num(a, 'n', { min: 0, max: a.k === 'zoom' ? 300 : 100, step: 5 }), '%', h('span', { className: 'lbl' }, '걸리는 시간'), U.num(a, 'ms', { min: 0, step: 50, blank: true, ph: '0' }), '밀리초', U.chk(a, 'wait', '끝날 때까지 기다린다', { def: true }));
        if (a.k === 'tint') r.append(h('span', { className: 'lbl' }, '색'), U.col(a, 'color'));
        if (a.k === 'dark') r.append(h('span', { className: 'lbl' }, '보이는 둘레'), U.num(a, 'r', { min: 1, max: 12, step: 0.5, blank: true, ph: '3.2' }), '칸');
      } else r.append('걸리는 시간', U.num(a, 'ms', { min: 0, step: 50, blank: true, ph: '0' }), '밀리초');
      r.append(hint(a.k === 'off' ? '켜 둔 화면 효과를 모두 끕니다.' : a.k === 'stop' ? '게임이 아주 잠깐 멈춥니다. 무언가 맞거나 부서지는 순간의 무게를 줍니다.' : a.k === 'shake' ? '세기가 점점 잦아드는 흔들림입니다. 세기 100% = 6픽셀.'
        : '세기 0% 로 다시 부르면 꺼집니다. 켜 둔 효과는 맵을 옮겨도, 저장했다 이어 해도 남습니다.' + (a.k === 'zoom' ? ' 확대한 동안에는 칸을 누를 수 없으니 컷신에서만 쓰고 끝나면 0% 로 돌려 주세요.' : a.k === 'bars' ? ' 띠가 화면 아래쪽 단추를 가리니 컷신이 끝나면 꺼 주세요.' : '')));
    } else if (a.a === 'title') {
      r.append(U.txt(a, 'text', { ph: '큰 글자 (예: 제 2 장)' }), U.txt(a, 'sub', { ph: '작은 글 (비워도 됨)' }), U.num(a, 'n', { min: 600, step: 100, blank: true, ph: '2400' }), '밀리초', U.chk(a, 'wait', '사라질 때까지 기다린다', { def: true }));
      r.append(hint('화면 가운데에 픽셀 글자가 아닌 가늘고 매끄러운 글자가 떠올랐다 사라집니다.'));
    } else if (a.a === 'tear') {
      if (!a.k) a.k = 'hole';
      if (!a.shape) a.shape = 'around';
      if (a.k === 'tile' && !a.tile && tiles[0]) a.tile = tiles[0][0];
      r.append(U.sel(a, 'shape', [['around', '둘레 (마름모)'], ['rect', '네모 영역']], { after: redraw }));
      if (a.shape === 'rect') r.append('왼쪽 위 칸', U.num(a, 'x', { min: 0 }), ',', U.num(a, 'y', { min: 0 }), '크기', U.num(a, 'w', { min: 1, blank: true, ph: '1' }), '×', U.num(a, 'h', { min: 1, blank: true, ph: '1' }));
      else r.append(U.sel(a, 'who', [['', '이 이벤트'], ['player', '주인공']]), '둘레', U.num(a, 'r', { min: 0, max: 8, blank: true, ph: '1' }), '칸');
      r.append(h('span', { className: 'lbl' }, '어떻게'), U.sel(a, 'k', [['hole', '찢어서 구멍으로 (지나갈 수 없음)'], ['tile', '찢고 다른 타일로 바꿈'], ['mend', '찢긴 칸을 되돌림']], { after: redraw }));
      if (a.k === 'tile') r.append(U.sel(a, 'tile', tiles));
      if (a.k !== 'mend') r.append(U.chk(a, 'keep', '맵을 나갔다 와도·저장해도 남는다', { def: true }));
      r.append(hint('바닥 타일이 종이처럼 찢겨 조각으로 날아갑니다. 구멍은 픽셀이 아닌 매끄러운 어둠으로 그려지고, 지나갈 수 없습니다. 누가 서 있는 칸은 구멍이 되지 않습니다(타일 바꾸기는 됩니다).'));
    } else if (a.a === 'intrude') {
      if (!a.k) a.k = ((P.chars || []).find(c => c.look || c.gimmick === 'rewrite') || (P.chars || []).find(c => c.side === 'enemy') || {}).id || '';
      r.append(U.pick(a, 'k', (P.chars || []).filter(c => c.side === 'enemy')), U.sel(a, 'at', [['', '이 이벤트 자리 근처'], ['xy', '정한 칸']], { after: redraw }));
      if (a.at === 'xy') r.append(U.num(a, 'x', { min: 0 }), ',', U.num(a, 'y', { min: 0 }));
      r.append(h('span', { className: 'lbl' }, '둘레 바닥'), U.sel(a, 'tile', [['', '찢겼다가 되돌아옴']].concat(tiles.map(t => [t[0], '이 타일로 고쳐져 남음: ' + t[1]]))));
      r.append(U.chk(a, 'title', '이름을 큰 글자로 띄운다', { def: true }), U.txt(a, 'sub', { ph: '이름 아래 작은 글 (비워도 됨)' }), U.chk(a, 'battle', '나타난 뒤 전투 시작', { def: true }));
      r.append(hint('영화 띠가 내려오고 화면에서 색이 빠진 뒤, 바닥이 찢기고 그 구멍에서 캐릭터가 솟아오릅니다. 캐릭터 탭에서 "화질"을 픽셀이 아닌 것으로 정해 두면 픽셀 맵 위에 혼자 매끄러운 그림으로 나타납니다(정하지 않으면 눈 덩어리).'));
    } else return fields0(P, a, r, redraw);
  };

  /* ---------- 캐릭터 탭(적): 화질 · 기믹 "뜯어고치는 자" ---------- */
  const boss0 = CE.bossForm;
  CE.bossForm = function (c) {
    const box = boss0 ? boss0(c) : h('div', null), P = ed.P;
    if (c.gimmick === 'rewrite') {
      box.appendChild(U.row('뜯어고치기', U.num(c, 'gEvery', { min: 1, max: 9, blank: true, ph: '2' }), '턴마다 · 한 번에', U.num(c, 'gCount', { min: 1, max: 9, blank: true, ph: '3' }), '칸 · 구멍 최대', U.num(c, 'gMax', { min: 1, max: 60, blank: true, ph: '14' }), '개'));
      box.appendChild(U.row('찢기는 피해', U.num(c, 'gDmg', { min: 0, max: 99, blank: true, ph: '4' }), h('span', { className: 'lbl' }, '구멍 대신'), U.sel(c, 'gTile', [['', '(구멍을 낸다)']].concat((P.tiles || []).map(t => [t.id, '이 타일로 바꾼다: ' + t.name])))));
      box.appendChild(h('div', { className: 'hint' }, '상대가 선 칸과 그 둘레를 예고한 뒤 바닥을 찢어 냅니다. 그 칸에 서 있으면 칸 대신 몸이 찢겨 피해를 받고, 비어 있으면 지나갈 수 없는 구멍이 됩니다(상대를 완전히 가두지는 않습니다). 구멍이 최대 수를 넘으면 오래된 것부터 아물고, 쓰러뜨리거나 전투가 끝나면 모두 되돌아옵니다. "구멍 대신" 타일을 고르면 맵이 그 타일로 바뀐 채 남습니다.'));
    }
    box.appendChild(h('h3', null, '화질 (픽셀 맵 위에서 혼자 다르게 보이기)'));
    box.appendChild(U.row('화질', U.sel(c, 'look', CE.LOOKS, { after: () => ed.render() })));
    if (c.look) {
      box.appendChild(U.row('크기', U.num(c, 'lookScale', { min: 0.3, max: 4, step: 0.1, blank: true, ph: '1' }), '배', c.look === 'smooth' ? '' : [h('span', { className: 'lbl' }, '눈 색'), U.col(c, 'lookColor')]));
      box.appendChild(h('div', { className: 'hint' }, c.look === 'smooth' ? '이 캐릭터의 그림을 픽셀 칸에 맞추지 않고 크고 매끄럽게 그립니다. 가져온 큰 그림(일러스트·사진)을 쓰면 픽셀 세계에 다른 화질의 것이 끼어든 것처럼 보입니다.'
        : '그림 없이 엔진이 직접 매끄러운 선과 번지는 그림자로 그립니다. 눈이 주인공을 따라 움직입니다. 칸보다 훨씬 크게 그려지므로 둘레에 빈 칸이 있는 곳에 세우는 편이 좋습니다.'));
    }
    return box;
  };

  /* ---------- 화면·설정 탭: 연출 ---------- */
  CE.fxForm = function (S, after) {
    const F = S.fx = Object.assign(CE.fxDefaults(), S.fx || {}), o = { after: () => { if (after) after(); } };
    return h('div', null, h('h3', null, '연출 (타격감)'),
      U.row('맞는 순간', U.chk(F, 'hitstop', '순간 정지 (피해가 클수록 조금 더 길게 멈춤)', o), '흔들림 세기', U.num(F, 'shake', Object.assign({ min: 0, max: 3, step: 0.1 }, o)), '배 (0 = 끔)'),
      U.row('그 밖', U.chk(F, 'death', '쓰러지면 조각으로 흩어짐', o), U.chk(F, 'lowHp', '체력이 1/4 아래면 화면 가장자리가 붉게 뜀', o)),
      h('div', { className: 'bar' }, U.btn('▶ 싸우면서 확인하기', () => { const P = ed.P, m = CE.byId(P.maps, 'm_fxlab') || (P.maps || []).find(q => (q.objects || []).some(x => x.type === 'unit')); if (!m) return U.status('적이 놓인 맵이 없습니다', 'bad'); ed.sel.map = m.id; ed.play('map'); }, 'mini', '적이 있는 맵(샘플은 연출 시험장)에서 바로 플레이해 타격감을 봅니다. 돌아오기는 F4')),
      h('div', { className: 'hint' }, '규칙은 바뀌지 않고 보이는 것만 달라집니다. 화면 효과(영화 띠·어둠·흑백·잡음·찢김·확대), 큰 글자, 맵 뜯어고치기, 이질적인 존재 등장은 이벤트 명령의 "연출" 묶음에 있습니다. 이펙트마다 흔들지·번쩍일지는 이펙트·기믹 탭에서 정하고, 여기서는 흔들림 전체의 세기만 정합니다.'));
  };

  /* ---------- 샘플 게임: 연출 시험장 ---------- */
  function addFxDemo(P) {
    const forest = CE.byId(P.maps, 'm_forest');
    if (CE.byId(P.maps, 'm_fxlab') || !forest || !CE.byId(P.tiles, 'tl_stone') || !CE.byId(P.tiles, 'tl_wall')) return P;
    const sp = (re) => (P.sprites.find(s => re.test(s.name)) || P.sprites.find(s => s.cat === 'char') || {}).id || '';
    const page = (o) => Object.assign({ cond: {}, sprite: '', dir: 2, move: '', freq: 3, through: false, prio: 'same', trigger: 'action', list: [] }, o);
    const bite = (P.chars.find(c => c.side === 'enemy' && (c.deck || []).length) || { deck: [] }).deck;
    P.chars.push({ id: 'ch_intruder', name: '이곳의 것이 아닌 것', side: 'enemy', sprite: '', hp: 38, move: 1, energy: 1, aggro: 6, ai: 'rush', gold: 80, exp: 50, deck: JSON.parse(JSON.stringify(bite)),
      look: 'watcher', lookScale: 1, lookColor: '#c8322e', gimmick: 'rewrite', gEvery: 2, gCount: 3, gMax: 10, gDmg: 4, desc: '픽셀로 그려지지 않은 것. 바닥을 찢어 구멍을 낸다. 쓰러뜨리면 맵이 되돌아온다.' });
    const W = 18, H = 11, cells = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'tl_wall' : 'tl_stone');
    const st = forest.objects.find(o => o.type === 'start') || { x: 2, y: 7 };
    let spot = null;
    for (let d = 2; d < 9 && !spot; d++) for (let y = st.y - d; y <= st.y + d && !spot; y++) for (let x = st.x - d; x <= st.x + d; x++) {
      if (x < 1 || y < 1 || x >= forest.w - 1 || y >= forest.h - 1 || Math.abs(x - st.x) + Math.abs(y - st.y) !== d) continue;
      if (!CE.mapUtil.blocked(P, forest, x, y) && !forest.objects.some(o => o.x === x && o.y === y)) { spot = [x, y]; break; }
    }
    const sign = sp(/표지|안내|sign/i), lever = sp(/레버|장치|상자|lever/i), altar = sp(/제단|비석|석상|수정|altar/i);
    P.maps.push({ id: 'm_fxlab', name: '연출 시험장', folder: '시연', w: W, h: H, bg: '#07080d', bgm: '', cells, heights: new Array(W * H).fill(0), deco: new Array(W * H).fill(''), roof: new Array(W * H).fill(''), clearGoal: false,
      objects: [{ type: 'start', x: 1, y: 5 }, { type: 'portal', x: 1, y: 1, toMap: 'm_forest', tx: spot ? spot[0] : st.x, ty: spot ? spot[1] : st.y },
        { type: 'event', x: 3, y: 3, name: '시험장 안내판', dlg: { cast: 'off' }, pages: [page({ sprite: sign, list: [{ c: 'text', who: 'none', text: '연출 시험장.\n가운데 장치: 화면 분위기(어둠·흑백·잡음)를 켜고 끈다.\n위쪽 장치: 바닥을 찢었다가 되돌린다.\n오른쪽 끝: 이곳의 것이 아닌 것을 부른다.' }] })] },
        { type: 'event', x: 6, y: 7, name: '분위기 장치', dlg: { cast: 'off' }, pages: [page({ sprite: lever, list: [{ c: 'choice', text: '화면 분위기를 바꿀까?', options: [
          { label: '어둠 속으로', list: [{ c: 'fx', k: 'dark', n: 92, ms: 900, r: 3 }, { c: 'fx', k: 'grain', n: 60, ms: 300, wait: false }, { c: 'fx', k: 'vig', n: 60, ms: 300 }] },
          { label: '색을 뺀다', list: [{ c: 'fx', k: 'mono', n: 90, ms: 800 }, { c: 'fx', k: 'grain', n: 70, ms: 300 }] },
          { label: '제목을 띄운다', list: [{ c: 'fx', k: 'bars', n: 100, ms: 400 }, { c: 'title', text: '연출 시험장', sub: '픽셀이 아닌 글자', n: 2400 }, { c: 'fx', k: 'bars', n: 0, ms: 400 }] },
          { label: '모두 끈다', list: [{ c: 'fx', k: 'off', ms: 600 }] }] }] })] },
        { type: 'event', x: 8, y: 2, name: '찢는 장치', dlg: { cast: 'off' }, pages: [page({ sprite: lever, list: [{ c: 'fx', k: 'glitch', n: 70, ms: 0 }, { c: 'fx', k: 'stop', ms: 90 }, { c: 'wait', n: 180 }, { c: 'fx', k: 'glitch', n: 0, ms: 250 },
          { c: 'tear', shape: 'rect', x: 10, y: 2, w: 4, h: 2, k: 'hole', keep: false }, { c: 'text', who: 'none', text: '바닥이 종이처럼 찢겨 나갔다.\n(찢긴 칸은 지나갈 수 없다)' }, { c: 'tear', shape: 'rect', x: 10, y: 2, w: 4, h: 2, k: 'mend' }] })] },
        { type: 'event', x: 13, y: 6, name: '금 간 제단', dlg: { cast: 'off' }, pages: [
          page({ sprite: altar, list: [{ c: 'text', who: 'none', text: '제단에 금이 가 있다.\n금 사이로, 이 세계의 점들로 그려지지 않은 무언가가 보인다.' }, { c: 'choice', text: '들여다볼까?', options: [
            { label: '들여다본다', list: [{ c: 'self', k: 'A', on: true }, { c: 'intrude', k: 'ch_intruder', at: 'xy', x: 15, y: 5, tile: '', title: true, sub: '이곳의 점들로 그려지지 않았다', battle: true }] }, { label: '물러선다', list: [] }] }] }),
          page({ cond: { self: 'A' }, sprite: altar, list: [{ c: 'text', who: 'none', text: '제단은 조용하다.' }] })] }] });
    if (spot) forest.objects.push({ type: 'portal', x: spot[0], y: spot[1], toMap: 'm_fxlab', tx: 1, ty: 5 });
    return P;
  }
  const sample0 = CE.sampleProject;
  if (sample0) CE.sampleProject = function () { return addFxDemo(sample0.apply(this, arguments)); };
})();
