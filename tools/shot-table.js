#!/usr/bin/env node
/* 탁자 시점 화면(app/js/runtime/table.js) 검증: 브라우저 없이 node-canvas 로 실제 프레임을 PNG 로 뽑고, 자리 좌표를 수치로 확인한다.
   사용:  NODE_PATH=<canvas 가 깔린 node_modules> node tools/shot-table.js [출력 폴더 — 안 주면 임시 폴더] [--only=장면 이름 일부]
          (또는 --canvas=<canvas 모듈 경로>. 프로젝트 package.json 은 건드리지 않는다 — 다른 폴더에서 `npm i canvas` 해 두고 경로만 알려 준다)
   뽑는 것: 탁자_기본 · 탁자_판주그림 · 탁자_세줄 · 탁자_어둠(_보스) · 탁자_지형유혹(_가리킴) · 탁자_속삭임 · 탁자_길지도(_중간·_처음) · 탁자_상대고르기 · 원래대전(탁자 아님)
           · 그림바꿈_대전 · 그림바꿈_길지도 (픽셀아트의 "탁자 · …" 그림을 고친 프로젝트 — 고친 것이 화면에 나오는지 눈으로 본다) — 각각 640×360(_1x)과 3배 해상도(_3x)
   확인하는 것: ① 탁자가 아닌 대전은 table.js 가 있든 없든 같은 그림인가  ② 마우스→자리(X.tileHook), 예상 피해 좌표(X.duelPos)가 패를 그린 곳과 맞는가  ③ 지형 방식의 자리 옮기기가 탁자 좌표로 되는가
               ④ 탁자 화면 그림(P.settings.tableArt): 이어 둔 것을 모두 떼어도(다른 프로젝트) 점 하나까지 같은 화면인가 · 픽셀아트의 그림을 고치면 그 자리의 화면이 바뀌는가
               ⑤ 방 조립은 한 번만 하고(프레임마다 다시 하지 않고), 게임 도중 그림이 바뀌면(CE.invalidateSprite) 새로 조립하는가
   전투 방식은 runtime/modes.js 의 진짜 것을 쓴다. modes.js 가 없을 때만 어둠·지형·유혹·제안을 가짜 X.* 함수로 흉내 낸다. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const args = process.argv.slice(2), opt = (k) => { const a = args.find(s => s.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : null; };
let Canvas;
try { Canvas = require(opt('canvas') || 'canvas'); } catch (e) { console.error('canvas 모듈을 찾지 못했습니다. NODE_PATH 또는 --canvas=경로 로 알려 주세요.\n' + e.message); process.exit(2); }
const ROOT = path.resolve(__dirname, '..'), APP = path.join(ROOT, 'app');
const OUT = path.resolve(args.find(a => a.indexOf('--') !== 0) || path.join(require('os').tmpdir(), 'card-engine-shot-table'));
fs.mkdirSync(OUT, { recursive: true });

// index.html 의 런타임 스크립트 차례 (+ modes.js 가 있으면 duel.js 뒤, table.js 는 그 뒤, 마지막에 sample.js)
function scriptList(withTable) {
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  let list = [...html.matchAll(/<script src="(js\/runtime\/[^"]+)"/g)].map(m => m[1]).filter(s => !/\/(modes|table)\.js$/.test(s));
  const at = list.indexOf('js/runtime/duel.js') + 1, extra = [];
  if (fs.existsSync(path.join(APP, 'js/runtime/modes.js'))) extra.push('js/runtime/modes.js');
  if (withTable) extra.push('js/runtime/table.js');
  list.splice(at, 0, ...extra);
  return list.concat(['js/sample.js']);
}
// 브라우저 흉내: 캔버스·시계·프레임만 있는 최소한의 창
function world(withTable) {
  let clock = 1000, seed = 12345; const rafs = [];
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
  scriptList(withTable).forEach(f => vm.runInContext(fs.readFileSync(path.join(APP, f), 'utf8'), ctx, { filename: f }));
  return {
    CE: sb.CE, sb,
    reseed: (v) => vm.runInContext('Math.random.seed(' + (v || seed) + ')', ctx),
    setClock: (v) => { clock = v; },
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
const save = (g, name) => { const f = path.join(OUT, name + '.png'); fs.writeFileSync(f, g.cv.toBuffer('image/png')); return f; };
const hover = (g, x, y) => { const s = g.X.tableView.slot(x, y); if (!s) return; g.X.mouse.x = s.cx; g.X.mouse.y = s.y + s.h / 2; g.X.mouse.tile = g.X.tileHook(g.X.mouse.x, g.X.mouse.y); };

const DEALER = { name: '판주', color: '#e8a33d', lines: { start: ['비가 길겠구먼. 한 판 놓고 가시게.', '패는 거짓말을 안 하지.'], hit: ['아프겠구먼.'], hurt: ['허, 그 패를 잡아?'], win: ['다음 배는 없네.'], lose: ['…잘 놓으셨네.'] } };
const byId = (list, id) => (list || []).find(q => q.id === id);
const enemies = (g) => g.G.units.filter(u => u.alive && u.side === 'enemy');
// 대전을 연다. 샘플에 그 대전이 없으면(예전 샘플) 기본 상대로 임시 대전을 만든다. over = 덮어쓸 값 (dealer.sprite 를 비우면 코드로 그린 탈 판주가 나온다)
function open(g, id, over) {
  const P = g.P, foe = P.chars.find(c => c.side === 'enemy');
  const base = byId(P.duels, id) || { name: '시험 대전', foes: [foe.id, foe.id], reward: 'none' };
  const def = Object.assign({}, base, { view: 'table', dealer: Object.assign({}, DEALER, base.dealer || {}, { sprite: '' }) }, over || {});
  if (!g.G.player) g.X.newGame();
  g.X.startDuel(def);
  if (def.modes && def.modes.length && !(g.X.modes && g.X.modes().length)) fakeModes(g, { dark: def.modes.some(m => m.type === 'dark'), terrain: def.modes.some(m => m.type === 'terrain'), charm: def.modes.some(m => m.type === 'tempt') });
  return def;
}
const ROW = { layout: 'fixed', cells: { '3,1': 'high', '2,1': 'cover', '1,1': 'altar', '4,1': 'fire', '5,1': 'mire', '6,1': 'altar', '7,1': 'high' }, move: 1 };
// 장면마다: 게임을 띄우고 상태를 만든 뒤 몇 프레임 돌린다
const SCENES = {
  // 판주의 상황별 얼굴·몸짓 (runtime/table.js 의 st.act)
  '판주_평소': async (W, g) => { open(g, 'du_lamp_first'); W.step(40); g.G.toasts = []; g.X.dealerAct('rest', 1); W.step(2, 16); },
  '판주_말함': async (W, g) => { open(g, 'du_lamp_first'); W.step(40); g.G.toasts = []; g.X.dealerAct('talk', 9000); W.step(10, 16); },
  '판주_웃음': async (W, g) => { open(g, 'du_lamp_first'); W.step(40); g.G.toasts = []; g.X.dealerAct('hit', 9000); W.step(1, 16); },
  '판주_찡그림': async (W, g) => { open(g, 'du_lamp_first'); W.step(40); g.G.toasts = []; g.X.dealerAct('hurt', 9000); W.step(9, 16); },
  '탁자_기본': async (W, g) => {
    open(g, 'du_lamp_first'); W.step(40);
    const foes = enemies(g), st = g.P.statuses.filter(s => !s.hide);
    foes[0].block = 4; if (st[0]) foes[0].st[st[0].id] = 2; if (st[1]) g.G.player.st[st[1].id] = 3; g.G.player.block = 6; g.G.battle.focus = foes[1] || null;
    g.X.tableView.say('start'); g.G.toasts = [];
  },
  '탁자_판주그림': async (W, g) => { const d = byId(g.P.duels, 'du_lamp_first'); open(g, 'du_lamp_first', d && d.dealer ? { dealer: d.dealer } : {}); W.step(40); g.G.toasts = []; },
  '탁자_세줄': async (W, g) => {
    const ids = g.P.chars.filter(c => c.side === 'enemy').map(c => c.id), al = g.P.chars.filter(c => c.side !== 'enemy' && c.side !== 'player').slice(0, 1).map(c => c.id);
    open(g, null, { name: '세 줄 시험', foes: [0, 1, 2, 3, 4, 5].map(i => ids[i % ids.length]), allies: al.concat(al, al, al), reward: 'none' }); W.step(40);
    const foes = enemies(g); foes[1].block = 3; const st = g.P.statuses.filter(s => !s.hide); if (st[0]) foes[4].st[st[0].id] = 2; g.G.toasts = [];
  },
  '탁자_어둠': async (W, g) => { open(g, 'du_lamp_dark', { modes: [{ type: 'dark', light: 2, burn: 3, min: 1, miss: 50, hide: true }] }); W.step(40); g.G.toasts = []; },
  '탁자_어둠_보스': async (W, g) => { open(g, 'du_lamp_boss'); W.step(40); g.G.toasts = []; },
  '탁자_지형유혹': async (W, g) => {
    open(g, 'du_lamp_tavern', { modes: [Object.assign({ type: 'terrain' }, ROW), { type: 'tempt', will: 0, bribe: true, price: 3, offers: 0, fate: 'join' }] }); W.step(40);
    const foes = enemies(g); foes.forEach((u, i) => { u.charm = [2, 5, 0][i % 3]; }); g.G.toasts = [];
  },
  '탁자_지형유혹_가리킴': async (W, g) => { await SCENES['탁자_지형유혹'](W, g); const foes = enemies(g); hover(g, foes[0].x, foes[0].y); },
  '탁자_속삭임': async (W, g) => {
    open(g, 'du_lamp_tavern', { modes: [{ type: 'tempt', will: 0, bribe: true, price: 3, offers: 2, fate: 'join' }] }); W.step(30); g.G.toasts = [];
    if (g.X.whisper) g.X.whisper(0);
    if (!g.G.battle.offer) g.G.battle.offer = { title: '그 패, 내가 물러 주지. 대신 자네 패 한 장을 내게 맡기게.', gain: '상대 하나가 판에서 물러난다', cost: '손패에서 무작위 카드 1장 소멸', canRefuse: true, refuseCost: 2, accept() {}, refuse() {} };
    if (!g.X.modeOverlay) g.X.modeOverlay = () => { if (g.G.battle && g.G.battle.offer && g.X.drawOffer) g.X.drawOffer(); };
  },
  '탁자_길지도': async (W, g) => {
    const run = byId(g.P.runs, 'rn_lamp') || g.P.runs[0], ids = run.nodes.map(n => n.id);
    g.X.preview('tablehub', run.id); g.G.cg.path = ids.slice(0, 1); g.G.cg.node = ids[0]; g.G.cg.phase = 'done'; W.step(20);
  },
  '탁자_길지도_중간': async (W, g) => {
    const run = byId(g.P.runs, 'rn_lamp') || g.P.runs[0], ids = run.nodes.map(n => n.id), k = Math.min(4, ids.length - 2);
    g.X.preview('tablehub', run.id); g.G.cg.path = ids.slice(0, k + 1).filter((id, i) => i !== 2); g.G.cg.node = ids[k]; g.G.cg.phase = 'done'; W.step(20);
  },
  '탁자_길지도_처음': async (W, g) => { g.X.preview('tablehub', 'rn_trial'); W.step(20); },
  '탁자_상대고르기': async (W, g) => {
    const run = g.P.runs.find(r => r.nodes.some(n => n.kind === 'pick')), n = run.nodes.find(q => q.kind === 'pick'), i = run.nodes.indexOf(n);
    g.X.preview('tablehub', run.id); g.G.cg.path = run.nodes.slice(0, i).map(q => q.id); g.G.cg.node = n.id; g.G.cg.phase = 'pick'; W.step(20);
  },
  '원래대전': async (W, g) => { g.X.preview('hand', 'du_goblin'); W.step(40); },
  // 픽셀아트에서 그림을 고친 프로젝트 (game() 의 tweak = repaint): 붉은 탈 · 푸른 돌 받침 · 초록 패 뒷면 · 흰 벽 줄무늬 · 붉은 나뭇결 / 푸른 종이 · 네모 아이콘 · 흰 말
  '그림바꿈_대전': async (W, g) => {
    open(g, 'du_lamp_dark', { modes: [{ type: 'dark', light: 2, burn: 3, min: 1, miss: 50, hide: true }, Object.assign({ type: 'terrain' }, ROW)] }); W.step(40); g.G.toasts = [];
  },
  '그림바꿈_길지도': async (W, g) => { await SCENES['탁자_길지도_중간'](W, g); }
};
// 그림 고치기: 픽셀아트 탭에서 하는 일(스프라이트의 px 를 바꾼다)을 그대로 흉내 낸다. 역할이 가리키는 P.sprites 의 그림만 건드린다
const spriteOf = (P, role) => byId(P.sprites, (P.settings.tableArt || {})[role]);
const recolor = (P, role, fn) => { const sp = spriteOf(P, role); if (!sp) throw new Error('샘플에 탁자 화면 그림이 이어져 있지 않다: ' + role); [sp.px].concat(sp.frames || []).forEach(px => px.forEach((c, i) => { px[i] = fn(c, i % sp.w, Math.floor(i / sp.w)) || 0; })); return sp; };
function repaint(P) {
  recolor(P, 'dealer', c => (c === '#8a6238' ? '#c0392b' : c === '#b0834a' ? '#e8604f' : c === '#5c3f24' ? '#7a1f16' : c));   // 탈을 붉게
  recolor(P, 'robe', c => (c === '#0c0e16' ? '#3a1c5a' : c));                                                              // 도포를 보라로
  recolor(P, 'mat_high', c => (c === '#6a6258' ? '#3f6fb0' : c));                                                         // 돌 받침을 푸르게
  recolor(P, 'back', c => (c === '#2b2238' ? '#1f6b3a' : c === '#3c3150' ? '#3fae55' : c));                                // 패 뒷면을 초록으로
  recolor(P, 'wall', (c, x, y) => (y % 8 === 0 ? '#3a4a6a' : c));                                                          // 벽에 줄무늬
  recolor(P, 'wood', c => (c === '#4b3322' ? '#5a2a2a' : c));                                                              // 탁자를 붉은 나무로
  recolor(P, 'flame', c => (c === '#e8a33d' ? '#41a6f6' : c === '#ffcf6b' ? '#73eff7' : c));                               // 불꽃을 푸르게
  recolor(P, 'paper', c => (c === '#b7a47a' ? '#8fb0c8' : c));                                                             // 지도 종이를 푸르게
  recolor(P, 'piece', c => (c === '#e8a33d' || c === '#ffcf6b' ? '#ffffff' : c));                                          // 말을 희게
  recolor(P, 'icon_battle', (c, x, y) => (x >= 2 && x <= 8 && y >= 2 && y <= 8 ? '#000000' : 0));                          // 대전 아이콘을 네모로
}
// modes.js 흉내 (modes.js 가 없을 때 탁자 쪽 그림만 보려고)
function fakeModes(g, o) {
  const X = g.X;
  X.modes = () => [o.dark && { type: 'dark' }, o.terrain && { type: 'terrain' }, o.charm && { type: 'tempt', bribe: true }].filter(Boolean);
  X.modeOn = (t) => X.modes().find(m => m.type === t) || null;
  X.lightLevel = () => (o.dark ? { now: 2, burnIn: 1 } : null);
  X.lightAt = (x, y) => !o.dark || (x >= 2 && x <= 5);
  X.unitHidden = (u) => !!o.dark && u.side === 'enemy' && !X.lightAt(u.x, u.y);
  const TR = { high: { name: '고지', color: '#e2b65a' }, cover: { name: '엄폐', color: '#7fa8c9' }, mire: { name: '늪', color: '#6f8f4e' }, fire: { name: '불길', color: '#ff7a3c' }, altar: { name: '제단', color: '#c79bff' } };
  X.terrainAt = (x, y) => { const id = o.terrain && ROW.cells[x + ',' + y]; return id ? Object.assign({ id, desc: '' }, TR[id]) : null; };
  X.charmOf = (u) => (o.charm && u.side === 'enemy' ? { now: u.charm || 0, will: 5 } : null);
  X.bribeCost = () => 9;
  X.modeHud = () => []; X.modeActions = () => [];
}

(async () => {
  const W = world(true), W0 = world(false), only = opt('only'), files = [], bad = [];
  for (const name of Object.keys(SCENES)) {
    if (only && name.indexOf(only) < 0) continue;
    for (const hires of [1, 3]) {
      const g = game(W, hires, name.indexOf('그림바꿈') === 0 ? repaint : null);
      try { await SCENES[name](W, g); await W.tick(); W.step(3); } catch (e) { g.errs.push('장면 준비: ' + (e && e.stack || e)); }
      files.push(save(g, name + '_' + hires + 'x'));
      if (g.errs.length) bad.push(name + ' (' + hires + 'x): ' + g.errs.join(' | '));
      if (hires === 1 && name === '탁자_기본') check(g, false);
      if (hires === 1 && name === '탁자_지형유혹') moveCheck(g);
      if (hires === 1 && name === '탁자_세줄') check(g, true);
      g.gm.stop();
    }
  }
  // ① 탁자가 아닌 대전: table.js 를 읽은 것과 안 읽은 것이 점 하나까지 같은가
  {
    const shot = async (Wd) => { const g = game(Wd, 1); g.X.preview('hand', 'du_goblin'); if (g.G.duel && g.G.duel.def.view) throw new Error('비교할 대전이 탁자 대전이다'); Wd.step(40); await Wd.tick(); Wd.step(3); const b = g.cv.getContext('2d').getImageData(0, 0, 640, 360).data; const hook = JSON.stringify(g.X.tileHook(200, 120)) + JSON.stringify(g.X.duelPos(4, 1)); g.gm.stop(); return { b, hook, errs: g.errs }; };
    const a = await shot(W), b = await shot(W0);
    let diff = 0; for (let i = 0; i < a.b.length; i++) if (a.b[i] !== b.b[i]) diff++;
    console.log('[확인 1] 탁자 아닌 대전: table.js 있음/없음 다른 값 ' + diff + '개 (0 이어야 함), tileHook·duelPos ' + (a.hook === b.hook ? '같음 ' : '다름! ') + a.hook);
    if (diff || a.hook !== b.hook) bad.push('탁자 아닌 대전이 달라짐');
    a.errs.concat(b.errs).forEach(e => bad.push('원래 대전: ' + e));
  }
  // ④ 탁자 화면 그림: (가) 이어 둔 것을 모두 떼어도 같은 화면 (나) 그림 하나를 고치면 화면이 달라진다 — 같은 시각·같은 난수로 견준다
  if (!only) {
    const shot = async (name, tweak) => { W.setClock(5000); const g = game(W, 1, tweak); await SCENES[name](W, g); await W.tick(); W.step(3); const b = g.cv.getContext('2d').getImageData(0, 0, 640, 360).data; g.errs.forEach(e => bad.push('탁자 화면 그림 (' + name + '): ' + e)); g.gm.stop(); return b; };
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };
    const out = [];
    for (const name of ['탁자_기본', '탁자_어둠', '탁자_지형유혹', '탁자_속삭임', '탁자_세줄', '탁자_길지도_중간', '탁자_상대고르기']) {
      const a = await shot(name), b = await shot(name, (P) => { delete P.settings.tableArt; }), c = await shot(name, (P) => { P.settings.tableArt = { dealer: 'sp_none', wood: '' }; }), n = diff(a, b), m = diff(a, c);
      out.push(name + ' ' + n + '/' + m); if (n || m) bad.push('탁자 화면 그림을 떼면 화면이 달라진다: ' + name + ' (' + n + '점, 지워진 그림을 가리킬 때 ' + m + '점)');
    }
    console.log('[확인 4-가] 탁자 화면 그림을 모두 뗀 프로젝트 / 지워진 그림을 가리키는 프로젝트 — 샘플과 다른 점 수 (0 이어야 함): ' + out.join(' · '));
    const each = [['dealer', '판주_평소'], ['dealer_talk', '판주_말함'], ['dealer_laugh', '판주_웃음'], ['dealer_hurt', '판주_찡그림'], ['robe', '탁자_기본'], ['sleeve', '탁자_기본'], ['wall', '탁자_기본'], ['beam', '탁자_기본'], ['sill', '탁자_기본'], ['pillar', '탁자_기본'], ['window', '탁자_기본'], ['night', '탁자_기본'], ['view', '탁자_기본'], ['lantern', '탁자_기본'], ['floor', '탁자_기본'],
      ['wood', '탁자_기본'], ['knot', '탁자_기본'], ['lamp', '탁자_기본'], ['flame', '탁자_기본'], ['candle', '탁자_어둠'], ['back', '탁자_어둠'], ['mat_high', '탁자_지형유혹'], ['mat_cover', '탁자_지형유혹'], ['mat_mire', '탁자_지형유혹'], ['mat_fire', '탁자_지형유혹'], ['mat_altar', '탁자_지형유혹'], ['fire', '탁자_지형유혹'],
      ['paper', '탁자_길지도_중간'], ['piece', '탁자_길지도_중간'], ['icon_battle', '탁자_길지도_중간'], ['icon_elite', ''], ['icon_boss', '탁자_길지도_중간'], ['icon_pick', '탁자_길지도_중간'], ['icon_shop', '탁자_길지도_중간'], ['icon_rest', '탁자_길지도_중간'], ['icon_event', '탁자_길지도_중간'], ['icon_win', '']];
    const base = {}, res = [], roles = (W.CE.TABLE_ART || []).map(a => a.role);
    roles.forEach(r => { if (!each.some(q => q[0] === r)) bad.push('확인 4-나 에 빠진 역할: ' + r); });
    for (const [role, sc] of each) {
      const name = sc.split(':')[0]; if (!name || !SCENES[name]) { res.push(role + ' (샘플 화면에 안 나옴 — 건너뜀)'); continue; }
      base[name] = base[name] || await shot(name);
      const n = diff(base[name], await shot(name, (P) => recolor(P, role, c => (c || role.indexOf('icon_') === 0 ? '#ff00ff' : 0))));   // 아이콘은 모양만 쓰이므로 빈 곳까지 채운다
      res.push(role + ' ' + n); if (!n) bad.push('그림을 고쳐도 화면이 그대로다: ' + role + ' (' + name + ')');
    }
    console.log('[확인 4-나] 역할마다 픽셀아트의 그림을 자홍색으로 칠했을 때 달라진 점 수 (0 이면 그 그림이 화면에 쓰이지 않는 것): ' + res.join(' · '));
    // ⑤ 방 조립 횟수: 옹이 그림은 방을 조립할 때만 6번 그려진다
    {
      W.setClock(5000); const g = game(W, 1); let knots = 0; const ds = W.CE.drawSprite; W.CE.drawSprite = function (c, s) { if (s && s.id === 'ta_knot') knots++; return ds.apply(this, arguments); };
      await SCENES['탁자_기본'](W, g); W.step(60); const k1 = knots, px = () => g.cv.getContext('2d').getImageData(520, 200, 1, 1).data.join(',');
      const p1 = px(), wd = spriteOf(g.P, 'wood'); wd.px.fill('#2060c0'); W.CE.invalidateSprite(wd); W.step(2); const k2 = knots, p2 = px(); W.step(30); const k3 = knots;
      W.CE.drawSprite = ds; g.gm.stop();
      console.log('[확인 5] 방 조립: 100프레임 동안 ' + k1 / 6 + '번 (1 이어야 함) · 나뭇결을 고친 뒤 ' + (k2 - k1) / 6 + '번 더(1 이어야 함), 탁자 한 점 ' + p1 + ' → ' + p2 + ' · 그 뒤 30프레임 ' + (k3 - k2) / 6 + '번 (0 이어야 함)');
      if (k1 !== 6 || k2 - k1 !== 6 || k3 !== k2 || p1 === p2) bad.push('방 조립 캐시가 어긋남');
    }
  }
  console.log('뽑은 그림:\n  ' + files.join('\n  '));
  if (bad.length) { console.log('문제:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('오류 없음');

  // 지형 방식: 빈 자리를 누르면(전투 화면의 click 경로) 주인공이 그 자리로 옮겨 가는가 — 탁자 좌표로 누른다
  function moveCheck(g) {
    const X = g.X, G = g.G, p = G.player;
    if (!X.duelMove || !X.modeOn || !X.modeOn('terrain')) { console.log('[확인 3] 자리 옮기기: modes.js 가 없어 건너뜀'); return; }
    const to = X.duelFree('P').find(q => q[1] === 1), s = to && X.tableView.slot(to[0], to[1]);
    if (!s) { console.log('[확인 3] 자리 옮기기: 빈 자리가 없어 건너뜀'); return; }
    const from = [p.x, p.y], tile = X.tileHook(s.cx, s.y + s.h / 2);
    G.battle.energy = Math.max(G.battle.energy, 2); X.mouse.tile = tile; X.scenes.battle.click(tile);
    const ok = p.x === to[0] && p.y === to[1];
    console.log('[확인 3] 자리 옮기기: 탁자의 (' + s.cx + ',' + Math.round(s.y + s.h / 2) + ') 누름 → 자리 ' + JSON.stringify(tile) + ', 주인공 ' + from + ' → ' + [p.x, p.y] + (ok ? ' (맞음)' : ' ← 안 옮겨짐'));
    if (!ok) bad.push('자리 옮기기가 안 됨');
  }
  // ② 자리마다: 그린 네모(slot) 가운데를 누르면 그 자리가 나오는가, duelPos 가 그 패 위인가, 패끼리 겹치지 않는가(한 줄일 때)
  function check(g, three) {
    const X = g.X, rows = [], TW = W.CE.VIEW.TW; let ok = true;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 8; x++) {
      const s = X.tableView.slot(x, y); if (!s) continue;
      const pts = [[s.cx, s.y + s.h / 2], [s.x + 1, s.y + 1], [s.x + s.w - 2, s.y + s.h - 2]];
      const hits = pts.map(p => X.tileHook(p[0], p[1])), dp = X.duelPos(x, y), u = X.unitAt(x, y);
      const front = (q) => { for (let yy = 2; yy > y; yy--) { const s2 = X.tableView.slot(x, yy), same = s2 && q[0] >= s2.x - 1 && q[0] < s2.x + s2.w + 1 && q[1] >= s2.y - 1 && q[1] < s2.y + s2.h + 1; if (same) return true; } for (let xx = 0; xx < 8; xx++) for (let yy = 2; yy > y; yy--) { const s2 = X.tableView.slot(xx, yy); if (s2 && q[0] >= s2.x - 1 && q[0] < s2.x + s2.w + 1 && q[1] >= s2.y - 1 && q[1] < s2.y + s2.h + 1) return true; } return false; };
      const good = hits.every((h, i) => (h && h.x === x && h.y === y) || (three && front(pts[i])));  // 세 줄일 때 앞줄 패에 가려진 곳은 앞줄이 잡히는 것이 맞다
      const dpOk = Math.abs(dp[0] + TW / 2 - s.cx) < 1 && dp[1] - 50 >= s.y - 20 && dp[1] - 50 < s.y + s.h;
      const topOk = !u || u._top == null || (u._top <= s.y && u._top > s.y - 24);
      if (!good || !dpOk || !topOk) ok = false;
      rows.push(x + ',' + y + ' 네모[' + s.x + ',' + s.y + ' ' + s.w + '×' + s.h + '] 누름→' + hits.map(h => h ? h.x + ',' + h.y : '-').join('/') + ' duelPos[' + dp.map(Math.round) + ']' + (u ? ' ' + u.name + ' 그림 위끝 ' + u._top : '') + (good && dpOk && topOk ? '' : '  ← 어긋남'));
    }
    if (!three) for (const yy of [1]) for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const p = X.tableView.slot(a, yy), q = X.tableView.slot(b, yy); if (p && q && p.far === q.far && Math.abs(p.cx - q.cx) < (p.w + q.w) / 2 + 6) { ok = false; rows.push('겹침: ' + a + ' / ' + b); } }
    const none = X.tileHook(20, 150);
    console.log('[확인 2] 자리 좌표 (' + (three ? '세 줄' : '한 줄') + '): ' + (ok && !none ? '모두 맞음' : '어긋남 있음') + ', 탁자 밖(20,150)→' + JSON.stringify(none) + '\n  ' + rows.join('\n  '));
    if (!ok || none) bad.push('자리 좌표 어긋남 (' + (three ? '세 줄' : '한 줄') + ')');
  }
})().catch(e => { console.error(e); process.exit(1); });
