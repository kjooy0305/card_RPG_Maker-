/* 픽셀 그림 + 픽셀 글자 렌더러 (엔진과 내보낸 게임이 같이 쓴다) */
(function (g) {
  'use strict';
  const CE = g.CE = g.CE || {};

  /* ---------- 스프라이트 ---------- */
  // sprite = { id, name, cat, w, h, px: ['#rrggbb' | 0, ...] }
  const spriteCache = new WeakMap();
  CE.invalidateSprite = (s) => { if (s) spriteCache.delete(s); };
  CE.spriteCanvas = function (s) {
    if (!s) return null;
    let c = spriteCache.get(s);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = s.w; c.height = s.h;
    const x = c.getContext('2d');
    for (let i = 0; i < s.px.length; i++) {
      const p = s.px[i];
      if (!p) continue;
      x.fillStyle = p;
      x.fillRect(i % s.w, (i / s.w) | 0, 1, 1);
    }
    spriteCache.set(s, c);
    return c;
  };
  CE.drawSprite = function (ctx, s, x, y, scale, flip) {
    const c = CE.spriteCanvas(s);
    if (!c) return;
    scale = scale || 1;
    if (flip) {
      ctx.save(); ctx.translate(x + s.w * scale, y); ctx.scale(-1, 1);
      ctx.drawImage(c, 0, 0, s.w * scale, s.h * scale); ctx.restore();
    } else ctx.drawImage(c, x | 0, y | 0, s.w * scale, s.h * scale);
  };
  // 한 가지 색으로 물들인 스프라이트 (글자색을 따라가는 픽셀 글자용)
  const tintCache = new WeakMap();
  CE.tintedCanvas = function (s, color) {
    let m = tintCache.get(s);
    if (!m) { m = {}; tintCache.set(s, m); }
    if (m[color]) return m[color];
    const c = document.createElement('canvas');
    c.width = s.w; c.height = s.h;
    const x = c.getContext('2d');
    x.fillStyle = color;
    for (let i = 0; i < s.px.length; i++) if (s.px[i]) x.fillRect(i % s.w, (i / s.w) | 0, 1, 1);
    m[color] = c;
    return c;
  };
  CE.invalidateGlyph = (s) => { if (s) { tintCache.delete(s); spriteCache.delete(s); } };

  /* ---------- 글자 ---------- */
  // 직접 그린 픽셀 글자(glyph)가 있으면 그것을, 없으면 시스템 글꼴을 픽셀처럼 또렷하게 찍는다.
  const FONT = '"Gulim","굴림","Dotum","Malgun Gothic","NanumSquare","Noto Sans KR",sans-serif';
  const SIZE = 12;          // 기본 글자 높이(px)
  const charCache = {};
  function sysChar(ch, color, bold) {
    const key = ch + '|' + color + (bold ? 'b' : '');
    if (charCache[key]) return charCache[key];
    const c = document.createElement('canvas');
    const x = c.getContext('2d', { willReadFrequently: true });
    const font = (bold ? 'bold ' : '') + SIZE + 'px ' + FONT;
    x.font = font;
    const w = Math.max(1, Math.ceil(x.measureText(ch).width));
    c.width = w; c.height = SIZE + 3;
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

  const Text = CE.Text = { SIZE, glyphs: {} };
  Text.setGlyphs = function (list) {
    Text.glyphs = {};
    (list || []).forEach(gl => { if (gl.key) Text.glyphs[gl.key] = gl; });
  };

  // 문자열(또는 [{t,color,bold}] 조각 배열)을 배치 가능한 낱개로 쪼갠다
  function itemize(src, color) {
    const segs = typeof src === 'string' ? [{ t: src }] : src;
    const items = [];
    for (const seg of segs) {
      const col = seg.color || color, s = String(seg.t == null ? '' : seg.t);
      let i = 0;
      while (i < s.length) {
        // :이름: 형태의 그림 글자
        if (s[i] === ':') {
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
          items.push({ c, w: c.width, h: SIZE, sp: cp === ' ' });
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
      if (cur.w + it.w > maxW && cur.items.length) { push(); if (it.sp) continue; }
      cur.items.push(it); cur.w += it.w; if (it.h > cur.h) cur.h = it.h;
    }
    push();
    let W = 0, H = 0;
    for (const l of lines) { W = Math.max(W, l.w); H += l.h + (o.gap == null ? 3 : o.gap); }
    return { lines, w: W, h: H };
  }
  Text.measure = (src, o) => { const L = layout(src, o || {}); return { w: L.w, h: L.h, lines: L.lines.length }; };
  // o: { color, maxW, align:'left'|'center'|'right', gap, shadow }
  Text.draw = function (ctx, src, x, y, o) {
    o = o || {};
    const L = layout(src, o), gap = o.gap == null ? 3 : o.gap;
    let cy = y;
    for (const l of L.lines) {
      let cx = x;
      if (o.align === 'center') cx = x - (l.w >> 1);
      else if (o.align === 'right') cx = x - l.w;
      for (const it of l.items) {
        const top = cy + (l.h - it.h);
        if (it.gl) {
          const img = it.gl.tint ? CE.tintedCanvas(it.gl, it.color) : CE.spriteCanvas(it.gl);
          if (o.shadow && it.gl.tint) ctx.drawImage(CE.tintedCanvas(it.gl, o.shadow), cx + 1, top + 1);
          ctx.drawImage(img, cx | 0, top | 0);
        } else {
          ctx.drawImage(it.c, cx | 0, (top - 1) | 0);
        }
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
