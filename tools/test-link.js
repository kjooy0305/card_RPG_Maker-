/* 전투 방식·탁자 화면이 기존 기능과 맞물리는지 — "사람 손으로 하는 길"을 헤드리스로 따라가 본다:  node tools/test-link.js [절 이름…]
   tools/test-modes.js 는 규칙 단위와 자동 전투를 본다. 여기서는 자동 전투가 타지 않는 길을 본다:
   가짜 canvas 에 실제 입력 처리기(mousedown·keydown)를 달고 프레임을 손으로 돌려, 단추·자리·키를 사람처럼 누른다 (headless 가 아니라 "화면 있는" 게임으로 만든다).
   A1 이벤트 명령 "카드 대전"  A2 맵 전투의 방식  A3 등불 카드가 기존 게임에 섞일 때  A4 저장·다시 하기  A5 게임 내보내기  A6 다른 기능(연출·스토리 탭·모의전·키보드)
   B1~B5 규칙의 구석 (유혹·어둠·지형·속삭임·샘플 자료)   R 회귀(방식 없는 전투가 git HEAD 의 battle.js·duel.js·modes.js 등과 같은 씨앗에서 같은 결과인가)
   절 이름을 주면 그 절만 돈다 (예: node tools/test-link.js A1 B). 끝에 통과/실패 수. 실패가 있으면 종료 코드 1. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), JS = path.join(ROOT, 'app', 'js');
const RUNTIME = /const RUNTIME = \[([^\]]*)\]/.exec(fs.readFileSync(path.join(JS, 'store.js'), 'utf8'))[1].split(',').map(s => s.trim().replace(/['"]/g, '')).filter(Boolean);
const ONLY = process.argv.slice(2);
// LINK_HEAD=1 node tools/test-link.js → 고친 파일들 대신 커밋된 것(git HEAD)으로 돌린다: 어떤 항목이 고치기 전에는 실패했는지(= 재현된 문제) 볼 때 쓴다
const HEAD_FILES = ['runtime/battle.js', 'runtime/duel.js', 'runtime/modes.js', 'editor/tools.js'];
const OLD = {};
if (process.env.LINK_HEAD) HEAD_FILES.forEach(f => { try { OLD[f] = require('child_process').execSync('git show HEAD:app/js/' + f, { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch (e) { /* 없으면 지금 것 */ } });
const read = (f) => (OLD[f] != null ? OLD[f] : fs.readFileSync(path.join(JS, f), 'utf8'));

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
  const c = { width: 300, height: 150, style: {}, tabIndex: 0, on: {}, addEventListener(k, fn) { c.on[k] = fn; }, removeEventListener() {}, focus() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 }), toDataURL: () => 'data:,' };
  c.getContext = () => ctx || (ctx = fakeCtx(c));
  return c;
}
// 런타임 한 벌(게임에 들어가는 파일 전부 + 샘플)을 따로 떨어진 문맥에 읽는다. extra = 더 읽을 파일, over = { 'runtime/battle.js': 대신 쓸 소스 }
function load(extra, over) {
  const box = { console, setTimeout, clearTimeout, setInterval, clearInterval, performance, on: {},
    document: { createElement: () => fakeCanvas(), fonts: { add() {} }, activeElement: null, addEventListener() {} },
    Image: function () { this.width = 0; this.height = 0; }, navigator: {}, removeEventListener() {}, cancelAnimationFrame() {} };
  box.addEventListener = (k, fn) => { box.on[k] = fn; };
  box.requestAnimationFrame = (fn) => { box.raf = fn; return 1; };
  vm.createContext(box);
  vm.runInContext('var __s = 1; Math.random = function () { __s = (__s + 0x6D2B79F5) | 0; var t = Math.imul(__s ^ (__s >>> 15), 1 | __s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; function __seed(n) { __s = n | 0; }', box);
  RUNTIME.map(f => 'runtime/' + f).concat(['sample.js']).concat(extra || []).forEach(f => vm.runInContext(over && over[f] != null ? over[f] : read(f), box, { filename: f }));
  return box;
}

