#!/usr/bin/env node
/* 샘플 게임의 그림체 확인: 브라우저 없이 node-canvas 로 실제 화면을 PNG 로 뽑는다 (tools/shot-table.js 와 같은 방법).
   사용:  NODE_PATH=<canvas 가 깔린 node_modules> node tools/shot-art.js [출력 폴더 — 안 주면 임시 폴더] [--only=장면 이름 일부] [--x=1,3] [--prefix=그림체_]
   뽑는 것(각각 640×360 의 1배 · 3배):
     탐험_시작맵 · 탐험_가게앞            시작 맵(m_forest)을 걸어 다니는 화면
     전투_맵 · 전투_조준 · 전투_예고       맵 전투: 적 머리 위 꼬리표·체력 띠 / 카드를 겨눈 칸 강조 / 예고한 공격(붉은 칸)·이동 칸
     맵_유적 · 맵_굴 · 맵_레버방 · 맵_동굴  다른 샘플 맵 한 장씩
     대전_슬라임 · 대전_고블린 · 대전_보스 · 대전_방식 · 대전_세줄   마주 선 카드 대전 (방식 = 어둠+지형+유혹을 켠 것, 세줄 = 위·아래 줄까지 쓰는 것)
     대화                                  대화 장면(배경 그림 + 인물)
     시트_타일 · 시트_캐릭터                샘플의 타일·캐릭터 그림 전부를 확대 격자로 (게임 화면이 아니라 그림만)
   확인하는 것: 장면마다 런타임 오류가 없는가 · 샘플 맵의 통행(시작 칸에서 문·NPC·출구·적까지 걸어갈 수 있는가)과 오브젝트가 막힌 칸에 놓이지 않았는가
               · 캐릭터 그림이 발 위치 약속(CE.unitBox)에 맞는가(그림 맨 아랫줄에 점이 있는가) · 마주 선 대전의 그림(settings.duelArt)을 떼어도 같은 화면인가 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const args = process.argv.slice(2), opt = (k) => { const a = args.find(s => s.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : null; };
let Canvas;
try { Canvas = require(opt('canvas') || 'canvas'); } catch (e) { console.error('canvas 모듈을 찾지 못했습니다. NODE_PATH 또는 --canvas=경로 로 알려 주세요.\n' + e.message); process.exit(2); }
const ROOT = path.resolve(__dirname, '..'), APP = path.join(ROOT, 'app');
const OUT = path.resolve(args.find(a => a.indexOf('--') !== 0) || path.join(require('os').tmpdir(), 'card-engine-shot-art'));
const PRE = opt('prefix') || '', XS = (opt('x') || '1,3').split(',').map(Number).filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });

function scriptList() {
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  return [...html.matchAll(/<script src="(js\/runtime\/[^"]+)"/g)].map(m => m[1]).concat(['js/sample.js']);
}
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
  W.reseed(777); W.setClock(5000);
  const P = W.CE.sampleProject();
  P.settings.hires = hires;
  if (tweak) tweak(P);
  const cv = W.sb.document.createElement('canvas'), errs = [];
  const gm = W.CE.Game(cv, P, { mute: true, storage: { getItem: () => null, setItem() {} }, onError: (w, e) => { errs.push(w + ': ' + (e && e.stack || e)); } });
  return { cv, gm, X: gm.X, G: gm.state, P, errs };
}
const byId = (list, id) => (list || []).find(q => q.id === id);
const foes = (g) => g.G.units.filter(u => u.alive && u.side === 'enemy');
const quiet = (g) => { g.G.toasts = []; };
// 주인공을 그 칸에 세운다 (걸어서가 아니라 바로) — 화면이 따라올 때까지 프레임을 돌린다
const put = (W, g, x, y, face) => { const p = g.G.player; p.x = p.vx = x; p.y = p.vy = y; if (face != null) p.face = face; W.step(60); };
const field = (W, g, map, x, y) => { g.X.newGame(); if (map) g.X.enterMap(map, x, y); W.step(60); quiet(g); };
// 맵 전투를 연다: 주인공을 적 가까이에 세우고 전투 시작
function mapBattle(W, g, x, y) {
  g.X.newGame(); W.step(5); put(W, g, x, y, 1);
  const al = g.G.units.find(u => u.side === 'ally'); if (al) { g.X.recruit(al); al.x = al.vx = x - 1; al.y = al.vy = y; }
  g.X.startBattle(); W.step(50); quiet(g);
}
const duel = (W, g, id, over) => { const d = Object.assign({}, byId(g.P.duels, id) || {}, over || {}); if (!g.G.player) g.X.newGame(); g.X.startDuel(d); W.step(50); quiet(g); return d; };

const SCENES = {
  '탐험_시작맵': async (W, g) => { field(W, g); },
  '탐험_가게앞': async (W, g) => { field(W, g); put(W, g, 8, 5, 0); quiet(g); },
  '전투_맵': async (W, g) => {
    mapBattle(W, g, 9, 7);
    const fs2 = foes(g), st = g.P.statuses.filter(s => !s.hide);
    if (fs2[0]) { fs2[0].block = 4; fs2[0].hp = Math.max(1, fs2[0].hp - 3); if (st[0]) fs2[0].st[st[0].id] = 2; }
    g.G.player.block = 5; g.G.player.hp -= 6; g.G.battle.focus = fs2[1] || null;
  },
  '전투_조준': async (W, g) => {
    mapBattle(W, g, 10, 7);
    const B = g.G.battle, c = B.hand.find(q => q.def.id === 'c_slash') || B.hand[0];
    B.sel = c; g.X.mouse.tile = { x: 11, y: 7 }; g.G.player.face = 1;
  },
  '전투_예고': async (W, g) => {
    mapBattle(W, g, 9, 7);
    const B = g.G.battle, f = foes(g)[0], p = g.G.player;
    if (g.X.telegraph) { g.X.telegraph({ free: true, cells: [[p.x, p.y], [p.x + 1, p.y], [p.x, p.y - 1]], dmg: 5, n: 2, name: '내려찍기', side: 'E' }); g.X.telegraph({ free: true, cells: [[p.x - 2, p.y + 1], [p.x - 2, p.y + 2]], dmg: 3, n: 3, name: '느린 공격', side: 'E' }); }
    if (f) f.intent = { def: byId(g.P.cards, 'e_slam'), dmg: 6, tele: true, left: 1, cells: [] };
    B.danger = true; g.X.mouse.tile = { x: p.x, y: p.y + 2 };
  },
  '맵_유적': async (W, g) => { field(W, g, 'm_ruin', 8, 5); W.step(200); quiet(g); if (g.G.dialog) { g.G.dialog = null; } },
  '맵_굴': async (W, g) => { field(W, g, 'm_nest', 4, 4); },
  '맵_레버방': async (W, g) => { field(W, g, 't_p1', 4, 4); },
  '맵_동굴': async (W, g) => { field(W, g, 'm_cave'); },
  '대전_슬라임': async (W, g) => { duel(W, g, 'du_slime'); const f = foes(g); f[0].hp -= 3; f[0].block = 3; g.G.player.block = 4; g.G.player.hp -= 5; },
  '대전_고블린': async (W, g) => { duel(W, g, 'du_goblin'); const st = g.P.statuses.filter(s => !s.hide); foes(g)[0].st[st[0].id] = 2; g.G.battle.focus = foes(g)[1]; g.X.mouse.tile = { x: 4, y: 1 }; const B = g.G.battle; B.sel = B.hand.find(q => q.def.type === 'attack') || null; },
  '대전_보스': async (W, g) => { duel(W, g, 'du_boss'); foes(g)[0].hp -= 12; },
  '대전_방식': async (W, g) => { duel(W, g, 'du_lamp_boss', { view: '', bg: '', dealer: null }); foes(g).forEach((u, i) => { u.charm = [0, 4, 2][i % 3]; }); },
  '대전_세줄': async (W, g) => {
    const ids = g.P.chars.filter(c => c.side === 'enemy').map(c => c.id), al = g.P.chars.filter(c => c.side === 'ally').slice(0, 1).map(c => c.id);
    duel(W, g, null, { name: '세 줄 시험', foes: [0, 1, 2, 3, 4, 5].map(i => ids[i % ids.length]), allies: al.concat(al), reward: 'none' });
  },
  '대화': async (W, g) => { field(W, g); g.X.playDialog('dl_request'); await W.tick(); W.step(30); await next(W, g); W.step(200); }
};
// 대화의 첫 줄(해설)을 넘겨 인물이 선 줄로
async function next(W, g) { const d = g.G.dialog; if (!d) return; g.G.dialog = null; d.res(0); await W.tick(); await W.tick(); W.step(5); }

/* ---------- 스프라이트 시트: 그림만 확대 격자로 ---------- */
function sheet(CE, P, list, zoom, cols, bg) {
  const cw = Math.max(...list.map(s => s.w)) * zoom + 12, ch = Math.max(...list.map(s => s.h)) * zoom + 22, rows = Math.ceil(list.length / cols);
  const cv = Canvas.createCanvas(cols * cw + 8, rows * ch + 8), x = cv.getContext('2d');
  x.imageSmoothingEnabled = false; x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height);
  list.forEach((s, i) => {
    const ox = 8 + (i % cols) * cw, oy = 8 + Math.floor(i / cols) * ch, n = CE.frameCount(s);
    x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(ox, oy, s.w * zoom, s.h * zoom);
    x.drawImage(CE.spriteCanvas(s, 0), ox, oy, s.w * zoom, s.h * zoom);
    x.fillStyle = '#ffffff'; x.font = '10px sans-serif'; x.fillText(s.id + ' ' + s.w + '×' + s.h + (n > 1 ? ' ·' + n : ''), ox, oy + s.h * zoom + 11);
  });
  return cv;
}
// 여러 장면짜리는 장면마다 한 칸씩 펼친다
const frames = (CE, list) => { const out = []; list.forEach(s => { for (let f = 0; f < CE.frameCount(s); f++) out.push({ id: s.id + (f ? '#' + f : ''), w: s.w, h: s.h, px: CE.framePx(s, f) }); }); return out; };

