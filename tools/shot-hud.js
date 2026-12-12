#!/usr/bin/env node
/* 화면 틀(HUD)과 스킨(app/js/runtime/skin.js) 검증: 브라우저 없이 node-canvas 로 실제 프레임을 PNG 로 뽑는다 (tools/shot-table.js 와 같은 방식).
   사용:  NODE_PATH=<canvas 가 깔린 node_modules> node tools/shot-hud.js [출력 폴더 — 안 주면 임시 폴더] [--only=장면 이름 일부] [--x=1|3 (한 배율만)] [--name=화면_ (파일 이름 머리)]
          (또는 --canvas=<canvas 모듈 경로>)
   뽑는 것: 전투_걸음마다 · 전투_턴제 · 전투_메뉴 · 전투_가방기록 · 탐험 · 대전 · 대전_단추 · 탁자_보스 · 속삭임 · 탁자_속삭임 · 갈림길 · 길지도 · 제목 · 메뉴 · 상점 · 보상 · 덱 · 대화 · 아이콘(기본 그림 모음, 6배)
           — 각각 640×360(_1x)과 3배 해상도(_3x)
   확인하는 것: ① 장면마다 그리기 오류가 없는가  ② 게임 화면 그림(P.settings.uiArt)을 모두 떼어도 점 하나까지 같은 화면인가 · 픽셀아트의 그림을 고치면 화면이 바뀌는가
               ③ 전투 화면의 단추가 화면 안에 있고 서로 겹치지 않는가 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const args = process.argv.slice(2), opt = (k) => { const a = args.find(s => s.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : null; };
let Canvas;
try { Canvas = require(opt('canvas') || 'canvas'); } catch (e) { console.error('canvas 모듈을 찾지 못했습니다. NODE_PATH 또는 --canvas=경로 로 알려 주세요.\n' + e.message); process.exit(2); }
const ROOT = path.resolve(__dirname, '..'), APP = path.join(ROOT, 'app');
const OUT = path.resolve(args.find(a => a.indexOf('--') !== 0) || path.join(require('os').tmpdir(), 'card-engine-shot-hud'));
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
const save = (g, name) => { const f = path.join(OUT, HEAD + name + '.png'); fs.writeFileSync(f, g.cv.toBuffer('image/png')); return f; };
const byId = (list, id) => (list || []).find(q => q.id === id);
const quiet = (g) => { g.G.toasts = []; };
// 맵 전투를 연다: 샘플 시작 맵에서 그대로 X.startBattle()
function battle(W, g, rule) {
  if (rule) g.P.settings.telegraph = Object.assign({}, g.P.settings.telegraph || {}, { move: rule });
  g.X.newGame(); W.step(10); g.G.dialog = null; g.G.dialogQ = [];
  // 적 가까이로 옮겨 놓고 시작한다 (전투 범위 안에 적이 있어야 전투가 열린다)
  const G = g.G, p = G.player, foes = G.units.filter(u => u.alive && u.side === 'enemy'), f = foes.sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  if (f) for (const d of [[-3, 0], [3, 0], [0, 3], [0, -3], [-2, 1], [2, 1]]) { const x = f.x + d[0], y = f.y + d[1]; if (g.X.paths(p.x, p.y, 60, u => !!u.follower).get(x + ',' + y)) { p.x = p.vx = x; p.y = p.vy = y; break; } }
  g.X.startBattle(); W.step(50); quiet(g);
  if (!G.battle) throw new Error('전투가 열리지 않았다 (가까운 적 없음)');
}
const SCENES = {
  '전투_걸음마다': async (W, g) => { battle(W, g, 'tick'); const p = g.G.player; p.block = 5; },
  '전투_턴제': async (W, g) => { battle(W, g, 'only'); const B = g.G.battle; B.energy = 0; B.focus = B.units.find(u => u.alive && u.side === 'enemy') || null; },
  '전투_메뉴': async (W, g) => { g.P.settings.autoBattle = true; battle(W, g, 'tick'); const B = g.G.battle; B.menu = true; B.redraws = 1; B.exhaust.push(B.draw[0] || {}); const it = g.P.items.find(q => q.kind === 'heal'); if (it) g.G.items[it.id] = 2; },
  '전투_가방기록': async (W, g) => {
    battle(W, g, 'free'); const B = g.G.battle; const it = g.P.items.filter(q => q.kind === 'heal' || q.kind === 'code'); it.slice(0, 3).forEach(q => { g.G.items[q.id] = 2; }); B.bag = true; B.showLog = true;
    B.log = ['▶ 1턴', '주인공: 찌르기 → 슬라임 5 피해', '슬라임: 몸통 박치기 → 주인공 3 피해']; B.auto = false;
  },
  // 옆 칸에 덫이 있을 때 뜨는 "덫 해제" 단추 (행동력 아이콘)
  '전투_덫': async (W, g) => {
    battle(W, g, 'tick'); const G = g.G, p = G.player, tr = g.P.traps.find(t => (t.kind || 'trap') === 'trap');
    if (tr && g.X.placeTrap) { const c = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(d => [p.x + d[0], p.y + d[1]]).find(q => !g.X.unitAt(q[0], q[1])); if (c) { g.X.placeTrap(tr.id, c[0], c[1], null, 0); G.traps.forEach(t => { t.seen = true; }); } }
    G.battle.auto = false; W.step(3);
  },
  '탐험': async (W, g) => { g.X.newGame(); W.step(30); g.G.dialog = null; g.G.dialogQ = []; const q = g.P.quests[0]; if (q && g.X.startQuest) g.X.startQuest(q.id); g.G.gold = 128; W.step(5); quiet(g); },
  '대전': async (W, g) => { g.X.preview('hand', 'du_goblin'); W.step(40); quiet(g); g.G.player.block = 4; },
  '대전_단추': async (W, g) => { g.X.preview('hand', 'du_goblin'); W.step(40); quiet(g); const B = g.G.battle; B.menu = true; B.energy = 0; },
  '탁자_보스': async (W, g) => { g.X.newGame(); g.X.startDuel(Object.assign({}, byId(g.P.duels, 'du_lamp_boss') || g.P.duels[0], { view: 'table' })); W.step(40); quiet(g); },
  '속삭임': async (W, g) => {
    const d = byId(g.P.duels, 'du_goblin') || g.P.duels[0];
    g.X.newGame(); g.X.startDuel(Object.assign({}, d, { view: '', modes: [{ type: 'tempt', will: 0, bribe: true, price: 3, offers: 2, fate: 'join' }] })); W.step(30); quiet(g);
    if (g.X.whisper) g.X.whisper(0);
  },
  '탁자_속삭임': async (W, g) => {
    g.X.newGame(); g.X.startDuel(Object.assign({}, byId(g.P.duels, 'du_lamp_tavern') || g.P.duels[0], { view: 'table', modes: [{ type: 'tempt', will: 0, bribe: true, price: 3, offers: 2, fate: 'join' }] })); W.step(30); quiet(g);
    if (g.X.whisper) g.X.whisper(0);
  },
  '갈림길': async (W, g) => {
    const run = g.P.runs.find(r => !r.view && r.nodes.some(n => (n.next || []).length > 1)) || g.P.runs.find(r => !r.view) || g.P.runs[0];
    g.X.preview('hub', run.id); W.step(5); if (g.G.cg) { g.G.cg.view = ''; const n = run.nodes.find(q => (q.next || []).length > 1); if (n) { g.G.cg.path = [n.id]; g.G.cg.node = n.id; g.G.cg.phase = 'done'; } } W.step(20); quiet(g);
  },
  '길지도': async (W, g) => { const run = byId(g.P.runs, 'rn_lamp') || g.P.runs[0], ids = run.nodes.map(n => n.id); g.X.preview('tablehub', run.id); g.G.cg.path = ids.slice(0, 2); g.G.cg.node = ids[1]; g.G.cg.phase = 'done'; W.step(20); quiet(g); },
  '제목': async (W, g) => { W.step(20); },
  '제목_이어하기': async (W, g) => { g.X.readSave = () => ({ v: 1 }); W.step(20); },
  '캐릭터선택': async (W, g) => { g.G.scene = 'pick'; W.step(20); },
  '메뉴': async (W, g) => { g.X.newGame(); W.step(10); g.G.dialog = null; g.G.dialogQ = []; g.X.openMenu(); W.step(10); quiet(g); },
  '상점': async (W, g) => {
    g.X.newGame(); W.step(10); g.G.dialog = null; g.G.dialogQ = []; g.G.gold = 200;
    let shop = null; g.P.maps.forEach(m => m.objects.forEach(o => { if (!shop && (o.goods || []).length) shop = o; }));
    g.X.openShop(shop || { name: '상점', goods: g.P.items.slice(0, 4).map(i => ({ item: i.id })), buys: true, healPrice: 10, removePrice: 30 }); W.step(10); quiet(g);
  },
  '보상': async (W, g) => { g.X.preview('reward'); W.step(10); quiet(g); },
  '덱': async (W, g) => { g.X.preview('deck'); W.step(10); quiet(g); },
  '승리': async (W, g) => { g.G.end = { win: true }; g.G.scene = 'end'; W.step(10); },
  '대화': async (W, g) => { g.X.newGame(); W.step(10); g.G.dialog = null; g.G.dialogQ = []; g.X.say('촌장', '마을을 지나 탑으로 가게. 길은 험하지만 자네라면 해낼 걸세.', ['알겠습니다', '조금 더 준비하고요']); g.X.toast('열쇠를 얻었다', '#7dff8a'); W.step(60); }
};
// 기본 그림 모음: 역할마다 6배로 늘어놓는다 (그림체를 눈으로 본다)
function sheet(W) {
  const list = W.CE.uiArtDefaults(), k = 6, cv = Canvas.createCanvas(1240, 760), c = cv.getContext('2d');
  c.fillStyle = '#39507a'; c.fillRect(0, 0, 1240, 760); c.fillStyle = '#1c2238'; c.fillRect(0, 96, 1240, 100);
  let x = 10, y = 10, rowH = 0;
  const put = (s, px, name, x, y) => { px.forEach((col, i) => { if (col) { c.fillStyle = col; c.fillRect(x + (i % s.w) * k, y + Math.floor(i / s.w) * k, k, k); } }); c.fillStyle = '#ffffff'; c.font = '11px sans-serif'; c.fillText(name, x, y + s.h * k + 12); };
  list.forEach(q => {
    const s = q.sprite, n = 1 + (s.frames || []).length;
    for (let f = 0; f < n; f++) {
      if (x + s.w * k > 1230) { x = 10; y += rowH + 26; rowH = 0; }
      put(s, f ? s.frames[f - 1] : s.px, q.role.replace(/^ic_/, '') + (n > 1 ? ' ' + (f + 1) : ''), x, y);
      if (s.w <= 11 && y < 90) put(s, s.px, '', x, y + 100);                                              // 작은 아이콘은 판 색 위에도 한 번
      x += s.w * k + 14; rowH = Math.max(rowH, s.h * k + (s.w <= 11 && y < 90 ? 100 : 0));
    }
  });
  const f = path.join(OUT, HEAD + '아이콘.png'); fs.writeFileSync(f, cv.toBuffer('image/png')); return f;
}

(async () => {
  const W = world(), only = opt('only'), xs = opt('x') ? [Number(opt('x'))] : [1, 3], files = [], bad = [];
  if (!W.CE.UI_ART) { console.error('runtime/skin.js 가 읽히지 않았다 (index.html 의 스크립트 목록 확인)'); process.exit(1); }
  for (const name of Object.keys(SCENES)) {
    if (only && name.indexOf(only) < 0) continue;
    for (const hires of xs) {
      const g = game(W, hires);
      try { await SCENES[name](W, g); await W.tick(); W.step(3); } catch (e) { g.errs.push('장면 준비: ' + (e && e.stack || e)); }
      files.push(save(g, name + '_' + hires + 'x'));
      if (g.errs.length) bad.push(name + ' (' + hires + 'x): ' + g.errs.slice(0, 3).join(' | '));
      if (hires === xs[0] && name.indexOf('전투_') === 0) btnCheck(g, name);
      g.gm.stop();
    }
  }
  if (!only || '아이콘'.indexOf(only) >= 0) files.push(sheet(W));
  // ② 게임 화면 그림: (가) 이어 둔 것을 모두 떼어도 같은 화면 (나) 그림 하나를 고치면 화면이 달라진다 — 같은 시각·같은 난수로 견준다
  if (!only) {
    const shot = async (name, tweak) => { W.setClock(5000); const g = game(W, 1, tweak); await SCENES[name](W, g); await W.tick(); W.step(3); const b = g.cv.getContext('2d').getImageData(0, 0, 640, 360).data; g.errs.forEach(e => bad.push('게임 화면 그림 (' + name + '): ' + e)); g.gm.stop(); return b; };
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };
    const out = [], base = {};
    for (const name of ['전투_메뉴', '전투_턴제', '전투_덫', '탐험', '대전']) {
      base[name] = await shot(name);
      const n = diff(base[name], await shot(name, (P) => { delete P.settings.uiArt; })), m = diff(base[name], await shot(name, (P) => { P.settings.uiArt = { ic_gear: 'sp_none', orb_energy: '' }; }));
      out.push(name + ' ' + n + '/' + m); if (n || m) bad.push('게임 화면 그림을 떼면 화면이 달라진다: ' + name + ' (' + n + '점, 지워진 그림을 가리킬 때 ' + m + '점)');
    }
    console.log('[확인 2-가] 게임 화면 그림을 모두 뗀 프로젝트 / 지워진 그림을 가리키는 프로젝트 — 샘플과 다른 점 수 (0 이어야 함): ' + out.join(' · '));
    const where = { ic_heart: '탐험', ic_shield: '대전', ic_coin: '탐험', ic_gem: '탐험', ic_energy: '전투_덫', ic_star: '탐험', ic_turn: '대전', ic_foe: '대전', ic_sword: '전투_턴제', ic_move: '전투_메뉴', ic_alert: '전투_메뉴', ic_eye: '전투_메뉴',
      ic_gear: '전투_메뉴', ic_hourglass: '전투_메뉴', ic_bag: '전투_메뉴', ic_log: '전투_메뉴', ic_auto: '전투_메뉴', ic_quest: '탐험', ic_deck: '탐험', ic_discard: '전투_메뉴', pile_draw: '전투_메뉴', pile_discard: '전투_메뉴',
      orb_energy: '전투_메뉴', orb_mind: '전투_메뉴', gem_energy: '대전', panel_rivet: '탐험' };
    const res = [];
    for (const a of W.CE.UI_ART) {
      const name = where[a.role];
      if (name == null) { bad.push('확인 2-나 에 빠진 역할: ' + a.role); continue; }
      if (!name) { res.push(a.role + ' (샘플 화면에 안 나옴 — 건너뜀)'); continue; }
      const n = diff(base[name], await shot(name, (P) => { const sp = byId(P.sprites, (P.settings.uiArt || {})[a.role]); if (!sp) throw new Error('샘플에 게임 화면 그림이 이어져 있지 않다: ' + a.role); [sp.px].concat(sp.frames || []).forEach(px => px.forEach((c, i) => { px[i] = '#ff00ff'; })); }));
      res.push(a.role + ' ' + n); if (!n) bad.push('그림을 고쳐도 화면이 그대로다: ' + a.role + ' (' + name + ')');
    }
    console.log('[확인 2-나] 역할마다 픽셀아트의 그림을 자홍색으로 칠했을 때 달라진 점 수 (0 이면 그 그림이 화면에 쓰이지 않는 것): ' + res.join(' · '));
  }
  console.log('뽑은 그림:\n  ' + files.join('\n  '));
  if (bad.length) { console.log('문제:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('오류 없음');

  // ③ 전투 화면의 단추: 화면 안에 있고, 오른쪽 단추 줄끼리 겹치지 않는가 (손패·자리 영역은 빼고 본다)
  function btnCheck(g, name) {
    const bs = g.X.btns.filter(b => b.x >= 640 - 90 && b.w <= 80 && b.h <= 22), out = bs.filter(b => b.x < 0 || b.y < 0 || b.x + b.w > 640 || b.y + b.h > 360);
    let over = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) over++; }
    console.log('[확인 3] ' + name + ': 오른쪽 단추 ' + bs.length + '개 [' + bs.map(b => b.x + ',' + b.y + ' ' + b.w + '×' + b.h).join(' · ') + '] 화면 밖 ' + out.length + ' · 겹침 ' + over);
    if (out.length || over) bad.push(name + ': 단추가 화면 밖이거나 겹친다');
  }
})().catch(e => { console.error(e); process.exit(1); });
