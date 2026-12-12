/* 픽셀 그림(여러 장면) + 글자(일반 글꼴) — 엔진과 내보낸 게임이 같이 쓴다 */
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
  // 일반 글꼴(시스템 고딕, 또는 가져온 글꼴)로 캔버스에 바로 쓴다. 게임 화면은 내부 해상도가 높아(ctx 배율) 작은 글자도 또렷하다.
  // 예전의 "글꼴을 픽셀로 찍어 내는" 방식은 글자가 많아지면 깨져서 없앴다. 그림으로 찍는 것은 두 가지뿐이다:
  //   · 글자 탭에서 직접 고쳐 그린 글자(glyph, 글자 하나)   · 문장 안의 그림 아이콘 :이름: (픽셀아트의 그림 이름)
  const BASE = '"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","NanumSquare","NanumGothic","Dotum",sans-serif';
  let FONT = BASE, SIZE = 12, wCache = {}, layCache = new Map(), mctx = null;
  const fontOf = (size, bold) => (bold ? '600 ' : '') + size + 'px ' + FONT;
  function charW(ch, bold) { // 기본 크기(SIZE)에서의 글자 폭
    const k = (bold ? 'b' : 'n') + ch;
    let w = wCache[k];
    if (w === undefined) {
      if (!mctx) mctx = document.createElement('canvas').getContext('2d');
      mctx.font = fontOf(SIZE, bold); w = wCache[k] = mctx.measureText(ch).width;
    }
    return w;
  }
  const flush = () => { wCache = {}; layCache.clear(); };

  // bold: 강조 글자를 굵게 쓸지 (설정 textBold. 기본은 굵지 않게)
  const Text = CE.Text = { SIZE, glyphs: {}, icons: {}, fontKey: '', onFont: null, bold: false };
  Text.fontCss = (size, bold) => fontOf(size || SIZE, bold);
  // list = 고쳐 그린 글자들, sprites = 픽셀아트(이름으로 :이름: 아이콘이 된다. 안 주면 앞서 준 것을 그대로 쓴다)
  Text.setGlyphs = function (list, sprites) {
    Text.glyphs = {};
    (list || []).forEach(gl => { if (gl.key) Text.glyphs[gl.key] = gl; });
    if (sprites) {
      Text.icons = {};
      sprites.forEach(s => { if (s.name && s.cat !== 'icon' && !Text.icons[':' + s.name + ':']) Text.icons[':' + s.name + ':'] = s; });
      sprites.forEach(s => { if (s.name && s.cat === 'icon') Text.icons[':' + s.name + ':'] = s; }); // 아이콘 분류가 먼저
    }
    layCache.clear();
  };
  // f = { name, size, data(base64 글꼴 파일) }. 가져온 글꼴이 없으면 컴퓨터의 일반 고딕 글꼴을 쓴다.
  Text.setFont = function (f) {
    f = (f && f.data) ? f : null;
    const key = f ? f.name + '/' + (f.size || 12) + '/' + f.data.length : 'sys';
    if (key === Text.fontKey) return;
    Text.fontKey = key;
    const apply = (family, size) => { FONT = family; SIZE = Text.SIZE = size; flush(); if (Text.onFont) Text.onFont(); };
    if (!f || typeof FontFace === 'undefined') return apply(BASE, 12);
    const fam = 'ce_' + f.name.replace(/[^A-Za-z0-9]/g, '') + '_' + f.data.length;
    try {
      const face = new FontFace(fam, 'url(data:application/octet-stream;base64,' + f.data + ')');
      face.load().then(() => { document.fonts.add(face); if (Text.fontKey === key) apply('"' + fam + '",' + BASE, Math.max(8, Math.min(20, Number(f.size) || 12))); })
        .catch(() => { if (Text.fontKey === key) apply(BASE, 12); });
    } catch (e) { apply(BASE, 12); }
  };
  Text.useProject = function (P) { Text.bold = !!(P.settings && P.settings.textBold); Text.setGlyphs(P.glyphs, P.sprites || []); Text.setFont(P.font); Text.setTable(P.i18n); flush(); };
  // 글자를 n 개까지만 보여 줄 때(타자기 효과) :이름: 아이콘 한가운데서 잘리지 않게 한다
  Text.safeCut = function (s, n) {
    const re = /:[^:\s]{1,22}:/g; let m;
    while ((m = re.exec(s))) { if (!Text.icons[m[0]] && !Text.glyphs[m[0]]) { re.lastIndex = m.index + 1; continue; } if (m.index < n && n < m.index + m[0].length) return m.index; }
    return n;
  };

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

  // 문자열(또는 [{t,color,bold}] 조각 배열)을 배치 가능한 낱개로 쪼갠다. 폭은 기본 크기 기준
  function itemize(src, color) {
    const segs = typeof src === 'string' ? [{ t: src }] : src;
    const items = [];
    for (const seg of segs) {
      if (!seg) continue;
      const col = seg.color || color, bold = !!(seg.bold && Text.bold), s = Text.tr(String(seg.t == null ? '' : seg.t));
      let i = 0;
      while (i < s.length) {
        if (s[i] === ':') { // :이름: 형태의 그림 아이콘
          const j = s.indexOf(':', i + 1);
          if (j > i + 1 && j - i <= 24) {
            const key = s.slice(i, j + 1), gl = Text.icons[key] || Text.glyphs[key];
            if (gl) { const f = Math.min(1, SIZE / gl.h); items.push({ gl, color: col, w: gl.w * f + 1, h: gl.h * f }); i = j + 1; continue; }
          }
        }
        const cp = String.fromCodePoint(s.codePointAt(i));
        i += cp.length;
        if (cp === '\n') { items.push({ nl: true, w: 0, h: 0 }); continue; }
        const gl = Text.glyphs[cp];
        if (gl) items.push({ gl, color: col, w: gl.w + 1, h: gl.h, tint: gl.tint !== false });
        else items.push({ ch: cp, color: col, bold, w: charW(cp, bold), h: SIZE, sp: cp === ' ', an: /[0-9A-Za-z+\-%.]/.test(cp) });
      }
    }
    return items;
  }
  function layoutAt(items, o, k) { // k = 글자 크기 배율
    const maxW = (o.maxW || Infinity) / k, lines = [], lh = SIZE;
    let cur = { items: [], w: 0 };
    const push = () => { lines.push(cur); cur = { items: [], w: 0 }; };
    for (const it of items) {
      if (it.nl) { push(); continue; }
      if (cur.w + it.w > maxW + 0.01 && cur.items.length) {
        // 숫자·영문 낱말은 줄 끝에서 쪼개지지 않게 통째로 다음 줄로 넘긴다
        let carry = [];
        if (it.an) { let n = cur.items.length; while (n > 0 && cur.items[n - 1].an && cur.items.length - n < 8) n--; if (n > 0 && n < cur.items.length) carry = cur.items.splice(n); }
        carry.forEach(c => { cur.w -= c.w; });
        push(); if (it.sp) continue;
        carry.forEach(c => { cur.items.push(c); cur.w += c.w; });
      }
      cur.items.push(it); cur.w += it.w;
    }
    push();
    const gap = (o.gap == null ? 3 : o.gap) * k;
    let W = 0;
    for (const l of lines) W = Math.max(W, l.w);
    return { lines, w: W * k, h: lines.length * (lh * k + gap), k, lh: lh * k, gap };
  }
  // o.size = 글자 크기(px). o.fitW / o.fitH = 이 폭·높이를 넘치면 들어갈 때까지 글자를 줄인다 (o.minSize 까지, 기본 7)
  function layout(src, o) {
    const str = typeof src === 'string';
    const key = (str ? 's' + src : 'j' + JSON.stringify(src)) + '|' + (o.color || '') + '|' + (o.size || '') + '|' + (o.maxW || '') + '|' + (o.fitW || '') + '|' + (o.fitH || '') + '|' + (o.gap == null ? '' : o.gap) + '|' + (o.minSize || '') + '|' + Text.lang;
    const hit = layCache.get(key);
    if (hit) return hit;
    const items = itemize(src, o.color || '#ffffff');
    let size = o.size || SIZE, L = layoutAt(items, o, size / SIZE);
    if (o.fitW || o.fitH) {
      const min = Math.min(size, o.minSize || 7);
      while (size > min && ((o.fitW && L.w > o.fitW + 0.5) || (o.fitH && L.h - L.gap > o.fitH + 0.5))) { size = Math.max(min, size - 0.5); L = layoutAt(items, o, size / SIZE); }
    }
    L.size = size;
    if (layCache.size > 3000) layCache.clear();
    layCache.set(key, L);
    return L;
  }
  Text.measure = (src, o) => { const L = layout(src, o || {}); return { w: Math.ceil(L.w), h: Math.ceil(L.h), lines: L.lines.length, size: L.size }; };
  // o: { color, maxW, align:'left'|'center'|'right', gap, maxLines, size, fitW, fitH, minSize, shadow(그림자 색) }
  Text.draw = function (ctx, src, x, y, o) {
    o = o || {};
    const L = layout(src, o), k = L.k, keep = ctx.fillStyle;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    let cy = y, n = 0;
    for (const l of L.lines) {
      if (o.maxLines && ++n > o.maxLines) break;
      let cx = x;
      if (o.align === 'center') cx = x - l.w * k / 2;
      else if (o.align === 'right') cx = x - l.w * k;
      let run = '', rx = cx, rcol = '', rbold = false;
      const out = () => {
        if (!run) return;
        ctx.font = fontOf(L.size, rbold);
        if (o.shadow) { ctx.fillStyle = o.shadow; ctx.fillText(run, rx + 1, cy + L.lh * 0.54 + 1); }
        ctx.fillStyle = rcol; ctx.fillText(run, rx, cy + L.lh * 0.54);
        run = '';
      };
      for (const it of l.items) {
        if (it.gl) {
          out();
          const iw = (it.w - 1) * k, ih = it.h * k;
          ctx.drawImage(it.tint ? CE.tintedCanvas(it.gl, it.color) : CE.spriteCanvas(it.gl), cx, cy + (L.lh - ih) / 2, iw, ih);
        } else {
          if (run && (it.color !== rcol || it.bold !== rbold)) out();
          if (!run) { rx = cx; rcol = it.color; rbold = it.bold; }
          run += it.ch;
        }
        cx += it.w * k;
      }
      out();
      cy += L.lh + L.gap;
    }
    ctx.fillStyle = keep;
    return Math.ceil(L.h);
  };

  /* ---------- 자잘한 도구 ---------- */
  CE.shade = function (hex, f) { // f<1 어둡게, f>1 밝게
    const n = parseInt(String(hex).slice(1), 16);
    const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    const r = ch(n >> 16), gr = ch((n >> 8) & 255), b = ch(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1);
  };
  // id 로 찾기: 목록마다 "id → 자리" 색인을 만들어 두고 쓴다 (맵을 그릴 때 칸마다 불리므로 줄줄이 찾으면 타일·그림이 많을 때 느려진다).
  // 색인이 낡았으면(그 자리에 그 id 가 없으면) 한 번 다시 만들고, 그래도 없으면 예전처럼 처음부터 찾는다.
  const idIndex = new WeakMap();
  const buildIndex = (list) => { const m = new Map(); for (let i = 0; i < list.length; i++) { const o = list[i]; if (o && o.id != null && !m.has(o.id)) m.set(o.id, i); } const ix = { m, n: list.length }; idIndex.set(list, ix); return ix; };
  CE.byId = (list, id) => {
    if (!list || id == null || id === '') return null;
    if (list.length < 12) return list.find(o => o && o.id === id) || null;
    let ix = idIndex.get(list);
    if (!ix || ix.n !== list.length) ix = buildIndex(list);
    let i = ix.m.get(id), o = i === undefined ? null : list[i];
    if (o && o.id === id) return o;
    ix = buildIndex(list); i = ix.m.get(id); o = i === undefined ? null : list[i];
    return o && o.id === id ? o : null;
  };
  let uidN = Math.floor(Math.random() * 1296);
  CE.uid = (p) => (p || 'id') + '_' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6) + (uidN = (uidN + 1) % 46656).toString(36); // 끝의 일련번호: 타일셋처럼 한꺼번에 수천 개를 만들 때 id 가 겹치던 것을 막는다
})(typeof window !== 'undefined' ? window : globalThis);
