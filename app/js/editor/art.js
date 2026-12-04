/* 픽셀아트 탭(여러 장면 애니메이션), 글자 탭(픽셀 글자 + 글꼴 가져오기) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };
  let pxEd = null;
  const mount = (target, o) => { if (pxEd && pxEd.dispose) pxEd.dispose(); pxEd = U.pixelEditor(target, o); return pxEd; };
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
      if (cur && ed.sel.sprite !== cur.id) { ed.sel.sprite = cur.id; ed.sel.frame = 0; }
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 새 그림', (e) => U.menu(e.target, [[16, 16], [8, 8], [24, 16], [24, 24], [32, 32]].map(n => [n[0] + ' × ' + n[1], () => {
        const s = { id: CE.uid('sp'), name: '새 그림', cat: cur ? cur.cat : 'char', w: n[0], h: n[1], px: new Array(n[0] * n[1]).fill(0) };
        P.sprites.push(s); ed.sel.sprite = s.id; ed.sel.frame = 0; ed.touch(); ed.render();
      }])), 'pri')));
      // 그림 시트(PNG) 가져오기: 한 장면 크기를 정하면 가로·세로로 잘라 여러 장면짜리 그림으로 만든다
      const sheet = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => {
        const fl = sheet.files[0]; if (!fl) return;
        const img = new Image();
        img.onload = async () => {
          const ans = await U.ask('한 장면의 크기 (가로x세로)', Math.min(64, img.height) + 'x' + Math.min(64, img.height), '시트 크기 ' + img.width + '×' + img.height + ' 픽셀. 예: 16x16 이면 가로·세로 16픽셀씩 잘라 장면으로 만듭니다 (한 장면 최대 64×64, 최대 48장면)');
          const m = /^(\d+)\s*[x×*,]\s*(\d+)$/.exec(ans || ''); if (!m) return;
          const fw = Math.min(64, +m[1]), fh = Math.min(64, +m[2]); if (!fw || !fh) return;
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
          const frames = [];
          for (let ty = 0; ty + fh <= img.height && frames.length < 48; ty += fh) for (let tx = 0; tx + fw <= img.width && frames.length < 48; tx += fw) {
            const d = x.getImageData(tx, ty, fw, fh).data, px = []; let any = false;
            for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] >= 128; if (on) any = true; px.push(on ? '#' + ((1 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).slice(1) : 0); }
            if (any) frames.push(px);
          }
          if (!frames.length) return U.status('그림에서 장면을 찾지 못했습니다', 'bad');
          const s = { id: CE.uid('sp'), name: fl.name.replace(/\.[^.]+$/, ''), cat: cur ? cur.cat : 'char', w: fw, h: fh, px: frames[0] };
          if (frames.length > 1) { s.frames = frames.slice(1); s.ms = 120; }
          P.sprites.push(s); ed.sel.sprite = s.id; ed.sel.frame = 0; ed.touch(); ed.render(); U.status('장면 ' + frames.length + '개짜리 그림을 가져왔습니다 (빈 칸은 건너뜀)', 'ok'); URL.revokeObjectURL(img.src);
        };
        img.src = URL.createObjectURL(fl); sheet.value = '';
      } });
      list.firstChild.appendChild(U.btn('시트 가져오기', () => sheet.click(), '', '여러 장면이 그려진 PNG 한 장을 잘라서 가져옵니다')); list.firstChild.appendChild(sheet);
      Object.entries(CE.CATS).forEach(([cat, label]) => {
        const items = P.sprites.filter(s => (s.cat || 'etc') === cat);
        if (!items.length) return;
        list.appendChild(U.group(label, items.length, null, items.map(s => U.item(cur === s, () => { ed.sel.sprite = s.id; ed.sel.frame = 0; ed.render(); }, U.thumb(s, 24), s.name,
          CE.frameCount(s) > 1 && h('span', { className: 'sub' }, '▶' + CE.frameCount(s))))));
      });
      main.appendChild(list);
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '그림이 없습니다. "+ 새 그림"으로 시작하세요.')));
      // 미리보기: 장면이 여러 개면 움직인다
      const pv = h('canvas', { width: cur.w * 4, height: cur.h * 4, className: 'thumb', style: 'image-rendering:pixelated' });
      let alive = true;
      (function loop(t) {
        if (!alive) return;
        const x = pv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, pv.width, pv.height);
        x.drawImage(CE.spriteCanvas(cur, CE.animFrame(cur, t)), 0, 0, pv.width, pv.height);
        requestAnimationFrame(loop);
      })(0);
      ed.cleanup = () => { alive = false; };
      main.appendChild(h('div', { className: 'col form' }, mount(cur, { frame: ed.sel.frame || 0, onFrame: (i) => { ed.sel.frame = i; } })));
      const users = [];
      P.cards.forEach(c => c.art === cur.id && users.push('카드 ' + c.name));
      P.chars.forEach(c => [c.sprite, c.walkSprite, c.attackSprite].includes(cur.id) && users.push('캐릭터 ' + c.name));
      P.tiles.forEach(c => c.sprite === cur.id && users.push('타일 ' + c.name));
      P.effects.forEach(c => (c.frames || []).includes(cur.id) && users.push('이펙트 ' + c.name));
      P.statuses.forEach(c => c.icon === cur.id && users.push('기믹 ' + c.name));
      P.traps.forEach(c => c.sprite === cur.id && users.push('덫 ' + c.name));
      P.items.forEach(c => c.icon === cur.id && users.push('아이템 ' + c.name));
      main.appendChild(h('div', { className: 'col side' },
        h('h3', null, '그림 정보'),
        U.row('이름', U.txt(cur, 'name', { attrs: nameDone })),
        U.row('분류', U.sel(cur, 'cat', Object.entries(CE.CATS), { after: () => ed.render() })),
        sizeRow(cur),
        h('div', { className: 'bar' },
          U.btn('복제', () => { const n = JSON.parse(JSON.stringify(cur)); n.id = CE.uid('sp'); n.name += ' 복사'; P.sprites.push(n); ed.sel.sprite = n.id; ed.sel.frame = 0; ed.touch(); ed.render(); }),
          U.btn('PNG로 저장', () => { // 장면을 가로로 이어 붙인 한 장으로 저장
            const n = CE.frameCount(cur), c = document.createElement('canvas'); c.width = cur.w * n; c.height = cur.h; const x = c.getContext('2d');
            for (let i = 0; i < n; i++) x.drawImage(CE.spriteCanvas(cur, i), i * cur.w, 0);
            const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = CE.Store.clean(cur.name) + '.png'; a.click();
          }, '', '장면이 여러 개면 가로로 이어 붙여 저장합니다'),
          U.btn('삭제', async () => {
            if (!await U.sure('"' + cur.name + '" 그림을 지울까요?' + (users.length ? ' 쓰는 곳: ' + users.join(', ') : ''))) return;
            P.sprites.splice(P.sprites.indexOf(cur), 1); ed.sel.sprite = null; ed.touch(); ed.render();
          }, 'bad')),
        h('h3', null, '미리보기 (4배)'), pv,
        h('div', { className: 'hint' }, '그리기판 아래 "장면"을 늘리면 애니메이션이 됩니다. 캐릭터의 걷기·공격 그림, 움직이는 타일, 이펙트에 쓸 수 있습니다.'),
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
      if (!test.text) test.text = '체력 :하트: 30  금 :금: 120\n가나다라 마법 검 ABC abc 123 !?';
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
      // 글꼴
      list.appendChild(h('h3', null, '글꼴'));
      const f = P.font && P.font.data ? P.font : null;
      list.appendChild(h('div', { className: 'hint' }, f ? '가져온 글꼴: ' + f.name : '기본 글꼴: Galmuri11 (픽셀 한글 글꼴, 한글 전체 포함)'));
      const file = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2', style: 'display:none', onchange: () => {
        const fl = file.files[0]; if (!fl) return;
        if (fl.size > 8 * 1024 * 1024) return U.status('글꼴 파일이 너무 큽니다 (8MB 이하)', 'bad');
        const rd = new FileReader();
        rd.onload = () => { P.font = { name: fl.name.replace(/\.[^.]+$/, ''), size: 12, data: String(rd.result).split(',')[1] }; CE.Text.setFont(P.font); ed.touch(); ed.render(); U.status('글꼴을 가져왔습니다. 픽셀 글꼴은 만든 크기(보통 8·10·12·16)에 맞추면 또렷합니다.', 'ok'); };
        rd.readAsDataURL(fl);
      } });
      list.appendChild(h('div', { className: 'bar' }, U.btn('글꼴 파일 가져오기', () => file.click(), 'mini'), f && U.btn('기본으로', () => { delete P.font; CE.Text.setFont(null); ed.touch(); ed.render(); }, 'mini'), file));
      if (f) list.appendChild(U.row('크기', U.num(f, 'size', { min: 8, max: 20, after: () => CE.Text.setFont(P.font) })));
      list.appendChild(h('div', { className: 'hint' }, '글꼴은 게임 전체 글자에 쓰이고, 내보낸 게임에도 함께 들어갑니다. 쓸 수 있는 라이선스의 글꼴만 넣으세요. 위에서 직접 그린 글자는 글꼴보다 먼저 적용됩니다.'));
      main.appendChild(list);

      const pv = h('canvas', { width: 280, height: 150, style: 'width:280px;background:#161824;border:1px solid var(--line)' });
      const drawPv = () => {
        CE.Text.setGlyphs(P.glyphs);
        const tmp = document.createElement('canvas'); tmp.width = 140; tmp.height = 75;
        CE.Text.draw(tmp.getContext('2d'), test.text, 4, 4, { maxW: 132, color: '#ffffff' });
        const x = pv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 280, 150); x.drawImage(tmp, 0, 0, 280, 150);
      };
      ed.onFont = drawPv;
      const side = h('div', { className: 'col side' });
      if (cur) {
        main.appendChild(h('div', { className: 'col form' }, mount(cur, { frames: false, onChange: drawPv })));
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
