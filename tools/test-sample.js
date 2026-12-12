#!/usr/bin/env node
/* 샘플 프로젝트 시험 (브라우저 없이 node 로): node tools/test-sample.js [판수=20] [진행 id=rn_lamp]
   ① 런타임 파일(store.js 의 RUNTIME 목록 가운데 실제로 있는 것)과 sample.js 를 가짜 canvas 로 읽어 CE.sampleProject() 가 만들어지는지
   ② 대전·진행·캐릭터·카드·그림이 서로 가리키는 id 가 모두 실제로 있는지
   ③ 진행의 대전마다 자동 전투를 여러 판 돌려 승률을 재고, 진행을 처음부터 끝까지(갈림길은 무작위로) 걸어 본다
   끊어진 연결이나 실행 오류가 있으면 종료 코드 1. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', 'app', 'js');
const N = Math.max(1, Number(process.argv[2]) || 20), RUN = process.argv[3] || 'rn_lamp';

/* ---------- 가짜 화면: 무엇을 불러도 아무 일도 하지 않는 그리기판 ---------- */
const noop = () => {};
const mkCtx = (canvas) => new Proxy({ canvas }, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
    if (k === 'getImageData' || k === 'createImageData') return (x, y, w, h) => ({ width: w || 1, height: h || 1, data: new Uint8ClampedArray(Math.max(1, (w || 1) * (h || 1) * 4)) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop: noop });
    return noop;
  },
  set(t, k, v) { t[k] = v; return true; }
});
// 아주 얇은 가짜 요소: 자식·이벤트·값만 기억한다 (에디터 화면을 예외 없이 그리는지 보는 데 쓴다)
const mkEl = (tag) => {
  const el = { nodeType: 1, tagName: String(tag).toUpperCase(), width: 300, height: 150, style: {}, children: [], dataset: {}, on: {}, value: '', textContent: '',
    addEventListener(k, fn) { (el.on[k] = el.on[k] || []).push(fn); }, removeEventListener: noop,
    appendChild(c) { el.children.push(c); return c; }, remove: noop, setAttribute(k, v) { el[k] = v; }, toDataURL: () => '', focus: noop, select: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }) };
  let ctx = null;
  el.getContext = () => ctx || (ctx = mkCtx(el));
  return el;
};
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Math, JSON, Date, performance: { now: () => Date.now() },
  document: { createElement: mkEl, createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }), getElementById: (id) => (id === 'status' ? (sandbox.statusEl = sandbox.statusEl || mkEl('div')) : null), addEventListener: noop, removeEventListener: noop, fonts: { add: noop }, activeElement: null, body: mkEl('body') },
  navigator: { userAgent: 'node' }, requestAnimationFrame: () => 0, cancelAnimationFrame: noop, addEventListener: noop, removeEventListener: noop,
  Image: function () { return mkEl('img'); }
};
sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);

