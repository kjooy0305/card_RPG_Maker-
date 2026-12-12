/* 전투 방식(runtime/modes.js) 헤드리스 검증 — 브라우저 없이 node 로 돈다:  node tools/test-modes.js
   가짜 canvas/ctx(아무 일도 안 하는 Proxy)로 런타임 파일을 index.html 순서대로 읽고, 샘플 프로젝트로 게임을 만들어 본다 (editor/tools.js 의 CE.simulate 와 같은 방법).
   (a) 회귀: 방식이 없는 대전·맵 전투가 고치기 전(git HEAD 의 battle.js·duel.js, modes.js 없음)과 같은 난수 씨앗에서 똑같은 결과로 끝난다
   (b) dark / terrain / tempt / 셋 다 켠 대전과 맵 전투가 자동 전투로 끝까지 돌고 오류가 없다
   (c) 단위 확인: 지형 보정·불길·제단·자리 옮기기, 어둠의 빗나감·불빛·burn, 유혹(join/leave)·승리 판정·매수·속삭임
   (d) 그리기 경로: 가짜 ctx 로 전투 화면을 여러 프레임 그려 예외가 없는지 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), JS = path.join(ROOT, 'app', 'js');
const FILES = ['runtime/pixel.js', 'runtime/audio.js', 'runtime/core.js', 'runtime/cardskin.js', 'runtime/assets.js', 'runtime/world.js', 'runtime/battle.js', 'runtime/screens.js', 'runtime/dialog.js', 'runtime/systems.js',
  'runtime/boss.js', 'runtime/rooms.js', 'runtime/events.js', 'runtime/feel.js', 'runtime/duel.js', 'runtime/fx.js', 'runtime/modes.js', 'runtime/table.js', 'runtime/skin.js', 'sample.js']; // index.html · store.js 의 RUNTIME 과 같은 순서 (탁자 화면까지)

/* ---------- 가짜 브라우저 ---------- */
function fakeCtx(canvas) {
  const grad = { addColorStop() {} };
  return new Proxy({ canvas }, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'getImageData' || k === 'createImageData') return (x, y, w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)) });
      if (/Gradient$|^createPattern$/.test(String(k))) return () => grad;
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
function fakeCanvas() {
  let ctx = null;
  const c = { width: 300, height: 150, style: {}, tabIndex: 0, addEventListener() {}, removeEventListener() {}, focus() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 }), toDataURL: () => 'data:,' };
  c.getContext = () => ctx || (ctx = fakeCtx(c));
  return c;
}
// 런타임 한 벌을 따로 떨어진 문맥에 읽어 들인다. over = { 'runtime/battle.js': 대신 쓸 소스 }, skip = 빼고 읽을 파일
function load(over, skip) {
  const box = { console, setTimeout, clearTimeout, setInterval, clearInterval, performance, document: { createElement: () => fakeCanvas(), fonts: { add() {} }, activeElement: null, addEventListener() {} },
    Image: function () { this.width = 0; this.height = 0; }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, navigator: {}, addEventListener() {}, removeEventListener() {} };
  vm.createContext(box);
  // 씨앗을 줄 수 있는 난수 (mulberry32) — 같은 씨앗이면 같은 판이 나온다
  vm.runInContext('var __s = 1; Math.random = function () { __s = (__s + 0x6D2B79F5) | 0; var t = Math.imul(__s ^ (__s >>> 15), 1 | __s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; function __seed(n) { __s = n | 0; }', box);
  for (const f of FILES) {
    if (skip && skip.includes(f)) continue;
    vm.runInContext(over && over[f] != null ? over[f] : fs.readFileSync(path.join(JS, f), 'utf8'), box, { filename: f });
  }
  return box;
}

