/* 게임 런타임 — 보스 기믹: 번지는 픽셀(한 칸짜리 몬스터가 옆 칸으로 점점 퍼진다), 웜(머리를 따라오는 긴 몸통, 땅속에서 솟구치기)
   캐릭터의 gimmick 값으로 켠다. 전투 규칙(battle.js)이 정해진 자리에서 X.bossTurn / bossHit / bossStep / bossDied / bossRound / bossIntent 를 부른다.
   캐릭터 값:
     gimmick: 'creep' — gEvery(몇 턴마다 번지나, 기본 1) · gMax(조각 최대 수, 기본 12) · gHp(조각 체력, 0이면 본체의 1/5) · gDmg(번질 칸에 누가 서 있으면 주는 피해, 기본 3)
     gimmick: 'worm'  — gLen(마디 수, 기본 4) · gSeg(마디가 맞으면 본체가 받는 피해 %, 기본 50) · gBurrow(몇 턴마다 솟구치나, 0이면 안 함) · gDmg(솟구치기 피해, 기본 6) */
(function (g) {
  'use strict';
  const CE = g.CE;
  CE.GIMMICKS = { '': '없음', creep: '번지는 픽셀 (옆 칸으로 점점 퍼진다)', worm: '웜 (긴 몸통이 머리를 따라온다)' };

  CE.parts.push(function (X) {
    const { G, S } = X;
    const DIRS = CE.DIRS;
    const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    const num = (v, d) => (Number(v) > 0 ? Number(v) : d);
    const free = (x, y) => X.walkable(x, y) && !X.unitAt(x, y);
    const foesOf = (u) => G.units.filter(t => t.alive && X.hostile(u, t));
    const teleOn = () => !S.telegraph || S.telegraph.on !== false;

    // 본체에 딸린 몸(조각·마디) 하나를 만든다. 스스로 걷지 않고, 쓰러져도 보상이 없다
    function part(head, x, y, name) {
      const B = G.battle, c = X.mkUnit(head.def, x, y, 'enemy');
      c.name = head.name + ' ' + name; c.fixed = true; c.gold = 0; c.exp = 0; c.st = {}; c.aiOver = 'guard'; c.spawnT = X.now; c.face = head.face;
      G.units.push(c);
      if (B && !B.units.includes(c)) B.units.push(c);
      return c;
    }
    function init(u) {
      const k = u.def.gimmick;
      if (u.gi || u.cellOf || u.segOf || !k || !CE.GIMMICKS[k]) return;
      u.gi = { kind: k, parts: [], t: 0 };
      if (k === 'creep') { u.fixed = true; u.aiOver = 'guard'; } // 본체는 제자리에서 닿는 상대만 공격한다
      if (k === 'worm') {
        let px = u.x, py = u.y;
        for (let i = 0; i < num(u.def.gLen, 4); i++) {
          const d = DIRS.map(v => [px + v[0], py + v[1]]).find(c => free(c[0], c[1]));
          if (!d) break;
          const s = part(u, d[0], d[1], '마디'); s.segOf = u; s.hp = u.hp; s.maxHp = u.maxHp;
          u.gi.parts.push(s); px = d[0]; py = d[1];
        }
      }
    }
    const alive = (u) => (u.gi.parts = u.gi.parts.filter(c => c.alive));
    const sync = (u) => u.gi.parts.forEach(s => { if (s.segOf) { s.hp = Math.max(1, u.hp); s.maxHp = u.maxHp; } });

    /* ---------- 번지는 픽셀 ---------- */
    // 본체나 조각의 옆 칸 가운데 상대에게 가장 가까운 칸으로 번진다. 먼저 보라색으로 예고하고, 다음 적 차례에 그 칸이 조각이 된다.
    function creepGrow(u) {
      const B = G.battle, body = [u].concat(alive(u)), foes = foesOf(u);
      if (!B || body.length - 1 >= num(u.def.gMax, 12)) return;
      const pending = B.tele.filter(t => t.src === u && t.kind === 'grow').map(t => t.cells[0][0] + ',' + t.cells[0][1]);
      const cand = new Map();
      body.forEach(b => DIRS.forEach(v => {
        const x = b.x + v[0], y = b.y + v[1], k = x + ',' + y, o = X.unitAt(x, y);
        if (!X.walkable(x, y) || pending.includes(k) || (o && !X.hostile(u, o))) return;
        cand.set(k, { x, y, d: foes.length ? Math.min(...foes.map(f => Math.abs(f.x - x) + Math.abs(f.y - y))) : 0 });
      }));
      const all = [...cand.values()].sort((a, b) => a.d - b.d || Math.random() - 0.5);
      const empty = all.filter(c => !X.unitAt(c.x, c.y));
      const n = Math.min(3, 1 + Math.floor((body.length - 1) / 4), num(u.def.gMax, 12) - (body.length - 1), empty.length); // 커질수록 빨리 번진다
      // 빈 칸으로는 번지고, 바로 옆에 선 상대의 칸은 삼키려 든다(피해)
      for (const c of empty.slice(0, n).concat(all.filter(c => X.unitAt(c.x, c.y)).slice(0, 2))) {
        X.telegraph({ src: u, free: true, kind: 'grow', name: u.name + ' 번짐', cells: [[c.x, c.y]], n: teleOn() ? 2 : 1, side: 'E', fn: async () => {
          if (!u.alive) return;
          const o = X.unitAt(c.x, c.y);
          if (o) { if (X.hostile(u, o)) { X.float(o, '삼켜진다!', '#d7a8ff'); X.dealDamage(null, o, num(u.def.gDmg, 3), { flat: true }); } return; } // 누가 서 있으면 번지지 못하고 피해만 준다
          if (!X.walkable(c.x, c.y)) return;
          const p = part(u, c.x, c.y, '조각'); p.cellOf = u; p.hp = p.maxHp = num(u.def.gHp, Math.max(1, Math.round(u.maxHp / 5)));
          u.gi.parts.push(p); X.float(p, '번짐', '#d7a8ff'); X.sfx('summon');
        } });
      }
    }

    /* ---------- 웜 ---------- */
    // 머리가 한 칸 움직이면 마디들이 앞 마디가 있던 칸으로 줄줄이 따라온다
    X.bossStep = function (u, px, py) {
      if (!u.gi || u.gi.kind !== 'worm') return;
      let prev = [px, py];
      alive(u).forEach(s => { const cur = [s.x, s.y]; s.x = prev[0]; s.y = prev[1]; s.face = u.face; prev = cur; });
    };
    // 머리 뒤로 마디를 다시 늘어놓는다 (솟구친 뒤)
    function coil(u) {
      let px = u.x, py = u.y;
      const segs = alive(u);
      segs.forEach(s => { s.x = -99; s.y = -99; });
      segs.forEach(s => {
        const d = DIRS.map(v => [px + v[0], py + v[1]]).find(c => free(c[0], c[1]));
        if (!d) { s.alive = false; return; }
        s.x = s.vx = d[0]; s.y = s.vy = d[1]; s.spawnT = X.now; px = d[0]; py = d[1];
      });
      alive(u);
    }
    // 솟구치기: 상대가 선 칸과 그 둘레(십자)를 예고한 뒤, 그 자리로 뚫고 올라와 피해를 준다
    function burrow(u) {
      const tg = foesOf(u).sort((a, b) => man(a, u) - man(b, u))[0];
      if (!tg) return false;
      const cells = [[tg.x, tg.y]].concat(DIRS.map(v => [tg.x + v[0], tg.y + v[1]])).filter(c => X.inMap(c[0], c[1]));
      X.float(u, '땅속으로!', '#ffb86b'); X.blog(u.name + ': 솟구치기 예고');
      X.telegraph({ src: u, kind: 'emerge', name: u.name + ' 솟구치기', cells, n: teleOn() ? Math.max(2, Number(S.telegraph && S.telegraph.stages) || 3) : 1, side: 'E', fn: async (t) => {
        if (!u.alive) return;
        X.blog('▶ ' + u.name + ': 솟구치기'); G.shakeT = X.now + 300;
        const spot = t.cells.find(c => free(c[0], c[1]) || (c[0] === u.x && c[1] === u.y));
        if (spot) { alive(u).forEach(s => { s.x = -99; s.y = -99; }); u.x = u.vx = spot[0]; u.y = u.vy = spot[1]; u.spawnT = X.now; coil(u); }
        await X.wait(X.playEffect('fx_burst', t.cells));
        t.cells.forEach(c => { const v = X.unitAt(c[0], c[1]); if (v && X.hostile(u, v)) X.dealDamage(null, v, num(u.def.gDmg, 6), { flat: true }); });
      } });
      return true;
    }

    /* ---------- battle.js 가 부르는 자리 ---------- */
    // 캐릭터의 차례가 시작될 때. true 를 돌려주면 그 차례는 여기서 끝난다
    X.bossTurn = async function (u, B) {
      if (u.segOf) return true;                                   // 웜의 마디는 스스로 움직이지 않는다
      if (u.cellOf) return !foesOf(u).some(f => man(f, u) <= 2);  // 번진 조각은 상대가 가까이 있을 때만 공격한다
      init(u);
      if (!u.gi) return false;
      u.gi.t++;
      if (u.gi.kind === 'creep') { if (u.gi.t % num(u.def.gEvery, 1) === 0) creepGrow(u); return false; }
      if (u.gi.kind === 'worm') {
        sync(u);
        const every = Number(u.def.gBurrow) || 0;
        if (every > 0 && u.gi.t % every === 0 && !B.tele.some(t => t.src === u)) { if (burrow(u)) { await X.wait(260); return true; } }
      }
      return false;
    };
    // 피해가 들어가기 직전. 마디가 맞으면 본체가 대신(gSeg %) 받는다. 숫자를 돌려주면 원래 계산을 건너뛴다
    X.bossHit = function (src, tgt, amt, o) {
      const head = tgt.segOf;
      if (!head || !head.alive || (o && o._seg)) return null;
      tgt.flashT = X.now; X.float(tgt, '마디', '#ffb86b');
      const r = X.dealDamage(src, head, (Number(amt) || 0) * num(head.def.gSeg, 50) / 100, Object.assign({}, o, { _seg: true }));
      if (head.alive && head.gi) sync(head);
      return r;
    };
    // 본체가 쓰러지면 딸린 몸도 함께 사라진다
    X.bossDied = function (u) {
      if (u.cellOf && u.cellOf.gi) return void alive(u.cellOf);
      if (!u.gi) return;
      u.gi.parts.forEach(c => { if (c.alive) { c.alive = false; X.float(c, '소멸', '#bfe9ff'); } });
      u.gi.parts = [];
    };
    X.bossRound = async function (B) { B.units.forEach(u => { if (u.alive && u.gi && u.gi.kind === 'worm') sync(u); }); return false; };
    // 행동 예고: 마디는 예고가 없다
    X.bossIntent = function (u) { if (u.segOf) { u.intent = null; return true; } return false; };
    X.on('battleStart', (e) => e.battle.units.slice().forEach(u => { if (u.alive && u.side === 'enemy') init(u); }));
  });
})(typeof window !== 'undefined' ? window : globalThis);
