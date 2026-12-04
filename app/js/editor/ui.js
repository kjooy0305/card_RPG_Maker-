/* 에디터 공용 부품: DOM 도우미, 입력칸, 모달, 픽셀 그리기판, 스프라이트 고르기 */
(function () {
  'use strict';
  const CE = window.CE;
  const ed = CE.ed = { P: null, dir: null, dirty: false, tab: 'cards', sel: {}, tabs: {}, cleanup: null };

  function h(tag, attrs) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else if (k in e) { try { e[k] = v; } catch (err) { e.setAttribute(k, v); } }
      else e.setAttribute(k, v);
    }
    for (let i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(k => add(e, k));
    else e.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  const done = (o, v) => { ed.touch(); if (o && o.after) o.after(v); };

  /* ---------- 값에 묶인 입력칸 ---------- */
  const txt = (obj, key, o) => h(o && o.area ? 'textarea' : 'input', Object.assign({ type: 'text', value: obj[key] == null ? '' : obj[key], className: (o && o.cls) || 'grow', rows: (o && o.rows) || 3, placeholder: (o && o.ph) || '',
    oninput: (e) => { obj[key] = e.target.value; done(o, obj[key]); } }, o && o.attrs));
  const num = (obj, key, o) => h('input', { type: 'number', value: obj[key] == null ? 0 : obj[key], min: o && o.min, max: o && o.max, step: (o && o.step) || 1,
    oninput: (e) => { let v = Number(e.target.value) || 0; if (o && o.min != null) v = Math.max(o.min, v); if (o && o.max != null) v = Math.min(o.max, v); obj[key] = v; done(o, v); } });
  const sel = (obj, key, opts, o) => {
    const s = h('select', { onchange: (e) => { obj[key] = e.target.value; done(o, obj[key]); } }, opts.map(p => h('option', { value: p[0] }, p[1])));
    s.value = obj[key] == null ? '' : obj[key];
    return s;
  };
  const chk = (obj, key, label, o) => h('label', { className: 'chk' },
    h('input', { type: 'checkbox', checked: obj[key] == null ? !!(o && o.def) : !!obj[key], onchange: (e) => { obj[key] = e.target.checked; done(o, obj[key]); } }), label);
  const col = (obj, key, o) => h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(obj[key] || '') ? obj[key] : '#000000', oninput: (e) => { obj[key] = e.target.value; done(o, obj[key]); } });
  const row = (label, ...kids) => h('div', { className: 'row' }, h('label', null, label), kids);
  const btn = (label, fn, cls, title) => h('button', { className: cls || '', onclick: fn, title: title || '' }, label);

  /* ---------- 모달 / 메뉴 ---------- */
  const layer = () => document.getElementById('layer');
  function modal(title, content, buttons, o) {
    const bg = h('div', { className: 'modalbg' });
    const close = () => { bg.remove(); if (o && o.onClose) o.onClose(); };
    bg.appendChild(h('div', { className: 'modal' }, h('h2', null, title), content,
      h('div', { className: 'foot' }, (buttons || [['닫기']]).map(b => btn(b[0], () => { if (!b[1] || b[1]() !== false) close(); }, b[2])))));
    if (!(o && o.sticky)) bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(); });
    layer().appendChild(bg);
    return close;
  }
  const ask = (title, def, hint) => new Promise(res => {
    const inp = h('input', { type: 'text', value: def || '', style: 'width:100%' });
    const close = modal(title, h('div', null, hint && h('div', { className: 'hint' }, hint), inp), [['취소', () => res(null)], ['확인', () => res(inp.value.trim() || null), 'pri']], { sticky: true });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { res(inp.value.trim() || null); close(); } });
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
  });
  const sure = (msg) => new Promise(res => modal('확인', h('div', null, msg), [['취소', () => res(false)], ['확인', () => res(true), 'pri']], { sticky: true }));
  function menu(anchor, items) {
    const r = anchor.getBoundingClientRect();
    const m = h('div', { className: 'menu', style: 'left:' + r.left + 'px;top:' + (r.bottom + 2) + 'px' });
    const close = () => { m.remove(); document.removeEventListener('mousedown', away, true); };
    const away = (e) => { if (!m.contains(e.target)) close(); };
    items.forEach(it => m.appendChild(btn(it[0], () => { close(); it[1](); })));
    layer().appendChild(m);
    setTimeout(() => document.addEventListener('mousedown', away, true), 0);
  }
  function status(msg, kind) { const s = document.getElementById('status'); s.textContent = msg; s.className = kind || ''; }

  /* ---------- 스프라이트 ---------- */
  function thumb(s, size) {
    size = size || 32;
    const c = h('canvas', { width: size, height: size, className: 'thumb' });
    if (s) {
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      const k = Math.min(size / s.w, size / s.h), w = s.w * k, hh = s.h * k;
      x.drawImage(CE.spriteCanvas(s), (size - w) / 2, (size - hh) / 2, w, hh);
    }
    return c;
  }
  // 그림을 고르는 버튼. cat 이 있으면 그 분류를 먼저 보여 준다
  function spritePick(obj, key, o) {
    o = o || {};
    const P = ed.P, cur = CE.byId(P.sprites, obj[key]);
    const b = h('button', { className: 'pickbtn', onclick: open }, thumb(cur, 28), cur ? cur.name : '(없음)');
    function open() {
      let cat = o.cat && P.sprites.some(s => s.cat === o.cat) ? o.cat : '';
      const grid = h('div', { className: 'spritegrid' }), tabs = h('div', { className: 'bar' });
      const pick = (id) => { obj[key] = id; close(); done(o, id); ed.render(); };
      const draw = () => {
        tabs.textContent = ''; grid.textContent = '';
        [['', '전체']].concat(Object.entries(CE.CATS)).forEach(c => tabs.appendChild(btn(c[1], () => { cat = c[0]; draw(); }, 'mini' + (cat === c[0] ? ' on' : ''))));
        grid.appendChild(h('div', { className: 'cell' + (!obj[key] ? ' on' : ''), onclick: () => pick('') }, thumb(null, 48), h('div', null, '(없음)')));
        P.sprites.filter(s => !cat || s.cat === cat).forEach(s => grid.appendChild(h('div', { className: 'cell' + (obj[key] === s.id ? ' on' : ''), onclick: () => pick(s.id) }, thumb(s, 48), h('div', null, s.name))));
      };
      draw();
      const close = modal('그림 고르기', h('div', { style: 'width:520px' }, tabs, grid, h('div', { className: 'hint' }, '새 그림은 왼쪽 "픽셀아트" 탭에서 그립니다.')));
    }
    return b;
  }
  CE.CATS = { char: '캐릭터', card: '카드 그림', tile: '타일', effect: '이펙트', icon: '아이콘', ui: '화면', etc: '기타' };

  /* ---------- 칸 고르기 격자 (카드 범위용) ---------- */
  function cellGrid(cells, o) {
    const R = o.radius || 4, n = R * 2 + 1;
    const el = h('div', { className: 'cellgrid', style: 'grid-template-columns:repeat(' + n + ',20px)' });
    const has = (x, y) => cells.findIndex(c => c[0] === x && c[1] === y);
    let paint = null;
    const set = (x, y, on) => { const i = has(x, y); if (on && i < 0) cells.push([x, y]); else if (!on && i >= 0) cells.splice(i, 1); };
    const paintAll = () => { [...el.children].forEach(c => { c.style.background = has(+c.dataset.x, +c.dataset.y) >= 0 ? o.color : ''; }); };
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const c = h('i', { className: x === 0 && y === 0 ? 'me' : '' });
      c.dataset.x = x; c.dataset.y = y;
      c.addEventListener('mousedown', (e) => { e.preventDefault(); paint = has(x, y) < 0; set(x, y, paint); paintAll(); done(o); });
      c.addEventListener('mouseenter', () => { if (paint != null) { set(x, y, paint); paintAll(); done(o); } });
      el.appendChild(c);
    }
    window.addEventListener('mouseup', () => { paint = null; });
    paintAll();
    el.refresh = paintAll;
    return el;
  }

  /* ---------- 픽셀 그리기판 ---------- */
  // target = { w, h, px } 을 직접 고친다
  const pen = { tool: 'pen', color: '#f4f4f4' };
  function pixelEditor(target, o) {
    o = o || {};
    const P = ed.P, undo = [];
    const zoom = Math.max(6, Math.floor(400 / Math.max(target.w, target.h)));
    const cv = h('canvas', { width: target.w * zoom, height: target.h * zoom });
    const x = cv.getContext('2d');
    const changed = () => { CE.invalidateGlyph(target); paint(); ed.touch(); if (o.onChange) o.onChange(); };
    function paint() {
      x.clearRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < target.px.length; i++) { if (!target.px[i]) continue; x.fillStyle = target.px[i]; x.fillRect((i % target.w) * zoom, ((i / target.w) | 0) * zoom, zoom, zoom); }
      x.strokeStyle = 'rgba(255,255,255,.07)';
      for (let i = 1; i < target.w; i++) { x.beginPath(); x.moveTo(i * zoom + .5, 0); x.lineTo(i * zoom + .5, cv.height); x.stroke(); }
      for (let i = 1; i < target.h; i++) { x.beginPath(); x.moveTo(0, i * zoom + .5); x.lineTo(cv.width, i * zoom + .5); x.stroke(); }
    }
    const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / zoom), Math.floor((e.clientY - r.top) / zoom)]; };
    function apply(e) {
      const [cx, cy] = at(e);
      if (cx < 0 || cy < 0 || cx >= target.w || cy >= target.h) return;
      const i = cy * target.w + cx, tool = e.buttons === 2 ? 'erase' : pen.tool;
      if (tool === 'pick') { if (target.px[i]) { pen.color = target.px[i]; drawTools(); } return; }
      if (tool === 'fill') {
        const from = target.px[i] || 0, to = pen.color;
        if (from === to) return;
        const q = [[cx, cy]];
        while (q.length) {
          const [a, b] = q.pop(), j = b * target.w + a;
          if (a < 0 || b < 0 || a >= target.w || b >= target.h || (target.px[j] || 0) !== from) continue;
          target.px[j] = to; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
        }
      } else target.px[i] = tool === 'erase' ? 0 : pen.color;
      changed();
    }
    let down = false;
    cv.addEventListener('mousedown', (e) => { e.preventDefault(); undo.push(target.px.slice()); if (undo.length > 60) undo.shift(); down = true; apply(e); });
    cv.addEventListener('mousemove', (e) => { if (down && pen.tool !== 'fill') apply(e); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    const up = () => { down = false; };
    window.addEventListener('mouseup', up);
    const tools = h('div', { className: 'bar' }), sw = h('div', { className: 'swatches' });
    const snap = (fn) => () => { undo.push(target.px.slice()); fn(); changed(); };
    function drawTools() {
      tools.textContent = ''; sw.textContent = '';
      [['pen', '연필'], ['erase', '지우개'], ['fill', '채우기'], ['pick', '색 뽑기']].forEach(t => tools.appendChild(btn(t[1], () => { pen.tool = t[0]; drawTools(); }, pen.tool === t[0] ? 'on' : '')));
      tools.appendChild(h('input', { type: 'color', value: pen.color, title: '색 고르기', oninput: (e) => { pen.color = e.target.value; [...sw.children].forEach(c => c.classList.remove('on')); } }));
      tools.appendChild(btn('+팔레트', () => { if (!P.palette.includes(pen.color)) { P.palette.push(pen.color); ed.touch(); drawTools(); } }, 'mini', '지금 색을 팔레트에 추가'));
      tools.appendChild(btn('되돌리기', () => { const p = undo.pop(); if (p) { target.px = p; changed(); } }));
      tools.appendChild(btn('좌우 뒤집기', snap(() => { const n = []; for (let yy = 0; yy < target.h; yy++) for (let xx = 0; xx < target.w; xx++) n.push(target.px[yy * target.w + (target.w - 1 - xx)]); target.px = n; })));
      tools.appendChild(btn('모두 지우기', snap(() => { target.px = new Array(target.w * target.h).fill(0); })));
      tools.appendChild(btn('PNG 불러오기', () => file.click()));
      P.palette.forEach(c => sw.appendChild(h('i', { className: c === pen.color ? 'on' : '', style: 'background:' + c, title: c, onclick: () => { pen.color = c; if (pen.tool !== 'fill') pen.tool = 'pen'; drawTools(); } })));
    }
    // PNG → 이 그림 크기로 줄여서 가져오기
    const file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => {
      const f = file.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = target.w; c.height = target.h;
        const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(img, 0, 0, target.w, target.h);
        const d = cx.getImageData(0, 0, target.w, target.h).data;
        undo.push(target.px.slice());
        target.px = [];
        for (let i = 0; i < d.length; i += 4) target.px.push(d[i + 3] < 128 ? 0 : '#' + ((1 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).slice(1));
        changed(); URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(f); file.value = '';
    } });
    drawTools(); paint();
    const el = h('div', null, tools, sw, h('div', { style: 'height:8px' }), h('div', { className: 'pxwrap' }, cv), file,
      h('div', { className: 'hint' }, '왼쪽 버튼: 그리기 · 오른쪽 버튼: 지우기 · 크기 ' + target.w + '×' + target.h));
    el.dispose = () => window.removeEventListener('mouseup', up);
    return el;
  }
  // 그림 크기 바꾸기 (왼쪽 위 기준으로 자르거나 늘림)
  function resizePx(t, w, hh) {
    const n = new Array(w * hh).fill(0);
    for (let y = 0; y < Math.min(hh, t.h); y++) for (let x = 0; x < Math.min(w, t.w); x++) n[y * w + x] = t.px[y * t.w + x];
    t.w = w; t.h = hh; t.px = n; CE.invalidateGlyph(t);
  }
  // 목록 한 줄
  const item = (on, onclick, ...kids) => h('div', { className: 'item' + (on ? ' on' : ''), onclick }, kids);

  CE.ui = { h, txt, num, sel, chk, col, row, btn, modal, ask, sure, menu, status, thumb, spritePick, cellGrid, pixelEditor, resizePx, item };
})();
