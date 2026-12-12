/* 게임 런타임 — 화면 틀(HUD)의 스킨과 아이콘: 깎인 모서리·겹 테두리·리벳이 있는 짙은 남색 판, 볼록한 단추(금색·회색), 구슬·보석·더미 상자, 작은 도트 아이콘
   · 판과 단추: X.panel · X.button 을 이 파일이 새 모양으로 바꿔 끼운다 (core.js 의 것과 쓰는 법이 같다 — 제목·메뉴·상점·보상·덱·대화창까지 모든 화면이 같은 스킨이 된다).
     X.panel(x, y, w, h, 색)            색 = '#rrggbb' 또는 'rgba()' (안 주면 화면 색 "판"). 자리(x,y,w,h)는 예전과 같다: 바깥 테두리 1점이 그 밖에 붙는다
     X.button(x, y, w, h, 글, fn, o)     o = { color, on, off } 는 예전 그대로 + icon: 아이콘 역할 이름(글 왼쪽에 놓인다) · kind: 'gold'(바탕색 단추, 짙은 글씨) | 'gray'(짙은 남회색 단추, 밝은 글씨)
                                         kind 를 안 주면 색이 잿빛(채도가 낮음)일 때 gray, 아니면 gold. 누른 직후 잠깐 눌린 모양이 된다. 글이 '메뉴'·'덱' 인 단추는 icon 을 안 줘도 톱니·더미 아이콘이 붙는다
   · 그림은 전부 스프라이트다 (table.js 와 같은 방식) — "역할 → 그림": P.settings.uiArt = { 역할: 스프라이트 id }. 그 역할이 비었거나 가리키는 그림이 지워졌으면 기본 그림(아래 ART 를 작은 래스터로 구운 것)을 쓴다.
     CE.UI_ART = [{ role, group, name, cat, w, h, n(장면 수), note }] (에디터가 읽는 목록) · CE.uiArtDefaults() → [{ role, sprite:{ id:'ui_<역할>', name:'화면 · …', cat, w, h, px, frames? } }] (새로 구운 것 — P.sprites 에 넣어 쓴다)
     CE.uiArtDefault(역할) → 메모리에 한 번 구워 둔 기본 그림 (런타임·에디터 미리보기용. 고치지 말 것)
       역할           크기    장면  쓰임
       ic_heart       9×8     1    체력 (탐험·대전의 위쪽 띠)                 ic_shield   9×10   방어
       ic_coin        9×9     1    금                                          ic_gem      7×9    정신력
       ic_energy      7×10    1    행동력 1 을 쓰는 단추 (덫 해제 · 회수)               ic_deck     11×11  덱 · 뽑을 더미 ('덱' 단추)
       ic_discard     11×11   1    버린 더미 (오른쪽 위 더미 판)                             ic_gear     11×11  메뉴 ('메뉴' 단추)
       ic_hourglass   9×11    1    턴 종료 · 기다리기 단추                     ic_alert    5×11   안내 (느낌표)
       ic_sword       9×9     1    공격 (집중 공격 · 다른 화면의 공격 예고)    ic_turn     9×9    턴 수 (시계)
       ic_foe         9×9     1    남은 적                                     ic_move     9×8    이동 (장화)
       ic_bag         9×10    1    가방                                        ic_log      9×9    전투 기록
       ic_auto        9×9     1    자동 전투                                   ic_eye      11×7   예상 위험 보기
       ic_star        9×9     1    레벨                                        ic_quest    7×7    퀘스트 줄머리
       orb_energy     44×44   2    행동력 구슬 (맵 전투). 장면 1 = 행동력이 남았을 때, 2 = 0 일 때. 숫자는 그 위에 글자로 얹힌다
       orb_mind       28×28   2    정신력 구슬. 장면 1 = 남았을 때, 2 = 0 일 때
       gem_energy     44×48   2    행동력 보석 (마주 선 카드 대전 · 탁자 대전의 육각 보석). 장면은 구슬과 같다
       pile_draw      30×30   1    뽑을 더미 상자 (오른쪽 아래. 숫자가 위에 얹힌다)          pile_discard 30×30  버린 더미 상자
       panel_rivet    2×2     1    판의 네 귀퉁이 못 (폭 40·높이 16 이상인 판에만)
     코드로 남긴 것은 그림이 아닌 것뿐이다: 판·단추의 틀(크기가 제각각이라 네모로 찍는다)과 글자.
   · 다른 파일이 쓰는 도우미 (전부 정수 좌표):
     X.icon(역할, x, y, o) → 그린 그림의 [w, h]. o = { f: 장면, k: 배율, flip }      X.iconSize(역할) → [w, h]
     X.iconLine(목록, x, y, o) → 그린 폭. 목록 = [{ icon: 역할 } | { t: 글, color } | 빈 것(건너뜀)] 을 왼쪽에서부터 한 줄로. o = { fitW, size, shadow, dry: true(재기만) }
     X.orb(역할, cx, cy, 글, o) — 구슬·보석을 (cx,cy) 한가운데에 놓고 숫자를 얹는다. o = { empty, size, label, labelColor, above }
     X.pile(역할, x, y, 숫자, 라벨) — 더미 상자와 숫자 (라벨은 상자 위)
   · 색: 판의 기본색은 화면 색 "판"(settings.panelColor, 기본 #1c2238), 강조색은 "강조"(settings.accentColor, 기본 #e0b84a). 테두리·하이라이트는 그 색에서 만든다. */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW;
  const INK = '#0c0f1c';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgb = (c) => { const n = parseInt(String(c).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hex = (q) => '#' + ((1 << 24) | (clamp(Math.round(q[0]), 0, 255) << 16) | (clamp(Math.round(q[1]), 0, 255) << 8) | clamp(Math.round(q[2]), 0, 255)).toString(16).slice(1);
  const isHex = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* ================= 그림: 기본 그림을 굽는 화가 함수들 =================
     화면(캔버스) 없이도 돌도록 작은 래스터에 점을 찍어 px 배열을 만든다. R.r(x, y, w, h, 색) 네모 · R.p(x, y, 색) 점 · R.rows(x, y, [줄…], { 글자: 색 }) 글자 그림('.' = 빈 곳) */
  function raster(w, h) {
    const px = new Array(w * h).fill(0);
    const R = {
      px,
      p(x, y, col) { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = col || 0; },
      r(x, y, rw, rh, col) { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) R.p(i, j, col); },
      rows(x, y, rows, pal) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (pal[row[i]]) R.p(x + i, y + j, pal[row[i]]); }); }
    };
    return R;
  }
  const pic = (rows, pal) => (R) => R.rows(0, 0, rows, pal);
  // 구슬: 겹 테(밝은 위·어두운 아래) 안에 유리알. tone = { ring:[밝음, 중간, 어둠], in: 안쪽 금, glass:[밝음 → 어둠 4색], shine }
  function orb(R, size, tone) {
    const c = (size - 1) / 2, rad = size / 2, rim = size >= 40 ? 4 : 3;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const dx = i - c, dy = j - c, d = Math.sqrt(dx * dx + dy * dy), b = BAYER[(j & 3) * 4 + (i & 3)] / 16;
      if (d > rad - 0.2) continue;
      let col = INK;
      if (d <= rad - 1.2) { const v = (dy - dx * 0.35) / rad; col = tone.ring[v < -0.45 ? 0 : v < 0.35 ? 1 : 2]; }
      if (d <= rad - rim) col = tone.in;
      if (d <= rad - rim - 1) {
        const gr = rad - rim - 1, v = (dy / gr + 1) / 2 + (b - 0.5) * 0.16;                                   // 위는 밝고 아래는 어둡게 (살짝 점묘)
        col = tone.glass[v < 0.22 ? 0 : v < 0.52 ? 1 : v < 0.8 ? 2 : 3];
        const hx = dx + gr * 0.36, hy = dy + gr * 0.42, hd = Math.sqrt(hx * hx + hy * hy);                    // 왼쪽 위의 반짝임
        if (hd < gr * 0.3) col = tone.glass[0];
        if (hd < gr * 0.13) col = tone.shine;
        if (d > gr - 1.3 && dy > gr * 0.35 && dx > -gr * 0.5) col = tone.glass[1];                             // 아래 가장자리에 도는 빛
      }
      R.p(i, j, col);
    }
  }
  // 육각 보석 (꼭지가 위아래): 돌 테 안에 깎인 면들
  function hexGem(R, w, h, tone) {
    const cx = (w - 1) / 2, cy = (h - 1) / 2, rad = h / 2;
    const inside = (dx, dy, r) => Math.abs(dx) <= r * 0.866 && Math.abs(dy) <= r - Math.abs(dx) * 0.5774;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = i - cx, dy = j - cy;
      if (!inside(dx, dy, rad - 0.3)) continue;
      let col = INK;
      if (inside(dx, dy, rad - 1.4)) col = tone.ring[dy < -rad * 0.25 ? 0 : dy < rad * 0.3 ? 1 : 2];
      if (inside(dx, dy, rad - 4.6)) col = tone.in;
      if (inside(dx, dy, rad - 5.8)) {
        const gr = rad - 5.8;
        col = dy < -Math.abs(dx) * 0.5774 ? tone.glass[dx < 0 ? 0 : 1] : dy > Math.abs(dx) * 0.5774 ? tone.glass[3] : tone.glass[dx < 0 ? 1 : 2]; // 여섯 면: 위 = 밝게, 옆 = 중간, 아래 = 어둡게
        if (inside(dx, dy, gr * 0.5)) col = dy < 0 ? tone.glass[0] : tone.glass[1];                             // 가운데 면
        if (inside(dx + gr * 0.2, dy + gr * 0.22, gr * 0.16)) col = tone.shine;
        if (!inside(dx, dy, gr - 1.2) && dy > 0) col = tone.glass[2];
      }
      R.p(i, j, col);
    }
  }
  const TONE = {
    blue: { ring: ['#bfe9ff', '#5fb4f0', '#2a6fb5'], in: '#12305c', glass: ['#8ad6ff', '#3f9ae6', '#2a72c8', '#1d4f9a'], shine: '#eaf8ff' },
    violet: { ring: ['#e2c4ff', '#a46cf0', '#6a3cc0'], in: '#2c165c', glass: ['#d0a8ff', '#9a5cf0', '#7440d0', '#4f2a9a'], shine: '#f6ecff' },
    stone: { ring: ['#a9b0c8', '#6c738c', '#454a60'], in: '#12305c', glass: ['#8ad6ff', '#3f9ae6', '#2a72c8', '#1d4f9a'], shine: '#eaf8ff' },
    off: { ring: ['#8a90a8', '#5a6078', '#3a3f55'], in: '#181b28', glass: ['#555b72', '#40455a', '#30344a', '#24283a'], shine: '#7a8098' }
  };
  // 더미 상자: 겹 테 안의 네모 (위가 밝다)
  function box(R, w, h, c) {
    R.r(1, 0, w - 2, h, INK); R.r(0, 1, w, h - 2, INK);
    R.r(1, 1, w - 2, h - 2, c.rim); R.r(1, h - 3, w - 2, 2, c.rimLo); R.r(w - 3, 2, 2, h - 3, c.rimLo); R.r(1, 1, w - 2, 1, c.rimHi); R.r(1, 1, 1, h - 3, c.rimHi);
    R.r(3, 3, w - 6, h - 6, INK); R.r(4, 4, w - 8, h - 8, c.face); R.r(4, 4, w - 8, 3, c.faceHi); R.r(4, h - 7, w - 8, 3, c.faceLo);
    R.p(1, 1, INK); R.p(w - 2, 1, INK); R.p(1, h - 2, INK); R.p(w - 2, h - 2, INK);
  }
  const K = { k: INK };
  const ART = [
    /* ---- 자원 ---- */
    { role: 'ic_heart', group: '자원 아이콘', name: '하트', w: 9, h: 8, note: '체력', paint: pic([
      '.kk...kk.', 'kRrk.krrk', 'kRwrkrrdk', 'krrrrrrdk', '.krrrrdk.', '..krrdk..', '...kdk...', '....k....'], Object.assign({ r: '#e8485a', R: '#ff8f96', w: '#ffe0e0', d: '#a8283e' }, K)) },
    { role: 'ic_shield', group: '자원 아이콘', name: '방패', w: 9, h: 10, note: '방어', paint: pic([
      'kkkkkkkkk', 'kBBBbbbbk', 'kBbbbbbdk', 'kBbbwbbdk', 'kBbwwwbdk', 'kbbbwbbdk', '.kbbbbdk.', '.kbbbddk.', '..kbddk..', '...kkk...'], Object.assign({ b: '#3b79c9', B: '#8fd3ff', w: '#e6f6ff', d: '#24508f' }, K)) },
    { role: 'ic_coin', group: '자원 아이콘', name: '금화', w: 9, h: 9, note: '금', paint: pic([
      '..kkkkk..', '.kYYyyyk.', 'kYyyyyyok', 'kYyyoyyok', 'kyyyoyyok', 'kyyyoyyok', 'kyyyyyook', '.kyooook.', '..kkkkk..'], Object.assign({ y: '#f2c14e', Y: '#ffeeaa', o: '#b9792a' }, K)) },
    { role: 'ic_gem', group: '자원 아이콘', name: '보석', w: 7, h: 9, note: '정신력', paint: pic([
      '..kkk..', '.kPPpk.', 'kPWpppk', 'kPppdpk', 'kpppddk', '.kpddk.', '.kpddk.', '..kdk..', '...k...'], Object.assign({ p: '#9a5cf0', P: '#cfa8ff', W: '#f6ecff', d: '#5a2fa8' }, K)) },
    { role: 'ic_energy', group: '자원 아이콘', name: '번개', w: 7, h: 10, note: '행동력', paint: pic([
      '...kkkk', '..kBbk.', '.kBbk..', 'kBBbkkk', 'kbBBBbk', 'kkkbBk.', '..kBbk.', '.kBbk..', 'kBbk...', 'kkk....'], Object.assign({ b: '#3aa0e8', B: '#a8e4ff' }, K)) },
    { role: 'ic_star', group: '자원 아이콘', name: '별', w: 9, h: 9, note: '레벨', paint: pic([
      '....k....', '...kGk...', 'kkkkGkkkk', 'kGGGGgggk', '.kGGgggk.', '..kGggk..', '.kGgkggk.', '.kgk.kgk.', '.kk...kk.'], Object.assign({ g: '#58c878', G: '#a8f0b8' }, K)) },
    /* ---- 전투 ---- */
    { role: 'ic_turn', group: '전투 아이콘', name: '시계', w: 9, h: 9, note: '턴 수', paint: pic([
      '..kkkkk..', '.kwwkwwk.', 'kwwwkwwsk', 'kwwwkwwsk', 'kwwwkkwsk', 'kwwwwwwsk', 'kwwwwwssk', '.kwssssk.', '..kkkkk..'], Object.assign({ w: '#e8ecff', s: '#aab0c8' }, K)) },
    { role: 'ic_foe', group: '전투 아이콘', name: '해골', w: 9, h: 9, note: '남은 적', paint: pic([
      '..kkkkk..', '.kwwwwwk.', 'kwwwwwwsk', 'kwkkwkksk', 'kwkkwkksk', 'kwwwkwwsk', '.kwwwwsk.', '.kwkwksk.', '..kkkkk..'], Object.assign({ w: '#ffc0c0', s: '#d88a94' }, K)) },
    { role: 'ic_sword', group: '전투 아이콘', name: '칼', w: 9, h: 9, note: '공격 · 집중 공격', paint: pic([
      '......kkk', '.....kwWk', '....kwWk.', '.k.kwWk..', 'kokwWk...', '.kowk....', '.kkook...', 'kok.kk...', 'kk.......'], Object.assign({ w: '#c8d2e8', W: '#ffffff', o: '#d09a3a' }, K)) },
    { role: 'ic_move', group: '전투 아이콘', name: '장화', w: 9, h: 8, note: '이동', paint: pic([
      '.kkkk....', '.kGgk....', '.kGgk....', '.kGgk....', '.kGgkkk..', '.kGggggk.', 'kggggggdk', 'kkkkkkkkk'], Object.assign({ g: '#6fd08a', G: '#b4f2c0', d: '#3f9a5c' }, K)) },
    { role: 'ic_alert', group: '전투 아이콘', name: '느낌표', w: 5, h: 11, note: '안내', paint: pic([
      '.kkk.', 'kYyyk', 'kYyyk', 'kYyyk', 'kYyok', '.kyk.', '.kok.', '..k..', '.kkk.', '.kYk.', '.kkk.'], Object.assign({ y: '#f2c14e', Y: '#ffeeaa', o: '#c8922e' }, K)) },
    { role: 'ic_eye', group: '전투 아이콘', name: '눈', w: 11, h: 7, note: '예상 위험 보기', paint: pic([
      '...kkkkk...', '.kkwwwwwkk.', 'kwwwkrkwwwk', 'kwwkrrrkwwk', 'kwwwkrkwwwk', '.kkwwwwwkk.', '...kkkkk...'], Object.assign({ w: '#ffe6d8', r: '#ff7a4a' }, K)) },
    /* ---- 단추 ---- */
    { role: 'ic_gear', group: '단추 아이콘', name: '톱니', w: 11, h: 11, note: '메뉴', paint: pic([
      '....kkk....', '.kk.kGk.kk.', 'kGgkkgkkgsk', '.kggggggsk.', 'kkggkkkgskk', 'kGgk...kgsk', 'kkggkkkgskk', '.kggggsssk.', 'kgskkskkssk', '.kk.ksk.kk.', '....kkk....'], Object.assign({ g: '#c4cbe0', G: '#f2f5ff', s: '#8a92ac' }, K)) },
    { role: 'ic_hourglass', group: '단추 아이콘', name: '모래시계', w: 9, h: 11, note: '턴 종료 · 기다리기', paint: pic([
      'kkkkkkkkk', 'koooooook', '.kwssswk.', '.kwssswk.', '..kwswk..', '...ksk...', '..kwswk..', '.kw.s.wk.', '.kwssswk.', 'koooooook', 'kkkkkkkkk'], Object.assign({ o: '#8a5a22', w: '#fff6d8', s: '#e8a33d' }, K)) },
    { role: 'ic_bag', group: '단추 아이콘', name: '가방', w: 9, h: 10, note: '가방', paint: pic([
      '...kkk...', '..kb.bk..', '.kkkkkkk.', 'kbBBBBbbk', 'kbbbbbbdk', 'kkkkykkkk', 'kbbbybbdk', 'kbbbbbbdk', 'kbddddddk', '.kkkkkkk.'], Object.assign({ b: '#b07a44', B: '#d8a468', d: '#7a5028', y: '#f2c14e' }, K)) },
    { role: 'ic_log', group: '단추 아이콘', name: '두루마리', w: 9, h: 9, note: '전투 기록', paint: pic([
      'kkkkkkkk.', 'kwwwwwwwk', 'kwkkkkwsk', 'kwwwwwwsk', 'kwkkkwwsk', 'kwwwwwwsk', 'kwkkkkwsk', 'kwwsssssk', '.kkkkkkkk'], Object.assign({ w: '#f0e4c0', s: '#c0aa7a' }, K)) },
    { role: 'ic_auto', group: '단추 아이콘', name: '자동', w: 9, h: 9, note: '자동 전투', paint: pic([
      'kk..kk...', 'kBk.kBk..', 'kBBkkBBk.', 'kBbBkBbBk', 'kBbbBBbbk', 'kBbdkBbdk', 'kBdkkBdk.', 'kdk.kdk..', 'kk..kk...'], Object.assign({ b: '#58b8f0', B: '#b4e6ff', d: '#2a78b8' }, K)) },
    { role: 'ic_quest', group: '단추 아이콘', name: '퀘스트', w: 7, h: 7, note: '퀘스트 줄머리', paint: pic([
      '...k...', '..kBk..', '.kBbbk.', 'kBbbbdk', '.kbbdk.', '..kdk..', '...k...'], Object.assign({ b: '#58b8f0', B: '#c8f0ff', d: '#2a78b8' }, K)) },
    /* ---- 더미 ---- */
    { role: 'ic_deck', group: '더미', name: '덱', w: 11, h: 11, note: '덱 · 뽑을 더미', paint(R) {
      R.r(3, 0, 8, 9, INK); R.r(4, 1, 6, 7, '#2a62c8'); R.r(0, 2, 8, 9, INK); R.r(1, 3, 6, 7, '#4a90e8'); R.r(1, 3, 6, 1, '#a8d8ff'); R.r(1, 3, 1, 6, '#a8d8ff'); R.r(3, 6, 2, 2, '#eaf6ff'); R.r(1, 9, 6, 1, '#2a62c8');
    } },
    { role: 'ic_discard', group: '더미', name: '버린 더미', w: 11, h: 11, note: '버린 카드', paint(R) {
      R.r(3, 0, 8, 9, INK); R.r(4, 1, 6, 7, '#3a4058'); R.r(0, 2, 8, 9, INK); R.r(1, 3, 6, 7, '#6a7290'); R.r(1, 3, 6, 1, '#aab2cc'); R.r(1, 3, 1, 6, '#aab2cc'); R.r(1, 9, 6, 1, '#4a5270');
      R.r(3, 5, 2, 2, '#e8ecff'); R.r(2, 7, 4, 1, '#e8ecff'); R.r(3, 8, 2, 1, '#e8ecff');           // 아래로 향한 화살
    } },
    { role: 'pile_draw', group: '더미', name: '뽑을 더미 상자', cat: 'ui', w: 30, h: 30, note: '오른쪽 아래의 뽑을 더미 (숫자가 위에 얹힘)', paint(R) {
      box(R, 30, 30, { rim: '#4a90e8', rimHi: '#a8d8ff', rimLo: '#2458b0', face: '#2a62c8', faceHi: '#3f7ee0', faceLo: '#1f4c9c' });
    } },
    { role: 'pile_discard', group: '더미', name: '버린 더미 상자', cat: 'ui', w: 30, h: 30, note: '오른쪽 아래의 버린 더미 (숫자가 위에 얹힘)', paint(R) {
      box(R, 30, 30, { rim: '#4a5270', rimHi: '#7a84a8', rimLo: '#30364e', face: '#171c30', faceHi: '#222944', faceLo: '#10142a' });
    } },
    /* ---- 구슬 ---- */
    { role: 'orb_energy', group: '구슬', name: '행동력 구슬', cat: 'ui', w: 44, h: 44, n: 2, note: '맵 전투의 행동력. 장면 1 = 남았을 때, 2 = 0 일 때 (숫자는 글자로 얹힘)', paint(R, f) { orb(R, 44, f ? TONE.off : TONE.blue); } },
    { role: 'orb_mind', group: '구슬', name: '정신력 구슬', cat: 'ui', w: 28, h: 28, n: 2, note: '정신력. 장면 1 = 남았을 때, 2 = 0 일 때', paint(R, f) { orb(R, 28, f ? TONE.off : TONE.violet); } },
    { role: 'gem_energy', group: '구슬', name: '행동력 보석', cat: 'ui', w: 44, h: 48, n: 2, note: '카드 대전의 행동력 (육각 보석). 장면 1 = 남았을 때, 2 = 0 일 때', paint(R, f) { hexGem(R, 44, 48, f ? TONE.off : TONE.stone); } },
    /* ---- 판 ---- */
    { role: 'panel_rivet', group: '판', name: '판의 못', cat: 'ui', w: 2, h: 2, note: '판의 네 귀퉁이에 박힌 못 (큰 판에만)', paint: pic(['ab', 'bc'], { a: '#aab6e0', b: '#6c7aa8', c: '#2a3250' }) }
  ];
  const bake = (a) => {
    const fr = [];
    for (let f = 0; f < (a.n || 1); f++) { const R = raster(a.w, a.h); a.paint(R, f); fr.push(R.px); }
    const s = { id: 'ui_' + a.role, name: '화면 · ' + a.name, cat: a.cat || 'icon', folder: '게임 화면', w: a.w, h: a.h, px: fr[0] };
    if (fr.length > 1) { s.frames = fr.slice(1); s.ms = 100000; }                                       // 장면은 상태(남음/없음)라서 저절로 넘어가지 않게 아주 느리게
    return s;
  };
  let DEF = null;
  const defaults = () => { if (!DEF) { DEF = {}; ART.forEach(a => { DEF[a.role] = bake(a); }); } return DEF; };
  CE.UI_ART = ART.map(a => ({ role: a.role, group: a.group, name: a.name, cat: a.cat || 'icon', w: a.w, h: a.h, n: a.n || 1, note: a.note || '' }));
  CE.uiArtDefaults = () => ART.map(a => ({ role: a.role, sprite: bake(a) }));
  CE.uiArtDefault = (role) => defaults()[role] || null;

  /* ================= 런타임 ================= */
  CE.parts.push(function (X) {
    const { P, S, G, ctx, UI, mouse } = X;
    const px = (x, y, w, h, col) => { if (w > 0 && h > 0) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); } };
    // 깎인 모서리 네모: 귀퉁이마다 c 점씩 계단으로 깎는다
    const cham = (x, y, w, h, c, col) => {
      c = Math.max(0, Math.min(c, (h - 1) >> 1, (w - 1) >> 1));
      ctx.fillStyle = col;
      for (let i = 0; i < c; i++) { ctx.fillRect(x + c - i, y + i, w - 2 * (c - i), 1); ctx.fillRect(x + c - i, y + h - 1 - i, w - 2 * (c - i), 1); }
      ctx.fillRect(x, y + c, w, h - 2 * c);
    };
    // 역할의 그림: 프로젝트가 이어 둔 그림(P.settings.uiArt) → 없으면 기본 그림
    const art = (role) => { const id = (S.uiArt || {})[role], sp = id ? X.sprite(id) : null; return sp && (sp.px || sp.img) && sp.w > 0 && sp.h > 0 ? sp : defaults()[role] || null; };
    X.iconSize = (role) => { const sp = art(role); return sp ? [sp.w, sp.h] : [0, 0]; };
    X.icon = function (role, x, y, o) {
      const sp = art(role); if (!sp) return [0, 0];
      const k = (o && o.k) || 1, f = clamp((o && o.f) | 0, 0, CE.frameCount(sp) - 1);
      CE.drawSprite(ctx, sp, Math.round(x), Math.round(y), k, !!(o && o.flip), f);
      return [sp.w * k, sp.h * k];
    };
    // 아이콘과 글을 한 줄로: [{ icon } | { t, color }] — 글 높이(12)의 가운데에 아이콘을 맞춘다. 폭이 넘치면 글자를 줄인다
    X.iconLine = function (list, x, y, o) {
      o = o || {};
      list = (list || []).filter(Boolean);
      const base = o.size || T.SIZE, wide = (size) => list.reduce((s, q) => s + (q.icon ? X.iconSize(q.icon)[0] + (q.gap == null ? 3 : q.gap) : T.measure(String(q.t), { size }).w), 0);
      let size = base, w = wide(size);
      while (o.fitW && w > o.fitW && size > 7) { size -= 0.5; w = wide(size); }
      if (o.dry) return w;
      let cx = Math.round(x);
      const drop = Math.round((base - size) / 2);
      list.forEach(q => {
        if (q.icon) { const d = X.iconSize(q.icon); X.icon(q.icon, cx, y + Math.floor((T.SIZE + 1 - d[1]) / 2)); cx += d[0] + (q.gap == null ? 3 : q.gap); }
        else { T.draw(ctx, String(q.t), cx, y + drop, { color: q.color || '#ffffff', size, shadow: o.shadow }); cx += T.measure(String(q.t), { size }).w; }
      });
      return w;
    };

    /* ---------- 판 ---------- */
    X.panel = function (x, y, w, h, col) {
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      if (w <= 0 || h <= 0) return;
      const big = w >= 24 && h >= 15, c = big ? 2 : 1;
      let own = !col, base = col || UI.panel;
      // 예전 화면들이 쓰던 "거의 검은 반투명" 바탕(rgba(10,11,18,.9) 따위)은 판 색에 같은 투명도를 입혀 남색 판으로 맞춘다 (붉은·보랏빛처럼 일부러 물들인 색은 그대로)
      const dk = !own && /^rgba\(/.test(base) ? base.slice(5, -1).split(',').map(Number) : null;
      if (dk && dk.length === 4 && Math.max(dk[0], dk[1], dk[2]) < 36 && Math.max(dk[0], dk[1], dk[2]) - Math.min(dk[0], dk[1], dk[2]) <= 10 && dk[2] >= dk[0] && isHex(UI.panel)) { const q = rgb(UI.panel); base = 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + dk[3] + ')'; own = dk[3] >= 0.85; }
      cham(x - 1, y - 1, w + 2, h + 2, c, INK);                                                         // 바깥 테두리
      if (big) px(x + 1, y + h + 1, w - 2, 1, 'rgba(0,0,0,.3)');                                        // 아래 그림자
      cham(x, y, w, h, c - 1, base);
      if (w < 12 || h < 10) return;                                                                     // 아주 작은 쪽지는 테두리만
      const ring = own && isHex(UI.panel) ? mix(UI.panel, '#8fa2e6', 0.3) : 'rgba(190,205,255,.2)';             // 안쪽 테두리
      px(x + c - 1, y, w - 2 * (c - 1), 1, ring); px(x + c - 1, y + h - 1, w - 2 * (c - 1), 1, ring); px(x, y + c - 1, 1, h - 2 * (c - 1), ring); px(x + w - 1, y + c - 1, 1, h - 2 * (c - 1), ring);
      if (h >= 14) { px(x + 1, y + 1, w - 2, 1, 'rgba(255,255,255,.07)'); px(x + 1, y + h - 2, w - 2, 1, 'rgba(0,0,0,.22)'); } // 위 하이라이트 · 아래 그늘
      if (w >= 40 && h >= 16) { const rv = art('panel_rivet'); if (rv) [[x + 1, y + 1], [x + w - 1 - rv.w, y + 1], [x + 1, y + h - 1 - rv.h], [x + w - 1 - rv.w, y + h - 1 - rv.h]].forEach(q => CE.drawSprite(ctx, rv, q[0], q[1], 1, false, 0)); }
    };

    /* ---------- 단추 ---------- */
    const AUTO = { '메뉴': 'ic_gear', '덱': 'ic_deck' };
    const grayish = (c) => { if (!isHex(c)) return false; const q = rgb(c), mx = Math.max(q[0], q[1], q[2]), mn = Math.min(q[0], q[1], q[2]); return mx - mn < mx * 0.22; };
    let pressed = null;                                                                                 // 방금 누른 단추의 자리 (잠깐 눌린 모양)
    X.button = function (x, y, w, h, label, fn, o) {
      o = o || {};
      x = Math.round(x); y = Math.round(y);
      const hot = !o.off && X.hot(x, y, w, h);
      const base = isHex(o.color) ? o.color : isHex(UI.accent) ? UI.accent : '#e0b84a';
      const kind = o.kind || (grayish(base) ? 'gray' : 'gold');
      const down = !o.off && pressed && pressed.x === x && pressed.y === y && pressed.w === w && X.real - pressed.t < 130 && X.real >= pressed.t;
      let face, hi, lo, edge, ink;
      if (o.off) { face = '#262a3c'; hi = '#3c4258'; lo = '#1a1d2c'; edge = INK; ink = '#6c7088'; }
      else if (kind === 'gray') {
        face = mix('#262c44', base, hot ? 0.3 : o.on ? 0.36 : 0.1); hi = mix(base, '#3a4260', hot ? 0.1 : 0.35); lo = mix('#141828', base, 0.12); edge = INK; ink = hot || o.on ? '#ffffff' : '#dfe4f6';
      } else {
        const tone = mix(base, '#1c2238', 0.08);                                                          // 밝은 파스텔 색 단추도 남색 판 위에서 뜨지 않게 살짝 가라앉힌다
        face = hot ? mix(base, '#ffffff', 0.12) : CE.shade(tone, o.on ? 0.86 : 0.94); hi = mix(base, '#ffffff', hot ? 0.7 : 0.5); lo = CE.shade(base, 0.5); edge = mix(CE.shade(base, 0.22), INK, 0.5); ink = '#1a1405';
      }
      const sunk = down || (!!o.on && !o.off);                                                          // 눌린 모양: 테의 밝은 쪽과 어두운 쪽이 뒤바뀐다
      cham(x - 1, y - 1, w + 2, h + 2, 2, edge);
      cham(x, y, w, h, 1, sunk ? lo : hi);
      px(x + 1, y + h - 1, w - 2, 1, sunk ? hi : lo); if (!sunk) px(x + w - 1, y + 1, 1, h - 2, mix(hi, lo, 0.5));
      px(x + 1, y + 1, w - 2, h - 2, face);
      if (h >= 14 && !sunk) { px(x + 1, y + 1, w - 2, 1, mix(face, '#ffffff', kind === 'gray' || o.off ? 0.1 : 0.28)); px(x + 1, y + h - 3, w - 2, 2, mix(face, lo, 0.45)); }
      if (sunk) px(x + 1, y + 1, w - 2, 2, mix(face, lo, 0.5));
      const dy = sunk ? 1 : 0, ic = o.icon || (w >= 50 ? AUTO[label] : null), isz = ic ? X.iconSize(ic) : [0, 0];
      let tx = x + (w >> 1), fit = w - 4;
      if (ic && isz[0] && w >= isz[0] + 24) {
        const tw = T.measure(label, { fitW: w - isz[0] - 9 }).w, x0 = Math.max(x + 3, x + ((w - (isz[0] + 3 + tw)) >> 1));
        if (o.off) ctx.globalAlpha = 0.45;
        X.icon(ic, x0, y + ((h - isz[1]) >> 1) + dy); ctx.globalAlpha = 1;
        tx = x0 + isz[0] + 3 + (tw >> 1); fit = w - isz[0] - 9;
      }
      T.draw(ctx, label, tx, y + ((h - 12) >> 1) + dy, { color: ink, align: 'center', fitW: fit });     // 글자가 길면 단추 폭에 맞춰 줄인다
      if (!o.off) X.btns.push({ x, y, w, h, fn: () => { pressed = { x, y, w, t: X.real }; X.sfx('click'); fn(); } });
    };

    /* ---------- 구슬 · 더미 상자 ---------- */
    X.orb = function (role, cx, cy, text, o) {
      o = o || {};
      const sp = art(role); cx = Math.round(cx); cy = Math.round(cy);
      const w = sp ? sp.w : 40, h = sp ? sp.h : 40;
      if (sp) CE.drawSprite(ctx, sp, cx - (w >> 1), cy - (h >> 1), 1, false, o.empty && CE.frameCount(sp) > 1 ? 1 : 0);
      const size = o.size || (w >= 40 ? 14 : 10);
      T.draw(ctx, String(text), cx, cy - Math.round(size / 2) - 1, { align: 'center', size, color: o.empty ? '#aab0c8' : '#ffffff', shadow: 'rgba(8,12,30,.8)', fitW: w - 14 });
      if (o.label) T.draw(ctx, o.label, cx, o.above ? cy - (h >> 1) - 12 : cy + (h >> 1) + 1, { align: 'center', size: 10, color: o.labelColor || '#ffffff', shadow: '#000000' });
    };
    X.pile = function (role, x, y, n, label) {
      const sp = art(role), w = sp ? sp.w : 30, h = sp ? sp.h : 30;
      if (label) T.draw(ctx, label, x + (w >> 1), y - 13, { align: 'center', size: 10, color: '#e8ecff', shadow: '#000000' });
      if (sp) CE.drawSprite(ctx, sp, x, y, 1, false, 0);
      T.draw(ctx, String(n), x + (w >> 1), y + ((h - 15) >> 1), { align: 'center', size: 14, color: '#ffffff', shadow: 'rgba(4,8,24,.85)', fitW: w - 8 });
    };
    void VW; void VH; void G; void mouse;
  });
})(typeof window !== 'undefined' ? window : globalThis);