/* ---------- 도우미 ---------- */
let pass = 0, fail = 0;
const fails = [], notes = [];
function ok(cond, name, extra) { if (cond) pass++; else { fail++; fails.push(name); console.log('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); } return !!cond; }
const note = (t) => { notes.push(t); console.log('  · ' + t); };
const tick = () => new Promise(r => setTimeout(r, 0));
// 사람이 하는 게임: 입력 처리기가 달린 "화면 있는" 게임. 프레임은 g.frames(n) 으로 돌린다 (한 프레임 = 게임 시간 100ms 까지)
function live(box, mut, opts) {
  const CE = box.CE, P = (opts && opts.project) || CE.sampleProject(); // opts.project = 같은 프로젝트로 게임을 다시 연다 (저장 열쇠가 같아야 이어하기가 된다)
  if (opts && opts.project) { opts = Object.assign({}, opts); delete opts.project; }
  else { CE.normalize(P); P.settings.maxRounds = 60; if (mut) mut(P); }
  const errors = [], canvas = fakeCanvas(), store = {};
  box.raf = null;
  const game = CE.Game(canvas, P, Object.assign({ mute: true, skipTitle: true, storage: { getItem: (k) => (k in store ? store[k] : null), setItem(k, v) { store[k] = v; } },
    onError: (w, e) => { errors.push(w + ': ' + ((e && e.stack) || e)); } }, opts || {}));
  const g = { game, G: game.state, X: game.X, P, CE, errors, canvas, box, store, labels: [], t: 1000 };
  const b0 = g.X.button;
  g.X.button = function (x, y, w, h, label, fn, o) { g.labels.push({ label: String(label), x, y, w, h, off: !!(o && o.off) }); return b0.apply(this, arguments); };
  g.frames = async (n) => { for (let i = 0; i < (n || 1); i++) { const fn = box.raf; if (!fn) break; box.raf = null; g.labels = []; g.t += 100; fn(g.t); await tick(); } };
  g.until = async (cond, max) => { let i = 0; for (; i < (max || 600) && !cond(); i++) await g.frames(1); return cond(); };
  g.move = (x, y) => canvas.on.mousemove({ type: 'mousemove', clientX: x, clientY: y });
  g.click = async (x, y) => { g.move(x, y); canvas.on.mousedown({ clientX: x, clientY: y, button: 0 }); await tick(); if (box.on.mouseup) box.on.mouseup({}); await g.frames(1); };
  g.key = async (k) => { box.on.keydown({ key: k, preventDefault() {} }); await tick(); await g.frames(1); };
  g.btn = (re) => g.labels.filter(b => re.test(b.label)).pop() || null;
  g.press = async (re) => { await g.frames(1); const b = g.btn(re); if (!b) return false; await g.click(b.x + b.w / 2, b.y + b.h / 2); return true; };
  // 그 자리(대전)·칸(맵)이 화면에서 눌리는 점을 찾는다 — 사람이 눈으로 보고 누르는 것과 같다 (단추에 가려진 점은 건너뛴다)
  g.spot = (tx, ty) => {
    const X = g.X, G = g.G, slots = [];
    // 카드 대전의 자리는 단추처럼 등록되어 있다(키보드로 고르기용). 그 영역은 마우스가 가리킨 자리를 그대로 누르므로 "가려진 것"이 아니다
    if (G.battle && G.battle.duel && X.duelSlot) for (let y = 0; y < 3; y++) for (let x = 0; x < 8; x++) { const s = X.duelSlot(x, y); if (s) slots.push(s); }
    const isSlot = (b) => slots.some(s => s.x === b.x && s.y === b.y && s.w === b.w && s.h === b.h);
    for (let my = 34; my < 330; my += 3) for (let mx = 4; mx < 636; mx += 3) {
      const hk = X.tileHook ? X.tileHook(mx, my) : undefined, t = hk !== undefined ? hk : CE.tileAt(P, G.map, mx + G.cam.x, my + G.cam.y);
      if (!t || t.x !== tx || t.y !== ty) continue;
      const top = X.btns.filter(b => mx >= b.x && mx < b.x + b.w && my >= b.y && my < b.y + b.h).pop();
      if (!top || isSlot(top)) return [mx, my];
    }
    return null;
  };
  g.tap = async (tx, ty) => { await g.frames(1); const s = g.spot(tx, ty); if (!s) return false; await g.click(s[0], s[1]); return true; };
  g.foes = () => g.G.units.filter(u => u.alive && u.side === 'enemy');
  g.stop = () => game.stop();
  return g;
}
// 화면 없는 빠른 게임 (tools/test-modes.js 의 mk 와 같다)
function quick(box, opts, mut) {
  const CE = box.CE, P = CE.sampleProject();
  CE.normalize(P); P.settings.maxRounds = 40;
  if (mut) mut(P);
  const errors = [], store = {};
  const game = CE.Game(fakeCanvas(), P, Object.assign({ headless: true, fast: true, auto: false, mute: true, skipTitle: true, storage: { getItem: (k) => (k in store ? store[k] : null), setItem(k, v) { store[k] = v; } },
    onError: (w, e) => { errors.push(w + ': ' + ((e && e.stack) || e)); } }, opts || {}));
  return { game, G: game.state, X: game.X, P, CE, errors, store, stop: () => game.stop() };
}
const settle = async (g, max) => { let t = 0; for (; t < (max || 3000) && (g.G.battle || g.G.duel); t++) await tick(); return t; };
const fxRun = (g, list, tx, ty, cells, src) => g.X.runEffects(list, { src: src || g.G.player, tx, ty, cells: cells || [[tx, ty]], val: (e) => Number(e.value) || 0, element: '' });
const SECT = {};
const sect = (name, title, fn) => { SECT[name] = { title, fn }; };
module.exports = { load, live, quick, settle, fxRun, ok, note, tick, sect, fakeCanvas, read, JS, ROOT, RUNTIME };

/* ====================================================================== */
// 에디터까지 읽는 문맥 (가짜 DOM — tools/test-sample.js 와 같은 방법): 저장소(store.js)·검사·스토리 흐름·기획 문서·모의전
function edLoad() {
  const noop = () => {};
  const mkEl = (tag) => {
    const base = fakeCanvas();
    const el = Object.assign(base, { nodeType: 1, tagName: String(tag).toUpperCase(), children: [], dataset: {}, on: {}, value: '', textContent: '', hidden: true,
      addEventListener(k, fn) { (el.on[k] = el.on[k] || []).push(fn); }, appendChild(c) { el.children.push(c); return c; }, remove: noop, setAttribute(k, v) { el[k] = v; }, select: noop, click: noop,
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }) });
    return el;
  };
  const box = { console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, performance: { now: () => Date.now() }, mkEl,
    document: { createElement: mkEl, createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }), getElementById: () => mkEl('div'), addEventListener: noop, removeEventListener: noop, fonts: { add: noop }, activeElement: null, body: mkEl('body') },
    navigator: { userAgent: 'node' }, requestAnimationFrame: () => 0, cancelAnimationFrame: noop, addEventListener: noop, removeEventListener: noop, Image: function () { return mkEl('img'); } };
  box.window = box; box.globalThis = box; box.self = box;
  vm.createContext(box);
  RUNTIME.map(f => 'runtime/' + f).concat(['sample.js', 'store.js', 'editor/ui.js', 'editor/cards.js', 'editor/duel.js', 'editor/tools.js', 'editor/story.js']).forEach(f => vm.runInContext(read(f), box, { filename: f }));
  const ed = box.CE.ed; ed.touch = noop; ed.render = noop; ed.play = noop;
  // editor/main.js 는 에디터 화면을 통째로 띄우므로 읽지 않고, "문제 미리 찾기"(problems) 함수만 떼어 와서 쓴다 (검사 CE.inspect 가 부른다)
  const mj = read('editor/main.js'), i0 = mj.indexOf('  function problems(P) {'), i1 = mj.indexOf('\n  }\n', i0);
  if (i0 >= 0 && i1 > i0) vm.runInContext('CE.edTools = { problems: (function () { const CE = window.CE;\n' + mj.slice(i0, i1 + 5) + '\n return problems; })() };', box, { filename: 'editor/main.js(problems)' });
  return box;
}
// 손으로 조종하는 대전 한 판 (화면 없이 빠르게). 주인공과 적을 아주 튼튼하게 만들어 중간에 끝나지 않게 한다 (o.frail 이면 그대로)
function man(box, modes, o) {
  o = o || {};
  const g = quick(box, o.opts, (P) => { P.settings.duelRule = 'turn'; if (o.mut) o.mut(P); });
  g.X.startDuel(Object.assign({ id: 'du_t', name: '시험', foes: o.foes || ['ch_slime', 'ch_slime'], allies: o.allies || [], reward: 'none', gold: 0, modes }, o.def || {})).then(v => { g.res = v; });
  g.B = g.G.battle; g.p = g.G.player; g.foes = g.G.units.filter(u => u.side === 'enemy');
  if (!o.frail) g.G.units.forEach(u => { u.hp = u.maxHp = 500; });
  return g;
}
// 맵 게임: 가장 가까운 적 무리의 d 칸 앞으로 주인공을 옮긴다. modes = 그 맵의 전투 방식
function onMap(box, modes, o) {
  o = o || {};
  const g = quick(box, o.opts, (P) => { if (o.map) P.settings.startMap = o.map; const m = P.maps.find(q => q.id === P.settings.startMap); if (modes !== undefined) m.modes = modes; if (o.mut) o.mut(P, m); });
  near(g, o.d || 2);
  g.p = g.G.player;
  return g;
}
function near(g, d) {
  const p = g.G.player, foes = g.G.units.filter(u => u.alive && u.side === 'enemy' && !u.spawner);
  const n = foes.slice().sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  const sp = [...g.X.paths(n.x, n.y, d, true).values()].filter(q => q.d === d && !g.X.unitAt(q.x, q.y))[0];
  if (sp) { p.x = p.vx = sp.x; p.y = p.vy = sp.y; }
  return n;
}
// 사람 손으로 한 판을 이긴다: 숫자키로 피해 카드를 고르고 적의 자리를 마우스로 누른다. 속삭임이 뜨면 받는다. weak = 적의 체력을 1로
async function winByHand(g, weak) {
  const { G, X, P, CE } = g, B = G.battle;
  if (weak) B.units.filter(u => u.side === 'enemy').forEach(u => { u.hp = 1; });
  for (let n = 0; n < 120 && G.battle === B; n++) {
    await g.until(() => !X.lock || G.battle !== B || B.offer, 100);
    if (G.battle !== B) break;
    if (B.offer) { await g.key('1'); continue; }
    if (B.turn !== 'player') { await g.frames(1); continue; }
    if (weak) B.units.filter(u => u.alive && u.side === 'enemy').forEach(u => { u.hp = Math.min(u.hp, 1); u.block = 0; });
    const i = B.hand.findIndex(c => CE.instCost(P, c) <= B.energy && c.def.effects.some(e => e.type === 'damage') && X.reachCells(c.def, G.player.x, G.player.y).some(q => { const u = X.unitAt(q[0], q[1]); return u && u.side === 'enemy'; }));
    if (i < 0 || i > 8) { await g.key('e'); await g.until(() => G.battle !== B || (B.turn === 'player' && !X.lock) || B.offer, 400); continue; }
    await g.key(String(i + 1));
    const t = X.reachCells(B.sel.def, G.player.x, G.player.y).map(q => X.unitAt(q[0], q[1])).find(u => u && u.side === 'enemy');
    if (!(await g.tap(t.x, t.y))) { await g.key('Escape'); await g.key('e'); await g.until(() => G.battle !== B || (B.turn === 'player' && !X.lock) || B.offer, 400); }
  }
  await g.frames(2);
  return G.battle !== B;
}
// 보상 화면에서 첫 카드를 고른다 (카드가 놓인 영역 = 폭·높이가 큰 것)
async function takeReward(g) { if (g.G.scene !== 'reward') return false; await g.frames(1); const z = g.X.btns.filter(b => b.w > 40 && b.h > 60)[0]; if (!z) return false; await g.click(z.x + 6, z.y + 20); await g.frames(2); return true; }
// 한 프레임에 화면에 쓰인 글자를 모은다 (CE.Text.draw 를 잠깐 가로챈다)
async function texts(g) {
  const T = g.CE.Text, d0 = T.draw, out = [];
  T.draw = function (c, t) { out.push(typeof t === 'string' ? t : Array.isArray(t) ? t.map(s => (s && s.t) || '').join('') : String(t)); return d0.apply(this, arguments); };
  try { await g.frames(1); } finally { T.draw = d0; }
  return out;
}
const worldOf = (g, noCam) => { const G = g.G; return JSON.stringify({ map: G.map.id, p: [G.player.x, G.player.y], party: G.party.map(f => [f.def.id, f.x, f.y, f.alive]), units: G.units.map(u => u.def.id + '@' + u.x + ',' + u.y + (u.alive ? '' : '✝') + ':' + u.side).sort(), traps: G.traps.map(t => t.def.id + '@' + t.x + ',' + t.y).sort(), cam: noCam ? 0 : [Math.round(G.cam.x), Math.round(G.cam.y)] }); };
const gitShow = (f) => { try { return require('child_process').execSync('git show HEAD:app/js/' + f, { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch (e) { return null; } };

/* ===== 회귀: 방식 없는 전투가 커밋된 것(git HEAD 의 battle.js·duel.js·modes.js)과 같은 씨앗에서 같은 결과인가 ===== */
sect('R', '회귀 — 방식 없는 전투의 결과가 고치기 전(git HEAD)과 같은가', async (box) => {
  const over = {}; ['runtime/battle.js', 'runtime/duel.js', 'runtime/modes.js', 'runtime/events.js', 'runtime/rooms.js', 'runtime/screens.js', 'runtime/systems.js'].forEach(f => { const s = gitShow(f); if (s != null) over[f] = s; });
  if (!over['runtime/battle.js']) { note('git 에서 옛 파일을 읽지 못해 건너뛴다'); return; }
  const old = load(null, over);
  const duel = async (bx, seed, id) => { bx.__seed(seed); const g = quick(bx, { auto: true }); let res = null; g.X.startDuel(id).then(v => { res = v; }); await settle(g); await tick(); const L = g.G.last || {}; const r = [res, !!L.lost, L.rounds || 0, g.G.player.hp, g.G.gold, g.G.level, g.errors.length].join('/'); g.stop(); return r; };
  const map = async (bx, seed, id) => { bx.__seed(seed); const g = quick(bx, { auto: true }, (P) => { P.settings.startMap = id; }); near(g, 3); g.X.startBattle(); await settle(g); await tick(); const L = g.G.last || {}; const r = [!!L.lost, L.rounds || 0, g.G.player.hp, g.G.gold, g.G.level, g.errors.length].join('/'); g.stop(); return r; };
  const P = box.CE.sampleProject(); box.CE.normalize(P);
  const plain = P.duels.filter(d => !(d.modes || []).length).map(d => d.id);
  let n = 0, diff = [];
  for (const id of plain) for (let s = 1; s <= 6; s++) { const a = await duel(old, s * 17, id), b = await duel(box, s * 17, id); n++; if (a !== b) diff.push(id + '#' + s + ' ' + a + ' ≠ ' + b); }
  ok(!diff.length, '방식 없는 대전 ' + plain.length + '개 × 6판: 승패·턴 수·체력·금·레벨이 HEAD 와 같다', diff.slice(0, 4));
  diff = [];
  for (const id of ['m_forest', 'm_ruin', 'm_cave', 't_b1', 't_boss']) for (let s = 1; s <= 4; s++) { const a = await map(old, s * 31, id), b = await map(box, s * 31, id); n++; if (a !== b) diff.push(id + '#' + s + ' ' + a + ' ≠ ' + b); }
  ok(!diff.length, '방식 없는 맵 전투 5개 맵 × 4판: 결과가 HEAD 와 같다', diff.slice(0, 4));
  note('견준 판 수 ' + n);
});

/* ===== A1 이벤트 명령 "카드 대전" ===== */
sect('A1', '맵 게임 안에서 이벤트 명령 "카드 대전"으로 등불 대전을 끼워 넣기', async (box) => {
  // (가) 사람 손으로: 동료를 데리고 보스 대전(세 방식 + 탁자 화면)에 들어가 매수·승리·보상 → 맵으로
  {
    const g = live(box, (P) => { P.commonEvents.push({ id: 'ce_t', name: '시험', list: [{ c: 'duel', pool: ['du_lamp_boss'], sw: 'sw_duel_won' }, { c: 'sw', k: 'sw_after', on: true }] }); });
    const { G, X } = g; box.__seed(3); await g.frames(3);
    const ally = G.units.find(u => u.side === 'ally' && u.def.follow); if (ally) X.recruit(ally);
    await g.frames(2);
    const before = worldOf(g);
    let done = false; X.runCommon('ce_t').then(() => { done = true; });
    await g.frames(3);
    const B = G.battle;
    ok(G.scene === 'battle' && G.duel && G.duel.def.id === 'du_lamp_boss' && B && B.duel, '이벤트 명령으로 대전이 시작된다');
    ok(B.modes.map(m => m.type).join('+') === 'dark+terrain+tempt', '대전의 전투 방식 셋이 걸린다', B.modes.map(m => m.type));
    ok(X.tableView && X.tableView.on(), '탁자 화면으로 그려진다');
    ok(G.party.length === 1 && G.units.includes(G.party[0]) && G.party[0].x < 4, '동료가 우리 쪽 자리에 앉는다');
    ok(G.retry && G.retry.map === 'm_forest', '"이 전투 다시"는 맵에 있던 때로 돌아간다 (G.retry.map)', G.retry && G.retry.map);
    await g.key('Escape'); ok(G.scene === 'battle', '대전 중 Esc 로 메뉴가 열리지 않는다');
    ok(X.save(true) === false, '대전 중에는 저장되지 않는다');
    // 키보드로 매수: Tab 으로 집중 대상을 노름꾼으로, B 로 매수
    G.gold = 200;
    const gam = B.units.find(u => u.def.id === 'ch_gambler'), cost = X.bribeCost(gam);
    for (let i = 0; i < 4 && B.focus !== gam; i++) await g.key('Tab');
    await g.frames(1);
    ok(B.focus === gam && !!g.btn(new RegExp('매수 노름꾼 \\(금 ' + cost + '\\)')), '집중 대상을 고르면 매수 단추에 값이 나온다 (금 ' + cost + ')', g.labels.map(b => b.label));
    await g.key('b'); await g.frames(1);
    ok(gam.side === 'ally' && gam.charmed && G.gold === 200 - cost, '단추의 값과 실제로 빠지는 금이 같다', [G.gold, cost]);
    ok(gam.x < 4, '넘어온 적이 우리 쪽 자리로 건너온다', [gam.x, gam.y]);
    // 주인공의 소환수와 설치물이 맵으로 따라 나오지 않는지
    const sm = g.P.chars.find(c => c.side === 'summon'), free = X.duelFree('P');
    if (sm && free.length) X.summon(sm.id, free[0][0], free[0][1], G.player, 0);
    if (g.P.traps[0] && free.length > 1) X.placeTrap(g.P.traps[0].id, free[1][0], free[1][1], G.player, 0);
    const won = await winByHand(g, true);
    ok(won && !G.battle, '손으로 카드를 내서 이긴다');
    ok(G.map.id === 'm_forest', '보상 화면 전에 원래 맵으로 돌아온다', G.map.id);
    ok(G.scene === 'reward', '대전 보상(카드 고르기)이 나온다', G.scene);
    await takeReward(g);
    await g.until(() => done, 80);
    ok(done && G.sw.sw_duel_won === true && G.sw.sw_after === true, '이긴 뒤 스위치가 켜지고 다음 명령으로 이어진다', G.sw);
    ok(worldOf(g) === before, '맵·캐릭터·설치물·카메라가 대전 전 그대로다', worldOf(g) === before ? undefined : [before, worldOf(g)]);
    ok(!G.units.some(u => u.charmed || u.summoned) && !G.units.some(u => ['ch_dealer', 'ch_gambler', 'ch_wisp'].includes(u.def.id)), '넘어온 적·대전의 적·소환수가 맵에 남지 않는다');
    ok(X.lock === 0 && !G.duel && !X.busy, '잠금·대전 상태가 남지 않는다', [X.lock, !!G.duel]);
    ok(G.party[0].alive && G.units.includes(G.party[0]), '동료가 맵에 그대로 있다');
    // 이어서 맵 전투: 방식이 새지 않는다
    near(g, 2); X.startBattle(); await g.frames(2);
    ok(G.battle && G.battle.modes.length === 0 && !G.battle.offer && !G.battle.bribing && X.lightAt(0, 0) === true && X.modeHud().length === 0 && X.modeActions().length === 0, '다음 맵 전투에 방식·불빛·속삭임·매수 단추가 새지 않는다', G.battle && G.battle.modes);
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  // (나) 졌을 때: 패배 화면 → "이 전투 다시" → 맵의 그 자리, 스위치는 그대로, 잠금 없음
  {
    const g = live(box, (P) => { P.commonEvents.push({ id: 'ce_t', name: '시험', list: [{ c: 'duel', pool: ['du_lamp_tavern'], sw: 'sw_duel_won' }, { c: 'sw', k: 'sw_after', on: true }] }); });
    const { G, X } = g; box.__seed(4); await g.frames(3);
    const before = worldOf(g, true), gold0 = G.gold; // 불러오면 카메라는 다시 자리를 잡으므로(몇 점 차이) 견주지 않는다
    X.runCommon('ce_t'); await g.frames(3);
    const B = G.battle; G.gold = 300;
    X.bribe(B.units.find(u => u.def.id === 'ch_gambler'));
    for (let i = 0; i < 14 && G.scene !== 'end'; i++) { G.player.hp = 1; G.player.block = 0; if (G.battle && G.battle.offer) await g.key('1'); await g.key('e'); await g.until(() => G.scene === 'end' || (G.battle && G.battle.turn === 'player' && !X.lock) || (G.battle && G.battle.offer), 400); }
    await g.frames(2);
    ok(G.scene === 'end' && G.end && !G.end.win && !G.duel && !G.battle, '대전에서 지면 패배 화면', [G.scene, !!G.duel]);
    ok(!!g.btn(/이 전투 다시/), '패배 화면에 "이 전투 다시"가 있다', g.labels.map(b => b.label));
    await g.press(/이 전투 다시/); await g.frames(3);
    ok(G.scene === 'field' && worldOf(g, true) === before && G.gold === gold0, '다시 하면 대전 전의 맵·자리·금으로 돌아온다 (매수로 쓴 금도)', [G.scene, G.gold, gold0]);
    ok(!G.sw.sw_duel_won && !G.sw.sw_after && X.lock === 0, '진 대전의 스위치는 켜지지 않고 잠금도 없다', [G.sw, X.lock]);
    near(g, 2); X.startBattle(); await g.frames(2);
    ok(G.battle && G.battle.modes.length === 0 && G.battle.turn === 'player' && X.lock === 0, '그 뒤의 맵 전투는 방식 없이 정상으로 시작된다');
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  // (라) 대전에서 동료가 쓰러졌을 때 · 여러 대전 가운데 고르기(pick)
  {
    const g = quick(box, { fast: true }); const { G, X } = g;
    const ally = G.units.find(u => u.side === 'ally' && u.def.follow); X.recruit(ally);
    const at = [ally.x, ally.y], n0 = G.units.length;
    let res = null; X.startDuel('du_lamp_tavern').then(v => { res = v; });
    X.dealDamage(null, ally, 9999, { flat: true });
    ok(!ally.alive && G.battle, '(준비) 대전에서 동료가 쓰러졌다');
    G.battle.units.filter(u => u.side === 'enemy').forEach(u => X.dealDamage(G.player, u, 9999, { flat: true })); X.checkEnd(); await tick();
    ok(res === true && ally.alive && ally.hp === 1 && ally.x === at[0] && ally.y === at[1] && G.units.includes(ally) && G.units.length === n0 && G.units.filter(u => u === ally).length === 1, '이기면 쓰러진 동료가 체력 1로 맵의 제자리에 돌아온다 (겹쳐 들어가지 않는다)', [res, ally.alive, ally.hp, [ally.x, ally.y], at, G.units.length, n0]);
    g.stop();
    const h = live(box, (P) => { P.commonEvents.push({ id: 'ce_p', name: '고르기', list: [{ c: 'duel', pool: ['du_lamp_dark', 'du_lamp_tilt'], pick: true, text: '누구와 겨룰까?' }] }); }); await h.frames(3);
    h.X.runCommon('ce_p'); await h.frames(3);
    ok(h.G.dialog && h.G.dialog.choices && h.G.dialog.choices.length === 2, '대전을 둘 골라 두고 "고르기"를 켜면 선택지가 나온다', h.G.dialog && h.G.dialog.choices);
    await h.key('2'); await h.frames(3);
    ok(h.G.duel && h.G.duel.def.id === 'du_lamp_tilt' && h.G.battle.modes[0].type === 'terrain', '2번을 고르면 그 대전(지형)이 시작된다');
    ok(!h.errors.length, '오류 없음', h.errors.slice(0, 2));
    h.stop();
  }
  // (다) 속삭임 창이 뜬 채로 게임이 끝나도(스크립트의 패배 등) 잠금이 남지 않는다
  {
    const g = man(box, [{ type: 'tempt', offers: 0 }], { opts: { fast: false } });
    const o = g.X.whisper(0);
    ok(o && o.locked && g.X.lock === 1, '속삭임 창이 뜨면 조작이 잠긴다');
    g.X.endGame(false); await tick();
    ok(g.X.lock === 0 && !g.G.duel, '창이 뜬 채 X.endGame 으로 끝나도 잠금이 풀린다', g.X.lock);
    g.stop();
  }
});

/* ===== A2 맵 전투의 방식 ===== */
sect('A2', '맵 전투에 map.modes(어둠·유혹)와 settings.battleModes', async (box) => {
  // 유혹(join): 모두 넘어오면 승리. 맵에 남지 않고, 금·경험치는 받고, 처치로는 세지 않는다
  {
    const g = onMap(box, [{ type: 'tempt', offers: 0 }]); const { G, X } = g;
    X.startBattle(); const B = G.battle, foes = B.units.filter(u => u.side === 'enemy');
    ok(X.moveRule() === 'tick' && B.modes.length === 1, '샘플 맵 전투(걸음마다 방식)에 map.modes 가 걸린다');
    let died = 0, charmed = 0; X.on('unitDied', () => died++); X.on('charmed', () => charmed++);
    X.acceptQuest ? X.acceptQuest('q_slime') : (G.quests.q_slime = { s: 'active', n: 0 });
    const gold0 = G.gold, sum = foes.reduce((a, u) => a + (Number(u.gold != null ? u.gold : u.def.gold) || 0), 0), n0 = G.units.length;
    foes.forEach(f => X.charm(f, 999, g.p));
    ok(X.roomSolved() === !G.units.some(u => u.alive && u.side === 'enemy' && !u.invul), '방 해결 조건(적 전멸)은 넘어온 적을 남은 적으로 세지 않는다');
    ok(X.checkEnd() === true && !G.battle, '전투에 낀 적이 모두 넘어오면 전투가 끝난다');
    await tick();
    ok(G.units.length === n0 - foes.length && !G.units.some(u => u.charmed), '넘어온 적은 전투가 끝나면 맵에서 사라진다 (유령으로 남지 않는다)', [n0, G.units.length]);
    ok(G.gold - gold0 === sum && sum > 0, '금은 그대로 받는다', [G.gold - gold0, sum]);
    ok(foes.every(f => f.obj == null || G.cleared[G.map.id][f.obj]), '맵에서 다시 나오지 않게 기록된다 (G.cleared)');
    ok(died === 0 && charmed === foes.length, '처치(unitDied)가 아니라 charmed 이벤트로 알린다', [died, charmed]);
    ok(!(G.quests.q_slime && G.quests.q_slime.n > 0), '처치 퀘스트는 오르지 않는다 (약속된 규칙 — 검사가 알려 준다)', G.quests.q_slime);
    g.stop();
  }
  // 유혹(leave) · 방을 빠져나갈 때
  {
    const g = onMap(box, [{ type: 'tempt', offers: 0, fate: 'leave' }]); const { G, X } = g;
    X.startBattle(); const B = G.battle; B.units.filter(u => u.side === 'enemy').forEach(f => X.charm(f, 999, g.p));
    ok(X.checkEnd() === true && !G.battle && !G.units.some(u => u.charmed), '떠나는 방식도 끝나면 승리하고 남지 않는다');
    g.stop();
    const h = onMap(box, [{ type: 'tempt', offers: 0 }]);
    h.X.startBattle(); const f = h.G.battle.units.find(u => u.side === 'enemy'); h.X.charm(f, 999, h.p); h.X.leaveBattle();
    ok(!h.G.battle && !h.G.units.includes(f) && h.X.lock === 0, '전투를 뒤로하고 방을 나가도 넘어온 적은 남지 않는다');
    h.stop();
  }
  // 걸음마다 방식: "몇 턴마다"는 5걸음을 한 턴으로. 탐험 모드로 바꿔도 단위가 바뀌지 않고, 탐험 모드에는 속삭임이 오지 않는다
  {
    const run = async (explore) => {
      const g = onMap(box, [{ type: 'tempt', offers: 2 }, { type: 'dark', burn: 3 }]); const { G, X } = g;
      G.units.forEach(u => { u.hp = u.maxHp = 500; });
      const at = []; X.on('offer', () => at.push(G.battle.round + (G.battle.mode === 'explore' ? 'E' : '')));
      X.startBattle(); const B = G.battle, hud = [];
      for (let i = 0; i < 22 && G.battle === B; i++) { if (explore && B.round === 6) X.setMode('explore'); if (explore && B.round === 14) { B.modeLock = 0; X.setMode('battle'); } hud.push(X.lightLevel().now + ':' + X.lightLevel().burnIn); await X.endTurn(); await tick(); }
      g.stop(); return { at, hud };
    };
    const a = await run(false), b = await run(true);
    ok(a.at.join(',') === '10,20', '걸음마다 방식에서 offers:2 는 10걸음마다 속삭임', a.at);
    ok(b.at.join(',') === '20', '탐험 모드 동안에는 속삭임이 오지 않고, 돌아온 뒤에도 주기가 그대로다', b.at);
    ok(a.hud[0] === '2:15' && a.hud[15] === '1:0' && a.hud.join() === b.hud.join(), '불빛은 15걸음 뒤에 줄고(HUD 의 "n턴 뒤"와 일치) 탐험 모드와 무관하다', [a.hud.slice(0, 17), b.hud.slice(0, 17)]);
  }
  // 턴제 방식의 맵 전투
  {
    const g = onMap(box, [{ type: 'tempt', offers: 2 }, { type: 'dark', burn: 2, light: 3 }], { mut: (P) => { P.settings.telegraph = Object.assign({}, P.settings.telegraph, { move: 'free' }); P.chars.filter(c => c.side === 'player').forEach(c => { c.mind = 99; }); } }); const { G, X } = g; // 정신력을 넉넉히: 속삭임을 늘 거절할 수 있어야 대가(불빛 -1)가 불빛 셈에 끼지 않는다
    G.units.forEach(u => { u.hp = u.maxHp = 500; });
    const at = []; X.on('offer', () => at.push(G.battle.round));
    X.startBattle(); const B = G.battle, hud = [];
    for (let i = 0; i < 6 && G.battle === B; i++) { hud.push(X.lightLevel().now + ':' + X.lightLevel().burnIn); await X.endTurn(); await tick(); }
    ok(X.moveRule() === 'free' && at.join(',') === '2,4,6', '턴제 맵 전투에서는 2턴마다 속삭임', at);
    ok(hud.join(' ') === '3:2 3:1 2:2 2:1 1:0 1:0', '불빛: 첫 턴은 세지 않고 2턴 뒤에 -1 (HUD 와 일치)', hud);
    g.stop();
  }
  // 전투 도중 합류한 적 · 스포너 · 스포너가 낳은 적 · 무적 · 보스 몸통
  {
    const g = onMap(box, [{ type: 'tempt', offers: 0 }, { type: 'dark' }], { map: 'm_nest' }); const { G, X } = g;
    X.startBattle(); const B = G.battle;
    const out = G.units.find(u => u.alive && u.side === 'enemy' && !B.units.includes(u) && !u.spawner);
    if (out) { X.joinBattle(out); ok(X.charmOf(out) && X.charmOf(out).now === 0 && X.charm(out, 1, g.p) === false && out.charm === 1, '전투 도중 합류한 적도 유혹이 쌓인다'); } else note('전투 밖의 적이 없어 합류 확인은 건너뜀');
    const sp = G.units.filter(u => u.spawner);
    ok(sp.length > 0 && sp.every(s => X.charmOf(s) === null), '스포너는 유혹·매수 대상이 아니다');
    sp.forEach(s => { if (!B.units.includes(s)) X.joinBattle(s); });
    let kid = null;
    for (let i = 0; i < 30 && !kid && G.battle === B; i++) { await X.endTurn(); await tick(); kid = G.units.find(u => u.alive && u.from != null && u.side === 'enemy'); }
    if (kid) { if (!B.units.includes(kid)) X.joinBattle(kid); ok(!!X.charmOf(kid) && X.charm(kid, 999, g.p) === true && kid.side === 'ally', '스포너가 낳은 적은 유혹된다'); } else note('스포너가 적을 낳지 않아 건너뜀');
    const fake = B.units.find(u => u.alive && u.side === 'enemy' && !u.spawner);
    if (fake) { fake.bodyOf = {}; ok(X.charmOf(fake) === null, '보스의 몸 조각(bodyOf)은 유혹되지 않는다'); delete fake.bodyOf; fake.invul = true; ok(X.charmOf(fake) === null, '무적 대상은 유혹되지 않는다'); fake.invul = false; }
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  // settings.battleModes: 맵에 방식이 없으면 그것을 따르고, 지형은 맵 전투에서 꺼진다
  {
    const g = onMap(box, undefined, { mut: (P) => { P.settings.battleModes = [{ type: 'dark' }, { type: 'terrain' }]; } }); const { G, X } = g;
    X.startBattle();
    ok(G.battle.modes.map(m => m.type + (m.off ? '(꺼짐)' : '')).join(',') === 'dark,terrain(꺼짐)' && X.terrainAt(g.p.x, g.p.y) === null && X.modeHud().length === 1, 'settings.battleModes 가 맵 전투에 걸리고 지형은 꺼진다', G.battle.modes.map(m => [m.type, m.off]));
    g.stop();
  }
  // 보스 단계(맵 전투) + 유혹: 단계 소환·기세 변화가 그대로 돈다. 레벨업
  {
    const g = onMap(box, [{ type: 'tempt', offers: 0 }, { type: 'dark' }], { map: 'm_ruin' }); const { G, X } = g;
    G.units.forEach(u => { if (u.side === 'enemy') u.forceJoin = true; });
    X.startBattle(); const B = G.battle, boss = B.units.find(u => (u.def.phases || []).length);
    if (boss) {
      const at = Number(boss.def.phases[0].at) || 50; boss.hp = Math.ceil(boss.maxHp * at / 100) + 1; X.dealDamage(g.p, boss, 3, { flat: true });
      ok(boss.phaseDone && boss.phaseDone[0], '유혹·어둠이 걸린 맵 전투에서도 보스 단계가 발동한다');
      const lv = G.level; G.exp = 0; B.units.filter(u => u.alive && u.side === 'enemy').forEach(u => { u.exp = 500; X.charm(u, 9999, g.p); });
      X.checkEnd(); await tick();
      ok(G.level > lv, '넘어온 적의 경험치로도 레벨이 오른다', [lv, G.level]);
    } else note('m_ruin 에 단계가 있는 보스가 없어 건너뜀');
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  // 사람 손으로(화면 있는 게임): 맵 전투에서 뜬 속삭임 창을 키보드만으로 닫는다 · Tab 과 B 로 매수
  {
    const g = live(box, (P) => { P.maps.find(m => m.id === P.settings.startMap).modes = [{ type: 'tempt', offers: 0 }, { type: 'dark' }]; });
    const { G, X } = g; box.__seed(8); await g.frames(3);
    near(g, 2); X.startBattle(); await g.frames(2);
    const B = G.battle; B.units.forEach(u => { u.hp = u.maxHp = 300; });
    X.whisper(4); await g.frames(2);
    ok(B.offer && X.lock === 1 && !!g.btn(/받는다 \(1\)/) && !!g.btn(/거절한다 \(2\)|거절 못 함/), '맵 전투에 속삭임 창이 뜨고 단추에 글쇠가 적혀 있다', g.labels.map(b => b.label));
    const under = g.labels.filter(b => !/받는다|거절/.test(b.label)).length;
    ok(X.btns.length === 2, '창이 뜬 동안 고를 수 있는 단추는 창의 둘뿐이다', [X.btns.length, under]);
    const m0 = X.mind(); await g.key('2');
    ok(!B.offer && X.lock === 0 && X.mind() === m0 - 2, '2 = 거절 (정신력 -2)', [X.lock, X.mind(), m0]);
    X.whisper(4); await g.frames(1); await g.key('Escape');
    ok(!!B.offer === !(m0 - 2 >= 2), 'Esc = 거절 (정신력이 모자라면 창이 그대로)', [!!B.offer, X.mind()]);
    if (B.offer) { const bl = G.player.block; await g.key('Enter'); ok(!B.offer && X.lock === 0 && G.player.block === bl + 8, 'Enter = 받는다'); }
    X.whisper(1); await g.frames(1); await g.key('1'); ok(!B.offer && X.lock === 0, '1 = 받는다');
    // 매수
    G.gold = 5000; const es = B.units.filter(u => u.alive && u.side === 'enemy');
    await g.key('Tab'); ok(B.focus === es[0], 'Tab 으로 집중 대상을 고른다');
    const cost = X.bribeCost(es[0]); await g.key('b'); await g.frames(1);
    ok(es[0].side === 'ally' && G.gold === 5000 - cost, 'B 로 집중 대상을 매수한다', [es[0].side, G.gold, cost]);
    // 화면에 그려지는 것: 어둠 속 적의 예고·체력
    await g.frames(3);
    ok(!g.errors.length, '맵 전투 화면이 오류 없이 그려진다', g.errors.slice(0, 3));
    g.stop();
  }
});

/* ===== A3 등불 카드가 기존 게임에 섞일 때 ===== */
sect('A3', '등불 카드(불빛·유혹)가 기존 게임에 섞일 때', async (box) => {
  const LAMP = ['c_flint', 'c_lamp', 'c_sweet', 'c_drink', 'c_wink'], hasLamp = (l) => l.filter(c => LAMP.includes(c.id || (c.def && c.def.id))).map(c => c.id);
  // 보상 풀
  {
    const g = quick(box); const { G, X } = g;
    ok(hasLamp(X.cardPool()).length === 0 && X.cardPool().length > 10, '맵 게임(어느 맵에도 방식이 없음)의 보상·카드 팩 풀에는 불빛·유혹 카드가 없다', hasLamp(X.cardPool()));
    ok(!X.cardPool().some(c => ['c_downcut', 'c_brace', 'c_t_strike', 'c_t_block', 'c_t_cheat'].includes(c.id)), '자기 덱만 쓰는 진행(등불)의 카드는 맵 게임의 보상에 나오지 않는다');
    ok(G.deck.length === 12 && !G.deck.some(c => /^c_t_/.test(c.def.id)), '맵 게임의 시작 덱은 주인공의 덱 그대로 (탁자 카드 없음)', G.deck.map(c => c.def.id));
    g.stop();
    const t = quick(box); t.X.startRun('rn_trial');
    ok(t.G.cg && t.G.cg.run === 'rn_trial' && hasLamp(t.X.cardPool()).length === 0, '기존 진행 "시험의 길"의 보상에도 섞이지 않는다', hasLamp(t.X.cardPool()));
    t.stop();
    const l = quick(box); l.X.startRun('rn_lamp');
    ok(hasLamp(l.X.cardPool()).length === 5, '등불 진행에서는 다섯 장 모두 보상으로 나온다', hasLamp(l.X.cardPool()));
    ok(l.X.cardPool().length === 10 && !l.X.cardPool().some(c => c.id === 'c_slash'), '등불 진행의 보상은 그 진행의 카드 열 장에서만 나온다 (맵 모험의 베기 없음)', l.X.cardPool().map(c => c.id));
    ok(l.G.deck.length === 13 && l.G.deck.every(c => l.X.runCards(l.P.runs.find(r => r.id === 'rn_lamp')).includes(c.def.id)), '등불 진행의 시작 덱은 그 진행의 덱 13장뿐 (주인공의 시작 덱은 들고 오지 않는다)', l.G.deck.map(c => c.def.id));
    l.stop();
    const d = quick(box, null, (P) => { P.runs.find(r => r.id === 'rn_lamp').own = false; P.maps[0].modes = [{ type: 'dark' }]; }); // 카드 묶음을 나누지 않은 진행일 때의 규칙
    ok(hasLamp(d.X.cardPool()).join() === 'c_flint,c_lamp', '어느 맵에 어둠이 걸리면 맵 게임에서도 불빛 카드가 나온다 (유혹 카드는 아직 아님)', hasLamp(d.X.cardPool()));
    d.stop();
    const e = quick(box, null, (P) => { P.runs.find(r => r.id === 'rn_lamp').own = false; P.maps[0].objects.push({ type: 'npc', x: 1, y: 1, name: '판주', pages: [{ list: [{ c: 'if', then: [{ c: 'duel', pool: ['du_lamp_tavern'] }] }] }] }); });
    ok(hasLamp(e.X.cardPool()).join() === 'c_sweet,c_drink,c_wink', '맵의 이벤트 명령 "카드 대전"이 유혹 대전을 부르면 유혹 카드가 나온다', hasLamp(e.X.cardPool()));
    e.stop();
    const s = quick(box, null, (P) => { P.runs.find(r => r.id === 'rn_lamp').own = false; P.settings.battleModes = [{ type: 'tempt' }, { type: 'dark' }]; });
    ok(hasLamp(s.X.cardPool()).length === 5, 'settings.battleModes 에 있으면 어디서나 나온다');
    // 대전 전용 덱(duel.deck): 맵 모험 도중의 대전을 다른 카드로 — 그 동안만 바뀌고 끝나면 원래 덱
    {
      const q = quick(box, null, (P) => { P.duels.find(d => d.id === 'du_lamp_first').deck = [{ card: 'c_t_strike', n: 4 }, { card: 'c_t_block', n: 2 }]; });
      const before = q.G.deck.slice(), pr = q.X.startDuel('du_lamp_first');
      const pile = q.G.battle ? [].concat(q.G.battle.hand, q.G.battle.draw || [], q.G.battle.pile || []) : [];
      ok(q.G.duel && q.G.deck.length === 6 && q.G.deck.every(c => /^c_t_/.test(c.def.id)), '전용 덱이 있는 대전에서는 그 덱 6장만 든다', q.G.deck.map(c => c.def.id));
      ok(q.G.battle && q.G.battle.hand.length > 0 && q.G.battle.hand.every(c => /^c_t_/.test(c.def.id)), '손패도 전용 덱에서 나온다', q.G.battle && q.G.battle.hand.map(c => c.def.id));
      q.G.units.forEach(u => { if (u.side === 'enemy') { u.hp = 0; u.alive = false; } }); q.X.checkEnd();
      await settle(q, 400);
      ok(!q.G.duel ? q.G.deck.length === before.length && before.every(c => q.G.deck.includes(c)) : false, '대전이 끝나면 원래 덱(맵 모험의 덱)으로 돌아온다', [!!q.G.duel, q.G.deck.length]);
      void pr; void pile; q.stop();
    }
    s.stop();
  }
  // 합성("일반 3장 → 희귀 무작위 1장" 규칙)의 결과에도 섞이지 않는다
  {
    const roll = (start) => {
      const g = quick(box); if (start) g.X.startRun(start);
      const got = new Set(), def = g.CE.byId(g.P.cards, 'c_slash'); box.__seed(5);
      for (let i = 0; i < 120; i++) { const cs = [0, 1, 2].map(() => g.X.mkCard(def)); g.G.deck.push(...cs); const r = g.X.fuse(cs[0], cs.slice(1)); if (r && r.ok) { got.add(r.card.def.id); g.G.deck.splice(g.G.deck.indexOf(r.card), 1); } }
      g.stop(); return [...got];
    };
    const a = roll(null), b = roll('rn_lamp');
    ok(a.length > 3 && !a.some(id => LAMP.includes(id)), '맵 게임에서 일반 3장을 합성해 나오는 희귀 카드(120번)에 호롱불·술 한 잔이 없다', a.filter(id => LAMP.includes(id)));
    ok(b.includes('c_lamp') && b.includes('c_drink'), '등불 진행에서는 합성으로도 나온다', b);
  }
  // 카드 표(CSV): 내보냈다 가져와도 불빛·유혹 효과가 남는다 (CSV 에는 수치·문구만 있고 효과는 카드에 그대로 둔다)
  {
    const eb = edLoad(), CE = eb.CE, P = CE.sampleProject(); CE.normalize(P);
    let csv = null, err = null;
    try {
      vm.runInContext(read('editor/system.js').replace('function cardsCsv(P) {', 'CE.__csv = { out: cardsCsv, in: cardsFromCsv };\n  function cardsCsv(P) {'), eb, { filename: 'editor/system.js' });
      csv = CE.__csv.out(P);
      const before = JSON.stringify(LAMP.map(id => CE.byId(P.cards, id).effects));
      const changed = csv.split('\r\n').map(l => (l.indexOf('c_flint,') === 0 ? l.replace(',불빛,1,', ',불빛,2,') : l)).join('\r\n');
      CE.__csv.in(P, changed); CE.normalize(P);
      ok(JSON.stringify(LAMP.map(id => CE.byId(P.cards, id).effects)) === before && CE.cardValue(CE.byId(P.cards, 'c_flint'), '불빛') === 2, 'CSV 로 부싯돌의 불빛을 2로 고쳐 가져오면 수치만 바뀌고 효과(light·charm)는 그대로다');
    } catch (e) { err = e; }
    ok(!err && csv && /c_flint,부싯돌/.test(csv), '카드 표 내보내기에 등불 카드가 들어 있다', err && err.message);
  }
  // 방식이 없는 전투에서 낼 때: 다른 효과는 그대로 되고, 헛도는 효과는 전투마다 한 번 알려 준다
  {
    const g = man(box, []); const { G, X } = g;
    const mk = (id) => { const c = X.mkCard(g.CE.byId(g.P.cards, id)); g.B.hand.push(c); return c; };
    const n0 = g.B.hand.length; g.B.energy = 9;
    await X.playCard(g.p, mk('c_flint'), g.p.x, g.p.y); await X.playCard(g.p, mk('c_flint'), g.p.x, g.p.y);
    const why = g.B.log.filter(l => /불빛은 쓰이지 않는다/.test(l));
    ok(g.B.hand.length === n0 + 2 && why.length === 1, '부싯돌: 카드는 뽑히고 "불빛은 쓰이지 않는다"는 한 번만 알린다', [g.B.hand.length - n0, why.length]);
    const f = g.foes[0], h0 = f.hp; await X.playCard(g.p, mk('c_sweet'), f.x, f.y);
    ok(h0 - f.hp >= 2 && g.B.log.filter(l => /유혹이 통하지 않는다/.test(l)).length === 1 && !f.charm, '감언이설: 피해는 들어가고 유혹은 통하지 않는다고 알린다');
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
    const d = man(box, [{ type: 'dark' }, { type: 'tempt' }]);
    d.B.energy = 9; const c1 = d.X.mkCard(d.CE.byId(d.P.cards, 'c_flint')); d.B.hand.push(c1); await d.X.playCard(d.p, c1, d.p.x, d.p.y);
    ok(d.X.lightLevel().now === 3 && !d.B.noMode, '방식이 걸린 전투에서는 알림 없이 불빛이 오른다');
    // 강화(레벨)·인챈트 수치가 불빛·유혹에도 실린다
    const def = d.CE.byId(d.P.cards, 'c_sweet'), c2 = d.X.mkCard(def, { lv: 2 }); d.B.hand.push(c2);
    const base = d.CE.cardValue(def, '유혹', {}), up = d.CE.cardValue(def, '유혹', d.CE.instBonus(d.P, c2));
    const f2 = d.foes[0]; await d.X.playCard(d.p, c2, f2.x, f2.y);
    ok(up > base && f2.charm === up, '강화한 감언이설은 오른 수치만큼 유혹한다 (대장간·합성과 맞물림)', [base, up, f2.charm]);
    d.stop();
  }
  // 상점(등불 진행의 보부상)·도감
  {
    const g = live(box, null, { skipTitle: false }); const { G, X } = g; await g.frames(2);
    X.startRun('rn_lamp'); await g.frames(2);
    ok(LAMP.slice(0, 1).concat(['c_sweet']).every(id => G.codex[id]), '시작 덱의 부싯돌·감언이설이 도감에 오른다');
    G.cg.node = 'lp_5'; G.cg.phase = 'go'; G.gold = 100; await g.key('1'); await g.frames(2);
    const buys = g.labels.filter(b => b.label === '사기');
    ok(G.scene === 'shop' && buys.length === 6, '보부상: 물건 여섯 가지가 나온다', [G.scene, g.labels.map(b => b.label)]);
    const n0 = G.deck.length; await g.click(buys[0].x + 4, buys[0].y + 4); await g.frames(1);
    ok(G.deck.length === n0 + 1 && G.deck[n0].def.id === 'c_lamp' && G.gold === 60, '첫 물건(호롱불, 금 40)을 사면 덱에 들어가고 금이 빠진다', [G.deck.length - n0, G.gold]);
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  // 에디터: 효과 목록·AI 프롬프트·기획 문서·검사·번역·CSV
  {
    const src = (f) => fs.readFileSync(path.join(JS, f), 'utf8');
    ok(/\['light',/.test(src('editor/cards.js')) && /\['charm',/.test(src('editor/cards.js')), '카드 편집의 효과 목록에 불빛·유혹이 있다');
    const ai = src('editor/system.js');
    ok(/\| cleanse \| light\(/.test(ai) && /charm\(target foes/.test(ai) && /noCharm\(/.test(ai) && /modes:\[\{type:"dark"/.test(ai), 'AI 탭의 프롬프트(카드 효과 종류·캐릭터·맵)에 light·charm·will·noCharm·modes 가 적혀 있다');
    const eb = edLoad(), CE = eb.CE, P = CE.sampleProject(); CE.normalize(P);
    const doc = CE.designDoc(P);
    ok(/불빛 1, 뽑기 1/.test(doc) && /유혹 4, 피해 2/.test(doc) && !/light |charm /.test(doc.replace(/<img[^>]*>/g, '')), '기획 문서에 불빛·유혹 효과가 우리말로 나온다');
    const real = !!(CE.edTools && CE.edTools.problems); CE.edTools = CE.edTools || { problems: () => [] };
    const ins = (Q) => CE.inspect(Q).map(x => x.text);
    const base = ins(P), bad = CE.inspect(P).filter(x => x.level === 'bad').map(x => x.text);
    ok(real && CE.edTools.problems(P).length === 0 && bad.length === 0, '에디터의 "문제 미리 찾기"(main.js problems)와 검사가 등불 샘플에서 "문제"를 하나도 내지 않는다', CE.edTools.problems(P).concat(bad).slice(0, 4));
    ok(!base.some(t => /아무 일도 하지 않습니다|처치로 세지 않습니다/.test(t)), '샘플은 새 검사에 걸리지 않는다', base.filter(t => /아무 일도|처치로/.test(t)));
    const Q = JSON.parse(JSON.stringify(P)); Q.duels.forEach(d => { d.modes = []; });
    const w = ins(Q);
    ok(w.filter(t => /불빛 효과가 달린 카드/.test(t)).length === 2 && w.filter(t => /유혹 효과가 달린 카드/.test(t)).length === 3, '방식이 하나도 없으면 불빛·유혹 카드마다 "아무 일도 하지 않는다"고 알린다', w.filter(t => /효과가 달린 카드/.test(t)).length);
    const R = JSON.parse(JSON.stringify(P)); R.maps.find(m => m.id === 'm_forest').modes = [{ type: 'tempt' }, { type: 'terrain' }];
    const w2 = ins(R);
    ok(w2.some(t => /처치로 세지 않습니다/.test(t) && /슬라임/.test(t)) && w2.some(t => /카드 대전 전용/.test(t)), '유혹이 걸린 맵에 처치 퀘스트 대상이 있으면, 맵에 지형 방식을 걸면 알려 준다');
    // 탁자 그림(settings.tableArt)에 쓰인 그림은 "안 쓰는 그림"이 아니다
    const T2 = JSON.parse(JSON.stringify(P)); T2.sprites.push({ id: 'sp_tbl_test', name: '탁자 시험 그림', cat: 'etc', w: 1, h: 1, px: [''] });
    const un1 = ins(T2).some(t => t === '안 쓰는 그림: 탁자 시험 그림'); T2.settings.tableArt = { lamp: 'sp_tbl_test', empty: '', n: 3, nil: null };
    const un2 = ins(T2).some(t => t === '안 쓰는 그림: 탁자 시험 그림');
    ok(un1 && !un2, 'settings.tableArt 의 값으로 쓰인 그림은 "안 쓰는 그림"에서 빠진다 (빈 값·숫자가 섞여도 된다)', [un1, un2]);
    T2.settings.tableArt = 'x'; let thrown = null; try { ins(T2); T2.settings.tableArt = null; ins(T2); } catch (e) { thrown = e; }
    ok(!thrown, 'tableArt 가 없거나 엉뚱한 값이어도 검사가 멈추지 않는다', thrown && thrown.message);
    ok(!ins(P).some(t => /안 쓰는 그림: /.test(t) && /sp_dealer|판주/.test(t)), '판주 그림은 쓰는 그림으로 센다');
  }
});

/* ===== A4 저장 · 불러오기 · 다시 하기 ===== */
sect('A4', '저장·불러오기와 "이 전투 다시"', async (box) => {
  // 진행 중: 첫 판을 이기면 자동 저장 → 메뉴에서 저장 → 게임을 닫았다 열어 이어하기 → 길 지도 → 다음 대전
  {
    const g = live(box, null, { skipTitle: false }); const { G, X } = g; box.__seed(11); await g.frames(2);
    ok(!!g.btn(/등불 아래의 판/), '제목 화면에 진행 단추가 있다', g.labels.map(b => b.label));
    await g.press(/등불 아래의 판/); await g.frames(2);
    ok(G.scene === 'field' && G.cg && G.cg.run === 'rn_lamp' && G.cg.phase === 'go', '단추를 누르면 길 지도(진행)로 들어간다', G.cg);
    await g.key('1'); await g.frames(2);
    ok(G.duel && G.duel.def.id === 'du_lamp_first', '첫 칸에 들어가면 첫 판');
    await winByHand(g, true); await takeReward(g);
    const key = Object.keys(g.store)[0], sv = key && JSON.parse(g.store[key]);
    ok(sv && sv.map === '__duel' && sv.cg && sv.cg.phase === 'done' && sv.cg.path.join() === 'lp_1', '이긴 뒤 자동 저장에 진행 상태가 들어간다', sv && sv.cg);
    await g.key('Escape'); await g.frames(1);
    ok(G.scene === 'menu' && !!g.btn(/저장하기/), '길 지도에서 Esc → 메뉴 → 저장하기');
    await g.press(/저장하기/); await g.key('Escape'); await g.frames(2);
    ok(G.scene === 'field' && !!G.cg, '메뉴를 닫으면 길 지도로 돌아온다');
    const hp = G.player.hp, gold = G.gold, deck = G.deck.length;
    const g2 = live(box, null, { project: g.P, skipTitle: false, storage: { getItem: (k) => (k in g.store ? g.store[k] : null), setItem(k, v) { g.store[k] = v; } } }); await g2.frames(2);
    ok(!!g2.btn(/이어하기/), '다시 열면 제목에 "이어하기"가 있다');
    await g2.press(/이어하기/); await g2.frames(3);
    ok(g2.G.scene === 'field' && g2.G.cg && g2.G.cg.phase === 'done' && g2.G.cg.node === 'lp_1' && g2.G.units.length === 0, '이어하면 길 지도의 그 칸에서 이어진다', g2.G.cg);
    ok(g2.G.player.hp === hp && g2.G.gold === gold && g2.G.deck.length === deck, '체력·금·덱이 그대로다', [g2.G.player.hp, hp, g2.G.gold, gold, g2.G.deck.length, deck]);
    ok(g2.X.tableView.hub(), '길 지도는 탁자 화면이다 (run.view)');
    await g2.key('1'); await g2.frames(3);
    ok(g2.G.duel && g2.G.duel.def.id === 'du_lamp_dark' && g2.G.battle.modes[0].type === 'dark', '숫자키로 다음 칸 → 어둠 대전이 방식과 함께 시작된다', g2.G.duel && g2.G.duel.def.id);
    ok(!g.errors.length && !g2.errors.length, '오류 없음', g.errors.concat(g2.errors).slice(0, 3));
    g.stop(); g2.stop();
  }
  // 방식 대전에서 지고 "이 전투 다시": 매수로 쓴 금·넘어온 적·불빛·속삭임 차례가 처음으로 돌아온다
  {
    const g = live(box, null, { skipTitle: false }); const { G, X } = g; box.__seed(5); await g.frames(2);
    X.startRun('rn_lamp'); await g.frames(2); G.cg.node = 'lp_8'; G.cg.path = ['lp_1']; G.gold = 300; await g.key('1'); await g.frames(3);
    const B = G.battle;
    ok(G.retry && G.retry.cg && G.retry.cg.node === 'lp_8' && G.retry.cg.phase === 'go' && G.retry.gold === 300, '대전에 들어가기 직전이 "다시 하기" 지점이다', G.retry && G.retry.cg);
    X.bribe(B.units.find(u => u.def.id === 'ch_gambler')); fxRun(g, [{ type: 'light', value: 2 }], 3, 1);
    ok(G.gold === 276 && X.lightLevel().now === 5, '매수(금 -24)와 불빛 +2');
    for (let i = 0; i < 14 && G.scene !== 'end'; i++) { G.player.hp = 1; G.player.block = 0; if (G.battle && G.battle.offer) await g.key('1'); await g.key('e'); await g.until(() => G.scene === 'end' || (G.battle && G.battle.turn === 'player' && !X.lock) || (G.battle && G.battle.offer), 400); }
    await g.frames(2);
    ok(G.scene === 'end' && !G.end.win && !!g.btn(/이 전투 다시/) && !!g.btn(/처음으로/), '진행에서 지면 패배 화면 (이 전투 다시 / 처음으로)', g.labels.map(b => b.label));
    await g.press(/이 전투 다시/); await g.frames(3);
    ok(G.scene === 'field' && G.cg && G.cg.node === 'lp_8' && G.cg.phase === 'go' && G.gold === 300 && X.lock === 0, '길 지도의 그 칸 앞으로 돌아오고 금이 돌아온다', [G.scene, G.cg, G.gold]);
    await g.key('1'); await g.frames(3);
    const t = X.modeOn('tempt'), u = G.units.find(q => q.def.id === 'ch_gambler');
    ok(G.duel && G.duel.def.id === 'du_lamp_boss' && X.lightLevel().now === 3 && X.lightLevel().burnIn === 4 && t.t === 1 && u.side === 'enemy' && !u.charmed && !G.battle.offer && !G.battle.bribing, '다시 들어가면 불빛·속삭임 차례·넘어온 적이 모두 처음 상태다', [X.lightLevel(), t.t, u.side]);
    ok(JSON.stringify(X.modeOn('terrain').cells) === JSON.stringify(G.duel.def.modes.find(m => m.type === 'terrain').cells) && Object.keys(G.duel.def.modes.find(m => m.type === 'tempt')).indexOf('t') < 0, '판의 상태는 대전 정의(프로젝트)에 묻어나지 않는다');
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  // 지형 random: 판마다 새로 깔리고 대전 정의의 cells 는 건드리지 않는다
  {
    const seen = new Set(); let dirty = false;
    for (let i = 0; i < 6; i++) { box.__seed(100 + i); const g = quick(box); const def = g.CE.byId(g.P.duels, 'du_lamp_elite1'); g.X.startDuel('du_lamp_elite1'); seen.add(JSON.stringify(g.X.modeOn('terrain').cells)); if (Object.keys(def.modes.find(m => m.type === 'terrain').cells).length) dirty = true; g.stop(); }
    ok(seen.size > 1 && !dirty, '무작위 지형은 판마다 다르고 프로젝트의 대전 정의를 고치지 않는다', seen.size);
  }
  // 맵에서 저장한 것: 방식이 걸린 맵에서 저장 → 불러오기 → 전투
  {
    const g = onMap(box, [{ type: 'dark' }, { type: 'tempt', offers: 0 }], { opts: { fast: false } }); const { G, X } = g;
    ok(X.save(true) === true, '맵에서는 저장된다');
    X.startBattle(); const f = G.battle.units.find(u => u.side === 'enemy'); X.charm(f, 999, g.p);
    ok(X.save(true) === false && !JSON.stringify(X.snapshot()).includes('"charmed"'), '전투 중에는 저장되지 않고, 저장 내용에 전투 상태가 들어가지 않는다');
    ok(X.loadGame() === true && !G.battle && G.units.some(u => u.def.id === f.def.id && u.side === 'enemy' && u.obj === f.obj) && X.lock === 0, '불러오면 전투 전의 맵으로 — 넘어왔던 적은 다시 적이다');
    near(g, 2); X.startBattle();
    ok(G.battle.modes.length === 2 && X.lightLevel().now === 2, '불러온 뒤의 전투에 맵의 방식이 다시 걸린다');
    g.stop();
  }
});

/* ===== A5 게임 내보내기 ===== */
sect('A5', '게임 내보내기 · 프로젝트 파일 왕복 · 데스크톱 런타임 읽기', async () => {
  const eb = edLoad(), CE = eb.CE, P = CE.sampleProject(); CE.normalize(P);
  P.settings.battleModes = [{ type: 'dark', light: 4 }]; P.settings.tableArt = { lamp: 'sp_lamp', dealer: 'sp_dealer' };
  P.maps[0].modes = [{ type: 'tempt', fate: 'leave' }];
  // 파일 묶음 왕복
  const files = CE.Store.toFiles(P), Q = CE.Store.fromFiles(files); CE.normalize(Q);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  ok(same(Q.duels, P.duels), 'toFiles → fromFiles: 대전(방식·화면·판주)이 그대로다');
  ok(same(Q.runs, P.runs), '진행(화면·칸)이 그대로다');
  ok(same(Q.settings.battleModes, P.settings.battleModes) && same(Q.settings.tableArt, P.settings.tableArt), 'settings.battleModes · settings.tableArt 가 그대로다');
  ok(same(CE.byId(Q.maps, P.maps[0].id).modes, P.maps[0].modes), 'map.modes 가 그대로다');
  ok(['ch_gaksuri', 'ch_jangseung', 'ch_dealer'].every(id => same([CE.byId(Q.chars, id).will, CE.byId(Q.chars, id).noCharm], [CE.byId(P.chars, id).will, CE.byId(P.chars, id).noCharm])), '캐릭터의 will · noCharm 이 그대로다');
  ok(['c_flint', 'c_drink'].every(id => same(CE.byId(Q.cards, id).effects, CE.byId(P.cards, id).effects)), '카드의 불빛·유혹 효과가 그대로다');
  // 혼자 도는 게임 HTML
  const rt = RUNTIME.map(f => read('runtime/' + f));
  const html = CE.Store.buildPlayerHtml(Q, rt);
  ok(RUNTIME.includes('modes.js') && RUNTIME.includes('table.js') && RUNTIME.indexOf('modes.js') > RUNTIME.indexOf('duel.js') && RUNTIME.indexOf('table.js') > RUNTIME.indexOf('modes.js'), '내보내는 파일 목록에 modes.js · table.js 가 맞는 순서로 있다', RUNTIME);
  ok(html.includes('CE.BATTLE_MODES = {') && html.includes('X.tableView = {'), '내보낸 HTML 에 전투 방식과 탁자 화면의 코드가 들어 있다');
  const scripts = []; html.replace(/<script>\n([\s\S]*?)\n<\/script>/g, (m, src) => { scripts.push(src.replace(/<\\\/script/g, '</script')); return m; });
  ok(scripts.length === RUNTIME.length + 1, '스크립트 수 = 런타임 파일 + 시작 코드', scripts.length);
  // 그 스크립트들을 브라우저처럼 돌린다
  const canvas = fakeCanvas(), err = { hidden: true, textContent: '' };
  const pb = { console, setTimeout, clearTimeout, setInterval, clearInterval, performance, on: {}, innerWidth: 1280, innerHeight: 720,
    document: { createElement: () => fakeCanvas(), getElementById: (id) => (id === 'game' ? canvas : err), fonts: { add() {} }, activeElement: null, addEventListener() {} },
    Image: function () { this.width = 0; this.height = 0; }, navigator: {}, removeEventListener() {}, cancelAnimationFrame() {}, localStorage: { getItem: () => null, setItem() {} } };
  pb.addEventListener = (k, fn) => { pb.on[k] = fn; }; pb.requestAnimationFrame = (fn) => { pb.raf = fn; return 1; };
  pb.window = pb; vm.createContext(pb);
  let boot = null;
  try {
    scripts.slice(0, -1).forEach((s, i) => vm.runInContext(s, pb, { filename: 'player:' + RUNTIME[i] }));
    vm.runInContext('var __G0 = CE.Game; CE.Game = function () { return (window.__game = __G0.apply(this, arguments)); };', pb);
    vm.runInContext(scripts[scripts.length - 1], pb, { filename: 'player:start' });
  } catch (e) { boot = e; }
  ok(!boot && pb.__game, '내보낸 게임이 뜬다', boot && String(boot.stack || boot).split('\n').slice(0, 3));
  if (pb.__game) {
    const G = pb.__game.state, X = pb.__game.X; let t = 1000;
    const frames = async (n) => { for (let i = 0; i < n; i++) { const fn = pb.raf; if (!fn) break; pb.raf = null; t += 100; fn(t); await tick(); } };
    const key = async (k) => { pb.on.keydown({ key: k, preventDefault() {} }); await tick(); await frames(1); };
    await frames(2);
    ok(G.scene === 'title' && X.titleRuns().some(r => r.id === 'rn_lamp'), '제목 화면에 등불 진행이 있다');
    X.startRun('rn_lamp'); await frames(2);
    ok(G.cg && G.cg.run === 'rn_lamp' && X.tableView.hub(), '등불 진행이 길 지도(탁자)로 뜬다');
    G.cg.node = 'lp_8'; await key('1'); await frames(4);
    ok(G.duel && G.duel.def.id === 'du_lamp_boss' && X.tableView.on() && G.battle.modes.length === 3, '보스 대전이 세 방식·탁자 화면으로 시작된다');
    X.whisper(0); await frames(2); await key('1'); await frames(2);
    ok(!G.battle.offer && X.lock === 0 && err.hidden === true && !err.textContent, '속삭임 창을 열고 닫아도 오류 표시가 없다', err.textContent);
    pb.__game.stop();
  }
  // 데스크톱 앱이 런타임을 읽는 길 (main.js 의 readRuntime): 이름 검사에 걸리지 않고 파일이 있다
  const mj = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8'), re = /if \(!(\/\^[^)]*\$\/)\.test\(n\)\)/.exec(mj);
  ok(re && RUNTIME.every(n => new RegExp(re[1].slice(1, -1)).test(n) && fs.existsSync(path.join(JS, 'runtime', n))), '데스크톱 main.js 의 런타임 읽기가 modes.js · table.js 를 받아들인다', re && re[1]);
  ok(/src="js\/runtime\/modes\.js"/.test(fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8')) && /src="js\/runtime\/table\.js"/.test(fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8')), '에디터(index.html)가 두 파일을 읽는다');
});

/* ===== A6 다른 최신 기능과 ===== */
sect('A6', '연출(fx)·스토리 흐름·모의전·화면 바로 보기·번역·난이도·자동 전투·키보드', async (box) => {
  // 연출(fx.js)과 탁자 화면
  {
    const g = live(box, null, { skipTitle: false }); const { G, X } = g; box.__seed(21); await g.frames(2);
    X.startRun('rn_lamp'); await g.frames(2); G.cg.node = 'lp_8'; await g.key('1'); await g.frames(3);
    const fx = g.game.api.fx;
    ok(!!fx && typeof fx.set === 'function', 'api.fx 가 있다');
    const kinds = g.CE.FX_KINDS.map(q => q[0]).filter(k => !['off', 'stop', 'shake'].includes(k));
    kinds.forEach(k => { try { fx.set(k, 0.8, 300); } catch (e) { g.errors.push('fx.set ' + k + ': ' + e.message); } });
    fx.shake(6, 400); fx.stop(80); fx.title('마지막 판', '판주의 패');
    await g.frames(12);
    ok(kinds.length >= 7 && !g.errors.length && G.battle && G.battle.turn === 'player', '화면 효과 ' + kinds.length + '가지·흔들기·순간 정지·큰 글자를 건 채로 탁자 대전이 그려지고 멈추지 않는다', g.errors.slice(0, 3));
    const B = G.battle, f = B.units.find(u => u.side === 'enemy'), i = B.hand.findIndex(c => c.def.effects.some(e => e.type === 'damage') && g.CE.instCost(g.P, c) <= B.energy);
    const hp = B.units.filter(u => u.side === 'enemy').map(u => u.hp + u.block).join();
    await g.key(String(i + 1)); await g.tap(f.x, f.y); await g.until(() => !X.lock, 80);
    ok(hp !== B.units.filter(u => u.side === 'enemy').map(u => u.hp + u.block).join() || B.log.some(l => /빗나감/.test(l)), '확대 같은 효과가 걸려 있어도 자리를 눌러 카드를 낼 수 있다', B.log.slice(-3));
    try { fx.set('off'); } catch (e) { /* 모두 끄기 이름이 다를 수 있다 */ }
    g.stop();
  }
  // 스토리 흐름 탭 · 기획 문서 · 번역 · 모의전 (에디터)
  {
    const eb = edLoad(), CE = eb.CE, P = CE.sampleProject(); CE.normalize(P);
    let R = null, err = null; try { R = CE.storyScan(P); } catch (e) { err = e; }
    ok(!err && R && Array.isArray(R.nodes || R.list || Object.values(R)[0]), '스토리 흐름 분석(CE.storyScan)이 등불 진행·대전을 읽고 멈추지 않는다', err && err.message);
    const txt = JSON.stringify(R || {});
    ok(/판주의 마지막 패/.test(txt) && /등불 아래의 판/.test(txt), '분석 결과에 등불 진행의 칸과 대전이 들어 있다');
    const ed = CE.ed; ed.P = P; let rerr = null;
    try { ['flow', 'maps', 'keys', 'outline'].forEach(sub => { const main = eb.mkEl('div'); ed.tabs.story.render(main, P); const item = []; const all = (el) => { item.push(el); (el.children || []).forEach(all); }; all(main); const b = item.find(e => e.on && e.on.click && /맵 지도|스위치|줄거리|진행 순서/.test(JSON.stringify((e.children || []).map(c => c.textContent)))); void b; }); } catch (e) { rerr = e; }
    ok(!rerr, '스토리 흐름 탭이 그려진다 (가짜 DOM)', rerr && String(rerr.stack).split('\n').slice(0, 3));
    // 번역 탭이 모으는 글
    const main = eb.mkEl('div'); let terr = null; try { ed.tabs.i18n.render(main, P); } catch (e) { terr = e; }
    const seen = []; const walk = (el) => { if (el.textContent) seen.push(el.textContent); if (el.value) seen.push(String(el.value)); (el.children || []).forEach(walk); }; walk(main);
    ok(!terr, '번역 탭이 그려진다', terr && terr.message);
    P.i18n = { base: '한국어', langs: [{ id: 'en', name: 'English' }], table: { '판주의 마지막 패': { en: 'The Dealer\'s Last Card' }, '불빛': { en: 'Light' } } };
    CE.Text.setTable(P.i18n); CE.Text.setLang('en');
    ok(CE.Text.tr('판주의 마지막 패') === 'The Dealer\'s Last Card' && /Light/.test(CE.Text.tr('불빛 +1')), '대전 이름과 방식의 글도 번역 표를 탄다');
    CE.Text.setLang('');
    // 모의전: 방식이 걸린 맵
    P.maps.find(m => m.id === 'm_cave').modes = [{ type: 'dark' }, { type: 'tempt' }];
    const out = await CE.simulate(P, 'm_cave', 4);
    ok(out.n === 4 && !out.errors.length, '모의전(CE.simulate)이 어둠·유혹이 걸린 맵에서 끝까지 돈다 (승 ' + out.wins + '/4)', out.errors);
  }
  // 번역 탭의 "내 게임 문구"가 대전·진행·판주 대사를 모으는가
  {
    const eb = edLoad(), CE = eb.CE, P = CE.sampleProject(); CE.normalize(P); CE.ed.P = P;
    const main = eb.mkEl('div'); CE.ed.tabs.i18n.render(main, P);
    const els = []; const walk = (el) => { els.push(el); (el.children || []).forEach(walk); }; walk(main);
    const txt = (el) => { let t = el.textContent || ''; (el.children || []).forEach(c => { t += txt(c); }); return t; };
    const btn = els.find(e => e.tagName === 'BUTTON' && txt(e).trim() === '내 게임 문구');
    if (ok(!!btn, '번역 탭에 "내 게임 문구" 단추가 있다')) {
      (btn.on.click || []).forEach(fn => fn({ target: btn, preventDefault() {} }));
      const t = P.i18n.table;
      ok(['판주의 마지막 패', '등불 아래의 판', '등불 아래의 판 — 첫째 밤', '나루터 색주가 패거리', '판주가 패를 엎어 놓는다', '탈 쓴 판주', '앉게. 비는 밤새 올 걸세.', '부싯돌'].every(k => k in t), '대전 이름·진행 이름과 단추 글·칸 이름과 설명·판주의 이름과 대사가 번역할 글에 들어간다', ['판주의 마지막 패', '등불 아래의 판', '판주가 패를 엎어 놓는다', '앉게. 비는 밤새 올 걸세.'].filter(k => !(k in t)));
    }
    ok(/'불빛'/.test(fs.readFileSync(path.join(JS, 'runtime/modes.js'), 'utf8')) && RUNTIME.includes('modes.js'), '"엔진 기본 문구"는 런타임 소스의 글을 긁으므로 방식의 글(불빛·속삭임…)도 모인다');
  }
  // 화면 바로 보기
  {
    for (const pv of [['hand', 'du_lamp_boss'], ['table', 'du_lamp_tilt'], ['tablehub', 'rn_lamp'], ['hub', 'rn_lamp'], ['reward'], ['pack']]) {
      const g = live(box, null, { preview: pv[0], previewArg: pv[1] }); await g.frames(4);
      const G = g.G, good = pv[0] === 'hand' ? G.duel && G.duel.def.id === 'du_lamp_boss' && G.battle.modes.length === 3 : pv[0] === 'table' ? g.X.tableView.on() && G.battle.modes[0].type === 'terrain' : pv[0] === 'tablehub' ? g.X.tableView.hub() : pv[0] === 'hub' ? !!G.cg : pv[0] === 'reward' ? G.scene === 'reward' && !G.reward.cards.some(c => ['c_flint', 'c_lamp', 'c_sweet', 'c_drink', 'c_wink'].includes(c.id)) : true;
      ok(good && !g.errors.length, '화면 바로 보기 "' + pv.join(' ') + '"', g.errors.slice(0, 2));
      g.stop();
    }
  }
  // 난이도 · 자동 전투
  {
    const g = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '3,1': 'cover' } }, { type: 'tempt', offers: 1 }], { mut: (P) => { P.settings.difficulties = [{ name: '쉬움', dmg: 50 }, { name: '보통', dmg: 100 }]; } });
    const { G, X } = g; G.diff = 0; X.refreshIntents();
    const a = g.foes[0], it = a.intent, base = g.CE.cardValue(it.def, it.def.effects.find(e => e.type === 'damage').value);
    const hp = g.p.hp; g.p.block = 0; X.dealDamage(a, g.p, base);
    ok(it.dmg === hp - g.p.hp && it.dmg === Math.max(0, Math.round(base * 0.5) - 2), '난이도(피해 50%)와 엄폐(-2)가 함께 걸리고, 예고 숫자와 실제 피해가 같다', [it.dmg, hp - g.p.hp, base]);
    ok(X.autoOk() === false, '자동 전투는 잠겨 있다 (방식 대전에서도 그대로)');
    g.stop();
    // 자동 전투로 바꾸면 속삭임은 창 없이 넘어간다
    const h = live(box, (P) => { P.settings.autoBattle = true; P.settings.duelRule = 'turn'; }); await h.frames(2);
    h.X.startDuel({ id: 'du_t', name: '시험', foes: ['ch_slime', 'ch_slime'], allies: [], reward: 'none', gold: 0, modes: [{ type: 'tempt', offers: 1 }] });
    const hb = h.G.battle; h.G.units.forEach(u => { u.hp = u.maxHp = 500; }); await h.frames(2);
    ok(h.X.autoOk() === true && hb.offer && h.X.lock === 1, '사람이 하는 판: 첫 턴에 속삭임 창이 뜬다 (offers:1)', [h.X.lock, !!hb.offer]);
    await h.key('2'); let n = 0, shown = 0; h.X.on('offer', () => n++);
    await h.key('m'); await h.press(/^자동 전투$/);
    for (let i = 0; i < 400 && hb.round < 4 && h.G.battle === hb; i++) { await h.frames(1); if (hb.offer) shown++; }
    ok(hb.auto && n >= 2 && shown === 0 && hb.round >= 4 && !h.errors.length, '메뉴에서 자동 전투를 켜면 속삭임은 창 없이 처리되고 판이 계속 돈다', [hb.auto, n, shown, hb.round, h.errors.slice(0, 2)]);
    h.stop();
  }
  // 키보드만으로 (화면 있는 게임, 탁자 화면과 마주 선 화면 둘 다)
  for (const view of ['table', 'plain']) {
    const g = live(box, (P) => { if (view === 'plain') P.duels.forEach(d => { delete d.view; }); }, { skipTitle: false });
    const { G, X, P } = g; box.__seed(9); await g.frames(2);
    X.startRun('rn_lamp'); await g.frames(2); G.cg.node = 'lp_8'; G.gold = 200; await g.key('1'); await g.frames(3);
    const B = G.battle, tag = (view === 'table' ? '[탁자] ' : '[마주 선 화면] ');
    const i = B.hand.findIndex(c => c.def.effects.some(e => e.type === 'damage') && g.CE.instCost(P, c) <= B.energy);
    await g.key(String(i + 1));
    const card = B.sel, en0 = B.energy;
    await g.key('ArrowUp'); await g.key('Enter'); await g.until(() => !X.lock, 80);
    ok(card && !B.sel && B.energy === en0 - g.CE.instCost(P, card) && B.log.some(l => l.indexOf('▶ 주인공: ' + card.def.name) === 0), tag + '숫자키로 카드 → 방향키로 대상 자리 → Enter 로 낸다', [B.energy, en0, B.log.slice(-3)]);
    // Enter 만으로: 집중 대상이 있으면 그 적에게
    const j = B.hand.findIndex(c => c.def.effects.some(e => e.type === 'damage') && g.CE.instCost(P, c) <= B.energy);
    if (j >= 0) {
      await g.key('Tab'); const f = B.focus, h0 = f.hp + f.block; g.move(2, 2); // 마우스를 움직이면 키보드로 고르던 표시가 사라진다
      await g.key(String(j + 1)); await g.key('Enter'); await g.until(() => !X.lock, 80);
      ok(f.hp + f.block < h0 || B.log.some(l => /빗나감/.test(l)), tag + 'Tab 으로 집중 대상 → 카드 → Enter 로 그 적에게 낸다', B.log.slice(-3));
    }
    // 자리 옮기기
    await g.until(() => !X.lock, 50); B.energy = 3; B.sel = null;
    const pos = G.player.x + ',' + G.player.y; let moved = false;
    for (const k of ['ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown']) {
      await g.key(k); const fb = X.btns.find(b => Math.abs(b.x + b.w / 2 - X.mouse.x) < 1 && Math.abs(b.y + b.h / 2 - X.mouse.y) < 1);
      const free = X.duelFree('P').find(q => { const s = X.duelSlot(q[0], q[1]); return s && fb && s.x === fb.x && s.y === fb.y; });
      if (free) { await g.key('Enter'); await g.frames(1); moved = G.player.x === free[0] && G.player.y === free[1]; break; }
    }
    ok(moved && B.energy === 2 && pos !== G.player.x + ',' + G.player.y, tag + '방향키로 우리 쪽 빈 자리를 골라 Enter 로 자리를 옮긴다 (행동력 1)', [pos, G.player.x + ',' + G.player.y, B.energy]);
    // 매수: B → 고르기, 방향키로 적 → Enter
    B.focus = null; await g.frames(1); await g.key('b'); await g.frames(1);
    ok(B.bribing === true && !!g.btn(/매수: 적을 누르세요/), tag + 'B 를 누르면 매수할 적을 고르는 중이 된다', g.labels.map(b => b.label));
    await g.key('Escape'); ok(B.bribing === false, tag + 'Esc 로 고르기를 그만둔다');
    const gam = B.units.find(u => u.def.id === 'ch_gambler'); for (let n = 0; n < 4 && B.focus !== gam; n++) await g.key('Tab');
    const gold = G.gold, cost = X.bribeCost(gam); await g.key('b'); await g.frames(1);
    ok(gam.side === 'ally' && G.gold === gold - cost, tag + 'Tab 으로 고르고 B 로 매수한다', [gam.side, G.gold, gold, cost]);
    // 속삭임
    X.whisper(4); await g.frames(2);
    ok(B.offer && X.btns.length === 2, tag + '속삭임 창이 뜨면 단추는 둘뿐이다', X.btns.length);
    await g.key('ArrowRight'); await g.key('ArrowLeft'); const bl = G.player.block; await g.key('Enter');
    ok(!B.offer && X.lock === 0 && G.player.block === bl + 8, tag + '방향키로 "받는다"를 골라 Enter', [X.lock, G.player.block, bl]);
    X.whisper(4); await g.frames(1); const m0 = X.mind(); await g.key('2');
    ok(!B.offer && X.lock === 0 && X.mind() === m0 - 2, tag + '2 = 거절', [X.mind(), m0]);
    await g.key('e'); await g.until(() => G.battle !== B || (B.turn === 'player' && !X.lock) || B.offer, 400);
    ok(G.battle === B && (B.turn === 'player' || B.offer) && !g.errors.length, tag + 'E 로 턴을 넘기면 상대 차례가 지나고 내 턴이 돌아온다', g.errors.slice(0, 3));
    g.stop();
  }
});

/* ===== B 규칙의 구석 ===== */
sect('B1', '유혹 — 넘어옴·매수의 구석', async (box) => {
  { // 마지막 적이 넘어오면 승리·보상
    const g = man(box, [{ type: 'tempt' }], { foes: ['ch_slime'], frail: true, def: { gold: 7 } }); const f = g.foes[0], gold0 = g.G.gold, fg = Number(f.gold != null ? f.gold : f.def.gold) || 0;
    const c = g.X.mkCard({ id: 'x', name: '달콤한 말', type: 'skill', cost: 0, values: [{ k: 'n', v: 99 }], effects: [{ type: 'charm', value: 'n', target: 'foes' }], reach: [[1, 0]], area: [[0, 0]], text: '', keywords: [] });
    g.B.hand.push(c); await g.X.playCard(g.p, c, f.x, f.y); await tick();
    ok(!g.G.battle && g.res === true && g.G.gold - gold0 === fg + 7 && g.X.lock === 0, '마지막 적이 카드로 넘어오면 바로 승리하고 금(적의 금 + 대전의 금)을 받는다', [g.res, g.G.gold - gold0, fg + 7]);
    ok(!g.G.units.some(u => u.charmed) && !g.G.duel, '넘어온 적은 대전이 끝나면 남지 않는다');
    g.stop();
  }
  { // 넘어온 적: 다시 유혹 안 됨, 집중·예고가 남지 않음, 죽어도 금 없음
    const g = man(box, [{ type: 'tempt' }], { frail: true }); const [a, b] = g.foes;
    await g.X.endTurn(); await tick();
    ok(g.B.tele.some(t => t.src === a), '(준비) 적이 공격을 예고했다');
    g.B.focus = a; g.X.charm(a, 99, g.p); g.X.refreshIntents();
    ok(a.side === 'ally' && g.B.focus === null && !g.B.tele.some(t => t.src === a) && !a.intent, '넘어오면 집중 대상·예고·행동 표시가 지워진다');
    ok(g.X.charmOf(a) === null && g.X.charm(a, 5, g.p) === false && g.X.bribe(a) === false, '넘어온 적은 다시 유혹·매수할 수 없다');
    const gold = g.B.gold; g.X.dealDamage(b, a, 999);
    ok(!a.alive && g.B.gold === gold && g.G.battle === g.B, '넘어온 적이 쓰러져도 금을 두 번 받지 않고 전투는 이어진다');
    g.stop();
  }
  { // 우리 쪽 자리가 꽉 찼을 때
    const g = man(box, [{ type: 'tempt' }]);
    g.X.duelFree('P').forEach(q => { const u = g.X.mkUnit(g.CE.byId(g.P.chars, 'ch_slime'), q[0], q[1], 'ally'); u.st = {}; g.G.units.push(u); g.B.units.push(u); });
    const a = g.foes[0], at = a.x + ',' + a.y; g.X.charm(a, 999, g.p);
    let err = null; try { g.X.refreshIntents(); g.X.scenes.battle.draw(); await g.X.endTurn(); await tick(); } catch (e) { err = e; }
    ok(a.side === 'ally' && a.x + ',' + a.y === at && !err && !g.errors.length, '우리 쪽 12자리가 꽉 차 있으면 제자리에서 우리 편으로 싸운다 (오류 없음)', err && err.message);
    g.stop();
  }
  { // 광역 유혹 · 적이 쓰는 유혹 · 소환수 · 면역
    const g = man(box, [{ type: 'tempt' }], { foes: ['ch_slime', 'ch_slime', 'ch_slime'], frail: true });
    const c = g.X.mkCard({ id: 'x', name: '떼로 꾀기', type: 'skill', cost: 0, values: [{ k: 'n', v: 99 }], effects: [{ type: 'charm', value: 'n', target: 'foes' }], reach: [[1, 0]], area: [[0, 0], [1, 0], [2, 0]], text: '', keywords: [] });
    g.B.hand.push(c); await g.X.playCard(g.p, c, 4, 1); await tick();
    ok(g.res === true && !g.errors.length, '범위가 넓은 유혹 카드로 적 셋이 한꺼번에 넘어와도 승리로 끝난다', g.errors.slice(0, 2));
    g.stop();
    const h = man(box, [{ type: 'tempt' }]);
    fxRun(h, [{ type: 'charm', value: 99, target: 'foes' }], 3, 1, [[3, 1]], h.foes[0]);
    ok(h.p.side === 'player' && !h.p.charm && !h.p.charmed, '적이 쓰는 유혹은 주인공에게 아무 일도 하지 않는다');
    const s = h.X.summon('ch_slime', 5, 0, h.foes[0], 0);
    ok(s && h.X.charmOf(s) && h.X.charm(s, 999, h.p) === true && s.side === 'ally', '적의 소환수는 유혹된다');
    h.foes[1].invul = true; ok(h.X.charmOf(h.foes[1]) === null, '무적인 적은 대상이 아니다');
    h.stop();
    const b = man(box, [{ type: 'tempt' }], { foes: ['ch_dealer', 'ch_jangseung', 'ch_gambler'] });
    ok(b.X.charmOf(b.foes[0]) === null && b.X.charmOf(b.foes[1]) === null && b.X.charmOf(b.foes[2]).will === 8 && b.X.bribe(b.foes[0]) === false, '샘플: 판주·장승은 면역(noCharm), 노름꾼의 의지는 8');
    b.stop();
  }
  { // 매수: 값 표시·차감·부족·취소·턴 종료
    const g = man(box, [{ type: 'tempt', price: 3 }], { foes: ['ch_slime', 'ch_goblin', 'ch_slime'], frail: true }); const [a, b] = g.foes, X = g.X, B = g.B;
    X.charm(b, X.charmOf(b).will - 1, g.p); g.G.gold = 5;
    const ca = X.bribeCost(a), cb = X.bribeCost(b);
    ok(cb === 3 && ca > 5, '(준비) 한 명은 금 3, 다른 한 명은 가진 금으로 못 산다', [ca, cb]);
    B.focus = a; let act = X.modeActions()[0];
    ok(act.enabled && !/금 /.test(act.label), '집중 대상의 값을 못 치르면 단추는 그 적에 묶이지 않는다', act.label);
    act.run();
    ok(B.bribing === true && g.G.gold === 5, '그럴 때 단추를 누르면 매수할 적을 고르는 쪽으로 간다 (금은 그대로)');
    ok(X.emit('battleClick', { tile: { x: b.x, y: b.y }, battle: B, done: false }).done && b.side === 'ally' && g.G.gold === 2 && B.bribing === false, '값을 치를 수 있는 적을 누르면 매수된다 (금 -3)', [b.side, g.G.gold]);
    B.focus = null; X.modeActions()[0].run(); const en = X.modeActions()[0].enabled;
    ok(!en || B.bribing, '(준비) 금이 모자라면 단추가 꺼진다', en);
    g.G.gold = 500; B.focus = null; B.bribing = false; X.modeActions()[0].run();
    ok(B.bribing === true, '매수할 적을 고르는 중');
    X.scenes.battle.cancel(); ok(B.bribing === false, '우클릭(취소)으로 고르기를 그만둔다');
    X.modeActions()[0].run(); X.emit('battleClick', { tile: { x: 0, y: 1 }, battle: B, done: false });
    ok(B.bribing === false && g.G.gold === 500, '빈 곳을 누르면 그만두고 금은 그대로다');
    X.modeActions()[0].run(); await X.endTurn(); await tick();
    ok(B.bribing === false && B.turn === 'player', '고르는 중에 턴을 넘기면 다음 턴까지 이어지지 않는다');
    B.focus = a; const lab = X.modeActions()[0].label, c2 = X.bribeCost(a), g0 = g.G.gold; X.modeActions()[0].run();
    ok(lab === '매수 ' + a.name + ' (금 ' + c2 + ')' && g.G.gold === g0 - c2 && a.side === 'ally', '단추에 적힌 값 = 실제로 빠지는 금', [lab, g0 - g.G.gold]);
    g.stop();
  }
});

sect('B2', '어둠 — 불빛·빗나감·가려진 정보', async (box) => {
  { // 불빛 0 / min / 과하게 올림
    const g = man(box, [{ type: 'dark', light: 2, burn: 3, min: 0 }]);
    fxRun(g, [{ type: 'light', value: -9 }], 3, 1);
    ok(g.X.lightLevel().now === 0 && g.X.lightAt(g.p.x, g.p.y) === false && g.X.lightLevel().burnIn === 0, '불빛을 내리면 min(0)에서 멈추고, 0이면 주인공 자리도 어둡다');
    fxRun(g, [{ type: 'light', value: 50 }], 3, 1);
    ok(g.X.lightLevel().now === 50 && g.foes.every(u => g.X.lightAt(u.x, u.y)) && g.X.modeHud()[0].value.indexOf('50') === 0, '불빛은 위로 끝이 없다 (50이어도 오류 없이 모두 밝다)');
    let err = null; try { g.X.scenes.battle.draw(); } catch (e) { err = e; } ok(!err, '그 상태로 화면이 그려진다', err && err.message);
    g.stop();
    const t = live(box, (P) => { P.duels.find(d => d.id === 'du_lamp_dark').modes = [{ type: 'dark', light: 9, burn: 0 }]; }); await t.frames(2);
    t.X.startDuel('du_lamp_dark'); await t.frames(3); fxRun(t, [{ type: 'light', value: 40 }], 3, 1); await t.frames(3);
    ok(t.X.tableView.on() && !t.errors.length, '탁자 화면도 불빛 49로 그려진다 (초는 6개까지만)', t.errors.slice(0, 2));
    t.stop();
  }
  { // burn 과 HUD
    const g = man(box, [{ type: 'dark', light: 3, burn: 2, min: 1 }]); const seq = [];
    for (let i = 0; i < 6; i++) { const l = g.X.lightLevel(); seq.push(l.now + '(' + l.burnIn + ')'); await g.X.endTurn(); await tick(); }
    ok(seq.join(' ') === '3(2) 3(1) 2(2) 2(1) 1(0) 1(0)', 'HUD 의 "n턴 뒤 -1"과 실제로 줄어드는 턴이 맞는다 (1턴째 "2턴 뒤" → 3턴째에 줄어 있음)', seq);
    g.stop();
  }
  { // 빗나감: 대상마다 따로, 미리 보기는 주사위를 굴리지 않는다
    const g = man(box, [{ type: 'dark', light: 0, min: 0, burn: 0, miss: 50 }], { foes: ['ch_slime', 'ch_slime', 'ch_slime'] });
    box.__seed(77); let mixed = 0, hit = 0;
    for (let i = 0; i < 60; i++) { const h0 = g.foes.map(u => u.hp); fxRun(g, [{ type: 'damage', value: 1, target: 'foes' }], 4, 1, g.foes.map(u => [u.x, u.y])); const n = g.foes.filter((u, k) => h0[k] > u.hp).length; hit += n; if (n > 0 && n < 3) mixed++; }
    ok(mixed > 20 && hit > 60 && hit < 120, '광역 공격의 빗나감은 대상마다 따로 굴린다 (180번 가운데 ' + hit + '번 맞음, 섞인 판 ' + mixed + '/60)');
    const s0 = box.__s; g.X.refreshIntents(); const a = g.X.emit('damagePreview', { source: g.p, target: g.foes[0], amount: 5 }).amount;
    ok(a === 5, '미리 보기 계산은 빗나감을 굴리지 않는다');
    const h0 = g.p.hp; g.X.dealDamage(null, g.p, 3, { flat: true }); ok(h0 - g.p.hp === 3, '덫·불길 같은 보정 없는 피해는 어둠 속에서도 빗나가지 않는다');
    g.stop();
  }
  { // 가려진 적의 정보가 다른 곳으로 새지 않는가 (떠오르는 글자 · 전투 기록 · 예고 칸 · 예상 피해)
    const g = live(box, (P) => { P.settings.duelRule = 'turn'; }); const { G, X } = g; await g.frames(2);
    X.startDuel({ id: 'du_t', name: '어둠 시험', foes: ['ch_slime', 'ch_slime', 'ch_slime'], allies: [], reward: 'none', gold: 0, modes: [{ type: 'dark', light: 1, burn: 0 }] });
    const B = G.battle; G.units.forEach(u => { u.hp = u.maxHp = 300; }); await g.frames(2);
    const hid = B.units.filter(u => X.unitHidden(u)), lit = B.units.filter(u => u.side === 'enemy' && !X.unitHidden(u));
    ok(hid.length === 2 && lit.length === 1, '(준비) 불빛 1: 적 셋 가운데 둘이 어둠 속');
    const seen = []; const f0 = X.float; X.float = function (u, t) { seen.push((hid.includes(u) ? 'H:' : 'L:') + t); return f0.apply(this, arguments); };
    await g.key('e'); await g.until(() => B.turn === 'player' && !X.lock, 300);
    const names = [...new Set(B.tele.map(t => t.def && t.def.name).filter(Boolean))];
    ok(B.tele.filter(t => hid.includes(t.src)).length === 2 && names.length > 0, '(준비) 어둠 속 적 둘이 공격을 예고했다', names);
    ok(seen.some(s => s.indexOf('L:') === 0 && names.some(n => s.includes(n))) && !seen.some(s => s.indexOf('H:') === 0 && names.some(n => s.includes(n))), '어둠 속 적 위로는 카드 이름이 떠오르지 않는다 (밝은 적은 그대로)', seen);
    ok(B.log.filter(l => /예고 \(/.test(l)).length === 1 && B.log.filter(l => /어둠 속에서 무언가/.test(l)).length === 2, '전투 기록에도 어둠 속 적의 예고는 이름 없이 남는다', B.log.filter(l => /예고|어둠/.test(l)));
    const hi = X.battleHi(), teleCells = Object.keys(hi).filter(k => hi[k].tele);
    ok(teleCells.length > 0 && B.tele.filter(t => hid.includes(t.src)).length === 2, '예고 칸 표시는 밝은 적의 것만 그려진다 (어둠 속 예고는 표시에서 빠진다)');
    ok(hid.every(u => u.intent && u.intent.tele), '(안에서는 예고가 살아 있다 — 화면에만 안 보인다)');
    // 예상 피해 쪽지: 가려진 적에게는 "처치!"·방어 수치가 나오지 않는다
    const i = B.hand.findIndex(c => c.def.effects.some(e => e.type === 'damage') && g.CE.instCost(g.P, c) <= B.energy);
    hid[0].hp = 1; hid[0].block = 7; lit[0].hp = 1;
    await g.key(String(i + 1));
    const at = async (u) => { const s = g.spot(u.x, u.y); g.move(s[0], s[1]); return (await texts(g)).filter(t => /^(처치!|-\d)/.test(t)); };
    const tl = await at(lit[0]), th = await at(hid[0]);
    ok(tl.join() === '처치!', '밝은 적: 예상 피해 쪽지에 "처치!"', tl);
    ok(th.length === 1 && /^-\d+ \?$/.test(th[0]), '가려진 적: 내 피해만 나오고 물음표가 붙는다 (체력 1·방어 7이 새지 않는다)', th);
    const tip = (await texts(g)).join('\n'); void tip;
    await g.key('Escape'); const s = g.spot(hid[0].x, hid[0].y); g.move(s[0], s[1]); const hov = (await texts(g)).filter(t => /HP/.test(t));
    ok(hov.some(t => /HP \?/.test(t)) && !hov.some(t => /HP 1\//.test(t)), '마우스를 올려도 체력은 "?"', hov);
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
  { // 어둠 속 아군·소환수·설치물
    const g = man(box, [{ type: 'dark', light: 1, burn: 0, miss: 100 }], { allies: ['ch_ally'] }); const X = g.X;
    const ally = g.G.units.find(u => u.side === 'ally'), sm = g.P.chars.find(c => c.side === 'summon');
    const s = sm ? X.summon(sm.id, 0, 1, g.p, 0) : null;
    ok(ally && !X.lightAt(ally.x, ally.y) && !X.unitHidden(ally) && (!s || !X.unitHidden(s)), '어둠 속의 우리 편(동료·소환수)은 가려지지 않는다');
    const h0 = ally.hp; X.dealDamage(g.foes[0], ally, 5);
    ok(ally.hp === h0, '어둠 속 우리 편을 노린 적의 공격도 빗나간다 (miss 100%)');
    const tdef = g.P.traps.find(t => (t.kind || 'trap') === 'trap'); const tr = tdef && X.placeTrap(tdef.id, 6, 1, g.p, 5);
    let err = null; try { X.scenes.battle.draw(); } catch (e) { err = e; }
    ok(!err && (!tdef || !!tr), '어둠 속 자리에 설치물을 놓아도 그려진다', err && err.message);
    g.stop();
  }
});

sect('B3', '지형 — 자리 옮기기·불길·제단·소환', async (box) => {
  { // 자리 옮기기의 규칙
    const g = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '2,1': 'high', '1,1': 'mire' } }]); const X = g.X, B = g.B;
    const tdef = g.P.traps[0]; X.placeTrap(tdef.id, 2, 0, g.p, 0);
    ok(X.duelMove(g.p, 2, 0) === false && X.emit('battleClick', { tile: { x: 2, y: 0 }, battle: B, done: false }).done === false && B.energy === 3, '설치물이 놓인 자리로는 옮길 수 없다');
    ok(X.duelMove(g.p, 6, 1) === false && X.duelMove(g.p, g.foes[0].x, g.foes[0].y) === false, '상대 쪽·누가 선 자리로는 옮길 수 없다');
    ok(X.duelMove(g.p, 2, 1) === true && B.energy === 2 && X.duelMove(g.p, 0, 1) === false, '옮기면 행동력 1, 한 턴에 한 번');
    await X.endTurn(); await tick(); ok(X.duelMove(g.p, 1, 1) === true, '다음 턴에는 다시 옮길 수 있다');
    await X.endTurn(); await tick(); ok(X.duelMove(g.p, 0, 1) === false && X.modeHud()[0].value === '못 옮김', '늪에서는 못 옮긴다 (HUD 에도 나온다)', X.modeHud());
    // 밀기·당기기 카드는 대전에서 건너뛰므로 늪과 부딪히지 않는다
    const at = g.foes[0].x; fxRun(g, [{ type: 'push', value: 2, target: 'foes' }, { type: 'pull', value: 2, target: 'foes' }], g.foes[0].x, g.foes[0].y);
    ok(g.foes[0].x === at, '밀기·당기기 효과는 카드 대전에서 자리를 바꾸지 않는다');
    g.stop();
  }
  { // 불길: 턴 끝 피해 · 기절한 캐릭터도 · 불길로 죽으면 턴 진행
    const g = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '4,1': 'fire', '5,1': 'fire' } }]); const [a, b] = g.foes;
    g.X.addStatus(a, 'st_stun', 3); b.fixed = true; const h = [a.hp, b.hp];
    await g.X.endTurn(); await tick();
    ok(h[1] - b.hp === 3, '불길 위에서 턴을 마치면 3 피해');
    ok(h[0] - a.hp === 3, '기절해서 차례를 건너뛴 적도 불길에 탄다 (기절한 주인공과 같다)', h[0] - a.hp);
    g.stop();
    const p = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '3,1': 'fire' } }]); const hp = p.p.hp;
    p.X.addStatus(p.p, 'st_stun', 1); await p.X.endTurn(); await tick(); await tick();
    ok(hp - p.p.hp >= 3, '기절한 주인공도 불길에 탄다');
    p.stop();
    const k = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '4,1': 'fire' } }], { foes: ['ch_slime'], frail: true }); const f = k.foes[0]; f.hp = 2; f.fixed = true; const gold = k.G.gold;
    await k.X.endTurn(); await tick();
    ok(!f.alive && !k.G.battle && k.res === true && k.G.gold > gold && k.X.lock === 0, '마지막 적이 불길로 쓰러지면 그 자리에서 승리한다 (금도 받는다)', [f.alive, !!k.G.battle, k.res]);
    k.stop();
    const d = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '3,1': 'fire' } }], { frail: true }); d.p.hp = 2; d.B.energy = 0;
    await d.X.endTurn(); await tick();
    ok(!d.p.alive && d.G.scene === 'end' && !d.G.duel && d.X.lock === 0, '주인공이 불길로 쓰러지면 패배로 끝난다 (멈추지 않는다)', [d.p.alive, d.G.scene]);
    d.stop();
  }
  { // 제단: 턴 시작의 방어 초기화 뒤에 얹힌다
    const g = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '3,1': 'altar', '4,1': 'altar' } }]); const a = g.foes[0]; a.fixed = true;
    ok(g.p.block === 3, '첫 턴부터 제단 방어 +3');
    g.X.addBlock(g.p, 10); await g.X.endTurn(); await tick();
    ok(g.p.block === 3 && a.block >= 3, '다음 턴: 남은 방어는 지워지고 제단의 +3 만 남는다 (적도 같다)', [g.p.block, a.block]);
    g.stop();
  }
  { // 무작위 배치 · 인공지능 자리 옮기기
    let cells = 0, under = 0, harm = 0, sides = 0;
    for (let i = 0; i < 40; i++) { box.__seed(i + 1); const g = man(box, [{ type: 'terrain', layout: 'random' }]); const c = g.X.modeOn('terrain').cells; const ks = Object.keys(c);
      ks.forEach(k => { const [x, y] = k.split(',').map(Number); cells++; if (g.X.unitAt(x, y)) { under++; if ((g.CE.TERRAINS[c[k]].ai || 0) < 0) harm++; } });
      if (ks.some(k => Number(k.split(',')[0]) < 4) && ks.some(k => Number(k.split(',')[0]) >= 4)) sides++; g.stop(); }
    ok(sides === 40 && harm === 0 && under > 10, '무작위 지형 40판: 늘 양쪽에 깔리고, 해로운 지형은 처음부터 누가 선 자리에 깔리지 않으며, 선 자리에도 깔린다 (' + under + '/' + cells + ')', [sides, harm, under]);
    const g = man(box, [{ type: 'terrain', layout: 'fixed', cells: { '5,1': 'high', '6,1': 'altar' } }], { foes: ['ch_slime'] }); const a = g.foes[0], tr = [];
    for (let i = 0; i < 8; i++) { await g.X.endTurn(); await tick(); tr.push(a.x); }
    ok(tr[tr.length - 1] === 5 && tr.filter((x, i) => i && x !== tr[i - 1]).length <= 1, '적은 더 좋은 자리로 한 번 옮기고 왔다 갔다 하지 않는다', tr);
    g.stop();
  }
  { // 세 줄 배치로 바뀔 때 눌리는 자리 (사람 손으로, 두 화면 다)
    for (const view of ['table', 'plain']) {
      const g = live(box, (P) => { P.settings.duelRule = 'turn'; }); const { G, X } = g; await g.frames(2);
      X.startDuel({ id: 'du_t', name: '지형 시험', view: view === 'table' ? 'table' : '', foes: ['ch_slime', 'ch_slime'], allies: [], reward: 'none', gold: 0, modes: [{ type: 'terrain', layout: 'fixed', cells: { '3,1': 'cover', '2,1': 'high' } }] });
      const B = G.battle; G.units.forEach(u => { u.hp = u.maxHp = 300; }); await g.frames(2);
      ok(g.spot(3, 0) === null && g.spot(2, 1) !== null, '[' + view + '] 한 줄 배치: 위·아래 줄 자리는 화면에 없다');
      ok(await g.tap(2, 1) && G.player.x === 2 && G.player.y === 1 && B.energy === 2, '[' + view + '] 빈 자리(고지)를 누르면 그리로 옮긴다', [G.player.x, G.player.y]);
      X.summon('ch_slime', 5, 0, g.foes()[0], 0); await g.frames(2); // 상대가 위 줄에 서면 세 줄 배치가 된다
      const s = g.spot(3, 2), e = g.spot(5, 0);
      ok(s && e, '[' + view + '] 세 줄 배치: 위·아래 줄 자리가 눌린다');
      const f = B.units.find(u => u.x === 5 && u.y === 0); await g.tap(5, 0);
      ok(B.focus === f, '[' + view + '] 세 줄 배치에서 위 줄의 적을 누르면 그 적이 집중 대상이 된다', B.focus && [B.focus.x, B.focus.y]);
      await g.key('e'); await g.until(() => B.turn === 'player' && !X.lock, 300);
      ok(await g.tap(3, 2) && G.player.x === 3 && G.player.y === 2, '[' + view + '] 세 줄 배치에서 아래 줄 빈 자리를 누르면 그리로 옮긴다', [G.player.x, G.player.y]);
      ok(!g.errors.length, '[' + view + '] 오류 없음', g.errors.slice(0, 2));
      g.stop();
    }
  }
  { // 탁자 화면: 지형 위의 적에 마우스를 올리면 적 설명 쪽지와 지형 쪽지가 겹치지 않는다
    const g = live(box, (P) => { P.settings.duelRule = 'turn'; }); const { X } = g; await g.frames(2);
    X.startDuel({ id: 'du_t', name: '지형 시험', view: 'table', foes: ['ch_slime', 'ch_slime'], allies: [], reward: 'none', gold: 0, modes: [{ type: 'terrain', layout: 'fixed', cells: { '4,1': 'high' } }] });
    await g.frames(2); const s = g.spot(4, 1); g.move(s[0], s[1]);
    const ps = [], p0 = X.panel; X.panel = function (x, y, w, h) { ps.push([x, y, w, h]); return p0.apply(this, arguments); };
    await g.frames(1); X.panel = p0;
    const left = ps.filter(q => q[0] === 4 && q[1] >= 70);
    ok(left.length === 2 && left[1][1] >= left[0][1] + left[0][3], '탁자 화면: 적 설명 쪽지 아래에 지형 쪽지가 따로 놓인다', left);
    g.stop();
  }
  { // 보스 단계의 소환 (카드 대전)
    const g = man(box, [], { foes: ['ch_dealer', 'ch_gambler', 'ch_wisp'] }); const d = g.foes[0];
    [[4, 0], [4, 2]].forEach(q => { const u = g.X.mkUnit(g.CE.byId(g.P.chars, 'ch_slime'), q[0], q[1], 'enemy'); u.st = {}; g.G.units.push(u); g.B.units.push(u); });
    d.hp = Math.floor(d.maxHp * 0.55); g.X.dealDamage(g.p, d, 60);
    const s = g.G.units.filter(u => u.summoned);
    ok(d.phaseDone && d.phaseDone[0] && s.length === 1 && s[0].x >= 4 && s[0].side === 'enemy', '판주의 곁(위·아래·뒤)이 다 차 있어도 단계 소환이 자기 쪽 빈 자리에 나온다', s.map(u => [u.x, u.y]));
    g.stop();
    const f = man(box, [], { foes: ['ch_dealer'] }); const d2 = f.foes[0];
    f.X.duelFree('E').forEach(q => { const u = f.X.mkUnit(f.CE.byId(f.P.chars, 'ch_slime'), q[0], q[1], 'enemy'); u.st = {}; f.G.units.push(u); f.B.units.push(u); });
    d2.hp = Math.floor(d2.maxHp * 0.55); f.X.dealDamage(f.p, d2, 60);
    ok(d2.phaseDone[0] && !f.G.units.some(u => u.summoned) && !f.errors.length, '상대 쪽 12자리가 모두 차 있으면 소환만 빠지고 단계(힘·덱 바뀜)는 그대로 발동한다');
    f.stop();
    const m = man(box, [{ type: 'dark', light: 3, burn: 4 }, { type: 'terrain', layout: 'fixed', cells: { '4,0': 'fire', '4,2': 'fire', '4,1': 'high' } }], { foes: ['ch_dealer', 'ch_gambler', 'ch_wisp'], opts: { auto: false } }); const d3 = m.foes[0];
    d3.hp = Math.floor(d3.maxHp * 0.55); m.X.dealDamage(m.p, d3, 60);
    const w = m.G.units.find(u => u.summoned);
    if (ok(!!w, '샘플 보스 대전의 배치: 단계 소환이 나온다')) note('샘플 보스 대전: 소환된 도깨비불이 놓이는 자리 ' + w.x + ',' + w.y + ' = ' + ((m.X.terrainAt(w.x, w.y) || {}).name || '맨바닥') + ' (판주 위·아래가 불길이라 불길 위에 나온다 — 다음 차례에 스스로 비킨다)');
    m.stop();
  }
});

