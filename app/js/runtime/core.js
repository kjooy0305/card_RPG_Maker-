/* 게임 런타임 1/5 — 공용 규칙(맵·카드 계산), 게임 뼈대(입력·화면·대화창·저장·스크립트) */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const VW = 640, VH = 360, TS = 32, HS = 10, CW = 84, CH = 116;
  // 칸 크기: TW × TH (화면 좌표). 프로젝트 설정 settings.tile = { w, h: 한 칸의 그림 픽셀 수, zoom: 그림 픽셀 하나가 화면에서 몇 픽셀인가 } 로 정한다.
  // 예) 16×16·2배 = 32×32(기본) · 16×10·2배 = 32×20 · 20×20·2배 = 40×40. 게임을 시작하거나 에디터가 프로젝트를 열 때 CE.setTile(P) 로 맞춘다.
  const V = CE.VIEW = { W: VW, H: VH, TS, TW: TS, TH: TS, PW: 16, PH: 16, ZOOM: 2, HS, CW, CH };
  CE.setTile = function (P) {
    const t = (P && P.settings && P.settings.tile) || {}, c = (v, d, a, b) => Math.max(a, Math.min(b, Number(v) > 0 ? Number(v) : d));
    V.PW = c(t.w, 16, 4, 256); V.PH = c(t.h, 16, 4, 256); V.ZOOM = c(t.zoom, 2, 0.125, 8); // 고해상도 타일(예: 128픽셀 그림 × 0.25배 = 화면 32)도 쓸 수 있게 넓혔다
    V.TW = V.TS = Math.round(V.PW * V.ZOOM); V.TH = Math.round(V.PH * V.ZOOM);
    return V;
  };
  // 카드 크기: settings.card = { w, h: 카드 한 장의 가로·세로(화면 좌표, 기본 84×116), hand·reward·deck·codex·pack: 그 화면에서 보이는 배율(1 = 그대로) }
  // 카드 크기도 칸 크기처럼 바뀌는 값이므로 쓸 때마다 CE.VIEW.CW / CE.VIEW.CH 를 읽는다 (구조분해로 꺼내 두지 말 것)
  CE.CARD_SCREENS = [['hand', '손패 (전투)'], ['reward', '보상 고르기'], ['deck', '덱 편집'], ['codex', '도감'], ['pack', '카드 팩']];
  CE.setCard = function (P) {
    const c = (P && P.settings && P.settings.card) || {}, n = (v, d, a, b) => Math.max(a, Math.min(b, Number(v) > 0 ? Number(v) : d));
    V.CW = Math.round(n(c.w, 84, 40, 200)); V.CH = Math.round(n(c.h, 116, 56, 260));
    return V;
  };
  CE.cardScale = (P, k) => { const c = (P && P.settings && P.settings.card) || {}; return Math.max(0.4, Math.min(2.5, Number(c[k]) > 0 ? Number(c[k]) : 1)); };
  CE.DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  CE.VERSION = '0.7.0';
  CE.parts = [];
  CE.TYPE_NAMES = { attack: '공격', guard: '방어', move: '이동', skill: '보조', summon: '소환', trap: '설치' };
  CE.KEYWORDS = {
    exhaust: ['소멸', '쓰면 이번 전투에서 사라진다'],
    retain: ['보존', '턴이 끝나도 손에 남는다'],
    innate: ['선천', '전투를 시작할 때 반드시 손에 들어온다']
  };
  CE.AI_NAMES = { rush: '돌격 (가까이 붙어 싸운다)', ranged: '원거리 (멀리서 쏘고 물러난다)', flee: '겁쟁이 (체력이 절반 아래면 도망친다)', guard: '자리 지킴 (닿을 때만 공격)' };
  // 적 행동 규칙: "이럴 때(if) → 이렇게(do)". 위에서부터 처음 맞는 규칙 하나가 그 행동을 정한다 (runtime/systems.js 의 X.pickRule)
  CE.RULE_IFS = [['always', '항상'], ['hpLE', '내 체력이 %  이하'], ['hpGE', '내 체력이 % 이상'], ['distLE', '상대가 칸 이내'], ['distGE', '상대가 칸 이상 멀리'],
    ['every', '턴마다 (N번째 턴마다)'], ['roundEQ', '정확히 N번째 턴'], ['roundGE', 'N번째 턴부터'], ['alliesLE', '같은 편이 마리 이하'], ['foeHpLE', '상대 체력이 % 이하'],
    ['status', '내게 기믹이 걸려 있으면'], ['foeStatus', '상대에게 기믹이 걸려 있으면'], ['chance', '확률 %']];
  CE.RULE_DOS = [['card', '이 카드를 쓴다'], ['ai', '이 방식으로 행동'], ['weak', '체력이 가장 적은 상대를 노린다'], ['flee', '멀리 달아난다'], ['approach', '다가가기만 한다'], ['wait', '아무것도 안 한다 (힘 모으기)']];
  // 규칙 한 줄을 글로 (에디터 요약, 도움말용)
  CE.ruleText = function (P, r) {
    const n = Number(r.n) || 0, st = (CE.byId(P.statuses, r.k) || {}).name || '기믹';
    const c = { always: '항상', hpLE: '내 체력 ' + n + '% 이하', hpGE: '내 체력 ' + n + '% 이상', distLE: '상대가 ' + n + '칸 이내', distGE: '상대가 ' + n + '칸 이상', every: n + '턴마다', roundEQ: n + '번째 턴', roundGE: n + '번째 턴부터',
      alliesLE: '같은 편 ' + n + '마리 이하', foeHpLE: '상대 체력 ' + n + '% 이하', status: '내게 ' + st, foeStatus: '상대에게 ' + st, chance: n + '% 확률' }[r.if] || '?';
    const d = r.do === 'card' ? '"' + ((CE.byId(P.cards, r.card) || {}).name || '?') + '" 사용' : r.do === 'ai' ? (CE.AI_NAMES[r.ai] || '?').split(' (')[0] : { weak: '가장 약한 상대 노림', flee: '달아남', approach: '다가감', wait: '힘 모으기' }[r.do] || '?';
    return c + ' → ' + d + (r.text ? ' "' + r.text + '"' : '');
  };
  // 방(룸) 종류: 문 위에 다음 방이 어떤 방인지 보여 줄 때 쓴다
  CE.ROOM_KINDS = { '': ['방', '#c8cce0'], battle: ['전투', '#ff8d8d'], puzzle: ['기믹', '#8fd3ff'], elite: ['정예', '#ffb347'], shop: ['상점', '#ffd75e'], rest: ['휴식', '#7dff8a'], event: ['이벤트', '#d7a8ff'], boss: ['보스', '#ff5a5a'], start: ['시작', '#c8cce0'] };
  // 보상 규칙의 "이럴 때": 방(전투)을 어떻게 깼는지에 따라 보상 카드가 나올 폴더의 확률이 오른다 (runtime/rooms.js)
  CE.REWARD_IFS = [['lowKill', '체력 n% 이하인 채로 적 m마리 처치'], ['guardStyle', '쓴 카드 중 방어 카드가 n% 이상 (m장 이상 사용)'], ['attackStyle', '쓴 카드 중 공격 카드가 n% 이상 (m장 이상 사용)'],
    ['blockGE', '방어를 모두 n 이상 쌓음'], ['dmgGE', '피해를 모두 n 이상 줌'], ['hurtGE', '피해를 모두 n 이상 받음'], ['noHurt', '피해를 한 번도 받지 않음'], ['fastLE', 'n턴 안에 끝냄'], ['kills', '적 n마리 처치'],
    ['summonGE', '소환 카드를 n장 이상 사용'], ['trapGE', '덫 카드를 n장 이상 사용'], ['always', '항상']];
  CE.rewardRuleText = function (r) {
    const n = Number(r.n) || 0, m = Number(r.m) || 1;
    const c = { lowKill: '체력 ' + n + '% 이하로 적 ' + m + '마리 처치', guardStyle: '방어 카드 ' + n + '% 이상', attackStyle: '공격 카드 ' + n + '% 이상', blockGE: '방어 ' + n + ' 이상 쌓음', dmgGE: '피해 ' + n + ' 이상 줌', hurtGE: '피해 ' + n + ' 이상 받음',
      noHurt: '무피해', fastLE: n + '턴 안에 끝냄', kills: '적 ' + n + '마리 처치', summonGE: '소환 카드 ' + n + '장 이상', trapGE: '덫 카드 ' + n + '장 이상', always: '항상' }[r.if] || '?';
    return c + (r.span === 'run' ? ' (누적)' : ' (이번 방)') + ' → 폴더 [' + ((r.folders || []).join(', ') || '없음') + '] 확률 ×' + (Number(r.mult) || 3);
  };
  // 캐릭터 그림 크기: "한 칸 = 그림 몇 픽셀"(unit)로 배율을 정하므로 그림을 아래·위로 늘려도 픽셀 크기는 그대로다. 발(그림 맨 아래)이 칸 바닥에 놓인다.
  //  def.unit 한 칸 기준 픽셀(비우면 설정값, 기본 16) · def.scale 크기 배율(1.5 = 한 칸 반) · def.foot 그림 아래쪽 빈 줄 수(발 밑 여백)
  CE.unitBox = function (P, def, sp) {
    const sc = V.TW / (Number(def.unit) || Number(P.settings.unitPx) || V.PW) * (Number(def.scale) || 1), w = sp.w * sc, h = sp.h * sc;
    return { sc, w, h, dx: (V.TW - w) / 2, dy: V.TH - 2 - h + (Number(def.foot) || 0) * sc };
  };
  CE.ROAM_NAMES = { '': '가만히 서 있음', wander: '어슬렁거림', paceH: '좌우로 왔다 갔다', paceV: '위아래로 왔다 갔다', chase: '주인공을 쫓아옴' };
  // 아티팩트(유물·장비)의 발동 효과: "언제(when) → 무엇(do)"
  CE.TRIG_WHENS = [['battleStart', '전투가 시작될 때'], ['turnStart', '내 턴이 시작될 때'], ['turnEnd', '내 턴이 끝날 때'], ['play', '카드를 쓸 때'], ['kill', '적이 쓰러질 때'], ['hurt', '피해를 받을 때'], ['win', '전투에서 이겼을 때'], ['step', '탐험 중 걸을 때']];
  CE.TRIG_DOS = [['heal', '체력 회복'], ['block', '방어 얻기'], ['energy', '행동력 얻기'], ['draw', '카드 뽑기'], ['dmgAll', '모든 적에게 피해'], ['dmgRand', '무작위 적 하나에게 피해'], ['status', '내게 기믹'], ['statusFoes', '모든 적에게 기믹'], ['gold', '금 얻기'], ['exp', '경험치 얻기']];
  CE.trigText = function (P, t) {
    const w = (CE.TRIG_WHENS.find(x => x[0] === t.when) || ['', '?'])[1], st = CE.byId(P.statuses, t.status), n = Number(t.n) || 1, ev = Number(t.every) || 1;
    const d = { heal: '체력 ' + n + ' 회복', block: '방어 ' + n, energy: '행동력 +' + n, draw: '카드 ' + n + '장 뽑기', dmgAll: '모든 적에게 ' + n + ' 피해', dmgRand: '무작위 적에게 ' + n + ' 피해',
      status: (st ? st.name : '기믹') + ' ' + n, statusFoes: '모든 적에게 ' + (st ? st.name : '기믹') + ' ' + n, gold: '금 +' + n, exp: '경험치 +' + n }[t.do] || '?';
    return w + (ev > 1 ? ' (' + ev + '번째마다)' : '') + ' ' + d;
  };
  // 범위 스탯: b 가 있고 a 보다 크면 a~b 사이에서 고른다
  CE.rollStat = function (a, b) { a = Number(a) || 0; b = Number(b); return b > a ? a + Math.floor(Math.random() * (b - a + 1)) : a; };
  // 스포너 기본 모양 (그림을 고르지 않았을 때). 32×32 한 칸에 그린다
  CE.SPAWNER_STYLES = { portal: '소용돌이 문', nest: '둥지', grave: '비석', crystal: '수정', pit: '구덩이', cave: '동굴 입구', tent: '천막', totem: '토템' };
  CE.drawSpawner = function (ctx, style, color, sx, sy, now) {
    const c = color || '#b455ff', dk = CE.shade(c, 0.45), lt = CE.shade(c, 1.5), r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(sx + x, sy + y, w, h); };
    const t = Math.floor((now || 0) / 180) % 4;
    if (style === 'nest') {
      r(4, 20, 24, 8, '#5a3a2a'); r(2, 18, 28, 4, '#8f563b'); r(6, 16, 20, 2, '#b8875a');
      [[8, 8], [16, 6], [20, 11]].forEach((e, i) => { const b = (t === i ? -1 : 0); r(e[0], e[1] + b, 6, 9, c); r(e[0] + 1, e[1] + b + 1, 2, 3, lt); r(e[0], e[1] + b + 7, 6, 2, dk); });
    } else if (style === 'grave') {
      r(6, 26, 20, 3, '#3a3a44'); r(9, 8, 14, 18, '#7b8296'); r(11, 5, 10, 3, '#7b8296'); r(9, 8, 2, 18, '#9aa3b8'); r(14, 11, 4, 2, '#3a3a44'); r(15, 9, 2, 8, '#3a3a44');
      r(4 + t * 2, 22 - t, 3, 3, c); r(24 - t * 2, 20 - t, 2, 2, lt);
    } else if (style === 'crystal') {
      r(8, 26, 16, 3, '#1a1c2c'); r(13, 4 - (t & 1), 6, 22, c); r(13, 4 - (t & 1), 2, 22, lt); r(17, 6 - (t & 1), 2, 20, dk); r(7, 14, 5, 12, c); r(7, 14, 2, 12, lt); r(20, 12, 5, 14, c); r(23, 12, 2, 14, dk);
    } else if (style === 'pit') {
      r(4, 12, 24, 16, '#3a3a44'); r(6, 14, 20, 12, '#0b0c12'); r(8, 16, 16, 8, dk); r(10 + t * 2, 18, 3, 3, c); r(18 - t, 20, 2, 2, lt);
    } else if (style === 'cave') {
      r(2, 10, 28, 20, '#4a4f63'); r(5, 6, 22, 6, '#4a4f63'); r(8, 3, 16, 4, '#5d6278'); r(2, 10, 3, 20, '#5d6278'); r(8, 12, 16, 18, '#0b0c12'); r(10, 10, 12, 3, '#0b0c12');
      r(11 + (t & 1), 18, 3, 3, c); r(18 - (t & 1), 18, 3, 3, c); r(12 + (t & 1), 19, 1, 1, lt); r(19 - (t & 1), 19, 1, 1, lt);
    } else if (style === 'tent') {
      r(14, 2, 4, 3, dk); r(12, 5, 8, 4, c); r(9, 9, 14, 5, c); r(6, 14, 20, 6, c); r(3, 20, 26, 8, c); r(3, 26, 26, 2, dk);
      r(12, 5, 2, 23, lt); r(13, 14, 6, 14, '#0b0c12'); r(15, 12, 2, 2, '#0b0c12'); r(15, 0 - (t & 1), 2, 3, lt);
    } else if (style === 'totem') {
      r(8, 27, 16, 3, '#1a1c2c'); r(11, 4, 10, 24, '#8f563b'); r(11, 4, 2, 24, '#b8875a'); r(7, 8, 18, 3, '#733e39'); r(7, 18, 18, 3, '#733e39');
      r(13, 12, 2, 3, t < 2 ? c : lt); r(17, 12, 2, 3, t < 2 ? c : lt); r(13, 22, 6, 2, c); r(14, 1, 4, 3, c); r(15, 0, 2, 1, lt);
    } else { // portal
      r(6, 4, 20, 24, dk); r(4, 8, 24, 16, dk); r(8, 6, 16, 20, c); r(6, 10, 20, 12, c);
      const o = [[10, 8], [18, 10], [16, 18], [8, 16]][t]; r(o[0], o[1], 6, 6, lt); r(13, 13, 6, 6, '#0b0c12'); r(15, 15, 2, 2, lt);
    }
  };

  /* ---------- 빠진 값 채우기 (에디터·게임 공용) ---------- */
  CE.normalize = function (P) {
    ['cards', 'chars', 'maps', 'effects', 'sprites', 'glyphs', 'scripts', 'tiles', 'statuses', 'rarities', 'palette',
      'enchants', 'traps', 'recipes', 'items', 'quests', 'sounds', 'music', 'elements', 'cardStyles', 'stages', 'rewardRules', 'images', 'commonEvents', 'tilesets', 'duels', 'runs'].forEach(k => { if (!Array.isArray(P[k])) P[k] = []; });
    P.settings = Object.assign({ handSize: 5, maxSummons: 3, enchantSlots: 3, upgradeCost: 20, deckMin: 5, deckMax: 30, startGold: 0, showIntent: true,
      detectRange: 1, fallDamage: 3, heightBonus: 0, redraws: 1, battleItems: 1, expBase: 20, lvHp: 3, removeEnchantCost: 10, forgeOnly: false, elemStrong: 1.5, elemWeak: 0.5, sellRate: 50,
      modes: true, modeLock: 10, exploreMove: 2, unitPx: 16, hires: 3, textBold: false }, P.settings || {});
    P.settings.sfx = P.settings.sfx || {};
    P.screens = P.screens || {};
    // 대화 연출 기본값. bg: keep(대화 직전 화면 그대로) | color | sprite · time: stop(대화 중 게임 시간 멈춤) | flow(흐름)
    if (!Array.isArray(P.dialogs)) P.dialogs = [];
    P.settings.dialog = Object.assign({ bg: 'keep', color: '#10121c', sprite: '', fit: 'cover', time: 'stop', cast: true, hero: true }, P.settings.dialog || {});
    // 카드 손맛(runtime/feel.js). hand: fan(부채꼴) | flat(한 줄) · drag: 끌어서 내기 · arrow: 조준 화살표 · anim: 뽑기·내기·버리기 연출 · speed: 빠르기
    P.settings.feel = Object.assign({ on: true, hand: 'fan', drag: true, arrow: true, anim: true, speed: 1 }, P.settings.feel || {});
    P.dialogs.forEach(d => { d.folder = d.folder || ''; d.lines = d.lines || []; d.lines.forEach(l => { l.who = l.who || ''; l.text = l.text == null ? '' : String(l.text); }); });
    P.cards.forEach(c => {
      c.values = c.values || []; c.effects = c.effects || []; c.text = c.text || '';
      c.reach = c.reach || [[0, 0]]; c.area = c.area || [[0, 0]];
      c.keywords = c.keywords || []; c.upgrade = c.upgrade || {};
      if (c.maxLv == null) c.maxLv = 3;
      c.effects.forEach(e => {
        if (e.target === 'area') e.target = e.type === 'heal' ? 'allies' : 'foes';
        if (!e.target) { if (e.type === 'damage' || e.type === 'status') e.target = 'foes'; else if (e.type === 'heal' || e.type === 'block') e.target = 'self'; }
      });
    });
    P.chars.forEach(c => { c.deck = c.deck || []; c.ai = c.ai || 'rush'; c.passives = c.passives || []; c.phases = c.phases || []; c.rules = c.rules || []; });
    P.maps.forEach(m => {
      m.objects = m.objects || [];
      m.objects.forEach(o => { if (o.type === 'spawner') o.chars = o.chars || []; if (o.type === 'shop') o.goods = o.goods || []; });
      // 겹: 바닥(cells) · 장식(deco: 캐릭터 발밑) · 앞 장식(top: 같은 칸의 캐릭터를 가림) · 지붕(roof) / 높이(heights) / 이동(pass: 칸마다 막힌 방향)
      ['heights', 'deco', 'roof', 'top', 'pass', 'region'].forEach(k => { if (!Array.isArray(m[k]) || m[k].length !== m.w * m.h) m[k] = new Array(m.w * m.h).fill(k === 'heights' || k === 'pass' || k === 'region' ? 0 : ''); }); // region: 영역 번호(0 = 없음)
      m.objects.forEach(o => { if (o.type === 'event') { o.pages = o.pages && o.pages.length ? o.pages : [{}]; o.pages.forEach(pg => { pg.cond = pg.cond || {}; pg.list = pg.list || []; pg.trigger = pg.trigger || 'action'; pg.prio = pg.prio || 'same'; }); } });
      m.folder = m.folder || ''; m.room = m.room || {};
      if (!Array.isArray(m.layers)) m.layers = [{ k: 'deco', name: '중간' }, { k: 'top', name: '위', over: true }].concat(m.roof.some(Boolean) ? [{ k: 'roof', name: '지붕', over: true, roof: true }] : []);
      m.layers.forEach(l => { if (!Array.isArray(m[l.k]) || m[l.k].length !== m.w * m.h) m[l.k] = new Array(m.w * m.h).fill(''); });
    });
    P.stages.forEach(st => { st.folder = st.folder || ''; st.length = Number(st.length) || 5; });
    P.rewardRules.forEach(r => { r.folders = r.folders || []; });
    // 예전 프로젝트: 32픽셀로 그린 큰 캐릭터 그림은 "한 칸 = 32픽셀"로 맞춰 두어 크기가 달라지지 않게 한다 (한 번만)
    if (!P.settings.unitFix) {
      const big = (id) => { const sp = CE.byId(P.sprites, id); return !!sp && sp.w >= 32 && sp.h >= 32; };
      P.chars.forEach(c => { if (c.unit == null && big(c.sprite)) c.unit = 32; });
      P.maps.forEach(m => m.objects.forEach(o => { if (o.unit == null && (o.type === 'npc' || o.type === 'shop' || o.type === 'spawner') && big(o.sprite)) o.unit = 32; }));
      P.settings.unitFix = 1;
    }
    P.statuses.forEach(s => { s.kind = s.kind || 'mark'; });
    P.traps.forEach(t => { t.effects = t.effects || []; });
    P.enchants.forEach(e => { e.effects = e.effects || []; e.keywords = e.keywords || []; });
    P.items.forEach(it => { if (it.kind === 'relic' || it.kind === 'equip') { it.bonus = it.bonus || {}; it.trigs = it.trigs || []; } });
    P.sprites.forEach(s => { if (s.frames && !s.frames.length) delete s.frames; });
    CE.setTile(P); // 칸 크기(settings.tile)를 화면 계산에 반영
    // 개발 모드(settings.mode): full = 맵을 돌아다니는 게임(카드 대전도 섞어 쓸 수 있다) · card = 맵 없이 카드 대전과 진행만으로 만드는 게임
    if (!P.settings.saveId) P.settings.saveId = Math.random().toString(36).slice(2, 10);
    P.settings.mode = P.settings.mode === 'card' ? 'card' : 'full';
    P.settings.duelRule = P.settings.duelRule === 'same' ? 'same' : 'turn';
    P.settings.card = Object.assign({ w: 84, h: 116, hand: 1, reward: 1, deck: 1, codex: 1, pack: 1 }, P.settings.card || {});
    CE.setCard(P);
    // 카드 대전(맵 없이 마주 보고 카드만 내는 전투)과 진행(대전·상점·휴식·이야기를 갈림길로 이은 것). runtime/duel.js
    P.duels.forEach(d => { d.foes = d.foes || []; d.allies = d.allies || []; });
    P.runs.forEach(r => { r.nodes = r.nodes || []; r.nodes.forEach(n => { n.next = n.next || []; n.pool = n.pool || []; n.goods = n.goods || []; n.kind = n.kind || 'duel'; }); });
    // 예전 "글자" 목록의 그림 아이콘(:하트: 등)은 픽셀아트(아이콘 분류)로 옮긴다. 문장 안에서는 그대로 :이름: 으로 쓴다
    P.glyphs = P.glyphs.filter(gl => {
      if (!gl.key || gl.key[0] !== ':') return true;
      const name = gl.key.replace(/:/g, '');
      if (!P.sprites.some(s => s.name === name)) P.sprites.push({ id: gl.id || CE.uid('sp'), name, cat: 'icon', folder: '아이콘', w: gl.w, h: gl.h, px: gl.px });
      return false;
    });
    return P;
  };

  /* ---------- 맵 ---------- */
  // 바닥이 비어 있는 칸(''): 아무것도 그리지 않아 맵 배경 그림이 비쳐 보인다 (걸을 수는 있다 — 막으려면 이동 레이어로)
  const VOID = { id: '', name: '(빈 칸)', walk: true, tall: 0, void: true };
  const tileOf = (P, map, x, y) => { const id = map.cells[y * map.w + x]; return id === '' ? VOID : CE.byId(P.tiles, id) || P.tiles[0]; };
  const maskOf = (t, map, k, x, y) => (t.rm && CE.rmMask ? CE.rmMask(map, k, x, y) : t.auto ? autoMask(map, k, x, y) : null);
  const layerOf = (P, map, k, x, y) => { const id = map[k] && map[k][y * map.w + x]; return id ? CE.byId(P.tiles, id) : null; };
  const cellH = (map, x, y) => (map.heights && map.heights[y * map.w + x]) || 0;
  const visH = (P, map, x, y) => cellH(map, x, y) + (tileOf(P, map, x, y).tall || 0);
  // 이동 레이어(map.pass): 칸마다 1 위 · 2 오른쪽 · 4 아래 · 8 왼쪽 = 그 방향으로는 드나들 수 없음, 16 = 아예 못 감, 32 = 타일이 벽이어도 갈 수 있음
  const passAt = (map, x, y) => (map.pass && map.pass[y * map.w + x]) | 0;
  /* 레이어: 맨 아래 바닥(cells) 위에 map.layers = [{ k(칸 배열의 이름), name, over(캐릭터 위에 그림), roof(그 아래 들어가면 투명) }] 가 아래 → 위 순서로 겹친다.
     레이어는 얼마든지 더하고 빼고 순서를 바꿀 수 있다. 칸 배열은 map[k] 에 있다 (기본으로 있는 것: deco, top, roof). */
  const DEF_LAYERS = [{ k: 'deco', name: '중간' }, { k: 'top', name: '위', over: true }, { k: 'roof', name: '지붕', over: true, roof: true }];
  const layersOf = (map) => (Array.isArray(map.layers) ? map.layers : DEF_LAYERS);
  const blocked = (P, map, x, y) => {
    const ps = passAt(map, x, y);
    if (ps & 16) return true;
    if (ps & 32) return false;
    if (tileOf(P, map, x, y).walk === false) return true;
    for (const l of layersOf(map)) { const d = layerOf(P, map, l.k, x, y); if (d && d.walk === false) return true; } // 어느 레이어든 걸을 수 없는 타일이 있으면 막힌다
    return false;
  };
  // 그 칸의 막힌 방향: 칸에 칠한 것 + 그 칸에 놓인 타일들이 기본으로 가진 것(타일 종류의 "막힌 방향")
  const edges = (P, map, x, y) => { let b = passAt(map, x, y) | (tileOf(P, map, x, y).pass | 0); for (const l of layersOf(map)) { const d = layerOf(P, map, l.k, x, y); if (d) b |= d.pass | 0; } return b & 15; };
  // (fx,fy) 에서 옆 칸 (tx,ty) 로 넘어갈 수 있나: 나가는 쪽과 들어가는 쪽 모서리가 모두 열려 있어야 한다 (계단 난간, 절벽 가장자리)
  const canCross = (P, map, fx, fy, tx, ty) => { const d = ty < fy ? 0 : tx > fx ? 1 : ty > fy ? 2 : 3; return !(edges(P, map, fx, fy) & (1 << d)) && !(edges(P, map, tx, ty) & (1 << ((d + 2) % 4))); };
  CE.mapUtil = { tileOf, layerOf, cellH, visH, blocked, passAt, edges, canCross, layersOf };
  // 이음 타일(t.auto): 그림이 16장면이면 이웃(위1·오른쪽2·아래4·왼쪽8)에 같은 타일이 있는지에 따라 장면을 고른다
  const autoMask = (map, k, x, y) => { const g = map[k], id = g[y * map.w + x], same = (ax, ay) => ax < 0 || ay < 0 || ax >= map.w || ay >= map.h || g[ay * map.w + ax] === id; return (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0); };
  CE.mapUtil.autoMask = autoMask;
  // 앞면 그림(tile.front): 바로 아래 칸이 같은 타일이 아니면(= 벽·건물의 맨 아랫줄이면) 윗면 대신 앞면 그림을 그린다 → 건물의 윗면과 앞면이 함께 보인다
  const faceOf = (t, map, k, x, y) => !!t.front && y < map.h - 1 && map[k][(y + 1) * map.w + x] !== map[k][y * map.w + x];
  /* 거친 경계(tile.edge): 옆·대각선 칸이 다른 바닥이면 그 바닥의 점들이 들쭉날쭉 파고들고 모서리는 둥글게 깎인다 (흙길·물가가 자로 잰 듯 반듯하지 않게).
     칸마다 점 단위로 "다른 바닥까지의 거리"를 재고, 거리에 잡음을 섞어 경계를 흐트린다. 만든 그림은 (타일·이웃·무늬 번호)별로 기억해 둔다. */
  const roughCache = new Map(), N8 = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
  const noise = (a, b, c) => { let n = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263) + Math.imul(c + 1, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function roughTile(P, map, t, x, y, now) {
    const sp = CE.byId(P.sprites, t.sprite);
    if (!sp) return null;
    const id = map.cells[y * map.w + x], h0 = cellH(map, x, y), nb = [], fr = CE.animFrame(sp, now), v = (x * 7 + y * 13) & 3;
    let any = false, key = id + '|' + fr + '|' + v;
    for (const [dx, dy] of N8) {
      const ax = x + dx, ay = y + dy;
      let f = null;
      if (ax >= 0 && ay >= 0 && ax < map.w && ay < map.h) { const nid = map.cells[ay * map.w + ax]; if (nid !== id && nid !== '' && cellH(map, ax, ay) === h0) { const nt = CE.byId(P.tiles, nid); if (nt && !nt.tall && !nt.front && !nt.rm) f = nt; } }
      nb.push(f); key += '|' + (f ? f.id : ''); if (f) any = true;
    }
    if (!any) return null;
    let c = roughCache.get(key);
    if (c) return c;
    if (roughCache.size > 800) roughCache.clear();
    const W = sp.w, H = sp.h, k = W / 16, R = 5 * k;
    c = document.createElement('canvas'); c.width = W; c.height = H;
    const g2 = c.getContext('2d');
    g2.drawImage(CE.spriteCanvas(sp, fr), 0, 0);
    const src = nb.map(f => { const ns = f && CE.byId(P.sprites, f.sprite); return ns ? CE.spriteCanvas(ns, 0) : null; });
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const dl = i + 0.5, dr = W - i - 0.5, du = j + 0.5, dd = H - j - 0.5;
      let best = 1e9, who = -1;
      const take = (d, n) => { if (d < best) { best = d; who = n; } };
      if (nb[0]) take(du, 0); if (nb[1]) take(dr, 1); if (nb[2]) take(dd, 2); if (nb[3]) take(dl, 3);
      // 대각선 보정: 대각선 칸만 다른 바닥이면 그 귀퉁이가 파이고, 두 변이 모두 다른 바닥이면 모서리가 둥글게 깎인다
      const corner = (a, b, dg, d1, d2) => { if (nb[a] && nb[b]) { if (d1 < R && d2 < R) take(R - Math.hypot(R - d1, R - d2), d1 < d2 ? a : b); } else if (nb[dg] && !nb[a] && !nb[b]) take(Math.hypot(d1, d2), dg); };
      corner(0, 1, 4, du, dr); corner(2, 1, 5, dd, dr); corner(2, 3, 6, dd, dl); corner(0, 3, 7, du, dl);
      if (who < 0) continue;
      const n1 = noise(i, j, v * 31 + 1), n2 = noise(i, j, v * 31 + 2), thr = (0.9 + 2.9 * n1 * n1 + 0.8 * Math.sin((i + j * 0.6 + v * 5) * 0.9)) * k;
      if (best < thr || (best < thr + 3.2 * k && n2 > 0.93)) { // 다른 바닥의 점이 파고든다 (가끔은 조금 떨어진 곳에도 한 점씩 튄다)
        const f = nb[who], sc = src[who];
        if (sc) g2.drawImage(sc, Math.floor(i * sc.width / W), Math.floor(j * sc.height / H), 1, 1, i, j, 1, 1);
        else { g2.fillStyle = f.color || '#555555'; g2.fillRect(i, j, 1, 1); }
      } else if (best < thr + 1.6 * k && n2 > 0.4) { g2.fillStyle = n2 > 0.7 ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.11)'; g2.fillRect(i, j, 1, 1); } // 경계 안쪽은 얼룩덜룩 어둡게
    }
    roughCache.set(key, c);
    return c;
  }
  CE.clearRough = () => roughCache.clear();
  function tileDraw(ctx, P, t, sx, sy, now, mask, face) {
    if (t.void) return;
    if (t.rm && CE.drawRm && CE.drawRm(ctx, t, sx, sy, mask == null ? 255 : mask, V.TW, V.TH, now)) return; // RPG Maker 식 이음 타일 (runtime/assets.js)
    const sp = (face && CE.byId(P.sprites, t.front)) || CE.byId(P.sprites, t.sprite);
    if (sp) { // 세로로 긴 그림(예: 16×32 책장·벽)은 칸 바닥에 맞춰 위로 솟게 그린다 → 뒤에 선 캐릭터를 가린다
      const ww = V.TW * Math.max(1, t.cw | 0); // cw: 가로로 여러 칸을 차지하는 큰 그림(나무·집). 놓은 칸이 왼쪽 아래다
      const hh = sp.h * ww > sp.w * V.TH ? Math.round(ww * sp.h / sp.w) : V.TH; // 칸보다 세로로 긴 그림은 위로 솟는다
      const im = CE.spriteCanvas(sp, !t.rm && mask != null && CE.frameCount(sp) >= 16 ? mask : CE.animFrame(sp, now));
      if (CE.smoothOf && CE.smoothOf(sp)) CE.withSmooth(ctx, true, () => ctx.drawImage(im, sx, sy + V.TH - hh, ww, hh)); // 고해상도 타일은 부드럽게 줄여 그린다 (runtime/assets.js)
      else ctx.drawImage(im, sx, sy + V.TH - hh, ww, hh);
    }
    else { ctx.fillStyle = t.color || '#555555'; ctx.fillRect(sx, sy, V.TW, V.TH); }
  }
  // o: { onTile(x,y,sx,sy,h), onRow(y), grid, now, roofAlpha, hide:{cells,deco,top,roof} }
  // 그리는 순서(한 줄씩 위에서 아래로): 바닥 → 장식 → 그 줄의 캐릭터(onRow) → 앞 장식. 그래서 캐릭터가 물건 뒤(윗줄)에 있으면 가려지고 앞(아랫줄)에 있으면 물건을 가린다.
  CE.drawMap = function (ctx, P, map, camX, camY, vw, vh, o) {
    o = o || {};
    const hide = o.hide || {}, now = o.now || 0;
    const LS = layersOf(map).filter(l => !hide[l.k] && map[l.k]), under = LS.filter(l => !l.over), over = LS.filter(l => l.over && !l.roof), roofs = LS.filter(l => l.over && l.roof);
    const x0 = Math.max(0, Math.floor(camX / V.TW) - 6), x1 = Math.min(map.w - 1, Math.floor((camX + vw) / V.TW));
    for (let y = 0; y < map.h; y++) {
      const baseY = y * V.TH - camY;
      if (baseY < -V.TH * 2 - 64 || baseY > vh + V.TH * 4 + 64) continue;
      for (let x = x0; x <= x1; x++) {
        const t = tileOf(P, map, x, y), h = visH(P, map, x, y);
        const sx = x * V.TW - camX, sy = baseY - h * HS, col = t.color || '#555555';
        if (h > 0 && !t.void) { // 높이가 있는 칸은 아래쪽에 어두운 옆면을 그려 입체처럼 보이게 한다
          ctx.fillStyle = CE.shade(col, 0.5); ctx.fillRect(sx, sy + V.TH, V.TW, h * HS);
          ctx.fillStyle = CE.shade(col, 0.36); ctx.fillRect(sx, sy + V.TH + h * HS - 2, V.TW, 2);
        }
        if (!hide.cells) {
          const rc = t.edge && !t.rm && !t.void ? roughTile(P, map, t, x, y, now) : null;
          if (rc) ctx.drawImage(rc, sx, sy, V.TW, V.TH); else tileDraw(ctx, P, t, sx, sy, now, maskOf(t, map, 'cells', x, y), faceOf(t, map, 'cells', x, y));
        }
        if (h > 0 && !t.void) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.2, 0.06 * h) + ')'; ctx.fillRect(sx, sy, V.TW, V.TH); }
        for (const l of under) { const d = layerOf(P, map, l.k, x, y); if (d) tileDraw(ctx, P, d, sx, sy, now, maskOf(d, map, l.k, x, y), faceOf(d, map, l.k, x, y)); } // 캐릭터 아래 레이어들: 아래에서 위로
        if (o.grid) { ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.strokeRect(sx + 0.5, sy + 0.5, V.TW - 1, V.TH - 1); }
        if (o.onTile) o.onTile(x, y, sx, sy, h);
      }
      if (o.onRow) o.onRow(y);
      for (const l of over) for (let x = x0; x <= x1; x++) { // 캐릭터 위 레이어들: 그 줄의 캐릭터를 그린 뒤에
        const f = layerOf(P, map, l.k, x, y);
        if (f) tileDraw(ctx, P, f, x * V.TW - camX, baseY - visH(P, map, x, y) * HS, now, maskOf(f, map, l.k, x, y), faceOf(f, map, l.k, x, y));
      }
    }
    if (!roofs.length) return;
    ctx.globalAlpha = o.roofAlpha == null ? 1 : o.roofAlpha;
    for (const l of roofs) for (let y = 0; y < map.h; y++) { const by = y * V.TH - camY; if (by < -V.TH * 2 - 64 || by > vh + V.TH * 4 + 64) continue; for (let x = x0; x <= x1; x++) {
      const r = layerOf(P, map, l.k, x, y);
      if (r) tileDraw(ctx, P, r, x * V.TW - camX, y * V.TH - camY - visH(P, map, x, y) * HS, now, maskOf(r, map, l.k, x, y), faceOf(r, map, l.k, x, y));
    } }
    ctx.globalAlpha = 1;
  };
  // 화면(월드 픽셀) 좌표 → 칸. 높은 칸이 위로 솟아 있으므로 아래 줄부터 찾는다.
  CE.tileAt = function (P, map, wx, wy) {
    const x = Math.floor(wx / V.TW);
    if (x < 0 || x >= map.w) return null;
    for (let y = map.h - 1; y >= 0; y--) {
      const h = visH(P, map, x, y), top = y * V.TH - h * HS;
      if (wy >= top && wy < top + V.TH + h * HS) return { x, y };
    }
    return null;
  };

  /* ---------- 무작위 던전 ---------- */
  // map.gen = { rooms, floor, wall, enemies:[캐릭터 id], enemyCount, traps:[덫 id], trapCount, chestGold, exitMap, exitX, exitY, backMap, backX, backY }
  // 방 여러 개를 놓고 복도로 이은 뒤 시작점·출구·적·상자·덫을 배치해 map 을 직접 고친다.
  CE.genDungeon = function (P, map, rnd) {
    rnd = rnd || Math.random;
    const gcfg = map.gen || {}, W = map.w, H = map.h, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const floor = CE.byId(P.tiles, gcfg.floor) ? gcfg.floor : (P.tiles.find(t => t.walk !== false) || P.tiles[0]).id;
    const wall = CE.byId(P.tiles, gcfg.wall) ? gcfg.wall : (P.tiles.find(t => t.walk === false) || P.tiles[0]).id;
    map.cells = new Array(W * H).fill(wall); map.heights = new Array(W * H).fill(0); map.deco = new Array(W * H).fill(''); map.roof = new Array(W * H).fill('');
    map.top = new Array(W * H).fill(''); map.pass = new Array(W * H).fill(0);
    (map.layers || []).forEach(l => { map[l.k] = new Array(W * H).fill(''); }); if (map.region) map.region = new Array(W * H).fill(0); // 직접 더한 레이어에 남아 있던 예전 그림도 지운다
    let rooms = [];
    const want = Number(gcfg.rooms) || 5, gap = Math.max(1, Number(gcfg.gap) || 2); // gap: 방과 방 사이에 남길 벽 두께
    const dig = (x, y) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) map.cells[y * W + x] = floor; };
    // ① 방 놓기: 이미 놓은 방과 "방 + 벽 두께"가 겹치면 버린다 → 방끼리 겹치거나 벽 없이 맞붙는 일이 없다. 자리가 모자라면 점점 작은 방으로 시도한다.
    for (let tries = 0; tries < 600 && rooms.length < want; tries++) {
      const small = tries > 400 ? 2 : tries > 200 ? 1 : 0;
      const w = ri(3, Math.max(3, 6 - small)), h = ri(3, Math.max(3, 5 - small));
      if (W - w - 1 < 1 || H - h - 1 < 1) continue;
      const x = ri(1, W - w - 1), y = ri(1, H - h - 1);
      if (rooms.some(r => x < r.x + r.w + gap && x + w + gap > r.x && y < r.y + r.h + gap && y + h + gap > r.y)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    }
    if (!rooms.length) rooms.push({ x: 1, y: 1, w: W - 2, h: H - 2, cx: W >> 1, cy: H >> 1 });
    const own = new Int16Array(W * H).fill(-1), ring = new Uint8Array(W * H); // own: 어느 방의 안쪽인가 · ring: 방 바로 바깥 한 겹(복도가 방 벽을 따라 달리지 않게)
    rooms.forEach((r, i) => {
      for (let j = r.y; j < r.y + r.h; j++) for (let k = r.x; k < r.x + r.w; k++) { dig(k, j); own[j * W + k] = i; }
      for (let j = r.y - 1; j <= r.y + r.h; j++) for (let k = r.x - 1; k <= r.x + r.w; k++) if (k >= 0 && j >= 0 && k < W && j < H && own[j * W + k] !== i) ring[j * W + k] = 1;
    });
    // ② 어느 방끼리 이을지: 가까운 방부터 모두가 한 덩어리가 되게(최소 신장 나무) + 가끔 지름길 하나 더
    const dist = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy), links = [], inTree = [0];
    while (inTree.length < rooms.length) {
      let best = null;
      inTree.forEach(a => rooms.forEach((r, b) => { if (inTree.includes(b)) return; const d = dist(rooms[a], r); if (!best || d < best.d) best = { a, b, d }; }));
      links.push([best.a, best.b]); inTree.push(best.b);
    }
    if (gcfg.loops !== false) rooms.forEach((r, a) => {
      if (rooms.length < 4 || rnd() > 0.3) return;
      const near = rooms.map((q, b) => ({ b, d: dist(r, q) })).filter(o => o.b !== a && !links.some(l => (l[0] === a && l[1] === o.b) || (l[1] === a && l[0] === o.b))).sort((p, q) => p.d - q.d)[0];
      if (near) links.push([a, near.b]);
    });
    // ③ 복도 파기: 다른 방 안쪽은 지나가지 못하고, 방 벽 옆(ring)과 새로 파는 칸은 비싸게 쳐서 가장 싼 길을 찾는다 → 복도가 방을 뚫거나 방 벽에 붙어 달리지 않는다
    const halls = [], isHall = new Uint8Array(W * H);
    const tunnel = (a, b) => {
      const cost = new Float64Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), buckets = [];
      const push = (k, c) => { (buckets[c] || (buckets[c] = [])).push(k); };
      const ra = rooms[a];
      for (let j = ra.y; j < ra.y + ra.h; j++) for (let k = ra.x; k < ra.x + ra.w; k++) { cost[j * W + k] = 0; push(j * W + k, 0); }
      let goal = -1;
      for (let c = 0; c < buckets.length && goal < 0; c++) {
        const bk = buckets[c]; if (!bk) continue;
        for (let n = 0; n < bk.length && goal < 0; n++) {
          const k = bk[n]; if (cost[k] !== c) continue;
          if (own[k] === b) { goal = k; break; }
          const x = k % W, y = (k / W) | 0;
          for (const [dx, dy] of CE.DIRS) {
            const nx = x + dx, ny = y + dy, nk = ny * W + nx;
            if (nx < 1 || ny < 1 || nx > W - 2 || ny > H - 2) continue;
            if (own[nk] >= 0 && own[nk] !== a && own[nk] !== b) continue;
            const nc = c + (own[nk] >= 0 ? 0 : (isHall[nk] ? 1 : 3) + (ring[nk] ? 6 : 0));
            if (nc < cost[nk]) { cost[nk] = nc; from[nk] = k; push(nk, nc); }
          }
        }
      }
      if (goal < 0) return false;
      for (let k = from[goal]; k >= 0 && own[k] !== a; k = from[k]) { if (own[k] < 0 && !isHall[k]) { isHall[k] = 1; halls.push([k % W, (k / W) | 0]); map.cells[k] = floor; } }
      return true;
    };
    links.forEach(l => {
      if (tunnel(l[0], l[1])) return;
      const a = rooms[l[0]], b = rooms[l[1]]; // 길을 못 찾으면(아주 좁은 맵) 예전처럼 ㄱ자로 뚫는다
      for (let x = Math.min(a.cx, b.cx); x <= Math.max(a.cx, b.cx); x++) { dig(x, a.cy); halls.push([x, a.cy]); }
      for (let y = Math.min(a.cy, b.cy); y <= Math.max(a.cy, b.cy); y++) { dig(b.cx, y); halls.push([b.cx, y]); }
    });
    // 시작 방은 맨 왼쪽 방, 출구는 거기서 걸어서 가장 먼 방
    rooms.sort((a, b) => a.cx - b.cx);
    {
      const d = new Int32Array(W * H).fill(-1), q = [rooms[0].cy * W + rooms[0].cx]; d[q[0]] = 0;
      for (let n = 0; n < q.length; n++) { const k = q[n], x = k % W, y = (k / W) | 0; for (const [dx, dy] of CE.DIRS) { const nk = (y + dy) * W + x + dx; if (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H || d[nk] >= 0 || map.cells[nk] !== floor) continue; d[nk] = d[k] + 1; q.push(nk); } }
      const far = rooms.slice(1).sort((a, b) => d[b.cy * W + b.cx] - d[a.cy * W + a.cx])[0];
      if (far) { rooms = rooms.filter(r => r !== far); rooms.push(far); }
      map.genInfo = { rooms: rooms.length, joined: rooms.every(r => d[r.cy * W + r.cx] >= 0) };
    }
    const used = {}, objs = [], first = rooms[0], last = rooms[rooms.length - 1];
    const put = (o) => { const k = o.x + ',' + o.y; if (used[k] || map.cells[o.y * W + o.x] !== floor) return false; used[k] = 1; objs.push(o); return true; };
    const inRoom = (r) => ({ x: ri(r.x, r.x + r.w - 1), y: ri(r.y, r.y + r.h - 1) });
    put({ type: 'start', x: first.cx, y: first.cy });
    if (CE.byId(P.maps, gcfg.backMap)) put({ type: 'portal', x: first.x, y: first.y, toMap: gcfg.backMap, tx: Number(gcfg.backX) || 1, ty: Number(gcfg.backY) || 1 });
    if (CE.byId(P.maps, gcfg.exitMap)) put({ type: 'portal', x: last.x + last.w - 1, y: last.y + last.h - 1, toMap: gcfg.exitMap, tx: Number(gcfg.exitX) || 1, ty: Number(gcfg.exitY) || 1 });
    const foes = (gcfg.enemies || []).filter(id => CE.byId(P.chars, id)), others = rooms.length > 1 ? rooms.slice(1) : rooms;
    for (let i = 0, t = 0; i < (Number(gcfg.enemyCount) || 0) && foes.length && t < 200; t++) { const r = others[ri(0, others.length - 1)]; if (put(Object.assign({ type: 'unit', char: foes[ri(0, foes.length - 1)] }, inRoom(r)))) i++; }
    const traps = (gcfg.traps || []).filter(id => CE.byId(P.traps, id)), spots = halls.filter(c => !rooms.some(r => c[0] >= r.x && c[0] < r.x + r.w && c[1] >= r.y && c[1] < r.y + r.h));
    for (let i = 0, t = 0; i < (Number(gcfg.trapCount) || 0) && traps.length && spots.length && t < 100; t++) { const c = spots[ri(0, spots.length - 1)]; if (put({ type: 'trap', trap: traps[ri(0, traps.length - 1)], x: c[0], y: c[1] })) i++; }
    if (Number(gcfg.chestGold) > 0) { const r = others[ri(0, others.length - 1)]; for (let t = 0; t < 30; t++) if (put(Object.assign({ type: 'npc', name: '보물상자', sprite: gcfg.chestSprite || '', text: '상자를 열었다!', pages: [{ cond: { t: 'none' }, text: '상자를 열었다!', acts: [{ a: 'gold', n: Number(gcfg.chestGold) }, { a: 'remove' }] }] }, inRoom(r)))) break; }
    map.objects = objs;
    return map;
  };

  /* ---------- 카드 계산 ---------- */
  // 카드 한 장(inst) = { def, lv(강화), ench[인챈트 id], plus{수치: 영구 보정}, bonus{수치: 전투 중 보정} }
  CE.primaryKey = (def) => (def.values && def.values[0] ? def.values[0].k : null);
  CE.upInc = function (def, k) { // 강화 1단계마다 그 수치가 얼마나 오르나
    const u = def.upgrade && def.upgrade[k];
    if (u != null && u !== '') return Number(u) || 0;
    if (k !== CE.primaryKey(def)) return 0;
    return Math.max(1, Math.round((Number(def.values[0].v) || 0) * 0.2));
  };
  CE.instBonus = function (P, inst) {
    const def = inst.def, b = {};
    const add = (k, n) => { if (k && n) b[k] = (b[k] || 0) + n; };
    (def.values || []).forEach(v => add(v.k, (inst.lv || 0) * CE.upInc(def, v.k)));
    for (const k in inst.plus || {}) add(k, inst.plus[k]);
    (inst.ench || []).forEach(id => {
      const e = CE.byId(P.enchants, id);
      if (e) add(e.key && def.values.some(v => v.k === e.key) ? e.key : CE.primaryKey(def), Number(e.add) || 0);
    });
    for (const k in inst.bonus || {}) add(k, inst.bonus[k]);
    return b;
  };
  CE.instCost = (P, inst) => Math.max(0, (inst.def.cost || 0) + (inst.ench || []).reduce((s, id) => s + (Number((CE.byId(P.enchants, id) || {}).cost) || 0), 0));
  CE.instKeywords = function (P, inst) {
    const s = new Set(inst.def.keywords || []);
    (inst.ench || []).forEach(id => ((CE.byId(P.enchants, id) || {}).keywords || []).forEach(k => s.add(k)));
    return s;
  };
  CE.cardValue = function (def, key, bonus) {
    if (typeof key === 'number') return key;
    const v = (def.values || []).find(o => o.k === key);
    let n = v ? Number(v.v) || 0 : (Number(key) || 0);
    if (bonus && bonus[key]) n += bonus[key];
    return n;
  };
  // 능력 문구의 {수치이름} 자리에 실제 숫자를 끼워 넣는다
  CE.cardText = function (def, bonus) {
    const out = [], re = /\{([^}]+)\}/g, s = T.tr(def.text || '');
    let m, last = 0;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ t: s.slice(last, m.index), color: '#d8dbe8' });
      const known = (def.values || []).some(o => o.k === m[1]);
      out.push(known ? { t: String(CE.cardValue(def, m[1], bonus)), color: bonus && bonus[m[1]] ? '#7dff8a' : '#ffd75e', bold: true } : { t: m[0], color: '#ff7a7a' });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ t: s.slice(last), color: '#d8dbe8' });
    return out;
  };
  // 키워드 + 문구 + 연계 + 인챈트까지 합친 전체 문구
  CE.cardSegs = function (P, def, inst) {
    const out = [], kws = inst ? [...CE.instKeywords(P, inst)] : (def.keywords || []);
    kws.forEach(k => { if (CE.KEYWORDS[k]) out.push({ t: CE.KEYWORDS[k][0] + ' ', color: '#8fd3ff' }); });
    out.push(...CE.cardText(def, inst ? CE.instBonus(P, inst) : null));
    if (def.combo) out.push({ t: '\n연계 +' + def.combo, color: '#ffb86b' });
    if (inst) (inst.ench || []).forEach(id => { const e = CE.byId(P.enchants, id); if (e) out.push({ t: '\n◆' + e.name, color: e.color || '#c77dff' }); });
    return out;
  };
  /* 카드 틀(디자인): P.cardStyles 의 것을 카드(def.style) → 등급(rarity.style) → 게임 기본(settings.cardStyle) 순서로 찾아 쓴다. 없으면 엔진 기본 모양.
     틀 = 바탕·테두리·전체 틀 그림(frame, 84×116) + 부품들(코스트·이름·그림·문구·종류·등급)의 자리·크기·색. 색을 비우면 등급 색을 따른다. */
  CE.CARD_PARTS = [['cost', '코스트'], ['title', '이름'], ['art', '그림'], ['text', '능력 문구'], ['type', '종류 (공격·방어…)'], ['rar', '등급 이름']];
  // 기본 배치는 카드 크기(settings.card)에 맞춰 늘어난다. 글자 크기(size)를 0으로 두면 카드 크기에 맞춘 자동 크기다.
  /* 틀 모양은 두 가지다. 디자인의 v 로 가린다:
     · v 2 (새 기본 — 빛나는 금속 틀): 바깥 어두운 선 → 밝은 빛 선(glow) → 금속 띠(색 = border, 비우면 edgeBy 에 따라 종류 색(types) 또는 등급 색) → 안쪽 장식 선(trim, 비우면 등급 색) → 바탕.
       모서리는 round 만큼 깎이고, 네 모서리에 장식 그림(corner — 왼쪽 위 모양 하나를 뒤집어 가며 쓴다)이 얹힌다. 이름 뒤에는 띠(title.band), 그림 창에는 테(art.line), 문구 뒤에는 판(text.panel)이 깔린다.
       코스트는 보석(cost.shape 'gem', 그림 = cost.sprite)이고 자리가 음수면 틀 밖으로 튀어나온다. 그림 id 가 프로젝트에 없으면 엔진 기본 그림(runtime/cardskin.js 의 CE.cardArtDefault)을 쓴다.
     · v 없음 (예전 프로젝트의 디자인): 예전 모양 그대로 — 단색 테두리 + 머리띠 + 네모 코스트. */
  CE.CARD_TYPE_COLORS = { attack: '#d24a40', guard: '#3d86e8', move: '#2fa8c2', skill: '#6a68e0', summon: '#d9922e', trap: '#4f9e4a' };
  CE.cardStyleDefaults = (ver) => {
    const kx = V.CW / 84, ky = V.CH / 116, k = Math.min(kx, ky), Xs = (n) => Math.round(n * kx), Ys = (n) => Math.round(n * ky), Z = (n) => Math.round(n * k);
    const tx = Xs(3) + Z(14) + 3;
    if (ver !== 1) {
      const bw = 5, fsT = Math.max(7, Math.round(T.SIZE * k * 2) / 2), sm = Math.max(7, Math.round(9 * k * 2) / 2), gx = Z(14) + 1;
      const ay = bw + fsT + 3, ah = Ys(38), ty = ay + ah + 4, ly = V.CH - bw - sm - 1;
      return { v: 2, bg: '#141a30', border: '', edgeBy: 'type', types: Object.assign({}, CE.CARD_TYPE_COLORS), bw, glow: true, trim: '', round: 2, corner: 'cf_corner', frame: '', shadow: true,
        head: { show: false, color: '', h: Ys(16) },
        cost: { show: true, x: -Z(5), y: -Z(5), w: Z(19), h: Z(19), bg: '#3d86e8', color: '#ffffff', shape: 'gem', sprite: 'cf_gem', size: 0 },
        title: { show: true, x: gx, y: bw + 1, w: V.CW - gx - bw - 1, color: '#ffffff', align: 'center', size: 0, band: '#262f56' },
        art: { show: true, x: bw + 1, y: ay, w: V.CW - (bw + 1) * 2, h: ah, bg: '#0b1024', line: '#070a18' },
        text: { show: true, x: bw + 4, y: ty, w: V.CW - (bw + 4) * 2, h: ly - ty - 3, color: '#e8ecf8', num: '#ffd75e', align: 'center', size: 0, panel: '#1b2242' },
        type: { show: true, x: bw + 3, y: ly, color: '#8e9bc4', align: 'left', size: sm },
        rar: { show: true, x: V.CW - bw - 3, y: ly, color: '', align: 'right', size: sm } };
    }
    return { bg: '#1c1e2b', border: '', bw: 2, frame: '', shadow: true,
      head: { show: true, color: '', h: Ys(16) },
      cost: { show: true, x: Xs(3), y: Ys(3), w: Z(14), h: Z(14), bg: '#58c7ff', color: '#06202e', shape: 'box', size: 0 },
      title: { show: true, x: tx, y: Ys(4), w: V.CW - tx - 2, color: '#ffffff', align: 'left', size: 0 },
      art: { show: true, x: Xs(4), y: Ys(20), w: V.CW - Xs(4) * 2, h: Ys(36), bg: '#0d0e15' },
      text: { show: true, x: Xs(5), y: Ys(59), w: V.CW - Xs(5) * 2, h: V.CH - Ys(59) - Z(13) - 3, color: '#d8dbe8', num: '#ffd75e', align: 'left', size: 0 },
      // 맨 아랫줄: 왼쪽에 종류, 오른쪽에 등급 (등급 색). 따로 켜지 않아도 처음부터 보인다 — 필요 없으면 부품 표에서 끈다
      type: { show: true, x: Xs(5), y: V.CH - Z(12) - 2, color: '#8e94ab', align: 'left', size: 0 },
      rar: { show: true, x: V.CW - Xs(5), y: V.CH - Z(12) - 2, color: '', align: 'right', size: 0 } };
  };
  // 카드 크기를 바꿀 때: 만들어 둔 디자인들의 부품 자리·크기를 같은 비율로 옮긴다
  CE.rescaleCardStyles = function (P, w0, h0, w1, h1) {
    const kx = w1 / w0, ky = h1 / h0;
    if (!(kx > 0 && ky > 0) || (kx === 1 && ky === 1)) return;
    (P.cardStyles || []).forEach(st => {
      if (st.head && st.head.h != null) st.head.h = Math.round(st.head.h * ky);
      CE.CARD_PARTS.forEach(p => { const b = st[p[0]]; if (!b) return; if (b.x != null) b.x = Math.round(b.x * kx); if (b.y != null) b.y = Math.round(b.y * ky); if (b.w != null) b.w = Math.round(b.w * (p[0] === 'cost' ? Math.min(kx, ky) : kx)); if (b.h != null) b.h = Math.round(b.h * (p[0] === 'cost' ? Math.min(kx, ky) : ky)); });
    });
  };
  CE.mixColor = function (a, b, t) { // 두 색을 섞는다 (t = b 의 비율)
    const p = parseInt(String(a).slice(1), 16), q = parseInt(String(b).slice(1), 16), ch = (s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
  };
  CE.cardStyle = function (P, def, styleOver) {
    const st = styleOver || CE.byId(P.cardStyles, def.style) || CE.byId(P.cardStyles, (CE.byId(P.rarities, def.rarity) || {}).style) || CE.byId(P.cardStyles, P.settings.cardStyle);
    const base = CE.cardStyleDefaults(st && !(st.v >= 2) ? 1 : 2); // 예전 디자인(v 없음)은 예전 기본값 위에 얹는다 → 예전 모양 그대로
    if (!st) return base;
    for (const k in base) {
      if (base[k] && typeof base[k] === 'object') base[k] = Object.assign(base[k], st[k] || {});
      else if (st[k] != null && st[k] !== '') base[k] = st[k];
    }
    if (st.shadow === false) base.shadow = false;
    if (st.corner === '' && base.v >= 2) base.corner = ''; // 모서리 장식 없음
    return base;
  };
  CE.drawCard = function (ctx, P, def, x, y, o) {
    o = o || {};
    const inst = o.inst || null;
    const rar = CE.byId(P.rarities, def.rarity) || { color: '#888888', name: '?' };
    const st = CE.cardStyle(P, def, o.style), v2 = st.v >= 2, bw = Math.max(0, Math.min(8, Number(st.bw) || 0));
    const edge = st.border || (v2 && st.edgeBy === 'type' ? (st.types || {})[def.type] || CE.CARD_TYPE_COLORS[def.type] || '#3d86e8' : rar.color);
    const skin = (id) => CE.byId(P.sprites, id) || (CE.cardArtDefault ? CE.cardArtDefault(id) : null); // 틀에 쓰는 그림: 프로젝트의 그림 → 없으면 엔진 기본 그림
    x |= 0; y |= 0;
    const W = V.CW, H = V.CH, rd = v2 ? Math.max(0, Math.min(3, st.round | 0)) : 0;
    // 모서리를 깎은 네모 (i = 카드 가장자리에서 안으로 들어간 정도, 음수면 바깥으로). 깎는 양은 안으로 들어갈수록 준다
    const rr = (i, col, ox, oy) => {
      const r = Math.max(0, rd - i), X0 = x + i + (ox || 0), Y0 = y + i + (oy || 0), w = W - i * 2, h = H - i * 2;
      ctx.fillStyle = col; ctx.fillRect(X0, Y0 + r, w, h - r * 2);
      for (let j = 0; j < r; j++) { const c = r - j - (j && r > 2 ? 1 : 0); ctx.fillRect(X0 + c, Y0 + j, w - c * 2, 1); ctx.fillRect(X0 + c, Y0 + h - 1 - j, w - c * 2, 1); }
    };
    const fk = Math.min(V.CW / 84, V.CH / 116), fs = (b) => Number(b.size) > 0 ? Number(b.size) : Math.max(7, Math.round(T.SIZE * fk * 2) / 2); // 글자 크기: 부품마다 정하거나(size) 카드 크기에 맞춰 자동
    if (v2) {
      if (st.shadow) rr(0, 'rgba(0,0,0,.6)', 2, 3);
      if (o.selected) { const sc = o.selected === true ? '#ffffff' : o.selected, a = ctx.globalAlpha; ctx.globalAlpha = a * 0.22; rr(-4, sc); ctx.globalAlpha = a * 0.5; rr(-3, sc); ctx.globalAlpha = a; rr(-2, sc); } // 고른 카드: 틀 바깥으로 번지는 빛 테두리
      let i = 0;
      if (bw >= 2) rr(i++, CE.mixColor(edge, '#04050c', 0.74));                       // 바깥 어두운 선
      if (bw >= 4 && st.glow !== false) rr(i++, CE.mixColor(edge, '#ffffff', 0.58)); // 빛 선
      const m = bw - i - (bw >= 3 ? 1 : 0);
      if (m > 0) { // 금속 띠: 위·왼쪽은 밝고 아래·오른쪽은 어둡다
        const r = Math.max(0, rd - i), h1 = Math.ceil(m / 2);
        rr(i, edge);
        ctx.fillStyle = CE.mixColor(edge, '#04050c', 0.34); ctx.fillRect(x + i + r, y + H - i - h1, W - i * 2 - r * 2, h1); ctx.fillRect(x + W - i - h1, y + i + r, h1, H - i * 2 - r * 2);
        if (m >= 2) { ctx.fillStyle = CE.mixColor(edge, '#ffffff', 0.3); ctx.fillRect(x + i + r, y + i, W - i * 2 - r * 2 - h1, 1); ctx.fillRect(x + i, y + i + r, 1, H - i * 2 - r * 2 - h1); }
        i += m;
      }
      if (bw >= 3) rr(i++, st.trim || CE.mixColor(rar.color, '#04050c', 0.25));       // 안쪽 장식 선 (등급 색)
      rr(bw, st.bg);
    } else {
      if (st.shadow) { ctx.fillStyle = '#000000'; ctx.fillRect(x + 2, y + 3, V.CW, V.CH); }
      ctx.fillStyle = edge; ctx.fillRect(x, y, V.CW, V.CH);
      ctx.fillStyle = st.bg; ctx.fillRect(x + bw, y + bw, V.CW - bw * 2, V.CH - bw * 2);
    }
    if (st.head.show) { ctx.fillStyle = st.head.color || CE.shade(rar.color, 0.45); ctx.fillRect(x + bw, y + bw, V.CW - bw * 2, Number(st.head.h) || 16); }
    const art = st.art, sp = CE.byId(P.sprites, def.art);
    if (art.show) {
      if (art.bg) { ctx.fillStyle = art.bg; ctx.fillRect(x + art.x, y + art.y, art.w, art.h); }
      if (sp) { // 픽셀 그림은 정수 배로 또렷하게, 칸보다 큰 그림·고해상도 일러스트는 칸에 꼭 맞게 부드럽게 줄여서. 어느 쪽이든 칸 밖으로 넘치지 않는다
        // (새 틀: 창과 같은 크기로 그린 장면 그림은 여백 없이 창에 꼭 맞는다)
        const full = Math.min(art.w / sp.w, art.h / sp.h), fit = v2 && full >= 1 ? full : Math.min((art.w - 2) / sp.w, (art.h - 2) / sp.h), hi = !!(CE.smoothOf && CE.smoothOf(sp)), sc = fit >= 1 && !hi ? Math.floor(fit) : fit;
        const dw = sp.w * sc, dh = sp.h * sc, dx = x + art.x + (art.w - dw) / 2, dy = y + art.y + (art.h - dh) / 2, fr = CE.animFrame(sp, o.now);
        ctx.save(); ctx.beginPath(); ctx.rect(x + art.x, y + art.y, art.w, art.h); ctx.clip();
        if (sc === Math.floor(sc)) CE.drawSprite(ctx, sp, Math.round(dx), Math.round(dy), sc, false, fr);
        else { const dr = () => ctx.drawImage(CE.spriteCanvas(sp, fr), dx, dy, dw, dh); if (CE.withSmooth) CE.withSmooth(ctx, true, dr); else dr(); }
        ctx.restore();
      }
      if (v2 && art.line) { ctx.fillStyle = art.line; ctx.fillRect(x + art.x, y + art.y, art.w, 1); ctx.fillRect(x + art.x, y + art.y + art.h - 1, art.w, 1); ctx.fillRect(x + art.x, y + art.y, 1, art.h); ctx.fillRect(x + art.x + art.w - 1, y + art.y, 1, art.h); } // 그림 창의 테
    }
    if (v2) {
      const n = st.title, tx = st.text;
      if (n.show && n.band) { const by = y + n.y - 1, bh = fs(n) + 2; ctx.fillStyle = n.band; ctx.fillRect(x + bw, by, W - bw * 2, bh); ctx.fillStyle = CE.mixColor(n.band, '#ffffff', 0.16); ctx.fillRect(x + bw, by, W - bw * 2, 1); ctx.fillStyle = CE.mixColor(n.band, '#04050c', 0.5); ctx.fillRect(x + bw, by + bh - 1, W - bw * 2, 1); } // 이름 띠
      if (tx.show && tx.panel) { const px = x + tx.x - 3, py = y + tx.y - 2, pw = tx.w + 6, ph = tx.h + 4; ctx.fillStyle = CE.mixColor(tx.panel, '#04050c', 0.55); ctx.fillRect(px, py, pw, ph); ctx.fillStyle = tx.panel; ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2); ctx.fillStyle = CE.mixColor(tx.panel, '#ffffff', 0.12); ctx.fillRect(px + 1, py + 1, pw - 2, 1); } // 문구 판
      const cn = st.corner ? skin(st.corner) : null; // 모서리 장식: 왼쪽 위 모양을 뒤집어 네 모서리에
      if (cn) { const c = CE.spriteCanvas(cn, CE.animFrame(cn, o.now)); [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]].forEach(q => { ctx.save(); ctx.translate(x + q[0], y + q[1]); ctx.scale(q[2], q[3]); ctx.drawImage(c, 0, 0, cn.w, cn.h); ctx.restore(); }); }
    }
    const fr = CE.byId(P.sprites, st.frame); // 직접 그린 전체 틀 그림: 바탕·카드 그림 위, 글자 아래
    if (fr) { const dr = () => ctx.drawImage(CE.spriteCanvas(fr, CE.animFrame(fr, o.now)), x, y, V.CW, V.CH); if (CE.withSmooth) CE.withSmooth(ctx, !!(CE.smoothOf && CE.smoothOf(fr)), dr); else dr(); } // 고해상도 틀은 부드럽게 줄여 그린다
    const c = st.cost;
    if (c.show) {
      const gem = c.shape === 'gem' ? skin(c.sprite || 'cf_gem') : null;
      if (c.shape === 'gem') { // 보석: 그림(cost.sprite)을 칸 크기에 맞춰. 그림이 없으면 칸 색(bg)의 동그란 구슬
        if (gem) { const dr = () => ctx.drawImage(CE.spriteCanvas(gem, CE.animFrame(gem, o.now)), x + c.x, y + c.y, c.w, c.h); if (CE.withSmooth) CE.withSmooth(ctx, !!(CE.smoothOf && CE.smoothOf(gem)) || c.w % gem.w !== 0, dr); else dr(); }
        else { const cx = x + c.x + c.w / 2, cy = y + c.y + c.h / 2; [[c.w / 2, '#0a1030'], [c.w / 2 - 1, CE.mixColor(c.bg, '#ffffff', 0.6)], [c.w / 2 - 2.5, c.bg]].forEach(q => { ctx.fillStyle = q[1]; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, q[0]), 0, 7); ctx.fill(); }); }
        T.draw(ctx, String(inst ? CE.instCost(P, inst) : (def.cost || 0)), x + c.x + c.w / 2, y + c.y + Math.max(0, (c.h - fs(c)) / 2), { color: c.color, align: 'center', size: fs(c), fitW: Math.max(6, c.w - 6), bold: true, shadow: 'rgba(4,8,30,.8)' });
      } else {
      if (c.shape === 'round') { ctx.fillStyle = '#10121a'; ctx.fillRect(x + c.x + 1, y + c.y - 1, c.w - 2, c.h + 2); ctx.fillRect(x + c.x - 1, y + c.y + 1, c.w + 2, c.h - 2); ctx.fillStyle = c.bg; ctx.fillRect(x + c.x + 1, y + c.y, c.w - 2, c.h); ctx.fillRect(x + c.x, y + c.y + 1, c.w, c.h - 2); }
      else if (c.shape !== 'none') { ctx.fillStyle = '#10121a'; ctx.fillRect(x + c.x, y + c.y, c.w, c.h); ctx.fillStyle = c.bg; ctx.fillRect(x + c.x + 1, y + c.y + 1, c.w - 2, c.h - 2); }
      T.draw(ctx, String(inst ? CE.instCost(P, inst) : (def.cost || 0)), x + c.x + (c.w >> 1), y + c.y + Math.max(0, (c.h - fs(c)) / 2), { color: c.color, align: 'center', size: fs(c), fitW: Math.max(6, c.w - 2) });
      }
    }
    const anchor = (b) => b.align === 'center' ? x + b.x + (b.w >> 1) : b.align === 'right' ? x + b.x + b.w : x + b.x;
    const n = st.title; // (st.name 은 디자인의 이름)
    if (n.show) {
      ctx.save(); ctx.beginPath(); ctx.rect(x + n.x - 1, y + n.y - 2, n.w + 2, fs(n) + 5); ctx.clip();
      T.draw(ctx, [{ t: def.name || '' }, inst && inst.lv ? { t: '+' + inst.lv, color: '#7dff8a' } : { t: '' }], anchor(n), y + n.y, { color: n.color, align: n.align, fitW: n.w, maxLines: 1, size: fs(n) });
      ctx.restore();
    }
    if (inst && art.show) (inst.ench || []).forEach((id, i) => { const e = CE.byId(P.enchants, id); ctx.fillStyle = '#000000'; ctx.fillRect(x + art.x + 1 + i * 7, y + art.y + art.h - 7, 6, 6); ctx.fillStyle = (e && e.color) || '#c77dff'; ctx.fillRect(x + art.x + 2 + i * 7, y + art.y + art.h - 6, 4, 4); });
    const tx = st.text;
    if (tx.show) {
      const segs = CE.cardSegs(P, def, inst).map(sg => sg.color === '#d8dbe8' ? Object.assign({}, sg, { color: tx.color }) : sg.color === '#ffd75e' ? Object.assign({}, sg, { color: tx.num }) : sg);
      ctx.save(); ctx.beginPath(); ctx.rect(x + tx.x - 2, y + tx.y - 2, tx.w + 4, tx.h + 3); ctx.clip();
      T.draw(ctx, segs, anchor(tx), y + tx.y, { maxW: tx.w, gap: 1, align: tx.align, fitW: tx.w, fitH: tx.h, size: fs(tx) });
      ctx.restore();
    }
    const lab = (b, text, colr) => { if (b.show) T.draw(ctx, text, b.align === 'center' ? x + b.x : b.align === 'right' ? x + b.x : x + b.x, y + b.y, { color: colr, align: b.align, size: fs(b) }); };
    lab(st.type, CE.TYPE_NAMES[def.type] || '', st.type.color);
    lab(st.rar, rar.name, st.rar.color || rar.color);
    if (v2) { // 못 내는 카드: 깎인 모서리와 튀어나온 보석까지 같은 모양으로 어둡게
      if (o.disabled) { rr(0, 'rgba(8,8,14,.55)'); const gem = c.show && c.shape === 'gem' ? skin(c.sprite || 'cf_gem') : null; if (gem && (c.x < 0 || c.y < 0)) { const a = ctx.globalAlpha; ctx.save(); ctx.beginPath(); ctx.rect(x + c.x, y + c.y, c.w, Math.max(0, -c.y)); ctx.rect(x + c.x, y, Math.max(0, -c.x), c.h); ctx.clip(); ctx.globalAlpha = a * 0.55; ctx.drawImage(CE.tintedCanvas(gem, '#08080e'), x + c.x, y + c.y, c.w, c.h); ctx.restore(); } }
      return;
    }
    if (o.disabled) { ctx.fillStyle = 'rgba(8,8,14,.55)'; ctx.fillRect(x, y, V.CW, V.CH); }
    if (o.selected) { ctx.strokeStyle = o.selected === true ? '#ffffff' : o.selected; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, V.CW + 2, V.CH + 2); ctx.lineWidth = 1; }
  };
  // 기울이거나 키워서 그릴 카드: 먼저 k배 해상도로 또렷하게 그려 둔 그림을 돌려준다 (저해상도 화면에서 바로 돌리면 글자가 뭉개진다)
  CE.CARD_PAD = 8; // 카드 둘레 여백: 틀 밖으로 튀어나온 코스트 보석·그림자·고른 카드의 빛 테두리가 잘리지 않을 만큼
  let cardBuf = null;
  CE.cardImage = function (P, def, o, k) {
    k = Math.max(1, k || 1);
    const c = cardBuf || (cardBuf = document.createElement('canvas')), pad = CE.CARD_PAD, w = (V.CW + pad * 2) * k, hh = (V.CH + pad * 2) * k;
    if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, hh); x.setTransform(k, 0, 0, k, 0, 0); x.imageSmoothingEnabled = false;
    CE.drawCard(x, P, def, pad, pad, o);
    return c; // 카드의 왼쪽 위는 (CE.CARD_PAD, CE.CARD_PAD)·k
  };
  const rot = (c, d) => d === 0 ? [c[0], c[1]] : d === 1 ? [-c[1], c[0]] : d === 2 ? [-c[0], -c[1]] : [c[1], -c[0]];
  CE.cardArea = function (def, ux, uy, tx, ty, face) {
    let d = 0;
    if (def.rotate !== false) {
      const dx = tx - ux, dy = ty - uy;
      if (dx === 0 && dy === 0) d = face == null ? 0 : face;
      else if (Math.abs(dx) > Math.abs(dy)) d = dx > 0 ? 1 : 3;
      else d = dy > 0 ? 2 : 0;
    }
    return (def.area && def.area.length ? def.area : [[0, 0]]).map(c => { const r = rot(c, d); return [tx + r[0], ty + r[1]]; });
  };
  // 범위 미니맵: 파랑 = 쓸 수 있는 곳, 빨강 = 위쪽을 겨눴을 때 맞는 범위
  CE.drawRangeMini = function (ctx, def, gx, gy, cs) {
    const mid = 4;
    const put = (c, col) => { const i = c[0] + mid, j = c[1] + mid; if (i >= 0 && j >= 0 && i < 9 && j < 9) { ctx.fillStyle = col; ctx.fillRect(gx + i * cs, gy + j * cs, cs - 1, cs - 1); } };
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) put([i, j], '#242736');
    const reach = def.reach && def.reach.length ? def.reach : [[0, 0]];
    reach.forEach(c => put(c, '#3f8fc0'));
    const pick = reach.find(c => c[0] === 0 && c[1] < 0) || reach[0];
    CE.cardArea(def, 0, 0, pick[0], pick[1], 0).forEach(c => put(c, '#ff5a5a'));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(gx + mid * cs + 1, gy + mid * cs + 1, cs - 3, cs - 3);
  };

  /* ================= 게임 ================= */
  CE.Game = function (canvas, P, opts) {
    opts = opts || {};
    CE.normalize(P);
    // 논리 화면은 640×360 그대로 두고 속 해상도만 K배로 올린다 → 기울어진 카드·글자·1.5배 캐릭터가 뭉개지지 않는다 (설정 hires, 기본 3배 = 1920×1080)
    const K = opts.headless ? 1 : Math.max(1, Math.min(4, Math.round(Number(P.settings.hires)) || 3));
    canvas.width = VW * K; canvas.height = VH * K;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    T.useProject(P); CE.setTile(P); CE.setCard(P); // 칸 크기(settings.tile) · 카드 크기(settings.card)
    const S = P.settings;
    const G = {
      P, scene: 'title', map: null, units: [], traps: [], player: null, deck: [], box: [], cam: { x: 0, y: 0 }, battle: null,
      gold: 0, items: {}, sw: {}, quests: {}, party: [], known: {}, trail: [], relics: [], equip: {}, level: 1, exp: 0, visited: {}, codex: {}, diff: S.defaultDiff | 0, retry: null, fade: null, camLock: null,
      stock: {}, spawn: {}, opened: {}, shopPick: {}, stats: { str: 0, agi: 0, mind: 0, ap: 0 }, statPts: 0,
      time: 0, seen: {}, stage: null,
      dialog: null, dialogQ: [], toasts: [], floats: [], anims: [], flash: null, shakeT: 0, cleared: {}, vars: {}, end: null, reward: null
    };
    const X = {
      P, S, G, ctx, canvas, opts, K, now: 10000, real: (g.performance && g.performance.now()) || 0, lock: 0, dead: false, btns: [], scenes: {}, mouse: { x: -1, y: -1, tile: null },
      UI: { panel: S.panelColor || '#1c2238', accent: S.accentColor || '#e0b84a' }
    };
    const UI = X.UI, mouse = X.mouse;
    let raf = 0, last = 0, drawErr = 0;
    X.log = (m) => { if (opts.onLog) opts.onLog(String(m)); };
    X.fail = (where, e) => { if (opts.onError) opts.onError(where, e); else console.error(where, e); };
    // 게임 시계(X.now)는 대화가 시간을 멈추면 함께 멈춘다. 기다리기(X.wait)도 게임 시계를 따르므로 적의 행동·이펙트·걷기·연출이 같이 멈춘다.
    // 화면 장식(알림, 깜빡임)은 멈추지 않는 진짜 시계(X.real)를 쓴다. 화면 없이 도는 게임(headless)은 프레임이 없으므로 진짜 시계로 기다린다.
    const waits = [];
    X.wait = (ms) => opts.fast ? Promise.resolve() : opts.headless ? new Promise(r => setTimeout(() => { if (!X.dead) r(); }, ms)) : new Promise(r => waits.push({ t: X.now + (Number(ms) || 0), r }));
    X.paused = () => !!(G.dialog && G.dialog.stop);
    X.toast = (text, color) => { G.toasts.push({ text: String(text), color: color || '#ffffff', t: X.real }); };
    X.sprite = (id) => CE.byId(P.sprites, id);
    X.rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    X.sfx = (name) => { if (!opts.mute) CE.Audio.sfx(P, S.sfx[name]); };
    X.sfxId = (id) => { if (!opts.mute && id) CE.Audio.sfx(P, id); };

    /* ---------- 스크립트 ---------- */
    const handlers = {};
    X.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
    X.emit = function (ev, e) {
      e = e || {};
      for (const fn of handlers[ev] || []) { try { fn(e); } catch (err) { X.fail('스크립트 이벤트 ' + ev, err); } }
      return e;
    };
    X.runCode = function (label, code, args) {
      try { return new Function(...Object.keys(args), code)(...Object.values(args)); }
      catch (e) { X.fail(label, e); }
    };

    /* ---------- 대화창 (선택지 포함) ---------- */
    // 배경·인물·시간 같은 대화 연출은 runtime/dialog.js 가 맡는다 (X.stageFor, X.dialogShown, X.drawStage)
    const nextDialog = () => { const d = G.dialog = G.dialogQ.shift() || null; if (d) d.t0 = X.real; if (d && X.dialogShown) X.dialogShown(d); };
    // 대사를 띄우고, 닫히면(또는 선택지를 고르면) 끝나는 약속을 돌려준다. 값 = 고른 선택지 번호
    // sp = { sprite: 인물 그림 id, side: left|right|none } — 그 자리에 인물이 서고, 말하는 쪽이 밝게 보인다
    X.say = (name, text, choices, sp) => new Promise(res => {
      G.dialogQ.push({ name: name || '', text: String(text == null ? '' : text), choices: choices && choices.length ? choices : null, res, sp: sp || null, stage: X.stageFor ? X.stageFor(sp) : null });
      if (!G.dialog) nextDialog();
    });
    function closeDialog(i) {
      const d = G.dialog;
      if (!d || (d.choices && i == null)) return;
      if (d.typing && i == null) { d.t0 = -1e9; d.typing = false; return; } // 글자가 나오는 중이면 먼저 끝까지 보여 준다
      nextDialog(); X.sfx('click'); d.res(i == null ? 0 : i);
    }

    /* ---------- 저장 ---------- */
    const store = opts.storage || (function () { try { return g.localStorage; } catch (e) { return null; } })();
    // 저장 열쇠는 프로젝트마다 한 번 정해 둔 id(settings.saveId) — 게임 이름을 바꿔도 세이브가 이어진다. 예전(이름으로 저장한) 세이브도 읽는다
    const oldKey = 'cardengine.save.' + (P.name || 'game'), saveKey = S.saveId ? 'cardengine.save.#' + S.saveId : oldKey;
    X.readSave = () => { try { const s = store && (store.getItem(saveKey) || store.getItem(oldKey)); const d = s ? JSON.parse(s) : null; return d && (d.v == null || d.v <= 2) ? d : null; } catch (e) { return null; } };
    X.writeSave = (d) => { try { store.setItem(saveKey, JSON.stringify(d)); return true; } catch (e) { return false; } };

    /* ---------- 그리기 도우미 ---------- */
    X.panel = function (x, y, w, h, col) { ctx.fillStyle = '#05060a'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = col || UI.panel; ctx.fillRect(x, y, w, h); };
    X.hot = (x, y, w, h) => mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
    X.button = function (x, y, w, h, label, fn, o) {
      o = o || {};
      const hot = !o.off && X.hot(x, y, w, h);
      const base = o.color || UI.accent;
      X.panel(x, y, w, h, o.off ? '#2a2c38' : hot ? CE.shade(base, 0.95) : CE.shade(base, o.on ? 0.9 : 0.72));
      T.draw(ctx, label, x + (w >> 1), y + ((h - 12) >> 1), { color: o.off ? '#777a88' : '#1a1405', align: 'center', fitW: w - 4 }); // 글자가 길면 단추 폭에 맞춰 줄인다
      if (!o.off) X.btns.push({ x, y, w, h, fn: () => { X.sfx('click'); fn(); } });
    };
    X.zone = (x, y, w, h, fn) => X.btns.push({ x, y, w, h, fn });
    X.bigText = function (str, cx, y, scale, color) {
      T.draw(ctx, str, cx, y, { color, size: T.SIZE * scale, align: 'center', fitW: VW - 24, shadow: 'rgba(0,0,0,.55)' }); // 큰 글자도 같은 글꼴로, 화면 폭을 넘으면 줄인다
    };
    X.backdrop = function (sc) {
      ctx.fillStyle = (sc && sc.bg) || '#12131c'; ctx.fillRect(0, 0, VW, VH);
      const sp = sc && X.sprite(sc.bgSprite);
      if (sp) { const c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now)); for (let y = 0; y < VH; y += sp.h * 2) for (let x = 0; x < VW; x += sp.w * 2) ctx.drawImage(c, x, y, sp.w * 2, sp.h * 2); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, VW, VH); }
    };
    // 화면별 카드 배율(settings.card.hand·reward…)로 카드를 그린다. s 가 1이 아니면 그 배율로 키우거나 줄여 그린다 (글자는 또렷하게 남는다)
    X.cs = (k) => CE.cardScale(P, k);
    X.card = function (def, x, y, o, s) {
      s = s || 1;
      if (Math.abs(s - 1) < 0.001) return CE.drawCard(ctx, P, def, x, y, o);
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(s, s); CE.drawCard(ctx, P, def, 0, 0, o); ctx.restore();
    };
    X.dim = (a) => { ctx.fillStyle = 'rgba(5,6,10,' + (a == null ? 0.78 : a) + ')'; ctx.fillRect(0, 0, VW, VH); };
    // 카드 설명 풍선 (범위 미니맵 포함)
    X.cardTip = function (def, inst, x, bottom) {
      const W = 220, segs = CE.cardSegs(P, def, inst);
      const kws = inst ? [...CE.instKeywords(P, inst)] : (def.keywords || []);
      const notes = kws.filter(k => CE.KEYWORDS[k]).map(k => CE.KEYWORDS[k][0] + ': ' + CE.KEYWORDS[k][1]);
      if (inst) (inst.ench || []).forEach(id => { const e = CE.byId(P.enchants, id); if (e && e.desc) notes.push('◆' + e.name + ': ' + e.desc); });
      const th = T.measure(segs, { maxW: W - 70 }).h, nh = notes.length ? T.measure(notes.join('\n'), { maxW: W - 12 }).h + 4 : 0;
      const h = Math.max(74, 34 + th + 4) + nh;
      const px = Math.max(4, Math.min(VW - W - 4, x)), py = Math.max(4, bottom - h);
      const rar = CE.byId(P.rarities, def.rarity) || { name: '?', color: '#888888' };
      X.panel(px, py, W, h);
      T.draw(ctx, def.name + (inst && inst.lv ? ' +' + inst.lv : ''), px + 6, py + 5, { color: rar.color, bold: true });
      T.draw(ctx, rar.name + ' · ' + (CE.TYPE_NAMES[def.type] || '') + ' · 코스트 ' + (inst ? CE.instCost(P, inst) : def.cost || 0), px + 6, py + 19, { color: '#8e94ab' });
      T.draw(ctx, segs, px + 6, py + 34, { maxW: W - 70 });
      CE.drawRangeMini(ctx, def, px + W - 58, py + 8, 6);
      if (nh) T.draw(ctx, notes.join('\n'), px + 6, py + h - nh, { maxW: W - 12, color: '#8e94ab' });
    };
    function drawOverlay() {
      if (G.fade) { // 화면 어둡게/밝게 (컷신)
        const k = Math.min(1, (X.now - G.fade.t) / Math.max(1, G.fade.ms)), a = G.fade.from + (G.fade.to - G.fade.from) * k;
        if (a > 0.01) { ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.fillRect(0, 0, VW, VH); }
        if (k >= 1 && G.fade.to === 0) G.fade = null;
      }
      if (X.drawStage) X.drawStage(VH - 80); // 대화 배경과 인물 (대화창 바로 뒤)
      G.toasts = G.toasts.filter(t => X.real - t.t < 1900);
      G.toasts.slice(-3).forEach((t, i) => {
        const w = T.measure(t.text, {}).w + 16;
        X.panel((VW - w) >> 1, 64 + i * 20, w, 17, 'rgba(10,11,18,.9)');
        T.draw(ctx, t.text, VW / 2, 66 + i * 20, { color: t.color, align: 'center' });
      });
      const d = G.dialog;
      if (!d) return;
      const h = 74, y = VH - h - 6;
      X.panel(20, y, VW - 40, h);
      ctx.fillStyle = UI.accent; ctx.fillRect(20, y, VW - 40, 2);
      if (d.name) T.draw(ctx, d.name, 30, y + 8, { color: UI.accent, bold: true });
      let shown = d.text; // 타자기 효과: 글자가 하나씩 나온다 (화면·설정 탭의 글자 속도, 0이면 한 번에)
      const tm = Number(S.dialog && S.dialog.typeMs) || 0;
      d.typing = false;
      if (tm > 0) {
        let n = Math.floor((X.real - d.t0) / tm);
        if (n < d.text.length) {
          n = T.safeCut(d.text, n); // 그림 아이콘(:하트:)은 통째로
          shown = d.text.slice(0, Math.max(0, n)); d.typing = true;
        }
      }
      T.draw(ctx, shown, 30, y + (d.name ? 25 : 10), { color: '#ffffff', maxW: VW - 60 });
      if (d.choices) {
        const w = Math.min(360, Math.max(140, ...d.choices.map(c => T.measure(c, {}).w + 44)));
        d.choices.forEach((c, i) => {
          const by = y - 8 - (d.choices.length - i) * 24, hot = X.hot(VW - 30 - w, by, w, 20);
          X.panel(VW - 30 - w, by, w, 20, hot ? '#2b3a5c' : UI.panel);
          T.draw(ctx, [{ t: (i + 1) + '. ', color: UI.accent }, { t: c }], VW - 22 - w, by + 4, {});
          X.zone(VW - 30 - w, by, w, 20, () => closeDialog(i));
        });
      } else if (!d.typing && Math.floor(X.real / 400) % 2) T.draw(ctx, '▼', VW - 36, y + h - 16, { color: UI.accent });
    }

    /* ---------- 입력 ---------- */
    /* 키보드·게임패드로 단추 고르기: 방향키로 단추 사이를 옮기고 Enter·Space 로 누른다.
       예전에는 보상·메뉴·상점·선택지 같은 화면의 단추를 마우스로만 누를 수 있어 키보드·게임패드만으로는 게임을 진행할 수 없었다.
       맵 위를 걷는 화면(탐험, 메뉴를 열지 않은 전투)에서는 방향키가 이동이므로 쓰지 않는다. */
    let kfocus = null, btnMark = 0;
    const focusOn = () => !!(G.dialog && G.dialog.choices) || (!G.dialog && G.scene !== 'field' && !(G.scene === 'battle' && !(G.battle && (G.battle.menu || G.battle.bag || G.battle.duel))));
    const focusList = () => (G.dialog ? X.btns.slice(btnMark) : X.btns).filter(b => b.w > 0 && b.h > 0); // 대화 선택지가 떠 있으면 그 선택지만
    const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
    function focusBtn() {
      if (!kfocus) return null;
      const L = focusList(), [fx, fy] = mid(kfocus);
      let best = null, bd = 1e9;
      for (const b of L) { const [mx, my] = mid(b), dd = Math.abs(mx - fx) + Math.abs(my - fy); if (dd < bd) { bd = dd; best = b; } }
      return best && bd < 40 ? best : null; // 화면이 바뀌어 그 자리에 단추가 없으면 고른 것이 없는 것으로 본다
    }
    function moveFocus(dx, dy) {
      const L = focusList(); if (!L.length) return false;
      const cur = focusBtn();
      if (!cur) { const b = L.slice().sort((p, q) => (p.y - q.y) || (p.x - q.x))[0]; kfocus = { x: b.x, y: b.y, w: b.w, h: b.h }; [mouse.x, mouse.y] = mid(kfocus); return true; }
      const [cx, cy] = mid(cur);
      let best = null, bs = 1e9;
      for (const b of L) {
        if (b === cur) continue;
        const [mx, my] = mid(b), along = (mx - cx) * dx + (my - cy) * dy, side = Math.abs((mx - cx) * dy) + Math.abs((my - cy) * dx);
        if (along < 4) continue; // 그 방향에 있는 단추만
        const sc = along + side * 2.5; if (sc < bs) { bs = sc; best = b; }
      }
      if (best) kfocus = { x: best.x, y: best.y, w: best.w, h: best.h };
      [mouse.x, mouse.y] = mid(kfocus); // 마우스를 올린 것과 같은 표시(밝아짐·설명)가 고른 단추를 따라오게 한다
      return true;
    }
    function drawFocus() {
      if (!kfocus || !focusOn()) return;
      const b = focusBtn(); if (!b) return;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1; ctx.strokeRect(b.x - 3.5, b.y - 3.5, b.w + 7, b.h + 7);
    }
    function toView(e) {
      if (e && e.type === 'mousemove') kfocus = null; // 마우스를 움직이면 키보드로 고르던 표시는 없앤다
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * VW / r.width; mouse.y = (e.clientY - r.top) * VH / r.height;
      const hk = X.tileHook ? X.tileHook(mouse.x, mouse.y) : undefined; // 카드 대전(duel.js)은 맵 칸 대신 자리(슬롯)를 가리킨다
      mouse.tile = hk !== undefined ? hk : G.map ? CE.tileAt(P, G.map, mouse.x + G.cam.x, mouse.y + G.cam.y) : null;
    }
    const scene = () => X.scenes[G.scene] || {};
    function onDown(e) {
      toView(e); canvas.focus(); CE.Audio.unlock();
      if (e.button === 2) { if (scene().cancel) scene().cancel(); return; }
      if (G.dialog && !G.dialog.choices) return closeDialog();
      for (let i = X.btns.length - 1; i >= 0; i--) {
        const b = X.btns[i];
        if (X.hot(b.x, b.y, b.w, b.h)) { b.fn(); return; }
      }
      if (!G.dialog && scene().click) scene().click(mouse.tile);
    }
    function onKey(e) {
      if (X.dead || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) || (document.activeElement && document.activeElement.closest && document.activeElement.closest('.CodeMirror'))) return;
      const k = e.key;
      if (/^Arrow|^[ wasd]$|^Enter$|^Tab$/.test(k)) e.preventDefault();
      CE.Audio.unlock();
      if (focusOn()) { // 방향키로 단추 고르기 · Enter 로 누르기
        const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
        if (dir && moveFocus(dir[0], dir[1])) return;
        if ((k === 'Enter' || k === ' ') && kfocus) { const b = focusBtn(); if (b) { b.fn(); return; } }
      }
      if (G.dialog) {
        if (G.dialog.choices) { if (/^[1-9]$/.test(k) && G.dialog.choices[k - 1] != null) closeDialog(k - 1); }
        else if (k === ' ' || k === 'Enter') closeDialog();
        return;
      }
      if (scene().key) scene().key(k);
    }
    // 손을 뗄 때 (카드 끌어서 내기). 캔버스 밖에서 떼어도 알 수 있게 창 전체에서 듣는다
    function onUp() { if (!X.dead && !G.dialog && scene().up) scene().up(); }
    function onTouchMove(e) { const t = e.touches[0]; if (!t) return; e.preventDefault(); toView(t); }
    function onTouchEnd(e) { e.preventDefault(); onUp(); }
    function onWheel(e) { if (scene().wheel) { e.preventDefault(); scene().wheel(e.deltaY > 0 ? 1 : -1); } }
    const noMenu = (e) => e.preventDefault();
    // 터치: 손가락으로 누른 곳을 마우스 클릭처럼 다룬다
    function onTouch(e) { const t = e.touches[0]; if (!t) return; e.preventDefault(); onDown({ clientX: t.clientX, clientY: t.clientY, button: 0 }); }
    // 게임패드: 방향 패드·왼쪽 스틱 = 이동, A = 확인, B = 취소/메뉴, X = 턴 종료
    const padHeld = {};
    function pollPad() {
      const pads = g.navigator && g.navigator.getGamepads ? g.navigator.getGamepads() : [];
      const gp = [...pads].find(Boolean); if (!gp) return;
      const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes || [];
      const map = { ArrowUp: b(12) || ax[1] < -0.5, ArrowDown: b(13) || ax[1] > 0.5, ArrowLeft: b(14) || ax[0] < -0.5, ArrowRight: b(15) || ax[0] > 0.5, Enter: b(0), Escape: b(1), e: b(2), q: b(3) };
      for (const k in map) {
        const rep2 = k.indexOf('Arrow') === 0 && padHeld[k] && X.now - padHeld[k] > 180;
        if (map[k] && (!padHeld[k] || rep2)) { padHeld[k] = X.now; onKey({ key: k, preventDefault() {} }); }
        else if (!map[k]) padHeld[k] = 0;
      }
    }

    /* ---------- 한 장면 그리기 ---------- */
    function frame(t) {
      if (X.dead) return;
      const dt = last ? Math.max(0, Math.min(100, t - last)) : 0;
      last = t; X.real = t; X.btns = [];
      ctx.setTransform(K, 0, 0, K, 0, 0); ctx.imageSmoothingEnabled = false;
      try {
        pollPad();
        if (!X.paused()) { // 게임 시간이 흐른다 (대화가 시간을 멈추면 건너뛴다)
          X.now += dt;
          const due = waits.filter(w => w.t <= X.now);
          due.forEach(w => { waits.splice(waits.indexOf(w), 1); w.r(); });
          if (G.scene === 'field' || G.scene === 'battle') {
            const sec = Math.floor(G.time / 1000);
            G.time += dt;
            if (Math.floor(G.time / 1000) > sec) X.emit('second', { time: Math.floor(G.time / 1000) });
          }
        }
        const sc = scene();
        if (sc.draw) sc.draw();
        btnMark = X.btns.length; drawOverlay(); drawFocus();
        if (!opts.mute) CE.Audio.music(P, typeof sc.music === 'function' ? sc.music() : sc.music);
        drawErr = 0;
      } catch (e) { // 한두 번의 그리기 오류로 게임을 멈추지 않는다. 계속 실패할 때만 멈춘다
        if (!drawErr) X.fail('그리기', e);
        if (++drawErr > 90) { X.fail('그리기가 계속 실패해 게임을 멈춥니다', e); X.dead = true; return; }
      }
      raf = requestAnimationFrame(frame);
    }

    /* ---------- 조립 ---------- */
    for (const part of CE.parts) part(X);
    for (const s of P.scripts || []) {
      if (s.enabled !== false) X.runCode('스크립트 ' + s.name, s.code, { on: X.on, api: X.api, game: G, log: X.log });
    }
    if (!opts.headless) {
      canvas.tabIndex = 0;
      canvas.addEventListener('mousemove', toView);
      canvas.addEventListener('mousedown', onDown);
      canvas.addEventListener('contextmenu', noMenu);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('touchstart', onTouch, { passive: false });
      canvas.addEventListener('touchmove', onTouchMove, { passive: false });
      canvas.addEventListener('touchend', onTouchEnd, { passive: false });
      g.addEventListener('mouseup', onUp);
      g.addEventListener('keydown', onKey);
    }
    if (opts.skipTitle) X.newGame();
    if (opts.preview && X.preview) X.preview(opts.preview, opts.previewArg); // 에디터의 "화면 바로 보기": 원하는 화면을 곧바로 띄운다
    if (!opts.headless) raf = requestAnimationFrame(frame);
    return {
      state: G, api: X.api, X,
      stop() {
        X.dead = true; cancelAnimationFrame(raf); CE.Audio.stopMusic();
        canvas.removeEventListener('mousemove', toView); canvas.removeEventListener('mousedown', onDown);
        canvas.removeEventListener('contextmenu', noMenu); canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('touchstart', onTouch); g.removeEventListener('keydown', onKey);
        canvas.removeEventListener('touchmove', onTouchMove); canvas.removeEventListener('touchend', onTouchEnd); g.removeEventListener('mouseup', onUp);
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
