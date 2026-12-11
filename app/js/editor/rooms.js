/* 스테이지 관리: 폴더에 든 방(맵)들을 무작위로 이어 가는 진행. 맵 디자인·맵 이벤트 탭의 "스테이지…" 버튼으로 연다 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nextDoors = (m) => m.objects.filter(o => o.type === 'portal' && o.toMap === '@next').length;

  // 플레이 전에 알려 줄 문제
  CE.stageProblems = function (P) {
    const out = [];
    P.stages.forEach(st => {
      const rooms = CE.stageRooms(P, st), start = CE.byId(P.maps, st.start);
      if (!st.folder) out.push('스테이지 "' + st.name + '": 방이 든 폴더를 정하지 않았습니다');
      else if (!rooms.length) out.push('스테이지 "' + st.name + '": 폴더 "' + st.folder + '"에 방이 없습니다');
      if (!start) out.push('스테이지 "' + st.name + '": 시작 방을 정하지 않았습니다');
      [start, CE.byId(P.maps, st.boss)].concat(rooms).filter(Boolean).forEach(m => { if (!nextDoors(m)) out.push('스테이지 "' + st.name + '"의 방 "' + m.name + '": "★ 다음 방" 문이 없어 다음으로 갈 수 없습니다 (맵 이벤트 탭 → 문)'); });
    });
    return out;
  };

  CE.stageManager = function () {
    const P = ed.P, box = h('div', { style: 'width:820px;max-height:72vh;overflow:auto' });
    const folders = () => [...new Set(P.maps.map(m => U.fnorm(m.folder)).filter(Boolean).flatMap(f => f.split('/').map((x, i, a) => a.slice(0, i + 1).join('/'))))].sort();
    const draw = () => {
      box.textContent = '';
      box.appendChild(h('div', { className: 'hint' }, '스테이지는 "방 묶음"입니다. 맵을 폴더에 모아 두면(예: 맵/1스테이지/…), 게임이 그 폴더의 방들 가운데서 다음 방을 그때그때 고릅니다. 방마다 "★ 다음 방" 문을 1~3개 놓으면 문마다 다른 방으로 이어지고, 문 위에 그 방의 종류가 보입니다. 방을 해결해야(적 전멸 또는 기믹) 문이 열리게 하려면 문의 조건을 "이 방을 해결했으면"으로 둡니다(새 문의 기본값).'));
      P.stages.forEach((st, i) => {
        const rooms = st.folder ? CE.stageRooms(P, st) : [], kinds = {};
        rooms.forEach(m => { const k = (m.room || {}).kind || ''; kinds[k] = (kinds[k] || 0) + 1; });
        const inFolder = P.maps.filter(m => CE.inFolder(m, st.folder)).map(m => [m.id, m.name]), all = P.maps.map(m => [m.id, (m.folder ? m.folder + '/' : '') + m.name]);
        const noDoor = rooms.concat([CE.byId(P.maps, st.start), CE.byId(P.maps, st.boss)].filter(Boolean)).filter(m => !nextDoors(m));
        box.appendChild(h('div', { className: 'page' },
          h('div', { className: 'bar' }, h('b', null, (i + 1) + '. '), U.txt(st, 'name', { cls: ' ', attrs: { style: 'width:180px' } }), h('span', { className: 'grow' }),
            U.btn('이 스테이지에서 시작', () => { if (st.start) { P.settings.startMap = st.start; ed.touch(); draw(); U.status('게임이 이 스테이지의 시작 방에서 시작합니다', 'ok'); } }, 'mini' + (P.settings.startMap === st.start && st.start ? ' on' : '')),
            U.btn('삭제', () => { P.stages.splice(i, 1); ed.touch(); draw(); }, 'mini bad')),
          U.row('방 폴더', U.txt(st, 'folder', { ph: '예: 1스테이지', cls: ' ', attrs: { list: 'stfolders', style: 'width:200px', onchange: () => { st.folder = U.fnorm(st.folder); draw(); } } }),
            h('span', { className: 'hint' }, st.folder ? '방 ' + rooms.length + '개' + (rooms.length ? ' (' + Object.keys(kinds).map(k => CE.ROOM_KINDS[k][0] + ' ' + kinds[k]).join(' · ') + ')' : '') : '이 폴더(아래 폴더 포함)의 맵이 방으로 쓰입니다')),
          U.row('시작 방', U.sel(st, 'start', [['', '(고르기)']].concat(inFolder.length ? inFolder : all), { after: draw }), h('span', { className: 'lbl' }, '보스 방'), U.sel(st, 'boss', [['', '(없음)']].concat(inFolder.length ? inFolder : all), { after: draw })),
          U.row('길이', '시작 방 뒤로 방', U.num(st, 'length', { min: 1, max: 99 }), '개를 지나면 ' + (st.boss ? '보스 방' : '끝')),
          U.row('끝나면', U.sel(st, 'exit', [['', '게임 승리']].concat(P.stages.filter(q => q !== st && q.start).map(q => [q.start, '다음 스테이지: ' + q.name])).concat(all.map(m => [m[0], '맵: ' + m[1]])))),
          noDoor.length ? h('div', { className: 'hint', style: 'color:var(--bad)' }, '"★ 다음 방" 문이 없는 방: ' + noDoor.map(m => m.name).join(', ') + ' ',
            U.btn('문 자동으로 달기', () => {
              noDoor.forEach(m => { // 오른쪽 가장자리에서 가장 가까운, 걸을 수 있고 비어 있는 칸에 문을 단다
                for (let x = m.w - 1; x >= 0; x--) { const ys = [...Array(m.h).keys()].sort((a, b) => Math.abs(a - m.h / 2) - Math.abs(b - m.h / 2)), y = ys.find(yy => !CE.mapUtil.blocked(P, m, x, yy) && !m.objects.some(o => o.x === x && o.y === yy)); if (y != null) { m.objects.push({ type: 'portal', x, y, toMap: '@next', tx: 1, ty: 1, cond: { t: 'room', k: '' }, lockText: '' }); break; } }
              });
              ed.touch(); draw();
            }, 'mini')) : ''));
      });
      box.appendChild(h('datalist', { id: 'stfolders' }, folders().map(v => h('option', { value: v }))));
      box.appendChild(U.btn('+ 스테이지', () => { const n = P.stages.length + 1, cur = CE.byId(P.maps, ed.sel.map); P.stages.push({ id: CE.uid('stg'), name: n + '스테이지', folder: cur && cur.folder ? cur.folder.split('/')[0] : n + '스테이지', start: '', boss: '', length: 5, exit: '' }); ed.touch(); draw(); }, 'pri'));
    };
    draw();
    U.modal('스테이지 (방 묶음)', box, [['닫기']], { onClose: () => ed.render() });
  };
})();
