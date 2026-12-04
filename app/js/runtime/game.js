/* 게임 런타임: 탐험(픽셀 RPG) + 턴제 카드 전투. 엔진의 ▶플레이와 내보낸 게임이 똑같이 이 파일로 돈다. */
(function (g) {
  'use strict';
  const CE = g.CE;
  const T = CE.Text;
  const VW = 640, VH = 360, TS = 32, HS = 10, CW = 84, CH = 116;
  CE.VIEW = { W: VW, H: VH, TS, HS, CW, CH };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  /* ================= 맵 그리기 (에디터와 공용) ================= */
  const tileOf = (P, map, x, y) => CE.byId(P.tiles, map.cells[y * map.w + x]) || P.tiles[0];
  const cellH = (map, x, y) => (map.heights && map.heights[y * map.w + x]) || 0;
  const visH = (P, map, x, y) => cellH(map, x, y) + (tileOf(P, map, x, y).tall || 0);
  CE.mapUtil = { tileOf, cellH, visH };

  // o: { onTile(x,y,sx,sy), onRow(y), grid }
  CE.drawMap = function (ctx, P, map, camX, camY, vw, vh, o) {
    o = o || {};
    const x0 = Math.max(0, Math.floor(camX / TS)), x1 = Math.min(map.w - 1, Math.floor((camX + vw) / TS));
    for (let y = 0; y < map.h; y++) {
      const baseY = y * TS - camY;
      if (baseY < -TS * 2 || baseY > vh + TS * 4) { continue; }
      for (let x = x0; x <= x1; x++) {
        const t = tileOf(P, map, x, y), h = visH(P, map, x, y);
        const sx = x * TS - camX, sy = baseY - h * HS;
        const col = t.color || '#555555';
        if (h > 0) { // 옆면: 높이가 있는 칸은 아래쪽에 어두운 벽면을 그려 입체처럼 보이게 한다
          ctx.fillStyle = CE.shade(col, 0.5); ctx.fillRect(sx, sy + TS, TS, h * HS);
          ctx.fillStyle = CE.shade(col, 0.36); ctx.fillRect(sx, sy + TS + h * HS - 2, TS, 2);
        }
        const sp = CE.byId(P.sprites, t.sprite);
        if (sp) ctx.drawImage(CE.spriteCanvas(sp), sx, sy, TS, TS);
        else { ctx.fillStyle = col; ctx.fillRect(sx, sy, TS, TS); }
        if (h > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.2, 0.06 * h) + ')'; ctx.fillRect(sx, sy, TS, TS); }
        if (o.grid) { ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1); }
        if (o.onTile) o.onTile(x, y, sx, sy, h);
      }
      if (o.onRow) o.onRow(y);
    }
  };
  // 화면(월드 픽셀) 좌표 → 칸. 높은 칸이 위로 솟아 있으므로 아래 줄부터 찾는다.
  CE.tileAt = function (P, map, wx, wy) {
    const x = Math.floor(wx / TS);
    if (x < 0 || x >= map.w) return null;
    for (let y = map.h - 1; y >= 0; y--) {
      const h = visH(P, map, x, y), top = y * TS - h * HS;
      if (wy >= top && wy < top + TS + h * HS) return { x, y };
    }
    return null;
  };

  /* ================= 카드 ================= */
  CE.cardValue = function (def, key, bonus) {
    if (typeof key === 'number') return key;
    const v = (def.values || []).find(o => o.k === key);
    let n = v ? Number(v.v) || 0 : (Number(key) || 0);
    if (bonus && bonus[key]) n += bonus[key];
    return n;
  };
  // 능력 문구의 {수치이름} 자리에 실제 숫자를 끼워 넣는다
  CE.cardText = function (def, bonus) {
    const out = [], re = /\{([^}]+)\}/g, s = def.text || '';
    let m, last = 0;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push({ t: s.slice(last, m.index), color: '#d8dbe8' });
      const known = (def.values || []).some(o => o.k === m[1]);
      const boosted = bonus && bonus[m[1]];
      out.push(known ? { t: String(CE.cardValue(def, m[1], bonus)), color: boosted ? '#7dff8a' : '#ffd75e', bold: true }
        : { t: m[0], color: '#ff7a7a' });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ t: s.slice(last), color: '#d8dbe8' });
    return out;
  };
  CE.TYPE_NAMES = { attack: '공격', guard: '방어', move: '이동', skill: '보조' };
  CE.drawCard = function (ctx, P, def, x, y, o) {
    o = o || {};
    const rar = CE.byId(P.rarities, def.rarity) || { color: '#888888', name: '?' };
    x |= 0; y |= 0;
    ctx.fillStyle = '#000000'; ctx.fillRect(x + 2, y + 3, CW, CH);
    ctx.fillStyle = rar.color; ctx.fillRect(x, y, CW, CH);
    ctx.fillStyle = '#1c1e2b'; ctx.fillRect(x + 2, y + 2, CW - 4, CH - 4);
    ctx.fillStyle = CE.shade(rar.color, 0.45); ctx.fillRect(x + 2, y + 2, CW - 4, 16);
    // 코스트
    ctx.fillStyle = '#10121a'; ctx.fillRect(x + 3, y + 3, 14, 14);
    ctx.fillStyle = '#58c7ff'; ctx.fillRect(x + 4, y + 4, 12, 12);
    T.draw(ctx, String(def.cost || 0), x + 10, y + 4, { color: '#06202e', align: 'center' });
    // 이름 (한 줄만)
    ctx.save(); ctx.beginPath(); ctx.rect(x + 19, y + 2, CW - 22, 16); ctx.clip();
    T.draw(ctx, def.name || '', x + 20, y + 4, { color: '#ffffff' });
    ctx.restore();
    // 그림
    ctx.fillStyle = '#0d0e15'; ctx.fillRect(x + 4, y + 20, CW - 8, 36);
    const sp = CE.byId(P.sprites, def.art);
    if (sp) { const sc = Math.max(1, Math.floor(34 / Math.max(sp.w, sp.h))); CE.drawSprite(ctx, sp, x + ((CW - sp.w * sc) >> 1), y + 20 + ((36 - sp.h * sc) >> 1), sc); }
    // 능력 문구
    ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 57, CW - 6, CH - 60); ctx.clip();
    T.draw(ctx, CE.cardText(def, o.bonus), x + 5, y + 59, { maxW: CW - 10, gap: 1 });
    ctx.restore();
    if (o.disabled) { ctx.fillStyle = 'rgba(8,8,14,.55)'; ctx.fillRect(x, y, CW, CH); }
    if (o.selected) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, CW + 2, CH + 2); ctx.lineWidth = 1; }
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

  /* ================= 게임 ================= */
  CE.Game = function (canvas, P, opts) {
    opts = opts || {};
    canvas.width = VW; canvas.height = VH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    T.setGlyphs(P.glyphs);
    const S = P.settings || {}, SC = P.screens || {};
    const UI = { panel: S.panelColor || '#161824', accent: S.accentColor || '#ffd75e' };
    let dead = false, raf = 0, now = 0, lock = 0, uidN = 1;
    const G = {
      P, scene: 'title', map: null, units: [], player: null, deck: [], cam: { x: 0, y: 0 }, battle: null,
      dialog: null, toasts: [], floats: [], anims: [], flash: null, shakeT: 0, cleared: {}, vars: {}, end: null, reward: null
    };
    const mouse = { x: -1, y: -1, tile: null };
    let btns = [], hoverCard = null;
    const log = (m) => { if (opts.onLog) opts.onLog(String(m)); };
    const fail = (where, e) => { if (opts.onError) opts.onError(where, e); else console.error(where, e); };
    const wait = (ms) => new Promise(r => setTimeout(() => { if (!dead) r(); }, ms));
    const toast = (text, color) => G.toasts.push({ text: String(text), color: color || '#ffffff', t: now });
    const sprite = (id) => CE.byId(P.sprites, id);
    const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

    /* ---------- 스크립트 ---------- */
    const handlers = {};
    const on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
    function emit(ev, e) {
      e = e || {};
      for (const fn of handlers[ev] || []) { try { fn(e); } catch (err) { fail('스크립트 이벤트 ' + ev, err); } }
      return e;
    }
    const api = {
      state: G.vars, rand, toast, log,
      player: () => G.player,
      units: (side) => G.units.filter(u => u.alive && (!side || u.side === side)),
      enemies: () => api.units('enemy'),
      battle: () => G.battle,
      hand: () => G.battle ? G.battle.hand : [],
      deck: () => G.deck,
      damage: (u, n, src) => dealDamage(src || null, u, n),
      heal: (u, n) => heal(u, n),
      block: (u, n) => { u.block += n; float(u, '+' + n + ' 방어', '#8fd3ff'); },
      addStatus: (u, id, n) => addStatus(u, id, n),
      draw: (n) => drawCards(n),
      gainEnergy: (n) => { if (G.battle) G.battle.energy += n; },
      giveCard: (id) => { const d = CE.byId(P.cards, id); if (d) { G.deck.push(mkCard(d)); toast('카드 획득: ' + d.name, UI.accent); } },
      say: (text, name) => say(name || '', text),
      goto: (mapId, x, y) => enterMap(mapId, x, y),
      card: (id) => CE.byId(P.cards, id),
      win: () => endGame(true), lose: () => endGame(false)
    };
    function loadScripts() {
      for (const s of P.scripts || []) {
        if (s.enabled === false) continue;
        try { new Function('on', 'api', 'game', 'log', s.code)(on, api, G, log); }
        catch (e) { fail('스크립트 ' + s.name, e); }
      }
    }

    /* ---------- 유닛 / 맵 ---------- */
    const mkCard = (def) => ({ uid: uidN++, def, bonus: {} });
    function mkUnit(def, x, y, side, obj) {
      return { uid: uidN++, def, name: def.name, side: side || def.side, x, y, hp: def.hp || 10, maxHp: def.hp || 10, block: 0, st: {}, alive: true, face: 2, flashT: 0, obj, bump: null };
    }
    const unitAt = (x, y) => G.units.find(u => u.alive && u.x === x && u.y === y) || null;
    const inMap = (x, y) => x >= 0 && y >= 0 && x < G.map.w && y < G.map.h;
    const hostile = (a, b) => (a.side === 'enemy') !== (b.side === 'enemy') && a.side !== 'npc' && b.side !== 'npc';
    function canStep(x, y, fromH, ignoreUnits) {
      if (!inMap(x, y)) return false;
      if (tileOf(P, G.map, x, y).walk === false) return false;
      if (Math.abs(cellH(G.map, x, y) - fromH) > 1) return false;
      return ignoreUnits || !unitAt(x, y);
    }
    // 너비 우선 탐색: 갈 수 있는 칸과 거리
    function paths(sx, sy, max) {
      const out = new Map(), q = [[sx, sy]];
      out.set(sx + ',' + sy, { d: 0, p: null, x: sx, y: sy });
      while (q.length) {
        const [x, y] = q.shift(), cur = out.get(x + ',' + y);
        if (cur.d >= max) continue;
        for (const [dx, dy] of DIRS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (out.has(k) || !canStep(nx, ny, cellH(G.map, x, y))) continue;
          out.set(k, { d: cur.d + 1, p: cur, x: nx, y: ny }); q.push([nx, ny]);
        }
      }
      return out;
    }
    const pathTo = (node) => { const p = []; while (node && node.p) { p.unshift(node); node = node.p; } return p; };
    function enterMap(id, x, y) {
      const map = CE.byId(P.maps, id) || P.maps[0];
      if (!map) { fail('맵', new Error('맵이 없습니다')); return; }
      G.map = map; G.battle = null;
      const gone = G.cleared[map.id] || (G.cleared[map.id] = {});
      G.units = [];
      let start = null;
      (map.objects || []).forEach((o, i) => {
        if (o.type === 'start') start = o;
        else if (o.type === 'unit' && !gone[i]) {
          const d = CE.byId(P.chars, o.char);
          if (d && d.side !== 'player') G.units.push(mkUnit(d, o.x, o.y, d.side, i));
        } else if (o.type === 'npc') {
          const u = mkUnit({ name: o.name || '???', sprite: o.sprite, hp: 1 }, o.x, o.y, 'npc', i); u.text = o.text || '...'; G.units.push(u);
        }
      });
      if (!G.player) {
        const d = CE.byId(P.chars, S.playerChar) || (P.chars || []).find(c => c.side === 'player') || { name: '주인공', hp: 20, move: 3, energy: 3, deck: [] };
        G.player = mkUnit(d, 0, 0, 'player');
        G.deck = [];
        (d.deck || []).forEach(e => { const cd = CE.byId(P.cards, e.card); for (let i = 0; cd && i < (e.n || 1); i++) G.deck.push(mkCard(cd)); });
      }
      G.player.x = x != null ? x : (start ? start.x : 1);
      G.player.y = y != null ? y : (start ? start.y : 1);
      G.units.push(G.player);
      G.scene = 'field';
      emit('mapEnter', { map });
      log('맵 입장: ' + map.name);
    }
    function say(name, text) { G.dialog = { name, text: String(text) }; }

    /* ---------- 수치 / 상태 ---------- */
    function float(u, text, color) { G.floats.push({ x: u.x, y: u.y, h: cellH(G.map, u.x, u.y), text: String(text), color: color || '#ffffff', t: now }); }
    const stacks = (u, kind) => { let n = 0; for (const id in u.st) { const d = CE.byId(P.statuses, id); if (d && d.kind === kind) n += u.st[id]; } return n; };
    function addStatus(u, id, n) {
      const d = CE.byId(P.statuses, id);
      if (!d || !u || !u.alive || !(n > 0)) return;
      u.st[id] = (u.st[id] || 0) + n; float(u, d.name + ' ' + n, '#d7a8ff');
    }
    function dealDamage(src, tgt, amt) {
      if (!tgt || !tgt.alive) return 0;
      amt = Number(amt) || 0;
      if (src) amt += stacks(src, 'power');
      amt = Math.max(0, Math.round(emit('damage', { source: src, target: tgt, amount: amt }).amount));
      const absorbed = Math.min(tgt.block, amt);
      tgt.block -= absorbed;
      const real = amt - absorbed;
      tgt.hp -= real; tgt.flashT = now;
      float(tgt, real ? '-' + real : '막음', real ? '#ff6b6b' : '#8fd3ff');
      if (tgt.hp <= 0) {
        tgt.hp = 0; tgt.alive = false;
        if (tgt.obj != null) G.cleared[G.map.id][tgt.obj] = true;
        emit('unitDied', { unit: tgt, source: src });
        log(tgt.name + ' 쓰러짐');
      }
      return real;
    }
    function heal(u, n) { if (!u || !u.alive) return; const v = Math.min(u.maxHp - u.hp, Math.max(0, n | 0)); u.hp += v; float(u, '+' + v, '#7dff8a'); }

    /* ---------- 전투 ---------- */
    function startBattle() {
      const p = G.player;
      const near = (u, r) => Math.abs(u.x - p.x) + Math.abs(u.y - p.y) <= r;
      const parts = G.units.filter(u => u.alive && u.side !== 'npc' && (u === p || near(u, 9)));
      G.battle = { units: parts, turn: 'player', round: 0, energy: 0, movePts: 0, draw: [], hand: [], discard: [], sel: null, moveSet: null };
      G.battle.draw = shuffle(G.deck.slice());
      G.deck.forEach(c => { c.bonus = {}; });
      G.scene = 'battle';
      toast('전투 시작!', UI.accent);
      emit('battleStart', { battle: G.battle });
      playerTurn();
    }
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    function drawCards(n) {
      const B = G.battle; if (!B) return;
      for (let i = 0; i < n; i++) {
        if (!B.draw.length) { if (!B.discard.length) return; B.draw = shuffle(B.discard); B.discard = []; }
        B.hand.push(B.draw.pop());
      }
    }
    // 턴 시작 처리: 지속 피해, 기절. 기절이면 true
    function tickStart(u) {
      u.block = 0;
      const dot = stacks(u, 'dot');
      if (dot) dealDamage(null, u, dot);
      return u.alive && stacks(u, 'stun') > 0;
    }
    function tickEnd(u) { for (const id in u.st) { if (--u.st[id] <= 0) delete u.st[id]; } }
    function playerTurn() {
      const B = G.battle, p = G.player;
      B.turn = 'player'; B.round++; B.sel = null;
      const stunned = tickStart(p);
      if (checkEnd()) return;
      B.energy = p.def.energy || 3; B.movePts = p.def.move || 3;
      drawCards(Math.max(0, (S.handSize || 5) - B.hand.length));
      emit('turnStart', { unit: p, battle: B });
      refreshMove();
      if (stunned) { toast('기절! 턴을 넘긴다'); endTurn(); }
    }
    function refreshMove() { const B = G.battle; if (B) B.moveSet = B.movePts > 0 ? paths(G.player.x, G.player.y, B.movePts) : new Map(); }
    async function endTurn() {
      const B = G.battle; if (!B || B.turn !== 'player' || lock) return;
      let again = false;
      lock++;
      try {
        B.turn = 'ai'; B.sel = null;
        emit('turnEnd', { unit: G.player, battle: B });
        B.discard.push(...B.hand); B.hand = [];
        tickEnd(G.player);
        for (const side of ['ally', 'enemy']) {
          for (const u of B.units.filter(u => u.side === side)) {
            if (!u.alive || G.battle !== B) continue;
            await aiTurn(u);
            if (checkEnd()) return;
          }
        }
        again = G.battle === B;
      } finally { lock--; }
      if (again) playerTurn();
    }
    function checkEnd() {
      const B = G.battle; if (!B) return true;
      if (!G.player.alive) { G.battle = null; endGame(false); return true; }
      if (B.units.some(u => u.alive && u.side === 'enemy')) return false;
      emit('battleEnd', { battle: B, win: true });
      G.battle = null;
      G.units.forEach(u => { u.block = 0; u.st = {}; });
      if (G.map.clearGoal && !G.units.some(u => u.alive && u.side === 'enemy')) { endGame(true); return true; }
      offerReward();
      return true;
    }
    function endGame(win) { G.end = { win }; G.scene = 'end'; G.battle = null; emit('gameEnd', { win }); }
    function offerReward() {
      const pool = (P.cards || []).filter(c => c.reward !== false);
      const picks = [];
      for (let i = 0; i < 3 && pool.length; i++) {
        const tot = pool.reduce((s, c) => s + ((CE.byId(P.rarities, c.rarity) || {}).weight || 1), 0);
        let r = Math.random() * tot, k = 0;
        for (; k < pool.length - 1; k++) { r -= (CE.byId(P.rarities, pool[k].rarity) || {}).weight || 1; if (r <= 0) break; }
        picks.push(pool.splice(k, 1)[0]);
      }
      if (!picks.length) { G.scene = 'field'; return; }
      G.reward = picks; G.scene = 'reward';
    }
    const reachCells = (def, ux, uy) => (def.reach && def.reach.length ? def.reach : [[0, 0]]).map(c => [ux + c[0], uy + c[1]]).filter(c => inMap(c[0], c[1]));
    const needsFree = (def) => (def.effects || []).some(e => e.type === 'move');
    function canTarget(def, u, tx, ty) {
      if (!needsFree(def)) return true;
      return (tx === u.x && ty === u.y) || (tileOf(P, G.map, tx, ty).walk !== false && !unitAt(tx, ty));
    }
    async function playCard(u, inst, tx, ty) {
      const B = G.battle, def = inst.def;
      const isP = u === G.player;
      if (isP && B.energy < (def.cost || 0)) { toast('에너지가 부족하다'); return false; }
      if (!canTarget(def, u, tx, ty)) { toast('그곳에는 쓸 수 없다'); return false; }
      const ev = emit('beforeCardPlay', { unit: u, card: inst, def, x: tx, y: ty, cancel: null });
      if (ev.cancel) { if (isP) toast(ev.cancel, '#ff9a9a'); return false; }
      lock++;
      try {
        if (isP) { B.energy -= def.cost || 0; B.sel = null; const i = B.hand.indexOf(inst); if (i >= 0) B.hand.splice(i, 1); B.discard.push(inst); }
        else toast(u.name + ': ' + def.name, '#ffb3b3');
        const cells = CE.cardArea(def, u.x, u.y, tx, ty, u.face);
        if (tx !== u.x || ty !== u.y) { u.face = Math.abs(tx - u.x) > Math.abs(ty - u.y) ? (tx > u.x ? 1 : 3) : (ty > u.y ? 2 : 0); u.bump = { t: now, d: u.face }; }
        const eff = CE.byId(P.effects, def.effect);
        if (eff) {
          G.anims.push({ eff, cells, t: now });
          if (eff.shake) G.shakeT = now + 160;
          if (eff.flash) G.flash = { color: eff.flash, t: now };
          await wait(Math.max(120, (eff.frames || []).length * (eff.frameMs || 70)));
        } else await wait(120);
        const targets = cells.map(c => unitAt(c[0], c[1])).filter(Boolean);
        const val = (k) => CE.cardValue(def, k, inst.bonus);
        for (const e of def.effects || []) {
          const foes = targets.filter(t => hostile(u, t)), pals = targets.filter(t => !hostile(u, t) && t.side !== 'npc');
          const n = val(e.value);
          if (e.type === 'damage') foes.forEach(t => dealDamage(u, t, n));
          else if (e.type === 'heal') (e.target === 'area' ? pals : [u]).forEach(t => heal(t, n));
          else if (e.type === 'block') { u.block += n; float(u, '+' + n + ' 방어', '#8fd3ff'); }
          else if (e.type === 'draw') { if (isP) drawCards(n); }
          else if (e.type === 'energy') { if (isP) B.energy += n; }
          else if (e.type === 'status') (e.target === 'self' ? [u] : foes).forEach(t => addStatus(t, e.status, n));
          else if (e.type === 'move') { if (!unitAt(tx, ty) && tileOf(P, G.map, tx, ty).walk !== false) { u.x = tx; u.y = ty; } }
          else if (e.type === 'push') foes.forEach(t => {
            const dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
            const d = Math.abs(t.x - u.x) >= Math.abs(t.y - u.y) ? [dx, 0] : [0, dy];
            for (let i = 0; i < n; i++) { if (!canStep(t.x + d[0], t.y + d[1], cellH(G.map, t.x, t.y))) break; t.x += d[0]; t.y += d[1]; }
          });
        }
        if (def.script && def.script.trim()) {
          try { new Function('ctx', 'api', 'game', 'log', def.script)({ card: inst, def, caster: u, x: tx, y: ty, cells, targets, value: val }, api, G, log); }
          catch (err) { fail('카드 스크립트 ' + def.name, err); }
        }
        emit('cardPlayed', { unit: u, card: inst, def, x: tx, y: ty, targets });
        await wait(160);
      } finally { lock--; }
      if (isP && !checkEnd()) refreshMove();
      return true;
    }
    async function walk(u, steps) {
      for (const s of steps) {
        u.face = s.x > u.x ? 1 : s.x < u.x ? 3 : s.y > u.y ? 2 : 0;
        u.x = s.x; u.y = s.y; await wait(70);
      }
    }
    // 적·아군 인공지능: 지금 또는 이동해서 때릴 수 있는 가장 좋은 카드를 고르고, 없으면 가장 가까운 상대에게 다가간다
    async function aiTurn(u) {
      const stunned = tickStart(u);
      if (!u.alive) return;
      if (stunned) { float(u, '기절', '#d7a8ff'); tickEnd(u); await wait(300); return; }
      emit('turnStart', { unit: u, battle: G.battle });
      const cards = (u.def.deck || []).map(e => CE.byId(P.cards, e.card)).filter(Boolean);
      let energy = u.def.energy || 2, movePts = u.def.move == null ? 2 : u.def.move;
      const foes = () => G.units.filter(t => t.alive && hostile(u, t));
      const score = (def, ux, uy, tx, ty) => {
        const hit = CE.cardArea(def, ux, uy, tx, ty, u.face).map(c => unitAt(c[0], c[1])).filter(t => t && t !== u && hostile(u, t));
        let s = 0;
        for (const e of def.effects || []) {
          const n = CE.cardValue(def, e.value);
          if (e.type === 'damage') s += n * hit.length;
          else if (e.type === 'status' && e.target !== 'self') s += hit.length * 2;
          else if (e.type === 'push') s += hit.length * 0.5;
          else if (e.type === 'heal') s += Math.min(n, u.maxHp - u.hp) * 0.8;
          else if (e.type === 'block') s += 0.4;
        }
        return s;
      };
      for (let act = 0; act < 3 && u.alive && G.player.alive && foes().length; act++) {
        const reach = movePts > 0 ? paths(u.x, u.y, movePts) : new Map([[u.x + ',' + u.y, { d: 0, p: null, x: u.x, y: u.y }]]);
        let best = null;
        for (const node of reach.values()) {
          for (const def of cards) {
            if ((def.cost || 0) > energy || needsFree(def)) continue;
            for (const c of (def.reach && def.reach.length ? def.reach : [[0, 0]])) {
              const tx = node.x + c[0], ty = node.y + c[1];
              if (!inMap(tx, ty)) continue;
              const s = score(def, node.x, node.y, tx, ty) - node.d * 0.01;
              if (s > 0.5 && (!best || s > best.s)) best = { s, def, node, tx, ty };
            }
          }
        }
        if (best) {
          if (best.node.d) { await walk(u, pathTo(best.node)); movePts -= best.node.d; }
          energy -= best.def.cost || 0;
          await playCard(u, mkCard(best.def), best.tx, best.ty);
          if (!G.battle) return;
        } else {
          if (movePts <= 0) break;
          let go = null, bd = 1e9;
          for (const node of reach.values()) for (const f of foes()) {
            const d = Math.abs(node.x - f.x) + Math.abs(node.y - f.y) + node.d * 0.01;
            if (d < bd) { bd = d; go = node; }
          }
          if (go && go.d) await walk(u, pathTo(go));
          movePts = 0;
        }
      }
      emit('turnEnd', { unit: u, battle: G.battle });
      tickEnd(u);
      await wait(140);
    }

    /* ---------- 탐험 ---------- */
    let walking = false;
    function fieldStep(dx, dy) {
      const p = G.player;
      p.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
      const nx = p.x + dx, ny = p.y + dy;
      const other = inMap(nx, ny) && unitAt(nx, ny);
      if (other && other.side === 'npc') { say(other.name, other.text); emit('talk', { npc: other }); return false; }
      if (!canStep(nx, ny, cellH(G.map, p.x, p.y))) return false;
      p.x = nx; p.y = ny;
      emit('step', { x: nx, y: ny });
      const portal = (G.map.objects || []).find(o => o.type === 'portal' && o.x === nx && o.y === ny);
      if (portal && CE.byId(P.maps, portal.toMap)) { enterMap(portal.toMap, portal.tx, portal.ty); return false; }
      const foe = G.units.find(u => u.alive && u.side === 'enemy' && Math.abs(u.x - nx) + Math.abs(u.y - ny) <= (u.def.aggro || 4));
      if (foe) { startBattle(); return false; }
      return true;
    }
    async function walkTo(tx, ty) {
      if (walking) return;
      const node = paths(G.player.x, G.player.y, 40).get(tx + ',' + ty);
      if (!node) { // 옆 칸의 NPC는 눌러서 말 걸기
        const u = unitAt(tx, ty);
        if (u && Math.abs(tx - G.player.x) + Math.abs(ty - G.player.y) === 1) fieldStep(tx - G.player.x, ty - G.player.y);
        return;
      }
      walking = true;
      try { for (const s of pathTo(node)) { if (G.scene !== 'field' || G.dialog || !fieldStep(s.x - G.player.x, s.y - G.player.y)) break; await wait(75); } }
      finally { walking = false; }
    }

    /* ---------- 입력 ---------- */
    function toView(e) {
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * VW / r.width; mouse.y = (e.clientY - r.top) * VH / r.height;
      mouse.tile = G.map ? CE.tileAt(P, G.map, mouse.x + G.cam.x, mouse.y + G.cam.y) : null;
    }
    function onMove(e) { toView(e); }
    function onDown(e) {
      toView(e); canvas.focus();
      if (e.button === 2) { if (G.battle) G.battle.sel = null; return; }
      if (G.dialog) { G.dialog = null; return; }
      for (let i = btns.length - 1; i >= 0; i--) {
        const b = btns[i];
        if (mouse.x >= b.x && mouse.x < b.x + b.w && mouse.y >= b.y && mouse.y < b.y + b.h) { b.fn(); return; }
      }
      const t = mouse.tile;
      if (G.scene === 'field' && t) walkTo(t.x, t.y);
      else if (G.scene === 'battle' && t && !lock && G.battle.turn === 'player') {
        const B = G.battle, p = G.player;
        if (B.sel) {
          if (reachCells(B.sel.def, p.x, p.y).some(c => c[0] === t.x && c[1] === t.y)) playCard(p, B.sel, t.x, t.y);
          else B.sel = null;
        } else {
          const node = B.moveSet && B.moveSet.get(t.x + ',' + t.y);
          if (node && node.d) { lock++; B.movePts -= node.d; walk(p, pathTo(node)).then(() => { lock--; refreshMove(); }); }
        }
      }
    }
    function onKey(e) {
      if (dead || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) return;
      const k = e.key;
      const dir = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
      if (dir || k === ' ' || k === 'Enter') e.preventDefault();
      if (G.dialog) { if (k === ' ' || k === 'Enter') G.dialog = null; return; }
      if (G.scene === 'title' && (k === ' ' || k === 'Enter')) return begin();
      if (G.scene === 'field' && dir && !walking) fieldStep(dir[0], dir[1]);
      else if (G.scene === 'battle' && G.battle.turn === 'player' && !lock) {
        const B = G.battle;
        if (k === 'e' || k === 'E') endTurn();
        else if (k === 'Escape') B.sel = null;
        else if (/^[1-9]$/.test(k) && B.hand[k - 1]) B.sel = B.sel === B.hand[k - 1] ? null : B.hand[k - 1];
      }
    }
    function begin() {
      G.player = null; G.cleared = {}; G.end = null;
      for (const k in G.vars) delete G.vars[k];
      enterMap(S.startMap);
      emit('gameStart', {});
    }

    /* ---------- 그리기 ---------- */
    function panel(x, y, w, h, col) { ctx.fillStyle = '#05060a'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = col || UI.panel; ctx.fillRect(x, y, w, h); }
    function button(x, y, w, h, label, fn, o) {
      o = o || {};
      const hot = !o.off && mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
      panel(x, y, w, h, o.off ? '#2a2c38' : hot ? CE.shade(UI.accent, 0.95) : CE.shade(UI.accent, 0.72));
      T.draw(ctx, label, x + (w >> 1), y + ((h - 12) >> 1), { color: o.off ? '#777a88' : '#1a1405', align: 'center' });
      if (!o.off) btns.push({ x, y, w, h, fn });
    }
    function bigText(str, cx, y, scale, color) {
      const m = T.measure(str, {}), c = document.createElement('canvas');
      c.width = Math.max(1, m.w); c.height = Math.max(1, m.h);
      T.draw(c.getContext('2d'), str, 0, 0, { color });
      ctx.drawImage(c, (cx - m.w * scale / 2) | 0, y | 0, m.w * scale, m.h * scale);
    }
    function backdrop(sc) {
      ctx.fillStyle = (sc && sc.bg) || '#12131c'; ctx.fillRect(0, 0, VW, VH);
      const sp = sc && sprite(sc.bgSprite);
      if (sp) { const c = CE.spriteCanvas(sp); for (let y = 0; y < VH; y += sp.h * 2) for (let x = 0; x < VW; x += sp.w * 2) ctx.drawImage(c, x, y, sp.w * 2, sp.h * 2); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, VW, VH); }
    }
    function drawUnit(u, sx, sy) {
      const sp = sprite(u.def.sprite);
      let ox = 0, oy = 0;
      if (u.bump && now - u.bump.t < 140) { const k = Math.sin((now - u.bump.t) / 140 * Math.PI) * 7; ox = DIRS[u.bump.d][0] * k; oy = DIRS[u.bump.d][1] * k; }
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(sx + 6, sy + TS - 5, TS - 12, 4);
      if (sp) { const sc = Math.max(1, Math.floor(TS / Math.max(sp.w, sp.h))); CE.drawSprite(ctx, sp, sx + ox + ((TS - sp.w * sc) >> 1), sy + oy + TS - sp.h * sc - 2, sc, u.face === 3); }
      else { ctx.fillStyle = u.side === 'enemy' ? '#d9534f' : '#5bc0de'; ctx.fillRect(sx + 8 + ox, sy + 6 + oy, 16, 22); }
      if (now - u.flashT < 110) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(sx + 4, sy + 2, TS - 8, TS - 4); }
      if (u.side === 'npc') return;
      if (G.battle || u.hp < u.maxHp) {
        ctx.fillStyle = '#05060a'; ctx.fillRect(sx + 3, sy - 6, TS - 6, 5);
        ctx.fillStyle = u.side === 'enemy' ? '#e0524c' : '#59d36a'; ctx.fillRect(sx + 4, sy - 5, Math.max(0, Math.round((TS - 8) * u.hp / u.maxHp)), 3);
      }
      if (G.battle) {
        let ix = sx + 2;
        if (u.block) { ctx.fillStyle = '#3b79c9'; ctx.fillRect(ix, sy - 19, 15, 12); T.draw(ctx, String(u.block), ix + 7, sy - 19, { color: '#ffffff', align: 'center' }); ix += 17; }
        for (const id in u.st) {
          const d = CE.byId(P.statuses, id), isp = d && sprite(d.icon);
          if (isp) ctx.drawImage(CE.spriteCanvas(isp), ix, sy - 19, 12, 12); else { ctx.fillStyle = '#a66bd6'; ctx.fillRect(ix, sy - 19, 12, 12); }
          T.draw(ctx, String(u.st[id]), ix + 9, sy - 13, { color: '#ffffff' }); ix += 20;
        }
      }
    }
    function drawWorld() {
      const map = G.map, p = G.player, B = G.battle;
      const areaH = B ? VH - 110 : VH;
      const tx = p.x * TS + TS / 2 - VW / 2, ty = p.y * TS + TS / 2 - areaH / 2;
      const lim = (v, max) => max < 0 ? max / 2 : Math.max(0, Math.min(max, v));
      const cx = lim(tx, map.w * TS - VW), cy = lim(ty, map.h * TS - areaH);
      G.cam.x += (cx - G.cam.x) * 0.2; G.cam.y += (cy - G.cam.y) * 0.2;
      let camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
      if (now < G.shakeT) { camX += rand(-2, 2); camY += rand(-2, 2); }
      ctx.fillStyle = map.bg || '#0b0c12'; ctx.fillRect(0, 0, VW, VH);
      // 강조할 칸 모으기
      const hi = {};
      if (B && B.turn === 'player' && !lock) {
        if (B.sel) {
          const rc = reachCells(B.sel.def, p.x, p.y);
          rc.forEach(c => { hi[c[0] + ',' + c[1]] = canTarget(B.sel.def, p, c[0], c[1]) ? 'rgba(88,199,255,.34)' : 'rgba(88,199,255,.1)'; });
          const t = mouse.tile;
          if (t && rc.some(c => c[0] === t.x && c[1] === t.y)) CE.cardArea(B.sel.def, p.x, p.y, t.x, t.y, p.face).forEach(c => { hi[c[0] + ',' + c[1]] = 'rgba(255,90,90,.55)'; });
        } else if (B.moveSet) B.moveSet.forEach((n, k) => { if (n.d) hi[k] = 'rgba(120,255,150,.24)'; });
      }
      const portals = (map.objects || []).filter(o => o.type === 'portal');
      CE.drawMap(ctx, P, map, camX, camY, VW, VH, {
        onTile(x, y, sx, sy) {
          const c = hi[x + ',' + y];
          if (c) { ctx.fillStyle = c; ctx.fillRect(sx + 1, sy + 1, TS - 2, TS - 2); }
          if (mouse.tile && mouse.tile.x === x && mouse.tile.y === y) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1); }
          if (portals.some(o => o.x === x && o.y === y)) { const k = (Math.sin(now / 250) + 1) * 3; ctx.fillStyle = 'rgba(190,140,255,.75)'; ctx.fillRect(sx + 8 - k / 2, sy + 8 - k / 2, 16 + k, 16 + k); ctx.fillStyle = '#1b1030'; ctx.fillRect(sx + 12, sy + 12, 8, 8); }
        },
        onRow(y) {
          for (const u of G.units) if (u.alive && u.y === y) drawUnit(u, u.x * TS - camX, y * TS - camY - cellH(map, u.x, y) * HS);
          for (const a of G.anims) {
            const fr = a.eff.frames || [], i = Math.floor((now - a.t) / (a.eff.frameMs || 70)), sp = sprite(fr[i]);
            if (!sp) continue;
            for (const c of a.cells) if (c[1] === y && inMap(c[0], c[1])) ctx.drawImage(CE.spriteCanvas(sp), c[0] * TS - camX, y * TS - camY - cellH(map, c[0], y) * HS, TS, TS);
          }
        }
      });
      G.anims = G.anims.filter(a => now - a.t < Math.max(120, (a.eff.frames || []).length * (a.eff.frameMs || 70)));
      for (const f of G.floats) {
        const k = (now - f.t) / 800;
        T.draw(ctx, f.text, f.x * TS - camX + TS / 2, f.y * TS - camY - f.h * HS - 10 - k * 22, { color: f.color, align: 'center', bold: true });
      }
      G.floats = G.floats.filter(f => now - f.t < 800);
      if (G.flash) { const k = 1 - (now - G.flash.t) / 180; if (k > 0) { ctx.globalAlpha = k * 0.35; ctx.fillStyle = G.flash.color; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; } else G.flash = null; }
    }
    function drawHud() {
      const p = G.player, B = G.battle;
      panel(4, 4, 150, 18);
      T.draw(ctx, [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  덱 ' + G.deck.length, color: '#aab0c8' }], 9, 7, {});
      T.draw(ctx, G.map.name || '', VW - 8, 7, { color: '#aab0c8', align: 'right' });
      if (!B) { T.draw(ctx, '이동: 방향키·WASD·클릭   말 걸기: 부딪히기', VW / 2, VH - 16, { color: 'rgba(255,255,255,.55)', align: 'center' }); return; }
      // 전투 HUD
      const hy = VH - CH - 6;
      panel(4, 26, 150, 18);
      const orbs = []; for (let i = 0; i < Math.max(B.energy, p.def.energy || 3); i++) orbs.push({ t: '●', color: i < B.energy ? '#58c7ff' : '#33384a' });
      T.draw(ctx, [{ t: '에너지 ', color: '#aab0c8' }, ...orbs, { t: '  이동 ' + B.movePts, color: '#8dffaa' }], 9, 29, {});
      const mine = B.turn === 'player' && !lock;
      button(VW - 84, hy - 26, 78, 20, mine ? '턴 종료 (E)' : '상대 턴…', endTurn, { off: !mine });
      T.draw(ctx, '뽑을 ' + B.draw.length + ' · 버린 ' + B.discard.length, VW - 8, hy - 42, { color: '#aab0c8', align: 'right' });
      // 손패
      const n = B.hand.length, gap = Math.min(CW + 6, (VW - 20 - CW) / Math.max(1, n - 1));
      const x0 = Math.round((VW - (gap * (n - 1) + CW)) / 2);
      hoverCard = null;
      let hoverIdx = -1;
      for (let i = 0; i < n; i++) { const x = x0 + i * gap; if (mouse.y >= hy - 12 && mouse.x >= x && mouse.x < x + (i === n - 1 ? CW : gap)) hoverIdx = i; }
      const drawOne = (i) => {
        const c = B.hand[i], x = x0 + i * gap, up = (i === hoverIdx || B.sel === c) ? 14 : 0;
        CE.drawCard(ctx, P, c.def, x, hy - up, { bonus: c.bonus, selected: B.sel === c, disabled: !mine || B.energy < (c.def.cost || 0) });
        btns.push({ x, y: hy - up, w: i === n - 1 ? CW : gap, h: CH + up, fn: () => { if (mine) B.sel = B.sel === c ? null : c; } });
        if (i === hoverIdx) hoverCard = { c, x };
      };
      for (let i = 0; i < n; i++) if (i !== hoverIdx) drawOne(i);
      if (hoverIdx >= 0) drawOne(hoverIdx);
      if (hoverCard) drawTip(hoverCard.c, hoverCard.x, hy - 20);
      if (B.sel && mine) T.draw(ctx, '파란 칸을 눌러 사용 · 취소: 우클릭/Esc', VW / 2, 50, { color: '#ffffff', align: 'center' });
    }
    function drawTip(c, x, bottom) {
      const def = c.def, W = 210, segs = CE.cardText(def, c.bonus);
      const th = T.measure(segs, { maxW: W - 70 }).h;
      const h = Math.max(74, 34 + th + 4);
      const px = Math.max(4, Math.min(VW - W - 4, x - 60)), py = bottom - h;
      const rar = CE.byId(P.rarities, def.rarity) || { name: '?', color: '#888888' };
      panel(px, py, W, h);
      T.draw(ctx, def.name || '', px + 6, py + 5, { color: rar.color, bold: true });
      T.draw(ctx, rar.name + ' · ' + (CE.TYPE_NAMES[def.type] || def.type || '') + ' · 코스트 ' + (def.cost || 0), px + 6, py + 19, { color: '#8e94ab' });
      T.draw(ctx, segs, px + 6, py + 34, { maxW: W - 70 });
      // 범위 미니맵: 파랑 = 쓸 수 있는 곳, 빨강 = 맞는 범위
      const gx = px + W - 58, gy = py + 8, cs = 6, mid = 4;
      for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { ctx.fillStyle = '#242736'; ctx.fillRect(gx + i * cs, gy + j * cs, cs - 1, cs - 1); }
      const put = (c2, col) => { const i = c2[0] + mid, j = c2[1] + mid; if (i >= 0 && j >= 0 && i < 9 && j < 9) { ctx.fillStyle = col; ctx.fillRect(gx + i * cs, gy + j * cs, cs - 1, cs - 1); } };
      const reach = def.reach && def.reach.length ? def.reach : [[0, 0]];
      reach.forEach(c2 => put(c2, '#3f8fc0'));
      const pick = reach.find(c2 => c2[0] === 0 && c2[1] < 0) || reach[0];
      CE.cardArea(def, 0, 0, pick[0], pick[1], 0).forEach(c2 => put(c2, '#ff5a5a'));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(gx + mid * cs + 1, gy + mid * cs + 1, cs - 3, cs - 3);
    }
    function drawOverlay() {
      // 알림
      G.toasts = G.toasts.filter(t => now - t.t < 1700);
      G.toasts.slice(-3).forEach((t, i) => {
        const w = T.measure(t.text, {}).w + 16;
        panel((VW - w) >> 1, 64 + i * 20, w, 17, 'rgba(10,11,18,.9)');
        T.draw(ctx, t.text, VW / 2, 66 + i * 20, { color: t.color, align: 'center' });
      });
      if (G.dialog) {
        const h = 74, y = VH - h - 6;
        panel(20, y, VW - 40, h);
        ctx.fillStyle = UI.accent; ctx.fillRect(20, y, VW - 40, 2);
        if (G.dialog.name) T.draw(ctx, G.dialog.name, 30, y + 8, { color: UI.accent, bold: true });
        T.draw(ctx, G.dialog.text, 30, y + (G.dialog.name ? 25 : 10), { color: '#ffffff', maxW: VW - 60 });
        if (Math.floor(now / 400) % 2) T.draw(ctx, '▼', VW - 36, y + h - 16, { color: UI.accent });
      }
    }
    function frame(t) {
      if (dead) return;
      now = t; btns = [];
      try {
        if (G.scene === 'title') {
          const sc = SC.title || {};
          backdrop(sc);
          bigText(sc.text || P.name || '제목 없음', VW / 2, 92, 3, sc.color || UI.accent);
          if (sc.sub) T.draw(ctx, sc.sub, VW / 2, 150, { color: '#c8cce0', align: 'center', maxW: 520 });
          button(VW / 2 - 60, 208, 120, 26, sc.startLabel || '시작하기', begin);
          T.draw(ctx, 'Enter 또는 클릭', VW / 2, 244, { color: 'rgba(255,255,255,.4)', align: 'center' });
        } else if (G.scene === 'end') {
          const sc = (G.end.win ? SC.win : SC.lose) || {};
          backdrop(sc);
          bigText(sc.text || (G.end.win ? '승리!' : '패배…'), VW / 2, 100, 3, sc.color || (G.end.win ? UI.accent : '#ff7a7a'));
          if (sc.sub) T.draw(ctx, sc.sub, VW / 2, 158, { color: '#c8cce0', align: 'center', maxW: 520 });
          button(VW / 2 - 60, 212, 120, 26, '처음으로', () => { G.scene = 'title'; });
        } else if (G.scene === 'reward') {
          drawWorld();
          ctx.fillStyle = 'rgba(5,6,10,.78)'; ctx.fillRect(0, 0, VW, VH);
          bigText('전투 승리', VW / 2, 34, 2, UI.accent);
          T.draw(ctx, '덱에 넣을 카드를 한 장 고르세요', VW / 2, 68, { color: '#c8cce0', align: 'center' });
          const n = G.reward.length, x0 = (VW - (n * (CW + 24) - 24)) >> 1;
          G.reward.forEach((d, i) => {
            const x = x0 + i * (CW + 24), hot = mouse.x >= x && mouse.x < x + CW && mouse.y >= 100 && mouse.y < 100 + CH;
            CE.drawCard(ctx, P, d, x, hot ? 94 : 100, { selected: hot });
            const rar = CE.byId(P.rarities, d.rarity);
            T.draw(ctx, rar ? rar.name : '', x + CW / 2, 224, { color: rar ? rar.color : '#ffffff', align: 'center' });
            btns.push({ x, y: 94, w: CW, h: CH + 6, fn: () => { G.deck.push(mkCard(d)); toast('카드 획득: ' + d.name, UI.accent); G.reward = null; G.scene = 'field'; } });
          });
          button(VW / 2 - 50, 262, 100, 22, '받지 않기', () => { G.reward = null; G.scene = 'field'; });
        } else if (G.map) { drawWorld(); drawHud(); }
        drawOverlay();
      } catch (e) { fail('그리기', e); dead = true; return; }
      raf = requestAnimationFrame(frame);
    }

    /* ---------- 시작 / 정지 ---------- */
    canvas.tabIndex = 0;
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mousedown', onDown);
    const noMenu = (e) => e.preventDefault();
    canvas.addEventListener('contextmenu', noMenu);
    window.addEventListener('keydown', onKey);
    loadScripts();
    if (opts.skipTitle) begin();
    raf = requestAnimationFrame(frame);
    G.api = api; G.emit = emit;
    return {
      state: G, api,
      stop() {
        dead = true; cancelAnimationFrame(raf);
        canvas.removeEventListener('mousemove', onMove); canvas.removeEventListener('mousedown', onDown);
        canvas.removeEventListener('contextmenu', noMenu); window.removeEventListener('keydown', onKey);
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
