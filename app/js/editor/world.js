/* 캐릭터 탭(주인공·아군·적), 맵 탭(타일·층 높이·오브젝트) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };
  const SIDES = [['player', '주인공'], ['ally', '아군'], ['enemy', '적']];
  const TS = CE.VIEW.TS, HS = CE.VIEW.HS;

  /* ---------- 캐릭터 ---------- */
  ed.tabs.chars = {
    label: '캐릭터',
    render(main, P) {
      const cur = CE.byId(P.chars, ed.sel.char) || P.chars[0];
      if (cur) ed.sel.char = cur.id;
      const list = h('div', { className: 'col list' });
      SIDES.forEach(([side, label]) => {
        const box = h('div', { className: 'group' }, h('div', { className: 'gh' }, h('b', null, label), ' ' + P.chars.filter(c => c.side === side).length,
          h('span', { style: 'margin-left:auto' }, U.btn('+', () => {
            const c = { id: CE.uid('ch'), name: '새 ' + label, side, sprite: '', hp: side === 'player' ? 30 : 10, move: side === 'player' ? 3 : 2, energy: side === 'player' ? 3 : 1, aggro: 4, deck: [] };
            P.chars.push(c); ed.sel.char = c.id; ed.touch(); ed.render();
          }, 'mini', label + ' 추가'))));
        P.chars.filter(c => c.side === side).forEach(c => box.appendChild(U.item(cur === c, () => { ed.sel.char = c.id; ed.render(); },
          U.thumb(CE.byId(P.sprites, c.sprite), 24), c.name, h('span', { className: 'sub' }, 'HP ' + c.hp))));
        list.appendChild(box);
      });
      main.appendChild(list);
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '캐릭터가 없습니다.')));
      const f = h('div', { className: 'col form' });
      f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '캐릭터 편집'), h('span', { className: 'grow' }),
        U.btn('복제', () => { const n = JSON.parse(JSON.stringify(cur)); n.id = CE.uid('ch'); n.name += ' 복사'; P.chars.push(n); ed.sel.char = n.id; ed.touch(); ed.render(); }),
        U.btn('삭제', async () => {
          if (!await U.sure('"' + cur.name + '" 캐릭터를 지울까요? 맵에 놓인 것도 함께 사라집니다.')) return;
          P.chars.splice(P.chars.indexOf(cur), 1); P.maps.forEach(m => { m.objects = m.objects.filter(o => o.char !== cur.id); });
          ed.sel.char = null; ed.touch(); ed.render();
        }, 'bad')));
      f.appendChild(U.row('이름', U.txt(cur, 'name', { attrs: nameDone })));
      f.appendChild(U.row('진영', U.sel(cur, 'side', SIDES, { after: () => ed.render() })));
      f.appendChild(U.row('그림', U.spritePick(cur, 'sprite', { cat: 'char' })));
      f.appendChild(U.row('체력', U.num(cur, 'hp', { min: 1, attrs: nameDone }), h('label', { style: 'width:auto;color:var(--dim)' }, '턴당 이동'), U.num(cur, 'move', { min: 0, max: 12 }),
        h('label', { style: 'width:auto;color:var(--dim)' }, '턴당 에너지'), U.num(cur, 'energy', { min: 0, max: 10 })));
      if (cur.side === 'enemy') f.appendChild(U.row('인식 거리', U.num(cur, 'aggro', { min: 1, max: 20 }), h('span', { className: 'hint' }, '주인공이 이 칸 수 안으로 들어오면 전투 시작')));
      f.appendChild(h('h3', null, cur.side === 'player' ? '시작 덱' : '쓰는 카드'));
      f.appendChild(h('div', { className: 'hint' }, cur.side === 'player' ? '전투에서 이 덱을 섞어 손패로 뽑습니다.' : '에너지가 되는 만큼, 가장 효과가 큰 카드를 골라 씁니다. 닿지 않으면 가까이 다가갑니다.'));
      const t = h('table', { className: 't', style: 'width:auto' });
      cur.deck.forEach((d, i) => {
        const cd = CE.byId(P.cards, d.card), r = cd && CE.byId(P.rarities, cd.rarity);
        t.appendChild(h('tr', null,
          h('td', null, h('span', { style: 'color:' + (r ? r.color : '#888') }, '■ ')),
          h('td', null, U.sel(d, 'card', P.cards.map(c => [c.id, c.name]), { after: () => ed.render() })),
          h('td', null, cur.side === 'player' ? [U.num(d, 'n', { min: 1, max: 20 }), ' 장'] : ''),
          h('td', { className: 'hint' }, cd ? CE.cardText(cd).map(s => s.t).join('') : '(없는 카드)'),
          h('td', null, U.btn('✕', () => { cur.deck.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      });
      f.appendChild(t);
      f.appendChild(U.btn('+ 카드 추가', () => { if (!P.cards.length) return U.status('먼저 카드 탭에서 카드를 만드세요', 'bad'); cur.deck.push({ card: P.cards[0].id, n: 1 }); ed.touch(); ed.render(); }, 'mini'));
      main.appendChild(f);
      const total = cur.deck.reduce((s, d) => s + (d.n || 1), 0);
      main.appendChild(h('div', { className: 'col side' }, h('h3', null, '모습'), U.thumb(CE.byId(P.sprites, cur.sprite), 128),
        h('h3', null, '요약'), h('div', { className: 'hint' }, cur.side === 'player' ? '덱 ' + total + '장' : '카드 ' + cur.deck.length + '종'),
        h('div', { className: 'hint' }, '맵에 놓기: "맵" 탭 → 오브젝트 → ' + (cur.side === 'player' ? '시작 지점' : '캐릭터'))));
    }
  };

  /* ---------- 맵 ---------- */
  const tool = { mode: 'tile', tile: null, obj: 'unit', char: null, zoom: 1.5, picked: -1 };
  const OBJ = [['start', '주인공 시작 지점'], ['unit', '캐릭터 (적·아군)'], ['npc', '말 거는 대상 (NPC)'], ['portal', '다른 맵으로 가는 문']];
  function resizeMap(m, w, hh) {
    const cells = new Array(w * hh).fill(m.cells[0] || ed.P.tiles[0].id), hs = new Array(w * hh).fill(0);
    for (let y = 0; y < Math.min(hh, m.h); y++) for (let x = 0; x < Math.min(w, m.w); x++) { cells[y * w + x] = m.cells[y * m.w + x]; hs[y * w + x] = m.heights[y * m.w + x]; }
    m.w = w; m.h = hh; m.cells = cells; m.heights = hs; m.objects = m.objects.filter(o => o.x < w && o.y < hh);
  }
  function tileManager() {
    const P = ed.P, box = h('div', { style: 'width:640px' });
    const draw = () => {
      box.textContent = '';
      const t = h('table', { className: 't' });
      t.appendChild(h('tr', { style: 'color:var(--dim)' }, ['이름', '그림', '색', '', '솟은 높이', ''].map(s => h('td', null, s))));
      P.tiles.forEach((tl, i) => t.appendChild(h('tr', null,
        h('td', null, U.txt(tl, 'name', { cls: ' ' })), h('td', null, U.spritePick(tl, 'sprite', { cat: 'tile', after: draw })), h('td', null, U.col(tl, 'color')),
        h('td', null, U.chk(tl, 'walk', '걸을 수 있음', { def: true })), h('td', null, U.num(tl, 'tall', { min: 0, max: 4 })),
        h('td', null, U.btn('삭제', () => {
          if (P.tiles.length < 2) return;
          const used = P.maps.some(m => m.cells.includes(tl.id));
          if (used) return U.status('맵에서 쓰고 있는 타일은 지울 수 없습니다: ' + tl.name, 'bad');
          P.tiles.splice(i, 1); ed.touch(); draw();
        }, 'mini bad')))));
      box.appendChild(t);
      box.appendChild(h('div', { className: 'hint' }, '"솟은 높이"는 벽·나무처럼 칸 자체가 위로 올라와 보이게 합니다 (2D지만 입체처럼).'));
      box.appendChild(U.btn('+ 타일 종류 추가', () => { P.tiles.push({ id: CE.uid('tl'), name: '새 타일', sprite: '', color: '#777777', walk: true, tall: 0 }); ed.touch(); draw(); }));
    };
    draw();
    U.modal('타일 종류', box, [['닫기']], { onClose: () => ed.render() });
  }

  ed.tabs.maps = {
    label: '맵',
    render(main, P) {
      const map = CE.byId(P.maps, ed.sel.map) || P.maps[0];
      if (map) ed.sel.map = map.id;
      if (!CE.byId(P.tiles, tool.tile)) tool.tile = P.tiles[0].id;
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 맵', () => {
        const m = { id: CE.uid('m'), name: '새 맵', w: 16, h: 10, bg: '#0b0c12', cells: new Array(160).fill(P.tiles[0].id), heights: new Array(160).fill(0), objects: [{ type: 'start', x: 1, y: 1 }], clearGoal: false };
        P.maps.push(m); ed.sel.map = m.id; ed.touch(); ed.render();
      }, 'pri')));
      P.maps.forEach(m => list.appendChild(U.item(map === m, () => { ed.sel.map = m.id; tool.picked = -1; ed.render(); }, m.name,
        h('span', { className: 'sub' }, (P.settings.startMap === m.id ? '★ ' : '') + m.w + '×' + m.h))));
      main.appendChild(list);
      if (!map) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '맵이 없습니다.')));

      // 맵 정보
      const tmp = { w: map.w, h: map.h };
      list.appendChild(h('h3', null, '맵 정보'));
      list.appendChild(U.row('이름', U.txt(map, 'name', { attrs: nameDone })));
      list.appendChild(U.row('크기', U.num(tmp, 'w', { min: 4, max: 60 }), '×', U.num(tmp, 'h', { min: 4, max: 60 })));
      list.appendChild(h('div', { className: 'bar' }, U.btn('크기 적용', () => { resizeMap(map, tmp.w, tmp.h); ed.touch(); ed.render(); }, 'mini'),
        U.btn('시작 맵으로', () => { P.settings.startMap = map.id; ed.touch(); ed.render(); }, 'mini')));
      list.appendChild(U.row('배경색', U.col(map, 'bg', { after: () => draw() })));
      list.appendChild(h('div', { className: 'row' }, U.chk(map, 'clearGoal', '이 맵의 적을 다 잡으면 승리')));
      list.appendChild(h('div', { className: 'bar' }, U.btn('맵 삭제', async () => {
        if (P.maps.length < 2) return U.status('맵은 하나 이상 있어야 합니다', 'bad');
        if (!await U.sure('"' + map.name + '" 맵을 지울까요?')) return;
        P.maps.splice(P.maps.indexOf(map), 1); if (P.settings.startMap === map.id) P.settings.startMap = P.maps[0].id;
        ed.sel.map = null; ed.touch(); ed.render();
      }, 'mini bad')));

      // 그리는 곳
      const TOP = 3 * HS + 4;
      const cv = h('canvas', { width: map.w * TS, height: map.h * TS + TOP + 4 });
      const x = cv.getContext('2d');
      let hover = null;
      function draw() {
        cv.style.width = cv.width * tool.zoom + 'px';
        x.imageSmoothingEnabled = false;
        x.fillStyle = map.bg || '#0b0c12'; x.fillRect(0, 0, cv.width, cv.height);
        const mark = (sx, sy, text, colr) => { x.fillStyle = colr; x.fillRect(sx + 4, sy + 4, TS - 8, TS - 8); CE.Text.draw(x, text, sx + TS / 2, sy + 10, { color: '#000000', align: 'center' }); };
        CE.drawMap(x, P, map, 0, -TOP, cv.width, cv.height, {
          grid: true,
          onTile(tx, ty, sx, sy, hh) {
            const lv = CE.mapUtil.cellH(map, tx, ty);
            if (lv) CE.Text.draw(x, (lv + 1) + '층', sx + 2, sy + 1, { color: 'rgba(255,255,255,.75)' });
            map.objects.forEach((o, i) => {
              if (o.x !== tx || o.y !== ty) return;
              if (o.type === 'start') mark(sx, sy, '시작', '#7dff8a');
              else if (o.type === 'portal') mark(sx, sy, '문', '#be8cff');
              else {
                const ch = o.type === 'unit' ? CE.byId(P.chars, o.char) : null, sp = CE.byId(P.sprites, ch ? ch.sprite : o.sprite);
                if (sp) CE.drawSprite(x, sp, sx + ((TS - sp.w * 2) >> 1), sy + TS - sp.h * 2 - 2, 2); else mark(sx, sy, o.type === 'npc' ? '말' : '?', '#ffd75e');
                if (ch) { x.fillStyle = ch.side === 'enemy' ? '#e0524c' : '#59d36a'; x.fillRect(sx + 3, sy + TS - 4, TS - 6, 3); }
              }
              if (i === tool.picked) { x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.strokeRect(sx + 1, sy + 1, TS - 2, TS - 2); x.lineWidth = 1; }
            });
            if (hover && hover.x === tx && hover.y === ty) { x.strokeStyle = '#ffd75e'; x.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1); }
          }
        });
      }
      const at = (e) => { const r = cv.getBoundingClientRect(); return CE.tileAt(P, map, (e.clientX - r.left) / tool.zoom, (e.clientY - r.top) / tool.zoom - TOP); };
      let down = false, lastKey = '';
      function use(e, first) {
        const t = at(e); if (!t) return;
        const k = t.x + ',' + t.y, i = t.y * map.w + t.x, erase = e.buttons === 2;
        if (!first && k === lastKey) return;
        lastKey = k;
        if (tool.mode === 'tile') map.cells[i] = erase ? P.tiles[0].id : tool.tile;
        else if (tool.mode === 'up') map.heights[i] = Math.max(0, Math.min(3, (map.heights[i] || 0) + (erase ? -1 : 1)));
        else if (tool.mode === 'down') map.heights[i] = Math.max(0, (map.heights[i] || 0) - 1);
        else if (tool.mode === 'obj' && first) {
          const here = map.objects.findIndex(o => o.x === t.x && o.y === t.y);
          if (erase) { if (here >= 0) map.objects.splice(here, 1); tool.picked = -1; }
          else if (here >= 0) tool.picked = here;
          else {
            if (tool.obj === 'start') map.objects = map.objects.filter(o => o.type !== 'start');
            const o = { type: tool.obj, x: t.x, y: t.y };
            if (tool.obj === 'unit') { const c = CE.byId(P.chars, tool.char) || P.chars.find(c => c.side !== 'player'); if (!c) return U.status('적이나 아군 캐릭터를 먼저 만드세요', 'bad'); o.char = c.id; }
            if (tool.obj === 'npc') Object.assign(o, { name: '이름', sprite: '', text: '안녕하세요.' });
            if (tool.obj === 'portal') Object.assign(o, { toMap: (P.maps.find(m => m !== map) || map).id, tx: 1, ty: 1 });
            map.objects.push(o); tool.picked = map.objects.length - 1;
          }
          ed.touch(); return ed.render();
        } else return;
        ed.touch(); draw();
      }
      cv.addEventListener('mousedown', (e) => { e.preventDefault(); down = true; use(e, true); });
      cv.addEventListener('mousemove', (e) => { hover = at(e); if (down && tool.mode !== 'obj') use(e, false); else draw(); });
      cv.addEventListener('mouseleave', () => { hover = null; down = false; draw(); });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      const up = () => { down = false; };
      window.addEventListener('mouseup', up);
      ed.cleanup = () => window.removeEventListener('mouseup', up);

      const modeBtn = (m, label, title) => U.btn(label, () => { tool.mode = m; ed.render(); }, tool.mode === m ? 'on' : '', title);
      const bar = h('div', { className: 'bar' }, modeBtn('tile', '타일 칠하기'), modeBtn('up', '층 올리기 ▲', '누를 때마다 한 층씩 높아집니다 (최대 4층)'), modeBtn('down', '층 내리기 ▼'), modeBtn('obj', '오브젝트'),
        h('span', { className: 'grow' }), '확대', U.sel(tool, 'zoom', [[1, '100%'], [1.5, '150%'], [2, '200%']], { after: () => { tool.zoom = Number(tool.zoom); draw(); } }));
      const sub = h('div', { className: 'bar' });
      if (tool.mode === 'tile') {
        P.tiles.forEach(tl => sub.appendChild(h('button', { className: 'pickbtn' + (tool.tile === tl.id ? ' on' : ''), onclick: () => { tool.tile = tl.id; ed.render(); } }, U.thumb(CE.byId(P.sprites, tl.sprite), 22), tl.name + (tl.walk === false ? ' ✕' : ''))));
        sub.appendChild(U.btn('타일 종류 관리', tileManager, 'mini'));
      } else if (tool.mode === 'obj') {
        sub.appendChild(U.sel(tool, 'obj', OBJ, { after: () => ed.render() }));
        if (tool.obj === 'unit') {
          const cs = P.chars.filter(c => c.side !== 'player');
          if (!CE.byId(cs, tool.char)) tool.char = cs[0] ? cs[0].id : null;
          sub.appendChild(U.sel(tool, 'char', cs.map(c => [c.id, (c.side === 'enemy' ? '적: ' : '아군: ') + c.name])));
        }
        sub.appendChild(h('span', { className: 'hint' }, '빈 칸 클릭: 놓기 · 놓인 것 클릭: 고르기 · 우클릭: 지우기'));
      } else sub.appendChild(h('span', { className: 'hint' }, '높이가 1층 차이 나는 칸끼리만 오르내릴 수 있습니다. 2층 이상 차이는 절벽이 됩니다. 우클릭: 반대로'));
      main.appendChild(h('div', { className: 'col form', style: 'display:flex;flex-direction:column' }, bar, sub,
        h('div', { className: 'scroll', style: 'flex:1;min-height:0;border:1px solid var(--line);background:#101218' }, cv)));

      // 오른쪽: 고른 오브젝트
      const side = h('div', { className: 'col side' });
      const o = map.objects[tool.picked];
      side.appendChild(h('h3', null, '고른 오브젝트'));
      if (!o) side.appendChild(h('div', { className: 'hint' }, '"오브젝트" 도구로 맵 위의 것을 누르면 여기서 고칩니다.'));
      else {
        const re = { after: () => draw() };
        side.appendChild(h('div', { className: 'hint' }, (OBJ.find(p => p[0] === o.type) || [])[1] + ' · 위치 ' + o.x + ', ' + o.y));
        if (o.type === 'unit') side.appendChild(U.row('캐릭터', U.sel(o, 'char', P.chars.filter(c => c.side !== 'player').map(c => [c.id, c.name]), re)));
        if (o.type === 'npc') {
          side.appendChild(U.row('이름', U.txt(o, 'name')));
          side.appendChild(U.row('그림', U.spritePick(o, 'sprite', { cat: 'char' })));
          side.appendChild(h('div', { className: 'hint' }, '대사 (줄바꿈 가능, :하트: 같은 픽셀 글자 사용 가능)'));
          side.appendChild(U.txt(o, 'text', { area: true, rows: 5 }));
        }
        if (o.type === 'portal') {
          side.appendChild(U.row('도착 맵', U.sel(o, 'toMap', P.maps.map(m => [m.id, m.name]))));
          side.appendChild(U.row('도착 칸', U.num(o, 'tx', { min: 0 }), ',', U.num(o, 'ty', { min: 0 })));
        }
        side.appendChild(h('div', { className: 'bar' }, U.btn('이 오브젝트 삭제', () => { map.objects.splice(tool.picked, 1); tool.picked = -1; ed.touch(); ed.render(); }, 'mini bad')));
      }
      const count = (f) => map.objects.filter(f).length;
      side.appendChild(h('h3', null, '이 맵에 놓인 것'));
      side.appendChild(h('div', { className: 'hint' }, '적 ' + count(q => q.type === 'unit' && (CE.byId(P.chars, q.char) || {}).side === 'enemy') + ' · 아군 ' + count(q => q.type === 'unit' && (CE.byId(P.chars, q.char) || {}).side === 'ally') +
        ' · NPC ' + count(q => q.type === 'npc') + ' · 문 ' + count(q => q.type === 'portal') + (count(q => q.type === 'start') ? '' : ' · ⚠ 시작 지점 없음')));
      main.appendChild(side);
      CE.Text.setGlyphs(P.glyphs);
      draw();
    }
  };
})();
