/* 게임 런타임 3/4 — 턴제 카드 전투: 효과, 기믹(상태), 덫, 소환수, 키워드, 적 인공지능과 행동 예고 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH, CW, CH } = CE.VIEW;
  const cellH = CE.mapUtil.cellH;

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group;
    let trapN = 1;

    /* ---------- 수치 · 상태(기믹) ---------- */
    X.stacks = (u, kind) => { let n = 0; for (const id in u.st) { const d = CE.byId(P.statuses, id); if (d && d.kind === kind) n += u.st[id]; } return n; };
    X.addStatus = function (u, id, n) {
      const d = CE.byId(P.statuses, id);
      if (!d || !u || !u.alive || !(n > 0)) return;
      u.st[id] = (u.st[id] || 0) + n; X.float(u, d.name + ' ' + n, '#d7a8ff');
    };
    X.addBlock = (u, n) => { if (!u || !u.alive || !(n > 0)) return; u.block += n; X.float(u, '+' + n + ' 방어', '#8fd3ff'); X.sfx('block'); };
    X.heal = function (u, n) { if (!u || !u.alive) return; const v = Math.min(u.maxHp - u.hp, Math.max(0, n | 0)); u.hp += v; X.float(u, '+' + v, '#7dff8a'); X.sfx('heal'); };
    X.dealDamage = function (src, tgt, amt, o) {
      if (!tgt || !tgt.alive) return 0;
      amt = Number(amt) || 0;
      if (src && src.alive !== undefined) amt += X.stacks(src, 'power');
      amt += X.stacks(tgt, 'vuln');
      amt = Math.max(0, Math.round(X.emit('damage', { source: src, target: tgt, amount: amt }).amount));
      const absorbed = Math.min(tgt.block, amt);
      tgt.block -= absorbed;
      const real = amt - absorbed;
      tgt.hp -= real; tgt.flashT = X.now;
      X.float(tgt, real ? '-' + real : '막음', real ? '#ff6b6b' : '#8fd3ff');
      X.sfx(real ? 'hit' : 'block');
      if (tgt.hp <= 0) {
        tgt.hp = 0; tgt.alive = false; X.sfx('die');
        if (tgt.obj != null) G.cleared[G.map.id][tgt.obj] = true;
        if (tgt.side === 'enemy') {
          const gd = Number(tgt.def.gold) || 0;
          if (gd && G.battle) G.battle.gold += gd; else if (gd) X.addGold(gd);
          if (tgt.def.id) X.questEvent('kill', tgt.def.id, 1);
        }
        X.emit('unitDied', { unit: tgt, source: src });
        if (src && src.alive) X.fire(src, 'kill', { other: tgt });
        X.log(tgt.name + ' 쓰러짐');
      } else if (!(o && o.noTrigger)) X.fire(tgt, 'hurt', { other: src });
      return real;
    };
    // 기믹 발동: 상태(kind = trigger)에 정해 둔 "언제(when) → 무엇(do)"
    X.fire = function (u, when, info) {
      if (!u || !u.alive || !u.st) return;
      for (const id of Object.keys(u.st)) {
        const d = CE.byId(P.statuses, id);
        if (!d || d.kind !== 'trigger' || d.when !== when || !u.st[id]) continue;
        const n = Number(d.fixed) > 0 ? Number(d.fixed) : u.st[id], other = info && info.other;
        if (d.do === 'hurtFoe') { if (!other || !other.alive || other === u) continue; X.dealDamage(null, other, n, { noTrigger: true }); }
        else if (d.do === 'heal') X.heal(u, n);
        else if (d.do === 'block') X.addBlock(u, n);
        else if (d.do === 'draw') { if (u === G.player) X.drawCards(n); }
        else if (d.do === 'energy') { if (u === G.player && G.battle) G.battle.energy += n; }
        else X.dealDamage(null, u, n, { noTrigger: true });
        if (d.decay === 'use' && u.st[id] && --u.st[id] <= 0) delete u.st[id];
        if (!u.alive) return;
      }
    };
    // 턴 시작 처리. 기절이면 true
    function tickStart(u) {
      u.block = 0;
      const dot = X.stacks(u, 'dot');
      if (dot) X.dealDamage(null, u, dot, { noTrigger: true });
      X.fire(u, 'turnStart');
      if (u.alive) X.stepOn(u, 'turnStart');
      return u.alive && X.stacks(u, 'stun') > 0;
    }
    function tickEnd(u) {
      X.fire(u, 'turnEnd');
      for (const id in u.st) {
        const d = CE.byId(P.statuses, id);
        if (d && d.kind === 'trigger' && d.decay !== 'turn') continue;
        if (--u.st[id] <= 0) delete u.st[id];
      }
      if (u.alive && u.summoned && u.life > 0 && --u.life <= 0) { u.alive = false; X.float(u, '사라짐', '#bfe9ff'); }
    }

    /* ---------- 덫 ---------- */
    // 덫 정의 = { name, sprite, when: enter|turnStart, who: foe|any, effects:[{type: damage|status|heal, n, status}], uses, hp, turns, hidden }
    X.mkTrap = (def, x, y, side, power, obj) => ({ uid: trapN++, def, x, y, side, power: power || 0, uses: Number(def.uses) || 0, hp: Number(def.hp) || 0, turns: Number(def.turns) || 0, obj });
    X.trapAt = (x, y) => G.traps.find(t => t.x === x && t.y === y) || null;
    function removeTrap(t) {
      G.traps = G.traps.filter(o => o !== t);
      if (t.obj != null) G.cleared[G.map.id][t.obj] = true;
    }
    X.placeTrap = function (id, x, y, src, power) {
      const def = CE.byId(P.traps, id);
      if (!def || !X.walkable(x, y) || X.trapAt(x, y)) return null;
      const t = X.mkTrap(def, x, y, src ? group(src) : 'none', power);
      G.traps.push(t);
      G.floats.push({ x, y, h: cellH(G.map, x, y), text: def.name + ' 설치', color: '#ffd75e', t: X.now });
      X.sfx('trap'); X.emit('trapPlaced', { trap: t, source: src });
      return t;
    };
    // 캐릭터가 칸에 들어섰을 때(또는 그 위에서 턴을 시작할 때) 덫 발동
    X.stepOn = function (u, when) {
      const t = X.trapAt(u.x, u.y);
      if (!t || !u.alive || group(u) === 'N' || (t.def.when || 'enter') !== (when || 'enter')) return;
      if (t.side !== 'none' && t.def.who !== 'any' && group(u) === t.side) return;
      X.float(u, t.def.name + '!', '#ffd75e'); X.sfx('trap'); X.sfxId(t.def.sound);
      X.emit('trapTriggered', { trap: t, unit: u });
      (t.def.effects || []).forEach((e, i) => {
        const n = i === 0 && t.power > 0 ? t.power : Number(e.n) || 0;
        if (e.type === 'status') X.addStatus(u, e.status, n);
        else if (e.type === 'heal') X.heal(u, n);
        else X.dealDamage(null, u, n);
      });
      if (t.def.uses > 0 && --t.uses <= 0) removeTrap(t);
    };
    // 공격 범위에 든 상대 덫은 내구도가 깎인다
    function hitTraps(src, cells, n) {
      cells.forEach(c => {
        const t = X.trapAt(c[0], c[1]);
        if (!t || !(t.def.hp > 0) || (src && t.side === group(src))) return;
        t.hp -= n;
        if (t.hp <= 0) { removeTrap(t); G.floats.push({ x: t.x, y: t.y, h: cellH(G.map, t.x, t.y), text: t.def.name + ' 파괴', color: '#c0cbdc', t: X.now }); }
      });
    }

    /* ---------- 소환수 ---------- */
    X.summonCount = (side) => G.units.filter(u => u.alive && u.summoned && u.side === side).length;
    X.summon = function (charId, x, y, src, life) {
      const d = CE.byId(P.chars, charId);
      if (!d || !X.walkable(x, y) || X.unitAt(x, y)) return null;
      const side = src && src.side === 'enemy' ? 'enemy' : 'ally';
      if (X.summonCount(side) >= (S.maxSummons || 3)) { if (src === G.player) X.toast('소환수는 ' + (S.maxSummons || 3) + '마리까지 둘 수 있다'); return null; }
      const u = X.mkUnit(d, x, y, side);
      u.summoned = true; u.owner = src || null; u.life = life > 0 ? life : (Number(d.life) || 0); u.spawnT = X.now;
      G.units.push(u);
      if (G.battle) G.battle.units.push(u);
      X.float(u, '소환!', '#bfe9ff'); X.sfx('summon');
      X.emit('summon', { unit: u, source: src });
      return u;
    };

    /* ---------- 효과 실행 (카드 · 인챈트 공용) ---------- */
    const DEF_TARGET = { damage: 'foes', push: 'foes', status: 'foes', heal: 'self', block: 'self' };
    function targetsOf(e, u, cells) {
      const t = e.target || DEF_TARGET[e.type] || 'foes';
      if (t === 'self') return [u];
      if (t === 'summons') return G.units.filter(o => o.alive && o.summoned && !X.hostile(u, o));
      const inCells = cells.map(c => X.unitAt(c[0], c[1])).filter(o => o && group(o) !== 'N');
      if (t === 'allies') return inCells.filter(o => !X.hostile(u, o));
      if (t === 'all') return inCells;
      return inCells.filter(o => X.hostile(u, o));
    }
    // c = { src, tx, ty, cells, val(e) }
    X.runEffects = function (list, c) {
      const u = c.src, B = G.battle;
      for (const e of list || []) {
        const n = c.val(e), tg = targetsOf(e, u, c.cells);
        if (e.type === 'damage') { tg.forEach(t => { X.dealDamage(u, t, n); X.fire(u, 'attack', { other: t }); }); hitTraps(u, c.cells, n); }
        else if (e.type === 'heal') tg.forEach(t => X.heal(t, n));
        else if (e.type === 'block') tg.forEach(t => X.addBlock(t, n));
        else if (e.type === 'status') tg.forEach(t => X.addStatus(t, e.status, n));
        else if (e.type === 'draw') { if (u === G.player) X.drawCards(n); }
        else if (e.type === 'energy') { if (u === G.player && B) B.energy += n; }
        else if (e.type === 'move') { if (X.walkable(c.tx, c.ty) && !X.unitAt(c.tx, c.ty)) { u.x = c.tx; u.y = c.ty; X.fire(u, 'move'); X.stepOn(u); } }
        else if (e.type === 'push') tg.forEach(t => {
          const dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
          const d = Math.abs(t.x - u.x) >= Math.abs(t.y - u.y) ? [dx, 0] : [0, dy];
          for (let i = 0; i < n && t.alive; i++) { if (!X.canStep(t.x + d[0], t.y + d[1], cellH(G.map, t.x, t.y))) break; t.x += d[0]; t.y += d[1]; X.stepOn(t); }
        });
        else if (e.type === 'trap') c.cells.forEach(p => X.placeTrap(e.trap, p[0], p[1], u, n));
        else if (e.type === 'summon') c.cells.forEach(p => X.summon(e.char, p[0], p[1], u, n));
        if (u && !u.alive) return;
      }
    };

    /* ---------- 전투 진행 ---------- */
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = X.rand(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    X.startBattle = function () {
      const p = G.player;
      const parts = G.units.filter(u => u.alive && group(u) !== 'N' && (u === p || u.follower || Math.abs(u.x - p.x) + Math.abs(u.y - p.y) <= 9));
      const B = G.battle = { units: parts, turn: 'player', round: 0, energy: 0, movePts: 0, draw: [], hand: [], discard: [], exhaust: [], sel: null, moveSet: null, played: 0, gold: 0, danger: false };
      G.deck.forEach(c => { c.bonus = {}; });
      const pile = shuffle(G.deck.slice());
      B.draw = pile.filter(c => !CE.instKeywords(P, c).has('innate')).concat(pile.filter(c => CE.instKeywords(P, c).has('innate')));
      G.scene = 'battle';
      X.toast('전투 시작!', UI.accent); X.sfx('battle');
      X.emit('battleStart', { battle: B });
      playerTurn();
    };
    X.drawCards = function (n) {
      const B = G.battle; if (!B) return;
      for (let i = 0; i < n; i++) {
        if (!B.draw.length) { if (!B.discard.length) return; B.draw = shuffle(B.discard); B.discard = []; }
        B.hand.push(B.draw.pop());
      }
    };
    function refreshMove() { const B = G.battle; if (B) B.moveSet = B.movePts > 0 ? X.paths(G.player.x, G.player.y, B.movePts) : new Map(); }
    function playerTurn() {
      const B = G.battle, p = G.player;
      B.turn = 'player'; B.round++; B.sel = null; B.played = 0;
      const stunned = tickStart(p);
      if (X.checkEnd()) return;
      B.energy = p.def.energy || 3; B.movePts = p.def.move || 3;
      X.drawCards(Math.max(0, (S.handSize || 5) - B.hand.length));
      X.emit('turnStart', { unit: p, battle: B });
      refreshMove(); X.refreshIntents();
      if (stunned) { X.toast('기절! 턴을 넘긴다'); X.endTurn(); }
    }
    X.endTurn = async function () {
      const B = G.battle; if (!B || B.turn !== 'player' || X.lock) return;
      let again = false;
      X.lock++;
      try {
        B.turn = 'ai'; B.sel = null;
        X.emit('turnEnd', { unit: G.player, battle: B });
        const keep = B.hand.filter(c => CE.instKeywords(P, c).has('retain'));
        B.discard.push(...B.hand.filter(c => !keep.includes(c))); B.hand = keep;
        tickEnd(G.player);
        if (X.checkEnd()) return;
        for (const side of ['ally', 'enemy']) {
          for (const u of B.units.filter(u => u.side === side)) {
            if (!u.alive || G.battle !== B) continue;
            await aiTurn(u);
            if (X.checkEnd()) return;
          }
        }
        G.traps.slice().forEach(t => { if (t.def.turns > 0 && --t.turns <= 0) removeTrap(t); });
        again = G.battle === B;
      } finally { X.lock--; }
      if (again) playerTurn();
    };
    X.checkEnd = function () {
      const B = G.battle; if (!B) return true;
      if (!G.player.alive) { G.battle = null; X.endGame(false); return true; }
      if (G.units.some(u => u.alive && u.side === 'enemy' && B.units.includes(u))) return false;
      X.emit('battleEnd', { battle: B, win: true });
      G.battle = null;
      G.units = G.units.filter(u => !u.summoned);
      G.traps = G.traps.filter(t => t.obj != null);
      G.units.forEach(u => { u.block = 0; u.st = {}; u.intent = null; });
      G.party.forEach(f => { if (!f.alive) { f.alive = true; f.hp = 1; f.x = f.vx = G.player.x; f.y = f.vy = G.player.y; if (!G.units.includes(f)) G.units.push(f); } });
      G.deck.forEach(c => { c.bonus = {}; });
      if (B.gold) X.addGold(B.gold);
      if (G.map.clearGoal && !G.units.some(u => u.alive && u.side === 'enemy')) { X.endGame(true); return true; }
      X.offerReward(B.gold);
      return true;
    };

    /* ---------- 카드 쓰기 ---------- */
    const reachOf = (def) => (def.reach && def.reach.length ? def.reach : [[0, 0]]);
    const reachCells = (def, ux, uy) => reachOf(def).map(c => [ux + c[0], uy + c[1]]).filter(c => X.inMap(c[0], c[1]));
    const needsFree = (def) => (def.effects || []).some(e => e.type === 'move' || e.type === 'summon');
    function canTarget(def, u, tx, ty) {
      if (!needsFree(def)) return true;
      if (def.effects.some(e => e.type === 'summon')) return X.walkable(tx, ty) && !X.unitAt(tx, ty);
      return (tx === u.x && ty === u.y) || (X.walkable(tx, ty) && !X.unitAt(tx, ty));
    }
    X.playCard = async function (u, inst, tx, ty) {
      const B = G.battle, def = inst.def, isP = u === G.player;
      const cost = CE.instCost(P, inst);
      if (isP && B.energy < cost) { X.toast('에너지가 부족하다'); return false; }
      if (!canTarget(def, u, tx, ty)) { X.toast('그곳에는 쓸 수 없다'); return false; }
      const ev = X.emit('beforeCardPlay', { unit: u, card: inst, def, x: tx, y: ty, cancel: null });
      if (ev.cancel) { if (isP) X.toast(ev.cancel, '#ff9a9a'); return false; }
      X.lock++;
      try {
        const pk = CE.primaryKey(def), combo = isP && def.combo && B.played > 0 && pk ? Number(def.combo) : 0;
        if (isP) {
          B.energy -= cost; B.sel = null;
          const i = B.hand.indexOf(inst); if (i >= 0) B.hand.splice(i, 1);
          (CE.instKeywords(P, inst).has('exhaust') ? B.exhaust : B.discard).push(inst);
          if (combo) X.float(u, '연계!', '#ffb86b');
        } else X.toast(u.name + ': ' + def.name, u.side === 'enemy' ? '#ffb3b3' : '#b3e5ff');
        X.sfx('card');
        const cells = CE.cardArea(def, u.x, u.y, tx, ty, u.face);
        if (tx !== u.x || ty !== u.y) { u.face = Math.abs(tx - u.x) > Math.abs(ty - u.y) ? (tx > u.x ? 1 : 3) : (ty > u.y ? 2 : 0); u.bump = { t: X.now, d: u.face }; }
        if (def.type === 'attack') u.atkT = X.now;
        await X.wait(X.playEffect(def.effect, cells));
        const bonus = CE.instBonus(P, inst);
        if (combo) bonus[pk] = (bonus[pk] || 0) + combo;
        const val = (k) => CE.cardValue(def, k, bonus);
        const c = { src: u, tx, ty, cells, val: (e) => val(e.value) };
        X.runEffects(def.effects, c);
        (inst.ench || []).forEach(id => { const en = CE.byId(P.enchants, id); if (en && u.alive) X.runEffects(en.effects, { src: u, tx, ty, cells, val: (e) => Number(e.n) || 0 }); });
        if (def.script && def.script.trim() && u.alive) {
          X.runCode('카드 스크립트 ' + def.name, def.script, { ctx: { card: inst, def, caster: u, x: tx, y: ty, cells, targets: cells.map(p => X.unitAt(p[0], p[1])).filter(Boolean), value: val }, api: X.api, game: G, log: X.log });
        }
        if (u.alive) X.fire(u, 'play');
        X.emit('cardPlayed', { unit: u, card: inst, def, x: tx, y: ty, cells });
        if (isP) B.played++;
        await X.wait(160);
      } finally { X.lock--; }
      if (isP && !X.checkEnd()) { refreshMove(); X.refreshIntents(); }
      return true;
    };
    X.walk = async function (u, steps) {
      for (const s of steps) {
        u.face = s.x > u.x ? 1 : s.x < u.x ? 3 : s.y > u.y ? 2 : 0;
        u.x = s.x; u.y = s.y; X.sfx('step');
        X.fire(u, 'move'); if (u.alive) X.stepOn(u);
        await X.wait(95);
        if (!u.alive) break;
      }
    };

    /* ---------- 인공지능 ---------- */
    function score(u, def, ux, uy, tx, ty) {
      const cells = CE.cardArea(def, ux, uy, tx, ty, u.face);
      const others = cells.map(c => X.unitAt(c[0], c[1])).filter(t => t && t !== u && group(t) !== 'N');
      const foes = others.filter(t => X.hostile(u, t)), pals = others.filter(t => !X.hostile(u, t));
      const foeNear = (x, y, r) => G.units.some(t => t.alive && X.hostile(u, t) && Math.abs(t.x - x) + Math.abs(t.y - y) <= r);
      let s = 0;
      for (const e of def.effects || []) {
        const n = CE.cardValue(def, e.value), tg = e.target || DEF_TARGET[e.type];
        if (e.type === 'damage') foes.forEach(t => { s += n + (n >= t.hp + t.block ? 3 : 0); });
        else if (e.type === 'status') s += tg === 'self' ? (u.st[e.status] ? 0 : 1) : tg === 'summons' ? X.summonCount(u.side) : foes.length * 2;
        else if (e.type === 'push') s += foes.length * 0.5;
        else if (e.type === 'heal') s += tg === 'self' ? Math.min(n, u.maxHp - u.hp) * 0.8 : pals.reduce((a, t) => a + Math.min(n, t.maxHp - t.hp) * 0.8, 0);
        else if (e.type === 'block') s += foeNear(ux, uy, 3) ? 0.6 : 0.1;
        else if (e.type === 'trap') s += cells.some(c => X.walkable(c[0], c[1]) && !X.trapAt(c[0], c[1]) && !X.unitAt(c[0], c[1]) && foeNear(c[0], c[1], 3)) ? 1.2 : 0;
        else if (e.type === 'summon') s += X.summonCount(u.side === 'enemy' ? 'enemy' : 'ally') < (S.maxSummons || 3) ? 3 : 0;
      }
      return s;
    }
    // 지금 상황에서 이 캐릭터가 할 가장 좋은 행동 하나. 행동 예고와 실제 행동이 같은 판단을 쓴다.
    X.plan = function (u, energy, movePts) {
      const ai = u.def.ai || 'rush';
      const foes = G.units.filter(t => t.alive && X.hostile(u, t));
      if (!foes.length) return null;
      const cards = (u.def.deck || []).map(e => CE.byId(P.cards, e.card)).filter(Boolean);
      const reach = movePts > 0 && ai !== 'guard' ? X.paths(u.x, u.y, movePts) : new Map([[u.x + ',' + u.y, { d: 0, p: null, x: u.x, y: u.y }]]);
      const dist = (n) => Math.min(...foes.map(f => Math.abs(n.x - f.x) + Math.abs(n.y - f.y)));
      const scared = ai === 'flee' && u.hp * 2 <= u.maxHp;
      let best = null;
      if (!scared) for (const node of reach.values()) for (const def of cards) {
        if ((def.cost || 0) > energy || def.effects.some(e => e.type === 'move')) continue;
        for (const c of reachOf(def)) {
          const tx = node.x + c[0], ty = node.y + c[1];
          if (!X.inMap(tx, ty) || (needsFree(def) && (!X.walkable(tx, ty) || X.unitAt(tx, ty) || (tx === node.x && ty === node.y)))) continue;
          let s = score(u, def, node.x, node.y, tx, ty);
          if (s <= 0.5) continue;
          s += ai === 'ranged' ? dist(node) * 0.05 - node.d * 0.001 : -node.d * 0.01;
          if (!best || s > best.s) best = { s, def, node, tx, ty };
        }
      }
      if (best) return best;
      if (movePts <= 0 || ai === 'guard') return null;
      const want = ai === 'ranged' ? Math.max(1, ...cards.map(d => Math.max(...reachOf(d).map(c => Math.abs(c[0]) + Math.abs(c[1]))))) : 1;
      let go = null, bv = -1e9;
      for (const node of reach.values()) {
        const d = dist(node), v = (scared ? d : -Math.abs(d - want)) - node.d * 0.01;
        if (v > bv) { bv = v; go = node; }
      }
      return go && go.d ? { go } : null;
    };
    async function aiTurn(u) {
      const B = G.battle;
      const stunned = tickStart(u);
      if (!u.alive) return;
      if (stunned) { X.float(u, '기절', '#d7a8ff'); tickEnd(u); await X.wait(300); return; }
      X.emit('turnStart', { unit: u, battle: B });
      let energy = u.def.energy || 2, movePts = u.def.move == null ? 2 : u.def.move;
      for (let act = 0; act < 3 && u.alive && G.player.alive && G.battle === B; act++) {
        const pl = X.plan(u, energy, movePts);
        if (!pl) break;
        const node = pl.node || pl.go;
        if (node.d) { await X.walk(u, X.pathTo(node)); movePts -= node.d; if (!u.alive) break; }
        if (!pl.def) { movePts = 0; continue; }
        energy -= pl.def.cost || 0;
        await X.playCard(u, X.mkCard(pl.def), pl.tx, pl.ty);
        if (G.battle !== B || !u.alive) break;
        if (u.def.ai === 'ranged' && movePts > 0) { // 쏘고 나서 물러난다
          const foes = G.units.filter(t => t.alive && X.hostile(u, t));
          let far = null, fd = -1;
          for (const n of X.paths(u.x, u.y, movePts).values()) { const d = Math.min(...foes.map(f => Math.abs(n.x - f.x) + Math.abs(n.y - f.y))); if (d > fd) { fd = d; far = n; } }
          if (far && far.d) await X.walk(u, X.pathTo(far));
          movePts = 0;
        }
      }
      if (u.alive) { X.emit('turnEnd', { unit: u, battle: B }); tickEnd(u); }
      await X.wait(140);
    }
    X.refreshIntents = function () {
      const B = G.battle; if (!B) return;
      for (const u of B.units) {
        if (!u.alive || u.side !== 'enemy') continue;
        if (X.stacks(u, 'stun') > 0) { u.intent = { stun: true }; continue; }
        const pl = X.plan(u, u.def.energy || 2, u.def.move == null ? 2 : u.def.move);
        if (!pl) u.intent = {};
        else if (!pl.def) u.intent = { go: true };
        else {
          const de = pl.def.effects.find(e => e.type === 'damage');
          u.intent = { def: pl.def, dmg: de ? CE.cardValue(pl.def, de.value) + X.stacks(u, 'power') : 0, cells: CE.cardArea(pl.def, pl.node.x, pl.node.y, pl.tx, pl.ty, u.face) };
        }
      }
    };

    /* ---------- 전투 화면 ---------- */
    X.battleHi = function () {
      const B = G.battle, p = G.player, hi = {}, t = mouse.tile;
      if (!B || B.turn !== 'player' || X.lock) return hi;
      const danger = (u) => { if (u && u.intent && u.intent.cells) u.intent.cells.forEach(c => { hi[c[0] + ',' + c[1]] = 'rgba(255,150,60,.45)'; }); };
      if (B.sel) {
        const rc = reachCells(B.sel.def, p.x, p.y);
        rc.forEach(c => { hi[c[0] + ',' + c[1]] = canTarget(B.sel.def, p, c[0], c[1]) ? 'rgba(88,199,255,.34)' : 'rgba(88,199,255,.1)'; });
        if (t && rc.some(c => c[0] === t.x && c[1] === t.y)) CE.cardArea(B.sel.def, p.x, p.y, t.x, t.y, p.face).forEach(c => { hi[c[0] + ',' + c[1]] = 'rgba(255,90,90,.55)'; });
        return hi;
      }
      if (B.moveSet) B.moveSet.forEach((n, k) => { if (n.d) hi[k] = 'rgba(120,255,150,.24)'; });
      if (B.danger) B.units.forEach(u => { if (u.alive && u.side === 'enemy') danger(u); });
      else danger(t && X.unitAt(t.x, t.y));
      return hi;
    };
    function battleHud() {
      const p = G.player, B = G.battle;
      X.panel(4, 4, 170, 18);
      T.draw(ctx, [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  ' + B.round + '턴', color: '#aab0c8' }], 9, 7, {});
      X.panel(4, 26, 170, 18);
      const orbs = []; for (let i = 0; i < Math.max(B.energy, p.def.energy || 3); i++) orbs.push({ t: '●', color: i < B.energy ? '#58c7ff' : '#33384a' });
      T.draw(ctx, [{ t: '에너지 ', color: '#aab0c8' }, ...orbs, { t: '  이동 ' + B.movePts, color: '#8dffaa' }], 9, 29, {});
      const hy = VH - CH - 6, mine = B.turn === 'player' && !X.lock;
      X.button(VW - 84, hy - 26, 78, 20, mine ? '턴 종료 (E)' : '상대 턴…', X.endTurn, { off: !mine });
      X.button(VW - 84, hy - 50, 78, 18, '위험 칸 (Q)', () => { B.danger = !B.danger; }, { on: B.danger, color: '#ff9a5a' });
      T.draw(ctx, '뽑을 ' + B.draw.length + ' · 버린 ' + B.discard.length + (B.exhaust.length ? ' · 소멸 ' + B.exhaust.length : ''), VW - 8, 7, { color: '#aab0c8', align: 'right' });
      // 손패
      const n = B.hand.length, gap = Math.min(CW + 6, (VW - 20 - CW) / Math.max(1, n - 1));
      const x0 = Math.round((VW - (gap * (n - 1) + CW)) / 2);
      let hover = -1;
      if (!G.dialog) for (let i = 0; i < n; i++) { const x = x0 + i * gap; if (mouse.y >= hy - 12 && mouse.x >= x && mouse.x < x + (i === n - 1 ? CW : gap)) hover = i; }
      const one = (i) => {
        const c = B.hand[i], x = x0 + i * gap, up = (i === hover || B.sel === c) ? 14 : 0;
        CE.drawCard(ctx, P, c.def, x, hy - up, { inst: c, now: X.now, selected: B.sel === c, disabled: !mine || B.energy < CE.instCost(P, c) });
        X.zone(x, hy - up, i === n - 1 ? CW : gap, CH + up, () => { if (mine) { B.sel = B.sel === c ? null : c; X.sfx('click'); } });
      };
      for (let i = 0; i < n; i++) if (i !== hover) one(i);
      if (hover >= 0) { one(hover); X.cardTip(B.hand[hover].def, B.hand[hover], x0 + hover * gap - 60, hy - 20); }
      if (B.sel && mine) T.draw(ctx, '파란 칸을 눌러 사용 · 취소: 우클릭/Esc', VW / 2, 50, { color: '#ffffff', align: 'center' });
      // 적 위에 마우스를 올리면 이름과 예고
      const t = mouse.tile, hu = t && mouse.y < hy - 14 && X.unitAt(t.x, t.y);
      if (hu && hu !== p && !B.sel && hover < 0) {
        const it = hu.intent, line = hu.side === 'enemy' && it ? (it.stun ? '기절해 있다' : it.def ? '다음 행동: ' + it.def.name + (it.dmg ? ' (' + it.dmg + ' 피해)' : '') : it.go ? '다음 행동: 다가온다' : '다음 행동: 지켜본다') : '';
        const sts = Object.keys(hu.st).map(id => { const d = CE.byId(P.statuses, id); return d ? d.name + ' ' + hu.st[id] : ''; }).filter(Boolean).join(', ');
        const txt = hu.name + '  HP ' + hu.hp + '/' + hu.maxHp + (hu.block ? '  방어 ' + hu.block : '') + (line ? '\n' + line : '') + (sts ? '\n' + sts : '');
        const m = T.measure(txt, { maxW: 240 });
        X.panel(180, 4, m.w + 12, m.h + 6); T.draw(ctx, txt, 186, 8, { maxW: 240 });
      }
    }
    X.scenes.battle = {
      music: () => S.battleBgm || G.map.bgm || S.fieldBgm,
      draw() { X.drawWorld(VH - 110); battleHud(); },
      cancel() { if (G.battle) G.battle.sel = null; },
      click(t) {
        const B = G.battle, p = G.player;
        if (!t || X.lock || B.turn !== 'player') return;
        if (B.sel) {
          if (reachCells(B.sel.def, p.x, p.y).some(c => c[0] === t.x && c[1] === t.y)) X.playCard(p, B.sel, t.x, t.y);
          else B.sel = null;
          return;
        }
        const node = B.moveSet && B.moveSet.get(t.x + ',' + t.y);
        if (node && node.d) {
          X.lock++; B.movePts -= node.d;
          X.walk(p, X.pathTo(node)).then(() => { X.lock--; if (!X.checkEnd()) { refreshMove(); X.refreshIntents(); } });
        }
      },
      key(k) {
        const B = G.battle;
        if (!B || B.turn !== 'player' || X.lock) return;
        if (k === 'e' || k === 'E') X.endTurn();
        else if (k === 'q' || k === 'Q') B.danger = !B.danger;
        else if (k === 'Escape') B.sel = null;
        else if (/^[1-9]$/.test(k) && B.hand[k - 1]) B.sel = B.sel === B.hand[k - 1] ? null : B.hand[k - 1];
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
