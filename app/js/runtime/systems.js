/* 게임 런타임 — 덧붙는 시스템: 적 행동 규칙, 아티팩트 발동 효과·고르기, 적 스포너, 돌아다니는 적, 조건이 되면 열리는 통로 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW;
  const cellH = CE.mapUtil.cellH;

  CE.parts.push(function (X) {
    const { P, G, ctx, UI } = X;
    const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

    /* ---------- 적 행동 규칙 ---------- */
    // 캐릭터의 rules = [{ if, n, k, do, card, ai, text }]. 위에서부터 보아 처음 맞는 규칙을 돌려준다 (X.plan 이 쓴다).
    // "카드를 쓴다" 규칙은 행동력이 모자라면 건너뛰므로, 그 카드를 쓰고 난 뒤에는 아래 규칙이나 기본 행동으로 넘어간다.
    X.pickRule = function (u, energy, foes) {
      const rules = u.def.rules;
      if (!rules || !rules.length) return null;
      const B = G.battle, round = B ? B.round : 1;
      const dist = foes.length ? Math.min(...foes.map(f => man(f, u))) : 99;
      for (let i = 0; i < rules.length; i++) {
        const r = rules[i], n = Number(r.n) || 0;
        let ok = true;
        switch (r.if) {
          case 'hpLE': ok = u.hp * 100 <= u.maxHp * n; break;
          case 'hpGE': ok = u.hp * 100 >= u.maxHp * n; break;
          case 'distLE': ok = dist <= n; break;
          case 'distGE': ok = dist >= n; break;
          case 'every': ok = n > 0 && round % n === 0; break;
          case 'roundEQ': ok = round === n; break;
          case 'roundGE': ok = round >= n; break;
          case 'alliesLE': ok = G.units.filter(t => t.alive && t !== u && t.side === u.side && !t.spawner).length <= n; break;
          case 'foeHpLE': ok = foes.some(f => f.hp * 100 <= f.maxHp * n); break;
          case 'status': ok = (u.st[r.k] || 0) > 0; break;
          case 'foeStatus': ok = foes.some(f => (f.st[r.k] || 0) > 0); break;
          case 'chance': { // 한 턴 안에서는 같은 결과가 나와야 행동 예고와 실제 행동이 어긋나지 않는다
            const rr = u.rr || (u.rr = {}), key = round + ':' + i;
            if (!(key in rr)) rr[key] = Math.random() * 100;
            ok = rr[key] < n; break;
          }
        }
        if (!ok) continue;
        if (r.do === 'card') { const d = CE.byId(P.cards, r.card); if (!d || (d.cost || 0) > energy) continue; }
        return r;
      }
      return null;
    };

    /* ---------- 아티팩트(유물·장비) 발동 효과 ---------- */
    // 아이템의 trigs = [{ when, every, do, n, status }]. 가진 유물과 끼고 있는 장비의 것이 모두 발동한다.
    let rDepth = 0;
    function doTrig(t) {
      const p = G.player, B = G.battle, n = Number(t.n) || 1;
      const foes = () => G.units.filter(u => u.alive && u.side === 'enemy' && !u.invul && (!B || B.units.includes(u)));
      switch (t.do) {
        case 'heal': if (p.hp < p.maxHp) X.heal(p, n); break;
        case 'block': if (B) X.addBlock(p, n); break;
        case 'energy': if (B) B.energy += n; break;
        case 'draw': if (B) X.drawCards(n); break;
        case 'dmgAll': if (B) foes().forEach(u => X.dealDamage(null, u, n, { flat: true, noTrigger: true })); break;
        case 'dmgRand': if (B) { const f = foes(); if (f.length) X.dealDamage(null, f[X.rand(0, f.length - 1)], n, { flat: true, noTrigger: true }); } break;
        case 'status': if (B) X.addStatus(p, t.status, n); break;
        case 'statusFoes': if (B) foes().forEach(u => X.addStatus(u, t.status, n)); break;
        case 'gold': X.addGold(n); break;
        case 'exp': X.addExp(n); break;
      }
    }
    X.relicFire = function (when) {
      const p = G.player;
      if (!p || !p.alive || rDepth > 2) return;
      const ids = G.relics.concat(Object.keys(G.equip).map(k => G.equip[k]));
      if (!ids.length) return;
      const B = G.battle, inBattle = B && when !== 'step' && when !== 'win' && when !== 'battleStart';
      rDepth++;
      try {
        ids.forEach(id => {
          const it = CE.byId(P.items, id);
          ((it && it.trigs) || []).forEach((t, j) => {
            if (t.when !== when) return;
            const ev = Number(t.every) || 1;
            if (ev > 1) { // "N번째마다": 전투 안의 일은 전투마다 새로 센다
              const cnt = inBattle ? (B.rc || (B.rc = {})) : (G.rc || (G.rc = {})), key = id + ':' + j;
              cnt[key] = (cnt[key] || 0) + 1;
              if (cnt[key] % ev) return;
            }
            doTrig(t);
            X.emit('relicTrigger', { item: it, trig: t });
          });
        });
      } finally { rDepth--; }
    };

    /* ---------- 아티팩트 고르기 (셋 중 하나) ---------- */
    let rp = null;
    X.openRelicPick = function (n) {
      const pool = P.items.filter(it => it.kind === 'relic' && it.pool !== false && !G.relics.includes(it.id));
      if (!pool.length) { X.toast('더 얻을 아티팩트가 없다'); if (G.scene !== 'field') G.scene = 'field'; return false; }
      const picks = [];
      for (let i = 0; i < (n || 3) && pool.length; i++) { // weight(나올 비중)가 클수록 자주 나온다. 비우면 10
        const wt = (it) => (it.weight === '' || it.weight == null ? 10 : Math.max(0, Number(it.weight) || 0)), tot = pool.reduce((a, it) => a + wt(it), 0);
        let r = Math.random() * tot, k = 0;
        for (; k < pool.length - 1; k++) { r -= wt(pool[k]); if (r <= 0) break; }
        picks.push(pool.splice(k, 1)[0]);
      }
      rp = { items: picks }; G.scene = 'relicPick'; X.sfx('quest');
      return true;
    };
    X.scenes.relicPick = {
      draw() {
        X.drawWorld(VH); X.dim(0.86);
        X.bigText('아티팩트', VW / 2, 26, 2, '#ffb347');
        T.draw(ctx, '하나를 골라 가지세요. 얻는 순간부터 계속 효과가 납니다.', VW / 2, 60, { color: '#c8cce0', align: 'center' });
        const done = () => { rp = null; G.scene = 'field'; X.syncNpcs(); X.save(true); };
        const n = rp.items.length, w = 176, gap = 16, x0 = (VW - (n * w + (n - 1) * gap)) >> 1;
        rp.items.forEach((it, i) => {
          const x = x0 + i * (w + gap), hot = X.hot(x, 88, w, 190), sp = X.sprite(it.icon);
          X.panel(x, hot ? 84 : 88, w, 190, hot ? '#262a44' : UI.panel);
          const y = hot ? 84 : 88;
          if (sp) ctx.drawImage(CE.spriteCanvas(sp, CE.animFrame(sp, X.now)), x + (w - 48) / 2, y + 10, 48, 48);
          T.draw(ctx, it.name, x + w / 2, y + 66, { color: '#ffb347', align: 'center', bold: true });
          T.draw(ctx, CE.bonusText(P, it) || it.desc || '', x + 8, y + 86, { color: '#8fd3ff', maxW: w - 16, maxLines: 4 });
          if (it.desc && CE.bonusText(P, it)) T.draw(ctx, it.desc, x + 8, y + 146, { color: '#8e94ab', maxW: w - 16, maxLines: 3 });
          X.zone(x, 84, w, 194, () => { X.addRelic(it.id); done(); });
        });
        X.button(VW / 2 - 50, 300, 100, 22, '받지 않기', done, { color: '#aab0c8' });
      }
    };
    // 전투 보상이 끝난 뒤: 아티팩트를 떨어뜨리는 적을 잡았으면 고르기 화면으로, 아니면 탐험으로
    X.afterBattle = function () {
      const n = G.pendingRelic; G.pendingRelic = 0;
      if (!n || !X.openRelicPick(n)) G.scene = 'field';
    };

    /* ---------- 적 스포너 ---------- */
    // 맵 오브젝트 { type:'spawner', name, sprite, style, color, chars:[적 id], every(전투: N턴마다), steps(탐험: N걸음마다, 0=안 나옴), range(주인공이 이 거리 안일 때만, 0=어디서나),
    //   max(동시에 살아 있는 수), total(모두 합쳐, 0=끝없이), radius(나오는 거리), breakable(부술 수 있음), hp, gold, exp, aggro, sw(부서지면 켜는 스위치), killKids, vanish, loot, cond }
    // 스포너는 움직이지 않는 적 캐릭터로 맵에 선다. 부술 수 있는 것은 카드로 때려 부수고, 부술 수 없는 것(invul)은 아무도 노리지 않는다.
    X.mkSpawner = function (o, i) {
      const u = X.mkUnit({ name: o.name || '스포너', sprite: o.sprite || '', unit: o.unit, scale: o.scale, foot: o.foot, hp: Math.max(1, Number(o.hp) || 10), move: 0, energy: 0, deck: [], ai: 'guard',
        aggro: o.aggro == null || o.aggro === '' ? 2 : Number(o.aggro), gold: Number(o.gold) || 0, exp: Number(o.exp) || 0, passives: [], phases: [], rules: [] }, o.x, o.y, 'enemy', i);
      u.spawner = true; u.spo = o; u.fixed = true; u.invul = o.breakable === false;
      u.tick = o.first ? Math.max(0, (Number(o.every) || 0) - 1) : 0; u.stepN = o.first ? Math.max(0, (Number(o.steps) || 0) - 1) : 0; // first: 처음 한 마리는 곧바로 나온다
      u.key = G.map.id + ':' + i; u.atk = 0; u.guard = 0;
      return u;
    };
    X.spawnEnemy = function (charId, x, y) {
      const d = CE.byId(P.chars, charId);
      if (!d || d.side === 'player' || !X.walkable(x, y) || X.unitAt(x, y)) return null;
      const u = X.mkUnit(d, x, y, 'enemy');
      u.spawnT = X.now; G.units.push(u);
      if (G.battle) { G.battle.units.push(u); u.st = {}; X.givePassives(u); }
      X.float(u, '출현!', '#ff9a9a'); X.sfx('summon');
      X.emit('spawn', { unit: u });
      return u;
    };
    const kids = (s) => G.units.filter(k => k.alive && k.from === s.uid);
    const spLeft = (s) => { const total = Number(s.spo.total) || 0; return total > 0 ? Math.max(0, total - (G.spawn[s.key] || 0)) : Infinity; };
    function spawnNow(s) {
      const o = s.spo, ids = (o.chars || []).filter(id => { const d = CE.byId(P.chars, id); return d && d.side !== 'player'; });
      if (!ids.length || !X.cond(o.cond) || spLeft(s) <= 0 || kids(s).length >= (Number(o.max) || 3)) return null;
      const spots = [...X.paths(s.x, s.y, Math.max(1, Number(o.radius) || 2)).values()].filter(n => n.d > 0);
      if (!spots.length) return null;
      const at = spots[X.rand(0, spots.length - 1)], u = X.spawnEnemy(ids[X.rand(0, ids.length - 1)], at.x, at.y);
      if (!u) return null;
      u.from = s.uid;
      if (CE.byId(P.effects, o.effect)) X.playEffect(o.effect, [[u.x, u.y]]); // 나올 때 이펙트
      X.sfxId(o.sound);
      const made = G.spawn[s.key] || 0; // 갈수록 강해지는 스포너: 나온 수마다 체력 grow %, 추가 피해 growAtk 만큼 는다
      if (Number(o.grow) > 0 && made) { u.maxHp = u.hp = Math.max(1, Math.round(u.hp * (1 + made * Number(o.grow) / 100))); }
      if (Number(o.growAtk) > 0 && made) u.atk = (u.atk || 0) + Math.floor(made * Number(o.growAtk));
      if (o.loot === false) { u.gold = 0; u.exp = 0; }
      G.spawn[s.key] = (G.spawn[s.key] || 0) + 1; s.flashT = X.now;
      if (o.vanish && spLeft(s) <= 0) { s.alive = false; G.cleared[G.map.id][s.obj] = true; X.float(s, '사라짐', '#bfe9ff'); X.checkGates(); } // 다 내보내면 사라진다
      return u;
    }
    // 전투 중 스포너의 턴. 적을 내보냈으면 true
    X.spawnerTurn = function (s) {
      const every = Number(s.spo.every);
      if (!(every > 0)) return false;
      if (++s.tick < every) return false;
      if (spawnNow(s)) { s.tick = 0; return true; }
      s.tick = every; return false;
    };
    // 다음 적이 나올 때까지 남은 턴(전투) 또는 걸음(탐험). 더 나올 것이 없으면 null
    X.spawnLeft = function (s) {
      if (spLeft(s) <= 0 || !(s.spo.chars || []).length) return null;
      if (G.battle) { const e = Number(s.spo.every); return e > 0 && G.battle.units.includes(s) ? Math.max(1, e - s.tick) : null; }
      const st = Number(s.spo.steps) || 0, range = Number(s.spo.range) || 0;
      return st > 0 && (!range || man(s, G.player) <= range) ? Math.max(1, st - s.stepN) : null;
    };
    X.spawnerInfo = function (s) {
      const o = s.spo, left = spLeft(s);
      return (s.invul ? '부술 수 없다' : '부수면 적이 더 나오지 않는다') + (Number(o.every) > 0 ? ' · ' + o.every + '턴마다 적이 나온다' : '') + (left !== Infinity ? ' (남은 수 ' + left + ')' : '');
    };
    X.spawnerDied = function (s) {
      const o = s.spo;
      if (o.killKids) kids(s).forEach(k => { k.alive = false; X.float(k, '사라짐', '#bfe9ff'); });
      X.toast(s.name + ' 파괴!', '#7dff8a'); G.shakeT = X.now + 250;
      if (o.sw) X.setSwitch(o.sw, true);
      X.questEvent('spawner', '', 1);
      X.emit('spawnerDestroyed', { spawner: s });
    };

    /* ---------- 탐험 중 한 걸음마다: 스포너, 돌아다니는 적, 통로 ---------- */
    const freeStep = (u, d) => {
      const nx = u.x + d[0], ny = u.y + d[1];
      return X.canStep(nx, ny, cellH(G.map, u.x, u.y), null, u.x, u.y) && !X.trapAt(nx, ny) && !G.map.objects.some(o => o.type === 'portal' && o.x === nx && o.y === ny);
    };
    function roam() {
      const p = G.player;
      for (const u of G.units) {
        const m = u.def.roam;
        if (!m || !u.alive || u.side !== 'enemy' || u.spawner) continue;
        let d = null;
        if (m === 'wander') { if (Math.random() < 0.5) d = CE.DIRS[X.rand(0, 3)]; }
        else if (m === 'paceH' || m === 'paceV') {
          const dir = () => (m === 'paceH' ? [u.pace, 0] : [0, u.pace]);
          u.pace = u.pace || 1;
          if (!freeStep(u, dir())) u.pace = -u.pace;
          d = dir();
        } else if (m === 'chase' && man(u, p) <= (u.def.aggro || 4) + 4) {
          const dx = Math.sign(p.x - u.x), dy = Math.sign(p.y - u.y);
          d = (Math.abs(p.x - u.x) >= Math.abs(p.y - u.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]]).find(o => (o[0] || o[1]) && freeStep(u, o)) || null;
        }
        if (d && freeStep(u, d)) { u.face = d[0] > 0 ? 1 : d[0] < 0 ? 3 : d[1] > 0 ? 2 : 0; u.x += d[0]; u.y += d[1]; }
      }
    }
    X.fieldTick = function () {
      if (G.scene !== 'field' || G.battle) return;
      const p = G.player;
      for (const s of G.units.filter(u => u.alive && u.spawner)) {
        const steps = Number(s.spo.steps) || 0, range = Number(s.spo.range) || 0;
        if (!steps || (range > 0 && man(s, p) > range)) continue;
        if (++s.stepN >= steps) s.stepN = spawnNow(s) ? 0 : steps;
      }
      roam();
      X.checkGates();
    };

    /* ---------- 통로: 조건이 되면 맵의 칸이 바뀐다 ---------- */
    // 맵 오브젝트 { type:'gate', x, y, w, h, tile(바뀔 타일), height(''=그대로), keepDeco, cond, text, cam }
    // 벽을 길로 바꾸면 새 통로가 생기고, 길을 벽으로 바꾸면 길이 막힌다. 한 번 열린 통로는 저장에 남는다(G.opened).
    const k0 = (x, y) => y * G.map.w + x;
    // revert 통로: 조건이 풀리면(스위치가 꺼지는 등) 원래 칸으로 되돌아간다
    function closeGate(o, i) {
      const m = G.map, og = (m.gateOrig || {})[i]; if (!og) return;
      for (const k in og) { m.cells[k] = og[k][0]; m.deco[k] = og[k][1]; m.heights[k] = og[k][2]; }
      X.toast(o.closeText || '길이 다시 막혔다', '#ff9a9a'); X.sfx('door'); G.shakeT = X.now + 250;
      X.emit('gateClose', { gate: o, index: i });
    }
    function openGate(o, i, quiet) {
      const m = G.map, w = Math.max(1, Number(o.w) || 1), h = Math.max(1, Number(o.h) || 1), hasTile = !!CE.byId(P.tiles, o.tile), cells = [];
      for (let y = o.y; y < o.y + h; y++) for (let x = o.x; x < o.x + w; x++) {
        if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
        cells.push([x, y]);
        if (o.revert) { const keep = m.gateOrig || (m.gateOrig = {}), og = keep[i] || (keep[i] = {}); if (!(k0(x, y) in og)) og[k0(x, y)] = [m.cells[k0(x, y)], m.deco[k0(x, y)], m.heights[k0(x, y)]]; } // 다시 닫힐 때 되돌릴 원래 모습
        const k = y * m.w + x;
        if (hasTile) m.cells[k] = o.tile;
        if (!o.keepDeco) m.deco[k] = '';
        if (o.height !== '' && o.height != null) m.heights[k] = Math.max(0, Math.min(3, Number(o.height) || 0));
      }
      if (quiet) return;
      X.toast(o.text || '새로운 길이 열렸다!', '#7dff8a');
      if (CE.byId(P.sounds, o.sound)) X.sfxId(o.sound); else X.sfx('door');
      if (CE.byId(P.effects, o.effect)) X.playEffect(o.effect, cells); // 열리는 칸마다 이펙트
      G.shakeT = X.now + 350; G.flash = { color: '#ffffff', t: X.now };
      if (o.cam !== false && G.scene === 'field' && !G.battle && !X.opts.fast && !X.opts.headless) { // 열린 곳을 잠깐 비춰 준다
        const lock = G.camLock = { x: o.x + (w - 1) / 2, y: o.y + (h - 1) / 2 };
        X.wait(1300).then(() => { if (G.camLock === lock) G.camLock = null; });
      }
      X.emit('gateOpen', { gate: o, index: i });
    }
    X.applyGates = function () { // 맵에 들어올 때: 전에 열어 둔 통로를 다시 열린 모습으로
      const op = G.opened[G.map.id] || {};
      G.map.objects.forEach((o, i) => { if (o.type === 'gate' && op[i]) openGate(o, i, true); });
    };
    let gating = false;
    X.checkGates = function () {
      if (!G.map || gating) return;
      gating = true;
      try {
        G.map.objects.forEach((o, i) => {
          if (o.type !== 'gate') return;
          const op = G.opened[G.map.id] || (G.opened[G.map.id] = {});
          const ok = X.cond(o.cond);
          if (op[i] && o.revert && !ok) { op[i] = false; closeGate(o, i); return; }
          if (op[i] || !ok) return;
          op[i] = true; openGate(o, i, false);
        });
      } finally { gating = false; }
    };
    X.setTile = function (x, y, tileId) { if (G.map && X.inMap(x, y) && CE.byId(P.tiles, tileId)) G.map.cells[y * G.map.w + x] = tileId; };
  });
})(typeof window !== 'undefined' ? window : globalThis);
