/* 게임 런타임 — 카드 대전과 진행: 맵·이동 없이 마주 보고 카드만 내는 전투, 그리고 대전·상점·휴식·이야기를 갈림길로 이은 "진행"
   · 카드 대전(P.duels): { id, name, foes:[캐릭터 id], allies:[캐릭터 id], rank(''|elite|boss), bg(배경 그림), color(배경색), bgm, reward(card|none), gold, deck:[{ card, n }](이 대전에서만 쓰는 덱 — 비우면 지금 덱), modes:[전투 방식 — runtime/modes.js] }
     규칙은 battle.js 그대로 쓰고(B.duel), 사거리 대신 대상만 고른다. 맵이 있는 게임에서도 이벤트 명령 "카드 대전"으로 끼워 넣을 수 있다 (끝나면 제자리로).
   · 진행(P.runs): { id, name, title(제목 화면에 단추로), deck:[{ card, n }](이 진행을 시작할 때 덱에 더 받는 카드 — own 이면 이것만으로 시작), own(자기 덱만 쓴다: 주인공의 시작 덱을 쓰지 않고 보상도 pool 에서만), pool:[카드 id](own 일 때 보상·카드 팩에 나올 카드. 비우면 시작 덱의 카드), start(첫 칸 id), nodes:[{ id, name, kind, pool:[대전 id], dialog, goods…, heal, next:[칸 id] }] }
     kind = duel(pool 에서 하나 — 여럿이면 무작위) · pick(pool 가운데 플레이어가 고른 상대와 한 판) · shop · rest · event(대화 장면) · win(끝)
     next 가 둘 이상이면 갈림길에서 고르고, 없으면 그 진행은 끝난다(승리).
   · 개발 모드가 "카드 게임"(settings.mode = card)이면 제목의 시작 단추가 맵 대신 진행(settings.startRun)으로 들어간다.
   진행 상태는 G.cg = { run, node, phase: go(이 칸에 들어갈 차례) | pick(상대 고르는 중) | done(끝내고 다음을 고를 차례), path:[지나온 칸] } — 저장에 함께 들어간다. */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW, V = CE.VIEW;
  const AW = 8, AH = 3, HALF = AW / 2; // 자리: 왼쪽 4줄 = 우리 편, 오른쪽 4줄 = 상대. 가운데 줄(y=1)부터 채운다
  CE.RUN_KINDS = [['duel', '대전'], ['pick', '상대 고르기'], ['shop', '상점'], ['rest', '휴식'], ['event', '이야기'], ['win', '끝 (승리)']];
  CE.DUEL_RANKS = [['', '보통'], ['elite', '정예'], ['boss', '보스']];
  const ORDER_Y = [1, 0, 2];
  const slotsOf = (side) => { const out = []; ORDER_Y.forEach(y => { for (let i = 0; i < HALF; i++) out.push([side === 'P' ? HALF - 1 - i : HALF + i, y]); }); return out; }; // 가운데에서 가까운 자리부터
  /* ---------- 마주 선 대전 화면의 그림: 달빛 아래 폐허 성채 ----------
     대전에 배경 그림(bg)이 없으면 아래 부품들을 놓아 배경을 조립한다. 부품은 전부 스프라이트다 (runtime/table.js 와 같은 방식) —
     "역할 → 그림": P.settings.duelArt = { 역할: 스프라이트 id }. 그 역할이 비었거나 가리키는 그림이 지워졌으면 기본 그림(아래 ART 를 점마다 찍어 구운 것)을 쓴다.
     CE.DUEL_ART = [{ role, group, name, cat, w, h, n(장면 수), note }] (에디터가 읽는 목록) · CE.duelArtDefaults() → [{ role, sprite:{ id:'da_<역할>', name:'대전 · …', … } }] (새로 구운 것 — P.sprites 에 넣어 쓴다)
     CE.duelArtDefault(역할) → 메모리에 한 번 구워 둔 기본 그림 (런타임·에디터 미리보기용. 고치지 말 것)
       역할      크기    장면  쓰임 (화면에는 모두 3배로 놓인다. 64×64 이하라 픽셀아트 탭에서 고칠 수 있다)
       sky       64×64   1    밤하늘 (가로 되풀이, 아랫변이 지평선에 닿는다. 그 위로 모자라는 곳은 맨 윗줄의 색으로 채운다)
       moon      40×40   1    달 (둘레의 달무리는 효과로 그린다)
       castle    64×64   1    먼 성채 실루엣과 창의 불빛 (달 앞에 선다)
       ridge     64×24   1    지평선의 먼 산등성이 (가로 되풀이)
       isle      48×40   1    떠 있는 바위 (왼쪽 위에 크게, 오른쪽 위에 뒤집어 작게)
       pillar    24×64   1    부러진 돌기둥 (왼쪽 끝. 오른쪽 끝에는 뒤집어 놓는다)
       arch      56×64   1    무너진 아치 (오른쪽)
       banner    16×32   1    기둥에 걸린 낡은 깃발
       brazier   16×40   3    화로와 불꽃 (장면 = 불꽃의 흔들림. 둘레의 불빛은 효과로 그린다)
       floor     64×32   1    단상 윗면의 판석 (가로·세로 되풀이)
       edge      64×24   1    단상의 앞 턱과 옆면 (가로 되풀이. 맨 아랫줄의 색으로 그 아래를 채운다)
       rubble    32×12   1    지평선에 흩어진 돌무더기
     코드로 남긴 것은 그림이 아닌 것뿐이다: 달무리·불빛·아래쪽 어둠 같은 효과, 체력 띠·꼬리표·칸 강조 같은 화면 표시. */
  const dh = (x, y, s) => { let n = (Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul((s | 0) + 3, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const NK = '#17112c'; // 외곽선: 짙은 남보라
  const stone = (t, n) => (t < -0.5 ? '#7a74ac' : t < 0.1 ? (n < 0.12 ? '#4e487c' : '#5a548a') : t < 0.6 ? '#443e70' : '#322c58'); // 돌의 명암: t = 왼쪽 위(-1) … 오른쪽 아래(1)
  const castleTop = (x) => { // 성채 실루엣의 위끝 (열마다): 성벽 + 네모난 탑(box) + 뾰족지붕(spire)
    const box = (cx, hw, top) => (Math.abs(x - cx) <= hw ? top : 99);
    const spire = (cx, hw, top, tip) => { const d = Math.abs(x - cx); return d <= hw ? Math.min(top, tip + Math.round(d * (top - tip) / (hw + 0.5))) : 99; };
    return Math.min(60, x >= 2 && x <= 61 ? (x % 4 < 2 ? 44 : 46) : 99, box(31.5, 10, 28), spire(31.5, 4.5, 12, 0), box(11.5, 4, 26), spire(11.5, 4, 26, 14), box(51.5, 4, 22), spire(51.5, 4, 22, 9),
      box(19, 2.5, 36), box(44, 2.5, 34), spire(44, 2.5, 34, 27), spire(23.5, 2, 28, 20), spire(39.5, 2, 28, 22));
  };
  const flame2 = (cx, by, hgt, x, y, f) => { // 불꽃: by = 맨 아랫줄, hgt = 높이. 장면마다 끝이 흔들린다
    const t = by - y; if (t < 0 || t > hgt) return 0;
    const k = t / hgt, sway = (f === 1 ? 1 : f === 2 ? -1 : 0) * (k > 0.45 ? 1 : 0), w = (k < 0.25 ? 3.6 : k < 0.5 ? 3.2 - (f === 1 ? 0.5 : 0) : k < 0.75 ? 2 : 0.8), dx = Math.abs(x - cx - sway);
    if (dx > w) return 0;
    return dx < w - 2 && k < 0.5 ? '#fff6c8' : dx < w - 1 && k < 0.75 ? '#ffd75e' : k > 0.7 ? '#e4573a' : '#f58a3c';
  };
  const SKY = [[0, '#17102e'], [14, '#1e1540'], [27, '#2a1c56'], [39, '#3b2770'], [49, '#523488'], [57, '#6e449c']];
  const ART = [
    { role: 'sky', group: '먼 풍경', name: '밤하늘', cat: 'bg', w: 64, h: 64, note: '가로 되풀이. 아랫변이 지평선에 닿는다', px(x, y) {
      let i = 0; while (i < SKY.length - 1 && y >= SKY[i + 1][0]) i++;
      const nx = SKY[i + 1], near = nx ? nx[0] - y : 99, c = near <= 3 && (x + y) % 2 === 0 && (near < 3 || x % 4 < 2) ? nx[1] : SKY[i][1]; // 띠 사이는 점묘로 잇는다
      const n = dh(x, y, 1); return y < 44 && n > 0.993 ? (n > 0.997 ? '#f4ecff' : '#a898e0') : c;
    } },
    { role: 'moon', group: '먼 풍경', name: '달', cat: 'bg', w: 40, h: 40, note: '둘레의 달무리는 효과로 그린다', px(x, y) {
      const d = Math.hypot(x - 19.5, y - 19.5); if (d > 19.4) return 0;
      for (const [cx, cy, r] of [[12, 14, 4], [26, 10, 3], [25, 27, 5], [13, 28, 2.5], [31, 19, 2], [19, 20, 1.6]]) { const q = Math.hypot(x - cx, y - cy); if (q <= r) return q > r - 1 && x + y > cx + cy ? '#f8e4f2' : '#d6a0c8'; }
      return d > 18.2 ? '#d8a8cc' : x + y > 50 ? '#e6bcd8' : dh(x, y, 2) < 0.06 ? '#eac8e0' : '#f4d6ea';
    } },
    { role: 'castle', group: '먼 풍경', name: '먼 성채', cat: 'bg', w: 64, h: 64, note: '실루엣과 창의 불빛. 달 앞에 선다', px(x, y) {
      const top = castleTop(x); if (y < top) return 0;
      if (y >= 60) return '#120d26';
      if (y === top || castleTop(x - 1) > y) return '#3a2c74';                                                   // 왼쪽·위 가장자리에 달빛
      const win = (yy) => yy > top + 3 && yy < 58 && (x + (yy >> 3)) % 4 === 1 && yy % 5 === 2 && dh(x, yy, 3) > 0.62;   // 불 켜진 창: 드문드문
      if (win(y)) return '#ffc46a';
      if (win(y - 1)) return '#d8803a';
      return castleTop(x + 1) > y ? '#120d26' : '#191232';                                                        // 하늘보다 훨씬 어두워야 실루엣으로 읽힌다
    } },
    { role: 'ridge', group: '먼 풍경', name: '먼 산등성이', cat: 'bg', w: 64, h: 24, note: '가로 되풀이', px(x, y) {
      const a = x * Math.PI / 32, h1 = Math.round(9 + 4 * Math.sin(a * 2) + 3 * Math.sin(a * 5 + 1) - (x % 16 === 5 ? 4 : x % 16 === 4 || x % 16 === 6 ? 2 : 0)), h2 = Math.round(17 + 2.5 * Math.sin(a * 3 + 2) + 1.5 * Math.sin(a * 7));
      if (y >= h2) return y === h2 ? '#2c2158' : '#1c1438';
      if (y >= h1) return y === h1 ? '#44357e' : '#2e2360';
      return 0;
    } },
    { role: 'isle', group: '먼 풍경', name: '떠 있는 바위', cat: 'bg', w: 48, h: 40, note: '왼쪽 위에 크게, 오른쪽 위에 뒤집어 작게', px(x, y) {
      const hw = (yy) => (yy < 9 ? 0 : yy < 13 ? 15 + (yy - 9) * 2.4 : 22.5 * Math.pow(Math.max(0, 1 - (yy - 13) / 26), 0.75) + (dh(0, yy, 4) - 0.5) * 3), w = hw(y), dx = x - 23.5;
      if (y < 9 && x >= 19 && x <= 24) { if (y < 1) return 0; return x === 19 || y === 1 ? '#3d2f78' : x === 24 ? NK : (x === 21 && y === 4) ? '#ffc46a' : '#261c4c'; } // 바위 위의 작은 망루
      if (Math.abs(dx) > w || y > 38) return 0;
      if (Math.abs(dx) > w - 1 || hw(y + 1) < Math.abs(dx) || y === 9) return y <= 11 ? '#2a4a4c' : NK;
      if (y <= 12) return dh(x, y, 5) < 0.3 ? '#4f8a72' : '#3a6a62';                                             // 위에 낀 이끼
      const fac = Math.floor((x + y * 0.5) / 7) % 2 ? 0.28 : 0;                                                  // 깎인 면이 번갈아 밝고 어둡다
      return stone(dx / Math.max(4, w) * 1.1 + (y - 22) / 34 + fac, dh(x, y, 7));
    } },
    { role: 'pillar', group: '폐허', name: '부러진 돌기둥', cat: 'bg', w: 24, h: 64, note: '왼쪽 끝에 서고, 오른쪽 끝에는 뒤집어 놓는다', px(x, y) {
      const top = 6 + Math.round(dh(x >> 1, 0, 8) * 7);
      if (y >= 56) { const hw = y >= 60 ? 11 : 9; if (Math.abs(x - 11.5) > hw) return 0; return Math.abs(x - 11.5) > hw - 1 || y === 63 || y === 56 ? NK : y === 57 || y === 60 ? '#7a74ac' : x > 14 ? '#322c58' : '#5a548a'; } // 받침
      if (x < 5 || x > 18 || y < top) return 0;
      if (x === 5 || x === 18 || y === top) return NK;
      if ((y - top) % 13 === 12) return '#322c58';                                                              // 이음매
      if ((x === 9 && y % 17 < 9 && y > 20) || (x === 10 && y % 17 === 9)) return '#262048';                     // 금
      if (y > 44 && dh(x, y, 9) < (y - 44) / 30) return x < 12 ? '#4f8a72' : '#3a6a62';                          // 아래쪽 이끼
      return x <= 7 ? '#7a74ac' : x <= 11 ? '#5a548a' : x <= 15 ? '#443e70' : '#322c58';
    } },
    { role: 'arch', group: '폐허', name: '무너진 아치', cat: 'bg', w: 56, h: 64, note: '오른쪽에 선다', px(x, y) {
      const d = Math.hypot(x - 27.5, y - 30), ang = Math.atan2(y - 30, x - 27.5), ring = y <= 30 && d >= 15.5 && d <= 26.5 && !(ang > -1.35 && ang < -0.55), leg = y > 30 && ((x >= 1 && x <= 12) || (x >= 43 && x <= 54));
      const stub = y <= 30 && ang > -1.35 && ang < -0.55 && d >= 15.5 && d <= 26.5 && dh(x >> 1, y >> 1, 10) < 0.12;
      if (!ring && !leg) return stub ? '#322c58' : 0;
      const edge = ring ? (d < 16.5 || d > 25.5 || (ang > -0.55 && ang < -0.47) || (ang < -1.35 && ang > -1.43)) : (x === 1 || x === 12 || x === 43 || x === 54 || y === 63);
      if (edge) return NK;
      const row = y >> 3, bx = (x + row * 5) % 10;
      if (y % 8 === 7 || bx === 9) return '#262048';
      if (y > 50 && dh(x, y, 11) < (y - 50) / 26) return '#3a6a62';
      return stone((ring ? (x - 27.5) / 27 : ((x < 20 ? x - 6.5 : x - 48.5) / 6)) + (y % 8 === 0 ? -0.6 : 0), dh(x, y, 12));
    } },
    { role: 'banner', group: '폐허', name: '낡은 깃발', cat: 'bg', w: 16, h: 32, note: '기둥에 걸린다', px(x, y) {
      if (y <= 1) return x >= 1 && x <= 14 ? (y === 0 ? '#c8902e' : '#7a5a2a') : 0;
      const len = 26 + [0, 2, 3, 1, -2, -4, -1, 2, 3, 0][Math.max(0, Math.min(9, x - 3))];                       // 아래는 해져서 들쭉날쭉
      if (x < 3 || x > 12 || y > len) return 0;
      if (x === 3 || x === 12 || y === len) return '#2e1a58';
      const dx = Math.abs(x - 7.5), dy = Math.abs(y - 12);
      if (dx + dy * 0.7 < 3.2) return dx + dy * 0.7 < 1.6 ? '#ffe9a8' : '#e8b04a';                                // 금 문양
      if (y === 4 || y === 21) return '#c8902e';
      return x <= 5 ? '#7a4cc4' : x >= 10 ? '#4a2a84' : (y > 22 && dh(x, y, 13) < 0.2) ? '#4a2a84' : '#613aa8';
    } },
    { role: 'brazier', group: '폐허', name: '화로', cat: 'bg', w: 16, h: 40, n: 3, ms: 150, note: '장면 = 불꽃의 흔들림. 둘레의 불빛은 효과로 그린다', px(x, y, f) {
      const c = flame2(7.5, 12, 12, x, y, f); if (c) return c;
      if (y >= 12 && y <= 15) { const hw = y === 12 ? 7 : y === 13 ? 6.5 : y === 14 ? 5 : 3.5; if (Math.abs(x - 7.5) > hw) return 0; return Math.abs(x - 7.5) > hw - 1 || y === 15 ? NK : y === 12 ? '#a8a2d0' : x < 7 ? '#7a74ac' : '#443e70'; }
      if (y >= 16 && y <= 33) { if (x < 5 || x > 10) return 0; return x === 5 || x === 10 ? NK : y % 6 === 3 ? '#322c58' : x <= 6 ? '#7a74ac' : x <= 8 ? '#5a548a' : '#443e70'; }
      if (y >= 34) { const hw = y >= 37 ? 6.5 : 4.5; if (Math.abs(x - 7.5) > hw) return 0; return Math.abs(x - 7.5) > hw - 1 || y === 39 || y === 34 ? NK : y === 35 || y === 37 ? '#7a74ac' : '#443e70'; }
      return 0;
    } },
    { role: 'floor', group: '단상', name: '단상 윗면', cat: 'bg', w: 64, h: 32, note: '가로·세로 되풀이', px(x, y) {
      const row = y >> 4, ly = y & 15, lx = (x + row * 16 + (row ? 0 : 0)) % 32, n = dh(x, y, 14);
      if (ly === 15 || lx === 31) return '#262048';
      if (ly === 0 || lx === 0) return '#5e5890';
      if ((lx === 12 + (row * 7) % 9 && ly > 3 && ly < 11) || (lx === 13 + (row * 7) % 9 && ly === 10)) return '#322c58'; // 금
      return n < 0.07 ? '#3a3466' : n > 0.95 ? '#5e5890' : ((x >> 5) + row) % 2 ? '#463f74' : '#4a447a';
    } },
    { role: 'edge', group: '단상', name: '단상 앞 턱', cat: 'bg', w: 64, h: 24, note: '가로 되풀이. 맨 아랫줄의 색으로 그 아래를 채운다', px(x, y) {
      if (y === 0) return '#9a94c8'; if (y <= 2) return (x + 7) % 32 === 0 ? '#443e70' : '#6e68a0'; if (y === 3) return NK;
      const row = (y - 4) >> 3, by = (y - 4) & 7, bx = (x + row * 8) % 16, k = (y - 4) / 20;
      if (dh(x, y, 15) < (k - 0.45) * 1.6) return '#120d24';                                                      // 아래로 갈수록 어둠에 잠긴다
      if (by === 7 || bx === 15) return '#1c1638';
      return by === 0 ? '#4a447a' : k > 0.5 ? '#2a2450' : '#363062';
    } },
    { role: 'rubble', group: '폐허', name: '돌무더기', cat: 'bg', w: 32, h: 12, note: '지평선에 흩어 놓는다', px(x, y) {
      for (const [cx, cy, rx, ry] of [[6, 8, 5, 3.6], [15, 9, 4, 2.8], [24, 7.5, 6, 4.2], [11, 5.5, 2.4, 1.8]]) { const d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d <= 1) return d > 0.8 || y === 11 ? NK : stone((x - cx) / rx + (y - cy) / ry, dh(x, y, 16)); }
      return (x === 19 || x === 20 || x === 29) && y > 11 - (x % 3) - 3 && y < 12 ? '#3a6a62' : 0;
    } }
  ];
  const bake = (a) => {
    const fr = [];
    for (let f = 0; f < (a.n || 1); f++) { const px = []; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) px.push(a.px(x, y, f) || 0); fr.push(px); }
    const s = { id: 'da_' + a.role, name: '대전 · ' + a.name, cat: a.cat, w: a.w, h: a.h, px: fr[0] };
    if (fr.length > 1) { s.frames = fr.slice(1); s.ms = a.ms || 160; }
    return s;
  };
  let DEF = null;
  const defaults = () => { if (!DEF) { DEF = {}; ART.forEach(a => { DEF[a.role] = bake(a); }); } return DEF; };
  CE.DUEL_ART = ART.map(a => ({ role: a.role, group: a.group, name: a.name, cat: a.cat, w: a.w, h: a.h, n: a.n || 1, note: a.note || '' }));
  CE.duelArtDefaults = () => ART.map(a => ({ role: a.role, sprite: bake(a) }));
  CE.duelArtDefault = (role) => defaults()[role] || null;

  CE.duelArena = (def) => {
    const n = AW * AH, f = (v) => new Array(n).fill(v);
    return { id: '__duel', name: (def && def.name) || '카드 대전', w: AW, h: AH, cells: f(''), heights: f(0), deco: f(''), roof: f(''), top: f(''), pass: f(0), region: f(0), layers: [], objects: [], bg: (def && def.color) || '#12131c', bgm: (def && def.bgm) || '', room: {} };
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group, SC = P.screens || {};

    /* ================= 카드 대전 ================= */
    const withArena = (fn) => { P.maps.push(CE.duelArena()); try { return fn(); } finally { const i = P.maps.findIndex(m => m.id === '__duel'); if (i >= 0) P.maps.splice(i, 1); } };
    // 자리 배치: 가운데 줄에 모두 서 있으면 한 줄로 크게, 위·아래 줄까지 쓰면 세 줄로 나눠 그린다
    function lay() {
      const top = 50, bot = VH - X.handH() - 30;
      const ml = X.modeLayout ? X.modeLayout() : null; // 전투 방식(지형)이 깔아 둔 자리는 비어 있어도 보여야 한다: { cols(보여야 할 줄 수), three(위·아래 줄도) } (modes.js)
      const three = G.units.some(u => u.alive && u.y !== 1) || G.traps.some(t => t.y !== 1) || ['P', 'E'].some(sd => !X.duelFree(sd, true).length) || !!(ml && ml.three);
      // 한 줄로 설 때는 서 있는 수에 맞춰 자리를 넓힌다 (둘뿐이면 크게, 넷이면 촘촘히). 빈 자리 하나는 늘 보이게 둔다 (소환·설치할 곳)
      const far = (u) => (u.x < HALF ? HALF - 1 - u.x : u.x - HALF);
      const cols = three ? HALF : Math.min(HALF, Math.max(2, ml ? Number(ml.cols) || 0 : 0, 2 + Math.max(0, ...G.units.filter(u => u.alive).map(far), ...G.traps.map(far))));
      return { top, bot, three, cols, rh: three ? Math.max(24, (bot - top) / AH) : Math.max(60, bot - top), cw: (VW / 2 - 22) / cols };
    }
    function slot(x, y, L) {
      L = L || lay();
      const i = x < HALF ? HALF - 1 - x : x - HALF; // 가운데에서 몇 번째 자리인가
      if (i >= L.cols) return null;
      const sx = x < HALF ? VW / 2 - 16 - (i + 1) * L.cw : VW / 2 + 16 + i * L.cw;
      if (!L.three) return y === 1 ? { x: sx, y: L.top, w: L.cw, h: L.rh } : null;
      return { x: sx + (y - 1) * (x < HALF ? -8 : 8), y: L.top + y * L.rh, w: L.cw, h: L.rh };
    }
    // 자리 하나가 화면에서 차지하는 네모 (탁자 화면이면 그쪽의 것). battle.js 가 자리를 키보드로 고를 수 있게 단추처럼 등록할 때 쓴다
    X.duelSlot = (x, y) => (X.tableView && X.tableView.on && X.tableView.on() ? X.tableView.slot(x, y) : slot(x, y));
    // 그쪽의 빈 자리 (소환·설치할 수 있는 곳). row1 = 가운데 줄만
    X.duelFree = (grp, row1) => slotsOf(grp === 'E' ? 'E' : 'P').filter(c => (!row1 || c[1] === 1) && !X.unitAt(c[0], c[1]) && !X.trapAt(c[0], c[1]));
    X.tileHook = function (mx, my) {
      if (!(G.battle && G.battle.duel)) return undefined;
      const L = lay();
      for (let y = AH - 1; y >= 0; y--) for (let x = 0; x < AW; x++) { const s = slot(x, y, L); if (s && mx >= s.x && mx < s.x + s.w && my >= s.y && my < s.y + s.h) return { x, y }; }
      return null;
    };
    // battle.js 의 화면 표시(예상 피해, 화면 밖 화살표)가 쓰는 자리: 캐릭터의 가슴께
    X.duelPos = function (x, y) {
      const s = slot(x, y) || slot(x, 1) || { x: VW / 2, y: 60, w: 0, h: 100 }, u = X.unitAt(x, y);
      return [s.x + s.w / 2 - V.TW / 2, (u && u._top != null ? u._top : s.y + s.h / 2) + 62];
    };

    function leave() { // 대전 전의 맵·캐릭터·설치물로 되돌린다
      const d = G.duel; if (!d || !d.world) return;
      const w = d.world; d.world = null;
      if (d.deck0) { G.deck = d.deck0; d.deck0 = null; }
      G.map = w.map; G.units = w.units; G.traps = w.traps; G.cam.x = w.cam.x; G.cam.y = w.cam.y;
      w.keep.forEach((v, u) => { u.x = v[0]; u.y = v[1]; u.vx = v[2]; u.vy = v[3]; u.face = v[4]; u.block = 0; u.st = {}; u.intent = null; });
      if (!G.cg) G.party.forEach(f => { if (f.alive && !G.units.includes(f)) G.units.push(f); });
      G.floats = []; G.anims = []; mouse.tile = null;
    }
    function finish(win) {
      const d = G.duel; if (!d) return;
      leave(); G.duel = null;
      if (d.cb) { try { d.cb(win); } catch (e) { X.fail('카드 대전', e); } }
      d.res(win);
    }
    // 대전 시작. id = 대전 id 또는 대전 정의 자체. 끝나면(보상까지 고른 뒤) true(승리)/false 로 끝나는 약속을 돌려준다
    X.startDuel = function (id, o) {
      o = o || {};
      const def = id && typeof id === 'object' ? id : CE.byId(P.duels, id);
      if (!def || G.battle || G.duel || !G.player) return Promise.resolve(false);
      const foes = (def.foes || []).map(c => CE.byId(P.chars, c)).filter(Boolean);
      if (!foes.length) { X.toast('이 대전에는 상대가 없다', '#ff9a9a'); return Promise.resolve(false); }
      let pre = null;
      if (!X.opts.fast) { try { pre = JSON.parse(JSON.stringify(X.snapshot())); } catch (e) { pre = null; } } // 지면 대전에 들어오기 직전으로 돌아간다
      const p = G.player, keep = new Map();
      [p].concat(G.party).forEach(u => keep.set(u, [u.x, u.y, u.vx, u.vy, u.face]));
      return new Promise(res => {
        const own = (def.deck || []).filter(e => CE.byId(P.cards, e.card));
        G.duel = { def, res, cb: o.onEnd || null, deck0: own.length ? G.deck : null, world: { map: G.map, units: G.units, traps: G.traps, keep, cam: { x: G.cam.x, y: G.cam.y } } };
        G.map = CE.duelArena(def); G.units = []; G.traps = []; G.floats = []; G.anims = []; G.cam.x = 0; G.cam.y = 0;
        const put = (u, c, face) => { u.x = u.vx = c[0]; u.y = u.vy = c[1]; u.face = face; u._top = null; G.units.push(u); };
        const ps = slotsOf('P'), es = slotsOf('E');
        put(p, ps.shift(), 1);
        G.party.filter(f => f.alive).forEach(f => { if (ps.length) put(f, ps.shift(), 1); });
        (def.allies || []).map(c => CE.byId(P.chars, c)).filter(Boolean).forEach(c => { if (ps.length) put(X.mkUnit(c, 0, 0, 'ally'), ps.shift(), 1); });
        foes.forEach(c => { if (es.length) put(X.mkUnit(c, 0, 0, 'enemy'), es.shift(), 3); });
        mouse.tile = null;
        if (own.length) { G.deck = []; own.forEach(e => { const cd = CE.byId(P.cards, e.card); for (let i = 0; i < (Number(e.n) || 1); i++) G.deck.push(X.mkCard(cd)); G.codex[cd.id] = 1; }); } // 이 대전에서만 쓰는 덱 (끝나면 원래 덱으로)
        X.startBattle();
        if (pre) G.retry = pre;
      });
    };
    // 이긴 뒤: 보상 화면으로 가기 전에 원래 맵으로 돌아온다. 대전의 보상이 "없음"이면 카드 고르기를 건너뛴다
    const or0 = X.offerReward;
    X.offerReward = function (gold) {
      const d = G.duel;
      if (!d) return or0.apply(this, arguments);
      const extra = Number(d.def.gold) || 0;
      if (extra) X.addGold(extra);
      leave();
      if (d.def.reward === 'none' || X.opts.fast) { X.afterBattle(); if (!X.opts.fast) X.save(true); return; }
      return or0.call(this, (gold || 0) + extra);
    };
    const ab0 = X.afterBattle;
    X.afterBattle = function () { const d = G.duel; ab0.apply(this, arguments); if (d) finish(true); };
    const eg0 = X.endGame;
    X.endGame = function (win) {
      const d = G.duel;
      if (d) { leave(); G.duel = null; }
      const r = eg0.apply(this, arguments);
      if (d) d.res(false);
      return r;
    };

    /* ---------- 대전 화면 ---------- */
    // 역할의 그림: 프로젝트가 이어 둔 그림(P.settings.duelArt) → 없으면 기본 그림
    const dart = (role) => { const id = (S.duelArt || {})[role], sp = id ? X.sprite(id) : null; return sp && sp.px && sp.w > 0 && sp.h > 0 ? sp : defaults()[role] || null; };
    const Z = 3; // 배경 부품을 화면에 놓는 배율
    const part = (role, x, y, o) => { // (x, y) = 왼쪽 위. o = { k: 배율, flip, base: true 면 y 가 그림의 아랫변 }
      const sp = dart(role); if (!sp) return;
      const k = (o && o.k) || Z; CE.drawSprite(ctx, sp, Math.round(x), Math.round(o && o.base ? y - sp.h * k : y), k, !!(o && o.flip), CE.animFrame(sp, X.now));
    };
    const strip = (role, y, o) => { const sp = dart(role); if (!sp) return; for (let x = 0; x < VW; x += sp.w * Z) part(role, x, y, o); }; // 가로 되풀이
    const rowCol = (sp, row) => { for (let i = 0; i < sp.w; i++) { const c = sp.px[row * sp.w + i]; if (c) return c; } return null; };
    const glow = (cx, cy, r, rgb, a) => { const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = gr; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); };
    // 기본 배경(대전에 배경 그림이 없을 때): 달 · 먼 성채 · 떠 있는 바위 · 폐허 기둥과 아치 · 화로, 아래는 돌 단상. F = 단상 윗면이 시작되는 높이(지평선), E = 단상 앞 턱의 높이
    function scenery(d, F, E) {
      const sky = dart('sky'), edge = dart('edge'), fl = dart('floor'), mx = 418, my = F - 146, fires = [[92, F + 12, Z], [VW / 2 - 16, F + 3, 2]]; // 화로: 왼쪽 앞에 하나, 가운데 먼 곳에 작게 하나
      ctx.fillStyle = (sky && rowCol(sky, 0)) || '#17102e'; ctx.fillRect(0, 0, VW, VH);
      strip('sky', F, { base: true });
      glow(mx, my, 150, '214,150,220', 0.3);                                                                     // 달무리
      part('moon', mx - 60, my - 60);
      strip('ridge', F, { base: true });
      part('castle', mx - 104, F - 8, { base: true });
      part('isle', 150, Math.max(-20, F - 176)); part('isle', 548, Math.max(-6, F - 150), { k: 2, flip: true });
      // 단상: 윗면(판석, 먼 쪽은 어둡게) → 앞 턱 → 그 아래 어둠
      if (fl) for (let y = F; y < E; y += fl.h * Z) for (let x = 0; x < VW; x += fl.w * Z) { const hh = Math.min(fl.h * Z, E - y); ctx.drawImage(CE.spriteCanvas(fl, CE.animFrame(fl, X.now)), 0, 0, fl.w, hh / Z, x, y, fl.w * Z, hh); }
      { const gr = ctx.createLinearGradient(0, F, 0, F + 26); gr.addColorStop(0, 'rgba(23,17,44,.6)'); gr.addColorStop(1, 'rgba(23,17,44,0)'); ctx.fillStyle = gr; ctx.fillRect(0, F, VW, 26); }
      strip('edge', E);
      if (edge) { ctx.fillStyle = rowCol(edge, edge.h - 1) || '#120d24'; ctx.fillRect(0, E + edge.h * Z, VW, VH); }
      // 폐허: 돌무더기 · 왼쪽 기둥과 깃발 · 오른쪽 아치와 작은 기둥 · 화로 둘
      part('rubble', 196, F + 4, { base: true }); part('rubble', 372, F + 3, { base: true, flip: true }); part('rubble', 500, F + 5, { base: true, k: 2 });
      part('pillar', 6, F + 10, { base: true }); part('banner', 18, F - 150);
      part('arch', VW - 122, F + 8, { base: true }); part('pillar', VW - 214, F + 5, { base: true, flip: true, k: 2 });
      fires.forEach(q => part('brazier', q[0], q[1], { base: true, k: q[2] }));
      const fk = 0.88 + 0.12 * Math.sin(X.now / 90) * Math.sin(X.now / 37);                                      // 불빛이 일렁인다
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      fires.forEach(q => { const k = q[2] / Z; glow(q[0] + 24 * k, q[1] - 100 * k, 70 * fk * k, '255,150,60', 0.3); glow(q[0] + 24 * k, q[1] - 4, 46 * k, '255,150,60', 0.12); });
      ctx.restore();
      if (d.color) { ctx.globalAlpha = 0.16; ctx.fillStyle = d.color; ctx.fillRect(0, 0, VW, E); ctx.globalAlpha = 1; } // 대전마다 정한 색이 장면에 옅게 밴다
    }
    // 자리 강조: 발밑에서 위로 옅어지는 은은한 색 판 + 네 모서리의 꺾쇠
    function hiBox(c, s) {
      const x = s.x + 3, y = s.y + Math.round(s.h * 0.3), w = s.w - 6, h = s.h - Math.round(s.h * 0.3) - 2;
      const plate = (rgb, a) => { const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(' + rgb + ',' + a * 0.25 + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',' + a + ')'); ctx.fillStyle = gr; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); };
      const brack = (col, len, lw) => { if (X.corners) X.corners(x, y, w, h, col, len, lw); else { ctx.strokeStyle = col; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); } };
      if (c.warn) { plate('255,150,60', 0.26); brack('rgba(255,190,110,.7)', 6, 1); }
      if (c.reach) { plate('88,199,255', c.reach.ok ? (c.reach.soft ? 0.12 : 0.24) : 0.06); brack(c.reach.soft ? 'rgba(150,220,255,.55)' : '#9fe0ff', 9, 2); }
      if (c.tele) {
        const tl = c.tele, last = tl.left <= 1, pulse = last ? 0.5 + 0.5 * Math.sin(X.real / 130) : 0;
        plate('255,70,70', 0.12 + (last ? 0.16 : 0) + pulse * 0.1);
        brack('rgba(255,90,90,' + (last ? 1 : 0.7) + ')', 9 + Math.round(pulse * 3), last ? 2 : 1);
        T.draw(ctx, last ? '!' : String(tl.left), x + w - 5, y + 3, { align: 'right', size: 11, color: last ? '#ffffff' : '#ffd0d0', shadow: '#000000' });
      }
      if (c.area) { plate('255,150,50', c.area.soft ? 0.24 : 0.42); brack('#ffe27a', 11, 2); }
    }
    function drawU(u, s, L) {
      const B = G.battle, since = X.now - u.atkT, atk = X.sprite(u.def.attackSprite), fwd = group(u) === 'E' ? -1 : 1;
      let sp = X.sprite(u.def.sprite), f = sp ? CE.animFrame(sp, X.now) : 0;
      if (atk && since < 330) { sp = atk; f = Math.min(CE.frameCount(atk) - 1, Math.floor(since / (330 / CE.frameCount(atk)))); }
      const maxW = Math.min(s.w - 8, 150), maxH = L.three ? s.h + 6 : Math.min(s.h - 48, 132);
      const w0 = sp ? sp.w : 16, h0 = sp ? sp.h : 22, tall = Math.max(h0, Math.round((Number(u.def.unit) || Number(S.unitPx) || V.PW) * 1.5)); // 키가 한 칸 반(치비 캐릭터)인 그림을 기준으로 배율을 잡는다 → 작은 그림(슬라임)은 작게, 점의 크기는 서로 같게
      const sc = Math.max(1, Math.floor(Math.min(maxW / w0, maxH / tall) * (Number(u.def.scale) || 1))), w = w0 * sc, h = h0 * sc;
      let ox = 0, oy = 0;
      if (since >= 0 && since < 200) ox += fwd * Math.sin(since / 200 * Math.PI) * 12;                        // 카드를 낼 때 앞으로 내딛는다
      else if (u.bump && X.now - u.bump.t < 160) ox += fwd * Math.sin((X.now - u.bump.t) / 160 * Math.PI) * 7;
      if (X.now - u.flashT < 140) ox -= fwd * 3;                                                               // 맞으면 움찔
      const cx = Math.round(s.x + s.w / 2), x = Math.round(s.x + (s.w - w) / 2 + ox), y = Math.round(s.y + s.h - 13 - h + oy);
      u._top = y;
      { // 발밑 그림자: 단상 위의 납작한 타원
        const sw = Math.round(Math.max(22, w * 0.84)), x0 = cx - (sw >> 1), fy = s.y + s.h - 16;
        ctx.fillStyle = 'rgba(12,8,28,.45)'; ctx.fillRect(x0 + 5, fy - 1, sw - 10, 1); ctx.fillRect(x0, fy, sw, 4); ctx.fillRect(x0 + 5, fy + 4, sw - 10, 1);
      }
      if (B && B.focus === u) { const col = 'rgba(255,90,90,' + (0.75 + 0.25 * Math.sin(X.real / 160)) + ')'; if (X.corners) X.corners(x - 4, y - 4, w + 8, h + 8, col, 9, 2); else { ctx.strokeStyle = col; ctx.strokeRect(x - 3, y - 3, w + 6, h + 6); } } // 집중 공격 대상: 붉은 꺾쇠
      if (u.spawnT && X.now - u.spawnT < 300) ctx.globalAlpha = (X.now - u.spawnT) / 300;
      const dim = !!X.lightAt && !X.lightAt(u.x, u.y), hid = !!X.unitHidden && X.unitHidden(u); // 전투 방식 "어둠"(modes.js): 어둠 속에 선 캐릭터는 흐릿하고, 적이면 체력·예고가 가려진다
      if (dim) ctx.globalAlpha *= 0.45;
      if (sp) CE.drawSprite(ctx, sp, x, y, sc, u.face === 3, f);
      else if (u.spawner) CE.drawSpawner(ctx, u.spo.style, u.spo.color, cx - 16, s.y + s.h - 45, X.now);
      else { ctx.fillStyle = u.side === 'enemy' ? '#d9534f' : '#5bc0de'; ctx.fillRect(x, y, w, h); }
      ctx.globalAlpha = 1;
      if (X.now - u.flashT < 110) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x, y, w, h); }
      // 체력 띠: 발밑에, 띠 위에 "48 / 60". 방어는 그 왼쪽의 파란 방패 칩
      const bw = Math.min(s.w - 12, L.three ? 60 : 88), bh = L.three ? 7 : 10, bx = Math.round(s.x + (s.w - bw) / 2), by = s.y + s.h - (L.three ? 8 : 9);
      if (!u.invul) X.hpBar(u, bx, by, bw, bh, { hid, col: u.side === 'enemy' || u === G.player ? 'enemy' : '', text: hid ? '?' : u.hp + (L.three ? '/' : ' / ') + u.maxHp, size: L.three ? 8 : 9 });
      if (u.block && !hid) X.blockChip(bx - 2, by + bh / 2, u.block);
      // 머리 위로 쌓아 올린다: 걸린 기믹 → 다음 행동 꼬리표(칼 + 숫자) → 이름
      let ty = y - 3;
      if (X.statusRow(u, Math.round(s.x + 4), ty - 12)) ty -= 15;
      if (u.summoned && u.life > 0) T.draw(ctx, u.life + '턴', s.x + s.w - 4, y, { color: '#bfe9ff', align: 'right', size: 10, shadow: '#000000' });
      if (!hid) ty -= X.intentTag(u, cx, ty);
      if (!L.three) T.draw(ctx, u.name, cx, Math.max(L.top - 2, ty - 14), { align: 'center', size: 10, color: u.side === 'enemy' ? '#ffb3b3' : '#b3e5ff', fitW: s.w - 4, shadow: '#000000' });
      else if (u === G.player && B && B.turn === 'player') X.turnMark(cx, ty);
      if (!L.three && u === G.player && B && B.turn === 'player') X.turnMark(cx, Math.max(L.top - 2, ty - 14) - 1); // 지금 차례: 이름 위의 ▼
      if (X.modeDrawUnit) X.modeDrawUnit(u, s); // 전투 방식이 캐릭터 위에 얹는 표시 (유혹 게이지 등)
    }
    function cover(sp, a) {
      if (!sp) return;
      const c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now)), k = Math.max(VW / c.width, VH / c.height), w = c.width * k, h = c.height * k;
      ctx.globalAlpha = a == null ? 1 : a; ctx.drawImage(c, (VW - w) / 2, (VH - h) / 2, w, h); ctx.globalAlpha = 1;
    }
    X.duelDraw = function () {
      const d = (G.duel && G.duel.def) || {}, L = lay(), hi = X.battleHi ? X.battleHi() : {}, bg = X.sprite(d.bg);
      if (bg) { // 대전에 정해 둔 배경 그림: 그 그림을 화면에 가득 채우고 바닥만 어둡게 깐다
        ctx.fillStyle = d.color || '#141622'; ctx.fillRect(0, 0, VW, VH);
        cover(bg);
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, L.bot - 26, VW, VH - L.bot + 26);
        ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(0, L.bot - 26, VW, 1);
      } else scenery(d, (L.three ? L.top + L.rh : L.bot) - 32, L.bot + 6);
      ctx.save();
      if (X.now < G.shakeT) ctx.translate(X.rand(-2, 2), X.rand(-2, 2));
      const t = mouse.tile;
      for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
        const s = slot(x, y, L); if (!s) continue;
        const c = hi[x + ',' + y];
        if (X.modeDrawCell) X.modeDrawCell(x, y, s); // 전투 방식: 지형 띠 · 어둠 덮개 (modes.js)
        if (c && typeof c !== 'string') hiBox(c, s);
        if (t && t.x === x && t.y === y && (c || X.unitAt(x, y))) { const hy = s.y + Math.round(s.h * 0.3); if (X.corners) X.corners(s.x + 2, hy - 1, s.w - 4, s.y + s.h - 1 - hy, 'rgba(255,255,255,.85)', 7, 1); else { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.strokeRect(s.x + 3.5, hy + 0.5, s.w - 7, s.h - Math.round(s.h * 0.3) - 3); } } // 가리킨 자리: 흰 꺾쇠
        const tr = G.traps.find(q => q.x === x && q.y === y);
        if (tr && X.trapVisible(tr)) X.drawStruct(tr, Math.round(s.x + s.w / 2 - V.TW / 2), Math.round(s.y + s.h - 12 - V.TH));
      }
      for (let y = 0; y < AH; y++) for (const u of G.units) { if (!u.alive || u.y !== y) continue; const s = slot(u.x, u.y, L); if (s) drawU(u, s, L); }
      for (const a of G.anims) { // 이펙트: 맞는 캐릭터 위에 크게
        const i = Math.floor((X.now - a.t) / a.ms); if (i >= a.frames.length) continue;
        for (const c of a.cells) { const s = slot(c[0], c[1], L); if (!s) continue; const z = Math.min(s.w, L.three ? s.h : 72); ctx.drawImage(a.frames[i], Math.round(s.x + (s.w - z) / 2), Math.round(s.y + s.h - 14 - z), z, z); }
      }
      G.anims = G.anims.filter(a => X.now - a.t < a.frames.length * a.ms);
      for (const f of G.floats) {
        const s = slot(f.x, f.y, L) || slot(f.x, 1, L) || { x: VW / 2, y: 60, w: 0, h: 100 }, u = X.unitAt(f.x, f.y), k = (X.now - f.t) / 900;
        T.draw(ctx, f.text, s.x + s.w / 2, (u && u._top != null ? u._top : s.y + s.h / 2) - 8 - k * 24, { color: f.color, align: 'center', bold: true, shadow: '#000000' });
      }
      G.floats = G.floats.filter(f => X.now - f.t < 900);
      ctx.restore();
      if (G.flash) { const k = 1 - (X.now - G.flash.t) / 180; if (k > 0) { ctx.globalAlpha = k * 0.35; ctx.fillStyle = G.flash.color; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; } else G.flash = null; }
      if (d.name) T.draw(ctx, d.name, VW / 2, 8, { align: 'center', color: (CE.ROOM_KINDS[d.rank === 'elite' ? 'elite' : d.rank === 'boss' ? 'boss' : 'battle'] || ['', '#c8cce0'])[1], shadow: '#000000' });
    };
    const bs = X.scenes.battle, bm0 = bs.music;
    bs.music = function () { const d = G.duel && G.duel.def; return (d && d.bgm) || (bm0 ? bm0.call(bs) : null); };

    /* ================= 진행 ================= */
    const runOf = () => (G.cg ? CE.byId(P.runs, G.cg.run) : null);
    const nodeOf = (r, id) => (r ? r.nodes.find(n => n.id === id) : null) || null;
    const hubOn = () => !!(G.cg && !G.duel && !G.battle && runOf());
    const mainRun = () => CE.byId(P.runs, S.startRun) || P.runs.find(r => r.nodes.length) || null;
    let pending = null;
    X.titleRuns = () => P.runs.filter(r => r.title && r.nodes.length && !(S.mode === 'card' && r === mainRun()));
    X.startRun = (id) => { pending = id; X.startNew(); };
    X.cancelRun = () => { pending = null; };
    const ng0 = X.newGame;
    X.newGame = function (heroId) {
      const run = pending ? CE.byId(P.runs, pending) : (S.mode === 'card' && !X.opts.fast ? mainRun() : null);
      pending = null; G.duel = null; G.cg = null;
      if (!run || !run.nodes.length) return ng0.apply(this, arguments);
      const sm = S.startMap;
      withArena(() => { S.startMap = '__duel'; try { ng0.call(X, heroId); } finally { S.startMap = sm; } });
      G.units = []; G.traps = [];
      G.cg = { run: run.id, node: (nodeOf(run, run.start) || run.nodes[0]).id, phase: 'go', path: [] };
      if (run.own && (run.deck || []).some(e => CE.byId(P.cards, e.card))) { G.deck = []; G.box = []; } // 자기 덱만 쓰는 진행: 주인공의 시작 덱(맵 모험용)은 들고 오지 않는다
      (run.deck || []).forEach(e => { const cd = CE.byId(P.cards, e.card); for (let i = 0; cd && i < (Number(e.n) || 1); i++) { G.deck.push(X.mkCard(cd)); G.codex[cd.id] = 1; } }); // 이 진행에서만 더 들고 시작하는 카드
      X.log('진행 시작: ' + run.name);
    };
    // 카드 묶음 나누기: 자기 덱만 쓰는 진행(run.own)에서는 보상·카드 팩이 그 진행의 카드(run.pool, 없으면 시작 덱의 카드)에서만 나오고,
    // 그 카드들은 진행 밖(맵 모험)의 보상에는 나오지 않는다 — 주인공의 "보상 카드 목록"에 따로 넣어 둔 것은 그대로 나온다
    const runCards = (r) => { const ids = {}; (r.pool && r.pool.length ? r.pool : (r.deck || []).map(e => e.card)).forEach(id => { ids[id] = 1; }); return ids; };
    X.runCards = (r) => Object.keys(runCards(r));
    const cp0 = X.cardPool;
    X.cardPool = function () {
      const r = runOf();
      if (r && r.own) { const ids = runCards(r), l = P.cards.filter(c => ids[c.id]); if (l.length) return l; }
      const list = cp0.apply(this, arguments), hp = G.player && G.player.def && G.player.def.pool;
      if (r || (hp && hp.length)) return list;
      const ex = {}; P.runs.forEach(q => { if (q.own) Object.assign(ex, runCards(q)); (q.deck || []).forEach(e => { if (q.own) ex[e.card] = 1; }); });
      const out = list.filter(c => !ex[c.id]);
      return out.length ? out : list;
    };
    const snap0 = X.snapshot;
    X.snapshot = function () { const s = snap0.apply(this, arguments); if (G.cg) s.cg = G.cg; return s; };
    const load0 = X.loadGame;
    X.loadGame = function (data) {
      const d = data || X.readSave(); if (!d) return false;
      G.duel = null;
      const ok = d.map === '__duel' ? withArena(() => load0.call(X, d)) : load0.call(X, d);
      if (ok) { G.cg = d.cg && CE.byId(P.runs, d.cg.run) ? JSON.parse(JSON.stringify(d.cg)) : null; if (G.cg) { G.units = []; G.traps = []; } }
      return ok;
    };

    const kindTag = (n) => {
      const dd = (n.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean);
      if (n.kind === 'duel' || n.kind === 'pick') { const rk = dd.some(q => q.rank === 'boss') ? 'boss' : dd.some(q => q.rank === 'elite') ? 'elite' : 'battle'; return n.kind === 'pick' ? ['상대 고르기', CE.ROOM_KINDS[rk][1]] : CE.ROOM_KINDS[rk]; }
      return { shop: CE.ROOM_KINDS.shop, rest: CE.ROOM_KINDS.rest, event: CE.ROOM_KINDS.event, win: ['끝', '#ffd75e'] }[n.kind] || CE.ROOM_KINDS[''];
    };
    const foeLine = (dd) => { const m = {}; (dd.foes || []).forEach(id => { const c = CE.byId(P.chars, id); if (c) m[c.name] = (m[c.name] || 0) + 1; }); return Object.keys(m).map(k => k + (m[k] > 1 ? ' ×' + m[k] : '')).join(', '); };
    const nodeInfo = (n) => {
      const dd = (n.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean);
      if (n.kind === 'duel') return dd.length > 1 ? (n.hide ? '누가 나올지 모른다' : dd.map(q => q.name).join(' / ') + ' 중 하나') : dd.length ? (n.hide ? '???' : foeLine(dd[0])) : '(대전이 정해지지 않음)';
      if (n.kind === 'pick') return dd.length + '명 가운데 골라 한 판';
      if (n.kind === 'shop') return '물건 ' + (n.goods || []).length + '가지' + (Number(n.healPrice) > 0 ? ' · 회복' : '') + (Number(n.removePrice) > 0 ? ' · 카드 없애기' : '');
      if (n.kind === 'rest') return '체력 ' + (Number(n.heal) || 30) + '% 회복';
      if (n.kind === 'event') return n.desc || '무슨 일이 생긴다';
      return '여기까지 오면 승리';
    };
    const done = (n) => { const cg = G.cg; if (!cg) return; cg.path.push(n.id); cg.phase = 'done'; };
    function fight(n, duelId) {
      G.cg.phase = 'go';
      X.startDuel(duelId, { onEnd: (win) => { if (win && G.cg && G.cg.node === n.id) done(n); } });
    }
    function enter(n) {
      const cg = G.cg; if (!cg || X.busy || G.dialog) return;
      cg.node = n.id; cg.phase = 'go'; X.sfx('door');
      const pool = (n.pool || []).filter(id => { const q = CE.byId(P.duels, id); return q && (q.foes || []).some(c => CE.byId(P.chars, c)); });
      if (n.kind === 'duel') { if (!pool.length) { X.toast('이 칸에는 대전이 없어 지나간다'); done(n); } else fight(n, pool[X.rand(0, pool.length - 1)]); }
      else if (n.kind === 'pick') { if (!pool.length) done(n); else cg.phase = 'pick'; }
      else if (n.kind === 'shop') { done(n); X.openShop({ name: n.name || '상점', goods: n.goods || [], buys: !!n.buys, healPrice: n.healPrice, removePrice: n.removePrice, pick: n.pickN, reroll: n.reroll }); }
      else if (n.kind === 'rest') {
        const p = G.player, v = Math.min(p.maxHp - p.hp, Math.ceil(p.maxHp * (Number(n.heal) || 30) / 100));
        p.hp += v; if (Number(n.mind) && X.addMind) X.addMind(Number(n.mind), true);
        X.sfx('heal'); X.toast('쉬었다. 체력 +' + v, '#7dff8a'); done(n); X.save(true);
      }
      else if (n.kind === 'event') { const fin = () => { if (G.cg && G.cg.node === n.id && G.cg.phase === 'go') { done(n); X.save(true); } }; if (CE.byId(P.dialogs, n.dialog)) X.playDialog(n.dialog).then(fin, fin); else fin(); }
      else X.endGame(true);
    }
    // 갈림길 화면에 놓을 선택지들
    function options() {
      const cg = G.cg, r = runOf(), cur = nodeOf(r, cg.node);
      if (!cur) return [];
      if (cg.phase === 'go') return [{ n: cur, tag: kindTag(cur), name: cur.name || '?', info: nodeInfo(cur), go: () => enter(cur), duel: CE.byId(P.duels, (cur.pool || [])[0]) }];
      if (cg.phase === 'pick') return (cur.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean).map(q => ({ tag: CE.ROOM_KINDS[q.rank === 'boss' ? 'boss' : q.rank === 'elite' ? 'elite' : 'battle'], name: q.name, info: foeLine(q), go: () => fight(cur, q.id), duel: q }));
      return (cur.next || []).map(id => nodeOf(r, id)).filter(Boolean).map(n => ({ n, tag: kindTag(n), name: n.name || '?', info: nodeInfo(n), go: () => enter(n), duel: n.hide ? null : CE.byId(P.duels, (n.pool || [])[0]) }));
    }
    function hubDraw() {
      const cg = G.cg, r = runOf(), p = G.player, sc = SC.run || SC.title || {};
      X.backdrop(sc);
      const segs = [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  금 ', color: '#ffd75e' }, { t: String(G.gold) }, { t: '  덱 ' + G.deck.length, color: '#aab0c8' }];
      if (X.iconLine) { const il = [{ icon: 'ic_heart' }, { t: p.hp + '/' + p.maxHp + '  ' }, { icon: 'ic_coin' }, { t: G.gold + '  ' }, { icon: 'ic_deck' }, { t: String(G.deck.length) }]; X.panel(4, 4, X.iconLine(il, 0, 0, { dry: true }) + 13, 18); X.iconLine(il, 10, 7); } // 아이콘 띠 (runtime/skin.js)
      else { X.panel(4, 4, T.measure(segs, {}).w + 12, 18); T.draw(ctx, segs, 9, 7, {}); }
      X.button(VW - 128, 4, 58, 18, '덱', () => X.openDeck(), { color: '#8fd3ff' });
      X.button(VW - 62, 4, 58, 18, '메뉴', X.openMenu);
      X.bigText(r.name || '진행', VW / 2, 30, 1.7, sc.color || UI.accent);
      const path = cg.path.map(id => (nodeOf(r, id) || {}).name).filter(Boolean);
      T.draw(ctx, path.length ? '지나온 길: ' + path.slice(-6).join(' → ') : '첫 걸음', VW / 2, 62, { color: '#8e94ab', align: 'center', fitW: VW - 40 });
      const ops = options().slice(0, 4), cur = nodeOf(r, cg.node);
      const head = cg.phase === 'go' ? '다음 칸' : cg.phase === 'pick' ? '상대를 고르세요' : ops.length > 1 ? '갈림길 — 갈 곳을 고르세요' : ops.length ? '다음 칸' : '';
      T.draw(ctx, head, VW / 2, 84, { color: '#ffffff', align: 'center' });
      if (!ops.length) {
        X.bigText('길의 끝에 닿았다', VW / 2, 150, 1.6, UI.accent);
        X.button(VW / 2 - 60, 210, 120, 24, '마치기', () => X.endGame(true));
        return;
      }
      const w = 138, h = 196, gap = 12, x0 = Math.round((VW - (ops.length * (w + gap) - gap)) / 2), y = 104;
      ops.forEach((o, i) => {
        const x = x0 + i * (w + gap), hot = X.hot(x, y, w, h) && !G.dialog;
        X.panel(x, y, w, h, hot ? '#20243a' : UI.panel);
        ctx.fillStyle = o.tag[1]; ctx.fillRect(x, y, w, 3);
        if (hot) { ctx.strokeStyle = o.tag[1]; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
        T.draw(ctx, (ops.length > 1 ? (i + 1) + '. ' : '') + o.tag[0], x + w / 2, y + 10, { color: o.tag[1], align: 'center', bold: true });
        const foe = o.duel && CE.byId(P.chars, (o.duel.foes || [])[0]), sp = foe && X.sprite(foe.portrait || foe.sprite);
        if (sp) { const k = Math.max(1, Math.floor(Math.min(84 / sp.w, 84 / sp.h))); CE.drawSprite(ctx, sp, x + ((w - sp.w * k) >> 1), y + 30 + ((84 - sp.h * k) >> 1), k, false, CE.animFrame(sp, X.now)); }
        else T.draw(ctx, { shop: '상점', rest: '휴식', event: '?', win: '★' }[o.n ? o.n.kind : ''] || '?', x + w / 2, y + 56, { color: o.tag[1], align: 'center', size: 26 });
        T.draw(ctx, o.name, x + w / 2, y + 122, { color: '#ffffff', align: 'center', bold: true, fitW: w - 10 });
        T.draw(ctx, o.info, x + 8, y + 140, { color: '#aab0c8', maxW: w - 16, maxLines: 3, size: 11 });
        X.zone(x, y, w, h, () => { X.sfx('click'); o.go(); });
      });
      if (cg.phase === 'pick') X.button(VW / 2 - 50, 312, 100, 20, '돌아가기', () => { cg.phase = 'go'; }, { color: '#aab0c8' });
      else if (cg.phase === 'done' && cur) T.draw(ctx, '"' + (cur.name || '') + '" 을(를) 마쳤다', VW / 2, 316, { color: '#7dff8a', align: 'center' });
      T.draw(ctx, '고르기: 클릭 또는 숫자키 · 덱: D · 메뉴: Esc', VW / 2, VH - 16, { color: 'rgba(255,255,255,.45)', align: 'center' });
    }
    function hubKey(k) {
      if (X.busy) return;
      if (k === 'Escape' || k === 'm') X.openMenu();
      else if (k === 'd' || k === 'D') X.openDeck();
      else if (/^[1-4]$/.test(k)) { const o = options()[k - 1]; if (o) { X.sfx('click'); o.go(); } }
      else if (k === 'Enter' || k === ' ') { const ops = options(); if (ops.length === 1) { X.sfx('click'); ops[0].go(); } else if (!ops.length) X.endGame(true); }
    }
    // 진행 중에는 "탐험 화면" 자리에 갈림길 화면이 나온다 (상점·덱·메뉴를 닫으면 여기로 돌아온다)
    const f0 = X.scenes.field || {}, hub = { draw: hubDraw, key: hubKey, click() {}, cancel() {}, up() {}, music: () => (runOf() && runOf().bgm) || S.titleBgm };
    const fld = {};
    new Set(Object.keys(f0).concat(Object.keys(hub))).forEach(k => {
      fld[k] = function () { const t = hubOn() ? hub : f0; return typeof t[k] === 'function' ? t[k].apply(t, arguments) : t[k]; };
    });
    X.scenes.field = fld;

    /* ================= 화면 바로 보기 (에디터에서 원하는 화면을 곧바로 띄운다) ================= */
    CE.PREVIEWS = [['hand', '손패 · 카드 대전'], ['reward', '보상 고르기'], ['deck', '덱 편집'], ['codex', '도감'], ['pack', '카드 팩'], ['pick', '캐릭터 선택'], ['title', '제목 화면'], ['hub', '진행 (갈림길)']];
    X.preview = function (name, arg) {
      try {
        if (name === 'title') { G.scene = 'title'; return; }
        if (name === 'pick') { G.scene = 'pick'; return; }
        if (name === 'hub') { const r = CE.byId(P.runs, arg) || mainRun(); if (!r) return; pending = r.id; X.newGame(G.hero || undefined); return; }
        if (!G.player) X.newGame();
        if (G.battle || G.duel) return;
        const pool = X.cardPool();
        if (name === 'reward') { G.reward = { cards: pool.slice(0, 3), gold: 12, rules: [], hot: [] }; G.scene = 'reward'; }
        else if (name === 'deck') X.openDeck();
        else if (name === 'codex') { P.cards.forEach(c => { G.codex[c.id] = 1; }); G.scene = 'codex'; }
        else if (name === 'pack') X.openPack({ name: '카드 팩', count: 5 });
        else if (name === 'hand' || name === 'duel') {
          const foe = P.chars.find(c => c.side === 'enemy');
          const d = CE.byId(P.duels, arg) || P.duels.find(q => (q.foes || []).some(c => CE.byId(P.chars, c))) || (foe ? { name: '시험 대전', foes: [foe.id], reward: 'card' } : null);
          if (d) X.startDuel(d);
        }
      } catch (e) { X.fail('화면 바로 보기', e); }
    };
    if (X.api) { X.api.startDuel = (id) => X.startDuel(id); X.api.startRun = (id) => X.startRun(id); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
