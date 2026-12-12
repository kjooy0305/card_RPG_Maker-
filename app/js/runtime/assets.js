/* 게임 런타임 — 이미지 에셋: 가져온 PNG(타일셋·캐릭터 시트·아이콘·배경)를 그대로 쓴다
   P.images = [{ id, name, folder, w, h, data(dataURL), smooth }]
   smooth: 이 그림을 늘이거나 줄일 때 부드럽게(고해상도 일러스트) 그릴지. 비우면 settings.smooth(게임 기본값, 기본은 픽셀 그대로)를 따른다.
   → 픽셀 그림과 고해상도 그림을 한 게임에 섞어 쓸 수 있다.
   시트 스프라이트 = P.sprites 의 한 항목인데 px(점 배열) 대신 이미지의 한 구역을 가리킨다:
     { id, name, cat, img(이미지 id), sx, sy, w, h, n(장면 수), cols(한 줄의 장면 수), gx, gy(장면 사이 틈), ms, unit, foot }
   타일의 rm = { img, bx, by, q, n, ms } 는 RPG Maker 식 이음 타일(가로 2칸 × 세로 3칸 묶음, q = 반 칸의 픽셀 수)이다. */
(function (g) {
  'use strict';
  const CE = g.CE;
  let recs = {};
  CE.onImages = null; // 이미지가 준비되면 불린다 (에디터가 화면을 다시 그린다)
  CE.useImages = function (P) {
    const keep = {}, def = !!(P.settings && P.settings.smooth);
    (P.images || []).forEach(im => {
      const old = recs[im.id], smooth = im.smooth == null || im.smooth === '' ? def : (im.smooth === true || im.smooth === 1 || im.smooth === '1'); // '0' = 픽셀 그대로
      if (old && old.src === im.data) { old.smooth = smooth; keep[im.id] = old; return; }
      const rec = { el: new Image(), ok: false, src: im.data, smooth };
      rec.el.onload = () => { rec.ok = true; if (CE.onImages) CE.onImages(); };
      rec.el.src = im.data;
      keep[im.id] = rec;
    });
    recs = keep;
  };
  CE.imageEl = (id) => { const r = recs[id]; return r && r.ok ? r.el : null; };
  // 부드럽게 그릴 그림인가 (s = 시트 스프라이트 또는 이미지 id)
  CE.smoothOf = (s) => { const r = s && recs[typeof s === 'string' ? s : s.img]; return !!(r && r.smooth); };
  // fn 을 부드러운 확대·축소로 그린 뒤 원래 설정(픽셀 그대로)으로 되돌린다
  CE.withSmooth = function (ctx, on, fn) {
    if (!on) return fn();
    const keep = ctx.imageSmoothingEnabled, q = ctx.imageSmoothingQuality;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    try { return fn(); } finally { ctx.imageSmoothingEnabled = keep; if (q) ctx.imageSmoothingQuality = q; }
  };
  const ds0 = CE.drawSprite;
  CE.drawSprite = function (ctx, s, x, y, scale, flip, f) { return CE.withSmooth(ctx, CE.smoothOf(s), () => ds0(ctx, s, x, y, scale, flip, f)); };

  const cache = new WeakMap(), blank = document.createElement('canvas');
  blank.width = blank.height = 1;
  const sc0 = CE.spriteCanvas, fc0 = CE.frameCount, tc0 = CE.tintedCanvas, ub0 = CE.unitBox;
  CE.frameCount = (s) => (s && s.img ? Math.max(1, s.n | 0) : fc0(s));
  CE.spriteCanvas = function (s, f) {
    if (!s || !s.img) return sc0(s, f);
    const el = CE.imageEl(s.img);
    if (!el) return blank;
    const key = [s.img, s.sx, s.sy, s.w, s.h, s.cols, s.gx, s.gy].join('|');
    let m = cache.get(s);
    if (!m || m.key !== key || m.el !== el) { m = { key, el, f: {} }; cache.set(s, m); }
    f = Math.max(0, Math.min(f | 0, CE.frameCount(s) - 1));
    if (!m.f[f]) {
      const c = document.createElement('canvas'), cols = Math.max(1, s.cols | 0 || s.n | 0 || 1);
      c.width = s.w; c.height = s.h;
      c.getContext('2d').drawImage(el, (s.sx | 0) + (f % cols) * (s.w + (s.gx | 0)), (s.sy | 0) + Math.floor(f / cols) * (s.h + (s.gy | 0)), s.w, s.h, 0, 0, s.w, s.h);
      m.f[f] = c;
    }
    return m.f[f];
  };
  CE.tintedCanvas = (s, color) => (s && s.img ? CE.spriteCanvas(s, 0) : tc0(s, color));
  // 시트 스프라이트에 적어 둔 기준 크기·발밑 여백(가져올 때 자동으로 잰 값)을 캐릭터가 따로 정하지 않았으면 쓴다
  CE.unitBox = function (P, def, sp) {
    const blankV = (v) => v == null || v === '';
    if (sp && (sp.unit || sp.foot) && (blankV(def.unit) || blankV(def.foot))) def = Object.assign({}, def, { unit: blankV(def.unit) ? sp.unit : def.unit, foot: blankV(def.foot) ? sp.foot : def.foot });
    return ub0(P, def, sp);
  };

  /* ---------- RPG Maker 식 이음 타일 ---------- */
  // 이웃 8칸에 같은 타일이 있는지: 위1 오른쪽2 아래4 왼쪽8 오른쪽위16 오른쪽아래32 왼쪽아래64 왼쪽위128 (맵 밖은 같은 것으로 친다)
  CE.rmMask = function (map, k, x, y) {
    const gr = map[k], id = gr[y * map.w + x], same = (ax, ay) => ax < 0 || ay < 0 || ax >= map.w || ay >= map.h || gr[ay * map.w + ax] === id;
    return (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0) | (same(x + 1, y - 1) ? 16 : 0) | (same(x + 1, y + 1) ? 32 : 0) | (same(x - 1, y + 1) ? 64 : 0) | (same(x - 1, y - 1) ? 128 : 0);
  };
  // 한 칸을 네 조각으로 나눠, 조각마다 옆·위아래·대각 이웃을 보고 묶음 그림의 알맞은 조각을 가져다 붙인다
  CE.drawRm = function (ctx, t, dx, dy, mask, w, h, now) {
    const r = t.rm, el = CE.imageEl(r.img);
    if (!el) return false;
    const q = r.q || 16, fr = r.n > 1 ? Math.floor((now || 0) / (r.ms || 300)) % r.n : 0, bx = (r.bx | 0) + fr * q * 4, by = r.by | 0;
    const H = [8, 2], Vt = [1, 4], D = [[128, 16], [64, 32]];
    CE.withSmooth(ctx, CE.smoothOf(r.img), () => { for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) {
      const hs = !!(mask & H[qx]), vs = !!(mask & Vt[qy]), ds = !!(mask & D[qy][qx]);
      let sx, sy;
      if (hs && vs && !ds) { sx = 2 + qx; sy = qy; }                                             // 안쪽 모서리
      else { sx = hs ? (qx ? 1 : 2) : (qx ? 3 : 0); sy = 2 + (vs ? (qy ? 1 : 2) : (qy ? 3 : 0)); } // 가운데 · 변 · 바깥 모서리
      ctx.drawImage(el, bx + sx * q, by + sy * q, q, q, dx + qx * w / 2, dy + qy * h / 2, w / 2, h / 2);
    } });
    return true;
  };

  if (CE.parts) CE.parts.push(function (X) {
    CE.useImages(X.P);
    // 맵 배경 그림(map.bgSprite): fit = cover(화면에 꽉 차게) | tile(바둑판) | map(맵 크기에 맞춰), bgScroll = 카메라를 따라 움직이는 정도(0 = 고정, 1 = 맵과 함께)
    X.drawBg = function (camX, camY, areaH) {
      const m = X.G.map, sp = m && X.sprite(m.bgSprite);
      if (!sp) return;
      CE.withSmooth(X.ctx, CE.smoothOf(sp), () => X.drawBgRaw(sp, camX, camY, areaH));
    };
    X.drawBgRaw = function (sp, camX, camY, areaH) {
      const m = X.G.map, c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now)), W = CE.VIEW.W, k = m.bgScroll == null || m.bgScroll === '' ? 0.3 : Number(m.bgScroll), ox = camX * k, oy = camY * k, ctx = X.ctx;
      if (m.bgFit === 'tile') { const z = Math.max(1, Number(m.bgZoom) || 1), w = sp.w * z, h = sp.h * z; for (let y = -((oy % h) + h) % h; y < areaH; y += h) for (let x = -((ox % w) + w) % w; x < W; x += w) ctx.drawImage(c, Math.round(x), Math.round(y), w, h); }
      else if (m.bgFit === 'map') ctx.drawImage(c, -camX, -camY, m.w * (CE.VIEW.TW || CE.VIEW.TS), m.h * (CE.VIEW.TH || CE.VIEW.TS));
      else { const z = Math.max(W / sp.w, areaH / sp.h) * (1 + 0.15 * (k > 0 ? 1 : 0)), w = sp.w * z, h = sp.h * z, mw = Math.max(1, m.w * (CE.VIEW.TW || 32) - W), mh = Math.max(1, m.h * (CE.VIEW.TH || 32) - areaH); ctx.drawImage(c, -(w - W) * Math.max(0, Math.min(1, camX / mw)), -(h - areaH) * Math.max(0, Math.min(1, camY / mh)), w, h); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
