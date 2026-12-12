/* 이펙트 탭(공격 이펙트·기믹(상태)·설치형 구조물), 화면 탭, 코드 탭(색 강조·자동 완성) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };

  /* ---------- 이펙트 · 기믹 · 설치형 구조물(덫·포탑·장애물·토템) ---------- */
  const SKINDS = [['trap', '덫 (밟으면 발동)'], ['turret', '포탑 (턴마다 사거리 안의 상대를 공격)'], ['wall', '장애물 (길을 막음)'], ['totem', '토템 (턴마다 주변 같은 편에게 효과)']];
  const KIND_NAME = { trap: '덫', turret: '포탑', wall: '장애물', totem: '토템' };
  const newStruct = (kind) => Object.assign({ id: CE.uid('tr'), name: '새 ' + KIND_NAME[kind], kind, sprite: '', when: 'enter', who: 'foe', effects: [{ type: 'damage', n: 4 }], uses: kind === 'trap' ? 1 : 0, hp: 0, turns: 0, hidden: false },
    kind === 'turret' ? { range: 3, every: 1, hp: 8, effects: [{ type: 'damage', n: 3 }] } : kind === 'wall' ? { hp: 10, effects: [] } : kind === 'totem' ? { radius: 1, every: 1, hp: 6, effects: [{ type: 'heal', n: 2 }] } : {});
  const KINDS = [['attack', '공격'], ['buff', '강화·회복'], ['etc', '기타']];
  const ST_KINDS = [['trigger', '직접 정하기 (언제 → 무엇)'], ['dot', '지속 피해 (턴 시작에 수치만큼 피해)'], ['stun', '기절 (행동 불가)'], ['power', '힘 (주는 피해 증가)'], ['vuln', '취약 (받는 피해 증가)'], ['root', '속박 (이동 불가)'], ['mark', '표시만 (코드에서 활용)']];
  const WHEN = [['turnStart', '자기 턴이 시작될 때'], ['turnEnd', '자기 턴이 끝날 때'], ['move', '한 칸 움직일 때마다'], ['attack', '공격이 맞을 때마다'], ['hurt', '피해를 받을 때마다'], ['play', '카드를 쓸 때마다'], ['kill', '적을 쓰러뜨릴 때'], ['death', '자신이 쓰러질 때'], ['expire', '이 기믹이 사라질 때'], ['summon', '소환수를 부를 때']];
  const DO = [['hurtSelf', '자신이 피해를 받는다'], ['hurtFoe', '상대(맞은 적 / 때린 적)에게 피해'], ['heal', '체력 회복'], ['block', '방어 얻기'], ['draw', '카드 뽑기 (주인공만)'], ['energy', '행동력 얻기 (주인공만)'],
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
      // 설치형 구조물: + 를 누르면 종류(덫·포탑·장애물·토템)를 고른다
      const addStruct = (kind) => { const e = newStruct(kind); P.traps.push(e); s.fx = 't:' + e.id; ed.touch(); ed.render(); };
      const sg = U.group('설치형 구조물', P.traps.length, (ev) => { const at = (ev && ev.target) || document.body; U.menu(at, SKINDS.map(k => [k[1], () => addStruct(k[0])])); },
        P.traps.map(e => U.item(s.fx === 't:' + e.id, pickIt('t:' + e.id), U.thumb(CE.byId(P.sprites, e.sprite), 24), e.name, h('span', { className: 'sub' }, (KIND_NAME[e.kind || 'trap'] || '') + (e.uses > 0 ? ' ' + e.uses + '회' : '')))));
      list.appendChild(sg);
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
        f.appendChild(U.row('화면 흔들림', U.chk(fx, 'shake', '맞을 때 화면을 흔든다'), h('span', { className: 'hint' }, '이 이펙트가 흔드는지만 정합니다. 흔들림 전체의 세기는 화면·설정 › 연출 (타격감)')));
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
        if (!tr.kind) tr.kind = 'trap';
        const kind = tr.kind, KN = KIND_NAME[kind] || '설치물';
        head('설치형 구조물 편집 — ' + KN, async () => {
          if (!await U.sure('"' + tr.name + '" 을(를) 지울까요? 맵에 놓인 것도 함께 지워집니다.')) return;
          P.traps.splice(P.traps.indexOf(tr), 1); P.maps.forEach(m => { m.objects = m.objects.filter(o => !(o.type === 'trap' && o.trap === tr.id)); }); s.fx = ''; ed.touch(); ed.render();
        });
        f.appendChild(U.row('이름', U.txt(tr, 'name', { attrs: nameDone })));
        f.appendChild(U.row('종류', U.sel(tr, 'kind', SKINDS, { after: () => { if (!tr.kind) tr.kind = 'trap'; if ((tr.kind === 'turret' || tr.kind === 'wall') && !tr.hp) tr.hp = 8; if (tr.kind === 'turret' && !tr.range) tr.range = 3; if (tr.kind === 'totem' && !tr.radius) tr.radius = 1; ed.render(); } })));
        if (!tr.kind) tr.kind = 'trap';
        f.appendChild(U.row('그림', U.spritePick(tr, 'sprite', { cat: 'effect' }), h('span', { className: 'hint' }, '비우면 종류에 맞는 기본 모양으로 그립니다')));
        if (kind === 'trap') {
          f.appendChild(U.row('발동', U.sel(tr, 'when', [['enter', '누가 그 칸에 들어설 때'], ['turnStart', '그 칸 위에서 턴을 시작할 때']]), U.sel(tr, 'who', [['foe', '설치한 쪽의 적만'], ['any', '누구든']])));
          f.appendChild(U.row('사용 횟수', U.num(tr, 'uses', { min: 0, max: 99, attrs: nameDone }), h('span', { className: 'hint' }, '이만큼 발동하면 사라짐. 0이면 계속 남음')));
          f.appendChild(U.row('숨김', U.chk(tr, 'hidden', '상대 쪽 덫은 화면에 보이지 않는다 (옆 칸까지 가면 발견)')));
          f.appendChild(U.row('폭발 반경', U.num(tr, 'radius', { min: 0, max: 4 }), h('span', { className: 'hint' }, '0이면 밟은 캐릭터만. 1 이상이면 그 거리 안 모두가 휘말림')));
        } else if (kind === 'turret') {
          f.appendChild(U.row('사거리', U.num(tr, 'range', { min: 1, max: 12 }), h('span', { className: 'hint' }, '이 칸 수 안에서 가장 가까운 상대를 노린다')));
          f.appendChild(U.row('몇 턴마다', U.num(tr, 'every', { min: 1, max: 9 }), h('span', { className: 'lbl' }, '퍼지는 반경'), U.num(tr, 'radius', { min: 0, max: 3 }), h('span', { className: 'hint' }, '0이면 노린 칸만')));
          f.appendChild(U.row('예고 단계', U.num(tr, 'windup', { min: 0, max: 9, blank: true, ph: '기본' }), h('span', { className: 'hint' }, '상대 편 포탑은 맞을 칸을 붉게 예고한 뒤 쏜다. 비우면 "화면·설정"의 예고 단계. 내가 설치한 포탑은 바로 쏜다')));
          f.appendChild(U.row('쏘는 횟수', U.num(tr, 'uses', { min: 0, max: 99 }), h('span', { className: 'hint' }, '이만큼 쏘면 사라짐. 0이면 계속 쏜다')));
        } else if (kind === 'totem') {
          f.appendChild(U.row('닿는 반경', U.num(tr, 'radius', { min: 1, max: 6 }), h('span', { className: 'lbl' }, '몇 턴마다'), U.num(tr, 'every', { min: 1, max: 9 })));
          f.appendChild(U.row('발동 횟수', U.num(tr, 'uses', { min: 0, max: 99 }), h('span', { className: 'hint' }, '0이면 계속')));
        } else f.appendChild(h('div', { className: 'hint' }, '장애물은 그 칸을 지나갈 수 없게 막습니다. 공격으로 내구도를 0으로 만들면 부서집니다.'));
        f.appendChild(U.row('내구도', U.num(tr, 'hp', { min: 0, max: 999 }), h('span', { className: 'hint' }, kind === 'trap' ? '상대의 공격 범위에 들면 피해만큼 깎이고 0이 되면 부서짐. 0이면 부술 수 없음' : '공격을 받으면 깎이고 0이 되면 부서짐 (0으로 두면 6)')));
        f.appendChild(U.row('지속 턴', U.num(tr, 'turns', { min: 0, max: 99 }), h('span', { className: 'hint' }, '이 턴 수가 지나면 사라짐. 0이면 전투 끝까지'), h('span', { className: 'lbl' }, '소리'), U.pick(tr, 'sound', P.sounds), h('span', { className: 'lbl' }, '이펙트'), U.pick(tr, 'effect', P.effects)));
        if (kind !== 'wall') {
          f.appendChild(h('h3', null, kind === 'trap' ? '밟았을 때 효과' : kind === 'turret' ? '쏜 곳에 주는 효과' : '주변 같은 편에게 주는 효과'));
          f.appendChild(CE.effectTable(P, tr.effects, { types: kind === 'totem' ? ['heal', 'block', 'status', 'damage'] : ['damage', 'status', 'heal'], noTarget: true }));
        }
        f.appendChild(h('div', { className: 'hint' }, '카드의 "설치" 효과와 맵에 놓는 설치물이 이 정의 하나를 같이 씁니다 — 여기서 고치면 둘 다 바뀝니다. 다만 카드로 설치할 때는 그 카드의 수치가 첫 번째 효과의 값(위력)이 됩니다(카드 수치를 0으로 두면 여기 적은 값). 맵에 미리 놓는 것은 "맵" 탭의 오브젝트에서 놓습니다.'));
        side.appendChild(h('h3', null, '모습')); side.appendChild(U.thumb(CE.byId(P.sprites, tr.sprite), 96));
        const users = P.cards.filter(c => c.effects.some(e => e.type === 'trap' && e.trap === tr.id));
        side.appendChild(h('h3', null, '이것을 설치하는 카드'));
        if (users.length) users.forEach(c => side.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' }, h('span', { className: 'grow' }, c.name + ' (수치 ' + ((c.effects.find(e => e.type === 'trap' && e.trap === tr.id) || {}).value || 0) + ' = ' + CE.cardValue(c, (c.effects.find(e => e.type === 'trap' && e.trap === tr.id) || {}).value) + ')'), U.btn('카드 열기', () => { ed.sel.card = c.id; ed.tab = 'cards'; ed.render(); }, 'mini'))));
        else side.appendChild(h('div', { className: 'hint' }, '없음. 카드의 효과에서 "설치"를 고르세요.'));
        const placed = []; P.maps.forEach(m => { const n = (m.objects || []).filter(o => o.type === 'trap' && o.trap === tr.id).length; if (n) placed.push(m.name + ' ×' + n); });
        side.appendChild(h('h3', null, '맵에 놓인 곳')); side.appendChild(h('div', { className: 'hint' }, placed.join(', ') || '없음'));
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
  // 카드 탭에 끼워 넣는 칸: 적이 이 카드를 쓸 때의 예고 단계, 화면 밖 공격
  CE.cardExtraForm = (c) => h('div', null,
    U.row('예고 단계', U.num(c, 'windup', { min: 0, max: 9, blank: true, ph: '기본' }), h('span', { className: 'hint' }, '적이 이 카드를 쓸 때 몇 단계째에 타격하나. 비우면 "화면·설정"의 값(기본 3), 1이면 예고 없이 바로. 큰 기술일수록 길게')),
    U.row('정신력 소모', U.num(c, 'mind', { min: 0, max: 20, blank: true, ph: '0' }), h('span', { className: 'hint' }, '행동력과 함께 정신력도 이만큼 든다 (정신력 스탯으로 최대치가 늘어난다)')),
    U.row('화면 밖 공격', U.chk(c, 'far', '거리와 상관없이 상대가 선 칸을 노린다 (멀리 있는 적·보스의 포격)'), h('span', { className: 'hint' }, '아래 "쓸 수 있는 칸"은 무시됩니다. 맞는 범위는 그대로')),
    U.row('대전에서의 범위', U.sel(c, 'duel', [['', '자동 (맞는 범위가 3칸 이상이면 그쪽 모두)'], ['one', '고른 대상 하나'], ['all', '그쪽 모두']]), h('span', { className: 'hint' }, '맵 없는 카드 대전에서는 칸 모양 대신 이것으로 정합니다')));
  // 캐릭터 탭(주인공)에 끼워 넣는 칸: 성격 — 정신력이 어떻게 차고 줄어드나
  CE.heroForm = (c) => h('div', null, h('h3', null, '성격 (정신력)'),
    U.row('성격', U.txt(c, 'trait', { ph: '예: 소심함 — 싸움이 시작되면 움츠러든다' })),
    U.row('정신력', '기본 최대', U.num(c, 'mind', { min: 0, max: 99, blank: true, ph: '3' }), h('span', { className: 'lbl' }, '걷는 칸 수'), U.num(c, 'step', { min: 0, max: 6, blank: true, ph: '1' }), h('span', { className: 'hint' }, '"걸음마다" 전투에서 한 번에 움직이는 칸')),
    U.row('저절로 회복', U.num(c, 'mindRegen', { min: 0, max: 99, blank: true, ph: '8' }), '걸음마다 +1 (전투 밖, 0 = 저절로 안 참)', h('span', { className: 'lbl' }, '휴식터 근처'), U.num(c, 'mindRest', { min: 0, max: 20, blank: true, ph: '1' }), '씩 (걸음마다)'),
    U.row('전투 시작', U.num(c, 'mindFight', { min: -20, max: 20, blank: true, ph: '0' }), '잃음', h('span', { className: 'lbl' }, '적을 쓰러뜨리면'), U.num(c, 'mindKill', { min: -20, max: 20, blank: true, ph: '0' }), '얻음 (음수면 잃음)'),
    h('div', { className: 'hint' }, '정신력은 전투가 끝나도 채워지지 않습니다. 회복은 "정신력 회복" 효과 카드, 전투 밖에서 걷기, 휴식터 타일(맵 디자인 → 타일 종류 관리의 "휴식터") 근처에서만 됩니다. 주인공마다 이 값을 다르게 줘서 성격과 페널티를 만듭니다.'));
  // 캐릭터 탭(적)에 끼워 넣는 칸: 보스 기믹 (runtime/boss.js)
  CE.bossForm = (c) => {
    const box = h('div', null, h('h3', null, '보스 기믹'));
    box.appendChild(U.row('기믹', U.sel(c, 'gimmick', Object.entries(CE.GIMMICKS || { '': '없음' }), { after: () => ed.render() })));
    if (c.gimmick === 'creep') {
      box.appendChild(U.row('번지기', U.num(c, 'gEvery', { min: 1, max: 9, blank: true, ph: '1' }), '턴마다 · 조각 최대', U.num(c, 'gMax', { min: 1, max: 60, blank: true, ph: '12' }), '개'));
      box.appendChild(U.row('조각 체력', U.num(c, 'gHp', { min: 0, max: 999, blank: true, ph: '본체의 1/5' }), h('span', { className: 'lbl' }, '삼키는 피해'), U.num(c, 'gDmg', { min: 0, max: 99, blank: true, ph: '3' })));
      box.appendChild(h('div', { className: 'hint' }, '한 칸짜리 몬스터가 옆 칸으로 점점 퍼집니다. 번질 칸은 보라색으로 먼저 예고되고, 그 칸에 서 있으면 조각이 생기는 대신 피해를 받습니다. 조각은 가까이 온 상대를 공격하고, 본체를 쓰러뜨리면 모두 사라집니다. 본체는 움직이지 않습니다.'));
    } else if (c.gimmick === 'worm') {
      box.appendChild(U.row('마디 수', U.num(c, 'gLen', { min: 1, max: 12, blank: true, ph: '4' }), h('span', { className: 'lbl' }, '마디가 맞으면'), U.num(c, 'gSeg', { min: 1, max: 200, blank: true, ph: '50' }), '% 피해'));
      box.appendChild(U.row('솟구치기', U.num(c, 'gBurrow', { min: 0, max: 9, blank: true, ph: '0' }), '턴마다 (0 = 안 함) · 피해', U.num(c, 'gDmg', { min: 0, max: 99, blank: true, ph: '6' })));
      box.appendChild(h('div', { className: 'hint' }, '머리 뒤로 마디가 줄줄이 따라옵니다. 마디를 때리면 본체가 그 비율만큼 피해를 받으므로, 여러 마디를 한꺼번에 맞히는 범위 공격이 잘 듣습니다. 솟구치기는 상대가 선 칸과 그 둘레를 예고한 뒤 그 자리로 뚫고 올라옵니다.'));
    }
    return box;
  };

  /* ---------- 샘플 게임에 덧붙이는 시연: 설치형 구조물(포탑·장애물·토템), 화면 밖 공격, 보스 기믹(번지는 픽셀·웜) ---------- */
  function addDemo(P) {
    if (CE.byId(P.maps, 'm_lab') || !CE.byId(P.maps, 'm_forest')) return P;
    const dia = (r) => { const o = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if ((x || y) && Math.abs(x) + Math.abs(y) <= r) o.push([x, y]); return o; };
    const pic = (id, name, cat, rows, pal) => { const px = []; rows.forEach(r => [...r].forEach(c => px.push(pal[c] || 0))); P.sprites.push({ id, name, cat, folder: '캐릭터/보스', w: rows[0].length, h: rows.length, px }); return id; };
    const rar = (P.rarities.find(r => /rare|희귀/.test(r.id + r.name)) || P.rarities[1] || P.rarities[0] || {}).id, low = (P.rarities[0] || {}).id;
    pic('sp_creep', '번지는 픽셀', 'char', ['pppppppppppppppp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqwwqqqqqqwwqqp', 'pqqwkqqqqqqwkqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqkkkkkkqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pqqqqqqqqqqqqqqp', 'pppppppppppppppp'], { p: '#5d275d', q: '#b455ff', w: '#ffffff', k: '#1a1c2c' });
    pic('sp_worm', '모래 웜', 'char', ['....bbbbbbbb....', '..bbyyyyyyyybb..', '.byyyyyyyyyyyyb.', '.byywwyyyywwyyb.', 'byyywkyyyywkyyyb', 'byyyyyyyyyyyyyyb', 'byyyyyyyyyyyyyyb', 'byyykkkkkkkkyyyb', 'byyykwkwkwkkyyyb', 'byyykkkkkkkkyyyb', 'byyyyyyyyyyyyyyb', '.byyyyyyyyyyyyb.', '.byyyyyyyyyyyyb.', '..bbyyyyyyyybb..', '....bbbbbbbb....', '................'], { b: '#733e39', y: '#d9a066', w: '#ffffff', k: '#1a1c2c' });
    // 설치형 구조물
    P.traps.push(
      { id: 'tr_turret', name: '화살 포탑', kind: 'turret', sprite: '', range: 4, every: 1, radius: 0, hp: 8, uses: 0, turns: 0, effects: [{ type: 'damage', n: 3 }] },
      { id: 'tr_wall', name: '바리케이드', kind: 'wall', sprite: '', hp: 10, uses: 0, turns: 0, effects: [] },
      { id: 'tr_totem', name: '치유 토템', kind: 'totem', sprite: '', radius: 2, every: 1, hp: 6, uses: 0, turns: 4, effects: [{ type: 'heal', n: 2 }] });
    const card = (o) => P.cards.push(Object.assign({ rarity: rar, cost: 1, art: '', values: [], text: '', effects: [], reach: [[0, 0]], area: [[0, 0]], effect: '', keywords: [], upgrade: {}, rotate: true, folder: '설치물·보스 시연' }, o));
    card({ id: 'c_turret', name: '포탑 설치', type: 'trap', cost: 2, values: [{ k: '위력', v: 3 }], text: '2칸 안에 화살 포탑 설치. 턴마다 4칸 안의 적에게 {위력} 피해 (내구도 8)', effects: [{ type: 'trap', value: '위력', trap: 'tr_turret' }], reach: dia(2) });
    card({ id: 'c_barricade', name: '바리케이드', type: 'trap', cost: 1, text: '2칸 안에 길을 막는 바리케이드 설치 (내구도 10)', effects: [{ type: 'trap', value: 0, trap: 'tr_wall' }], reach: dia(2) });
    card({ id: 'c_totem', name: '치유 토템', type: 'trap', cost: 1, text: '2칸 안에 토템 설치. 4턴 동안 턴마다 주변 2칸의 아군 체력 2 회복', effects: [{ type: 'trap', value: 0, trap: 'tr_totem' }], reach: dia(2) });
    // 적 전용: 화면 밖 공격(far) — 거리와 상관없이 상대가 선 칸과 그 둘레를 예고한 뒤 포격한다
    card({ id: 'e_mortar', name: '포격', rarity: low, type: 'attack', reward: false, values: [{ k: '피해', v: 5 }], text: '어디에 있든 상대가 선 칸과 둘레에 {피해} 피해', effects: [{ type: 'damage', value: '피해', target: 'all' }], far: true, windup: 3, area: [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]], rotate: false, effect: 'fx_burst' });
    const bite = (P.chars.find(c => c.id === 'ch_slime') || { deck: [] }).deck;
    P.chars.push(
      { id: 'ch_creep', name: '번지는 픽셀', side: 'enemy', sprite: 'sp_creep', hp: 26, move: 0, energy: 1, aggro: 5, ai: 'guard', gold: 40, exp: 30, deck: JSON.parse(JSON.stringify(bite)), gimmick: 'creep', gEvery: 1, gMax: 10, gHp: 5, gDmg: 3, desc: '한 칸짜리 몬스터. 옆 칸으로 점점 번진다. 본체를 쓰러뜨리면 모두 사라진다.' },
      { id: 'ch_worm', name: '모래 웜', side: 'enemy', sprite: 'sp_worm', hp: 45, move: 2, energy: 1, aggro: 5, ai: 'rush', gold: 60, exp: 40, deck: JSON.parse(JSON.stringify(bite)), gimmick: 'worm', gLen: 4, gSeg: 50, gBurrow: 3, gDmg: 6, desc: '긴 몸통이 머리를 따라온다. 마디를 여럿 맞히면 본체가 크게 다친다. 3턴마다 땅속에서 솟구친다.' },
      { id: 'ch_mortar', name: '포격수', side: 'enemy', sprite: (P.chars.find(c => c.id === 'ch_goblin') || {}).sprite || '', hp: 8, move: 0, energy: 1, aggro: 3, ai: 'guard', gold: 15, exp: 10, deck: [{ card: 'e_mortar', n: 1 }], desc: '화면 밖에서 포격한다. 붉은 칸을 보고 피하자.' });
    P.items.push({ id: 'it_auto', name: '태엽 장치', kind: 'relic', icon: '', desc: '몸이 알아서 움직인다. 전투 메뉴에 "자동 전투"가 열린다.', bonus: {}, trigs: [], pool: true, auto: true, price: 60 });
    const hero = P.chars.find(c => c.side === 'player');
    if (hero && hero.deck && !hero.deck.some(e => e.card === 'c_turret')) hero.deck.push({ card: 'c_turret', n: 1 });
    // 보스 시험장
    const W = 22, H = 11, cells = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'tl_wall' : 'tl_stone');
    const forest = CE.byId(P.maps, 'm_forest'), st = forest.objects.find(o => o.type === 'start') || { x: 2, y: 7 };
    let spot = null;
    for (let d = 2; d < 8 && !spot; d++) for (let y = st.y - d; y <= st.y + d && !spot; y++) for (let x = st.x - d; x <= st.x + d; x++) {
      if (x < 1 || y < 1 || x >= forest.w - 1 || y >= forest.h - 1 || Math.abs(x - st.x) + Math.abs(y - st.y) !== d) continue;
      if (!CE.mapUtil.blocked(P, forest, x, y) && !forest.objects.some(o => o.x === x && o.y === y)) { spot = [x, y]; break; }
    }
    P.maps.push({ id: 'm_lab', name: '보스 시험장', folder: '시연', w: W, h: H, bg: '#0b0c12', bgm: 'bgm_battle', cells, heights: new Array(W * H).fill(0), deco: new Array(W * H).fill(''), roof: new Array(W * H).fill(''), clearGoal: false,
      objects: [{ type: 'start', x: 1, y: 5 }, { type: 'portal', x: 1, y: 1, toMap: 'm_forest', tx: spot ? spot[0] : st.x, ty: spot ? spot[1] : st.y },
        { type: 'npc', x: 2, y: 3, name: '시험장 안내판', sprite: '', dlg: { cast: 'off' }, text: '위쪽: 번지는 픽셀 — 보라색 칸으로 번진다. 본체를 노려라.\n아래쪽: 모래 웜 — 마디를 여럿 맞히면 크게 다친다.\n붉은 테두리 칸은 적의 공격이 떨어질 자리. 짙어지면 다음 차례에 맞는다.' },
        { type: 'unit', x: 9, y: 2, char: 'ch_creep' }, { type: 'trap', x: 6, y: 2, trap: 'tr_turret' },
        { type: 'unit', x: 15, y: 8, char: 'ch_worm' }, { type: 'unit', x: 20, y: 9, char: 'ch_mortar' }, { type: 'trap', x: 12, y: 5, trap: 'tr_wall' }, { type: 'trap', x: 12, y: 6, trap: 'tr_wall' }] });
    if (spot) forest.objects.push({ type: 'portal', x: spot[0], y: spot[1], toMap: 'm_lab', tx: 1, ty: 5 });
    return P;
  }
  const sample0 = CE.sampleProject;
  if (sample0) CE.sampleProject = function () { return addDemo(sample0.apply(this, arguments)); };

  /* ---------- 게임 화면 그림: 역할마다 픽셀아트의 그림을 잇는다 (비우면 런타임의 기본 그림) — runtime/skin.js 의 CE.UI_ART ---------- */
  // 아직 이어지지 않은(또는 이어 둔 그림이 지워진) 역할의 기본 그림을 픽셀아트에 넣고 잇는다 → 꺼낸 개수. 전에 꺼내 둔 그림(ui_<역할>)이 남아 있으면 새로 만들지 않고 그것을 다시 잇는다
  CE.uiArtExport = function (P) {
    if (!CE.uiArtDefaults) return 0;
    const UA = P.settings.uiArt && typeof P.settings.uiArt === 'object' ? P.settings.uiArt : (P.settings.uiArt = {});
    let n = 0;
    CE.uiArtDefaults().forEach(q => {
      if (CE.byId(P.sprites, UA[q.role])) return;
      if (!CE.byId(P.sprites, q.sprite.id)) P.sprites.push(q.sprite);
      UA[q.role] = q.sprite.id; n++;
    });
    return n;
  };
  let uiArtOpen = false;
  function uiArtBox(P, restart) {
    const list = CE.UI_ART || [], S = P.settings;
    if (!S.uiArt || typeof S.uiArt !== 'object') S.uiArt = {};
    const UA = S.uiArt, linked = list.filter(a => CE.byId(P.sprites, UA[a.role])).length;
    const box = h('details', { open: uiArtOpen, ontoggle: (e) => { uiArtOpen = !!e.target.open; }, style: 'margin-top:10px;border-top:1px solid var(--line);padding-top:8px' },
      h('summary', { style: 'cursor:pointer' }, h('b', null, '게임 화면 그림'), h('span', { className: 'sub' }, '  ' + linked + ' / ' + list.length + ' 이음')));
    if (!list.length) { box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '화면 틀 파일(runtime/skin.js)을 읽지 못해 그림 목록이 없습니다. 이어 둔 값은 그대로 보존됩니다.')); return box; }
    box.appendChild(h('div', { className: 'hint', style: 'margin:6px 0' }, '전투·탐험 화면의 틀에 나오는 그림입니다: 하트·금화·톱니 같은 아이콘, 행동력·정신력 구슬, 더미 상자, 판의 못. 역할마다 픽셀아트의 그림을 잇습니다. 비워 두면 기본 그림이 나옵니다.'));
    box.appendChild(h('div', { className: 'bar' }, U.btn('기본 그림을 픽셀아트로 꺼내기', () => {
      const n = CE.uiArtExport(P);
      if (n) { ed.touch(); U.status('게임 화면의 기본 그림 ' + n + '개를 픽셀아트에 넣고 이었습니다 ("화면 · …" — 픽셀아트 탭에서 고치면 게임에 그대로 나옵니다)'); } else U.status('모든 역할에 이미 그림이 이어져 있습니다');
      ed.render();
    }, linked < list.length ? 'pri' : '', '아직 이어지지 않은 역할의 기본 그림을 픽셀아트에 넣고 잇습니다. 그 뒤 픽셀아트 탭에서 고칠 수 있습니다')));
    let group = '';
    list.forEach(a => {
      if (a.group !== group) { group = a.group; box.appendChild(h('div', { className: 'hint', style: 'margin:8px 0 2px;color:var(--acc2, #ffd75e)' }, group)); }
      const cur = CE.byId(P.sprites, UA[a.role]), lost = !cur && !!UA[a.role];
      const pick = U.spritePick(UA, a.role, { cat: a.cat, after: () => { if (!UA[a.role]) delete UA[a.role]; if (restart) restart(); } });
      if (!cur) { // 비어 있으면 기본 그림을 보여 준다
        const def = CE.uiArtDefault ? CE.uiArtDefault(a.role) : null;
        if (pick.firstChild && pick.replaceChild && def) pick.replaceChild(U.thumb(def, 28), pick.firstChild);
        if (pick.lastChild && pick.lastChild.nodeType === 3) pick.lastChild.textContent = lost ? '(지워진 그림 → 기본 그림)' : '(기본 그림)';
      }
      box.appendChild(h('div', { className: 'bar', title: a.note, style: 'margin:2px 0' },
        h('span', { style: 'display:inline-block;width:150px;font-size:11px;color:' + (lost ? 'var(--bad)' : 'var(--dim)') }, a.name + '  ' + a.w + '×' + a.h + (a.n > 1 ? ' · ' + a.n + '장면' : '')),
        pick, cur ? U.btn('✎', () => { ed.sel.sprite = cur.id; ed.sel.frame = 0; ed.tab = 'art'; ed.render(); }, 'mini', '픽셀아트 탭에서 이 그림 고치기') : '',
        h('span', { className: 'hint', style: 'font-size:10px' }, a.note)));
    });
    box.appendChild(h('div', { className: 'hint', style: 'margin-top:8px' }, '크기는 기본 그림과 달라도 됩니다(64×64 까지). 구슬·보석은 장면 1 = 남았을 때, 장면 2 = 0 일 때입니다. 숫자와 글자는 그림 위에 얹힙니다.\n판·단추의 틀은 크기가 제각각이라 그림이 아니라 "화면 색"(판·강조)에서 만들어집니다.'));
    return box;
  }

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
      // 어디서 시작하나는 한 곳에서만 정한다: 맵 게임 = 맵 이벤트 탭의 "시작 맵으로", 카드 게임 = 대전·진행 탭의 진행. 여기서는 지금 값만 보여 주고 그 화면으로 건너간다
      const startName = S.mode === 'card' ? ((CE.byId(P.runs, S.startRun) || P.runs[0] || {}).name || '(진행 없음)') : ((CE.byId(P.maps, S.startMap) || {}).name || '(정하지 않음)');
      f.appendChild(U.row('시작', h('b', null, (S.mode === 'card' ? '진행: ' : '맵: ') + startName), U.btn('바꾸기', () => { if (S.mode === 'card') { CE.duelView.sub = 'run'; ed.tab = 'duels'; } else { if (CE.byId(P.maps, S.startMap)) ed.sel.map = S.startMap; ed.tab = 'events'; } ed.render(); }, 'mini', S.mode === 'card' ? '대전·진행 탭에서 시작 진행을 고릅니다' : '맵 이벤트 탭에서 맵을 고르고 "시작 맵으로"를 누릅니다'),
        h('span', { className: 'lbl' }, '주인공'), U.sel(S, 'playerChar', P.chars.filter(c => c.side === 'player').map(c => [c.id, c.name])), h('span', { className: 'hint' }, '주인공 진영이 둘 이상이면 캐릭터 선택 화면에서 고릅니다')));
      f.appendChild(U.row('손패 장수', U.num(S, 'handSize', { min: 1, max: 8 }), h('span', { className: 'lbl' }, '시작 금'), U.num(S, 'startGold', { min: 0 })));
      f.appendChild(U.row('덱 장수', '최소', U.num(S, 'deckMin', { min: 1, max: 60 }), '최대', U.num(S, 'deckMax', { min: 1, max: 99 })));
      f.appendChild(U.row('강화 비용', U.num(S, 'upgradeCost', { min: 0 }), h('span', { className: 'hint' }, '금 × (지금 단계 + 1). 진화는 금 × (최대 단계 + 2)')));
      f.appendChild(U.row('상점에 팔 때', '아이템 ', U.num(S, 'sellRate', { min: 1, max: 200 }), '% (기본 가격의)  카드 ', U.num(S, 'cardSell', { min: 0, max: 999, ph: '8' }), h('span', { className: 'hint' }, '금 × 등급 순서 (+강화 단계 × 5). 상점마다 따로 정할 수도 있음')));
      f.appendChild(U.row('인챈트 칸', U.num(S, 'enchantSlots', { min: 0, max: 12 }), h('span', { className: 'hint' }, '카드 한 장에 겹칠 수 있는 인챈트 수. 0이면 제한 없음')));
      f.appendChild(U.row('소환수 한도', U.num(S, 'maxSummons', { min: 1, max: 12 }), h('span', { className: 'hint' }, '한쪽 편이 동시에 둘 수 있는 소환수')));
      f.appendChild(h('h3', null, '전투 규칙'));
      f.appendChild(U.row('다시 뽑기', U.num(S, 'redraws', { min: 0, max: 9 }), h('span', { className: 'hint' }, '전투마다 손패를 통째로 다시 뽑을 수 있는 횟수')));
      f.appendChild(U.row('전투 중 아이템', U.num(S, 'battleItems', { min: 0, max: 9 }), h('span', { className: 'hint' }, '한 턴에 쓸 수 있는 아이템 수. 0이면 전투 중 사용 금지')));
      f.appendChild(U.row('높이 보너스', U.num(S, 'heightBonus', { min: 0, max: 20 }), h('span', { className: 'hint' }, '더 높은 층에서 때리면 피해 +이만큼. 0이면 없음')));
      f.appendChild(U.row('추락 피해', U.num(S, 'fallDamage', { min: 0, max: 50 }), h('span', { className: 'hint' }, '밀려서 2층 이상 아래로 떨어지면 층마다 이만큼. 0이면 없음')));
      f.appendChild(U.row('덫 발견 거리', U.num(S, 'detectRange', { min: 0, max: 6 }), h('span', { className: 'hint' }, '숨겨진 덫이 이 거리 안에 들면 보임')));
      f.appendChild(U.row('설치 카드', U.chk(S, 'consumeStructs', '소모품 — 설치물에 붙어 있다가 회수해야 돌아온다', { def: true }), h('span', { className: 'lbl' }, '회수 확률'), U.num(S, 'recoverBase', { min: 0, max: 100, blank: true, ph: '50' }), '% + 민첩 1점마다 10%'));
      f.appendChild(U.row('자동 전투', U.chk(S, 'autoBattle', '처음부터 쓸 수 있다 (끄면 "자동 전투를 연다"가 켜진 아이템·아티팩트를 얻어야 열림)')));
      f.appendChild(U.row('전투 범위', U.num(S, 'battleRange', { min: 2, max: 20, blank: true, ph: '6' }), h('span', { className: 'hint' }, '전투가 시작될 때 이 칸 수 안의 적만 싸움에 낀다 (멀리 있는 적은 다가오면 합류)')));
      f.appendChild(U.row('속성 배율', '강할 때 ×', U.num(S, 'elemStrong', { min: 1, max: 5, step: 0.1 }), '약할 때 ×', U.num(S, 'elemWeak', { min: 0, max: 1, step: 0.1 })));
      // 한 칸의 크기 (runtime/core.js 의 CE.setTile)
      f.appendChild(h('h3', null, '크기 (맵의 한 칸 · 캐릭터)'));
      const TL = S.tile = Object.assign({ w: 16, h: 16, zoom: 2 }, S.tile || {}), was = { w: TL.w, h: TL.h };
      const tileAft = { after: () => { if (!S.unitKeep) S.unitPx = TL.w; CE.setTile(P); restart(); }, attrs: { style: 'width:60px' } };
      f.appendChild(U.row('칸 그림', U.num(TL, 'w', Object.assign({ min: 4, max: 256 }, tileAft)), '×', U.num(TL, 'h', Object.assign({ min: 4, max: 256 }, tileAft)), '픽셀',
        h('span', { className: 'lbl' }, '화면 배율'), U.num(TL, 'zoom', Object.assign({ min: 0.125, max: 8, step: 0.125 }, tileAft)), h('span', { className: 'hint' }, '= 화면에서 ' + Math.round(TL.w * TL.zoom) + '×' + Math.round(TL.h * TL.zoom) + ' (게임 화면은 640×360)')));
      f.appendChild(h('div', { className: 'bar' }, [[16, 16], [16, 10], [20, 20], [15, 15], [24, 24], [32, 32]].map(n => U.btn(n[0] + '×' + n[1], () => { TL.w = n[0]; TL.h = n[1]; tileAft.after(); ed.touch(); ed.render(); }, 'mini' + (TL.w === n[0] && TL.h === n[1] ? ' on' : ''))),
        U.btn('타일 그림을 이 크기로 늘이기/줄이기', async () => {
          const list = P.sprites.filter(s => s.cat === 'tile' && (s.w !== TL.w || s.h !== TL.h));
          if (!list.length) return U.status('크기가 다른 타일 그림이 없습니다', 'ok');
          if (!await U.sure('타일 그림 ' + list.length + '장을 ' + TL.w + '×' + TL.h + ' 로 늘이거나 줄일까요? (점을 가장 가까운 점으로 옮기는 방식이라 모양이 조금 거칠어질 수 있습니다. 되돌리기 가능)')) return;
          const fit = (px, w0, h0) => { const o = []; for (let y = 0; y < TL.h; y++) for (let x = 0; x < TL.w; x++) o.push(px[Math.min(h0 - 1, Math.floor(y * h0 / TL.h)) * w0 + Math.min(w0 - 1, Math.floor(x * w0 / TL.w))] || 0); return o; };
          list.forEach(s => { if (s.img) return; const w0 = s.w, h0 = s.h; s.px = fit(s.px, w0, h0); if (s.frames) s.frames = s.frames.map(fr => fit(fr, w0, h0)); s.w = TL.w; s.h = TL.h; CE.invalidateSprite(s); });
          ed.touch(); ed.render(); U.status('타일 그림 ' + list.length + '장의 크기를 바꿨습니다', 'ok');
        }, 'mini', '칸 크기를 바꾼 뒤, 이미 그려 둔 타일 그림을 새 크기에 맞춥니다')));
      f.appendChild(h('div', { className: 'hint' }, '한 칸에 들어가는 그림의 픽셀 수입니다. 가로·세로를 따로 정할 수 있고(예: 16×10), 나중에 20·15 등으로 바꿔도 맵·전투·에디터가 그 크기로 다시 계산됩니다. 타일 그림이 칸보다 세로로 길면 위로 솟아 보이고, 캐릭터는 그림 크기 그대로(예: 16×40 = 1:2.5) 발을 칸 바닥에 맞춰 섭니다. 칸 크기를 바꾸면 "캐릭터 기준" 픽셀도 칸 가로에 맞춰집니다.'));
      void was;
      // 적 공격 예고 · 이동 규칙 (runtime/battle.js 의 settings.telegraph)
      f.appendChild(U.row('캐릭터 기준', '맵의 한 칸 = 캐릭터 그림', U.num(S, 'unitPx', { min: 4, max: 128 }), '픽셀', h('span', { className: 'hint' }, '캐릭터마다 따로 정할 수도 있습니다 (캐릭터 탭 → 그림 → 크기)')));
      f.appendChild(h('h3', null, '적 공격 예고 · 이동 규칙'));
      const TGS = S.telegraph = Object.assign({ on: true, stages: 3, move: 'tick', foeEvery: 1 }, S.telegraph || {});
      f.appendChild(U.row('공격 예고', U.chk(TGS, 'on', '적의 공격을 맞을 칸에 붉은 테두리로 미리 보여 준다'), h('span', { className: 'lbl' }, '단계'), U.num(TGS, 'stages', { min: 2, max: 6 }), h('span', { className: 'hint' }, '3이면 연한 붉은색 → 짙은 붉은색 → 3단계에서 타격 (예고하고 2턴 뒤)')));
      f.appendChild(U.row('머리 위 예고', U.chk(S, 'showIntent', '적 머리 위에 다음 행동을 보여 준다', { def: true })));
      f.appendChild(U.row('이동 규칙', U.sel(TGS, 'move', [['tick', '걸음마다 — 한 칸 걷기·카드 한 장·기다리기마다 적도 한 번씩 행동 (걸으면 행동력 +1)'], ['only', '이동도 한 턴 — 이동과 카드 중 하나만 (이동하면 턴이 끝남)'], ['end', '카드를 쓴 뒤 이동할 수 있지만, 이동하면 턴이 끝남'], ['free', '자유롭게 (이동하고 카드도 씀)']])));
      f.appendChild(U.row('적의 빠르기', U.num(TGS, 'foeEvery', { min: 1, max: 5 }), h('span', { className: 'hint' }, '"걸음마다" 규칙에서 적이 내 행동 몇 번마다 한 번 움직이나 (1 = 매번, 2 = 두 번에 한 번)')));
      // 스탯 (레벨업 때 나눠 주는 점수)
      f.appendChild(h('h3', null, '스탯 · 정신력'));
      const STS = S.stats = Object.assign({ on: true, points: 2, str: 1, agi: 2, ap: 1, mind: 2, mindBase: 3 }, S.stats || {});
      f.appendChild(U.row('스탯', U.chk(STS, 'on', '레벨이 오르면 스탯 점수를 준다'), h('span', { className: 'lbl' }, '레벨당'), U.num(STS, 'points', { min: 0, max: 10 }), '점'));
      f.appendChild(U.row('1점의 효과', '힘 = 피해 +', U.num(STS, 'str', { min: 0, max: 10, attrs: { style: 'width:52px' } }), ' · 민첩', U.num(STS, 'agi', { min: 1, max: 10, attrs: { style: 'width:52px' } }), '점마다 이동 +1칸 · 행동력 = 최대 +', U.num(STS, 'ap', { min: 0, max: 5, attrs: { style: 'width:52px' } })));
      f.appendChild(U.row('정신력', '기본', U.num(STS, 'mindBase', { min: 0, max: 30, attrs: { style: 'width:52px' } }), ' · 1점마다 최대 +', U.num(STS, 'mind', { min: 0, max: 10, attrs: { style: 'width:52px' } }), h('span', { className: 'hint' }, '카드의 "정신력 소모"에 쓰인다. 전투가 끝나도 채워지지 않고, 회복 방식은 주인공의 성격(캐릭터 탭)에 따른다')));
      f.appendChild(h('div', { className: 'hint' }, '예고된 칸은 그 사이에 벗어나면 맞지 않습니다. 적을 기절시키면 예고한 공격이 끊깁니다. 카드마다 "예고 단계"를 따로 줄 수 있습니다(카드 탭).'));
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
      // 방 방식 전투 (runtime/rooms.js) · 화면 선명도
      f.appendChild(h('h3', null, '탐험 모드 · 전투 모드'));
      f.appendChild(U.row('모드 전환', U.chk(S, 'modes', '전투 중 탐험 모드로 바꿀 수 있다 (카드를 못 쓰는 대신 기믹·문을 쓸 수 있음)', { def: true, after: () => ed.render() })));
      if (S.modes !== false) f.appendChild(U.row('전환 벌칙', '탐험 모드로 바꾸면', U.num(S, 'modeLock', { min: 0, max: 99 }), '턴 동안 전투 모드로 못 돌아온다', h('span', { className: 'lbl' }, '탐험 모드 이동'), '+', U.num(S, 'exploreMove', { min: 0, max: 9 }), '칸'));
      f.appendChild(h('h3', null, '화면 (색 · 창 · 선명도)'));
      f.appendChild(U.row('화면 색', '판', U.col(S, 'panelColor', o), '강조', U.col(S, 'accentColor', o)));
      f.appendChild(U.row('게임 창', U.num(S, 'winW', { min: 640, max: 3840, step: 10, ph: '1280' }), '×', U.num(S, 'winH', { min: 360, max: 2160, step: 10, ph: '720' }), U.chk(S, 'fullscreen', '전체 화면으로 시작'), U.chk(S, 'pixelPerfect', '정수 배율만 (픽셀 또렷하게)')));
      f.appendChild(U.row('그림 방식', U.sel(S, 'smooth', [['', '픽셀 그대로 (도트 그림)'], ['1', '부드럽게 (고해상도 일러스트)']], { after: () => restart() }), h('span', { className: 'hint' }, '가져온 그림(에셋)을 늘이거나 줄일 때의 기본값. 에셋 탭에서 그림마다 따로 정할 수 있어 도트와 일러스트를 섞어 쓸 수 있습니다. 직접 찍은 픽셀아트는 늘 픽셀 그대로입니다')));
      f.appendChild(U.row('화면 선명도', U.sel(S, 'hires', [[1, '1배 (640×360, 예전 방식)'], [2, '2배 (1280×720)'], [3, '3배 (1920×1080) — 권장'], [4, '4배 (2560×1440)']], { num: true, after: () => restart() }), h('span', { className: 'hint' }, '기울어진 카드·작은 글씨가 뭉개지지 않게 속 해상도를 올립니다')));
      if (CE.fxForm) f.appendChild(CE.fxForm(S, restart)); // 연출: 타격 정지·흔들림·조각 (editor/fx.js)
      f.appendChild(uiArtBox(P, restart)); // 게임 화면 그림: 아이콘·구슬·더미 상자 (runtime/skin.js) — 여기 한 곳에서만 잇는다
      // 한 가지는 한 화면에서만 고친다: 카드 손맛은 카드 탭 "카드 크기·화면", 대화 기본값은 대화 탭, 배경음은 소리 탭으로 옮겼다
      f.appendChild(h('h3', null, '다른 탭으로 옮긴 설정'));
      f.appendChild(h('div', { className: 'bar' }, U.btn('카드 손맛 → 카드 탭 "카드 크기·화면"', () => CE.cardSubView('size'), 'mini'), U.btn('대화 연출 기본값 → 대화 탭', () => { ed.tab = 'dialogs'; ed.render(); }, 'mini'), U.btn('배경음 (제목·탐험·전투) → 소리 탭', () => { ed.tab = 'sound'; ed.render(); }, 'mini'), U.btn('카드 대전 규칙 → 대전·진행 탭', () => { ed.tab = 'duels'; ed.render(); }, 'mini')));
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
    ['draw(1)', '카드 뽑기'], ['gainEnergy(1)', '행동력 얻기'], ["giveCard('카드id')", '카드 얻기'], ["card('카드id')", '카드 정의 찾기'],
    ["enchant(카드, 'en_fire')", '카드에 인챈트 붙이기'], ['upgrade(카드)', '카드 강화 +1'], ["summon('ch_spirit', x, y)", '소환수 부르기'], ["placeTrap('tr_spike', x, y, 5)", '설치물(덫·포탑 등) 놓기'], ["telegraph({ cells: [[x, y]], dmg: 5, stages: 3 })", '화면 밖 공격: 칸을 예고한 뒤 타격'],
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
