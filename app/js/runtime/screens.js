/* 게임 런타임 4/4 — 화면들: 제목, 결과, 보상, 메뉴, 덱(강화·합성·인챈트·진화·제거), 가방, 장비·유물, 상점, 퀘스트, 빠른 이동 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW, V = CE.VIEW; // 카드 크기는 V.CW × V.CH (설정에 따라 바뀜) × 화면별 배율 X.cs(화면)
  const SLOTS = [['weapon', '무기'], ['armor', '방어구'], ['acc', '장신구']];
  CE.SLOTS = SLOTS;
  CE.bonusText = function (P, it) {
    const o = it.bonus || {}, L = { maxHp: '최대 체력', energy: '행동력', move: '이동', hand: '손패', dmg: '주는 피해', block: '턴 시작 방어', shop: '상점 할인 %' }, out = [];
    for (const k in L) if (Number(o[k])) out.push(L[k] + (o[k] > 0 ? ' +' : ' ') + o[k]);
    const st = CE.byId(P.statuses, it.status); if (st) out.push('전투 시작 시 ' + st.name + ' ' + (it.n || 1));
    (it.trigs || []).forEach(t => out.push(CE.trigText(P, t))); // 아티팩트 발동 효과
    return out.join(', ');
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, UI } = X;
    // 목록의 작은 그림: 24×24 칸 안에 비율을 지켜 넣는다 (가로로 긴 카드 장면 그림이 찌그러지지 않게)
    const thumb24 = (sp, x, y) => { const c = CE.spriteCanvas(sp), k = Math.min(24 / c.width, 24 / c.height), w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k)); ctx.drawImage(c, x + ((24 - w) >> 1), y + ((24 - h) >> 1), w, h); };
    const SC = P.screens;
    const rarOf = (def) => CE.byId(P.rarities, def.rarity) || { name: '?', color: '#888888', weight: 1 };
    const back = () => { G.scene = 'field'; };
    // 아이템 한 줄 설명: 아티팩트·장비는 실제 효과를 먼저 보여 준다
    const itemLine = (it) => (it.kind === 'relic' || it.kind === 'equip') ? (CE.bonusText(P, it) || it.desc || '') : (it.desc || CE.bonusText(P, it));
    const head = (title) => {
      X.drawWorld(VH); X.dim(0.86);
      T.draw(ctx, title, 12, 10, { color: UI.accent, bold: true });
      T.draw(ctx, '금 ' + G.gold, VW - 76, 10, { color: '#ffd75e', align: 'right' });
      X.button(VW - 66, 6, 58, 18, '닫기', back);
    };

    /* ---------- 제목 · 결과 ---------- */
    // 주인공 진영 캐릭터가 여럿이면 새 게임을 시작할 때 고른다. 캐릭터마다 시작 덱·손패·카드가 나오는 순서·나올 카드 목록이 다르다
    const heroes = () => P.chars.filter(c => c.side === 'player');
    X.startNew = () => { if (heroes().length > 1 && !X.opts.fast) { G.scene = 'pick'; X.sfx('click'); } else X.newGame(); };
    // 캐릭터가 5명 이상이면 쪽을 넘긴다 (◀ ▶ · 방향키). 캐릭터의 "선택 화면에 내놓지 않기"(noPick)를 켜면 목록에서 빠진다
    let pickPage = 0;
    const pickable = () => { const l = heroes().filter(c => !c.noPick); return l.length ? l : heroes(); };
    X.scenes.pick = {
      music: () => S.titleBgm,
      key(k) {
        const all = pickable(), pages = Math.max(1, Math.ceil(all.length / 4));
        if (k === 'Escape') G.scene = 'title';
        else if (k === 'ArrowRight' || k === 'd') pickPage = Math.min(pages - 1, pickPage + 1);
        else if (k === 'ArrowLeft' || k === 'a') pickPage = Math.max(0, pickPage - 1);
        else if (/^[1-4]$/.test(k) && all[pickPage * 4 + (k - 1)]) X.newGame(all[pickPage * 4 + (k - 1)].id);
      },
      wheel(d) { pickPage = Math.max(0, Math.min(Math.ceil(pickable().length / 4) - 1, pickPage + d)); },
      draw() {
        X.backdrop(SC.title || {});
        X.bigText((SC.pick && SC.pick.text) || '캐릭터 선택', VW / 2, 22, 2, UI.accent);
        const all = pickable(), pages = Math.max(1, Math.ceil(all.length / 4));
        pickPage = Math.max(0, Math.min(pages - 1, pickPage));
        if (pages > 1) { X.button(8, 170, 22, 28, '◀', () => { pickPage--; }, { off: pickPage <= 0, color: '#aab0c8' }); X.button(VW - 30, 170, 22, 28, '▶', () => { pickPage++; }, { off: pickPage >= pages - 1, color: '#aab0c8' }); T.draw(ctx, (pickPage + 1) + ' / ' + pages, VW / 2, 46, { color: '#8e94ab', align: 'center' }); }
        const l = all.slice(pickPage * 4, pickPage * 4 + 4), w = 144, gap = 10, x0 = (VW - (l.length * (w + gap) - gap)) >> 1;
        const val = (c, k, d) => c[k] != null && c[k] !== '' ? c[k] : (S[k] != null ? S[k] : d);
        l.forEach((c, i) => {
          const x = x0 + i * (w + gap), y = 64, hot = X.hot(x, y, w, 236);
          X.panel(x, y, w, 236, hot ? '#20243a' : UI.panel);
          if (hot) { ctx.strokeStyle = UI.accent; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 235); }
          const sp = X.sprite(c.portrait || c.sprite);
          if (sp) { const sc = Math.max(1, Math.floor(72 / Math.max(sp.w, sp.h))); CE.drawSprite(ctx, sp, x + ((w - sp.w * sc) >> 1), y + 8 + ((72 - sp.h * sc) >> 1), sc, false, CE.animFrame(sp, X.now)); }
          T.draw(ctx, (i + 1) + '. ' + c.name, x + w / 2, y + 86, { color: UI.accent, align: 'center', bold: true });
          const n = (c.deck || []).reduce((a, d) => a + (d.n || 1), 0), rule = { order: '덱 순서대로', cost: '싼 카드부터' }[c.drawRule] || '섞어서';
          [['체력 ' + c.hp + ' · 행동력 ' + (c.energy || 3), '#ffb3a7'], ['이동 ' + (c.move || 3) + ' · 덱 ' + n + '/' + val(c, 'deckMax', 30) + '장', '#ffffff'],
            ['손패 ' + val(c, 'handSize', 5) + '장 (최대 ' + val(c, 'handMax', 10) + ')', '#ffffff'], ['순서: ' + rule, '#8fd3ff'], ['나올 카드: ' + ((c.pool || []).length ? c.pool.length + '종' : '전체'), '#aab0c8']]
            .forEach((ln, j) => T.draw(ctx, ln[0], x + 8, y + 106 + j * 15, { color: ln[1], maxW: w - 12, maxLines: 1 }));
          const names = (c.deck || []).map(d => (CE.byId(P.cards, d.card) || {}).name).filter(Boolean).slice(0, 4).join(', ');
          T.draw(ctx, c.desc || names, x + 8, y + 188, { maxW: w - 16, color: c.desc ? '#d8dbe8' : '#8e94ab', maxLines: 3 });
          X.zone(x, y, w, 236, () => { X.sfx('click'); X.newGame(c.id); });
        });
        X.button(VW / 2 - 50, 318, 100, 22, '돌아가기', () => { if (X.cancelRun) X.cancelRun(); G.scene = 'title'; }, { color: '#aab0c8' });
      }
    };
    X.scenes.title = {
      music: () => S.titleBgm,
      draw() {
        const sc = SC.title || {}, has = !!X.readSave();
        X.backdrop(sc);
        X.bigText(sc.text || P.name || '제목 없음', VW / 2, 86, 3, sc.color || UI.accent);
        if (sc.sub) T.draw(ctx, sc.sub, VW / 2, 146, { color: '#c8cce0', align: 'center', maxW: 520 });
        if (has) X.button(VW / 2 - 60, 196, 120, 24, '이어하기', () => X.loadGame());
        const ds = S.difficulties || [];
        if (ds.length > 1) ds.slice(0, 4).forEach((d, i) => X.button(VW / 2 - ds.length * 37 + i * 74 + 2, 270, 70, 18, d.name, () => { G.diff = i; }, { on: (G.diff | 0) === i, color: '#8fd3ff' }));
        X.button(VW / 2 - 60, has ? 226 : 206, 120, 24, sc.startLabel || '시작하기', X.startNew, has ? { color: '#aab0c8' } : null);
        T.draw(ctx, 'Enter 또는 클릭', VW / 2, has ? 258 : 240, { color: 'rgba(255,255,255,.4)', align: 'center' });
        // 카드 대전 진행(runs) 가운데 "제목 화면에 단추로 내놓기"를 켠 것: 어떤 게임이든 제목에서 바로 카드 게임만 할 수 있다 (duel.js)
        const runs = X.titleRuns ? X.titleRuns().slice(0, 4) : [];
        runs.forEach((r, i) => X.button(VW / 2 - runs.length * 64 + i * 128 + 4, 296, 120, 22, r.label || r.name, () => X.startRun(r.id), { color: '#d7a8ff' }));
        const langs = CE.Text.langs ? CE.Text.langs() : [];
        langs.forEach((l, i) => X.button(VW - 8 - (langs.length - i) * 54, VH - 26, 50, 18, l.name, () => CE.Text.setLang(l.id), { on: CE.Text.lang === l.id, color: '#aab0c8' }));
      },
      key(k) { if (k === ' ' || k === 'Enter') { if (!X.loadGame()) X.startNew(); } }
    };
    X.scenes.end = {
      draw() {
        const sc = (G.end.win ? SC.win : SC.lose) || {};
        X.backdrop(sc);
        X.bigText(sc.text || (G.end.win ? '승리!' : '패배…'), VW / 2, 100, 3, sc.color || (G.end.win ? UI.accent : '#ff7a7a'));
        if (sc.sub) T.draw(ctx, sc.sub, VW / 2, 158, { color: '#c8cce0', align: 'center', maxW: 520 });
        if (!G.end.win && G.retry) X.button(VW / 2 - 60, 170, 120, 24, '이 전투 다시', () => { const d = G.retry; X.loadGame(d); });
        if (!G.end.win && X.readSave()) X.button(VW / 2 - 60, 200, 120, 24, '마지막 저장부터', () => X.loadGame());
        X.button(VW / 2 - 60, 230, 120, 24, '처음으로', () => { G.scene = 'title'; }, { color: '#aab0c8' });
      }
    };

    /* ---------- 전투 보상 ---------- */
    X.offerReward = function (gold) {
      const pool = X.cardPool(), picks = [];
      // 보상 규칙: 이번 방을 깬 방식에 맞는 폴더의 카드가 더 잘 나온다 (rooms.js). sure 규칙이 발동했으면 첫 장은 반드시 그 폴더에서
      const boost = X.opts.fast ? { fired: [], weight: () => 1, sure: () => false } : X.rewardBoost(), wt = (c) => (rarOf(c).weight || 1) * boost.weight(c);
      for (let i = 0; i < 3 && pool.length; i++) {
        const sure = i === 0 ? pool.filter(c => boost.sure(c)) : [], from = sure.length ? sure : pool;
        const tot = from.reduce((s, c) => s + wt(c), 0);
        let r = Math.random() * tot, k = 0;
        for (; k < from.length - 1; k++) { r -= wt(from[k]); if (r <= 0) break; }
        picks.push(pool.splice(pool.indexOf(from[k]), 1)[0]);
      }
      if (!picks.length || X.opts.fast) { if (X.opts.fast) G.scene = 'field'; else { X.afterBattle(); X.save(true); } return; }
      G.reward = { cards: picks, gold: gold || 0, rules: boost.fired.map(r => ({ name: r.name, folders: r.folders || [] })), hot: picks.map(c => boost.weight(c) > 1) }; G.scene = 'reward';
    };
    X.scenes.reward = {
      draw() {
        X.drawWorld(VH); X.dim();
        X.bigText('전투 승리', VW / 2, 30, 2, UI.accent);
        T.draw(ctx, (G.reward.gold ? '금 ' + G.reward.gold + ' 획득 · ' : '') + '덱에 넣을 카드를 한 장 고르세요', VW / 2, 64, { color: '#c8cce0', align: 'center' });
        const done = () => { G.reward = null; X.afterBattle(); X.save(true); };
        const cs = X.cs('reward'), cw = V.CW * cs, ch = V.CH * cs;
        const n = G.reward.cards.length, gap = Math.min(cw + 24, (VW - 24 - cw) / Math.max(1, n - 1)), x0 = Math.round((VW - (gap * (n - 1) + cw)) / 2);
        const y0 = Math.round(Math.max(86, Math.min(100, 100 - (ch - 116) / 2)));
        let tip = null;
        G.reward.cards.forEach((d, i) => {
          const x = Math.round(x0 + i * gap), hot = X.hot(x, y0 - 6, cw, ch + 6);
          X.card(d, x, hot ? y0 - 6 : y0, { selected: hot, now: X.now }, cs);
          T.draw(ctx, rarOf(d).name, x + cw / 2, y0 + ch + 8, { color: rarOf(d).color, align: 'center' });
          if (G.reward.hot && G.reward.hot[i]) T.draw(ctx, '▲ 확률 증가', x + cw / 2, y0 + ch + 22, { color: '#ffb347', align: 'center' });
          X.zone(x, y0 - 6, cw, ch + 6, () => { X.giveCard(d.id); done(); });
          if (hot) tip = [d, x];
        });
        (G.reward.rules || []).slice(0, 3).forEach((r, i) => T.draw(ctx, '◆ ' + r.name + ' — [' + r.folders.join(', ') + '] 카드가 더 잘 나온다', VW / 2, Math.max(256, y0 + ch + 38) + i * 15, { color: '#ffb347', align: 'center' }));
        X.button(VW / 2 - 50, 320, 100, 22, '받지 않기', done, { color: '#aab0c8' });
        if (tip) X.cardTip(tip[0], null, tip[1] - 68, 318);
      }
    };

    /* ---------- 탐험 화면의 정보 ---------- */
    X.fieldHud = function () {
      const p = G.player, lv = Number(S.expBase) > 0;
      // 위쪽 띠: 아이콘과 숫자 (하트 = 체력, 금화 = 금, 더미 = 덱 장수, 보석 = 정신력, 별 = 레벨 — 그림은 skin.js 의 게임 화면 그림)
      const gap = { t: '   ' };
      const segs = [{ icon: 'ic_heart' }, { t: p.hp + '/' + p.maxHp }, gap, { icon: 'ic_coin' }, { t: String(G.gold), color: '#ffe9a0' }, gap, { icon: 'ic_deck' }, { t: String(G.deck.length), color: '#c8cce0' }];
      if (X.mindMax() > 0) segs.push(gap, { icon: 'ic_gem' }, { t: X.mind() + '/' + X.mindMax() + (X.nearRest() && X.mind() < X.mindMax() ? ' ↑' : ''), color: '#e2c4ff' });
      if (lv) segs.push(gap, { icon: 'ic_star' }, { t: 'Lv ' + G.level, color: '#7dff8a' }, { t: ' ' + G.exp + '/' + X.expNeed(), color: '#7a80a0' });
      X.panel(4, 4, X.iconLine(segs, 0, 0, { dry: true }) + 13, 18);
      X.iconLine(segs, 10, 7);
      if (G.map.name) { const mw = T.measure(G.map.name, {}).w + 12; X.panel(VW - 68 - mw, 4, mw, 18); T.draw(ctx, G.map.name, VW - 68 - mw / 2, 7, { color: '#c8cce0', align: 'center' }); }
      X.button(VW - 62, 4, 58, 18, '메뉴', X.openMenu, { icon: 'ic_gear', kind: 'gray', color: '#c8cce0' });
      let y = 28;
      for (const id in G.quests) {
        const st = G.quests[id], q = CE.byId(P.quests, id);
        if (!q || st.s === 'done' || y > 80) continue;
        const [a, b] = X.questProgress(id), line = q.name + (b ? '  ' + a + '/' + b : '') + (st.s === 'ready' ? ' (달성)' : '');
        X.panel(4, y, T.measure(line, {}).w + 23, 16); X.icon('ic_quest', 9, y + 5); T.draw(ctx, line, 20, y + 2, { color: st.s === 'ready' ? '#7dff8a' : '#8fd3ff' });
        y += 19;
      }
      const dis = X.disarmable();
      if (dis.length && !X.busy) X.button(VW - 84, 28, 80, 18, '덫 해제', () => X.disarm(dis[0]), { color: '#ffb86b' });
      if (!G.dialog) T.draw(ctx, '이동: 방향키·WASD·클릭   말 걸기: 부딪히기   메뉴: Esc', VW / 2, VH - 16, { color: 'rgba(255,255,255,.5)', align: 'center' });
    };
    X.openMenu = () => { if (G.scene === 'field' && !X.busy && !G.dialog) { G.scene = 'menu'; X.sfx('click'); } };
    const waypoints = () => P.maps.filter(m => m.waypoint && G.visited[m.id] && m.id !== G.map.id);
    X.scenes.menu = {
      music: () => G.map.bgm || S.fieldBgm,
      draw() {
        X.drawWorld(VH); X.dim(0.7);
        const items = [['덱 편집', () => X.openDeck()], ['스탯' + (G.statPts > 0 ? ' (+' + G.statPts + ')' : ''), () => { G.scene = 'stats'; }], ['가방', () => { G.scene = 'bag'; }], ['장비·아티팩트', () => { G.scene = 'gear'; }], ['퀘스트', () => { G.scene = 'quests'; }]];
        if (waypoints().length) items.push(['빠른 이동', () => { G.scene = 'travel'; }]);
        items.push(['도감', () => { G.scene = 'codex'; }]);
        items.push(['저장하기', () => X.save()], ['제목으로', () => { G.scene = 'title'; }], ['닫기', back]);
        const top = 26;
        X.panel(VW / 2 - 80, top, 160, 34 + items.length * 27);
        T.draw(ctx, '메뉴', VW / 2, top + 10, { color: UI.accent, align: 'center', bold: true });
        items.forEach((it, i) => X.button(VW / 2 - 60, top + 30 + i * 27, 120, 22, it[0], it[1], i >= items.length - 2 ? { color: '#aab0c8' } : null));
      },
      key(k) { if (k === 'Escape' || k === 'm') back(); }
    };

    /* ---------- 스탯: 레벨이 오를 때 받은 점수를 나눠 준다 ---------- */
    X.scenes.stats = {
      music: () => G.map.bgm || S.fieldBgm,
      draw() {
        X.drawWorld(VH); X.dim(0.72);
        const k = X.statRule(), bo = X.bonus(), p = G.player, x0 = VW / 2 - 170, y0 = 40;
        X.panel(x0, y0, 340, 236);
        T.draw(ctx, '스탯', VW / 2, y0 + 8, { color: UI.accent, align: 'center', size: 14 });
        T.draw(ctx, [{ t: 'Lv ' + G.level, color: '#7dff8a' }, { t: '   남은 점수 ' }, { t: String(G.statPts || 0), color: G.statPts > 0 ? '#ffd75e' : '#8e94ab' }, { t: '   (레벨이 오를 때마다 +' + k.points + ')', color: '#8e94ab' }], VW / 2, y0 + 30, { align: 'center' });
        const now = { str: '주는 피해 +' + bo.dmg, agi: '한 번에 ' + ((p.def.step == null ? 1 : p.def.step) + bo.move) + '칸 · 설치물 회수 ' + X.recoverChance() + '%', mind: '최대 정신력 ' + X.mindMax(), ap: '최대 행동력 ' + ((p.def.energy || 3) + bo.energy) };
        X.STATS.forEach((s, i) => {
          const y = y0 + 54 + i * 40;
          X.panel(x0 + 10, y, 320, 34, '#1d2030');
          T.draw(ctx, [{ t: s[1] + '  ', color: '#ffffff' }, { t: String(G.stats[s[0]] || 0), color: '#ffd75e' }], x0 + 18, y + 4, { size: 13 });
          T.draw(ctx, now[s[0]], x0 + 110, y + 4, { color: '#8fd3ff', fitW: 170 });
          T.draw(ctx, s[2], x0 + 18, y + 19, { color: '#8e94ab', size: 10, fitW: 262 });
          X.button(x0 + 292, y + 6, 30, 22, '+1', () => X.addStat(s[0]), { off: !(G.statPts > 0), color: '#7dff8a' });
        });
        X.button(VW / 2 - 40, y0 + 208, 80, 20, '닫기', () => { G.scene = 'menu'; }, { color: '#aab0c8' });
      },
      key(k) { if (k === 'Escape') G.scene = 'menu'; else if (/^[1-4]$/.test(k)) X.addStat(X.STATS[k - 1][0]); }
    };

    /* ---------- 덱: 넣고 빼기 · 강화 · 진화 · 합성 · 인챈트 · 카드 없애기 ---------- */
    const D = { tab: 'deck', page: 0, sel: null, mode: null, mats: [], msg: '', service: null, cost: 0 };
    const upCost = (c) => (Number(S.upgradeCost) || 20) * ((c.lv || 0) + 1);
    const evoCost = (c) => (Number(S.upgradeCost) || 20) * ((c.def.maxLv || 0) + 2);
    const where = (c) => G.deck.includes(c) ? G.deck : G.box;
    const drop = (c) => { const l = where(c), i = l.indexOf(c); if (i >= 0) l.splice(i, 1); };
    const keyOf = (cards) => cards.map(c => c.def.id).sort().join('+');
    // 합성 결과 찾기: ① 카드 짝이 정확히 맞는 조합법 ② "같은 등급 N장 → 윗등급 1장" 규칙
    function findRecipe(cards) {
      const k = keyOf(cards);
      const exact = P.recipes.find(r => !r.rule && CE.byId(P.cards, r.result) && [r.a, r.b, r.c].filter(Boolean).sort().join('+') === k);
      if (exact) return { r: exact, result: CE.byId(P.cards, exact.result) };
      const rar = cards[0].def.rarity;
      const rule = P.recipes.find(r => r.rule && r.rarity === rar && (Number(r.n) || 2) === cards.length && cards.every(c => c.def.rarity === rar));
      if (rule) {
        const all = P.cards.filter(c => c.rarity === rule.resultRarity && c.reward !== false), fit = X.cardFits ? all.filter(X.cardFits) : all; // 전투 방식이 있어야 쓸모 있는 카드(불빛·유혹 — modes.js)는 그 방식이 나오는 게임에서만 나온다
        const pool = fit.length ? fit : all;
        if (pool.length) return { r: rule, result: pool[X.rand(0, pool.length - 1)], random: true };
      }
      return null;
    }
    // service: null(메뉴에서) | 'forge'(대장간) | 'remove'(카드 없애기). 설정에서 "대장간에서만"을 켜면 메뉴에서는 넣고 빼기만 된다
    X.openDeck = function (service, cost) { D.tab = 'deck'; D.page = 0; D.sel = G.deck[0] || null; D.mode = null; D.mats = []; D.msg = ''; D.service = service || null; D.cost = cost || 0; G.scene = 'deck'; };
    // 합성: 조합이 맞으면 새 카드, 틀리면 바탕 카드의 주 수치만 재료 수만큼 강화된다. 재료 카드는 어느 쪽이든 사라진다.
    X.fuse = function (base, mats) {
      mats = Array.isArray(mats) ? mats : [mats];
      const all = [base].concat(mats), hit = findRecipe(all), key = keyOf(all);
      mats.forEach(drop);
      if (hit) {
        const res = X.mkCard(hit.result, { ench: base.ench.slice() });
        const l = where(base); l[l.indexOf(base)] = res;
        if (!hit.random) G.known[key] = 1;
        X.sfx('quest'); X.emit('fuse', { ok: true, card: res });
        return { ok: true, card: res };
      }
      const k = CE.primaryKey(base.def), inc = k ? Math.max(1, CE.upInc(base.def, k)) * mats.length : 0;
      if (k) base.plus[k] = (base.plus[k] || 0) + inc;
      X.sfx('block'); X.emit('fuse', { ok: false, card: base });
      return { ok: false, card: base, key: k, inc };
    };
    X.enchantCard = function (c, itemId) {
      const it = CE.byId(P.items, itemId), e = it && CE.byId(P.enchants, it.enchant);
      if (!e || !(G.items[itemId] > 0)) return '쓸 수 있는 인챈트가 없다';
      const slots = Number(S.enchantSlots) || 0;
      if (slots && c.ench.length >= slots) return '이 카드는 인챈트를 ' + slots + '개까지만 붙일 수 있다';
      if (Number(e.max) > 0 && c.ench.filter(id => id === e.id).length >= e.max) return e.name + '은(는) ' + e.max + '번까지만 겹칠 수 있다';
      c.ench.push(e.id); X.addItem(itemId, -1); X.sfx('quest'); X.emit('enchant', { card: c, enchant: e });
      return '';
    };
    // 인챈트 떼기: 금을 내고 떼며, 그 인챈트의 주문서 아이템이 있으면 돌려받는다
    X.removeEnchant = function (c, idx) {
      const cost = Number(S.removeEnchantCost) || 0, id = c.ench[idx];
      if (id == null) return '';
      if (G.gold < cost) return '금이 부족하다';
      G.gold -= cost; c.ench.splice(idx, 1);
      const it = P.items.find(x => x.kind === 'enchant' && x.enchant === id);
      if (it) X.addItem(it.id, 1);
      X.sfx('click');
      return '인챈트를 떼었다' + (it ? ' (주문서를 돌려받았다)' : '');
    };
    X.scenes.deck = {
      music: () => G.map.bgm || S.fieldBgm,
      wheel(d) { D.page = Math.max(0, D.page + d); },
      key(k) { if (k === 'Escape') { if (D.mode) { D.mode = null; D.mats = []; } else G.scene = D.service ? 'field' : 'menu'; } },
      draw() {
        const forge = !S.forgeOnly || D.service === 'forge';
        head(D.service === 'forge' ? '대장간' : D.service === 'remove' ? '카드 없애기' : '덱 편집');
        const list = D.tab === 'deck' ? G.deck : G.box;
        X.button(84, 6, 96, 18, '덱 ' + G.deck.length + '/' + X.rule('deckMax', 30), () => { D.tab = 'deck'; D.page = 0; }, { on: D.tab === 'deck' });
        X.button(186, 6, 96, 18, '보관함 ' + G.box.length, () => { D.tab = 'box'; D.page = 0; }, { on: D.tab === 'box', color: '#8fd3ff' });
        const ds = X.cs('deck'), cw = V.CW * ds, ch = V.CH * ds, cols = Math.max(1, Math.floor(362 / (cw + 6))), rows = Math.max(1, Math.floor(250 / (ch + 6)));
        const per = cols * rows, pages = Math.max(1, Math.ceil(list.length / per));
        D.page = Math.min(D.page, pages - 1);
        list.slice(D.page * per, D.page * per + per).forEach((c, i) => {
          const x = Math.round(12 + (i % cols) * (cw + 6)), y = Math.round(32 + ((i / cols) | 0) * (ch + 6));
          X.card(c.def, x, y, { inst: c, now: X.now, selected: c === D.sel ? true : D.mats.includes(c) ? '#ffb86b' : false, disabled: D.mode === 'fuse' && c === D.sel }, ds);
          X.zone(x, y, cw, ch, () => {
            X.sfx('click'); D.msg = '';
            if (D.mode !== 'fuse') { D.sel = c; return; }
            if (c === D.sel) return;
            if (D.mats.includes(c)) D.mats = D.mats.filter(m => m !== c); else if (D.mats.length < 2) D.mats.push(c);
          });
        });
        if (!list.length) T.draw(ctx, D.tab === 'deck' ? '덱이 비어 있다' : '보관함이 비어 있다', 190, 140, { color: '#8e94ab', align: 'center' });
        X.button(120, 282, 40, 18, '◀', () => { D.page = Math.max(0, D.page - 1); }, { off: D.page <= 0 });
        T.draw(ctx, (D.page + 1) + ' / ' + pages, 190, 285, { color: '#aab0c8', align: 'center' });
        X.button(220, 282, 40, 18, '▶', () => { D.page++; }, { off: D.page >= pages - 1 });
        if (S.forgeOnly && !D.service) T.draw(ctx, '강화·합성·인챈트는 대장간에서 할 수 있다', 190, 310, { color: '#8e94ab', align: 'center' });
        // 오른쪽: 고른 카드
        const px = 376, pw = 256, c = D.sel;
        X.panel(px, 32, pw, 320);
        if (!c || (!G.deck.includes(c) && !G.box.includes(c))) { D.sel = null; T.draw(ctx, '카드를 고르세요', px + pw / 2, 150, { color: '#8e94ab', align: 'center' }); return; }
        const def = c.def, rar = rarOf(def);
        T.draw(ctx, def.name + (c.lv ? ' +' + c.lv : ''), px + 8, 38, { color: rar.color, bold: true });
        T.draw(ctx, rar.name + ' · ' + (CE.TYPE_NAMES[def.type] || '') + ' · 코스트 ' + CE.instCost(P, c) + ' · 강화 ' + (c.lv || 0) + '/' + (def.maxLv || 0), px + 8, 53, { color: '#8e94ab' });
        CE.drawRangeMini(ctx, def, px + pw - 62, 70, 6);
        const segs = CE.cardSegs(P, def, c).filter(sg => String(sg.t).indexOf('\n◆') !== 0);
        T.draw(ctx, segs, px + 8, 70, { maxW: pw - 80 });
        const en = c.ench.map(id => CE.byId(P.enchants, id)).filter(Boolean);
        T.draw(ctx, en.length ? en.map(e => '◆' + e.name + (e.desc ? ' — ' + e.desc : '')).join('\n') : '인챈트 없음', px + 8, Math.max(132, 74 + T.measure(segs, { maxW: pw - 80 }).h), { maxW: pw - 16, color: en.length ? '#d7a8ff' : '#5d6278', maxLines: 4 });
        const bx = px + 8, bw = 116, by = 204;
        if (D.mode === 'fuse') {
          T.draw(ctx, '바탕: ' + def.name + '\n재료: ' + (D.mats.length ? D.mats.map(m => m.def.name).join(', ') + ' (사라진다)' : '왼쪽에서 1~2장 고르세요 (덱·보관함 어디서든)'), bx, by, { maxW: pw - 16, color: '#ffb86b' });
          if (D.mats.length) {
            const all = [c].concat(D.mats), hit = findRecipe(all), known = hit && !hit.random && G.known[keyOf(all)];
            T.draw(ctx, known ? '결과: ' + hit.result.name : '결과: ??? — 조합이 맞으면 새 카드, 틀리면 바탕 카드의 주 수치만 오른다', bx, by + 40, { maxW: pw - 16, color: '#c8cce0' });
            X.button(bx, by + 86, bw, 20, '합성하기', () => {
              const res = X.fuse(c, D.mats);
              D.msg = res.ok ? '조합 성공! ' + res.card.def.name + ' 완성' : '조합법이 아니었다. ' + def.name + '의 ' + (res.key || '수치') + ' +' + (res.inc || 0);
              D.sel = res.card; D.mats = []; D.mode = null;
            });
          }
          X.button(bx + bw + 8, by + 86, bw, 20, '취소', () => { D.mode = null; D.mats = []; }, { color: '#aab0c8' });
        } else if (D.mode === 'ench') {
          const owned = Object.keys(G.items).map(id => CE.byId(P.items, id)).filter(it => it && it.kind === 'enchant' && CE.byId(P.enchants, it.enchant));
          T.draw(ctx, '붙이기', bx, by - 2, { color: '#d7a8ff' });
          if (!owned.length) T.draw(ctx, '주문서가 없다', bx, by + 14, { color: '#5d6278' });
          owned.slice(0, 4).forEach((it, i) => X.button(bx, by + 14 + i * 21, bw, 17, it.name.slice(0, 9) + ' ×' + G.items[it.id], () => { D.msg = X.enchantCard(c, it.id) || '인챈트를 붙였다'; }, { color: '#c77dff' }));
          T.draw(ctx, '떼기 (금 ' + (Number(S.removeEnchantCost) || 0) + ')', bx + bw + 8, by - 2, { color: '#aab0c8' });
          en.slice(0, 4).forEach((e, i) => X.button(bx + bw + 8, by + 14 + i * 21, bw, 17, e.name, () => { D.msg = X.removeEnchant(c, i); }, { color: '#aab0c8' }));
          X.button(bx + bw + 8, by + 104, bw, 18, '돌아가기', () => { D.mode = null; }, { color: '#aab0c8' });
        } else if (D.service === 'remove') {
          T.draw(ctx, '덱에서 영영 없앨 카드를 고르세요.', bx, by, { maxW: pw - 16, color: '#ffb86b' });
          X.button(bx, by + 26, pw - 16, 22, '이 카드 없애기 (금 ' + D.cost + ')', () => {
            if (G.gold < D.cost) { D.msg = '금이 부족하다'; return; }
            if (G.deck.includes(c) && G.deck.length <= X.rule('deckMin', 1)) { D.msg = '덱은 ' + X.rule('deckMin', 1) + '장 이상이어야 한다'; return; }
            G.gold -= D.cost; drop(c); D.sel = null; D.msg = def.name + ' 카드를 없앴다'; X.sfx('die');
          }, { color: '#ff8d8d' });
        } else {
          const inDeck = G.deck.includes(c);
          X.button(bx, by, bw, 20, inDeck ? '보관함으로' : '덱에 넣기', () => {
            if (inDeck && G.deck.length <= X.rule('deckMin', 1)) { D.msg = '덱은 ' + X.rule('deckMin', 1) + '장 이상이어야 한다'; return; }
            if (!inDeck && G.deck.length >= X.rule('deckMax', 30)) { D.msg = '덱이 가득 찼다'; return; }
            drop(c); (inDeck ? G.box : G.deck).push(c);
          });
          if (forge) {
            const maxed = (c.lv || 0) >= (def.maxLv || 0), evo = maxed && CE.byId(P.cards, def.evolve);
            if (evo) X.button(bx + bw + 8, by, bw, 20, '진화 (금 ' + evoCost(c) + ')', () => {
              if (G.gold < evoCost(c)) { D.msg = '금이 부족하다'; return; }
              G.gold -= evoCost(c); c.def = evo; c.lv = 0; c.plus = {}; X.sfx('quest'); D.msg = evo.name + '(으)로 진화했다!';
            }, { color: '#ffb347' });
            else X.button(bx + bw + 8, by, bw, 20, maxed ? '강화 끝' : '강화 (금 ' + upCost(c) + ')', () => {
              if (G.gold < upCost(c)) { D.msg = '금이 부족하다'; return; }
              G.gold -= upCost(c); c.lv = (c.lv || 0) + 1; X.sfx('quest'); D.msg = '강화했다';
            }, { off: maxed, color: '#7dff8a' });
            X.button(bx, by + 26, bw, 20, '합성…', () => { D.mode = 'fuse'; D.mats = []; D.msg = ''; }, { color: '#ffb86b' });
            X.button(bx + bw + 8, by + 26, bw, 20, '인챈트…', () => { D.mode = 'ench'; D.msg = ''; }, { color: '#c77dff' });
          }
        }
        // 카드가 덱 순서대로 나오는 캐릭터는 여기서 나오는 순서(동선)를 직접 짠다
        if (!D.mode && G.player.def.drawRule === 'order' && G.deck.includes(c)) {
          const i = G.deck.indexOf(c), mv = (d) => { G.deck.splice(i, 1); G.deck.splice(i + d, 0, c); D.page = Math.floor((i + d) / per); D.tab = 'deck'; };
          T.draw(ctx, '나오는 순서 ' + (i + 1) + ' / ' + G.deck.length, bx, by + 54, { color: '#8fd3ff' });
          X.button(bx + bw + 8, by + 50, 56, 20, '◀ 먼저', () => mv(-1), { off: i <= 0, color: '#8fd3ff' });
          X.button(bx + bw + 68, by + 50, 56, 20, '나중 ▶', () => mv(1), { off: i >= G.deck.length - 1, color: '#8fd3ff' });
        }
        if (D.msg) T.draw(ctx, D.msg, px + 8, 330, { maxW: pw - 16, color: '#7dff8a' });
      }
    };

    /* ---------- 가방 ---------- */
    // 같은 인챈트 주문서 여러 장을 윗단계 주문서 한 장으로 합친다
    X.mergeScroll = function (itemId) {
      const it = CE.byId(P.items, itemId), e = it && CE.byId(P.enchants, it.enchant), need = e && (Number(e.need) || 2);
      const up = e && P.items.find(x => x.kind === 'enchant' && x.enchant === e.upgradeTo);
      if (!up || (G.items[itemId] || 0) < need) return false;
      X.addItem(itemId, -need); X.addItem(up.id, 1); X.sfx('quest');
      return true;
    };
    let bagPage = 0;
    X.scenes.bag = {
      key(k) { if (k === 'Escape') G.scene = 'menu'; },
      wheel(d) { bagPage = Math.max(0, bagPage + d); },
      draw() {
        head('가방');
        const ids = Object.keys(G.items).filter(id => CE.byId(P.items, id));
        if (!ids.length) T.draw(ctx, '가진 아이템이 없다', VW / 2, 150, { color: '#8e94ab', align: 'center' });
        bagPage = Math.min(bagPage, Math.max(0, Math.ceil(ids.length / 10) - 1));
        ids.slice(bagPage * 10, bagPage * 10 + 10).forEach((id, i) => {
          const it = CE.byId(P.items, id), y = 36 + i * 30, sp = X.sprite(it.icon);
          X.panel(12, y, VW - 24, 26);
          if (sp) thumb24(sp, 16, y + 1);
          T.draw(ctx, [{ t: it.name, bold: true }, { t: '  ×' + G.items[id], color: UI.accent }], 46, y + 2, {});
          T.draw(ctx, itemLine(it), 46, y + 14, { color: '#8e94ab', maxW: 400, maxLines: 1 });
          if (['heal', 'card', 'code'].includes(it.kind)) X.button(VW - 80, y + 4, 62, 18, '쓰기', () => X.useItem(id));
          else if (it.kind === 'pack') X.button(VW - 80, y + 4, 62, 18, '열기', () => X.useItem(id), { color: '#ffb347' });
          else if (it.kind === 'equip') X.button(VW - 80, y + 4, 62, 18, '장비', () => X.equipItem(id), { color: '#8fd3ff' });
          else if (it.kind === 'enchant') {
            const e = CE.byId(P.enchants, it.enchant), up = e && P.items.find(x => x.kind === 'enchant' && x.enchant === e.upgradeTo);
            if (up) X.button(VW - 134, y + 4, 116, 18, (Number(e.need) || 2) + '장 → ' + up.name.slice(0, 6), () => X.mergeScroll(id), { off: G.items[id] < (Number(e.need) || 2), color: '#c77dff' });
          }
        });
        if (ids.length > 10) T.draw(ctx, '마우스 휠로 넘기기 ' + (bagPage + 1) + '/' + Math.ceil(ids.length / 10), VW / 2, VH - 16, { color: '#8e94ab', align: 'center' });
      }
    };

    /* ---------- 장비 · 유물 ---------- */
    X.scenes.gear = {
      key(k) { if (k === 'Escape') G.scene = 'menu'; },
      draw() {
        head('장비·아티팩트');
        SLOTS.forEach(([slot, label], i) => {
          const y = 34 + i * 30, it = CE.byId(P.items, G.equip[slot]), sp = it && X.sprite(it.icon);
          X.panel(12, y, 300, 26);
          T.draw(ctx, label, 18, y + 7, { color: '#8e94ab' });
          if (sp) thumb24(sp, 66, y + 1);
          T.draw(ctx, it ? it.name : '(비어 있음)', 96, y + 2, { color: it ? '#ffffff' : '#5d6278' });
          if (it) { T.draw(ctx, CE.bonusText(P, it), 96, y + 14, { color: '#8fd3ff', maxW: 150, maxLines: 1 }); X.button(254, y + 4, 52, 18, '빼기', () => X.unequip(slot), { color: '#aab0c8' }); }
        });
        T.draw(ctx, '가진 장비', 18, 130, { color: UI.accent });
        const eq = Object.keys(G.items).map(id => CE.byId(P.items, id)).filter(it => it && it.kind === 'equip');
        if (!eq.length) T.draw(ctx, '낄 수 있는 장비가 없다', 18, 148, { color: '#5d6278' });
        eq.slice(0, 7).forEach((it, i) => {
          const y = 146 + i * 28;
          X.panel(12, y, 300, 24);
          T.draw(ctx, [{ t: it.name }, { t: '  ' + (SLOTS.find(s => s[0] === (it.slot || 'weapon')) || ['', ''])[1], color: '#8e94ab' }], 18, y + 1, {});
          T.draw(ctx, CE.bonusText(P, it), 18, y + 12, { color: '#8fd3ff', maxW: 220, maxLines: 1 });
          X.button(254, y + 3, 52, 18, '끼기', () => X.equipItem(it.id), { color: '#8fd3ff' });
        });
        X.panel(322, 34, VW - 334, 316);
        T.draw(ctx, '아티팩트 ' + G.relics.length + '개', 330, 40, { color: '#ffb347', bold: true });
        if (!G.relics.length) T.draw(ctx, '아직 얻은 아티팩트가 없다', 330, 58, { color: '#5d6278' });
        G.relics.slice(0, 9).forEach((id, i) => {
          const it = CE.byId(P.items, id), y = 58 + i * 28, sp = it && X.sprite(it.icon);
          if (!it) return;
          if (sp) thumb24(sp, 330, y);
          T.draw(ctx, it.name, 360, y, { color: '#ffffff' });
          T.draw(ctx, CE.bonusText(P, it) || it.desc || '', 360, y + 12, { color: '#8e94ab', maxW: VW - 372, maxLines: 1 });
        });
        const b = X.bonus(), sum = [b.maxHp && '최대 체력 +' + b.maxHp, b.energy && '행동력 +' + b.energy, b.move && '이동 +' + b.move, b.hand && '손패 +' + b.hand, b.dmg && '피해 +' + b.dmg, b.block && '방어 +' + b.block].filter(Boolean).join(' · ');
        T.draw(ctx, '합계: ' + (sum || '없음'), 330, 328, { color: '#7dff8a', maxW: VW - 342 });
      }
    };

    /* ---------- 카드 팩 ---------- */
    // 팩 아이템을 쓰면 등급 확률에 따라 카드 여러 장이 나온다
    let pack = null;
    X.openPack = function (it) {
      const pool = X.cardPool().filter(c => !it.rarity || c.rarity === it.rarity);
      if (!pool.length) { X.toast('나올 카드가 없다'); return false; }
      const picks = [];
      for (let i = 0; i < (Number(it.count) || 3); i++) {
        const tot = pool.reduce((s, c) => s + (rarOf(c).weight || 1), 0);
        let r = Math.random() * tot, k = 0;
        for (; k < pool.length - 1; k++) { r -= rarOf(pool[k]).weight || 1; if (r <= 0) break; }
        picks.push(pool[k]);
      }
      picks.forEach(d => X.giveCard(d.id, true));
      pack = { name: it.name, cards: picks, t: X.now }; G.scene = 'pack'; X.sfx('quest');
      return true;
    };
    X.scenes.pack = {
      key(k) { if (k === 'Enter' || k === ' ' || k === 'Escape') G.scene = 'bag'; },
      draw() {
        X.drawWorld(VH); X.dim(0.88);
        X.bigText(pack.name, VW / 2, 26, 2, UI.accent);
        const ps = X.cs('pack'), CW = V.CW * ps, CH = V.CH * ps, py = Math.round(Math.max(64, Math.min(96, 96 - (CH - 116) / 2)));
        const n = pack.cards.length, gap = Math.min(CW + 14, (VW - 40 - CW) / Math.max(1, n - 1)), x0 = (VW - (gap * (n - 1) + CW)) >> 1;
        let tip = null;
        pack.cards.forEach((d, i) => {
          const shown = X.now - pack.t > 250 + i * 220, x = x0 + i * gap;
          if (!shown) { X.panel(x, py, CW, CH, '#2a2c38'); T.draw(ctx, '?', x + CW / 2, py + CH / 2 - 8, { color: '#5d6278', align: 'center' }); return; }
          X.card(d, x, py, { now: X.now }, ps);
          T.draw(ctx, rarOf(d).name, x + CW / 2, py + CH + 6, { color: rarOf(d).color, align: 'center' });
          if (X.hot(x, py, CW, CH)) tip = [d, x];
        });
        X.button(VW / 2 - 50, 314, 100, 22, '확인', () => { G.scene = 'bag'; });
        if (tip) X.cardTip(tip[0], null, tip[1] - 68, 296);
      }
    };

    /* ---------- 도감: 지금까지 얻어 본 카드와 알아낸 조합 ---------- */
    let cxPage = 0;
    X.scenes.codex = {
      key(k) { if (k === 'Escape') G.scene = 'menu'; },
      wheel(d) { cxPage = Math.max(0, cxPage + d); },
      draw() {
        head('도감');
        const all = P.cards.filter(c => c.reward !== false || G.codex[c.id]).sort((a, b) => P.rarities.findIndex(r => r.id === a.rarity) - P.rarities.findIndex(r => r.id === b.rarity));
        const got = all.filter(c => G.codex[c.id]).length, xs = X.cs('codex'), CW = V.CW * xs, CH = V.CH * xs, cols = Math.max(1, Math.floor((VW - 16) / (CW + 6))), rows = Math.max(1, Math.floor(250 / (CH + 6))), per = cols * rows, pages = Math.max(1, Math.ceil(all.length / per));
        cxPage = Math.min(cxPage, pages - 1);
        T.draw(ctx, '모은 카드 ' + got + ' / ' + all.length, 84, 10, { color: '#c8cce0' });
        let tip = null;
        all.slice(cxPage * per, cxPage * per + per).forEach((d, i) => {
          const x = Math.round(14 + (i % cols) * (CW + 6)), y = Math.round(32 + ((i / cols) | 0) * (CH + 6));
          if (G.codex[d.id]) { X.card(d, x, y, { now: X.now }, xs); if (X.hot(x, y, CW, CH)) tip = [d, x, y]; }
          else { X.panel(x, y, CW, CH, '#20222e'); T.draw(ctx, '?', x + CW / 2, y + CH * 0.42, { color: '#454a63', align: 'center' }); T.draw(ctx, rarOf(d).name, x + CW / 2, y + CH - 20, { color: CE.shade(rarOf(d).color, 0.6), align: 'center' }); }
        });
        X.button(VW / 2 - 70, 282, 40, 18, '◀', () => { cxPage = Math.max(0, cxPage - 1); }, { off: cxPage <= 0 });
        T.draw(ctx, (cxPage + 1) + ' / ' + pages, VW / 2, 285, { color: '#aab0c8', align: 'center' });
        X.button(VW / 2 + 30, 282, 40, 18, '▶', () => { cxPage++; }, { off: cxPage >= pages - 1 });
        const known = Object.keys(G.known).map(k => { const ids = k.split('+'), r = P.recipes.find(r => !r.rule && [r.a, r.b, r.c].filter(Boolean).sort().join('+') === k); return r ? ids.map(id => (CE.byId(P.cards, id) || {}).name).join(' + ') + ' → ' + (CE.byId(P.cards, r.result) || {}).name : ''; }).filter(Boolean);
        T.draw(ctx, '알아낸 조합 ' + known.length + ' / ' + P.recipes.filter(r => !r.rule).length + (known.length ? ': ' + known.join(' · ') : ''), 14, 310, { color: '#ffb86b', maxW: VW - 28, maxLines: 3 });
        if (tip) X.cardTip(tip[0], null, tip[1] - 60, tip[2] > 120 ? tip[2] - 4 : tip[2] + CH + 90);
      }
    };

    /* ---------- 빠른 이동 ---------- */
    X.scenes.travel = {
      key(k) { if (k === 'Escape') G.scene = 'menu'; },
      draw() {
        head('빠른 이동');
        const ws = waypoints();
        if (!ws.length) T.draw(ctx, '갈 수 있는 곳이 없다', VW / 2, 150, { color: '#8e94ab', align: 'center' });
        ws.slice(0, 10).forEach((m, i) => X.button(VW / 2 - 110, 44 + i * 28, 220, 22, m.name, () => { X.sfx('door'); X.enterMap(m.id); }));
        T.draw(ctx, '한 번 가 본 "이동 지점" 맵으로 바로 간다', VW / 2, VH - 20, { color: '#8e94ab', align: 'center' });
      }
    };

    /* ---------- 상점 ---------- */
    // 상점 오브젝트 { goods:[{kind: card|item, id, price, stock(0=무제한)}], pick(무작위로 이만큼만 진열, 0=전부), buys(물건을 사 줌), rate(사 주는 값 %), healPrice, removePrice }
    let shop = null, shopPage = 0, shopTab = 'buy', shopKey = '';
    X.openShop = function (o) { shop = o; shopPage = 0; shopTab = 'buy'; shopKey = G.map.id + ':' + G.map.objects.indexOf(o); G.scene = 'shop'; X.sfx('click'); };
    // 진열: "무작위 진열"이면 이 맵에 들어와 있는 동안은 같은 물건이 놓여 있다 (맵을 나갔다 오면 바뀐다)
    function shopGoods() {
      const all = ((shop && shop.goods) || []).map((gd, i) => ({ gd, i, def: CE.byId(gd.kind === 'card' ? P.cards : P.items, gd.id) })).filter(o => o.def);
      const n = Number(shop && shop.pick) || 0;
      if (!(n > 0) || n >= all.length) return all;
      let pick = G.shopPick[shopKey];
      if (!pick) { const idx = all.map(o => o.i); pick = []; while (pick.length < n && idx.length) pick.push(idx.splice(X.rand(0, idx.length - 1), 1)[0]); G.shopPick[shopKey] = pick; }
      return all.filter(o => pick.includes(o.i));
    }
    const sellPrice = (it) => Math.floor((Number(it.price) || 0) * (Number(shop && shop.rate) || Number(S.sellRate) || 50) / 100);
    // 아티팩트·장비의 "상점 할인 %" 를 뺀 값 (최대 90%)
    const cut = (price) => Math.ceil(price * (100 - Math.max(0, Math.min(90, X.bonus().shop))) / 100);
    // 보관함의 카드를 팔 때 값: 등급이 높을수록, 강화할수록 비싸다 (설정의 cardSell × 등급 순서)
    const cardSell = (c) => (Number(S.cardSell) || 8) * (Math.max(0, P.rarities.findIndex(r => r.id === c.def.rarity)) + 1) + (c.lv || 0) * 5;
    X.scenes.shop = {
      key(k) { if (k === 'Escape') back(); },
      wheel(d) { shopPage = Math.max(0, shopPage + d); },
      draw() {
        head((shop && shop.name) || '상점');
        const buys = !!(shop && shop.buys), p = G.player;
        let bx = 84;
        if (buys) {
          X.button(bx, 6, 60, 18, '사기', () => { shopTab = 'buy'; shopPage = 0; }, { on: shopTab === 'buy' }); bx += 64;
          X.button(bx, 6, 60, 18, '팔기', () => { shopTab = 'sell'; shopPage = 0; }, { on: shopTab === 'sell', color: '#8fd3ff' }); bx += 70;
        } else shopTab = 'buy';
        const heal = Number(shop && shop.healPrice) || 0, rem = Number(shop && shop.removePrice) || 0;
        if (heal > 0) { X.button(bx, 6, 112, 18, '체력 회복 (금 ' + heal + ')', () => { G.gold -= heal; p.hp = p.maxHp; X.sfx('heal'); X.toast('체력이 모두 회복됐다', '#7dff8a'); }, { off: G.gold < heal || p.hp >= p.maxHp, color: '#7dff8a' }); bx += 116; }
        if (rem > 0) { X.button(bx, 6, 116, 18, '카드 없애기 (금 ' + rem + ')', () => X.openDeck('remove', rem), { color: '#ff8d8d' }); bx += 120; }
        const rr = Number(shop && shop.reroll) || 0; // 무작위 진열을 금을 내고 다시 뽑는다
        if (rr > 0 && Number(shop.pick) > 0 && shopTab === 'buy') X.button(Math.min(bx, VW - 250), heal > 0 && rem > 0 ? VH - 22 : 6, 108, heal > 0 && rem > 0 ? 16 : 18, '물건 바꾸기 (금 ' + rr + ')', () => { G.gold -= rr; delete G.shopPick[shopKey]; shopPage = 0; X.sfx('coin'); }, { off: G.gold < rr, color: '#c8cce0' });
        const pager = (n) => {
          shopPage = Math.min(shopPage, Math.max(0, Math.ceil(n / 10) - 1));
          if (n > 10) { X.button(VW / 2 - 60, VH - 22, 40, 16, '◀', () => { shopPage = Math.max(0, shopPage - 1); }, { off: shopPage <= 0 }); T.draw(ctx, (shopPage + 1) + ' / ' + Math.ceil(n / 10), VW / 2, VH - 20, { color: '#aab0c8', align: 'center' }); X.button(VW / 2 + 20, VH - 22, 40, 16, '▶', () => { shopPage++; }, { off: shopPage >= Math.ceil(n / 10) - 1 }); }
        };
        if (shopTab === 'sell') { // 가진 아이템을 판다 (열쇠·값이 0인 것은 팔 수 없다)
          const mine = Object.keys(G.items).map(id => CE.byId(P.items, id)).filter(it => it && it.kind !== 'key' && sellPrice(it) > 0).concat(shop.buyCards === false ? [] : G.box.map(c => ({ inst: c })));
          if (!mine.length) T.draw(ctx, '팔 수 있는 물건이 없다 (카드는 보관함에 든 것만 팔 수 있다)', VW / 2, 150, { color: '#8e94ab', align: 'center' });
          pager(mine.length);
          mine.slice(shopPage * 10, shopPage * 10 + 10).forEach((it, i) => {
            if (it.inst) { // 보관함의 카드
              const c = it.inst, y = 36 + i * 30, sp = X.sprite(c.def.art), price = cardSell(c);
              X.panel(12, y, VW - 24, 26, X.hot(12, y, VW - 24, 26) ? '#20243a' : UI.panel);
              if (sp) thumb24(sp, 16, y + 1);
              T.draw(ctx, [{ t: c.def.name + (c.lv ? ' +' + c.lv : ''), bold: true, color: rarOf(c.def).color }, { t: '  카드 (보관함)', color: '#8e94ab' }], 46, y + 2, {});
              T.draw(ctx, CE.cardText(c.def, CE.instBonus(P, c)).map(s => s.t).join(''), 46, y + 14, { color: '#8e94ab', maxW: 420, maxLines: 1 });
              T.draw(ctx, '금 +' + price, VW - 90, y + 8, { color: '#7dff8a', align: 'right' });
              X.button(VW - 80, y + 4, 62, 18, '팔기', () => { const k = G.box.indexOf(c); if (k >= 0) { G.box.splice(k, 1); G.gold += price; X.sfx('coin'); } }, { color: '#8fd3ff' });
              return;
            }
            const y = 36 + i * 30, sp = X.sprite(it.icon), price = sellPrice(it);
            X.panel(12, y, VW - 24, 26, X.hot(12, y, VW - 24, 26) ? '#20243a' : UI.panel);
            if (sp) thumb24(sp, 16, y + 1);
            T.draw(ctx, [{ t: it.name, bold: true }, { t: '  ×' + G.items[it.id], color: UI.accent }], 46, y + 2, {});
            T.draw(ctx, itemLine(it), 46, y + 14, { color: '#8e94ab', maxW: 420, maxLines: 1 });
            T.draw(ctx, '금 +' + price, VW - 90, y + 8, { color: '#7dff8a', align: 'right' });
            X.button(VW - 80, y + 4, 62, 18, '팔기', () => { X.addItem(it.id, -1); G.gold += price; X.sfx('coin'); }, { color: '#8fd3ff' });
          });
          return;
        }
        let tip = null;
        const goods = shopGoods();
        if (!goods.length) T.draw(ctx, '파는 물건이 없다', VW / 2, 150, { color: '#8e94ab', align: 'center' });
        pager(goods.length);
        goods.slice(shopPage * 10, shopPage * 10 + 10).forEach((o, i) => {
          const y = 36 + i * 30, isCard = o.gd.kind === 'card', sp = X.sprite(isCard ? o.def.art : o.def.icon), off = Math.max(0, Math.min(95, Number(o.gd.off) || 0)), price = cut(Math.ceil((Number(o.gd.price) || 0) * (100 - off) / 100));
          const stock = Number(o.gd.stock) || 0, skey = shopKey + ':' + o.i, left = stock > 0 ? Math.max(0, stock - (G.stock[skey] || 0)) : -1;
          X.panel(12, y, VW - 24, 26, X.hot(12, y, VW - 24, 26) ? '#20243a' : UI.panel);
          if (sp) thumb24(sp, 16, y + 1);
          const own = isCard ? 0 : (G.items[o.def.id] || 0);
          T.draw(ctx, [{ t: o.def.name, bold: true, color: isCard ? rarOf(o.def).color : '#ffffff' }, { t: isCard ? '  카드' : '  ' + ({ relic: '아티팩트', equip: '장비' }[o.def.kind] || '아이템') + (own ? ' (가진 수 ' + own + ')' : ''), color: '#8e94ab' },
            left >= 0 ? { t: '  남은 수 ' + left, color: left ? '#ffb86b' : '#ff7a7a' } : { t: '' }, off ? { t: '  세일 -' + off + '%', color: '#ff8d8d', bold: true } : { t: '' }], 46, y + 2, {});
          T.draw(ctx, isCard ? CE.cardText(o.def).map(s => s.t).join('') : itemLine(o.def), 46, y + 14, { color: '#8e94ab', maxW: 420, maxLines: 1 });
          T.draw(ctx, '금 ' + price, VW - 90, y + 8, { color: G.gold >= price ? '#ffd75e' : '#ff7a7a', align: 'right' });
          const sold = !isCard && o.def.kind === 'relic' && G.relics.includes(o.def.id);
          X.button(VW - 80, y + 4, 62, 18, sold ? '보유' : left === 0 ? '품절' : '사기', () => {
            G.gold -= price; X.sfx('coin');
            if (stock > 0) G.stock[skey] = (G.stock[skey] || 0) + 1;
            if (isCard) X.giveCard(o.def.id); else X.addItem(o.def.id, 1);
            X.emit('buy', { shop, good: o.gd, def: o.def });
          }, { off: G.gold < price || sold || left === 0 });
          if (isCard && X.hot(12, y, VW - 110, 26)) tip = [o.def, y];
        });
        if (tip) X.cardTip(tip[0], null, 300, Math.max(120, tip[1] > 180 ? tip[1] - 4 : tip[1] + 150));
      }
    };

    /* ---------- 퀘스트 목록 ---------- */
    X.scenes.quests = {
      key(k) { if (k === 'Escape') G.scene = 'menu'; },
      draw() {
        head('퀘스트');
        const ids = Object.keys(G.quests).filter(id => CE.byId(P.quests, id));
        if (!ids.length) T.draw(ctx, '받은 퀘스트가 없다', VW / 2, 150, { color: '#8e94ab', align: 'center' });
        ids.sort((a, b) => (G.quests[a].s === 'done') - (G.quests[b].s === 'done')).slice(0, 7).forEach((id, i) => {
          const q = CE.byId(P.quests, id), st = G.quests[id], y = 36 + i * 44, [a, b] = X.questProgress(id), r = q.reward || {};
          X.panel(12, y, VW - 24, 40);
          T.draw(ctx, [{ t: q.name, bold: true, color: st.s === 'done' ? '#7dff8a' : '#ffffff' }, { t: st.s === 'done' ? '  완료' : st.s === 'ready' ? '  목표 달성' : b ? '  ' + a + '/' + b : '', color: '#8fd3ff' }], 18, y + 3, {});
          T.draw(ctx, q.desc || '', 18, y + 16, { color: '#aab0c8', maxW: VW - 180, maxLines: 2 });
          const rw = [r.gold ? '금 ' + r.gold : '', r.exp ? '경험치 ' + r.exp : '', r.item && CE.byId(P.items, r.item) ? CE.byId(P.items, r.item).name : '', r.card && CE.byId(P.cards, r.card) ? '카드 ' + CE.byId(P.cards, r.card).name : ''].filter(Boolean).join(', ');
          if (rw) T.draw(ctx, '보상: ' + rw, VW - 18, y + 3, { color: '#ffd75e', align: 'right' });
        });
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