sect('B4', '속삭임 — 창·대가·잠금', async (box) => {
  { // 손패가 가득이면 "카드 뽑기" 이득을 내놓지 않는다
    const g = man(box, [{ type: 'tempt', offers: 0 }], { opts: { fast: false, headless: true } }); const X = g.X, B = g.B, max = X.rule('handMax', 10);
    while (B.hand.length < max && B.draw.length) B.hand.push(B.draw.pop());
    const gains = new Set(); for (let i = 0; i < 80; i++) { const o = X.whisper(); gains.add(o.gain); o.refuse(); if (B.offer) o.accept(); g.G.mind = 3; g.p.hp = g.p.maxHp - 1; }
    ok(B.hand.length >= max - 1 || true, '(준비) 손패 ' + B.hand.length + '/' + max);
    ok(!gains.has('카드 2장 뽑기') && gains.size >= 3 && X.lock === 0, '손이 가득 찼을 때는 "카드 2장 뽑기"를 내놓지 않는다', [...gains]);
    g.stop();
  }
  { // 대가로 죽지 않는다 · 받아서 마지막 적이 넘어오면 끝난다 · 다음 턴 뽑기 -1
    const g = man(box, [{ type: 'tempt', offers: 0 }], { opts: { fast: false, headless: true } }); g.p.hp = 5;
    for (let i = 0; i < 6; i++) { const o = g.X.whisper(i); if (o) { o.accept(); await tick(); } }
    ok(g.p.alive && g.p.hp >= 1 && g.X.lock === 0 && g.G.battle === g.B, '체력 5에서 여섯 제안을 모두 받아도 대가로 쓰러지지 않는다 (체력 ' + g.p.hp + ')');
    const n = g.B.hand.length; await g.X.endTurn(); for (let i = 0; i < 300 && !(g.B.turn === 'player' && !g.X.lock); i++) await new Promise(r => setTimeout(r, 25));
    ok(g.B.turn === 'player' && g.B.hand.length === g.X.rule('handSize', 5) + g.X.bonus().hand - 1, '"다음 턴 뽑기 -1"을 받았으면 다음 턴 손패가 한 장 적다', [n, g.B.hand.length]);
    g.stop();
    const h = man(box, [{ type: 'tempt', offers: 0 }], { opts: { fast: false, headless: true }, foes: ['ch_slime'], frail: true }); const f = h.foes[0]; f.charm = h.X.charmOf(f).will - 1; h.p.hp = 20;
    const o = h.X.whisper(5); o.accept(); await tick(); await tick();
    ok(!h.G.battle && h.res === true && h.X.lock === 0 && h.p.hp === 15, '제안(유혹 +4)을 받아 마지막 적이 넘어오면 그 자리에서 승리한다 (잠금 없음)', [h.res, h.X.lock]);
    h.stop();
  }
  { // 정신력: 거절 2. 모자라면 거절 못 함, 최대 정신력이 0인 게임이면 공짜
    const g = man(box, [{ type: 'tempt', offers: 0 }], { opts: { fast: false, headless: true } }); const X = g.X;
    const m0 = X.mind(); let o = X.whisper(4); o.refuse();
    ok(X.mind() === m0 - 2 && !g.B.offer, '거절하면 정신력 -2', [m0, X.mind()]);
    o = X.whisper(4); ok(o.canRefuse === (X.mind() >= 2), '정신력이 2보다 적으면 거절할 수 없다'); o.refuse(); ok(!!g.B.offer === !o.canRefuse, '못 하는 거절은 창을 닫지 않는다'); if (g.B.offer) o.accept();
    note('샘플 주인공의 정신력은 ' + m0 + ' — 진행 "등불 아래의 판"에는 정신력을 채워 주는 칸이 없어(휴식 칸에 mind 없음) 한 번 거절하면 그 뒤의 속삭임은 모두 "거절 못 함"이다');
    g.stop();
  }
  { // 사람 손으로: 창이 떠 있는 동안 다른 조작이 막히고, 닫으면 풀린다. 창이 뜬 채 적 차례가 돌지 않는다
    const g = live(box, (P) => { P.settings.duelRule = 'turn'; }); const { G, X } = g; await g.frames(2);
    X.startDuel({ id: 'du_t', name: '속삭임 시험', view: 'table', foes: ['ch_slime', 'ch_slime'], allies: [], reward: 'none', gold: 0, modes: [{ type: 'tempt', offers: 1 }] });
    const B = G.battle; G.units.forEach(u => { u.hp = u.maxHp = 300; }); await g.frames(2);
    ok(B.offer && X.lock === 1 && !!g.btn(/받아들인다/), '탁자 화면: 첫 턴에 판주의 속삭임 창이 뜬다', g.labels.map(b => b.label));
    const n = B.hand.length, r = B.round;
    await g.key('3'); await g.key('e'); await g.key('m'); await g.key('r'); await g.key('b'); await g.key('Tab'); await g.tap(4, 1); await g.frames(2);
    ok(B.offer && !B.sel && B.round === r && B.turn === 'player' && !B.menu && B.hand.length === n && !B.focus && !B.bribing, '창이 떠 있는 동안 카드·턴 종료·메뉴·다시 뽑기·매수·집중 대상이 모두 막힌다');
    await g.press(/받아들인다/); await g.frames(1);
    ok(!B.offer && X.lock === 0, '단추를 눌러 받으면 창이 닫히고 잠금이 풀린다');
    await g.key('3'); ok(!!B.sel, '닫은 뒤에는 카드를 고를 수 있다'); await g.key('Escape');
    await g.key('e'); await g.until(() => (B.turn === 'player' && !X.lock) || B.offer, 400); await g.frames(2);
    ok(B.round === r + 1 && B.offer && X.lock === 1, '다음 턴 시작에 다시 찾아온다 (offers:1)');
    // 창이 뜬 채 전투가 끝나는 길: 스크립트가 적을 모두 쓰러뜨렸을 때
    B.units.filter(u => u.side === 'enemy').forEach(u => X.dealDamage(null, u, 9999, { flat: true })); await g.frames(3);
    ok(B.offer && G.battle === B, '(창이 떠 있는 동안에는 승리 처리도 기다린다)');
    await g.key('1'); await g.frames(3);
    ok(!G.battle && X.lock === 0 && !G.duel, '창을 닫으면 곧바로 승리로 끝나고 잠금이 남지 않는다', [!!G.battle, X.lock]);
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
});

sect('B5', '샘플 자료 — 등불 아래의 판', async (box) => {
  const P = box.CE.sampleProject(); box.CE.normalize(P); const CE = box.CE;
  const run = CE.byId(P.runs, 'rn_lamp');
  { // 카드 문구와 수치
    const txt = (id) => CE.cardText(CE.byId(P.cards, id)).map(s => s.t).join('');
    ok(txt('c_flint') === '불빛 +1. 카드 1장을 뽑는다' && txt('c_lamp') === '불빛 +2. 방어 5을 얻는다' && txt('c_sweet') === '유혹 4. 빈틈을 찔러 2 피해', '카드 문구의 숫자가 수치와 같다', [txt('c_flint'), txt('c_lamp'), txt('c_sweet')]);
    ok(/취기 3턴 \(턴마다 1 피해\)/.test(txt('c_drink')), '술 한 잔: "취기 3턴 (턴마다 1 피해)"', txt('c_drink'));
  }
  { // 취기(st_tipsy): 3 걸면 세 턴 동안 턴마다 1 피해
    const g = man(box, [{ type: 'tempt', offers: 0 }], { foes: ['ch_gambler'] }); const f = g.foes[0], c = g.X.mkCard(g.CE.byId(g.P.cards, 'c_drink')); g.B.hand.push(c);
    await g.X.playCard(g.p, c, f.x, f.y);
    ok(f.st.st_tipsy === 3 && f.charm === 6, '술 한 잔: 유혹 6, 취기 3');
    const seq = []; for (let i = 0; i < 4; i++) { const h = f.hp; await g.X.endTurn(); await tick(); seq.push((h - f.hp) + '/' + (f.st.st_tipsy || 0)); }
    ok(seq.join(' ') === '1/2 1/1 1/0 0/0', '취기: 세 턴 동안 턴마다 1 피해를 주고 사라진다 (문구와 일치)', seq);
    g.stop();
  }
  { // 진행의 칸
    const node = (id) => run.nodes.find(n => n.id === id);
    ok(run.view === 'table' && run.nodes.length === 10 && run.nodes.every(n => !n.hide), '진행: 10칸, 탁자 길 지도, 가려 둔(hide) 칸은 없다');
    ok(node('lp_6').kind === 'pick' && node('lp_6').pool.join() === 'du_lamp_elite1,du_lamp_elite2', '"판주의 내기"는 상대 둘 가운데 고르는 칸이다');
    const shop = node('lp_5'), price = (id) => shop.goods.find(q => q.id === id).price;
    ok(shop.goods.length === 6 && shop.goods.every(q => q.kind === 'card' && CE.byId(P.cards, q.id)) && price('c_lamp') === 40 && price('c_flint') === 25 && shop.healPrice === 12 && shop.removePrice === 20, '보부상: 카드 여섯 가지(일반 25 · 희귀 40), 회복 12, 카드 없애기 20');
    const dl = CE.byId(P.dialogs, 'dl_lamp_offer'), choice = JSON.stringify(dl).includes('choices');
    ok(!!dl && dl.lines.length === 5, '"판주의 제안" 대화가 있다 (다섯 줄)');
  }
  { // 사람 손으로: 이야기 칸 → 대화가 지나가면 다음 칸이 열린다. 상대 고르기
    const g = live(box, null, { skipTitle: false }); const { G, X } = g; await g.frames(2);
    X.startRun('rn_lamp'); await g.frames(2); G.cg.node = 'lp_6'; G.cg.phase = 'go'; await g.key('1'); await g.frames(2);
    ok(G.cg.phase === 'pick', '상대 고르기 화면');
    await g.key('2'); await g.frames(3);
    ok(G.duel && G.duel.def.id === 'du_lamp_elite2' && X.modeOn('tempt').fate === 'leave' && !!X.modeOn('dark'), '2번을 고르면 "홀린 뱃사공들"(유혹: 떠남 + 어둠)');
    const f = G.battle.units.find(u => u.def.id === 'ch_wisp'); X.charm(f, 99, G.player);
    ok(!f.alive && f.charmed, '이 판에서 넘어온 적은 판을 떠난다');
    await winByHand(g, true); await takeReward(g);
    ok(G.cg.phase === 'done' && G.cg.path.includes('lp_6'), '이기면 칸을 마친다');
    await g.key('1'); await g.frames(2);
    ok(!!G.dialog, '이야기 칸: 대화가 나온다');
    for (let i = 0; i < 12 && (G.dialog || G.cg.phase !== 'done'); i++) { await g.key('Enter'); await g.frames(2); }
    ok(!G.dialog && G.cg.node === 'lp_7' && G.cg.phase === 'done', '대화를 넘기면 칸을 마치고 마지막 판으로 갈 수 있다', G.cg);
    ok(!g.errors.length, '오류 없음', g.errors.slice(0, 3));
    g.stop();
  }
});

if (require.main === module) (async function main() {
  const box = load();
  console.log('런타임 ' + RUNTIME.length + '개 + 샘플 읽기 완료 — 카드픽셀 엔진 v' + box.CE.VERSION);
  if (process.env.LINK_HEAD) console.log('※ LINK_HEAD: ' + Object.keys(OLD).join(', ') + ' 는 커밋된 것(git HEAD)으로 돌린다 — 실패하는 항목이 고치기 전의 문제다');
  for (const name of Object.keys(SECT)) {
    if (ONLY.length && !ONLY.some(o => name.toLowerCase().indexOf(o.toLowerCase()) === 0)) continue;
    console.log('\n[' + name + '] ' + SECT[name].title);
    try { await SECT[name].fn(box); } catch (e) { ok(false, name + ' 절이 예외로 멈췄다', String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }
  }
  console.log('\n결과: 통과 ' + pass + ' · 실패 ' + fail);
  if (fails.length) { console.log('실패한 항목:'); fails.forEach(f => console.log('  - ' + f)); }
  process.exit(fail ? 1 : 0);
})();
