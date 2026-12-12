/* 게임 런타임 — 탁자 시점 화면: 비 오는 밤 나루터 주막, 등잔 하나 켜진 평상 건너편에 탈을 쓴 판주가 앉아 있고, 내려다보이는 탁자 위에 패(카드 모양 말)가 놓인다
   규칙은 duel.js · battle.js 그대로이고 "그리는 법"만 바꾼다.
   · 그림은 전부 스프라이트다 — "역할 → 그림": P.settings.tableArt = { 역할: 스프라이트 id }. 그 역할이 비었거나 가리키는 그림이 지워졌으면 기본 그림(아래 ART 의 화가 함수를 작은 래스터로 구운 것)을 쓴다.
     어느 쪽이든 그리는 길은 "스프라이트 하나"뿐이다. 픽셀아트 탭에서 고칠 수 있게 그림은 모두 64×64 이하이고, 큰 것(방·탁자·지도)은 부품을 놓고 되풀이해 조립한다.
     CE.TABLE_ART = [{ role, group, name, cat, w, h, n(장면 수), note }] (에디터가 읽는 목록) · CE.tableArtDefaults() → [{ role, sprite:{ id:'ta_<역할>', name:'탁자 · …', cat, w, h, px, frames?, ms? } }] (새로 구운 것 — P.sprites 에 넣어 쓴다)
     CE.tableArtDefault(역할) → 메모리에 한 번 구워 둔 기본 그림 (런타임·에디터 미리보기용. 고치지 말 것)
       역할          크기    장면  쓰임
       dealer        64×57   3    판주의 머리(갓·탈). 마지막 장면 = 눈 감음, 그 앞 장면들 = 평소(여럿이면 ms 간격으로 돌아 눈빛이 일렁인다). 가운데 정렬, 클수록 배율 1 · 작으면 정수 배율
       robe          52×27   2    판주의 몸(도포). 장면 1 = 왼쪽 절반, 2 = 오른쪽 절반 (하나뿐이면 뒤집어 붙인다)
       sleeve        34×16   1    탁자에 얹은 소매(왼쪽. 오른쪽은 뒤집는다)
       wall          64×32   1    흙벽 (가로·세로 되풀이)          beam 16×6 · sill 16×4   도리 · 하인방 (가로 되풀이)          pillar 12×16   기둥 (세로 되풀이)
       window        44×56   2    창틀과 띠살. 장면 1 = 왼쪽 절반, 2 = 오른쪽 절반 (하나뿐이면 뒤집는다). 빈 곳(투명)으로 창밖이 보인다
       night         41×50   1    창밖의 밤 강 (가로 되풀이)          view 58×31  2   창밖 풍경: 장면 1 = 첫째 창(나룻배), 2 = 둘째 창(강 건너 등불)
       lantern       13×33   1    처마 끝 주막 등          floor 16×14   마룻바닥 (되풀이)
       wood          64×32   1    탁자 널의 나뭇결 (널마다 어긋나게 되풀이). 널 사이 금·모서리·못 자국의 색은 이 그림의 바탕색에서 떠 온다          knot 5×3   옹이
       lamp          12×29   1    등잔대 (맨 위 두 줄이 심지 — 불꽃이 그 위에 선다)          flame 4×10  4   불꽃          candle 6×12  2   초: 장면 1 = 켜진 초, 2 = 꺼진 밑동
       back          38×56   1    뒤집힌 패 (패 크기에 맞춰 가운데를 잘라 맞춘다)
       mat_<지형>    —       —    지형 깔개: mat_high 40×24 · mat_cover 44×30 · mat_mire 24×24 · mat_fire 16×16 · mat_altar 16×16(2장면). 자리 크기에 맞춰 가장자리는 그대로, 가운데는 되풀이한다.
                                  스크립트로 더한 지형도 mat_<id> 역할에 그림을 이으면 그 그림으로 깔린다 (없으면 지형 색의 네모)          fire 2×7  5   불길 한 가닥 (장면 = 높이)
       paper         60×28   1    길 지도 종이: 바깥 두 점 = 가장자리, 안쪽 = 되풀이 무늬          piece 10×15   길 지도의 말
       icon_<칸>     11×~11  1    칸 아이콘 (battle · elite · boss · pick · shop · rest · event · win). 모양만 쓰고 색은 칸의 상태에 따라 입힌다
     코드로 남긴 것은 그림이 아닌 것뿐이다: 불빛 번짐·어둠 점묘·비·그림자·늪의 방울 같은 효과, 패의 틀·체력 띠·쪽지·칸 동그라미 같은 화면 표시(다른 HUD 와 같다).
   · 대전(P.duels)에 view: 'table' 이 있으면 그 대전은 탁자 화면으로 그린다 (없으면 duel.js 의 마주 선 화면 그대로). 탁자 화면은 방을 직접 조립하므로 대전의 bg·color 는 쓰지 않는다.
     dealer: { name:'판주', anim:{ talk, play, hit, hurt, win, lose: 그림 id — 그 상황에 평소 그림 대신 나오는 그림(장면 여럿이면 움직임). 비우면 평소 그림 }, sprite:''(그림 id — 있으면 판주(머리·몸) 대신 이 그림 한 장. 비우면 tableArt 의 판주), color:'#e8a33d'(이름·자막 색. 눈빛은 그림에 그려진 색),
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

  /* ================= 그림: 기본 그림을 굽는 화가 함수들 =================
     화면(캔버스) 없이도 돌도록 아주 작은 래스터에 네모만 찍어 px 배열을 만든다. r(x, y, w, h, 색) — 색은 '#rrggbb', 반투명 'rgba()'(밑색과 섞어 불투명하게 굳힌다), 0(지움).
     o(f) = 장면 f 의 그림이 놓이는 원점(화가 함수가 쓰는 좌표에서 그림 왼쪽 위가 있는 곳). 그림 밖은 잘린다. */
  function raster(w, h, ground) {
    const out = new Array(w * h).fill(0);
    const rgb = (c) => { const n = parseInt(String(c).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const hex = (q) => '#' + ((1 << 24) | (Math.round(q[0]) << 16) | (Math.round(q[1]) << 8) | Math.round(q[2])).toString(16).slice(1);
    return { px: out, r(x, y, rw, rh, col) {
      let a = 1, c = col ? rgb(col) : null;
      if (col && col[0] !== '#') { const q = (/\(([^)]+)\)/.exec(col) || ['', '0,0,0,1'])[1].split(',').map(Number); c = q.slice(0, 3); a = q.length > 3 ? q[3] : 1; col = hex(c); }
      for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++) for (let i = Math.max(0, x); i < Math.min(w, x + rw); i++) {
        const k = j * w + i;
        if (!col || a >= 1) { out[k] = col || 0; continue; }
        const under = out[k] || ground; if (!under) continue;                                         // 투명한 곳에 얹힌 반투명은 버린다 (그림에는 불투명한 색만 남긴다)
        const u = rgb(under); out[k] = hex([u[0] + (c[0] - u[0]) * a, u[1] + (c[1] - u[1]) * a, u[2] + (c[2] - u[2]) * a]);
      }
    } };
  }
  const frame = (r, x, y, w, h, col) => { r(x, y, w, 1, col); r(x, y + h - 1, w, 1, col); r(x, y + 1, 1, h - 2, col); r(x + w - 1, y + 1, 1, h - 2, col); };
  const ICON_NAME = { battle: '대전', elite: '정예', boss: '보스', pick: '상대 고르기', shop: '상점', rest: '휴식', event: '이야기', win: '끝' };
  const ART = [
    /* ---- 판주 ---- */
    { role: 'dealer', group: '판주', name: '판주', cat: 'char', w: 64, h: 57, n: 3, ms: 190, ground: C.wall, o: () => [-32, -17], note: '머리(갓·탈). 마지막 장면 = 눈 감음, 그 앞 장면들 = 평소', paint(r, f) {
      for (let i = 0; i < 9; i++) { r(-17 - (i > 5 ? i - 5 : 0), 3 + i * 4, 1, 2, i & 1 ? '#6b4a22' : '#2e2118'); r(16 + (i > 5 ? i - 5 : 0), 3 + i * 4, 1, 2, i & 1 ? '#6b4a22' : '#2e2118'); } // 갓끈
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
      if (f < 2) { r(-7 + f, 12, 2, 1, C.amber); r(5 + f, 12, 2, 1, C.amber); r(-6, 12, 1, 1, C.core); r(6, 12, 1, 1, C.core); } // 눈구멍에 비친 등잔불 (마지막 장면은 감은 눈)
      // 갓 (챙은 그림 폭 64 에 맞춰 잘린다)
      r(-9, -17, 18, 15, C.ink); r(-9, -17, 1, 15, '#1d2233'); r(-8, -17, 16, 1, '#1d2233'); r(-9, -4, 18, 2, '#262c40');
      r(-27, -3, 54, 1, C.ink); r(-35, -2, 70, 2, C.ink); r(-31, 0, 62, 1, C.ink); r(-35, -2, 30, 1, '#1d2233'); r(-22, 1, 44, 1, 'rgba(7,8,13,.55)');
    } },
    { role: 'robe', group: '판주', name: '판주 몸', cat: 'ui', w: 52, h: 27, n: 2, o: (f) => [f ? 0 : -52, 31], note: '도포. 장면 1 = 왼쪽 절반, 2 = 오른쪽 절반 (하나뿐이면 뒤집어 붙임)', paint(r) {
      r(-20, 31, 40, 4, C.ink2); r(-33, 34, 66, 4, C.ink2); r(-44, 37, 88, 5, C.ink2); r(-52, 41, 104, 16, C.ink2);
      r(-33, 34, 14, 1, '#3a2c1e'); r(-44, 37, 11, 1, '#3a2c1e'); r(-52, 41, 8, 1, '#3a2c1e');         // 등잔 쪽 어깨에 걸린 빛
      for (let i = 0; i < 6; i++) { r(-7 + i, 33 + i * 2, 2, 2, '#6f7486'); r(5 - i, 33 + i * 2, 2, 2, '#4a4f63'); } // 동정
      r(-30, 46, 1, 11, '#161a26'); r(24, 44, 1, 13, '#161a26');
    } },
    { role: 'sleeve', group: '판주', name: '판주 소매', cat: 'ui', w: 34, h: 16, o: () => [0, -3], note: '탁자에 얹은 왼쪽 소매 (오른쪽은 뒤집어 그림)', paint(r) {
      r(4, -3, 26, 5, C.ink2); r(0, 1, 34, 11, C.ink2); r(2, 12, 30, 1, C.ink2); r(28, 3, 3, 8, '#23283b'); r(6, 4, 12, 1, '#161a26'); r(10, 8, 12, 1, '#161a26');
    } },
    /* ---- 방 ---- */
    { role: 'wall', group: '방', name: '벽', cat: 'ui', w: 64, h: 32, note: '흙벽 (가로·세로로 되풀이)', paint(r) {
      r(0, 0, 64, 32, C.wall); for (let i = 0; i < 8; i++) r(Math.floor(rnd(i, 1) * 57), Math.floor(rnd(i, 2) * 32), 2 + Math.floor(rnd(i, 3) * 6), 1, C.wall2); // 얼룩
    } },
    { role: 'beam', group: '방', name: '도리', cat: 'ui', w: 16, h: 6, note: '벽 맨 위의 들보 (가로로 되풀이)', paint(r) { r(0, 0, 16, 5, C.w0); r(0, 5, 16, 1, C.w1); } },
    { role: 'sill', group: '방', name: '하인방', cat: 'ui', w: 16, h: 4, note: '창 아래 가로대 (가로로 되풀이)', paint(r) { r(0, 0, 16, 4, C.w0); r(0, 0, 16, 1, C.w1); } },
    { role: 'pillar', group: '방', name: '기둥', cat: 'ui', w: 12, h: 16, note: '세로로 되풀이', paint(r) { r(0, 0, 12, 16, C.w0); r(0, 0, 2, 16, C.w1); } },
    { role: 'window', group: '방', name: '창살', cat: 'ui', w: 44, h: 56, n: 2, o: (f) => [f * 44, 0], note: '창틀과 띠살. 장면 1 = 왼쪽 절반, 2 = 오른쪽 절반. 투명한 곳으로 창밖이 보임', paint(r) {
      r(0, 0, 88, 56, C.w0); r(1, 1, 86, 54, C.w1); r(3, 3, 82, 50, 0);
      for (let x = 8; x < 80; x += 9) r(3 + x, 3, 1, 50, C.w1);                                         // 세로 살
      [6, 9, 12, 26, 29, 32, 41, 44, 47].forEach(o => r(3, 3 + o, 82, 1, C.w1));                        // 가로 살 (위·가운데·아래 세 묶음)
    } },
    { role: 'night', group: '방', name: '창밖 밤 강', cat: 'ui', w: 41, h: 50, note: '창 너머의 하늘과 강 (가로로 되풀이)', paint(r) {
      r(0, 0, 41, 30, C.navy); r(0, 30, 41, 20, C.navy2);
      for (let i = 0; i < 7; i++) r(2 + Math.floor(rnd(i, 148) * 31), 33 + Math.floor(rnd(i, 7) * 14), 3 + Math.floor(rnd(i, 9) * 5), 1, C.navy); // 잔물결
    } },
    { role: 'view', group: '방', name: '창밖 풍경', cat: 'ui', w: 58, h: 31, n: 2, o: () => [8, 10], note: '장면 1 = 첫째 창(나룻배), 2 = 둘째 창(강 건너 등불). 창살 뒤에 놓임', paint(r, f) {
      if (!f) { r(16, 33, 36, 3, C.ink2); r(20, 36, 28, 1, C.ink2); r(31, 10, 1, 23, C.ink2); r(32, 12, 9, 1, C.ink2); r(60, 22, 2, 14, C.ink2); r(56, 24, 10, 1, C.ink2); } // 매어 둔 나룻배와 말뚝
      else { r(58, 26, 2, 2, C.amber); r(58, 32, 1, 5, '#8a6a35'); r(59, 39, 1, 2, '#8a6a35'); r(8, 27, 30, 3, C.ink2); r(14, 24, 16, 3, C.ink2); } // 강 건너 등불 하나와 지붕 그림자
    } },
    { role: 'lantern', group: '방', name: '주막 등', cat: 'ui', w: 13, h: 33, o: () => [568, 5], note: '처마 끝에 매단 등', paint(r) {
      r(574, 5, 1, 9, C.w1); r(569, 14, 11, 2, C.w1); r(568, 16, 13, 15, '#5a2f1c'); r(570, 18, 9, 11, C.ember); r(572, 20, 5, 7, '#d08a3a'); r(569, 31, 11, 2, C.w1); r(574, 33, 1, 5, '#7a2a22');
    } },
    { role: 'floor', group: '방', name: '마룻바닥', cat: 'ui', w: 16, h: 14, note: '탁자 바깥 바닥 (되풀이)', paint(r) { r(0, 0, 16, 14, C.ink); r(0, 0, 16, 1, '#0b0c13'); } },
    /* ---- 탁자 ---- */
    { role: 'wood', group: '탁자', name: '나뭇결', cat: 'ui', w: 64, h: 32, note: '탁자 널 (널마다 어긋나게 되풀이). 금·모서리 색은 이 그림의 바탕색에서 나옴', paint(r) {
      r(0, 0, 64, 32, C.w3); for (let i = 0; i < 7; i++) r(Math.floor(rnd(i, 12) * 48), Math.floor(rnd(i, 11) * 32), 5 + Math.floor(rnd(i, 13) * 12), 1, rnd(i, 14) < 0.62 ? '#3a2719' : '#5a3f29');
    } },
    { role: 'knot', group: '탁자', name: '옹이', cat: 'ui', w: 5, h: 3, note: '탁자 군데군데에 놓임', paint(r) { r(0, 0, 5, 3, '#2e1e14'); r(1, 1, 3, 1, '#1e130c'); } },
    { role: 'lamp', group: '탁자', name: '등잔대', cat: 'ui', w: 12, h: 29, o: () => [-6, -28], note: '맨 위 두 줄 = 심지 (불꽃이 그 위에 섬)', paint(r) {
      r(0, -28, 1, 2, '#1a1410');
      r(-6, -2, 12, 3, C.w2); r(-6, -2, 12, 1, C.w4); r(-4, -4, 8, 2, C.w3);
      r(-1, -22, 2, 18, C.w3); r(-1, -22, 1, 18, C.w5); r(-3, -13, 6, 1, C.w4);
      r(-6, -25, 12, 3, C.w4); r(-5, -26, 10, 1, C.w5); r(-6, -23, 12, 1, C.w2);
    } },
    { role: 'flame', group: '탁자', name: '불꽃', cat: 'ui', w: 4, h: 10, n: 4, ms: 110, o: () => [-2, -10], note: '등잔과 초의 불 (장면이 차례로 돎)', paint(r, f) {
      const lean = f === 1 ? -1 : f === 3 ? 1 : 0;
      r(-2, -6, 4, 6, C.amber); r(-1 + lean, -9 - (f & 1), 2, 3, C.amber); r(-1, -5, 2, 4, C.amberL); r(-1, -3, 2, 2, C.core);
    } },
    { role: 'candle', group: '탁자', name: '초', cat: 'ui', w: 6, h: 12, n: 2, note: '어둠 방식의 불빛 수. 장면 1 = 켜진 초(타 들어가면 위에서부터 잘라 씀), 2 = 꺼진 밑동', paint(r, f) {
      const t = f ? 9 : 0;
      r(1, t, 4, 12 - t, C.paperL); r(4, t, 1, 12 - t, C.paperD); r(1, t, 4, 1, '#efe2bd');
      if (f) { r(0, 10, 6, 1, C.paperD); r(3, 7, 1, 2, '#1a1410'); }
    } },
    /* ---- 대전 ---- */
    { role: 'back', group: '대전', name: '뒤집힌 패', cat: 'ui', w: 38, h: 56, note: '어둠 속이라 보이지 않는 상대의 패 (패 크기에 맞춰 가운데를 잘라 씀)', paint(r) {
      const w = 36, h = 54;
      r(0, 0, 38, 56, C.ink); r(1, 1, w, h, '#2b2238'); frame(r, 2, 2, w - 2, h - 2, '#5a4a6e');
      for (let j = 4; j < h - 5; j += 4) for (let i = 4 + ((j >> 2) & 1) * 2; i < w - 5; i += 4) r(1 + i, 1 + j, 2, 2, '#3c3150');
      const mx = 1 + (w >> 1), my = 1 + (h >> 1); r(mx - 1, my - 4, 2, 8, C.ember); r(mx - 4, my - 1, 8, 2, C.ember); r(mx - 1, my - 1, 2, 2, C.amberL);
    } },
    { role: 'mat_high', group: '대전', name: '지형 고지', cat: 'ui', w: 40, h: 24, note: '돌 받침대 (가운데가 자리 크기만큼 되풀이됨)', paint(r) {
      const W = 40, H = 24;
      r(0, H - 9, W, 9, '#3d3832'); r(0, H - 2, W, 2, '#2a2622'); for (let i = 5; i < W - 3; i += 9) r(i, H - 8, 1, 6, '#2a2622');
      r(0, 0, W, H - 9, '#6a6258'); r(0, 0, W, 1, '#8a8174'); r(0, 0, 1, H - 9, '#8a8174'); r(2, H - 11, W - 4, 1, '#e2b65a');
    } },
    { role: 'mat_cover', group: '대전', name: '지형 엄폐', cat: 'ui', w: 44, h: 30, note: '양옆에 세운 낮은 병풍 (가운데는 투명 — 패가 놓임)', paint(r) {
      const w = 38, h = 24, ac = '#7fa8c9';
      r(6, 0, w - 6, 8, C.ink); r(7, 1, w - 8, 6, C.w2); for (let i = 5; i < w - 9; i += 7) r(3 + i, 2, 5, 4, '#9c8a63'); r(7, 1, w - 8, 1, ac);
      [1, w - 1].forEach(qx => { r(qx - 1, 1, 8, h + 5, C.ink); r(qx, 2, 6, h + 3, C.w2); r(qx + 1, 3, 4, h + 1, '#9c8a63'); r(qx + 1, 21, 4, 1, C.w2); r(qx + 1, 3, 4, 1, ac); });
    } },
    { role: 'mat_mire', group: '대전', name: '지형 늪', cat: 'ui', w: 24, h: 24, note: '얼룩진 물웅덩이 (방울은 효과로 얹힘)', paint(r) {
      const w = 24, h = 25;
      r(2, 0, w - 4, h - 1, '#1c2418'); r(0, 3, w, h - 7, '#1c2418'); r(2, 2, w - 4, h - 5, '#2d3a26'); r(5, 5, w - 12, h - 12, '#374a2d'); r(3, h - 2, w - 6, 1, '#6f8f4e');
    } },
    { role: 'mat_fire', group: '대전', name: '지형 불길', cat: 'ui', w: 16, h: 16, note: '그을린 자리 (둘레에 "불길 한 가닥"이 놓임)', paint(r) { r(0, 0, 16, 16, '#170b07'); r(2, 2, 12, 12, '#3a160c'); } },
    { role: 'mat_altar', group: '대전', name: '지형 제단', cat: 'ui', w: 16, h: 16, n: 2, ms: 300, note: '돌판과 네 귀퉁이 향불 (장면이 번갈아 깜빡임)', paint(r, f) {
      r(0, 0, 16, 16, '#3f3b3a'); r(1, 1, 14, 14, '#5b5654'); r(1, 1, 14, 1, '#77706a'); frame(r, 3, 3, 10, 10, '#c79bff');
      [[1, 1], [13, 1], [1, 13], [13, 13]].forEach((q, i) => r(q[0], q[1], 2, 2, (i + f) % 2 ? C.amber : C.core));
    } },
    { role: 'fire', group: '대전', name: '불길 한 가닥', cat: 'ui', w: 2, h: 7, n: 5, note: '불길 지형 둘레의 불 (장면 = 높이, 낮은 것부터)', paint(r, f) {
      const hh = 3 + f; r(0, 7 - hh, 2, hh, '#d0481f'); r(0, 7 - Math.max(1, hh - 2), 2, Math.max(1, hh - 2), C.amber); if (hh > 4) r(0, 5, 1, 2, C.core);
    } },
    /* ---- 길 지도 ---- */
    { role: 'paper', group: '길 지도', name: '지도 종이', cat: 'ui', w: 60, h: 28, note: '바깥 두 점 = 종이 가장자리, 안쪽 = 되풀이되는 무늬', paint(r) {
      r(0, 0, 60, 28, C.paperD); r(2, 2, 56, 24, C.paper); [1, 9, 17].forEach(j => r(2, 2 + j, 56, 1, '#b09d73')); r(22, 14, 5, 1, '#a4916a');
    } },
    { role: 'piece', group: '길 지도', name: '말', cat: 'ui', w: 10, h: 15, o: () => [-5, -14], note: '지금 있는 칸에 서는 나무 말', paint(r) {
      r(-5, -3, 10, 4, C.ink); r(-4, -10, 8, 8, C.ink); r(-3, -14, 6, 5, C.ink);
      r(-4, -2, 8, 2, C.w4); r(-3, -9, 6, 7, C.amber); r(-3, -9, 2, 7, C.amberL); r(-2, -13, 4, 4, C.amberL); r(-2, -13, 1, 2, C.core); r(1, -8, 2, 6, C.ember);
    } }
  ].concat(Object.keys(ICONS).map(k => ({ role: 'icon_' + k, group: '길 지도', name: '칸 아이콘 ' + ICON_NAME[k], cat: 'icon', w: 11, h: ICONS[k].length, note: '모양만 쓰임 (색은 칸의 상태에 따라 입혀짐)',
    paint(r) { ICONS[k].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') r(i, j, 1, 1, '#2a1606'); }); } })));
  // 판주의 상황별 머리: 평소 머리 그림 위에 눈·입만 덧그린다 (말할 때 · 웃을 때 = 때렸을 때·이겼을 때 · 찡그릴 때 = 맞았을 때·졌을 때)
  (function () {
    const base = ART.find(a => a.role === 'dealer'), jaw = (r) => { r(-10, 24, 20, 4, C.ink); r(-9, 28, 18, 4, C.mask); r(-9, 28, 3, 4, C.maskL); r(6, 28, 3, 4, C.maskD); r(-6, 32, 12, 3, C.mask); r(-6, 32, 2, 3, C.maskL); r(4, 32, 2, 3, C.maskD); r(-4, 30, 8, 1, C.maskD); };
    const mk = (role, name, ms, note, paint) => ({ role, group: '판주', name, cat: 'char', w: base.w, h: base.h, n: 2, ms, ground: base.ground, o: base.o, note, paint });
    ART.splice(ART.indexOf(base) + 1, 0,
      mk('dealer_talk', '판주 · 말할 때', 150, '대사 쪽지가 떠 있는 동안 되풀이된다 (장면 1 = 입 다묾, 2 = 입 벌림)', (r, f) => { base.paint(r, 0); if (f) jaw(r); }),
      mk('dealer_laugh', '판주 · 웃을 때', 110, '판주 쪽이 때렸을 때, 판주가 이겼을 때', (r, f) => { base.paint(r, 2); r(-9, 12, 6, 2, C.amber); r(3, 12, 6, 2, C.amber); r(-7, 12, 2, 1, C.core); r(5, 12, 2, 1, C.core); r(-10, 10, 8, 1, C.mask); r(2, 10, 8, 1, C.mask); r(-10, 8, 8, 1, C.maskD); r(2, 8, 8, 1, C.maskD); if (!f) jaw(r); }),
      mk('dealer_hurt', '판주 · 찡그릴 때', 120, '판주 쪽이 크게 맞거나 쓰러졌을 때, 판주가 졌을 때', (r, f) => { base.paint(r, 2); r(-10, 10, 3, 1, C.ink); r(-7, 11, 5, 1, C.ink); r(7, 10, 3, 1, C.ink); r(2, 11, 5, 1, C.ink); r(-11, 23, 22, 3, C.mask); r(-7 + f, 24, 14, 1, C.ink); r(-8 + f, 25, 2, 1, C.ink); r(6 + f, 25, 2, 1, C.ink); if (f) { r(-12, 6, 1, 3, '#9fd0ff'); r(-12, 9, 2, 1, '#9fd0ff'); } }));
  })();
  const bake = (a) => {
    const fr = [];
    for (let f = 0; f < (a.n || 1); f++) { const ras = raster(a.w, a.h, a.ground), o = a.o ? a.o(f) : [0, 0]; a.paint((x, y, w, h, col) => ras.r(x - o[0], y - o[1], w, h, col), f); fr.push(ras.px); }
    const s = { id: 'ta_' + a.role, name: '탁자 · ' + a.name, cat: a.cat, w: a.w, h: a.h, px: fr[0] };
    if (fr.length > 1) { s.frames = fr.slice(1); s.ms = a.ms || 160; }
    return s;
  };
  let DEF = null;
  const defaults = () => { if (!DEF) { DEF = {}; ART.forEach(a => { DEF[a.role] = bake(a); }); } return DEF; };
  CE.TABLE_ART = ART.map(a => ({ role: a.role, group: a.group, name: a.name, cat: a.cat, w: a.w, h: a.h, n: a.n || 1, note: a.note || '' }));
  CE.tableArtDefaults = () => ART.map(a => ({ role: a.role, sprite: bake(a) }));
  CE.tableArtDefault = (role) => defaults()[role] || null;
  // 지형 깔개가 놓이는 곳: rect(자리 깔개 네모 x, y, w, h) → 그림이 덮는 네모 · mg = 늘이지 않는 가장자리 [왼, 위, 오른, 아래] · sh = 그림자 [x, y, w, h, 진하기]
  const MATS = {
    high: { rect: (x, y, w, h) => [x, y - 4, w, h + 4], mg: [2, 1, 2, 11], sh: (x, y, w, h) => [x + 1, y + h, w, 2, 0.45] },
    cover: { rect: (x, y, w, h) => [x - 3, y - 9, w + 6, h + 6], mg: [8, 9, 8, 3], sh: (x, y, w, h) => [x + 2, y + 3, w - 4, h - 3, 0.3] },
    mire: { rect: (x, y, w, h) => [x, y + 1, w, h - 1], mg: [6, 6, 8, 8] },
    fire: { rect: (x, y, w, h) => [x, y + 2, w, h - 2], mg: [3, 3, 3, 3] },
    altar: { rect: (x, y, w, h) => [x, y, w, h], mg: [4, 4, 4, 4], sh: (x, y, w, h) => [x + 1, y + h, w, 2, 0.45] }
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group;
    const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const px = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const box = (x, y, w, h, col, lw) => { lw = lw || 1; px(x, y, w, lw, col); px(x, y + h - lw, w, lw, col); px(x, y + lw, lw, h - lw * 2, col); px(x + w - lw, y + lw, lw, h - lw * 2, col); };
    const st = { line: null, act: null, hitT: 0, sleeveT: -1e9, maxLight: 0, room: undefined, dith: {} };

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

    /* ================= 그림 꺼내 쓰기 ================= */
    // 역할의 그림: 프로젝트가 이어 둔 그림(P.settings.tableArt) → 없으면 기본 그림
    const art = (role) => { const id = (S.tableArt || {})[role], sp = id ? X.sprite(id) : null; return sp && sp.px && sp.w > 0 && sp.h > 0 ? sp : defaults()[role] || null; };
    const cvOf = (sp, f) => CE.spriteCanvas(sp, clamp(f || 0, 0, CE.frameCount(sp) - 1));
    // 그림이 바뀌었는지: 스프라이트의 캔버스는 그림을 고치면(CE.invalidateSprite) 새로 만들어지므로 그 캔버스가 같은지만 본다
    const seen = new WeakMap(); let seenN = 0;
    const tok = (sp) => { let s = ''; for (let f = 0, n = CE.frameCount(sp); f < n; f++) { const c = CE.spriteCanvas(sp, f); let i = seen.get(c); if (!i) seen.set(c, i = ++seenN); s += i + '.'; } return s; };
    const keyOf = (roles) => roles.map(q => tok(art(q))).join('|');
    const modeCol = (sp) => { const n = {}; let best = '#000000', bn = 0; for (const c of sp.px) { if (!c) continue; const v = n[c] = (n[c] || 0) + 1; if (v > bn) { bn = v; best = c; } } return /^#[0-9a-f]{6}$/i.test(best) ? best : '#4b3322'; }; // 가장 많이 쓰인 색 = 바탕색
    const tile = (c, sp, f, x0, y0, w, h) => { const img = cvOf(sp, f); for (let y = 0; y < h; y += sp.h) for (let x = 0; x < w; x += sp.w) { const sw = Math.min(sp.w, w - x), sh = Math.min(sp.h, h - y); c.drawImage(img, 0, 0, sw, sh, x0 + x, y0 + y, sw, sh); } }; // 되풀이해 채운다
    const half = (c, sp, side, x, y, k) => CE.drawSprite(c, sp, x, y, k || 1, side > 0 && CE.frameCount(sp) < 2, side);     // 절반짜리 그림: 장면이 둘이면 그 장면, 하나면 뒤집어서
    // 그림을 네모에 맞춘다: 가장자리(mg)는 그대로 두고 가운데는 모자라면 되풀이, 남으면 한가운데만 잘라 쓴다 (늘이지 않으므로 점이 뭉개지지 않는다)
    const segs = (S0, D, a, b) => {
      if (D === S0) return [[0, S0, 0]];
      if (a + b >= S0 || a + b >= D) return null;
      const out = [[0, a, 0]], ms = S0 - a - b, md = D - a - b;
      if (md <= ms) out.push([a + ((ms - md) >> 1), md, a]); else for (let o = 0; o < md; o += ms) out.push([a, Math.min(ms, md - o), a + o]);
      out.push([S0 - b, b, D - b]); return out;
    };
    function fit(sp, f, x, y, w, h, mg) {
      const img = cvOf(sp, f), xs = segs(sp.w, w, mg[0], mg[2]), ys = segs(sp.h, h, mg[1], mg[3]);
      if (!xs || !ys) { ctx.drawImage(img, x, y, w, h); return; }                                      // 가장자리보다 작은 그림: 통째로 맞춘다
      for (const q of ys) for (const p of xs) if (p[1] > 0 && q[1] > 0) ctx.drawImage(img, p[0], q[0], p[1], q[1], x + p[2], y + q[2], p[1], q[1]);
    }

    /* ================= 방과 탁자 (움직이지 않는 그림 — 부품을 한 번 조립해 두고 쓴다) ================= */
    const tblL = (y) => Math.round(140 - 120 * (y - FAR_Y) / (VH - FAR_Y)), tblR = (y) => VW - tblL(y); // 탁자의 왼쪽·오른쪽 가장자리 (아래로 올수록 넓어진다)
    const WIN = [[148, 14, 82, 50], [410, 14, 82, 50]];
    const ROOM = ['floor', 'wall', 'beam', 'sill', 'pillar', 'night', 'view', 'window', 'lantern', 'wood', 'knot', 'lamp'];
    function windowAt(c, k) { // 띠살창 너머로 보이는 밤 나루: 창밖 → 풍경 → 창살
      const w = WIN[k], vw = art('view'), wn = art('window'), mx = w[0] + (w[2] >> 1);
      tile(c, art('night'), 0, w[0], w[1], w[2], w[3]);
      c.drawImage(cvOf(vw, k), 0, 0, Math.min(vw.w, w[2] - 8), Math.min(vw.h, w[3] - 10), w[0] + 8, w[1] + 10, Math.min(vw.w, w[2] - 8), Math.min(vw.h, w[3] - 10));
      half(c, wn, 0, mx - wn.w, w[1] - 3); half(c, wn, 1, mx, w[1] - 3);
    }
    function lampStand(c) { // 등잔대 (받침 아래 가운데가 LAMP)
      const sp = art('lamp');
      R(c, LAMP.x - (sp.w >> 1) - 3, LAMP.y + 1, sp.w + 6, 2, 'rgba(0,0,0,.35)');
      CE.drawSprite(c, sp, LAMP.x - (sp.w >> 1), LAMP.y + 1 - sp.h, 1, false, 0);
    }
    function tableTop(c) { // 탁자(평상): 일곱 장의 널이 건너편으로 모여든다. 널마다 나뭇결 그림을 어긋나게 되풀이하고 밝기를 조금씩 달리한다
      const wd = art('wood'), W = wd.w, H = wd.h, base = modeCol(wd), N = 7, TONE = [1, 0.935, 1.05, 0.92, 1, 1.04, 0.955], memo = {};
      const tone = (col, k) => memo[col + k] || (memo[col + k] = TONE[k] === 1 || !/^#[0-9a-f]{6}$/i.test(col) ? col : CE.shade(col, TONE[k]));
      const seam = CE.shade(base, 0.48), edge = CE.shade(base, 0.25), hi = CE.shade(base, 1.25);
      for (let y = FAR_Y; y < VH; y++) {
        const l = tblL(y), r = tblR(y), w = r - l;
        for (let k = 0; k < N; k++) {
          const a = l + Math.round(w * k / N), b = l + Math.round(w * (k + 1) / N), v = y - FAR_Y + k * 23, row = (v % H) * W, u0 = k * 19 + Math.floor(v / H) * 29;
          let x0 = a, cur = null;
          for (let x = a; x <= b; x++) { const col = x < b ? tone(wd.px[row + (x - a + u0) % W] || base, k) : null; if (col !== cur) { if (cur) R(c, x0, y, x - x0, 1, cur); x0 = x; cur = col; } } // 같은 색이 이어지는 만큼 한 번에
          if (k) R(c, a, y, 1, 1, seam);
        }
        R(c, l - 1, y, 1, 1, edge); R(c, r, y, 1, 1, edge); R(c, l, y, 1, 1, hi);
      }
      const kn = art('knot');
      for (let i = 0; i < 6; i++) { const y = FAR_Y + 30 + Math.floor(rnd(i, 21) * 220), x = tblL(y) + 20 + Math.floor(rnd(i, 22) * (tblR(y) - tblL(y) - 46)); CE.drawSprite(c, kn, x, y, 1, false, 0); } // 옹이
      const fl = tblL(FAR_Y), fw = tblR(FAR_Y) - fl;
      R(c, fl, FAR_Y, fw, 1, CE.shade(base, 1.62)); R(c, fl, FAR_Y + 1, fw, 1, hi); R(c, fl, FAR_Y + 2, fw, 1, CE.shade(base, 0.61)); // 먼 쪽 모서리
      for (let k = 0; k < N; k++) { const y = FAR_Y + 5, l = tblL(y), w = tblR(y) - l; R(c, l + Math.round(w * (k + 0.5) / N), y, 1, 1, edge); } // 못 자국
    }
    function drawRoom(c) {
      const wl = art('wall'), bm = art('beam'), sl = art('sill'), pl = art('pillar'), ln = art('lantern');
      R(c, 0, 0, VW, VH, C.ink);
      tile(c, art('floor'), 0, 0, FAR_Y + 6, VW, VH - FAR_Y - 6);                                      // 바닥 (탁자 바깥)
      tile(c, wl, 0, 0, 0, VW, FAR_Y + 6); tile(c, bm, 0, 0, 0, VW, bm.h); tile(c, sl, 0, 0, 66, VW, sl.h); // 흙벽 · 도리 · 하인방
      [98, 530].forEach(x => tile(c, pl, 0, x, 0, pl.w, FAR_Y + 40));                                  // 기둥
      windowAt(c, 0); windowAt(c, 1);
      CE.drawSprite(c, ln, 575 - ((ln.w + 1) >> 1), 5, 1, false, 0);                                   // 처마 끝 주막 등
      tableTop(c); lampStand(c);
    }
    function room() { // 방 그림이 하나라도 바뀌면(픽셀아트를 고쳤거나 다른 그림을 이었으면) 새로 조립한다
      const key = keyOf(ROOM);
      if (st.roomKey !== key) { st.roomKey = key; st.room = st.room || mk(VW, VH); if (st.room) { try { drawRoom(st.room.getContext('2d')); } catch (e) { st.room = null; } } }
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
    function flame(x, y) { // 불꽃 하나 (x = 가운데, y = 불꽃이 서는 바닥)
      const sp = art('flame'); CE.drawSprite(ctx, sp, x - (sp.w >> 1), y - sp.h, 1, false, CE.animFrame(sp, X.real + x * (sp.ms || 160)));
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
      const lampOn = !dark || now > 0, top = LAMP.y + 1 - art('lamp').h;                              // 등잔대 맨 위 (심지 두 줄)
      if (dark) lampStand(ctx);                                                                      // 어둠 위에 다시 그려 불만 떠 보이지 않게
      if (lampOn) { glow(LAMP.x, top - 2, dark ? 0.55 + 0.1 * Math.min(4, now) : 1); flame(LAMP.x, top + 2); }
      if (!dark) return;
      const n = Math.min(6, st.maxLight), burn = Number(light.burnIn), cd = art('candle'), cx0 = cd.w >> 1;
      for (let i = 0; i < n; i++) {
        const x = 440 + i * 11, y = 98 - (i & 1) * 3, on = i < now, last = on && i === now - 1 && burn > 0;
        px(x - 3, y, 7, 1, 'rgba(0,0,0,.35)');
        if (!on) { const f = CE.frameCount(cd) > 1 ? 1 : 0, hh = f ? cd.h : Math.max(1, cd.h >> 2); ctx.drawImage(cvOf(cd, f), 0, cd.h - hh, cd.w, hh, x - cx0, y - hh, cd.w, hh); continue; } // 꺼진 초 (장면이 하나뿐이면 밑동만)
        const hh = Math.max(1, Math.round(cd.h * (last ? clamp(3 + burn * 2, 4, 12) : 12) / 12));      // 곧 꺼질 초는 짧다: 위에서부터 그만큼만 잘라 세운다
        ctx.drawImage(cvOf(cd, 0), 0, 0, cd.w, hh, x - cx0, y - hh, cd.w, hh);
        if (i % 2 === 0) glow(x, y - hh - 4, 0.35);
        flame(x, y - hh - 1);
      }
    }

    /* ================= 판주 ================= */
    function say(kind, asToast) {
      const dl = dealerOf(), list = dl.lines && dl.lines[kind];
      if (!Array.isArray(list) || !list.length) return;
      const text = String(list[X.rand(0, list.length - 1)] || ''); if (!text) return;
      if (asToast) X.toast((dl.name || '판주') + ': ' + text, dl.color || C.amber);
      else { st.line = { text, t: X.real, ms: 1900 + Math.min(1600, text.length * 55) }; if (!acting()) act('talk', st.line.ms); }
    }
    // 판주의 몸짓(st.act): talk 말함 · play 카드를 냄 · hit 판주 쪽이 때림 · hurt 판주 쪽이 맞음 · win · lose. 그 동안 그 상황의 그림(dealer.anim[kind] 또는 탁자 화면 그림)과 몸짓이 나온다
    const acting = () => !!(st.act && X.real - st.act.t < st.act.ms);
    function act(kind, ms) { if (st.act && (st.act.kind === 'win' || st.act.kind === 'lose') && G.battle && kind !== 'win' && kind !== 'lose') return; st.act = { kind, t: X.real, ms: ms || 700 }; }
    const ACT_ROLE = { talk: 'dealer_talk', hit: 'dealer_laugh', win: 'dealer_laugh', hurt: 'dealer_hurt', lose: 'dealer_hurt' }, ACT_ALT = { win: 'hit', lose: 'hurt' };
    X.dealerAct = act;
    X.on('battleStart', () => { st.line = null; st.act = null; st.maxLight = 0; st.hitT = 0; if (isTable()) say('start'); });
    X.on('damage', (e) => { if (!isTable() || !e.target || !(e.amount > 0) || group(e.target) !== 'P') { if (isTable() && e.target && e.amount > 0 && e.target.side === 'enemy' && e.amount * 4 >= e.target.maxHp) act('hurt', 450); return; } act('hit', 650); if (X.real - st.hitT > 5000 && Math.random() < 0.6) { st.hitT = X.real; say('hit'); } });
    X.on('unitDied', (e) => { if (isTable() && e.unit && e.unit.side === 'enemy') { act('hurt', 800); say('hurt'); } });
    X.on('cardPlayed', (e) => { if (isTable() && e.unit && e.unit.side === 'enemy') { st.sleeveT = X.real; if (!acting()) act('play', 420); } });
    X.on('battleEnd', (e) => { const d = duelDef(); if (d && d.view === 'table') { act(e.win ? 'lose' : 'win', 2600); say(e.win ? 'lose' : 'win', true); } });
    // 판주. lean = 0..1 (몸을 기울여 다가온 정도 — 그림을 아래로 내리고, 바짝 다가오면 1.25배로 키운다)
    //   대전의 판주 그림(dealer.sprite)이 있으면 그 그림 한 장, 없으면 탁자 화면 그림의 판주(머리 dealer + 몸 robe). 소매(sleeve)는 어느 쪽이든 탁자에 얹힌다
    function drawDealer(lean) {
      const dl = dealerOf(), t = X.real;
      let down = Math.round(Math.sin(t / 1400) * 1.2) + Math.round(lean * 8), bx = Math.round(Math.sin(t / 2300)); const near = lean > 0.5 ? 1.25 : 1;
      const a = st.act, age = a ? t - a.t : 0, kind = a ? a.kind : '';
      const an = dl.anim || {}, actSp = kind ? X.sprite(an[kind]) || X.sprite(an[ACT_ALT[kind]]) : null, actRole = kind && !X.sprite(dl.sprite) && ACT_ROLE[kind] && (X.sprite((S.tableArt || {})[ACT_ROLE[kind]]) || !X.sprite((S.tableArt || {}).dealer)) ? art(ACT_ROLE[kind]) : null /* 판주 머리를 직접 그린 프로젝트에서는 그 상황 그림도 직접 넣었을 때만 바꾼다 */, cur = actSp || actRole;
      const dur = a ? Math.max(a.ms, cur && kind !== 'talk' ? CE.frameCount(cur) * (cur.ms || 160) : 0) : 0;
      const on = !!a && age < dur;
      if (a && !on) st.act = null;
      // 몸짓: 맞으면 움찔 떨고, 때리거나 이기면 어깨를 들썩이고, 말할 때는 끄덕이고, 지면 고개를 떨군다
      if (on) {
        if (kind === 'hurt') { if (age < 260) bx += (Math.floor(age / 40) & 1) ? 2 : -2; down -= Math.round(3 * Math.max(0, 1 - age / 400)); }
        else if (kind === 'hit' || kind === 'win') down += Math.round(Math.abs(Math.sin(age / 95)) * 2);
        else if (kind === 'talk') down += Math.round(Math.sin(age / 120) * 0.9);
        else if (kind === 'lose') down += Math.round(Math.min(1, age / 500) * 5);
        else if (kind === 'play') down += Math.round(Math.sin(Math.min(1, age / 420) * Math.PI) * 2);
      }
      const actF = (sp) => { const n = CE.frameCount(sp), i = Math.floor(age / (sp.ms || 160)); return kind === 'win' || kind === 'lose' ? Math.min(n - 1, i) : i % n; };
      const own = X.sprite(dl.sprite), zoom = (sp) => Math.max(1, Math.floor(Math.min(120 / sp.w, 76 / sp.h)));   // 큰 그림은 1배, 작은 캐릭터 그림은 정수 배로 판주 자리에 맞춘다
      if (own || (on && actSp)) { const sp = on && actSp ? actSp : own, k = zoom(sp) * near; CE.drawSprite(ctx, sp, CX - sp.w * k / 2 + bx, FAR_Y + 4 - sp.h * k + down, k, false, sp === own ? CE.animFrame(own, X.now) : actF(sp)); }
      else {
        const rb = art('robe'), hd0 = art('dealer'), hd = on && actRole ? actRole : hd0, k = zoom(hd0), n = CE.frameCount(hd), top = FAR_Y - 8 - hd.h * k + down, ry = Math.round(top + (FAR_Y + 10 - rb.h + down - top) * near); // 머리 꼭대기를 붙들고 키운다
        half(ctx, rb, 0, CX - rb.w * near + bx, ry, near); half(ctx, rb, 1, CX + bx, ry, near);
        const blink = hd === hd0 && n > 1 && ((t % 5300) < 150 || (t % 13100) < 110);                               // 가끔 눈을 감는다 = 마지막 장면
        CE.drawSprite(ctx, hd, CX - hd.w * k * near / 2 + bx, top, k * near, false, hd !== hd0 ? actF(hd) : blink ? n - 1 : n > 2 ? Math.floor(t / (hd.ms || 160)) % (n - 1) : 0);
      }
      // 탁자 위에 얹은 두 소매 (상대가 카드를 낼 때 오른 소매가 앞으로 나온다)
      const sl = art('sleeve'), play = clamp(1 - (t - st.sleeveT) / 420, 0, 1), reach = Math.round(Math.sin(play * Math.PI) * 9);
      [[-1, 0], [1, reach]].forEach(q => {
        const sx = CX + q[0] * 56 - (sl.w >> 1) - (q[0] > 0 ? Math.round(q[1] * 0.8) : 0), sy = 70 + q[1];
        px(sx + 3, sy + sl.h - 1, sl.w - 4, 2, 'rgba(0,0,0,.4)'); CE.drawSprite(ctx, sl, sx, sy, 1, q[0] > 0, 0);
      });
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
    function terrainMat(tr, s) { // 자리 밑에 깔린 지형: 그림(mat_<지형>)을 자리 크기에 맞춰 깐다. 지형의 색(tr.color)은 효과(방울)와 그림 없는 지형에만 쓴다
      const m = s.mini ? 3 : 6, x = s.x - m, y = s.y - 3, w = s.w + m * 2, h = s.h + (s.mini ? 5 : 9), t = X.real, ac = tr.color || '#c8cce0';
      const sp = art('mat_' + tr.id), q = MATS[tr.id] || { rect: (a, b, c, d) => [a, b, c, d], mg: [3, 3, 3, 3] };
      if (!sp) { px(x, y, w, h, CE.shade(ac, 0.3)); box(x, y, w, h, CE.shade(ac, 0.7)); [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]].forEach(p => px(p[0], p[1], 2, 2, ac)); return; } // 그림이 없는 지형(스크립트로 더한 것): 색 깔개
      if (q.sh) { const z = q.sh(x, y, w, h); px(z[0], z[1], z[2], z[3], 'rgba(0,0,0,' + z[4] + ')'); }
      const rc = q.rect(x, y, w, h); fit(sp, CE.animFrame(sp, t), rc[0], rc[1], rc[2], rc[3], q.mg);
      if (tr.id === 'mire') { // 늪: 올라오다 터지는 방울
        for (let i = 0; i < 6; i++) { const ph = (t / 1100 + rnd(i, s.x)) % 1, bx = x + 3 + Math.floor(rnd(i, s.x + 3) * (w - 8)), by = y + h - 4 - Math.floor(rnd(i, s.x + 5) * (i < 3 ? 6 : h - 8)); px(bx, by - Math.floor(ph * 3), ph > 0.8 ? 3 : 2, ph > 0.8 ? 1 : 2, ph > 0.8 ? ac : '#51683f'); }
      } else if (tr.id === 'fire') { // 불길: 그을린 자리 둘레로 불이 일렁인다 (가닥마다 박자가 다르다)
        const fr = art('fire'), n = CE.frameCount(fr), tongue = (fx, fy, k) => CE.drawSprite(ctx, fr, fx, fy - fr.h, 1, false, (((Math.floor(t / 90 + k * 1.7) % 5) * 3 + k) % 5) % n);
        for (let i = 0; i < w - 2; i += 3) tongue(x + 1 + i, y + h, i);
        for (let j = 8; j < h - 4; j += 6) { tongue(x, y + j, j); tongue(x + w - 2, y + j, j + 3); }
      }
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
    function cardBack(x, y, w, h) { fit(art('back'), 0, x - 1, y - 1, w + 2, h + 2, [3, 3, 3, 3]); } // 뒤집힌 패 (어둠 속이라 보이지 않는 상대)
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
      X.button(x + 14, by, 136, 20, '받아들인다 (1)', call(of.accept), { color: C.amberL });
      X.button(x + w - 150, by, 136, 20, can ? '거절한다 (2)' + (of.refuseCost ? ' 정신력 -' + of.refuseCost : '') : '거절 못 함 (정신력 부족)', call(of.refuse), { off: !can, color: '#aab0c8' });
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
    function icon(name, x, y, col) { const sp = art('icon_' + (ICONS[name] ? name : 'event')); ctx.drawImage(CE.tintedCanvas(sp, col), x + 5 - (sp.w >> 1), y - Math.max(0, (sp.h - 11) >> 1), sp.w, sp.h); } // 칸 아이콘: 그림의 모양에 색을 입힌다
    function disc(x, y, r, col) { for (let j = -r; j <= r; j++) { const hw = Math.round(Math.sqrt(r * r - j * j + r * 0.8)); px(x - hw, y + j, hw * 2 + 1, 1, col); } }
    function paperOn(c) { // 지도 종이: 아래로 넓어지는 종이를 한 줄씩 — 가장자리 두 점은 그림의 가장자리, 안쪽은 그림의 무늬를 되풀이 (띠마다 조금씩 어긋나게)
      const sp = art('paper'), img = cvOf(sp, 0), iw = Math.max(1, sp.w - 4), ih = Math.max(1, sp.h - 4), n = MAP.y1 - MAP.y0;
      for (let y = MAP.y0; y < MAP.y1; y++) {
        const j = y - MAP.y0, hw = Math.round(MAP.w0 + (MAP.w1 - MAP.w0) * j / n), jag = Math.round(rnd(y, 3) * 2), l = CX - hw - jag, w = hw * 2 + jag * 2;
        const sy = j < 2 ? j : j >= n - 2 ? sp.h - (n - j) : 2 + (j - 2) % ih, ph = ((l + 2 - CX + Math.floor((j - 2) / ih) * 23) % iw + iw) % iw;
        c.drawImage(img, 0, sy, 2, 1, l, y, 2, 1); c.drawImage(img, sp.w - 2, sy, 2, 1, l + w - 2, y, 2, 1);
        for (let x = l + 2, u = ph; x < l + w - 2;) { const sw = Math.min(iw - u, l + w - 2 - x); c.drawImage(img, 2 + u, sy, sw, 1, x, y, sw, 1); x += sw; u = 0; }
      }
      const fold = CE.shade(modeCol(sp), 0.9);
      for (let y = MAP.y0 + 2; y < MAP.y1 - 2; y += 2) R(c, CX - 1, y, 1, 1, fold);                      // 접힌 자국
    }
    function paper() {
      px(CX - MAP.w1 + 4, MAP.y1, MAP.w1 * 2 - 4, 3, 'rgba(0,0,0,.4)');
      const key = tok(art('paper'));
      if (st.paperKey !== key) { st.paperKey = key; st.paper = st.paper || mk(VW, VH); if (st.paper) { try { const g2 = st.paper.getContext('2d'); g2.clearRect(0, 0, VW, VH); paperOn(g2); } catch (e) { st.paper = null; } } }
      if (st.paper) ctx.drawImage(st.paper, 0, 0, VW, VH); else paperOn(ctx);
    }
    function piece(x, y) { // 말: 나무를 깎은 작은 조각
      const sp = art('piece');
      px(x - 5, y + 1, 11, 2, 'rgba(0,0,0,.4)');
      CE.drawSprite(ctx, sp, x - (sp.w >> 1), y + Math.round(Math.sin(X.real / 260) * 1.2) - sp.h, 1, false, CE.animFrame(sp, X.real));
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
      if (X.iconLine) { const il = [{ icon: 'ic_heart' }, { t: p.hp + '/' + p.maxHp + '  ' }, { icon: 'ic_coin' }, { t: G.gold + '  ' }, { icon: 'ic_deck' }, { t: String(G.deck.length) }]; X.panel(4, 4, X.iconLine(il, 0, 0, { dry: true }) + 13, 18); X.iconLine(il, 10, 7); } // 아이콘 띠 (runtime/skin.js)
      else { X.panel(4, 4, T.measure(segs, {}).w + 12, 18); T.draw(ctx, segs, 9, 7, {}); }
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
    X.tableView = { slot: (x, y) => slot(x, y), on: isTable, hub: hubTable, say, art };               // 검사·스크립트용 (art(역할) = 지금 쓰이는 그림)
  });
})(typeof window !== 'undefined' ? window : globalThis);
