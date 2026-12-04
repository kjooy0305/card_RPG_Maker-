/* 이펙트 탭(공격 이펙트·기믹(상태)·덫), 화면 탭, 코드 탭(색 강조·자동 완성) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };

  /* ---------- 이펙트 · 기믹 · 덫 ---------- */
  const KINDS = [['attack', '공격'], ['buff', '강화·회복'], ['etc', '기타']];
  const ST_KINDS = [['trigger', '직접 정하기 (언제 → 무엇)'], ['dot', '지속 피해 (턴 시작에 수치만큼 피해)'], ['stun', '기절 (행동 불가)'], ['power', '힘 (주는 피해 증가)'], ['vuln', '취약 (받는 피해 증가)'], ['root', '속박 (이동 불가)'], ['mark', '표시만 (코드에서 활용)']];
  const WHEN = [['turnStart', '자기 턴이 시작될 때'], ['turnEnd', '자기 턴이 끝날 때'], ['move', '한 칸 움직일 때마다'], ['attack', '공격이 맞을 때마다'], ['hurt', '피해를 받을 때마다'], ['play', '카드를 쓸 때마다'], ['kill', '적을 쓰러뜨릴 때'], ['death', '자신이 쓰러질 때'], ['expire', '이 기믹이 사라질 때'], ['summon', '소환수를 부를 때']];
  const DO = [['hurtSelf', '자신이 피해를 받는다'], ['hurtFoe', '상대(맞은 적 / 때린 적)에게 피해'], ['heal', '체력 회복'], ['block', '방어 얻기'], ['draw', '카드 뽑기 (주인공만)'], ['energy', '에너지 얻기 (주인공만)'],
    ['burst', '주변 한 칸 모두에게 피해 (폭발)'], ['spread', '옆의 같은 편에게 번진다'], ['give', '자신에게 다른 기믹을 건다'], ['giveFoe', '상대에게 다른 기믹을 건다']];
  const ST_COND = [['none', '항상'], ['hpLow', '체력이 절반 이하일 때만'], ['hpHigh', '체력이 절반보다 많을 때만'], ['noBlock', '방어가 없을 때만'], ['high', '높은 곳(2층 이상)에 있을 때만'], ['tile', '특정 타일 위에 있을 때만']];
  const DECAY = [['turn', '턴이 끝날 때마다 1 줄어든다'], ['use', '발동할 때마다 1 줄어든다'], ['none', '전투가 끝날 때까지 유지']];
  const lab = (list, v) => (list.find(p => p[0] === v) || ['', '?'])[1];
  ed.tabs.effects = {
    label: '이펙트·기믹',
    render(main, P) {
      const s = ed.sel;
      if (!s.fx) s.fx = P.effects[0] ? 'e:' + P.effects[0].id : '';
      const list = h('div', { className: 'col list' });
      const pickIt = (k) => () => { s.fx = k; ed.render(); };
      list.appendChild(U.group('공격·연출 이펙트', P.effects.length, () => { const e = { id: CE.uid('fx'), name: '새 이펙트', kind: 'attack', frames: [], frameMs: 70, shake: false, flash: '', sound: '' }; P.effects.push(e); s.fx = 'e:' + e.id; ed.touch(); ed.render(); },
        P.effects.map(e => U.item(s.fx === 'e:' + e.id, pickIt('e:' + e.id), U.thumb(CE.byId(P.sprites, (e.frames || [])[1] || (e.frames || [])[0]), 24), e.name, h('span', { className: 'sub' }, lab(KINDS, e.kind))))));
      list.appendChild(U.group('기믹 (상태 효과)', P.statuses.length, () => { const e = { id: CE.uid('st'), name: '새 기믹', icon: '', kind: 'trigger', when: 'turnStart', do: 'hurtSelf', fixed: 1, decay: 'turn', desc: '' }; P.statuses.push(e); s.fx = 's:' + e.id; ed.touch(); ed.render(); },
        P.statuses.map(e => U.item(s.fx === 's:' + e.id, pickIt('s:' + e.id), U.thumb(CE.byId(P.sprites, e.icon), 24), e.name))));
      list.appendChild(U.group('덫', P.traps.length, () => { const e = { id: CE.uid('tr'), name: '새 덫', sprite: '', when: 'enter', who: 'foe', effects: [{ type: 'damage', n: 4 }], uses: 1, hp: 0, turns: 0, hidden: false }; P.traps.push(e); s.fx = 't:' + e.id; ed.touch(); ed.render(); },
        P.traps.map(e => U.item(s.fx === 't:' + e.id, pickIt('t:' + e.id), U.thumb(CE.byId(P.sprites, e.sprite), 24), e.name, h('span', { className: 'sub' }, e.uses > 0 ? e.uses + '회' : '계속')))));
      list.appendChild(U.group('속성', P.elements.length, () => { const e = { id: CE.uid('el'), name: '새 속성', color: '#ffcd75', strong: [] }; P.elements.push(e); s.fx = 'l:' + e.id; ed.touch(); ed.render(); },
        P.elements.map(e => U.item(s.fx === 'l:' + e.id, pickIt('l:' + e.id), h('span', { style: 'color:' + e.color }, '■'), e.name))));
      main.appendChild(list);

      const f = h('div', { className: 'col form' }), side = h('div', { className: 'col side' });
      const el = s.fx[0] === 'l' && CE.byId(P.elements, s.fx.slice(2));
      const id = s.fx.slice(2), fx = s.fx[0] === 'e' && CE.byId(P.effects, id), st = s.fx[0] === 's' && CE.byId(P.statuses, id), tr = s.fx[0] === 't' && CE.byId(P.traps, id);
      const head = (title, onDel) => f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, title), h('span', { className: 'grow' }), U.btn('삭제', onDel, 'bad')));
      if (fx) {
        head('이펙트 편집', async () => {
          if (!await U.sure('"' + fx.name + '" 이펙트를 지울까요?')) return;
          P.effects.splice(P.effects.indexOf(fx), 1); P.cards.forEach(c => { if (c.effect === fx.id) c.effect = ''; }); s.fx = ''; ed.touch(); ed.render();
        });
        f.appendChild(U.row('이름', U.txt(fx, 'name', { attrs: nameDone })));
        f.appendChild(U.row('종류', U.sel(fx, 'kind', KINDS, { after: () => ed.render() })));
        f.appendChild(U.row('장면 간격', U.num(fx, 'frameMs', { min: 20, max: 500, step: 10 }), h('span', { className: 'hint' }, '밀리초 (작을수록 빠름)')));
        f.appendChild(U.row('소리', U.pick(fx, 'sound', P.sounds), U.btn('▶', () => CE.Audio.sfx(P, fx.sound), 'mini')));
        f.appendChild(U.row('화면 흔들림', U.chk(fx, 'shake', '맞을 때 화면을 흔든다')));
        const fl = { on: !!fx.flash, color: fx.flash || '#ffffff' };
        f.appendChild(U.row('화면 번쩍임', U.chk(fl, 'on', '사용', { after: () => { fx.flash = fl.on ? fl.color : ''; } }), U.col(fl, 'color', { after: () => { if (fl.on) fx.flash = fl.color; } })));
        f.appendChild(h('h3', null, '장면 (왼쪽부터 차례로 재생)'));
        const fr = h('div', { className: 'bar' });
        fx.frames.forEach((fid, i) => {
          const holder = { v: fid };
          fr.appendChild(h('div', { style: 'text-align:center' }, U.spritePick(holder, 'v', { cat: 'effect', after: (v) => { fx.frames[i] = v; } }),
            h('div', null, U.btn('✕', () => { fx.frames.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
        });
        fr.appendChild(U.btn('+ 장면', () => { fx.frames.push(''); ed.touch(); ed.render(); }));
        f.appendChild(fr);
        f.appendChild(h('div', { className: 'hint' }, '장면 그림은 "픽셀아트" 탭에서 그립니다. 여러 장면짜리 그림 하나를 넣어도 그 장면들이 차례로 재생됩니다. 카드의 "이펙트" 칸에서 이것을 고르면 맞는 칸마다 재생됩니다.'));
        const cv = h('canvas', { width: 96, height: 96, style: 'width:192px;background:#3e8948;border:1px solid var(--line)' });
        const x = cv.getContext('2d'); let alive = true;
        (function loop(t) {
          if (!alive) return;
          const frames = []; fx.frames.forEach(fid => { const sp = CE.byId(P.sprites, fid); if (sp) for (let i = 0; i < CE.frameCount(sp); i++) frames.push(CE.spriteCanvas(sp, i)); });
          const ms = fx.frameMs || 70, dur = Math.max(1, frames.length) * ms + 400, k = t % dur, i = Math.floor(k / ms);
          x.imageSmoothingEnabled = false; x.fillStyle = '#3e8948'; x.fillRect(0, 0, 96, 96);
          if (frames[i]) x.drawImage(frames[i], 32, 32, 32, 32);
          if (fx.flash && k < 150) { x.globalAlpha = 0.35 * (1 - k / 150); x.fillStyle = fx.flash; x.fillRect(0, 0, 96, 96); x.globalAlpha = 1; }
          requestAnimationFrame(loop);
        })(0);
        ed.cleanup = () => { alive = false; };
        side.appendChild(h('h3', null, '미리보기')); side.appendChild(cv);
        side.appendChild(h('h3', null, '쓰는 카드')); side.appendChild(h('div', { className: 'hint' }, P.cards.filter(c => c.effect === fx.id).map(c => c.name).join(', ') || '없음'));
      } else if (st) {
        head('기믹 편집', async () => {
          if (!await U.sure('"' + st.name + '" 기믹을 지울까요?')) return;
          P.statuses.splice(P.statuses.indexOf(st), 1); s.fx = ''; ed.touch(); ed.render();
        });
        const rer = { after: () => ed.render() };
        f.appendChild(U.row('이름', U.txt(st, 'name', { attrs: nameDone })));
        f.appendChild(U.row('아이콘', U.spritePick(st, 'icon', { cat: 'icon' })));
        f.appendChild(U.row('동작', U.sel(st, 'kind', ST_KINDS, rer)));
        let sentence = lab(ST_KINDS, st.kind);
        if (st.kind === 'trigger') {
          if (!st.when) st.when = 'turnStart'; if (!st.do) st.do = 'hurtSelf'; if (!st.decay) st.decay = 'turn';
          f.appendChild(h('h3', null, '언제 → 무엇'));
          f.appendChild(U.row('언제', U.sel(st, 'when', WHEN, rer)));
          f.appendChild(U.row('무엇', U.sel(st, 'do', DO, rer)));
          f.appendChild(U.row('얼마나', U.num(st, 'fixed', { min: 0, max: 999, attrs: nameDone }), h('span', { className: 'hint' }, '0이면 걸린 수치만큼. 1 이상이면 항상 그 값 (예: 턴당 1 피해)')));
          if (['give', 'giveFoe', 'spread'].includes(st.do)) f.appendChild(U.row(st.do === 'spread' ? '번지는 기믹' : '거는 기믹', U.pick(st, 'give', P.statuses, { none: st.do === 'spread' ? '(이 기믹 자신)' : '(없음)' }), h('span', { className: 'hint' }, '기믹이 기믹을 부르는 연쇄. 예: 화상이 사라질 때 → 주변에 폭발')));
          f.appendChild(U.row('사라지기', U.sel(st, 'decay', DECAY, rer)));
          const amt = Number(st.fixed) > 0 ? st.fixed : '걸린 수치만큼';
          sentence = lab(WHEN, st.when) + ' → ' + lab(DO, st.do) + ' (' + amt + '). ' + lab(DECAY, st.decay) + '.';
        }
        f.appendChild(U.row('조건', U.sel(st, 'cond', ST_COND, rer), st.cond === 'tile' ? U.pick(st, 'condTile', P.tiles) : null));
        f.appendChild(U.row('표시', U.chk(st, 'hide', '머리 위 아이콘을 숨긴다 (패시브용)')));
        if (st.cond && st.cond !== 'none') sentence += ' [' + lab(ST_COND, st.cond) + ']';
        f.appendChild(h('div', { className: 'hint', style: 'color:var(--acc2);margin:8px 0' }, '이 기믹: ' + sentence));
        f.appendChild(U.row('설명', U.txt(st, 'desc', { ph: '게임 안내에 쓸 설명' })));
        f.appendChild(h('div', { className: 'hint' }, '카드의 효과 "기믹·상태 부여"에서 이 기믹을 고르고, 대상을 적·자신·아군·내 소환수 중에서 정합니다. 걸리는 수치는 카드의 수치입니다. 덫과 인챈트도 기믹을 걸 수 있습니다.'));
        f.appendChild(h('div', { className: 'hint' }, '예) 속박 덫 = 동작 "속박" 기믹을 거는 덫 · 턴당 1 피해 = 턴 시작 / 자신 피해 / 얼마나 1 · 이동 시 피해 = 움직일 때 / 자신 피해 · 공격 시 추가 피해 = 공격이 맞을 때 / 상대에게 피해 · 가시 갑옷 = 피해를 받을 때 / 상대에게 피해'));
        side.appendChild(h('h3', null, '아이콘')); side.appendChild(U.thumb(CE.byId(P.sprites, st.icon), 96));
        const users = P.cards.filter(c => c.effects.some(e => e.type === 'status' && e.status === st.id)).map(c => c.name);
        side.appendChild(h('h3', null, '이 기믹을 거는 카드')); side.appendChild(h('div', { className: 'hint' }, users.join(', ') || '없음'));
        side.appendChild(h('h3', null, '코드에서')); side.appendChild(h('div', { className: 'hint' }, "api.addStatus(대상, '" + st.id + "', 수치)"));
      } else if (tr) {
        head('덫 편집', async () => {
          if (!await U.sure('"' + tr.name + '" 덫을 지울까요?')) return;
          P.traps.splice(P.traps.indexOf(tr), 1); P.maps.forEach(m => { m.objects = m.objects.filter(o => !(o.type === 'trap' && o.trap === tr.id)); }); s.fx = ''; ed.touch(); ed.render();
        });
        f.appendChild(U.row('이름', U.txt(tr, 'name', { attrs: nameDone })));
        f.appendChild(U.row('그림', U.spritePick(tr, 'sprite', { cat: 'effect' })));
        f.appendChild(U.row('발동', U.sel(tr, 'when', [['enter', '누가 그 칸에 들어설 때'], ['turnStart', '그 칸 위에서 턴을 시작할 때']]), U.sel(tr, 'who', [['foe', '설치한 쪽의 적만'], ['any', '누구든']])));
        f.appendChild(U.row('사용 횟수', U.num(tr, 'uses', { min: 0, max: 99, attrs: nameDone }), h('span', { className: 'hint' }, '이만큼 발동하면 사라짐. 0이면 계속 남음')));
        f.appendChild(U.row('내구도', U.num(tr, 'hp', { min: 0, max: 999 }), h('span', { className: 'hint' }, '상대의 공격 범위에 들면 피해만큼 깎이고 0이 되면 부서짐. 0이면 부술 수 없음')));
        f.appendChild(U.row('지속 턴', U.num(tr, 'turns', { min: 0, max: 99 }), h('span', { className: 'hint' }, '이 턴 수가 지나면 사라짐. 0이면 전투 끝까지')));
        f.appendChild(U.row('숨김', U.chk(tr, 'hidden', '상대 쪽 덫은 화면에 보이지 않는다 (옆 칸까지 가면 발견)'), h('span', { className: 'lbl' }, '소리'), U.pick(tr, 'sound', P.sounds)));
        f.appendChild(U.row('폭발 반경', U.num(tr, 'radius', { min: 0, max: 4 }), h('span', { className: 'hint' }, '0이면 밟은 캐릭터만. 1 이상이면 그 거리 안 모두가 휘말림'), h('span', { className: 'lbl' }, '이펙트'), U.pick(tr, 'effect', P.effects)));
        f.appendChild(h('h3', null, '밟았을 때 효과'));
        f.appendChild(CE.effectTable(P, tr.effects, { types: ['damage', 'status', 'heal'], noTarget: true }));
        f.appendChild(h('div', { className: 'hint' }, '카드로 설치할 때 그 카드의 수치가 첫 번째 효과의 값(위력)이 됩니다. 맵에 미리 깔아 두는 덫은 여기 적은 값을 씁니다 ("맵" 탭 → 오브젝트 → 바닥 덫).'));
        side.appendChild(h('h3', null, '모습')); side.appendChild(U.thumb(CE.byId(P.sprites, tr.sprite), 96));
        const users = P.cards.filter(c => c.effects.some(e => e.type === 'trap' && e.trap === tr.id)).map(c => c.name);
        side.appendChild(h('h3', null, '이 덫을 설치하는 카드')); side.appendChild(h('div', { className: 'hint' }, users.join(', ') || '없음. 카드의 효과에서 "덫 설치"를 고르세요.'));
        side.appendChild(h('h3', null, '코드에서')); side.appendChild(h('div', { className: 'hint' }, "api.placeTrap('" + tr.id + "', x, y, 위력)"));
      } else if (el) {
        el.strong = el.strong || [];
        head('속성 편집', async () => {
          if (!await U.sure('"' + el.name + '" 속성을 지울까요?')) return;
          P.elements.splice(P.elements.indexOf(el), 1); P.elements.forEach(o => { o.strong = (o.strong || []).filter(x => x !== el.id); }); s.fx = ''; ed.touch(); ed.render();
        });
        f.appendChild(U.row('이름', U.txt(el, 'name', { attrs: nameDone }), U.col(el, 'color', { after: () => ed.render() })));
        f.appendChild(h('h3', null, '이 속성이 강한 상대'));
        f.appendChild(h('div', { className: 'chips' }, P.elements.filter(o => o !== el).map(o => h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: el.strong.includes(o.id), onchange: (e) => { el.strong = el.strong.filter(x => x !== o.id); if (e.target.checked) el.strong.push(o.id); ed.touch(); ed.render(); } }), h('span', { style: 'color:' + o.color }, '■ '), o.name))));
        f.appendChild(h('div', { className: 'hint' }, '강한 상대를 때리면 피해 ×' + (P.settings.elemStrong || 1.5) + ', 반대로 그 상대가 이 속성을 때리면 ×' + (P.settings.elemWeak || 0.5) + ' 입니다 (배율은 "화면·설정" 탭). 카드와 캐릭터에 속성을 정해 주세요. 카드에 속성이 없으면 쓰는 캐릭터의 속성을 따릅니다.'));
        side.appendChild(h('h3', null, '상성표'));
        P.elements.forEach(a => side.appendChild(h('div', { className: 'hint' }, h('b', { style: 'color:' + a.color }, a.name), ' → ' + ((a.strong || []).map(x => (CE.byId(P.elements, x) || {}).name).filter(Boolean).join(', ') || '없음') + ' 에 강함')));
        side.appendChild(h('h3', null, '쓰는 곳'));
        side.appendChild(h('div', { className: 'hint' }, '카드: ' + (P.cards.filter(c => c.element === el.id).map(c => c.name).join(', ') || '없음') + '\n캐릭터: ' + (P.chars.filter(c => c.element === el.id).map(c => c.name).join(', ') || '없음')));
      } else f.appendChild(h('div', { className: 'empty' }, '왼쪽에서 고르거나 +로 새로 만드세요.'));
      main.appendChild(f); main.appendChild(side);
    }
  };

  /* ---------- 화면 · 게임 설정 ---------- */
  ed.tabs.screens = {
    label: '화면·설정',
    render(main, P) {
      const S = P.settings, SC = P.screens;
      const cv = h('canvas', { style: 'width:100%;border:1px solid var(--line);background:#000' });
      let game = null, timer = 0;
      const show = { scene: ed.sel.screen || 'title' };
      const restart = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (game) game.stop();
          game = CE.Game(cv, Object.assign({}, P, { scripts: [] }), { onError() {}, mute: true, storage: { getItem: () => null, setItem() {} } });
          if (show.scene !== 'title') { game.state.end = { win: show.scene === 'win' }; game.state.scene = 'end'; }
        }, 150);
      };
      ed.cleanup = () => { clearTimeout(timer); if (game) game.stop(); };
      const o = { after: restart };
      const f = h('div', { className: 'col form' });
      f.appendChild(h('h3', null, '게임 설정'));
      f.appendChild(U.row('시작 맵', U.sel(S, 'startMap', P.maps.map(m => [m.id, m.name])), h('span', { className: 'lbl' }, '주인공'), U.sel(S, 'playerChar', P.chars.filter(c => c.side === 'player').map(c => [c.id, c.name]))));
      f.appendChild(U.row('손패 장수', U.num(S, 'handSize', { min: 1, max: 8 }), h('span', { className: 'lbl' }, '시작 금'), U.num(S, 'startGold', { min: 0 })));
      f.appendChild(U.row('덱 장수', '최소', U.num(S, 'deckMin', { min: 1, max: 60 }), '최대', U.num(S, 'deckMax', { min: 1, max: 99 })));
      f.appendChild(U.row('강화 비용', U.num(S, 'upgradeCost', { min: 0 }), h('span', { className: 'hint' }, '금 × (지금 단계 + 1). 진화는 금 × (최대 단계 + 2)')));
      f.appendChild(U.row('상점에 팔 때', '아이템 ', U.num(S, 'sellRate', { min: 1, max: 200 }), '% (기본 가격의)  카드 ', U.num(S, 'cardSell', { min: 0, max: 999, ph: '8' }), h('span', { className: 'hint' }, '금 × 등급 순서 (+강화 단계 × 5). 상점마다 따로 정할 수도 있음')));
      f.appendChild(U.row('인챈트 칸', U.num(S, 'enchantSlots', { min: 0, max: 12 }), h('span', { className: 'hint' }, '카드 한 장에 겹칠 수 있는 인챈트 수. 0이면 제한 없음')));
      f.appendChild(U.row('소환수 한도', U.num(S, 'maxSummons', { min: 1, max: 12 }), h('span', { className: 'hint' }, '한쪽 편이 동시에 둘 수 있는 소환수')));
      f.appendChild(U.row('적 행동 예고', U.chk(S, 'showIntent', '적 머리 위에 다음 행동을 보여 준다', { def: true })));
      f.appendChild(h('h3', null, '전투 규칙'));
      f.appendChild(U.row('다시 뽑기', U.num(S, 'redraws', { min: 0, max: 9 }), h('span', { className: 'hint' }, '전투마다 손패를 통째로 다시 뽑을 수 있는 횟수')));
      f.appendChild(U.row('전투 중 아이템', U.num(S, 'battleItems', { min: 0, max: 9 }), h('span', { className: 'hint' }, '한 턴에 쓸 수 있는 아이템 수. 0이면 전투 중 사용 금지')));
      f.appendChild(U.row('높이 보너스', U.num(S, 'heightBonus', { min: 0, max: 20 }), h('span', { className: 'hint' }, '더 높은 층에서 때리면 피해 +이만큼. 0이면 없음')));
      f.appendChild(U.row('추락 피해', U.num(S, 'fallDamage', { min: 0, max: 50 }), h('span', { className: 'hint' }, '밀려서 2층 이상 아래로 떨어지면 층마다 이만큼. 0이면 없음')));
      f.appendChild(U.row('덫 발견 거리', U.num(S, 'detectRange', { min: 0, max: 6 }), h('span', { className: 'hint' }, '숨겨진 덫이 이 거리 안에 들면 보임')));
      f.appendChild(U.row('속성 배율', '강할 때 ×', U.num(S, 'elemStrong', { min: 1, max: 5, step: 0.1 }), '약할 때 ×', U.num(S, 'elemWeak', { min: 0, max: 1, step: 0.1 })));
      // 난이도
      f.appendChild(h('h3', null, '난이도 (둘 이상이면 제목 화면에서 고름)'));
      S.difficulties = S.difficulties || [];
      S.difficulties.forEach((d, i) => f.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.txt(d, 'name', { cls: ' ', attrs: { style: 'width:110px' } }), ' 적 체력 ', U.num(d, 'hp', { min: 10, max: 500, step: 10 }), '%  적이 주는 피해 ', U.num(d, 'dmg', { min: 10, max: 500, step: 10 }), '%', U.btn('✕', () => { S.difficulties.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      if (S.difficulties.length > 1) f.appendChild(U.row('처음 고른 것', U.sel(S, 'defaultDiff', S.difficulties.map((d, i) => [i, d.name]), { num: true })));
      f.appendChild(U.btn('+ 난이도', () => { S.difficulties.push({ name: ['쉬움', '보통', '어려움', '지옥'][S.difficulties.length] || '난이도', hp: 100, dmg: 100 }); ed.touch(); ed.render(); }, 'mini'));
      f.appendChild(h('h3', null, '성장'));
      f.appendChild(U.row('레벨', '필요 경험치 = ', U.num(S, 'expBase', { min: 0 }), ' × 레벨', h('span', { className: 'hint' }, '0이면 레벨 없음')));
      f.appendChild(U.row('레벨업', '최대 체력 +', U.num(S, 'lvHp', { min: 0 })));
      f.appendChild(U.row('대장간', U.chk(S, 'forgeOnly', '강화·합성·인챈트는 대장간(NPC 이벤트 명령)에서만 할 수 있다')));
      f.appendChild(U.row('인챈트 떼기', '금 ', U.num(S, 'removeEnchantCost', { min: 0 })));
      f.appendChild(U.row('화면 색', '판', U.col(S, 'panelColor', o), '강조', U.col(S, 'accentColor', o)));
      f.appendChild(U.row('게임 창', U.num(S, 'winW', { min: 640, max: 3840, step: 10, ph: '1280' }), '×', U.num(S, 'winH', { min: 360, max: 2160, step: 10, ph: '720' }), U.chk(S, 'fullscreen', '전체 화면으로 시작'), U.chk(S, 'pixelPerfect', '정수 배율만 (픽셀 또렷하게)')));
      f.appendChild(U.row('배경음', '제목', U.pick(S, 'titleBgm', P.music), '탐험', U.pick(S, 'fieldBgm', P.music), '전투', U.pick(S, 'battleBgm', P.music)));
      f.appendChild(h('h3', null, '대화 연출 기본값'));
      CE.dlgStyleEdit(f, S.dialog, { base: true, after: () => ed.render() });
      f.appendChild(h('div', { className: 'hint' }, '모든 대화의 기본 모습입니다. NPC 마다(맵 탭), 대화 장면마다(대화 탭) 따로 바꿀 수 있습니다.'));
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
      main.appendChild(h('div', { className: 'col side', style: 'width:44%' }, h('h3', null, '미리보기'), cv,
        h('div', { className: 'hint' }, '게임 화면은 640×360 픽셀로 그려서 창 크기에 맞게 또렷하게 키웁니다. 글자에 :하트: 같은 픽셀 글자를 넣을 수 있습니다. 게임에는 저장·이어하기가 들어 있어, 저장이 있으면 제목 화면에 "이어하기"가 나옵니다.')));
      restart();
    }
  };

  /* ---------- 코드 ---------- */
  const EVENTS = [
    ['gameStart', '새 게임을 시작할 때'], ['gameLoad', '저장을 이어서 시작할 때'], ['mapEnter', '맵에 들어갈 때. e.map'], ['step', '탐험 중 한 칸 걸을 때. e.x, e.y'], ['talk', 'NPC에게 말을 걸 때. e.npc'], ['dialogStart', '대화 장면이 시작될 때. e.dialog'], ['dialogEnd', '대화 장면이 끝났을 때. e.dialog'], ['second', '게임 시간이 1초 흐를 때마다 (시간을 멈춘 대화 중에는 안 흐른다). e.time = 흐른 초'],
    ['battleStart', '전투 시작. e.battle'], ['turnStart', '누군가의 턴 시작. e.unit'], ['beforeCardPlay', '카드를 쓰기 직전. e.cancel = "이유" 를 넣으면 막는다. e.unit, e.card, e.def'],
    ['cardPlayed', '카드를 쓴 뒤. e.unit, e.card, e.cells'], ['damage', '피해가 들어가기 직전. e.amount 를 바꿀 수 있다. e.source, e.target'], ['unitDied', '누가 쓰러졌을 때. e.unit'],
    ['summon', '소환수가 나왔을 때. e.unit, e.source'], ['trapPlaced', '덫을 설치했을 때. e.trap'], ['trapTriggered', '덫이 발동했을 때. e.trap, e.unit'], ['turnEnd', '턴 끝. e.unit'], ['battleEnd', '전투 승리'],
    ['phase', '보스 단계가 바뀔 때. e.unit, e.phase'], ['levelUp', '레벨이 올랐을 때. e.level'], ['relic', '아티팩트(유물)를 얻었을 때. e.item'], ['relicTrigger', '아티팩트의 발동 효과가 터졌을 때. e.item, e.trig'], ['spawn', '스포너에서 적이 나왔을 때. e.unit'], ['spawnerDestroyed', '스포너를 부쉈을 때. e.spawner'], ['gateOpen', '통로가 열렸을 때. e.gate'], ['buy', '상점에서 물건을 샀을 때. e.def, e.good'], ['trapDisarmed', '덫을 해제했을 때. e.trap'], ['questDone', '퀘스트를 끝냈을 때. e.quest'], ['itemUsed', '아이템을 썼을 때. e.item'], ['join', '동료가 합류했을 때. e.unit'], ['fuse', '카드를 합성했을 때. e.ok, e.card'], ['enchant', '인챈트를 붙였을 때. e.card'], ['gameEnd', '게임이 끝났을 때. e.win']];
  const APIS = [
    ['player()', '주인공. .hp .maxHp .block .x .y .st'], ["units('enemy')", "맵 위 캐릭터들. 'enemy' · 'ally' · 'player'"], ['enemies()', '살아 있는 적들'], ['summons()', '살아 있는 소환수들'],
    ['hand()', '손패. 카드 하나는 { def, lv, ench, bonus }'], ['deck()', '전체 덱'], ['battle()', '지금 전투 (없으면 null)'],
    ['damage(유닛, 3)', '피해 주기'], ['heal(유닛, 3)', '회복'], ['block(유닛, 3)', '방어 주기'], ["addStatus(유닛, 'st_burn', 2)", '기믹·상태 걸기'],
    ['draw(1)', '카드 뽑기'], ['gainEnergy(1)', '에너지 얻기'], ["giveCard('카드id')", '카드 얻기'], ["card('카드id')", '카드 정의 찾기'],
    ["enchant(카드, 'en_fire')", '카드에 인챈트 붙이기'], ['upgrade(카드)', '카드 강화 +1'], ["summon('ch_spirit', x, y)", '소환수 부르기'], ["placeTrap('tr_spike', x, y, 5)", '덫 설치'],
    ['level()', '주인공 레벨'], ['addExp(10)', '경험치 얻기'], ["addRelic('it_id')", '아티팩트(유물) 얻기'], ['relicPick(3)', '아티팩트 3개 중 하나 고르기 화면'], ["spawn('ch_slime', x, y)", '그 칸에 적 내보내기'], ["setTile(x, y, 'tl_path')", '맵의 한 칸을 다른 타일로 바꾸기 (길 열기·막기)'], ['gold()', '가진 금'], ['addGold(10)', '금 얻기 (음수면 잃기)'], ["addItem('it_potion', 1)", '아이템 얻기'], ["hasItem('it_key')", '가진 개수'],
    ["setSwitch('이름', true)", '스위치 켜고 끄기'], ["getSwitch('이름')", '스위치 확인'], ["startQuest('q_id')", '퀘스트 시작'], ["completeQuest('q_id')", '퀘스트 완료'],
    ["say('대사', '이름')", "대화창. say('글', '이름', ['예', '아니오']).then(i => …) 로 선택지. 네 번째 값 { sprite: '그림id', side: 'left' } 로 인물 그림"],
    ["playDialog('대화id')", '대화 탭에서 만든 대화 장면 재생. .then(() => …) 으로 끝난 뒤 이어서'], ["stage({ bg: 'sprite', sprite: '그림id', time: 'flow' })", "대화 배경·시간을 직접 정해 장면 열기. bg: keep(직전 화면)·color·sprite, time: stop·flow. 끝나면 endStage()"], ['endStage()', 'stage 로 연 장면 닫기'], ['time()', '게임 시간(초). 탐험·전투 중에만 흐른다'], ["toast('글')", '화면 위 알림'], ["goto('맵id', x, y)", '맵 이동'], ["sfx('s_hit')", '효과음'],
    ['save()', '저장'], ['win()', '게임 승리'], ['lose()', '게임 패배'], ['rand(1, 6)', '무작위 정수'], ['state', '게임 한 판 동안 기억할 값 보관함 (저장에 포함)']];
  function hint(cm) {
    const CM = window.CodeMirror, cur = cm.getCursor(), line = cm.getLine(cur.line).slice(0, cur.ch);
    let m, list = [], from = cur.ch;
    if ((m = /api\.(\w*)$/.exec(line))) { from = cur.ch - m[1].length; list = APIS.map(a => a[0]).filter(a => a.toLowerCase().startsWith(m[1].toLowerCase())).map(a => ({ text: a.replace(/\(.*$/, a.endsWith('()') ? '()' : a.includes('(') ? '(' : ''), displayText: a })); }
    else if ((m = /on\(\s*['"](\w*)$/.exec(line))) { from = cur.ch - m[1].length; list = EVENTS.filter(e => e[0].toLowerCase().startsWith(m[1].toLowerCase())).map(e => ({ text: e[0], displayText: e[0] + '  — ' + e[1] })); }
    else if ((m = /[A-Za-z_가-힣][\w가-힣]*$/.exec(line)) && m[0].length >= 2) {
      from = cur.ch - m[0].length;
      const words = new Set(['api', 'on', 'log', 'game', 'const', 'let', 'function', 'return', 'forEach', 'filter', 'length', 'true', 'false', 'null']);
      (cm.getValue().match(/[A-Za-z_가-힣][\w가-힣]{2,}/g) || []).forEach(w => words.add(w));
      ed.P.cards.forEach(c => words.add(c.id)); ed.P.statuses.forEach(c => words.add(c.id)); ed.P.chars.forEach(c => words.add(c.id));
      list = [...words].filter(w => w !== m[0] && w.toLowerCase().startsWith(m[0].toLowerCase())).sort().slice(0, 12);
    }
    return { list, from: CM.Pos(cur.line, from), to: CM.Pos(cur.line, cur.ch) };
  }
  ed.tabs.code = {
    label: '코드',
    render(main, P) {
      const cur = P.scripts[ed.sel.script | 0] || P.scripts[0];
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 스크립트', async () => {
        const name = await U.ask('스크립트 이름', '새 규칙'); if (!name) return;
        if (P.scripts.some(sc => sc.name === name)) return U.status('같은 이름이 이미 있습니다', 'bad');
        P.scripts.push({ name, enabled: true, code: '// ' + name + "\non('battleStart', (e) => {\n  \n});\n" }); ed.sel.script = P.scripts.length - 1; ed.touch(); ed.render();
      }, 'pri')));
      P.scripts.forEach((sc, i) => list.appendChild(U.item(cur === sc, () => { ed.sel.script = i; ed.render(); },
        h('input', { type: 'checkbox', checked: sc.enabled !== false, title: '켜기', onclick: (e) => e.stopPropagation(), onchange: (e) => { sc.enabled = e.target.checked; ed.touch(); } }), sc.name)));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:12px' }, '체크된 스크립트만 게임에 적용됩니다. 파일은 프로젝트의 "코드" 폴더에 .js 로 저장되어, 다른 편집기나 AI 코딩 도구로도 고칠 수 있습니다.'));
      list.appendChild(h('div', { className: 'hint' }, '자동 완성: api. 을 치거나 on(\' 을 치면 목록이 뜹니다. Ctrl+Space 로도 열 수 있습니다.'));
      main.appendChild(list);
      const f = h('div', { className: 'col form', style: 'overflow:hidden;display:flex;flex-direction:column' });
      if (cur) {
        const msg = h('span', { className: 'hint' });
        const check = () => {
          try { new Function('on', 'api', 'game', 'log', cur.code); msg.textContent = '문법 이상 없음'; msg.style.color = 'var(--ok)'; return true; }
          catch (e) { msg.textContent = '문법 오류: ' + e.message; msg.style.color = 'var(--bad)'; return false; }
        };
        f.appendChild(h('div', { className: 'bar' }, h('input', { type: 'text', value: cur.name, style: 'width:220px;font-weight:bold', onchange: (e) => {
          const v = e.target.value.trim(); if (!v || P.scripts.some(sc => sc !== cur && sc.name === v)) { e.target.value = cur.name; return; } cur.name = v; ed.touch(); ed.render();
        } }), U.btn('문법 검사', check), U.btn('▶ 바로 플레이', () => { if (check()) ed.play(); }, 'go'), msg, h('span', { className: 'grow' }),
          U.btn('삭제', async () => { if (!await U.sure('"' + cur.name + '" 스크립트를 지울까요?')) return; P.scripts.splice(P.scripts.indexOf(cur), 1); ed.sel.script = 0; ed.touch(); ed.render(); }, 'bad')));
        const holder = h('div', { className: 'cmwrap' });
        f.appendChild(holder);
        const edit = (v) => { cur.code = v; ed.touch(); msg.textContent = ''; };
        if (window.CodeMirror) {
          setTimeout(() => {
            const cm = window.CodeMirror(holder, { value: cur.code || '', mode: 'javascript', theme: 'ce', lineNumbers: true, tabSize: 2, indentUnit: 2, matchBrackets: true, autoCloseBrackets: true, lineWrapping: false,
              extraKeys: { 'Ctrl-Space': (c) => c.showHint({ hint, completeSingle: false }), Tab: (c) => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('  ', 'end') } });
            cm.on('change', () => edit(cm.getValue()));
            cm.on('inputRead', (c, ch) => { if (ch.text && /^[\w.'"가-힣]$/.test(ch.text[0]) && !c.state.completionActive) c.showHint({ hint, completeSingle: false }); });
            ed.cm = cm;
          }, 0);
        } else holder.appendChild(h('textarea', { className: 'codebox', spellcheck: false, value: cur.code, style: 'height:100%', oninput: (e) => edit(e.target.value) }));
      } else f.appendChild(h('div', { className: 'empty' }, '스크립트가 없습니다.'));
      main.appendChild(f);
      const side = h('div', { className: 'col side doc', style: 'width:340px' });
      side.appendChild(h('h3', null, '이벤트에 끼어들기'));
      EVENTS.forEach(d => side.appendChild(h('p', null, h('code', null, "on('" + d[0] + "', e => {})"), h('br'), d[1])));
      side.appendChild(h('h3', null, '게임 조작 (api)'));
      APIS.forEach(d => side.appendChild(h('p', null, h('code', null, 'api.' + d[0]), h('br'), d[1])));
      side.appendChild(h('p', null, h('code', null, "card.bonus['피해'] = 2"), h('br'), '그 카드의 수치를 이번 전투 동안 +2'));
      side.appendChild(h('p', null, h('code', null, "log('글')"), h('br'), '플레이 창 오른쪽 기록에 출력'));
      side.appendChild(h('h3', null, '카드 한 장에만 붙는 코드'));
      side.appendChild(h('p', null, '카드 탭 맨 아래 "카드 코드"에 적습니다. 그 카드를 쓸 때만 실행됩니다.'));
      main.appendChild(side);
    }
  };
  CE.DOC = { EVENTS, APIS };
})();
