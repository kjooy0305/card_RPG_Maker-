#!/usr/bin/env node
/* 카드(틀·손패·카드 그림) 검증: 브라우저 없이 node-canvas 로 실제 프레임을 PNG 로 뽑는다 (tools/shot-table.js 와 같은 방식).
   사용:  NODE_PATH=<canvas 가 깔린 node_modules> node tools/shot-cards.js [출력 폴더 — 안 주면 임시 폴더] [--only=이름 일부] [--x=1|3 (한 배율만)] [--name=카드_ (파일 이름 머리)]
          (또는 --canvas=<canvas 모듈 경로>)
   뽑는 것 (게임 화면 — 각각 640×360(_1x)과 3배 해상도(_3x)):
     손패5 · 손패10 · 손패_올림(마우스를 올린 카드가 떠오른다) · 손패_선택(고른 카드의 빛 테두리) · 손패_못냄(행동력이 모자란 카드는 어둡다) · 손패_한줄(카드 손맛을 끈 손패)
     대전_손패 · 탁자_손패 · 보상 · 덱 · 도감 · 상점 · 팩 · 큰카드(카드 크기 108×150)
   뽑는 것 (낱장 — CE.drawCard 를 직접 불러 한 장에 늘어놓는다, 3배):
     낱장_1 … (샘플의 플레이어 카드 전부, 12장씩) · 낱장_상태(보통·고름·못 냄·강화+인챈트·긴 문구·등급×종류·예전 디자인(v 없음)·디자인 없는 프로젝트) · 틀그림(보석·모서리 장식 8배) · 그림(카드 그림 전부 4배)
   확인하는 것: ① 장면마다 그리기 오류가 없는가  ② 예전 디자인(v 없는 P.cardStyles)은 새 틀 필드가 섞이지 않고 예전 모양 그대로인가 (틀 밖으로 점이 나가지 않는다)
               ③ 틀 그림(보석·모서리)을 픽셀아트에서 고치면 카드가 바뀌고, 프로젝트에서 그 그림을 지워도 기본 그림으로 같은 카드가 나오는가
               ④ 손패의 기울어진 카드(CE.cardImage)에서 틀 밖의 보석·빛 테두리가 잘리지 않는가 (둘레 여백 안에 다 들어가는가) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const args = process.argv.slice(2), opt = (k) => { const a = args.find(s => s.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : null; };
let Canvas;
try { Canvas = require(opt('canvas') || 'canvas'); } catch (e) { console.error('canvas 모듈을 찾지 못했습니다. NODE_PATH 또는 --canvas=경로 로 알려 주세요.\n' + e.message); process.exit(2); }
const ROOT = path.resolve(__dirname, '..'), APP = path.join(ROOT, 'app');
const OUT = path.resolve(args.find(a => a.indexOf('--') !== 0) || path.join(require('os').tmpdir(), 'card-engine-shot-cards'));
const HEAD = opt('name') || '';
fs.mkdirSync(OUT, { recursive: true });

function scriptList() {
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  return [...html.matchAll(/<script src="(js\/runtime\/[^"]+)"/g)].map(m => m[1]).concat(['js/sample.js']);
}
// 브라우저 흉내: 캔버스·시계·프레임만 있는 최소한의 창
function world() {
  let clock = 1000; const rafs = [];
  const sb = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Image: Canvas.Image,
    performance: { now: () => clock }, navigator: {},
    requestAnimationFrame: (fn) => { rafs.push(fn); return rafs.length; }, cancelAnimationFrame() {},
    addEventListener() {}, removeEventListener() {},
    document: { activeElement: null, createElement: (tag) => { if (tag !== 'canvas') return {}; const c = Canvas.createCanvas(300, 150); c.addEventListener = () => {}; c.removeEventListener = () => {}; c.focus = () => {}; c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 360 }); return c; } }
  };
  sb.window = sb; sb.globalThis = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext('Math.random = (function () { var s = 12345; var f = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; f.seed = function (v) { s = v >>> 0; }; return f; })();', ctx);
  scriptList().forEach(f => vm.runInContext(fs.readFileSync(path.join(APP, f), 'utf8'), ctx, { filename: f }));
  return {
    CE: sb.CE, sb,
    reseed: (v) => vm.runInContext('Math.random.seed(' + (v || 12345) + ')', ctx),
    step: (n, dt) => { for (let i = 0; i < n; i++) { clock += dt || 16; const q = rafs.splice(0); q.forEach(fn => fn(clock)); } },
    tick: () => new Promise(r => setTimeout(r, 0))
  };
}
function game(W, hires, tweak) {
  W.reseed(777);
  const P = W.CE.sampleProject();
  P.settings.hires = hires;
  if (tweak) tweak(P);
  const cv = W.sb.document.createElement('canvas'), errs = [];
  const gm = W.CE.Game(cv, P, { mute: true, storage: { getItem: () => null, setItem() {} }, onError: (w, e) => { errs.push(w + ': ' + (e && e.stack || e)); } });
  return { cv, gm, X: gm.X, G: gm.state, P, errs };
}
const byId = (list, id) => (list || []).find(q => q.id === id);
const quiet = (g) => { g.G.toasts = []; };
// 맵 전투를 연다: 샘플 시작 맵에서 적 가까이로 옮겨 놓고 X.startBattle()
function battle(W, g) {
  g.X.newGame(); W.step(10); g.G.dialog = null; g.G.dialogQ = [];
  const G = g.G, p = G.player, foes = G.units.filter(u => u.alive && u.side === 'enemy'), f = foes.sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  if (f) for (const d of [[-3, 0], [3, 0], [0, 3], [0, -3], [-2, 1], [2, 1]]) { const x = f.x + d[0], y = f.y + d[1]; if (g.X.paths(p.x, p.y, 60, u => !!u.follower).get(x + ',' + y)) { p.x = p.vx = x; p.y = p.vy = y; break; } }
  g.X.startBattle(); W.step(50); quiet(g);
  if (!G.battle) throw new Error('전투가 열리지 않았다 (가까운 적 없음)');
}
// 손패를 정해 둔 카드로 바꾼다 (id 목록)
function hand(W, g, ids) { const B = g.G.battle; B.hand = ids.map(id => g.X.mkCard(byId(g.P.cards, id))); B.energy = 3; W.step(90); quiet(g); }
const H5 = ['c_stab', 'c_slash', 'c_roll', 'c_guard', 'c_trap'], H10 = ['c_slash', 'c_stab', 'c_guard', 'c_roll', 'c_fire', 'c_heal', 'c_trap', 'c_summon', 'c_final', 'c_sacrifice'];
const over = (W, g, i) => { const n = g.G.battle.hand.length, V = W.CE.VIEW, gap = Math.min(V.CW + 4, (640 - 150 - V.CW) / Math.max(1, n - 1)); g.X.mouse.x = (640 - 90) / 2 + 22 + (i - (n - 1) / 2) * gap; g.X.mouse.y = 330; W.step(60); quiet(g); };
const SCENES = {
  '손패5': async (W, g) => { battle(W, g); hand(W, g, H5); },
  '손패10': async (W, g) => { battle(W, g); hand(W, g, H10); },
  '손패_올림': async (W, g) => { battle(W, g); hand(W, g, H5); over(W, g, 0); },
  '손패10_올림': async (W, g) => { battle(W, g); hand(W, g, H10); over(W, g, 0); },
  '손패_선택': async (W, g) => { battle(W, g); hand(W, g, H5); g.G.battle.sel = g.G.battle.hand[1]; W.step(60); quiet(g); },
  '손패_못냄': async (W, g) => { battle(W, g); hand(W, g, ['c_stab', 'c_quick', 'c_fire', 'c_guard', 'c_final', 'c_bloodpact']); g.G.battle.energy = 0; W.step(10); quiet(g); },
  '손패_한줄': async (W, g) => { g.P.settings.feel.on = false; battle(W, g); hand(W, g, H5); g.G.battle.sel = g.G.battle.hand[3]; W.step(5); quiet(g); },
  '대전_손패': async (W, g) => { g.X.preview('hand', 'du_goblin'); W.step(40); hand(W, g, ['c_stab', 'c_slash', 'c_guard', 'c_sweet', 'c_flint', 'c_lamp']); },
  '탁자_손패': async (W, g) => { g.X.newGame(); g.X.startDuel(Object.assign({}, byId(g.P.duels, 'du_lamp_first') || g.P.duels[0], { view: 'table' })); W.step(40); hand(W, g, ['c_downcut', 'c_brace', 'c_sweet', 'c_drink', 'c_wink', 'c_flint', 'c_lamp']); },
  '보상': async (W, g) => { g.X.preview('reward'); g.G.reward.cards = ['c_fire', 'c_summon', 'c_final'].map(id => byId(g.P.cards, id)); W.step(10); quiet(g); },
  '덱': async (W, g) => { g.X.preview('deck'); W.step(10); quiet(g); },
  '도감': async (W, g) => { g.X.preview('codex'); W.step(10); quiet(g); },
  '팩': async (W, g) => { g.X.preview('pack'); W.step(120); quiet(g); },
  '상점': async (W, g) => {
    g.X.newGame(); W.step(10); g.G.dialog = null; g.G.dialogQ = []; g.G.gold = 300;
    let shop = null; g.P.maps.forEach(m => m.objects.forEach(o => { if (!shop && (o.goods || []).some(q => q.kind === 'card' || q.card)) shop = o; }));
    g.P.maps.forEach(m => m.objects.forEach(o => { if (!shop && (o.goods || []).length) shop = o; }));
    if (!shop) throw new Error('샘플에 상점이 없다'); g.X.openShop(shop); W.step(10); quiet(g);
  },
  '큰카드_손패': async (W, g) => { battle(W, g); hand(W, g, H5); over(W, g, 2); }
};
const TWEAK = { '큰카드_손패': (P, CE) => { const w0 = 84, h0 = 116; P.settings.card = Object.assign({}, P.settings.card, { w: 108, h: 150 }); CE.rescaleCardStyles(P, w0, h0, 108, 150); } };

/* ---------- 낱장 ---------- */
// 카드들을 격자로: items = [{ def, o(그리기 옵션), label }]
function grid(W, P, items, cols, K, name, bgc) {
  const CE = W.CE, V = CE.VIEW, cw = V.CW + 16, ch = V.CH + 26, rows = Math.ceil(items.length / cols);
  const cv = Canvas.createCanvas((cols * cw + 8) * K, (rows * ch + 8) * K), c = cv.getContext('2d');
  c.setTransform(K, 0, 0, K, 0, 0); c.imageSmoothingEnabled = false;
  c.fillStyle = bgc || '#2c3a4e'; c.fillRect(0, 0, cols * cw + 8, rows * ch + 8);
  CE.Text.useProject(P); CE.setCard(P);
  items.forEach((it, i) => {
    const x = 12 + (i % cols) * cw, y = 12 + Math.floor(i / cols) * ch;
    CE.drawCard(c, P, it.def, x, y, it.o || {});
    if (it.label) CE.Text.draw(c, it.label, x + V.CW / 2, y + V.CH + 3, { color: '#c8d4ec', align: 'center', size: 9 });
  });
  const f = path.join(OUT, HEAD + name + '.png'); fs.writeFileSync(f, cv.toBuffer('image/png')); return f;
}
function sprites(list, K, cols, name) {
  const w = Math.max(...list.map(s => s.w)), h = Math.max(...list.map(s => s.h)), rows = Math.ceil(list.length / cols);
  const cv = Canvas.createCanvas(cols * (w * K + 10) + 10, rows * (h * K + 24) + 10), c = cv.getContext('2d');
  c.fillStyle = '#2c3a4e'; c.fillRect(0, 0, cv.width, cv.height); c.font = '12px sans-serif';
  list.forEach((s, i) => { const ox = 10 + (i % cols) * (w * K + 10), oy = 10 + Math.floor(i / cols) * (h * K + 24); s.px.forEach((col, j) => { if (col) { c.fillStyle = col; c.fillRect(ox + (j % s.w) * K, oy + Math.floor(j / s.w) * K, K, K); } }); c.fillStyle = '#ffffff'; c.fillText(s.id, ox, oy + h * K + 14); });
  const f = path.join(OUT, HEAD + name + '.png'); fs.writeFileSync(f, cv.toBuffer('image/png')); return f;
}
// 한 장을 넉넉한 캔버스에 그려 점들을 읽는다
function shot(W, P, def, o, pad) {
  const CE = W.CE, V = CE.VIEW; pad = pad || 12;
  CE.Text.useProject(P); CE.setCard(P);
  const cv = Canvas.createCanvas(V.CW + pad * 2, V.CH + pad * 2), c = cv.getContext('2d');
  CE.drawCard(c, P, def, pad, pad, o || {});
  return { d: c.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height, pad };
}
const diff = (a, b) => { let n = 0; for (let i = 0; i < a.d.length; i += 4) if (a.d[i] !== b.d[i] || a.d[i + 1] !== b.d[i + 1] || a.d[i + 2] !== b.d[i + 2] || a.d[i + 3] !== b.d[i + 3]) n++; return n; };
// 카드 네모에서 가장 멀리 나간 점 (왼·위·오른·아래)
const reach = (s, V) => { let l = 0, t = 0, r = 0, b = 0; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.d[(y * s.w + x) * 4 + 3]) { l = Math.max(l, s.pad - x); t = Math.max(t, s.pad - y); r = Math.max(r, x - (s.pad + V.CW - 1)); b = Math.max(b, y - (s.pad + V.CH - 1)); } return [l, t, r, b]; };

