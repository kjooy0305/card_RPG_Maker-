/* 게임 런타임 — 카드 틀에 쓰는 기본 그림: 코스트 보석, 모서리 장식
   카드 틀(core.js 의 CE.drawCard, 디자인 = P.cardStyles)은 그림을 "스프라이트 id"로 가리킨다: cost.sprite(보석) · corner(모서리 장식).
   그 id 의 그림이 프로젝트(P.sprites)에 있으면 그것을, 없으면 여기서 구운 같은 id 의 기본 그림을 쓴다 → 그림을 하나도 넣지 않은 프로젝트도 같은 틀로 보이고,
   픽셀아트 탭에 넣어 두면(샘플이 그렇게 한다 · 카드 디자인 화면의 "틀 그림을 픽셀아트에 넣기") 거기서 고친 것이 그대로 카드에 나온다.
     CE.CARD_ART = [{ id, name, w, h, note }] (에디터가 읽는 목록)
     CE.cardArtDefaults() → [{ id, name, cat:'ui', w, h, px }] (새로 구운 것 — P.sprites 에 넣어 쓴다)     CE.cardArtDefault(id) → 메모리에 한 번 구워 둔 기본 그림 (고치지 말 것)
       id                 크기    쓰임
       cf_gem             19×19   코스트 보석 (파란 구슬 + 은빛 테). 숫자는 그 위에 흰 글자로 쓴다
       cf_gem_gold        19×19   금테 보석 (가장 높은 등급용)
       cf_corner          9×9     모서리 장식 — 왼쪽 위 모양. 나머지 세 모서리는 뒤집어 그린다 (강철 덧쇠)
       cf_corner_rare     11×11   은빛 덧쇠 + 하늘색 보석          cf_corner_epic  13×13  은빛 덧쇠 + 보라 보석          cf_corner_legend  15×15  금빛 덧쇠 + 붉은 보석 */
(function (g) {
  'use strict';
  const CE = g.CE;
  // 구슬: 왼쪽 위에서 빛을 받는 공 + 테. ring = 테의 [밝은 색, 가운데, 어두운 색], ball = 구슬의 [가장 밝은 색 … 가장 어두운 색]
  const gem = (ring, ball) => (x, y) => {
    const dx = x - 9, dy = y - 9, d = Math.hypot(dx, dy), l = (-dx - dy) / 12;
    if (d > 9.45) return 0;
    if (d > 8.35) return '#0a1030';
    if (d > 6.45) return l > 0.22 ? ring[0] : l > -0.22 ? ring[1] : ring[2];
    if (d > 5.6) return '#0b1444';
    if (Math.hypot(dx + 2.4, dy + 2.6) < 1.25) return '#ffffff';
    return l > 0.34 ? ball[0] : l > 0.04 ? ball[1] : l > -0.3 ? ball[2] : ball[3];
  };
  // 덧쇠: ㄱ자 쇠붙이 (팔 길이 len, 두께 th). 끝은 비스듬히 깎이고, 카드의 깎인 모서리(두 점)는 비운다. jewel = [보석 색, 반짝이] — 모서리 안쪽에 마름모 보석
  const bracket = (len, th, pal, jewel) => {
    const inside = (x, y) => x >= 0 && y >= 0 && x + y >= 2 && ((y < th && x < len - y) || (x < th && y < len - x));
    const c = th >> 1, jr = th >= 5 ? 2 : 1;
    return (x, y) => {
      if (!inside(x, y)) return 0;
      const jd = Math.abs(x - c - 1) + Math.abs(y - c - 1);
      if (jewel && th >= 4 && jd <= jr) return jd === 0 ? (jr > 1 ? jewel[1] : jewel[0]) : jd === jr ? pal.k : jewel[0];
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) return x + y <= 3 || x === 0 || y === 0 ? pal.b : pal.k;
      return x === 1 || y === 1 ? pal.a : pal.b;
    };
  };
  const STEEL = { a: '#e4edff', b: '#8ea6dc', k: '#2a3966' }, SILVER = { a: '#ffffff', b: '#a9c4f4', k: '#30477e' }, GOLD = { a: '#fff6c2', b: '#f0c050', k: '#8a5514' };
  const ART = [
    { id: 'cf_gem', name: '카드 틀 · 코스트 보석', w: 19, h: 19, note: '파란 구슬. 숫자는 이 위에 쓴다', fn: gem(['#eaf6ff', '#9cc4f0', '#4a6fb8'], ['#9be4ff', '#4fa8f8', '#2f7be6', '#1b4bbc']) },
    { id: 'cf_gem_gold', name: '카드 틀 · 금테 보석', w: 19, h: 19, note: '금빛 테의 보석', fn: gem(['#fff6c2', '#f0c050', '#a8691c'], ['#9be4ff', '#4fa8f8', '#2f7be6', '#1b4bbc']) },
    { id: 'cf_corner', name: '카드 틀 · 모서리 장식', w: 9, h: 9, note: '왼쪽 위 모양 (나머지는 뒤집는다)', fn: bracket(9, 4, STEEL, null) },
    { id: 'cf_corner_rare', name: '카드 틀 · 모서리 장식 (은)', w: 11, h: 11, note: '은빛 덧쇠 + 하늘색 보석', fn: bracket(11, 4, SILVER, ['#58d6ff', '#ffffff']) },
    { id: 'cf_corner_epic', name: '카드 틀 · 모서리 장식 (보라)', w: 13, h: 13, note: '은빛 덧쇠 + 보라 보석', fn: bracket(13, 5, SILVER, ['#c77dff', '#ffffff']) },
    { id: 'cf_corner_legend', name: '카드 틀 · 모서리 장식 (금)', w: 15, h: 15, note: '금빛 덧쇠 + 붉은 보석', fn: bracket(15, 5, GOLD, ['#ff5a5a', '#ffffff']) }];
  const bake = (a) => { const px = []; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) px.push(a.fn(x, y) || 0); return { id: a.id, name: a.name, cat: 'ui', w: a.w, h: a.h, px }; };
  let DEF = null;
  CE.CARD_ART = ART.map(a => ({ id: a.id, name: a.name, w: a.w, h: a.h, note: a.note }));
  CE.cardArtDefaults = () => ART.map(bake);
  CE.cardArtDefault = (id) => { if (!DEF) { DEF = {}; ART.forEach(a => { DEF[a.id] = bake(a); }); } return DEF[id] || null; };
})(typeof window !== 'undefined' ? window : globalThis);