/* ---------- 맵 확인: 통행과 오브젝트 자리 ---------- */
function mapCheck(CE, P, bad) {
  const out = [];
  P.maps.forEach(m => {
    if (m.gen && m.gen.live) return;
    const st = m.objects.find(o => o.type === 'start'); if (!st) return;
    const blocked = (x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h || CE.mapUtil.blocked(P, m, x, y);
    const seen = new Set([st.x + ',' + st.y]), q = [[st.x, st.y]];
    const gates = m.objects.filter(o => o.type === 'gate');
    const open = (x, y) => gates.some(gt => x >= gt.x && x < gt.x + (gt.w || 1) && y >= gt.y && y < gt.y + (gt.h || 1)); // 나중에 열리는 통로
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of CE.DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (seen.has(k) || (blocked(nx, ny) && !open(nx, ny)) || !CE.mapUtil.canCross(P, m, x, y, nx, ny)) continue; seen.add(k); q.push([nx, ny]); } }
    let n = 0;
    if (blocked(st.x, st.y)) bad.push('맵 ' + m.id + ': 시작 칸이 막혀 있다');
    m.objects.forEach(o => {
      if (o.type === 'start' || o.type === 'gate') return; n++;
      const solid = o.type === 'npc' || o.type === 'shop' || o.type === 'spawner';          // 옆에 서서 말을 거는 것: 이웃 칸에 닿으면 된다
      const reach = solid ? CE.DIRS.some(d => seen.has((o.x + d[0]) + ',' + (o.y + d[1]))) || seen.has(o.x + ',' + o.y) : seen.has(o.x + ',' + o.y);
      if (!reach) bad.push('맵 ' + m.id + ': ' + o.type + ' (' + o.x + ',' + o.y + ')' + (o.name ? ' "' + o.name + '"' : '') + ' 에 닿을 수 없다');
      if (!solid && blocked(o.x, o.y) && !open(o.x, o.y)) bad.push('맵 ' + m.id + ': ' + o.type + ' (' + o.x + ',' + o.y + ') 이 막힌 칸에 있다');
    });
    out.push(m.id + ' ' + n + '개');
  });
  console.log('[확인] 맵 통행 — 시작 칸에서 오브젝트(문·NPC·적·덫·자동 이벤트)까지: ' + out.join(' · '));
}

