/* 게임 런타임 — 전투 방식: 전투마다 얹는 규칙 (어둠 · 지형 · 유혹). 맵 전투(battle.js)와 카드 대전(duel.js) 위에 이벤트로 얹힌다.
   · 어디서 오나: 카드 대전이면 duel.modes, 맵 전투면 map.modes, 거기에 없으면(또는 비어 있으면) settings.battleModes (settings.modes 는 rooms.js 의 "탐험 모드 전환" 켬/끔이라 다른 이름을 쓴다).
     전투가 시작될 때 기본값을 채워 G.battle.modes 에 복사하고, 그 판의 상태(지금 불빛·깔린 지형·속삭임까지 남은 턴)도 거기에 둔다. 전투가 끝나면 함께 사라진다(저장에 들어가지 않는다).
   · 목록의 한 칸 = { type, ...값 }. 같은 type 은 한 번만 쓴다.
       dark    어둠  { light:2, burn:3, min:1, miss:50, hide:true }
               빛이 닿는 곳만 밝다 — 대전: 가운데에서 light 번째 자리까지(양쪽), 맵 전투: 주인공에서 light+1 칸(맨해튼).
               burn 턴마다 빛 -1(0이면 안 줆, min 아래로는 안 내려감). 어둠 속 캐릭터를 노린 공격은 miss% 로 빗나간다. hide 면 어둠 속 적의 체력·행동 예고가 안 보인다.
               카드 효과 light(불빛 +n): 지금 빛을 올린다(위 끝 없음, 음수면 min 까지 내린다).  상태: now(지금 빛), left(다음에 줄 때까지 남은 턴)
       terrain 지형  { layout:'random'|'fixed', cells:{ 'x,y': 지형 id }, move:1 }   — 카드 대전 전용 (맵 전투에는 타일·높이가 있으므로 무시: off=true)
               자리(x 0~3 우리 편 · 4~7 상대, y 0~2)에 지형을 깐다. random 이면 양쪽에 2~3개씩 무작위(cells 를 새로 채운다).
               자리 옮기기: 자기 턴에 자기 쪽 빈 자리를 누른다 — 행동력 move, 캐릭터마다 턴당 1번, 늪에서는 못 옮긴다. 적·동료·자동 전투도 더 좋은 빈 자리가 있으면 가끔 옮긴다.
       tempt   유혹  { will:0, bribe:true, price:3, offers:2, fate:'join'|'leave' }
               적마다 의지: 캐릭터의 will → 방식의 will(0보다 클 때) → ceil(최대 체력×0.6). 캐릭터에 noCharm:true 면 면역(보스 기믹·몸 조각·스포너·무적도 면역).
               카드 효과 charm(유혹 +n)이 쌓여 의지에 닿으면 넘어온다: join = 전투가 끝날 때까지 우리 편으로 싸움 · leave = 판을 떠남. 금·경험치는 그대로 받고 처치(퀘스트·처치 유물)로는 치지 않는다.
               bribe: 금 price × 남은 의지 로 바로 넘어오게 한다(매수 단추). offers 턴마다 내 턴 시작에 속삭임(이득+대가)이 뜬다 — 거절하면 정신력 2 (최대 정신력이 0인 게임이면 공짜, 모자라면 거절 못 함).
   · 지형(CE.TERRAINS): { name, color, desc, dmg(여기서 주는 피해 ±), def(여기서 받는 피해 -), stuck(자리를 못 옮김), burn(턴 끝 피해), glow(어둠을 밝힘), block(턴 시작 방어), ai(인공지능이 매기는 좋고 나쁨) }
   · 등록부(CE.BATTLE_MODES): { name, desc, params:[{ key, label, kind:'num'|'bool'|'sel', def, opts?, hint? }], ...훅 } — 에디터가 params 로 입력 칸을 만든다.
     스크립트에서 CE.BATTLE_MODES.xxx = {...} 로 새 방식을 더할 수 있다. 훅은 모두 this = 게임 런타임(X)으로 불린다 (화살표 함수 말고 function 으로 쓸 것). 필요한 것만 쓴다:
       start(B, cfg) · end(B, cfg, win) · turnStart(B, cfg, u) · turnEnd(B, cfg, u)          — u = 그 차례의 캐릭터 (u.side 로 편을 안다)
       damage(src, tgt, amt, o, cfg) → amt       o = { flat(보정 없는 피해), real(캐릭터가 준 피해), element, preview(미리 보기 계산 — 주사위를 굴리지 말 것) } · o.miss = true 로 빗나가게 한다
       effect(e, n, targets, c, cfg) → true(내가 처리함)     엔진이 모르는 카드 효과 (c = runEffects 의 { src, tx, ty, cells })
       score(e, n, u, foes, cfg) → 점수          인공지능·자동 전투가 그 효과를 얼마나 좋게 보나
       click(B, cfg, tile) → true(눌림을 가로챔) · layout(B, cfg) → { cols, three }(대전에서 보여야 할 자리)
       drawCell(x, y, rect, cfg) · drawUnit(u, rect, cfg) · overlay(B, cfg) · hud(B, cfg) → { label, value, color } · actions(B, cfg) → [{ label, color, enabled, on, run, key(이 글쇠로도 누른다) }]
   · 공개 API(탁자 화면 runtime/table.js 와 스크립트가 쓴다):
       X.modes() · X.modeOn(type) · X.lightAt(x, y) · X.lightLevel() → { now, burnIn } · X.unitHidden(u) · X.terrainAt(x, y) → { id, name, color, desc } · X.charmOf(u) → { now, will }
       X.modeDrawCell(x, y, rect) · X.modeDrawUnit(u, rect) · X.modeHud() → [{ label, value, color }] · X.modeActions() → [{ label, color, enabled, run }] · X.drawOffer()
       속삭임 창 상태: G.battle.offer = { title, gain, cost, canRefuse, refuseCost, accept(), refuse() }  (떠 있는 동안 X.lock 이 걸려 다른 조작이 막힌다)
       글쇠: 속삭임 창 1·Enter = 받는다 / 2·Esc = 거절한다 · B = 매수 · (battle.js) Tab = 집중 대상 돌리기, 카드 대전에서는 방향키로 자리를 골라 Enter
       X.cardPool(보상·카드 팩)은 불빛·유혹 효과가 달린 카드를 그 방식이 나오는 게임(X.modesInPlay())에서만 내놓는다. 방식이 없는 전투에서 그런 효과를 쓰면 전투마다 한 번 알려 준다
       그 밖에: X.duelMove(u, x, y) · X.charm(u, n, src) · X.bribeCost(u) · X.bribe(u) · X.whisper(i) · 이벤트 'charmed' { unit, fate } · 'offer' { offer } · 'duelMove' { unit }
   ※ 이름이 겹치는 것: rooms.js 의 X.modeOn()(탐험 모드를 쓰는 게임인가)은 인자 없이 부르면 그대로 동작하고, 탐험 모드 안내 X.modeHud 는 X.exploreHud 로 옮겼다. */
