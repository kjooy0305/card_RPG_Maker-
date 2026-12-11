/* 픽셀아트·글자 탭: 그림(폴더별 정리, 여러 장면 애니메이션) + 글자(한글 자모·글자 모양 고쳐 그리기, 검색, 글꼴 가져오기) */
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
  const catName = (c) => String(CE.CATS[c] || CE.CATS.etc || '기타').split(' (')[0];
  const folderOf = (s) => (s.folder ? s.folder : catName(s.cat || 'etc'));
  const SUB = [['art', '그림'], ['font', '글자']];
  // 픽셀아트와 글자를 한 탭에 둔다: 위쪽 단추로 오간다
  const subBar = () => h('div', { className: 'bar', style: 'margin-bottom:6px' }, SUB.map(t => U.btn(t[1], () => { ed.sel.artSub = t[0]; ed.render(); }, 'mini' + ((ed.sel.artSub || 'art') === t[0] ? ' on' : ''))));
  ed.tabs.art = {
    label: '픽셀아트·글자',
    render(main, P) {
      if (ed.sel.artSub === 'font') return fontTab(main, P);
      const newSprite = (w, hh, folder) => {
        const s = { id: CE.uid('sp'), name: '새 그림', cat: cur ? cur.cat : 'char', w, h: hh, px: new Array(w * hh).fill(0) };
        if (folder != null) s.folder = folder; else if (cur && cur.folder) s.folder = cur.folder;
        P.sprites.push(s); ed.sel.sprite = s.id; ed.sel.frame = 0; ed.touch(); ed.render();
      };
      const cur = CE.byId(P.sprites, ed.sel.sprite) || P.sprites[0];
      if (cur && ed.sel.sprite !== cur.id) { ed.sel.sprite = cur.id; ed.sel.frame = 0; }
      const list = h('div', { className: 'col list' });
      list.appendChild(subBar());
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 새 그림', (e) => U.menu(e.target, [[CE.VIEW.PW, CE.VIEW.PH, '한 칸 (타일) '], [CE.VIEW.PW, Math.round(CE.VIEW.PW * 2.5), '캐릭터 1:2.5 '], [16, 16], [8, 8], [24, 16], [24, 24], [32, 32]].map(n => [(n[2] || '') + n[0] + ' × ' + n[1], () => newSprite(n[0], n[1])])), 'pri')));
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
      list.children[1].appendChild(U.btn('시트 가져오기', () => sheet.click(), '', '여러 장면이 그려진 PNG 한 장을 잘라서 가져옵니다')); list.children[1].appendChild(sheet);
      // 폴더별 정리: 폴더를 정하지 않은 그림은 분류 이름(캐릭터·타일…)의 폴더에 들어 있는 것으로 본다. "캐릭터/주인공"처럼 "/"로 폴더 안에 폴더를 만든다
      list.appendChild(U.folderList({ key: 'sprites', items: P.sprites, folderOf: folderOf, setFolder: (s, f) => { s.folder = f; }, isOn: s => s === cur,
        onPick: (s) => { ed.sel.sprite = s.id; ed.sel.frame = 0; ed.render(); }, onAdd: (folder) => newSprite(16, 16, folder),
        row: (s) => [U.thumb(s, 24), s.name, CE.frameCount(s) > 1 && h('span', { className: 'sub' }, '▶' + CE.frameCount(s))], empty: '그림이 없습니다' }));
      main.appendChild(list);
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '그림이 없습니다. "+ 새 그림"으로 시작하세요.')));
      if (cur.img && CE.sheetSpriteForm) return CE.sheetSpriteForm(main, P, cur); // 가져온 이미지에서 잘라 쓰는 그림: 점을 찍어 고치지 않고 자르는 자리·장면 수를 고친다 (editor/assets.js)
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
        U.row('폴더', U.folderInput ? U.folderInput(cur, 'folder', P.sprites.map(s => ({ folder: folderOf(s) })), { ph: catName(cur.cat || 'etc') }) : U.txt(cur, 'folder', { ph: catName(cur.cat || 'etc'), attrs: nameDone }), h('span', { className: 'hint' }, '"캐릭터/주인공"처럼 / 로 나눕니다. 목록에서 끌어다 놓아도 됩니다')),
        h('div', { className: 'hint' }, '문장 안에 이 그림 넣기: :' + cur.name + ':  (카드 문구·대사 어디서나. 예전 "글자" 탭의 하트·검·금 아이콘이 이 방식입니다)'),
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

  /* ---------- 글자 (픽셀아트 탭 안의 "글자") ---------- */
  // 게임의 글자는 일반 글꼴로 나온다. 여기서는 글자 하나하나의 모양을 직접 고쳐 그릴 수 있다 (고친 글자만 그림으로 바뀐다).
  const test = { text: '' }, find = { q: '' };
  const SETS = [
    ['한글 자음', 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉ'], ['한글 모음', 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅒㅔㅖㅘㅙㅚㅝㅞㅟㅢ'],
    ['숫자', '0123456789'], ['영문 대문자', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], ['영문 소문자', 'abcdefghijklmnopqrstuvwxyz'], ['기호', '!?.,:;+-×÷=%/()[]<>~♥★☆●○◆◇▲▼→←↑↓']];
  // 지금 글꼴로 쓴 글자를 픽셀 그림으로 옮긴다 (고쳐 그리기의 출발점)
  function rasterize(ch) {
    const c = document.createElement('canvas'); c.width = 24; c.height = 16;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.font = CE.Text.fontCss(12); x.textBaseline = 'middle'; x.fillStyle = '#ffffff';
    const w = Math.max(3, Math.min(16, Math.ceil(x.measureText(ch).width)));
    x.fillText(ch, 0, 6.5);
    const d = x.getImageData(0, 0, w, 12).data, px = [];
    for (let i = 0; i < d.length; i += 4) px.push(d[i + 3] >= 110 ? '#ffffff' : 0);
    return { w, h: 12, px };
  }
  function fontTab(main, P) {
    P.glyphs = P.glyphs.filter(gl => gl.key && gl.key[0] !== ':'); // 그림 아이콘은 픽셀아트로 옮겨졌다
    const byKey = {}; P.glyphs.forEach(gl => { byKey[gl.key] = gl; });
    if (!ed.sel.ch) ed.sel.ch = P.glyphs[0] ? P.glyphs[0].key : 'ㄱ';
    const ch = ed.sel.ch, cur = byKey[ch] || null;
    if (!test.text) test.text = '체력 :하트: 30  금 :금: 120\nㄱㄴㄷ 가나다라 마법 검 ABC abc 123 !?';
    const list = h('div', { className: 'col list' });
    list.appendChild(subBar());
    // 검색: 찾을 글자를 치면 그 글자들이 바로 아래에 나온다 (어떤 글자든 고쳐 그릴 수 있다)
    const hits = h('div');
    const cell = (k) => {
      const gl = byKey[k];
      const b = h('button', { className: 'gcell' + (k === ch ? ' on' : '') + (gl ? ' own' : ''), title: gl ? '고쳐 그린 글자' : '글꼴 그대로', onclick: () => { ed.sel.ch = k; ed.render(); } });
      if (gl) b.appendChild(U.thumb(gl, 22)); else b.appendChild(document.createTextNode(k));
      return b;
    };
    const grid = (chars) => h('div', { className: 'ggrid' }, [...new Set(chars)].map(cell));
    const drawHits = () => {
      hits.textContent = '';
      const q = find.q.trim();
      if (!q) return;
      const chars = [...q].filter(c => c.trim());
      const names = P.glyphs.filter(gl => (gl.name || '').includes(q) && !chars.includes(gl.key)).map(gl => gl.key); // 메모로도 찾는다
      hits.appendChild(h('div', { className: 'hint' }, '찾은 글자 ' + (chars.length + names.length) + '개 — 눌러서 고릅니다'));
      hits.appendChild(grid(chars.concat(names)));
    };
    list.appendChild(h('input', { type: 'search', className: 'grow', placeholder: '🔍 글자 찾기 (예: 검, ㄱ, A — 여러 글자도 됩니다)', value: find.q, style: 'width:100%;margin-bottom:4px', oninput: (e) => { find.q = e.target.value; drawHits(); } }));
    list.appendChild(hits); drawHits();
    if (P.glyphs.length) list.appendChild(U.group('고쳐 그린 글자', P.glyphs.length, null, [grid(P.glyphs.map(gl => gl.key))]));
    SETS.forEach(st => list.appendChild(U.group(st[0], null, null, [grid([...st[1]])])));
    // 글꼴
    list.appendChild(h('h3', null, '글꼴'));
    const f = P.font && P.font.data ? P.font : null;
    list.appendChild(h('div', { className: 'hint' }, f ? '가져온 글꼴: ' + f.name : '기본 글꼴: 컴퓨터의 일반 고딕 글꼴 (맑은 고딕 등). 글자 수가 많아도 깨지지 않고 또렷하게 나옵니다.'));
    const file = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2', style: 'display:none', onchange: () => {
      const fl = file.files[0]; if (!fl) return;
      if (fl.size > 8 * 1024 * 1024) return U.status('글꼴 파일이 너무 큽니다 (8MB 이하)', 'bad');
      const rd = new FileReader();
      rd.onload = () => { P.font = { name: fl.name.replace(/\.[^.]+$/, ''), size: 12, data: String(rd.result).split(',')[1] }; CE.Text.setFont(P.font); ed.touch(); ed.render(); U.status('글꼴을 가져왔습니다.', 'ok'); };
      rd.readAsDataURL(fl);
    } });
    list.appendChild(h('div', { className: 'bar' }, U.btn('글꼴 파일 가져오기', () => file.click(), 'mini'), f && U.btn('기본으로', () => { delete P.font; CE.Text.setFont(null); ed.touch(); ed.render(); }, 'mini'), file));
    if (f) list.appendChild(U.row('크기', U.num(f, 'size', { min: 8, max: 20, after: () => CE.Text.setFont(P.font) })));
    list.appendChild(h('div', { className: 'hint' }, '글꼴은 게임 전체 글자에 쓰이고, 가져온 글꼴은 내보낸 게임에도 함께 들어갑니다. 쓸 수 있는 라이선스의 글꼴만 넣으세요.'));
    main.appendChild(list);

    const pv = h('canvas', { width: 560, height: 300, style: 'width:280px;background:#161824;border:1px solid var(--line)' });
    const drawPv = () => {
      CE.Text.setGlyphs(P.glyphs, P.sprites);
      const x = pv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 560, 300); x.setTransform(2, 0, 0, 2, 0, 0); x.imageSmoothingEnabled = false;
      CE.Text.draw(x, test.text, 6, 6, { maxW: 268, color: '#ffffff' });
    };
    ed.onFont = () => { drawPv(); };
    const side = h('div', { className: 'col side' });
    const form = h('div', { className: 'col form' });
    if (cur) form.appendChild(mount(cur, { frames: false, onChange: drawPv }));
    else {
      // 아직 고치지 않은 글자: 지금 글꼴 모양을 크게 보여 주고, 누르면 그 모양에서 시작해 고쳐 그린다
      const big = h('canvas', { width: 240, height: 240, style: 'width:240px;height:240px;background:#161824;border:1px solid var(--line);image-rendering:pixelated' });
      const r = rasterize(ch), bx = big.getContext('2d'), z = Math.floor(220 / Math.max(r.w, r.h));
      r.px.forEach((v, i) => { if (v) { bx.fillStyle = '#e8eaf5'; bx.fillRect(10 + (i % r.w) * z, 10 + Math.floor(i / r.w) * z, z - 1, z - 1); } });
      form.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '"' + ch + '" — 글꼴 그대로'), U.btn('이 글자 고쳐 그리기', () => {
        const gl = Object.assign({ id: CE.uid('g'), name: '', key: ch, tint: true }, rasterize(ch));
        P.glyphs.push(gl); CE.Text.setGlyphs(P.glyphs, P.sprites); ed.touch(); ed.render();
      }, 'pri')));
      form.appendChild(big);
      form.appendChild(h('div', { className: 'hint' }, '"고쳐 그리기"를 누르면 지금 글꼴 모양이 픽셀 그림으로 옮겨지고, 그때부터 게임 속 이 글자는 내가 그린 모양으로 나옵니다. 한글 자모(ㄱ, ㅏ …)·숫자·영문·기호는 왼쪽 표에서, 그 밖의 글자(예: 검, 魔)는 검색해서 고릅니다. 자모를 고쳐도 "가"처럼 합쳐진 글자는 바뀌지 않으니, 바꾸고 싶은 글자를 검색해서 따로 그리세요.'));
    }
    main.appendChild(form);
    if (cur) {
      side.appendChild(h('h3', null, '글자 정보 — "' + ch + '"'));
      side.appendChild(U.row('메모', U.txt(cur, 'name', { ph: '검색에 쓰는 이름 (예: 굵은 ㄱ)' })));
      side.appendChild(sizeRow(cur));
      side.appendChild(h('div', { className: 'row' }, U.chk(cur, 'tint', '글자색을 따라간다 (한 가지 색 글자용)', { def: true, after: () => { CE.invalidateGlyph(cur); drawPv(); } })));
      side.appendChild(h('div', { className: 'hint' }, '체크를 끄면 내가 칠한 색 그대로 나옵니다. 기준 높이는 12픽셀입니다.'));
      side.appendChild(h('div', { className: 'bar' },
        U.btn('글꼴 모양으로 다시', () => { Object.assign(cur, rasterize(ch)); CE.invalidateGlyph(cur); ed.touch(); ed.render(); }, '', '지금까지 그린 것을 지우고 글꼴 모양에서 다시 시작'),
        U.btn('고친 것 없애기', async () => {
          if (!await U.sure('"' + ch + '" 를 글꼴 그대로 되돌릴까요? 그린 모양은 사라집니다.')) return;
          P.glyphs.splice(P.glyphs.indexOf(cur), 1); CE.Text.setGlyphs(P.glyphs, P.sprites); ed.touch(); ed.render();
        }, 'bad')));
    }
    side.appendChild(h('h3', null, '써 보기'));
    side.appendChild(U.txt(test, 'text', { area: true, rows: 3, after: drawPv }));
    side.appendChild(h('div', { style: 'height:6px' }));
    side.appendChild(pv);
    side.appendChild(h('div', { className: 'hint' }, '게임 화면과 같은 글꼴·크기입니다. 하트·검·금 같은 그림 아이콘은 "그림" 쪽으로 옮겨졌고, 문장에서는 :그림 이름: 으로 넣습니다.'));
    main.appendChild(side);
    drawPv();
  }
})();