/* ---------- 도우미 ---------- */
let pass = 0, fail = 0;
const fails = [];
function ok(cond, name, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); console.log('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); } }
const tick = () => new Promise(r => setTimeout(r, 0));
function mk(box, opts, mut) {
  const CE = box.CE, P = CE.sampleProject();
  P.settings.maxRounds = 40;
  if (mut) mut(P);
  const errors = [];
  const game = CE.Game(fakeCanvas(), P, Object.assign({ headless: true, fast: true, auto: true, mute: true, skipTitle: true, storage: { getItem: () => null, setItem() {} },
    onError: (w, e) => { errors.push(w + ': ' + ((e && e.stack) || e)); } }, opts || {}));
  return { game, G: game.state, X: game.X, P, CE, errors };
}
async function settle(g, max) { let t = 0; for (; t < (max || 4000) && (g.G.battle || g.G.duel); t++) await tick(); return t; }
// 자동 전투로 카드 대전 한 판
async function autoDuel(box, seed, duelId, mut) {
  box.__seed(seed);
  const g = mk(box, null, mut), { G, X } = g;
  let res = null;
  X.startDuel(duelId).then(v => { res = v; });
  await settle(g); await tick();
  const L = G.last || {};
  const out = { win: res, lost: !!L.lost, timeout: !!L.timeout, rounds: L.rounds || 0, hp: G.player.hp, gold: G.gold, stuck: !!(G.battle || G.duel), errors: g.errors, log: g.lastLog };
  g.game.stop();
  return out;
}
// 자동 전투로 맵 전투 한 판 (CE.simulate 처럼 가장 가까운 적 무리 3칸 앞에서 시작)
async function autoMap(box, seed, mapId, mut) {
  box.__seed(seed);
  const g = mk(box, null, (P) => { P.settings.startMap = mapId; if (mut) mut(P); }), { G, X } = g;
  const p = G.player, foes = G.units.filter(u => u.side === 'enemy');
  const near = foes.slice().sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  const spots = [...X.paths(near.x, near.y, 3, true).values()].filter(q => q.d === 3 && !X.unitAt(q.x, q.y));
  if (spots.length) { p.x = p.vx = spots[0].x; p.y = p.vy = spots[0].y; }
  X.startBattle();
  let modes = G.battle ? G.battle.modes : null;
  await settle(g); await tick();
  const L = G.last || {};
  const out = { lost: !!L.lost, timeout: !!L.timeout, rounds: L.rounds || 0, hp: p.hp, gold: G.gold, stuck: !!G.battle, errors: g.errors, modes };
  g.game.stop();
  return out;
}
// 손으로 조종하는 대전 (자동 아님). 주인공과 적을 아주 튼튼하게 만들어 중간에 끝나지 않게 한다
function manual(box, modes, o) {
  o = o || {};
  const g = mk(box, { auto: false }, (P) => { P.settings.duelRule = 'turn'; if (o.mut) o.mut(P); });
  const { G, X } = g;
  let res;
  X.startDuel({ id: 'du_test', name: '시험', foes: o.foes || ['ch_slime', 'ch_slime'], allies: [], reward: 'none', gold: 0, modes }).then(v => { res = v; g.res = v; });
  const B = G.battle;
  if (!o.frail) G.units.forEach(u => { u.hp = u.maxHp = 500; });
  g.B = B; g.p = G.player; g.foes = G.units.filter(u => u.side === 'enemy');
  return g;
}
// 맵에서 가장 가까운 적 무리의 d 칸 앞으로 주인공을 옮긴다 (CE.simulate 와 같다)
function approach(g, d) {
  const p = g.G.player, foes = g.G.units.filter(u => u.side === 'enemy');
  const near = foes.slice().sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  const spots = [...g.X.paths(near.x, near.y, d, true).values()].filter(q => q.d === d && !g.X.unitAt(q.x, q.y));
  if (spots.length) { p.x = p.vx = spots[0].x; p.y = p.vy = spots[0].y; }
  return near;
}
const hit = (g, src, tgt, n) => { const h0 = tgt.hp + tgt.block; g.X.dealDamage(src, tgt, n); return h0 - (tgt.hp + tgt.block); };
const fx = (g, list, tx, ty, cells) => g.X.runEffects(list, { src: g.p, tx, ty, cells: cells || [[tx, ty]], val: (e) => Number(e.value) || 0, element: '' });

(async function main() {
  const cur = load();
  const CE = cur.CE;
  console.log('런타임 읽기 완료 — 카드픽셀 엔진 v' + CE.VERSION);

  /* ===== 등록부 ===== */
  console.log('\n[0] 등록부와 공개 API');
  ['dark', 'terrain', 'tempt'].forEach(t => { const d = CE.BATTLE_MODES[t]; ok(d && d.name && d.desc && Array.isArray(d.params) && d.params.every(p => p.key && p.label && ['num', 'bool', 'sel'].includes(p.kind) && p.def !== undefined && (p.kind !== 'sel' || Array.isArray(p.opts))), '등록부 ' + t + ' 의 params'); });
  ok(JSON.stringify(CE.modeDefaults('dark')) === JSON.stringify({ type: 'dark', light: 2, burn: 3, min: 1, miss: 50, hide: true }), 'dark 기본값', CE.modeDefaults('dark'));
  ok(JSON.stringify(CE.modeDefaults('tempt')) === JSON.stringify({ type: 'tempt', will: 0, fate: 'join', bribe: true, price: 3, offers: 2 }), 'tempt 기본값', CE.modeDefaults('tempt'));
  ok(JSON.stringify(CE.modeDefaults('terrain')) === JSON.stringify({ type: 'terrain', layout: 'random', move: 1, cells: {} }), 'terrain 기본값', CE.modeDefaults('terrain'));
  ok(['high', 'cover', 'mire', 'fire', 'altar'].every(k => CE.TERRAINS[k] && CE.TERRAINS[k].name && CE.TERRAINS[k].color && CE.TERRAINS[k].desc), 'CE.TERRAINS 5종');
  {
    const g = mk(cur, { auto: false });
    const names = ['modes', 'modeOn', 'lightAt', 'lightLevel', 'unitHidden', 'terrainAt', 'charmOf', 'modeDrawCell', 'modeDrawUnit', 'modeHud', 'modeActions', 'drawOffer'];
    ok(names.every(n => typeof g.X[n] === 'function'), '공개 API 함수', names.filter(n => typeof g.X[n] !== 'function'));
    ok(Array.isArray(g.X.modes()) && g.X.modes().length === 0 && g.X.modeOn('dark') === null && g.X.lightAt(0, 0) === true && g.X.lightLevel() === null && g.X.terrainAt(0, 0) === null && g.X.charmOf(g.G.player) === null && g.X.modeHud().length === 0 && g.X.modeActions().length === 0, '전투 밖에서는 모두 빈 값');
    ok(g.X.modeOn() === true && typeof g.X.exploreHud === 'function', 'rooms.js 의 X.modeOn()(탐험 모드)과 탐험 안내(X.exploreHud)는 그대로');
    let snap = g.X.snapshot(); ok(!('battle' in snap) && !JSON.stringify(snap).includes('"modes"'), 'X.snapshot 은 전투(G.battle)를 담지 않는다');
    g.game.stop();
  }

  /* ===== (a) 회귀 ===== */
  console.log('\n[a] 회귀 — 방식 없는 전투가 고치기 전과 같은 씨앗에서 같은 결과인가');
  let old = null;
  try {
    const show = (f) => cp.execSync('git show HEAD:app/js/' + f, { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
    const ob = show('runtime/battle.js'), od = show('runtime/duel.js');
    if (ob.includes('damagePreview') || od.includes('modeLayout')) console.log('  (git HEAD 가 이미 고친 뒤의 파일이다 — 견줄 옛 파일이 없어 "끝까지 도는지"만 본다)');
    else old = load({ 'runtime/battle.js': ob, 'runtime/duel.js': od }, ['runtime/modes.js']);
  } catch (e) { console.log('  (git 에서 옛 파일을 읽지 못해 견주기는 건너뛴다: ' + String(e.message).split('\n')[0] + ')'); }
  const pick = (r) => JSON.stringify({ win: r.win, lost: r.lost, timeout: r.timeout, rounds: r.rounds, hp: r.hp, gold: r.gold });
  let same = 0, total = 0;
  for (const id of ['du_slime', 'du_poison', 'du_goblin', 'du_boss']) for (const seed of [11, 222, 3333, 44444]) {
    const a = await autoDuel(cur, seed, id);
    ok(!a.stuck && !a.errors.length && (a.win === true || a.lost), '대전 ' + id + ' #' + seed + ' 끝까지', a.errors[0] || pick(a));
    if (old) { const b = await autoDuel(old, seed, id); total++; if (pick(a) === pick(b)) same++; ok(pick(a) === pick(b), '대전 ' + id + ' #' + seed + ' 옛 결과와 같다', { now: pick(a), old: pick(b) }); }
  }
  for (const seed of [5, 66, 777, 8888, 99999, 123456]) {
    const a = await autoMap(cur, seed, 'm_forest');
    ok(!a.stuck && !a.errors.length, '맵 전투 m_forest #' + seed + ' 끝까지', a.errors[0] || pick(a));
    ok(Array.isArray(a.modes) && a.modes.length === 0, '방식 없는 맵 전투의 B.modes 는 []');
    if (old) { const b = await autoMap(old, seed, 'm_forest'); total++; if (pick(a) === pick(b)) same++; ok(pick(a) === pick(b), '맵 전투 #' + seed + ' 옛 결과와 같다', { now: pick(a), old: pick(b) }); }
  }
  if (old) console.log('  옛 파일과 같은 결과: ' + same + '/' + total + '판');

  /* ===== (b) 자동 전투 ===== */
  console.log('\n[b] 방식을 켠 자동 전투가 끝까지 도는가');
  const addCards = (P) => { // 유혹·불빛 카드를 주인공 덱에 넣는다
    const base = P.cards.find(c => c.type === 'attack' && (c.effects || []).some(e => e.type === 'damage'));
    const mkc = (id, name, type, effects, self) => Object.assign(JSON.parse(JSON.stringify(base)), { id, name, type, cost: 1, values: [{ k: '수치', v: 4 }], text: name + ' {수치}', effects, keywords: [], combo: 0 }, self ? { reach: [[0, 0]], area: [[0, 0]] } : {});
    P.cards.push(mkc('c_t_charm', '달콤한 말', 'skill', [{ type: 'charm', value: '수치' }]), mkc('c_t_light', '횃불', 'skill', [{ type: 'light', value: '수치' }], true));
    const hero = CE.byId(P.chars, P.settings.playerChar);
    hero.deck.push({ card: 'c_t_charm' }, { card: 'c_t_charm' }, { card: 'c_t_charm' }, { card: 'c_t_light' });
  };
  const SETS = {
    dark: [{ type: 'dark', light: 1, burn: 2 }], terrain: [{ type: 'terrain' }], tempt: [{ type: 'tempt', offers: 1 }], '유혹(떠남)': [{ type: 'tempt', fate: 'leave', will: 3 }],
    '셋 다': [{ type: 'dark' }, { type: 'terrain' }, { type: 'tempt' }],
    '셋 다(지형 고정)': [{ type: 'dark', light: 1, miss: 80 }, { type: 'terrain', layout: 'fixed', cells: { '3,1': 'fire', '2,1': 'high', '0,0': 'cover', '4,1': 'mire', '5,1': 'altar', '7,2': 'fire' } }, { type: 'tempt', offers: 1, fate: 'leave' }]
  };
  const stat = {};
  for (const name in SETS) {
    const s = stat[name] = { n: 0, win: 0, lost: 0, timeout: 0, rounds: 0 };
    for (const id of ['du_slime', 'du_poison', 'du_goblin', 'du_boss']) for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = await autoDuel(cur, seed * 97 + name.length, id, (P) => { addCards(P); CE.byId(P.duels, id).modes = SETS[name]; });
      ok(!r.stuck && !r.errors.length && (r.win === true || r.lost), '대전 [' + name + '] ' + id + ' #' + seed, r.errors[0] || pick(r));
      s.n++; if (r.win === true) s.win++; if (r.lost) s.lost++; if (r.timeout) s.timeout++; s.rounds += r.rounds;
    }
  }
  // 지는 판과 아주 긴 판(40턴 넘김)에서도 멈추거나 오류가 나지 않는가
  for (const [name, mut] of [['셋 다 · 약한 주인공', (P) => { CE.byId(P.chars, P.settings.playerChar).hp = 4; P.chars.forEach(c => { if (c.side === 'enemy') { c.atk = 20; c.atkMax = 0; c.hp = 80; c.hpMax = 0; c.will = 9999; } }); }], ['셋 다 · 아주 긴 판', (P) => { CE.byId(P.chars, P.settings.playerChar).hp = 900; P.chars.forEach(c => { if (c.side === 'enemy') { c.hp = 600; c.hpMax = 0; c.will = 9999; } }); }]]) {
    const s = stat[name] = { n: 0, win: 0, lost: 0, timeout: 0, rounds: 0 };
    for (const id of ['du_slime', 'du_goblin', 'du_boss']) for (const seed of [1, 2, 3]) {
      const r = await autoDuel(cur, seed * 53, id, (P) => { addCards(P); mut(P); CE.byId(P.duels, id).modes = [{ type: 'dark', light: 2, burn: 1 }, { type: 'terrain' }, { type: 'tempt', offers: 1 }]; });
      ok(!r.stuck && !r.errors.length && (r.win === true || r.lost), '대전 [' + name + '] ' + id + ' #' + seed, r.errors[0] || pick(r));
      s.n++; if (r.win === true) s.win++; if (r.lost) s.lost++; if (r.timeout) s.timeout++; s.rounds += r.rounds;
    }
  }
  for (const name in stat) { const s = stat[name]; console.log('  ' + name + ': ' + s.n + '판 — 승 ' + s.win + ' · 패 ' + s.lost + (s.timeout ? ' (그중 40턴 넘김 ' + s.timeout + ')' : '') + ' · 평균 ' + (s.rounds / s.n).toFixed(1) + '턴'); }
  {
    let n = 0, w = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = await autoMap(cur, seed * 31, 'm_forest', (P) => { addCards(P); CE.byId(P.maps, 'm_forest').modes = SETS['셋 다']; });
      ok(!r.stuck && !r.errors.length, '맵 전투 [셋 다] #' + seed, r.errors[0] || pick(r));
      ok(r.modes && r.modes.length === 3 && r.modes.find(m => m.type === 'terrain').off === true, '맵 전투에서는 지형 방식이 꺼진다(off)');
      n++; if (!r.lost) w++;
    }
    console.log('  맵 전투 [셋 다]: ' + n + '판 — 승 ' + w);
    const r = await autoMap(cur, 9, 'm_forest', (P) => { addCards(P); P.settings.battleModes = [{ type: 'dark' }]; });
    ok(!r.stuck && !r.errors.length && r.modes.length === 1 && r.modes[0].type === 'dark', 'settings.battleModes 로 물려받기 (맵 전투)', r.errors[0]);
    const d = await autoDuel(cur, 9, 'du_slime', (P) => { P.settings.battleModes = [{ type: 'tempt' }]; CE.byId(P.duels, 'du_slime').modes = []; });
    ok(!d.stuck && !d.errors.length, 'settings.battleModes 로 물려받기 (대전, duel.modes 가 빈 배열)', d.errors[0]);
  }

  /* ===== (c) 단위 확인 ===== */
  console.log('\n[c] 단위 확인');
  { // 방식 고르기와 기본값
    const g = manual(cur, [{ type: 'dark', light: 3 }, { type: 'nope' }, { type: 'dark', light: 9 }, { type: 'tempt' }]);
    ok(g.X.modes().length === 2 && g.X.modeOn('dark').light === 3 && g.X.modeOn('dark').miss === 50 && g.X.modeOn('tempt').price === 3 && g.X.modeOn('terrain') === null, '모르는 방식·겹친 방식은 빼고 기본값을 채운다', g.X.modes());
    ok(g.X.modeOn() === false, '대전 중 X.modeOn()(탐험 모드)은 false 그대로');
    g.game.stop();
  }
  { // 지형: 고지 +2 · 엄폐 -2 · 늪 -1
    const g = manual(cur, [{ type: 'terrain', layout: 'fixed', cells: {} }]), { X, p, foes } = g, c = X.modeOn('terrain').cells;
    ok(p.x === 3 && p.y === 1 && foes[0].x === 4 && foes[1].x === 5, '자리: 주인공 (3,1), 적 (4,1)·(5,1)', [p.x, p.y, foes.map(f => f.x)]);
    const base = hit(g, p, foes[0], 5);
    c['3,1'] = 'high'; const hi = hit(g, p, foes[0], 5);
    ok(hi === base + 2, '고지에서 주는 피해 +2', { base, hi });
    ok(X.terrainAt(3, 1) && X.terrainAt(3, 1).id === 'high' && X.terrainAt(3, 1).name === '고지' && !!X.terrainAt(3, 1).color && !!X.terrainAt(3, 1).desc && X.terrainAt(2, 1) === null, 'X.terrainAt 모양');
    c['3,1'] = 'mire'; ok(hit(g, p, foes[0], 5) === base - 1, '늪에서 주는 피해 -1');
    delete c['3,1']; c['4,1'] = 'cover'; ok(hit(g, p, foes[0], 5) === base - 2, '엄폐에서 받는 피해 -2');
    ok(hit(g, p, foes[1], 5) === base, '지형 없는 자리는 그대로');
    c['3,1'] = 'high'; ok(hit(g, p, foes[0], 5) === base, '고지 +2 와 엄폐 -2 가 함께');
    const flat0 = foes[0].hp; X.dealDamage(null, foes[0], 4, { flat: true }); ok(flat0 - foes[0].hp === 4, '보정 없는 피해(flat)는 엄폐가 막지 않는다');
    // 예상 피해 미리 보기에도 반영
    ok(X.emit('damagePreview', { source: p, target: foes[1], amount: 5 }).amount === 7 && X.emit('damagePreview', { source: p, target: foes[0], amount: 5 }).amount === 5, '미리 보기 계산에 지형 보정');
    g.game.stop();
  }
  { // 지형: 제단 · 불길 · 자리 옮기기
    const g = manual(cur, [{ type: 'terrain', layout: 'fixed', move: 1, cells: { '3,1': 'altar', '2,1': 'fire', '1,1': 'mire', '0,0': 'high' } }]), { X, G, p, B } = g;
    ok(p.block === X.bonus().block + 3, '제단: 턴 시작에 방어 +3', p.block);
    const e0 = B.energy;
    ok(X.duelMove(p, 5, 1) === false && X.duelMove(p, 6, 1) === false && X.duelMove(p, 3, 1) === false && X.duelMove(p, 9, 1) === false, '상대 쪽·차 있는 자리·판 밖으로는 못 옮긴다');
    X.scenes.battle.click({ x: 2, y: 1 });
    ok(p.x === 2 && p.y === 1 && B.energy === e0 - 1, '빈 자리를 눌러 옮긴다 (행동력 1)', [p.x, p.y, B.energy, e0]);
    ok(X.duelMove(p, 3, 1) === false && p.x === 2, '한 턴에 한 번만');
    let hpEnd = null; X.on('turnEnd', (e) => { if (e.unit === p) hpEnd = p.hp + p.block; });
    const h0 = p.hp + p.block; await X.endTurn(); await tick();
    ok(h0 - hpEnd === 3, '불길: 턴이 끝날 때 3 피해', { h0, hpEnd });
    ok(G.battle === B && B.turn === 'player' && B.round === 2, '다음 턴으로 넘어왔다');
    B.energy = 0; ok(X.duelMove(p, 3, 1) === false, '행동력이 없으면 못 옮긴다');
    B.energy = 3; ok(X.duelMove(p, 1, 1) === true && p.x === 1, '다음 턴에는 다시 옮길 수 있다');
    await X.endTurn(); await tick();
    ok(X.duelMove(p, 3, 1) === false && p.x === 1, '늪에서는 자리를 못 옮긴다');
    // 자리 표시가 지형 깔린 곳까지 넓어지는가: 화면을 훑어 (0,0) 자리를 가리킬 수 있어야 한다
    const seen = new Set(); for (let my = 40; my < 300; my += 3) for (let mx = 0; mx < 640; mx += 3) { const t = X.tileHook(mx, my); if (t) seen.add(t.x + ',' + t.y); }
    ok(seen.has('0,0') && seen.has('2,1') && seen.has('7,2'), '지형이 깔린 자리까지 보인다 (세 줄·네 칸)', [...seen].length);
    g.game.stop();
    const g2 = manual(cur, null), s2 = new Set(); for (let my = 40; my < 300; my += 3) for (let mx = 0; mx < 640; mx += 3) { const t = g2.X.tileHook(mx, my); if (t) s2.add(t.x + ',' + t.y); }
    ok(!s2.has('0,0') && !s2.has('0,1') && s2.has('3,1') && s2.has('2,1'), '방식이 없으면 자리 표시는 예전 그대로 (한 줄)', [...s2]);
    ok(g2.X.duelMove(g2.p, 2, 1) === false, '지형 방식이 없으면 자리를 못 옮긴다'); g2.X.scenes.battle.click({ x: 2, y: 1 }); ok(g2.p.x === 3, '…눌러도 그대로');
    g2.game.stop();
  }
  { // 지형: 무작위 배치와 적 AI 의 자리 옮기기
    let okAll = true, moved = 0;
    for (let i = 0; i < 30; i++) {
      cur.__seed(1000 + i);
      const g = manual(cur, [{ type: 'terrain' }]), cells = g.X.modeOn('terrain').cells, ks = Object.keys(cells);
      const l = ks.filter(k => Number(k.split(',')[0]) < 4).length, r = ks.length - l;
      if (l < 2 || l > 3 || r < 2 || r > 3 || !ks.every(k => CE.TERRAINS[cells[k]])) okAll = false;
      if (g.G.units.some(u => { const t = g.X.terrainAt(u.x, u.y); return t && t.ai < 0; })) okAll = false; // 해로운 지형 위에서 시작하지 않는다
      g.game.stop();
    }
    ok(okAll, '무작위: 양쪽에 2~3개씩, 서 있는 자리에는 해로운 지형을 깔지 않는다');
    for (let i = 0; i < 12; i++) {
      cur.__seed(2000 + i);
      const g = manual(cur, [{ type: 'terrain', layout: 'fixed', cells: { '4,1': 'fire', '6,1': 'cover' } }]), f = g.foes[0];
      await g.X.endTurn(); await tick();
      if (f.x !== 4) moved++;
      g.game.stop();
    }
    ok(moved === 12, '적 AI: 불길 위에 서 있으면 더 좋은 빈 자리로 옮긴다', moved);
  }
  { // 어둠: 밝은 곳·빗나감·가림
    const g = manual(cur, [{ type: 'dark', light: 1, burn: 0, miss: 100 }]), { X, p, foes } = g;
    ok(X.lightAt(3, 1) && X.lightAt(4, 1) && X.lightAt(4, 0) && !X.lightAt(5, 1) && !X.lightAt(2, 1) && !X.lightAt(7, 2), '대전: 가운데에서 light 번째 자리까지만 밝다');
    ok(X.unitHidden(foes[1]) === true && X.unitHidden(foes[0]) === false && X.unitHidden(p) === false, 'X.unitHidden');
    ok(hit(g, p, foes[1], 5) === 0, 'miss 100: 어둠 속을 노리면 빗나간다');
    ok(hit(g, p, foes[0], 5) > 0, 'miss 100 이어도 밝은 곳은 맞는다');
    const dot0 = foes[1].hp; X.dealDamage(null, foes[1], 3, { flat: true }); ok(dot0 - foes[1].hp === 3, '주인 없는 피해(지속 피해·덫)는 빗나가지 않는다');
    X.modeOn('dark').miss = 0; ok(hit(g, p, foes[1], 5) > 0, 'miss 0: 어둠 속도 맞는다');
    X.modeOn('dark').hide = false; ok(X.unitHidden(foes[1]) === false, 'hide 가 꺼져 있으면 가리지 않는다');
    ok(JSON.stringify(X.lightLevel()) === JSON.stringify({ now: 1, burnIn: 0 }), 'X.lightLevel (burn 0)', X.lightLevel());
    // 불빛 효과
    fx(g, [{ type: 'light', value: 2 }], p.x, p.y);
    ok(X.lightLevel().now === 3 && X.lightAt(6, 1) && !X.lightAt(7, 1), 'light 효과: 불빛 +2');
    fx(g, [{ type: 'light', value: 5 }], p.x, p.y); ok(X.lightLevel().now === 8, 'light 효과는 위 끝이 없다');
    g.game.stop();
  }
  { // 어둠: burn
    const g = manual(cur, [{ type: 'dark', light: 3, burn: 2, min: 1 }]), { X } = g, seq = [X.lightLevel().now], inn = [X.lightLevel().burnIn];
    for (let i = 0; i < 7; i++) { await X.endTurn(); await tick(); seq.push(X.lightLevel().now); inn.push(X.lightLevel().burnIn); }
    ok(seq.join() === '3,3,2,2,1,1,1,1', 'burn 2: 두 턴마다 불빛 -1, min 아래로는 안 내려간다', seq);
    ok(inn.join() === '2,1,2,1,0,0,0,0', 'lightLevel().burnIn = 줄 때까지 남은 턴', inn);
    ok(X.modeHud().some(c => c.label === '불빛' && String(c.value).indexOf('1') === 0 && c.color), 'X.modeHud 에 불빛');
    g.game.stop();
    const g0 = manual(cur, [{ type: 'dark', light: 2, burn: 0 }]);
    for (let i = 0; i < 4; i++) { await g0.X.endTurn(); await tick(); }
    ok(g0.X.lightLevel().now === 2, 'burn 0: 줄지 않는다'); g0.game.stop();
  }
  { // 어둠 + 지형: 불길이 주변을 밝힌다 / 맵 전투의 불빛
    const g = manual(cur, [{ type: 'dark', light: 1, burn: 0 }, { type: 'terrain', layout: 'fixed', cells: { '6,1': 'fire' } }]), { X } = g;
    ok(X.lightAt(6, 1) && X.lightAt(7, 1) && X.lightAt(6, 0) && !X.lightAt(7, 0) && !X.lightAt(1, 1), '불길은 제자리와 옆 자리를 밝힌다');
    g.game.stop();
    cur.__seed(7);
    const m = mk(cur, { auto: false }, (P) => { CE.byId(P.maps, P.settings.startMap).modes = [{ type: 'dark', light: 2, burn: 0, miss: 100 }, { type: 'terrain' }]; });
    approach(m, 4); m.X.startBattle();
    const p = m.G.player, B = m.G.battle;
    ok(B && m.X.lightAt(p.x, p.y) && m.X.lightAt(p.x + 3, p.y) && m.X.lightAt(p.x + 1, p.y - 2) && !m.X.lightAt(p.x + 4, p.y) && !m.X.lightAt(p.x + 2, p.y + 2), '맵 전투: 주인공에서 light+1 칸(맨해튼)');
    ok(m.X.terrainAt(p.x, p.y) === null && m.X.duelMove(p, p.x + 1, p.y) === false, '맵 전투에서는 지형 방식이 아무 일도 하지 않는다');
    m.game.stop();
  }
  { // 유혹: 의지 · 누적 · 넘어옴(join) · 승리
    const g = manual(cur, [{ type: 'tempt', will: 5, offers: 0, fate: 'join' }], { frail: true }), { X, G, p, B, foes } = g;
    p.hp = p.maxHp = 500;
    ok(JSON.stringify(X.charmOf(foes[0])) === JSON.stringify({ now: 0, will: 5 }) && X.charmOf(p) === null, 'X.charmOf', X.charmOf(foes[0]));
    ok(X.charm(foes[0], 2, p) === false && X.charmOf(foes[0]).now === 2, '유혹이 쌓인다');
    fx(g, [{ type: 'charm', value: 1 }], foes[0].x, foes[0].y);
    ok(X.charmOf(foes[0]).now === 3 && foes[0].side === 'enemy', 'charm 효과로 쌓인다 (3/5)');
    const gold0 = B.gold, exp0 = B.exp, fg = Number(foes[0].gold) || 0, fe = Number(foes[0].exp) || 0;
    let ev = null; X.on('charmed', (e) => { ev = e; });
    let died = 0; X.on('unitDied', () => { died++; });
    fx(g, [{ type: 'charm', value: 4 }], foes[0].x, foes[0].y);
    ok(foes[0].side === 'ally' && foes[0].alive && foes[0].charmed && foes[0].x < 4 && X.charmOf(foes[0]) === null, '의지에 닿으면 우리 편으로 넘어온다 (우리 쪽 자리로)', [foes[0].side, foes[0].x]);
    ok(B.gold === gold0 + fg && B.exp === exp0 + fe && ev && ev.fate === 'join' && died === 0, '금·경험치는 받고 처치로는 치지 않는다', [B.gold, gold0, fg, died]);
    ok(G.battle === B && X.checkEnd() === false, '적이 남아 있으면 전투는 이어진다');
    await X.endTurn(); await tick();
    ok(G.battle === B && foes[0].alive && foes[0].side === 'ally', '넘어온 적은 우리 편 차례에 함께 싸운다 (다음 턴까지 무사)');
    X.charm(foes[1], 99, p);
    ok(foes[1].side === 'ally' && X.checkEnd() === true && G.battle === null, '적이 모두 넘어오면 승리');
    await tick(); await tick();
    ok(g.res === true && !G.duel && !(G.last || {}).lost && !G.units.some(u => u.charmed), '대전이 승리로 끝나고, 넘어온 적은 떠난다', g.res);
    ok(!g.errors.length, '오류 없음', g.errors[0]);
    g.game.stop();
  }
  { // 유혹: 떠남(leave) · 의지 기본값 · 캐릭터의 will · 면역
    const g = manual(cur, [{ type: 'tempt', offers: 0, fate: 'leave' }], { frail: true, mut: (P) => { P.chars.push(Object.assign(JSON.parse(JSON.stringify(CE.byId(P.chars, 'ch_slime'))), { id: 'ch_t_will', will: 7 }), Object.assign(JSON.parse(JSON.stringify(CE.byId(P.chars, 'ch_slime'))), { id: 'ch_t_no', noCharm: true })); }, foes: ['ch_slime', 'ch_t_will', 'ch_t_no'] }), { X, G, p, B, foes } = g;
    ok(X.charmOf(foes[0]).will === Math.ceil(foes[0].maxHp * 0.6), 'will 0: 의지 = ceil(최대 체력 × 0.6)', [X.charmOf(foes[0]), foes[0].maxHp]);
    ok(X.charmOf(foes[1]).will === 7, '캐릭터의 will 이 먼저');
    ok(X.charmOf(foes[2]) === null && X.charm(foes[2], 99, p) === false && foes[2].side === 'enemy', 'noCharm: 면역');
    const gold0 = B.gold;
    ok(X.charm(foes[0], 99, p) === true && !foes[0].alive && foes[0].side === 'enemy' && B.gold === gold0 + (Number(foes[0].gold) || 0), 'leave: 판을 떠난다 (금은 받는다)');
    X.charm(foes[1], 7, p);
    ok(!foes[1].alive && X.checkEnd() === false && G.battle === B, '면역인 적이 남아 전투는 이어진다');
    X.dealDamage(p, foes[2], 9999); X.checkEnd();
    await tick(); await tick();
    ok(G.battle === null && g.res === true, '남은 적을 쓰러뜨리면 승리', g.res);
    g.game.stop();
  }
  { // 매수
    const g = manual(cur, [{ type: 'tempt', will: 6, price: 3, offers: 0 }], { frail: true }), { X, G, p, B, foes } = g;
    p.hp = p.maxHp = 500; G.gold = 100;
    X.charm(foes[0], 2, p);
    ok(X.bribeCost(foes[0]) === 12 && X.bribeCost(foes[1]) === 18, '매수 값 = price × 남은 의지');
    const acts = X.modeActions();
    ok(acts.length === 1 && /매수/.test(acts[0].label) && acts[0].enabled === true && typeof acts[0].run === 'function' && !!acts[0].color, 'X.modeActions 에 매수 단추', acts.map(a => a.label));
    acts[0].run(); ok(B.bribing === true, '매수 단추 → 적 고르기');
    X.scenes.battle.click({ x: foes[0].x, y: foes[0].y });
    ok(G.gold === 88 && foes[0].side === 'ally' && B.bribing === false, '적을 누르면 금을 내고 바로 넘어온다', [G.gold, foes[0].side]);
    G.gold = 17; ok(X.bribe(foes[1]) === false && G.gold === 17 && foes[1].side === 'enemy', '금이 모자라면 매수 못 함');
    ok(X.modeActions()[0].enabled === false, '…단추도 꺼진다');
    B.focus = foes[1]; G.gold = 18; X.modeActions()[0].run();
    await tick(); await tick();
    ok(G.gold === 0 + (Number(foes[0].gold) || 0) + (Number(foes[1].gold) || 0) && G.battle === null && g.res === true, '집중 지정한 적은 단추 한 번에 매수 → 모두 넘어오면 승리', [G.gold, g.res]);
    g.game.stop();
    const g2 = manual(cur, [{ type: 'tempt', bribe: false }]);
    ok(g2.X.modeActions().length === 0 && g2.X.bribe(g2.foes[0]) === false, 'bribe 가 꺼져 있으면 단추도 매수도 없다'); g2.game.stop();
  }
  { // 속삭임
    const g = manual(cur, [{ type: 'tempt', offers: 0 }], { mut: (P) => { CE.byId(P.chars, P.settings.playerChar).mind = 5; } }), { X, G, p, B } = g;
    ok(X.mindMax() === 5, '시험용 주인공의 최대 정신력 5', X.mindMax());
    G.mind = 5; X.opts.fast = false; // 창이 뜨는 길 (자동이 아닐 때)
    let o = X.whisper(0);
    ok(o && B.offer === o && X.lock === 1 && o.title && o.gain === '행동력 +2' && o.cost === '체력 -4' && o.canRefuse === true && typeof o.accept === 'function' && typeof o.refuse === 'function', '속삭임 창 상태 G.battle.offer', o && [o.gain, o.cost, X.lock]);
    const e0 = B.energy, h0 = p.hp;
    await X.endTurn(); ok(B.turn === 'player' && B.round === 1, '창이 떠 있는 동안에는 턴을 넘길 수 없다');
    o.accept();
    ok(B.energy === e0 + 2 && p.hp === h0 - 4 && B.offer === null && X.lock === 0, '수락: 이득과 대가를 함께 받는다', [B.energy, e0, p.hp, h0, X.lock]);
    o = X.whisper(1); const hand0 = B.hand.length, atk0 = g.foes.map(f => f.atk || 0);
    o.refuse();
    ok(G.mind === 3 && B.hand.length === hand0 && g.foes.every((f, i) => (f.atk || 0) === atk0[i]) && B.offer === null && X.lock === 0, '거절: 정신력 -2, 아무 일도 없다', [G.mind, X.lock]);
    G.mind = 1; o = X.whisper(4);
    ok(o.canRefuse === false, '정신력이 모자라면 거절 못 함'); o.refuse(); ok(B.offer === o && X.lock === 1, '…거절을 눌러도 창이 남는다');
    const b0 = p.block; o.accept(); ok(p.block === b0 + 8 && g.foes.every(f => f.block >= 4) && X.lock === 0, '…수락만 된다 (방어 +8 / 적 모두 방어 +4)');
    X.opts.fast = true; G.mind = 5; // 자동(모의전): 창 없이 거절
    o = X.whisper(0); ok(B.offer === null && X.lock === 0 && G.mind === 3, '자동 전투: 창 없이 거절(정신력 -2)', [G.mind, X.lock]);
    G.mind = 0; const e1 = B.energy; X.whisper(0); ok(B.offer === null && B.energy === e1 + 2, '자동 전투: 거절 못 하면 수락');
    g.game.stop();
    // 최대 정신력이 0인 게임: 거절이 공짜
    const z = manual(cur, [{ type: 'tempt', offers: 0 }], { mut: (P) => { CE.byId(P.chars, P.settings.playerChar).mind = 0; P.settings.statRule = Object.assign({}, P.settings.statRule, { mindBase: 0 }); } });
    if (z.X.mindMax() === 0) { z.X.opts.fast = false; const oz = z.X.whisper(0); ok(oz.canRefuse === true && oz.refuseCost === 0, '최대 정신력 0: 거절이 공짜'); oz.refuse(); ok(z.B.offer === null && z.X.lock === 0, '…거절됨'); }
    else ok(false, '최대 정신력 0인 게임을 만들지 못했다', z.X.mindMax());
    z.game.stop();
    // offers 턴마다: 2턴째·4턴째 내 턴 시작에 뜬다
    const t = manual(cur, [{ type: 'tempt', offers: 2 }]), seen = [];
    t.X.on('offer', (e) => { seen.push(t.B.round); });
    for (let i = 0; i < 4; i++) { await t.X.endTurn(); await tick(); }
    ok(seen.join() === '2,4', 'offers 2: 2턴째·4턴째에 속삭임', seen);
    ok(t.X.modeHud().some(c => c.label === '속삭임'), 'X.modeHud 에 속삭임');
    ok(!t.errors.length, '오류 없음', t.errors[0]);
    t.game.stop();
    // 대가 "다음 턴 뽑기 -1"
    const d = manual(cur, [{ type: 'tempt', offers: 0 }]); d.X.opts.fast = false; d.p.hp = 100;
    const od = d.X.whisper(3); od.accept(); d.X.opts.fast = true;
    const full = d.B.hand.length; await d.X.endTurn(); await tick();
    ok(od.cost === '다음 턴 뽑기 -1' && d.p.hp === 106 && d.B.hand.length === full - 1, '속삭임 대가: 다음 턴 뽑기 -1', [d.p.hp, d.B.hand.length, full]);
    await d.X.endTurn(); await tick(); ok(d.B.hand.length === full, '…그다음 턴에는 다시 제대로 뽑는다', d.B.hand.length);
    d.game.stop();
  }
  { // AI 점수: 유혹 카드를 자동 전투가 실제로 쓴다
    let used = 0, turned = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      cur.__seed(seed * 13);
      const g = mk(cur, null, (P) => { addCards(P); CE.byId(P.duels, 'du_slime').modes = [{ type: 'tempt', offers: 0 }]; });
      g.X.on('cardPlayed', (e) => { if (e.def.id === 'c_t_charm') used++; });
      g.X.on('charmed', () => { turned++; });
      g.X.startDuel('du_slime'); await settle(g); g.game.stop();
    }
    ok(used > 0 && turned > 0, '자동 전투가 유혹 카드를 내고 적이 넘어온다 (6판에서 ' + used + '번 냄, ' + turned + '번 넘어옴)');
  }
  { // 스크립트로 더한 방식 (훅 구조가 일반적인가)
    const calls = {};
    CE.BATTLE_MODES.t_thorns = { name: '가시', desc: '', params: [{ key: 'n', label: '피해', kind: 'num', def: 1 }],
      start(B, cfg) { calls.start = cfg.n; }, turnStart(B, cfg, u) { calls.ts = (calls.ts || 0) + 1; }, damage(src, tgt, amt, o, cfg) { return o.real ? amt + cfg.n : amt; }, hud() { return { label: '가시', value: 1 }; }, end(B, cfg, win) { calls.end = win; } };
    const g = manual(cur, [{ type: 't_thorns' }]);
    const base = 5 + (g.X.bonus().dmg || 0) + g.X.stacks(g.p, 'power');
    ok(calls.start === 1 && calls.ts >= 1 && g.X.modeHud()[0].label === '가시', '새 방식의 start·turnStart·hud 훅');
    const d = hit(g, g.p, g.foes[0], 5); ok(d >= base + 1, '새 방식의 damage 훅', { d, base });
    delete CE.BATTLE_MODES.t_thorns; g.game.stop();
  }

  /* ===== (d) 그리기 ===== */
  console.log('\n[d] 그리기 경로 (가짜 ctx)');
  {
    const frames = (g, n) => { for (let i = 0; i < n; i++) { g.X.btns = []; g.X.now += 16; g.X.real += 16; g.X.scenes.battle.draw(); } };
    const all = [{ type: 'dark', light: 1 }, { type: 'terrain', layout: 'fixed', cells: { '3,1': 'altar', '2,0': 'high', '5,1': 'fire', '7,2': 'cover', '1,1': 'mire' } }, { type: 'tempt', offers: 5 }];
    let threw = null;
    try {
      const g = manual(cur, all, { mut: addCards }), { X, G, B } = g;
      frames(g, 3);
      for (const t of [{ x: 2, y: 0 }, { x: 5, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 1 }, null]) { X.mouse.tile = t; X.mouse.x = 100; X.mouse.y = 100; frames(g, 2); }
      X.charm(g.foes[0], 1, g.p); B.menu = true; B.danger = true; B.showLog = true; X.mouse.tile = { x: g.foes[0].x, y: g.foes[0].y }; frames(g, 2);
      B.sel = B.hand.find(c => c.def.id === 'c_t_charm') || B.hand[0]; frames(g, 2); B.sel = null;
      B.bribing = true; frames(g, 2); B.bribing = false;
      await X.endTurn(); await tick(); frames(g, 2); // 예고가 걸린 뒤
      X.opts.fast = false; const o = X.whisper(0); frames(g, 2);
      ok(o && X.btns.some(b => b.w === 128), '속삭임 창의 단추가 화면에 놓인다');
      // 화면의 "받는다" 단추를 눌러 본다 (가장 나중에 놓인 단추부터 맞는 것을 찾는 core.js 의 방식 그대로)
      const press = (mx, my) => { for (let i = X.btns.length - 1; i >= 0; i--) { const b = X.btns[i]; if (mx >= b.x && mx < b.x + b.w && my >= b.y && my < b.y + b.h) { b.fn(); return true; } } return false; };
      const e0 = B.energy; press(8, 8); ok(B.offer === o, '창 밖을 눌러도 창이 닫히지 않고 뒤의 단추도 안 눌린다');
      press((640 - 304) / 2 + 20, 92 + 124 - 25); ok(B.offer === null && B.energy === e0 + 2 && X.lock === 0, '"받는다" 단추로 수락', [B.energy, e0]);
      X.opts.fast = true; frames(g, 2);
      X.drawOffer(); X.modeDrawCell(0, 0, { x: 0, y: 0, w: 40, h: 40 }); X.modeDrawUnit(g.foes[0], { x: 0, y: 0, w: 40, h: 40 }); X.duelDraw();
      ok(X.modeHud().length === 3 && X.modeHud().every(c => typeof c.label === 'string' && c.value !== undefined && typeof c.color === 'string'), 'X.modeHud 세 방식', X.modeHud());
      ok(!g.errors.length, '대전 화면 오류 없음', g.errors[0]);
      g.game.stop();
      // 맵 전투 화면
      cur.__seed(3);
      const m = mk(cur, { auto: false }, (P) => { addCards(P); CE.byId(P.maps, P.settings.startMap).modes = all; });
      const p = m.G.player, foes = m.G.units.filter(u => u.side === 'enemy'), near = foes.slice().sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
      const spots = [...m.X.paths(near.x, near.y, 5, true).values()].filter(q => q.d === 5 && !m.X.unitAt(q.x, q.y));
      if (spots.length) { p.x = p.vx = spots[0].x; p.y = p.vy = spots[0].y; }
      m.X.startBattle(); p.hp = p.maxHp = 500;
      const hidden = m.G.battle.units.filter(u => m.X.unitHidden(u));
      frames(m, 3); m.X.mouse.tile = { x: near.x, y: near.y }; frames(m, 2);
      ok(hidden.length > 0 && hidden.every(u => m.X.unitHidden(u)), '맵 전투: 어둠 속에 가려진 적이 있다 (' + hidden.length + ')');
      m.X.refreshIntents(); const it = hidden[0].intent; frames(m, 1); ok(hidden[0].intent === it, '그리는 동안 치워 둔 예고는 되돌려 놓는다');
      for (let i = 0; i < 3 && m.G.battle; i++) { await m.X.endTurn(); await tick(); if (m.G.battle) frames(m, 2); }
      ok(!m.errors.length, '맵 전투 화면 오류 없음', m.errors[0]);
      m.game.stop();
      // 방식이 없는 화면 (회귀)
      const n = manual(cur, null); frames(n, 3); n.X.mouse.tile = { x: 4, y: 1 }; frames(n, 2); ok(!n.errors.length, '방식 없는 대전 화면 오류 없음', n.errors[0]); n.game.stop();
    } catch (e) { threw = e; }
    ok(!threw, '그리기 중 예외 없음', threw && (threw.stack || String(threw)).split('\n').slice(0, 4).join(' | '));
  }

  console.log('\n결과: 통과 ' + pass + ' · 실패 ' + fail);
  if (fail) { console.log('실패한 항목:'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
  process.exit(0);
})().catch(e => { console.error('검증 스크립트가 멈췄다:', e); process.exit(2); });