(function (g) {
  'use strict';
  const CE = g.CE, T = CE.Text;
  const { W: VW, H: VH, HS } = CE.VIEW, V = CE.VIEW;
  const cellH = CE.mapUtil.cellH;
  const AW = 8, AH = 3, HALF = AW / 2; // 카드 대전의 자리 (duel.js 와 같다)
  const REFUSE = 2;                    // 속삭임을 거절할 때 드는 정신력

  CE.TERRAINS = {
    high: { name: '고지', color: '#e2b65a', desc: '여기서 주는 피해 +2', dmg: 2, ai: 3 },
    cover: { name: '엄폐', color: '#7fa8c9', desc: '여기서 받는 피해 -2', def: 2, ai: 2.5 },
    mire: { name: '늪', color: '#6f8f4e', desc: '여기서 주는 피해 -1 · 자리를 못 옮긴다', dmg: -1, stuck: true, ai: -1.5 },
    fire: { name: '불길', color: '#ff7a3c', desc: '턴이 끝날 때 3 피해 · 어둠을 밝힌다', burn: 3, glow: true, ai: -3 },
    altar: { name: '제단', color: '#c79bff', desc: '턴이 시작될 때 방어 +3', block: 3, ai: 2 }
  };
  // 전투 방식이 더하는 카드 효과 — 에디터의 효과 목록(editor/cards.js 의 EFFECTS)에 이어 붙여 쓴다
  CE.MODE_EFFECTS = [['charm', '유혹 (의지를 꺾어 넘어오게 — 전투 방식 "유혹")'], ['light', '불빛 밝히기 (전투 방식 "어둠")']];

  const MODE_OF = { light: 'dark', charm: 'tempt' }; // 그 효과가 뜻을 가지려면 걸려 있어야 하는 방식
  const far = (x) => (x < HALF ? HALF - 1 - x : x - HALF); // 가운데에서 몇 번째 자리인가 (0부터)
  const real = (u) => !!(u && u.st && u.alive !== undefined);
  const key = (x, y) => x + ',' + y;

  CE.BATTLE_MODES = {
    /* ---------- 어둠 ---------- */
    dark: {
      name: '어둠', desc: '빛이 닿는 곳만 보인다. 어둠 속을 노린 공격은 빗나가기 쉽고, 어둠 속 적의 체력과 예고는 보이지 않는다.',
      params: [
        { key: 'light', label: '처음 불빛', kind: 'num', def: 2, hint: '대전: 가운데에서 이만큼의 자리까지 밝다 · 맵 전투: 주인공에서 이 값+1 칸' },
        { key: 'burn', label: '몇 턴마다 불빛 -1', kind: 'num', def: 3, hint: '0이면 줄지 않는다 (걸음마다 방식의 맵 전투에서는 5걸음을 한 턴으로 친다)' },
        { key: 'min', label: '가장 어두울 때의 불빛', kind: 'num', def: 1 },
        { key: 'miss', label: '어둠 속을 노리면 빗나갈 확률 %', kind: 'num', def: 50 },
        { key: 'hide', label: '어둠 속 적의 체력·예고를 가린다', kind: 'bool', def: true }
      ],
      start(B, cfg) { cfg.min = Math.max(0, Number(cfg.min) || 0); cfg.now = Math.max(cfg.min, Number(cfg.light) || 0); cfg.left = this.modeSpan(cfg.burn); cfg.seen = false; },
      turnStart(B, cfg, u) {
        if (u !== this.G.player || !(Number(cfg.burn) > 0)) return;
        if (!cfg.seen) { cfg.seen = true; return; } // 첫 턴에는 줄지 않는다
        if (cfg.now <= cfg.min) { cfg.left = this.modeSpan(cfg.burn); return; }
        if (--cfg.left > 0) return;
        cfg.now--; cfg.left = this.modeSpan(cfg.burn);
        this.float(u, '불빛이 잦아든다', '#ffd98a'); this.blog('불빛 -1 (지금 ' + cfg.now + ')');
      },
      damage(src, tgt, amt, o, cfg) {
        if (!o.preview && o.real && !o.flat && src !== tgt && Number(cfg.miss) > 0 && !this.lightAt(tgt.x, tgt.y) && this.rand(1, 100) <= Number(cfg.miss)) o.miss = true;
        return amt;
      },
      effect(e, n, targets, c, cfg) {
        if (e.type !== 'light') return false;
        const was = cfg.now; cfg.now = Math.max(cfg.min, cfg.now + n);
        if (c.src) this.float(c.src, '불빛 ' + (cfg.now >= was ? '+' : '') + (cfg.now - was), '#ffd98a');
        this.blog('불빛 ' + was + ' → ' + cfg.now);
        return true;
      },
      score(e, n, u, foes) { return e.type === 'light' && n > 0 ? 0.2 + 1.5 * this.G.units.filter(t => t.alive && this.hostile(u, t) && !this.lightAt(t.x, t.y)).length : 0; },
      drawCell(x, y, r) { if (!this.lightAt(x, y)) { const c = this.ctx; c.fillStyle = 'rgba(3,4,10,.5)'; c.fillRect(r.x, r.y, r.w, r.h); } },
      hud(B, cfg) { const l = this.lightLevel(); return { label: '불빛', value: l.now + (l.burnIn ? ' · ' + l.burnIn + '턴 뒤 -1' : ''), color: '#ffd98a' }; }
    },

    /* ---------- 지형 (카드 대전) ---------- */
    terrain: {
      name: '지형', desc: '카드 대전의 자리에 지형이 깔린다. 자기 턴에 행동력을 써서 자기 쪽 빈 자리로 옮길 수 있다. (맵 전투에서는 쓰이지 않는다)',
      params: [
        { key: 'layout', label: '지형 놓기', kind: 'sel', def: 'random', opts: [['random', '무작위 (양쪽에 2~3개씩)'], ['fixed', '정해 둔 대로 (cells)']] },
        { key: 'move', label: '자리 옮기기에 드는 행동력', kind: 'num', def: 1, hint: '캐릭터마다 턴당 한 번' }
      ],
      start(B, cfg) {
        cfg.moved = {}; cfg.off = !B.duel;
        const cells = {};
        if (cfg.off) { cfg.cells = cells; return; }
        if (cfg.layout === 'fixed') { for (const k in cfg.cells || {}) { const q = k.split(',').map(Number); if (CE.TERRAINS[cfg.cells[k]] && q[0] >= 0 && q[0] < AW && q[1] >= 0 && q[1] < AH) cells[q[0] + ',' + q[1]] = cfg.cells[k]; } }
        else {
          // 무작위: 가운데 줄에 모두 서 있으면 가운데 줄에만 깐다(화면이 한 줄로 크게 남는다). 불길·늪처럼 해로운 지형은 처음부터 누가 서 있는 자리에는 깔지 않는다
          const rows = this.G.units.some(u => u.alive && u.y !== 1) ? [0, 1, 2] : [1], ids = Object.keys(CE.TERRAINS);
          ['P', 'E'].forEach(side => {
            const free = []; rows.forEach(y => { for (let i = 0; i < HALF; i++) free.push([side === 'P' ? HALF - 1 - i : HALF + i, y]); });
            const used = [];
            for (let n = Math.min(free.length, this.rand(2, 3)); n > 0; n--) {
              const c = free.splice(this.rand(0, free.length - 1), 1)[0];
              let pool = ids.filter(id => !(this.unitAt(c[0], c[1]) && (CE.TERRAINS[id].ai || 0) < 0));
              if (pool.some(id => !used.includes(id))) pool = pool.filter(id => !used.includes(id));
              if (!pool.length) continue;
              const id = pool[this.rand(0, pool.length - 1)]; used.push(id); cells[key(c[0], c[1])] = id;
            }
          });
        }
        cfg.cells = cells;
      },
      turnStart(B, cfg, u) {
        if (cfg.off || !u.alive) return;
        if (u !== this.G.player || B.auto || this.opts.auto) this.duelMoveAi(u);
        const t = this.terrainAt(u.x, u.y);
        if (t && t.block > 0) this.addBlock(u, t.block);
      },
      turnEnd(B, cfg, u) {
        const t = !cfg.off && u.alive && this.terrainAt(u.x, u.y);
        if (t && t.burn > 0) { this.float(u, t.name + '!', t.color); this.dealDamage(null, u, t.burn, { flat: true, noTrigger: true }); }
      },
      damage(src, tgt, amt, o, cfg) {
        if (cfg.off || o.flat) return amt;
        const a = o.real && this.terrainAt(src.x, src.y), b = this.terrainAt(tgt.x, tgt.y);
        if (a && a.dmg) amt += a.dmg;
        if (b && b.def) amt -= b.def;
        return Math.max(0, amt);
      },
      click(B, cfg, t) {
        const p = this.G.player;
        if (cfg.off || t.x >= HALF || this.unitAt(t.x, t.y) || this.trapAt(t.x, t.y)) return false;
        this.duelMove(p, t.x, t.y);
        return true;
      },
      layout(B, cfg) {
        const ks = cfg.off ? [] : Object.keys(cfg.cells).map(k => k.split(',').map(Number));
        return { cols: ks.length ? Math.max(...ks.map(q => far(q[0]))) + 1 : 0, three: ks.some(q => q[1] !== 1) };
      },
      drawCell(x, y, r, cfg) {
        if (cfg.off) return;
        const c = this.ctx, t = this.terrainAt(x, y), m = this.mouse.tile, B = this.G.battle;
        if (t) { // 발밑의 띠와 이름
          const bh = Math.min(16, Math.round(r.h * 0.4)), y0 = Math.round(r.y + r.h - bh);
          c.globalAlpha = 0.32; c.fillStyle = t.color; c.fillRect(r.x + 2, y0, r.w - 4, bh);
          c.globalAlpha = 0.9; c.fillRect(r.x + 2, y0, r.w - 4, 1); c.globalAlpha = 1;
          T.draw(c, t.name, r.x + 4, y0 - 11, { size: 9, color: t.color, shadow: '#000000' });
        }
        if (m && m.x === x && m.y === y && x < HALF && B.turn === 'player' && !this.lock && !B.sel && !B.auto && !this.unitAt(x, y) && !this.trapAt(x, y)) { // 옮길 수 있는 빈 자리
          c.strokeStyle = 'rgba(141,255,170,.8)'; c.strokeRect(r.x + 3.5, Math.round(r.y + r.h * 0.3) + 0.5, r.w - 7, r.h - Math.round(r.h * 0.3) - 3);
        }
      },
      overlay(B, cfg) {
        const m = this.mouse.tile, t = !cfg.off && m && this.terrainAt(m.x, m.y);
        if (!t || B.offer) return;
        const txt = t.name + ' — ' + t.desc, w = Math.min(230, T.measure(txt, { maxW: 218 }).w + 12), h = T.measure(txt, { maxW: 218 }).h + 6;
        const tb = B.tipBox, y = tb && tb.x < 4 + w && tb.y < 70 + h && tb.y + tb.h > 70 ? tb.y + tb.h + 2 : 70; // 탁자 화면에서는 캐릭터 설명 쪽지가 같은 자리에 뜬다 → 그 아래로 비킨다
        this.panel(4, y, w, h, 'rgba(10,11,18,.92)'); T.draw(this.ctx, txt, 10, y + 3, { color: t.color, maxW: 218 });
      },
      hud(B, cfg) {
        if (cfg.off) return null;
        const p = this.G.player, t = this.terrainAt(p.x, p.y), cost = Math.max(0, Number(cfg.move) || 0);
        return { label: t ? t.name : '지형', value: cfg.moved[p.uid] === B.round ? '옮김' : t && t.stuck ? '못 옮김' : '옮기기 ' + cost, color: t ? t.color : '#8dffaa' };
      }
    },

    /* ---------- 유혹 ---------- */
    tempt: {
      name: '유혹', desc: '적의 의지를 꺾어 우리 편으로 넘어오게 하거나 떠나게 한다. 금으로 매수할 수도 있다. 몇 턴마다 상대의 속삭임(이득과 대가)이 찾아온다.',
      params: [
        { key: 'will', label: '적의 의지', kind: 'num', def: 0, hint: '0이면 최대 체력의 60% (캐릭터에 will 이 있으면 그것이 먼저)' },
        { key: 'fate', label: '넘어온 적은', kind: 'sel', def: 'join', opts: [['join', '전투가 끝날 때까지 우리 편으로 싸운다'], ['leave', '판을 떠난다']] },
        { key: 'bribe', label: '금으로 매수할 수 있다', kind: 'bool', def: true },
        { key: 'price', label: '매수 값 (남은 의지 1마다 금)', kind: 'num', def: 3 },
        { key: 'offers', label: '몇 턴마다 속삭임', kind: 'num', def: 2, hint: '0이면 속삭임이 없다 · 거절하면 정신력 ' + REFUSE }
      ],
      start(B, cfg) { cfg.t = 0; cfg.drawLess = 0; B.units.forEach(u => { u.charm = 0; }); },
      end() { const G = this.G; G.units = G.units.filter(u => !u.charmed); }, // 넘어온 적은 전투가 끝나면 떠난다
      turnEnd(B, cfg, u) { if (u === this.G.player) B.bribing = false; }, // 매수할 적을 고르다 턴을 넘기면 고르기는 그만둔다 (다음 턴에 적을 누르면 집중 대상이 아니라 매수가 되어 버린다)
      turnStart(B, cfg, u) {
        if (u !== this.G.player) return;
        for (; cfg.drawLess > 0 && B.hand.length; cfg.drawLess--) B.draw.push(B.hand.pop()); // 속삭임의 대가 "다음 턴 뽑기 -1": 뽑은 카드를 더미 위에 도로 올려놓는다
        cfg.drawLess = 0; cfg.t++;
        const every = this.modeSpan(cfg.offers);
        if (every > 0 && cfg.t % every === 0 && !(this.stacks(u, 'stun') > 0) && B.mode !== 'explore') this.whisper(); // 탐험 모드(카드를 못 쓰는 동안)에는 찾아오지 않는다
      },
      effect(e, n, targets, c) {
        if (e.type !== 'charm') return false;
        if (c.src && this.group(c.src) === 'P') targets.forEach(t => this.charm(t, n, c.src));
        return true;
      },
      score(e, n, u, foes) {
        if (e.type !== 'charm' || this.group(u) !== 'P') return 0;
        return foes.reduce((s, t) => { const c = this.charmOf(t); if (!c) return s; const rem = c.will - c.now; return s + Math.min(n, rem) * (0.6 + 0.6 * t.hp / t.maxHp) + (n >= rem ? 5 : 0); }, 0); // 체력이 많이 남은 적일수록 유혹이 이득이다
      },
      click(B, cfg, t) {
        if (!B.bribing) return false;
        B.bribing = false;
        const u = this.unitAt(t.x, t.y);
        if (u && this.charmOf(u)) this.bribe(u); else this.toast('매수를 그만두었다');
        return true;
      },
      actions(B, cfg) {
        if (!cfg.bribe) return [];
        // 집중 대상이 있고 그 값을 치를 수 있으면 단추 한 번으로 매수한다. 값을 못 치르는 집중 대상에 묶여 다른 적을 매수하지 못하는 일이 없게, 그럴 때는 고르는 쪽으로 간다
        const X = this, G = X.G, list = B.units.filter(u => X.charmOf(u)), f0 = B.focus && X.charmOf(B.focus) ? B.focus : null, f = f0 && X.bribeCost(f0) <= G.gold ? f0 : null;
        return [{
          label: B.bribing ? '매수: 적을 누르세요' : f ? '매수 ' + f.name + ' (금 ' + X.bribeCost(f) + ')' : '매수 (B)',
          key: 'b', color: '#ffd75e', on: !!B.bribing, enabled: B.turn === 'player' && list.some(u => X.bribeCost(u) <= G.gold),
          run() { if (f && !B.bribing) X.bribe(f); else { B.bribing = !B.bribing; B.sel = null; if (B.bribing) X.toast('매수할 적을 누르세요 (가진 금 ' + G.gold + ')', '#ffd75e'); } }
        }];
      },
      drawUnit(u, r, cfg) {
        const c = this.charmOf(u); if (!c) return;
        const ctx = this.ctx, B = this.G.battle, m = this.mouse.tile, w = Math.min(r.w - 12, 72), x = Math.round(r.x + (r.w - w) / 2), y = Math.round(r.y + r.h - 3);
        ctx.fillStyle = '#05060a'; ctx.fillRect(x - 1, y - 1, w + 2, 4);
        ctx.fillStyle = '#ff7ad9'; ctx.fillRect(x, y, Math.max(0, Math.min(w, Math.round(w * c.now / c.will))), 2);
        const hot = m && m.x === u.x && m.y === u.y;
        if (c.now > 0 || hot || B.bribing) T.draw(ctx, '♥' + c.now + '/' + c.will + (cfg.bribe && (hot || B.bribing) ? ' 금' + this.bribeCost(u) : ''), r.x + r.w - 3, y - 20, { align: 'right', size: 9, color: '#ff9ee4', shadow: '#000000' });
      },
      hud(B, cfg) {
        const every = this.modeSpan(cfg.offers);
        return every > 0 ? { label: '속삭임', value: (every - cfg.t % every) + '턴 뒤', color: '#d7a8ff' } : null;
      }
    }
  };
  // 그 방식의 기본값을 채운 설정 (에디터가 새 칸을 만들 때도 쓴다)
  CE.modeDefaults = function (type) {
    const d = CE.BATTLE_MODES[type], o = { type };
    if (d) (d.params || []).forEach(p => { o[p.key] = p.def; });
    if (type === 'terrain') o.cells = {};
    return o;
  };

  CE.parts.push(function (X) {
    const { P, S, G, ctx, mouse } = X;
    const group = X.group;
    // 탐험 모드(rooms.js)로 바꿔도 세는 단위는 그대로 둔다 — 전투 도중에 단위가 바뀌면 "10걸음마다"이던 속삭임이 갑자기 2턴마다 오고, 불빛이 주는 때도 화면의 "n턴 뒤"와 어긋난다
    const tickRule = () => !!(G.battle && X.moveRule && X.moveRule() === 'tick');
    // "몇 턴마다": 걸음마다 방식(맵 전투)에서는 걸음 하나하나가 턴이라 너무 잦다 → 5걸음을 한 턴으로 친다 (settings.maxRounds 와 같은 셈)
    X.modeSpan = (n) => Math.max(0, Math.round(Number(n) || 0)) * (tickRule() ? 5 : 1);

    /* ---------- 지금 전투의 방식 ---------- */
    X.modes = () => (G.battle && G.battle.modes) || [];
    const explore0 = X.modeOn; // rooms.js: 탐험 모드를 쓰는 게임인가 (인자 없이 부른다)
    X.modeOn = function (type) {
      if (type === undefined) return explore0 ? explore0.apply(this, arguments) : false;
      return X.modes().find(m => m.type === type) || null;
    };
    if (X.modeHud) X.exploreHud = X.modeHud; // rooms.js 의 탐험 모드 안내는 이름을 옮긴다 (battle.js 가 X.exploreHud 를 부른다)
    // 켜진 방식마다 훅을 부른다. fn(방식 정의, 설정)
    function each(fn) {
      for (const cfg of X.modes().slice()) {
        const d = CE.BATTLE_MODES[cfg.type]; if (!d) continue;
        try { fn(d, cfg); } catch (e) { X.fail('전투 방식 ' + (d.name || cfg.type), e); }
      }
    }
    function source() {
      const dd = G.duel && G.duel.def, a = dd ? dd.modes : G.map && G.map.modes;
      if (Array.isArray(a) && a.length) return a;
      return Array.isArray(S.battleModes) ? S.battleModes : [];
    }
    X.on('battleStart', (e) => {
      const B = e.battle, seen = {};
      B.modes = []; B.offer = null; B.bribing = false;
      source().forEach(m => {
        if (!m || !CE.BATTLE_MODES[m.type] || seen[m.type]) return;
        seen[m.type] = true;
        let own; try { own = JSON.parse(JSON.stringify(m)); } catch (err) { own = Object.assign({}, m); }
        B.modes.push(Object.assign(CE.modeDefaults(m.type), own));
      });
      each((d, cfg) => { if (d.start) d.start.call(X, B, cfg); });
    });
    X.on('battleEnd', (e) => { if (e.battle.offer) closeOffer(e.battle); const ms = e.battle.modes || []; ms.forEach(cfg => { const d = CE.BATTLE_MODES[cfg.type]; try { if (d && d.end) d.end.call(X, e.battle, cfg, !!e.win); } catch (err) { X.fail('전투 방식 ' + cfg.type, err); } }); });
    X.on('turnStart', (e) => { if (e.battle === G.battle && e.unit) each((d, cfg) => { if (d.turnStart && G.battle === e.battle) d.turnStart.call(X, e.battle, cfg, e.unit); }); });
    X.on('turnEnd', (e) => { if (e.battle === G.battle && e.unit) each((d, cfg) => { if (d.turnEnd && G.battle === e.battle) d.turnEnd.call(X, e.battle, cfg, e.unit); }); });
    const onDamage = (e, preview) => {
      if (!G.battle || !e.target) return;
      const o = { flat: !!e.flat, real: preview ? real(e.source) : !!e.real, element: e.element, preview: !!preview, miss: false };
      each((d, cfg) => { if (d.damage && !o.miss) { const v = d.damage.call(X, e.source, e.target, e.amount, o, cfg); if (typeof v === 'number' && !isNaN(v)) e.amount = v; } });
      if (o.miss) e.miss = true;
    };
    X.on('damage', (e) => onDamage(e, false));
    X.on('damagePreview', (e) => onDamage(e, true));
    X.on('effect', (e) => {
      let done = false; each((d, cfg) => { if (!done && d.effect && d.effect.call(X, e.effect, e.n, e.targets, e.ctx, cfg)) done = true; });
      // 그 방식이 걸리지 않은 전투에서 불빛·유혹 효과는 아무 일도 하지 않는다 — 소리 없이 헛돌면 고장처럼 보이므로 전투마다 한 번 알려 준다
      const t = e.effect && e.effect.type, B = G.battle;
      if (!done && B && MODE_OF[t] && e.src === G.player && !X.modeOn(MODE_OF[t]) && !(B.noMode = B.noMode || {})[t]) {
        B.noMode[t] = true;
        const why = t === 'light' ? '어둠이 없는 싸움 — 불빛은 쓰이지 않는다' : '이 싸움에서는 유혹이 통하지 않는다';
        X.float(G.player, why, '#8e94ab'); X.blog(why);
      }
    });
    X.on('scoreEffect', (e) => { each((d, cfg) => { if (d.score) e.score += Number(d.score.call(X, e.effect, e.n, e.unit, e.foes, cfg)) || 0; }); });
    X.on('battleClick', (e) => { each((d, cfg) => { if (!e.done && d.click && d.click.call(X, e.battle, cfg, e.tile)) e.done = true; }); });
    const sc = X.scenes.battle, cancel0 = sc.cancel;
    sc.cancel = function () { if (G.battle) G.battle.bribing = false; if (cancel0) cancel0.apply(sc, arguments); };
    // 키보드·게임패드: 속삭임 창은 1·Enter(A) = 받는다, 2·Esc(B) = 거절한다 — 창이 떠 있는 동안에는 X.lock 이 걸려 전투의 다른 키가 듣지 않고, 맵 전투에서는 방향키로 단추를 고를 수도 없어 마우스 없이는 판이 멈췄다.
    // 방식 단추에 key 가 있으면 그 글쇠로도 누른다 (매수 = B). 매수할 적은 Tab 으로 집중 대상을 돌려 고르거나(battle.js), 카드 대전이면 방향키로 자리를 골라 Enter
    const key0 = sc.key;
    sc.key = function (k) {
      const B = G.battle, o = B && B.offer;
      if (o && o.locked) { if (k === '1' || k === 'Enter') o.accept(); else if (k === '2' || k === 'Escape') o.refuse(); return; }
      if (B && B.turn === 'player' && !X.lock && !B.auto) {
        if (k === 'Escape' && B.bribing) B.bribing = false;
        const a = typeof k === 'string' && k.length === 1 ? X.modeActions().find(q => q.key && q.key === k.toLowerCase() && q.enabled) : null;
        if (a) { a.run(); return; }
      }
      if (key0) return key0.apply(sc, arguments);
    };

    /* ---------- 방식이 있어야 뜻이 있는 카드 효과 (불빛 → 어둠, 유혹 → 유혹) ---------- */
    // 보상·카드 팩에 나올 카드(X.cardPool): 그런 효과가 달린 카드는 지금 하는 게임에 그 방식이 나올 때만 나온다.
    //   진행 중이면 그 진행의 대전들, 아니면 맵들(map.modes)과 맵의 이벤트 명령 "카드 대전"이 부르는 대전들, 그리고 어디서나 settings.battleModes.
    //   (안 그러면 "시험의 길"이나 맵 게임의 보상에 불빛·유혹 카드가 섞여 나와, 한 번도 쓸모가 없는 채로 덱을 차지한다. 상점·시작 덱처럼 만든 사람이 직접 넣은 곳은 건드리지 않는다)
    const inPlay = {};
    function modesInPlay() {
      const run = G.cg && CE.byId(P.runs, G.cg.run), k = run ? 'run:' + run.id : 'map';
      if (inPlay[k]) return inPlay[k];
      const set = {}, add = (a) => { (Array.isArray(a) ? a : []).forEach(m => { if (m && m.type) set[m.type] = true; }); };
      const duel = (id) => { const d = CE.byId(P.duels, id); if (d) add(d.modes); };
      add(S.battleModes);
      if (run) (run.nodes || []).forEach(n => (n.pool || []).forEach(duel));
      else {
        const walk = (o, d) => { // 이벤트 명령 { c: 'duel', pool: [...] } 을 찾는다
          if (!o || typeof o !== 'object' || d > 14) return;
          if (Array.isArray(o)) { o.forEach(x => walk(x, d + 1)); return; }
          if (o.c === 'duel' && Array.isArray(o.pool)) o.pool.forEach(duel);
          for (const q in o) if (o[q] && typeof o[q] === 'object') walk(o[q], d + 1);
        };
        (P.maps || []).forEach(m => { add(m.modes); walk(m.objects, 0); });
        walk(P.commonEvents, 0);
      }
      return (inPlay[k] = set);
    }
    X.modesInPlay = modesInPlay;
    // 이 카드가 지금 하는 게임에서 뜻이 있는가 (무작위로 카드를 내주는 곳이 쓴다: 보상·카드 팩·"같은 등급 N장 → 윗등급 무작위" 합성 — screens.js)
    X.cardFits = (c) => { const on = modesInPlay(); return !((c && c.effects) || []).some(e => MODE_OF[e.type] && !on[MODE_OF[e.type]]); };
    const pool0 = X.cardPool;
    if (pool0) X.cardPool = function () {
      const list = pool0.apply(this, arguments), out = list.filter(X.cardFits);
      return out.length ? out : list;
    };

    /* ---------- 어둠 ---------- */
    X.lightLevel = function () {
      const c = X.modeOn('dark'); if (!c) return null;
      return { now: c.now, burnIn: Number(c.burn) > 0 && c.now > c.min ? c.left : 0 };
    };
    X.lightAt = function (x, y) {
      const c = X.modeOn('dark'); if (!c) return true;
      const duel = G.battle.duel;
      if (duel ? far(x) < c.now : Math.abs(x - G.player.x) + Math.abs(y - G.player.y) <= c.now + 1) return true;
      const tr = X.modeOn('terrain'); // 불길처럼 빛나는 지형은 제자리와 (같은 편 쪽) 옆 자리를 밝힌다
      if (!tr || tr.off) return false;
      for (const d of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + d[0], ny = y + d[1], t = (nx < HALF) === (x < HALF) ? CE.TERRAINS[tr.cells[key(nx, ny)]] : null;
        if (t && t.glow) return true;
      }
      return false;
    };
    X.unitHidden = function (u) { const c = X.modeOn('dark'); return !!(c && c.hide && u && u.side === 'enemy' && !X.lightAt(u.x, u.y)); };

    /* ---------- 지형 · 자리 옮기기 ---------- */
    X.terrainAt = function (x, y) {
      const c = X.modeOn('terrain'), id = c && !c.off ? c.cells[key(x, y)] : null, t = id && CE.TERRAINS[id];
      return t ? Object.assign({ id }, t) : null;
    };
    // 카드 대전에서 자리를 옮긴다. 주인공은 자기 턴에 행동력(move)을 쓰고, 누구든 턴당 한 번, 늪에서는 못 옮긴다. 되면 true
    X.duelMove = function (u, x, y) {
      const B = G.battle, c = X.modeOn('terrain'), isP = u === G.player, say = (t) => { if (isP && !B.auto && !X.opts.auto) X.toast(t, '#ff9a9a'); return false; };
      if (!B || !B.duel || !c || c.off || !u || !u.alive || !B.units.includes(u)) return false;
      if (x < 0 || y < 0 || x >= AW || y >= AH || (group(u) === 'P') !== (x < HALF) || (u.x < HALF) !== (x < HALF) || X.unitAt(x, y) || X.trapAt(x, y)) return false;
      if (isP && (B.turn !== 'player' || X.lock)) return false;
      if (c.moved[u.uid] === B.round) return say('이번 턴에는 이미 자리를 옮겼다');
      const here = X.terrainAt(u.x, u.y);
      if (here && here.stuck) return say(here.name + '에 빠져 자리를 옮길 수 없다');
      if (X.stacks(u, 'root') > 0 || u.fixed) return say('움직일 수 없다');
      const cost = isP ? Math.max(0, Number(c.move) || 0) : 0;
      if (isP && B.energy < cost) return say('행동력이 부족하다');
      B.energy -= cost; c.moved[u.uid] = B.round;
      u.x = u.vx = x; u.y = u.vy = y; u._top = null;
      const t = X.terrainAt(x, y);
      X.float(u, t ? t.name + '(으)로' : '자리 옮김', t ? t.color : '#8dffaa'); X.sfx('step'); X.blog(u.name + ': 자리 옮김' + (t ? ' → ' + t.name : ''));
      X.fire(u, 'move'); X.emit('duelMove', { unit: u, x, y });
      if (isP && G.battle === B && B.turn === 'player') X.refreshIntents();
      return true;
    };
    // 인공지능(적·동료·자동 전투의 주인공): 지금 자리보다 뚜렷이 좋은 빈 자리가 있으면 옮긴다 — 해로운 자리(불길)에 서 있으면 늘, 아니면 두 번에 한 번
    X.duelMoveAi = function (u) {
      const B = G.battle, c = X.modeOn('terrain');
      if (!B || !B.duel || !c || c.off || !u.alive || u.spawner || u.bodyOf || (u.x < HALF) !== (group(u) === 'P')) return false;
      if (B.tele.some(t => t.src === u && !t.free)) return false; // 힘을 모으는 중에는 움직이지 않는다
      if (u === G.player && B.energy < Math.max(0, Number(c.move) || 0) + 1) return false; // 카드 한 장 낼 행동력은 남긴다
      const val = (x, y) => { const t = X.terrainAt(x, y); return (t ? Number(t.ai) || 0 : 0) + (t && t.def && u.hp * 2 <= u.maxHp ? 1 : 0); };
      const cur = val(u.x, u.y);
      let best = null, bv = cur + 0.5;
      X.duelFree(group(u)).forEach(q => { const v = val(q[0], q[1]) - far(q[0]) * 0.01; if (v > bv) { bv = v; best = q; } });
      if (!best || (cur >= 0 && X.rand(0, 1))) return false;
      return X.duelMove(u, best[0], best[1]);
    };
    X.modeLayout = function () {
      let cols = 0, three = false;
      if (G.battle && G.battle.duel) each((d, cfg) => { const r = d.layout && d.layout.call(X, G.battle, cfg); if (r) { cols = Math.max(cols, Number(r.cols) || 0); three = three || !!r.three; } });
      return { cols, three };
    };

    /* ---------- 유혹 · 매수 ---------- */
    const charmable = (u) => !!(u && u.alive && u.side === 'enemy' && !u.invul && !u.spawner && !u.bodyOf && !u.charmed && !u.def.noCharm && !u.def.gimmick);
    const willOf = (u, c) => Math.max(1, Math.round(Number(u.def.will) > 0 ? Number(u.def.will) : Number(c.will) > 0 ? Number(c.will) : Math.ceil(u.maxHp * 0.6)));
    X.charmOf = function (u) {
      const c = X.modeOn('tempt');
      if (!c || !charmable(u) || !G.battle.units.includes(u)) return null;
      const will = willOf(u, c);
      return { now: Math.min(will, u.charm || 0), will };
    };
    // 의지가 꺾였다: 금·경험치는 그대로 받고, 우리 편으로 넘어오거나(join) 판을 떠난다(leave). 처치로는 치지 않는다
    function turnOver(u) {
      const B = G.battle, c = X.modeOn('tempt'), fate = c.fate === 'leave' ? 'leave' : 'join';
      B.gold += Number(u.gold != null ? u.gold : u.def.gold) || 0; B.exp += Number(u.exp != null ? u.exp : u.def.exp) || 0;
      if (u.obj != null && G.cleared[G.map.id]) G.cleared[G.map.id][u.obj] = true;
      X.cancelTele(u); if (B.focus === u) B.focus = null;
      u.intent = null; u.charmed = true; u.charm = 0;
      if (fate === 'join') {
        u.side = 'ally'; u.block = 0;
        if (B.duel) { const q = X.duelFree('P')[0]; if (q) { u.x = u.vx = q[0]; u.y = u.vy = q[1]; u.face = 1; u._top = null; } } // 우리 쪽 빈 자리로 건너온다 (없으면 그 자리에서 싸운다)
        X.float(u, '넘어왔다!', '#ff9ee4');
      } else { u.alive = false; X.float(u, '떠났다', '#ff9ee4'); }
      X.sfx('heal'); X.log(u.name + (fate === 'join' ? ' 넘어옴' : ' 떠남')); X.blog(u.name + (fate === 'join' ? ' — 우리 편으로 넘어왔다' : ' — 싸움을 버리고 떠났다'));
      X.emit('charmed', { unit: u, fate });
      if (X.checkGates) X.checkGates();
    }
    // 유혹을 n 쌓는다. 의지에 닿아 넘어왔으면 true
    X.charm = function (u, n, src) {
      const c = X.charmOf(u); n = Math.round(Number(n) || 0);
      if (!c || !n) return false;
      u.charm = Math.max(0, Math.min(c.will, c.now + n));
      X.float(u, '유혹 ' + (n > 0 ? '+' : '') + n, '#ff9ee4'); X.blog(u.name + ': 유혹 ' + u.charm + '/' + c.will);
      if (u.charm < c.will) return false;
      turnOver(u);
      return true;
    };
    X.bribeCost = function (u) { const c = X.charmOf(u), m = X.modeOn('tempt'); return c ? Math.max(0, Math.round((Number(m.price) || 0) * (c.will - c.now))) : 0; };
    // 매수: 금 price × 남은 의지 를 내고 바로 넘어오게 한다
    X.bribe = function (u) {
      const B = G.battle, m = X.modeOn('tempt');
      if (!B || !m || !m.bribe || B.turn !== 'player' || X.lock || !X.charmOf(u)) return false;
      const cost = X.bribeCost(u);
      if (G.gold < cost) { X.toast('금이 모자란다 (' + cost + ' 필요)', '#ff9a9a'); return false; }
      G.gold -= cost; B.bribing = false;
      X.toast(u.name + ' 매수 — 금 -' + cost, '#ffd75e'); X.sfx('coin'); X.blog('매수: ' + u.name + ' (금 ' + cost + ')');
      turnOver(u);
      if (!X.checkEnd()) { X.refreshMove(); X.refreshIntents(); }
      return true;
    };

    /* ---------- 속삭임 (상대의 제안: 이득 + 대가) ---------- */
    const foesNow = () => (G.battle ? G.battle.units.filter(u => u.alive && u.side === 'enemy' && !u.invul) : []);
    const hurt = (n) => { const p = G.player; p.hp = Math.max(1, p.hp - n); p.flashT = X.now; X.float(p, '-' + n, '#ff6b6b'); };
    // 제안 풀. ok = 지금 내놓을 만한가 (대가로 죽지 않게, 쓸모없는 이득은 빼고). gain·cost = [문구, 실행]
    const OFFERS = [
      { ok: (p) => p.hp > 4, gain: () => ['행동력 +2', (B) => { B.energy += 2; }], cost: () => ['체력 -4', () => hurt(4)] },
      { ok: () => G.battle.hand.length + 2 <= X.rule('handMax', 10), gain: () => ['카드 2장 뽑기', () => X.drawCards(2)], cost: () => ['적 모두 힘 +1', () => foesNow().forEach(u => { u.atk = (u.atk || 0) + 1; X.float(u, '힘 +1', '#ff8d8d'); })] },
      { ok: (p) => p.hp > 3, gain: () => ['금 +15', () => X.addGold(15)], cost: () => { const d = X.modeOn('dark'); return d && d.now > d.min ? ['불빛 -1', () => { d.now--; }] : ['체력 -3', () => hurt(3)]; } },
      { ok: (p) => p.hp < p.maxHp, gain: () => ['체력 6 회복', () => X.heal(G.player, 6)], cost: () => ['다음 턴 뽑기 -1', () => { X.modeOn('tempt').drawLess++; }] },
      { ok: () => true, gain: () => ['방어 +8', () => X.addBlock(G.player, 8)], cost: () => ['적 모두 방어 +4', () => foesNow().forEach(u => X.addBlock(u, 4))] },
      { ok: (p) => p.hp > 5 && foesNow().some(u => X.charmOf(u)), gain: () => ['가장 굳센 적에게 유혹 +4', () => { const u = foesNow().filter(t => X.charmOf(t)).sort((a, b) => b.hp - a.hp)[0]; if (u) X.charm(u, 4, G.player); }], cost: () => ['체력 -5', () => hurt(5)] }
    ];
    let openB = null; // 속삭임 창이 떠 있는 전투
    function closeOffer(B) { if (B.offer && B.offer.locked) X.lock--; B.offer = null; if (openB === B) openB = null; }
    // 창이 뜬 채로 전투가 battleEnd 없이 사라지는 길(스크립트의 패배 api.lose(), 시간 제한 등 X.endGame)에서도 잠금을 푼다 — 안 그러면 "이 전투 다시" 뒤로 아무것도 눌리지 않는다
    X.on('gameEnd', () => { if (openB) closeOffer(openB); });
    X.on('gameStart', () => { if (openB) closeOffer(openB); });
    // 속삭임을 띄운다 (i = 제안 번호를 정해 줄 때). 자동 전투·모의전에서는 창 없이 거절(못 하면 수락)한다
    X.whisper = function (i) {
      const B = G.battle, p = G.player;
      if (!B || B.offer || !p.alive) return null;
      const pool = OFFERS.filter(o => o.ok(p)), pick = OFFERS[i] || pool[X.rand(0, pool.length - 1)];
      if (!pick) return null;
      const gain = pick.gain(), cost = pick.cost(), free = !(X.mindMax() > 0), auto = !!(X.opts.fast || X.opts.auto || B.auto);
      const after = (text) => { // 창이 닫힌 뒤: 자동이 아니면(= 턴이 이미 시작된 뒤에 골랐으면) 여기서 마무리한다
        X.blog('속삭임 — ' + text);
        const wasUi = !!o.locked; closeOffer(B);
        if (!wasUi || G.battle !== B) return;
        if (X.checkEnd()) return;
        X.refreshMove(); X.refreshIntents();
        if (B.auto) X.autoTurn();
      };
      const o = B.offer = {
        title: '속삭임', gain: gain[0], cost: cost[0], canRefuse: free || X.mind() >= REFUSE, refuseCost: free ? 0 : REFUSE, locked: false,
        accept() { if (B.offer !== o) return; X.sfx('card'); gain[1](B); cost[1](B); after('받았다: ' + gain[0] + ' / ' + cost[0]); },
        refuse() { if (B.offer !== o || !o.canRefuse) return; if (o.refuseCost) X.addMind(-o.refuseCost); after('거절했다' + (o.refuseCost ? ' (정신력 -' + o.refuseCost + ')' : '')); }
      };
      X.emit('offer', { offer: o, battle: B });
      if (B.offer !== o) return o; // 스크립트가 이미 골랐다
      if (auto) { if (o.canRefuse) o.refuse(); else o.accept(); }
      else { o.locked = true; X.lock++; openB = B; X.sfx('warn'); }
      return o;
    };
    // 속삭임 창 (기본 전투 화면은 X.modeOverlay 가 부른다. 다른 화면은 G.battle.offer 를 보고 자기 식으로 그려도 된다)
    X.drawOffer = function () {
      const B = G.battle, o = B && B.offer; if (!o) return;
      X.dim(0.5);
      X.zone(0, 0, VW, VH, () => {}); // 창 뒤의 단추는 눌리지 않는다
      const w = 304, h = 124, x = (VW - w) >> 1, y = 92;
      X.panel(x, y, w, h, 'rgba(22,14,32,.97)');
      ctx.fillStyle = '#d7a8ff'; ctx.fillRect(x, y, w, 2);
      T.draw(ctx, o.title, x + w / 2, y + 8, { align: 'center', color: '#d7a8ff', bold: true });
      T.draw(ctx, '상대가 낮은 목소리로 제안한다…', x + w / 2, y + 24, { align: 'center', color: '#8e94ab', size: 10 });
      T.draw(ctx, [{ t: '얻는 것  ', color: '#8e94ab' }, { t: o.gain, color: '#7dff8a' }], x + 18, y + 44, { fitW: w - 36 });
      T.draw(ctx, [{ t: '대가      ', color: '#8e94ab' }, { t: o.cost, color: '#ff8d8d' }], x + 18, y + 62, { fitW: w - 36 });
      X.button(x + 16, y + h - 30, 128, 20, '받는다 (1)', o.accept, { color: '#7dff8a' });
      X.button(x + w - 144, y + h - 30, 128, 20, o.canRefuse ? '거절한다 (2)' + (o.refuseCost ? ' 정신력 -' + o.refuseCost : '') : '거절 못 함 (정신력 부족)', o.refuse, { off: !o.canRefuse, color: '#d7a8ff' });
    };

    /* ---------- 화면에 얹는 것 ---------- */
    X.modeDrawCell = function (x, y, rect) { if (G.battle && rect) each((d, cfg) => { if (d.drawCell) d.drawCell.call(X, x, y, rect, cfg); }); };
    X.modeDrawUnit = function (u, rect) { if (G.battle && u && u.alive && rect) each((d, cfg) => { if (d.drawUnit) d.drawUnit.call(X, u, rect, cfg); }); };
    X.modeHud = function () {
      const out = [];
      if (G.battle) each((d, cfg) => { const r = d.hud && d.hud.call(X, G.battle, cfg); (Array.isArray(r) ? r : r ? [r] : []).forEach(c => out.push({ label: String(c.label), value: c.value == null ? '' : c.value, color: c.color || '#ffd75e' })); });
      return out;
    };
    X.modeActions = function () {
      const out = [];
      if (G.battle) each((d, cfg) => { ((d.actions && d.actions.call(X, G.battle, cfg)) || []).forEach(a => out.push(a)); });
      return out;
    };
    // 전투 화면 맨 위에 그리는 것: 방식마다의 안내, 그리고 속삭임 창 (battle.js 의 HUD 가 부른다)
    X.modeOverlay = function () {
      const B = G.battle; if (!B) return;
      each((d, cfg) => { if (d.overlay) d.overlay.call(X, B, cfg); });
      if (B.offer) {
        // 창이 뜨면 그 아래의 단추·손패·자리는 어차피 눌리지 않는다. 아예 목록에서 빼 둔다 → 방향키로 단추를 고를 때 "받는다 / 거절한다"만 오간다
        // (화면을 덮는 가림 영역도 뺀다: 키보드로 고르던 자리가 그 한가운데와 가까우면 Enter 가 아무 일도 안 하는 그 영역을 눌러 버렸다. 창 밖을 눌러도 X.lock 때문에 아무 일도 없다)
        X.btns.length = 0;
        X.drawOffer();
        X.btns = X.btns.filter(b => !(b.x <= 0 && b.y <= 0 && b.w >= VW && b.h >= VH));
      }
    };
    // 맵 전투: 맵을 그린 뒤 칸마다 방식의 덮개(어둠)와 캐릭터 표시(유혹 게이지)를 얹는다. 어둠 속 적의 예고는 그리는 동안 잠시 치워 둔다
    const dw0 = X.drawWorld;
    X.drawWorld = function (areaH) {
      const B = G.battle;
      if (!B || B.duel || !X.modes().length) return dw0.apply(this, arguments);
      const hid = B.units.filter(u => u.alive && X.unitHidden(u)), keep = hid.map(u => u.intent);
      hid.forEach(u => { u.intent = null; });
      try { dw0.apply(this, arguments); } finally { hid.forEach((u, i) => { u.intent = keep[i]; }); }
      const map = G.map, camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
      const rect = (x, y) => ({ x: x * V.TW - camX, y: y * V.TH - camY - cellH(map, x, y) * HS, w: V.TW, h: V.TH });
      const x0 = Math.max(0, Math.floor(camX / V.TW) - 1), x1 = Math.min(map.w - 1, Math.ceil((camX + VW) / V.TW) + 1), y0 = Math.max(0, Math.floor(camY / V.TH) - 1), y1 = Math.min(map.h - 1, Math.ceil((camY + VH) / V.TH) + 3);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) X.modeDrawCell(x, y, rect(x, y));
      for (const u of G.units) {
        if (!u.alive || !B.units.includes(u)) continue;
        const r = rect(u.x, u.y);
        if (hid.includes(u)) { const hy = u._tagY != null ? u._tagY + 5 : r.y; ctx.fillStyle = '#05060a'; ctx.fillRect(r.x + 2, hy - 8, r.w - 4, 8); T.draw(ctx, '?', r.x + r.w / 2, hy - 11, { align: 'center', size: 9, color: '#8e94ab' }); } // 체력을 가린다 (u._tagY = world.js 가 그 캐릭터의 체력 띠를 그린 높이)
        X.modeDrawUnit(u, r);
      }
    };
    if (X.api) Object.assign(X.api, { modes: () => X.modes(), modeOn: (t) => X.modeOn(t), lightAt: (x, y) => X.lightAt(x, y), terrainAt: (x, y) => X.terrainAt(x, y), charmOf: (u) => X.charmOf(u), charm: (u, n) => X.charm(u, n, G.player), whisper: (i) => X.whisper(i) });
  });
})(typeof window !== 'undefined' ? window : globalThis);
