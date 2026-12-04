/* 게임 런타임 3/4 — 턴제 카드 전투: 효과, 기믹(조건·연쇄), 덫, 소환수, 속성, 높이, 유물·장비 보너스, 보스 단계, 인공지능과 행동 예고, 자동 전투 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH, CW, CH } = CE.VIEW;
  const cellH = CE.mapUtil.cellH;

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group;
    let trapN = 1, fireDepth = 0;
    const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    const deckOf = (u) => u.deckOver || u.def.deck || [];
    const aiOf = (u) => u.aiOver || u.def.ai || 'rush';

    /* ---------- 수치 · 기믹(상태) ---------- */
    // 기믹의 조건: 조건이 맞을 때만 힘을 낸다
    X.stActive = function (u, d) {
      const c = d.cond;
      if (!c || c === 'none') return true;
      if (c === 'hpLow') return u.hp * 2 <= u.maxHp;
      if (c === 'hpHigh') return u.hp * 2 > u.maxHp;
      if (c === 'noBlock') return !u.block;
      if (c === 'high') return cellH(G.map, u.x, u.y) > 0;
      if (c === 'tile') return CE.mapUtil.tileOf(P, G.map, u.x, u.y).id === d.condTile;
      return true;
    };
    // 전투 기록 (화면의 "기록" 버튼으로 본다)
    X.blog = (t) => { const B = G.battle; if (B) { (B.log = B.log || []).push(t); if (B.log.length > 60) B.log.shift(); } };
    X.stacks = (u, kind) => { let n = 0; for (const id in u.st) { const d = CE.byId(P.statuses, id); if (d && d.kind === kind && X.stActive(u, d)) n += u.st[id]; } return n; };
    X.addStatus = function (u, id, n) {
      const d = CE.byId(P.statuses, id);
      if (!d || !u || !u.alive || !(n > 0)) return;
      u.st[id] = (u.st[id] || 0) + n; X.float(u, d.name + ' ' + n, '#d7a8ff'); X.blog(u.name + ': ' + d.name + ' ' + n);
    };
    X.addBlock = (u, n) => { if (!u || !u.alive || !(n > 0)) return; u.block += n; X.float(u, '+' + n + ' 방어', '#8fd3ff'); X.sfx('block'); };
    X.heal = function (u, n) { if (!u || !u.alive) return; const v = Math.min(u.maxHp - u.hp, Math.max(0, n | 0)); u.hp += v; X.float(u, '+' + v, '#7dff8a'); X.sfx('heal'); };
    // 속성 상성: 공격 속성이 상대 속성에 강하면 늘고, 약하면 준다
    X.elemMult = function (atk, def) {
      if (!atk || !def || atk === def) return 1;
      const a = CE.byId(P.elements, atk), d = CE.byId(P.elements, def);
      if (a && (a.strong || []).includes(def)) return Number(S.elemStrong) || 1.5;
      if (d && (d.strong || []).includes(atk)) return Number(S.elemWeak) || 0.5;
      return 1;
    };
    // o: { noTrigger, element(공격 속성), flat(보정 없이 그대로) }
    X.dealDamage = function (src, tgt, amt, o) {
      if (!tgt || !tgt.alive) return 0;
      if (tgt.invul) { X.float(tgt, '무적', '#aab0c8'); return 0; }
      o = o || {};
      amt = Number(amt) || 0;
      const real0 = src && src.alive !== undefined && src.st;
      if (real0 && !o.flat) {
        amt += X.stacks(src, 'power') + (src.atk || 0);
        if (src === G.player) amt += X.bonus().dmg;
        if (Number(S.heightBonus) > 0 && cellH(G.map, src.x, src.y) > cellH(G.map, tgt.x, tgt.y)) amt += Number(S.heightBonus);
      }
      if (!o.flat) amt += X.stacks(tgt, 'vuln');
      const em = X.elemMult(o.element, tgt.def.element);
      if (em !== 1) { amt *= em; X.float(tgt, em > 1 ? '효과적!' : '반감', em > 1 ? '#ffd75e' : '#aab0c8'); }
      if (real0 && src.side === 'enemy' && X.diff() && !o.flat) amt *= (Number(X.diff().dmg) || 100) / 100; // 난이도
      if (real0 && src.side === 'enemy' && !o.flat && Number(G.map.foeDmg) > 0) amt *= Number(G.map.foeDmg) / 100; // 맵마다의 적 피해 배율
      amt = Math.max(0, Math.round(X.emit('damage', { source: src, target: tgt, amount: amt, element: o.element }).amount));
      const absorbed = Math.min(tgt.block, amt);
      tgt.block -= absorbed;
      const real = amt - absorbed;
      tgt.hp -= real; tgt.flashT = X.now;
      X.float(tgt, real ? '-' + real : '막음', real ? '#ff6b6b' : '#8fd3ff');
      X.blog((real0 ? src.name + ' → ' : '') + tgt.name + (real ? ' ' + real + ' 피해' : ' 막음') + (absorbed && real ? ' (방어 ' + absorbed + ')' : ''));
      X.sfx(real ? 'hit' : 'block');
      if (tgt.hp <= 0) {
        tgt.hp = 0; tgt.alive = false; X.sfx('die');
        if (tgt.obj != null) G.cleared[G.map.id][tgt.obj] = true;
        if (tgt.side === 'enemy') {
          const gd = Number(tgt.gold != null ? tgt.gold : tgt.def.gold) || 0, xp = Number(tgt.exp != null ? tgt.exp : tgt.def.exp) || 0;
          if (G.battle) { G.battle.gold += gd; G.battle.exp += xp; } else { if (gd) X.addGold(gd); if (xp) X.addExp(xp); }
          if (tgt.def.id) X.questEvent('kill', tgt.def.id, 1);
          if (tgt.def.relicDrop && G.battle) G.battle.relicDrop = true;
          if (tgt.spawner) X.spawnerDied(tgt);
        }
        if (G.battle && G.battle.focus === tgt) G.battle.focus = null;
        X.fire(tgt, 'death', { other: src });
        X.emit('unitDied', { unit: tgt, source: src });
        if (real0 && src.alive) X.fire(src, 'kill', { other: tgt });
        X.log(tgt.name + ' 쓰러짐'); X.blog(tgt.name + ' 쓰러짐');
        if (tgt.side === 'enemy') X.relicFire('kill');
        X.checkGates();
      } else {
        if (!o.noTrigger) X.fire(tgt, 'hurt', { other: real0 ? src : null });
        X.checkPhase(tgt);
        if (tgt === G.player && real > 0) X.relicFire('hurt');
      }
      return real;
    };
    // 기믹 하나의 "무엇"을 실행
    function act(u, id, d, n, other) {
      const near = (r) => G.units.filter(t => t.alive && t !== u && group(t) !== 'N' && man(t, u) <= r);
      switch (d.do) {
        case 'hurtFoe': if (!other || !other.alive || other === u) return false; X.dealDamage(null, other, n, { noTrigger: true }); break;
        case 'heal': X.heal(u, n); break;
        case 'block': X.addBlock(u, n); break;
        case 'draw': if (u === G.player) X.drawCards(n); break;
        case 'energy': if (u === G.player && G.battle) G.battle.energy += n; break;
        case 'give': X.addStatus(u, d.give, n); break;                                   // 자신에게 다른 기믹
        case 'giveFoe': if (!other || !other.alive) return false; X.addStatus(other, d.give, n); break; // 상대에게 다른 기믹
        case 'spread': near(1).filter(t => group(t) === group(u)).forEach(t => X.addStatus(t, d.give || id, n)); break; // 옆의 같은 편에게 번짐
        case 'burst': near(1).forEach(t => X.dealDamage(null, t, n, { noTrigger: true })); break;   // 주변 한 칸 모두에게 피해
        default: X.dealDamage(null, u, n, { noTrigger: true });
      }
      return true;
    }
    // 기믹 발동: "언제(when) → 무엇(do)". 기믹이 기믹을 부를 수 있으므로 깊이를 제한한다
    X.fire = function (u, when, info) {
      if (!u || !u.st || (!u.alive && when !== 'death') || fireDepth > 4) return;
      fireDepth++;
      try {
        for (const id of Object.keys(u.st)) {
          const d = CE.byId(P.statuses, id);
          if (!d || d.kind !== 'trigger' || d.when !== when || !u.st[id] || !X.stActive(u, d)) continue;
          if (!act(u, id, d, Number(d.fixed) > 0 ? Number(d.fixed) : u.st[id], info && info.other)) continue;
          if (d.decay === 'use' && u.st[id] && --u.st[id] <= 0) expire(u, id);
          if (!u.alive && when !== 'death') return;
        }
      } finally { fireDepth--; }
    };
    function expire(u, id) {
      const d = CE.byId(P.statuses, id), n = u.st[id];
      delete u.st[id];
      if (d && d.kind === 'trigger' && d.when === 'expire' && u.alive) act(u, id, d, Number(d.fixed) > 0 ? Number(d.fixed) : 1, null);
      void n;
    }
    X.givePassives = function (u) {
      (u.def.passives || []).forEach(p => { if (CE.byId(P.statuses, p.status)) u.st[p.status] = (u.st[p.status] || 0) + (Number(p.n) || 1); });
      if (u === G.player) X.bonus().statuses.forEach(p => { u.st[p.id] = (u.st[p.id] || 0) + p.n; });
    };
    // 턴 시작 처리. 기절이면 true
    function tickStart(u) {
      u.block = u === G.player ? X.bonus().block : (u.guard || 0);
      const dot = X.stacks(u, 'dot');
      if (dot) X.dealDamage(null, u, dot, { noTrigger: true, flat: true });
      X.fire(u, 'turnStart');
      if (u.alive) X.stepOn(u, 'turnStart');
      return u.alive && X.stacks(u, 'stun') > 0;
    }
    function tickEnd(u) {
      X.fire(u, 'turnEnd');
      for (const id of Object.keys(u.st)) {
        const d = CE.byId(P.statuses, id);
        if (d && d.kind === 'trigger' && (d.decay || 'turn') !== 'turn') continue;
        if (--u.st[id] <= 0) expire(u, id);
      }
      if (u.alive && u.summoned && u.life > 0 && --u.life <= 0) { u.alive = false; X.float(u, '사라짐', '#bfe9ff'); }
    }
    // 보스 단계: 체력이 정해 둔 %(at) 아래로 내려가면 한 번씩 발동
    X.checkPhase = function (u) {
      const ph = u.def.phases; if (!ph || !ph.length || !u.alive) return;
      u.phaseDone = u.phaseDone || {};
      ph.forEach((p, i) => {
        if (u.phaseDone[i] || u.hp * 100 > u.maxHp * (Number(p.at) || 50)) return;
        u.phaseDone[i] = true;
        X.toast(p.text || (u.name + '의 기세가 변했다!'), '#ff9a9a'); X.sfx('battle'); G.shakeT = X.now + 300;
        if (p.status) X.addStatus(u, p.status, Number(p.n) || 1);
        if (p.heal) X.heal(u, Number(p.heal));
        if (p.ai) u.aiOver = p.ai;
        if (p.deck && p.deck.length) u.deckOver = p.deck;
        if (p.summon) { const n = [...X.paths(u.x, u.y, 2).values()].find(q => q.d > 0); if (n) X.summon(p.summon, n.x, n.y, u, 0); }
        X.emit('phase', { unit: u, phase: p, index: i });
      });
    };

    /* ---------- 덫 ---------- */
    // 덫 정의 = { name, sprite, when: enter|turnStart, who: foe|any, radius, effects:[{type: damage|status|heal, n, status}], uses, hp, turns, hidden }
    X.mkTrap = (def, x, y, side, power, obj) => ({ uid: trapN++, def, x, y, side, power: power || 0, uses: Number(def.uses) || 0, hp: Number(def.hp) || 0, turns: Number(def.turns) || 0, obj, seen: false });
    X.trapAt = (x, y) => G.traps.find(t => t.x === x && t.y === y) || null;
    X.trapVisible = (t) => !t.def.hidden || t.side === 'P' || t.seen;
    function removeTrap(t) {
      G.traps = G.traps.filter(o => o !== t);
      if (t.obj != null) G.cleared[G.map.id][t.obj] = true;
    }
    const tfloat = (t, text, color) => G.floats.push({ x: t.x, y: t.y, h: cellH(G.map, t.x, t.y), text, color: color || '#ffd75e', t: X.now });
    X.placeTrap = function (id, x, y, src, power) {
      const def = CE.byId(P.traps, id);
      if (!def || !X.walkable(x, y) || X.trapAt(x, y)) return null;
      const t = X.mkTrap(def, x, y, src ? group(src) : 'none', power);
      G.traps.push(t);
      tfloat(t, def.name + ' 설치'); X.sfx('trap'); X.emit('trapPlaced', { trap: t, source: src });
      return t;
    };
    // 캐릭터가 칸에 들어섰을 때(또는 그 위에서 턴을 시작할 때) 덫 발동. 반경이 있으면 주변까지 휘말린다
    X.stepOn = function (u, when) {
      X.reveal();
      const t = X.trapAt(u.x, u.y);
      if (!t || !u.alive || group(u) === 'N' || (t.def.when || 'enter') !== (when || 'enter')) return;
      const hits = (v) => t.side === 'none' || t.def.who === 'any' || group(v) !== t.side;
      if (!hits(u)) return;
      X.float(u, t.def.name + '!', '#ffd75e'); X.sfx('trap'); X.sfxId(t.def.sound);
      X.emit('trapTriggered', { trap: t, unit: u });
      const r = Number(t.def.radius) || 0;
      const victims = r > 0 ? G.units.filter(v => v.alive && group(v) !== 'N' && man(v, t) <= r && hits(v)) : [u];
      if (r > 0) { X.playEffect(t.def.effect || 'fx_burst', victims.map(v => [v.x, v.y])); G.shakeT = X.now + 200; }
      (t.def.effects || []).forEach((e, i) => {
        const n = i === 0 && t.power > 0 ? t.power : Number(e.n) || 0;
        victims.forEach(v => {
          if (e.type === 'status') X.addStatus(v, e.status, n);
          else if (e.type === 'heal') X.heal(v, n);
          else X.dealDamage(null, v, n, { flat: true });
        });
      });
      if (t.def.uses > 0 && --t.uses <= 0) removeTrap(t);
    };
    // 숨겨진 덫은 우리 편이 가까이 가면 드러난다
    X.reveal = function () {
      const r = S.detectRange == null ? 1 : Number(S.detectRange);
      G.traps.forEach(t => {
        if (!t.def.hidden || t.seen || t.side === 'P') return;
        if (G.units.some(u => u.alive && group(u) === 'P' && man(u, t) <= r)) { t.seen = true; tfloat(t, '덫 발견!', '#ffb86b'); }
      });
    };
    X.disarmable = () => G.traps.filter(t => t.side !== 'P' && X.trapVisible(t) && man(t, G.player) === 1);
    X.disarm = function (t) {
      const B = G.battle;
      if (B) { if (B.energy < 1) return X.toast('에너지가 부족하다'); B.energy--; }
      removeTrap(t); tfloat(t, t.def.name + ' 해제', '#7dff8a'); X.sfx('click'); X.emit('trapDisarmed', { trap: t });
    };
    // 공격 범위에 든 상대 덫은 내구도가 깎인다
    function hitTraps(src, cells, n) {
      cells.forEach(c => {
        const t = X.trapAt(c[0], c[1]);
        if (!t || !(t.def.hp > 0) || (src && t.side === group(src))) return;
        t.hp -= n;
        if (t.hp <= 0) { removeTrap(t); tfloat(t, t.def.name + ' 파괴', '#c0cbdc'); }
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
      if (G.battle) { G.battle.units.push(u); X.givePassives(u); }
      X.float(u, '소환!', '#bfe9ff'); X.sfx('summon');
      X.emit('summon', { unit: u, source: src });
      if (src && src.alive) X.fire(src, 'summon', { other: u });
      return u;
    };

    /* ---------- 효과 실행 (카드 · 인챈트 공용) ---------- */
    const DEF_TARGET = { damage: 'foes', push: 'foes', pull: 'foes', status: 'foes', heal: 'self', block: 'self', sacrifice: 'summons' };
    function targetsOf(e, u, cells) {
      const t = e.target || DEF_TARGET[e.type] || 'foes';
      if (t === 'self') return [u];
      if (t === 'summons') return G.units.filter(o => o.alive && o.summoned && !X.hostile(u, o));
      const inCells = cells.map(c => X.unitAt(c[0], c[1])).filter(o => o && group(o) !== 'N');
      if (t === 'allies') return inCells.filter(o => !X.hostile(u, o));
      if (t === 'all') return inCells;
      return inCells.filter(o => X.hostile(u, o));
    }
    // 수치에 곱해지는 개수 ("~마다")
    function perCount(e, u, c) {
      switch (e.per) {
        case 'summons': return X.summonCount(u.side === 'enemy' ? 'enemy' : 'ally');
        case 'sac': return c.sac || 0;
        case 'hand': return u === G.player && G.battle ? G.battle.hand.length : 1;
        case 'traps': return G.traps.filter(t => t.side === group(u)).length;
        case 'lost': return Math.floor((u.maxHp - u.hp) / 5);
        default: return 1;
      }
    }
    // 밀기·당기기: 낭떠러지(2층 이상 낮은 칸)로 떨어지면 낙하 피해
    function shove(u, t, n, sign) {
      if (t.fixed) return; // 스포너처럼 제자리에 박힌 것은 밀리지 않는다
      const dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
      const d = Math.abs(t.x - u.x) >= Math.abs(t.y - u.y) ? [dx * sign, 0] : [0, dy * sign];
      for (let i = 0; i < n && t.alive; i++) {
        const nx = t.x + d[0], ny = t.y + d[1];
        if (!X.walkable(nx, ny) || X.unitAt(nx, ny)) break;
        const drop = cellH(G.map, t.x, t.y) - cellH(G.map, nx, ny);
        if (drop < -1) break;
        t.x = nx; t.y = ny;
        if (drop >= 2 && Number(S.fallDamage) !== 0) { X.float(t, '추락!', '#ffb86b'); X.dealDamage(null, t, (S.fallDamage == null ? 3 : Number(S.fallDamage)) * (drop - 1), { flat: true }); }
        if (t.alive) X.stepOn(t);
      }
    }
    // c = { src, tx, ty, cells, val(e), element }
    X.runEffects = function (list, c) {
      const u = c.src, B = G.battle;
      for (const e of list || []) {
        const n = c.val(e) * perCount(e, u, c), tg = targetsOf(e, u, c.cells);
        if (e.type === 'damage') { tg.forEach(t => { X.dealDamage(u, t, n, { element: c.element }); X.fire(u, 'attack', { other: t }); }); hitTraps(u, c.cells, n); }
        else if (e.type === 'heal') tg.forEach(t => X.heal(t, n));
        else if (e.type === 'block') tg.forEach(t => X.addBlock(t, n));
        else if (e.type === 'status') tg.forEach(t => X.addStatus(t, e.status, n));
        else if (e.type === 'draw') { if (u === G.player) X.drawCards(n); }
        else if (e.type === 'energy') { if (u === G.player && B) B.energy += n; }
        else if (e.type === 'move') { if (X.walkable(c.tx, c.ty) && !X.unitAt(c.tx, c.ty)) { u.x = c.tx; u.y = c.ty; X.fire(u, 'move'); X.stepOn(u); } }
        else if (e.type === 'push') tg.forEach(t => shove(u, t, n, 1));
        else if (e.type === 'pull') tg.forEach(t => shove(u, t, Math.min(n, Math.max(0, man(u, t) - 1)), -1));
        else if (e.type === 'trap') c.cells.forEach(p => X.placeTrap(e.trap, p[0], p[1], u, n));
        else if (e.type === 'summon') c.cells.forEach(p => X.summon(e.char, p[0], p[1], u, n));
        else if (e.type === 'sacrifice') { // 범위 안의 내 소환수를 바친다. 뒤 효과에서 "바친 수마다"로 쓸 수 있다
          const inC = c.cells.map(p => X.unitAt(p[0], p[1])).filter(o => o && o.summoned && !X.hostile(u, o));
          inC.forEach(o => { o.alive = false; X.float(o, '희생', '#d7a8ff'); X.fire(o, 'death', { other: null }); X.emit('unitDied', { unit: o, source: u, sacrificed: true }); });
          c.sac = (c.sac || 0) + inC.length;
        }
        else if (e.type === 'cleanse') tg.forEach(t => { t.st = {}; X.float(t, '정화', '#bfe9ff'); });
        if (u && !u.alive) return;
      }
    };

    /* ---------- 전투 진행 ---------- */
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = X.rand(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    X.startBattle = function () {
      const p = G.player;
      if (!X.opts.fast) { try { G.retry = JSON.parse(JSON.stringify(X.snapshot())); } catch (e) { G.retry = null; } } // 졌을 때 이 전투 직전으로 돌아갈 수 있게
      const parts = G.units.filter(u => u.alive && group(u) !== 'N' && (u === p || u.follower || man(u, p) <= 9));
      const B = G.battle = { units: parts, turn: 'player', round: 0, energy: 0, movePts: 0, draw: [], hand: [], discard: [], exhaust: [], sel: null, moveSet: null, played: 0,
        gold: 0, exp: 0, danger: false, focus: null, auto: !!X.opts.auto, bag: false, itemsUsed: 0, redraws: S.redraws == null ? 1 : Number(S.redraws) };
      G.deck.forEach(c => { c.bonus = {}; });
      parts.forEach(u => { u.st = {}; u.block = 0; X.givePassives(u); });
      // 카드가 나오는 순서(캐릭터마다): shuffle 섞기 · order 덱에 넣어 둔 순서대로 · cost 싼 카드부터. 더미는 끝에서부터 뽑는다.
      const rule = B.drawRule = p.def.drawRule || 'shuffle';
      let pile = G.deck.slice();
      if (rule === 'order') pile.reverse();
      else if (rule === 'cost') pile = shuffle(pile).sort((a, b) => CE.instCost(P, b) - CE.instCost(P, a));
      else shuffle(pile);
      const innate = (c) => CE.instKeywords(P, c).has('innate');
      pile = pile.filter(c => !innate(c)).concat(pile.filter(innate));
      // 첫 손패로 정해 둔 카드는 맨 먼저 나온다 (적어 둔 순서대로)
      (p.def.opening || []).slice().reverse().forEach(id => { const i = pile.findIndex(c => c.def.id === id && !c._open); if (i >= 0) { const c = pile.splice(i, 1)[0]; c._open = true; pile.push(c); } });
      pile.forEach(c => { delete c._open; });
      B.draw = pile;
      G.scene = 'battle';
      X.toast('전투 시작!', UI.accent); X.sfx('battle');
      X.emit('battleStart', { battle: B });
      X.relicFire('battleStart');
      playerTurn();
    };
    X.drawCards = function (n) {
      const B = G.battle; if (!B) return;
      const max = X.rule('handMax', 10);
      for (let i = 0; i < n; i++) {
        const over = G.player.def.handOver === 'discard'; // 손이 가득 찼을 때: 못 뽑음(기본) / 넘친 카드는 버린 더미로
        if (B.hand.length >= max && !over) { if (B.fullT !== B.round) { B.fullT = B.round; X.toast('손이 가득 찼다 (최대 ' + max + '장)'); } return; }
        if (!B.draw.length) { // 더미가 비면 버린 카드가 돌아온다. 순서대로 나오는 캐릭터는 버린 순서 그대로, 아니면 섞어서
          if (!B.discard.length) return;
          B.draw = B.drawRule === 'order' ? B.discard.reverse() : B.drawRule === 'cost' ? shuffle(B.discard).sort((a, b) => CE.instCost(P, b) - CE.instCost(P, a)) : shuffle(B.discard);
          B.discard = [];
        }
        if (B.hand.length >= max) { const c = B.draw.pop(); B.discard.push(c); if (B.fullT !== B.round) { B.fullT = B.round; X.toast('손이 가득 차서 ' + c.def.name + ' 을(를) 버렸다'); } continue; }
        B.hand.push(B.draw.pop());
      }
    };
    function refreshMove() { const B = G.battle; if (B) B.moveSet = B.movePts > 0 ? X.paths(G.player.x, G.player.y, B.movePts) : new Map(); }
    function playerTurn() {
      const B = G.battle, p = G.player, bo = X.bonus();
      B.turn = 'player'; B.round++; B.sel = null; B.played = 0; B.itemsUsed = 0; B.bag = false;
      const stunned = tickStart(p);
      if (X.checkEnd()) return;
      B.energy = (p.def.energy || 3) + bo.energy;
      B.movePts = X.stacks(p, 'root') > 0 ? 0 : (p.def.move || 3) + bo.move;
      X.drawCards(Math.max(0, X.rule('handSize', 5) + bo.hand - B.hand.length));
      X.emit('turnStart', { unit: p, battle: B });
      X.relicFire('turnStart');
      if (X.checkEnd()) return;
      refreshMove(); X.refreshIntents();
      if (stunned) { X.toast('기절! 턴을 넘긴다'); X.endTurn(); }
      else if (B.auto) X.autoTurn();
    }
    X.endTurn = async function () {
      const B = G.battle; if (!B || B.turn !== 'player' || X.lock) return;
      let again = false;
      X.lock++;
      try {
        B.turn = 'ai'; B.sel = null; B.bag = false;
        X.emit('turnEnd', { unit: G.player, battle: B });
        X.relicFire('turnEnd');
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
        if (Number(S.maxRounds) > 0 && B.round >= Number(S.maxRounds)) { G.battle = null; G.last = { rounds: B.round, hp: G.player.hp, stats: B.stats || {}, lost: true, timeout: true }; X.endGame(false); return; }
        again = G.battle === B;
      } finally { X.lock--; }
      if (again) playerTurn();
    };
    X.checkEnd = function () {
      const B = G.battle; if (!B) return true;
      if (!G.player.alive) { G.battle = null; G.last = { rounds: B.round, hp: 0, stats: B.stats || {}, lost: true }; X.emit('battleEnd', { battle: B, win: false }); X.endGame(false); return true; }
      if (G.units.some(u => u.alive && u.side === 'enemy' && !u.invul && B.units.includes(u))) return false;
      X.emit('battleEnd', { battle: B, win: true });
      G.battle = null;
      G.units = G.units.filter(u => !u.summoned);
      G.traps = G.traps.filter(t => t.obj != null);
      G.units.forEach(u => { u.block = 0; u.st = {}; u.intent = null; });
      G.party.forEach(f => { if (!f.alive) { f.alive = true; f.hp = 1; f.x = f.vx = G.player.x; f.y = f.vy = G.player.y; if (!G.units.includes(f)) G.units.push(f); } });
      G.deck.forEach(c => { c.bonus = {}; });
      G.last = { rounds: B.round, hp: G.player.hp, stats: B.stats || {} };
      if (B.gold) X.addGold(B.gold);
      if (B.exp) X.addExp(B.exp);
      X.relicFire('win');
      if (B.relicDrop && !X.opts.fast) G.pendingRelic = 3; // 아티팩트를 떨어뜨리는 적을 잡았다: 보상 뒤에 셋 중 하나를 고른다
      X.checkGates();
      if (G.map.clearGoal && !G.units.some(u => u.alive && u.side === 'enemy' && !u.invul)) { X.endGame(true); return true; }
      X.offerReward(B.gold);
      return true;
    };
    // 손패를 모두 버리고 같은 수만큼 다시 뽑는다 (전투마다 정해진 횟수)
    X.redraw = function () {
      const B = G.battle; if (!B || B.turn !== 'player' || X.lock || B.redraws <= 0 || !B.hand.length) return;
      const n = B.hand.length; B.redraws--; B.sel = null;
      B.discard.push(...B.hand); B.hand = []; X.drawCards(n); X.sfx('card'); X.toast('손패를 다시 뽑았다');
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
          B.stats = B.stats || {}; (B.stats[def.id] = B.stats[def.id] || { n: 0 }).n++;
        } else if (!X.opts.fast) X.toast(u.name + ': ' + def.name, u.side === 'enemy' ? '#ffb3b3' : '#b3e5ff');
        X.sfx('card'); X.blog('▶ ' + u.name + ': ' + def.name);
        const cells = CE.cardArea(def, u.x, u.y, tx, ty, u.face);
        if (tx !== u.x || ty !== u.y) { u.face = Math.abs(tx - u.x) > Math.abs(ty - u.y) ? (tx > u.x ? 1 : 3) : (ty > u.y ? 2 : 0); u.bump = { t: X.now, d: u.face }; }
        if (def.type === 'attack') u.atkT = X.now;
        await X.wait(X.playEffect(def.effect, cells));
        const bonus = CE.instBonus(P, inst);
        if (combo) bonus[pk] = (bonus[pk] || 0) + combo;
        const val = (k) => CE.cardValue(def, k, bonus);
        const c = { src: u, tx, ty, cells, val: (e) => val(e.value), element: def.element || u.def.element || '' };
        X.runEffects(def.effects, c);
        (inst.ench || []).forEach(id => { const en = CE.byId(P.enchants, id); if (en && u.alive) X.runEffects(en.effects, { src: u, tx, ty, cells, val: (e) => Number(e.n) || 0, element: c.element }); });
        if (def.script && def.script.trim() && u.alive) {
          X.runCode('카드 스크립트 ' + def.name, def.script, { ctx: { card: inst, def, caster: u, x: tx, y: ty, cells, targets: cells.map(p => X.unitAt(p[0], p[1])).filter(Boolean), value: val }, api: X.api, game: G, log: X.log });
        }
        if (u.alive) X.fire(u, 'play');
        X.emit('cardPlayed', { unit: u, card: inst, def, x: tx, y: ty, cells });
        if (isP) X.relicFire('play');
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
    function score(u, def, ux, uy, tx, ty, bonus) {
      const cells = CE.cardArea(def, ux, uy, tx, ty, u.face);
      const others = cells.map(c => X.unitAt(c[0], c[1])).filter(t => t && t !== u && group(t) !== 'N');
      const foes = others.filter(t => X.hostile(u, t)), pals = others.filter(t => !X.hostile(u, t));
      const foeNear = (x, y, r) => G.units.some(t => t.alive && X.hostile(u, t) && Math.abs(t.x - x) + Math.abs(t.y - y) <= r);
      const focus = G.battle && group(u) === 'P' ? G.battle.focus : null;
      const el = def.element || u.def.element;
      let s = 0;
      for (const e of def.effects || []) {
        const n = CE.cardValue(def, e.value, bonus), tg = e.target || DEF_TARGET[e.type];
        if (e.type === 'damage') { (tg === 'all' ? others : foes).forEach(t => { const d = n * X.elemMult(el, t.def.element); const v = d + (d >= t.hp + t.block ? 3 : 0) + (t === focus ? 4 : 0); s += X.hostile(u, t) ? v : -v; }); }
        else if (e.type === 'status') s += tg === 'self' ? (u.st[e.status] ? 0 : 1) : tg === 'summons' ? X.summonCount(u.side === 'enemy' ? 'enemy' : 'ally') : tg === 'allies' ? pals.length : foes.length * 2;
        else if (e.type === 'push' || e.type === 'pull') s += foes.length * 0.5;
        else if (e.type === 'heal') s += tg === 'self' ? Math.min(n, u.maxHp - u.hp) * 0.8 : (tg === 'summons' ? G.units.filter(t => t.alive && t.summoned && !X.hostile(u, t)) : pals).reduce((a, t) => a + Math.min(n, t.maxHp - t.hp) * 0.8, 0);
        else if (e.type === 'block') s += foeNear(ux, uy, 3) ? Math.min(n, 6) * 0.25 : 0.1;
        else if (e.type === 'trap') s += cells.some(c => X.walkable(c[0], c[1]) && !X.trapAt(c[0], c[1]) && !X.unitAt(c[0], c[1]) && foeNear(c[0], c[1], 3)) ? 1.2 : 0;
        else if (e.type === 'summon') s += X.summonCount(u.side === 'enemy' ? 'enemy' : 'ally') < (S.maxSummons || 3) ? 3 : 0;
        else if (e.type === 'draw') s += 0.6 * n;
        else if (e.type === 'energy') s += 0.8 * n;
      }
      return s;
    }
    // 지금 상황에서 이 캐릭터가 할 가장 좋은 행동 하나. 행동 예고와 실제 행동이 같은 판단을 쓴다.
    X.plan = function (u, energy, movePts) {
      let ai = aiOf(u);
      let foes = G.units.filter(t => t.alive && X.hostile(u, t));
      if (!foes.length) return null;
      // 행동 규칙: 처음 맞는 규칙 하나가 이번 행동을 정한다 (없으면 "행동 방식"대로)
      const rule = X.pickRule(u, energy, foes);
      if (rule && rule.do === 'wait') return { wait: true, rule };
      if (rule && rule.do === 'ai' && CE.AI_NAMES[rule.ai]) ai = rule.ai;
      const forced = rule && rule.do === 'card' ? CE.byId(P.cards, rule.card) : null;
      const prey = rule && rule.do === 'weak' ? foes.slice().sort((a, b) => a.hp - b.hp)[0] : null; // 가장 약한 상대만 쫓고, 그 상대가 맞는 수를 높이 친다
      if (prey) foes = [prey];
      const focus = G.battle && group(u) === 'P' && G.battle.focus;
      if (focus && focus.alive) foes = [focus];
      if (X.stacks(u, 'root') > 0) movePts = 0;
      const cards = forced ? [forced] : deckOf(u).map(e => CE.byId(P.cards, e.card)).filter(Boolean);
      const reach = movePts > 0 && ai !== 'guard' ? X.paths(u.x, u.y, movePts) : new Map([[u.x + ',' + u.y, { d: 0, p: null, x: u.x, y: u.y }]]);
      const dist = (n) => Math.min(...foes.map(f => Math.abs(n.x - f.x) + Math.abs(n.y - f.y)));
      const scared = (ai === 'flee' && u.hp * 2 <= u.maxHp) || !!(rule && rule.do === 'flee');
      const noCard = scared || !!(rule && rule.do === 'approach');
      const minScore = forced ? (forced.effects.some(e => e.type === 'damage') ? 0 : -1) : 0.5; // 규칙으로 고른 보조 카드는 점수가 낮아도 쓴다
      const danger = (n) => { const t = X.trapAt(n.x, n.y); return t && t.side !== group(u) && (!t.def.hidden || t.side === 'none') ? 3 : 0; };
      let best = null;
      if (!noCard) for (const node of reach.values()) for (const def of cards) {
        if ((def.cost || 0) > energy || def.effects.some(e => e.type === 'move')) continue;
        for (const c of reachOf(def)) {
          const tx = node.x + c[0], ty = node.y + c[1];
          if (!X.inMap(tx, ty) || (needsFree(def) && (!X.walkable(tx, ty) || X.unitAt(tx, ty) || (tx === node.x && ty === node.y)))) continue;
          let s = score(u, def, node.x, node.y, tx, ty);
          if (s <= minScore) continue;
          if (prey && CE.cardArea(def, node.x, node.y, tx, ty, u.face).some(c => c[0] === prey.x && c[1] === prey.y)) s += 5;
          s += (ai === 'ranged' ? dist(node) * 0.05 - node.d * 0.001 : -node.d * 0.01) - danger(node);
          if (!best || s > best.s) best = { s, def, node, tx, ty, rule };
        }
      }
      if (best) return best;
      if (movePts <= 0 || ai === 'guard') return null;
      const want = ai === 'ranged' ? Math.max(1, ...cards.map(d => Math.max(...reachOf(d).map(c => Math.abs(c[0]) + Math.abs(c[1]))))) : 1;
      let go = null, bv = -1e9;
      for (const node of reach.values()) {
        const d = dist(node), v = (scared ? d : -Math.abs(d - want)) - node.d * 0.01 - danger(node);
        if (v > bv) { bv = v; go = node; }
      }
      return go && go.d ? { go, rule } : null;
    };
    async function aiTurn(u) {
      const B = G.battle;
      const stunned = tickStart(u);
      if (!u.alive) return;
      if (stunned) { X.float(u, '기절', '#d7a8ff'); tickEnd(u); await X.wait(300); return; }
      X.emit('turnStart', { unit: u, battle: B });
      if (u.spawner) { if (X.spawnerTurn(u)) await X.wait(320); if (u.alive) { X.emit('turnEnd', { unit: u, battle: B }); tickEnd(u); } return; }
      let energy = u.def.energy || 2, movePts = u.def.move == null ? 2 : u.def.move;
      for (let act2 = 0; act2 < 3 && u.alive && G.player.alive && G.battle === B; act2++) {
        const pl = X.plan(u, energy, movePts);
        if (!pl) break;
        if (pl.rule && pl.rule.text && u.saidR !== B.round) { u.saidR = B.round; X.float(u, pl.rule.text, '#ffd75e'); X.blog(u.name + ': "' + pl.rule.text + '"'); if (!X.opts.fast) await X.wait(350); }
        if (pl.wait) break;
        const node = pl.node || pl.go;
        if (node.d) { await X.walk(u, X.pathTo(node)); movePts -= node.d; if (!u.alive) break; }
        if (!pl.def) { movePts = 0; continue; }
        energy -= pl.def.cost || 0;
        await X.playCard(u, X.mkCard(pl.def), pl.tx, pl.ty);
        if (G.battle !== B || !u.alive) break;
        if (aiOf(u) === 'ranged' && movePts > 0 && X.stacks(u, 'root') <= 0) { // 쏘고 나서 물러난다
          const foes = G.units.filter(t => t.alive && X.hostile(u, t));
          if (!foes.length) break;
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
        if (u.spawner) { u.intent = null; continue; }
        if (X.stacks(u, 'stun') > 0) { u.intent = { stun: true }; continue; }
        const pl = X.plan(u, u.def.energy || 2, u.def.move == null ? 2 : u.def.move);
        if (!pl || pl.wait) u.intent = {};
        else if (!pl.def) u.intent = { go: true };
        else {
          const de = pl.def.effects.find(e => e.type === 'damage');
          u.intent = { def: pl.def, dmg: de ? CE.cardValue(pl.def, de.value) + X.stacks(u, 'power') + (u.atk || 0) : 0, cells: CE.cardArea(pl.def, pl.node.x, pl.node.y, pl.tx, pl.ty, u.face) };
        }
      }
    };
    // 자동 전투: 주인공도 같은 방식으로 스스로 판단해서 움직인다 (자동 버튼, 밸런스 모의전에 쓴다)
    X.autoTurn = async function () {
      const B = G.battle, p = G.player;
      if (!B || B.turn !== 'player' || X.lock) return;
      for (let step = 0; step < 12 && G.battle === B && B.turn === 'player' && p.alive && (B.auto || X.opts.auto); step++) {
        const foes = G.units.filter(t => t.alive && t.side === 'enemy' && !t.invul && B.units.includes(t));
        if (!foes.length) break;
        const reach = B.movePts > 0 ? X.paths(p.x, p.y, B.movePts) : new Map([[p.x + ',' + p.y, { d: 0, p: null, x: p.x, y: p.y }]]);
        let best = null;
        for (const node of reach.values()) for (const inst of B.hand) {
          const def = inst.def;
          if (CE.instCost(P, inst) > B.energy || def.effects.some(e => e.type === 'move')) continue;
          const bonus = CE.instBonus(P, inst);
          for (const c of reachOf(def)) {
            const tx = node.x + c[0], ty = node.y + c[1];
            if (!X.inMap(tx, ty) || (needsFree(def) && (!X.walkable(tx, ty) || X.unitAt(tx, ty) || (tx === node.x && ty === node.y)))) continue;
            const s = score(p, def, node.x, node.y, tx, ty, bonus) / Math.max(0.6, CE.instCost(P, inst)) - node.d * 0.02 - (X.trapAt(node.x, node.y) && X.trapAt(node.x, node.y).side !== 'P' ? 3 : 0);
            if (s > 0.45 && (!best || s > best.s)) best = { s, inst, node, tx, ty };
          }
        }
        if (!best) {
          if (B.movePts > 0 && !B.hand.some(c => CE.instCost(P, c) <= B.energy && c.def.effects.some(e => e.type === 'block'))) { // 쓸 카드가 없으면 다가간다
            let go = null, bd = 1e9;
            for (const node of reach.values()) { const d = Math.min(...foes.map(f => Math.abs(node.x - f.x) + Math.abs(node.y - f.y))) + node.d * 0.01; if (d < bd && d >= 1) { bd = d; go = node; } }
            if (go && go.d) { X.lock++; B.movePts -= go.d; await X.walk(p, X.pathTo(go)); X.lock--; if (X.checkEnd()) return; refreshMove(); X.refreshIntents(); continue; }
          }
          break;
        }
        if (best.node.d) { X.lock++; B.movePts -= best.node.d; await X.walk(p, X.pathTo(best.node)); X.lock--; if (X.checkEnd()) return; refreshMove(); }
        if (!(await X.playCard(p, best.inst, best.tx, best.ty))) break;
        if (!G.battle) return;
      }
      if (G.battle === B && B.turn === 'player' && (B.auto || X.opts.auto)) X.endTurn();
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
    const battleItems = () => Object.keys(G.items).map(id => CE.byId(P.items, id)).filter(it => it && (it.kind === 'heal' || it.kind === 'code'));
    function battleHud() {
      const p = G.player, B = G.battle;
      X.panel(4, 4, 170, 18);
      T.draw(ctx, [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  ' + B.round + '턴', color: '#aab0c8' }], 9, 7, {});
      X.panel(4, 26, 170, 18);
      const orbs = []; for (let i = 0; i < Math.min(8, Math.max(B.energy, p.def.energy || 3)); i++) orbs.push({ t: '●', color: i < B.energy ? '#58c7ff' : '#33384a' });
      T.draw(ctx, [{ t: '에너지 ', color: '#aab0c8' }, ...orbs, { t: (B.energy > 8 ? ' ' + B.energy : '') + '  이동 ' + B.movePts, color: '#8dffaa' }], 9, 29, {});
      const hy = VH - CH - 6, mine = B.turn === 'player' && !X.lock;
      // 오른쪽 버튼 줄
      let by = hy - 26;
      X.button(VW - 84, by, 78, 20, mine ? '턴 종료 (E)' : '상대 턴…', X.endTurn, { off: !mine }); by -= 21;
      const small = (label, fn, o) => { X.button(VW - 84, by, 78, 17, label, fn, o); by -= 19; };
      small('위험 칸 (Q)', () => { B.danger = !B.danger; }, { on: B.danger, color: '#ff9a5a' });
      small('기록', () => { B.showLog = !B.showLog; }, { on: B.showLog, color: '#c8cce0' });
      small(B.auto ? '자동 끄기' : '자동 전투', () => { B.auto = !B.auto; if (B.auto) X.autoTurn(); }, { on: B.auto, color: '#8fd3ff' });
      const its = battleItems(), left = (S.battleItems == null ? 1 : Number(S.battleItems)) - B.itemsUsed;
      if (its.length && Number(S.battleItems) !== 0) small('가방 (' + Math.max(0, left) + ')', () => { B.bag = !B.bag; }, { off: !mine || left <= 0, color: '#7dff8a' });
      if (B.redraws > 0) small('다시 뽑기 (' + B.redraws + ')', X.redraw, { off: !mine, color: '#c8cce0' });
      const dis = X.disarmable();
      if (dis.length) small('덫 해제 (1)', () => X.disarm(dis[0]), { off: !mine || B.energy < 1, color: '#ffb86b' });
      T.draw(ctx, '뽑을 ' + B.draw.length + ' · 버린 ' + B.discard.length + (B.exhaust.length ? ' · 소멸 ' + B.exhaust.length : ''), VW - 8, 7, { color: '#aab0c8', align: 'right' });
      // 순서대로(또는 싼 카드부터) 나오는 캐릭터는 다음에 나올 카드가 정해져 있으므로 미리 보여 준다
      if (B.drawRule && B.drawRule !== 'shuffle' && B.draw.length) T.draw(ctx, '다음: ' + B.draw.slice(-3).reverse().map(c => c.def.name).join(' → '), VW - 8, 21, { color: '#8fd3ff', align: 'right' });
      if (B.focus && B.focus.alive) T.draw(ctx, '집중 공격: ' + B.focus.name, VW - 8, 21, { color: '#ff8d8d', align: 'right' });
      // 손패
      const n = B.hand.length, gap = Math.min(CW + 6, (VW - 110 - CW) / Math.max(1, n - 1));
      const x0 = Math.round((VW - 90 - (gap * (n - 1) + CW)) / 2) + 2;
      let hover = -1;
      if (!G.dialog && !B.bag) for (let i = 0; i < n; i++) { const x = x0 + i * gap; if (mouse.y >= hy - 12 && mouse.x >= x && mouse.x < x + (i === n - 1 ? CW : gap)) hover = i; }
      const one = (i) => {
        const c = B.hand[i], x = x0 + i * gap, up = (i === hover || B.sel === c) ? 14 : 0;
        CE.drawCard(ctx, P, c.def, x, hy - up, { inst: c, now: X.now, selected: B.sel === c, disabled: !mine || B.energy < CE.instCost(P, c) });
        X.zone(x, hy - up, i === n - 1 ? CW : gap, CH + up, () => { if (mine && !B.auto) { B.sel = B.sel === c ? null : c; X.sfx('click'); } });
      };
      for (let i = 0; i < n; i++) if (i !== hover) one(i);
      if (hover >= 0) { one(hover); X.cardTip(B.hand[hover].def, B.hand[hover], x0 + hover * gap - 60, hy - 20); }
      if (B.sel && mine) T.draw(ctx, '파란 칸을 눌러 사용 · 취소: 우클릭/Esc', VW / 2, 50, { color: '#ffffff', align: 'center' });
      // 적 위에 마우스를 올리면 이름과 예고
      const t = mouse.tile, hu = t && mouse.y < hy - 14 && X.unitAt(t.x, t.y);
      if (hu && hu !== p && !B.sel && hover < 0 && !B.bag) {
        const it = hu.intent, line = hu.side === 'enemy' && it ? (it.stun ? '기절해 있다' : it.def ? '다음 행동: ' + it.def.name + (it.dmg ? ' (' + it.dmg + ' 피해)' : '') : it.go ? '다음 행동: 다가온다' : '다음 행동: 지켜본다') : '';
        const sts = Object.keys(hu.st).map(id => { const d = CE.byId(P.statuses, id); return d ? d.name + ' ' + hu.st[id] : ''; }).filter(Boolean).join(', ');
        const el = CE.byId(P.elements, hu.def.element);
        const txt = hu.name + (el ? ' [' + el.name + ']' : '') + '  HP ' + hu.hp + '/' + hu.maxHp + (hu.block ? '  방어 ' + hu.block : '') + (line ? '\n' + line : '') + (sts ? '\n' + sts : '') + (hu.side === 'enemy' && !hu.invul ? '\n(눌러서 집중 공격 지정)' : '') + (hu.spawner ? '\n' + X.spawnerInfo(hu) : '');
        const m = T.measure(txt, { maxW: 240 });
        X.panel(180, 4, m.w + 12, m.h + 6); T.draw(ctx, txt, 186, 8, { maxW: 240 });
      }
      if (B.showLog) { // 전투 기록: 최근 것이 아래
        const lines = (B.log || []).slice(-11);
        X.panel(180, 26, 270, 8 + Math.max(1, lines.length) * 14, 'rgba(10,11,18,.9)');
        lines.forEach((l, i) => T.draw(ctx, l, 186, 30 + i * 14, { color: l[0] === '▶' ? UI.accent : '#c8cce0', maxW: 258, maxLines: 1 }));
        if (!lines.length) T.draw(ctx, '아직 기록이 없다', 186, 30, { color: '#8e94ab' });
      }
      // 전투 중 가방
      if (B.bag) {
        X.panel(VW - 250, 60, 160, 22 + Math.max(1, its.length) * 22);
        T.draw(ctx, '쓸 아이템', VW - 244, 64, { color: UI.accent });
        its.slice(0, 6).forEach((it, i) => X.button(VW - 244, 80 + i * 22, 148, 18, it.name + ' ×' + G.items[it.id], () => { if (X.useItem(it.id)) { B.itemsUsed++; B.bag = false; X.checkEnd(); } }, { color: '#7dff8a' }));
      }
    }
    X.scenes.battle = {
      music: () => S.battleBgm || G.map.bgm || S.fieldBgm,
      draw() { X.drawWorld(VH - 110); battleHud(); },
      cancel() { if (G.battle) { G.battle.sel = null; G.battle.bag = false; } },
      click(t) {
        const B = G.battle, p = G.player;
        if (!t || X.lock || B.turn !== 'player' || B.auto) return;
        if (B.sel) {
          if (reachCells(B.sel.def, p.x, p.y).some(c => c[0] === t.x && c[1] === t.y)) X.playCard(p, B.sel, t.x, t.y);
          else B.sel = null;
          return;
        }
        const u = X.unitAt(t.x, t.y);
        if (u && u.side === 'enemy' && !u.invul) { B.focus = B.focus === u ? null : u; X.sfx('click'); return; } // 아군·소환수가 먼저 노릴 적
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
        else if (k === 'r' || k === 'R') X.redraw();
        else if (k === 'Escape') { B.sel = null; B.bag = false; }
        else if (/^[1-9]$/.test(k) && B.hand[k - 1] && !B.auto) B.sel = B.sel === B.hand[k - 1] ? null : B.hand[k - 1];
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