(async () => {
  const W = world(), only = opt('only'), files = [], bad = [];
  for (const name of Object.keys(SCENES)) {
    if (only && name.indexOf(only) < 0) continue;
    for (const hires of XS) {
      const g = game(W, hires);
      try { await SCENES[name](W, g); await W.tick(); W.step(3); } catch (e) { g.errs.push('장면 준비: ' + (e && e.stack || e)); }
      const f = path.join(OUT, PRE + name + (XS.length > 1 ? '_' + hires + 'x' : '') + '.png'); fs.writeFileSync(f, g.cv.toBuffer('image/png')); files.push(f);
      if (g.errs.length) bad.push(name + ' (' + hires + 'x): ' + g.errs.slice(0, 3).join(' | '));
      g.gm.stop();
    }
  }
  if (!only || '시트'.indexOf(only) >= 0 || only.indexOf('시트') >= 0) {
    const CE = W.CE, P = CE.sampleProject();
    const used = new Set(); P.chars.forEach(c => ['sprite', 'walkSprite', 'attackSprite', 'spriteBack', 'walkBack'].forEach(k => c[k] && used.add(c[k]))); P.maps.forEach(m => m.objects.forEach(o => o.sprite && used.add(o.sprite)));
    const tiles = P.sprites.filter(s => s.cat === 'tile'), chars = P.sprites.filter(s => s.cat === 'char' && s.id.indexOf('ta_') !== 0), da = P.sprites.filter(s => s.id.indexOf('da_') === 0), bgs = P.sprites.filter(s => s.cat === 'bg' && s.id.indexOf('ta_') !== 0 && s.id.indexOf('da_') !== 0);
    const w = (name, cv) => { const f = path.join(OUT, PRE + name + '.png'); fs.writeFileSync(f, cv.toBuffer('image/png')); files.push(f); };
    w('시트_타일', sheet(CE, P, frames(CE, tiles), 6, 8, '#2a2f45'));
    w('시트_캐릭터', sheet(CE, P, frames(CE, chars), 6, 8, '#3a8a44'));
    if (da.length) w('시트_대전그림', sheet(CE, P, frames(CE, da), 4, 5, '#2a2f45'));
    if (bgs.length) w('시트_배경', sheet(CE, P, bgs, 6, 2, '#2a2f45'));
    mapCheck(CE, P, bad);
    // 캐릭터 그림의 발: 맨 아랫줄(발밑 여백 foot 을 뺀 줄)에 점이 하나도 없으면 공중에 뜬다
    const float = [];
    P.chars.forEach(c => ['sprite', 'walkSprite', 'attackSprite', 'spriteBack', 'walkBack'].forEach(k => { const s = byId(P.sprites, c[k]); if (!s) return; for (let f = 0; f < CE.frameCount(s); f++) { const px = CE.framePx(s, f), row = s.h - 1 - (Number(c.foot) || 0); let any = false; for (let x = 0; x < s.w; x++) if (px[row * s.w + x]) any = true; if (!any) float.push(s.id + '#' + f); } }));
    console.log('[확인] 캐릭터 그림의 발이 칸 바닥에 닿는가: ' + (float.length ? '뜬 그림 ' + [...new Set(float)].join(', ') + ' (떠 있는 것이 맞는 그림 — 도깨비불·정령 — 이면 괜찮다)' : '모두 닿음'));
    const big = tiles.concat(chars, da).filter(s => s.w > 64 || s.h > 64).map(s => s.id); // 이 도구가 보는 그림(타일·캐릭터·대전 배경 부품)만
    if (big.length) bad.push('64×64 를 넘는 그림: ' + big.join(', '));
    const lost = []; P.tiles.forEach(t => { if (t.sprite && !byId(P.sprites, t.sprite)) lost.push(t.id + '→' + t.sprite); if (t.front && !byId(P.sprites, t.front)) lost.push(t.id + '→' + t.front); });
    P.maps.forEach(m => ['cells', 'deco', 'top', 'roof'].forEach(k => (m[k] || []).forEach(id => { if (id && !byId(P.tiles, id)) lost.push(m.id + '.' + k + '→' + id); })));
    if (lost.length) bad.push('없는 그림·타일을 가리킴: ' + [...new Set(lost)].join(', '));
    // 마주 선 대전의 그림(settings.duelArt)을 모두 떼어도 같은 화면인가
    if (CE.duelArtDefaults) {
      const shot = async (tweak) => { const g = game(W, 1, tweak); await SCENES['대전_슬라임'](W, g); await W.tick(); W.step(3); const b = g.cv.getContext('2d').getImageData(0, 0, 640, 360).data; g.errs.forEach(e => bad.push('duelArt: ' + e)); g.gm.stop(); return b; };
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };
      const a = await shot(), b = await shot((P2) => { delete P2.settings.duelArt; }), c = await shot((P2) => { const sp = byId(P2.sprites, (P2.settings.duelArt || {}).moon); if (sp) [sp.px].concat(sp.frames || []).forEach(px => px.forEach((v, i) => { if (v) px[i] = '#ff00ff'; })); });
      console.log('[확인] 마주 선 대전 그림: 이어 둔 것을 모두 뗀 프로젝트와 다른 점 ' + diff(a, b) + '개 (0 이어야 함) · 달 그림을 자홍색으로 칠하면 달라지는 점 ' + diff(a, c) + '개 (0 이면 안 됨)');
      if (diff(a, b)) bad.push('duelArt 를 떼면 화면이 달라진다'); if (!diff(a, c)) bad.push('duelArt 의 그림을 고쳐도 화면이 그대로다');
    }
  }
  console.log('뽑은 그림:\n  ' + files.join('\n  '));
  if (bad.length) { console.log('문제:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('오류 없음');
})().catch(e => { console.error(e); process.exit(1); });
