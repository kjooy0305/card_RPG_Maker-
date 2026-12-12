/* 게임 런타임 — 카드 대전과 진행: 맵·이동 없이 마주 보고 카드만 내는 전투, 그리고 대전·상점·휴식·이야기를 갈림길로 이은 "진행"
   · 카드 대전(P.duels): { id, name, foes:[캐릭터 id], allies:[캐릭터 id], rank(''|elite|boss), bg(배경 그림), color(배경색), bgm, reward(card|none), gold, modes:[전투 방식 — runtime/modes.js] }
     규칙은 battle.js 그대로 쓰고(B.duel), 사거리 대신 대상만 고른다. 맵이 있는 게임에서도 이벤트 명령 "카드 대전"으로 끼워 넣을 수 있다 (끝나면 제자리로).
   · 진행(P.runs): { id, name, title(제목 화면에 단추로), start(첫 칸 id), nodes:[{ id, name, kind, pool:[대전 id], dialog, goods…, heal, next:[칸 id] }] }
     kind = duel(pool 에서 하나 — 여럿이면 무작위) · pick(pool 가운데 플레이어가 고른 상대와 한 판) · shop · rest · event(대화 장면) · win(끝)
     next 가 둘 이상이면 갈림길에서 고르고, 없으면 그 진행은 끝난다(승리).
   · 개발 모드가 "카드 게임"(settings.mode = card)이면 제목의 시작 단추가 맵 대신 진행(settings.startRun)으로 들어간다.
   진행 상태는 G.cg = { run, node, phase: go(이 칸에 들어갈 차례) | pick(상대 고르는 중) | done(끝내고 다음을 고를 차례), path:[지나온 칸] } — 저장에 함께 들어간다. */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH } = CE.VIEW, V = CE.VIEW;
  const AW = 8, AH = 3, HALF = AW / 2; // 자리: 왼쪽 4줄 = 우리 편, 오른쪽 4줄 = 상대. 가운데 줄(y=1)부터 채운다
  CE.RUN_KINDS = [['duel', '대전'], ['pick', '상대 고르기'], ['shop', '상점'], ['rest', '휴식'], ['event', '이야기'], ['win', '끝 (승리)']];
  CE.DUEL_RANKS = [['', '보통'], ['elite', '정예'], ['boss', '보스']];
  const ORDER_Y = [1, 0, 2];
  const slotsOf = (side) => { const out = []; ORDER_Y.forEach(y => { for (let i = 0; i < HALF; i++) out.push([side === 'P' ? HALF - 1 - i : HALF + i, y]); }); return out; }; // 가운데에서 가까운 자리부터
  CE.duelArena = (def) => {
    const n = AW * AH, f = (v) => new Array(n).fill(v);
    return { id: '__duel', name: (def && def.name) || '카드 대전', w: AW, h: AH, cells: f(''), heights: f(0), deco: f(''), roof: f(''), top: f(''), pass: f(0), region: f(0), layers: [], objects: [], bg: (def && def.color) || '#12131c', bgm: (def && def.bgm) || '', room: {} };
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse, UI } = X;
    const group = X.group, SC = P.screens || {};

    /* ================= 카드 대전 ================= */
    const withArena = (fn) => { P.maps.push(CE.duelArena()); try { return fn(); } finally { const i = P.maps.findIndex(m => m.id === '__duel'); if (i >= 0) P.maps.splice(i, 1); } };
    // 자리 배치: 가운데 줄에 모두 서 있으면 한 줄로 크게, 위·아래 줄까지 쓰면 세 줄로 나눠 그린다
    function lay() {
      const top = 50, bot = VH - X.handH() - 30;
      const ml = X.modeLayout ? X.modeLayout() : null; // 전투 방식(지형)이 깔아 둔 자리는 비어 있어도 보여야 한다: { cols(보여야 할 줄 수), three(위·아래 줄도) } (modes.js)
      const three = G.units.some(u => u.alive && u.y !== 1) || G.traps.some(t => t.y !== 1) || ['P', 'E'].some(sd => !X.duelFree(sd, true).length) || !!(ml && ml.three);
      // 한 줄로 설 때는 서 있는 수에 맞춰 자리를 넓힌다 (둘뿐이면 크게, 넷이면 촘촘히). 빈 자리 하나는 늘 보이게 둔다 (소환·설치할 곳)
      const far = (u) => (u.x < HALF ? HALF - 1 - u.x : u.x - HALF);
      const cols = three ? HALF : Math.min(HALF, Math.max(2, ml ? Number(ml.cols) || 0 : 0, 2 + Math.max(0, ...G.units.filter(u => u.alive).map(far), ...G.traps.map(far))));
      return { top, bot, three, cols, rh: three ? Math.max(24, (bot - top) / AH) : Math.max(60, bot - top), cw: (VW / 2 - 22) / cols };
    }
    function slot(x, y, L) {
      L = L || lay();
      const i = x < HALF ? HALF - 1 - x : x - HALF; // 가운데에서 몇 번째 자리인가
      if (i >= L.cols) return null;
      const sx = x < HALF ? VW / 2 - 16 - (i + 1) * L.cw : VW / 2 + 16 + i * L.cw;
      if (!L.three) return y === 1 ? { x: sx, y: L.top, w: L.cw, h: L.rh } : null;
      return { x: sx + (y - 1) * (x < HALF ? -8 : 8), y: L.top + y * L.rh, w: L.cw, h: L.rh };
    }
    // 그쪽의 빈 자리 (소환·설치할 수 있는 곳). row1 = 가운데 줄만
    X.duelFree = (grp, row1) => slotsOf(grp === 'E' ? 'E' : 'P').filter(c => (!row1 || c[1] === 1) && !X.unitAt(c[0], c[1]) && !X.trapAt(c[0], c[1]));
    X.tileHook = function (mx, my) {
      if (!(G.battle && G.battle.duel)) return undefined;
      const L = lay();
      for (let y = AH - 1; y >= 0; y--) for (let x = 0; x < AW; x++) { const s = slot(x, y, L); if (s && mx >= s.x && mx < s.x + s.w && my >= s.y && my < s.y + s.h) return { x, y }; }
      return null;
    };
    // battle.js 의 화면 표시(예상 피해, 화면 밖 화살표)가 쓰는 자리: 캐릭터의 가슴께
    X.duelPos = function (x, y) {
      const s = slot(x, y) || slot(x, 1) || { x: VW / 2, y: 60, w: 0, h: 100 }, u = X.unitAt(x, y);
      return [s.x + s.w / 2 - V.TW / 2, (u && u._top != null ? u._top : s.y + s.h / 2) + 62];
    };

    function leave() { // 대전 전의 맵·캐릭터·설치물로 되돌린다
      const d = G.duel; if (!d || !d.world) return;
      const w = d.world; d.world = null;
      G.map = w.map; G.units = w.units; G.traps = w.traps; G.cam.x = w.cam.x; G.cam.y = w.cam.y;
      w.keep.forEach((v, u) => { u.x = v[0]; u.y = v[1]; u.vx = v[2]; u.vy = v[3]; u.face = v[4]; u.block = 0; u.st = {}; u.intent = null; });
      if (!G.cg) G.party.forEach(f => { if (f.alive && !G.units.includes(f)) G.units.push(f); });
      G.floats = []; G.anims = []; mouse.tile = null;
    }
    function finish(win) {
      const d = G.duel; if (!d) return;
      leave(); G.duel = null;
      if (d.cb) { try { d.cb(win); } catch (e) { X.fail('카드 대전', e); } }
      d.res(win);
    }
    // 대전 시작. id = 대전 id 또는 대전 정의 자체. 끝나면(보상까지 고른 뒤) true(승리)/false 로 끝나는 약속을 돌려준다
    X.startDuel = function (id, o) {
      o = o || {};
      const def = id && typeof id === 'object' ? id : CE.byId(P.duels, id);
      if (!def || G.battle || G.duel || !G.player) return Promise.resolve(false);
      const foes = (def.foes || []).map(c => CE.byId(P.chars, c)).filter(Boolean);
      if (!foes.length) { X.toast('이 대전에는 상대가 없다', '#ff9a9a'); return Promise.resolve(false); }
      let pre = null;
      if (!X.opts.fast) { try { pre = JSON.parse(JSON.stringify(X.snapshot())); } catch (e) { pre = null; } } // 지면 대전에 들어오기 직전으로 돌아간다
      const p = G.player, keep = new Map();
      [p].concat(G.party).forEach(u => keep.set(u, [u.x, u.y, u.vx, u.vy, u.face]));
      return new Promise(res => {
        G.duel = { def, res, cb: o.onEnd || null, world: { map: G.map, units: G.units, traps: G.traps, keep, cam: { x: G.cam.x, y: G.cam.y } } };
        G.map = CE.duelArena(def); G.units = []; G.traps = []; G.floats = []; G.anims = []; G.cam.x = 0; G.cam.y = 0;
        const put = (u, c, face) => { u.x = u.vx = c[0]; u.y = u.vy = c[1]; u.face = face; u._top = null; G.units.push(u); };
        const ps = slotsOf('P'), es = slotsOf('E');
        put(p, ps.shift(), 1);
        G.party.filter(f => f.alive).forEach(f => { if (ps.length) put(f, ps.shift(), 1); });
        (def.allies || []).map(c => CE.byId(P.chars, c)).filter(Boolean).forEach(c => { if (ps.length) put(X.mkUnit(c, 0, 0, 'ally'), ps.shift(), 1); });
        foes.forEach(c => { if (es.length) put(X.mkUnit(c, 0, 0, 'enemy'), es.shift(), 3); });
        mouse.tile = null;
        X.startBattle();
        if (pre) G.retry = pre;
      });
    };
    // 이긴 뒤: 보상 화면으로 가기 전에 원래 맵으로 돌아온다. 대전의 보상이 "없음"이면 카드 고르기를 건너뛴다
    const or0 = X.offerReward;
    X.offerReward = function (gold) {
      const d = G.duel;
      if (!d) return or0.apply(this, arguments);
      const extra = Number(d.def.gold) || 0;
      if (extra) X.addGold(extra);
      leave();
      if (d.def.reward === 'none' || X.opts.fast) { X.afterBattle(); if (!X.opts.fast) X.save(true); return; }
      return or0.call(this, (gold || 0) + extra);
    };
    const ab0 = X.afterBattle;
    X.afterBattle = function () { const d = G.duel; ab0.apply(this, arguments); if (d) finish(true); };
    const eg0 = X.endGame;
    X.endGame = function (win) {
      const d = G.duel;
      if (d) { leave(); G.duel = null; }
      const r = eg0.apply(this, arguments);
      if (d) d.res(false);
      return r;
    };

    /* ---------- 대전 화면 ---------- */
    function hiBox(c, s) {
      const x = s.x + 3, y = s.y + Math.round(s.h * 0.3), w = s.w - 6, h = s.h - Math.round(s.h * 0.3) - 2;
      const box = (col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); ctx.lineWidth = 1; };
      if (c.warn) { ctx.fillStyle = 'rgba(255,150,60,.22)'; ctx.fillRect(x, y, w, h); }
      if (c.reach) { ctx.fillStyle = 'rgba(88,199,255,' + (c.reach.ok ? (c.reach.soft ? 0.1 : 0.2) : 0.05) + ')'; ctx.fillRect(x, y, w, h); box(c.reach.soft ? 'rgba(88,199,255,.6)' : '#58c7ff', 2); }
      if (c.tele) {
        const tl = c.tele, last = tl.left <= 1, pulse = last ? 0.5 + 0.5 * Math.sin(X.real / 130) : 0;
        ctx.fillStyle = 'rgba(255,70,70,' + (0.08 + (last ? 0.14 : 0) + pulse * 0.1) + ')'; ctx.fillRect(x, y, w, h);
        box('rgba(255,90,90,' + (last ? 1 : 0.6) + ')', last ? 2 : 1);
        T.draw(ctx, last ? '!' : String(tl.left), x + w - 4, y + 2, { align: 'right', size: 11, color: last ? '#ffffff' : '#ffd0d0', shadow: '#000000' });
      }
      if (c.area) { ctx.fillStyle = 'rgba(255,140,40,' + (c.area.soft ? 0.2 : 0.36) + ')'; ctx.fillRect(x, y, w, h); box('#ffe27a', 2); }
    }
    function drawU(u, s, L) {
      const B = G.battle, since = X.now - u.atkT, atk = X.sprite(u.def.attackSprite), fwd = group(u) === 'E' ? -1 : 1;
      let sp = X.sprite(u.def.sprite), f = sp ? CE.animFrame(sp, X.now) : 0;
      if (atk && since < 330) { sp = atk; f = Math.min(CE.frameCount(atk) - 1, Math.floor(since / (330 / CE.frameCount(atk)))); }
      const maxW = Math.min(s.w - 8, 150), maxH = L.three ? s.h + 6 : Math.min(s.h - 48, 132);
      const w0 = sp ? sp.w : 16, h0 = sp ? sp.h : 22, sc = Math.max(1, Math.floor(Math.min(maxW / w0, maxH / h0) * (Number(u.def.scale) || 1))), w = w0 * sc, h = h0 * sc;
      let ox = 0, oy = 0;
      if (since >= 0 && since < 200) ox += fwd * Math.sin(since / 200 * Math.PI) * 12;                        // 카드를 낼 때 앞으로 내딛는다
      else if (u.bump && X.now - u.bump.t < 160) ox += fwd * Math.sin((X.now - u.bump.t) / 160 * Math.PI) * 7;
      if (X.now - u.flashT < 140) ox -= fwd * 3;                                                               // 맞으면 움찔
      const x = Math.round(s.x + (s.w - w) / 2 + ox), y = Math.round(s.y + s.h - 13 - h + oy);
      u._top = y;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(Math.round(s.x + s.w / 2 - w * 0.4), s.y + s.h - 16, Math.round(w * 0.8), 4);
      if (B && B.focus === u) { ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 2; ctx.strokeRect(x - 3, y - 3, w + 6, h + 6); ctx.lineWidth = 1; }
      if (u.spawnT && X.now - u.spawnT < 300) ctx.globalAlpha = (X.now - u.spawnT) / 300;
      const dim = !!X.lightAt && !X.lightAt(u.x, u.y), hid = !!X.unitHidden && X.unitHidden(u); // 전투 방식 "어둠"(modes.js): 어둠 속에 선 캐릭터는 흐릿하고, 적이면 체력·예고가 가려진다
      if (dim) ctx.globalAlpha *= 0.45;
      if (sp) CE.drawSprite(ctx, sp, x, y, sc, u.face === 3, f);
      else if (u.spawner) CE.drawSpawner(ctx, u.spo.style, u.spo.color, Math.round(s.x + s.w / 2 - 16), s.y + s.h - 45, X.now);
      else { ctx.fillStyle = u.side === 'enemy' ? '#d9534f' : '#5bc0de'; ctx.fillRect(x, y, w, h); }
      ctx.globalAlpha = 1;
      if (X.now - u.flashT < 110) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x, y, w, h); }
      // 체력 줄과 숫자, 방어
      const bw = Math.min(s.w - 12, 72), bx = Math.round(s.x + (s.w - bw) / 2), by = s.y + s.h - 10;
      if (!u.invul) {
        ctx.fillStyle = '#05060a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
        if (!hid) { ctx.fillStyle = u.side === 'enemy' ? '#e0524c' : u.summoned ? '#58c7ff' : '#59d36a'; ctx.fillRect(bx, by, Math.max(0, Math.round(bw * u.hp / u.maxHp)), 6); }
        T.draw(ctx, hid ? '?' : u.hp + '/' + u.maxHp, bx + bw / 2, by - 3, { align: 'center', size: 9, color: hid ? '#8e94ab' : '#ffffff', shadow: '#000000' });
      }
      if (u.block && !hid) { ctx.fillStyle = '#05060a'; ctx.fillRect(bx - 17, by - 4, 16, 13); ctx.fillStyle = '#3b79c9'; ctx.fillRect(bx - 16, by - 3, 14, 11); T.draw(ctx, String(u.block), bx - 9, by - 3, { color: '#ffffff', align: 'center', size: 10 }); }
      // 걸린 기믹
      let ix = Math.round(s.x + 4);
      for (const id in u.st) {
        const d = CE.byId(P.statuses, id), isp = d && X.sprite(d.icon);
        if (!d || d.hide) continue;
        if (isp) ctx.drawImage(CE.spriteCanvas(isp), ix, y - 15, 12, 12); else { ctx.fillStyle = '#a66bd6'; ctx.fillRect(ix, y - 15, 12, 12); }
        T.draw(ctx, String(u.st[id]), ix + 9, y - 9, { color: '#ffffff', size: 10, shadow: '#000000' }); ix += 20;
      }
      if (u.summoned && u.life > 0) T.draw(ctx, u.life + '턴', s.x + s.w - 4, y, { color: '#bfe9ff', align: 'right', size: 10 });
      if (!L.three) T.draw(ctx, u.name, s.x + s.w / 2, Math.max(L.top - 2, y - 44), { align: 'center', size: 10, color: u.side === 'enemy' ? '#ffb3b3' : '#b3e5ff', fitW: s.w - 4, shadow: '#000000' });
      // 상대가 다음에 할 행동
      const it = u.intent;
      if (it && !hid && S.showIntent !== false && B && (B.turn === 'player' || it.tele) && u.side === 'enemy') {
        const iy = y - 31 + Math.sin(X.now / 300 + u.uid) * 1.5, isp = it.def && X.sprite(it.def.art), hot = it.tele && it.left <= 1;
        const lab = it.stun ? '기절' : it.custom ? it.custom : it.def ? (it.dmg ? String(it.dmg) : '!') + (it.tele ? ' ⏳' + it.left : '') : '…';
        const lw = Math.max(24, T.measure(lab, {}).w + (isp ? 18 : 8)), lx = s.x + s.w / 2 - lw / 2;
        X.panel(lx, iy, lw, 13, it.tele ? (hot && Math.floor(X.real / 220) % 2 ? 'rgba(170,20,20,.95)' : 'rgba(110,16,16,.92)') : 'rgba(20,12,12,.85)');
        if (isp) ctx.drawImage(CE.spriteCanvas(isp), lx + 1, iy + 1, 11, 11);
        T.draw(ctx, lab, lx + (isp ? 13 : 0) + (lw - (isp ? 13 : 0)) / 2, iy, { color: it.tele ? '#ffffff' : it.dmg ? '#ff8d8d' : '#ffd75e', align: 'center' });
      }
      if (X.modeDrawUnit) X.modeDrawUnit(u, s); // 전투 방식이 캐릭터 위에 얹는 표시 (유혹 게이지 등)
    }
    function cover(sp, a) {
      if (!sp) return;
      const c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now)), k = Math.max(VW / c.width, VH / c.height), w = c.width * k, h = c.height * k;
      ctx.globalAlpha = a == null ? 1 : a; ctx.drawImage(c, (VW - w) / 2, (VH - h) / 2, w, h); ctx.globalAlpha = 1;
    }
    X.duelDraw = function () {
      const d = (G.duel && G.duel.def) || {}, L = lay(), hi = X.battleHi ? X.battleHi() : {};
      ctx.fillStyle = d.color || '#141622'; ctx.fillRect(0, 0, VW, VH);
      cover(X.sprite(d.bg));
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, L.bot - 26, VW, VH - L.bot + 26);       // 바닥
      ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(0, L.bot - 26, VW, 1);
      ctx.save();
      if (X.now < G.shakeT) ctx.translate(X.rand(-2, 2), X.rand(-2, 2));
      const t = mouse.tile;
      for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
        const s = slot(x, y, L); if (!s) continue;
        const c = hi[x + ',' + y];
        if (X.modeDrawCell) X.modeDrawCell(x, y, s); // 전투 방식: 지형 띠 · 어둠 덮개 (modes.js)
        if (c && typeof c !== 'string') hiBox(c, s);
        if (t && t.x === x && t.y === y && (c || X.unitAt(x, y))) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.strokeRect(s.x + 3.5, s.y + Math.round(s.h * 0.3) + 0.5, s.w - 7, s.h - Math.round(s.h * 0.3) - 3); }
        const tr = G.traps.find(q => q.x === x && q.y === y);
        if (tr && X.trapVisible(tr)) X.drawStruct(tr, Math.round(s.x + s.w / 2 - V.TW / 2), Math.round(s.y + s.h - 12 - V.TH));
      }
      for (let y = 0; y < AH; y++) for (const u of G.units) { if (!u.alive || u.y !== y) continue; const s = slot(u.x, u.y, L); if (s) drawU(u, s, L); }
      for (const a of G.anims) { // 이펙트: 맞는 캐릭터 위에 크게
        const i = Math.floor((X.now - a.t) / a.ms); if (i >= a.frames.length) continue;
        for (const c of a.cells) { const s = slot(c[0], c[1], L); if (!s) continue; const z = Math.min(s.w, L.three ? s.h : 72); ctx.drawImage(a.frames[i], Math.round(s.x + (s.w - z) / 2), Math.round(s.y + s.h - 14 - z), z, z); }
      }
      G.anims = G.anims.filter(a => X.now - a.t < a.frames.length * a.ms);
      for (const f of G.floats) {
        const s = slot(f.x, f.y, L) || slot(f.x, 1, L) || { x: VW / 2, y: 60, w: 0, h: 100 }, u = X.unitAt(f.x, f.y), k = (X.now - f.t) / 900;
        T.draw(ctx, f.text, s.x + s.w / 2, (u && u._top != null ? u._top : s.y + s.h / 2) - 8 - k * 24, { color: f.color, align: 'center', bold: true, shadow: '#000000' });
      }
      G.floats = G.floats.filter(f => X.now - f.t < 900);
      ctx.restore();
      if (G.flash) { const k = 1 - (X.now - G.flash.t) / 180; if (k > 0) { ctx.globalAlpha = k * 0.35; ctx.fillStyle = G.flash.color; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; } else G.flash = null; }
      if (d.name) T.draw(ctx, d.name, VW / 2, 8, { align: 'center', color: (CE.ROOM_KINDS[d.rank === 'elite' ? 'elite' : d.rank === 'boss' ? 'boss' : 'battle'] || ['', '#c8cce0'])[1], shadow: '#000000' });
    };
    const bs = X.scenes.battle, bm0 = bs.music;
    bs.music = function () { const d = G.duel && G.duel.def; return (d && d.bgm) || (bm0 ? bm0.call(bs) : null); };

    /* ================= 진행 ================= */
    const runOf = () => (G.cg ? CE.byId(P.runs, G.cg.run) : null);
    const nodeOf = (r, id) => (r ? r.nodes.find(n => n.id === id) : null) || null;
    const hubOn = () => !!(G.cg && !G.duel && !G.battle && runOf());
    const mainRun = () => CE.byId(P.runs, S.startRun) || P.runs.find(r => r.nodes.length) || null;
    let pending = null;
    X.titleRuns = () => P.runs.filter(r => r.title && r.nodes.length && !(S.mode === 'card' && r === mainRun()));
    X.startRun = (id) => { pending = id; X.startNew(); };
    X.cancelRun = () => { pending = null; };
    const ng0 = X.newGame;
    X.newGame = function (heroId) {
      const run = pending ? CE.byId(P.runs, pending) : (S.mode === 'card' && !X.opts.fast ? mainRun() : null);
      pending = null; G.duel = null; G.cg = null;
      if (!run || !run.nodes.length) return ng0.apply(this, arguments);
      const sm = S.startMap;
      withArena(() => { S.startMap = '__duel'; try { ng0.call(X, heroId); } finally { S.startMap = sm; } });
      G.units = []; G.traps = [];
      G.cg = { run: run.id, node: (nodeOf(run, run.start) || run.nodes[0]).id, phase: 'go', path: [] };
      X.log('진행 시작: ' + run.name);
    };
    const snap0 = X.snapshot;
    X.snapshot = function () { const s = snap0.apply(this, arguments); if (G.cg) s.cg = G.cg; return s; };
    const load0 = X.loadGame;
    X.loadGame = function (data) {
      const d = data || X.readSave(); if (!d) return false;
      G.duel = null;
      const ok = d.map === '__duel' ? withArena(() => load0.call(X, d)) : load0.call(X, d);
      if (ok) { G.cg = d.cg && CE.byId(P.runs, d.cg.run) ? JSON.parse(JSON.stringify(d.cg)) : null; if (G.cg) { G.units = []; G.traps = []; } }
      return ok;
    };

    const kindTag = (n) => {
      const dd = (n.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean);
      if (n.kind === 'duel' || n.kind === 'pick') { const rk = dd.some(q => q.rank === 'boss') ? 'boss' : dd.some(q => q.rank === 'elite') ? 'elite' : 'battle'; return n.kind === 'pick' ? ['상대 고르기', CE.ROOM_KINDS[rk][1]] : CE.ROOM_KINDS[rk]; }
      return { shop: CE.ROOM_KINDS.shop, rest: CE.ROOM_KINDS.rest, event: CE.ROOM_KINDS.event, win: ['끝', '#ffd75e'] }[n.kind] || CE.ROOM_KINDS[''];
    };
    const foeLine = (dd) => { const m = {}; (dd.foes || []).forEach(id => { const c = CE.byId(P.chars, id); if (c) m[c.name] = (m[c.name] || 0) + 1; }); return Object.keys(m).map(k => k + (m[k] > 1 ? ' ×' + m[k] : '')).join(', '); };
    const nodeInfo = (n) => {
      const dd = (n.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean);
      if (n.kind === 'duel') return dd.length > 1 ? (n.hide ? '누가 나올지 모른다' : dd.map(q => q.name).join(' / ') + ' 중 하나') : dd.length ? (n.hide ? '???' : foeLine(dd[0])) : '(대전이 정해지지 않음)';
      if (n.kind === 'pick') return dd.length + '명 가운데 골라 한 판';
      if (n.kind === 'shop') return '물건 ' + (n.goods || []).length + '가지' + (Number(n.healPrice) > 0 ? ' · 회복' : '') + (Number(n.removePrice) > 0 ? ' · 카드 없애기' : '');
      if (n.kind === 'rest') return '체력 ' + (Number(n.heal) || 30) + '% 회복';
      if (n.kind === 'event') return n.desc || '무슨 일이 생긴다';
      return '여기까지 오면 승리';
    };
    const done = (n) => { const cg = G.cg; if (!cg) return; cg.path.push(n.id); cg.phase = 'done'; };
    function fight(n, duelId) {
      G.cg.phase = 'go';
      X.startDuel(duelId, { onEnd: (win) => { if (win && G.cg && G.cg.node === n.id) done(n); } });
    }
    function enter(n) {
      const cg = G.cg; if (!cg || X.busy || G.dialog) return;
      cg.node = n.id; cg.phase = 'go'; X.sfx('door');
      const pool = (n.pool || []).filter(id => { const q = CE.byId(P.duels, id); return q && (q.foes || []).some(c => CE.byId(P.chars, c)); });
      if (n.kind === 'duel') { if (!pool.length) { X.toast('이 칸에는 대전이 없어 지나간다'); done(n); } else fight(n, pool[X.rand(0, pool.length - 1)]); }
      else if (n.kind === 'pick') { if (!pool.length) done(n); else cg.phase = 'pick'; }
      else if (n.kind === 'shop') { done(n); X.openShop({ name: n.name || '상점', goods: n.goods || [], buys: !!n.buys, healPrice: n.healPrice, removePrice: n.removePrice, pick: n.pickN, reroll: n.reroll }); }
      else if (n.kind === 'rest') {
        const p = G.player, v = Math.min(p.maxHp - p.hp, Math.ceil(p.maxHp * (Number(n.heal) || 30) / 100));
        p.hp += v; if (Number(n.mind) && X.addMind) X.addMind(Number(n.mind), true);
        X.sfx('heal'); X.toast('쉬었다. 체력 +' + v, '#7dff8a'); done(n); X.save(true);
      }
      else if (n.kind === 'event') { const fin = () => { if (G.cg && G.cg.node === n.id && G.cg.phase === 'go') { done(n); X.save(true); } }; if (CE.byId(P.dialogs, n.dialog)) X.playDialog(n.dialog).then(fin, fin); else fin(); }
      else X.endGame(true);
    }
    // 갈림길 화면에 놓을 선택지들
    function options() {
      const cg = G.cg, r = runOf(), cur = nodeOf(r, cg.node);
      if (!cur) return [];
      if (cg.phase === 'go') return [{ n: cur, tag: kindTag(cur), name: cur.name || '?', info: nodeInfo(cur), go: () => enter(cur), duel: CE.byId(P.duels, (cur.pool || [])[0]) }];
      if (cg.phase === 'pick') return (cur.pool || []).map(id => CE.byId(P.duels, id)).filter(Boolean).map(q => ({ tag: CE.ROOM_KINDS[q.rank === 'boss' ? 'boss' : q.rank === 'elite' ? 'elite' : 'battle'], name: q.name, info: foeLine(q), go: () => fight(cur, q.id), duel: q }));
      return (cur.next || []).map(id => nodeOf(r, id)).filter(Boolean).map(n => ({ n, tag: kindTag(n), name: n.name || '?', info: nodeInfo(n), go: () => enter(n), duel: n.hide ? null : CE.byId(P.duels, (n.pool || [])[0]) }));
    }
    function hubDraw() {
      const cg = G.cg, r = runOf(), p = G.player, sc = SC.run || SC.title || {};
      X.backdrop(sc);
      const segs = [{ t: 'HP ', color: '#ff8d8d' }, { t: p.hp + '/' + p.maxHp }, { t: '  금 ', color: '#ffd75e' }, { t: String(G.gold) }, { t: '  덱 ' + G.deck.length, color: '#aab0c8' }];
      X.panel(4, 4, T.measure(segs, {}).w + 12, 18); T.draw(ctx, segs, 9, 7, {});
      X.button(VW - 128, 4, 58, 18, '덱', () => X.openDeck(), { color: '#8fd3ff' });
      X.button(VW - 62, 4, 58, 18, '메뉴', X.openMenu);
      X.bigText(r.name || '진행', VW / 2, 30, 1.7, sc.color || UI.accent);
      const path = cg.path.map(id => (nodeOf(r, id) || {}).name).filter(Boolean);
      T.draw(ctx, path.length ? '지나온 길: ' + path.slice(-6).join(' → ') : '첫 걸음', VW / 2, 62, { color: '#8e94ab', align: 'center', fitW: VW - 40 });
      const ops = options().slice(0, 4), cur = nodeOf(r, cg.node);
      const head = cg.phase === 'go' ? '다음 칸' : cg.phase === 'pick' ? '상대를 고르세요' : ops.length > 1 ? '갈림길 — 갈 곳을 고르세요' : ops.length ? '다음 칸' : '';
      T.draw(ctx, head, VW / 2, 84, { color: '#ffffff', align: 'center' });
      if (!ops.length) {
        X.bigText('길의 끝에 닿았다', VW / 2, 150, 1.6, UI.accent);
        X.button(VW / 2 - 60, 210, 120, 24, '마치기', () => X.endGame(true));
        return;
      }
      const w = 138, h = 196, gap = 12, x0 = Math.round((VW - (ops.length * (w + gap) - gap)) / 2), y = 104;
      ops.forEach((o, i) => {
        const x = x0 + i * (w + gap), hot = X.hot(x, y, w, h) && !G.dialog;
        X.panel(x, y, w, h, hot ? '#20243a' : UI.panel);
        ctx.fillStyle = o.tag[1]; ctx.fillRect(x, y, w, 3);
        if (hot) { ctx.strokeStyle = o.tag[1]; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
        T.draw(ctx, (ops.length > 1 ? (i + 1) + '. ' : '') + o.tag[0], x + w / 2, y + 10, { color: o.tag[1], align: 'center', bold: true });
        const foe = o.duel && CE.byId(P.chars, (o.duel.foes || [])[0]), sp = foe && X.sprite(foe.portrait || foe.sprite);
        if (sp) { const k = Math.max(1, Math.floor(Math.min(84 / sp.w, 84 / sp.h))); CE.drawSprite(ctx, sp, x + ((w - sp.w * k) >> 1), y + 30 + ((84 - sp.h * k) >> 1), k, false, CE.animFrame(sp, X.now)); }
        else T.draw(ctx, { shop: '상점', rest: '휴식', event: '?', win: '★' }[o.n ? o.n.kind : ''] || '?', x + w / 2, y + 56, { color: o.tag[1], align: 'center', size: 26 });
        T.draw(ctx, o.name, x + w / 2, y + 122, { color: '#ffffff', align: 'center', bold: true, fitW: w - 10 });
        T.draw(ctx, o.info, x + 8, y + 140, { color: '#aab0c8', maxW: w - 16, maxLines: 3, size: 11 });
        X.zone(x, y, w, h, () => { X.sfx('click'); o.go(); });
      });
      if (cg.phase === 'pick') X.button(VW / 2 - 50, 312, 100, 20, '돌아가기', () => { cg.phase = 'go'; }, { color: '#aab0c8' });
      else if (cg.phase === 'done' && cur) T.draw(ctx, '"' + (cur.name || '') + '" 을(를) 마쳤다', VW / 2, 316, { color: '#7dff8a', align: 'center' });
      T.draw(ctx, '고르기: 클릭 또는 숫자키 · 덱: D · 메뉴: Esc', VW / 2, VH - 16, { color: 'rgba(255,255,255,.45)', align: 'center' });
    }
    function hubKey(k) {
      if (X.busy) return;
      if (k === 'Escape' || k === 'm') X.openMenu();
      else if (k === 'd' || k === 'D') X.openDeck();
      else if (/^[1-4]$/.test(k)) { const o = options()[k - 1]; if (o) { X.sfx('click'); o.go(); } }
      else if (k === 'Enter' || k === ' ') { const ops = options(); if (ops.length === 1) { X.sfx('click'); ops[0].go(); } else if (!ops.length) X.endGame(true); }
    }
    // 진행 중에는 "탐험 화면" 자리에 갈림길 화면이 나온다 (상점·덱·메뉴를 닫으면 여기로 돌아온다)
    const f0 = X.scenes.field || {}, hub = { draw: hubDraw, key: hubKey, click() {}, cancel() {}, up() {}, music: () => (runOf() && runOf().bgm) || S.titleBgm };
    const fld = {};
    new Set(Object.keys(f0).concat(Object.keys(hub))).forEach(k => {
      fld[k] = function () { const t = hubOn() ? hub : f0; return typeof t[k] === 'function' ? t[k].apply(t, arguments) : t[k]; };
    });
    X.scenes.field = fld;

    /* ================= 화면 바로 보기 (에디터에서 원하는 화면을 곧바로 띄운다) ================= */
    CE.PREVIEWS = [['hand', '손패 · 카드 대전'], ['reward', '보상 고르기'], ['deck', '덱 편집'], ['codex', '도감'], ['pack', '카드 팩'], ['pick', '캐릭터 선택'], ['title', '제목 화면'], ['hub', '진행 (갈림길)']];
    X.preview = function (name, arg) {
      try {
        if (name === 'title') { G.scene = 'title'; return; }
        if (name === 'pick') { G.scene = 'pick'; return; }
        if (name === 'hub') { const r = CE.byId(P.runs, arg) || mainRun(); if (!r) return; pending = r.id; X.newGame(G.hero || undefined); return; }
        if (!G.player) X.newGame();
        if (G.battle || G.duel) return;
        const pool = X.cardPool();
        if (name === 'reward') { G.reward = { cards: pool.slice(0, 3), gold: 12, rules: [], hot: [] }; G.scene = 'reward'; }
        else if (name === 'deck') X.openDeck();
        else if (name === 'codex') { P.cards.forEach(c => { G.codex[c.id] = 1; }); G.scene = 'codex'; }
        else if (name === 'pack') X.openPack({ name: '카드 팩', count: 5 });
        else if (name === 'hand' || name === 'duel') {
          const foe = P.chars.find(c => c.side === 'enemy');
          const d = CE.byId(P.duels, arg) || P.duels.find(q => (q.foes || []).some(c => CE.byId(P.chars, c))) || (foe ? { name: '시험 대전', foes: [foe.id], reward: 'card' } : null);
          if (d) X.startDuel(d);
        }
      } catch (e) { X.fail('화면 바로 보기', e); }
    };
    if (X.api) { X.api.startDuel = (id) => X.startDuel(id); X.api.startRun = (id) => X.startRun(id); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
