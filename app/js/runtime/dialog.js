/* 게임 런타임 5/5 — 대화 연출: 대화 배경, 대화 인물(왼쪽·오른쪽), 대화 중 게임 시간(멈춤·흐름), "대화" 탭에서 만든 대화 장면 재생 */
(function (g) {
  'use strict';
  const CE = g.CE;
  const { W: VW, H: VH } = CE.VIEW;

  CE.parts.push(function (X) {
    const { P, S, G, ctx } = X;
    const DS = S.dialog;

    /* ---------- 장면 ---------- */
    // 연출 o = { bg: keep(대화 직전 화면 그대로) | color | sprite, color, sprite, fit: cover | tile, time: stop | flow, cast: on | off }
    // 비워 둔 값은 "화면·설정" 탭의 대화 기본값을 따른다.
    X.stageStyle = function (o) {
      o = o || {};
      const own = !!o.bg;
      return {
        bg: o.bg || DS.bg, color: (own && o.color) || DS.color, sprite: own ? o.sprite : DS.sprite, fit: (own && o.fit) || DS.fit,
        time: o.time || DS.time,
        cast: o.cast === 'on' || o.cast === true ? true : o.cast === 'off' || o.cast === false ? false : DS.cast !== false,
        left: null, right: null, who: null
      };
    };
    // 장면을 연다. 돌려받은 값을 stageEnd 에 넘기면 그 전 장면으로 돌아간다 (장면 안에서 다른 장면을 틀 수 있다).
    X.stageBegin = (o) => { const prev = G.stage; G.stage = X.stageStyle(o); return prev; };
    X.stageEnd = (prev) => { G.stage = prev || null; };
    X.heroSp = () => { const d = (G.player && G.player.def) || {}; return { sprite: d.portrait || d.sprite, side: 'left' }; };
    // 대사 하나가 설 장면. 장면 밖에서 인물 그림만 준 대사는 그 대사 동안만 인물을 보여 준다.
    X.stageFor = function (sp) {
      if (G.stage) return G.stage;
      return sp && sp.sprite && sp.side !== 'none' ? Object.assign(X.stageStyle({ bg: 'keep', cast: 'on' }), { solo: true }) : null;
    };
    // 대사가 화면에 뜨는 순간: 시간을 멈출지 정하고, 말하는 인물을 자리에 세운다
    X.dialogShown = function (d) {
      const st = d.stage, sp = d.sp;
      d.stop = (st ? st.time : DS.time) !== 'flow';
      if (!st || !sp) return;
      if (sp.sprite && sp.side !== 'none') {
        const side = sp.side === 'left' ? 'left' : 'right', old = st[side];
        st[side] = { sprite: sp.sprite, t: old && old.sprite === sp.sprite ? old.t : X.real };
        st.who = side;
      } else st.who = null;
    };

    /* ---------- 대화 장면 재생 ---------- */
    // 대사 한 줄의 말하는 이. who = '' 해설 · '*' 직접 정함 · 캐릭터 id
    X.speaker = function (l) {
      if (l.who === '*') return { name: l.name || '', sp: { sprite: l.sprite, side: l.sprite ? (l.side || 'right') : 'none' } };
      const c = l.who ? CE.byId(P.chars, l.who) : null;
      if (!c) return { name: l.name || '', sp: { side: 'none' } };
      return { name: l.name || c.name, sp: { sprite: c.portrait || c.sprite, side: l.side || (c.side === 'player' ? 'left' : 'right') } };
    };
    X.playDialog = async function (id, from) {
      const d = CE.byId(P.dialogs, id);
      if (!d) return false;
      const own = !X.busy, prev = X.stageBegin(d), st = G.stage;
      let next = null;
      if (own) X.busy = true;
      X.emit('dialogStart', { dialog: d });
      try {
        for (const l of d.lines.slice(from || 0)) { const s = X.speaker(l); await X.say(s.name, l.text, null, s.sp); }
        G.seen['d:' + d.id] = 1; // 조건 "대화 장면을 본 적이 있으면"에 쓴다
        // 끝의 선택지: 고른 것에 따라 스위치를 켜거나 다른 대화 장면으로 이어진다 (분기)
        const ch = (d.choices || []).filter(c => c.label);
        if (ch.length) {
          const i = await X.say('', d.ask || '', ch.map(c => c.label), { side: 'none' });
          if (ch[i].sw) X.setSwitch(ch[i].sw, true);
          next = ch[i].next && ch[i].next !== d.id ? ch[i].next : null;
        }
      } finally {
        if (G.stage === st) X.stageEnd(prev);
        if (own) X.busy = false;
        X.emit('dialogEnd', { dialog: d });
      }
      if (next) return X.playDialog(next);
      return true;
    };
    // 맵에 들어올 때 나오는 대화 (맵 정보의 "입장대화"). 같은 맵에 "들어올 때" 자동 이벤트(컷신)가 있으면 그것이 끝난 뒤에 튼다.
    X.on('mapEnter', (e) => {
      const m = e.map;
      if (X.opts.headless || X.opts.fast || !m.intro || !CE.byId(P.dialogs, m.intro) || (m.introOnce !== false && G.seen[m.id])) return;
      G.seen[m.id] = 1;
      (async () => {
        await Promise.resolve();
        while (X.busy || G.dialog) await X.wait(100);
        if (G.map && G.map.id === m.id && G.scene === 'field') X.playDialog(m.intro);
      })();
    });

    /* ---------- 그리기 ---------- */
    const darkCache = new WeakMap();
    function darker(c) { // 말하지 않는 인물은 어둡게
      let d = darkCache.get(c);
      if (!d) {
        d = document.createElement('canvas'); d.width = c.width; d.height = c.height;
        const x = d.getContext('2d');
        x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(8,9,16,.6)'; x.fillRect(0, 0, c.width, c.height);
        darkCache.set(c, d);
      }
      return d;
    }
    // boxY = 대화창의 위쪽 끝. 인물은 대화창 위에 서고, 발끝이 대화창에 살짝 가려진다.
    X.drawStage = function (boxY) {
      const d = G.dialog, st = (d && d.stage) || G.stage;
      if (!st || (st.solo && !d)) return;
      if (st.bg === 'keep' && d && Number(DS.dim) > 0) X.dim(Math.min(0.9, Number(DS.dim))); // 직전 화면을 살짝 어둡게
      if (st.bg !== 'keep') {
        ctx.fillStyle = st.color || '#10121c'; ctx.fillRect(0, 0, VW, VH);
        const sp = st.bg === 'sprite' && X.sprite(st.sprite);
        if (sp) {
          const c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now));
          if (st.fit === 'tile') { for (let y = 0; y < VH; y += sp.h * 2) for (let x = 0; x < VW; x += sp.w * 2) ctx.drawImage(c, x, y, sp.w * 2, sp.h * 2); }
          else { const k = Math.max(VW / sp.w, VH / sp.h), w = Math.ceil(sp.w * k), h = Math.ceil(sp.h * k); ctx.drawImage(c, (VW - w) >> 1, (VH - h) >> 1, w, h); }
        }
      }
      if (!st.cast) return;
      ['left', 'right'].forEach(side => {
        const m = st[side], sp = m && X.sprite(m.sprite);
        if (!sp) return;
        const on = st.who === side, sc = Math.max(1, Math.floor(136 / Math.max(sp.h, sp.w * 0.8)));
        const w = sp.w * sc, h = sp.h * sc, slide = Math.max(0, 1 - (X.real - m.t) / 140) * 14;
        const x = Math.round(side === 'left' ? 34 - slide : VW - 34 - w + slide), y = boxY + 8 - h - (on ? 4 : 0);
        let c = CE.spriteCanvas(sp, CE.animFrame(sp, X.now));
        if (!on) c = darker(c);
        if (side === 'right') { ctx.save(); ctx.translate(x + w, 0); ctx.scale(-1, 1); ctx.drawImage(c, 0, y, w, h); ctx.restore(); } // 오른쪽 인물은 안쪽을 보게 뒤집는다
        else ctx.drawImage(c, x, y, w, h);
      });
    };

    /* ---------- 스크립트 api ---------- */
    const stack = [];
    Object.assign(X.api, {
      // say('글', '이름', ['예', '아니오'], { sprite: '그림id', side: 'left' })
      say: (text, name, choices, o) => X.say(name || '', text, choices, o || null),
      playDialog: (id) => X.playDialog(id),
      // stage({ bg: 'sprite', sprite: 'bg_town', time: 'flow' }) … say … endStage()
      stage: (o) => { stack.push(X.stageBegin(o)); },
      endStage: () => { X.stageEnd(stack.pop()); },
      time: () => G.time / 1000
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