(async () => {
  const W = world(), CE = W.CE, only = opt('only'), xs = opt('x') ? [Number(opt('x'))] : [1, 3], files = [], bad = [];
  if (!CE.cardArtDefaults) { console.error('runtime/cardskin.js 가 읽히지 않았다 (index.html 의 스크립트 목록 확인)'); process.exit(1); }
  for (const name of Object.keys(SCENES)) {
    if (only && name.indexOf(only) < 0) continue;
    for (const hires of xs) {
      const g = game(W, hires, TWEAK[name] ? (P) => TWEAK[name](P, CE) : null);
      try { await SCENES[name](W, g); await W.tick(); W.step(3); } catch (e) { g.errs.push('장면 준비: ' + (e && e.stack || e)); }
      const f = path.join(OUT, HEAD + name + '_' + hires + 'x.png'); fs.writeFileSync(f, g.cv.toBuffer('image/png')); files.push(f);
      if (g.errs.length) bad.push(name + ' (' + hires + 'x): ' + g.errs.slice(0, 3).join(' | '));
      g.gm.stop();
    }
  }
  const P = CE.sampleProject(); CE.normalize(P);
  const mine = P.cards.filter(c => /^c_/.test(c.id)), mk = (id, over) => Object.assign({}, byId(P.cards, id), over || {});
  if (!only || '낱장'.indexOf(only) >= 0 || only.indexOf('낱장') >= 0) {
    for (let i = 0; i * 12 < mine.length; i++) files.push(grid(W, P, mine.slice(i * 12, i * 12 + 12).map(d => ({ def: d, label: d.id + ' · ' + d.type })), 6, 3, '낱장_' + (i + 1)));
    // 상태 · 등급 × 종류 · 예전 디자인 · 디자인 없는 프로젝트
    const ench = (P.enchants || [])[0], inst = { def: byId(P.cards, 'c_slash'), lv: 2, ench: ench ? [ench.id] : [], plus: {}, bonus: {} };
    const long = mk('c_sacrifice'), long2 = mk('c_trap', { name: '아주 긴 이름의 가시 덫 카드' });
    const types = ['attack', 'guard', 'move', 'skill', 'summon', 'trap'], art = { attack: 'ca_slash', guard: 'ca_guard', move: 'ca_roll', skill: 'ca_quick', summon: 'ca_summon', trap: 'ca_trap' };
    const items = [
      { def: mk('c_slash'), label: '보통' }, { def: mk('c_slash'), o: { selected: true }, label: '고름 (흰빛)' }, { def: mk('c_slash'), o: { selected: '#ffe27a' }, label: '낼 수 있음 (금빛)' }, { def: mk('c_slash'), o: { disabled: true }, label: '못 냄' },
      { def: inst.def, o: { inst }, label: '강화 +2 · 인챈트' }, { def: long, label: '긴 문구' }, { def: long2, label: '긴 이름' }, { def: mk('c_final', { cost: 10 }), label: '코스트 두 자리' }];
    P.rarities.forEach(r => types.forEach(t => items.push({ def: mk('c_slash', { rarity: r.id, type: t, art: art[t], name: r.name + ' ' + CE.TYPE_NAMES[t], text: '{피해} 피해를 준다', cost: types.indexOf(t) }), label: r.id + ' × ' + t })));
    files.push(grid(W, P, items, 8, 3, '낱장_상태'));
    // 예전 디자인(v 없음) · 디자인이 하나도 없는 프로젝트 · 틀 그림을 지운 프로젝트
    const old = JSON.parse(JSON.stringify(P)); CE.normalize(old);
    old.cardStyles = [Object.assign(CE.cardStyleDefaults(1), { id: 'cs_old', name: '예전 틀' }), Object.assign(CE.cardStyleDefaults(1), { id: 'cs_oldgold', name: '예전 금테', bg: '#241a0e', border: '#ffcd75', bw: 3, head: { show: true, color: '#5a3a12', h: 17 }, cost: { show: true, x: 4, y: 4, w: 14, h: 14, bg: '#ffcd75', color: '#3a2406', shape: 'round' }, title: { show: true, x: 21, y: 5, w: 59, color: '#fff1c9', align: 'left' }, art: { show: true, x: 5, y: 22, w: 74, h: 36, bg: '#120c06' }, text: { show: true, x: 6, y: 61, w: 72, h: 50, color: '#f4e3b8', num: '#ffffff', align: 'left' } })];
    old.rarities.forEach(r => { r.style = r.id === 'legend' ? 'cs_oldgold' : 'cs_old'; });
    old.cards.forEach(c => { if (c.id === 'c_slash') c.art = 'sp_sword'; });
    const none = JSON.parse(JSON.stringify(P)); CE.normalize(none); none.cardStyles = []; none.rarities.forEach(r => { r.style = ''; }); none.sprites = none.sprites.filter(s => !/^cf_/.test(s.id));
    const O = (Q, id) => byId(Q.cards, id);
    files.push(grid(W, old, [{ def: O(old, 'c_slash'), label: '예전 틀 (v 없음)' }, { def: O(old, 'c_fire'), label: '예전 틀' }, { def: O(old, 'c_final'), label: '예전 금테' }, { def: O(old, 'c_slash'), o: { selected: true }, label: '예전 · 고름' }, { def: O(old, 'c_slash'), o: { disabled: true }, label: '예전 · 못 냄' }], 5, 3, '낱장_예전디자인'));
    files.push(grid(W, none, ['c_slash', 'c_guard', 'c_roll', 'c_fire', 'c_summon', 'c_final'].map(id => ({ def: O(none, id), label: '디자인·틀 그림 없음' })), 6, 3, '낱장_디자인없음'));
    files.push(sprites(CE.cardArtDefaults(), 8, 6, '틀그림'));
    files.push(sprites(P.sprites.filter(s => /^ca_/.test(s.id)), 4, 6, '그림'));

    // ② 예전 디자인은 카드 네모 밖으로 (그림자 말고는) 나가지 않고, 새 필드가 섞이지 않는다
    {
      const V = CE.VIEW, s = shot(W, old, O(old, 'c_slash')), r = reach(s, V);
      const st = CE.cardStyle(old, O(old, 'c_slash'));
      console.log('[확인 2] 예전 디자인: 틀 밖으로 나간 점 왼 ' + r[0] + ' · 위 ' + r[1] + ' (0 이어야 함), 그림자 오른 ' + r[2] + ' · 아래 ' + r[3] + ' / 합쳐진 디자인의 v=' + st.v + ', 코스트 모양 ' + st.cost.shape + ', 코스트 자리 ' + st.cost.x + ',' + st.cost.y);
      if (r[0] || r[1] || st.v >= 2 || st.cost.shape === 'gem' || st.cost.x < 0) bad.push('예전 디자인에 새 틀이 섞였다');
    }
    // ③ 틀 그림: 고치면 바뀌고, 지워도 기본 그림으로 같은 카드
    {
      const base = shot(W, P, byId(P.cards, 'c_slash')), a = shot(W, none, O(none, 'c_slash'));
      const Q = JSON.parse(JSON.stringify(P)); CE.normalize(Q); Q.sprites.forEach(s => { if (s.id === 'cf_gem') s.px = s.px.map(c => (c ? '#ff00ff' : 0)); });
      const Q2 = JSON.parse(JSON.stringify(P)); CE.normalize(Q2); Q2.sprites.forEach(s => { if (s.id === 'cf_corner') s.px = s.px.map(c => (c ? '#ff00ff' : 0)); });
      const Q3 = JSON.parse(JSON.stringify(P)); CE.normalize(Q3); Q3.sprites = Q3.sprites.filter(s => !/^cf_/.test(s.id));
      const n1 = diff(base, shot(W, Q, byId(Q.cards, 'c_slash'))), n2 = diff(base, shot(W, Q2, byId(Q2.cards, 'c_slash'))), n3 = diff(base, shot(W, Q3, byId(Q3.cards, 'c_slash')));
      console.log('[확인 3] 틀 그림: 보석을 자홍색으로 칠하면 ' + n1 + '점 · 모서리 장식을 칠하면 ' + n2 + '점 달라짐 (0 이면 안 쓰이는 것) · 틀 그림을 프로젝트에서 지우면 ' + n3 + '점 (0 이어야 함) · 디자인까지 없는 프로젝트(엔진 기본)와는 ' + diff(base, a) + '점');
      if (!n1 || !n2 || n3) bad.push('틀 그림 연결이 어긋남');
    }
    // ④ 틀 밖으로 나가는 것(보석·고른 카드의 빛)이 CE.cardImage 의 둘레 여백 안에 들어가는가
    {
      const V = CE.VIEW, worst = [0, 0, 0, 0];
      mine.forEach(d => { const r = reach(shot(W, P, d, { selected: true }, 16), V); r.forEach((v, i) => { worst[i] = Math.max(worst[i], v); }); });
      console.log('[확인 4] 고른 카드가 틀 밖으로 나간 거리(왼·위·오른·아래): ' + worst.join(' · ') + ' — 둘레 여백 CE.CARD_PAD = ' + CE.CARD_PAD);
      if (worst.some(v => v > CE.CARD_PAD)) bad.push('둘레 여백보다 멀리 나가는 그림이 있다 (기울어진 손패에서 잘린다)');
    }
    // 글자: 문구가 판을 넘쳐 잘리는 카드 (가장 작은 글자 크기로도 안 들어가는 것)
    {
      const T = CE.Text, cut = [];
      mine.forEach(d => { const st = CE.cardStyle(P, d), tx = st.text, fk = Math.min(CE.VIEW.CW / 84, CE.VIEW.CH / 116), size = Number(tx.size) > 0 ? Number(tx.size) : Math.max(7, Math.round(T.SIZE * fk * 2) / 2); const m = T.measure(CE.cardSegs(P, d, null), { maxW: tx.w, gap: 1, fitW: tx.w, fitH: tx.h, size }); if (m.h - 1 > tx.h + 1) cut.push(d.name + '(' + m.size + 'px, ' + m.h + '>' + tx.h + ')'); });
      console.log('[글자] 문구가 판 높이를 넘는 카드 ' + cut.length + '장' + (cut.length ? ': ' + cut.join(', ') : ''));
      if (cut.length) bad.push('문구가 잘리는 카드: ' + cut.join(', '));
    }
  }
  console.log('뽑은 그림:\n  ' + files.join('\n  '));
  if (bad.length) { console.log('문제:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('오류 없음');
})().catch(e => { console.error(e); process.exit(1); });
