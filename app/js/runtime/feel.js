/* 게임 런타임 — 카드 손맛: 부채꼴 손패, 올리면 떠오르기, 끌어서 내기, 조준 화살표, 뽑기·내기·버리기 연출
   규칙(battle.js)은 건드리지 않고, 손패·더미에 카드가 들어오고 나가는 것을 지켜보며 그림만 움직인다.
   설정은 "화면·설정" 탭의 "카드 손맛" (settings.feel). */
(function (g) {
  'use strict';
  const CE = g.CE;
  const { W: VW, H: VH } = CE.VIEW, V = CE.VIEW;

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse } = X;
    const T = CE.Text, F = S.feel;
    const HSC = X.cs('hand'), CW = Math.round(V.CW * HSC), CH = Math.round(V.CH * HSC); // 손패에서 보이는 카드 크기 = 카드 크기 × 손패 배율 (settings.card)
    const HY = VH - CH - 6;                       // 손패 윗줄
    const CX = (VW - 90) / 2 + 22;                // 손패 가운데
    const DRAW = { x: VW - 62, y: VH - 34 }, DISC = { x: VW - 24, y: VH - 34 }; // 뽑을 더미 · 버린 더미
    const LINE = HY - 10;                         // 이 줄 위로 끌어 올리면 "낸다"
    const vis = new WeakMap();                    // 카드 → 화면에서의 위치 { x, y, r(기울기), s(크기), a(투명도) }
    const played = new WeakMap();                 // 방금 낸 카드 → 겨눈 곳
    let prev = [], ghosts = [], D = null, lastT = 0, lastB = null, pulse = { draw: 0, disc: 0 }, hoverI = -1, lastHover = null;

    const speed = () => Math.max(0.3, Number(F.speed) || 1);
    // 카드 대전에서는 사거리 대신 대상을 고르므로: 겨눌 곳이 자기 자리뿐이면 "자신에게 쓰는 카드", 겨눌 곳이 하나뿐이면 어디에 놓아도 그 대상에게 쓴다
    const duelOne = (def) => { if (!(X.inDuel && X.inDuel())) return null; const p = G.player, rc = X.reachCells(def, p.x, p.y); return rc.length === 1 ? rc[0] : null; };
    const selfOnly = (def) => X.inDuel && X.inDuel() ? (() => { const p = G.player, o = duelOne(def); return !!o && o[0] === p.x && o[1] === p.y; })() : !(def.reach || []).some(c => c[0] || c[1]);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    // 카드 낼 때를 표시해 둔다 (버림과 구분해서 다르게 날아가게)
    const play0 = X.playCard;
    X.playCard = function (u, inst, tx, ty) {
      if (u === G.player) played.set(inst, { x: tx, y: ty });
      return play0.apply(this, arguments);
    };

    function drawAt(inst, v, o) {
      if (v.a <= 0.02) return;
      const sh = v.shake ? Math.max(0, 1 - (X.real - v.shake) / 320) : 0;
      const x = v.x + (sh ? Math.sin((X.real - v.shake) / 22) * 5 * sh : 0);
      ctx.save();
      ctx.globalAlpha = clamp(v.a, 0, 1);
      if (Math.abs(v.r) < 0.004 && Math.abs(v.s * HSC - 1) < 0.01) CE.drawCard(ctx, P, inst.def, Math.round(x - V.CW / 2), Math.round(v.y - V.CH / 2), o);
      else { // 기울거나 커진 카드: 화면 배율만큼 크게 또렷이 그려 둔 그림을 부드럽게 돌려 붙인다 (그대로 돌리면 글자가 뭉개진다)
        const k = Math.max(2, Math.ceil((X.K || 1) * Math.max(1, HSC))), img = CE.cardImage(P, inst.def, o, k);
        ctx.translate(x, v.y); ctx.rotate(v.r); ctx.scale(v.s * HSC, v.s * HSC);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, -V.CW / 2 - CE.CARD_PAD, -V.CH / 2 - CE.CARD_PAD, img.width / k, img.height / k); // 둘레 여백(CE.CARD_PAD)까지 붙인다 — 틀 밖의 코스트 보석·빛 테두리가 잘리지 않는다
        ctx.imageSmoothingEnabled = false;
      }
      ctx.restore();
    }
    function ease(v, t, k) { v.x += (t.x - v.x) * k; v.y += (t.y - v.y) * k; v.r += (t.r - v.r) * k; v.s += (t.s - v.s) * k; v.a += ((t.a == null ? 1 : t.a) - v.a) * k; }

    function pile(p, n, label, key) {
      const up = Math.max(0, 1 - (X.real - pulse[key]) / 180) * 3, x = p.x - 13, y = p.y - 18 - up;
      if (X.pile) return X.pile(key === 'draw' ? 'pile_draw' : 'pile_discard', p.x - 15, Math.round(p.y - 16 - up), n, label); // 더미 상자의 그림은 게임 화면 그림(skin.js)
      for (let i = Math.min(2, Math.ceil(n / 4)); i >= 0; i--) {
        ctx.fillStyle = '#05060a'; ctx.fillRect(x - i - 1, y - i - 1, 28, 38);
        ctx.fillStyle = n ? (key === 'draw' ? '#39507a' : '#5a4a6e') : '#22242f'; ctx.fillRect(x - i, y - i, 26, 36);
      }
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x + 3, y + 3, 20, 30);
      T.draw(ctx, String(n), p.x, p.y - 8 - up, { color: '#ffffff', align: 'center' });
      T.draw(ctx, label, p.x, p.y - 34, { color: '#aab0c8', align: 'center' });
    }

    // 조준 화살표: 카드에서 가리키는 곳까지 휘어지는 점선
    function arrow(x0, y0, x1, y1, ok) {
      const cx = x0, cy = Math.min(y0, y1) - 46, N = 13, off = (X.real / 60) % 1;
      const col = ok ? '#ff5a5a' : '#9aa0b8';
      let px = x0, py = y0;
      for (let i = 0; i <= N; i++) {
        const t = clamp((i + off) / (N + 1), 0, 1), u = 1 - t;
        px = u * u * x0 + 2 * u * t * cx + t * t * x1; py = u * u * y0 + 2 * u * t * cy + t * t * y1;
        const z = 2 + Math.round(t * 3);
        ctx.fillStyle = '#05060a'; ctx.fillRect(Math.round(px - z / 2) - 1, Math.round(py - z / 2) - 1, z + 2, z + 2);
        ctx.fillStyle = col; ctx.fillRect(Math.round(px - z / 2), Math.round(py - z / 2), z, z);
      }
      const a = Math.atan2(y1 - cy, x1 - cx);
      ctx.save(); ctx.translate(Math.round(x1), Math.round(y1)); ctx.rotate(a);
      ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-7, -9); ctx.lineTo(-7, 9); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.fill();
      ctx.restore();
    }

    function aimOk(inst) {
      const p = G.player, t = mouse.tile;
      if (mouse.y < LINE && duelOne(inst.def)) return true;
      return !!(t && mouse.y < LINE && X.reachCells(inst.def, p.x, p.y).some(c => c[0] === t.x && c[1] === t.y) && X.canTarget(inst.def, p, t.x, t.y));
    }

    /* ---------- 손패 그리기 (battle.js 의 HUD 가 부른다) ---------- */
    X.drawHand = function (mine) {
      const B = G.battle, hand = B.hand, n = hand.length, now = X.real;
      const dt = lastT ? clamp(now - lastT, 0, 100) : 16; lastT = now;
      if (B !== lastB) { lastB = B; prev = []; ghosts = []; D = null; }
      const k = F.anim === false ? 1 : 1 - Math.exp(-dt * speed() / 75);
      const fan = F.hand !== 'flat';
      const gap = Math.min(CW + 4, (VW - 150 - CW) / Math.max(1, n - 1)); // 왼쪽에 행동력 표시 자리를 비워 둔다

      // 끌던 카드가 손에서 없어졌거나 내 차례가 아니면 끌기를 그만둔다
      if (D && (!mine || B.auto || hand.indexOf(D.inst) < 0)) { if (B.sel === D.inst) B.sel = null; D = null; }
      if (D && !D.moved && Math.hypot(mouse.x - D.sx, mouse.y - D.sy) > 5) D.moved = true;
      const dragging = D && D.moved && F.drag !== false;

      // 손에서 나간 카드 → 날아가는 그림으로
      let outN = 0;
      prev.forEach(c => {
        if (hand.indexOf(c) >= 0) return;
        const v = vis.get(c); if (!v) return;
        const pl = played.get(c); played.delete(c);
        ghosts.push({ inst: c, v, t0: now + (pl ? 0 : outN++ * 45), kind: B.exhaust.indexOf(c) >= 0 ? 'burn' : 'disc', play: !!pl });
        vis.delete(c);
      });
      // 손에 새로 들어온 카드 → 뽑을 더미에서 한 장씩 날아온다
      let inN = 0;
      hand.forEach(c => {
        if (vis.get(c)) return;
        const wait = F.anim === false ? 0 : inN++ * 85 / speed();
        vis.set(c, F.anim === false ? { x: CX, y: HY + CH / 2, r: 0, s: 1, a: 1, from: 0 } : { x: DRAW.x, y: DRAW.y, r: -0.5, s: 0.3, a: 0, from: now + wait, snd: true });
      });
      prev = hand.slice();

      // 마우스가 올라간 카드 (자리가 흔들리지 않게, 움직이는 그림이 아니라 정해진 칸으로 판정)
      hoverI = -1;
      if (!G.dialog && !B.bag && !dragging && n) {
        const top = lastHover && hand.indexOf(lastHover) >= 0 ? HY - 34 : HY - 4;
        if (mouse.y >= top && mouse.y < VH) for (let i = 0; i < n; i++) {
          const x = CX + (i - (n - 1) / 2) * gap;
          if (mouse.x >= x - (i === 0 ? CW / 2 : gap / 2) && mouse.x < x + (i === n - 1 ? CW / 2 : gap / 2)) hoverI = i;
        }
      }
      if (hoverI >= 0 && hand[hoverI] !== lastHover && F.anim !== false) X.sfx('hover');
      lastHover = hoverI >= 0 ? hand[hoverI] : null;

      pile(DRAW, B.draw.length, '뽑을', 'draw'); pile(DISC, B.discard.length, '버린', 'disc');

      // 각 카드가 가야 할 자리
      const target = (i) => {
        const c = hand[i], t = i - (n - 1) / 2;
        const o = { x: CX + t * gap, y: HY + CH / 2 + (fan ? 3 + Math.min(18, t * t * 1.5) : 0), r: fan ? clamp(t * 0.05, -0.24, 0.24) : 0, s: 1, a: 1 }; // 부채꼴: 가운데 카드는 아랫줄(종류·등급)까지 보이고, 장수가 많아도 양 끝이 화면 밑으로 너무 내려가지 않는다
        if (hoverI >= 0 && i !== hoverI && fan) { const d = i - hoverI; o.x += Math.sign(d) * Math.max(0, 22 - (Math.abs(d) - 1) * 10); } // 옆 카드는 비켜 준다
        if (i === hoverI || B.sel === c) { o.y = HY + CH / 2 - (B.sel === c ? 22 : 16); o.r = 0; o.s = fan ? 1.12 : 1; }
        if (D && D.inst === c && dragging) {
          const aim = !selfOnly(c.def) && mouse.y < LINE;
          if (aim) { o.x = CX; o.y = HY + CH / 2 - 14; o.r = 0; o.s = 1.1; }                  // 겨누는 카드는 가운데에 서고 화살표가 나간다
          else { o.x = mouse.x - D.ox; o.y = mouse.y - D.oy; o.r = clamp((mouse.x - D.ox - vis.get(c).x) * 0.012, -0.3, 0.3); o.s = 1.1; } // 손가락을 따라오며 움직이는 쪽으로 기운다
        }
        return o;
      };

      const order = [];
      for (let i = 0; i < n; i++) {
        const c = hand[i], v = vis.get(c);
        if (v.from > now) continue;
        if (v.snd) { v.snd = false; v.a = 1; X.sfx('card'); pulse.draw = now; }
        const follow = D && D.inst === c && dragging;
        ease(v, target(i), follow ? Math.min(1, k * 2.4) : k);
        order.push(i);
      }
      const topI = (i) => (D && D.inst === hand[i] ? 3 : B.sel === hand[i] ? 2 : i === hoverI ? 1 : 0);
      order.sort((a, b) => topI(a) - topI(b) || a - b);
      order.forEach(i => {
        const c = hand[i], v = vis.get(c), drag = D && D.inst === c && dragging;
        const ready = drag && (selfOnly(c.def) ? mouse.y < LINE : aimOk(c));
        drawAt(c, v, { inst: c, now: X.now, selected: ready ? '#ffe27a' : B.sel === c, disabled: !mine || B.energy < CE.instCost(P, c) });
      });

      // 누르기: 카드 칸마다 (누른 채 움직이면 끌기, 그냥 떼면 고르기)
      for (let i = 0; i < n; i++) {
        const c = hand[i], x = CX + (i - (n - 1) / 2) * gap, w = i === n - 1 ? CW / 2 : gap / 2, l = i === 0 ? CW / 2 : gap / 2, up = i === hoverI || B.sel === c ? 30 : 4;
        X.zone(x - l, HY - up, l + w, VH - HY + up, () => {
          if (!mine || B.auto) return;
          const v = vis.get(c);
          if (B.energy < CE.instCost(P, c)) { if (v) v.shake = X.real; X.toast('행동력이 부족하다'); return; }
          D = { inst: c, sx: mouse.x, sy: mouse.y, ox: v ? clamp(mouse.x - v.x, -CW / 2, CW / 2) : 0, oy: v ? clamp(mouse.y - v.y, -CH / 2, CH / 2) : 0, moved: false };
        });
      }

      // 끌어서 겨누는 중이면 그 카드를 "고른 카드"로 삼아 쓸 수 있는 칸이 보이게 한다
      if (dragging && !selfOnly(D.inst.def)) B.sel = mouse.y < LINE ? D.inst : (B.sel === D.inst ? null : B.sel);
      const aimC = dragging ? (mouse.y < LINE && !selfOnly(D.inst.def) ? D.inst : null) : (B.sel && mine && mouse.y < LINE && hand.indexOf(B.sel) >= 0 ? B.sel : null);
      if (aimC && F.arrow !== false) { const v = vis.get(aimC); if (v) arrow(v.x, v.y - CH * v.s / 2 + 6, mouse.x, mouse.y, aimOk(aimC)); }
      if (dragging && selfOnly(D.inst.def) && mouse.y < LINE) T.draw(ctx, '놓으면 사용', VW / 2, 50, { color: '#ffe27a', align: 'center' });
      else if (dragging) T.draw(ctx, mouse.y < LINE ? (B.duel ? '대상 위에서 놓기' : '쓸 칸 위에서 놓기') : '위로 끌어 올리면 사용 · 내려놓으면 취소', VW / 2, 50, { color: '#ffffff', align: 'center' });
      else if (B.sel && mine) T.draw(ctx, B.duel ? '파란 테두리 = 고를 수 있는 대상 · 주황 = 맞는 대상 · 취소: 우클릭/Esc' : '파란 테두리 = 쓸 수 있는 칸 · 주황 = 맞는 범위 · 취소: 우클릭/Esc', VW / 2, B.duel ? 25 : 50, { color: '#ffffff', align: 'center', shadow: '#000000', size: B.duel ? 10 : 0 });

      // 낸 카드·버린 카드가 날아간다
      ghosts = ghosts.filter(gh => {
        const t = (now - gh.t0) * speed();
        if (t < 0) { drawAt(gh.inst, gh.v, { inst: gh.inst, now: X.now }); return true; }
        if (F.anim === false) return false;
        const show = gh.play ? 330 : 0, kk = 1 - Math.exp(-dt * speed() / 60);
        if (t < show) ease(gh.v, { x: CX, y: 150, r: 0, s: 1.22, a: 1 }, kk);              // 낸 카드는 잠깐 가운데에 크게 보인다
        else if (gh.kind === 'burn') { ease(gh.v, { x: gh.v.x, y: gh.v.y - 40, r: 0.12, s: 1.05, a: 0 }, kk * 0.6); } // 소멸: 떠오르며 사라진다
        else ease(gh.v, { x: DISC.x, y: DISC.y, r: 0.6, s: 0.28, a: 1 }, kk);
        const done = gh.kind === 'burn' ? gh.v.a < 0.05 : t > show && Math.hypot(gh.v.x - DISC.x, gh.v.y - DISC.y) < 6;
        if (done) { if (gh.kind !== 'burn') pulse.disc = now; return false; }
        drawAt(gh.inst, gh.v, { inst: gh.inst, now: X.now });
        if (gh.kind === 'burn' && t >= show) { ctx.save(); ctx.globalAlpha = clamp(gh.v.a, 0, 1) * 0.5; ctx.fillStyle = '#c77dff'; ctx.fillRect(Math.round(gh.v.x - CW / 2), Math.round(gh.v.y - CH / 2), CW, CH); ctx.restore(); }
        return true;
      });

      // 올려 둔 카드의 자세한 설명
      if (hoverI >= 0 && !D) { const c = hand[hoverI], v = vis.get(c); if (v) X.cardTip(c.def, c, clamp(v.x - CW / 2 - 60, 4, VW - 300), HY - 44); }
    };

    /* ---------- 손을 뗄 때 ---------- */
    const sc = X.scenes.battle;
    sc.up = function () {
      const B = G.battle, d = D; D = null;
      if (!B || !d) return;
      const c = d.inst, p = G.player, mine = B.turn === 'player' && !X.lock && !B.auto;
      if (!mine || B.hand.indexOf(c) < 0) { if (B.sel === c) B.sel = null; return; }
      if (!d.moved || F.drag === false) { B.sel = B.sel === c ? null : c; X.sfx('click'); return; }   // 그냥 눌렀다 뗌 = 고르기
      B.sel = null;
      if (mouse.y >= LINE) return;                                                                     // 손패로 도로 내려놓음 = 취소
      if (selfOnly(c.def)) X.playCard(p, c, p.x, p.y);
      else if (mouse.tile && X.reachCells(c.def, p.x, p.y).some(q => q[0] === mouse.tile.x && q[1] === mouse.tile.y)) X.playCard(p, c, mouse.tile.x, mouse.tile.y);
      else if (duelOne(c.def)) { const o = duelOne(c.def); X.playCard(p, c, o[0], o[1]); }
    };
    const cancel0 = sc.cancel;
    sc.cancel = function () { D = null; if (cancel0) cancel0.call(sc); };
    X.handBusy = () => !!D;
    X.handHover = () => (D ? null : lastHover); // 손패에서 마우스를 올려 둔 카드 (범위 미리 보기용)
  });
})(typeof window !== 'undefined' ? window : globalThis);