/* ---------- ① 파일 읽기 ---------- */
const m = /const RUNTIME = \[([^\]]*)\]/.exec(fs.readFileSync(path.join(ROOT, 'store.js'), 'utf8'));
if (!m) { console.error('store.js 에서 RUNTIME 목록을 찾지 못했다'); process.exit(1); }
const want = m[1].split(',').map(s => s.trim().replace(/['"]/g, '')).filter(Boolean);
const have = want.filter(f => fs.existsSync(path.join(ROOT, 'runtime', f))), missing = want.filter(f => !have.includes(f));
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
// font.js(한글 글꼴 자료)는 크기만 크고 시험에는 필요 없지만, 목록에 있으면 그대로 읽는다
have.forEach(f => load('runtime/' + f));
load('sample.js');
const CE = sandbox.CE;
console.log('런타임 ' + have.length + '개 읽음' + (missing.length ? ' · 아직 없는 파일(빼고 돌림): ' + missing.join(', ') : ' (목록의 파일이 모두 있음)'));
console.log('전투 방식 등록부(CE.BATTLE_MODES): ' + (CE.BATTLE_MODES ? Object.keys(CE.BATTLE_MODES).join(', ') : '없음') + ' · 지형(CE.TERRAINS): ' + (CE.TERRAINS ? Object.keys(CE.TERRAINS).join(', ') : '없음'));

let fails = 0;
const bad = (t) => { fails++; console.log('  ✗ ' + t); };
const P0 = CE.sampleProject();
CE.normalize(P0);
console.log('CE.sampleProject() 만들어짐: 카드 ' + P0.cards.length + ' · 캐릭터 ' + P0.chars.length + ' · 그림 ' + P0.sprites.length + ' · 대전 ' + P0.duels.length + ' · 진행 ' + P0.runs.length);

/* ---------- ② 연결 검사 ---------- */
const has = (list, id) => list.some(x => x.id === id);
// 등록부가 아직 없을 때를 위한 약속된 기본값 (런타임이 표를 내놓으면 그쪽을 쓴다)
const MODES = CE.BATTLE_MODES ? Object.keys(CE.BATTLE_MODES) : ['dark', 'terrain', 'tempt'];
const TERRAINS = CE.TERRAINS ? Object.keys(CE.TERRAINS) : ['high', 'cover', 'mire', 'fire', 'altar'];
function checkProject(P) {
  const ids = {};
  ['sprites', 'cards', 'chars', 'duels', 'runs', 'dialogs', 'statuses'].forEach(k => P[k].forEach(x => { const key = k + ':' + x.id; if (ids[key]) bad(k + ' 에 같은 id 가 둘: ' + x.id); ids[key] = 1; }));
  P.sprites.forEach(s => { if (s.px.length !== s.w * s.h) bad('그림 ' + s.id + ': 점의 수가 ' + s.w + '×' + s.h + ' 와 다르다'); (s.frames || []).forEach(f => { if (f.length !== s.w * s.h) bad('그림 ' + s.id + ': 장면 크기가 다르다'); }); });
  P.cards.forEach(c => {
    if (c.art && !has(P.sprites, c.art)) bad('카드 ' + c.id + ': 없는 그림 ' + c.art);
    if (!has(P.rarities, c.rarity)) bad('카드 ' + c.id + ': 없는 등급 ' + c.rarity);
    if (c.effect && !has(P.effects, c.effect)) bad('카드 ' + c.id + ': 없는 이펙트 ' + c.effect);
    (c.text.match(/\{([^}]+)\}/g) || []).forEach(t => { if (!c.values.some(v => '{' + v.k + '}' === t)) bad('카드 ' + c.id + ': 문구의 ' + t + ' 에 맞는 수치가 없다'); });
    c.effects.forEach(e => {
      if (!['move', 'sacrifice', 'cleanse'].includes(e.type) && !c.values.some(v => v.k === e.value)) bad('카드 ' + c.id + ': 효과 ' + e.type + ' 가 쓰는 수치 "' + e.value + '" 가 없다');
      if (e.type === 'status' && !has(P.statuses, e.status)) bad('카드 ' + c.id + ': 없는 기믹 ' + e.status);
      if (e.type === 'summon' && !has(P.chars, e.char)) bad('카드 ' + c.id + ': 없는 소환 캐릭터 ' + e.char);
    });
  });
  P.statuses.forEach(s => { if (s.icon && !has(P.sprites, s.icon)) bad('기믹 ' + s.id + ': 없는 아이콘 ' + s.icon); });
  P.chars.forEach(c => {
    ['sprite', 'walkSprite', 'attackSprite', 'portrait'].forEach(k => { if (c[k] && !has(P.sprites, c[k])) bad('캐릭터 ' + c.id + ': 없는 그림 ' + c[k]); });
    (c.deck || []).concat(...(c.phases || []).map(p => p.deck || [])).forEach(d => { if (!has(P.cards, d.card)) bad('캐릭터 ' + c.id + ': 덱에 없는 카드 ' + d.card); });
    (c.phases || []).forEach(p => { if (p.summon && !has(P.chars, p.summon)) bad('캐릭터 ' + c.id + ': 없는 캐릭터를 부른다 ' + p.summon); if (p.status && !has(P.statuses, p.status)) bad('캐릭터 ' + c.id + ': 없는 기믹 ' + p.status); });
  });
  const modesOk = (list, where) => (Array.isArray(list) ? list : []).forEach(md => {
    if (!MODES.includes(md.type)) bad(where + ': 모르는 전투 방식 ' + md.type);
    if (md.type === 'terrain') for (const k in md.cells || {}) {
      const q = k.split(',').map(Number);
      if (q.length !== 2 || !(q[0] >= 0 && q[0] < 8 && q[1] >= 0 && q[1] < 3)) bad(where + ': 지형 자리 "' + k + '" 가 8×3 밖이다');
      if (!TERRAINS.includes(md.cells[k])) bad(where + ': 없는 지형 ' + md.cells[k]);
    }
  });
  P.duels.forEach(d => {
    const w = '대전 ' + d.id;
    if (!(d.foes || []).length) bad(w + ': 상대가 없다');
    (d.foes || []).concat(d.allies || []).forEach(id => { if (!has(P.chars, id)) bad(w + ': 없는 캐릭터 ' + id); });
    if (d.bg && !has(P.sprites, d.bg)) bad(w + ': 없는 배경 ' + d.bg);
    if (d.dealer) { if (d.dealer.sprite && !has(P.sprites, d.dealer.sprite)) bad(w + ': 판주 그림이 없다 (' + d.dealer.sprite + ')'); ['start', 'hit', 'hurt', 'win', 'lose'].forEach(k => { if (!Array.isArray((d.dealer.lines || {})[k])) bad(w + ': 판주 대사 ' + k + ' 가 목록이 아니다'); }); }
    modesOk(d.modes, w);
  });
  if (Array.isArray(P.settings.battleModes)) modesOk(P.settings.battleModes, '설정의 기본 전투 방식');
  // 탁자 화면 그림(settings.tableArt): 역할마다 픽셀아트의 그림에 이어져 있고, 픽셀아트 탭에서 고칠 수 있는 크기(64×64 이하)인가
  if (CE.TABLE_ART) {
    const TA = P.settings.tableArt || {};
    CE.TABLE_ART.forEach(a => {
      const sp = P.sprites.find(q => q.id === TA[a.role]);
      if (!sp) return bad('탁자 화면 그림 ' + a.role + ': 이어진 그림이 없다 (' + TA[a.role] + ')');
      if (!(sp.w > 0 && sp.w <= 64 && sp.h > 0 && sp.h <= 64)) bad('탁자 화면 그림 ' + a.role + ': 크기 ' + sp.w + '×' + sp.h + ' 는 픽셀아트 탭에서 고칠 수 없다');
      [sp.px].concat(sp.frames || []).forEach((px, f) => { if (!Array.isArray(px) || px.length !== sp.w * sp.h) bad('탁자 화면 그림 ' + a.role + ': 장면 ' + (f + 1) + ' 의 점 수가 맞지 않는다'); else if (px.some(c => c && !/^#[0-9a-f]{6}$/.test(c))) bad('탁자 화면 그림 ' + a.role + ': #rrggbb 가 아닌 색이 있다'); });
      if (1 + (sp.frames || []).length !== a.n) bad('탁자 화면 그림 ' + a.role + ': 장면 수가 ' + a.n + ' 이 아니다');
    });
    Object.keys(TA).forEach(k => { if (!CE.TABLE_ART.some(a => a.role === k)) bad('탁자 화면 그림: 모르는 역할 ' + k); });
  }
  // 게임 화면 그림(settings.uiArt — runtime/skin.js): 같은 조건
  if (CE.UI_ART) {
    const UA = P.settings.uiArt || {};
    CE.UI_ART.forEach(a => {
      const sp = P.sprites.find(q => q.id === UA[a.role]);
      if (!sp) return bad('게임 화면 그림 ' + a.role + ': 이어진 그림이 없다 (' + UA[a.role] + ')');
      if (!(sp.w > 0 && sp.w <= 64 && sp.h > 0 && sp.h <= 64)) bad('게임 화면 그림 ' + a.role + ': 크기 ' + sp.w + '×' + sp.h + ' 는 픽셀아트 탭에서 고칠 수 없다');
      [sp.px].concat(sp.frames || []).forEach((px, f) => { if (!Array.isArray(px) || px.length !== sp.w * sp.h) bad('게임 화면 그림 ' + a.role + ': 장면 ' + (f + 1) + ' 의 점 수가 맞지 않는다'); else if (px.some(c => c && !/^#[0-9a-f]{6}$/.test(c))) bad('게임 화면 그림 ' + a.role + ': #rrggbb 가 아닌 색이 있다'); });
      if (1 + (sp.frames || []).length !== a.n) bad('게임 화면 그림 ' + a.role + ': 장면 수가 ' + a.n + ' 이 아니다');
    });
    Object.keys(UA).forEach(k => { if (!CE.UI_ART.some(a => a.role === k)) bad('게임 화면 그림: 모르는 역할 ' + k); });
    if (new Set(P.sprites.map(s => s.id)).size !== P.sprites.length) bad('그림 id 가 겹친다');
  }
  P.maps.forEach(mp => modesOk(mp.modes, '맵 ' + mp.id));
  P.runs.forEach(r => {
    const w = '진행 ' + r.id, by = (id) => r.nodes.find(n => n.id === id), seen = {};
    if (!by(r.start)) bad(w + ': 첫 칸 ' + r.start + ' 이 없다');
    r.nodes.forEach(n => {
      if (seen[n.id]) bad(w + ': 칸 id 가 겹친다 ' + n.id); seen[n.id] = 1;
      (n.next || []).forEach(id => { if (!by(id)) bad(w + ' 칸 ' + n.id + ': 없는 다음 칸 ' + id); });
      (n.pool || []).forEach(id => { if (!has(P.duels, id)) bad(w + ' 칸 ' + n.id + ': 없는 대전 ' + id); });
      if ((n.kind === 'duel' || n.kind === 'pick') && !(n.pool || []).length) bad(w + ' 칸 ' + n.id + ': 대전이 없다');
      if (n.kind === 'event' && n.dialog && !has(P.dialogs, n.dialog)) bad(w + ' 칸 ' + n.id + ': 없는 대화 장면 ' + n.dialog);
      (n.goods || []).forEach(gd => { if (!has(gd.kind === 'card' ? P.cards : P.items, gd.id)) bad(w + ' 칸 ' + n.id + ': 없는 물건 ' + gd.id); });
    });
    // 첫 칸에서 닿는 칸, 끝(다음 칸 없음)에 닿는지
    const reach = {}; (function walk(n) { if (!n || reach[n.id]) return; reach[n.id] = 1; (n.next || []).forEach(id => walk(by(id))); })(by(r.start));
    r.nodes.forEach(n => { if (!reach[n.id]) bad(w + ': 어디서도 이어지지 않는 칸 ' + n.id); });
    if (!r.nodes.some(n => reach[n.id] && !(n.next || []).length)) bad(w + ': 끝나는 칸이 없다');
  });
  P.dialogs.forEach(d => { if (d.sprite && !has(P.sprites, d.sprite)) bad('대화 ' + d.id + ': 없는 배경 ' + d.sprite); d.lines.forEach(l => { if (l.sprite && !has(P.sprites, l.sprite)) bad('대화 ' + d.id + ': 없는 그림 ' + l.sprite); if (l.who && l.who !== '*' && !has(P.chars, l.who)) bad('대화 ' + d.id + ': 없는 인물 ' + l.who); }); });
}
console.log('\n[연결 검사]');
checkProject(P0);
const run = P0.runs.find(r => r.id === RUN);
if (!run) { bad('진행 ' + RUN + ' 이 없다'); process.exit(1); }
console.log(fails ? '  끊어진 연결 ' + fails + '건' : '  끊어진 연결 없음 (진행 "' + run.name + '" ' + run.nodes.length + '칸 포함, 프로젝트 전체)');
// 새 카드가 이 진행에서 손에 들어오는가: 주인공 시작 덱 · 상점 · 보상 풀
{
  const hero = P0.chars.find(c => c.id === P0.settings.playerChar), mine = P0.cards.filter(c => c.folder === '등불 아래의 판');
  const inDeck = mine.filter(c => hero.deck.some(d => d.card === c.id)), inShop = mine.filter(c => run.nodes.some(n => (n.goods || []).some(gd => gd.id === c.id))), inPool = mine.filter(c => c.reward !== false);
  console.log('  새 카드 ' + mine.length + '장: 시작 덱 ' + inDeck.map(c => c.name).join('·') + ' / 상점 ' + inShop.length + '장 / 보상 풀 ' + inPool.length + '장');
  mine.forEach(c => { if (!inDeck.includes(c) && !inShop.includes(c) && !inPool.includes(c)) bad('얻을 방법이 없는 새 카드 ' + c.id); });
}

/* ---------- ③ 자동 전투 ---------- */
const tick = () => new Promise(r => setImmediate(r));
function newGame(errs) {
  const P = JSON.parse(JSON.stringify(P0));
  P.settings.maxRounds = 40; P.scripts = []; // 샘플 스크립트(적을 쓰러뜨리면 회복)는 빼고 잰다
  const game = CE.Game(mkEl('canvas'), P, { headless: true, fast: true, auto: true, mute: true, skipTitle: true, storage: { getItem: () => null, setItem() {} },
    onError: (w, e) => { if (errs.length < 5) errs.push(w + ': ' + ((e && e.stack) || e)); } });
  return game;
}
async function playDuel(id, errs) {
  const game = newGame(errs), G = game.state, X = game.X;
  try {
    let res = null;
    X.startDuel(id).then(w => { res = w; });
    for (let t = 0; t < 6000 && res === null; t++) await tick();
    const L = G.last || {}; // L.hp = 전투가 끝난 순간의 체력 (레벨이 올라 회복되기 전)
    return { done: res !== null, win: res === true && G.player.alive, hp: (L.hp == null ? G.player.hp : L.hp) / G.player.maxHp, rounds: L.rounds || 0, timeout: !!L.timeout, stats: L.stats || {} };
  } finally { game.stop(); }
}
// 진행을 처음부터 끝까지: 숫자키로 칸을 고른다 (갈림길·상대 고르기는 무작위). 상점은 그냥 나온다
async function playRun(id, errs) {
  const game = newGame(errs), G = game.state, X = game.X, seenNodes = [];
  try {
    X.startRun(id);
    if (!G.cg) return { end: '시작 못 함', path: [] };
    for (let step = 0; step < 400; step++) {
      for (let t = 0; t < 6000 && (G.battle || G.duel || X.busy || G.dialog); t++) { // 대전·대화가 끝나기를 기다린다 (대화는 넘긴다)
        if (G.dialog && !G.battle) { const d = G.dialog; G.dialog = null; d.res(0); if (G.dialogQ.length && !G.dialog) G.dialog = G.dialogQ.shift(); } // 대사를 넘긴다 (선택지는 첫 번째)
        await tick();
      }
      if (G.scene === 'end') return { end: G.end && G.end.win ? '승리' : '패배', path: G.cg ? G.cg.path.slice() : seenNodes, at: G.cg && G.cg.node, hp: G.player.hp };
      if (G.battle || G.duel || X.busy || G.dialog) return { end: '멈춤(' + (G.dialog ? '대화' : '전투') + ')', path: G.cg.path.slice(), at: G.cg.node };
      if (G.scene !== 'field') { G.scene = 'field'; continue; } // 상점 등에서 나온다
      const r = G.P.runs.find(q => q.id === id), cur = r.nodes.find(n => n.id === G.cg.node);
      const n = G.cg.phase === 'pick' ? (cur.pool || []).length : G.cg.phase === 'done' ? (cur.next || []).length : 1;
      if (G.cg.phase === 'done' && !n) { X.scenes.field.key('Enter'); await tick(); continue; } // 길의 끝 → 마치기
      seenNodes.push(G.cg.node);
      X.scenes.field.key(String(1 + Math.floor(Math.random() * Math.min(4, n))));
      await tick();
    }
    return { end: '너무 오래 걸림', path: G.cg ? G.cg.path.slice() : [] };
  } finally { game.stop(); }
}

/* ---------- ④ 에디터: "대전·진행" 탭이 예외 없이 그려지는가 (가짜 DOM) ---------- */
function editorCheck() {
  console.log('\n[에디터] 대전·진행 탭 그려 보기 (가짜 DOM)');
  const all = (el, out) => { out = out || []; out.push(el); (el.children || []).forEach(c => all(c, out)); return out; };
  const text = (el) => all(el).filter(e => e.nodeType === 3).map(e => e.textContent).join(' ');
  const fire = (el, ev, arg) => (el.on[ev] || []).forEach(fn => fn(arg || { target: el, preventDefault() {} }));
  try {
    load('editor/ui.js');
    const ed = CE.ed; let touched = 0;
    ed.touch = () => { touched++; }; ed.render = () => {}; ed.play = () => {};
    load('editor/duel.js');
    const P = JSON.parse(JSON.stringify(P0)); ed.P = P;
    const draw = () => { const main = mkEl('div'); ed.tabs.duels.render(main, P); return main; };
    const pass = (label) => {
      CE.duelView.sub = 'duel'; P.duels.forEach(d => { ed.sel.duel = d.id; draw(); });
      CE.duelView.sub = 'run'; P.runs.forEach(r => { ed.sel.run = r.id; draw(); });
      const probs = CE.runProblems(P);
      console.log('  ' + label + ': 대전 ' + P.duels.length + '개 · 진행 ' + P.runs.length + '개 그림, 검사에 걸린 것 ' + probs.length + '건' + (probs.length ? ' → ' + probs.slice(0, 3).join(' / ') : ''));
      return probs;
    };
    // (가) 지금 읽힌 런타임 그대로 (등록부가 없으면 없는 채로)
    const real = !!CE.BATTLE_MODES;
    const p1 = pass(real ? '런타임의 등록부로' : '등록부 없이');
    if (real && p1.length) bad('샘플이 검사에 걸린다: ' + p1.join(' / '));
    // (나) 등록부가 없으면 약속된 모양의 임시 등록부를 넣어 입력 칸 자동 생성·지형 격자까지 본다
    if (!real) {
      CE.BATTLE_MODES = {
        dark: { name: '어둠', desc: '시험용 임시 등록부', params: [{ key: 'light', label: '불빛', kind: 'num', def: 2 }, { key: 'burn', label: '몇 턴마다 줄어드나', kind: 'num', def: 3 }, { key: 'min', label: '가장 어두울 때', kind: 'num', def: 1 }, { key: 'miss', label: '빗나감 %', kind: 'num', def: 50 }, { key: 'hide', label: '적 정보 가림', kind: 'bool', def: true }] },
        terrain: { name: '지형', desc: '시험용 임시 등록부', params: [{ key: 'layout', label: '배치', kind: 'sel', def: 'random', opts: [['random', '무작위'], ['fixed', '직접 놓기']] }, { key: 'move', label: '자리 옮기기 행동력', kind: 'num', def: 1 }] },
        tempt: { name: '유혹', desc: '시험용 임시 등록부', params: [{ key: 'will', label: '의지', kind: 'num', def: 0 }, { key: 'bribe', label: '매수', kind: 'bool', def: true }, { key: 'price', label: '값', kind: 'num', def: 3 }, { key: 'offers', label: '제안', kind: 'num', def: 2 }, { key: 'fate', label: '넘어오면', kind: 'sel', def: 'join', opts: ['join', 'leave'] }] } };
      CE.TERRAINS = { high: { name: '고지', color: '#d9a066', desc: '' }, cover: { name: '엄폐', color: '#8b9bb4', desc: '' }, mire: { name: '늪', color: '#257179', desc: '' }, fire: { name: '불길', color: '#ef7d57', desc: '' }, altar: { name: '제단', color: '#c77dff', desc: '' } };
      const p2 = pass('임시 등록부로');
      if (p2.length) bad('샘플이 검사에 걸린다: ' + p2.join(' / '));
    }
    // (다) 새 대전에 방식을 하나씩 더하고, 지형을 직접 놓기로 바꿔 자리를 칠해 본다
    const d = CE.newDuel(P); ed.sel.duel = d.id; CE.duelView.sub = 'duel';
    const btn = (label) => all(draw()).find(e => e.tagName === 'BUTTON' && text(e).trim() === label);
    Object.keys(CE.BATTLE_MODES).forEach(t => { const b = btn('+ ' + (CE.BATTLE_MODES[t].name || t)); if (!b) return bad('방식 더하기 단추가 없다: ' + t); fire(b, 'click'); });
    if (d.modes.length !== Object.keys(CE.BATTLE_MODES).length) bad('방식이 더해지지 않았다');
    const tr = d.modes.find(q => q.type === 'terrain');
    if (tr) {
      tr.layout = 'fixed';
      const tid = Object.keys(CE.TERRAINS)[0], pick = btn(CE.TERRAINS[tid].name || tid);
      if (!pick) bad('지형 고르기 단추가 없다'); else fire(pick, 'click');
      const cell = all(draw()).find(e => e.tagName === 'BUTTON' && /자리 4,1/.test(e.title || ''));
      if (!cell) bad('지형 격자 칸이 없다'); else fire(cell, 'click');
      if (tr.cells['4,1'] !== tid) bad('지형 격자를 눌러도 자리에 지형이 들어가지 않는다'); else console.log('  방식 ' + d.modes.map(q => q.type).join('·') + ' 더하기, 지형 격자 4,1 → ' + tid + ' 칠하기: 됨 (값: ' + JSON.stringify(tr) + ')');
    }
    // 탁자 시점 + 판주 대사 입력
    d.view = 'table'; fire(btn('+ 판주 두기'), 'click');
    const ta = all(draw()).find(e => e.tagName === 'TEXTAREA'); ta.value = '어서 오게.\n\n 앉게. '; fire(ta, 'input');
    if (JSON.stringify(d.dealer.lines.start) !== JSON.stringify(['어서 오게.', '앉게.'])) bad('판주 대사 입력이 목록으로 들어가지 않는다: ' + JSON.stringify(d.dealer.lines)); else console.log('  판주 두기 · 대사 여러 줄 입력: 됨');
    // (라) 일부러 망가뜨린 것을 검사가 잡는가
    d.modes.push({ type: 'nope' }); if (tr) { tr.cells['9,9'] = 'high'; tr.cells['0,0'] = 'lava'; } d.dealer.sprite = 'sp_none';
    const got = CE.runProblems(P), need = ['모르는 전투 방식', '8×3 자리 밖', '없는 지형', '판주 그림이 없습니다'];
    need.forEach(k => { if (!got.some(t => t.includes(k))) bad('검사가 잡지 못했다: ' + k); });
    console.log('  망가뜨린 대전에서 검사가 잡은 것 ' + got.length + '건 (모르는 방식 · 자리 밖 · 없는 지형 · 판주 그림)');
    draw(); // 모르는 방식이 섞여 있어도 그려져야 한다
    // (마) 탁자 화면 그림: 이어 둔 그림을 지우면 검사가 잡고, "기본 그림을 픽셀아트로 꺼내기"가 비어 있는 역할만 다시 채우는가
    if (CE.TABLE_ART && CE.tableArtExport) {
      const TA = P.settings.tableArt, n0 = P.sprites.length, gone = P.sprites.splice(P.sprites.findIndex(q => q.id === TA.dealer), 1)[0];
      delete TA.back;
      if (!CE.runProblems(P).some(t => t.includes('탁자 화면 그림'))) bad('검사가 잡지 못했다: 지워진 탁자 화면 그림');
      draw();
      const b = btn('기본 그림을 픽셀아트로 꺼내기'); if (!b) bad('"기본 그림을 픽셀아트로 꺼내기" 단추가 없다'); else fire(b, 'click');
      const back = CE.byId(P.sprites, TA.dealer);
      if (!back || back === gone || P.sprites.length !== n0 || TA.back !== 'ta_back' || CE.runProblems(P).some(t => t.includes('탁자 화면 그림'))) bad('기본 그림 꺼내기가 빈 역할을 채우지 못했다 (그림 ' + n0 + ' → ' + P.sprites.length + ')');
      else console.log('  탁자 화면 그림: ' + CE.TABLE_ART.length + '역할 · 지워진 그림을 검사가 잡음 · 꺼내기로 판주 그림을 다시 만들고 뒤집힌 패를 다시 이음: 됨');
    }
    // (바) 게임 화면 그림(화면·설정 탭): 탭이 그려지고, 이어 둔 그림을 지우면 "기본 그림을 픽셀아트로 꺼내기"가 그 역할만 다시 채우는가
    if (CE.UI_ART) {
      load('editor/misc.js');
      const scr = () => { const main = mkEl('div'); ed.tabs.screens.render(main, P); if (ed.cleanup) ed.cleanup(); return main; };
      const UA = P.settings.uiArt, n0 = P.sprites.length, gone = P.sprites.splice(P.sprites.findIndex(q => q.id === UA.ic_gear), 1)[0];
      delete UA.orb_energy;
      const m = scr(), b = all(m).find(e => e.tagName === 'BUTTON' && text(e).includes('기본 그림을 픽셀아트로 꺼내기'));
      if (!text(m).includes('게임 화면 그림')) bad('화면·설정 탭에 "게임 화면 그림" 묶음이 없다');
      if (!b) bad('화면·설정 탭에 "기본 그림을 픽셀아트로 꺼내기" 단추가 없다'); else fire(b, 'click');
      const back = CE.byId(P.sprites, UA.ic_gear);
      if (!back || back === gone || P.sprites.length !== n0 || UA.orb_energy !== 'ui_orb_energy') bad('게임 화면 기본 그림 꺼내기가 빈 역할을 채우지 못했다 (그림 ' + n0 + ' → ' + P.sprites.length + ')');
      else console.log('  게임 화면 그림: ' + CE.UI_ART.length + '역할 · 화면·설정 탭 그려짐 · 꺼내기로 톱니 그림을 다시 만들고 행동력 구슬을 다시 이음: 됨');
    }
    if (!touched) bad('고쳐도 ed.touch 가 불리지 않는다');
  } catch (e) { bad('에디터 그리기 오류: ' + ((e && e.stack) || e)); }
}

(async () => {
  const duelIds = [...new Set(run.nodes.flatMap(n => n.pool || []))];
  console.log('\n[자동 전투] 대전마다 ' + N + '판 (주인공 시작 덱·가득 찬 체력으로 한 판씩)');
  let weak = 0; const used = {};
  for (const id of duelIds) {
    const d = P0.duels.find(q => q.id === id), errs = [];
    let wins = 0, hp = 0, rounds = 0, stuck = 0, timeouts = 0;
    for (let i = 0; i < N; i++) { const r = await playDuel(id, errs); if (!r.done) stuck++; if (r.timeout) timeouts++; if (r.win) { wins++; hp += r.hp; } rounds += r.rounds; for (const k in r.stats) used[k] = (used[k] || 0) + (r.stats[k].n || 0); }
    const rate = Math.round(wins / N * 100), modes = (d.modes || []).map(q => q.type).join('+') || '방식 없음';
    console.log('  ' + (d.name + ' (' + id + ', ' + modes + ')').padEnd(48) + ' 승률 ' + String(rate).padStart(3) + '%  이겼을 때 남은 체력 ' + (wins ? Math.round(hp / wins * 100) : 0) + '%  평균 ' + (rounds / N).toFixed(1) + '턴' + (stuck ? '  끝나지 않은 판 ' + stuck : '') + (timeouts ? '  시간 초과 ' + timeouts : ''));
    if (stuck) bad(id + ': 끝나지 않은 판이 있다');
    errs.forEach(e => bad(id + ' 실행 오류: ' + e));
    if (rate < 25 || (!(d.modes || []).length && rate < 70)) { weak++; console.log('    ↑ 밸런스 확인 필요 (기준: 25% 이상, 방식 없는 판은 70% 이상)'); }
  }
  // 불빛(light)·유혹(charm) 효과가 든 카드를 실제로 냈는가 — 그 방식이 없는 엔진에서도 오류 없이 지나가는지 본다
  const special = P0.cards.filter(c => c.effects.some(e => e.type === 'light' || e.type === 'charm'));
  console.log('  불빛·유혹 카드를 낸 횟수: ' + special.map(c => c.name + ' ' + (used[c.id] || 0)).join(' · ') + (CE.BATTLE_MODES ? '' : '  (전투 방식 파일 없이 돌림 — 그 효과는 엔진이 건너뛴다)'));
  console.log('\n[진행 걸어 보기] "' + run.name + '" ' + N + '번 (체력이 이어지고, 자동 전투라 보상 카드는 받지 않는다)');
  const ends = {}, reached = {}, errs = [];
  for (let i = 0; i < N; i++) { const r = await playRun(RUN, errs); ends[r.end] = (ends[r.end] || 0) + 1; (r.path || []).forEach(id => { reached[id] = (reached[id] || 0) + 1; }); if (r.end.indexOf('멈춤') === 0 || r.end === '너무 오래 걸림' || r.end === '시작 못 함') bad('진행이 끝까지 돌지 않았다: ' + r.end + ' (칸 ' + r.at + ')'); }
  errs.forEach(e => bad('진행 실행 오류: ' + e));
  console.log('  결과: ' + Object.keys(ends).map(k => k + ' ' + ends[k]).join(' · '));
  console.log('  마친 칸: ' + run.nodes.map(n => n.name + ' ' + (reached[n.id] || 0)).join(' / '));
  editorCheck();
  console.log('\n' + (fails ? '실패 ' + fails + '건' : '모두 통과') + (weak ? ' · 밸런스 확인 ' + weak + '건' : ''));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
