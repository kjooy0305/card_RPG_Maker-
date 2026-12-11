/* 배경음 시퀀서: 칸을 찍어 가락과 박자를 만든다. 레이어(피아노·드럼…)를 한 화면에 겹쳐 쌓는다 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h, A = CE.Audio;
  const CW = 20, RH = 16, DRH = 22, KEYW = 56, HEAD = 18, P_LO = 24, P_HI = 96, ROWS = P_HI - P_LO + 1; // 도1 ~ 도7
  const NAMES = ['도', '도#', '레', '레#', '미', '파', '파#', '솔', '솔#', '라', '라#', '시'];
  const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  const COLORS = ['#5aa9ff', '#ff8a5c', '#7dff8a', '#ffd75e', '#d58cff', '#4fe0d0', '#ff7aa8', '#b6c46a'];
  const MELODIC = A.INSTS.filter(i => i[0] !== 'drum');
  const instName = (k) => (A.INSTS.find(i => i[0] === k) || ['', k])[1];
  const isDrum = (l) => !!l && l.inst === 'drum';
  const keyName = (p) => NAMES[((p % 12) + 12) % 12] + (Math.floor(p / 12) - 1);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ---------- 예시 ---------- */
  const N = (arr) => arr.map(n => ({ s: n[0], p: n[1], l: n[2] || 1 }));
  const every = (from, to, gap, p, l) => { const r = []; for (let s = from; s < to; s += gap) r.push([s, p, l || 1]); return r; };
  // 한 마디 = 16칸(한 박 4칸) 기준의 기본 드럼
  const drumBar = (o) => every(o, o + 16, 8, 0).concat([[o + 10, 0]], every(o + 4, o + 16, 8, 1), every(o, o + 16, 2, 2));
  const PRESETS = [
    ['잔잔한 탐험', { bpm: 92, steps: 32, layers: [
      ['가락', 'piano', 0.9, [[0, 64, 2], [2, 67, 2], [4, 71, 4], [8, 69, 2], [10, 67, 2], [12, 64, 4], [16, 62, 2], [18, 64, 2], [20, 67, 4], [24, 64, 6]]],
      ['화음', 'pad', 0.6, [[0, 52, 16], [0, 55, 16], [0, 59, 16], [16, 48, 16], [16, 52, 16], [16, 55, 16]]],
      ['베이스', 'bass', 0.8, [[0, 40, 8], [8, 40, 8], [16, 36, 8], [24, 38, 8]]],
      ['드럼', 'drum', 0.6, [[0, 0], [16, 0]].concat(every(4, 32, 4, 2))]] }],
    ['신나는 전투', { bpm: 150, steps: 32, layers: [
      ['가락', 'square', 0.8, [[0, 69], [1, 69], [2, 72], [3, 69], [4, 76, 2], [6, 74], [7, 72], [8, 69], [9, 69], [10, 72], [11, 69], [12, 79, 2], [14, 76], [15, 74],
        [16, 65], [17, 65], [18, 69], [19, 65], [20, 72, 2], [22, 69], [23, 65], [24, 67], [25, 67], [26, 71], [27, 67], [28, 74, 2], [30, 71], [31, 67]]],
      ['베이스', 'bass', 0.9, every(0, 16, 2, 45).concat(every(16, 24, 2, 41), every(24, 32, 2, 43))],
      ['드럼', 'drum', 0.8, every(0, 32, 4, 0).concat(every(4, 32, 8, 1), every(2, 32, 4, 2), [[12, 4], [28, 4]])]] }],
    ['밝은 마을', { bpm: 112, steps: 32, layers: [
      ['가락', 'tri', 0.9, [[0, 72, 2], [2, 76, 2], [4, 79, 2], [6, 76, 2], [8, 81, 3], [11, 79], [12, 76, 4], [16, 77, 2], [18, 81, 2], [20, 84, 2], [22, 81, 2], [24, 79, 4], [28, 74, 2], [30, 76, 2]]],
      ['반주', 'piano', 0.7, [[0, 60, 4], [4, 64, 4], [8, 57, 4], [12, 60, 4], [16, 53, 4], [20, 57, 4], [24, 55, 4], [28, 59, 4]]],
      ['드럼', 'drum', 0.6, [[0, 0], [8, 0], [16, 0], [24, 0], [4, 4], [12, 4], [20, 4], [28, 4]].concat(every(2, 32, 4, 2))]] }]
  ];
  function newLayer(q, inst, name) {
    const used = q.layers.map(l => l.color);
    const color = COLORS.find(c => used.indexOf(c) < 0) || COLORS[q.layers.length % COLORS.length];
    return { id: CE.uid('ly'), name: name || instName(inst), inst, vol: 0.8, mute: false, color, notes: [] };
  }
  // 자료가 빠지거나 어긋나 있어도 편집할 수 있게 다듬는다
  function tidy(q) {
    q.steps = clamp(Math.floor(Number(q.steps)) || 32, 1, 512);
    q.spb = clamp(Math.floor(Number(q.spb)) || 4, 1, 16);
    if (!Array.isArray(q.layers)) q.layers = [];
    q.layers.forEach((l, i) => {
      if (!l.id) l.id = CE.uid('ly');
      if (!l.inst) l.inst = 'piano';
      if (l.vol == null) l.vol = 0.8;
      if (!l.color) l.color = COLORS[i % COLORS.length];
      if (!Array.isArray(l.notes)) l.notes = [];
    });
  }

  // box 안에 시퀀서를 만든다. o: { nameAttrs, onDelete, fileRow }  돌려주는 함수는 화면을 떠날 때 부른다
  CE.seqEditor = function (box, mu, P, o) {
    o = o || {};
    if (!mu.seq) mu.seq = A.seqFromTracks(mu); // 옛 방식(글자) 배경음은 처음 열 때 칸으로 바꾼다
    const q = mu.seq;
    tidy(q);
    let act = q.layers.find(l => l.id === ed.sel.seqLayer) || q.layers[0] || null;
    let alive = true, raf = 0, lastPos = -2, wasPlaying = null, drag = null, needCenter = false;
    let keepScroll = ed.sel.seqScroll && ed.sel.seqScroll.id === mu.id ? ed.sel.seqScroll : null; // 화면을 다시 그려도 보던 자리를 지킨다
    let pitchBox, drumBox, pc, dc, playBtn, rows = {};
    const root = h('div', { className: 'seq' });
    box.appendChild(root);
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const stepSec = () => 60 / Math.max(30, Number(mu.bpm) || 120) / q.spb;
    const lvol = (l) => (mu.vol == null ? 0.25 : Number(mu.vol)) * (l.vol == null ? 0.8 : Number(l.vol));
    const hear = (l, p, len) => { if (l) A.note(l.inst, p, isDrum(l) ? 0.2 : Math.min(1.2, stepSec() * (len || 1)), Math.max(0.12, lvol(l))); };
    const playing = () => A.playingId() === mu.id;
    const changed = () => { ed.touch(); draw(); };
    const noteAt = (l, s, p) => l ? l.notes.find(n => n.p === p && s >= n.s && s < n.s + (isDrum(l) ? 1 : Math.max(1, n.l || 1))) : null;

    function setActive(l, scroll) {
      act = l; ed.sel.seqLayer = l ? l.id : '';
      Object.keys(rows).forEach(id => rows[id].classList.toggle('on', !!l && id === l.id));
      if (scroll && l && !isDrum(l)) centerOn(l);
      draw();
    }
    function centerOn(l) {
      if (!pitchBox) return;
      const ps = l.notes.map(n => n.p), mid = ps.length ? (Math.min(...ps) + Math.max(...ps)) / 2 : (l.inst === 'bass' ? 43 : 65);
      pitchBox.scrollTop = Math.max(0, HEAD + (P_HI - mid) * RH - pitchBox.clientHeight / 2);
    }
    function toggle() { if (playing()) A.stopMusic(); else { A.stopMusic(); A.music(P, mu.id); } }

    /* ---------- 그리기 ---------- */
    function fit(cv, w, hh) {
      if (cv.width !== w * dpr || cv.height !== hh * dpr) { cv.width = w * dpr; cv.height = hh * dpr; cv.style.width = w + 'px'; cv.style.height = hh + 'px'; }
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, hh);
      return c;
    }
    function gridLines(c, top, bottom) {
      const bar = q.spb * 4;
      for (let s = 0; s <= q.steps; s++) {
        const x = KEYW + s * CW;
        c.fillStyle = s % bar === 0 ? '#7f88b0' : s % q.spb === 0 ? '#474d68' : '#2b2f40';
        c.fillRect(x, top, s % bar === 0 ? 2 : 1, bottom - top);
      }
    }
    function block(c, x, y, w, hh, color, on, mute) {
      c.globalAlpha = on ? 1 : mute ? 0.16 : 0.42;
      c.fillStyle = color; c.fillRect(x + 1, y + 1, w - 2, hh - 2);
      if (on) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x + 1, y + 1, w - 2, 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 1, y + hh - 3, w - 2, 2); c.fillRect(x + w - 3, y + 1, 2, hh - 2); }
      c.globalAlpha = 1;
    }
    const order = (drumKind) => q.layers.filter(l => isDrum(l) === drumKind && l !== act).concat(act && isDrum(act) === drumKind ? [act] : []);
    function headX(c, top, hh, pos) {
      if (pos < 0 || pos >= q.steps) return;
      const x = KEYW + pos * CW;
      c.fillStyle = 'rgba(255,215,94,.16)'; c.fillRect(x, top, CW, hh);
      c.fillStyle = '#ffd75e'; c.fillRect(x, top, 2, hh);
    }
    function drawPitch(pos) {
      const W = KEYW + q.steps * CW + 2, H = HEAD + ROWS * RH, c = fit(pc, W, H), sx = pitchBox.scrollLeft, sy = pitchBox.scrollTop;
      const melodicOn = !!act && !isDrum(act);
      for (let p = P_HI; p >= P_LO; p--) {
        const y = HEAD + (P_HI - p) * RH, k = p % 12;
        c.fillStyle = BLACK[k] ? '#191b25' : '#222533'; c.fillRect(KEYW, y, W - KEYW, RH);
        c.fillStyle = k === 0 ? '#565c7a' : '#2b2f40'; c.fillRect(KEYW, y + RH - 1, W - KEYW, 1);
      }
      gridLines(c, HEAD, H);
      order(false).forEach(l => l.notes.forEach(n => {
        if (n.s >= q.steps || n.p < P_LO || n.p > P_HI) return;
        block(c, KEYW + n.s * CW, HEAD + (P_HI - n.p) * RH, Math.min(Math.max(1, n.l || 1), q.steps - n.s) * CW, RH, l.color, l === act, l.mute);
      }));
      if (!melodicOn) { c.fillStyle = 'rgba(20,22,30,.28)'; c.fillRect(KEYW, HEAD, W - KEYW, H - HEAD); }
      headX(c, HEAD, H - HEAD, pos);
      // 위쪽 마디 번호 (세로로 굴려도 따라온다)
      c.fillStyle = '#232633'; c.fillRect(0, sy, W, HEAD);
      c.font = '11px sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
      const bar = q.spb * 4;
      for (let s = 0; s < q.steps; s += q.spb) {
        const x = KEYW + s * CW;
        c.fillStyle = s % bar === 0 ? '#7f88b0' : '#474d68'; c.fillRect(x, sy + (s % bar === 0 ? 0 : HEAD - 6), s % bar === 0 ? 2 : 1, s % bar === 0 ? HEAD : 6);
        if (s % bar === 0) { c.fillStyle = '#c9cee0'; c.fillText(String(s / bar + 1), x + 5, sy + HEAD / 2); }
      }
      if (pos >= 0 && pos < q.steps) { c.fillStyle = '#ffd75e'; c.fillRect(KEYW + pos * CW, sy, CW, HEAD - 12 > 0 ? 4 : 2); }
      // 왼쪽 건반 (가로로 굴려도 따라온다)
      for (let p = P_HI; p >= P_LO; p--) {
        const y = HEAD + (P_HI - p) * RH, k = p % 12;
        if (y + RH < sy + HEAD) continue;
        c.fillStyle = BLACK[k] ? '#2a2d3c' : '#d5d9e6'; c.fillRect(sx, y, KEYW - 1, RH - 1);
        c.fillStyle = BLACK[k] ? '#8e94ab' : k === 0 ? '#14161e' : '#4a5068';
        c.font = (k === 0 ? 'bold ' : '') + '11px sans-serif';
        c.fillText(BLACK[k] ? NAMES[k] : keyName(p), sx + 5, y + RH / 2);
      }
      c.fillStyle = '#232633'; c.fillRect(sx, sy, KEYW, HEAD);
      c.fillStyle = '#8e94ab'; c.font = '11px sans-serif'; c.fillText('마디', sx + 5, sy + HEAD / 2);
      c.fillStyle = '#3a3f55'; c.fillRect(sx + KEYW - 1, sy, 1, H);
    }
    function drawDrum(pos) {
      const W = KEYW + q.steps * CW + 2, H = A.DRUMS.length * DRH, c = fit(dc, W, H), sx = drumBox.scrollLeft;
      const drumOn = isDrum(act);
      for (let r = 0; r < A.DRUMS.length; r++) {
        c.fillStyle = r % 2 ? '#1c1e29' : '#222533'; c.fillRect(KEYW, r * DRH, W - KEYW, DRH);
        c.fillStyle = '#2b2f40'; c.fillRect(KEYW, (r + 1) * DRH - 1, W - KEYW, 1);
      }
      gridLines(c, 0, H);
      const ls = order(true);
      ls.forEach((l, li) => l.notes.forEach(n => {
        if (n.s >= q.steps || n.p < 0 || n.p >= A.DRUMS.length) return;
        const on = l === act, pad = on ? 2 : 4 + Math.min(2, li) ;
        block(c, KEYW + n.s * CW + pad - 1, n.p * DRH + pad - 1, CW - pad * 2 + 2, DRH - pad * 2 + 2, l.color, on, l.mute);
      }));
      if (!drumOn) { c.fillStyle = 'rgba(20,22,30,.28)'; c.fillRect(KEYW, 0, W - KEYW, H); }
      headX(c, 0, H, pos);
      c.font = '11px sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
      for (let r = 0; r < A.DRUMS.length; r++) {
        c.fillStyle = '#2c3041'; c.fillRect(sx, r * DRH, KEYW - 1, DRH - 1);
        c.fillStyle = '#dfe2ee'; c.fillText(A.DRUMS[r], sx + 5, r * DRH + DRH / 2, KEYW - 8);
      }
      c.fillStyle = '#3a3f55'; c.fillRect(sx + KEYW - 1, 0, 1, H);
    }
    function draw() { if (!pc || !alive) return; const pos = playing() ? A.songPos() : -1; drawPitch(pos); drawDrum(pos); }

    /* ---------- 찍기 · 늘이기 · 옮기기 · 지우기 ---------- */
    // 누른 곳이 지금 레이어와 다른 종류(가락↔드럼)면 그쪽 레이어로 바꾼다. 없으면 하나 만든다
    function ensureKind(drumKind, s, p) {
      if (act && isDrum(act) === drumKind) return true;
      const same = q.layers.filter(l => isDrum(l) === drumKind);
      const owner = same.find(l => noteAt(l, s, p));
      if (owner) { setActive(owner); U.status('"' + owner.name + '" 레이어를 골랐습니다', 'ok'); return false; } // 남의 블록을 눌렀으면 고르기만 한다
      if (same.length) { setActive(same[0]); return true; }
      const l = newLayer(q, drumKind ? 'drum' : 'piano'); q.layers.push(l); act = l; ed.sel.seqLayer = l.id; ed.touch(); build();
      U.status((drumKind ? '드럼' : '피아노') + ' 레이어를 새로 만들었습니다', 'ok');
      return true;
    }
    function cell(cv, e, drumKind) {
      const r = cv.getBoundingClientRect(), bx = drumKind ? drumBox : pitchBox;
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const inKeys = x - bx.scrollLeft < KEYW, inHead = !drumKind && y - bx.scrollTop < HEAD;
      const s = Math.floor((x - KEYW) / CW);
      const p = drumKind ? Math.floor(y / DRH) : P_HI - Math.floor((y - HEAD) / RH);
      return { s, p, inKeys, inHead, ok: !inKeys && !inHead && s >= 0 && s < q.steps && (drumKind ? p >= 0 && p < A.DRUMS.length : p >= P_LO && p <= P_HI) };
    }
    function down(cv, e, drumKind) {
      if (e.button > 0 && e.button !== 2) return;
      const at = cell(cv, e, drumKind);
      if (at.inKeys && !at.inHead) { // 건반·드럼 이름을 누르면 소리만 들려준다
        const l = act && isDrum(act) === drumKind ? act : q.layers.find(x => isDrum(x) === drumKind) || { inst: drumKind ? 'drum' : 'piano', vol: 0.8 };
        if (drumKind ? at.p >= 0 && at.p < A.DRUMS.length : at.p >= P_LO && at.p <= P_HI) hear(l, at.p, 2);
        return;
      }
      if (!at.ok) return;
      e.preventDefault();
      if (!ensureKind(drumKind, at.s, at.p)) return;
      if (drumKind ? cv !== dc : cv !== pc) cv = drumKind ? dc : pc; // 레이어를 새로 만들면 화면을 다시 짜므로 새 캔버스를 쓴다
      const l = act, hit = noteAt(l, at.s, at.p);
      if (e.button === 2) { if (hit) { l.notes.splice(l.notes.indexOf(hit), 1); changed(); } return; }
      if (hit) drag = { kind: 'hit', l, n: hit, ds: at.s - hit.s, moved: false, drumKind };
      else {
        const n = { s: at.s, p: at.p, l: 1 }; l.notes.push(n); hear(l, n.p, 1);
        drag = { kind: 'new', l, n, drumKind, dirty: true };
        draw();
      }
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    }
    function move(cv, e, drumKind) {
      if (!drag || drag.drumKind !== drumKind) return;
      const at = cell(cv, e, drumKind), l = drag.l, n = drag.n;
      const s = clamp(at.s, 0, q.steps - 1), p = drumKind ? clamp(at.p, 0, A.DRUMS.length - 1) : clamp(at.p, P_LO, P_HI);
      if (drag.kind === 'new') {
        if (drumKind) { // 드럼은 끌고 지나간 칸마다 찍는다
          if (!noteAt(l, s, p)) { l.notes.push({ s, p, l: 1 }); if (p !== drag.lastP) hear(l, p, 1); drag.lastP = p; draw(); }
          return;
        }
        // 가락은 오른쪽으로 끌면 길어진다 (같은 줄의 다음 블록 앞까지만)
        let max = q.steps - n.s;
        l.notes.forEach(x => { if (x !== n && x.p === n.p && x.s > n.s) max = Math.min(max, x.s - n.s); });
        const len = clamp(s - n.s + 1, 1, max);
        if (len !== n.l) { n.l = len; draw(); }
      } else {
        const ns = clamp(s - drag.ds, 0, Math.max(0, q.steps - (drumKind ? 1 : Math.max(1, n.l || 1))));
        if (ns === n.s && p === n.p) return;
        if (p !== n.p) hear(l, p, n.l);
        n.s = ns; n.p = p; drag.moved = true; draw();
      }
    }
    function up(cv, e, drumKind) {
      if (!drag || drag.drumKind !== drumKind) return;
      const d = drag; drag = null;
      try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      if (d.kind === 'hit' && !d.moved) { d.l.notes.splice(d.l.notes.indexOf(d.n), 1); } // 블록을 그냥 누르면 지운다
      changed();
    }
    function canvas(drumKind) {
      const cv = h('canvas', { className: 'seq-cv' });
      cv.addEventListener('pointerdown', (e) => down(cv, e, drumKind));
      cv.addEventListener('pointermove', (e) => move(cv, e, drumKind));
      cv.addEventListener('pointerup', (e) => up(cv, e, drumKind));
      cv.addEventListener('pointercancel', (e) => up(cv, e, drumKind));
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      return cv;
    }

    /* ---------- 레이어 목록 ---------- */
    function layerRow(l) {
      const mute = U.btn('M', () => { l.mute = !l.mute; mute.classList.toggle('on', !!l.mute); changed(); }, 'mini' + (l.mute ? ' on' : ''), '음소거: 이 레이어를 끈다');
      const solo = U.btn('S', () => { A.solo = A.solo === l.id ? '' : l.id; Object.keys(rows).forEach(id => rows[id].querySelector('.solo').classList.toggle('on', A.solo === id)); }, 'mini solo' + (A.solo === l.id ? ' on' : ''), '혼자 듣기: 이 레이어만 낸다');
      const inst = isDrum(l) ? h('span', { className: 'lbl grow' }, '드럼') : U.sel(l, 'inst', MELODIC, { after: () => hear(l, 60, 2) });
      if (!isDrum(l)) inst.className = 'grow';
      const row = h('div', { className: 'seq-layer' + (l === act ? ' on' : ''), style: 'border-left-color:' + l.color, onpointerdown: () => { if (act !== l) setActive(l, true); } },
        h('div', { className: 'seq-lr' }, h('span', { className: 'chip', style: 'background:' + l.color }), U.txt(l, 'name', { attrs: { title: '레이어 이름' } }), mute, solo),
        h('div', { className: 'seq-lr' }, inst,
          h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: l.vol, title: '이 레이어의 크기', oninput: (e) => { l.vol = Number(e.target.value); ed.touch(); } }),
          U.btn('비우기', () => { if (!l.notes.length) return; l.notes = []; changed(); }, 'mini', '이 레이어의 블록을 모두 지운다'),
          U.btn('✕', async () => {
            if (l.notes.length && !await U.sure('"' + l.name + '" 레이어를 지울까요? (블록 ' + l.notes.length + '개)')) return;
            q.layers.splice(q.layers.indexOf(l), 1); if (A.solo === l.id) A.solo = '';
            if (act === l) { act = q.layers[0] || null; ed.sel.seqLayer = act ? act.id : ''; }
            ed.touch(); build();
          }, 'mini bad', '레이어 삭제')));
      rows[l.id] = row;
      return row;
    }
    function addLayer(e) {
      U.menu(e.currentTarget || e.target, A.INSTS.map(i => [i[1], () => {
        const l = newLayer(q, i[0]); q.layers.push(l); act = l; ed.sel.seqLayer = l.id; ed.touch(); build();
        if (!isDrum(l)) centerOn(l);
        hear(l, isDrum(l) ? 0 : 60, 2);
      }]));
    }
    async function preset(def) {
      if (q.layers.some(l => l.notes.length) && !await U.sure('지금 찍어 둔 블록을 모두 지우고 예시로 바꿀까요?')) return;
      q.steps = def.steps; q.spb = 4; mu.bpm = def.bpm; q.layers = []; A.solo = '';
      def.layers.forEach(d => { const l = newLayer(q, d[1], d[0]); l.vol = d[2]; l.notes = N(d[3]); q.layers.push(l); });
      act = q.layers[0]; ed.sel.seqLayer = act.id; ed.touch(); build(true);
    }
    function addDrums() {
      const l = newLayer(q, 'drum', '기본 드럼'), k = q.spb / 4;
      for (let o = 0; o < q.steps / k; o += 16) drumBar(o).forEach(n => { const s = n[0] * k; if (s === Math.floor(s) && s < q.steps) l.notes.push({ s, p: n[1], l: 1 }); });
      q.layers.push(l); act = l; ed.sel.seqLayer = l.id; ed.touch(); build();
    }
    function denser() { // 칸을 반으로 쪼갠다: 더 빠른 음을 찍을 수 있다 (들리는 것은 그대로)
      if (q.steps * 2 > 512 || q.spb * 2 > 16) return U.status('더 촘촘하게 나눌 수 없습니다', 'bad');
      q.steps *= 2; q.spb *= 2;
      q.layers.forEach(l => l.notes.forEach(n => { n.s *= 2; if (!isDrum(l)) n.l = Math.max(1, n.l || 1) * 2; }));
      ed.touch(); build();
    }

    /* ---------- 화면 짜기 ---------- */
    function build(recenter) {
      if (recenter) keepScroll = null;
      else if (pitchBox) keepScroll = { top: pitchBox.scrollTop, left: drumBox.scrollLeft };
      root.textContent = ''; rows = {};
      const bar = q.spb * 4, bars = [1, 2, 3, 4, 6, 8, 12, 16].map(b => [b * bar, b + '마디']);
      if (!bars.some(b => b[0] === q.steps)) bars.push([q.steps, q.steps + '칸']);
      const len = h('select', { title: '곡 길이. 끝까지 가면 처음부터 되풀이합니다', onchange: (e) => { q.steps = Number(e.target.value); ed.touch(); build(); } }, bars.map(b => h('option', { value: b[0] }, b[1])));
      len.value = q.steps;
      playBtn = U.btn(playing() ? '■ 정지' : '▶ 재생', toggle, 'go');
      root.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '배경음 편집'),
        U.txt(mu, 'name', { cls: 'seq-name', attrs: Object.assign({ title: '이름' }, o.nameAttrs) }), playBtn,
        h('span', { className: 'lbl' }, '빠르기'), U.num(mu, 'bpm', { min: 30, max: 300, attrs: { title: '1분에 몇 박 (BPM)' } }),
        h('span', { className: 'lbl' }, '길이'), len,
        h('span', { className: 'lbl' }, '전체 크기'), U.num(mu, 'vol', { min: 0, max: 1, step: 0.02 }),
        U.btn('예시 넣기 ▾', (e) => U.menu(e.currentTarget || e.target, PRESETS.map(p => [p[0], () => preset(p[1])]).concat([['기본 드럼 레이어 추가', addDrums], ['칸을 2배로 촘촘하게 (지금 한 박 = ' + q.spb + '칸)', denser]]))),
        h('span', { className: 'grow' }), o.onDelete && U.btn('삭제', o.onDelete, 'bad')));
      if (mu.data) root.appendChild(h('div', { className: 'seq-warn' }, '지금은 가져온 소리 파일이 납니다. 아래에서 찍은 곡을 들으려면 "파일 빼기"를 누르세요.'));

      const list = h('div', { className: 'seq-layers scroll' }, q.layers.map(layerRow), U.btn('+ 레이어 추가', addLayer, 'pri'),
        h('div', { className: 'hint' }, '레이어를 누르면 그 레이어에 찍습니다. 다른 레이어는 흐리게 겹쳐 보입니다.'));
      pc = canvas(false); dc = canvas(true);
      pitchBox = h('div', { className: 'seq-pitch scroll', onscroll: () => draw() }, pc);
      drumBox = h('div', { className: 'seq-drum scroll', onscroll: () => { pitchBox.scrollLeft = drumBox.scrollLeft; draw(); } }, dc);
      root.appendChild(h('div', { className: 'seq-body' }, list, h('div', { className: 'seq-grid' }, pitchBox, drumBox)));
      root.appendChild(h('div', { className: 'hint' }, '칸을 누르면 블록이 찍히고, 옆으로 끌면 길어집니다. 블록을 다시 누르면 지워지고, 끌면 옮겨집니다. 위쪽은 가락(건반), 아래쪽은 드럼입니다. 재생 중에 고쳐도 바로 반영됩니다.'));
      if (o.fileRow) root.appendChild(o.fileRow);
      draw();
      needCenter = true; place();
    }
    // 굴림 자리 맞추기: 화면에 붙기 전에는 높이를 몰라서, 붙은 뒤 한 번 맞춘다
    function place() {
      if (!needCenter || !pitchBox.clientHeight) return;
      needCenter = false;
      if (keepScroll) { pitchBox.scrollTop = keepScroll.top; drumBox.scrollLeft = keepScroll.left; pitchBox.scrollLeft = keepScroll.left; }
      else { const m = (act && !isDrum(act) ? act : q.layers.find(l => !isDrum(l))); if (m) centerOn(m); else pitchBox.scrollTop = HEAD + (P_HI - 72) * RH; }
      draw();
    }
    function tick() {
      if (!alive) return;
      place();
      const on = playing(), pos = on ? A.songPos() : -1;
      if (on !== wasPlaying) { wasPlaying = on; if (playBtn) playBtn.textContent = on ? '■ 정지' : '▶ 재생'; }
      if (pos !== lastPos) {
        lastPos = pos; draw();
        if (pos >= 0 && drumBox && !drag) { // 재생 줄이 화면 밖으로 나가면 따라간다
          const x = pos * CW, view = drumBox.clientWidth - KEYW;
          if (x < drumBox.scrollLeft || x + CW > drumBox.scrollLeft + view) drumBox.scrollLeft = Math.max(0, x - CW);
        }
      }
      raf = requestAnimationFrame(tick);
    }
    build();
    raf = requestAnimationFrame(tick);
    return function destroy() { alive = false; cancelAnimationFrame(raf); A.solo = ''; if (pitchBox && !needCenter) ed.sel.seqScroll = { id: mu.id, top: pitchBox.scrollTop, left: drumBox.scrollLeft }; };
  };
})();
