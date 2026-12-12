/* 에디터 공용 부품: DOM 도우미, 입력칸, 모달, 픽셀 그리기판(장면·도형·선택), 스프라이트 고르기 */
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
  const num = (obj, key, o) => h('input', Object.assign({ type: 'number', value: obj[key] == null || obj[key] === '' ? ((o && o.blank) ? '' : 0) : obj[key], min: o && o.min, max: o && o.max, step: (o && o.step) || 1, placeholder: (o && o.ph) || '',
    oninput: (e) => {
      if (o && o.blank && e.target.value === '') { obj[key] = ''; return done(o, ''); }
      let v = Number(e.target.value) || 0; if (o && o.min != null) v = Math.max(o.min, v); if (o && o.max != null) v = Math.min(o.max, v); obj[key] = v; done(o, v);
    },
    onchange: (e) => { // 한도를 넘게 친 값은 칸을 떠날 때 실제로 저장된 값으로 고쳐 보여 준다 (99 를 쳤는데 9 로 저장되고 칸에는 99 가 남던 문제)
      if (!e.target.isConnected) return;
      const sv = obj[key]; if (!(o && o.blank && sv === '') && String(sv) !== e.target.value) e.target.value = sv == null ? '' : sv;
    } }, o && o.attrs));
  const sel = (obj, key, opts, o) => {
    const s = h('select', { onchange: (e) => { obj[key] = (o && o.num) ? Number(e.target.value) : e.target.value; done(o, obj[key]); } }, opts.map(p => h('option', { value: p[0] }, p[1])));
    s.value = obj[key] == null ? '' : obj[key];
    return s;
  };
  const chk = (obj, key, label, o) => h('label', { className: 'chk' },
    h('input', { type: 'checkbox', checked: obj[key] == null ? !!(o && o.def) : !!obj[key], onchange: (e) => { obj[key] = e.target.checked; done(o, obj[key]); } }), label);
  const col = (obj, key, o) => h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(obj[key] || '') ? obj[key] : '#000000', oninput: (e) => { obj[key] = e.target.value; done(o, obj[key]); } });
  const row = (label, ...kids) => h('div', { className: 'row' }, h('label', null, label), kids);
  const btn = (label, fn, cls, title) => h('button', { className: cls || '', onclick: fn, title: title || '' }, label);
  // 목록에서 하나 고르기 (맨 앞에 "(없음)")
  const pick = (obj, key, list, o) => sel(obj, key, [['', (o && o.none) || '(없음)']].concat((list || []).map(x => [x.id, x.name])), o);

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
  function thumb(s, size, f) {
    size = size || 32;
    const c = h('canvas', { width: size, height: size, className: 'thumb' });
    if (s) {
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      const k = Math.min(size / s.w, size / s.h), w = s.w * k, hh = s.h * k;
      x.drawImage(CE.spriteCanvas(s, f || 0), (size - w) / 2, (size - hh) / 2, w, hh);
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
      const choose = (id) => { obj[key] = id; close(); done(o, id); ed.render(); };
      const draw = () => {
        tabs.textContent = ''; grid.textContent = '';
        [['', '전체']].concat(Object.entries(CE.CATS)).forEach(c => tabs.appendChild(btn(c[1], () => { cat = c[0]; draw(); }, 'mini' + (cat === c[0] ? ' on' : ''))));
        grid.appendChild(h('div', { className: 'cell' + (!obj[key] ? ' on' : ''), onclick: () => choose('') }, thumb(null, 48), h('div', null, '(없음)')));
        P.sprites.filter(s => !cat || s.cat === cat).forEach(s => grid.appendChild(h('div', { className: 'cell' + (obj[key] === s.id ? ' on' : ''), onclick: () => choose(s.id) }, thumb(s, 48), h('div', null, s.name + (CE.frameCount(s) > 1 ? ' ▶' + CE.frameCount(s) : '')))));
      };
      draw();
      const close = modal('그림 고르기', h('div', { style: 'width:520px' }, tabs, grid, h('div', { className: 'hint' }, '새 그림은 왼쪽 "픽셀아트" 탭에서 그립니다. ▶숫자 는 여러 장면짜리 그림입니다.')));
    }
    return b;
  }
  CE.CATS = { char: '캐릭터', card: '카드 그림', tile: '타일', effect: '이펙트', icon: '아이콘', ui: '화면', portrait: '대화 인물', bg: '배경 (64×36 권장)', etc: '기타' };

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
  // target = { w, h, px, frames?, ms? } 을 직접 고친다. o: { frames(장면 줄 표시), frame(처음 볼 장면), onFrame, onChange }
  const pen = { tool: 'pen', color: '#f4f4f4', clip: null };
  const TOOLS = [['pen', '연필'], ['erase', '지우개'], ['fill', '채우기'], ['line', '선'], ['rect', '사각형'], ['rectf', '채운 사각형'], ['select', '선택·이동'], ['pick', '색 뽑기']];
  function pixelEditor(target, o) {
    o = o || {};
    const P = ed.P, undo = [], W = target.w, H = target.h;
    let fi = Math.min(o.frame || 0, CE.frameCount(target) - 1), drag = null, selR = null;
    const zoom = Math.max(6, Math.floor(400 / Math.max(W, H)));
    const cv = h('canvas', { width: W * zoom, height: H * zoom });
    const x = cv.getContext('2d');
    const px = () => CE.framePx(target, fi);
    const snap = () => { undo.push({ fi, px: px().slice() }); if (undo.length > 80) undo.shift(); };
    const changed = () => { CE.invalidateSprite(target); paint(); drawFrames(); ed.touch(); if (o.onChange) o.onChange(fi); };
    const plot = (a, cx, cy, c) => { if (cx >= 0 && cy >= 0 && cx < W && cy < H) a[cy * W + cx] = c; };
    function shape(a, d, c) {
      const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
      if (d.tool === 'line') {
        let ax = d.x0, ay = d.y0; const dx = Math.abs(d.x1 - ax), dy = -Math.abs(d.y1 - ay), sx = ax < d.x1 ? 1 : -1, sy = ay < d.y1 ? 1 : -1; let err = dx + dy;
        for (;;) { plot(a, ax, ay, c); if (ax === d.x1 && ay === d.y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; ax += sx; } if (e2 <= dx) { err += dx; ay += sy; } }
      } else for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (d.tool === 'rectf' || yy === y0 || yy === y1 || xx === x0 || xx === x1) plot(a, xx, yy, c);
    }
    function paint() {
      x.clearRect(0, 0, cv.width, cv.height);
      let a = px();
      if (drag && (drag.tool === 'line' || drag.tool === 'rect' || drag.tool === 'rectf')) { a = a.slice(); shape(a, drag, pen.color); }
      for (let i = 0; i < a.length; i++) { if (!a[i]) continue; x.fillStyle = a[i]; x.fillRect((i % W) * zoom, ((i / W) | 0) * zoom, zoom, zoom); }
      if (drag && drag.tool === 'move') drag.buf.forEach((c, i) => { if (c) { x.fillStyle = c; x.fillRect((selR.x + i % selR.w) * zoom, (selR.y + ((i / selR.w) | 0)) * zoom, zoom, zoom); } });
      x.strokeStyle = 'rgba(255,255,255,.07)';
      for (let i = 1; i < W; i++) { x.beginPath(); x.moveTo(i * zoom + .5, 0); x.lineTo(i * zoom + .5, cv.height); x.stroke(); }
      for (let i = 1; i < H; i++) { x.beginPath(); x.moveTo(0, i * zoom + .5); x.lineTo(cv.width, i * zoom + .5); x.stroke(); }
      const r = drag && drag.tool === 'sel' ? norm(drag) : selR;
      if (r) { x.setLineDash([4, 3]); x.strokeStyle = '#ffffff'; x.strokeRect(r.x * zoom + .5, r.y * zoom + .5, r.w * zoom - 1, r.h * zoom - 1); x.setLineDash([]); }
    }
    const norm = (d) => ({ x: Math.max(0, Math.min(d.x0, d.x1)), y: Math.max(0, Math.min(d.y0, d.y1)), w: Math.abs(d.x1 - d.x0) + 1, h: Math.abs(d.y1 - d.y0) + 1 });
    const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / zoom), Math.floor((e.clientY - r.top) / zoom)]; };
    const cut = (r, clear) => { const a = px(), buf = []; for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) { const i = (r.y + yy) * W + r.x + xx, inb = r.x + xx < W && r.y + yy < H; buf.push(inb ? a[i] : 0); if (clear && inb) a[i] = 0; } return buf; };
    const stamp = (r, buf) => { const a = px(); buf.forEach((c, i) => { if (c) plot(a, r.x + i % r.w, r.y + ((i / r.w) | 0), c); }); };
    cv.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const [cx, cy] = at(e), tool = e.button === 2 ? 'erase' : pen.tool, a = px(), i = cy * W + cx;
      if (tool === 'pick') { if (a[i]) { pen.color = a[i]; drawTools(); } return; }
      if (tool === 'fill') {
        const from = a[i] || 0, to = pen.color;
        if (from === to) return;
        snap();
        const q = [[cx, cy]];
        while (q.length) { const [p, r] = q.pop(), j = r * W + p; if (p < 0 || r < 0 || p >= W || r >= H || (a[j] || 0) !== from) continue; a[j] = to; q.push([p + 1, r], [p - 1, r], [p, r + 1], [p, r - 1]); }
        return changed();
      }
      if (tool === 'pen' || tool === 'erase') { snap(); drag = { tool, lx: cx, ly: cy }; plot(a, cx, cy, tool === 'erase' ? 0 : pen.color); return changed(); }
      if (tool === 'select') {
        if (selR && cx >= selR.x && cy >= selR.y && cx < selR.x + selR.w && cy < selR.y + selR.h) { snap(); drag = { tool: 'move', ox: cx - selR.x, oy: cy - selR.y, buf: cut(selR, true) }; }
        else { selR = null; drag = { tool: 'sel', x0: cx, y0: cy, x1: cx, y1: cy }; }
        return paint();
      }
      drag = { tool, x0: cx, y0: cy, x1: cx, y1: cy }; paint();
    });
    cv.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const [cx, cy] = at(e);
      if (drag.tool === 'pen' || drag.tool === 'erase') { // 마우스를 빨리 끌어도 끊기지 않게 앞 점에서 지금 점까지 선으로 잇는다
        if (cx === drag.lx && cy === drag.ly) return;
        shape(px(), { tool: 'line', x0: drag.lx, y0: drag.ly, x1: cx, y1: cy }, drag.tool === 'erase' ? 0 : pen.color); drag.lx = cx; drag.ly = cy; return changed();
      }
      if (drag.tool === 'move') { selR.x = cx - drag.ox; selR.y = cy - drag.oy; } else { drag.x1 = Math.max(0, Math.min(W - 1, cx)); drag.y1 = Math.max(0, Math.min(H - 1, cy)); }
      paint();
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    const up = () => {
      const d = drag; drag = null;
      if (!d) return;
      if (d.tool === 'sel') { selR = norm(d); return paint(); }
      if (d.tool === 'move') { stamp(selR, d.buf); return changed(); }
      if (d.tool === 'line' || d.tool === 'rect' || d.tool === 'rectf') { snap(); shape(px(), d, pen.color); changed(); }
    };
    window.addEventListener('mouseup', up);
    const tools = h('div', { className: 'bar' }), tools2 = h('div', { className: 'bar' }), sw = h('div', { className: 'swatches' }), frames = h('div', { className: 'bar' });
    const act = (fn) => () => { snap(); fn(); changed(); };
    function drawTools() {
      tools.textContent = ''; tools2.textContent = ''; sw.textContent = '';
      TOOLS.forEach(t => tools.appendChild(btn(t[1], () => { pen.tool = t[0]; if (t[0] !== 'select') selR = null; drawTools(); paint(); }, pen.tool === t[0] ? 'on' : '')));
      tools.appendChild(h('input', { type: 'color', value: pen.color, title: '색 고르기', oninput: (e) => { pen.color = e.target.value; [...sw.children].forEach(c => c.classList.remove('on')); } }));
      tools.appendChild(btn('+팔레트', () => { if (!P.palette.includes(pen.color)) { P.palette.push(pen.color); ed.touch(); drawTools(); } }, 'mini', '지금 색을 팔레트에 추가'));
      tools2.appendChild(btn('되돌리기', () => { const u = undo.pop(); if (u) { fi = Math.min(u.fi, CE.frameCount(target) - 1); CE.setFramePx(target, fi, u.px); changed(); } }, '', 'Ctrl+Z'));
      tools2.appendChild(btn('복사', () => { const r = selR || { x: 0, y: 0, w: W, h: H }; pen.clip = { w: r.w, h: r.h, px: cut(r, false) }; status('복사했습니다 (' + r.w + '×' + r.h + '). 다른 그림·장면에도 붙여넣을 수 있습니다.', 'ok'); }, '', '선택한 곳(없으면 전체)을 복사'));
      tools2.appendChild(btn('붙여넣기', () => { if (!pen.clip) return status('먼저 복사하세요', 'bad'); snap(); selR = { x: selR ? selR.x : 0, y: selR ? selR.y : 0, w: pen.clip.w, h: pen.clip.h }; stamp(selR, pen.clip.px); pen.tool = 'select'; drawTools(); changed(); }, '', '붙인 뒤 끌어서 옮길 수 있습니다'));
      tools2.appendChild(btn('선택 지우기', act(() => { if (selR) cut(selR, true); })));
      tools2.appendChild(btn('좌우 뒤집기', act(() => { const a = px(), n = []; for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) n.push(a[yy * W + (W - 1 - xx)]); CE.setFramePx(target, fi, n); })));
      tools2.appendChild(btn('모두 지우기', act(() => { CE.setFramePx(target, fi, new Array(W * H).fill(0)); })));
      tools2.appendChild(btn('PNG 불러오기', () => file.click()));
      P.palette.forEach(c => sw.appendChild(h('i', { className: c === pen.color ? 'on' : '', style: 'background:' + c, title: c, onclick: () => { pen.color = c; if (pen.tool === 'erase' || pen.tool === 'pick') pen.tool = 'pen'; drawTools(); } })));
    }
    // 장면 줄
    function drawFrames() {
      frames.textContent = '';
      if (o.frames === false) return;
      const n = CE.frameCount(target);
      for (let i = 0; i < n; i++) frames.appendChild(h('div', { className: 'frame' + (i === fi ? ' on' : ''), onclick: () => { fi = i; selR = null; paint(); drawFrames(); if (o.onFrame) o.onFrame(fi); } }, thumb(target, 40, i), h('div', null, String(i + 1))));
      const go = (i) => { fi = i; CE.invalidateSprite(target); selR = null; paint(); drawFrames(); ed.touch(); if (o.onFrame) o.onFrame(fi); if (o.onChange) o.onChange(fi); };
      frames.appendChild(btn('+ 빈 장면', () => { (target.frames = target.frames || []).push(new Array(W * H).fill(0)); go(CE.frameCount(target) - 1); }, 'mini'));
      frames.appendChild(btn('+ 이 장면 복제', () => { (target.frames = target.frames || []).push(px().slice()); go(CE.frameCount(target) - 1); }, 'mini'));
      if (n > 1) frames.appendChild(btn('장면 삭제', () => { if (fi === 0) target.px = target.frames.shift(); else target.frames.splice(fi - 1, 1); if (!target.frames.length) delete target.frames; undo.length = 0; go(Math.max(0, fi - 1)); }, 'mini bad'));
      if (n > 1) { if (!target.ms) target.ms = 160; frames.appendChild(h('span', { className: 'hint' }, ' 장면 간격(ms) ')); frames.appendChild(num(target, 'ms', { min: 30, max: 2000, step: 10 })); }
    }
    // PNG → 이 그림 크기로 줄여서 가져오기
    const file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => {
      const f = file.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(img, 0, 0, W, H);
        const d = cx.getImageData(0, 0, W, H).data, n = [];
        for (let i = 0; i < d.length; i += 4) n.push(d[i + 3] < 128 ? 0 : '#' + ((1 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).slice(1));
        snap(); CE.setFramePx(target, fi, n); changed(); URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(f); file.value = '';
    } });
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); const u = undo.pop(); if (u) { fi = Math.min(u.fi, CE.frameCount(target) - 1); CE.setFramePx(target, fi, u.px); changed(); } } };
    window.addEventListener('keydown', onKey);
    drawTools(); drawFrames(); paint();
    const el = h('div', null, tools, tools2, sw, h('div', { style: 'height:8px' }), h('div', { className: 'pxwrap' }, cv), file,
      h('div', { className: 'hint' }, '왼쪽 버튼: 그리기 · 오른쪽 버튼: 지우기 · 선택·이동: 끌어서 영역을 잡고, 그 안을 다시 끌면 옮겨집니다 · 크기 ' + W + '×' + H), frames);
    el.dispose = () => { window.removeEventListener('mouseup', up); window.removeEventListener('keydown', onKey); };
    return el;
  }
  // 그림 크기 바꾸기 (왼쪽 위 기준으로 자르거나 늘림, 모든 장면에 적용)
  function resizePx(t, w, hh) {
    const fit = (a) => { const n = new Array(w * hh).fill(0); for (let y = 0; y < Math.min(hh, t.h); y++) for (let x = 0; x < Math.min(w, t.w); x++) n[y * w + x] = a[y * t.w + x]; return n; };
    t.px = fit(t.px); if (t.frames) t.frames = t.frames.map(fit);
    t.w = w; t.h = hh; CE.invalidateSprite(t);
  }
  // 목록 한 줄
  const item = (on, onclick, ...kids) => h('div', { className: 'item' + (on ? ' on' : ''), onclick }, kids);
  // 이름 붙은 묶음 (왼쪽 목록용)
  const group = (title, count, onAdd, kids) => h('div', { className: 'group' }, h('div', { className: 'gh' }, h('b', null, title), count != null ? ' ' + count : '',
    onAdd && h('span', { style: 'margin-left:auto' }, btn('+', (e) => { e.stopPropagation(); onAdd(); }, 'mini', title + ' 추가'))), kids);

  /* ---------- 폴더 목록 (맵·대화·타일처럼 수백~수천 개를 폴더로 나눠 보는 목록) ----------
     o = { key(열림 상태·검색어를 기억할 이름), items, folderOf(it) → 'a/b', setFolder(it, f), isOn(it), onPick(it), row(it) → [DOM·글자…],
           onAdd(folder)(없으면 + 버튼 없음), text(it)(찾기에 쓸 글, 기본 it.name), empty }
     폴더는 '/' 로 겹친다. 닫힌 폴더의 안은 그리지 않으므로 아주 많아도 느려지지 않는다. 항목을 끌어 폴더 이름 위에 놓으면 옮겨진다. */
  const fstate = {};
  let dragging = null;
  const fnorm = (f) => String(f || '').split('/').map(x => x.trim()).filter(Boolean).join('/');
  function folderList(o) {
    const st = fstate[o.key] || (fstate[o.key] = { open: {}, q: '', more: {}, extra: [] });
    const text = (it) => String(o.text ? o.text(it) : it.name || '');
    const body = h('div');
    const again = () => { ed.touch(); ed.render(); };
    const move = (it, f) => { o.setFolder(it, fnorm(f)); };
    function draw() {
      body.textContent = '';
      const q = st.q.trim().toLowerCase(), items = q ? o.items.filter(it => text(it).toLowerCase().includes(q)) : o.items;
      const root = { path: '', kids: {}, items: [], n: 0, sel: false };
      const node = (path) => { let nd = root; if (path) path.split('/').forEach((seg, i, a) => { nd = nd.kids[seg] || (nd.kids[seg] = { name: seg, path: a.slice(0, i + 1).join('/'), kids: {}, items: [], n: 0, sel: false }); }); return nd; };
      if (!q) st.extra.forEach(f => node(f));
      items.forEach(it => { node(fnorm(o.folderOf(it))).items.push(it); });
      const tally = (nd) => { nd.n = nd.items.length; nd.sel = nd.items.some(it => o.isOn && o.isOn(it)); Object.values(nd.kids).forEach(k => { tally(k); nd.n += k.n; nd.sel = nd.sel || k.sel; }); };
      tally(root);
      const few = o.items.length <= 40;
      const rows = (nd, into, depth) => {
        const lim = st.more[nd.path] || 200;
        nd.items.slice(0, lim).forEach(it => {
          const el = item(o.isOn && o.isOn(it), () => o.onPick(it), o.row(it));
          el.style.paddingLeft = (6 + depth * 12) + 'px';
          if (o.setFolder) { el.draggable = true; el.addEventListener('dragstart', (e) => { dragging = { key: o.key, it }; try { e.dataTransfer.setData('text/plain', text(it)); } catch (err) { /* 무시 */ } }); }
          into.appendChild(el);
        });
        if (nd.items.length > lim) into.appendChild(btn('… ' + (nd.items.length - lim) + '개 더 보기', () => { st.more[nd.path] = lim + 400; draw(); }, 'mini'));
      };
      const dropOn = (el, path) => {
        if (!o.setFolder) return;
        el.addEventListener('dragover', (e) => { if (dragging && dragging.key === o.key) { e.preventDefault(); el.classList.add('drop'); } });
        el.addEventListener('dragleave', () => el.classList.remove('drop'));
        el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drop'); if (!dragging || dragging.key !== o.key) return; move(dragging.it, path); dragging = null; st.open[path] = true; again(); });
      };
      const walk = (nd, into, depth) => {
        Object.keys(nd.kids).sort((a, b) => a.localeCompare(b, 'ko', { numeric: true })).forEach(k => {
          const kid = nd.kids[k], open = q ? true : st.open[kid.path] != null ? st.open[kid.path] : (few || kid.sel);
          const head = h('div', { className: 'gh fold', style: 'padding-left:' + (2 + depth * 12) + 'px', onclick: () => { st.open[kid.path] = !open; draw(); } },
            open ? '▾ ' : '▸ ', h('b', null, '📁 ' + kid.name), h('span', { className: 'sub' }, ' ' + kid.n),
            h('span', { style: 'margin-left:auto;white-space:nowrap' },
              o.onAdd && btn('+', (e) => { e.stopPropagation(); st.open[kid.path] = true; o.onAdd(kid.path); }, 'mini', '이 폴더에 새로 만들기'),
              o.setFolder && btn('✎', async (e) => {
                e.stopPropagation();
                const to = await ask('폴더 이름 바꾸기 · 옮기기', kid.path, '"/" 로 폴더 안의 폴더를 만듭니다 (예: 1스테이지/전투방). 안에 든 것이 모두 함께 옮겨집니다.');
                if (to == null || fnorm(to) === kid.path) return;
                const np = fnorm(to);
                o.items.forEach(it => { const f = fnorm(o.folderOf(it)); if (f === kid.path || f.indexOf(kid.path + '/') === 0) move(it, np + f.slice(kid.path.length)); });
                st.extra = st.extra.map(f => f === kid.path || f.indexOf(kid.path + '/') === 0 ? fnorm(np + f.slice(kid.path.length)) : f).filter(Boolean); st.open[np] = true; again();
              }, 'mini', '폴더 이름 바꾸기 · 다른 폴더 안으로 옮기기')));
          dropOn(head, kid.path);
          into.appendChild(head);
          if (open) { walk(kid, into, depth + 1); rows(kid, into, depth + 1); }
        });
      };
      walk(root, body, 0);
      if (Object.keys(root.kids).length && o.setFolder) { const top = h('div', { className: 'gh fold sub' }, '(폴더 밖)', h('span', { className: 'sub' }, ' ' + root.items.length)); dropOn(top, ''); body.appendChild(top); }
      rows(root, body, 0);
      if (!items.length && !Object.keys(root.kids).length) body.appendChild(h('div', { className: 'hint' }, q ? '찾는 것이 없습니다.' : (o.empty || '아직 없습니다.')));
    }
    draw();
    return h('div', { className: 'folders' },
      h('div', { className: 'bar' }, h('input', { type: 'text', className: 'grow', placeholder: '찾기', value: st.q, oninput: (e) => { st.q = e.target.value; draw(); } }),
        o.setFolder && btn('+ 폴더', async () => { const f = fnorm(await ask('새 폴더 이름', '', '"/" 로 폴더 안의 폴더를 만듭니다 (예: 1스테이지/전투방). 만든 뒤 항목을 끌어다 놓거나 폴더의 + 를 누르세요.')); if (!f) return; if (!st.extra.includes(f)) st.extra.push(f); st.open[f] = true; draw(); }, 'mini')),
      body);
  }
  // 폴더 이름 입력칸 (이미 있는 폴더가 자동 완성으로 뜬다)
  function folderInput(obj, key, items, o) {
    const id = 'fd' + Math.random().toString(36).slice(2, 7);
    return [txt(obj, key, Object.assign({ ph: '(폴더 없음)  예: 1스테이지/전투방', attrs: { list: id, onchange: () => { obj[key] = fnorm(obj[key]); ed.render(); } } }, o)),
      h('datalist', { id }, [...new Set((items || []).map(x => fnorm(x.folder)).filter(Boolean))].sort().map(v => h('option', { value: v })))];
  }

  CE.ui = { h, txt, num, sel, chk, col, row, btn, pick, modal, ask, sure, menu, status, thumb, spritePick, cellGrid, pixelEditor, resizePx, item, group, folderList, folderInput, fnorm };
})();
