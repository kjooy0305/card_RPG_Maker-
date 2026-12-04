/* 이펙트 탭(공격 이펙트·상태 아이콘), 화면 탭, 코드 탭 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };

  /* ---------- 이펙트 ---------- */
  const KINDS = [['attack', '공격'], ['buff', '강화·회복'], ['etc', '기타']];
  const ST_KINDS = [['dot', '지속 피해 (턴 시작에 수치만큼 피해)'], ['stun', '기절 (행동 불가)'], ['power', '힘 (주는 피해 증가)'], ['mark', '표시만 (코드에서 활용)']];
  ed.tabs.effects = {
    label: '이펙트',
    render(main, P) {
      const s = ed.sel;
      if (!s.fx) s.fx = P.effects[0] ? 'e:' + P.effects[0].id : '';
      const list = h('div', { className: 'col list' });
      const g1 = h('div', { className: 'group' }, h('div', { className: 'gh' }, h('b', null, '공격·연출 이펙트'), h('span', { style: 'margin-left:auto' },
        U.btn('+', () => { const e = { id: CE.uid('fx'), name: '새 이펙트', kind: 'attack', frames: [], frameMs: 70, shake: false, flash: '' }; P.effects.push(e); s.fx = 'e:' + e.id; ed.touch(); ed.render(); }, 'mini'))));
      P.effects.forEach(e => g1.appendChild(U.item(s.fx === 'e:' + e.id, () => { s.fx = 'e:' + e.id; ed.render(); }, U.thumb(CE.byId(P.sprites, (e.frames || [])[1] || (e.frames || [])[0]), 24), e.name,
        h('span', { className: 'sub' }, (KINDS.find(k => k[0] === e.kind) || [])[1]))));
      const g2 = h('div', { className: 'group' }, h('div', { className: 'gh' }, h('b', null, '상태 효과와 아이콘'), h('span', { style: 'margin-left:auto' },
        U.btn('+', () => { const e = { id: CE.uid('st'), name: '새 상태', icon: '', kind: 'mark', desc: '' }; P.statuses.push(e); s.fx = 's:' + e.id; ed.touch(); ed.render(); }, 'mini'))));
      P.statuses.forEach(e => g2.appendChild(U.item(s.fx === 's:' + e.id, () => { s.fx = 's:' + e.id; ed.render(); }, U.thumb(CE.byId(P.sprites, e.icon), 24), e.name)));
      list.appendChild(g1); list.appendChild(g2);
      main.appendChild(list);

      const f = h('div', { className: 'col form' }), side = h('div', { className: 'col side' });
      const fx = s.fx[0] === 'e' && CE.byId(P.effects, s.fx.slice(2)), st = s.fx[0] === 's' && CE.byId(P.statuses, s.fx.slice(2));
      if (fx) {
        f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '이펙트 편집'), h('span', { className: 'grow' }), U.btn('삭제', async () => {
          if (!await U.sure('"' + fx.name + '" 이펙트를 지울까요?')) return;
          P.effects.splice(P.effects.indexOf(fx), 1); P.cards.forEach(c => { if (c.effect === fx.id) c.effect = ''; }); s.fx = ''; ed.touch(); ed.render();
        }, 'bad')));
        f.appendChild(U.row('이름', U.txt(fx, 'name', { attrs: nameDone })));
        f.appendChild(U.row('종류', U.sel(fx, 'kind', KINDS, { after: () => ed.render() })));
        f.appendChild(U.row('장면 간격', U.num(fx, 'frameMs', { min: 20, max: 500, step: 10 }), h('span', { className: 'hint' }, '밀리초 (작을수록 빠름)')));
        f.appendChild(U.row('화면 흔들림', U.chk(fx, 'shake', '맞을 때 화면을 흔든다')));
        const fl = { on: !!fx.flash, color: fx.flash || '#ffffff' };
        f.appendChild(U.row('화면 번쩍임', U.chk(fl, 'on', '사용', { after: () => { fx.flash = fl.on ? fl.color : ''; } }), U.col(fl, 'color', { after: () => { if (fl.on) fx.flash = fl.color; } })));
        f.appendChild(h('h3', null, '장면 (왼쪽부터 차례로 재생)'));
        const fr = h('div', { className: 'bar' });
        fx.frames.forEach((id, i) => {
          const holder = { v: id };
          fr.appendChild(h('div', { style: 'text-align:center' }, U.spritePick(holder, 'v', { cat: 'effect', after: (v) => { fx.frames[i] = v; } }),
            h('div', null, U.btn('✕', () => { fx.frames.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
        });
        fr.appendChild(U.btn('+ 장면', () => { fx.frames.push(''); ed.touch(); ed.render(); }));
        f.appendChild(fr);
        f.appendChild(h('div', { className: 'hint' }, '장면 그림은 "픽셀아트" 탭에서 분류를 "이펙트"로 그리면 됩니다. 카드의 "이펙트" 칸에서 이것을 고르면 맞는 칸마다 재생됩니다.'));
        const cv = h('canvas', { width: 96, height: 96, style: 'width:192px;background:#3e8948;border:1px solid var(--line)' });
        const x = cv.getContext('2d'); let t0 = performance.now(), alive = true;
        (function loop(t) {
          if (!alive) return;
          const dur = Math.max(1, fx.frames.length) * (fx.frameMs || 70) + 400, k = (t - t0) % dur, i = Math.floor(k / (fx.frameMs || 70));
          x.imageSmoothingEnabled = false; x.fillStyle = '#3e8948'; x.fillRect(0, 0, 96, 96);
          const sp = CE.byId(P.sprites, fx.frames[i]);
          if (sp) x.drawImage(CE.spriteCanvas(sp), 32, 32, 32, 32);
          if (fx.flash && k < 150) { x.globalAlpha = 0.35 * (1 - k / 150); x.fillStyle = fx.flash; x.fillRect(0, 0, 96, 96); x.globalAlpha = 1; }
          requestAnimationFrame(loop);
        })(t0);
        ed.cleanup = () => { alive = false; };
        side.appendChild(h('h3', null, '미리보기')); side.appendChild(cv);
        const users = P.cards.filter(c => c.effect === fx.id).map(c => c.name);
        side.appendChild(h('h3', null, '쓰는 카드')); side.appendChild(h('div', { className: 'hint' }, users.join(', ') || '없음'));
      } else if (st) {
        f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '상태 효과 편집'), h('span', { className: 'grow' }), U.btn('삭제', async () => {
          if (!await U.sure('"' + st.name + '" 상태를 지울까요?')) return;
          P.statuses.splice(P.statuses.indexOf(st), 1); s.fx = ''; ed.touch(); ed.render();
        }, 'bad')));
        f.appendChild(U.row('이름', U.txt(st, 'name', { attrs: nameDone })));
        f.appendChild(U.row('아이콘', U.spritePick(st, 'icon', { cat: 'icon' })));
        f.appendChild(U.row('동작', U.sel(st, 'kind', ST_KINDS)));
        f.appendChild(U.row('설명', U.txt(st, 'desc')));
        f.appendChild(h('div', { className: 'hint' }, '상태 수치는 그 캐릭터의 턴이 끝날 때마다 1씩 줄어듭니다. 카드의 효과 "상태 부여"에서 고릅니다. 코드에서 쓸 때의 이름: ' + st.id));
        side.appendChild(h('h3', null, '아이콘')); side.appendChild(U.thumb(CE.byId(P.sprites, st.icon), 96));
      } else f.appendChild(h('div', { className: 'empty' }, '왼쪽에서 고르거나 +로 새로 만드세요.'));
      main.appendChild(f); main.appendChild(side);
    }
  };

  /* ---------- 화면 ---------- */
  ed.tabs.screens = {
    label: '화면',
    render(main, P) {
      const S = P.settings, SC = P.screens;
      const cv = h('canvas', { style: 'width:100%;border:1px solid var(--line);background:#000' });
      let game = null, timer = 0;
      const show = { scene: ed.sel.screen || 'title' };
      const restart = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (game) game.stop();
          game = CE.Game(cv, Object.assign({}, P, { scripts: [] }), { onError() {} });
          if (show.scene !== 'title') { game.state.end = { win: show.scene === 'win' }; game.state.scene = 'end'; }
        }, 150);
      };
      ed.cleanup = () => { clearTimeout(timer); if (game) game.stop(); };
      const o = { after: restart };
      const f = h('div', { className: 'col form' });
      f.appendChild(h('h3', null, '게임 설정'));
      f.appendChild(U.row('시작 맵', U.sel(S, 'startMap', P.maps.map(m => [m.id, m.name]))));
      f.appendChild(U.row('주인공', U.sel(S, 'playerChar', P.chars.filter(c => c.side === 'player').map(c => [c.id, c.name]))));
      f.appendChild(U.row('손패 장수', U.num(S, 'handSize', { min: 1, max: 8 }), h('span', { className: 'hint' }, '턴마다 이만큼 되도록 뽑습니다')));
      f.appendChild(U.row('화면 색', '판', U.col(S, 'panelColor', o), '강조', U.col(S, 'accentColor', o)));
      const block = (key, label) => {
        const sc = SC[key] || (SC[key] = {});
        f.appendChild(h('h3', null, label, ' ', U.btn('미리보기', () => { show.scene = ed.sel.screen = key; restart(); }, 'mini')));
        const oo = { after: () => { show.scene = ed.sel.screen = key; restart(); } };
        f.appendChild(U.row('큰 글자', U.txt(sc, 'text', oo), U.col(sc, 'color', oo)));
        f.appendChild(U.row('작은 글자', U.txt(sc, 'sub', oo)));
        f.appendChild(U.row('배경', U.col(sc, 'bg', oo), U.spritePick(sc, 'bgSprite', { cat: 'tile' }), h('span', { className: 'hint' }, '그림을 고르면 바둑판처럼 깔립니다')));
        if (key === 'title') f.appendChild(U.row('시작 버튼', U.txt(sc, 'startLabel', oo)));
      };
      block('title', '제목 화면'); block('win', '승리 화면'); block('lose', '패배 화면');
      main.appendChild(f);
      main.appendChild(h('div', { className: 'col side', style: 'width:46%' }, h('h3', null, '미리보기'), cv,
        h('div', { className: 'hint' }, '게임 화면은 640×360 픽셀로 그려서 창 크기에 맞게 또렷하게 키웁니다. 글자에 :하트: 같은 픽셀 글자를 넣을 수 있습니다.')));
      restart();
    }
  };

  /* ---------- 코드 ---------- */
  const DOC = [
    ['이벤트에 끼어들기', [
      ["on('gameStart', e => {})", '게임을 시작할 때'],
      ["on('mapEnter', e => {})", '맵에 들어갈 때. e.map'],
      ["on('step', e => {})", '탐험 중 한 칸 걸을 때. e.x, e.y'],
      ["on('talk', e => {})", 'NPC에게 말을 걸 때. e.npc'],
      ["on('battleStart', e => {})", '전투 시작'],
      ["on('turnStart', e => {})", '누군가의 턴 시작. e.unit'],
      ["on('beforeCardPlay', e => {})", '카드를 쓰기 직전. e.cancel = "이유" 를 넣으면 못 쓰게 막는다. e.unit, e.card, e.def'],
      ["on('cardPlayed', e => {})", '카드를 쓴 뒤. e.targets'],
      ["on('damage', e => {})", '피해가 들어가기 직전. e.amount 를 바꿀 수 있다. e.source, e.target'],
      ["on('unitDied', e => {})", '누가 쓰러졌을 때. e.unit'],
      ["on('turnEnd', e => {})", '턴 끝. e.unit'],
      ["on('battleEnd', e => {})", '전투 승리']]],
    ['게임 조작 (api)', [
      ['api.player()', '주인공. .hp .maxHp .block .x .y .st'],
      ["api.units('enemy')", "맵 위 캐릭터들. 'enemy' · 'ally' · 'player'"],
      ['api.hand() / api.deck()', '손패 / 전체 덱. 카드 하나는 { def, bonus }'],
      ["card.bonus['피해'] = 2", '그 카드의 수치를 이번 전투 동안 +2'],
      ['api.damage(유닛, 3)', '피해 주기'], ['api.heal(유닛, 3)', '회복'], ['api.block(유닛, 3)', '방어 주기'],
      ["api.addStatus(유닛, 'st_burn', 2)", '상태 부여'],
      ['api.draw(1) / api.gainEnergy(1)', '카드 뽑기 / 에너지'],
      ["api.giveCard('카드id')", '덱에 카드 추가'],
      ["api.say('대사', '이름')", '대화창 띄우기'], ["api.toast('글')", '화면 위 알림'],
      ["api.goto('맵id', x, y)", '맵 이동'], ['api.win() / api.lose()', '게임 끝내기'],
      ['api.rand(1, 6)', '무작위 정수'], ['api.state', '게임 한 판 동안 기억할 값 보관함'],
      ["log('글')", '플레이 창 오른쪽 기록에 출력']]]
  ];
  ed.tabs.code = {
    label: '코드',
    render(main, P) {
      const cur = P.scripts[ed.sel.script | 0] || P.scripts[0];
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 스크립트', async () => {
        const name = await U.ask('스크립트 이름', '새 규칙'); if (!name) return;
        if (P.scripts.some(sc => sc.name === name)) return U.status('같은 이름이 이미 있습니다', 'bad');
        P.scripts.push({ name, enabled: true, code: "// " + name + "\non('battleStart', (e) => {\n  \n});\n" }); ed.sel.script = P.scripts.length - 1; ed.touch(); ed.render();
      }, 'pri')));
      P.scripts.forEach((sc, i) => list.appendChild(U.item(cur === sc, () => { ed.sel.script = i; ed.render(); },
        h('input', { type: 'checkbox', checked: sc.enabled !== false, title: '켜기', onclick: (e) => e.stopPropagation(), onchange: (e) => { sc.enabled = e.target.checked; ed.touch(); } }), sc.name)));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '체크된 스크립트만 게임에 적용됩니다. 파일은 프로젝트의 "코드" 폴더에 .js 로 저장되어, 다른 편집기나 AI 코딩 도구로도 고칠 수 있습니다.'));
      main.appendChild(list);
      const f = h('div', { className: 'col form', style: 'overflow:hidden' });
      if (cur) {
        const msg = h('span', { className: 'hint' });
        const ta = h('textarea', { className: 'codebox', spellcheck: false, value: cur.code,
          oninput: () => { cur.code = ta.value; ed.touch(); msg.textContent = ''; },
          onkeydown: (e) => {
            if (e.key === 'Tab') { e.preventDefault(); const a = ta.selectionStart; ta.value = ta.value.slice(0, a) + '  ' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = a + 2; cur.code = ta.value; ed.touch(); }
          } });
        const check = () => {
          try { new Function('on', 'api', 'game', 'log', cur.code); msg.textContent = '문법 이상 없음'; msg.style.color = 'var(--ok)'; return true; }
          catch (e) { msg.textContent = '문법 오류: ' + e.message; msg.style.color = 'var(--bad)'; return false; }
        };
        f.appendChild(h('div', { className: 'bar' }, h('input', { type: 'text', value: cur.name, style: 'width:220px;font-weight:bold', onchange: (e) => {
          const v = e.target.value.trim(); if (!v || P.scripts.some(sc => sc !== cur && sc.name === v)) { e.target.value = cur.name; return; } cur.name = v; ed.touch(); ed.render();
        } }), U.btn('문법 검사', check), U.btn('▶ 바로 플레이', () => { if (check()) ed.play(); }, 'go'), h('span', { className: 'grow' }),
          U.btn('삭제', async () => { if (!await U.sure('"' + cur.name + '" 스크립트를 지울까요?')) return; P.scripts.splice(P.scripts.indexOf(cur), 1); ed.sel.script = 0; ed.touch(); ed.render(); }, 'bad')));
        f.appendChild(ta);
        f.appendChild(h('div', { style: 'height:24px;padding-top:4px' }, msg));
      } else f.appendChild(h('div', { className: 'empty' }, '스크립트가 없습니다.'));
      main.appendChild(f);
      const side = h('div', { className: 'col side doc', style: 'width:340px' });
      DOC.forEach(sec => { side.appendChild(h('h3', null, sec[0])); sec[1].forEach(d => side.appendChild(h('p', null, h('code', null, d[0]), h('br'), d[1]))); });
      side.appendChild(h('h3', null, '카드 한 장에만 붙는 코드'));
      side.appendChild(h('p', null, '카드 탭 맨 아래 "카드 코드"에 적습니다. 그 카드를 쓸 때만 실행됩니다.'));
      main.appendChild(side);
    }
  };
})();
