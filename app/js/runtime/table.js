/* 게임 런타임 — 탁자 시점 화면: 비 오는 밤 나루터 주막, 등잔 하나 켜진 평상 건너편에 탈을 쓴 판주가 앉아 있고, 내려다보이는 탁자 위에 패(카드 모양 말)가 놓인다
   규칙은 duel.js · battle.js 그대로이고 "그리는 법"만 바꾼다. 그림은 전부 캔버스 코드로 그린다(스프라이트 에셋 없음. 정수 좌표·네모 위주·적은 색).
   · 대전(P.duels)에 view: 'table' 이 있으면 그 대전은 탁자 화면으로 그린다 (없으면 duel.js 의 마주 선 화면 그대로). 탁자 화면은 방을 직접 그리므로 대전의 bg·color 는 쓰지 않는다.
     dealer: { name:'판주', sprite:''(그림 id — 있으면 탈 인물 대신 이 그림), color:'#e8a33d'(눈빛·자막 색),
               lines: { start:[..], hit:[..](우리 편이 맞았을 때), hurt:[..](상대 패가 쓰러졌을 때), win:[..](판주가 이겼을 때), lose:[..](판주가 졌을 때) } } — 전부 선택
   · 진행(P.runs)에 view: 'table' 이 있으면 갈림길 화면을 탁자 위에 펼친 길 지도로 그린다 (지나온 칸은 흐리게, 지금 칸에 말, 갈 수 있는 칸은 불빛).
     고르기·숫자키·덱·메뉴는 duel.js 의 갈림길 화면과 같다 (내 클릭 영역이 같은 숫자키 처리를 부른다). G.cg.view = 'table' 로도 켤 수 있다(화면 바로 보기용).
   · 자리 배치: 탁자 먼 쪽 줄 = 상대(x 4..7), 가까운 쪽 줄 = 우리 편(x 3..0). 가운데 자리부터 채워진다. 뒤·앞 줄(y 0·2)까지 쓰이면 편마다 세 줄로 작게 겹쳐 놓는다.
   · 전투 방식(runtime/modes.js — 없어도 된다)과의 약속. 전부 있으면 쓰고 없으면 기본값:
     X.modes() 가 있어야 방식 연동을 켠다 · X.lightAt(x,y) · X.lightLevel() → { now, burnIn } · X.unitHidden(u) · X.terrainAt(x,y) → { id, name, color, desc }
     X.charmOf(u) → { now, will } · X.bribeCost(u) · X.modeLayout() → { three } (지형이 뒤·앞 줄에 깔리면 세 줄로)
     G.battle.offer = { title, gain, cost, canRefuse, refuseCost, accept(), refuse() } — 탁자 대전에서는 X.drawOffer 를 감싸 기본 창 대신 "판주가 몸을 기울여 속삭이는" 창을 그린다
       (그린 프레임에 offer._drawn = true). modes.js 가 없는데 offer 만 있는 경우(스크립트)에도 그린다.
     방식 표시(불빛·지형 칩)와 방식 단추(매수 등), 지형 설명 쪽지는 battle.js 의 전투 HUD 와 modes.js 가 화면에 얹으므로 여기서는 그리지 않는다.
   · 화면 바로 보기: X.preview('table') = 첫 대전을 탁자 화면으로, X.preview('tablehub') = 진행을 길 지도로. */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW, V = CE.VIEW;
  const AW = 8, AH = 3, HALF = AW / 2;
  const COL = [1, 2, 0, 3];            // 가운데에서 i번째 자리가 놓이는 칸(왼쪽부터 0..3): 가운데 둘 → 양 끝
  const FAR_Y = 78, CX = VW / 2;       // 탁자 먼 쪽 모서리의 높이 · 화면 가운데
  const LAMP = { x: 186, y: 96 };      // 등잔이 놓인 곳 (받침 아래)
  // 색: 먹색·남색 바탕에 호박색 불빛
  const C = { ink: '#07080d', ink2: '#0c0e16', wall: '#10141f', wall2: '#141a28', navy: '#18223a', navy2: '#1d2a47', rain: '#3b4d7a',
    w0: '#1c130d', w1: '#2a1c14', w2: '#3a271a', w3: '#4b3322', w4: '#5e4129', w5: '#7a5632', mask: '#8a6238', maskL: '#b0834a', maskD: '#5c3f24',
    amber: '#e8a33d', amberL: '#ffcf6b', core: '#fff0b8', ember: '#b5622a', paper: '#b7a47a', paperD: '#8d7b56', paperL: '#cdbb93', inkP: '#2a2018',
    pink: '#e58fb0', teal: '#5fa89a', red: '#b0503e' };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const rnd = (a, b) => { let n = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mk = (w, h) => { if (typeof document === 'undefined' || !document.createElement) return null; try { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext && c.getContext('2d') ? c : null; } catch (e) { return null; } };
  // 칸 종류 아이콘 (길 지도). '#' 한 글자 = 점 하나
  const ICONS = {
    battle: ['.........##', '........###', '.......###.', '......###..', '.#...###...', '.##.###....', '..####.....', '..###......', '.#####.....', '##..##.....', '##.........'],
    elite: ['#.........#', '##.......##', '.##.....##.', '.#########.', '.#########.', '.##.###.##.', '.#########.', '..#######..', '..#.#.#.#..'],
    boss: ['..#######..', '.#########.', '###########', '#..##.##..#', '#..##.##..#', '###########', '.####.####.', '..#######..', '..#.#.#.#..', '..#.#.#.#..'],
    pick: ['.######....', '.#....#....', '.#..######.', '.#..#....#.', '.#..#....#.', '.#..#....#.', '.####....#.', '....#....#.', '....######.'],
    shop: ['...#####...', '..#######..', '.#########.', '####...####', '####...####', '####...####', '.#########.', '..#######..', '...#####...'],
    rest: ['.....#.....', '....##.....', '....###....', '...####.#..', '..#####.##.', '..########.', '.##.#####..', '.##..####..', '..##..##...', '###########'],
    event: ['..#####....', '.##...##...', '......##...', '.....##....', '....##.....', '....##.....', '...........', '....##.....', '....##.....'],
    win: ['.#.........', '.#######...', '.########..', '.#######...', '.#####.....', '.#.........', '.#.........', '.#.........', '###........']
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group;
    const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const px = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const box = (x, y, w, h, col, lw) => { lw = lw || 1; px(x, y, w, lw, col); px(x, y + h - lw, w, lw, col); px(x, y + lw, lw, h - lw * 2, col); px(x + w - lw, y + lw, lw, h - lw * 2, col); };
    const st = { line: null, hitT: 0, sleeveT: -1e9, maxLight: 0, room: undefined, dith: {} };

    const duelDef = () => (G.duel && G.duel.def) || null;
    const isTable = () => { const d = duelDef(); return !!(d && d.view === 'table' && G.battle && G.battle.duel); };
    // 판주: 대전 중이면 그 대전의 판주, 길 지도에서는 진행의 판주(run.dealer) — 없으면 그 진행에서 처음 만나는 탁자 대전의 판주
    const runDealer = (r) => { if (!r) return null; if (r.dealer) return r.dealer; for (const n of r.nodes || []) for (const id of n.pool || []) { const q = CE.byId(P.duels, id); if (q && q.view === 'table' && q.dealer) return q.dealer; } return null; };
    const dealerOf = () => { const d = duelDef(); return (d && d.dealer) || runDealer(G.cg ? CE.byId(P.runs, G.cg.run) : null) || {}; };
    /* ---------- 전투 방식(modes.js)과의 연결: 없으면 기본값 ---------- */
    const hasModes = () => typeof X.modes === 'function';
    const M = {
      light: () => { try { return hasModes() && X.lightLevel ? X.lightLevel() || null : null; } catch (e) { return null; } },
      lit: (x, y) => { try { return hasModes() && X.lightAt ? X.lightAt(x, y) !== false : true; } catch (e) { return true; } },
      hidden: (u) => { try { return hasModes() && X.unitHidden ? !!X.unitHidden(u) : false; } catch (e) { return false; } },
      terrain: (x, y) => { try { return hasModes() && X.terrainAt ? X.terrainAt(x, y) || null : null; } catch (e) { return null; } },
      charm: (u) => { try { return hasModes() && X.charmOf ? X.charmOf(u) || null : null; } catch (e) { return null; } },
      on: (type) => { try { const r = hasModes() && X.modeOn ? X.modeOn(type) : null; return r && typeof r === 'object' ? r : null; } catch (e) { return null; } },
      three: () => { try { const r = X.modeLayout ? X.modeLayout() : null; return !!(r && r.three); } catch (e) { return false; } }
    };

    /* ================= 방과 탁자 (움직이지 않는 그림 — 한 번 그려 두고 쓴다) ================= */
    const tblL = (y) => Math.round(140 - 120 * (y - FAR_Y) / (VH - FAR_Y)), tblR = (y) => VW - tblL(y); // 탁자의 왼쪽·오른쪽 가장자리 (아래로 올수록 넓어진다)
    function windowAt(c, wx, wy, ww, wh, boat) { // 띠살창 너머로 보이는 밤 나루
      R(c, wx - 3, wy - 3, ww + 6, wh + 6, C.w0); R(c, wx - 2, wy - 2, ww + 4, wh + 4, C.w1);
      R(c, wx, wy, ww, wh, C.navy); R(c, wx, wy + 30, ww, wh - 30, C.navy2);                        // 하늘 · 강
      for (let i = 0; i < 14; i++) R(c, wx + 2 + Math.floor(rnd(i, wx) * (ww - 10)), wy + 33 + Math.floor(rnd(i, 7) * (wh - 36)), 3 + Math.floor(rnd(i, 9) * 5), 1, C.navy); // 잔물결
      if (boat) { R(c, wx + 16, wy + 33, 36, 3, C.ink2); R(c, wx + 20, wy + 36, 28, 1, C.ink2); R(c, wx + 31, wy + 10, 1, 23, C.ink2); R(c, wx + 32, wy + 12, 9, 1, C.ink2); R(c, wx + 60, wy + 22, 2, 14, C.ink2); R(c, wx + 56, wy + 24, 10, 1, C.ink2); } // 매어 둔 나룻배와 말뚝
      else { R(c, wx + 58, wy + 26, 2, 2, C.amber); R(c, wx + 58, wy + 32, 1, 5, '#8a6a35'); R(c, wx + 59, wy + 39, 1, 2, '#8a6a35'); R(c, wx + 8, wy + 27, 30, 3, C.ink2); R(c, wx + 14, wy + 24, 16, 3, C.ink2); } // 강 건너 등불 하나와 지붕 그림자
      for (let x = wx + 8; x < wx + ww - 2; x += 9) R(c, x, wy, 1, wh, C.w1);                        // 세로 살
      [6, 9, 12, 26, 29, 32, wh - 9, wh - 6, wh - 3].forEach(o => R(c, wx, wy + o, ww, 1, C.w1));    // 가로 살 (위·가운데·아래 세 묶음)
    }
    const WIN = [[148, 14, 82, 50], [410, 14, 82, 50]];
    function drawRoom(c) {
      R(c, 0, 0, VW, VH, C.ink);
      R(c, 0, 0, VW, FAR_Y + 6, C.wall);
      for (let i = 0; i < 180; i++) R(c, Math.floor(rnd(i, 1) * VW), Math.floor(rnd(i, 2) * FAR_Y), 2 + Math.floor(rnd(i, 3) * 7), 1, C.wall2); // 흙벽 얼룩
      R(c, 0, 0, VW, 5, C.w0); R(c, 0, 5, VW, 1, C.w1);                                              // 도리
      R(c, 0, 66, VW, 4, C.w0); R(c, 0, 66, VW, 1, C.w1);                                            // 하인방
      [98, 530].forEach(x => { R(c, x, 0, 12, FAR_Y + 40, C.w0); R(c, x, 0, 2, FAR_Y + 40, C.w1); }); // 기둥
      windowAt(c, WIN[0][0], WIN[0][1], WIN[0][2], WIN[0][3], true); windowAt(c, WIN[1][0], WIN[1][1], WIN[1][2], WIN[1][3], false);
      R(c, 574, 5, 1, 9, C.w1); R(c, 569, 14, 11, 2, C.w1); R(c, 568, 16, 13, 15, '#5a2f1c'); R(c, 570, 18, 9, 11, C.ember); R(c, 572, 20, 5, 7, '#d08a3a'); R(c, 569, 31, 11, 2, C.w1); R(c, 574, 33, 1, 5, '#7a2a22'); // 처마 끝 주막 등
      R(c, 40, 20, 26, 2, C.w1); R(c, 44, 8, 7, 12, C.w0); R(c, 46, 5, 3, 3, C.w0); R(c, 55, 12, 8, 8, C.w0); R(c, 57, 10, 4, 2, C.w0); // 선반 위 술병과 단지
      // 바닥 (탁자 바깥): 어두운 마룻바닥
      for (let y = FAR_Y + 6; y < VH; y += 14) R(c, 0, y, VW, 1, '#0b0c13');
      // 탁자(평상): 일곱 장의 널이 건너편으로 모여든다
      const N = 7, tone = [C.w3, '#463021', '#4e3725', '#443020', C.w3, '#4d3624', '#473122'];
      for (let y = FAR_Y; y < VH; y++) {
        const l = tblL(y), r = tblR(y), w = r - l;
        for (let k = 0; k < N; k++) { const a = l + Math.round(w * k / N), b = l + Math.round(w * (k + 1) / N); R(c, a, y, b - a, 1, tone[k]); if (k) R(c, a, y, 1, 1, '#24170f'); }
        R(c, l - 1, y, 1, 1, '#120c08'); R(c, r, y, 1, 1, '#120c08'); R(c, l, y, 1, 1, C.w4);
      }
      for (let i = 0; i < 420; i++) { // 나뭇결
        const y = FAR_Y + 3 + Math.floor(rnd(i, 11) * (VH - FAR_Y - 4)), l = tblL(y) + 3, w = tblR(y) - l - 3, len = 5 + Math.floor(rnd(i, 13) * 16), x = l + Math.floor(rnd(i, 12) * Math.max(1, w - len));
        R(c, x, y, len, 1, rnd(i, 14) < 0.62 ? '#3a2719' : '#5a3f29');
      }
      for (let i = 0; i < 6; i++) { const y = FAR_Y + 30 + Math.floor(rnd(i, 21) * 220), x = tblL(y) + 20 + Math.floor(rnd(i, 22) * (tblR(y) - tblL(y) - 46)); R(c, x, y, 5, 3, '#2e1e14'); R(c, x + 1, y + 1, 3, 1, '#1e130c'); } // 옹이
      R(c, tblL(FAR_Y), FAR_Y, tblR(FAR_Y) - tblL(FAR_Y), 1, C.w5); R(c, tblL(FAR_Y), FAR_Y + 1, tblR(FAR_Y) - tblL(FAR_Y), 1, C.w4); R(c, tblL(FAR_Y), FAR_Y + 2, tblR(FAR_Y) - tblL(FAR_Y), 1, '#2e1e14'); // 먼 쪽 모서리
      for (let k = 0; k < N; k++) { const y = FAR_Y + 5, l = tblL(y), w = tblR(y) - l; R(c, l + Math.round(w * (k + 0.5) / N), y, 1, 1, '#120c08'); } // 못 자국
      lampStand(c);
    }
    function lampStand(c) { // 등잔대
      const lx = LAMP.x, ly = LAMP.y;
      R(c, lx - 9, ly + 1, 18, 2, 'rgba(0,0,0,.35)');
      R(c, lx - 6, ly - 2, 12, 3, C.w2); R(c, lx - 6, ly - 2, 12, 1, C.w4); R(c, lx - 4, ly - 4, 8, 2, C.w3);
      R(c, lx - 1, ly - 22, 2, 18, C.w3); R(c, lx - 1, ly - 22, 1, 18, C.w5); R(c, lx - 3, ly - 13, 6, 1, C.w4);
      R(c, lx - 6, ly - 25, 12, 3, C.w4); R(c, lx - 5, ly - 26, 10, 1, C.w5); R(c, lx - 6, ly - 23, 12, 1, C.w2);
    }
    function room() { // 캐시가 안 되는 곳(화면 없는 실행)에서는 매번 그대로 그린다
      if (st.room === undefined) { st.room = mk(VW, VH); if (st.room) { try { drawRoom(st.room.getContext('2d')); } catch (e) { st.room = null; } } }
      if (st.room) ctx.drawImage(st.room, 0, 0, VW, VH); else drawRoom(ctx);
    }
    // 점묘(디더링)로 단계가 지는 어둠·빛: fn(x,y) = 0..1 세기. 한 번 만들어 기억해 둔다
    function dith(key, w, h, rgb, maxA, fn) {
      if (key in st.dith) return st.dith[key];
      let c = mk(w, h);
      if (c) {
        try {
          const g2 = c.getContext('2d'), im = g2.createImageData(w, h), d = im.data, LV = 4;
          for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
            const lv = Math.min(LV, Math.floor(clamp(fn(x, y), 0, 1) * LV + BAYER[(y & 3) * 4 + (x & 3)] / 16));
            d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = Math.round(lv / LV * maxA * 255);
          }
          g2.putImageData(im, 0, 0);
        } catch (e) { c = null; }
      }
      const n = Object.keys(st.dith).length; if (n > 24) st.dith = {};
      return (st.dith[key] = c);
    }
    // 방의 어둠. lit = null(등잔 하나의 은은한 어둠, cy = 빛의 가운데 높이) 또는 { x, rx }(어둠 방식: 불빛이 닿는 자리들의 가운데와 반지름 — 그 밖은 단계가 지며 어두워진다)
    function gloom(lit, cy) {
      const gx = lit ? Math.round(lit.x) : CX, rx = lit ? Math.round(lit.rx) : 0;
      const c = dith('gl' + (lit ? gx + '_' + rx : 'n') + '_' + cy, VW, VH, [4, 5, 10], lit ? 0.88 : 0.62, (x, y) => {
        if (!lit) return (Math.hypot((x - CX) / 360, (y - cy) / 215) - 0.5) / 0.62;
        return (Math.hypot((x - gx) / rx, (y - cy) / 112) - 0.95) / 0.5;
      });
      if (c) ctx.drawImage(c, 0, 0, VW, VH);
      else { ctx.fillStyle = 'rgba(4,5,10,' + (lit ? 0.45 : 0.18) + ')'; ctx.fillRect(0, 0, VW, VH); }
    }
    let checker;
    function veil(x, y, w, h) { // 불빛이 닿지 않는 자리: 성긴 점으로 덮는다
      if (checker === undefined) { checker = mk(64, 64); if (checker) { const g2 = checker.getContext('2d'); g2.fillStyle = 'rgba(4,5,10,.8)'; for (let j = 0; j < 64; j++) for (let i = (j & 1); i < 64; i += 2) g2.fillRect(i, j, 1, 1); } }
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      if (!checker) { ctx.fillStyle = 'rgba(4,5,10,.45)'; ctx.fillRect(x, y, w, h); return; }
      ctx.fillStyle = 'rgba(4,5,10,.25)'; ctx.fillRect(x, y, w, h);
      for (let j = 0; j < h; j += 62) for (let i = 0; i < w; i += 62) { const ww = Math.min(62, w - i), hh = Math.min(62, h - j); ctx.drawImage(checker, (x + i) & 1, (y + j) & 1, ww, hh, x + i, y + j, ww, hh); }
    }
    function rain() {
      const t = X.real / 1000;
      WIN.forEach((w, k) => {
        for (let i = 0; i < 16; i++) {
          const col = Math.floor(rnd(i, 40 + k) * 9), x = w[0] + col * 9 + 1 + Math.floor(rnd(i, 50 + k) * 7), sp = 60 + rnd(i, 60) * 50;
          const y = w[1] + Math.floor((t * sp + rnd(i, 70 + k) * w[3]) % (w[3] - 3));
          if (x < w[0] + w[2] - 1) px(x, y, 1, 3, C.rain);
        }
      });
    }
    function flame(x, y, on, tint) { // 불꽃 하나 (x = 가운데, y = 심지 높이)
      if (!on) { px(x, y - 2, 1, 2, '#1a1410'); return; }
      const f = Math.floor(X.real / 110 + x) % 4, lean = f === 1 ? -1 : f === 3 ? 1 : 0;
      px(x - 2, y - 6, 4, 6, tint || C.amber); px(x - 1 + lean, y - 9 - (f & 1), 2, 3, tint || C.amber); px(x - 1, y - 5, 2, 4, C.amberL); px(x - 1, y - 3, 2, 2, C.core);
    }
    function glow(x, y, k) { // 불 둘레의 호박빛
      const c = dith('glow', 150, 110, [232, 150, 50], 0.3, (i, j) => 1 - Math.hypot((i - 75) / 75, (j - 55) / 55) * 1.15);
      if (!c) return;
      ctx.globalAlpha = clamp((k == null ? 1 : k) * (0.82 + 0.18 * Math.sin(X.real / 170) * Math.sin(X.real / 53)), 0, 1);
      ctx.drawImage(c, x - 75, y - 55, 150, 110); ctx.globalAlpha = 1;
    }
    function lights(light) { // 등잔과 (어둠 방식이면) 불빛 수만큼 켜진 초
      const dark = !!light, now = dark ? Math.max(0, Math.round(Number(light.now) || 0)) : 1;
      if (dark) st.maxLight = Math.max(st.maxLight, now, 3);
      const lampOn = !dark || now > 0;
      if (dark) lampStand(ctx);                                                                      // 어둠 위에 다시 그려 불만 떠 보이지 않게
      if (lampOn) glow(LAMP.x, LAMP.y - 30, dark ? 0.55 + 0.1 * Math.min(4, now) : 1);
      flame(LAMP.x, LAMP.y - 26, lampOn);
      if (!dark) return;
      const n = Math.min(6, st.maxLight), burn = Number(light.burnIn);
      for (let i = 0; i < n; i++) {
        const x = 440 + i * 11, y = 98 - (i & 1) * 3, on = i < now, last = on && i === now - 1 && burn > 0;
        const hgt = on ? (last ? clamp(3 + burn * 2, 4, 12) : 12) : 3;                                // 곧 꺼질 초는 짧다
        px(x - 3, y, 7, 1, 'rgba(0,0,0,.35)'); px(x - 2, y - hgt, 4, hgt, C.paperL); px(x + 1, y - hgt, 1, hgt, C.paperD); px(x - 2, y - hgt, 4, 1, '#efe2bd');
        if (!on) { px(x - 3, y - 1, 6, 1, C.paperD); px(x, y - hgt - 2, 1, 2, '#1a1410'); }
        else { if (i % 2 === 0) glow(x, y - hgt - 4, 0.35); flame(x, y - hgt - 1, true); }
      }
    }

    /* ================= 판주 ================= */
    function say(kind, asToast) {
      const dl = dealerOf(), list = dl.lines && dl.lines[kind];
      if (!Array.isArray(list) || !list.length) return;
      const text = String(list[X.rand(0, list.length - 1)] || ''); if (!text) return;
      if (asToast) X.toast((dl.name || '판주') + ': ' + text, dl.color || C.amber);
      else st.line = { text, t: X.real, ms: 1900 + Math.min(1600, text.length * 55) };
    }
    X.on('battleStart', () => { st.line = null; st.maxLight = 0; st.hitT = 0; if (isTable()) say('start'); });
    X.on('damage', (e) => { if (!isTable() || !e.target || !(e.amount > 0) || group(e.target) !== 'P') return; if (X.real - st.hitT > 5000 && Math.random() < 0.6) { st.hitT = X.real; say('hit'); } });
    X.on('unitDied', (e) => { if (isTable() && e.unit && e.unit.side === 'enemy') say('hurt'); });
    X.on('cardPlayed', (e) => { if (isTable() && e.unit && e.unit.side === 'enemy') st.sleeveT = X.real; });
    X.on('battleEnd', (e) => { const d = duelDef(); if (d && d.view === 'table') say(e.win ? 'lose' : 'win', true); });
    // 탈을 쓴 판주. lean = 0..1 (몸을 기울여 다가온 정도)
    function drawDealer(lean) {
      const dl = dealerOf(), tint = dl.color || C.amber, t = X.real;
      const by = Math.round(Math.sin(t / 1400) * 1.2), bx = Math.round(Math.sin(t / 2300));
      const sp = X.sprite(dl.sprite);
      const play = clamp(1 - (t - st.sleeveT) / 420, 0, 1), reach = Math.round(Math.sin(play * Math.PI) * 9);
      const sleeves = () => { // 탁자 위에 얹은 두 소매 (상대가 카드를 낼 때 오른 소매가 앞으로 나온다)
        [[-1, 0], [1, reach]].forEach(q => {
          const sx = CX + q[0] * 56 - 17 - (q[0] > 0 ? Math.round(q[1] * 0.8) : 0), sy = 73 + q[1];
          px(sx + 3, sy + 12, 30, 2, 'rgba(0,0,0,.4)'); px(sx + 4, sy - 3, 26, 5, C.ink2); px(sx, sy + 1, 34, 11, C.ink2); px(sx + 2, sy + 12, 30, 1, C.ink2);
          px(sx + (q[0] < 0 ? 28 : 3), sy + 3, 3, 8, '#23283b'); px(sx + (q[0] < 0 ? 6 : 14), sy + 4, 12, 1, '#161a26'); px(sx + (q[0] < 0 ? 10 : 12), sy + 8, 12, 1, '#161a26');
        });
      };
      if (sp) { // 그림을 고른 판주
        const k = Math.max(1, Math.floor(Math.min(120 / sp.w, 76 / sp.h))) * (lean > 0.5 ? 1.25 : 1);
        CE.drawSprite(ctx, sp, CX - sp.w * k / 2 + bx, FAR_Y + 4 - sp.h * k + by + Math.round(lean * 8), k, false, CE.animFrame(sp, X.now));
        sleeves(); return;
      }
      ctx.save();
      const k = 1 + lean * 0.3, y0 = 30 + by + Math.round(lean * 8), robe = lean > 0.5 ? '#141826' : C.ink2, hat = lean > 0.5 ? '#161a28' : C.ink, hatL = lean > 0.5 ? '#2a3046' : '#1d2233';
      ctx.translate(CX + bx, y0); ctx.scale(k, k);
      const r = (x, y, w, h, col) => px(x, y, w, h, col);
      // 도포 입은 몸
      r(-20, 31, 40, 4, robe); r(-33, 34, 66, 4, robe); r(-44, 37, 88, 5, robe); r(-52, 41, 104, 16, robe);
      r(-33, 34, 14, 1, '#3a2c1e'); r(-44, 37, 11, 1, '#3a2c1e'); r(-52, 41, 8, 1, '#3a2c1e');       // 등잔 쪽 어깨에 걸린 빛
      for (let i = 0; i < 6; i++) { r(-7 + i, 33 + i * 2, 2, 2, '#6f7486'); r(5 - i, 33 + i * 2, 2, 2, '#4a4f63'); } // 동정
      r(-30, 46, 1, 11, '#161a26'); r(24, 44, 1, 13, '#161a26');
      // 갓끈
      for (let i = 0; i < 9; i++) { r(-17 - (i > 5 ? i - 5 : 0), 3 + i * 4, 1, 2, i & 1 ? '#6b4a22' : '#2e2118'); r(16 + (i > 5 ? i - 5 : 0), 3 + i * 4, 1, 2, i & 1 ? '#6b4a22' : '#2e2118'); }
      // 나무 탈
      r(-10, 0, 20, 2, C.mask); r(-12, 2, 24, 3, C.mask); r(-13, 5, 26, 15, C.mask); r(-12, 20, 24, 4, C.mask);
      r(-13, 5, 4, 15, C.maskL); r(-12, 2, 4, 3, C.maskL); r(-12, 20, 3, 4, C.maskL); r(9, 5, 4, 15, C.maskD); r(8, 2, 4, 3, C.maskD); r(9, 20, 3, 4, C.maskD);
      r(-8, 3, 16, 1, C.maskD); r(-6, 5, 12, 1, C.maskD);                                              // 이마 주름
      r(-10, 9, 8, 1, C.maskD); r(-11, 10, 2, 1, C.maskD); r(2, 9, 8, 1, C.maskD); r(9, 10, 2, 1, C.maskD); // 눈썹
      r(-10, 12, 8, 2, C.ink); r(-11, 13, 1, 2, C.ink); r(-2, 13, 1, 1, C.ink); r(2, 12, 8, 2, C.ink); r(10, 13, 1, 2, C.ink); r(1, 13, 1, 1, C.ink); // 웃는 눈구멍
      r(-1, 10, 3, 9, C.maskL); r(2, 11, 1, 8, C.maskD); r(-3, 19, 7, 2, C.maskL); r(-3, 21, 7, 1, C.maskD); // 코
      r(-11, 16, 1, 5, C.maskD); r(-10, 20, 1, 2, C.maskD); r(10, 16, 1, 5, C.maskD); r(9, 20, 1, 2, C.maskD); // 볼 주름
      r(-10, 24, 20, 2, C.ink); r(-11, 23, 2, 1, C.ink); r(9, 23, 2, 1, C.ink);                         // 벌어진 입
      r(-9, 26, 18, 4, C.mask); r(-9, 26, 3, 4, C.maskL); r(6, 26, 3, 4, C.maskD); r(-6, 30, 12, 3, C.mask); r(-6, 30, 2, 3, C.maskL); r(4, 30, 2, 3, C.maskD); r(-4, 28, 8, 1, C.maskD); // 따로 노는 턱
      // 눈구멍에 비친 등잔불 (가끔 깜빡인다)
      const blink = (t % 5300) < 150 || (t % 13100) < 110, fl = Math.floor(t / 130) % 3;
      if (!blink) { r(-7 + (fl === 1 ? 1 : 0), 12, 2, 1, tint); r(5 + (fl === 1 ? 1 : 0), 12, 2, 1, tint); if (fl !== 2) { r(-6, 12, 1, 1, C.core); r(6, 12, 1, 1, C.core); } }
      // 갓
      r(-9, -17, 18, 15, hat); r(-9, -17, 1, 15, hatL); r(-8, -17, 16, 1, hatL); r(-9, -4, 18, 2, '#262c40');
      r(-27, -3, 54, 1, hat); r(-35, -2, 70, 2, hat); r(-31, 0, 62, 1, hat); r(-35, -2, 30, 1, hatL); r(-22, 1, 44, 1, 'rgba(7,8,13,.55)');
      ctx.restore();
      sleeves();
    }
    function subtitle() { // 판주의 한마디: 탈 옆의 종이 쪽지
      const l = st.line; if (!l) return;
      const age = X.real - l.t; if (age > l.ms) { st.line = null; return; }
      const dl = dealerOf(), m = T.measure(l.text, { maxW: 200 }), w = m.w + 16, h = m.h + 18, x = CX + 46, y = 37;
      ctx.globalAlpha = clamp(Math.min(age / 160, (l.ms - age) / 260), 0, 1);
      px(x - 1, y - 1, w + 2, h + 2, C.ink); px(x, y, w, h, '#1a1712'); px(x, y, w, 1, dl.color || C.amber); px(x - 5, y + 9, 5, 1, C.ink); px(x - 4, y + 10, 4, 3, '#1a1712'); px(x - 5, y + 13, 5, 1, C.ink);
      T.draw(ctx, dl.name || '판주', x + 8, y + 3, { color: dl.color || C.amber, size: 10 });
      T.draw(ctx, l.text, x + 8, y + 16, { color: '#efe2bd', maxW: 200 });
      ctx.globalAlpha = 1;
    }

    /* ================= 대전: 자리 ================= */
    function lay() {
      const bot = Math.max(170, VH - X.handH() - 30), s = clamp((bot - 100) / 114, 0.6, 1.15);
      const three = G.units.some(u => u.alive && u.y !== 1) || G.traps.some(t => t.y !== 1) || ['P', 'E'].some(sd => !X.duelFree(sd, true).length) || M.three();
      return { bot, s, three, padN: clamp(bot - 6 - Math.round(58 * s) - (94 + Math.round(46 * s)) - 3, 0, 7) }; // padN: 가까운 줄 패 위로 눌리는 여유 (먼 줄 패와 겹치지 않게)
    }
    // 자리 하나의 패가 놓이는 네모. cx = 가운데, far = 먼 쪽(상대) 줄
    function slot(x, y, L) {
      if (x < 0 || x >= AW || y < 0 || y >= AH) return null;
      L = L || lay();
      const far = x >= HALF, col = COL[far ? x - HALF : HALF - 1 - x], pitch = far ? 52 : 64, s = L.s;
      let w, h, cx = CX + (col - 1.5) * pitch, top;
      if (!L.three) {
        if (y !== 1) return null;
        w = far ? 36 : 46; h = Math.round((far ? 46 : 58) * s); top = far ? 94 : L.bot - 6 - h;
      } else {
        w = far ? 32 : 38; h = Math.round((far ? 42 : 46) * s); cx += (y - 1) * (far ? 12 : 13);        // 뒤 줄 패는 앞 줄 패에 겹쳐 위쪽(체력)과 옆만 보인다
        top = far ? 84 + Math.round(y * 8 * s) : L.bot - 4 - h - Math.round((2 - y) * 8 * s);
      }
      return { x: Math.round(cx - w / 2), y: top, w, h, cx: Math.round(cx), far, mini: L.three, pitch };
    }
    const th0 = X.tileHook;
    X.tileHook = function (mx, my) {
      if (!isTable()) return th0 ? th0.apply(this, arguments) : undefined;
      const L = lay();
      for (let y = AH - 1; y >= 0; y--) for (let x = 0; x < AW; x++) { // 앞줄(나중에 그린 것)부터 찾는다
        const s = slot(x, y, L); if (!s) continue;
        if (s.mini ? (mx >= s.x - 1 && mx < s.x + s.w + 1 && my >= s.y - 1 && my < s.y + s.h + 1) : (mx >= s.cx - s.pitch / 2 && mx < s.cx + s.pitch / 2 && my >= s.y - (s.far ? 12 : L.padN) && my < s.y + s.h + (s.far ? 2 : 3))) return { x, y };
      }
      return null;
    };
    const dp0 = X.duelPos;
    X.duelPos = function (x, y) { // 예상 피해 쪽지가 패의 윗부분에 걸리도록 (battle.js 는 여기서 50 위에 쪽지를 그린다)
      if (!isTable()) return dp0 ? dp0.apply(this, arguments) : [0, 0];
      const L = lay(), s = slot(x, y, L) || slot(x, 1, L) || { cx: CX, y: 100, mini: false };
      return [s.cx - V.TW / 2, s.y + (s.mini ? 38 : 52)];
    };

    /* ================= 대전: 그리기 ================= */
    function terrainMat(tr, s) { // 자리 밑에 깔린 지형. 재질(돌·나무·늪·불)은 정해진 색으로 그리고, 지형의 색(tr.color)은 테두리의 강조로만 쓴다
      const m = s.mini ? 3 : 6, x = s.x - m, y = s.y - 3, w = s.w + m * 2, h = s.h + (s.mini ? 5 : 9), t = X.real, ac = tr.color || '#c8cce0';
      const studs = () => { [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]].forEach(q => px(q[0], q[1], 2, 2, ac)); };
      if (tr.id === 'high') { // 고지: 돌 받침대 (패가 살짝 높이 놓인다)
        px(x + 1, y + h, w, 2, 'rgba(0,0,0,.45)');
        px(x, y + h - 9, w, 9, '#3d3832'); px(x, y + h - 2, w, 2, '#2a2622'); for (let i = 5; i < w - 3; i += 9) px(x + i, y + h - 8, 1, 6, '#2a2622');
        px(x, y - 4, w, h - 5, '#6a6258'); px(x, y - 4, w, 1, '#8a8174'); px(x, y - 4, 1, h - 5, '#8a8174'); px(x + 2, y + h - 11, w - 4, 1, ac);
      } else if (tr.id === 'cover') { // 엄폐: 양옆에 세운 낮은 병풍
        px(x + 2, y + 3, w - 4, h - 3, 'rgba(0,0,0,.3)');
        px(x + 3, y - 9, w - 6, 8, C.ink); px(x + 4, y - 8, w - 8, 6, C.w2); for (let i = 5; i < w - 9; i += 7) px(x + i, y - 7, 5, 4, '#9c8a63'); px(x + 4, y - 8, w - 8, 1, ac);
        [x - 2, x + w - 4].forEach(qx => { px(qx - 1, y - 8, 8, h + 5, C.ink); px(qx, y - 7, 6, h + 3, C.w2); px(qx + 1, y - 6, 4, h + 1, '#9c8a63'); px(qx + 1, y - 6 + Math.round(h / 3), 4, 1, C.w2); px(qx + 1, y - 6 + Math.round(h * 2 / 3), 4, 1, C.w2); px(qx + 1, y - 6, 4, 1, ac); });
      } else if (tr.id === 'mire') { // 늪: 얼룩진 물웅덩이와 방울
        px(x + 2, y + 1, w - 4, h - 1, '#1c2418'); px(x, y + 4, w, h - 7, '#1c2418'); px(x + 2, y + 3, w - 4, h - 5, '#2d3a26'); px(x + 5, y + 6, w - 12, h - 12, '#374a2d');
        for (let i = 0; i < 6; i++) { const ph = (t / 1100 + rnd(i, s.x)) % 1, bx = x + 3 + Math.floor(rnd(i, s.x + 3) * (w - 8)), by = y + h - 4 - Math.floor(rnd(i, s.x + 5) * (i < 3 ? 6 : h - 8)); px(bx, by - Math.floor(ph * 3), ph > 0.8 ? 3 : 2, ph > 0.8 ? 1 : 2, ph > 0.8 ? ac : '#51683f'); }
        px(x + 3, y + h - 1, w - 6, 1, ac);
      } else if (tr.id === 'fire') { // 불길: 그을린 자리 둘레로 불이 일렁인다
        px(x, y + 2, w, h - 2, '#170b07'); px(x + 2, y + 4, w - 4, h - 6, '#3a160c');
        const tongue = (fx, fy, k) => { const f = Math.floor(t / 90 + k * 1.7) % 5, hh = 3 + ((f * 3 + k) % 5); px(fx, fy - hh, 2, hh, '#d0481f'); px(fx, fy - Math.max(1, hh - 2), 2, Math.max(1, hh - 2), C.amber); if (hh > 4) px(fx, fy - 2, 1, 2, C.core); };
        for (let i = 0; i < w - 2; i += 3) tongue(x + 1 + i, y + h, i);
        for (let j = 8; j < h - 4; j += 6) { tongue(x, y + j, j); tongue(x + w - 2, y + j, j + 3); }
      } else if (tr.id === 'altar') { // 제단: 돌판과 네 귀퉁이 향불
        px(x + 1, y + h, w, 2, 'rgba(0,0,0,.45)'); px(x, y, w, h, '#3f3b3a'); px(x + 1, y + 1, w - 2, h - 2, '#5b5654'); px(x + 1, y + 1, w - 2, 1, '#77706a'); box(x + 3, y + 3, w - 6, h - 6, ac);
        const on = Math.floor(t / 300) % 2; [[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + h - 3], [x + w - 3, y + h - 3]].forEach((q, i) => px(q[0], q[1], 2, 2, (i + on) % 2 ? C.amber : C.core));
      } else { px(x, y, w, h, CE.shade(ac, 0.3)); box(x, y, w, h, CE.shade(ac, 0.7)); studs(); } // 모르는 지형: 색 깔개
    }
    function hiBox(c, s) { // 강조 칸: 패 둘레의 색 테두리 (duel.js hiBox 와 같은 뜻)
      const x = s.x - 4, y = s.y - 4, w = s.w + 8, h = s.h + 8;
      if (c.warn) px(x, y, w, h, 'rgba(255,150,60,.3)');
      if (c.reach) { px(x, y, w, h, 'rgba(88,199,255,' + (c.reach.ok ? (c.reach.soft ? 0.14 : 0.26) : 0.07) + ')'); box(x, y, w, h, c.reach.soft ? 'rgba(88,199,255,.6)' : '#58c7ff', 2); }
      if (c.tele) {
        const tl = c.tele, last = tl.left <= 1, pulse = last ? 0.5 + 0.5 * Math.sin(X.real / 130) : 0;
        px(x, y, w, h, 'rgba(255,70,70,' + (0.12 + (last ? 0.16 : 0) + pulse * 0.12) + ')'); box(x, y, w, h, 'rgba(255,90,90,' + (last ? 1 : 0.65) + ')', last ? 2 : 1);
      }
      if (c.area) { px(x, y, w, h, 'rgba(255,140,40,' + (c.area.soft ? 0.24 : 0.42) + ')'); box(x, y, w, h, '#ffe27a', 2); }
    }
    function cardBack(x, y, w, h) { // 뒤집힌 패 (어둠 속이라 보이지 않는 상대)
      px(x - 1, y - 1, w + 2, h + 2, C.ink); px(x, y, w, h, '#2b2238'); box(x + 1, y + 1, w - 2, h - 2, '#5a4a6e');
      for (let j = 4; j < h - 5; j += 4) for (let i = 4 + ((j >> 2) & 1) * 2; i < w - 5; i += 4) px(x + i, y + j, 2, 2, '#3c3150');
      const mx = x + (w >> 1), my = y + (h >> 1); px(mx - 1, my - 4, 2, 8, C.ember); px(mx - 4, my - 1, 8, 2, C.ember); px(mx - 1, my - 1, 2, 2, C.amberL);
    }
    // 패 하나. labels 에 "어둠을 덮은 뒤 위에 그릴 것"(예고)을 모아 둔다
    function drawU(u, s0, L, labels) {
      const B = G.battle, since = X.now - u.atkT, fwd = s0.far ? 1 : -1, hero = u === G.player, mini = s0.mini, hid = u.side === 'enemy' && M.hidden(u);
      const tr = M.terrain(u.x, u.y);
      let x = s0.x, y = s0.y - (tr && tr.id === 'high' ? 4 : 0), w = s0.w, h = s0.h;
      if (hero && !mini) { x -= 3; w += 6; y -= 6; h += 6; }                                          // 주인공 패는 살짝 크다
      let oy = 0, ox = 0;
      if (since >= 0 && since < 200) oy += fwd * Math.sin(since / 200 * Math.PI) * (mini ? 5 : 10);    // 카드를 낼 때 패를 앞으로 내민다
      else if (u.bump && X.now - u.bump.t < 160) oy += fwd * Math.sin((X.now - u.bump.t) / 160 * Math.PI) * 5;
      if (X.now - u.flashT < 140) { oy -= fwd * 3; ox = (Math.floor(X.now / 35) & 1) ? 2 : -2; }      // 맞으면 움찔
      x = Math.round(x + ox); y = Math.round(y + oy);
      const cx = x + (w >> 1), lift = since >= 0 && since < 200 ? 3 : 1;
      px(x + 2, y + h, w - 1, lift + 1, 'rgba(0,0,0,.45)');                                           // 탁자에 진 그림자
      if (B && B.focus === u) box(x - 3, y - 3, w + 6, h + 6, '#ff5a5a', 2);
      u._top = y;
      if (hid) { cardBack(x, y, w, h); return; }
      if (u.spawnT && X.now - u.spawnT < 300) ctx.globalAlpha = (X.now - u.spawnT) / 300;
      const bc = hero ? C.amber : u.side === 'enemy' ? C.red : u.summoned ? '#58a7d0' : C.teal;
      px(x - 1, y - 1, w + 2, h + 2, C.ink); px(x, y, w, h, bc); px(x, y, w, 1, CE.shade(bc, 1.3)); px(x, y + h - 1, w, 1, CE.shade(bc, 0.6));
      const hpH = mini ? 8 : 9, ay = mini ? y + 1 : y + 2, ah = mini ? h - 2 : h - 4 - hpH;            // 그림 칸. 큰 패는 체력이 아래, 작은 패는 위(그림 위에 얹힌다 — 앞 줄 패에 가려도 보이게)
      px(x + 2, ay, w - 4, ah, '#141826'); px(x + 2, ay, w - 4, 2, '#1e2538'); px(x + 2, ay + ah - 3, w - 4, 3, '#0e111b');
      // 캐릭터 그림: 틀 위로 조금 솟아도 된다 (말처럼 서 있는 느낌)
      const atk = X.sprite(u.def.attackSprite);
      let sp = X.sprite(u.def.sprite), f = sp ? CE.animFrame(sp, X.now) : 0;
      if (atk && since >= 0 && since < 330) { sp = atk; f = Math.min(CE.frameCount(atk) - 1, Math.floor(since / (330 / CE.frameCount(atk)))); }
      const w0 = sp ? sp.w : 16, h0 = sp ? sp.h : 22, sc = Math.max(1, Math.floor(Math.min((w - 4) / w0, (ah - 1 + (mini ? 0 : 12)) / h0) * (Number(u.def.scale) || 1) * 2 + 0.001) / 2), sw = Math.round(w0 * sc), sh = Math.round(h0 * sc); // 반 단계(1.5배·2.5배)까지 쓴다 — 속 해상도가 높아 뭉개지지 않는다
      const sx = Math.round(cx - sw / 2), sy = ay + ah - 1 - sh;
      u._top = Math.min(y, sy);
      if (sp) CE.drawSprite(ctx, sp, sx, sy, sc, false, f);
      else if (u.spawner && u.spo && !mini) CE.drawSpawner(ctx, u.spo.style, u.spo.color, cx - 16, ay + ah - 33, X.now);
      else px(sx, sy, sw, sh, u.side === 'enemy' ? '#d9534f' : '#5bc0de');
      ctx.globalAlpha = 1;
      if (X.now - u.flashT < 110) { px(x, y, w, h, 'rgba(255,255,255,.5)'); px(sx, Math.min(sy, y), sw, Math.max(0, y - sy), 'rgba(255,255,255,.5)'); }
      // 체력
      const it = u.intent, showIt = !!(it && S.showIntent !== false && B && (B.turn === 'player' || it.tele) && u.side === 'enemy');
      const itLab = !showIt ? '' : it.stun ? '기절' : it.custom ? it.custom : it.def ? (it.dmg ? String(it.dmg) : '!') + (it.tele ? (mini ? ' ' : ' ⏳') + it.left : '') : '…';
      const tagW = mini && showIt ? Math.min(w - 14, Math.max(9, T.measure(itLab, { size: 9 }).w + 3)) : 0;   // 작은 패는 예고를 체력 띠 오른쪽 끝에 적는다
      const hy = mini ? y + 1 : y + h - 1 - hpH, hw = w - 4 - tagW;
      px(x + 1, hy, w - 2, hpH, C.ink);
      if (!u.invul) {
        px(x + 2, hy + 1, Math.max(0, Math.round(hw * clamp(u.hp / u.maxHp, 0, 1))), hpH - 2, u.side === 'enemy' ? '#c2463f' : u.summoned ? '#3f9bd0' : '#3fae55');
        T.draw(ctx, mini ? String(u.hp) : u.hp + '/' + u.maxHp, x + 2 + hw / 2, hy - (mini ? 3 : 2), { align: 'center', size: 9, color: '#ffffff', shadow: '#000000', fitW: hw });
      }
      // 방어
      if (u.block) { const bx = x - 6, by2 = mini ? y + h - 11 : y + h - 14; px(bx - 1, by2 - 1, 14, 13, C.ink); px(bx, by2, 12, 11, '#3b79c9'); px(bx, by2, 12, 1, '#7fb2ee'); T.draw(ctx, String(u.block), bx + 6, by2 - 1, { color: '#ffffff', align: 'center', size: 9, fitW: 11 }); }
      // 걸린 기믹: 패 왼쪽에 세로로
      let n = 0; const maxN = mini ? 1 : Math.max(1, Math.floor((h - 16) / 12));
      for (const id in u.st) {
        const d = CE.byId(P.statuses, id); if (!d || d.hide) continue;
        if (n >= maxN) { T.draw(ctx, '+', x - 7, y + n * 12 - 3, { color: '#d7a8ff', size: 9, shadow: '#000000' }); break; }
        const isp = X.sprite(d.icon), ix = x - 12, iy = y + 1 + n * 12;
        px(ix - 1, iy - 1, 12, 12, C.ink);
        if (isp) ctx.drawImage(CE.spriteCanvas(isp), ix, iy, 10, 10); else px(ix, iy, 10, 10, '#a66bd6');
        T.draw(ctx, String(u.st[id]), ix + 6, iy + 2, { color: '#ffffff', size: 9, shadow: '#000000' }); n++;
      }
      if (u.summoned && u.life > 0) T.draw(ctx, u.life + '턴', x + w - 3, mini ? y + h - 11 : y + 2, { color: '#bfe9ff', align: 'right', size: 9, shadow: '#000000' });
      // 유혹: 패 오른쪽의 분홍 실과 눈금
      const ch = M.charm(u);
      if (ch && Number(ch.will) > 0) {
        const will = Math.round(Number(ch.will)), now = clamp(Math.round(Number(ch.now) || 0), 0, will), gx = x + w + 2, top = y + 7, len = h - 9, full = now >= will && Math.floor(X.real / 200) % 2;
        px(gx + 1, top, 1, len, '#6b3a4d');
        if (will <= 8) { const step = Math.max(3, Math.min(6, Math.floor(len / will))); for (let i = 0; i < will; i++) { const py = y + h - 3 - (i + 1) * step + 1; px(gx, py, 3, step - 1, i < now ? (full ? '#ffd0e0' : C.pink) : '#3a2430'); } }
        else { const fh = Math.round(len * now / will); px(gx, top, 3, len, '#3a2430'); px(gx, top + len - fh, 3, fh, full ? '#ffd0e0' : C.pink); }
        const hc = now > 0 ? (full ? '#ffd0e0' : C.pink) : '#6b3a4d'; px(gx - 1, y, 2, 2, hc); px(gx + 2, y, 2, 2, hc); px(gx - 1, y + 2, 5, 1, hc); px(gx, y + 3, 3, 1, hc); px(gx + 1, y + 4, 1, 1, hc); // 작은 하트
        const hot = mouse.tile && mouse.tile.x === u.x && mouse.tile.y === u.y, tc = M.on('tempt'), ask = tc && tc.bribe && (hot || (B && B.bribing)) && X.bribeCost; // 매수할 때는 값도 보인다
        if (now > 0 || hot || ask) labels.push(() => {
          const lab = now + '/' + will + (ask ? ' 금' + X.bribeCost(u) : ''), lw = T.measure(lab, { size: 9 }).w + 4, lx = mini ? x + 1 : x + 1, ly = mini ? y + h - 12 : y + h + 1;
          X.panel(lx, ly, lw, 11, 'rgba(30,12,22,.9)'); T.draw(ctx, lab, lx + 2, ly, { color: '#ffc0d6', size: 9 });
        });
      }
      // 상대가 다음에 할 행동
      if (showIt) labels.push(() => {
        const isp = it.def && X.sprite(it.def.art), hot = it.tele && it.left <= 1;
        const col = it.tele ? (hot && Math.floor(X.real / 220) % 2 ? 'rgba(170,20,20,.95)' : 'rgba(110,16,16,.92)') : 'rgba(20,12,12,.88)', tc = it.tele ? '#ffffff' : it.dmg ? '#ff8d8d' : '#ffd75e';
        if (mini) { px(x + w - 2 - tagW, hy, tagW + 1, hpH, it.tele ? col : '#1c0f0f'); T.draw(ctx, itLab, x + w - 1 - tagW / 2, hy - 3, { color: tc, align: 'center', size: 9, fitW: tagW }); return; }
        const iy = Math.round(u._top - 15 + Math.sin(X.now / 300 + u.uid) * 1.5), lw = Math.max(24, T.measure(itLab, {}).w + (isp ? 18 : 8)), lx = Math.round(cx - lw / 2);
        X.panel(lx, iy, lw, 13, col);
        if (isp) ctx.drawImage(CE.spriteCanvas(isp), lx + 1, iy + 1, 11, 11);
        T.draw(ctx, itLab, lx + (isp ? 13 : 0) + (lw - (isp ? 13 : 0)) / 2, iy, { color: tc, align: 'center' });
      });
    }
    // 판주의 속삭임: 판이 어두워지고 판주가 몸을 기울여 다가온다. 제안 쪽지와 수락·거절
    function whisper() {
      const B = G.battle, of = B && B.offer; if (!of) return;
      const txt = (v) => v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(txt).filter(Boolean).join(', ') : typeof v === 'object' ? String(v.text || v.label || v.name || v.desc || '') : String(v);
      const dl = dealerOf(), col = dl.color || C.amber, w = 312, x = CX - w / 2, gain = txt(of.gain), cost = txt(of.cost), title = txt(of.title) || '거래를 하겠나';
      const th = T.measure(title, { maxW: w - 28 }).h, gh = gain ? T.measure('얻는 것  ' + gain, { maxW: w - 28 }).h : 0, chh = cost ? T.measure('치르는 것  ' + cost, { maxW: w - 28 }).h : 0;
      const h = 24 + th + 5 + gh + chh + 32, y = 94;
      ctx.fillStyle = 'rgba(4,5,10,.62)'; ctx.fillRect(0, 0, VW, VH);
      X.zone(0, 0, VW, VH, () => {});                                                                 // 창 뒤의 단추는 눌리지 않는다
      drawDealer(1);
      px(x + 3, y + 4, w, h, 'rgba(0,0,0,.5)'); px(x - 1, y - 1, w + 2, h + 2, C.ink); px(x, y, w, h, '#1a1712'); box(x + 2, y + 2, w - 4, h - 4, '#3a3226'); px(x, y, w, 2, col);
      T.draw(ctx, (dl.name || '판주') + '가 몸을 기울여 속삭인다…', CX, y + 7, { color: col, align: 'center', size: 10 });
      let ty = y + 23;
      T.draw(ctx, title, x + 14, ty, { color: '#efe2bd', maxW: w - 28 }); ty += th + 5;
      if (gain) { T.draw(ctx, [{ t: '얻는 것  ', color: '#7dff8a' }, { t: gain, color: '#dfe6d2' }], x + 14, ty, { maxW: w - 28 }); ty += gh; }
      if (cost) { T.draw(ctx, [{ t: '치르는 것  ', color: '#ff8d8d' }, { t: cost, color: '#e6d2d2' }], x + 14, ty, { maxW: w - 28 }); ty += chh; }
      const can = of.canRefuse !== false, by = y + h - 27, call = (fn) => () => { try { if (typeof fn === 'function') fn.call(of); } catch (e) { X.fail('탁자: 제안', e); } };
      X.button(x + 14, by, 136, 20, '받아들인다', call(of.accept), { color: C.amberL });
      X.button(x + w - 150, by, 136, 20, can ? '거절한다' + (of.refuseCost ? ' (정신력 -' + of.refuseCost + ')' : '') : '거절 못 함 (정신력 부족)', call(of.refuse), { off: !can, color: '#aab0c8' });
      of._drawn = true;                                                                                // 이 프레임의 제안 창은 내가 그렸다
    }
    // modes.js 는 전투 HUD 맨 위에서 X.drawOffer 를 부른다 — 탁자 대전이면 그 자리에서 내 연출로 바꿔 그린다 (기본 창이 겹쳐 그려지지 않는다)
    const do0 = X.drawOffer;
    X.drawOffer = function () { if (isTable()) return whisper(); return do0 ? do0.apply(this, arguments) : undefined; };
    const dd0 = X.duelDraw;
    X.duelDraw = function () {
      if (!isTable()) return dd0 ? dd0.apply(this, arguments) : undefined;
      const d = duelDef() || {}, B = G.battle, L = lay(), hi = X.battleHi ? X.battleHi() : {}, light = M.light(), of = B && B.offer, labels = [];
      room(); rain(); if (!of) drawDealer(0); if (!light) lights(null);
      ctx.save();
      if (X.now < G.shakeT) ctx.translate(X.rand(-2, 2), X.rand(-2, 2));
      const t = mouse.tile, dim = [], tcfg = M.on('terrain'), canMove = !!(tcfg && !tcfg.off && B && B.turn === 'player' && !X.lock && !B.sel && !B.auto);
      for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
        const s = slot(x, y, L); if (!s) continue;
        const c = hi[x + ',' + y], tr = M.terrain(x, y), u = X.unitAt(x, y);
        if (tr) terrainMat(tr, s);
        else if (!u) { const m = s.mini ? 'rgba(255,214,150,.07)' : 'rgba(255,214,150,.13)'; px(s.x, s.y, 5, 1, m); px(s.x, s.y, 1, 5, m); px(s.x + s.w - 5, s.y, 5, 1, m); px(s.x + s.w - 1, s.y, 1, 5, m); px(s.x, s.y + s.h - 1, 5, 1, m); px(s.x, s.y + s.h - 5, 1, 5, m); px(s.x + s.w - 5, s.y + s.h - 1, 5, 1, m); px(s.x + s.w - 1, s.y + s.h - 5, 1, 5, m); } // 빈 자리 표시
        if (c && typeof c !== 'string') hiBox(c, s);
        const trap = G.traps.find(q => q.x === x && q.y === y);
        if (t && t.x === x && t.y === y && (c || u)) box(s.x - 3, s.y - 3, s.w + 6, s.h + 6, 'rgba(255,255,255,.6)');
        else if (t && t.x === x && t.y === y && canMove && x < HALF && !u && !trap) box(s.x - 1, s.y - 1, s.w + 2, s.h + 2, 'rgba(141,255,170,.85)'); // 지형 방식: 옮겨 갈 수 있는 빈 자리
        if (trap && X.trapVisible(trap)) X.drawStruct(trap, Math.round(s.cx - V.TW / 2), Math.round(s.y + s.h - 3 - V.TH));
        if (!M.lit(x, y) && (u || tr || trap)) dim.push(s);                                              // 어둠 속에 놓인 것은 성긴 점으로 덮는다
      }
      for (let y = 0; y < AH; y++) for (const u of G.units) { if (!u.alive || u.y !== y) continue; const s = slot(u.x, u.y, L); if (s) drawU(u, s, L, labels); }
      for (const a of G.anims) { // 이펙트: 맞는 패 위에
        const i = Math.floor((X.now - a.t) / a.ms); if (i < 0 || i >= a.frames.length) continue;
        for (const c of a.cells) { const s = slot(c[0], c[1], L); if (!s) continue; const z = Math.min(64, s.w + 16); ctx.drawImage(a.frames[i], Math.round(s.cx - z / 2), Math.round(s.y + s.h / 2 - z / 2), z, z); }
      }
      G.anims = G.anims.filter(a => X.now - a.t < a.frames.length * a.ms);
      dim.forEach(s => veil(s.x - 2, s.y - 2, s.w + 4, s.h + 4));
      ctx.restore();
      if (light) { // 어둠 방식: 빛이 닿는 자리들을 감싸는 둘레만 밝다. 불(등잔·초)은 어둠 위에 그려 제 빛을 낸다
        let x0 = 1e9, x1 = -1e9;
        for (let x = 0; x < AW; x++) { const s = M.lit(x, 1) ? slot(x, 1, L) : null; if (s) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x + s.w); } }
        gloom(x1 > x0 ? { x: (x0 + x1) / 2, rx: (x1 - x0) / 2 + 30 } : { x: CX, rx: 34 }, 150);
        lights(light);
      } else gloom(null, 150);
      // 어둠 위에 또렷이 보여야 하는 것들
      for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { // 예고 남은 턴 · 지형 이름
        const s = slot(x, y, L); if (!s) continue;
        const c = hi[x + ',' + y];
        if (c && c.tele) T.draw(ctx, c.tele.left <= 1 ? '!' : String(c.tele.left), s.x + s.w + 2, s.y + s.h - 12, { align: 'right', size: 11, color: c.tele.left <= 1 ? '#ffffff' : '#ffd0d0', shadow: '#000000' });
      }
      if (!of) labels.forEach(fn => fn());
      for (const f of G.floats) {
        const s = slot(f.x, f.y, L) || slot(f.x, 1, L) || { cx: CX, y: 100 }, k = (X.now - f.t) / 900;
        T.draw(ctx, f.text, s.cx, s.y + 4 - k * 22, { color: f.color, align: 'center', bold: true, shadow: '#000000' });
      }
      G.floats = G.floats.filter(f => X.now - f.t < 900);
      subtitle();
      if (of && typeof X.modeOverlay !== 'function') whisper();                                       // modes.js 없이 제안만 있을 때
      if (G.flash) { const k = 1 - (X.now - G.flash.t) / 180; if (k > 0) { ctx.globalAlpha = k * 0.35; ctx.fillStyle = G.flash.color; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; } else G.flash = null; }
      if (d.name) T.draw(ctx, d.name, CX, 2, { align: 'center', size: 10, color: (CE.ROOM_KINDS[d.rank === 'elite' ? 'elite' : d.rank === 'boss' ? 'boss' : 'battle'] || ['', '#c8cce0'])[1], shadow: '#000000' });
    };

    /* ================= 진행: 탁자 위에 펼친 길 지도 ================= */
    const runOf = () => (G.cg ? CE.byId(P.runs, G.cg.run) : null);
    const nodeOf = (r, id) => (r ? r.nodes.find(n => n.id === id) : null) || null;
    const hubTable = () => { const r = runOf(); return !!(r && !G.duel && !G.battle && (r.view === 'table' || G.cg.view === 'table')); };
    const duelsOf = (n) => (n.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean);
    const rankKey = (dd) => dd.some(q => q.rank === 'boss') ? 'boss' : dd.some(q => q.rank === 'elite') ? 'elite' : 'battle';
    const iconOf = (n) => n.kind === 'pick' ? 'pick' : n.kind === 'duel' ? rankKey(duelsOf(n)) : ICONS[n.kind] ? n.kind : 'event';
    const kindTag = (n) => {
      if (n.kind === 'duel' || n.kind === 'pick') { const rk = rankKey(duelsOf(n)); return n.kind === 'pick' ? ['상대 고르기', CE.ROOM_KINDS[rk][1]] : CE.ROOM_KINDS[rk]; }
      return { shop: CE.ROOM_KINDS.shop, rest: CE.ROOM_KINDS.rest, event: CE.ROOM_KINDS.event, win: ['끝', '#ffd75e'] }[n.kind] || CE.ROOM_KINDS[''];
    };
    const foeLine = (dd) => { const m = {}; (dd.foes || []).forEach(id => { const c = CE.byId(P.chars, id); if (c) m[c.name] = (m[c.name] || 0) + 1; }); return Object.keys(m).map(k => k + (m[k] > 1 ? ' ×' + m[k] : '')).join(', '); };
    const nodeInfo = (n) => {
      const dd = duelsOf(n);
      if (n.kind === 'duel') return dd.length > 1 ? (n.hide ? '누가 나올지 모른다' : dd.map(q => q.name).join(' / ') + ' 중 하나') : dd.length ? (n.hide ? '???' : foeLine(dd[0])) : '(대전이 정해지지 않음)';
      if (n.kind === 'pick') return dd.length + '명 가운데 골라 한 판';
      if (n.kind === 'shop') return '물건 ' + (n.goods || []).length + '가지' + (Number(n.healPrice) > 0 ? ' · 회복' : '') + (Number(n.removePrice) > 0 ? ' · 카드 없애기' : '');
      if (n.kind === 'rest') return '체력 ' + (Number(n.heal) || 30) + '% 회복';
      if (n.kind === 'event') return n.desc || '무슨 일이 생긴다';
      return '여기까지 오면 승리';
    };
    // 지금 고를 수 있는 것들 — duel.js 의 갈림길과 같은 차례 (숫자키 1..4 가 이 차례를 따른다)
    function options() {
      const cg = G.cg, r = runOf(), cur = nodeOf(r, cg.node);
      if (!cur) return [];
      if (cg.phase === 'go') return [{ n: cur, tag: kindTag(cur), name: cur.name || '?', info: nodeInfo(cur) }];
      if (cg.phase === 'pick') return duelsOf(cur).map(q => ({ tag: CE.ROOM_KINDS[q.rank === 'boss' ? 'boss' : q.rank === 'elite' ? 'elite' : 'battle'], name: q.name, info: foeLine(q), duel: q }));
      return (cur.next || []).map(id => nodeOf(r, id)).filter(Boolean).map(n => ({ n, tag: kindTag(n), name: n.name || '?', info: nodeInfo(n) }));
    }
    const press = (k) => { const f = X.scenes.field; if (f && f.key) f.key(k); };                      // 숫자키와 같은 길로 들어간다 (duel.js 의 갈림길 처리)
    // 칸마다 "출발에서 몇 걸음째인가"(가장 먼 길 기준)와 그 줄에서의 차례
    function mapLayout(r) {
      const key = r.id + '|' + r.nodes.map(n => n.id + '>' + (n.next || []).join(',')).join(';');
      if (st.mapKey === key) return st.map;
      const dep = {}, start = nodeOf(r, r.start) || r.nodes[0];
      if (start) dep[start.id] = 0;
      for (let pass = 0, ch = true; ch && pass < r.nodes.length + 1; pass++) { // 돌아오는 길이 있어도 끝나게 걸음 수를 칸 수로 막는다
        ch = false;
        r.nodes.forEach(n => { if (dep[n.id] == null) return; (n.next || []).forEach(id => { if (!nodeOf(r, id)) return; const v = dep[n.id] + 1; if (v < r.nodes.length && (dep[id] == null || dep[id] < v)) { dep[id] = v; ch = true; } }); });
      }
      const rows = [];
      r.nodes.forEach(n => { if (dep[n.id] != null) (rows[dep[n.id]] = rows[dep[n.id]] || []).push(n); });
      const pos = {};
      rows.forEach((row, dpt) => row.forEach((n, j) => { pos[n.id] = { d: dpt, u: 0.5 + (j - (row.length - 1) / 2) * Math.min(0.3, 0.8 / row.length) }; }));
      st.mapKey = key;
      return (st.map = { pos, depth: rows.length - 1 });
    }
    const MAP = { y0: 98, y1: 298, w0: 172, w1: 250, rows: 7 };                                        // 지도 종이: 위(먼 쪽) 폭의 절반 w0, 아래 w1
    function icon(name, x, y, col) { const b = ICONS[name] || ICONS.event; ctx.fillStyle = col; for (let j = 0; j < b.length; j++) for (let i = 0; i < b[j].length; i++) if (b[j][i] === '#') ctx.fillRect(x + i, y + j, 1, 1); }
    function disc(x, y, r, col) { for (let j = -r; j <= r; j++) { const hw = Math.round(Math.sqrt(r * r - j * j + r * 0.8)); px(x - hw, y + j, hw * 2 + 1, 1, col); } }
    function paper() {
      for (let y = MAP.y0; y < MAP.y1; y++) {
        const k = (y - MAP.y0) / (MAP.y1 - MAP.y0), hw = Math.round(MAP.w0 + (MAP.w1 - MAP.w0) * k), jag = Math.round(rnd(y, 3) * 2);
        px(CX - hw - jag, y, hw * 2 + jag * 2, 1, (y & 7) === 3 ? '#b09d73' : C.paper);
        px(CX - hw - jag, y, 2, 1, C.paperD); px(CX + hw + jag - 2, y, 2, 1, C.paperD);
      }
      px(CX - MAP.w0, MAP.y0, MAP.w0 * 2, 2, C.paperD); px(CX - MAP.w1, MAP.y1 - 2, MAP.w1 * 2, 2, C.paperD); px(CX - MAP.w1 + 4, MAP.y1, MAP.w1 * 2 - 4, 3, 'rgba(0,0,0,.4)');
      for (let y = MAP.y0 + 2; y < MAP.y1 - 2; y += 2) { px(CX - 1, y, 1, 1, '#a4916a'); }               // 접힌 자국
      for (let i = 0; i < 26; i++) { const y = MAP.y0 + 6 + Math.floor(rnd(i, 31) * (MAP.y1 - MAP.y0 - 12)), hw = MAP.w0 + (MAP.w1 - MAP.w0) * (y - MAP.y0) / (MAP.y1 - MAP.y0) - 14; px(Math.round(CX + (rnd(i, 32) * 2 - 1) * hw), y, 2 + Math.floor(rnd(i, 33) * 6), 1, '#a4916a'); } // 얼룩
    }
    function piece(x, y) { // 말: 나무를 깎은 작은 조각
      const b = Math.round(Math.sin(X.real / 260) * 1.2);
      px(x - 5, y + 1, 11, 2, 'rgba(0,0,0,.4)');
      y += b - 1;
      px(x - 5, y - 3, 10, 4, C.ink); px(x - 4, y - 10, 8, 8, C.ink); px(x - 3, y - 14, 6, 5, C.ink);
      px(x - 4, y - 2, 8, 2, C.w4); px(x - 3, y - 9, 6, 7, C.amber); px(x - 3, y - 9, 2, 7, C.amberL); px(x - 2, y - 13, 4, 4, C.amberL); px(x - 2, y - 13, 1, 2, C.core); px(x + 1, y - 8, 2, 6, C.ember);
    }
    function mapDraw() {
      const cg = G.cg, r = runOf(), p = G.player, cur = nodeOf(r, cg.node), ML = mapLayout(r), dl = dealerOf();
      room(); rain(); drawDealer(0); lights(null);
      paper();
      // 한 번에 일곱 줄만 보인다: 지금 칸이 아래에서 셋째 줄쯤 오게 밀어 올린다
      const curD = cur && ML.pos[cur.id] ? ML.pos[cur.id].d : 0, base = clamp(curD - 2, 0, Math.max(0, ML.depth - (MAP.rows - 1)));
      const at = (id) => { const q = ML.pos[id]; if (!q) return null; const row = q.d - base; if (row < -0.01 || row > MAP.rows - 1) return null; const v = 0.9 - row * (0.8 / (MAP.rows - 1)), y = MAP.y0 + v * (MAP.y1 - MAP.y0), hw = MAP.w0 + (MAP.w1 - MAP.w0) * v - 34; return { x: Math.round(CX + (q.u - 0.5) * 2 * hw - 26), y: Math.round(y) }; };
      const ops = options().slice(0, 4), optOf = (id) => (cg.phase === 'pick' ? -1 : ops.findIndex(o => o.n && o.n.id === id));
      const seen = (id) => cg.path.indexOf(id) >= 0;
      // 길
      r.nodes.forEach(n => { const a = at(n.id); if (!a) return; (n.next || []).forEach(id => {
        const b = at(id); if (!b) return;
        const walked = seen(n.id) && (seen(id) || (cur && cur.id === id)), lit = cur && n.id === cur.id && cg.phase === 'done' && optOf(id) >= 0;
        const len = Math.hypot(b.x - a.x, b.y - a.y), stp = walked ? 2 : 5;
        for (let d = 11; d < len - 10; d += stp) { const k = d / len; px(Math.round(a.x + (b.x - a.x) * k), Math.round(a.y + (b.y - a.y) * k), 2, 2, lit ? (Math.floor(X.real / 160 + d / 5) % 3 ? '#8a4a12' : C.amberL) : walked ? '#5a4a36' : C.inkP); }
      }); });
      if (base > 0) T.draw(ctx, '⋯', CX, MAP.y1 - 13, { align: 'center', color: C.inkP, size: 10 });
      if (base + MAP.rows - 1 < ML.depth) T.draw(ctx, '⋯', CX, MAP.y0 + 1, { align: 'center', color: C.inkP, size: 10 });
      // 칸
      let hover = -1;
      r.nodes.forEach(n => {
        const a = at(n.id); if (!a) return;
        const oi = optOf(n.id), was = seen(n.id) && oi < 0, tag = kindTag(n), hot = oi >= 0 && !G.dialog && X.hot(a.x - 14, a.y - 13, 108, 26);
        if (hot) hover = oi;
        if (oi >= 0) { // 갈 수 있는 칸: 불빛
          const pu = 0.5 + 0.5 * Math.sin(X.real / 240 + oi);
          disc(a.x, a.y, 12 + Math.round(pu), 'rgba(255,207,107,' + (0.28 + pu * 0.2) + ')'); disc(a.x, a.y, 10, hot ? C.core : C.amberL); disc(a.x, a.y, 8, hot ? C.amberL : C.amber);
          icon(iconOf(n), a.x - 5, a.y - 5, '#2a1606');
          if (ops.length > 1) { px(a.x - 17, a.y - 13, 9, 11, C.ink); T.draw(ctx, String(oi + 1), a.x - 12, a.y - 14, { align: 'center', size: 10, color: C.amberL }); }
          T.draw(ctx, n.name || '?', a.x + 16, a.y - 7, { color: '#2a1606', bold: true, fitW: 78 });
          X.zone(a.x - 14, a.y - 13, 108, 26, () => press(String(oi + 1)));
        } else {
          disc(a.x, a.y, 9, was ? '#9c8a63' : C.inkP); disc(a.x, a.y, 7, was ? '#ad9a70' : C.paperL);
          icon(iconOf(n), a.x - 5, a.y - 5, was ? '#8a7852' : CE.shade(tag[1], 0.42));
          if (was) { px(a.x - 6, a.y, 13, 1, '#7a6a48'); }                                              // 지나온 칸: 먹줄로 지움
          T.draw(ctx, n.name || '?', a.x + 14, a.y - 6, { color: was ? '#6e5e40' : '#2e2418', size: 10, fitW: 74 });
        }
      });
      // 말: 들어갈 차례면 마지막으로 지나온 칸(없으면 지도 아래)에, 아니면 지금 칸에 서 있다
      {
        const lastId = cg.path[cg.path.length - 1], onId = cg.phase === 'go' ? lastId : cg.node, a = onId ? at(onId) : null, c0 = cur ? at(cur.id) : null;
        if (a && !(cg.phase === 'go' && onId === cg.node)) piece(a.x - 17, a.y + 6);
        else if (c0) piece(c0.x - 17, c0.y + 18);
      }
      gloom(null, 190);
      // 위 줄: 상태 · 덱 · 메뉴 (갈림길 화면과 같다)
      const segs = [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  금 ', color: '#ffd75e' }, { t: String(G.gold) }, { t: '  덱 ' + G.deck.length, color: '#aab0c8' }];
      X.panel(4, 4, T.measure(segs, {}).w + 12, 18); T.draw(ctx, segs, 9, 7, {});
      X.button(VW - 128, 4, 58, 18, '덱', () => X.openDeck(), { color: '#8fd3ff' });
      X.button(VW - 62, 4, 58, 18, '메뉴', X.openMenu);
      T.draw(ctx, r.name || '진행', 8, 30, { color: dl.color || UI.accent, size: 17, shadow: 'rgba(0,0,0,.6)', fitW: 126 });
      T.draw(ctx, cg.path.length ? '지나온 칸 ' + cg.path.length : '첫 걸음', 9, 52, { color: '#8e94ab', size: 10 });
      // 아래: 고를 칸의 설명
      const note = (o, head) => {
        const w = 380, x = CX - w / 2, y = 308;
        X.panel(x, y, w, 34, 'rgba(14,13,12,.92)'); px(x, y, w, 2, o ? o.tag[1] : C.amber);
        if (o) { T.draw(ctx, [{ t: o.tag[0] + '  ', color: o.tag[1] }, { t: o.name, color: '#ffffff' }], x + 10, y + 5, { fitW: w - 20 }); T.draw(ctx, o.info, x + 10, y + 19, { color: '#aab0c8', size: 11, fitW: w - 20 }); }
        else T.draw(ctx, head, CX, y + 10, { color: '#ffffff', align: 'center', fitW: w - 20 });
      };
      if (cg.phase === 'pick') pickDraw(ops, cur);
      else if (!ops.length) {
        X.dim(0.55); X.bigText('길의 끝에 닿았다', CX, 150, 1.6, UI.accent);
        X.button(CX - 60, 210, 120, 24, '마치기', () => press('Enter'));
      } else {
        note(hover >= 0 ? ops[hover] : ops.length === 1 ? ops[0] : null, '갈림길 — 불 켜진 칸 가운데 갈 곳을 고르세요');
        if (cg.phase === 'done' && cur) T.draw(ctx, '"' + (cur.name || '') + '" 을(를) 마쳤다', CX, 293, { color: '#7dff8a', align: 'center', size: 10, shadow: '#000000' });
      }
      subtitle();
      T.draw(ctx, '고르기: 클릭 또는 숫자키 · 덱: D · 메뉴: Esc', CX, VH - 14, { color: 'rgba(255,255,255,.45)', align: 'center', size: 10 });
    }
    function pickDraw(ops, cur) { // 상대 고르기: 판주가 상대의 패를 탁자에 늘어놓는다
      ctx.fillStyle = 'rgba(4,5,10,.6)'; ctx.fillRect(0, FAR_Y, VW, VH - FAR_Y);
      T.draw(ctx, '상대를 고르세요', CX, 88, { color: '#ffffff', align: 'center', shadow: '#000000' });
      const w = 112, h = 158, gap = 12, x0 = Math.round((VW - (ops.length * (w + gap) - gap)) / 2), y = 108;
      ops.forEach((o, i) => {
        const hot = X.hot(x0 + i * (w + gap), y, w, h) && !G.dialog, x = x0 + i * (w + gap), yy = y - (hot ? 4 : 0);
        px(x + 3, y + h, w - 2, 3, 'rgba(0,0,0,.5)'); px(x - 1, yy - 1, w + 2, h + 2, C.ink); px(x, yy, w, h, hot ? '#221d16' : '#1a1712'); box(x + 2, yy + 2, w - 4, h - 4, hot ? o.tag[1] : '#3a3226'); px(x, yy, w, 3, o.tag[1]);
        T.draw(ctx, (ops.length > 1 ? (i + 1) + '. ' : '') + o.tag[0], x + w / 2, yy + 9, { color: o.tag[1], align: 'center', bold: true });
        const foe = o.duel && CE.byId(P.chars, (o.duel.foes || [])[0]), sp = foe && X.sprite(foe.portrait || foe.sprite);
        px(x + 20, yy + 28, w - 40, 66, '#101320');
        if (sp) { const k = Math.max(1, Math.floor(Math.min(64 / sp.w, 62 / sp.h))); CE.drawSprite(ctx, sp, x + ((w - sp.w * k) >> 1), yy + 30 + ((62 - sp.h * k) >> 1), k, false, CE.animFrame(sp, X.now)); }
        else icon('battle', x + (w >> 1) - 5, yy + 56, o.tag[1]);
        T.draw(ctx, o.name, x + w / 2, yy + 100, { color: '#efe2bd', align: 'center', bold: true, fitW: w - 12 });
        T.draw(ctx, o.info, x + 9, yy + 116, { color: '#aab0c8', maxW: w - 18, maxLines: 2, size: 11 });
        X.zone(x, y - 4, w, h + 4, () => press(String(i + 1)));
      });
      X.button(CX - 50, 278, 100, 20, '돌아가기', () => { G.cg.phase = 'go'; }, { color: '#aab0c8' });
    }
    // "탐험 화면" 자리의 갈림길(duel.js) 가운데 그리기만 바꾼다. 키·음악 등은 그대로 넘긴다
    const f0 = X.scenes.field || {}, fld = {};
    Object.keys(f0).forEach(k => { fld[k] = function () { return typeof f0[k] === 'function' ? f0[k].apply(f0, arguments) : f0[k]; }; });
    fld.draw = function () { if (hubTable()) return mapDraw(); return f0.draw ? f0.draw.apply(f0, arguments) : undefined; };
    X.scenes.field = fld;

    /* ================= 화면 바로 보기 ================= */
    [['table', '탁자 대전'], ['tablehub', '탁자 길 지도']].forEach(q => { if (Array.isArray(CE.PREVIEWS) && !CE.PREVIEWS.some(v => v[0] === q[0])) CE.PREVIEWS.push(q); });
    const pv0 = X.preview;
    X.preview = function (name, arg) {
      if (name !== 'table' && name !== 'tablehub') return pv0 ? pv0.apply(this, arguments) : undefined;
      try {
        if (name === 'tablehub') { if (pv0) pv0.call(this, 'hub', arg); if (G.cg) G.cg.view = 'table'; return; }
        if (!G.player) X.newGame();
        if (G.battle || G.duel) return;
        const foe = P.chars.find(c => c.side === 'enemy');
        const d = CE.byId(P.duels, arg) || P.duels.find(q => (q.foes || []).some(c => CE.byId(P.chars, c))) || (foe ? { name: '시험 대전', foes: [foe.id], reward: 'card' } : null);
        if (d) X.startDuel(Object.assign({}, d, { view: 'table' }));
      } catch (e) { X.fail('화면 바로 보기', e); }
    };
    X.tableView = { slot: (x, y) => slot(x, y), on: isTable, hub: hubTable, say };                    // 검사·스크립트용
  });
})(typeof window !== 'undefined' ? window : globalThis);
