/* 게임 런타임 3/4 — 턴제 카드 전투: 효과, 기믹(조건·연쇄), 덫, 소환수, 속성, 높이, 유물·장비 보너스, 보스 단계, 인공지능과 행동 예고, 자동 전투 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH, HS } = CE.VIEW, V = CE.VIEW; // 칸 크기는 V.TW × V.TH, 카드 크기는 V.CW × V.CH (설정에 따라 바뀜)
  const cellH = CE.mapUtil.cellH;

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group;
    let trapN = 1, fireDepth = 0;
    const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    /* 카드 대전(runtime/duel.js): 맵·이동 없이 마주 보고 카드만 낸다. 사거리는 따지지 않고 대상만 고른다.
       겨눌 수 있는 곳 = 상대를 노리는 카드는 살아 있는 상대, 우리 편을 돕는 카드는 우리 편, 자신에게 쓰는 카드는 자기 자리, 소환·설치는 자기 쪽 빈 자리.
       맞는 범위 = 범위가 3칸 이상인 카드(또는 카드의 "대전에서: 그쪽 모두")는 그쪽 모두, 아니면 고른 대상 하나. 이동·밀기·당기기 효과는 건너뛴다. */
    const inDuel = () => !!(G.battle && G.battle.duel);
    const TARGETED = ['damage', 'status', 'push', 'pull', 'heal', 'block', 'cleanse', 'charm'];
    const tgtOf = (e) => e.target || DEF_TARGET[e.type] || 'foes';
    const duelWide = (def) => def.duel === 'all' || (def.duel !== 'one' && (def.area || []).length >= 3);
    function duelCells(def, u) {
      const eff = def.effects || [], live = G.battle.units.filter(o => o.alive && group(o) !== 'N' && !o.invul);
      if (eff.some(e => e.type === 'summon' || e.type === 'trap')) return X.duelFree ? X.duelFree(group(u)) : [];
      if (eff.some(e => TARGETED.includes(e.type) && ['foes', 'all'].includes(tgtOf(e)))) return live.filter(o => X.hostile(u, o)).map(o => [o.x, o.y]);
      if (eff.some(e => TARGETED.includes(e.type) && tgtOf(e) === 'allies')) return live.filter(o => !X.hostile(u, o)).map(o => [o.x, o.y]);
      return [[u.x, u.y]];
    }
    function duelArea(def, tx, ty) {
      const t = X.unitAt(tx, ty);
      if (!t || !duelWide(def)) return [[tx, ty]];
      return G.battle.units.filter(o => o.alive && group(o) === group(t)).map(o => [o.x, o.y]);
    }
    const areaOf = (def, ux, uy, tx, ty, face) => inDuel() ? duelArea(def, tx, ty) : CE.cardArea(def, ux, uy, tx, ty, face);
    const relOf = (def, u, nx, ny, foes) => inDuel() ? duelCells(def, u).map(c => [c[0] - nx, c[1] - ny]) : def.far ? foes.map(f => [f.x - nx, f.y - ny]) : reachOf(def);
    X.inDuel = inDuel; X.duelWide = duelWide;
    X.handH = () => Math.round(V.CH * X.cs('hand')); X.handW = () => Math.round(V.CW * X.cs('hand')); // 손패에서 보이는 카드 크기
    // 동료(캐릭터의 basic·skill): 자기 차례에는 일반 공격(basic)만 쓰고, 연계 스킬(skill)은 주인공이 카드를 낼 때만 나간다 (X.assist)
    const deckOf = (u) => u.deckOver || (u.def.basic && CE.byId(P.cards, u.def.basic) ? [{ card: u.def.basic }] : u.def.skill ? (u.def.deck || []).filter(e => e.card !== u.def.skill) : u.def.deck) || [];
    const aiOf = (u) => u.aiOver || u.def.ai || 'rush';
    // 공격 예고(settings.telegraph): on = 적의 공격을 미리 칸에 표시 · stages = 몇 단계째에 타격(3이면 연한 붉은색 → 짙은 붉은색 → 타격)
    // move = 이동 규칙: only(이동과 카드 중 하나만 — 이동하면 그 턴이 끝난다) | end(카드를 쓴 뒤에도 이동할 수 있지만 이동하면 턴이 끝난다) | free(예전처럼 자유롭게)
    //        tick(기본: 걸음마다 — 한 칸 걷기·카드 한 장·기다리기가 모두 "한 번"이고, 그때마다 적도 한 번씩 행동한다. 걷거나 기다리면 행동력 1 회복, 손패는 다 쓰면 새로 뽑는다)
    const TG = S.telegraph = Object.assign({ on: true, stages: 3, move: 'tick', foeEvery: 1 }, S.telegraph || {});
    // 카드 대전(duel)은 따로 정한다 — settings.duelRule: turn(기본: 턴제 — 내 턴에 행동력만큼 카드를 내고 턴을 넘기면 상대 차례, 다음 턴에 행동력·손패가 새로 찬다) | same(맵 전투의 이동 규칙을 그대로)
    const moveRule = () => (G.battle && G.battle.duel && S.duelRule !== 'same') ? 'free' : (TG.move || 'tick');
    const tick = () => moveRule() === 'tick' && !(G.battle && G.battle.mode === 'explore');
    // 걸음마다 방식에서는 적 차례가 자주 오므로 연출을 짧게 한다
    const wait0 = X.wait;
    X.wait = (ms) => wait0(G.battle && G.battle.turn === 'ai' && tick() ? ms * 0.4 : ms);
    // 길 찾기: 우리 편 설치물(포탑·바리케이드)은 우리 편이 지나갈 수 있다 (passSide = 지금 길을 찾는 쪽)
    let passSide = null;
    const pathsFor = (u, x, y, n) => { passSide = group(u); try { return X.paths(x, y, n); } finally { passSide = null; } };
    const stepOf = (u) => Math.max(0, u.def.step == null ? 1 : Number(u.def.step)); // 걸음마다 방식에서 한 번에 움직이는 칸
    // 자동 전투 단추는 처음에는 잠겨 있고, "자동 전투를 연다"가 켜진 아이템·아티팩트를 얻으면 열린다 (설정에서 처음부터 열 수도 있다)
    X.autoOk = () => S.autoBattle === true || !!X.opts.auto || G.relics.concat(Object.values(G.equip), Object.keys(G.items)).some(id => (CE.byId(P.items, id) || {}).auto);
    /* 정신력: 전투가 끝나도 채워지지 않고 이어진다. 회복은 ① 정신력 회복 카드(효과 "정신력 회복") ② 전투 밖에서 걸을 때 천천히 ③ 휴식터 타일 근처에서 빨리.
       주인공의 성격에 따라 다르다 — 캐릭터 값: mind(기본 최대치) · mindRegen(전투 밖 몇 걸음마다 +1, 0이면 저절로 안 참) · mindRest(휴식터 근처에서 걸음마다 +N)
       · mindFight(전투가 시작될 때 잃는 양) · mindKill(적을 쓰러뜨릴 때 얻는 양, 음수면 잃음) */
    X.mind = () => { if (G.mind == null) G.mind = X.mindMax(); return Math.min(G.mind, X.mindMax()); };
    X.addMind = function (n, quiet) {
      n = Number(n) || 0; if (!n) return;
      const v = Math.max(0, Math.min(X.mindMax(), X.mind() + n)), d = v - X.mind();
      G.mind = v;
      if (d && !quiet && G.player) X.float(G.player, '정신력 ' + (d > 0 ? '+' : '') + d, '#d7a8ff');
      if (d) X.emit('mind', { value: v, change: d });
    };
    const nearRest = () => { const p = G.player, r = Number(S.restRange) > 0 ? Number(S.restRange) : 2; for (let y = p.y - r; y <= p.y + r; y++) for (let x = p.x - r; x <= p.x + r; x++) { if (!X.inMap(x, y) || Math.abs(x - p.x) + Math.abs(y - p.y) > r) continue; const d = CE.mapUtil.layerOf(P, G.map, 'deco', x, y); if (CE.mapUtil.tileOf(P, G.map, x, y).rest || (d && d.rest)) return true; } return false; };
    X.nearRest = nearRest;
    X.on('step', () => {
      if (G.battle || !G.player || X.mind() >= X.mindMax()) return;
      const d = G.player.def; G.mindStep = (G.mindStep || 0) + 1;
      if (nearRest()) X.addMind(d.mindRest == null ? 1 : Number(d.mindRest));
      else { const every = d.mindRegen == null ? 8 : Number(d.mindRegen); if (every > 0 && G.mindStep % every === 0) X.addMind(1); }
    });
    X.on('battleStart', () => { const n = Number(G.player.def.mindFight) || 0; if (n) X.addMind(-n); });
    X.on('unitDied', (e) => { const n = Number(G.player && G.player.def.mindKill) || 0; if (n && G.battle && e.unit && e.unit.side === 'enemy') X.addMind(n); });
    // 설치물 회수 확률(%): 기본 50 + 민첩 1마다 10
    X.recoverChance = () => Math.max(5, Math.min(95, (S.recoverBase == null ? 50 : Number(S.recoverBase)) + ((G.stats && G.stats.agi) || 0) * 10));
    const stagesOf = (def) => !TG.on ? 1 : Math.max(1, Math.min(9, Number(def && def.windup) > 0 ? Number(def.windup) : Number(TG.stages) || 3));
    X.moveRule = moveRule;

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
    // 피해 말고 다른 까닭(희생·소환 수명·스포너가 거둬 감·보스 소멸)으로 쓰러질 때의 공통 뒷정리: 집중 대상·예고 취소, "쓰러질 때" 기믹, unitDied
    X.slay = function (u, text, src, extra) {
      if (!u || !u.alive) return;
      u.alive = false;
      if (text) X.float(u, text, '#bfe9ff');
      if (G.battle && G.battle.focus === u) G.battle.focus = null;
      if (G.battle) X.cancelTele(u);
      X.fire(u, 'death', { other: null });
      X.emit('unitDied', Object.assign({ unit: u, source: src || null }, extra || {}));
    };
    X.dealDamage = function (src, tgt, amt, o) {
      if (!tgt || !tgt.alive) return 0;
      if (tgt.invul) { X.float(tgt, '무적', '#aab0c8'); return 0; }
      o = o || {};
      amt = Number(amt) || 0;
      if (X.bossHit) { const r = X.bossHit(src, tgt, amt, o); if (r != null) return r; } // 웜의 마디처럼 대신 맞아 주는 몸통 (boss.js)
      if (G.battle && tgt.side === 'enemy' && !G.battle.units.includes(tgt)) joinBattle(tgt);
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
      // 'damage' 이벤트: 듣는 쪽(스크립트·전투 방식 modes.js)이 amount 를 고치거나 miss 를 켜서 빗나가게 할 수 있다 (flat = 보정 없는 피해, real = 캐릭터가 준 피해)
      const dv = X.emit('damage', { source: src, target: tgt, amount: amt, element: o.element, flat: !!o.flat, real: !!real0, miss: false });
      if (dv.miss) { X.float(tgt, '빗나감', '#aab0c8'); X.blog((real0 ? src.name + ' → ' : '') + tgt.name + ' 빗나감'); X.sfx('block'); return 0; }
      amt = Math.max(0, Math.round(dv.amount));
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
          if (tgt.def.id && !tgt.bodyOf) X.questEvent('kill', tgt.def.id, 1); // 보스의 몸 조각(bodyOf)은 본체가 아니다: 처치 퀘스트·아티팩트 드롭 없음
          if (tgt.def.relicDrop && !tgt.bodyOf && G.battle) G.battle.relicDrop = true;
          if (tgt.spawner) X.spawnerDied(tgt);
        }
        if (G.battle && G.battle.focus === tgt) G.battle.focus = null;
        if (G.battle) X.cancelTele(tgt);
        if (X.bossDied) X.bossDied(tgt);
        X.fire(tgt, 'death', { other: src });
        X.emit('unitDied', { unit: tgt, source: src });
        if (real0 && src.alive) X.fire(src, 'kill', { other: tgt });
        X.log(tgt.name + ' 쓰러짐'); X.blog(tgt.name + ' 쓰러짐');
        if (tgt.side === 'enemy') X.relicFire('kill');
        X.checkGates();
      } else {
        if (!o.noTrigger) X.fire(tgt, 'hurt', { other: real0 ? src : null });
        if (!tgt.bodyOf) X.checkPhase(tgt);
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
      if (u.alive && u.summoned && u.life > 0 && --u.life <= 0) X.slay(u, '사라짐', null, { expired: true });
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
        if (p.summon) {
          let n = [...pathsFor(u, u.x, u.y, 2).values()].find(q => q.d > 0);
          // 카드 대전: 자기 쪽 자리에만 부른다. 곁이 다 찼으면(걸어서 닿는 빈 칸이 없으면) 자기 쪽의 다른 빈 자리에 — 안 그러면 소환이 소리 없이 빠진다
          if (inDuel() && X.duelFree && (!n || (n.x < 4) !== (u.x < 4))) { const q = X.duelFree(group(u))[0]; n = q ? { x: q[0], y: q[1] } : null; }
          if (n) X.summon(p.summon, n.x, n.y, u, 0);
        }
        X.emit('phase', { unit: u, phase: p, index: i });
      });
    };

    /* ---------- 설치형 구조물 (덫 · 포탑 · 장애물 · 토템) ---------- */
    // 정의(P.traps) = { name, sprite, kind, when: enter|turnStart, who: foe|any, radius, range, every, windup, effects:[{type: damage|status|heal|block, n, status}], uses, hp, turns, hidden }
    //   kind: trap  밟으면 발동하는 덫 (기본)
    //         turret 포탑 — every 턴마다 range 칸 안의 가장 가까운 상대를 쏜다(radius 만큼 퍼진다). 상대 편 포탑은 예고한 뒤 쏜다
    //         wall  장애물 — 길을 막는다. 내구도가 다하면 부서진다
    //         totem 토템 — every 턴마다 radius 칸 안의 같은 편에게 효과(회복·방어·기믹)를 준다
    // 카드의 "설치" 효과와 맵에 놓는 설치물이 같은 정의를 함께 쓴다 (정의를 고치면 둘 다 바뀐다).
    const kindOf = (t) => (t.def || t).kind || 'trap';
    const solid = (t) => kindOf(t) === 'wall' || kindOf(t) === 'turret';
    X.structKind = kindOf;
    X.mkTrap = (def, x, y, side, power, obj) => { const hp = Number(def.hp) || (solid(def) ? 6 : 0); return { uid: trapN++, def, x, y, side, power: power || 0, uses: Number(def.uses) || 0, hp, hp0: hp, turns: Number(def.turns) || 0, obj, seen: false, tick: 0 }; };
    X.trapAt = (x, y) => G.traps.find(t => t.x === x && t.y === y) || null;
    X.trapVisible = (t) => !t.def.hidden || t.side === 'P' || t.seen || kindOf(t) !== 'trap';
    // 포탑·장애물이 선 칸은 지나갈 수 없다
    const walk0 = X.walkable;
    X.walkable = (x, y) => walk0(x, y) && !G.traps.some(t => t.x === x && t.y === y && solid(t) && t.side !== passSide);
    function removeTrap(t) {
      G.traps = G.traps.filter(o => o !== t);
      if (t.obj != null) G.cleared[G.map.id][t.obj] = true;
      if (G.battle) G.battle.tele = G.battle.tele.filter(o => o.struct !== t);
    }
    const tfloat = (t, text, color) => G.floats.push({ x: t.x, y: t.y, h: cellH(G.map, t.x, t.y), text, color: color || '#ffd75e', t: X.now });
    X.placeTrap = function (id, x, y, src, power) {
      const def = CE.byId(P.traps, id);
      if (!def || !X.walkable(x, y) || X.trapAt(x, y) || (solid(def) && X.unitAt(x, y))) return null;
      const t = X.mkTrap(def, x, y, src ? group(src) : 'none', power);
      G.traps.push(t);
      tfloat(t, def.name + ' 설치'); X.sfx('trap'); X.emit('trapPlaced', { trap: t, source: src });
      return t;
    };
    // 설치물의 효과를 한꺼번에 적용. 첫 효과의 수치는 설치한 카드가 준 값(power)이 있으면 그것을 쓴다 (카드 수치가 0이면 설치물에 적힌 값)
    function structHit(t, victims) {
      (t.def.effects || []).forEach((e, i) => {
        const n = i === 0 && t.power > 0 ? t.power : Number(e.n) || 0;
        victims.forEach(v => {
          if (!v.alive) return;
          if (e.type === 'status') X.addStatus(v, e.status, n);
          else if (e.type === 'heal') X.heal(v, n);
          else if (e.type === 'block') X.addBlock(v, n);
          else X.dealDamage(null, v, n, { flat: true });
        });
      });
      if (t.def.uses > 0 && --t.uses <= 0) removeTrap(t);
    }
    // 캐릭터가 칸에 들어섰을 때(또는 그 위에서 턴을 시작할 때) 덫 발동. 반경이 있으면 주변까지 휘말린다
    X.stepOn = function (u, when) {
      X.reveal();
      const t = X.trapAt(u.x, u.y);
      if (!t || kindOf(t) !== 'trap' || !u.alive || group(u) === 'N' || (t.def.when || 'enter') !== (when || 'enter')) return;
      const hits = (v) => t.side === 'none' || t.def.who === 'any' || group(v) !== t.side;
      if (!hits(u)) return;
      X.float(u, t.def.name + '!', '#ffd75e'); X.sfx('trap'); X.sfxId(t.def.sound);
      X.emit('trapTriggered', { trap: t, unit: u });
      const r = Number(t.def.radius) || 0;
      const victims = r > 0 ? G.units.filter(v => v.alive && group(v) !== 'N' && man(v, t) <= r && hits(v)) : [u];
      if (r > 0) { X.playEffect(t.def.effect || 'fx_burst', victims.map(v => [v.x, v.y])); G.shakeT = X.now + 200; }
      structHit(t, victims);
    };
    // 포탑·토템의 차례. mine = 우리 편 것(내 턴이 끝날 때 움직인다) / 나머지는 적 차례가 끝날 때
    async function structsTurn(B, mine) {
      for (const t of G.traps.slice()) {
        const k = kindOf(t);
        if (k === 'trap' || k === 'wall' || (t.side === 'P') !== mine || !G.traps.includes(t)) continue;
        if (++t.tick % Math.max(1, Number(t.def.every) || 1)) continue;
        const foe = (v) => v.alive && group(v) !== 'N' && !v.invul && (t.side === 'none' ? group(v) === 'P' : group(v) !== t.side);
        const pal = (v) => v.alive && group(v) !== 'N' && (t.side === 'none' || group(v) === t.side);
        if (k === 'turret') {
          const tg = G.units.filter(v => foe(v) && man(v, t) <= (Number(t.def.range) || 3) && B.units.includes(v)).sort((a, b) => man(a, t) - man(b, t))[0];
          if (!tg || B.tele.some(o => o.struct === t)) continue;
          const r = Number(t.def.radius) || 0, cells = [];
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r) cells.push([tg.x + dx, tg.y + dy]);
          const N = t.side === 'P' ? 1 : stagesOf(t.def); // 우리 포탑은 바로 쏘고, 상대 포탑은 예고한 뒤 쏜다
          const fire = async (tl) => {
            if (!G.traps.includes(t)) return;
            tfloat(t, '발사!', '#ff8d8d'); X.sfxId(t.def.sound);
            await X.wait(X.playEffect(t.def.effect || 'fx_burst', tl.cells));
            structHit(t, tl.cells.map(c => X.unitAt(c[0], c[1])).filter(v => v && foe(v)));
          };
          if (N > 1) { tfloat(t, '조준', '#ff8d8d'); X.telegraph({ name: t.def.name, cells, n: N, side: t.side, struct: t, fn: fire }); }
          else await fire({ cells });
        } else if (k === 'totem') {
          const vs = G.units.filter(v => pal(v) && man(v, t) <= (Number(t.def.radius) || 1));
          if (!vs.length) continue;
          tfloat(t, t.def.name, '#7dff8a'); X.sfxId(t.def.sound); structHit(t, vs);
        }
        if (X.checkEnd()) return true;
      }
      return false;
    }
    // 숨겨진 덫은 우리 편이 가까이 가면 드러난다
    X.reveal = function () {
      const r = S.detectRange == null ? 1 : Number(S.detectRange);
      G.traps.forEach(t => {
        if (!t.def.hidden || t.seen || t.side === 'P') return;
        if (G.units.some(u => u.alive && group(u) === 'P' && man(u, t) <= r)) { t.seen = true; tfloat(t, '덫 발견!', '#ffb86b'); }
      });
    };
    X.disarmable = () => G.traps.filter(t => kindOf(t) === 'trap' && t.side !== 'P' && X.trapVisible(t) && man(t, G.player) === 1);
    X.disarm = function (t) {
      const B = G.battle;
      if (B) { if (B.energy < 1) return X.toast('행동력이 부족하다'); B.energy--; }
      removeTrap(t); tfloat(t, t.def.name + ' 해제', '#7dff8a'); X.sfx('click'); X.emit('trapDisarmed', { trap: t });
    };
    // 내가 카드로 세운 설치물 회수: 옆(또는 같은) 칸에서 행동력 1. 성공하면 그 카드가 손으로 돌아오고(닳은 만큼 닳은 채), 실패하면 설치물만 부서진다
    X.retrievable = () => G.traps.filter(t => t.side === 'P' && t.card && man(t, G.player) <= 1);
    const worn = (t) => (t.hp0 > 0 && t.hp < t.hp0) || (t.def.uses > 0 && t.uses < t.def.uses);
    const keepWear = (t) => { if (worn(t)) t.card.wear = { hp: t.hp, uses: t.uses }; };
    X.retrieve = function (t) {
      const B = G.battle; if (!B || !t || !t.card) return;
      if (B.energy < 1) return X.toast('행동력이 부족하다');
      B.energy--;
      const ok = X.rand(1, 100) <= X.recoverChance();
      removeTrap(t);
      if (ok) { keepWear(t); B.hand.push(t.card); if (!G.deck.includes(t.card)) G.deck.push(t.card); tfloat(t, '회수 성공', '#7dff8a'); X.sfx('card'); } // 덱에도 되돌린다 (다시 설치하면 그때 또 빠진다)
      else { tfloat(t, '회수 실패 — 부서졌다', '#ff8d8d'); X.sfx('die'); }
      X.blog('설치물 회수 ' + (ok ? '성공' : '실패') + ': ' + t.def.name + ' (확률 ' + X.recoverChance() + '%)');
      refreshMove();
    };
    // 공격 범위에 든 상대 설치물은 내구도가 깎인다
    function hitTraps(src, cells, n) {
      cells.forEach(c => {
        const t = X.trapAt(c[0], c[1]);
        if (!t || !(t.hp0 > 0) || (src && t.side === group(src))) return;
        t.hp -= n; tfloat(t, '-' + n, '#ffb3a7');
        if (t.hp <= 0) { removeTrap(t); tfloat(t, t.def.name + ' 파괴', '#c0cbdc'); X.emit('structDestroyed', { trap: t, source: src }); }
      });
    }
    // 설치물 그리기 (world.js 의 맵 그리기가 부른다). 그림을 고르지 않았으면 종류에 맞는 기본 모양
    X.drawStruct = function (t, sx, sy) {
      const sp = X.sprite(t.def.sprite), k = kindOf(t), sideC = t.side === 'P' ? '#59d36a' : t.side === 'E' ? '#e0524c' : '#c0cbdc';
      const kx = V.TW / 32, ky = V.TH / 32, r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(sx + x * kx, sy + y * ky, w * kx, h * ky); }; // 기본 모양은 32×32 기준 → 칸 크기에 맞춘다
      if (sp) ctx.drawImage(CE.spriteCanvas(sp, CE.animFrame(sp, X.now)), sx, sy, V.TW, V.TH);
      else if (k === 'turret') { r(8, 22, 16, 6, '#3a3f52'); r(10, 12, 12, 11, '#6b7390'); r(10, 12, 3, 11, '#8e97b5'); r(13, 6, 6, 8, '#4a5068'); r(14, 2, 4, 6, sideC); r(12, 26, 8, 2, '#22252f'); }
      else if (k === 'wall') { r(3, 8, 26, 20, '#6b5a48'); r(3, 8, 26, 3, '#8f7a62'); r(3, 17, 26, 2, '#4a3d30'); r(15, 8, 2, 9, '#4a3d30'); r(8, 19, 2, 9, '#4a3d30'); r(22, 19, 2, 9, '#4a3d30'); }
      else if (k === 'totem') { r(12, 6, 8, 22, '#8f563b'); r(12, 6, 2, 22, '#b8875a'); r(8, 9, 16, 3, sideC); r(14, 14, 4, 4, Math.floor(X.now / 300) % 2 ? '#ffe27a' : sideC); r(9, 27, 14, 2, '#22252f'); }
      else { ctx.strokeStyle = t.side === 'P' ? '#7dff8a' : '#ff8d8d'; ctx.strokeRect(sx + 6.5, sy + 6.5, V.TW - 13, V.TH - 13); }
      r(2, 2, 4, 4, sideC);
      if (t.def.uses > 0) T.draw(ctx, '×' + t.uses, sx + V.TW - 2, sy + V.TH - 12, { color: '#ffffff', align: 'right', size: 10, shadow: '#000000' });
      if (t.hp0 > 0) { r(3, 28, 26, 3, '#05060a'); r(4, 29, Math.max(0, Math.round(24 * t.hp / t.hp0)), 1, '#ffb3a7'); }
    };

    /* ---------- 공격 예고 ---------- */
    // 예고 하나 = { src(쏘는 캐릭터. 없으면 화면 밖 공격·포탑), def(카드), tx, ty, cells, stage(1부터), n(이 단계가 되면 타격), name, dmg, status, statusN, effect, side(이 편은 안 맞는다), kind, fn, free }
    // 주인이 있는 예고는 그 캐릭터의 차례마다, 주인이 없거나 free 인 예고는 적 차례가 끝날 때마다 한 단계씩 나아간다.
    let teleN = 1;
    const hostileCard = (def) => (def.effects || []).some(e => { const t = e.target || DEF_TARGET[e.type] || ''; return (t === 'foes' || t === 'all') && e.type !== 'heal' && e.type !== 'block'; });
    X.telegraph = function (o) {
      const B = G.battle; if (!B) return null;
      const t = Object.assign({ id: teleN++, src: null, def: null, cells: [], stage: 1, n: stagesOf(o.def), name: '', dmg: 0, side: 'E' }, o);
      t.cells = (t.cells || []).filter(c => X.inMap(c[0], c[1]));
      if (!t.cells.length) return null;
      if (t.n <= 1) { strike(t); return t; }
      t.born = B.round; B.tele.push(t); X.sfx('warn'); X.emit('telegraph', { tele: t });
      return t;
    };
    X.teleAt = (x, y) => { const B = G.battle; return B ? B.tele.filter(t => t.cells.some(c => c[0] === x && c[1] === y)) : []; };
    X.cancelTele = function (u, why) {
      const B = G.battle; if (!B || !B.tele) return;
      const n = B.tele.length; B.tele = B.tele.filter(t => t.src !== u);
      if (B.tele.length < n && why && u.alive) { X.float(u, why, '#8fd3ff'); X.blog(u.name + ': ' + why); }
    };
    async function strike(t) {
      const B = G.battle; if (!B) return;
      B.tele = B.tele.filter(o => o !== t);
      if (t.src && !t.src.alive) return;
      X.emit('teleStrike', { tele: t });
      if (t.fn) { await t.fn(t); return; }
      if (t.def && t.src) { await X.playCard(t.src, X.mkCard(t.def), t.tx, t.ty, { cells: t.cells }); return; }
      // 쏘는 캐릭터가 없는 공격(화면 밖 공격): 칸 위에 있는 상대에게 그대로 피해
      X.blog('▶ ' + (t.name || '화면 밖 공격') + ' 타격'); G.shakeT = X.now + 160;
      await X.wait(X.playEffect(t.effect || 'fx_burst', t.cells));
      t.cells.forEach(c => {
        const v = X.unitAt(c[0], c[1]);
        if (!v || group(v) === 'N' || (t.side !== 'none' && group(v) === t.side)) return;
        if (t.dmg > 0) X.dealDamage(null, v, t.dmg, { flat: true, element: t.element });
        if (t.status && v.alive) X.addStatus(v, t.status, t.statusN || 1);
      });
    }
    async function advanceFree(B) {
      B.tele = B.tele.filter(t => !t.src || t.src.alive);
      for (const t of B.tele.slice()) {
        if ((t.src && !t.free) || t.born === B.round || !B.tele.includes(t)) continue; // 방금 예고한 것은 다음 적 차례부터 나아간다
        if (++t.stage >= t.n) { await strike(t); if (X.checkEnd()) return true; }
      }
      return false;
    }
    // 전투 도중에 끼어드는 적 (가까이 다가왔거나, 전투 밖에 있다가 공격에 맞았을 때)
    function joinBattle(u) {
      const B = G.battle; if (!B || B.units.includes(u) || !u.alive) return;
      B.units.push(u); u.st = u.st || {}; X.givePassives(u); X.float(u, '합류!', '#ffb86b');
    }
    X.joinBattle = joinBattle;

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
        if (!X.walkable(nx, ny) || X.unitAt(nx, ny) || !CE.mapUtil.canCross(P, G.map, t.x, t.y, nx, ny)) break;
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
        if (inDuel() && (e.type === 'move' || e.type === 'push' || e.type === 'pull')) continue; // 카드 대전에는 자리 이동이 없다
        const n = c.val(e) * perCount(e, u, c), tg = targetsOf(e, u, c.cells);
        if (e.type === 'damage') { tg.forEach(t => { X.dealDamage(u, t, n, { element: c.element }); X.fire(u, 'attack', { other: t }); }); hitTraps(u, c.cells, n); }
        else if (e.type === 'heal') tg.forEach(t => X.heal(t, n));
        else if (e.type === 'block') tg.forEach(t => X.addBlock(t, n));
        else if (e.type === 'status') tg.forEach(t => X.addStatus(t, e.status, n));
        else if (e.type === 'draw') { if (u === G.player) X.drawCards(n); }
        else if (e.type === 'energy') { if (u === G.player && B) B.energy += n; }
        else if (e.type === 'mind') { if (u === G.player) X.addMind(n); } // 정신력 회복 (음수 수치면 잃는다)
        else if (e.type === 'move') { if (X.walkable(c.tx, c.ty) && !X.unitAt(c.tx, c.ty)) { u.x = c.tx; u.y = c.ty; X.fire(u, 'move'); X.stepOn(u); } }
        else if (e.type === 'push') tg.forEach(t => shove(u, t, n, 1));
        else if (e.type === 'pull') tg.forEach(t => shove(u, t, Math.min(n, Math.max(0, man(u, t) - 1)), -1));
        else if (e.type === 'trap') c.cells.forEach(p => X.placeTrap(e.trap, p[0], p[1], u, n)); // n 이 0이면 설치물에 적힌 수치를 쓴다
        else if (e.type === 'summon') c.cells.forEach(p => X.summon(e.char, p[0], p[1], u, n));
        else if (e.type === 'sacrifice') { // 범위 안의 내 소환수를 바친다. 뒤 효과에서 "바친 수마다"로 쓸 수 있다
          const inC = c.cells.map(p => X.unitAt(p[0], p[1])).filter(o => o && o.summoned && !X.hostile(u, o));
          inC.forEach(o => X.slay(o, '희생', u, { sacrificed: true }));
          c.sac = (c.sac || 0) + inC.length;
        }
        else if (e.type === 'cleanse') tg.forEach(t => { t.st = {}; X.float(t, '정화', '#bfe9ff'); });
        else X.emit('effect', { effect: e, n, targets: tg, src: u, ctx: c }); // 엔진이 모르는 효과(유혹 charm · 불빛 light …)는 전투 방식(modes.js)·스크립트가 맡는다
        if (u && !u.alive) return;
      }
    };

    /* ---------- 전투 진행 ---------- */
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = X.rand(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    X.startBattle = function () {
      const p = G.player;
      if (!X.opts.fast) { try { G.retry = JSON.parse(JSON.stringify(X.snapshot())); } catch (e) { G.retry = null; } } // 졌을 때 이 전투 직전으로 돌아갈 수 있게
      // 전투에 끼는 것: 주인공 가까이(battleRange 칸, 기본 6) 있는 캐릭터와, 그 적들 바로 곁(2칸)에 붙어 있는 적.
      // 화면 밖 멀리 있는 적까지 끼면 "다 잡았는데 전투가 안 끝나는" 것처럼 보이므로 끼우지 않는다 (다가오면 그때 합류한다)
      const BR = Number(S.battleRange) > 0 ? Number(S.battleRange) : 6;
      const hasFar = (u) => deckOf(u).some(e => (CE.byId(P.cards, e.card) || {}).far); // 화면 밖에서 쏘는 적은 멀리 있어도 낀다
      const parts = G.duel ? G.units.filter(u => u.alive && group(u) !== 'N') : G.units.filter(u => u.alive && group(u) !== 'N' && (u === p || u.follower || u.forceJoin || man(u, p) <= Math.max(BR, u.side === 'enemy' ? Number(u.def.aggro) || 4 : 0) || (u.side === 'enemy' && man(u, p) <= 16 && hasFar(u))));
      for (let grew = true; grew;) { grew = false; G.units.forEach(u => { if (u.alive && u.side === 'enemy' && !parts.includes(u) && parts.some(q => q.side === 'enemy' && man(q, u) <= 2)) { parts.push(u); grew = true; } }); }
      const B = G.battle = { duel: !!G.duel, tele: [], acted: false, moved: false, energyMax: 0, gain: null, units: parts, turn: 'player', round: 0, energy: 0, movePts: 0, draw: [], hand: [], discard: [], exhaust: [], sel: null, moveSet: null, played: 0,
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
      playerTurn();
      if (G.battle === B) { X.relicFire('battleStart'); refreshMove(); } // 첫 턴의 행동력·손패·방어가 정해진 뒤에 얹는다 (먼저 발동하면 덮어써져 효과가 없었다)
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
    // 이동 규칙이 only 면 카드를 쓴 턴에는 움직일 수 없다
    const canMove = (B) => B.movePts > 0 && !(moveRule() === 'only' && B.acted);
    function refreshMove() { const B = G.battle; if (B) B.moveSet = canMove(B) ? pathsFor(G.player, G.player.x, G.player.y, B.movePts) : new Map(); }
    X.refreshMove = refreshMove; X.moveRule = moveRule;
    function playerTurn() {
      const B = G.battle, p = G.player, bo = X.bonus();
      B.turn = 'player'; B.round++; B.sel = null; B.played = 0; B.itemsUsed = 0; B.bag = false; B.acted = false; B.moved = false;
      const stunned = tickStart(p);
      if (X.checkEnd()) return;
      const tk = tick();
      if (tk && B.round > 1) { // 걸음마다: 행동력은 다시 채워지지 않고, 걷거나 기다린 뒤에만 1 회복한다 (카드를 쓴 뒤에는 회복 없음)
        B.energyMax = (p.def.energy || 3) + bo.energy;
        B.energy = Math.min(B.energyMax, B.energy + (B.gain == null ? 1 : B.gain));
      } else B.energy = B.energyMax = (p.def.energy || 3) + bo.energy;
      B.gain = null;
      B.movePts = B.duel || X.stacks(p, 'root') > 0 ? 0 : tk ? stepOf(p) + bo.move : (p.def.move || 3) + bo.move;
      B.units.forEach(u => { u.skillN = 0; }); // 동료 연계 스킬: 턴마다 다시
      // 탐험 모드(rooms.js): 카드를 뽑지 않고 더 멀리 움직인다. 전투 모드로 돌아갈 수 있을 때까지 남은 턴이 줄어든다
      if (B.mode === 'explore') { if (B.modeLock > 0) B.modeLock--; if (B.movePts > 0) B.movePts += Math.max(0, Number(S.exploreMove) || 0); }
      else if (tk && B.round > 1) { // 손패를 다 쓰면 새로 뽑는다. 남은 카드가 모두 "지금 형편으로는 영영 낼 수 없는"(행동력 최대치보다 비싸거나 정신력이 모자란) 카드여도 버리고 새로 뽑는다 — 안 그러면 덱이 돌지 않아 전투가 막힌다
        const dead = (c) => CE.instCost(P, c) > B.energyMax || (Number(c.def.mind) || 0) > X.mind();
        if (B.hand.length && B.hand.every(dead)) { B.discard.push(...B.hand); B.hand = []; X.toast('낼 수 있는 카드가 없어 손패를 새로 뽑는다', '#8fd3ff'); }
        if (!B.hand.length) X.drawCards(X.rule('handSize', 5) + bo.hand);
      }
      else X.drawCards(Math.max(0, X.rule('handSize', 5) + bo.hand - B.hand.length));
      X.emit('turnStart', { unit: p, battle: B });
      X.relicFire('turnStart');
      if (X.checkEnd()) return;
      refreshMove(); X.refreshIntents();
      if (stunned) { X.toast('기절! 턴을 넘긴다'); B.gain = 0; X.endTurn(); }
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
        const tk = tick();
        if (!tk) { // 걸음마다 방식에서는 손패를 버리지 않는다
          const keep = B.hand.filter(c => CE.instKeywords(P, c).has('retain'));
          B.discard.push(...B.hand.filter(c => !keep.includes(c))); B.hand = keep;
        }
        tickEnd(G.player);
        if (X.checkEnd()) return;
        if (await structsTurn(B, true)) return; // 우리 편 포탑·토템
        for (const side of ['ally', 'enemy']) {
          for (const u of B.units.filter(u => u.side === side)) {
            if (!u.alive || G.battle !== B) continue;
            if (tk && side === 'enemy' && Number(TG.foeEvery) > 1 && B.round % Number(TG.foeEvery)) continue; // 적이 몇 걸음마다 한 번 행동하나
            await aiTurn(u);
            if (X.checkEnd()) return;
          }
        }
        if (await advanceFree(B)) return;        // 화면 밖 공격·포탑의 예고가 한 단계 나아간다
        if (await structsTurn(B, false)) return; // 상대·중립 포탑과 토템
        if (X.bossRound && await X.bossRound(B)) return;
        G.traps.slice().forEach(t => { if (t.def.turns > 0 && --t.turns <= 0) removeTrap(t); });
        // 전투 밖에 있던 적이 가까이 왔으면 끼어든다
        G.units.forEach(u => { if (u.alive && u.side === 'enemy' && !u.invul && !B.units.includes(u) && man(u, G.player) <= (Number(u.def.aggro) || 4)) joinBattle(u); });
        if (Number(S.maxRounds) > 0 && B.round >= Number(S.maxRounds) * (tk ? 5 : 1)) { G.battle = null; G.last = { rounds: B.round, hp: G.player.hp, stats: B.stats || {}, lost: true, timeout: true }; X.endGame(false); return; }
        again = G.battle === B;
      } catch (e) { X.fail('상대 차례', e); again = G.battle === B; // 스크립트·예고 fn 의 오류로 턴이 멈추지 않게: 남은 행동은 건너뛰고 내 턴으로 넘긴다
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
      // 카드로 세운 설치물: 남아 있는 것은 회수 확률을 굴려 덱으로 돌아온다 (전투에서 닳았으면 닳은 채로). 부서진 것은 돌아오지 않는다
      const back = [];
      G.traps.forEach(t => { if (!t.card) return; const ok = X.opts.fast || X.rand(1, 100) <= X.recoverChance(); if (ok) { keepWear(t); G.deck.push(t.card); } back.push(t.def.name + (ok ? ' ○' : ' ✕')); });
      if (back.length) X.toast('설치물 회수: ' + back.join(' · '), '#8fd3ff');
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
    // far(화면 밖 공격) 카드는 거리와 상관없이 어느 칸이든 겨눌 수 있다
    const farCells = (ux, uy) => { const out = []; for (let y = Math.max(0, uy - 7); y <= Math.min(G.map.h - 1, uy + 7); y++) for (let x = Math.max(0, ux - 11); x <= Math.min(G.map.w - 1, ux + 11); x++) out.push([x, y]); return out; };
    const reachCells = (def, ux, uy) => inDuel() ? duelCells(def, X.unitAt(ux, uy) || G.player) : def.far ? farCells(ux, uy) : reachOf(def).map(c => [ux + c[0], uy + c[1]]).filter(c => X.inMap(c[0], c[1]));
    const needsFree = (def) => (def.effects || []).some(e => e.type === 'move' || e.type === 'summon');
    function canTarget(def, u, tx, ty) {
      if (!needsFree(def)) return true;
      if (def.effects.some(e => e.type === 'summon')) return X.walkable(tx, ty) && !X.unitAt(tx, ty);
      return (tx === u.x && ty === u.y) || (X.walkable(tx, ty) && !X.unitAt(tx, ty));
    }
    X.reachCells = reachCells; X.canTarget = canTarget; // 카드 손맛(feel.js)이 조준할 때 쓴다
    // o.cells = 예고해 둔 칸 그대로 때릴 때 (적이 그 사이에 밀려났더라도 예고된 칸에 떨어진다)
    X.playCard = async function (u, inst, tx, ty, o) {
      const B = G.battle, def = inst.def, isP = u === G.player;
      const cost = CE.instCost(P, inst);
      const mcost = isP ? Number(def.mind) || 0 : 0;
      if (isP && B.energy < cost) { X.toast('행동력이 부족하다'); return false; }
      if (mcost > X.mind()) { X.toast('정신력이 부족하다'); return false; }
      if (!(o && o.cells) && !canTarget(def, u, tx, ty)) { X.toast('그곳에는 쓸 수 없다'); return false; }
      const ev = X.emit('beforeCardPlay', { unit: u, card: inst, def, x: tx, y: ty, cancel: null });
      if (ev.cancel) { if (isP) X.toast(ev.cancel, '#ff9a9a'); return false; }
      X.lock++;
      try {
        const isStruct = isP && S.consumeStructs !== false && def.effects.some(e => e.type === 'trap'), had = G.traps.slice(); // 설치 카드는 소모품: 설치물에 붙어 있다가 회수되면 돌아온다
        const pk = CE.primaryKey(def), combo = isP && def.combo && B.played > 0 && pk ? Number(def.combo) : 0;
        if (isP) {
          B.energy -= cost; X.addMind(-mcost); B.sel = null; B.acted = true;
          const i = B.hand.indexOf(inst); if (i >= 0) B.hand.splice(i, 1);
          if (!isStruct) (CE.instKeywords(P, inst).has('exhaust') ? B.exhaust : B.discard).push(inst);
          if (combo) X.float(u, '연계!', '#ffb86b');
          B.stats = B.stats || {}; (B.stats[def.id] = B.stats[def.id] || { n: 0 }).n++;
        } else if (!X.opts.fast) X.toast(u.name + ': ' + def.name, u.side === 'enemy' ? '#ffb3b3' : '#b3e5ff');
        X.sfx('card'); X.blog('▶ ' + u.name + ': ' + def.name);
        const cells = (o && o.cells) || areaOf(def, u.x, u.y, tx, ty, u.face);
        if (tx !== u.x || ty !== u.y) { u.face = Math.abs(tx - u.x) > Math.abs(ty - u.y) ? (tx > u.x ? 1 : 3) : (ty > u.y ? 2 : 0); u.bump = { t: X.now, d: u.face }; }
        if (def.type === 'attack') u.atkT = X.now;
        await X.wait(X.playEffect(def.effect, cells));
        const bonus = CE.instBonus(P, inst);
        if (combo) bonus[pk] = (bonus[pk] || 0) + combo;
        const val = (k) => CE.cardValue(def, k, bonus);
        const c = { src: u, tx, ty, cells, val: (e) => val(e.value), element: def.element || u.def.element || '' };
        X.runEffects(def.effects, c);
        if (isStruct) {
          const made = G.traps.filter(t => !had.includes(t));
          if (made.length) { const t = made[0], w = inst.wear; t.card = inst; if (w) { if (t.hp0 > 0 && w.hp > 0) t.hp = Math.min(t.hp0, w.hp); if (t.def.uses > 0 && w.uses > 0) t.uses = w.uses; } const di = G.deck.indexOf(inst); if (di >= 0) G.deck.splice(di, 1); }
          else B.discard.push(inst); // 놓을 자리가 없어 설치하지 못했으면 버린 더미로
        }
        (inst.ench || []).forEach(id => { const en = CE.byId(P.enchants, id); if (en && u.alive) X.runEffects(en.effects, { src: u, tx, ty, cells, val: (e) => Number(e.n) || 0, element: c.element }); });
        if (def.script && def.script.trim() && u.alive) {
          X.runCode('카드 스크립트 ' + def.name, def.script, { ctx: { card: inst, def, caster: u, x: tx, y: ty, cells, targets: cells.map(p => X.unitAt(p[0], p[1])).filter(Boolean), value: val }, api: X.api, game: G, log: X.log });
        }
        if (u.alive) X.fire(u, 'play');
        X.emit('cardPlayed', { unit: u, card: inst, def, x: tx, y: ty, cells });
        if (isP) X.relicFire('play');
        if (isP) B.played++;
        if (isP && u.alive && G.battle === B) await X.assist(def, tx, ty); // 동료가 연계 스킬로 거든다
        await X.wait(160);
      } finally { X.lock--; }
      if (isP && !X.checkEnd()) { if (tick() && !(o && o.noTick)) { B.gain = 0; X.endTurn(); } else { refreshMove(); X.refreshIntents(); } } // 걸음마다: 카드 한 장도 적이 한 번 행동한다
      return true;
    };
    X.walk = async function (u, steps) {
      for (const s of steps) {
        u.face = s.x > u.x ? 1 : s.x < u.x ? 3 : s.y > u.y ? 2 : 0;
        const px = u.x, py = u.y;
        u.x = s.x; u.y = s.y; X.sfx('step');
        if (X.bossStep) X.bossStep(u, px, py); // 웜의 마디가 머리를 따라온다
        X.fire(u, 'move'); if (u.alive) X.stepOn(u);
        await X.wait(95);
        if (!u.alive) break;
      }
    };

    /* ---------- 인공지능 ---------- */
    // 동료 연계: 주인공이 카드를 낸 직후, 연계 스킬을 가진 동료가 지금 선 자리에서 스킬을 쓴다 (턴당 정해 둔 횟수, 맞힐 상대가 있을 때만)
    X.assist = async function (pdef, tx, ty) {
      const B = G.battle, p = G.player;
      if (!B || B.assisting) return;
      B.assisting = true;
      try {
        for (const u of B.units.filter(o => o.alive && o !== p && group(o) === 'P' && o.def.skill)) {
          if (G.battle !== B || !p.alive) break;
          const sd = CE.byId(P.cards, u.def.skill);
          if (!sd || (u.def.skillOn && u.def.skillOn !== pdef.type) || (u.skillN || 0) >= (Number(u.def.skillPer) || 1) || X.stacks(u, 'stun') > 0) continue;
          let best = null;
          for (const c of (inDuel() ? relOf(sd, u, u.x, u.y, []) : reachOf(sd))) {
            const ax = u.x + c[0], ay = u.y + c[1];
            if (!X.inMap(ax, ay) || !canTarget(sd, u, ax, ay)) continue;
            let sc = score(u, sd, u.x, u.y, ax, ay);
            if (sc <= 0.5) continue;
            if (areaOf(sd, u.x, u.y, ax, ay, u.face).some(q => q[0] === tx && q[1] === ty)) sc += 2; // 주인공이 겨눈 곳을 함께 치는 쪽을 고른다
            if (!best || sc > best.s) best = { s: sc, ax, ay };
          }
          if (!best) continue;
          u.skillN = (u.skillN || 0) + 1;
          X.float(u, '연계!', '#ffb86b'); X.blog(u.name + ' 연계: ' + sd.name);
          await X.wait(120);
          await X.playCard(u, X.mkCard(sd), best.ax, best.ay);
        }
      } finally { B.assisting = false; }
    };
    function score(u, def, ux, uy, tx, ty, bonus) {
      const cells = areaOf(def, ux, uy, tx, ty, u.face);
      const others = cells.map(c => X.unitAt(c[0], c[1])).filter(t => t && t !== u && group(t) !== 'N');
      const foes = others.filter(t => X.hostile(u, t)), pals = others.filter(t => !X.hostile(u, t));
      const foeNear = (x, y, r) => G.units.some(t => t.alive && X.hostile(u, t) && Math.abs(t.x - x) + Math.abs(t.y - y) <= r);
      const focus = G.battle && group(u) === 'P' ? G.battle.focus : null;
      const el = def.element || u.def.element;
      let s = 0;
      for (const e of def.effects || []) {
        const n = CE.cardValue(def, e.value, bonus), tg = e.target || DEF_TARGET[e.type];
        if (e.type === 'damage') cells.forEach(c => { const st = X.trapAt(c[0], c[1]); if (st && st.hp0 > 0 && st.side !== 'none' && st.side !== group(u) && X.trapVisible(st)) s += solid(st) ? 2 : 0.3; });
        if (e.type === 'damage') { (tg === 'all' ? others : foes).forEach(t => { const d = n * X.elemMult(el, t.def.element); const v = d + (d >= t.hp + t.block ? 3 : 0) + (t === focus ? 4 : 0); s += X.hostile(u, t) ? v : -v; }); }
        else if (e.type === 'status') s += tg === 'self' ? (u.st[e.status] ? 0 : 1) : tg === 'summons' ? X.summonCount(u.side === 'enemy' ? 'enemy' : 'ally') : tg === 'allies' ? pals.length : foes.length * 2;
        else if (e.type === 'push' || e.type === 'pull') s += foes.length * 0.5;
        else if (e.type === 'heal') s += tg === 'self' ? Math.min(n, u.maxHp - u.hp) * 0.8 : (tg === 'summons' ? G.units.filter(t => t.alive && t.summoned && !X.hostile(u, t)) : pals).reduce((a, t) => a + Math.min(n, t.maxHp - t.hp) * 0.8, 0);
        else if (e.type === 'block') s += foeNear(ux, uy, 3) ? Math.min(n, 6) * 0.25 : 0.1;
        else if (e.type === 'trap') s += cells.some(c => X.walkable(c[0], c[1]) && !X.trapAt(c[0], c[1]) && !X.unitAt(c[0], c[1]) && foeNear(c[0], c[1], 3)) ? 1.2 : 0;
        else if (e.type === 'summon') s += X.summonCount(u.side === 'enemy' ? 'enemy' : 'ally') < (S.maxSummons || 3) ? 3 : 0;
        else if (e.type === 'draw') s += 0.6 * n;
        else if (e.type === 'energy') s += 0.8 * n;
        else s += Number(X.emit('scoreEffect', { effect: e, n, unit: u, foes, pals, score: 0 }).score) || 0; // 전투 방식의 효과(유혹·불빛)는 그 방식이 점수를 매긴다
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
      const reach = movePts > 0 && ai !== 'guard' ? pathsFor(u, u.x, u.y, movePts) : new Map([[u.x + ',' + u.y, { d: 0, p: null, x: u.x, y: u.y }]]);
      const dist = (n) => Math.min(...foes.map(f => Math.abs(n.x - f.x) + Math.abs(n.y - f.y)));
      const scared = (ai === 'flee' && u.hp * 2 <= u.maxHp) || !!(rule && rule.do === 'flee');
      const noCard = scared || !!(rule && rule.do === 'approach');
      const minScore = forced ? (forced.effects.some(e => e.type === 'damage') ? 0 : -1) : 0.5; // 규칙으로 고른 보조 카드는 점수가 낮아도 쓴다
      const danger = (n) => { const t = X.trapAt(n.x, n.y); return t && t.side !== group(u) && (!t.def.hidden || t.side === 'none') ? 3 : 0; };
      let best = null;
      if (!noCard) for (const node of reach.values()) for (const def of cards) {
        if ((def.cost || 0) > energy || def.effects.some(e => e.type === 'move')) continue;
        if (def.far && node.d) continue; // 화면 밖 공격은 제자리에서 쏜다
        for (const c of relOf(def, u, node.x, node.y, foes)) {
          const tx = node.x + c[0], ty = node.y + c[1];
          if (!X.inMap(tx, ty) || (needsFree(def) && (!X.walkable(tx, ty) || X.unitAt(tx, ty) || (tx === node.x && ty === node.y)))) continue;
          let s = score(u, def, node.x, node.y, tx, ty);
          if (s <= minScore) continue;
          if (prey && areaOf(def, node.x, node.y, tx, ty, u.face).some(c => c[0] === prey.x && c[1] === prey.y)) s += 5;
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
      if (stunned) { // 기절시키면 예고한 공격이 끊긴다. 턴이 끝났다는 알림은 그대로 낸다 — 기절한 주인공과 같다 (안 그러면 지형 방식의 불길 위에서 기절한 적만 타지 않는다)
        X.float(u, '기절', '#d7a8ff'); X.cancelTele(u, '공격 취소!');
        X.emit('turnEnd', { unit: u, battle: B, stunned: true }); if (u.alive) tickEnd(u);
        await X.wait(300); return;
      }
      X.emit('turnStart', { unit: u, battle: B });
      if (u.spawner) { if (X.spawnerTurn(u)) await X.wait(320); if (u.alive) { X.emit('turnEnd', { unit: u, battle: B }); tickEnd(u); } return; }
      const done = () => { if (u.alive && G.battle === B) { X.emit('turnEnd', { unit: u, battle: B }); tickEnd(u); } };
      // 보스 기믹(boss.js): 번지는 픽셀의 몸통 칸·웜의 마디는 스스로 움직이지 않고, 본체는 기믹 행동을 먼저 한다
      if (X.bossTurn && await X.bossTurn(u, B)) { done(); return; }
      // 예고해 둔 공격이 있으면 이번 차례는 그것을 이어 간다: 움직이지 않고 힘을 모으다가 마지막 단계에서 타격
      const mine = B.tele.find(t => t.src === u && !t.free);
      if (mine) {
        if (++mine.stage >= mine.n) await strike(mine);
        else { X.float(u, '힘을 모은다', '#ff8d8d'); await X.wait(140); }
        done(); await X.wait(100); return;
      }
      const tk = tick();
      let energy = u.def.energy || 2, movePts = B.duel ? 0 : tk ? stepOf(u) : (u.def.move == null ? 2 : u.def.move);
      for (let act2 = 0; act2 < (tk ? 1 : 3) && u.alive && G.player.alive && G.battle === B; act2++) {
        const pl = X.plan(u, energy, movePts);
        if (!pl) break;
        if (pl.rule && pl.rule.text && u.saidR !== B.round) { u.saidR = B.round; X.float(u, pl.rule.text, '#ffd75e'); X.blog(u.name + ': "' + pl.rule.text + '"'); if (!X.opts.fast) await X.wait(350); }
        if (pl.wait) break;
        const node = pl.node || pl.go;
        if (node.d) { await X.walk(u, X.pathTo(node)); movePts -= node.d; if (!u.alive) break; }
        if (!pl.def) { movePts = 0; continue; }
        energy -= pl.def.cost || 0;
        // 적의 공격은 바로 나가지 않고 맞을 칸을 먼저 예고한다 (아군·소환수와 방어·회복 같은 카드는 바로 쓴다)
        const N = u.side === 'enemy' && hostileCard(pl.def) ? stagesOf(pl.def) : 1;
        if (N > 1) {
          if (pl.tx !== u.x || pl.ty !== u.y) u.face = Math.abs(pl.tx - u.x) > Math.abs(pl.ty - u.y) ? (pl.tx > u.x ? 1 : 3) : (pl.ty > u.y ? 2 : 0);
          X.telegraph({ src: u, def: pl.def, tx: pl.tx, ty: pl.ty, cells: areaOf(pl.def, u.x, u.y, pl.tx, pl.ty, u.face), n: N, name: pl.def.name });
          const dark = !!(X.unitHidden && X.unitHidden(u)); // 전투 방식 "어둠"(modes.js): 가려진 적이 무엇을 준비하는지는 떠오르는 글자·전투 기록에도 나오지 않는다
          X.float(u, dark ? '…' : pl.def.name + ' 준비', '#ff8d8d'); X.blog(dark ? '어둠 속에서 무언가 움직인다' : u.name + ': ' + pl.def.name + ' 예고 (' + (N - 1) + '턴 뒤 타격)');
          await X.wait(240);
          break;
        }
        await X.playCard(u, X.mkCard(pl.def), pl.tx, pl.ty);
        if (G.battle !== B || !u.alive) break;
        if (aiOf(u) === 'ranged' && movePts > 0 && X.stacks(u, 'root') <= 0) { // 쏘고 나서 물러난다
          const foes = G.units.filter(t => t.alive && X.hostile(u, t));
          if (!foes.length) break;
          let far = null, fd = -1;
          for (const n of pathsFor(u, u.x, u.y, movePts).values()) { const d = Math.min(...foes.map(f => Math.abs(n.x - f.x) + Math.abs(n.y - f.y))); if (d > fd) { fd = d; far = n; } }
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
        // 표시하는 피해 = 실제 계산(dealDamage)과 같은 순서: 힘·공격 보정 → 주인공의 취약 → 속성 → 난이도 → 맵 배율
        const dmgOf = (def) => {
          const de = def && def.effects.find(e => e.type === 'damage'); if (!de) return 0;
          let v = CE.cardValue(def, de.value) + X.stacks(u, 'power') + (u.atk || 0) + X.stacks(G.player, 'vuln');
          v *= X.elemMult(def.element || u.def.element || '', G.player.def.element);
          if (X.diff()) v *= (Number(X.diff().dmg) || 100) / 100;
          if (Number(G.map.foeDmg) > 0) v *= Number(G.map.foeDmg) / 100;
          return Math.max(0, Math.round(X.emit('damagePreview', { source: u, target: G.player, amount: Math.max(0, Math.round(v)) }).amount));
        };
        const tl = B.tele.find(t => t.src === u && !t.free);
        if (tl) { u.intent = { def: tl.def, dmg: dmgOf(tl.def), tele: true, left: tl.n - tl.stage, cells: tl.cells }; continue; } // 이미 예고한 공격: 타격까지 남은 턴
        if (X.bossIntent && X.bossIntent(u)) continue;
        const pl = X.plan(u, u.def.energy || 2, B.duel ? 0 : tick() ? stepOf(u) : (u.def.move == null ? 2 : u.def.move));
        if (!pl || pl.wait) u.intent = {};
        else if (!pl.def) u.intent = { go: true };
        else {
          const de = pl.def.effects.find(e => e.type === 'damage');
          u.intent = { def: pl.def, dmg: de ? dmgOf(pl.def) : 0, cells: areaOf(pl.def, pl.node.x, pl.node.y, pl.tx, pl.ty, u.face) };
        }
      }
    };
    // 자동 전투: 주인공도 같은 방식으로 스스로 판단해서 움직인다 (자동 버튼, 밸런스 모의전에 쓴다)
    // 이동 규칙을 따른다: only/end 면 제자리에서 쓸 카드를 먼저 쓰고, 움직이면 그 턴은 끝난다. 곧 맞을 예고 칸 위에 있으면 비킨다.
    X.autoTurn = async function () {
      const B = G.battle, p = G.player;
      if (!B || B.turn !== 'player' || X.lock) return;
      if (B.mode === 'explore') { if (B.modeLock > 0 || !X.setMode('battle')) return X.endTurn(); } // 자동 전투는 전투 모드로 싸운다. 아직 못 돌아가면 턴만 넘긴다
      const rule = moveRule();
      const hot = (x, y) => B.tele.some(t => t.n - t.stage <= 1 && t.side !== 'P' && t.cells.some(c => c[0] === x && c[1] === y)); // 다음 적 차례에 맞는 칸
      const here = () => new Map([[p.x + ',' + p.y, { d: 0, p: null, x: p.x, y: p.y }]]);
      const go = async (node) => { X.lock++; B.movePts -= node.d; B.moved = true; await X.walk(p, X.pathTo(node)); X.lock--; };
      const foesNow = () => G.units.filter(t => t.alive && t.side === 'enemy' && !t.invul && B.units.includes(t));
      const safeSpot = (all, foes) => { let best = null, bd = 1e9; for (const n of all.values()) { if (!n.d || hot(n.x, n.y)) continue; const d = Math.min(...foes.map(f => Math.abs(n.x - f.x) + Math.abs(n.y - f.y))) + n.d * 0.01 + (X.trapAt(n.x, n.y) && X.trapAt(n.x, n.y).side !== 'P' ? 5 : 0); if (d < bd) { bd = d; best = n; } } return best; };
      let moved = false;
      for (let step = 0; step < 12 && !moved && G.battle === B && B.turn === 'player' && p.alive && (B.auto || X.opts.auto); step++) {
        const foes = foesNow();
        if (!foes.length) break;
        const all = canMove(B) ? pathsFor(p, p.x, p.y, B.movePts) : here();
        if ((rule === 'only' || rule === 'tick') && canMove(B) && hot(p.x, p.y)) { // 이동과 카드 중 하나만 고를 수 있으면, 맞기 직전에는 피하는 데 턴을 쓴다
          const s = safeSpot(all, foes);
          if (s) { await go(s); if (X.checkEnd()) return; moved = true; break; }
        }
        const reach = rule === 'free' ? all : here();
        let best = null;
        for (const node of reach.values()) for (const inst of B.hand) {
          const def = inst.def;
          if (CE.instCost(P, inst) > B.energy || def.effects.some(e => e.type === 'move')) continue;
          const bonus = CE.instBonus(P, inst);
          for (const c of relOf(def, p, node.x, node.y, foes)) {
            const tx = node.x + c[0], ty = node.y + c[1];
            if (!X.inMap(tx, ty) || (needsFree(def) && (!X.walkable(tx, ty) || X.unitAt(tx, ty) || (tx === node.x && ty === node.y)))) continue;
            const s = score(p, def, node.x, node.y, tx, ty, bonus) / Math.max(0.6, CE.instCost(P, inst)) - node.d * 0.02 - (X.trapAt(node.x, node.y) && X.trapAt(node.x, node.y).side !== 'P' ? 3 : 0) - (node.d && hot(node.x, node.y) ? 3 : 0);
            if (s > 0.45 && (!best || s > best.s)) best = { s, inst, node, tx, ty };
          }
        }
        if (!best) {
          if (canMove(B) && !B.hand.some(c => CE.instCost(P, c) <= B.energy && c.def.effects.some(e => e.type === 'block'))) { // 쓸 카드가 없으면 다가간다
            let to = null, bd = 1e9;
            for (const node of all.values()) { const d = Math.min(...foes.map(f => Math.abs(node.x - f.x) + Math.abs(node.y - f.y))) + node.d * 0.01 + (hot(node.x, node.y) ? 50 : 0); if (d < bd && d >= 1) { bd = d; to = node; } }
            if (to && to.d) { await go(to); if (X.checkEnd()) return; if (rule === 'free') { refreshMove(); X.refreshIntents(); continue; } moved = true; }
          }
          break;
        }
        if (best.node.d) { await go(best.node); if (X.checkEnd()) return; refreshMove(); }
        if (!(await X.playCard(p, best.inst, best.tx, best.ty, { noTick: true }))) break;
        if (!G.battle) return;
        if (rule === 'tick') { B.gain = 0; moved = true; break; } // 걸음마다: 카드 한 장 = 한 번
      }
      // 카드를 다 쓴 뒤에도 곧 맞을 칸 위에 서 있으면 비킨다 (이동이 가능한 규칙일 때)
      if (!moved && G.battle === B && B.turn === 'player' && p.alive && canMove(B) && hot(p.x, p.y)) {
        const s = safeSpot(pathsFor(p, p.x, p.y, B.movePts), foesNow().length ? foesNow() : [p]);
        if (s) { await go(s); if (X.checkEnd()) return; }
      }
      if (G.battle === B && B.turn === 'player' && (B.auto || X.opts.auto)) X.endTurn();
    };

    /* ---------- 전투 화면 ---------- */
    // 칸 강조. 칸마다 { tele(적 공격 예고), reach(카드를 쓸 수 있는 칸), area(맞는 범위), move(이동할 수 있는 칸), warn(예상 위험) } 를 모아 world.js 가 X.drawHi 로 그린다
    const edgeMask = (set, x, y) => (set.has(x + ',' + (y - 1)) ? 0 : 1) | (set.has((x + 1) + ',' + y) ? 0 : 2) | (set.has(x + ',' + (y + 1)) ? 0 : 4) | (set.has((x - 1) + ',' + y) ? 0 : 8);
    const keySet = (cells) => new Set(cells.map(c => c[0] + ',' + c[1]));
    // 지금 겨누고 있는 카드와 칸 (고른 카드, 또는 손패 위에 올려 둔 카드)
    function aiming() {
      const B = G.battle, p = G.player, t = mouse.tile;
      if (!B || B.turn !== 'player' || X.lock) return null;
      const soft = !B.sel, card = B.sel || (X.handHover && X.handHover());
      if (!card) return null;
      const rc = reachCells(card.def, p.x, p.y);
      let aim = t && !soft && rc.some(c => c[0] === t.x && c[1] === t.y) ? t : null;
      if (!aim && rc.length === 1) aim = { x: rc[0][0], y: rc[0][1] }; // 자신에게 쓰는 카드는 겨눌 곳이 하나뿐이다
      return { card, rc, soft, aim, area: aim ? areaOf(card.def, p.x, p.y, aim.x, aim.y, p.face).filter(c => X.inMap(c[0], c[1])) : null };
    }
    X.battleHi = function () {
      const B = G.battle, p = G.player, hi = {}, t = mouse.tile;
      if (!B) return hi;
      const cell = (k) => hi[k] || (hi[k] = {});
      // 1) 적 공격 예고: 언제나 보인다 (적 차례에도). 타격이 가까울수록 붉은 테두리가 짙어진다
      B.tele.forEach(tl => {
        if (tl.src && (!tl.src.alive || (X.unitHidden && X.unitHidden(tl.src)))) return; // 어둠 속 적의 예고는 보이지 않는다 (modes.js)
        const left = tl.n - tl.stage; // 타격까지 남은 적 차례 수
        tl.cells.forEach(c => { const o = cell(c[0] + ',' + c[1]); if (!o.tele || left < o.tele.left) o.tele = { left, stage: tl.stage, n: tl.n, kind: tl.kind || '', side: tl.side }; });
      });
      if (B.turn !== 'player' || X.lock) return hi;
      // 2) 카드 범위: 파란 테두리 = 쓸 수 있는 칸, 주황 = 지금 겨눈 곳에 쓰면 맞는 범위
      const A = aiming();
      if (A) {
        const set = keySet(A.rc);
        A.rc.forEach(c => { cell(c[0] + ',' + c[1]).reach = { ok: canTarget(A.card.def, p, c[0], c[1]), edges: edgeMask(set, c[0], c[1]), soft: A.soft }; });
        if (A.area) { const s2 = keySet(A.area); A.area.forEach(c => { cell(c[0] + ',' + c[1]).area = { edges: edgeMask(s2, c[0], c[1]), soft: A.soft }; }); }
        return hi;
      }
      if (B.moveSet) B.moveSet.forEach((n, k) => { if (n.d) cell(k).move = true; });
      const danger = (u) => { if (u && u.intent && u.intent.cells && !u.intent.tele) u.intent.cells.forEach(c => { cell(c[0] + ',' + c[1]).warn = true; }); };
      if (B.danger) B.units.forEach(u => { if (u.alive && u.side === 'enemy') danger(u); });
      else danger(t && X.unitAt(t.x, t.y));
      return hi;
    };
    const edge = (sx, sy, m, col, w) => { ctx.fillStyle = col; if (m & 1) ctx.fillRect(sx, sy, V.TW, w); if (m & 2) ctx.fillRect(sx + V.TW - w, sy, w, V.TH); if (m & 4) ctx.fillRect(sx, sy + V.TH - w, V.TW, w); if (m & 8) ctx.fillRect(sx, sy, w, V.TH); };
    // 칸 강조의 모양: 은은한 색 판(칸보다 한 점 안쪽) + 네 모서리의 꺾쇠. 범위의 바깥 둘레에는 가는 줄을 한 번 더 둘러 범위의 모양이 읽히게 한다
    const plate = (sx, sy, col) => { ctx.fillStyle = col; ctx.fillRect(sx + 1, sy + 1, V.TW - 2, V.TH - 2); };
    const brack = (sx, sy, col, len, lw) => { if (X.corners) X.corners(sx + 1, sy + 1, V.TW - 2, V.TH - 2, col, len, lw); else { ctx.strokeStyle = col; ctx.strokeRect(sx + 1.5, sy + 1.5, V.TW - 3, V.TH - 3); } };
    X.drawHi = function (c, sx, sy) {
      if (typeof c === 'string') { plate(sx, sy, c); return; }
      if (c.move) { plate(sx, sy, 'rgba(120,255,150,.17)'); brack(sx, sy, 'rgba(170,255,185,.8)', 4, 1); }
      if (c.warn) { plate(sx, sy, 'rgba(255,150,60,.26)'); brack(sx, sy, 'rgba(255,190,110,.75)', 4, 1); }
      if (c.reach) {
        const r = c.reach;
        plate(sx, sy, 'rgba(88,199,255,' + (r.ok ? (r.soft ? 0.12 : 0.22) : 0.06) + ')');
        edge(sx, sy, r.edges, r.soft ? 'rgba(88,199,255,.45)' : 'rgba(88,199,255,.8)', 1);
        if (r.ok) brack(sx, sy, r.soft ? 'rgba(150,220,255,.6)' : '#9fe0ff', 5, r.soft ? 1 : 2); // 쓸 수 있는 칸마다 꺾쇠
      }
      if (c.tele) {
        const tl = c.tele, k = tl.n > 2 ? Math.min(1, (tl.stage - 1) / (tl.n - 2)) : 1; // 0 = 막 예고됨(연한 붉은색) … 1 = 다음 적 차례에 타격(짙은 붉은색)
        const last = tl.left <= 1, pulse = last ? 0.5 + 0.5 * Math.sin(X.real / 130) : 0;
        const grow = tl.kind === 'grow', rgb = grow ? '190,110,255' : (Math.round(255 - 25 * k) + ',' + Math.round(150 - 125 * k) + ',' + Math.round(150 - 125 * k));
        plate(sx, sy, 'rgba(' + rgb + ',' + (0.08 + 0.2 * k + pulse * 0.12) + ')');
        edge(sx + 1, sy + 1, 15, 'rgba(' + rgb + ',' + (0.35 + 0.3 * k) + ')', 1);
        brack(sx, sy, 'rgba(' + rgb + ',' + (0.75 + 0.25 * Math.max(k, pulse)) + ')', 5 + Math.round(k * 2) + (last ? Math.round(pulse * 2) : 0), 1 + Math.round(k * 2)); // 타격이 가까울수록 꺾쇠가 굵고 길다
        T.draw(ctx, grow ? '+' : last ? '!' : String(tl.left), sx + V.TW - 5, sy + 3, { align: 'right', size: 10, color: last ? '#ffffff' : '#ffd0d0', shadow: '#000000' });
      }
      if (c.area) {
        plate(sx, sy, 'rgba(255,150,50,' + (c.area.soft ? 0.24 : 0.4) + ')');
        edge(sx, sy, c.area.edges, 'rgba(255,226,122,.85)', 1);
        brack(sx, sy, '#ffe27a', 6, 2);
        ctx.fillStyle = '#fff3c4'; ctx.fillRect(sx + V.TW / 2 - 3, sy + V.TH / 2 - 1, 6, 2); ctx.fillRect(sx + V.TW / 2 - 1, sy + V.TH / 2 - 3, 2, 6); // 맞는 칸마다 십자 표시
      }
    };
    // 겨눈 곳에 카드를 쓰면 누가 얼마나 맞는지 미리 계산한다 (실제 피해 계산과 같은 순서: 힘·공격 보정 → 취약 → 속성)
    function previewHits(A) {
      const p = G.player, def = A.card.def, bonus = CE.instBonus(P, A.card), out = new Map();
      (def.effects || []).forEach(e => {
        if (e.type !== 'damage') return;
        const n = CE.cardValue(def, e.value, bonus) * perCount(e, p, {});
        targetsOf(e, p, A.area).forEach(t => {
          if (t.invul) return;
          let v = n + X.stacks(p, 'power') + (p.atk || 0) + X.bonus().dmg + X.stacks(t, 'vuln');
          if (Number(S.heightBonus) > 0 && cellH(G.map, p.x, p.y) > cellH(G.map, t.x, t.y)) v += Number(S.heightBonus);
          v = Math.max(0, Math.round(v * X.elemMult(def.element || p.def.element || '', t.def.element)));
          v = Math.max(0, Math.round(X.emit('damagePreview', { source: p, target: t, amount: v }).amount)); // 전투 방식의 보정(지형 등)
          out.set(t, (out.get(t) || 0) + v);
        });
      });
      return out;
    }
    const scrOf = (x, y) => inDuel() && X.duelPos ? X.duelPos(x, y) : [x * V.TW - Math.round(G.cam.x), y * V.TH - Math.round(G.cam.y) - cellH(G.map, x, y) * HS];
    // 화면 밖에 있는 것을 가리키는 가장자리 화살표
    function edgeArrow(wx, wy, col, label, bottom) {
      const x = Math.max(12, Math.min(VW - 12, wx)), y = Math.max(52, Math.min(bottom, wy)), a = Math.atan2(wy - y, wx - x);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.fill();
      ctx.restore();
      if (label) T.draw(ctx, label, Math.max(26, Math.min(VW - 26, x - Math.cos(a) * 16)), Math.max(54, y - Math.sin(a) * 14 - 6), { align: 'center', size: 10, color: col, shadow: '#000000' });
    }
    const battleItems = () => Object.keys(G.items).map(id => CE.byId(P.items, id)).filter(it => it && (it.kind === 'heal' || it.kind === 'code'));
    function battleHud() {
      const p = G.player, B = G.battle;
      const hh = X.handH(), hw = X.handW(), hs = X.cs('hand'), hy = VH - hh - 6, mine = B.turn === 'player' && !X.lock;
      const foesLeft = B.units.filter(u => u.alive && u.side === 'enemy' && !u.invul);
      // 카드 대전: 누를 수 있는 자리(카드의 대상 / 적 / 지형 방식이면 옮겨 갈 빈 자리)를 단추처럼 등록한다 → 방향키로 자리를 고르고 Enter 로 누를 수 있다 (core.js 의 단추 고르기).
      // 맨 먼저 등록하므로 다른 단추·손패보다 뒤에 있고, 마우스로 누르면 예전과 똑같이 마우스가 가리킨 자리를 누른 것이 된다
      if (B.duel && mine && !B.auto && !G.dialog && X.duelSlot) {
        const tr = X.modeOn && X.modeOn('terrain');
        const cells = B.sel ? reachCells(B.sel.def, p.x, p.y) : foesLeft.map(u => [u.x, u.y]).concat(tr && !tr.off && X.duelFree ? X.duelFree('P') : []);
        cells.slice().sort((a, b) => (a[1] - b[1]) || (b[0] - a[0])).forEach(c => {
          const s = X.duelSlot(c[0], c[1]); if (!s) return;
          X.zone(s.x, s.y, s.w, s.h, () => {
            if (G.dialog) return;
            // 키보드로 골랐으면(고른 단추의 한가운데에 표시가 놓인다 — core.js) 그 자리, 마우스로 눌렀으면 예전처럼 마우스가 가리킨 자리 (세 줄 배치에서는 자리가 겹쳐 보인다)
            const byKey = mouse.x === s.x + s.w / 2 && mouse.y === s.y + s.h / 2, hk = !byKey && X.tileHook ? X.tileHook(mouse.x, mouse.y) : null;
            X.scenes.battle.click(hk || { x: c[0], y: c[1] });
          });
        });
      }
      // 왼쪽 위 (판·아이콘·구슬의 모양은 skin.js): 상태 판(체력·턴·남은 적) → 안내 판(느낌표 + 지금의 규칙) → 전투 방식 판. 맵 전투는 글로, 카드 대전은 아이콘으로 적는다
      X.panel(4, 4, 170, 18);
      if (B.duel) X.iconLine([{ icon: 'ic_heart' }, { t: p.hp + '/' + p.maxHp }, p.block ? { t: '  ' } : null, p.block ? { icon: 'ic_shield' } : null, p.block ? { t: String(p.block), color: '#8fd3ff' } : null, { t: '   ' }, { icon: 'ic_turn' }, { t: B.round + '턴', color: '#c8cce0' }, { t: '   ' }, { icon: 'ic_foe' }, { t: '남은 적 ' + foesLeft.length, color: '#ffb3b3' }], 10, 7, { fitW: 158 });
      else T.draw(ctx, [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, p.block ? { t: '  방어 ' + p.block, color: '#8fd3ff' } : null, { t: '   ' + B.round + '턴', color: '#c8cce0' }, { t: '   남은 적 ' + foesLeft.length, color: '#ffb3b3' }], 10, 7, { fitW: 158 });
      X.panel(4, 26, 170, 18);
      X.icon('ic_alert', 10, 30);
      const rule = moveRule(), mv = canMove(B);
      if (B.duel) T.draw(ctx, [{ t: '카드 대전', color: '#ffd75e' }, { t: rule === 'tick' ? '  카드마다 상대도 행동 · 기다리면 행동력 +1' : '  턴제 · 다 냈으면 턴 종료', color: '#c8cce0' }], 20, 29, { fitW: 148 });
      else T.draw(ctx, [{ t: '이동 ' + (mv ? B.movePts + '칸' : '불가'), color: mv ? '#8dffaa' : '#8e94ab' }, { t: rule === 'free' ? '' : rule === 'tick' ? '  걸음마다 적도 움직인다 · 걸으면 행동력 +1' : !mv && B.acted && rule === 'only' ? '  카드를 쓴 턴' : '  이동하면 턴이 끝난다', color: '#c8cce0' }], 20, 29, { fitW: 148 });
      // 전투 방식(modes.js)이 알려 주는 값: 불빛·지형·속삭임까지 남은 턴
      const chips = X.modes && X.modes().length ? X.modeHud() : [];
      if (chips.length) { X.panel(4, 48, 170, 18); T.draw(ctx, chips.map((c, i) => [{ t: (i ? '  ' : '') + c.label + ' ', color: c.color || '#ffd75e' }, { t: String(c.value), color: '#ffffff' }]).reduce((a, b) => a.concat(b), []), 10, 51, { fitW: 158 }); }
      // 왼쪽 아래: 행동력 구슬(카드 대전은 육각 보석) "남은 행동력/전체 행동력", 그 위에 정신력 구슬
      {
        const ex = 26, ey = Math.min(VH - 36, hy + hh / 2 - 4), has = B.energy > 0;
        X.orb(B.duel ? 'gem_energy' : 'orb_energy', ex, ey, B.energy + '/' + Math.max(B.energyMax || 0, 0), { empty: !has, label: '행동력', labelColor: '#8fd3ff' });
        const mMax = X.mindMax(), mNow = X.mind();
        if (mMax > 0) X.orb('orb_mind', ex, ey - (B.duel ? 42 : 40), mNow + '/' + mMax, { empty: mNow <= 0, label: '정신력', labelColor: '#d7a8ff', above: true }); // 정신력: 정신력을 쓰는 카드가 있는 게임에서만 의미가 있다. 행동력 위에 작게
      }
      // 화면 밖에 있는 적과, 화면 밖에 떨어질 공격 예고를 가장자리 화살표로 알려 준다
      const inView = (s) => s[0] > -V.TW && s[0] < VW && s[1] > 30 && s[1] < hy - 20;
      foesLeft.forEach(u => { const s = scrOf(u.x, u.y); if (!inView(s)) edgeArrow(s[0] + V.TW / 2, s[1] + V.TH / 2, '#ff8d8d', u.name, hy - 30); });
      B.tele.forEach(tl => { if (tl.src && X.unitHidden && X.unitHidden(tl.src)) return; const c = tl.cells[0], s = scrOf(c[0], c[1]); if (!inView(s)) edgeArrow(s[0] + V.TW / 2, s[1] + V.TH / 2, '#ffd75e', '⚠ ' + (tl.n - tl.stage) + '턴', hy - 30); });
      // 겨눈 카드가 줄 피해를 맞는 캐릭터 위에 미리 보여 준다
      const A = aiming();
      if (A && A.area && !A.soft) previewHits(A).forEach((v, u) => {
        // 전투 방식 "어둠"(modes.js): 가려진 적은 체력·방어를 모르므로 "처치!"나 방어 수치를 알려 주지 않고, 어둠 속 대상은 빗나갈 수 있으니 물음표를 붙인다
        const dm = X.modeOn && X.modeOn('dark'), hid = !!(X.unitHidden && X.unitHidden(u)), dark = !!(dm && Number(dm.miss) > 0 && !X.lightAt(u.x, u.y));
        const s = scrOf(u.x, u.y), kill = !hid && v >= u.hp + u.block, txt = hid ? '-' + v + ' ?' : (kill ? '처치!' : '-' + Math.max(0, v - u.block) + (u.block ? ' (방어 ' + Math.min(u.block, v) + ')' : '')) + (dark ? ' ?' : '');
        const w = T.measure(txt, { size: 11 }).w + 8;
        X.panel(s[0] + V.TW / 2 - w / 2, s[1] - 50, w, 15, kill ? 'rgba(120,20,20,.92)' : 'rgba(20,12,12,.9)');
        T.draw(ctx, txt, s[0] + V.TW / 2, s[1] - 49, { align: 'center', size: 11, color: kill ? '#ffe27a' : '#ff9a9a' });
      });
      // 오른쪽 버튼 줄
      // 큰 단추 하나(기다리기/턴 종료)와 "메뉴" 하나만 늘 보이고, 나머지는 메뉴 안에 넣어 맵을 가리지 않는다. 지금 할 수 있는 일(덫 해제·설치물 회수)만 따로 뜬다
      let by = hy - 26;
      const tk = tick();
      X.button(VW - 84, by, 78, 20, mine ? (tk ? '기다리기 (E)' : '턴 종료 (E)') : '상대 차례…', X.endTurn, { off: !mine, icon: 'ic_hourglass', kind: 'gold' }); by -= 21;
      const small = (label, fn, o) => { X.button(VW - 84, by, 78, 17, label, fn, o); by -= 19; };
      small(B.menu ? '메뉴 닫기' : '메뉴 (M)', () => { B.menu = !B.menu; }, { on: B.menu, color: '#c8cce0', icon: 'ic_gear', kind: 'gray' });
      const its = battleItems(), left = (S.battleItems == null ? 1 : Number(S.battleItems)) - B.itemsUsed;
      const dis = X.disarmable(), ret = X.retrievable();
      if (dis.length) small('덫 해제 (1)', () => X.disarm(dis[0]), { off: !mine || B.energy < 1, color: '#ffb86b', icon: 'ic_energy' });
      if (ret.length) small('회수 ' + X.recoverChance() + '% (1)', () => X.retrieve(ret[0]), { off: !mine || B.energy < 1, color: '#7dff8a', icon: 'ic_energy' });
      if (X.modeActions) X.modeActions().forEach(a => small(a.label, a.run, { off: !mine || !a.enabled, on: !!a.on, color: a.color })); // 전투 방식이 더하는 단추 (매수 등)
      if (B.auto) small('자동 끄기', () => { B.auto = false; }, { on: true, color: '#8fd3ff', icon: 'ic_auto' });
      if (B.menu) {
        const rows = [];
        if (X.modeOn && X.modeOn()) rows.push([B.mode === 'explore' ? (B.modeLock > 0 ? '전투 모드 ' + B.modeLock + '턴 뒤' : '전투 모드로 (F)') : '탐험 모드로 (F)', () => X.setMode(B.mode === 'explore' ? 'battle' : 'explore'), { off: !mine || (B.mode === 'explore' && B.modeLock > 0), on: B.mode === 'explore', color: '#8fd3ff', icon: 'ic_move' }]);
        rows.push(['예상 위험 보기 (Q)', () => { B.danger = !B.danger; }, { on: B.danger, color: '#ff9a5a', icon: 'ic_eye' }]);
        rows.push(['전투 기록', () => { B.showLog = !B.showLog; }, { on: B.showLog, color: '#c8cce0', icon: 'ic_log' }]);
        if (its.length && Number(S.battleItems) !== 0) rows.push(['가방 (' + Math.max(0, left) + ')', () => { B.bag = !B.bag; B.menu = false; }, { off: !mine || left <= 0, color: '#7dff8a', icon: 'ic_bag' }]);
        if (B.redraws > 0) rows.push(['손패 다시 뽑기 (' + B.redraws + ') (R)', () => { X.redraw(); B.menu = false; }, { off: !mine, color: '#c8cce0', icon: 'ic_deck' }]);
        if (X.autoOk()) rows.push([B.auto ? '자동 전투 끄기' : '자동 전투', () => { B.auto = !B.auto; B.menu = false; if (B.auto) X.autoTurn(); }, { on: B.auto, color: '#8fd3ff', icon: 'ic_auto' }]);
        const mw = 128, mx = VW - 88 - mw, my = hy - 10 - rows.length * 20;
        X.panel(mx - 5, my - 5, mw + 10, rows.length * 20 + 7);
        rows.forEach((r, i) => X.button(mx, my + i * 20, mw, 17, r[0], r[1], r[2]));
      }
      // 오른쪽 위: 더미 판 "뽑을 · 버린 (· 소멸)", 오른쪽 아래: 더미 상자 둘 (모양은 skin.js 의 X.pile)
      {
        const pt = [{ icon: 'ic_deck' }, { t: '뽑을 ' + B.draw.length, color: '#dfe4f6' }, { t: '   ' }, { icon: 'ic_discard' }, { t: '버린 ' + B.discard.length, color: '#dfe4f6' }, B.exhaust.length ? { t: ' · 소멸 ' + B.exhaust.length, color: '#aab0c8' } : null], pw = X.iconLine(pt, 0, 0, { dry: true }) + 13;
        X.panel(VW - 4 - pw, 4, pw, 18); X.iconLine(pt, VW - pw + 2, 7);
        if (!(S.feel.on !== false && X.drawHand)) { X.pile('pile_draw', VW - 77, VH - 50, B.draw.length, '뽑을'); X.pile('pile_discard', VW - 39, VH - 50, B.discard.length, '버린'); } // 카드 손맛이 켜져 있으면 feel.js 가 같은 자리에 그린다 (카드가 날아드는 곳)
      }
      // 순서대로(또는 싼 카드부터) 나오는 캐릭터는 다음에 나올 카드가 정해져 있으므로 미리 보여 준다
      let ny = 27;
      if (B.drawRule && B.drawRule !== 'shuffle' && B.draw.length) { T.draw(ctx, '다음: ' + B.draw.slice(-3).reverse().map(c => c.def.name).join(' → '), VW - 8, ny, { color: '#8fd3ff', align: 'right', shadow: '#000000' }); ny += 14; }
      if (B.focus && B.focus.alive) { const ft = '집중 공격: ' + B.focus.name; X.icon('ic_sword', VW - 8 - T.measure(ft, {}).w - 12, ny + 2); T.draw(ctx, ft, VW - 8, ny, { color: '#ff8d8d', align: 'right', shadow: '#000000' }); }
      // 손패 (카드 손맛이 켜져 있으면 feel.js 가 그린다)
      let hover = -1;
      if (S.feel.on !== false && X.drawHand) { X.drawHand(mine); hover = X.handBusy() ? 0 : -1; }
      else {
        const n = B.hand.length, gap = Math.min(hw + 6, (VW - 150 - hw) / Math.max(1, n - 1));
        const x0 = Math.round((VW - 90 - (gap * (n - 1) + hw)) / 2) + 22;
        if (!G.dialog && !B.bag) for (let i = 0; i < n; i++) { const x = x0 + i * gap; if (mouse.y >= hy - 12 && mouse.x >= x && mouse.x < x + (i === n - 1 ? hw : gap)) hover = i; }
        const one = (i) => {
          const c = B.hand[i], x = x0 + i * gap, up = (i === hover || B.sel === c) ? 14 : 0;
          X.card(c.def, x, hy - up, { inst: c, now: X.now, selected: B.sel === c, disabled: !mine || B.energy < CE.instCost(P, c) }, hs);
          X.zone(x, hy - up, i === n - 1 ? hw : gap, hh + up, () => { if (mine && !B.auto) { B.sel = B.sel === c ? null : c; X.sfx('click'); } });
        };
        for (let i = 0; i < n; i++) if (i !== hover) one(i);
        if (hover >= 0) { one(hover); X.cardTip(B.hand[hover].def, B.hand[hover], x0 + hover * gap - 60, hy - 20); }
        if (B.sel && mine) T.draw(ctx, '파란 테두리 = 쓸 수 있는 칸 · 주황 = 맞는 범위 · 취소: 우클릭/Esc', VW / 2, 50, { color: '#ffffff', align: 'center', shadow: '#000000' });
      }
      if (B.mode === 'explore' && (X.exploreHud || X.modeHud)) (X.exploreHud || X.modeHud)(); // 탐험 모드: 손패 자리에 안내 (rooms.js — modes.js 가 있으면 X.modeHud 는 전투 방식의 것이고, 이것은 X.exploreHud 로 옮겨진다)
      // 적 위에 마우스를 올리면 이름과 예고
      const t = mouse.tile, hu = t && mouse.y < hy - 14 && X.unitAt(t.x, t.y);
      B.tipBox = null; // 이 프레임에 그린 캐릭터 설명 쪽지의 자리 — 전투 방식의 지형 쪽지(modes.js)가 겹치지 않게 피해 간다
      if (hu && hu !== p && !B.sel && hover < 0 && !B.bag) {
        const it = hu.intent, line = hu.side === 'enemy' && it ? (it.stun ? '기절해 있다' : it.tele ? '예고한 공격: ' + (it.def ? it.def.name : '') + (it.dmg ? ' (' + it.dmg + ' 피해)' : '') + ' — ' + (it.left <= 1 ? '다음 적 차례에 타격!' : it.left + '턴 뒤 타격') : it.def ? '다음 행동: ' + it.def.name + (it.dmg ? ' (' + it.dmg + ' 피해)' : '') + (TG.on && hostileCard(it.def) && stagesOf(it.def) > 1 ? ' 예고' : '') : it.go ? '다음 행동: 다가온다' : '다음 행동: 지켜본다') : '';
        const sts = Object.keys(hu.st).map(id => { const d = CE.byId(P.statuses, id); return d ? d.name + ' ' + hu.st[id] : ''; }).filter(Boolean).join(', ');
        const el = CE.byId(P.elements, hu.def.element);
        const hid = X.unitHidden && X.unitHidden(hu); // 어둠 속의 적: 체력과 다음 행동을 알 수 없다
        const txt = hid ? hu.name + '  HP ?\n어둠 속이라 잘 보이지 않는다' + (!hu.invul ? '\n(눌러서 집중 공격 지정)' : '') : hu.name + (el ? ' [' + el.name + ']' : '') + '  HP ' + hu.hp + '/' + hu.maxHp + (hu.block ? '  방어 ' + hu.block : '') + (line ? '\n' + line : '') + (sts ? '\n' + sts : '') + (hu.side === 'enemy' && !hu.invul ? '\n(눌러서 집중 공격 지정)' : '') + (hu.spawner ? '\n' + X.spawnerInfo(hu) : '');
        const m = T.measure(txt, { maxW: 240 });
        const tb = G.duel && G.duel.def.view === 'table', px = tb ? 4 : 180, py = tb ? 70 : 4; // 탁자 화면: 판주 얼굴을 가리지 않게 왼쪽에
        X.panel(px, py, m.w + 12, m.h + 6); T.draw(ctx, txt, px + 6, py + 4, { maxW: 240 });
        B.tipBox = { x: px, y: py, w: m.w + 12, h: m.h + 6 };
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
      if (X.modeOverlay) X.modeOverlay(); // 전투 방식의 안내와 속삭임 창 (modes.js) — 맨 위에 그린다
    }
    X.scenes.battle = {
      music: () => S.battleBgm || G.map.bgm || S.fieldBgm,
      draw() {
        const B = G.battle;
        // 안전장치: 어떤 경로로든 적이 모두 쓰러졌는데 전투가 남아 있으면 여기서 끝낸다
        if (B && B.turn === 'player' && !X.lock && X.checkEnd()) return;
        if (B && B.duel && X.duelDraw) X.duelDraw(); else X.drawWorld(VH - Math.max(110, X.handH() - 6)); // 카드 대전은 맵 대신 마주 선 모습을 그린다 (duel.js)
        if (G.battle) battleHud();
      },
      cancel() { if (G.battle) { G.battle.sel = null; G.battle.bag = false; } },
      click(t) {
        const B = G.battle, p = G.player;
        if (!t || X.lock || B.turn !== 'player' || B.auto) return;
        if (B.mode === 'explore') { // 탐험 모드: 옆 칸의 기믹(레버·상자·사람)을 누르거나 걷는다. 걷다가 열린 문 위에 서면 방을 나간다 (rooms.js)
          const nu = X.unitAt(t.x, t.y);
          if (nu && group(nu) === 'N') { if (Math.abs(nu.x - p.x) + Math.abs(nu.y - p.y) === 1) X.runEvent(nu); else X.toast('바로 옆 칸까지 가서 눌러야 한다'); return; }
          const nd = B.moveSet && B.moveSet.get(t.x + ',' + t.y);
          if (nd && nd.d) { B.moved = true; X.exploreWalk(nd); }
          return;
        }
        if (B.sel) {
          if (reachCells(B.sel.def, p.x, p.y).some(c => c[0] === t.x && c[1] === t.y)) X.playCard(p, B.sel, t.x, t.y);
          else B.sel = null;
          return;
        }
        if (X.emit('battleClick', { tile: t, battle: B, done: false }).done) return; // 전투 방식이 가로채는 누르기 (자리 옮기기·매수할 적 고르기)
        const u = X.unitAt(t.x, t.y);
        if (u && group(u) === 'N' && X.modeOn && X.modeOn()) { X.toast('기믹은 탐험 모드(F)에서만 건드릴 수 있다', '#8fd3ff'); return; }
        if (u && u.side === 'enemy' && !u.invul) { B.focus = B.focus === u ? null : u; X.sfx('click'); return; } // 아군·소환수가 먼저 노릴 적
        const node = B.moveSet && B.moveSet.get(t.x + ',' + t.y);
        if (node && node.d) {
          X.lock++; B.movePts -= node.d; B.moved = true;
          // 이동 규칙(only·end): 이동도 한 턴이다 — 걸음을 마치면 턴이 넘어간다
          X.walk(p, X.pathTo(node)).then(() => { X.lock--; if (X.checkEnd()) return; if (moveRule() !== 'free') X.endTurn(); else { refreshMove(); X.refreshIntents(); } });
        }
      },
      key(k) {
        const B = G.battle;
        if (!B || B.turn !== 'player' || X.lock) return;
        if (k === 'e' || k === 'E' || (k === ' ' && tick())) X.endTurn();
        else if (k === 'm' || k === 'M') B.menu = !B.menu;
        else if (k === 'q' || k === 'Q') B.danger = !B.danger;
        else if ((k === 'f' || k === 'F') && X.setMode) X.setMode(B.mode === 'explore' ? 'battle' : 'explore');
        else if (k === 'r' || k === 'R') X.redraw();
        else if (k === 'Escape') { B.sel = null; B.bag = false; B.menu = false; }
        else if (/^[1-9]$/.test(k) && B.hand[k - 1] && !B.auto) B.sel = B.sel === B.hand[k - 1] ? null : B.hand[k - 1];
        else if (k === 'Tab' && !B.auto && B.mode !== 'explore') { // 집중 대상을 차례로 돌린다 (적을 누르는 것과 같다 — 마지막 다음은 "없음")
          const es = B.units.filter(u => u.alive && u.side === 'enemy' && !u.invul), i = es.indexOf(B.focus);
          B.focus = i + 1 < es.length ? es[i + 1] : null; X.sfx('click');
        }
        else if (k === 'Enter' && B.duel && B.sel && !B.auto) { // 카드 대전: 고른 카드를 집중 대상에게(쓸 수 있는 자리가 하나뿐이면 그 자리에) 낸다
          const rc = reachCells(B.sel.def, G.player.x, G.player.y), f = B.focus && B.focus.alive ? rc.find(c => c[0] === B.focus.x && c[1] === B.focus.y) : null, c = f || (rc.length === 1 ? rc[0] : null);
          if (c) X.playCard(G.player, B.sel, c[0], c[1]); else X.toast('방향키로 대상을 고르고 Enter (Tab: 집중 대상)', '#8fd3ff');
        }
        else {
          // 방향키·WASD: 옆 칸으로 한 걸음 (칸을 누른 것과 같다). 카드를 골라 둔 동안에는 그 방향 옆 칸에 카드를 쓴다
          const dir = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
          if (!dir || B.auto || B.menu || B.bag || B.duel) return;
          const t = { x: G.player.x + dir[0], y: G.player.y + dir[1] }, u = X.unitAt(t.x, t.y);
          if (!B.sel && u && u.side === 'enemy') return; // 적이 선 칸으로는 걷지 않는다 (집중 대상이 바뀌는 일도 없게)
          X.scenes.battle.click(t);
        }
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
