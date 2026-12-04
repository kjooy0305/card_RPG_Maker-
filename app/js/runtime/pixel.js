/* 픽셀 그림(여러 장면) + 픽셀 글자 렌더러 — 엔진과 내보낸 게임이 같이 쓴다 */
(function (g) {
  'use strict';
  const CE = g.CE = g.CE || {};

  /* ---------- 스프라이트 ---------- */
  // sprite = { id, name, cat, w, h, px: ['#rrggbb' | 0, ...], frames: [px, px ...](추가 장면), ms(장면 간격) }
  const spriteCache = new WeakMap(), tintCache = new WeakMap();
  CE.frameCount = (s) => 1 + (s && s.frames ? s.frames.length : 0);
  CE.framePx = (s, i) => (i > 0 && s.frames && s.frames[i - 1]) ? s.frames[i - 1] : s.px;
  CE.setFramePx = (s, i, px) => { if (i > 0) s.frames[i - 1] = px; else s.px = px; };
  CE.animFrame = (s, now) => { const n = CE.frameCount(s); return n > 1 ? Math.floor((now || 0) / (s.ms || 160)) % n : 0; };
  CE.invalidateSprite = CE.invalidateGlyph = (s) => { if (s) { spriteCache.delete(s); tintCache.delete(s); } };
  function paint(s, px, color) {
    const c = document.createElement('canvas');
    c.width = s.w; c.height = s.h;
    const x = c.getContext('2d');
    for (let i = 0; i < px.length; i++) {
      if (!px[i]) continue;
      x.fillStyle = color || px[i];
      x.fillRect(i % s.w, (i / s.w) | 0, 1, 1);
    }
    return c;
  }
  CE.spriteCanvas = function (s, f) {
    if (!s) return null;
    f = f || 0;
    let m = spriteCache.get(s);
    if (!m) { m = {}; spriteCache.set(s, m); }
    return m[f] || (m[f] = paint(s, CE.framePx(s, f)));
  };
  CE.drawSprite = function (ctx, s, x, y, scale, flip, f) {
    const c = CE.spriteCanvas(s, f);
    if (!c) return;
    scale = scale || 1;
    if (flip) {
      ctx.save(); ctx.translate(Math.round(x) + s.w * scale, Math.round(y)); ctx.scale(-1, 1);
      ctx.drawImage(c, 0, 0, s.w * scale, s.h * scale); ctx.restore();
    } else ctx.drawImage(c, Math.round(x), Math.round(y), s.w * scale, s.h * scale);
  };
  // 한 가지 색으로 물들인 스프라이트 (글자색을 따라가는 픽셀 글자용)
  CE.tintedCanvas = function (s, color) {
    let m = tintCache.get(s);
    if (!m) { m = {}; tintCache.set(s, m); }
    return m[color] || (m[color] = paint(s, s.px, color));
  };

  /* ---------- 글자 ---------- */
  // 직접 그린 픽셀 글자(glyph)가 있으면 그것을, 없으면 글꼴(기본: 픽셀 한글 글꼴)을 또렷하게 찍는다.
  const BASE = '"Gulim","굴림","Dotum","Malgun Gothic","NanumSquare","Noto Sans KR",sans-serif';
  let FONT = BASE, SIZE = 12, charCache = {};
  function sysChar(ch, color, bold) {
    const key = ch + '|' + color + (bold ? 'b' : '');
    if (charCache[key]) return charCache[key];
    const c = document.createElement('canvas');
    const x = c.getContext('2d', { willReadFrequently: true });
    const font = (bold ? 'bold ' : '') + SIZE + 'px ' + FONT;
    x.font = font;
    const w = Math.max(1, Math.ceil(x.measureText(ch).width));
    c.width = w; c.height = SIZE + 4;
    x.font = font; x.textBaseline = 'top'; x.fillStyle = color;
    x.fillText(ch, 0, 1);
    if (ch.trim()) {
      const d = x.getImageData(0, 0, c.width, c.height);
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 96 ? 255 : 0;
      x.putImageData(d, 0, 0);
    }
    charCache[key] = c;
    return c;
  }

  const Text = CE.Text = { SIZE, glyphs: {}, fontKey: '', onFont: null };
  Text.setGlyphs = function (list) {
    Text.glyphs = {};
    (list || []).forEach(gl => { if (gl.key) Text.glyphs[gl.key] = gl; });
  };
  // f = { name, size, data(base64 글꼴 파일) }. 글꼴은 조금 뒤에 준비되며, 준비되면 글자를 다시 찍는다.
  Text.setFont = function (f) {
    f = (f && f.data) ? f : CE.DEFAULT_FONT;
    const key = f ? f.name + '/' + (f.size || 12) + '/' + f.data.length : '';
    if (key === Text.fontKey) return;
    Text.fontKey = key;
    const apply = (family, size) => { FONT = family; SIZE = Text.SIZE = size; charCache = {}; if (Text.onFont) Text.onFont(); };
    if (!f || typeof FontFace === 'undefined') return apply(BASE, 12);
    const fam = 'ce_' + f.name.replace(/[^A-Za-z0-9]/g, '') + '_' + f.data.length;
    try {
      const face = new FontFace(fam, 'url(data:application/octet-stream;base64,' + f.data + ')');
      face.load().then(() => { document.fonts.add(face); if (Text.fontKey === key) apply('"' + fam + '",' + BASE, Math.max(8, Math.min(20, Number(f.size) || 12))); })
        .catch(() => { if (Text.fontKey === key) apply(BASE, 12); });
    } catch (e) { apply(BASE, 12); }
  };
  Text.useProject = function (P) { Text.setGlyphs(P.glyphs); Text.setFont(P.font); Text.setTable(P.i18n); };

  /* ---------- 번역 ---------- */
  // i18n = { base: '한국어', langs: [{id:'en', name:'English'}], table: { '원문': { en: '...' } } }
  // 글자를 찍기 직전에 바꾼다. 문장이 통째로 표에 있으면 그것을, 아니면 표에 있는 낱말·구절을 찾아 바꾼다.
  let i18n = null, keys = [], trCache = {};
  Text.lang = '';
  Text.setTable = function (t) {
    i18n = t && t.table ? t : null; trCache = {};
    if (i18n && Text.lang && !(i18n.langs || []).some(l => l.id === Text.lang)) Text.lang = '';
    keys = i18n ? Object.keys(i18n.table).filter(k => k.length >= 2).sort((a, b) => b.length - a.length) : [];
  };
  Text.setLang = function (id) { Text.lang = id || ''; trCache = {}; };
  Text.langs = () => (i18n && (i18n.langs || []).length ? [{ id: '', name: i18n.base || '한국어' }].concat(i18n.langs) : []);
  Text.tr = function (s) {
    if (!Text.lang || !i18n || !s) return s;
    const hit = trCache[s];
    if (hit !== undefined) return hit;
    const L = Text.lang, row = i18n.table[s];
    let out = s;
    if (row && row[L]) out = row[L];
    else if (/[^\x00-\x7f]/.test(s)) for (const k of keys) { if (out.indexOf(k) >= 0) { const v = i18n.table[k][L]; if (v) out = out.split(k).join(v); } }
    return (trCache[s] = out);
  };

  // 문자열(또는 [{t,color,bold}] 조각 배열)을 배치 가능한 낱개로 쪼갠다
  function itemize(src, color) {
    const segs = typeof src === 'string' ? [{ t: src }] : src;
    const items = [];
    for (const seg of segs) {
      const col = seg.color || color, s = Text.tr(String(seg.t == null ? '' : seg.t));
      let i = 0;
      while (i < s.length) {
        if (s[i] === ':') { // :이름: 형태의 그림 글자
          const j = s.indexOf(':', i + 1);
          if (j > i + 1 && j - i <= 24) {
            const gl = Text.glyphs[s.slice(i, j + 1)];
            if (gl) { items.push({ gl, color: col, w: gl.w + 1, h: gl.h }); i = j + 1; continue; }
          }
        }
        const cp = String.fromCodePoint(s.codePointAt(i));
        i += cp.length;
        if (cp === '\n') { items.push({ nl: true, w: 0, h: 0 }); continue; }
        const gl = Text.glyphs[cp];
        if (gl) items.push({ gl, color: col, w: gl.w + 1, h: gl.h });
        else {
          const c = sysChar(cp, col, seg.bold);
          items.push({ c, w: c.width, h: SIZE, sp: cp === ' ', an: /[0-9A-Za-z+\-%.]/.test(cp) });
        }
      }
    }
    return items;
  }
  function layout(src, o) {
    const items = itemize(src, o.color || '#ffffff');
    const maxW = o.maxW || Infinity, lines = [];
    let cur = { items: [], w: 0, h: SIZE };
    const push = () => { lines.push(cur); cur = { items: [], w: 0, h: SIZE }; };
    for (const it of items) {
      if (it.nl) { push(); continue; }
      if (cur.w + it.w > maxW && cur.items.length) {
        // 숫자·영문 낱말은 줄 끝에서 쪼개지지 않게 통째로 다음 줄로 넘긴다
        let carry = [];
        if (it.an) { let k = cur.items.length; while (k > 0 && cur.items[k - 1].an && cur.items.length - k < 8) k--; if (k > 0 && k < cur.items.length) carry = cur.items.splice(k); }
        carry.forEach(c => { cur.w -= c.w; });
        push(); if (it.sp) continue;
        carry.forEach(c => { cur.items.push(c); cur.w += c.w; });
      }
      cur.items.push(it); cur.w += it.w; if (it.h > cur.h) cur.h = it.h;
    }
    push();
    let W = 0, H = 0;
    for (const l of lines) { W = Math.max(W, l.w); H += l.h + (o.gap == null ? 3 : o.gap); }
    return { lines, w: W, h: H };
  }
  Text.measure = (src, o) => { const L = layout(src, o || {}); return { w: L.w, h: L.h, lines: L.lines.length }; };
  // o: { color, maxW, align:'left'|'center'|'right', gap, maxLines }
  Text.draw = function (ctx, src, x, y, o) {
    o = o || {};
    const L = layout(src, o), gap = o.gap == null ? 3 : o.gap;
    let cy = y, n = 0;
    for (const l of L.lines) {
      if (o.maxLines && ++n > o.maxLines) break;
      let cx = x;
      if (o.align === 'center') cx = x - (l.w >> 1);
      else if (o.align === 'right') cx = x - l.w;
      for (const it of l.items) {
        const top = cy + (l.h - it.h);
        if (it.gl) ctx.drawImage(it.gl.tint ? CE.tintedCanvas(it.gl, it.color) : CE.spriteCanvas(it.gl), cx | 0, top | 0);
        else ctx.drawImage(it.c, cx | 0, (top - 1) | 0);
        cx += it.w;
      }
      cy += l.h + gap;
    }
    return L.h;
  };

  /* ---------- 자잘한 도구 ---------- */
  CE.shade = function (hex, f) { // f<1 어둡게, f>1 밝게
    const n = parseInt(String(hex).slice(1), 16);
    const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    const r = ch(n >> 16), gr = ch((n >> 8) & 255), b = ch(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1);
  };
  CE.byId = (list, id) => (list || []).find(o => o.id === id) || null;
  CE.uid = (p) => (p || 'id') + '_' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
})(typeof window !== 'undefined' ? window : globalThis);
