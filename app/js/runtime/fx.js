/* 게임 런타임 — 연출: 화면 효과(영화 띠·어둠·흑백·잡음·찢김·확대), 타격 정지와 세기 있는 흔들림, 쓰러질 때 흩어지는 조각,
   큰 글자, 맵 뜯어고치기(칸을 찢어 구멍을 내거나 다른 타일로 바꾼다), 픽셀이 아닌 "화질이 다른" 캐릭터, 이질적인 존재의 등장.
   규칙은 거의 건드리지 않는다. 다른 파일이 열어 둔 자리(X.drawWorld · X.drawStage · X.paused · X.runActs · X.bossTurn · CE.drawMap)를 감싸서 그림만 덧입힌다.

   설정 settings.fx = { hitstop(타격 정지), shake(흔들림 세기 배율, 0 = 끔), death(쓰러질 때 조각), lowHp(체력이 적을 때 붉은 맥박) }
   캐릭터 값:
     look: '' 픽셀 그대로 | 'smooth' 그림을 부드럽게 키움 | 'watcher' 눈 덩어리 | 'tall' 키 큰 것      lookScale(크기 배율) · lookColor(눈·빛 색)
     gimmick: 'rewrite' — gEvery(몇 턴마다, 기본 2) · gCount(한 번에 몇 칸, 기본 3) · gMax(구멍 최대 수, 기본 14) · gDmg(그 칸에 서 있으면 받는 피해, 기본 4) · gTile(구멍 대신 깔 타일)
   이벤트 명령: fx(화면 효과) · title(큰 글자) · tear(맵 뜯어고치기) · intrude(이질적인 존재 등장)
   코드: api.fx.set('dark', 0.8, 600) · api.fx.shake(6, 400) · api.fx.stop(80) · api.fx.title('제목', '작은 글') · api.fx.tear([[x,y]], { tile, keep }) · api.fx.mend() · api.fx.intrude({ char, x, y }) */
