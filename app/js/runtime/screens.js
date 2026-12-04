/* 게임 런타임 4/4 — 화면들: 제목, 결과, 보상, 메뉴, 덱 편집(강화·합성·인챈트·진화), 가방, 상점, 퀘스트 */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH, CW, CH } = CE.VIEW;

  CE.parts.push(function (X) {
    const { P, S, G, ctx, UI } = X;
    const SC = P.screens;
    const rarOf = (def) => CE.byId(P.rarities, def.rarity) || { name: '?', color: '#888888', weight: 1 };
    const back = () => { G.scene = 'field'; };
    const head = (title) => {
      X.drawWorld(VH); X.dim(0.86);
      T.draw(ctx, title, 12, 10, { color: UI.accent, bold: true });
      T.draw(ctx, '금 ' + G.gold, VW - 76, 10, { color: '#ffd75e', align: 'right' });
      X.button(VW - 66, 6, 58, 18, '닫기', back);
    };

    /* ---------- 제목 · 결과 ---------- */
    X.scenes.title = {
      music: () => S.titleBgm,
      draw() {
        const sc = SC.title || {}, has = !!X.readSave();
        X.backdrop(sc);
        X.bigText(sc.text || P.name || '제목 없음', VW / 2, 86, 3, sc.color || UI.accent);
        if (sc.sub) T.draw(ctx, sc.sub, VW / 2, 146, { color: '#c8cce0', align: 'center', maxW: 520 });
        if (has) X.button(VW / 2 - 60, 196, 120, 24, '이어하기', () => X.loadGame());
        X.button(VW / 2 - 60, has ? 226 : 206, 120, 24, sc.startLabel || '시작하기', X.newGame, has ? { color: '#aab0c8' } : null);
        T.draw(ctx, 'Enter 또는 클릭', VW / 2, has ? 258 : 240, { color: 'rgba(255,255,255,.4)', align: 'center' });
      },
      key(k) { if (k === ' ' || k === 'Enter') { if (!X.loadGame()) X.newGame(); } }
    };
    X.scenes.end = {
      draw() {
        const sc = (G.end.win ? SC.win : SC.lose) || {};
        X.backdrop(sc);
        X.bigText(sc.text || (G.end.win ? '승리!' : '패배…'), VW / 2, 100, 3, sc.color || (G.end.win ? UI.accent : '#ff7a7a'));
        if (sc.sub) T.draw(ctx, sc.sub, VW / 2, 158, { color: '#c8cce0', align: 'center', maxW: 520 });
        if (!G.end.win && X.readSave()) X.button(VW / 2 - 60, 200, 120, 24, '마지막 저장부터', () => X.loadGame());
        X.button(VW / 2 - 60, 230, 120, 24, '처음으로', () => { G.scene = 'title'; }, { color: '#aab0c8' });
      }
    };

    /* ---------- 전투 보상 ---------- */
    X.offerReward = function (gold) {
      const pool = P.cards.filter(c => c.reward !== false), picks = [];
      for (let i = 0; i < 3 && pool.length; i++) {
        const tot = pool.reduce((s, c) => s + (rarOf(c).weight || 1), 0);
        let r = Math.random() * tot, k = 0;
        for (; k < pool.length - 1; k++) { r -= rarOf(pool[k]).weight || 1; if (r <= 0) break; }
        picks.push(pool.splice(k, 1)[0]);
      }
      if (!picks.length) { G.scene = 'field'; X.save(true); return; }
      G.reward = { cards: picks, gold: gold || 0 }; G.scene = 'reward';
    };
    X.scenes.reward = {
      draw() {
        X.drawWorld(VH); X.dim();
        X.bigText('전투 승리', VW / 2, 30, 2, UI.accent);
        T.draw(ctx, (G.reward.gold ? '금 ' + G.reward.gold + ' 획득 · ' : '') + '덱에 넣을 카드를 한 장 고르세요', VW / 2, 64, { color: '#c8cce0', align: 'center' });
        const done = () => { G.reward = null; G.scene = 'field'; X.save(true); };
        const n = G.reward.cards.length, x0 = (VW - (n * (CW + 24) - 24)) >> 1;
        let tip = null;
        G.reward.cards.forEach((d, i) => {
          const x = x0 + i * (CW + 24), hot = X.hot(x, 94, CW, CH + 6);
          CE.drawCard(ctx, P, d, x, hot ? 94 : 100, { selected: hot, now: X.now });
          T.draw(ctx, rarOf(d).name, x + CW / 2, 224, { color: rarOf(d).color, align: 'center' });
          X.zone(x, 94, CW, CH + 6, () => { X.giveCard(d.id); done(); });
          if (hot) tip = [d, x];
        });
        X.button(VW / 2 - 50, 320, 100, 22, '받지 않기', done, { color: '#aab0c8' });
        if (tip) X.cardTip(tip[0], null, tip[1] - 68, 318);
      }
    };

    /* ---------- 탐험 화면의 정보 ---------- */
    X.fieldHud = function () {
      const p = G.player;
      X.panel(4, 4, 196, 18);
      T.draw(ctx, [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  금 ', color: '#ffd75e' }, { t: String(G.gold) }, { t: '  덱 ' + G.deck.length, color: '#aab0c8' }], 9, 7, {});
      T.draw(ctx, G.map.name || '', VW - 70, 8, { color: '#aab0c8', align: 'right' });
      X.button(VW - 62, 4, 58, 18, '메뉴', X.openMenu);
      let y = 28;
      for (const id in G.quests) {
        const st = G.quests[id], q = CE.byId(P.quests, id);
        if (!q || st.s === 'done' || y > 80) continue;
        const [a, b] = X.questProgress(id), line = '◆ ' + q.name + (b ? '  ' + a + '/' + b : '') + (st.s === 'ready' ? ' (달성)' : '');
        X.panel(4, y, T.measure(line, {}).w + 10, 16, 'rgba(10,11,18,.7)'); T.draw(ctx, line, 9, y + 2, { color: st.s === 'ready' ? '#7dff8a' : '#8fd3ff' });
        y += 19;
      }
      if (!G.dialog) T.draw(ctx, '이동: 방향키·WASD·클릭   말 걸기: 부딪히기   메뉴: Esc', VW / 2, VH - 16, { color: 'rgba(255,255,255,.5)', align: 'center' });
    };
    X.openMenu = () => { if (G.scene === 'field' && !X.busy && !G.dialog) { G.scene = 'menu'; X.sfx('click'); } };
    X.scenes.menu = {
      music: () => G.map.bgm || S.fieldBgm,
      draw() {
        X.drawWorld(VH); X.dim(0.7);
        const items = [['덱 편집', () => X.openDeck()], ['가방', () => { G.scene = 'bag'; }], ['퀘스트', () => { G.scene = 'quests'; }],
          ['저장하기', () => X.save()], ['제목으로', () => { G.scene = 'title'; }], ['닫기', back]];
        X.panel(VW / 2 - 80, 70, 160, 34 + items.length * 28);
        T.draw(ctx, '메뉴', VW / 2, 80, { color: UI.accent, align: 'center', bold: true });
        items.forEach((it, i) => X.button(VW / 2 - 60, 102 + i * 28, 120, 22, it[0], it[1], i > 3 ? { color: '#aab0c8' } : null));
      },
      key(k) { if (k === 'Escape' || k === 'm') back(); }
    };

    /* ---------- 덱 편집: 넣고 빼기 · 강화 · 진화 · 합성 · 인챈트 ---------- */
    const D = { tab: 'deck', page: 0, sel: null, mode: null, mat: null, msg: '' };
    const upCost = (c) => (Number(S.upgradeCost) || 20) * ((c.lv || 0) + 1);
    const evoCost = (c) => (Number(S.upgradeCost) || 20) * ((c.def.maxLv || 0) + 2);
    const where = (c) => G.deck.includes(c) ? G.deck : G.box;
    const drop = (c) => { const l = where(c), i = l.indexOf(c); if (i >= 0) l.splice(i, 1); };
    const recipeOf = (a, b) => P.recipes.find(r => CE.byId(P.cards, r.result) && ((r.a === a.def.id && r.b === b.def.id) || (r.a === b.def.id && r.b === a.def.id)));
    X.openDeck = function () { D.tab = 'deck'; D.page = 0; D.sel = G.deck[0] || null; D.mode = null; D.mat = null; D.msg = ''; G.scene = 'deck'; };
    // 합성: 조합법이 맞으면 새 카드, 틀리면 바탕 카드의 주 수치만 강화된다. 재료 카드는 어느 쪽이든 사라진다.
    X.fuse = function (base, mat) {
      const r = recipeOf(base, mat);
      drop(mat);
      if (r) {
        const res = X.mkCard(CE.byId(P.cards, r.result), { ench: base.ench.slice() });
        const l = where(base); l[l.indexOf(base)] = res;
        G.known[r.a + '+' + r.b] = 1;
        X.sfx('quest'); X.emit('fuse', { ok: true, card: res });
        return { ok: true, card: res };
      }
      const k = CE.primaryKey(base.def), inc = k ? Math.max(1, CE.upInc(base.def, k)) : 0;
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
    X.scenes.deck = {
      music: () => G.map.bgm || S.fieldBgm,
      wheel(d) { D.page = Math.max(0, D.page + d); },
      key(k) { if (k === 'Escape') { if (D.mode) { D.mode = null; D.mat = null; } else G.scene = 'menu'; } },
      draw() {
        head('덱 편집');
        const list = D.tab === 'deck' ? G.deck : G.box;
        X.button(84, 6, 96, 18, '덱 ' + G.deck.length + '/' + (S.deckMax || 30), () => { D.tab = 'deck'; D.page = 0; }, { on: D.tab === 'deck' });
        X.button(186, 6, 96, 18, '보관함 ' + G.box.length, () => { D.tab = 'box'; D.page = 0; }, { on: D.tab === 'box', color: '#8fd3ff' });
        const per = 8, pages = Math.max(1, Math.ceil(list.length / per));
        D.page = Math.min(D.page, pages - 1);
        list.slice(D.page * per, D.page * per + per).forEach((c, i) => {
          const x = 12 + (i % 4) * 90, y = 32 + ((i / 4) | 0) * 122;
          CE.drawCard(ctx, P, c.def, x, y, { inst: c, now: X.now, selected: c === D.sel ? true : c === D.mat ? '#ffb86b' : false, disabled: D.mode === 'fuse' && c === D.sel });
          X.zone(x, y, CW, CH, () => { X.sfx('click'); D.msg = ''; if (D.mode === 'fuse') { if (c !== D.sel) D.mat = c; } else D.sel = c; });
        });
        if (!list.length) T.draw(ctx, D.tab === 'deck' ? '덱이 비어 있다' : '보관함이 비어 있다', 190, 140, { color: '#8e94ab', align: 'center' });
        X.button(120, 282, 40, 18, '◀', () => { D.page = Math.max(0, D.page - 1); }, { off: D.page <= 0 });
        T.draw(ctx, (D.page + 1) + ' / ' + pages, 190, 285, { color: '#aab0c8', align: 'center' });
        X.button(220, 282, 40, 18, '▶', () => { D.page++; }, { off: D.page >= pages - 1 });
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
          T.draw(ctx, D.mat ? '바탕: ' + def.name + '\n재료: ' + D.mat.def.name + ' (사라진다)' : '재료로 쓸 카드를 왼쪽에서 고르세요.\n덱·보관함 어디서든 고를 수 있다.', bx, by, { maxW: pw - 16, color: '#ffb86b' });
          if (D.mat) {
            const r = recipeOf(c, D.mat), known = r && G.known[r.a + '+' + r.b];
            T.draw(ctx, known ? '결과: ' + CE.byId(P.cards, r.result).name : '결과: ??? — 조합법이 맞으면 새 카드, 틀리면 바탕 카드의 주 수치만 오른다', bx, by + 34, { maxW: pw - 16, color: '#c8cce0' });
            X.button(bx, by + 78, bw, 20, '합성하기', () => {
              const res = X.fuse(c, D.mat);
              D.msg = res.ok ? '조합 성공! ' + res.card.def.name + ' 완성' : '조합법이 아니었다. ' + def.name + '의 ' + (res.key || '수치') + ' +' + (res.inc || 0);
              D.sel = res.card; D.mat = null; D.mode = null;
            });
          }
          X.button(bx + bw + 8, by + 78, bw, 20, '취소', () => { D.mode = null; D.mat = null; }, { color: '#aab0c8' });
        } else if (D.mode === 'ench') {
          const owned = Object.keys(G.items).map(id => CE.byId(P.items, id)).filter(it => it && it.kind === 'enchant' && CE.byId(P.enchants, it.enchant));
          T.draw(ctx, owned.length ? '붙일 인챈트를 고르세요' : '인챈트 아이템이 없다. 상점이나 보상으로 얻는다.', bx, by, { maxW: pw - 16, color: '#d7a8ff' });
          owned.slice(0, 4).forEach((it, i) => X.button(bx, by + 18 + i * 22, pw - 16, 18, it.name + ' ×' + G.items[it.id], () => { D.msg = X.enchantCard(c, it.id) || '인챈트를 붙였다'; if (!G.items[it.id]) D.mode = null; }, { color: '#c77dff' }));
          X.button(bx + bw + 8, by + 112, bw, 20, '돌아가기', () => { D.mode = null; }, { color: '#aab0c8' });
        } else {
          const inDeck = G.deck.includes(c);
          X.button(bx, by, bw, 20, inDeck ? '보관함으로' : '덱에 넣기', () => {
            if (inDeck && G.deck.length <= (S.deckMin || 1)) { D.msg = '덱은 ' + (S.deckMin || 1) + '장 이상이어야 한다'; return; }
            if (!inDeck && G.deck.length >= (S.deckMax || 30)) { D.msg = '덱이 가득 찼다'; return; }
            drop(c); (inDeck ? G.box : G.deck).push(c);
          });
          const maxed = (c.lv || 0) >= (def.maxLv || 0), evo = maxed && CE.byId(P.cards, def.evolve);
          if (evo) X.button(bx + bw + 8, by, bw, 20, '진화 (금 ' + evoCost(c) + ')', () => {
            if (G.gold < evoCost(c)) { D.msg = '금이 부족하다'; return; }
            G.gold -= evoCost(c); c.def = evo; c.lv = 0; c.plus = {}; X.sfx('quest'); D.msg = evo.name + '(으)로 진화했다!';
          }, { color: '#ffb347' });
          else X.button(bx + bw + 8, by, bw, 20, maxed ? '강화 끝' : '강화 (금 ' + upCost(c) + ')', () => {
            if (G.gold < upCost(c)) { D.msg = '금이 부족하다'; return; }
            G.gold -= upCost(c); c.lv = (c.lv || 0) + 1; X.sfx('quest'); D.msg = '강화했다';
          }, { off: maxed, color: '#7dff8a' });
          X.button(bx, by + 26, bw, 20, '합성…', () => { D.mode = 'fuse'; D.mat = null; D.msg = ''; }, { color: '#ffb86b' });
          X.button(bx + bw + 8, by + 26, bw, 20, '인챈트…', () => { D.mode = 'ench'; D.msg = ''; }, { color: '#c77dff' });
        }
        if (D.msg) T.draw(ctx, D.msg, px + 8, 326, { maxW: pw - 16, color: '#7dff8a' });
      }
    };

    /* ---------- 가방 ---------- */
    X.scenes.bag = {
      key(k) { if (k === 'Escape') G.scene = 'menu'; },
      draw() {
        head('가방');
        const ids = Object.keys(G.items).filter(id => CE.byId(P.items, id));
        if (!ids.length) T.draw(ctx, '가진 아이템이 없다', VW / 2, 150, { color: '#8e94ab', align: 'center' });
        ids.slice(0, 10).forEach((id, i) => {
          const it = CE.byId(P.items, id), y = 36 + i * 30, sp = X.sprite(it.icon);
          X.panel(12, y, VW - 24, 26);
          if (sp) ctx.drawImage(CE.spriteCanvas(sp), 16, y + 1, 24, 24);
          T.draw(ctx, [{ t: it.name, bold: true }, { t: '  ×' + G.items[id], color: UI.accent }], 46, y + 2, {});
          T.draw(ctx, it.desc || '', 46, y + 14, { color: '#8e94ab', maxW: 440, maxLines: 1 });
          if (['heal', 'card', 'code'].includes(it.kind)) X.button(VW - 80, y + 4, 62, 18, '쓰기', () => X.useItem(id));
        });
      }
    };

    /* ---------- 상점 ---------- */
    let shop = null;
    X.openShop = function (o) { shop = o; G.scene = 'shop'; X.sfx('click'); };
    X.scenes.shop = {
      key(k) { if (k === 'Escape') back(); },
      draw() {
        head((shop && shop.name) || '상점');
        let tip = null;
        const goods = ((shop && shop.goods) || []).map(gd => ({ gd, def: CE.byId(gd.kind === 'card' ? P.cards : P.items, gd.id) })).filter(o => o.def);
        if (!goods.length) T.draw(ctx, '파는 물건이 없다', VW / 2, 150, { color: '#8e94ab', align: 'center' });
        goods.slice(0, 10).forEach((o, i) => {
          const y = 36 + i * 30, isCard = o.gd.kind === 'card', sp = X.sprite(isCard ? o.def.art : o.def.icon), price = Number(o.gd.price) || 0;
          X.panel(12, y, VW - 24, 26, X.hot(12, y, VW - 24, 26) ? '#20243a' : UI.panel);
          if (sp) ctx.drawImage(CE.spriteCanvas(sp), 16, y + 1, 24, 24);
          T.draw(ctx, [{ t: o.def.name, bold: true, color: isCard ? rarOf(o.def).color : '#ffffff' }, { t: isCard ? '  카드' : '  아이템' + (G.items[o.def.id] ? ' (가진 수 ' + G.items[o.def.id] + ')' : ''), color: '#8e94ab' }], 46, y + 2, {});
          T.draw(ctx, isCard ? CE.cardText(o.def).map(s => s.t).join('') : (o.def.desc || ''), 46, y + 14, { color: '#8e94ab', maxW: 420, maxLines: 1 });
          T.draw(ctx, '금 ' + price, VW - 90, y + 8, { color: G.gold >= price ? '#ffd75e' : '#ff7a7a', align: 'right' });
          X.button(VW - 80, y + 4, 62, 18, '사기', () => {
            G.gold -= price; X.sfx('coin');
            if (isCard) X.giveCard(o.def.id); else X.addItem(o.def.id, 1);
          }, { off: G.gold < price });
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
          const rw = [r.gold ? '금 ' + r.gold : '', r.item && CE.byId(P.items, r.item) ? CE.byId(P.items, r.item).name : '', r.card && CE.byId(P.cards, r.card) ? '카드 ' + CE.byId(P.cards, r.card).name : ''].filter(Boolean).join(', ');
          if (rw) T.draw(ctx, '보상: ' + rw, VW - 18, y + 3, { color: '#ffd75e', align: 'right' });
        });
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
