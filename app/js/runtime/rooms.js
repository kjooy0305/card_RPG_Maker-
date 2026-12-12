/* 게임 런타임 — 방(룸) 방식 진행
   ① 스테이지: 폴더에 든 방(맵)들 가운데서 "다음 방" 문이 이어질 곳을 그때그때 고른다 (선택에 따라 새 방이 열림)
   ② 탐험 모드 / 전투 모드: 전투 중 탐험 모드로 바꾸면 카드를 못 쓰는 대신 기믹(레버·상자·문)을 건드릴 수 있고, 정해 둔 턴 동안 전투 모드로 못 돌아온다
   ③ 보상 규칙: 방을 어떻게 깼는지(체력이 낮은 채로 처치, 방어 위주, 공격 일변도 …)에 따라 보상 카드가 나올 폴더의 확률이 오른다
   데이터: P.stages [{ id, name, folder, start, boss, length, exit }] · map.folder · map.room { kind, solve, sw, mode, from, to, weight } · 문(portal).toMap = '@next'
          P.rewardRules [{ id, name, if, n, m, span: room|run, folders[], mult, sure }] · settings.modes / modeLock / exploreMove */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW;

  // 그 폴더(아래 폴더 포함)에 들어 있나
  CE.inFolder = (item, folder) => !!folder && ((item.folder || '') === folder || (item.folder || '').indexOf(folder + '/') === 0);
  CE.stageRooms = (P, st) => P.maps.filter(m => CE.inFolder(m, st.folder) && m.id !== st.start && m.id !== st.boss && (m.room || {}).kind !== 'boss' && (m.room || {}).kind !== 'start');

  CE.parts.push(function (X) {
    const { P, S, G, ctx } = X;

    /* ---------- ① 스테이지와 '다음 방' 문 ---------- */
    X.stageOf = (map) => P.stages.find(st => st.start === map.id || st.boss === map.id || CE.inFolder(map, st.folder)) || null;
    X.runEnter = function (map, first) {
      const st = X.stageOf(map);
      if (!st) { G.run = null; return; }
      let run = G.run;
      if (!run || run.stage !== st.id) run = G.run = { stage: st.id, depth: 0, used: {}, doors: {}, at: '' };
      if (first && run.at === map.id) return; // 저장을 이어 할 때는 정해 둔 문 그대로
      run.used[map.id] = 1; run.at = map.id; run.doors = {};
      const doors = [];
      map.objects.forEach((o, i) => { if (o.type === 'portal' && o.toMap === '@next') doors.push(i); });
      if (!doors.length) return;
      const len = Number(st.length) || 5, boss = CE.byId(P.maps, st.boss), next = run.depth + 1;
      const out = CE.byId(P.maps, st.exit) ? st.exit : '@win'; // 스테이지를 끝내면: 정해 둔 맵으로, 없으면 게임 승리
      if (map.id === st.boss || (!boss && run.depth >= len)) { doors.forEach(i => { run.doors[i] = out; }); return; }
      if (run.depth >= len) { doors.forEach(i => { run.doors[i] = boss.id; }); return; }
      // 이번 깊이에 나올 수 있는 방들. 아직 안 간 방을 먼저 쓰고, 다 떨어지면 갔던 방도 다시 쓴다. 문마다 서로 다른 방으로.
      const fit = CE.stageRooms(P, st).filter(m => m.id !== map.id && next >= (Number(m.room.from) || 0) && (!(Number(m.room.to) > 0) || next <= Number(m.room.to)));
      let fresh = fit.filter(m => !run.used[m.id]), old = fit.filter(m => run.used[m.id]);
      const take = (list) => {
        const tot = list.reduce((a, m) => a + (Number(m.room.weight) > 0 ? Number(m.room.weight) : 1), 0);
        let r = Math.random() * tot, k = 0;
        for (; k < list.length - 1; k++) { r -= Number(list[k].room.weight) > 0 ? Number(list[k].room.weight) : 1; if (r <= 0) break; }
        return list.splice(k, 1)[0];
      };
      doors.forEach(i => {
        const m = fresh.length ? take(fresh) : old.length ? take(old) : null;
        run.doors[i] = m ? m.id : (run.doors[doors[0]] || (boss ? boss.id : out)); // 방이 모자라면 같은 방으로, 하나도 없으면 보스·출구로
      });
    };
    // 문이 이어지는 곳: 맵 id, '@win'(게임 승리), 없으면 null
    X.portalDest = function (o) {
      if (o.toMap === '@next') return (G.run && G.run.doors[G.map.objects.indexOf(o)]) || null;
      return CE.byId(P.maps, o.toMap) ? o.toMap : null;
    };
    X.usePortal = function (o) {
      const dest = X.portalDest(o);
      if (!dest) return false;
      if (!X.cond(o.cond)) { X.toast(o.lockText || (o.cond && o.cond.t === 'room' ? '방을 해결해야 문이 열린다' : '잠겨 있다')); return false; }
      X.sfx('door');
      if (dest === '@win') { if (G.battle) X.leaveBattle(); X.endGame(true); return true; }
      if (o.toMap !== '@next') { X.enterMap(dest, o.tx, o.ty); return true; }
      // 새 방은 언제나 처음 모습으로: 쓰러뜨린 적·연 통로·스포너 수·기믹 스위치를 되돌린다
      const dm = CE.byId(P.maps, dest);
      G.run.depth++;
      G.cleared[dest] = {}; delete G.opened[dest]; delete G.pos[dest];
      Object.keys(G.spawn).forEach(k => { if (k.indexOf(dest + ':') === 0) delete G.spawn[k]; });
      if (dm.room && dm.room.sw) G.sw[dm.room.sw] = false;
      X.enterMap(dest);
      return true;
    };
    // 문 위에 띄울 글: [글, 색]. 스테이지의 '다음 방' 문만 (어떤 방인지 보고 고르게)
    X.doorTag = function (o) {
      if (o.toMap !== '@next') return null;
      const dest = X.portalDest(o);
      if (!dest) return null;
      if (dest === '@win') return ['출구', '#7dff8a'];
      const m = CE.byId(P.maps, dest), st = G.run && CE.byId(P.stages, G.run.stage);
      if (st && st.exit === dest && G.map.id !== dest && (G.map.id === st.boss || !CE.byId(P.maps, st.boss))) return ['출구', '#7dff8a'];
      const k = CE.ROOM_KINDS[(m.room && m.room.kind) || (st && st.boss === m.id ? 'boss' : '')] || CE.ROOM_KINDS[''];
      return [k[0], k[1]];
    };
    // 방 해결: solve = any(적을 다 잡거나 기믹 스위치) | kill(적을 다 잡아야) | sw(기믹 스위치만) | both(둘 다)
    X.roomSolved = function () {
      const r = G.map.room || {}, kill = !G.units.some(u => u.alive && u.side === 'enemy' && !u.invul), sw = !!(r.sw && G.sw[r.sw]);
      return r.solve === 'kill' ? kill : r.solve === 'sw' ? sw : r.solve === 'both' ? kill && sw : kill || sw;
    };
    // 전투 도중에 방을 빠져나갈 때의 뒷정리 (보상은 없다)
    X.leaveBattle = function () {
      const B = G.battle; if (!B) return;
      X.emit('battleEnd', { battle: B, win: false, fled: true });
      G.battle = null;
      G.units = G.units.filter(u => !u.summoned);
      G.units.forEach(u => { u.block = 0; u.st = {}; u.intent = null; });
      G.party.forEach(f => { if (!f.alive) { f.alive = true; f.hp = 1; } });
      G.traps.forEach(t => { if (t.card && !G.deck.includes(t.card)) G.deck.push(t.card); }); // 세워 둔 설치 카드는 챙겨서 나온다 (안 그러면 덱에서 사라진다)
      G.deck.forEach(c => { c.bonus = {}; });
      X.toast('전투를 뒤로하고 방을 빠져나왔다', '#8fd3ff');
    };
    // 탐험 화면: 스테이지 진행도
    const hud0 = X.fieldHud;
    X.fieldHud = function () {
      hud0();
      const st = G.run && CE.byId(P.stages, G.run.stage);
      if (!st) return;
      const len = Number(st.length) || 5, boss = G.map.id === st.boss, k = CE.ROOM_KINDS[(G.map.room || {}).kind || (boss ? 'boss' : '')] || CE.ROOM_KINDS[''];
      const segs = [{ t: st.name + ' ', color: '#aab0c8' }, { t: boss ? '보스' : Math.min(G.run.depth, len) + '/' + len, color: '#ffffff' }, { t: '  ' + k[0], color: k[1] }, { t: X.roomSolved() ? '  해결' : '', color: '#7dff8a' }];
      const w = T.measure(segs, {}).w + 12;
      X.panel(VW - 66 - w, 26, w, 16, 'rgba(10,11,18,.7)'); T.draw(ctx, segs, VW - 60 - w, 28, {});
    };

    /* ---------- ② 탐험 모드 / 전투 모드 ---------- */
    X.modeOn = () => S.modes !== false && !(G.battle && G.battle.duel); // 카드 대전에는 탐험 모드가 없다
    X.setMode = function (m) {
      const B = G.battle;
      if (!B || B.turn !== 'player' || X.lock || !X.modeOn() || (B.mode || 'battle') === m) return false;
      if (m === 'explore') {
        B.mode = 'explore'; B.sel = null;
        B.discard.push(...B.hand); B.hand = [];
        B.modeLock = Math.max(0, Number(S.modeLock) || 0);
        B.movePts += Math.max(0, Number(S.exploreMove) || 0);
        if (X.refreshMove) X.refreshMove();
        X.toast('탐험 모드 — 카드는 못 쓰고 기믹을 건드릴 수 있다' + (B.modeLock ? ' (' + B.modeLock + '턴 동안 전투 모드 불가)' : ''), '#8fd3ff');
      } else {
        if (B.modeLock > 0) { X.toast('아직 전투 모드로 돌아갈 수 없다 (' + B.modeLock + '턴 남음)', '#ff9a9a'); return false; }
        B.mode = 'battle';
        X.drawCards(Math.max(0, X.rule('handSize', 5) + X.bonus().hand - B.hand.length));
        X.toast('전투 모드 — 카드를 쓸 수 있다', '#ffd75e');
      }
      X.sfx('click'); X.emit('mode', { mode: m, battle: B });
      return true;
    };
    X.on('battleStart', (e) => { // 방 설정에서 "탐험 모드로 시작"을 골랐으면: 벌칙 없이 언제든 전투 모드로 바꿀 수 있다
      if (X.modeOn() && (G.map.room || {}).mode === 'explore' && !X.opts.auto) { e.battle.mode = 'explore'; e.battle.modeLock = 0; }
    });
    // 탐험 모드에서 걷기: 한 칸마다 자동 이벤트(밟는 기믹)를 살피고, 문 위에 서면 방을 나간다
    X.exploreWalk = async function (node) {
      const B = G.battle, p = G.player;
      let door = null;
      X.lock++; B.movePts -= node.d;
      try {
        for (const s of X.pathTo(node)) {
          await X.walk(p, [s]);
          if (!p.alive || G.battle !== B) break;
          door = G.map.objects.find(o => o.type === 'portal' && o.x === p.x && o.y === p.y && !(o.hide && !X.cond(o.cond))) || null;
          if (door && X.portalDest(door)) break;
          door = null;
          X.autoEvents('step', p.x, p.y);
          if (X.busy || G.battle !== B) break;
        }
      } finally { X.lock--; }
      if (G.battle !== B) return;
      if (X.checkEnd()) return;
      if (door && X.usePortal(door)) return;
      if (X.busy || G.dialog) { X.refreshMove(); X.refreshIntents(); return; } // 밟아서 켜진 이벤트의 대사가 떠 있으면 턴을 넘기지 않는다
      if (X.moveRule && X.moveRule() !== 'free') X.endTurn(); else { X.refreshMove(); X.refreshIntents(); } // 이동도 한 턴 (전투의 이동 규칙을 따른다)
    };
    // 탐험 모드 안내 (손패 자리에 그린다). battle.js 의 HUD 가 부른다
    X.modeHud = function () {
      const B = G.battle, x = 118, w = VW - 326, y = VH - 84;
      X.panel(x, y, w, 62, 'rgba(14,22,34,.9)');
      T.draw(ctx, '탐험 모드', x + 10, y + 6, { color: '#8fd3ff' });
      T.draw(ctx, B.modeLock > 0 ? '전투 모드까지 ' + B.modeLock + '턴' : '전투 모드로 돌아갈 수 있다 (F)', x + w - 10, y + 6, { color: B.modeLock > 0 ? '#ff9a9a' : '#7dff8a', align: 'right' });
      T.draw(ctx, '카드를 쓸 수 없다. 초록 칸으로 걷고, 옆 칸의 레버·상자를 눌러 기믹을 푼다. 열린 문 위에 서면 방을 나간다.', x + 10, y + 23, { color: '#c8cce0', maxW: w - 20, fitH: 36 });
    };

    /* ---------- ③ 전투 방식 기록과 보상 규칙 ---------- */
    // 기록: 이번 방(B.track)과 게임 전체 누적(G.track)에 같이 쌓는다
    X.track = function (k, n) {
      const B = G.battle; n = n == null ? 1 : n;
      if (B) { B.track = B.track || {}; B.track[k] = (B.track[k] || 0) + n; }
      G.track = G.track || {}; G.track[k] = (G.track[k] || 0) + n;
    };
    const dd0 = X.dealDamage;
    X.dealDamage = function (src, tgt) {
      const was = tgt && tgt.alive, r = dd0.apply(this, arguments), p = G.player;
      if (G.battle && r > 0) {
        if (tgt === p) X.track('hurt', r);
        else if (src && src.st && X.group(src) === 'P' && tgt.side === 'enemy') X.track('dmg', r);
      }
      if (G.battle && was && tgt && !tgt.alive && tgt.side === 'enemy' && !tgt.spawner) {
        X.track('kills');
        P.rewardRules.forEach(rl => { if (rl.if === 'lowKill' && p.alive && p.hp * 100 <= p.maxHp * (Number(rl.n) || 20)) X.track('low:' + rl.id); });
      }
      return r;
    };
    const ab0 = X.addBlock;
    X.addBlock = function (u, n) { if (G.battle && u === G.player && u.alive && n > 0) X.track('block', n); return ab0.apply(this, arguments); };
    X.on('cardPlayed', (e) => { if (e.unit === G.player) { X.track('cards'); X.track('card:' + (e.def.type || 'skill')); } });
    let lastB = null;
    X.on('battleEnd', (e) => { lastB = e.battle; });
    // 발동한 규칙들과, 카드마다 곱해질 확률 배수
    X.rewardBoost = function () {
      const B = lastB || {}, room = B.track || {}, fired = [];
      P.rewardRules.forEach(r => {
        if (r.off) return;
        const base = r.span === 'run' ? (G.tb[r.id] || {}) : {}, cur = r.span === 'run' ? (G.track || {}) : room;
        const v = (k) => (cur[k] || 0) - (base[k] || 0), n = Number(r.n) || 0, m = Math.max(1, Number(r.m) || 1), cards = v('cards');
        let ok = false;
        switch (r.if) {
          case 'lowKill': ok = v('low:' + r.id) >= m; break;
          case 'guardStyle': ok = cards >= m && v('card:guard') * 100 >= cards * n; break;
          case 'attackStyle': ok = cards >= m && v('card:attack') * 100 >= cards * n; break;
          case 'blockGE': ok = v('block') >= n; break;
          case 'dmgGE': ok = v('dmg') >= n; break;
          case 'hurtGE': ok = v('hurt') >= n; break;
          case 'noHurt': ok = !(room.hurt > 0); break;
          case 'fastLE': ok = (B.round || 99) <= n; break;
          case 'kills': ok = v('kills') >= n; break;
          case 'summonGE': ok = v('card:summon') >= n; break;
          case 'trapGE': ok = v('card:trap') >= n; break;
          case 'always': ok = true; break;
        }
        if (!ok) return;
        fired.push(r);
        if (r.span === 'run') G.tb[r.id] = Object.assign({}, G.track); // 누적 규칙은 발동하면 다시 0부터 센다
      });
      const hit = (r, c) => (r.folders || []).some(f => CE.inFolder(c, f));
      return {
        fired,
        weight: (c) => fired.reduce((w, r) => hit(r, c) ? w * Math.max(1, Number(r.mult) || 3) : w, 1),
        sure: (c) => fired.some(r => r.sure && hit(r, c))
      };
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