(function (g) {
  'use strict';
  const CE = g.CE, V = CE.VIEW, VW = V.W, VH = V.H, HS = V.HS, MU = CE.mapUtil;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => (Number(v) > 0 ? Number(v) : d);
  const hash = (a, b, c) => { let n = (Math.imul(a + 11, 374761393) + Math.imul(b + 7, 668265263) + Math.imul((c | 0) + 3, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

  CE.GIMMICKS = CE.GIMMICKS || { '': '없음' };
  CE.GIMMICKS.rewrite = '뜯어고치는 자 (맵의 칸을 찢어 구멍을 내거나 다른 타일로 바꾼다)';
  CE.LOOKS = [['', '픽셀 그림 그대로'], ['smooth', '부드럽게 (그림을 크고 매끄럽게 — 가져온 큰 그림에 알맞음)'], ['watcher', '눈 덩어리 (엔진이 매끄럽게 그림)'], ['tall', '키 큰 것 (엔진이 매끄럽게 그림)']];
  CE.FX_KINDS = [['bars', '영화 띠 (위아래 검은 띠)'], ['vig', '가장자리 어둡게'], ['dark', '어둠 (주인공 둘레만 보임)'], ['mono', '색 빼기 (흑백)'], ['grain', '필름 잡음'], ['glitch', '화면 찢김'], ['tint', '색 덧씌우기'], ['zoom', '확대'], ['shake', '흔들기 (세기 조절)'], ['stop', '순간 정지'], ['off', '화면 효과 모두 끄기']];
  CE.fxDefaults = () => ({ hitstop: true, shake: 1, death: true, lowHp: true });
  const FXC = ['fx', 'title', 'tear', 'intrude'];
  if (CE.EV_CMDS && !CE.EV_CMDS.some(c => c[0] === 'fx')) {
    CE.EV_CMDS.push(['fx', '화면 효과', '연출'], ['title', '큰 글자 띄우기', '연출'], ['tear', '맵 뜯어고치기', '연출'], ['intrude', '이질적인 존재 등장', '연출']);
    FXC.forEach(k => CE.EV_LEGACY.push(k));
    const text0 = CE.cmdText;
    CE.cmdText = function (P, c) {
      const nm = (l, id) => (CE.byId(l, id) || {}).name || '?';
      if (c.c === 'fx') { const k = (CE.FX_KINDS.find(q => q[0] === c.k) || ['', c.k || '?'])[1].replace(/ \(.*/, ''); return '화면 효과: ' + k + (c.k === 'off' ? '' : c.k === 'stop' ? ' ' + (Number(c.ms) || 80) + ' 밀리초' : ' ' + (c.n == null ? 100 : Number(c.n)) + '%' + (Number(c.ms) ? ' · ' + Number(c.ms) + ' 밀리초에 걸쳐' : '')); }
      if (c.c === 'title') return '큰 글자: ' + (c.text || '') + (c.sub ? ' — ' + c.sub : '');
      if (c.c === 'tear') return '맵 뜯어고치기: ' + (c.shape === 'rect' ? '(' + (c.x | 0) + ', ' + (c.y | 0) + ') 부터 ' + (Number(c.w) || 1) + '×' + (Number(c.h) || 1) + '칸' : (c.who === 'player' ? '주인공' : '이 이벤트') + ' 둘레 ' + (c.r == null ? 1 : Number(c.r)) + '칸') + ' → ' + (c.k === 'mend' ? '되돌리기' : c.k === 'tile' ? nm(P.tiles, c.tile) : '구멍');
      if (c.c === 'intrude') return '이질적인 존재 등장: ' + nm(P.chars, c.k) + (c.battle === false ? '' : ' → 전투');
      return text0(P, c);
    };
  }

  // 맵을 그릴 때 칸마다 끼어든다 (찢긴 칸의 구멍). 지금 그리고 있는 게임이 cur 에 들어 있을 때만.
  let cur = null;
  const drawMap0 = CE.drawMap;
  CE.drawMap = function (c, P, map, camX, camY, vw, vh, o) {
    if (cur && o && cur.fxTile) { const X = cur, t0 = o.onTile; o = Object.assign({}, o, { onTile(x, y, sx, sy, h) { X.fxTile(x, y, sx, sy); if (t0) t0(x, y, sx, sy, h); } }); }
    return drawMap0.call(this, c, P, map, camX, camY, vw, vh, o);
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse } = X, T = CE.Text, DOC = g.document;
    const quick = !!(X.opts.headless || X.opts.fast || !DOC);       // 화면 없이 도는 게임(시험·자동 전투): 그림은 건너뛰고 결과만 낸다
    const O = () => Object.assign(CE.fxDefaults(), S.fx || {});
    const store = () => (G.vars.__fx || (G.vars.__fx = {}));
    const st = { par: {}, stopT: 0, shake: null, shards: [], dust: [], title: null, holes: new Map(), orig: new Map(), tintColor: '#3a0010', darkR: 3.2 };
    const BASE = { bars: 0, vig: 0, dark: 0, mono: 0, grain: 0, glitch: 0, tint: 0, zoom: 1 };
    // 연출 그림이 잘못돼도 게임이 멈추지 않게 한다 (그리기 중의 예외는 게임을 끝내 버리므로 여기서 막고 한 번만 알린다)
    let warned = false;
    const safe = (fn) => { ctx.save(); try { fn(); } catch (e) { if (!warned) { warned = true; X.fail('연출 그리기', e); } } finally { ctx.restore(); ctx.imageSmoothingEnabled = false; } };

    /* ---------- 화면 효과 값: 정한 시간에 걸쳐 부드럽게 바뀐다 (대화 중에도 멈추지 않게 진짜 시계를 쓴다) ---------- */
    function par(k) {
      const p = st.par[k];
      if (!p) return BASE[k];
      const u = p.ms > 0 ? clamp((X.real - p.t) / p.ms, 0, 1) : 1;
      return p.from + (p.to - p.from) * u * u * (3 - 2 * u);
    }
    function setPar(k, v, ms, o) {
      if (k === 'off') { Object.keys(BASE).forEach(q => setPar(q, BASE[q], ms)); return; }
      if (!(k in BASE)) return;
      v = k === 'zoom' ? clamp(Number(v) || 1, 1, 4) : clamp(Number(v) || 0, 0, 1);
      st.par[k] = { from: par(k), to: v, t: X.real, ms: quick ? 0 : Number(ms) || 0 };
      if (o && o.color) st.tintColor = o.color;
      if (o && Number(o.r) > 0) st.darkR = Number(o.r);
      const s = store(); s.scr = s.scr || {};                        // 저장에 함께 들어가, 이어 할 때 분위기가 그대로다
      if (v === BASE[k]) delete s.scr[k]; else s.scr[k] = v;
      s.tint = st.tintColor; s.darkR = st.darkR;
    }
    function restoreScr() {
      const s = store();
      st.par = {};
      if (s.tint) st.tintColor = s.tint;
      if (s.darkR) st.darkR = s.darkR;
      Object.keys(s.scr || {}).forEach(k => { if (k in BASE) st.par[k] = { from: s.scr[k], to: s.scr[k], t: 0, ms: 0 }; });
    }

    /* ---------- 흔들림(세기·잦아듦) · 순간 정지 ---------- */
    function shake(mag, ms) {
      if (quick) return;
      mag = (Number(mag) || 4) * (O().shake == null ? 1 : Number(O().shake));
      if (!(mag > 0)) return;
      const left = st.shake ? st.shake.mag * Math.max(0, 1 - (X.real - st.shake.t) / st.shake.ms) : 0;
      if (mag >= left) st.shake = { mag, ms: Number(ms) || 260, t: X.real };
    }
    function shakeNow() {
      const s = st.shake; if (!s) return null;
      const k = 1 - (X.real - s.t) / s.ms;
      if (k <= 0) { st.shake = null; return null; }
      const a = s.mag * k * k, t = X.real / 17;
      return { x: Math.sin(t * 2.3 + s.t) * a + Math.sin(t * 5.1) * a * 0.4, y: Math.cos(t * 2.9 + s.t) * a * 0.8 };
    }
    // 순간 정지: 게임 시계가 잠깐 선다 (맞는 순간의 무게). 대화가 시간을 멈추는 것과 같은 길을 쓴다
    function stop(ms) { if (!quick) st.stopT = Math.max(st.stopT, X.real + clamp(Number(ms) || 60, 0, 600)); }
    const paused0 = X.paused;
    X.paused = () => paused0() || X.real < st.stopT;

    X.on('damage', (e) => {
      if (quick || !e.target || !(e.amount > 0)) return;
      const frac = e.amount / Math.max(1, e.target.maxHp || 1), mine = e.target === G.player;
      if (O().hitstop !== false) stop(26 + Math.min(80, frac * 200) + (mine ? 24 : 0));
      shake(1.2 + Math.min(5, frac * 9) + (mine ? 1.2 : 0), 170 + Math.min(200, frac * 400));
    });

    /* ---------- 조각: 찢긴 타일·쓰러진 캐릭터가 화면 좌표가 아닌 "맵 위의 물건"처럼 부드럽게 날아간다 ---------- */
    function tileCanvas(x, y) {
      const t = MU.tileOf(P, G.map, x, y), c = DOC.createElement('canvas');
      c.width = V.TW; c.height = V.TH;
      const g2 = c.getContext('2d'); g2.imageSmoothingEnabled = false;
      const draw = (tt) => { const sp = tt && !tt.void && CE.byId(P.sprites, tt.sprite); if (sp) { try { g2.drawImage(CE.spriteCanvas(sp, 0), 0, 0, V.TW, V.TH); } catch (e) { /* 그림이 아직 준비되지 않음 */ } } else if (tt && !tt.void) { g2.fillStyle = tt.color || '#555555'; g2.fillRect(0, 0, V.TW, V.TH); } };
      draw(t);
      MU.layersOf(G.map).forEach(l => { if (!l.over) draw(MU.layerOf(P, G.map, l.k, x, y)); });
      return c;
    }
    // img 를 가운데쯤의 한 점에서 네 조각으로 갈라 날린다. (wx, wy) = 맵 위의 왼쪽 위 좌표, w×h = 그려지는 크기
    function shatter(img, wx, wy, w, h, seed, o) {
      if (quick || !img) return;
      o = o || {};
      const cx = w * (0.32 + hash(seed, 1, 0) * 0.36), cy = h * (0.32 + hash(seed, 2, 0) * 0.36);
      const cor = [[0, 0], [w, 0], [w, h], [0, h]], mid = [[w * (0.3 + hash(seed, 3, 0) * 0.4), 0], [w, h * (0.3 + hash(seed, 4, 0) * 0.4)], [w * (0.3 + hash(seed, 5, 0) * 0.4), h], [0, h * (0.3 + hash(seed, 6, 0) * 0.4)]];
      for (let i = 0; i < 4; i++) {
        const poly = [mid[(i + 3) % 4], cor[i], mid[i], [cx, cy]];
        const px = poly.reduce((s, p) => s + p[0], 0) / 4, py = poly.reduce((s, p) => s + p[1], 0) / 4;
        const ang = Math.atan2(py - cy, px - cx) + (hash(seed, i, 7) - 0.5) * 0.9, sp = (0.05 + hash(seed, i, 8) * 0.09) * (o.power || 1);
        st.shards.push({ img, poly, w, h, x: wx + px, y: wy + py, px, py, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.1 * (o.power || 1), r: 0, vr: (hash(seed, i, 9) - 0.5) * 0.012, t: X.now + (o.delay || 0), life: 620 + hash(seed, i, 10) * 420 });
      }
    }
    function drawShards(camX, camY) {
      if (!st.shards.length) return;
      st.shards = st.shards.filter(s => X.now - s.t < s.life);
      for (const s of st.shards) {
        const t = X.now - s.t; if (t < 0) continue;
        const k = t / s.life, x = s.x + s.vx * t - camX, y = s.y + s.vy * t + 0.00042 * t * t - camY, lift = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 9, sc = 1 + lift / 26;
        const path = () => { ctx.beginPath(); s.poly.forEach((p, i) => (i ? ctx.lineTo(p[0] - s.px, p[1] - s.py) : ctx.moveTo(p[0] - s.px, p[1] - s.py))); ctx.closePath(); };
        const al = k > 0.7 ? (1 - k) / 0.3 : 1;
        ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y + lift * 0.9 + 3); ctx.rotate(s.r + s.vr * t); path(); ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.fill(); ctx.restore(); // 바닥에 지는 그림자
        ctx.save(); ctx.globalAlpha = al;
        ctx.translate(x, y - lift); ctx.rotate(s.r + s.vr * t); ctx.scale(sc, sc); path(); ctx.clip();
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(s.img, -s.px, -s.py, s.w, s.h);
        ctx.strokeStyle = 'rgba(244,238,222,.7)'; ctx.lineWidth = 1.4; path(); ctx.stroke();       // 찢긴 종이의 흰 단면
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = false;
    }
    function puff(wx, wy, n, color, power) {
      if (quick) return;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (0.02 + Math.random() * 0.08) * (power || 1); st.dust.push({ x: wx, y: wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.04, s: 1.5 + Math.random() * 3.5, color, t: X.now, life: 380 + Math.random() * 380, round: true }); }
    }
    function drawDust(camX, camY) {
      if (!st.dust.length) return;
      st.dust = st.dust.filter(d => X.now - d.t < d.life);
      for (const d of st.dust) {
        const t = X.now - d.t, k = t / d.life, x = d.x + d.vx * t - camX, y = d.y + d.vy * t + (d.round ? 0 : 0.0005 * t * t) - camY;
        ctx.globalAlpha = 1 - k * k; ctx.fillStyle = d.color;
        if (d.round) { ctx.beginPath(); ctx.arc(x, y, d.s * (1 + k), 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(Math.round(x), Math.round(y), d.s, d.s);
      }
      ctx.globalAlpha = 1;
    }
    // 쓰러진 캐릭터: 픽셀 그림은 픽셀 알갱이로 부서지고, 화질이 다른 것은 검은 연기로 흩어진다
    X.on('unitDied', (e) => {
      const u = e.unit;
      if (quick || !u || !G.map || O().death === false || !X.inMap(u.x, u.y)) return;
      const wx = u.x * V.TW, wy = u.y * V.TH - MU.cellH(G.map, u.x, u.y) * HS;
      if (lookOf(u)) { puff(wx + V.TW / 2, wy + V.TH / 2 - 10, 26, 'rgba(12,8,16,.8)', 1.6); shake(5, 420); stop(120); return; }
      const sp = X.sprite(u.def.sprite);
      if (!sp) return;
      try {
        const cv = CE.spriteCanvas(sp, 0), b = CE.unitBox(P, u.def, sp), n = Math.max(1, Math.ceil(Math.max(cv.width, cv.height) / 12));
        const data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, per = (b.sc || V.ZOOM) * (sp.w || cv.width) / cv.width; // 그림의 한 점이 화면에서 차지하는 크기
        const src = e.source && e.source.x != null ? Math.sign(u.x - e.source.x) : 0;
        for (let y = 0; y < cv.height; y += n) for (let x = 0; x < cv.width; x += n) {
          const i = (y * cv.width + x) * 4; if (data[i + 3] < 128) continue;
          st.dust.push({ x: wx + b.dx + x * per, y: wy + b.dy + y * per, vx: (Math.random() - 0.5) * 0.12 + src * 0.07, vy: -0.05 - Math.random() * 0.14, s: per * n, color: 'rgb(' + data[i] + ',' + data[i + 1] + ',' + data[i + 2] + ')', t: X.now + Math.random() * 60, life: 360 + Math.random() * 320 });
        }
      } catch (err) { /* 그림을 읽을 수 없는 경우(다른 곳에서 가져온 그림)에는 그냥 사라진다 */ }
      if (e.source === G.player) stop(70);
    });

    /* ---------- 맵 뜯어고치기 ---------- */
    const idx = (x, y) => y * G.map.w + x;
    function remember(i) {
      if (st.orig.has(i)) return;
      const map = G.map, o = { cell: map.cells[i], pass: (map.pass && map.pass[i]) | 0, lay: {} };
      MU.layersOf(map).forEach(l => { if (map[l.k]) o.lay[l.k] = map[l.k][i] || ''; });
      st.orig.set(i, o);
    }
    function applyHole(i, by) {
      const map = G.map;
      remember(i);
      map.cells[i] = '';
      MU.layersOf(map).forEach(l => { if (map[l.k]) map[l.k][i] = ''; });
      if (!map.pass) map.pass = [];
      map.pass[i] = (((map.pass[i] | 0) & ~32) | 16);               // 구멍은 지나갈 수 없다
      st.holes.set(i, { t: X.now, by: by || null, seed: i });
    }
    function applyTile(i, tileId) {
      const map = G.map;
      remember(i);
      if (st.holes.has(i)) { st.holes.delete(i); map.pass[i] = st.orig.get(i).pass; }
      map.cells[i] = tileId;
    }
    function tearOne(x, y, o) {
      const map = G.map, i = idx(x, y), tile = o.tile && CE.byId(P.tiles, o.tile) ? o.tile : '';
      if (!tile && st.holes.has(i)) return false;
      if (tile && map.cells[i] === tile) return false;
      if (!quick && !st.holes.has(i)) shatter(tileCanvas(x, y), x * V.TW, y * V.TH - MU.cellH(map, x, y) * HS, V.TW, V.TH, i * 31 + (X.now | 0), { power: o.power });
      if (tile) applyTile(i, tile); else applyHole(i, o.by);
      if (o.keep) { const s = store(); s.map = s.map || {}; (s.map[map.id] = s.map[map.id] || {})[i] = tile || '#'; }
      return true;
    }
    // 칸들을 차례로 찢는다. o = { tile(구멍 대신 깔 타일), keep(맵을 나갔다 와도·저장해도 남는다), gap(칸 사이 간격 밀리초), by(누가 찢었나), force(누가 서 있어도) }
    async function tear(cells, o) {
      o = o || {};
      if (!G.map) return 0;
      const tile = o.tile && CE.byId(P.tiles, o.tile);
      const list = (cells || []).filter(c => X.inMap(c[0], c[1]) && (tile || o.force || !X.unitAt(c[0], c[1])));
      let n = 0;
      for (const c of list) {
        if (!tearOne(c[0], c[1], o)) continue;
        n++;
        if (n % 2 === 1) X.sfx('trap');
        shake(2.2, 160);
        if (!quick && o.gap !== 0) await X.wait(o.gap || 55);
      }
      if (n && (G.scene === 'field' || G.scene === 'battle') && X.reveal) X.reveal();
      return n;
    }
    // 찢긴 칸을 되돌린다. cells 를 주지 않으면 이 맵의 모든 칸, by 를 주면 그 캐릭터가 찢은 칸만
    function mend(cells, by) {
      if (!G.map) return 0;
      const map = G.map, s = store(), kept = (s.map && s.map[map.id]) || {};
      const want = cells ? cells.filter(c => X.inMap(c[0], c[1])).map(c => idx(c[0], c[1])) : [...st.orig.keys()];
      let n = 0;
      for (const i of want) {
        const o = st.orig.get(i); if (!o) continue;
        if (by && !(st.holes.get(i) && st.holes.get(i).by === by)) continue;
        map.cells[i] = o.cell; map.pass[i] = o.pass;
        Object.keys(o.lay).forEach(k => { if (map[k]) map[k][i] = o.lay[k]; });
        st.holes.delete(i); st.orig.delete(i); delete kept[i]; n++;
        puff((i % map.w + 0.5) * V.TW, (Math.floor(i / map.w) + 0.5) * V.TH - MU.cellH(map, i % map.w, Math.floor(i / map.w)) * HS, 7, 'rgba(244,238,222,.75)', 0.7);
      }
      return n;
    }
    X.on('mapEnter', () => { // 새 맵: 날아다니던 것은 지우고, "남는다"로 찢어 둔 칸을 다시 입힌다
      st.holes.clear(); st.orig.clear(); st.shards = []; st.dust = [];
      const kept = (store().map || {})[G.map.id];
      if (kept) Object.keys(kept).forEach(k => { const i = Number(k); if (!(i >= 0 && i < G.map.w * G.map.h)) return; if (kept[k] === '#') applyHole(i, null); else if (CE.byId(P.tiles, kept[k])) applyTile(i, kept[k]); });
      st.holes.forEach(hh => { hh.t = -9999; });
    });
    X.on('gameStart', () => { st.par = {}; st.title = null; st.shake = null; st.stopT = 0; });
    X.on('gameLoad', restoreScr);
    X.on('battleStart', () => { if (par('zoom') !== 1) setPar('zoom', 1, 200); }); // 확대한 채로는 칸을 누를 수 없으므로 전투에서는 푼다
    X.on('battleEnd', () => { const mine = [...st.holes.entries()].filter(h => h[1].by).map(h => [h[0] % G.map.w, Math.floor(h[0] / G.map.w)]); if (mine.length) mend(mine); });

    // 구멍 한 칸: 가장자리가 들쭉날쭉 찢긴 종이처럼 보이고, 안쪽은 픽셀이 아닌 매끄러운 어둠이다. 이웃한 구멍끼리는 이어진다.
    X.fxTile = function (x, y, sx, sy) {
      const hh = st.holes.get(idx(x, y)); if (!hh) return;
      safe(() => holeDraw(hh, x, y, sx, sy));
    };
    function holeDraw(hh, x, y, sx, sy) {
      const TW = V.TW, TH = V.TH, w = G.map.w, k = clamp((X.now - hh.t) / 240, 0, 1);
      const open = (dx, dy) => X.inMap(x + dx, y + dy) && st.holes.has((y + dy) * w + x + dx);
      const o = [open(0, -1), open(1, 0), open(0, 1), open(-1, 0)], inl = 2.6, e = 0.6;
      const L = sx + (o[3] ? -e : inl), R = sx + TW + (o[1] ? e : -inl), Tp = sy + (o[0] ? -e : inl), Bt = sy + TH + (o[2] ? e : -inl);
      const side = (n, ax, ay, bx, by, nx, ny) => { // 한 변의 점들: 이웃이 구멍이면 곧게, 아니면 안쪽으로 들쭉날쭉
        const pts = [];
        if (!o[n]) for (let i = 1; i <= 5; i++) { const t = i / 6, j = hash(hh.seed, n, i) * 4.2 * (i % 2 ? 1 : 0.35); pts.push([ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j]); }
        pts.push([bx, by]);
        return pts;
      };
      const S4 = [side(0, L, Tp, R, Tp, 0, 1), side(1, R, Tp, R, Bt, -1, 0), side(2, R, Bt, L, Bt, 0, -1), side(3, L, Bt, L, Tp, 1, 0)];
      ctx.save();
      ctx.globalAlpha = k;
      ctx.beginPath(); ctx.moveTo(L, Tp); S4.forEach(s => s.forEach(p => ctx.lineTo(p[0], p[1]))); ctx.closePath();
      ctx.fillStyle = '#040206'; ctx.fill();
      ctx.save(); ctx.clip();
      const cx = sx + TW / 2, cy = sy + TH / 2, pulse = 0.5 + 0.5 * Math.sin(X.now / 900 + hh.seed);
      const gr = ctx.createRadialGradient(cx, cy + TH * 0.2, 1, cx, cy, TW * 0.85);
      gr.addColorStop(0, 'rgba(90,10,26,' + (0.16 + pulse * 0.16) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(sx - 1, sy - 1, TW + 2, TH + 2);
      if (hash(hh.seed, 5, 5) < 0.3) { // 가끔 구멍 속에서 눈이 뜬다
        const cyc = ((X.now / 1000 + hash(hh.seed, 6, 6) * 9) % 9), opn = clamp(Math.min(cyc - 5.5, 8.6 - cyc) * 3, 0, 1);
        if (opn > 0) { const p = G.player, a = Math.atan2(p.y - y, p.x - x), d = (p.x === x && p.y === y) ? 0 : 1.6; eye(cx, cy, TW * 0.26, TW * 0.15 * opn, a, d, '#c8322e'); }
      }
      ctx.restore();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      S4.forEach((s, n) => { // 찢긴 단면: 닫힌 변에만 흰 테와 그 안쪽 그늘
        if (o[n]) return;
        const a = n === 0 ? [L, Tp] : n === 1 ? [R, Tp] : n === 2 ? [R, Bt] : [L, Bt];
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); s.forEach(p => ctx.lineTo(p[0], p[1]));
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = 'rgba(244,238,222,.9)'; ctx.lineWidth = 1.1; ctx.stroke();
      });
      ctx.restore();
    }

    /* ---------- 화질이 다른 캐릭터 ---------- */
    const lookOf = (u) => (u.look != null ? u.look : (u.def && u.def.look) || '');
    function eye(cx, cy, rx, ry, ang, off, color) {
      if (ry < 0.4) { ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy); ctx.stroke(); return; }
      ctx.save();
      ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.quadraticCurveTo(cx, cy - ry * 2, cx + rx, cy); ctx.quadraticCurveTo(cx, cy + ry * 2, cx - rx, cy); ctx.closePath();
      const wg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rx);
      wg.addColorStop(0, '#fbf7ee'); wg.addColorStop(0.75, '#d9cfc0'); wg.addColorStop(1, '#6d5f58');
      ctx.fillStyle = wg; ctx.fill(); ctx.clip();
      const ix = cx + Math.cos(ang) * off * rx * 0.3, iy = cy + Math.sin(ang) * off * ry * 0.35, ir = Math.min(rx * 0.52, ry * 1.25 + rx * 0.12);
      const ig = ctx.createRadialGradient(ix, iy, ir * 0.15, ix, iy, ir);
      ig.addColorStop(0, '#120406'); ig.addColorStop(0.42, '#120406'); ig.addColorStop(0.5, color); ig.addColorStop(1, CE.shade(color, 0.45));
      ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(ix - ir * 0.3, iy - ir * 0.35, ir * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(8,4,10,.9)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.quadraticCurveTo(cx, cy - ry * 2, cx + rx, cy); ctx.quadraticCurveTo(cx, cy + ry * 2, cx - rx, cy); ctx.stroke();
    }
    function softShadow(w) {
      const gr = ctx.createRadialGradient(0, 0, 1, 0, 0, w);
      gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.scale(1, 0.3); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, w, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    function limb(x0, y0, x1, y1, bend, w0, w1, color) { // 굵기가 가늘어지는 휜 팔
      const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2, N = 10;
      ctx.strokeStyle = color; ctx.lineCap = 'round';
      let px = x0, py = y0;
      for (let i = 1; i <= N; i++) {
        const t = i / N, u = 1 - t, x = u * u * x0 + 2 * u * t * mx + t * t * x1, y = u * u * y0 + 2 * u * t * my + t * t * y1;
        ctx.lineWidth = w0 + (w1 - w0) * t; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); px = x; py = y;
      }
    }
    // 원점 = 발밑 가운데. 주인공을 바라보는 각도 ang
    function drawWatcher(u, sc, ang, col) {
      const t = X.now / 1000, R = V.TW * 0.78 * sc, by = -R * 1.25 + Math.sin(t * 1.3 + u.uid) * 2.2;
      softShadow(R * 1.25);
      for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45, fx = Math.sin(a) * R * 1.05, w = Math.sin(t * 1.7 + i * 1.9) * 3; limb(Math.sin(a) * R * 0.5, by + R * 0.5, fx + w * 0.4, -1, w + Math.sin(a) * 6, 3.6 * sc, 0.8, '#0a070d'); }
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = R * (1 + 0.07 * Math.sin(a * 3 + t * 1.1) + 0.05 * Math.sin(a * 5 - t * 1.7)), x = Math.cos(a) * r, y = by + Math.sin(a) * r * 0.86; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.closePath();
      const gr = ctx.createRadialGradient(-R * 0.3, by - R * 0.35, R * 0.1, 0, by, R * 1.1);
      gr.addColorStop(0, '#3a2c3e'); gr.addColorStop(0.55, '#17101b'); gr.addColorStop(1, '#050308');
      ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = 'rgba(190,170,210,.22)'; ctx.lineWidth = 0.8; ctx.stroke();
      const E = [[0, -0.05, 0.36], [-0.5, -0.36, 0.17], [0.47, -0.3, 0.2], [-0.42, 0.34, 0.15], [0.36, 0.42, 0.13], [0.02, -0.62, 0.11], [-0.72, 0.02, 0.1]];
      E.forEach((e, i) => { const cyc = (t + hash(u.uid, i, 1) * 7) % (4 + hash(u.uid, i, 2) * 5), opn = cyc < 0.12 ? 0 : clamp((cyc - 0.12) * 10, 0, 1); eye(e[0] * R, by + e[1] * R * 0.86, e[2] * R, e[2] * R * 0.55 * opn, ang, 1.5, col); });
    }
    function drawTall(u, sc, ang, col) {
      const t = X.now / 1000, H = V.TH * 3.1 * sc, W = V.TW * 0.5 * sc, sway = Math.sin(t * 0.8 + u.uid) * 2.4;
      softShadow(W * 1.9);
      const body = ctx.createLinearGradient(0, -H, 0, 0);
      body.addColorStop(0, '#0d0a11'); body.addColorStop(0.7, '#08060b'); body.addColorStop(1, 'rgba(8,6,11,0)');
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(-W * 0.95, 0); ctx.bezierCurveTo(-W * 0.9, -H * 0.4, -W * 0.75 + sway, -H * 0.72, -W * 0.42 + sway, -H * 0.84);
      ctx.bezierCurveTo(-W * 0.2 + sway, -H * 0.9, W * 0.2 + sway, -H * 0.9, W * 0.42 + sway, -H * 0.84); ctx.bezierCurveTo(W * 0.75 + sway, -H * 0.72, W * 0.9, -H * 0.4, W * 0.95, 0); ctx.closePath(); ctx.fill();
      [-1, 1].forEach(s => { // 무릎 아래까지 내려오는 팔과 긴 손가락
        const hx = s * W * 1.25 + Math.sin(t * 1.1 + s) * 2, hy = -H * 0.2 + Math.cos(t * 0.9 + s) * 2;
        limb(s * W * 0.5 + sway, -H * 0.78, hx, hy, s * W * 0.9, 4 * sc, 1.6 * sc, '#0b080e');
        for (let f = 0; f < 4; f++) limb(hx, hy, hx + s * (f - 1.2) * 2.6 * sc, hy + (10 + f % 2 * 3) * sc, s * 1.5, 1.2 * sc, 0.4, '#0b080e');
      });
      const fy = -H * 0.9, fr = W * 0.42;
      ctx.fillStyle = '#0d0a11'; ctx.beginPath(); ctx.ellipse(sway * 1.2, fy, fr * 1.15, fr * 1.4, 0, 0, Math.PI * 2); ctx.fill();
      const fg = ctx.createRadialGradient(sway * 1.2 - fr * 0.2, fy - fr * 0.3, 1, sway * 1.2, fy, fr * 1.3);
      fg.addColorStop(0, '#efe9df'); fg.addColorStop(0.8, '#b9b0a6'); fg.addColorStop(1, '#5a5257');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(sway * 1.2, fy + fr * 0.1, fr * 0.82, fr * 1.12, 0, 0, Math.PI * 2); ctx.fill();
      const ox = Math.cos(ang) * fr * 0.1, oy = Math.sin(ang) * fr * 0.08;
      [-1, 1].forEach(s => { ctx.fillStyle = '#060407'; ctx.beginPath(); ctx.ellipse(sway * 1.2 + s * fr * 0.33, fy, fr * 0.2, fr * 0.27, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sway * 1.2 + s * fr * 0.33 + ox, fy + oy, fr * 0.055, 0, Math.PI * 2); ctx.fill(); });
    }
    function drawSmooth(u, sc, sp, f) {
      const cv = CE.spriteCanvas(sp, f || 0), b = CE.unitBox(P, u.def, sp), t = X.now / 1000;
      const h = (cv.height / cv.width) * (sp.w || cv.width) * (b.sc || V.ZOOM) * sc * 1.6, w = h * cv.width / cv.height;
      softShadow(w * 0.6);
      ctx.save();
      ctx.rotate(Math.sin(t * 0.9 + u.uid) * 0.015); ctx.scale(u.face === 3 ? -1 : 1, 1 + Math.sin(t * 1.6 + u.uid) * 0.015);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 10 * X.K;
      ctx.drawImage(cv, -w / 2, -h, w, h);
      ctx.restore(); ctx.imageSmoothingEnabled = false;
    }
    // world.js 의 캐릭터 그리기가 묻는다: 이 캐릭터를 픽셀 그림 대신 다른 화질로 그릴까? 그렇다면 여기서 바로 그린다 (체력 막대·행동 예고는 그 위에 그대로 보인다)
    X.fxUnit = function (u, sx, sy, sp, f) {
      const look = lookOf(u);
      if (!look || quick || (look === 'smooth' && !sp)) return false;
      safe(() => drawHi({ u, sx, sy, sp, f, look }));
      return true;
    };
    function drawHi(q) {
      const p = G.player;
      {
        const u = q.u, sc = num(u.def.lookScale, 1), col = /^#[0-9a-f]{6}$/i.test(u.def.lookColor || '') ? u.def.lookColor : '#c8322e';
        const born = u.fxBorn ? clamp((X.now - u.fxBorn) / 1100, 0, 1) : 1, hit = X.now - u.flashT < 130;
        const ang = p ? Math.atan2(p.y - u.y, p.x - u.x) : 0;
        ctx.save();
        if (born < 1) { ctx.beginPath(); ctx.rect(q.sx - V.TW * 4, q.sy - V.TH * 6, V.TW * 9, V.TH * 7); ctx.clip(); } // 땅(구멍)에서 솟아오른다
        ctx.translate(q.sx + V.TW / 2 + (hit ? (Math.random() - 0.5) * 5 : 0), q.sy + V.TH - 3 + (1 - born) * (1 - born) * V.TH * 3.4);
        if (hit) ctx.globalAlpha = 0.72;
        if (u.spawnT && X.now - u.spawnT < 300 && born >= 1) ctx.globalAlpha = (X.now - u.spawnT) / 300;
        if (q.look === 'watcher') drawWatcher(u, sc, ang, col); else if (q.look === 'tall') drawTall(u, sc, ang, col); else drawSmooth(u, sc, q.sp, q.f);
        ctx.restore();
      }
    }

    /* ---------- 맵 그리기를 감싼다: 확대·흔들림 → 맵 → 화질이 다른 캐릭터·조각 → 화면 효과 ---------- */
    let noiseCv = null;
    function noiseTile() {
      if (noiseCv || !DOC) return noiseCv;
      noiseCv = DOC.createElement('canvas'); noiseCv.width = noiseCv.height = 128;
      const g2 = noiseCv.getContext('2d'), im = g2.createImageData(128, 128);
      for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      g2.putImageData(im, 0, 0);
      return noiseCv;
    }
    function post(areaH) {
      const p = G.player, dark = par('dark'), tint = par('tint'), mono = par('mono'), vig = par('vig'), gl = par('glitch');
      const camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
      if (mono > 0.01) { try { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = mono; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, VW, VH); } finally { ctx.restore(); } }
      if (tint > 0.01) { ctx.save(); ctx.globalAlpha = tint * 0.6; ctx.fillStyle = st.tintColor; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
      if (dark > 0.01 && p) { // 주인공 둘레만 보인다 (빛이 조금씩 떨린다)
        const px = (p.vx + 0.5) * V.TW - camX, py = (p.vy + 0.5) * V.TH - camY - 6, r = st.darkR * V.TW * (1 + Math.sin(X.real / 130) * 0.012 + Math.sin(X.real / 47) * 0.008);
        const gr = ctx.createRadialGradient(px, py, r * 0.35, px, py, r);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,' + dark * 0.78 + ')'); gr.addColorStop(1, 'rgba(0,0,0,' + dark + ')');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
      }
      if (vig > 0.01) {
        const gr = ctx.createRadialGradient(VW / 2, areaH / 2, VH * 0.32, VW / 2, areaH / 2, VW * 0.62);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + vig * 0.9 + ')');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
      }
      if (O().lowHp !== false && p && p.alive && p.maxHp > 0 && p.hp / p.maxHp <= 0.25 && (G.scene === 'field' || G.scene === 'battle')) { // 체력이 적으면 붉은 맥박
        const b = (X.real % 1100) / 1100, beat = Math.max(0, Math.sin(b * Math.PI * 2 * 2) * (b < 0.5 ? 1 : 0));
        const gr = ctx.createRadialGradient(VW / 2, areaH / 2, VH * 0.36, VW / 2, areaH / 2, VW * 0.6);
        gr.addColorStop(0, 'rgba(120,0,10,0)'); gr.addColorStop(1, 'rgba(150,0,14,' + (0.2 + beat * 0.22) + ')');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
      }
      if (gl > 0.01) { // 화면의 가로 띠들이 옆으로 밀린다 (70밀리초마다 모양이 바뀐다)
        const fr = Math.floor(X.real / 70), n = 2 + Math.round(gl * 9), K = X.K;
        for (let i = 0; i < n; i++) {
          const y = Math.floor(hash(fr, i, 1) * (areaH - 20)), hgt = 2 + Math.floor(hash(fr, i, 2) * 22), dx = Math.round((hash(fr, i, 3) - 0.5) * 70 * gl);
          if (!dx) continue;
          try { ctx.drawImage(X.canvas, 0, y * K, VW * K, hgt * K, dx, y, VW, hgt); } catch (e) { break; }
          if (hash(fr, i, 4) < 0.35) { ctx.fillStyle = hash(fr, i, 5) < 0.5 ? 'rgba(255,0,70,.16)' : 'rgba(0,255,230,.12)'; ctx.fillRect(0, y, VW, hgt); }
        }
      }
    }
    const world0 = X.drawWorld;
    X.drawWorld = function (areaH) {
      if (quick) return world0.call(this, areaH);
      if (X.now < G.shakeT) { shake(3, Math.max(120, G.shakeT - X.now)); G.shakeT = 0; } // 예전 방식의 흔들림(프레임마다 무작위)도 세기가 잦아드는 흔들림으로 바꿔 그린다
      const z = par('zoom'), sh = shakeNow();
      st.tf = null;
      if (z !== 1 || sh) {
        ctx.fillStyle = (G.map && G.map.bg) || '#0b0c12'; ctx.fillRect(0, 0, VW, VH);
        const cx = VW / 2, cy = areaH / 2, ox = cx - cx * z + (sh ? sh.x : 0), oy = cy - cy * z + (sh ? sh.y : 0);
        st.tf = [z, ox, oy];
        ctx.save(); ctx.transform(z, 0, 0, z, ox, oy);
      }
      cur = X;
      try { world0.call(this, areaH); } finally { cur = null; }
      const camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
      safe(() => drawShards(camX, camY)); safe(() => drawDust(camX, camY));
      if (st.tf) { ctx.restore(); st.tf = null; }
      safe(() => post(areaH));
    };
    // 화면 맨 위(대화창 바로 뒤): 영화 띠 · 필름 잡음 · 큰 글자
    const stage0 = X.drawStage;
    X.drawStage = function (y) {
      if (!quick) safe(() => {
        const gr = par('grain'), bars = par('bars');
        if (gr > 0.01 && noiseTile()) {
          ctx.save(); ctx.globalAlpha = gr * 0.22; ctx.globalCompositeOperation = 'overlay';
          const ox = Math.floor(Math.random() * 128), oy = Math.floor(Math.random() * 128);
          for (let yy = -oy; yy < VH; yy += 128) for (let xx = -ox; xx < VW; xx += 128) ctx.drawImage(noiseCv, xx, yy);
          ctx.restore();
        }
        if (bars > 0.005) { const hgt = Math.round(bars * 38); ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, VW, hgt); ctx.fillRect(0, VH - hgt, VW, hgt); }
        const tt = st.title;
        if (tt) {
          const t = X.real - tt.t, a = clamp(Math.min(t / 500, (tt.ms - t) / 700), 0, 1);
          if (t >= tt.ms) st.title = null;
          else { // 픽셀 글자가 아닌, 가늘고 넓게 벌린 글자
            ctx.save(); ctx.globalAlpha = a; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
            const chars = [...String(tt.text)], gap = 26 - Math.min(14, chars.length), tw = (chars.length - 1) * gap, spread = 1 + (1 - a) * 0.08;
            ctx.font = '300 22px "Noto Serif KR","Nanum Myeongjo","Apple SD Gothic Neo",serif';
            ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 8 * X.K; ctx.fillStyle = '#f2ece0';
            chars.forEach((c, i) => ctx.fillText(c, VW / 2 + (i * gap - tw / 2) * spread, VH / 2 - 8));
            ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(242,236,224,.55)'; ctx.fillRect(VW / 2 - (tw / 2 + 16) * a, VH / 2 + 10, (tw + 32) * a, 0.7);
            if (tt.sub) { ctx.font = '300 11px "Noto Serif KR","Nanum Myeongjo","Apple SD Gothic Neo",serif'; ctx.fillStyle = 'rgba(242,236,224,.8)'; ctx.fillText(tt.sub, VW / 2, VH / 2 + 24); }
            ctx.restore();
          }
        }
      });
      if (stage0) return stage0.call(this, y);
    };
    async function title(text, sub, ms, wait) {
      if (quick) return;
      ms = Number(ms) || 2400;
      st.title = { text: String(text || ''), sub: sub ? String(sub) : '', t: X.real, ms };
      if (wait !== false) await X.wait(ms);
    }

    /* ---------- 보스 기믹: 뜯어고치는 자 ---------- */
    function rewriteGrow(u) {
      const B = G.battle, foes = G.units.filter(t => t.alive && X.hostile(u, t));
      if (!B || !foes.length) return;
      const tg = foes.sort((a, b) => Math.abs(a.x - u.x) + Math.abs(a.y - u.y) - Math.abs(b.x - u.x) - Math.abs(b.y - u.y))[0];
      const tile = u.def.gTile && CE.byId(P.tiles, u.def.gTile) ? u.def.gTile : '';
      const cand = [];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = tg.x + dx, y = tg.y + dy;
        if (!X.inMap(x, y) || Math.abs(dx) + Math.abs(dy) > 3 || !X.walkable(x, y) || (x === u.x && y === u.y) || (tile && G.map.cells[idx(x, y)] === tile)) continue;
        const o = X.unitAt(x, y);
        if (o && !X.hostile(u, o)) continue;
        cand.push({ x, y, k: (dx || dy ? 1 + hash(x, y, B.round | 0) : 0) });
      }
      cand.sort((a, b) => a.k - b.k);
      const cells = cand.slice(0, Math.max(1, num(u.def.gCount, 3))).map(c => [c.x, c.y]);
      if (!cells.length) return;
      X.float(u, '뜯어낸다', '#f4eede'); X.blog(u.name + ': 맵을 뜯어고치려 한다');
      X.telegraph({ src: u, free: true, kind: 'tear', name: u.name + ' 뜯어고치기', cells, n: 2, side: 'E', fn: async (t) => {
        if (!u.alive) return;
        X.blog('▶ ' + u.name + ': 맵을 뜯어고친다');
        const free = [];
        for (const c of t.cells) {
          const o = X.unitAt(c[0], c[1]);
          if (o) { if (X.hostile(u, o)) { X.float(o, '찢긴다!', '#f4eede'); X.dealDamage(null, o, num(u.def.gDmg, 4), { flat: true }); } continue; } // 서 있으면 칸 대신 몸이 찢긴다
          if (!tile && foes.some(f => f.alive && CE.DIRS.filter(d => X.walkable(f.x + d[0], f.y + d[1]) && !(f.x + d[0] === c[0] && f.y + d[1] === c[1]) && !free.some(q => q[0] === f.x + d[0] && q[1] === f.y + d[1])).length < 1)) continue; // 상대를 완전히 가두지는 않는다
          free.push(c);
        }
        await tear(free, { tile, by: u, gap: 70 });
        const mine = [...st.holes.entries()].filter(h => h[1].by === u).sort((a, b) => a[1].t - b[1].t), over = mine.length - num(u.def.gMax, 14);
        if (over > 0) mend(mine.slice(0, over).map(h => [h[0] % G.map.w, Math.floor(h[0] / G.map.w)])); // 오래된 구멍부터 아문다
      } });
    }
    const turn0 = X.bossTurn;
    X.bossTurn = async function (u, B) {
      const r = turn0 ? await turn0.call(this, u, B) : false;
      if (!r && u.gi && u.gi.kind === 'rewrite' && u.gi.t % num(u.def.gEvery, 2) === 0 && !B.tele.some(t => t.src === u && t.kind === 'tear')) rewriteGrow(u);
      return r;
    };
    const died0 = X.bossDied;
    X.bossDied = function (u) {
      if (died0) died0.call(this, u);
      if (u.gi && u.gi.kind === 'rewrite' && G.map) { const mine = [...st.holes.entries()].filter(h => h[1].by === u).map(h => [h[0] % G.map.w, Math.floor(h[0] / G.map.w)]); if (mine.length) mend(mine); }
    };

    /* ---------- 이질적인 존재의 등장 ---------- */
    // o = { char, x, y, tile(둘레를 구멍 대신 이 타일로 바꿔 남긴다), title(false 면 이름을 띄우지 않음), sub, battle(false 면 전투를 시작하지 않음) }
    async function intrude(o) {
      o = o || {};
      const d = CE.byId(P.chars, o.char);
      if (!d || !G.map || !G.player) return null;
      const p = G.player;
      let at = null;
      const ox = o.x == null || o.x === '' ? p.x + (CE.DIRS[p.face] || [0, 1])[0] * 3 : Number(o.x), oy = o.y == null || o.y === '' ? p.y + (CE.DIRS[p.face] || [0, 1])[1] * 3 : Number(o.y);
      for (let r = 0; r < 6 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r; dx++) {
        const x = ox + dx, y = oy + dy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && X.inMap(x, y) && X.walkable(x, y) && !X.unitAt(x, y)) { at = [x, y]; break; }
      }
      if (!at) return null;
      if (quick) { const u0 = X.spawnEnemy(d.id, at[0], at[1]); if (u0) u0.forceJoin = true; if (u0 && o.battle !== false && G.scene === 'field' && !G.battle) X.startBattle(); return u0; }
      const ring = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, 1]].map(c => [at[0] + c[0], at[1] + c[1]]).filter(c => X.inMap(c[0], c[1]) && X.walkable(c[0], c[1]) && !X.unitAt(c[0], c[1]));
      const tile = o.tile && CE.byId(P.tiles, o.tile) ? o.tile : '', vig0 = par('vig'), mono0 = par('mono'), busy0 = X.busy;
      let u = null;
      X.busy = true;                                                  // 연출 동안 조작을 막는다
      try {
      setPar('bars', 1, 400); setPar('mono', 0.85, 700); setPar('vig', Math.max(par('vig'), 0.7), 700);
      G.camLock = { x: at[0], y: at[1] };
      await X.wait(850);
      setPar('glitch', 0.9, 0); stop(90); X.sfx('trap'); await X.wait(200); setPar('glitch', 0, 260);
      await X.wait(380);
      await tear(ring, { gap: 80, power: 1.5 });                      // 픽셀 바닥이 종이처럼 찢겨 나간다
      shake(7, 620); await X.wait(420);
      mend([at]); st.dust = [];                                       // 가운데 구멍에서 솟아오른다
      u = X.spawnEnemy(d.id, at[0], at[1]);
      if (u) { u.fxBorn = X.now; u.spawnT = 0; u.forceJoin = true; if (!lookOf(u)) u.look = 'watcher'; } // forceJoin: 멀리서 나타나도 전투에 낀다 (battle.js)
      setPar('glitch', 0.5, 0); await X.wait(120); setPar('glitch', 0, 500);
      await X.wait(1100);
      if (o.title !== false) await title(o.text || d.name, o.sub || '', 2300);
      if (tile) await tear(ring.filter(c => !(c[0] === at[0] && c[1] === at[1])), { tile, keep: true, gap: 60 });   // 구멍이 다른 타일로 "고쳐져" 남는다
      else mend(ring);
      } finally {
        setPar('bars', 0, 400); setPar('mono', mono0, 600); setPar('vig', vig0, 600);
        G.camLock = null; X.busy = busy0;
      }
      await X.wait(450);
      if (u && o.battle !== false && G.scene === 'field' && !G.battle) X.startBattle();
      return u;
    }

    /* ---------- 이벤트 명령 ---------- */
    const cellsOf = (a, c) => {
      const out = [];
      if (a.shape === 'rect') { for (let y = 0; y < (Number(a.h) || 1); y++) for (let x = 0; x < (Number(a.w) || 1); x++) out.push([(a.x | 0) + x, (a.y | 0) + y]); return out; }
      const p = G.player, me = c && c.i != null && G.units.find(u => u.obj === c.i && X.group(u) === 'N');
      const at = a.who === 'player' || !c || !c.o ? p : me || c.o, r = a.r == null || a.r === '' ? 1 : Math.max(0, Number(a.r) || 0);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r && !(a.who === 'player' && !dx && !dy)) out.push([at.x + dx, at.y + dy]);
      return out.sort((q, w) => Math.abs(q[0] - at.x) + Math.abs(q[1] - at.y) - Math.abs(w[0] - at.x) - Math.abs(w[1] - at.y));
    };
    async function runFx(a, c) {
      if (a.a === 'fx') {
        const v = (a.n == null || a.n === '' ? 100 : Number(a.n)) / 100, ms = Number(a.ms) || 0;
        if (a.k === 'shake') { shake(v * 6, ms || 400); if (a.wait !== false) await X.wait(ms || 400); return; }
        if (a.k === 'stop') { stop(ms || 80); return; }
        setPar(a.k, a.k === 'zoom' ? 1 + v : v, ms, { color: a.color, r: a.r });
        if (a.wait !== false && ms > 0) await X.wait(ms);
      }
      else if (a.a === 'title') await title(a.text, a.sub, Number(a.n) || 2400, a.wait);
      else if (a.a === 'tear') { const cells = cellsOf(a, c); if (a.k === 'mend') mend(cells); else await tear(cells, { tile: a.k === 'tile' ? a.tile : '', keep: a.keep !== false, gap: a.gap }); if (a.wait !== false && !quick) await X.wait(300); }
      else if (a.a === 'intrude') { const here = a.at !== 'xy' && c && c.o; await intrude({ char: a.k, x: here ? c.o.x : a.at === 'xy' ? a.x : null, y: here ? c.o.y : a.at === 'xy' ? a.y : null, tile: a.tile, title: a.title, text: a.text, sub: a.sub, battle: a.battle }); }
    }
    const acts0 = X.runActs;
    X.runActs = async function (acts, c) {
      if (!(acts || []).some(a => FXC.includes(a.a))) return acts0.call(this, acts, c);
      for (const a of acts) { if (FXC.includes(a.a)) { try { await runFx(a, c); } catch (e) { X.fail('연출 명령', e); } } else await acts0.call(this, [a], c); }
    };

    X.fx = { set: setPar, get: par, off: (ms) => setPar('off', 0, ms), shake, stop, title, tear, mend, intrude, puff, look: (u, look) => { if (u) { u.look = look || ''; stop(60); } }, holes: () => [...st.holes.keys()].map(i => [i % G.map.w, Math.floor(i / G.map.w)]) };
    if (X.api) X.api.fx = X.fx;
  });
})(typeof window !== 'undefined' ? window : globalThis);
