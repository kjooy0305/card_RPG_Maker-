/* 에디터 — "대전·진행" 탭: 맵 없이 카드만 내는 대전(P.duels)과, 대전·상점·휴식·이야기를 갈림길로 이은 진행(P.runs). 실행은 runtime/duel.js
   · 전투 방식(duel.modes = [{ type, ...값 }]): 등록부 CE.BATTLE_MODES(runtime/modes.js)의 params 를 읽어 입력 칸을 저절로 만든다 → CE.editModes
   · 탁자 시점(duel.view = 'table', duel.dealer = 판주, run.view = 'table'): 그리는 쪽은 runtime/table.js
   · 탁자 화면 그림(P.settings.tableArt = { 역할: 그림 id }): 왼쪽 목록 아래 한 곳에서만 잇는다. 역할 목록은 CE.TABLE_ART, 기본 그림은 CE.tableArtDefaults (둘 다 runtime/table.js)
   · 마주 선 대전 그림(P.settings.duelArt): 배경 그림이 없는 대전의 기본 배경(달·성채·폐허·단상) 부품. 같은 모양의 묶음으로 그 바로 아래에서 잇는다. CE.DUEL_ART · CE.duelArtDefaults (runtime/duel.js) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const view = { sub: 'duel' };
  const rer = { after: () => ed.render() };
  const rankCol = (d) => (CE.ROOM_KINDS[d.rank === 'boss' ? 'boss' : d.rank === 'elite' ? 'elite' : 'battle'] || ['', '#ff8d8d'])[1];
  const KIND_COL = { duel: '#ff8d8d', pick: '#ffb347', shop: '#ffd75e', rest: '#7dff8a', event: '#d7a8ff', win: '#ffd75e' };
  const kindName = (k) => (CE.RUN_KINDS.find(q => q[0] === k) || ['', '?'])[1];
  const names = (P, ids) => { const m = {}; (ids || []).forEach(id => { const c = CE.byId(P.chars, id); if (c) m[c.name] = (m[c.name] || 0) + 1; }); return Object.keys(m).map(k => k + (m[k] > 1 ? ' ×' + m[k] : '')).join(', '); };

  CE.newDuel = function (P) {
    const foe = P.chars.find(c => c.side === 'enemy');
    const d = { id: CE.uid('du'), name: '새 대전', foes: foe ? [foe.id] : [], allies: [], rank: '', bg: '', color: '#141622', bgm: '', reward: 'card', gold: 0, view: '', modes: [] };
    P.duels.push(d); return d;
  };
  CE.newRun = function (P) {
    const n1 = { id: CE.uid('nd'), name: '첫 대전', kind: 'duel', pool: P.duels[0] ? [P.duels[0].id] : [], next: [], goods: [] };
    const r = { id: CE.uid('rn'), name: '새 진행', title: P.settings.mode !== 'card', label: '', start: n1.id, bgm: '', nodes: [n1] };
    P.runs.push(r); return r;
  };

  function listCol(P) {
    const col = h('div', { className: 'col list' });
    const sb = (k, label) => U.btn(label, () => { view.sub = k; ed.render(); }, view.sub === k ? 'on' : '');
    col.appendChild(h('div', { className: 'bar' }, sb('duel', '대전 ' + P.duels.length), sb('run', '진행 ' + P.runs.length)));
    if (view.sub === 'duel') {
      col.appendChild(h('div', { className: 'bar' }, U.btn('+ 대전', () => { ed.sel.duel = CE.newDuel(P).id; ed.touch(); ed.render(); }, 'pri')));
      // 대전의 진행 방식 (모든 대전에 공통)
      col.appendChild(h('div', { className: 'hint', style: 'margin:6px 0 2px' }, '대전의 진행 방식'));
      col.appendChild(U.sel(P.settings, 'duelRule', [['turn', '턴제 (내 턴에 여러 장 → 턴 종료)'], ['same', '맵 전투와 같게 (화면·설정의 이동 규칙)']], rer));
      col.appendChild(h('div', { className: 'hint', style: 'margin-bottom:8px' }, P.settings.duelRule === 'same' ? '맵 전투와 같은 규칙. "걸음마다"라면 카드 한 장마다 상대도 한 번 행동하고, 기다리면 행동력 +1, 손패는 다 써야 새로 뽑습니다.' : '턴마다 행동력이 가득 차고 손패를 새로 뽑습니다. 낼 만큼 내고 "턴 종료"를 누르면 상대가 행동합니다.'));
      P.duels.forEach(d => col.appendChild(U.item(ed.sel.duel === d.id, () => { ed.sel.duel = d.id; ed.render(); }, h('span', { style: 'color:' + rankCol(d) }, '⚔'), d.name, h('span', { className: 'sub' }, names(P, d.foes)))));
      col.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '대전 = 맵도 이동도 없이, 마주 서서 카드만 내는 전투 한 판입니다. 누가 나오는지와 배경·보상만 정하면 됩니다.\n\n쓰는 곳 세 가지:\n① "진행"의 칸으로 이어 붙여 카드 게임만으로 된 게임을 만든다\n② 맵이 있는 게임의 이벤트 명령 "카드 대전"으로 중간에 끼워 넣는다\n③ 제목 화면에 단추로 내놓아 어떤 게임에서든 바로 한다'));
    } else {
      col.appendChild(h('div', { className: 'bar' }, U.btn('+ 진행', () => { ed.sel.run = CE.newRun(P).id; ed.touch(); ed.render(); }, 'pri')));
      P.runs.forEach(r => col.appendChild(U.item(ed.sel.run === r.id, () => { ed.sel.run = r.id; ed.render(); }, h('span', { style: 'color:#d7a8ff' }, '◈'), r.name,
        h('span', { className: 'sub' }, (P.settings.mode === 'card' && (P.settings.startRun === r.id || (!CE.byId(P.runs, P.settings.startRun) && P.runs[0] === r)) ? '시작 ' : '') + (r.title ? '제목 단추 ' : '') + r.nodes.length + '칸'))));
      col.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '진행 = 대전·상점·휴식·이야기 칸을 이어 놓은 길입니다.\n\n· 칸의 "다음 칸"을 하나만 고르면 차례로 이어지고\n· 둘 이상 고르면 갈림길이 되어 플레이어가 고르며\n· "상대 고르기" 칸은 목록에서 상대를 골라 한 판 합니다.\n\n다음 칸이 없는 칸을 마치면 그 진행은 끝납니다(승리).'));
    }
    col.appendChild(artBox(P, ART_SETS.table));
    col.appendChild(artBox(P, ART_SETS.duel));
    return col;
  }
  /* ---------- 화면 그림 묶음: 역할마다 픽셀아트의 그림을 잇는다 (비우면 런타임의 기본 그림) ----------
     탁자 화면(settings.tableArt · runtime/table.js)과 마주 선 대전(settings.duelArt · runtime/duel.js)이 같은 부품을 쓴다.
     묶음 = { key(settings 의 이름), title, open(펼침 상태를 기억할 view 의 이름), list() → 역할 목록, defs() → 새로 구운 기본 그림들, def(역할) → 기본 그림 하나, tag(꺼낸 그림의 이름 머리), file, intro, outro } */
  const ART_SETS = {
    table: { key: 'tableArt', title: '탁자 화면 그림', open: 'art', list: () => CE.TABLE_ART || [], defs: () => (CE.tableArtDefaults ? CE.tableArtDefaults() : null), def: (r) => (CE.tableArtDefault ? CE.tableArtDefault(r) : null), tag: '탁자 · …', file: 'runtime/table.js', what: '탁자 화면',
      intro: '탁자 시점 대전과 탁자 위 길 지도에 나오는 모든 그림입니다. 역할마다 픽셀아트의 그림을 잇습니다. 비워 두면 기본 그림이 나옵니다.',
      outro: '크기는 기본 그림과 달라도 됩니다(64×64 까지). 판주를 대전마다 다른 인물로 바꾸려면 그 대전의 "판주 그림"을 고르세요 — 그러면 여기의 판주(머리·몸) 대신 그 그림 한 장이 나옵니다.\n불빛·어둠·비·그림자 같은 효과와 패의 틀·체력 띠는 그림이 아니라서 여기에 없습니다.' },
    duel: { key: 'duelArt', title: '마주 선 대전 그림', open: 'art2', list: () => CE.DUEL_ART || [], defs: () => (CE.duelArtDefaults ? CE.duelArtDefaults() : null), def: (r) => (CE.duelArtDefault ? CE.duelArtDefault(r) : null), tag: '대전 · …', file: 'runtime/duel.js', what: '마주 선 대전',
      intro: '마주 서서 싸우는 대전의 기본 배경(달 · 먼 성채 · 떠 있는 바위 · 폐허 · 돌 단상)을 이루는 부품입니다. 대전에 "배경 그림"을 고르지 않았을 때 이 부품들로 배경을 조립합니다. 비워 두면 기본 그림이 나옵니다.',
      outro: '부품은 화면에 3배로 놓입니다. 크기는 기본 그림과 달라도 됩니다(64×64 까지).\n달무리·불빛·아래쪽 어둠 같은 효과와 체력 띠·꼬리표는 그림이 아니라서 여기에 없습니다. 대전마다 정한 "배경색"은 이 배경 위에 옅게 배어 듭니다.' }
  };
  // 아직 이어지지 않은(또는 이어 둔 그림이 지워진) 역할의 기본 그림을 픽셀아트에 넣고 잇는다 → 꺼낸 개수. 전에 꺼내 둔 그림(ta_<역할> · da_<역할>)이 남아 있으면 새로 만들지 않고 그것을 다시 잇는다
  function artExport(P, set) {
    const defs = set.defs(); if (!defs) return 0;
    const TA = P.settings[set.key] && typeof P.settings[set.key] === 'object' ? P.settings[set.key] : (P.settings[set.key] = {});
    let n = 0;
    defs.forEach(q => {
      if (CE.byId(P.sprites, TA[q.role])) return;
      if (!CE.byId(P.sprites, q.sprite.id)) P.sprites.push(q.sprite);
      TA[q.role] = q.sprite.id; n++;
    });
    return n;
  }
  CE.tableArtExport = (P) => artExport(P, ART_SETS.table);
  CE.duelArtExport = (P) => artExport(P, ART_SETS.duel);
  function artBox(P, set) {
    const list = set.list(), S = P.settings;
    if (!S[set.key] || typeof S[set.key] !== 'object') S[set.key] = {};
    const TA = S[set.key], linked = list.filter(a => CE.byId(P.sprites, TA[a.role])).length;
    const box = h('details', { open: !!view[set.open], ontoggle: (e) => { view[set.open] = !!e.target.open; }, style: 'margin-top:12px;border-top:1px solid var(--line);padding-top:8px' },
      h('summary', { style: 'cursor:pointer' }, h('b', null, set.title), h('span', { className: 'sub' }, '  ' + linked + ' / ' + list.length + ' 이음')));
    if (!list.length) { box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, set.what + ' 파일(' + set.file + ')을 읽지 못해 그림 목록이 없습니다. 이어 둔 값은 그대로 보존됩니다.')); return box; }
    box.appendChild(h('div', { className: 'hint', style: 'margin:6px 0' }, set.intro));
    box.appendChild(h('div', { className: 'bar' }, U.btn('기본 그림을 픽셀아트로 꺼내기', () => {
      const n = artExport(P, set);
      if (n) { ed.touch(); U.status(set.what + '의 기본 그림 ' + n + '개를 픽셀아트에 넣고 이었습니다 ("' + set.tag + '" — 픽셀아트 탭에서 고치면 게임에 그대로 나옵니다)'); } else U.status('모든 역할에 이미 그림이 이어져 있습니다');
      ed.render();
    }, linked < list.length ? 'pri' : '', '아직 이어지지 않은 역할의 기본 그림을 픽셀아트에 넣고 잇습니다. 그 뒤 픽셀아트 탭에서 고칠 수 있습니다')));
    let group = '';
    list.forEach(a => {
      if (a.group !== group) { group = a.group; box.appendChild(h('div', { className: 'hint', style: 'margin:8px 0 2px;color:var(--acc2, #ffd75e)' }, group)); }
      const cur = CE.byId(P.sprites, TA[a.role]), lost = !cur && !!TA[a.role];
      const pick = U.spritePick(TA, a.role, { cat: a.cat, after: () => { if (!TA[a.role]) delete TA[a.role]; } });
      if (!cur) { // 비어 있으면 기본 그림을 보여 준다
        const def = set.def(a.role);
        if (pick.firstChild && pick.replaceChild && def) pick.replaceChild(U.thumb(def, 28), pick.firstChild);
        if (pick.lastChild && pick.lastChild.nodeType === 3) pick.lastChild.textContent = lost ? '(지워진 그림 → 기본 그림)' : '(기본 그림)';
      }
      box.appendChild(h('div', { title: a.note, style: 'margin:3px 0' },
        h('div', { style: 'font-size:11px;color:' + (lost ? 'var(--bad)' : 'var(--dim)') }, a.name + '  ' + a.w + '×' + a.h + (a.n > 1 ? ' · ' + a.n + '장면' : '')),
        h('div', { className: 'bar' }, pick, cur ? U.btn('✎', () => { ed.sel.sprite = cur.id; ed.sel.frame = 0; ed.tab = 'art'; ed.render(); }, 'mini', '픽셀아트 탭에서 이 그림 고치기') : ''),
        a.n > 1 || /뒤집|되풀이|투명|모양만/.test(a.note) ? h('div', { className: 'hint', style: 'font-size:10px' }, a.note) : ''));
    });
    box.appendChild(h('div', { className: 'hint', style: 'margin-top:8px' }, set.outro));
    return box;
  }
  // 캐릭터 여러 명 (같은 캐릭터를 여러 번 넣을 수 있다)
  function charRows(P, f, arr, list, addLabel, max) {
    arr.forEach((id, i) => f.appendChild(h('div', { className: 'bar', style: 'margin-bottom:2px' }, (i + 1) + '. ',
      h('select', { onchange: (e) => { arr[i] = e.target.value; ed.touch(); ed.render(); } }, list.map(c => h('option', { value: c.id, selected: c.id === id }, c.name))),
      U.btn('✕', () => { arr.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
    f.appendChild(U.btn(addLabel, () => { if (list[0] && arr.length < max) { arr.push(list[0].id); ed.touch(); ed.render(); } }, 'mini'));
  }
  /* ---------- 전투 방식 목록 편집 (대전·맵·설정 어디서든 같은 부품) ----------
     list = [{ type, ...값 }] 을 직접 고친다. 고칠 때마다 onChange(없으면 ed.touch + ed.render). 등록부가 없으면(런타임 파일이 빠졌으면) 안내만 보여 준다. */
  const AW = 8, AH = 3, HALF = AW / 2;
  let brush = '';   // 지형 격자에 칠할 지형 id ('' = 지우기)
  const optsOf = (p) => (p.opts || []).map(o => Array.isArray(o) ? o : [o, String(o)]);
  const newMode = (type) => { const md = { type }; (((CE.BATTLE_MODES || {})[type] || {}).params || []).forEach(p => { if (p.def !== undefined) md[p.key] = p.def; }); if (type === 'terrain' && !md.cells) md.cells = {}; return md; };
  // 자리 격자: 왼쪽 4줄 = 우리 편, 오른쪽 4줄 = 상대. 가운데(x=3,4)의 가운데 줄부터 캐릭터가 선다
  function terrainGrid(md, changed) {
    const TR = CE.TERRAINS || {}, ids = Object.keys(TR), box = h('div', { className: 'terraingrid' });
    if (!ids.length) { box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '지형 목록(CE.TERRAINS)이 없어 자리를 칠할 수 없습니다.')); return box; }
    if (!md.cells || typeof md.cells !== 'object') md.cells = {};
    if (brush && !TR[brush]) brush = '';
    const pal = h('div', { className: 'bar', style: 'margin:4px 0' }, '칠할 지형 ',
      U.btn('지우기', () => { brush = ''; ed.render(); }, 'mini' + (brush === '' ? ' on' : '')),
      ids.map(id => h('button', { className: 'mini' + (brush === id ? ' on' : ''), title: TR[id].desc || '', style: 'border-bottom:3px solid ' + (TR[id].color || '#888'), onclick: () => { brush = id; ed.render(); } }, TR[id].name || id)));
    box.appendChild(pal);
    const g = h('div', { style: 'display:grid;grid-template-columns:repeat(4,44px) 14px repeat(4,44px);gap:2px;align-items:stretch;width:max-content' });
    for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
      if (x === HALF) g.appendChild(h('div', { style: 'text-align:center;color:var(--dim);font-size:10px;line-height:30px' }, y === 1 ? '⚔' : ''));
      const k = x + ',' + y, t = TR[md.cells[k]], first = y === 1 && (x === HALF - 1 || x === HALF);
      g.appendChild(h('button', { className: 'mini', title: (x < HALF ? '우리 편' : '상대') + ' 자리 ' + k + (t ? ' — ' + (t.name || md.cells[k]) + (t.desc ? ': ' + t.desc : '') : md.cells[k] ? ' — 없는 지형 ' + md.cells[k] : ''),
        style: 'height:30px;padding:0;font-size:11px;border:1px solid ' + (first ? 'var(--acc2, #ffd75e)' : 'var(--line)') + ';background:' + (t ? (t.color || '#888') : md.cells[k] ? 'var(--bad)' : 'rgba(255,255,255,.03)') + ';color:' + (t ? '#10121c' : 'var(--dim)'),
        onclick: () => { if (brush) md.cells[k] = brush; else delete md.cells[k]; changed(); } }, t ? (t.name || md.cells[k]) : md.cells[k] ? '?' : first ? '·' : ''));
    }
    box.appendChild(g);
    box.appendChild(h('div', { className: 'hint' }, '왼쪽 4줄이 우리 편, 오른쪽 4줄이 상대 자리입니다. 캐릭터는 가운데(테두리가 밝은 칸)부터 바깥으로, 가운데 줄이 차면 위·아래 줄에 섭니다.'));
    box.appendChild(h('div', { className: 'hint' }, ids.map(id => (TR[id].name || id) + (TR[id].desc ? ' — ' + TR[id].desc : '')).join('\n')));
    return box;
  }
  CE.editModes = function (list, onChange) {
    const REG = CE.BATTLE_MODES || {}, types = Object.keys(REG), box = h('div', { className: 'modelist' });
    const changed = () => { if (onChange) onChange(list); else { ed.touch(); ed.render(); } };
    const o = { after: changed };
    list.forEach((md, i) => {
      const def = REG[md.type];
      const card = h('div', { style: 'border:1px solid var(--line);border-left:3px solid ' + (def ? '#8fd3ff' : 'var(--bad)') + ';border-radius:6px;padding:6px 10px;margin:6px 0;background:rgba(255,255,255,.02)' });
      card.appendChild(h('div', { className: 'bar' }, h('b', null, def ? (def.name || md.type) : '모르는 방식: ' + md.type), h('span', { className: 'grow' }),
        U.btn('▲', () => { if (i) { list.splice(i - 1, 0, list.splice(i, 1)[0]); changed(); } }, 'mini'), U.btn('✕', () => { list.splice(i, 1); changed(); }, 'mini bad')));
      if (!def) { card.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, types.length ? '이 방식은 등록부(CE.BATTLE_MODES)에 없습니다. 스크립트로 더한 방식이면 그 스크립트가 켜져 있는지 확인하세요. 값: ' + JSON.stringify(md) : '전투 방식 파일(runtime/modes.js)을 읽지 못해 값을 고칠 수 없습니다. 값은 그대로 보존됩니다: ' + JSON.stringify(md))); box.appendChild(card); return; }
      if (def.desc) card.appendChild(h('div', { className: 'hint' }, def.desc));
      (def.params || []).forEach(p => {
        if (md[p.key] === undefined && p.def !== undefined) md[p.key] = p.def;
        const inp = p.kind === 'bool' ? U.chk(md, p.key, '켬', o)
          : p.kind === 'sel' ? U.sel(md, p.key, optsOf(p), o)
          : U.num(md, p.key, { min: p.min == null ? 0 : p.min, max: p.max, step: p.step, after: changed, attrs: { style: 'width:64px' } });
        card.appendChild(U.row(p.label || p.key, inp, p.hint ? h('span', { className: 'hint' }, p.hint) : ''));
      });
      if (md.type === 'terrain' && md.layout === 'fixed') card.appendChild(terrainGrid(md, changed));
      box.appendChild(card);
    });
    const left = types.filter(t => !list.some(md => md.type === t));
    if (left.length) box.appendChild(h('div', { className: 'bar' }, left.map(t => U.btn('+ ' + (REG[t].name || t), () => { list.push(newMode(t)); changed(); }, 'mini', REG[t].desc || ''))));
    else if (!types.length) box.appendChild(h('div', { className: 'hint' }, '고를 수 있는 전투 방식이 없습니다 (runtime/modes.js 가 방식 목록 CE.BATTLE_MODES 를 내놓습니다).'));
    if (!list.length && types.length) box.appendChild(h('div', { className: 'hint' }, '방식을 더하지 않으면 보통 대전입니다. 여러 방식을 함께 걸 수 있습니다.'));
    return box;
  };
  // 판주: 탁자 맞은편에 앉아 상황마다 한마디 하는 인물. 대사는 한 줄에 하나씩, 그 가운데 하나가 나온다
  const LINES = [['start', '판을 시작할 때'], ['hit', '판주 쪽이 때렸을 때'], ['hurt', '판주 쪽이 맞았을 때'], ['win', '판주가 이겼을 때'], ['lose', '판주가 졌을 때']];
  CE.newDealer = () => ({ name: '판주', sprite: '', color: '#c9a24a', lines: { start: [], hit: [], hurt: [], win: [], lose: [] } });
  function dealerForm(f, d) {
    const dl = d.dealer;
    if (!dl) { f.appendChild(h('div', { className: 'bar' }, U.btn('+ 판주 두기', () => { d.dealer = CE.newDealer(); ed.touch(); ed.render(); }, 'mini'), h('span', { className: 'hint' }, '탁자 맞은편에 앉아 말을 거는 인물입니다. 없어도 됩니다.'))); return; }
    if (!dl.lines || typeof dl.lines !== 'object') dl.lines = {};
    f.appendChild(U.row('판주 이름', U.txt(dl, 'name'), h('span', { className: 'lbl', title: '판주의 이름과 대사 쪽지의 색 (눈빛 같은 그림의 색은 그림에서 고칩니다)' }, '글자 색'), U.col(dl, 'color'), U.btn('판주 없애기', () => { delete d.dealer; ed.touch(); ed.render(); }, 'mini bad')));
    f.appendChild(U.row('판주 그림', U.spritePick(dl, 'sprite', { cat: 'char' }), h('span', { className: 'hint' }, dl.sprite ? '이 대전에서는 이 그림 한 장이 판주로 앉습니다.' : '비우면 "탁자 화면 그림"의 판주가 나옵니다 (왼쪽 목록 아래에서 고릅니다).')));
    if (dl.sprite) {
      if (!dl.anim || typeof dl.anim !== 'object') dl.anim = {};
      f.appendChild(h('div', { className: 'hint' }, '상황별 그림: 그 상황 동안 판주 그림 대신 나옵니다. 장면이 여럿인 그림을 고르면 움직입니다(픽셀아트 탭에서 장면 추가). 비우면 판주 그림 그대로 — 몸짓(움찔·들썩임·끄덕임)은 그림이 없어도 나옵니다.'));
      const ar = (list) => f.appendChild(U.row.apply(null, [list[0][1]].concat(list.reduce((a, q, i) => a.concat(i ? [h('span', { className: 'lbl' }, q[1])] : [], [U.spritePick(dl.anim, q[0], { cat: 'char' })]), []))));
      ar([['talk', '말할 때'], ['play', '카드 낼 때']]); ar([['hit', '때렸을 때'], ['hurt', '맞았을 때']]); ar([['win', '이겼을 때'], ['lose', '졌을 때']]);
    } else f.appendChild(h('div', { className: 'hint' }, '기본 판주의 표정(말할 때·웃을 때·찡그릴 때)은 왼쪽 목록 아래 "탁자 화면 그림"에서 고칩니다. 판주 그림을 따로 고르면 상황별 그림 칸이 여기에 나옵니다.'));
    LINES.forEach(([k, label]) => {
      const arr = Array.isArray(dl.lines[k]) ? dl.lines[k] : [];
      f.appendChild(U.row(label, h('textarea', { className: 'grow', rows: Math.max(2, arr.length), value: arr.join('\n'), placeholder: '한 줄에 대사 하나 (비우면 말하지 않음)',
        oninput: (e) => { dl.lines[k] = e.target.value.split('\n').map(t => t.trim()).filter(Boolean); ed.touch(); } })));
    });
    f.appendChild(h('div', { className: 'hint' }, '상황마다 적어 둔 줄 가운데 하나가 나옵니다. 짧을수록 좋습니다.'));
  }

  function duelForm(P, d) {
    const f = h('div', { className: 'col form' });
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '카드 대전'), h('span', { className: 'grow' }),
      U.btn('▶ 이 대전 해 보기', () => ed.play('skip', 'duel', d.id), 'go', '지금 고친 내용으로 이 대전을 바로 시작합니다'),
      U.btn('복제', () => { const c = JSON.parse(JSON.stringify(d)); c.id = CE.uid('du'); c.name += ' 복사'; P.duels.push(c); ed.sel.duel = c.id; ed.touch(); ed.render(); }),
      U.btn('삭제', async () => {
        if (!await U.sure('"' + d.name + '" 대전을 지울까요? 이 대전을 쓰던 진행의 칸에서도 빠집니다.')) return;
        P.duels.splice(P.duels.indexOf(d), 1); P.runs.forEach(r => r.nodes.forEach(n => { n.pool = (n.pool || []).filter(id => id !== d.id); })); ed.sel.duel = null; ed.touch(); ed.render();
      }, 'bad')));
    f.appendChild(U.row('이름', U.txt(d, 'name', { attrs: { onchange: () => ed.render() } }), h('span', { className: 'lbl' }, '등급'), U.sel(d, 'rank', CE.DUEL_RANKS, rer)));
    f.appendChild(h('h3', null, '상대 (오른쪽에 선다, 12명까지)'));
    charRows(P, f, d.foes, P.chars.filter(c => c.side === 'enemy'), '+ 상대', 12);
    if (!d.foes.length) f.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '상대가 한 명도 없으면 대전이 시작되지 않습니다.'));
    f.appendChild(h('h3', null, '이 대전에서만 함께 싸우는 우리 편 (없어도 됨)'));
    charRows(P, f, d.allies, P.chars.filter(c => c.side !== 'enemy' && c.side !== 'player'), '+ 우리 편', 5);
    f.appendChild(h('div', { className: 'hint' }, '주인공과, 이미 합류해 있는 동료는 적지 않아도 왼쪽에 섭니다.'));
    f.appendChild(h('h3', null, '모습'));
    f.appendChild(U.row('대전 화면', U.sel(d, 'view', [['', '기본 (마주 선 모습)'], ['table', '탁자 시점 (판주와 마주 앉는다)']], rer)));
    if (d.view === 'table') dealerForm(f, d);
    else if (d.dealer) f.appendChild(h('div', { className: 'hint' }, '판주("' + (d.dealer.name || '') + '")가 적혀 있지만 기본 화면에서는 나오지 않습니다. 화면을 "탁자 시점"으로 바꾸면 고칠 수 있습니다.'));
    f.appendChild(U.row('배경 그림', U.spritePick(d, 'bg', { cat: 'bg' }), h('span', { className: 'lbl' }, '배경색'), U.col(d, 'color')));
    f.appendChild(U.row('음악', U.pick(d, 'bgm', P.music, { none: '(전투 음악 그대로)' })));
    f.appendChild(h('h3', null, '전투 방식 (이 대전에만 걸리는 규칙)'));
    if (!Array.isArray(d.modes)) d.modes = [];
    f.appendChild(CE.editModes(d.modes));
    f.appendChild(h('h3', null, '이 대전에서만 쓰는 덱'));
    f.appendChild(h('div', { className: 'hint' }, (d.deck || []).length ? '이 대전 동안에는 아래 카드만으로 겨루고, 끝나면 원래 덱으로 돌아갑니다 (맵 모험의 덱과 섞이지 않습니다).' : '비워 두면 그때 들고 있는 덱으로 겨룹니다. 맵 모험 도중에 들어가는 대전을 다른 카드로 하게 하려면 여기에 넣으세요.'));
    deckRows(P, f, d);
    f.appendChild(h('h3', null, '이기면'));
    f.appendChild(U.row('보상', U.sel(d, 'reward', [['card', '카드 3장 중 하나 고르기'], ['none', '카드 보상 없음']]), h('span', { className: 'lbl' }, '금 더 주기'), U.num(d, 'gold', { min: 0, max: 9999 })));
    f.appendChild(h('div', { className: 'hint' }, '상대 캐릭터마다 정해 둔 금·경험치는 따로 들어옵니다.'));
    const used = [];
    P.runs.forEach(r => r.nodes.forEach(n => { if ((n.pool || []).includes(d.id)) used.push(r.name + ' › ' + (n.name || '?')); }));
    const side = h('div', { className: 'col side' }, h('h3', null, '대전의 규칙'),
      h('div', { className: 'hint' }, '카드·기믹·인챈트·아티팩트·적 행동 규칙은 맵 전투와 똑같이 씁니다. 다른 점은 자리뿐입니다.\n\n· 사거리를 따지지 않습니다. 카드를 고르면 쓸 수 있는 대상에 파란 테두리가 뜹니다.\n· 범위가 3칸 이상인 카드는 그쪽 "모두"에게, 아니면 고른 대상 하나에게 들어갑니다. 카드마다 "대전에서의 범위"로 바꿀 수 있습니다.\n· 이동·밀기·당기기 효과는 건너뜁니다. 밟아야 터지는 덫은 쓸모가 없고, 포탑·토템·장애물은 빈 자리에 놓입니다.\n· 소환수는 자기 쪽 빈 자리에 섭니다 (한쪽에 12자리).\n· 탐험 모드와 보스의 몸 기믹(번지는 픽셀·웜)은 대전에서 쓰이지 않습니다.'),
      h('h3', null, '이 대전을 쓰는 곳'), h('div', { className: 'hint' }, used.length ? used.join('\n') : '아직 어느 진행에도 들어 있지 않습니다.'));
    return [f, side];
  }

  function nodeBox(P, r, n, i) {
    const box = h('div', { className: 'nodebox', style: 'border:1px solid var(--line);border-left:3px solid ' + (KIND_COL[n.kind] || '#888') + ';border-radius:6px;padding:8px 10px;margin:8px 0;background:rgba(255,255,255,.02)' });
    const others = r.nodes.filter(q => q !== n);
    box.appendChild(h('div', { className: 'bar' }, h('b', null, (i + 1) + '.'), U.txt(n, 'name', { ph: '칸 이름', attrs: { onchange: () => ed.render() } }), U.sel(n, 'kind', CE.RUN_KINDS, rer),
      r.start === n.id ? h('span', { style: 'color:#7dff8a' }, '◀ 첫 칸') : U.btn('첫 칸으로', () => { r.start = n.id; ed.touch(); ed.render(); }, 'mini'),
      U.btn('▲', () => { if (i) { r.nodes.splice(i - 1, 0, r.nodes.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'), U.btn('▼', () => { if (i < r.nodes.length - 1) { r.nodes.splice(i + 1, 0, r.nodes.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'),
      U.btn('✕', () => { r.nodes.splice(i, 1); r.nodes.forEach(q => { q.next = q.next.filter(id => id !== n.id); }); if (r.start === n.id) r.start = r.nodes[0] ? r.nodes[0].id : ''; ed.touch(); ed.render(); }, 'mini bad')));
    const chips = (list, arr, label) => h('div', { className: 'chips' }, label, list.map(q => h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: arr.includes(q.id), onchange: (e) => { const k = arr.indexOf(q.id); if (e.target.checked && k < 0) arr.push(q.id); else if (!e.target.checked && k >= 0) arr.splice(k, 1); ed.touch(); ed.render(); } }), q.name || '?')));
    if (n.kind === 'duel' || n.kind === 'pick') {
      box.appendChild(P.duels.length ? chips(P.duels, n.pool, n.kind === 'pick' ? '고를 수 있는 상대: ' : '대전: ') : h('div', { className: 'hint', style: 'color:var(--bad)' }, '먼저 "대전"을 만드세요.'));
      box.appendChild(h('div', { className: 'hint' }, n.kind === 'pick' ? '플레이어가 이 가운데 하나를 골라 한 판 합니다.' : n.pool.length > 1 ? '여럿을 고르면 들어올 때 그중 하나가 무작위로 나옵니다.' : ''));
      if (n.kind === 'duel') box.appendChild(U.chk(n, 'hide', '갈림길에서 누가 나오는지 숨긴다 (???)'));
    } else if (n.kind === 'shop') {
      n.goods.forEach((gd, k) => box.appendChild(h('div', { className: 'bar', style: 'margin-bottom:2px' }, U.sel(gd, 'kind', [['item', '아이템'], ['card', '카드']], { after: () => { gd.id = ''; ed.render(); } }),
        U.pick(gd, 'id', gd.kind === 'card' ? P.cards : P.items), '값', U.num(gd, 'price', { min: 0, max: 99999, attrs: { style: 'width:64px' } }), '수량', U.num(gd, 'stock', { min: 0, max: 99, attrs: { style: 'width:52px' } }),
        U.btn('✕', () => { n.goods.splice(k, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      box.appendChild(h('div', { className: 'bar' }, U.btn('+ 물건', () => { n.goods.push({ kind: 'card', id: P.cards[0] ? P.cards[0].id : '', price: 30, stock: 1 }); ed.touch(); ed.render(); }, 'mini'),
        h('span', { className: 'lbl' }, '체력 회복 값'), U.num(n, 'healPrice', { min: 0, blank: true, ph: '없음', attrs: { style: 'width:64px' } }), h('span', { className: 'lbl' }, '카드 없애기 값'), U.num(n, 'removePrice', { min: 0, blank: true, ph: '없음', attrs: { style: 'width:64px' } }),
        U.chk(n, 'buys', '물건도 사 준다')));
      box.appendChild(h('div', { className: 'hint' }, '수량 0 = 얼마든지 살 수 있음'));
    } else if (n.kind === 'rest') {
      if (n.heal == null) n.heal = 30;
      box.appendChild(h('div', { className: 'bar' }, '체력 ', U.num(n, 'heal', { min: 0, max: 100, attrs: { style: 'width:56px' } }), '% 회복', h('span', { className: 'lbl' }, '정신력'), U.num(n, 'mind', { min: 0, max: 99, blank: true, ph: '0', attrs: { style: 'width:52px' } })));
    } else if (n.kind === 'event') {
      box.appendChild(h('div', { className: 'bar' }, '대화 장면 ', U.pick(n, 'dialog', P.dialogs), U.txt(n, 'desc', { ph: '갈림길에 보일 한 줄 (비우면 "무슨 일이 생긴다")' })));
      box.appendChild(h('div', { className: 'hint' }, '대화 장면의 끝 선택지로 스위치를 켜거나 다른 장면으로 이을 수 있습니다 ("대화" 탭).'));
    } else box.appendChild(h('div', { className: 'hint' }, '이 칸에 들어오면 곧바로 승리 화면이 나옵니다.'));
    if (n.kind !== 'win') {
      box.appendChild(others.length ? chips(others, n.next, '다음 칸 → ') : h('div', { className: 'hint' }, '다음 칸: (다른 칸이 없습니다)'));
      box.appendChild(h('div', { className: 'bar' }, h('span', { className: 'hint' }, !n.next.length ? '다음 칸 없음 → 이 칸을 마치면 진행이 끝납니다(승리)' : n.next.length > 1 ? '갈림길: 플레이어가 ' + n.next.length + '곳 중에서 고릅니다' : ''), h('span', { className: 'grow' }),
        U.btn('+ 이 뒤에 새 칸', () => { const q = { id: CE.uid('nd'), name: '칸 ' + (r.nodes.length + 1), kind: 'duel', pool: [], next: [], goods: [] }; r.nodes.splice(i + 1, 0, q); n.next.push(q.id); ed.touch(); ed.render(); }, 'mini')));
    }
    return box;
  }
  // 길 한눈에 보기: 첫 칸에서부터 갈 수 있는 순서대로
  function flowText(r) {
    const by = (id) => r.nodes.find(n => n.id === id), seen = {}, out = [];
    const walk = (n, depth) => {
      if (!n) return;
      const again = seen[n.id];
      out.push(h('div', { style: 'padding-left:' + depth * 14 + 'px;color:' + (KIND_COL[n.kind] || '#ccc') }, (depth ? '└ ' : '') + (n.name || '?') + '  ', h('span', { style: 'color:var(--dim)' }, kindName(n.kind) + (again ? ' (위와 같은 칸)' : ''))));
      if (again || depth > 12) return;
      seen[n.id] = 1;
      (n.next || []).forEach(id => walk(by(id), depth + 1));
    };
    walk(by(r.start) || r.nodes[0], 0);
    const lost = r.nodes.filter(n => !seen[n.id]);
    if (lost.length) out.push(h('div', { style: 'color:var(--bad);margin-top:6px' }, '어디서도 이어지지 않는 칸: ' + lost.map(n => n.name || '?').join(', ')));
    return out;
  }
  // 덱 줄(카드 · 장수): 진행의 시작 덱과 대전 전용 덱이 같이 쓴다
  function deckRows(P, f, o) {
    (o.deck || (o.deck = [])).forEach((e, i) => f.appendChild(U.row('카드', U.pick(e, 'card', P.cards), U.num(e, 'n', { min: 1, max: 9 }), '장', U.btn('삭제', () => { o.deck.splice(i, 1); ed.touch(); ed.render(); }, 'mini'))));
    f.appendChild(h('div', { className: 'bar' }, U.btn('+ 카드', () => { if (P.cards[0]) { o.deck.push({ card: P.cards[0].id, n: 1 }); ed.touch(); ed.render(); } }, 'mini'), h('span', { className: 'hint' }, o.deck.length ? '모두 ' + o.deck.reduce((a, e) => a + (Number(e.n) || 1), 0) + '장' : '')));
  }
  function runForm(P, r) {
    const S = P.settings, f = h('div', { className: 'col form' });
    const isMain = S.startRun === r.id || (!CE.byId(P.runs, S.startRun) && P.runs[0] === r);
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '진행'), h('span', { className: 'grow' }),
      U.btn('▶ 이 진행 해 보기', () => ed.play('skip', 'hub', r.id), 'go'),
      U.btn('삭제', async () => { if (!await U.sure('"' + r.name + '" 진행을 지울까요?')) return; P.runs.splice(P.runs.indexOf(r), 1); if (S.startRun === r.id) S.startRun = ''; ed.sel.run = null; ed.touch(); ed.render(); }, 'bad')));
    f.appendChild(U.row('이름', U.txt(r, 'name', { attrs: { onchange: () => ed.render() } }), h('span', { className: 'lbl' }, '음악'), U.pick(r, 'bgm', P.music, { none: '(제목 음악)' })));
    f.appendChild(U.row('갈림길 화면', U.sel(r, 'view', [['', '기본 (갈림길 카드)'], ['table', '탁자 위 길 지도']])));
    f.appendChild(h('h3', null, '어디서 시작하나'));
    if (S.mode === 'card') f.appendChild(U.row('시작 단추', U.btn(isMain ? '✔ 제목의 "시작하기"가 이 진행으로 들어갑니다' : '이 진행을 게임의 시작으로 쓰기', () => { S.startRun = r.id; ed.touch(); ed.render(); }, isMain ? 'on' : '')));
    f.appendChild(U.row('제목 화면', U.chk(r, 'title', '제목 화면에 따로 단추로 내놓기', rer), r.title ? [h('span', { className: 'lbl' }, '단추 글자'), U.txt(r, 'label', { ph: r.name })] : ''));
    f.appendChild(h('div', { className: 'hint' }, S.mode === 'card' ? '카드 게임 모드: 시작 단추는 맵이 아니라 진행으로 들어갑니다. 진행이 여러 개면 나머지는 제목 화면 단추로 내놓을 수 있습니다.' : '전체 모드: 맵을 돌아다니는 게임이지만, 제목 화면 단추로 내놓으면 카드 대전만 따로 할 수 있습니다. 게임 도중에는 이벤트 명령 "카드 대전"으로 대전 한 판을 끼워 넣습니다.'));
    f.appendChild(h('h3', null, r.own ? '이 진행의 덱' : '시작할 때 더 받는 카드'));
    f.appendChild(U.row('카드 묶음', U.chk(r, 'own', '이 진행은 자기 덱만 쓴다 (주인공의 시작 덱 — 맵 모험용 — 을 쓰지 않는다)', rer)));
    f.appendChild(h('div', { className: 'hint' }, r.own ? '아래 카드만으로 시작합니다. 보상·카드 팩도 이 진행의 카드에서만 나오고, 이 카드들은 맵 모험의 보상에는 나오지 않습니다.' : '이 진행으로 시작하면 주인공의 시작 덱에 얹어 준다 (다른 진행·맵 게임의 덱에는 들어가지 않는다).'));
    deckRows(P, f, r);
    if (r.own) {
      if (!Array.isArray(r.pool)) r.pool = [];
      f.appendChild(h('h3', null, '보상으로 나올 카드 ', h('span', { className: 'hint' }, r.pool.length ? r.pool.length + '장 고름' : '고르지 않으면 위 덱의 카드')));
      const pg = h('div', { style: 'display:flex;flex-wrap:wrap;gap:2px 10px;max-height:150px;overflow:auto' });
      P.rarities.forEach(q => P.cards.filter(c => c.rarity === q.id && c.reward !== false).forEach(c => pg.appendChild(h('label', { className: 'chk', style: 'color:' + q.color }, h('input', { type: 'checkbox', checked: r.pool.includes(c.id), onchange: (e) => {
        const k = r.pool.indexOf(c.id); if (e.target.checked && k < 0) r.pool.push(c.id); else if (!e.target.checked && k >= 0) r.pool.splice(k, 1); ed.touch(); } }), c.name))));
      f.appendChild(pg);
      f.appendChild(h('div', { className: 'bar' }, U.btn('덱·상점의 카드 모두 넣기', () => { r.deck.map(e => e.card).concat([].concat.apply([], r.nodes.map(n => (n.goods || []).filter(g => g.kind === 'card').map(g => g.id)))).forEach(id => { const c = CE.byId(P.cards, id); if (c && c.reward !== false && !r.pool.includes(id)) r.pool.push(id); }); ed.touch(); ed.render(); }, 'mini'), U.btn('비우기', () => { r.pool = []; ed.touch(); ed.render(); }, 'mini')));
    }
    f.appendChild(h('h3', null, '칸 (' + r.nodes.length + ')'));
    r.nodes.forEach((n, i) => f.appendChild(nodeBox(P, r, n, i)));
    f.appendChild(h('div', { className: 'bar' }, U.btn('+ 칸', () => { const q = { id: CE.uid('nd'), name: '칸 ' + (r.nodes.length + 1), kind: 'duel', pool: [], next: [], goods: [] }; r.nodes.push(q); if (!r.start) r.start = q.id; ed.touch(); ed.render(); }, 'pri')));
    const side = h('div', { className: 'col side' }, h('h3', null, '길 한눈에 보기'), h('div', { style: 'font-size:12px;line-height:1.7' }, flowText(r)),
      h('h3', null, '캐릭터 선택'), h('div', { className: 'hint' }, '주인공 진영 캐릭터가 둘 이상이면 시작할 때 캐릭터 선택 화면이 먼저 나옵니다. 캐릭터마다 시작 덱·손패·나올 카드가 다릅니다 (캐릭터 탭 "카드 규칙").'));
    return [f, side];
  }
  CE.runProblems = function (P) {
    const out = [];
    if (P.settings.mode === 'card' && !P.runs.some(r => r.nodes.length)) out.push('카드 게임 모드인데 진행이 없습니다 ("대전·진행" 탭에서 진행을 만드세요)');
    P.runs.forEach(r => { if (r.own && !(r.deck || []).some(e => CE.byId(P.cards, e.card))) out.push('진행 "' + r.name + '": 자기 덱만 쓰도록 했지만 덱이 비어 있습니다 (주인공의 시작 덱으로 시작합니다)'); });
    P.runs.forEach(r => r.nodes.forEach(n => { if ((n.kind === 'duel' || n.kind === 'pick') && !(n.pool || []).some(id => CE.byId(P.duels, id))) out.push('진행 "' + r.name + '"의 칸 "' + (n.name || '?') + '": 대전을 고르지 않았습니다'); }));
    P.duels.forEach(d => { if (!(d.foes || []).some(id => CE.byId(P.chars, id))) out.push('대전 "' + d.name + '": 상대가 없습니다'); });
    // 전투 방식 · 지형 · 판주
    const REG = CE.BATTLE_MODES, TR = CE.TERRAINS;
    const modes = (list, where) => (Array.isArray(list) ? list : []).forEach(md => {
      if (REG && !REG[md.type]) out.push(where + ': 모르는 전투 방식 "' + md.type + '"');
      if (md.type !== 'terrain' || !md.cells) return;
      for (const k in md.cells) {
        const q = k.split(',').map(Number);
        if (q.length !== 2 || !(q[0] >= 0 && q[0] < AW && q[1] >= 0 && q[1] < AH)) out.push(where + ': 지형 자리 "' + k + '" 는 8×3 자리 밖입니다');
        else if (TR && !TR[md.cells[k]]) out.push(where + ': 자리 ' + k + ' 에 없는 지형 "' + md.cells[k] + '"');
      }
    });
    if (!REG && (P.duels.some(d => (d.modes || []).length) || P.maps.some(m => Array.isArray(m.modes) && m.modes.length))) out.push('전투 방식을 쓰는 대전·맵이 있지만 방식 목록(CE.BATTLE_MODES, runtime/modes.js)이 없습니다');
    P.duels.forEach(d => {
      const w = '대전 "' + d.name + '"';
      modes(d.modes, w);
      if (d.bg && !CE.byId(P.sprites, d.bg)) out.push(w + ': 배경 그림이 없습니다');
      if (d.dealer && d.dealer.sprite && !CE.byId(P.sprites, d.dealer.sprite)) out.push(w + ': 판주 그림이 없습니다 (지워진 그림)');
      if (d.dealer && d.dealer.anim) Object.keys(d.dealer.anim).forEach(k => { if (d.dealer.anim[k] && !CE.byId(P.sprites, d.dealer.anim[k])) out.push(w + ': 판주의 상황별 그림이 없습니다 (지워진 그림)'); });
      (d.deck || []).forEach(e => { if (!CE.byId(P.cards, e.card)) out.push(w + ': 전용 덱에 없는 카드가 있습니다'); });
    });
    P.maps.forEach(m => modes(m.modes, '맵 "' + m.name + '"'));
    modes(P.settings.battleModes, '설정의 기본 전투 방식');
    // 탁자 화면 그림: 이어 둔 그림이 지워졌으면 (게임에는 기본 그림이 나오지만) 알려 준다
    Object.keys(ART_SETS).forEach(k => {
      const set = ART_SETS[k], TA = P.settings[set.key];
      if (TA && typeof TA === 'object') for (const role in TA) {
        if (!TA[role] || CE.byId(P.sprites, TA[role])) continue;
        const a = set.list().find(q => q.role === role);
        out.push(set.title + ' "' + (a ? a.name : role) + '": 이어 둔 그림이 없습니다 (지워진 그림 — 기본 그림으로 나옵니다)');
      }
    });
    P.runs.forEach(r => {
      const w = '진행 "' + r.name + '"';
      if (r.nodes.length && !r.nodes.some(n => n.id === r.start)) out.push(w + ': 첫 칸이 없습니다');
      r.nodes.forEach(n => {
        (n.next || []).forEach(id => { if (!r.nodes.some(q => q.id === id)) out.push(w + '의 칸 "' + (n.name || '?') + '": 없는 다음 칸으로 이어집니다'); });
        if (n.kind === 'event' && n.dialog && !CE.byId(P.dialogs, n.dialog)) out.push(w + '의 칸 "' + (n.name || '?') + '": 대화 장면이 없습니다');
        if (n.kind === 'shop') (n.goods || []).forEach(gd => { if (!CE.byId(gd.kind === 'card' ? P.cards : P.items, gd.id)) out.push(w + '의 칸 "' + (n.name || '?') + '": 없는 물건이 들어 있습니다'); });
      });
    });
    return out;
  };

  ed.tabs.duels = {
    label: '대전·진행',
    render(main, P) {
      main.appendChild(listCol(P));
      let parts = null;
      if (view.sub === 'duel') { const d = CE.byId(P.duels, ed.sel.duel) || P.duels[0]; if (d) { ed.sel.duel = d.id; parts = duelForm(P, d); } }
      else { const r = CE.byId(P.runs, ed.sel.run) || P.runs[0]; if (r) { ed.sel.run = r.id; parts = runForm(P, r); } }
      if (parts) parts.forEach(p => main.appendChild(p));
      else main.appendChild(h('div', { className: 'empty' }, view.sub === 'duel' ? '왼쪽의 "+ 대전"으로 첫 대전을 만드세요.' : '왼쪽의 "+ 진행"으로 대전들을 이어 붙이세요.'));
    }
  };
  CE.duelView = view;
})();
