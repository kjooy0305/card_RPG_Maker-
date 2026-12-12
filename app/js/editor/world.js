/* 캐릭터 탭(주인공·아군·적·소환수), 맵 탭(바닥·장식·지붕 3겹, 높이, 오브젝트, 이벤트, 되돌리기, 영역 복사) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };
  const SIDES = [['player', '주인공'], ['ally', '아군'], ['enemy', '적'], ['summon', '소환수']];
  const V = CE.VIEW, HS = CE.VIEW.HS; // 칸 크기 V.TW × V.TH 는 설정(settings.tile)에 따라 바뀐다

  /* ---------- 캐릭터 ---------- */
  ed.tabs.chars = {
    label: '캐릭터',
    render(main, P) {
      const cur = CE.byId(P.chars, ed.sel.char) || P.chars[0];
      if (cur) ed.sel.char = cur.id;
      const list = h('div', { className: 'col list' });
      SIDES.forEach(([side, label]) => {
        const mine = P.chars.filter(c => c.side === side);
        list.appendChild(U.group(label, mine.length, () => {
          const c = { id: CE.uid('ch'), name: '새 ' + label, side, sprite: '', hp: side === 'player' ? 30 : 10, move: side === 'player' ? 3 : 2, energy: side === 'player' ? 3 : 1, aggro: 4, ai: 'rush', gold: side === 'enemy' ? 5 : 0, exp: side === 'enemy' ? 5 : 0, life: side === 'summon' ? 3 : 0, deck: [], passives: [], phases: [] };
          P.chars.push(c); ed.sel.char = c.id; ed.touch(); ed.render();
        }, mine.map(c => U.item(cur === c, () => { ed.sel.char = c.id; ed.render(); }, U.thumb(CE.byId(P.sprites, c.sprite), 24), c.name, h('span', { className: 'sub' }, 'HP ' + c.hp)))));
      });
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '소환수는 카드 효과 "소환"으로 불러냅니다. 부른 쪽의 편이 되어 스스로 싸우고, 전투가 끝나면 사라집니다.'));
      main.appendChild(list);
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '캐릭터가 없습니다.')));
      const f = h('div', { className: 'col form' });
      f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '캐릭터 편집'), h('span', { className: 'grow' }),
        U.btn('복제', () => { const n = JSON.parse(JSON.stringify(cur)); n.id = CE.uid('ch'); n.name += ' 복사'; P.chars.push(n); ed.sel.char = n.id; ed.touch(); ed.render(); }),
        U.btn('삭제', async () => {
          if (!await U.sure('"' + cur.name + '" 캐릭터를 지울까요? 맵에 놓인 것도 함께 사라집니다.')) return;
          P.chars.splice(P.chars.indexOf(cur), 1); P.maps.forEach(m => { m.objects = m.objects.filter(o => o.char !== cur.id); });
          ed.sel.char = null; ed.touch(); ed.render();
        }, 'bad')));
      f.appendChild(U.row('이름', U.txt(cur, 'name', { attrs: nameDone })));
      f.appendChild(U.row('진영', U.sel(cur, 'side', SIDES, { after: () => ed.render() })));
      const rng = (k, o) => ['~', U.num(cur, k + 'Max', Object.assign({ blank: true, ph: '고정', attrs: { style: 'width:56px', title: '비워 두면 앞의 값으로 고정. 넣으면 앞의 값부터 이 값 사이에서 마리마다 다르게 정해집니다' } }, o))]; // 스탯 범위의 "최대" 칸
      f.appendChild(U.row('체력', U.num(cur, 'hp', { min: 1, attrs: nameDone }), cur.side !== 'player' ? rng('hp', { min: 1 }) : '', h('span', { className: 'lbl' }, '턴당 이동'), U.num(cur, 'move', { min: 0, max: 12 }),
        h('span', { className: 'lbl' }, '턴당 행동력'), U.num(cur, 'energy', { min: 0, max: 10 })));
      if (cur.side === 'enemy') f.appendChild(U.row('인식 거리', U.num(cur, 'aggro', { min: 1, max: 20 }), h('span', { className: 'lbl' }, '쓰러뜨리면 금'), U.num(cur, 'gold', { min: 0 }), rng('gold', { min: 0 }), h('span', { className: 'lbl' }, '경험치'), U.num(cur, 'exp', { min: 0 }), rng('exp', { min: 0 })));
      if (cur.side !== 'player') {
        f.appendChild(U.row('추가 피해', U.num(cur, 'atk', { min: -20, max: 99 }), rng('atk', { min: -20, max: 99 }), h('span', { className: 'lbl' }, '턴 시작 방어'), U.num(cur, 'guard', { min: 0, max: 99 }), rng('guard', { min: 0, max: 99 })));
        f.appendChild(h('div', { className: 'hint' }, '스탯 범위: "~" 뒤 칸에 더 큰 수를 넣으면 그 사이에서 마리마다 다르게 정해집니다 (예: 체력 8 ~ 12). 비워 두면 고정입니다. 추가 피해는 이 캐릭터가 주는 모든 카드 피해에 더해집니다.'));
      }
      if (cur.side === 'enemy') f.appendChild(U.row('의지', U.num(cur, 'will', { min: 0 }), h('span', { className: 'lbl' }, '0 = 최대 체력의 60%'), U.chk(cur, 'noCharm', '유혹·매수가 통하지 않는다'), h('span', { className: 'lbl' }, '(전투 방식 "유혹"에서만 쓰인다)')));
      if (cur.side === 'enemy') f.appendChild(U.row('탐험 중', U.sel(cur, 'roam', Object.entries(CE.ROAM_NAMES)), U.chk(cur, 'relicDrop', '쓰러뜨리면 아티팩트 셋 중 하나를 고른다 (보스·정예용)')));
      if (P.elements.length) f.appendChild(U.row('속성', U.pick(cur, 'element', P.elements), h('span', { className: 'hint' }, '이 캐릭터가 쓰는 카드의 기본 속성이자, 맞을 때의 상성')));
      if (cur.side !== 'player') f.appendChild(U.row('행동 방식', U.sel(cur, 'ai', Object.entries(CE.AI_NAMES))));
      if (cur.side === 'ally') f.appendChild(U.row('동료', U.chk(cur, 'follow', '주인공이 옆에 오면 동료가 되어 따라다닌다 (맵을 옮겨도 함께)')));
      if (cur.side === 'summon') f.appendChild(U.row('머무는 턴', U.num(cur, 'life', { min: 0, max: 99 }), h('span', { className: 'hint' }, '0이면 전투가 끝날 때까지. 카드의 소환 수치가 있으면 그 값이 우선')));
      if (cur.side === 'ally' || cur.side === 'summon') { // 동료의 싸움 방식: 평소에는 일반 공격만, 주인공이 카드를 쓰는 순간 연계 스킬
        const cs = P.cards.map(c => [c.id, c.name]);
        f.appendChild(h('h3', null, '동료 연계 (주인공이 카드를 쓰면 스킬로 거든다)'));
        f.appendChild(U.row('일반 공격', U.sel(cur, 'basic', [['', '(쓰는 카드 중에서 알아서)']].concat(cs)), h('span', { className: 'hint' }, '자기 차례에 쓰는 카드')));
        f.appendChild(U.row('연계 스킬', U.sel(cur, 'skill', [['', '(없음)']].concat(cs), { after: () => ed.render() }), h('span', { className: 'hint' }, '주인공이 카드를 쓴 직후 이어서 쓰는 카드')));
        if (cur.skill) f.appendChild(U.row('언제', U.sel(cur, 'skillOn', [['', '어떤 카드든']].concat(Object.entries(CE.TYPE_NAMES).map(t => [t[0], t[1] + ' 카드를 쓸 때']))), h('span', { className: 'lbl' }, '한 턴에'), U.num(cur, 'skillPer', { min: 1, max: 9, blank: true, ph: '1' }), '번까지'));
        f.appendChild(h('div', { className: 'hint' }, '연계 스킬은 동료의 차례를 기다리지 않고, 주인공이 카드를 낸 바로 그 순간에 지금 서 있는 자리에서 나갑니다 (맞힐 상대가 범위 안에 있을 때만). 연계 스킬로 고른 카드는 평소 차례에는 쓰지 않습니다.'));
      }
      f.appendChild(h('h3', null, '그림'));
      f.appendChild(U.row('서 있을 때', U.spritePick(cur, 'sprite', { cat: 'char' })));
      f.appendChild(U.row('크기', '한 칸 =', U.num(cur, 'unit', { min: 4, max: 128, blank: true, ph: String(P.settings.unitPx || 16), attrs: { style: 'width:56px', title: '맵의 한 칸이 이 그림의 몇 픽셀인가. 16이면 16픽셀이 한 칸(화면에서 2배). 그림을 24·32로 늘려도 이 값이 같으면 픽셀 크기는 그대로이고 그만큼 키가 커집니다' } }), '픽셀',
        h('span', { className: 'lbl' }, '배율'), U.num(cur, 'scale', { min: 0.25, max: 6, step: 0.25, blank: true, ph: '1', attrs: { style: 'width:56px', title: '1.5 = 한 칸 반 크기. 픽셀 비율은 그대로 커집니다' } }),
        h('span', { className: 'lbl' }, '발밑 여백'), U.num(cur, 'foot', { min: 0, max: 64, blank: true, ph: '0', attrs: { style: 'width:48px', title: '그림 맨 아래에 비워 둔 줄 수. 그만큼 내려서 발이 바닥에 닿게 합니다' } })));
      f.appendChild(h('div', { className: 'hint' }, '바닥(칸의 아랫변)에 발을 맞추고 위로 자랍니다. 그림을 아래·위로 늘려도 캐릭터가 작아지지 않고, 한 칸을 넘는 크기(예: 16×24 = 한 칸 반)도 픽셀 비율 그대로 나옵니다. 오른쪽 "모습"의 흰 줄이 바닥, 점선이 한 칸입니다.'));
      f.appendChild(U.row('걸을 때', U.spritePick(cur, 'walkSprite', { cat: 'char' }), h('span', { className: 'hint' }, '여러 장면짜리 그림. 비우면 통통 튀며 이동')));
      f.appendChild(U.row('공격할 때', U.spritePick(cur, 'attackSprite', { cat: 'char' }), h('span', { className: 'hint' }, '공격 카드를 쓸 때 한 번 재생 (예: 검 휘두르기 3장면)')));
      f.appendChild(U.row('뒷모습', U.spritePick(cur, 'spriteBack', { cat: 'char' }), h('span', { className: 'lbl' }, '뒷모습 걷기'), U.spritePick(cur, 'walkBack', { cat: 'char' }), h('span', { className: 'hint' }, '위쪽을 볼 때. 비우면 앞모습을 씀 (왼쪽은 자동으로 뒤집음)')));
      f.appendChild(U.row('대화할 때', U.spritePick(cur, 'portrait', { cat: 'portrait' }), h('span', { className: 'hint' }, '대화 화면에 크게 나오는 인물 그림. 비우면 서 있을 때 그림을 키워서 씁니다')));
      // 패시브: 전투가 시작될 때 처음부터 걸려 있는 기믹
      if (CE.heroForm && cur.side === 'player') f.appendChild(CE.heroForm(cur)); // 주인공의 성격: 정신력이 차고 줄어드는 방식 (editor/misc.js)
      if (CE.bossForm && cur.side === 'enemy') f.appendChild(CE.bossForm(cur)); // 보스 기믹: 번지는 픽셀·웜 (editor/misc.js)
      f.appendChild(h('h3', null, '패시브 기믹 (전투 시작부터 걸려 있음)'));
      cur.passives.forEach((ps, i) => f.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.pick(ps, 'status', P.statuses), ' 수치 ', U.num(ps, 'n', { min: 1 }), U.btn('✕', () => { cur.passives.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      f.appendChild(U.btn('+ 패시브', () => { if (!P.statuses.length) return; cur.passives.push({ status: P.statuses[0].id, n: 1 }); ed.touch(); ed.render(); }, 'mini'));
      f.appendChild(h('div', { className: 'hint' }, '예: 소환수에게 "쓰러질 때 주변에 피해" 기믹, 보스에게 "피해를 받을 때 반격" 기믹. 사라지지 않게 하려면 그 기믹의 "사라지기"를 "전투가 끝날 때까지"로 두세요.'));
      if (cur.side === 'enemy') {
        f.appendChild(h('h3', null, '단계 (체력이 줄면 달라지는 보스 패턴)'));
        cur.phases.forEach((ph, i) => {
          ph.deck = ph.deck || [];
          f.appendChild(h('div', { className: 'page' }, h('div', { className: 'bar' }, '체력이 ', U.num(ph, 'at', { min: 1, max: 99 }), '% 아래로 내려가면', h('span', { className: 'grow' }), U.btn('단계 삭제', () => { cur.phases.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad')),
            U.row('알림 글', U.txt(ph, 'text', { ph: cur.name + '의 기세가 변했다!' })),
            U.row('기믹 얻기', U.pick(ph, 'status', P.statuses), U.num(ph, 'n', { min: 1 }), h('span', { className: 'lbl' }, '체력 회복'), U.num(ph, 'heal', { min: 0 })),
            U.row('행동 방식', U.sel(ph, 'ai', [['', '(그대로)']].concat(Object.entries(CE.AI_NAMES))), h('span', { className: 'lbl' }, '부하 소환'), U.pick(ph, 'summon', P.chars.filter(c => c.side !== 'player'))),
            U.row('카드 바꾸기', ph.deck.map((d, j) => [U.sel(d, 'card', P.cards.map(c => [c.id, c.name])), U.btn('✕', () => { ph.deck.splice(j, 1); ed.touch(); ed.render(); }, 'mini bad')]), U.btn('+ 카드', () => { if (P.cards[0]) { ph.deck.push({ card: P.cards[0].id, n: 1 }); ed.touch(); ed.render(); } }, 'mini'), h('span', { className: 'hint' }, ph.deck.length ? '' : '비워 두면 쓰던 카드 그대로'))));
        });
        f.appendChild(U.btn('+ 단계', () => { cur.phases.push({ at: 50, text: '', status: '', n: 1, heal: 0, ai: '', summon: '', deck: [] }); ed.touch(); ed.render(); }, 'mini'));
      }
      if (cur.side === 'player') { // 캐릭터마다 고유한 카드 규칙 (비우면 화면·설정 탭의 값)
        const S0 = P.settings, bl = (k, mn, mx) => U.num(cur, k, { min: mn, max: mx, blank: true, ph: S0[k] != null ? '설정값 ' + S0[k] : '기본' });
        cur.opening = cur.opening || []; cur.pool = cur.pool || [];
        f.appendChild(h('h3', null, '카드 규칙 (이 캐릭터만의 값)'));
        f.appendChild(U.row('손패', '턴마다', bl('handSize', 1, 10), '장까지 채움 · 손에 최대', bl('handMax', 1, 12), '장'));
        f.appendChild(U.row('덱 장수', '최소', bl('deckMin', 1, 60), '최대', bl('deckMax', 1, 99), h('span', { className: 'hint' }, '비우면 게임 설정값. 손 최대를 비우면 10장')));
        f.appendChild(U.row('손이 가득 차면', U.sel(cur, 'handOver', [['', '더 뽑지 못한다'], ['discard', '넘친 카드는 버린 더미로 간다']]), h('span', { className: 'lbl' }, '시작 금'), bl('startGold', 0, 9999)));
        f.appendChild(U.row('소개 글', U.txt(cur, 'desc', { ph: '캐릭터 선택 화면에 나오는 한두 줄 소개' })));
        if (cur.side === 'player') f.appendChild(U.row('캐릭터 선택', U.chk(cur, 'noPick', '선택 화면에 내놓지 않는다 (아직 열리지 않은 캐릭터)'), U.btn('선택 화면 보기', () => ed.play('skip', 'pick'), 'mini', '캐릭터 선택 화면을 바로 띄웁니다')));
        f.appendChild(U.row('나오는 순서', U.sel(cur, 'drawRule', [['', '섞어서 무작위로'], ['order', '덱에 넣어 둔 순서대로 (동선을 직접 짠다)'], ['cost', '코스트가 싼 카드부터']], { after: () => { if (!cur.drawRule) delete cur.drawRule; ed.render(); } })));
        if (cur.drawRule === 'order') f.appendChild(h('div', { className: 'hint' }, '아래 "시작 덱"의 위에서부터 차례로 나옵니다 (▲ 로 순서를 바꿉니다). 다 쓰면 버린 순서 그대로 다시 돕니다. 새로 얻은 카드는 맨 뒤에 붙습니다.'));
        const mine = cur.deck.map(d => CE.byId(P.cards, d.card)).filter(Boolean).map(c => [c.id, c.name]);
        f.appendChild(U.row('첫 손패', cur.opening.map((id, j) => [h('select', { onchange: (e) => { cur.opening[j] = e.target.value; ed.touch(); } }, mine.map(m => h('option', { value: m[0], selected: m[0] === id }, m[1]))), U.btn('✕', () => { cur.opening.splice(j, 1); ed.touch(); ed.render(); }, 'mini bad')]),
          U.btn('+ 카드', () => { if (mine[0]) { cur.opening.push(mine[0][0]); ed.touch(); ed.render(); } }, 'mini'), h('span', { className: 'hint' }, cur.opening.length ? '' : '전투 첫 턴에 반드시 손에 들어올 카드 (덱에 있는 카드 중에서)')));
        f.appendChild(h('h3', null, '나올 카드 목록 ', h('span', { className: 'hint' }, cur.pool.length ? cur.pool.length + '장 고름' : '고르지 않으면 모든 보상 카드')));
        f.appendChild(h('div', { className: 'hint' }, '이 캐릭터로 플레이할 때 전투 보상과 카드 팩에서 나올 수 있는 카드입니다. 캐릭터마다 다른 카드 풀을 줄 때 씁니다.'));
        const pg = h('div', { style: 'display:flex;flex-wrap:wrap;gap:2px 12px' });
        P.rarities.forEach(r => P.cards.filter(c => c.rarity === r.id).forEach(c => pg.appendChild(h('label', { className: 'chk', style: 'color:' + r.color }, h('input', { type: 'checkbox', checked: cur.pool.includes(c.id), onchange: (e) => {
          const i = cur.pool.indexOf(c.id); if (e.target.checked && i < 0) cur.pool.push(c.id); else if (!e.target.checked && i >= 0) cur.pool.splice(i, 1); ed.touch(); } }), c.name))));
        f.appendChild(pg);
        f.appendChild(h('div', { className: 'bar' }, U.btn('덱의 카드 모두 넣기', () => { cur.deck.forEach(d => { if (CE.byId(P.cards, d.card) && !cur.pool.includes(d.card)) cur.pool.push(d.card); }); ed.touch(); ed.render(); }, 'mini'),
          U.btn('모두 고르기', () => { cur.pool = P.cards.filter(c => c.reward !== false).map(c => c.id); ed.touch(); ed.render(); }, 'mini'), U.btn('비우기', () => { cur.pool = []; ed.touch(); ed.render(); }, 'mini')));
      }
      if (cur.side !== 'player') {
        cur.rules = cur.rules || [];
        f.appendChild(h('h3', null, '행동 규칙 (이럴 때 → 이렇게)'));
        f.appendChild(h('div', { className: 'hint' }, '턴마다 위에서부터 보아 처음 맞는 규칙 하나를 따릅니다. 맞는 규칙이 없으면 위의 "행동 방식"대로 움직입니다. "이 카드를 쓴다"는 행동력이 모자라면 건너뜁니다. 대사는 그 규칙을 따를 때 머리 위에 뜹니다.'));
        cur.rules.forEach((r, i) => {
          const NEED_N = ['hpLE', 'hpGE', 'distLE', 'distGE', 'every', 'roundEQ', 'roundGE', 'alliesLE', 'foeHpLE', 'chance'];
          const row = h('div', { className: 'bar', style: 'margin-bottom:3px' }, (i + 1) + '. ', U.sel(r, 'if', CE.RULE_IFS, { after: () => ed.render() }));
          if (NEED_N.includes(r.if)) row.append(U.num(r, 'n', { min: 0, max: 999, attrs: { style: 'width:52px' } }));
          if (r.if === 'status' || r.if === 'foeStatus') row.append(U.pick(r, 'k', P.statuses));
          row.append(' → ', U.sel(r, 'do', CE.RULE_DOS, { after: () => ed.render() }));
          if (r.do === 'card') row.append(U.pick(r, 'card', P.cards));
          if (r.do === 'ai') row.append(U.sel(r, 'ai', Object.entries(CE.AI_NAMES)));
          row.append(U.txt(r, 'text', { ph: '대사 (없어도 됨)', cls: ' ', attrs: { style: 'width:120px' } }),
            U.btn('▲', () => { if (i) { cur.rules.splice(i - 1, 0, cur.rules.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini'), U.btn('✕', () => { cur.rules.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'));
          f.appendChild(row);
        });
        f.appendChild(U.btn('+ 규칙', () => { cur.rules.push({ if: 'hpLE', n: 50, k: '', do: 'ai', card: '', ai: 'flee', text: '' }); ed.touch(); ed.render(); }, 'mini'));
      }
      f.appendChild(h('h3', null, cur.side === 'player' ? '시작 덱' : '쓰는 카드'));
      f.appendChild(h('div', { className: 'hint' }, cur.side === 'player' ? '전투에서 이 덱에서 손패를 뽑습니다. 나오는 순서는 위 "카드 규칙"에서 정합니다.' : '행동력이 되는 만큼, 가장 효과가 큰 카드를 골라 씁니다. 다음에 쓸 카드는 전투 중 머리 위에 미리 보입니다.'));
      const t = h('table', { className: 't', style: 'width:auto' });
      cur.deck.forEach((d, i) => {
        const cd = CE.byId(P.cards, d.card), r = cd && CE.byId(P.rarities, cd.rarity);
        t.appendChild(h('tr', null,
          h('td', null, h('span', { style: 'color:' + (r ? r.color : '#888') }, '■ ')),
          h('td', null, U.sel(d, 'card', P.cards.map(c => [c.id, c.name]), { after: () => ed.render() })),
          h('td', null, cur.side === 'player' ? [U.num(d, 'n', { min: 1, max: 20 }), ' 장'] : ''),
          h('td', { className: 'hint' }, cd ? CE.cardText(cd).map(s => s.t).join('') : '(없는 카드)'),
          h('td', null, U.btn('▲', () => { if (i) { cur.deck.splice(i - 1, 0, cur.deck.splice(i, 1)[0]); ed.touch(); ed.render(); } }, 'mini', '위로 (나오는 순서)'), U.btn('✕', () => { cur.deck.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      });
      f.appendChild(t);
      f.appendChild(U.btn('+ 카드 추가', () => { if (!P.cards.length) return U.status('먼저 카드 탭에서 카드를 만드세요', 'bad'); cur.deck.push({ card: P.cards[0].id, n: 1 }); ed.touch(); ed.render(); }, 'mini'));
      main.appendChild(f);
      // 오른쪽: 움직이는 모습
      // 게임과 같은 크기 계산(CE.unitBox)으로 그린다: 흰 줄 = 바닥, 점선 네모 = 맵의 한 칸
      const PW = 276, PH = 216, Z2 = 2, GY = 88, pv = h('canvas', { width: PW, height: PH, className: 'thumb', style: 'width:' + PW + 'px;height:' + PH + 'px' });
      let alive = true;
      (function loop(now) {
        if (!alive) return;
        const x = pv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.fillStyle = '#3e8948'; x.fillRect(0, 0, PW, PH); x.fillStyle = '#2f6d3a'; x.fillRect(0, GY * Z2, PW, PH - GY * Z2);
        [['sprite', '대기'], ['walkSprite', '걷기'], ['attackSprite', '공격']].forEach((k, i) => {
          const sp = CE.byId(P.sprites, cur[k[0]]), cx = i * 46 + 23, sx = cx - V.TW / 2, sy = GY - V.TH + 2;
          x.setTransform(Z2, 0, 0, Z2, 0, 0); // 게임 화면의 2배로 보여 준다
          x.setLineDash([2, 2]); x.lineWidth = 0.5; x.strokeStyle = 'rgba(255,255,255,.5)'; x.strokeRect(sx + 0.25, sy - 1.75, V.TW - 0.5, V.TH - 0.5); x.setLineDash([]);
          if (sp) { const b = CE.unitBox(P, cur, sp); CE.drawSprite(x, sp, sx + b.dx, sy + b.dy, b.sc, false, CE.animFrame(sp, now)); }
          x.fillStyle = '#ffffff'; x.fillRect(cx - 21, GY, 42, 0.5);
          x.setTransform(1, 0, 0, 1, 0, 0);
          CE.Text.draw(x, k[1] + (sp ? ' ' + sp.w + '×' + sp.h : ''), cx * Z2, GY * Z2 + 10, { align: 'center', color: sp ? '#ffffff' : 'rgba(255,255,255,.35)' });
        });
        requestAnimationFrame(loop);
      })(0);
      ed.cleanup = () => { alive = false; };
      const total = cur.deck.reduce((s, d) => s + (d.n || 1), 0);
      const summoners = P.cards.filter(c => c.effects.some(e => e.type === 'summon' && e.char === cur.id)).map(c => c.name);
      main.appendChild(h('div', { className: 'col side' }, h('h3', null, '모습'), pv,
        h('h3', null, '요약'), h('div', { className: 'hint' }, cur.side === 'player' ? '덱 ' + total + '장' : '카드 ' + cur.deck.length + '종'),
        cur.side !== 'player' ? h('div', { className: 'hint' }, '체력 ' + cur.hp + (Number(cur.hpMax) > cur.hp ? '~' + cur.hpMax : '') + (Number(cur.atk) || Number(cur.atkMax) ? ' · 추가 피해 ' + (cur.atk || 0) + (Number(cur.atkMax) > (cur.atk || 0) ? '~' + cur.atkMax : '') : '') + (Number(cur.guard) || Number(cur.guardMax) ? ' · 방어 ' + (cur.guard || 0) + (Number(cur.guardMax) > (cur.guard || 0) ? '~' + cur.guardMax : '') : '')) : '',
        cur.side !== 'player' && (cur.rules || []).length ? [h('h3', null, '행동 순서'), (cur.rules || []).map((r, i) => h('div', { className: 'hint' }, (i + 1) + '. ' + CE.ruleText(P, r))), h('div', { className: 'hint' }, '그 밖에는: ' + (CE.AI_NAMES[cur.ai] || '').split(' (')[0])] : '',
        cur.side === 'summon' ? h('div', { className: 'hint' }, summoners.length ? '이 소환수를 부르는 카드: ' + summoners.join(', ') : '아직 이 소환수를 부르는 카드가 없습니다. 카드의 효과에서 "소환"을 고르세요.')
          : h('div', { className: 'hint' }, '맵에 놓기: "맵 이벤트" 탭 → ' + (cur.side === 'player' ? '시작 지점' : '캐릭터'))));
    }
  };

  /* ---------- 조건 · 명령 편집 부품 ---------- */
  const CONDS = [['none', '항상'], ['sw', '스위치가 켜져 있으면'], ['nosw', '스위치가 꺼져 있으면'], ['noquest', '퀘스트를 아직 안 받았으면'], ['quest', '퀘스트 진행 중이면'],
    ['questReady', '퀘스트 목표를 달성했으면'], ['questDone', '퀘스트를 끝냈으면'], ['item', '아이템·아티팩트·장비를 가졌으면'], ['level', '레벨이 이 이상이면'],
    ['clear', '이 맵의 적을 모두 쓰러뜨렸으면'], ['region', '주인공이 이 번호의 영역에 있으면'], ['room', '이 방을 해결했으면 (적 전멸 또는 기믹 스위치)'], ['spawners', '부술 수 있는 스포너를 모두 부쉈으면'], ['gold', '금이 이 이상이면'], ['seen', '대화 장면을 본 적이 있으면'], ['noseen', '대화 장면을 아직 안 봤으면']];
  const ACTS = [['say', '대사'], ['dialog', '대화 장면 재생'], ['sw', '스위치 바꾸기'], ['quest', '퀘스트 시작'], ['questDone', '퀘스트 완료·보상'], ['gold', '금 주기'], ['item', '아이템 주기'], ['take', '아이템 가져가기'],
    ['card', '카드 주기'], ['exp', '경험치 주기'], ['heal', '체력 모두 회복'], ['remove', '이 오브젝트 없애기'], ['join', '동료로 합류'], ['forge', '대장간 열기 (강화·합성·인챈트)'], ['removeCard', '카드 없애기 서비스'], ['relicPick', '아티팩트 고르기 (무작위 몇 개 중 하나)'],
    ['goto', '다른 맵으로'], ['win', '게임 승리'], ['code', '코드 실행'],
    ['wait', '연출: 기다리기'], ['fade', '연출: 화면 어둡게/밝게'], ['shake', '연출: 화면 흔들기'], ['cam', '연출: 카메라 옮기기'], ['moveNpc', '연출: 이 NPC 걷기'], ['movePlayer', '연출: 주인공 걷기'], ['sfx', '연출: 효과음']];
  function switches(P) {
    const s = new Set();
    const c = (o) => { if (o && (o.t === 'sw' || o.t === 'nosw') && o.k) s.add(o.k); };
    const a = (l) => (l || []).forEach(x => { if (x.a === 'sw' && x.k) s.add(x.k); });
    P.maps.forEach(m => { if (m.room && m.room.sw) s.add(m.room.sw); }); P.maps.forEach(m => m.objects.forEach(o => { c(o.cond); if (o.type === 'spawner' && o.sw) s.add(o.sw); (o.pages || []).forEach(pg => { c(pg.cond); a(pg.acts); (pg.choices || []).forEach(ch => a(ch.acts)); }); }));
    P.quests.forEach(q => { if (q.goal && q.goal.t === 'sw' && q.goal.k) s.add(q.goal.k); });
    return [...s];
  }
  const swInput = (P, obj, key) => { const id = 'sw' + Math.random().toString(36).slice(2, 7); return [U.txt(obj, key, { ph: '스위치 이름', cls: ' ', attrs: { list: id, style: 'width:130px' } }), h('datalist', { id }, switches(P).map(v => h('option', { value: v })))]; };
  function condEdit(P, holder, redraw) {
    const c = holder.cond || (holder.cond = { t: 'none', k: '' });
    const out = [U.sel(c, 't', CONDS, { after: () => { c.k = ''; redraw(); } })];
    if (c.t === 'sw' || c.t === 'nosw') out.push(swInput(P, c, 'k'));
    else if (c.t === 'item') out.push(U.pick(c, 'k', P.items), ' × ', U.num(c, 'n', { min: 1 }));
    else if (c.t === 'seen' || c.t === 'noseen') out.push(U.pick(c, 'k', P.dialogs));
    else if (c.t === 'level' || c.t === 'gold' || c.t === 'region') out.push(U.num(c, 'n', { min: 1 }));
    else if (c.t !== 'none' && c.t !== 'clear' && c.t !== 'spawners' && c.t !== 'room') out.push(U.pick(c, 'k', P.quests));
    return out;
  }
  // 명령 하나의 입력칸들 (예전 NPC 이벤트와 새 이벤트 편집 창이 같이 쓴다)
  function actFields(P, a, r, redraw) {
      if (a.a === 'say') r.append(U.sel(a, 'who', [['', '이 NPC'], ['hero', '주인공'], ['none', '해설']]), U.txt(a, 'text', { ph: '대사' }));
      else if (a.a === 'dialog') r.appendChild(U.pick(a, 'k', P.dialogs));
      else if (a.a === 'sw') { if (a.on == null) a.on = true; r.append(...swInput(P, a, 'k'), U.sel(a, 'on', [[true, '켜기'], [false, '끄기']], { after: () => { a.on = String(a.on) !== 'false'; } })); }
      else if (a.a === 'quest' || a.a === 'questDone') r.appendChild(U.pick(a, 'k', P.quests));
      else if (a.a === 'gold' || a.a === 'exp') r.appendChild(U.num(a, 'n', { min: 0 }));
      else if (a.a === 'removeCard') r.append('금 ', U.num(a, 'n', { min: 0 }));
      else if (a.a === 'relicPick') r.append(U.num(a, 'n', { min: 1, max: 3, ph: '3' }), '개 중 하나 ', h('span', { className: 'hint' }, '(이 명령 뒤의 명령은 실행되지 않으니 맨 끝에 두세요)'));
      else if (a.a === 'wait' || a.a === 'shake') r.append(U.num(a, 'n', { min: 50, step: 50, ph: '500' }), ' 밀리초');
      else if (a.a === 'fade') r.append(U.sel(a, 'k', [['out', '어둡게'], ['in', '밝게']]), U.num(a, 'n', { min: 50, step: 50, ph: '500' }), ' 밀리초');
      else if (a.a === 'cam') r.append(U.sel(a, 'k', [['to', '이 칸으로'], ['back', '주인공에게 돌아가기']], { after: redraw }), a.k === 'back' ? '' : [U.num(a, 'x', { min: 0 }), ',', U.num(a, 'y', { min: 0 })]);
      else if (a.a === 'moveNpc' || a.a === 'movePlayer') r.append('오른쪽으로 ', U.num(a, 'x', { min: -20, max: 20 }), ' 아래로 ', U.num(a, 'y', { min: -20, max: 20 }), h('span', { className: 'hint' }, '(음수 = 왼쪽·위)'));
      else if (a.a === 'sfx') r.appendChild(U.pick(a, 'k', P.sounds));
      else if (a.a === 'item' || a.a === 'take') r.append(U.pick(a, 'k', P.items), ' × ', U.num(a, 'n', { min: 1 }));
      else if (a.a === 'card') r.appendChild(U.pick(a, 'k', P.cards));
      else if (a.a === 'join') r.appendChild(U.pick(a, 'k', P.chars.filter(c => c.side === 'ally')));
      else if (a.a === 'goto') r.append(U.pick(a, 'k', P.maps), ' 칸 ', U.num(a, 'x', { min: 0 }), ',', U.num(a, 'y', { min: 0 }));
      else if (a.a === 'code') r.appendChild(U.txt(a, 'code', { ph: "api.toast('안녕')", attrs: { spellcheck: false } }));
  }
  function actsEdit(P, list, redraw) {
    const box = h('div', { className: 'acts' });
    list.forEach((a, i) => {
      const r = h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.sel(a, 'a', ACTS, { after: redraw }));
      actFields(P, a, r, redraw);
      r.appendChild(U.btn('▲', () => { if (i) { list.splice(i - 1, 0, list.splice(i, 1)[0]); ed.touch(); redraw(); } }, 'mini'));
      r.appendChild(U.btn('✕', () => { list.splice(i, 1); ed.touch(); redraw(); }, 'mini bad'));
      box.appendChild(r);
    });
    box.appendChild(U.btn('+ 명령', () => { list.push({ a: 'say', text: '' }); ed.touch(); redraw(); }, 'mini'));
    return box;
  }
  // NPC 이벤트 편집 창: 조건이 맞는 "마지막" 쪽이 쓰인다
  function eventEditor(P, o) {
    const box = h('div', { style: 'width:760px;max-height:70vh;overflow:auto' });
    o.pages = o.pages || [];
    const draw = () => {
      box.textContent = '';
      box.appendChild(h('div', { className: 'hint' }, '쪽마다 조건·대사·선택지·명령을 정합니다. 조건이 맞는 쪽이 여러 개면 가장 아래쪽이 쓰입니다. 맞는 쪽이 없으면 기본 대사만 나옵니다.'));
      o.pages.forEach((pg, i) => {
        pg.acts = pg.acts || []; pg.choices = pg.choices || [];
        const card = h('div', { className: 'page' }, h('div', { className: 'bar' }, h('b', null, (i + 1) + '쪽'), ' 조건 ', condEdit(P, pg, draw), h('span', { className: 'grow' }),
          U.btn('▲', () => { if (i) { o.pages.splice(i - 1, 0, o.pages.splice(i, 1)[0]); ed.touch(); draw(); } }, 'mini'), U.btn('쪽 삭제', () => { o.pages.splice(i, 1); ed.touch(); draw(); }, 'mini bad')),
          U.txt(pg, 'text', { area: true, rows: 2, ph: '대사 (비워 두면 대사 없이 명령만 실행)' }));
        card.appendChild(h('div', { className: 'hint' }, '선택지 (있으면 고른 선택지의 명령만 실행됩니다)'));
        pg.choices.forEach((ch, j) => {
          ch.acts = ch.acts || [];
          card.appendChild(h('div', { className: 'choice' }, h('div', { className: 'bar' }, (j + 1) + '. ', U.txt(ch, 'label', { ph: '선택지 글' }), U.btn('✕', () => { pg.choices.splice(j, 1); ed.touch(); draw(); }, 'mini bad')), actsEdit(P, ch.acts, draw)));
        });
        card.appendChild(U.btn('+ 선택지', () => { pg.choices.push({ label: '선택지', acts: [] }); ed.touch(); draw(); }, 'mini'));
        if (!pg.choices.length) { card.appendChild(h('div', { className: 'hint' }, '대사 뒤에 실행할 명령')); card.appendChild(actsEdit(P, pg.acts, draw)); }
        box.appendChild(card);
      });
      box.appendChild(U.btn('+ 쪽 추가', () => { o.pages.push({ cond: { t: 'none', k: '' }, text: '', choices: [], acts: [] }); ed.touch(); draw(); }, 'pri'));
    };
    draw();
    U.modal('이벤트 편집 — ' + (o.name || 'NPC'), box, [['닫기']], { sticky: true, onClose: () => ed.render() });
  }

  /* ---------- 맵 ---------- */
  const tool = { mode: 'tile', layer: 'cells', tile: null, obj: 'event', char: null, trap: null, zoom: 1.5, picked: -1, selR: null, clip: null, pasting: false, pass: 'edge', tfolder: '*', draw: 'pen', brush: null, autoLayer: false, pal: 'pick', region: 1, quick: '', show: { cells: true, deco: true, top: true, roof: true, obj: true, pass: false } };
  // 겹: 바닥 → 장식(캐릭터 발밑) → [캐릭터] → 앞 장식(같은 칸의 캐릭터를 가림) → 지붕. 세로로 긴 그림은 윗줄의 캐릭터를 가린다.
  // 레이어: 그림 프로그램처럼 위·중간·아래 세 장. 아래 = 바닥, 중간 = 바닥 위의 물건(캐릭터가 그 위에 섬), 위 = 캐릭터를 가리는 것. (지붕 레이어는 예전 맵에 칠해 둔 것이 있을 때만 보인다)
  // 레이어: 맨 아래 "바닥" 위에 map.layers 가 아래 → 위로 겹친다. 더하기·지우기·이름·순서·"캐릭터 위"를 마음대로 (그림 프로그램의 레이어처럼)
  const layerList = (map) => [['cells', '바닥']].concat((map.layers || []).map(l => [l.k, l.name]));
  const gridsOf = (map) => [...new Set(['cells', 'deco', 'top', 'roof'].concat((map.layers || []).map(l => l.k)))].concat(['heights', 'pass', 'region']);
  const PASS = [['edge', '방향 막기 (칸의 가장자리를 누름)'], ['x', '못 가는 칸'], ['o', '갈 수 있는 칸 (벽 타일이어도)'], ['clear', '지우기']];
  const OBJ = [['event', '★ 이벤트 (쪽·조건·명령 목록)'], ['start', '주인공 시작 지점'], ['unit', '캐릭터 (적·아군)'], ['npc', 'NPC·이벤트 (대화, 상자 등)'], ['shop', '상점'], ['portal', '다른 맵으로 가는 문'], ['trap', '설치물 (덫·포탑·바리케이드…)'], ['trigger', '자동 이벤트 (보이지 않음)'],
    ['spawner', '적 스포너 (적이 계속 나오는 곳)'], ['gate', '통로 (조건이 되면 칸이 바뀜)']];
  const undos = new WeakMap();

  const DRAWS = [['pen', '✏ 연필', '누르거나 끌어서 칠합니다. 타일을 여러 칸 골랐으면 그 모양대로 찍힙니다'], ['rect', '▭ 사각형', '끌어서 네모 영역을 한 번에 채웁니다'], ['ellipse', '◯ 원', '끌어서 둥근 영역을 채웁니다'], ['fill', '🪣 채우기', '이어진 같은 타일을 모두 바꿉니다'], ['pick', '💧 스포이드', '맵에 놓인 타일을 눌러 그 타일을 고릅니다 (다른 도구에서도 Alt+클릭)']];
  function resizeMap(m, w, hh) {
    const cnt = {}; m.cells.forEach(id => { if (id) cnt[id] = (cnt[id] || 0) + 1; });
    const base = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || ed.P.tiles[0].id; // 새로 생기는 칸: 이 맵에서 가장 많이 쓴 바닥 타일 (예전에는 왼쪽 위 칸의 타일이라, 그 칸이 벽이면 새 칸이 모두 벽이 됐다)
    gridsOf(m).forEach(k => {
      const n = new Array(w * hh).fill(k === 'cells' ? base : k === 'heights' || k === 'pass' || k === 'region' ? 0 : '');
      for (let y = 0; y < Math.min(hh, m.h); y++) for (let x = 0; x < Math.min(w, m.w); x++) n[y * w + x] = m[k][y * m.w + x];
      m[k] = n;
    });
    m.w = w; m.h = hh; m.objects = m.objects.filter(o => o.x < w && o.y < hh);
  }
  function tileManager() {
    const P = ed.P, box = h('div', { style: 'width:940px;max-height:74vh;overflow:auto' });
    const dirs = (tl) => h('span', { className: 'dirs', title: '이 타일이 놓인 칸에서 막히는 방향 (난간·울타리·절벽 가장자리). 눌러서 켜고 끕니다' }, [[1, '▲'], [2, '▶'], [4, '▼'], [8, '◀']].map(d => U.btn(d[1], () => { tl.pass = (tl.pass | 0) ^ d[0]; ed.touch(); draw(); }, (tl.pass | 0) & d[0] ? 'on' : '')));
    const draw = () => {
      box.textContent = '';
      const t = h('table', { className: 't' });
      t.appendChild(h('tr', { style: 'color:var(--dim)' }, ['이름', '폴더', '그림 (윗면)', '앞면 그림', '색 (맵을 색으로 만들 때의 열쇠)', '', '막힌 방향', '솟은 높이', '', ''].map(s => h('td', null, s))));
      P.tiles.forEach((tl, i) => t.appendChild(h('tr', null,
        h('td', null, U.txt(tl, 'name', { cls: ' ', attrs: { style: 'width:96px' } })), h('td', null, U.txt(tl, 'folder', { cls: ' ', ph: '(없음)', attrs: { style: 'width:84px', list: 'tilefolders' } })), h('td', null, U.spritePick(tl, 'sprite', { cat: 'tile', after: draw }), CE.byId(P.sprites, tl.sprite) ? '' : U.btn('그리기', () => { // 16×16 빈 그림을 만들어 픽셀아트 탭으로
          const sp = { id: CE.uid('sp'), name: tl.name, cat: 'tile', w: 16, h: 16, px: new Array(256).fill(normHex(tl.color) || '#777777') };
          P.sprites.push(sp); tl.sprite = sp.id; ed.sel.sprite = sp.id; ed.sel.frame = 0; ed.tab = 'art'; ed.touch(); const bg = document.querySelector('.modalbg'); if (bg) bg.remove(); ed.render();
        }, 'mini', '이 색으로 채운 16×16 그림을 만들어 픽셀아트 탭에서 그립니다')),
        h('td', null, U.spritePick(tl, 'front', { cat: 'tile', after: draw })),
        h('td', null, U.col(tl, 'color', { after: draw }), ' ', U.txt(tl, 'color', { cls: ' ', attrs: { style: 'width:74px;font-family:monospace', spellcheck: false, onchange: draw } }),
          P.tiles.some(o => o !== tl && normHex(o.color) && normHex(o.color) === normHex(tl.color)) ? h('span', { style: 'color:var(--bad)', title: '다른 타일과 색이 같습니다' }, ' ⚠겹침') : ''),
        h('td', null, U.chk(tl, 'walk', '걸을 수 있음', { def: true }), U.chk(tl, 'rest', '휴식터', { attrs: { title: '이 타일 근처(2칸)에 있으면 걸을 때마다 정신력이 회복됩니다 (모닥불·침대·제단 등)' } })), h('td', null, dirs(tl)), h('td', null, U.num(tl, 'tall', { min: 0, max: 4 })), h('td', null, U.chk(tl, 'edge', '거친 경계', { after: () => CE.clearRough() }), U.chk(tl, 'auto', '이음', { after: draw }),
          tl.auto && CE.byId(P.sprites, tl.sprite) && !CE.byId(P.sprites, tl.sprite).img && CE.frameCount(CE.byId(P.sprites, tl.sprite)) < 16 ? U.btn('16장면 만들기', () => { makeAutoFrames(CE.byId(P.sprites, tl.sprite)); ed.touch(); draw(); U.status('이음 장면 16개를 만들었습니다. 픽셀아트 탭에서 장면마다 손볼 수 있습니다 (장면 번호 = 위1 + 오른쪽2 + 아래4 + 왼쪽8, 1부터 세면 +1)', 'ok'); }, 'mini', '지금 그림으로 이웃 모양 16가지를 자동으로 만듭니다: 같은 타일이 없는 쪽에 테두리가 생깁니다') : ''),
        h('td', null, U.btn('삭제', () => {
          if (P.tiles.length < 2) return;
          if (P.maps.some(m => ['cells', 'deco', 'top', 'roof'].concat((m.layers || []).map(l => l.k)).some(k => (m[k] || []).includes(tl.id)) || m.objects.some(o => o.type === 'gate' && o.tile === tl.id))) return U.status('맵에서 쓰고 있는 타일은 지울 수 없습니다: ' + tl.name, 'bad');
          P.tiles.splice(i, 1); ed.touch(); draw();
        }, 'mini bad')))));
      box.appendChild(t);
      box.appendChild(h('datalist', { id: 'tilefolders' }, [...new Set(P.tiles.map(tl => tl.folder).filter(Boolean))].map(v => h('option', { value: v }))));
      box.appendChild(h('div', { className: 'hint' }, '폴더를 적어 두면 맵 디자인 탭의 타일 격자가 폴더별로 묶입니다(풀밭류, 돌바닥류, 가구…). "막힌 방향"은 이 타일이 놓인 칸의 그쪽 가장자리로 드나들 수 없게 합니다 — 계단 난간, 울타리, 책상 옆면처럼 칸은 밟을 수 있지만 한쪽으로는 못 지나가는 것에 씁니다. 그림이 세로로 길면(예: 16×32) 칸 바닥에 맞춰 위로 솟아 뒤에 선 캐릭터를 가립니다.'));
      box.appendChild(h('div', { className: 'hint' }, '타일은 바닥·장식·지붕 어느 겹에나 칠할 수 있습니다. 장식·지붕용 그림은 투명한 부분이 있게 그리면 아래가 비쳐 보입니다. "솟은 높이"는 바닥 겹에서 벽·나무처럼 칸이 위로 올라와 보이게 합니다. "가장자리"를 켜면 다른 타일과 맞닿는 쪽에 테두리가 자동으로 생깁니다 (물가, 길 가장자리). "이음"을 켜면 16장면짜리 그림에서 이웃 모양에 맞는 장면이 자동으로 골라집니다 (벽·길·물이 이어져 보이게; "16장면 만들기"로 바탕을 만든 뒤 직접 고쳐 그리세요). 여러 장면짜리 그림을 쓰면 물처럼 움직입니다.'));
      const sheet = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => { const fl = sheet.files[0]; sheet.value = ''; if (fl) importTileSheet(P, fl, draw); } });
      box.appendChild(h('div', { className: 'hint' }, '한 칸은 16×16 픽셀 그림 한 장입니다(게임에서는 2배로 보입니다). 타일마다 "색"을 다르게 정해 두면, 맵 탭의 "색으로 맵 만들기"에서 그 색을 넣은 칸에 이 타일의 그림이 자동으로 깔립니다.'));
      box.appendChild(h('div', { className: 'bar' }, U.btn('+ 타일 종류 추가', () => { P.tiles.push({ id: CE.uid('tl'), name: '새 타일', folder: tool.tfolder && tool.tfolder !== '*' ? tool.tfolder : '', sprite: '', color: uniqueColor(P, '#777777'), walk: true, tall: 0 }); ed.touch(); draw(); }),
        U.btn('타일 시트 가져오기…', () => sheet.click(), '', '여러 타일이 그려진 PNG 한 장을 16×16씩 잘라 그림과 타일을 한꺼번에 만듭니다'), sheet));
    };
    draw();
    U.modal('타일 종류', box, [['닫기']], { onClose: () => ed.render() });
  }

  // 무작위 던전: 방과 복도, 적·덫·상자를 자동으로 놓는다. "들어올 때마다 새로"를 켜면 게임에서 매번 달라진다
  function genEditor(P, map, snap) {
    const gc = map.gen || (map.gen = { live: false, rooms: 5, floor: '', wall: '', enemies: [], enemyCount: 4, traps: [], trapCount: 2, chestGold: 20, chestSprite: '', exitMap: '', exitX: 1, exitY: 1, backMap: '', backX: 1, backY: 1 });
    gc.enemies = gc.enemies || []; gc.traps = gc.traps || [];
    const box = h('div', { style: 'width:560px' });
    const multi = (list, all) => h('div', { className: 'chips' }, all.map(o => h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: list.includes(o.id), onchange: (e) => { const i = list.indexOf(o.id); if (e.target.checked && i < 0) list.push(o.id); else if (!e.target.checked && i >= 0) list.splice(i, 1); ed.touch(); } }), o.name)));
    const draw = () => {
      box.textContent = '';
      box.appendChild(h('div', { className: 'row' }, U.chk(gc, 'live', '게임에서 이 맵에 들어올 때마다 새로 만든다 (아래 맵 그림은 무시됨)')));
      box.appendChild(U.row('방 사이 벽', U.num(gc, 'gap', { min: 1, max: 6, blank: true, ph: '2' }), '칸 이상 ', U.chk(gc, 'loops', '지름길(돌아가는 길)도 가끔 만든다', { def: true })));
      box.appendChild(U.row('방 개수', U.num(gc, 'rooms', { min: 1, max: 12 }), h('span', { className: 'lbl' }, '바닥'), U.pick(gc, 'floor', P.tiles.filter(t => t.walk !== false), { none: '(자동)' }), h('span', { className: 'lbl' }, '벽'), U.pick(gc, 'wall', P.tiles.filter(t => t.walk === false), { none: '(자동)' })));
      box.appendChild(U.row('적', U.num(gc, 'enemyCount', { min: 0, max: 30 }), '마리, 이 중에서:'));
      box.appendChild(multi(gc.enemies, P.chars.filter(c => c.side === 'enemy')));
      box.appendChild(U.row('덫', U.num(gc, 'trapCount', { min: 0, max: 20 }), '개 (복도에), 이 중에서:'));
      box.appendChild(multi(gc.traps, P.traps));
      box.appendChild(U.row('보물상자', '금 ', U.num(gc, 'chestGold', { min: 0 }), U.spritePick(gc, 'chestSprite', { cat: 'char', after: draw })));
      box.appendChild(U.row('출구', U.pick(gc, 'exitMap', P.maps.filter(m => m !== map)), ' 칸 ', U.num(gc, 'exitX', { min: 0 }), ',', U.num(gc, 'exitY', { min: 0 })));
      box.appendChild(U.row('돌아가는 문', U.pick(gc, 'backMap', P.maps.filter(m => m !== map)), ' 칸 ', U.num(gc, 'backX', { min: 0 }), ',', U.num(gc, 'backY', { min: 0 })));
      box.appendChild(h('div', { className: 'hint' }, '"지금 만들어 보기"는 이 설정으로 맵을 한 번 만들어 줍니다. 마음에 들면 그대로 손봐서 고정 맵으로 써도 됩니다 (그때는 맨 위 체크를 끄세요). 맵 크기는 왼쪽 "크기"를 따릅니다.'));
    };
    draw();
    U.modal('무작위 던전 — ' + map.name, box, [['지금 만들어 보기', () => { snap(); CE.genDungeon(P, map); const gi = map.genInfo || {}; delete map.genInfo; tool.picked = -1; ed.touch(); ed.render(); U.status('던전을 만들었습니다: 방 ' + (gi.rooms || '?') + '개' + (gi.rooms < (Number(gc.rooms) || 5) ? ' (자리가 모자라 ' + gc.rooms + '개를 다 놓지 못했습니다 — 맵을 키우거나 방 사이 벽을 줄이세요)' : '') + ' · 방끼리 겹치지 않고 모두 이어져 있습니다. 되돌리기: Ctrl+Z', 'ok'); return false; }, 'pri'], ['닫기']], { onClose: () => ed.render() });
  }

  /* ---------- 색 → 타일: 16×16 픽셀 그림 한 장이 맵의 한 칸 ---------- */
  // 타일마다 "색"이 하나씩 있다(타일 종류 관리의 색 칸). 색을 넣으면 그 색(가장 가까운 색)의 타일 그림이 자동으로 그 칸에 깔린다.
  const rgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hexOf = (r, g2, b) => '#' + ((1 << 24) | (r << 16) | (g2 << 8) | b).toString(16).slice(1);
  const normHex = (v) => { v = String(v || '').trim().toLowerCase(); if (/^#?[0-9a-f]{3}$/.test(v)) v = v.replace('#', '').split('').map(c => c + c).join(''); const c = rgb(v); return c ? hexOf(c[0], c[1], c[2]) : null; };
  // 그 색에 가장 가까운 타일과 색 거리(0 = 똑같음)
  function tileByColor(P, hex) {
    const c = rgb(hex); if (!c) return null;
    let best = null, bd = 1e9;
    P.tiles.forEach(t => { const k = rgb(t.color); if (!k) return; const d = Math.abs(k[0] - c[0]) + Math.abs(k[1] - c[1]) + Math.abs(k[2] - c[2]); if (d < bd) { bd = d; best = t; } });
    return best ? { tile: best, d: bd } : null;
  }
  CE.tileByColor = tileByColor;
  // 그림(PNG) 파일 → { w, h, px:[색 또는 0] }
  const readImage = (file) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, img.width, img.height).data, px = [];
      for (let i = 0; i < d.length; i += 4) px.push(d[i + 3] < 128 ? 0 : hexOf(d[i], d[i + 1], d[i + 2]));
      URL.revokeObjectURL(img.src); res({ w: img.width, h: img.height, px });
    };
    img.onerror = () => rej(new Error('그림을 읽지 못했습니다'));
    img.src = URL.createObjectURL(file);
  });
  // 색 코드 글 → 그림. 한 줄이 맵의 한 줄, 칸은 띄어쓰기·쉼표로 나눈다. "." 이나 "-" 는 빈 칸(그대로 둠). 타일 이름을 써도 된다
  function parseColorText(P, text) {
    const rows = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[\s,]+/).filter(Boolean));
    const w = rows.reduce((m, r) => Math.max(m, r.length), 0), px = [], bad = [];
    rows.forEach(r => { for (let i = 0; i < w; i++) { const v = r[i]; if (v == null || v === '.' || v === '-') { px.push(0); continue; } const t = P.tiles.find(tl => tl.name === v || tl.id === v); const c = t ? normHex(t.color) : normHex(v); if (!c) { if (bad.length < 5) bad.push(v); px.push(0); } else px.push(c); } });
    return { w, h: rows.length, px, bad };
  }
  const avgColor = (px) => { let r = 0, g2 = 0, b = 0, n = 0; px.forEach(c => { const k = rgb(c); if (k) { r += k[0]; g2 += k[1]; b += k[2]; n++; } }); return n ? hexOf(Math.round(r / n), Math.round(g2 / n), Math.round(b / n)) : '#777777'; };
  // 다른 타일과 색이 겹치지 않게 살짝 비켜 준다 (색이 곧 타일을 가리키는 열쇠이므로)
  function uniqueColor(P, hex, skip) {
    let c = rgb(hex) || [119, 119, 119], n = 0;
    while (P.tiles.some(t => t !== skip && normHex(t.color) === hexOf(c[0], c[1], c[2])) && n++ < 400) c = [c[0], c[1], c[2] < 255 ? c[2] + 1 : 0];
    return hexOf(c[0], c[1], c[2]);
  }
  // 이음 타일용 16장면: 장면 번호(0~15)의 비트가 꺼진 쪽(위1·오른쪽2·아래4·왼쪽8)에 어두운 테두리를 두른다
  function makeAutoFrames(sp) {
    const base = sp.px.slice(), W = sp.w, H = sp.h, bw = Math.max(1, Math.round(W / 8)), out = [];
    for (let m = 0; m < 16; m++) {
      const px = base.slice();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const edge = (!(m & 1) && y < bw) || (!(m & 2) && x >= W - bw) || (!(m & 4) && y >= H - bw) || (!(m & 8) && x < bw);
        if (edge && px[y * W + x]) px[y * W + x] = CE.shade(px[y * W + x], 0.55);
      }
      out.push(px);
    }
    sp.px = out[0]; sp.frames = out.slice(1); CE.invalidateSprite(sp);
  }
  const cm = { src: 'png', layer: 'cells', sprite: '', text: '', resize: true, miss: 'near', img: null, name: '' };
  // 색 → 놓을 것: 프로젝트 설정 colorObjs = [{ color, type: start|unit|trap|spawner|chest, char, trap, gold }]. 이 색의 점은 타일이 아니라 오브젝트가 된다 (바닥은 옆 칸의 걸을 수 있는 타일)
  const CO_TYPES = [['start', '주인공 시작 지점'], ['unit', '캐릭터 (적·아군)'], ['trap', '바닥 덫'], ['spawner', '적 스포너'], ['chest', '보물상자 (금)']];
  const colorObj = (P, c) => (P.settings.colorObjs || []).find(o => normHex(o.color) === c) || null;
  function objFromColor(P, co, x, y) {
    if (co.type === 'start') return { type: 'start', x, y };
    if (co.type === 'unit') return CE.byId(P.chars, co.char) ? { type: 'unit', x, y, char: co.char } : null;
    if (co.type === 'trap') return CE.byId(P.traps, co.trap) ? { type: 'trap', x, y, trap: co.trap } : null;
    if (co.type === 'spawner') return CE.byId(P.chars, co.char) ? { type: 'spawner', x, y, name: '스포너', sprite: '', style: 'portal', color: '#b455ff', chars: [co.char], every: 3, steps: 6, range: 6, max: 2, total: 0, radius: 2, breakable: true, hp: 12, gold: 10, exp: 5, aggro: 2, sw: '', killKids: false, vanish: false, loot: true } : null;
    return { type: 'npc', x, y, name: '보물상자', sprite: (P.sprites.find(sp => /상자/.test(sp.name)) || {}).id || '', dlg: { cast: 'off' }, text: '상자를 열었다!', pages: [{ cond: { t: 'none', k: '' }, text: '상자를 열었다!', choices: [], acts: [{ a: 'gold', n: Number(co.gold) || 20 }, { a: 'remove' }] }] };
  }
  function colorMapDialog(P, map, snap) {
    const box = h('div', { style: 'width:700px;max-height:72vh;overflow:auto' });
    const file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: async () => { const f = file.files[0]; if (!f) return; try { cm.img = await readImage(f); cm.name = f.name; } catch (e) { U.status(e.message, 'bad'); } file.value = ''; draw(); } });
    const source = () => {
      if (cm.src === 'png') return cm.img;
      if (cm.src === 'sprite') { const sp = CE.byId(P.sprites, cm.sprite); return sp && sp.px ? { w: sp.w, h: sp.h, px: sp.px.map(c => normHex(c) || 0) } : null; }
      const t = parseColorText(P, cm.text); return t.w ? t : null;
    };
    const plan = (img) => { // 색마다 어느 타일이 되는지
      const colors = {}; img.px.forEach(c => { if (c) colors[c] = (colors[c] || 0) + 1; });
      return Object.keys(colors).map(c => { const hit = tileByColor(P, c); return { c, n: colors[c], tile: hit && hit.tile, d: hit ? hit.d : 999, obj: cm.layer === 'cells' ? colorObj(P, c) : null }; }).sort((a, b) => b.n - a.n);
    };
    function draw() {
      box.textContent = '';
      box.appendChild(h('div', { className: 'hint' }, '그림의 점 하나가 맵의 한 칸이 됩니다. 점의 색과 같은 "색"을 가진 타일(16×16 그림)이 그 칸에 자동으로 깔립니다. 타일의 색은 "타일 종류 관리"에서 정합니다. 투명한 점은 그 칸을 그대로 둡니다.'));
      const leg = h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 10px;margin:6px 0' });
      P.tiles.forEach(t => leg.appendChild(h('span', { style: 'display:inline-flex;align-items:center;gap:4px' }, h('i', { style: 'display:inline-block;width:14px;height:14px;border:1px solid #000;background:' + (normHex(t.color) || '#555') }), U.thumb(CE.byId(P.sprites, t.sprite), 18), t.name + ' ', h('code', null, normHex(t.color) || '(색 없음)'))));
      box.appendChild(h('h3', null, '색 ↔ 타일')); box.appendChild(leg);
      const dup = P.tiles.filter((t, i) => P.tiles.findIndex(o => normHex(o.color) === normHex(t.color)) !== i).map(t => t.name);
      if (dup.length) box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '색이 겹치는 타일: ' + dup.join(', ') + ' — 겹치면 앞의 타일만 쓰입니다. "타일 종류 관리"에서 색을 다르게 하세요.'));
      // 색 → 놓을 것
      const cos = P.settings.colorObjs || (P.settings.colorObjs = []);
      box.appendChild(h('h3', null, '색 ↔ 놓을 것 (적·시작 지점·덫·스포너·상자)'));
      cos.forEach((co, i) => box.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.col(co, 'color', { after: draw }), U.txt(co, 'color', { cls: ' ', attrs: { style: 'width:74px;font-family:monospace', spellcheck: false, onchange: draw } }), ' → ', U.sel(co, 'type', CO_TYPES, { after: draw }),
        co.type === 'unit' || co.type === 'spawner' ? U.sel(co, 'char', P.chars.filter(c => co.type === 'spawner' ? c.side === 'enemy' : c.side === 'enemy' || c.side === 'ally').map(c => [c.id, c.name])) : co.type === 'trap' ? U.sel(co, 'trap', P.traps.map(t => [t.id, t.name])) : co.type === 'chest' ? ['금 ', U.num(co, 'gold', { min: 0 })] : '',
        U.btn('✕', () => { cos.splice(i, 1); ed.touch(); draw(); }, 'mini bad'))));
      box.appendChild(h('div', { className: 'bar' }, U.btn('+ 색으로 놓을 것', () => { const foe = P.chars.find(c => c.side === 'enemy'); cos.push({ color: uniqueColor(P, ['#ff0000', '#00ff00', '#ffff00', '#ff00ff', '#00ffff'][cos.length % 5]), type: cos.length ? 'unit' : 'start', char: foe ? foe.id : '', trap: P.traps[0] ? P.traps[0].id : '', gold: 20 }); ed.touch(); draw(); }, 'mini'),
        h('span', { className: 'hint' }, '바닥 겹에 깔 때만 적용됩니다. 이 색의 점에는 오브젝트가 놓이고, 바닥은 옆 칸의 걸을 수 있는 타일을 따릅니다.')));
      box.appendChild(h('h3', null, '색 넣는 방법'));
      box.appendChild(h('div', { className: 'bar' }, [['png', 'PNG 그림 파일'], ['sprite', '픽셀아트 탭에서 그린 그림'], ['text', '색 코드를 글로 입력']].map(o => U.btn(o[1], () => { cm.src = o[0]; draw(); }, 'mini' + (cm.src === o[0] ? ' on' : '')))));
      if (cm.src === 'png') box.appendChild(h('div', { className: 'bar' }, U.btn('그림 고르기…', () => file.click(), 'pri'), h('span', { className: 'hint' }, cm.img ? cm.name + ' (' + cm.img.w + '×' + cm.img.h + ')' : '어느 그림판으로든 맵 크기만 한 작은 그림을 그려 저장한 PNG'), file));
      else if (cm.src === 'sprite') box.appendChild(h('div', { className: 'bar' }, U.sel(cm, 'sprite', [['', '(그림 고르기)']].concat(P.sprites.map(sp => [sp.id, sp.name + ' (' + sp.w + '×' + sp.h + ')'])), { after: draw }), h('span', { className: 'hint' }, '픽셀아트 탭에서 맵 크기(예: 20×12)로 새 그림을 만들어 타일 색으로 칠하세요')));
      else {
        box.appendChild(U.txt(cm, 'text', { area: true, rows: 7, cls: 'codebox', ph: '#3e8948 #3e8948 #b8875a\n#3e8948 #b8875a #b8875a\n(한 줄 = 맵의 한 줄. 색 코드나 타일 이름을 띄어쓰기로 나눕니다. 빈 칸은 . )', attrs: { spellcheck: false, style: 'height:130px;min-height:80px;font-family:monospace', onchange: draw } }));
        box.appendChild(h('div', { className: 'bar' }, U.btn('예시 넣기', () => { // 지금 타일 색으로 만든 12×8 예시: 벽으로 두른 방과 가운데 길
          const wall = P.tiles.find(t => t.walk === false) || P.tiles[0], fl = P.tiles.find(t => t.walk !== false) || P.tiles[0], road = P.tiles.filter(t => t.walk !== false)[1] || fl, c = (t) => normHex(t.color) || '#777777', rows = [];
          for (let y = 0; y < 8; y++) { const r = []; for (let x = 0; x < 12; x++) r.push(c(y === 0 || y === 7 || x === 0 || x === 11 ? wall : (y === 4 || x === 6 ? road : fl))); rows.push(r.join(' ')); }
          cm.text = rows.join('\n'); draw();
        }, 'mini', '지금 프로젝트의 타일 색으로 작은 예시 맵을 써 넣습니다'), h('span', { className: 'hint' }, '다 쓴 뒤 글상자 밖을 누르면 아래 미리보기가 바뀝니다. 색 코드(#3e8948) 대신 타일 이름(풀밭)을 써도 됩니다.')));
      }
      box.appendChild(h('div', { className: 'bar' }, '칠할 겹 ', U.sel(cm, 'layer', layerList(map)), U.chk(cm, 'resize', '맵 크기를 그림 크기에 맞춘다'), ' 없는 색은 ', U.sel(cm, 'miss', [['near', '가장 가까운 색의 타일로'], ['new', '새 타일로 만든다 (그림은 나중에)'], ['skip', '그 칸은 그대로 둔다']], { after: draw })));
      const img = source();
      if (!img) return box.appendChild(h('div', { className: 'empty' }, '색을 넣으면 여기에 미리보기가 나옵니다.'));
      if (img.bad && img.bad.length) box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '알 수 없는 값(빈 칸으로 둠): ' + img.bad.join(', ')));
      const pl = plan(img), exact = pl.filter(o => o.d === 0).length;
      box.appendChild(h('h3', null, '미리보기 — ' + img.w + '×' + img.h + '칸, 색 ' + pl.length + '가지 (그대로 맞는 색 ' + exact + ')'));
      if (img.w > 60 || img.h > 60) box.appendChild(h('div', { className: 'hint', style: 'color:var(--bad)' }, '맵은 60×60칸까지입니다. 넘는 부분은 잘립니다.'));
      const t = h('table', { className: 't', style: 'width:auto' });
      pl.slice(0, 24).forEach(o => t.appendChild(h('tr', null, h('td', null, h('i', { style: 'display:inline-block;width:14px;height:14px;border:1px solid #000;background:' + o.c })), h('td', null, h('code', null, o.c)), h('td', null, o.n + '칸'), h('td', null, '→'),
        h('td', null, o.obj ? '★ ' + (CO_TYPES.find(t => t[0] === o.obj.type) || ['', '?'])[1] + (o.obj.type === 'unit' || o.obj.type === 'spawner' ? ': ' + ((CE.byId(P.chars, o.obj.char) || {}).name || '?') : '') : o.d === 0 ? [U.thumb(CE.byId(P.sprites, o.tile.sprite), 18), ' ' + o.tile.name] : cm.miss === 'new' ? '새 타일' : cm.miss === 'skip' ? '(그대로 둠)' : o.tile ? [U.thumb(CE.byId(P.sprites, o.tile.sprite), 18), ' ' + o.tile.name + ' (가까운 색)'] : '(타일 없음)'))));
      box.appendChild(t);
      const W = Math.min(60, img.w), H = Math.min(60, img.h), k = Math.max(2, Math.min(8, Math.floor(420 / Math.max(W, H)))), pv = h('canvas', { width: W * k * 2, height: H * k * 2, className: 'thumb', style: 'width:' + W * k * 2 + 'px;height:' + H * k * 2 + 'px' });
      const x = pv.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#0b0c12'; x.fillRect(0, 0, pv.width, pv.height);
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const c = img.px[yy * img.w + xx]; if (!c) continue;
        const o = pl.find(q => q.c === c), tl = o && !o.obj && (o.d === 0 || cm.miss === 'near') ? o.tile : null, sp = tl && CE.byId(P.sprites, tl.sprite);
        if (sp) x.drawImage(CE.spriteCanvas(sp, 0), xx * k * 2, yy * k * 2, k * 2, k * 2); else { x.fillStyle = tl ? (tl.color || c) : c; x.fillRect(xx * k * 2, yy * k * 2, k * 2, k * 2); }
      }
      box.appendChild(pv);
    }
    function apply() {
      const img = source(); if (!img) { U.status('먼저 색(그림)을 넣으세요', 'bad'); return false; }
      snap();
      const W = Math.min(60, img.w), H = Math.min(60, img.h), made = {};
      if (cm.resize && (W !== map.w || H !== map.h)) resizeMap(map, Math.max(4, W), Math.max(4, H));
      let n = 0, miss = 0, placed = 0;
      for (let yy = 0; yy < Math.min(H, map.h); yy++) for (let xx = 0; xx < Math.min(W, map.w); xx++) {
        const c = img.px[yy * img.w + xx]; if (!c) continue;
        const co = cm.layer === 'cells' ? colorObj(P, c) : null;
        if (co) { // 이 색은 오브젝트: 그 칸에 있던 것을 치우고 새로 놓는다. 바닥은 왼쪽(없으면 위) 칸을 따른다
          const k = yy * map.w + xx, o2 = objFromColor(P, co, xx, yy);
          const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => { const ax = xx + d[0], ay = yy + d[1], ac = ax >= 0 && ay >= 0 && ax < img.w && ay < img.h ? img.px[ay * img.w + ax] : 0, ht = ac && !colorObj(P, ac) ? tileByColor(P, ac) : null; return ht && ht.tile; }).filter(Boolean);
          const floor = around.find(t => t.walk !== false) || P.tiles.find(t => t.walk !== false); // 옆 칸 중 걸을 수 있는 타일을 바닥으로
          if (floor) map.cells[k] = floor.id;
          if (o2) { if (o2.type === 'start') map.objects = map.objects.filter(q => q.type !== 'start'); map.objects = map.objects.filter(q => q.x !== xx || q.y !== yy); map.objects.push(o2); placed++; }
          continue;
        }
        const hit = tileByColor(P, c);
        let tl = hit && hit.d === 0 ? hit.tile : null;
        if (!tl) {
          miss++;
          if (cm.miss === 'near') tl = hit && hit.tile;
          else if (cm.miss === 'new') { tl = made[c] || (made[c] = { id: CE.uid('tl'), name: '색 ' + c, sprite: '', color: c, walk: true, tall: 0 }); if (!P.tiles.includes(tl)) P.tiles.push(tl); }
        }
        if (tl) { map[cm.layer][yy * map.w + xx] = tl.id; n++; }
      }
      tool.picked = -1; ed.touch(); ed.render();
      U.status(n + '칸을 깔았습니다' + (placed ? ' · 오브젝트 ' + placed + '개를 놓았습니다' : '') + (miss ? ' (맞는 색이 없던 칸 ' + miss + ')' : '') + (Object.keys(made).length ? ' · 새 타일 ' + Object.keys(made).length + '개 — "타일 종류 관리"에서 그림을 붙이세요' : '') + ' · 되돌리기: Ctrl+Z', 'ok');
    }
    draw();
    U.modal('색으로 맵 만들기 — ' + map.name, box, [['이 색대로 맵에 깔기', apply, 'pri'], ['닫기']], { sticky: true, onClose: () => ed.render() });
  }
  // 지금 맵을 색 그림으로 (한 칸 = 한 점). 그림판에서 고친 뒤 다시 "색으로 맵 만들기"로 들여올 수 있다
  function exportColorMap(P, map, layer) {
    const c = document.createElement('canvas'); c.width = map.w; c.height = map.h; const x = c.getContext('2d');
    for (let yy = 0; yy < map.h; yy++) for (let xx = 0; xx < map.w; xx++) { const tl = CE.byId(P.tiles, map[layer][yy * map.w + xx]); if (!tl) continue; x.fillStyle = normHex(tl.color) || '#555555'; x.fillRect(xx, yy, 1, 1); }
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = CE.Store.clean(map.name) + '_색지도.png'; a.click();
    U.status('맵을 색 그림(' + map.w + '×' + map.h + ')으로 저장했습니다', 'ok');
  }
  // 타일 시트(PNG) → 한 칸 크기로 잘라 그림과 타일을 한꺼번에 만든다. 색은 그림의 평균색으로 자동으로 붙는다
  async function importTileSheet(P, file, redraw) {
    let img; try { img = await readImage(file); } catch (e) { return U.status(e.message, 'bad'); }
    const ans = await U.ask('타일 한 칸의 크기 (픽셀)', '16', '시트 크기 ' + img.w + '×' + img.h + '. 16이면 16×16씩 잘라 타일로 만듭니다 (최대 64개, 빈 칸은 건너뜀)');
    const size = Math.max(4, Math.min(64, Number(ans) || 0)); if (!ans || !size) return;
    const base = file.name.replace(/\.[^.]+$/, ''); let n = 0;
    for (let ty = 0; ty + size <= img.h && n < 64; ty += size) for (let tx = 0; tx + size <= img.w && n < 64; tx += size) {
      const px = []; for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) px.push(img.px[(ty + yy) * img.w + tx + xx]);
      if (!px.some(Boolean)) continue;
      n++;
      const sp = { id: CE.uid('sp'), name: base + ' ' + n, cat: 'tile', w: size, h: size, px };
      P.sprites.push(sp);
      P.tiles.push({ id: CE.uid('tl'), name: base + ' ' + n, sprite: sp.id, color: uniqueColor(P, avgColor(px)), walk: true, tall: 0 });
    }
    ed.touch(); redraw();
    U.status(n ? '타일 ' + n + '개를 만들었습니다. 이름·색·걸을 수 있음을 손보세요' : '시트에서 타일을 찾지 못했습니다', n ? 'ok' : 'bad');
  }

  // 맵 편집은 두 탭으로 나뉜다. design = 맵 디자인(타일·겹·높이·이동 방향) · event = 맵 이벤트(오브젝트: 대화·NPC·적·기믹·문)
  function renderMaps(main, P, kind) {
      const design = kind === 'design';
      const map = CE.byId(P.maps, ed.sel.map) || P.maps[0];
      if (map) ed.sel.map = map.id;
      if (!CE.byId(P.tiles, tool.tile)) tool.tile = P.tiles[0].id;
      if (design ? tool.mode === 'obj' : tool.mode !== 'obj') { tool.mode = design ? 'tile' : 'obj'; tool.pasting = false; }
      if (tool.mode === 'up' || tool.mode === 'down') tool.mode = 'tile'; // 층 올리기·내리기 도구는 없어졌다
      const layers = map ? layerList(map) : [['cells', '바닥']], topDown = layers.map(l => l[0]).reverse();
      if (!layers.some(l => l[0] === tool.layer)) tool.layer = 'cells';
      if (design) tool.picked = -1;
      const list = h('div', { className: 'col list' });
      const newMap = (folder) => {
        const m = CE.normalize({ maps: [{ id: CE.uid('m'), name: '새 맵', folder: folder || '', w: 20, h: 12, bg: '#0b0c12', bgm: '', cells: new Array(240).fill(P.tiles[0].id), objects: [{ type: 'start', x: 1, y: 1 }], clearGoal: false }] }).maps[0];
        P.maps.push(m); ed.sel.map = m.id; ed.touch(); ed.render();
      };
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 맵', () => newMap(map ? map.folder : ''), 'pri'), U.btn('공통…', () => CE.commonEvents(), '', '공통 이벤트: 여러 이벤트가 불러 쓰는 명령 묶음'), U.btn('스테이지…', () => CE.stageManager(), '', '폴더에 든 방(맵)들을 무작위로 이어 가는 스테이지: 방을 해결하면 문이 열리고, 고른 문에 따라 다음 방이 정해집니다')));
      list.appendChild(U.folderList({ key: 'maps', items: P.maps, folderOf: m => m.folder, setFolder: (m, f) => { m.folder = f; }, isOn: m => m === map, onAdd: newMap,
        onPick: m => { ed.sel.map = m.id; tool.picked = -1; tool.selR = null; ed.render(); },
        row: m => [m.name, h('span', { className: 'sub' }, (P.settings.startMap === m.id ? '★ ' : '') + ((m.room || {}).kind ? CE.ROOM_KINDS[m.room.kind][0] + ' ' : '') + m.w + '×' + m.h)] }));
      main.appendChild(list);
      if (!map) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '맵이 없습니다.')));
      let stack = undos.get(map); if (!stack) undos.set(map, stack = []);
      const redos = stack.redo || (stack.redo = []);
      const shotNow = () => { const g2 = {}; gridsOf(map).forEach(k => { g2[k] = map[k]; }); return JSON.stringify({ g: g2, L: map.layers, o: map.objects, w: map.w, hh: map.h }); };
      const putBack = (s) => { const o = JSON.parse(s); Object.keys(o.g).forEach(k => { map[k] = o.g[k]; }); map.layers = o.L; map.objects = o.o; map.w = o.w; map.h = o.hh; tool.picked = -1; ed.touch(); ed.render(); };
      const snap = () => { stack.push(shotNow()); if (stack.length > 60) stack.shift(); redos.length = 0; };
      const undo = () => { const s = stack.pop(); if (!s) return U.status('되돌릴 것이 없습니다'); redos.push(shotNow()); putBack(s); };
      const redo = () => { const s = redos.pop(); if (!s) return U.status('다시 할 것이 없습니다'); stack.push(shotNow()); putBack(s); }; // 다시 하기 (Ctrl+Y · Ctrl+Shift+Z)

      // 맵 정보
      const tmp = { w: map.w, h: map.h };
      list.appendChild(h('h3', null, design ? '맵 정보 (디자인)' : '맵 정보 (이벤트)'));
      list.appendChild(U.row('이름', U.txt(map, 'name', { attrs: nameDone })));
      list.appendChild(U.row('폴더', U.folderInput(map, 'folder', P.maps)));
      if (design) {
        list.appendChild(U.row('크기', U.num(tmp, 'w', { min: 4, max: 60 }), '×', U.num(tmp, 'h', { min: 4, max: 60 })));
        list.appendChild(h('div', { className: 'bar' }, U.btn('크기 적용', () => { snap(); resizeMap(map, tmp.w, tmp.h); ed.touch(); ed.render(); }, 'mini')));
        list.appendChild(U.row('배경색', U.col(map, 'bg', { after: () => draw() })));
        list.appendChild(U.row('배경 그림', U.spritePick(map, 'bgSprite', { cat: 'bg' })));
        if (map.bgSprite) list.appendChild(U.row('', U.sel(map, 'bgFit', [['', '화면에 꽉 차게'], ['tile', '바둑판처럼 되풀이'], ['map', '맵 크기에 맞춰']]), h('span', { className: 'lbl', title: '카메라를 따라 움직이는 정도. 0 = 고정, 1 = 맵과 함께' }, '따라옴'), U.num(map, 'bgScroll', { min: 0, max: 1, step: 0.1, blank: true, ph: '0.3' })));
        if (map.bgSprite) list.appendChild(h('div', { className: 'hint' }, '바닥 겹을 지운 칸(우클릭)으로 배경 그림이 비쳐 보입니다. 하늘·먼 산·성벽 같은 원경에 씁니다.'));
        list.appendChild(h('div', { className: 'bar' }, U.btn('색으로 맵 만들기…', () => colorMapDialog(P, map, snap), 'mini', '색을 넣으면 그 색의 타일 그림(16×16)이 자동으로 깔립니다'),
          U.btn('색 그림으로 저장', () => exportColorMap(P, map, 'cells'), 'mini', '이 맵의 바닥을 한 칸 = 한 점인 PNG 로 저장합니다')));
        list.appendChild(h('div', { className: 'bar' }, U.btn('무작위 던전 설정…', () => genEditor(P, map, snap), 'mini' + (map.gen && map.gen.live ? ' on' : ''))));
        list.appendChild(h('div', { className: 'bar' }, U.btn('복제', () => { const n = JSON.parse(JSON.stringify(map)); n.id = CE.uid('m'); n.name += ' 복사'; P.maps.push(n); ed.sel.map = n.id; ed.touch(); ed.render(); }, 'mini', '같은 폴더에 똑같은 맵을 하나 더 만듭니다 (방을 여러 개 찍어 낼 때)'),
          U.btn('맵 삭제', async () => {
            if (P.maps.length < 2) return U.status('맵은 하나 이상 있어야 합니다', 'bad');
            if (!await U.sure('"' + map.name + '" 맵을 지울까요?')) return;
            P.maps.splice(P.maps.indexOf(map), 1); if (P.settings.startMap === map.id) P.settings.startMap = P.maps[0].id;
            ed.sel.map = null; ed.touch(); ed.render();
          }, 'mini bad')));
        list.appendChild(h('div', { className: 'hint' }, '여기는 보이는 모습만 만듭니다: 타일·겹·높이·이동 방향. 대화·NPC·적·기믹·문은 "맵 이벤트" 탭에서 같은 맵에 놓습니다.'));
      } else {
        const room = map.room || (map.room = {}), st = P.stages.find(q => q.start === map.id || q.boss === map.id || CE.inFolder(map, q.folder));
        list.appendChild(h('div', { className: 'bar' }, U.btn('시작 맵으로', () => { P.settings.startMap = map.id; ed.touch(); ed.render(); }, 'mini' + (P.settings.startMap === map.id ? ' on' : ''))));
        list.appendChild(U.row('배경음', U.pick(map, 'bgm', P.music, { none: '(기본)' })));
        if (CE.editModes) { list.appendChild(h('div', { className: 'hint' }, '이 맵에서 벌어지는 전투의 전투 방식 (어둠·유혹 — 지형 방식은 카드 대전 전용)')); list.appendChild(CE.editModes(map.modes || (map.modes = []))); }
        list.appendChild(U.row('입장대화', U.pick(map, 'intro', P.dialogs, { after: () => ed.render() })));
        if (map.intro) list.appendChild(h('div', { className: 'row' }, U.chk(map, 'introOnce', '처음 들어올 때 한 번만', { def: true })));
        list.appendChild(U.row('적 체력', U.num(map, 'foeHp', { min: 10, max: 999, step: 10, blank: true, ph: '100' }), '%'));
        list.appendChild(U.row('적 피해', U.num(map, 'foeDmg', { min: 10, max: 999, step: 10, blank: true, ph: '100' }), '%'));
        list.appendChild(h('div', { className: 'row' }, U.chk(map, 'clearGoal', '이 맵의 적을 다 잡으면 승리')));
        list.appendChild(h('div', { className: 'row' }, U.chk(map, 'waypoint', '이동 지점 (가 본 뒤 메뉴에서 빠른 이동)')));
        list.appendChild(h('h3', null, '방 설정'));
        list.appendChild(h('div', { className: 'hint' }, st ? '스테이지 "' + st.name + '"의 ' + (st.start === map.id ? '시작 방' : st.boss === map.id ? '보스 방' : '방') + '입니다.' : '어느 스테이지에도 들어 있지 않습니다. 스테이지의 폴더에 넣으면 "다음 방" 문으로 무작위로 이어집니다.'));
        list.appendChild(U.row('종류', U.sel(room, 'kind', Object.keys(CE.ROOM_KINDS).map(k => [k, k ? CE.ROOM_KINDS[k][0] : '(보통)']), { after: () => ed.render() })));
        list.appendChild(U.row('해결', U.sel(room, 'solve', [['', '적을 다 잡거나 기믹을 풀면'], ['kill', '적을 다 잡아야'], ['sw', '기믹을 풀어야 (스위치)'], ['both', '둘 다 해야']], { after: () => ed.render() })));
        if (room.solve !== 'kill') list.appendChild(U.row('기믹', swInput(P, room, 'sw')));
        if (room.solve !== 'kill') list.appendChild(h('div', { className: 'hint' }, '이 스위치가 켜지면 기믹을 푼 것입니다. 레버·상자 같은 NPC 이벤트의 "스위치 바꾸기" 명령으로 켭니다. 방에 새로 들어올 때마다 꺼집니다.'));
        list.appendChild(U.row('시작', U.sel(room, 'mode', [['', '전투 모드로 (카드)'], ['explore', '탐험 모드로 (카드 없이, 언제든 전환)']])));
        list.appendChild(U.row('나오는 곳', U.num(room, 'from', { min: 0, max: 99, blank: true, ph: '1' }), '~', U.num(room, 'to', { min: 0, max: 99, blank: true, ph: '끝' }), '번째'));
        list.appendChild(U.row('비중', U.num(room, 'weight', { min: 1, max: 99, blank: true, ph: '1' }), h('span', { className: 'hint' }, '클수록 자주')));
        list.appendChild(h('div', { className: 'hint' }, '문 오브젝트의 도착 맵을 "★ 다음 방"으로 두면 스테이지가 다음 방을 고릅니다. 문을 2~3개 놓으면 갈림길이 됩니다.'));
      }

      // 그리는 곳
      const TOP = 3 * HS + 4;
      const cv = h('canvas', { width: map.w * V.TW, height: map.h * V.TH + TOP + 4 });
      const x = cv.getContext('2d');
      let hover = null, down = false, lastKey = '', selDrag = null, raf = 0, passDir = 0, passOn = true, shape = null, anchor = null;
      const inShape = (tx, ty) => { const r = rectOf(shape.a, shape.b); if (tx < r.x || ty < r.y || tx >= r.x + r.w || ty >= r.y + r.h) return false; if (shape.kind !== 'ellipse') return true; const cx = r.x + r.w / 2, cy = r.y + r.h / 2, dx = (tx + 0.5 - cx) / (r.w / 2), dy = (ty + 0.5 - cy) / (r.h / 2); return dx * dx + dy * dy <= 1.02; };
      // 붓: 타일셋에서 여러 칸을 골랐으면 그 모양(brush), 아니면 타일 하나. (ox, oy) = 붓 기준점에서 떨어진 칸 수 → 그 자리에 올 타일
      const brushAt = (ox, oy) => { const b = tool.brush; if (!b) return tool.tile; return b.ids[(((oy % b.h) + b.h) % b.h) * b.w + (((ox % b.w) + b.w) % b.w)]; };
      // 겹 자동: 타일에 정해 둔 겹(가져올 때 정해지거나 타일셋에서 ☆ 로 바꾼 것)에 칠한다. 끄면 고른 겹에만
      const layerFor = (id) => { const tl = CE.byId(P.tiles, id); return tool.autoLayer && tl && tl.layer ? tl.layer : tool.layer; };
      const putTile = (tx, ty, id) => { if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h || !id) return; map[layerFor(id)][ty * map.w + tx] = id; };
      function draw(now) {
        cv.style.width = cv.width * tool.zoom + 'px';
        x.imageSmoothingEnabled = false;
        x.fillStyle = map.bg || '#0b0c12'; x.fillRect(0, 0, cv.width, cv.height);
        { const bgs = CE.byId(P.sprites, map.bgSprite); if (bgs) { x.globalAlpha = 0.7; x.drawImage(CE.spriteCanvas(bgs, 0), 0, 0, cv.width, cv.height); x.globalAlpha = 1; } }
        const mark = (sx, sy, text, colr) => { x.fillStyle = colr; x.fillRect(sx + 4, sy + 4, V.TW - 8, V.TH - 8); CE.Text.draw(x, text, sx + V.TW / 2, sy + 10, { color: '#000000', align: 'center' }); };
        const sr = selDrag || tool.selR;
        CE.drawMap(x, P, map, 0, -TOP, cv.width, cv.height, {
          grid: true, now: now || 0, roofAlpha: (map.layers.find(l => l.k === tool.layer) || {}).roof ? 0.9 : 0.5, hide: Object.fromEntries(layers.map(l => [l[0], tool.show[l[0]] === false])),
          onTile(tx, ty, sx, sy) {
            const lv = CE.mapUtil.cellH(map, tx, ty);
            if (lv) CE.Text.draw(x, (lv + 1) + '층', sx + 2, sy + 1, { color: 'rgba(255,255,255,.75)' });
            if (design && tool.mode === 'region' && map.region[ty * map.w + tx]) { const rg = map.region[ty * map.w + tx]; x.fillStyle = 'hsla(' + (rg * 47 % 360) + ',80%,55%,.45)'; x.fillRect(sx, sy, V.TW, V.TH); CE.Text.draw(x, String(rg), sx + V.TW / 2, sy + V.TH / 2 - 7, { color: '#ffffff', align: 'center' }); }
            if (shape && inShape(tx, ty)) { x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(sx, sy, V.TW, V.TH); }
            if (design && (tool.mode === 'pass' || tool.show.pass)) { // 이동 레이어: 빨간 변 = 그쪽으로 못 지나감, ✕ = 못 가는 칸, ○ = 벽이어도 갈 수 있는 칸
              const ps = CE.mapUtil.passAt(map, tx, ty), own = ps & 15, all = CE.mapUtil.edges(P, map, tx, ty), bl = CE.mapUtil.blocked(P, map, tx, ty);
              if (bl) { x.fillStyle = 'rgba(255,60,60,.22)'; x.fillRect(sx, sy, V.TW, V.TH); }
              if (ps & 16) CE.Text.draw(x, '✕', sx + V.TW / 2, sy + 10, { color: '#ff6b6b', align: 'center' });
              if (ps & 32) CE.Text.draw(x, '○', sx + V.TW / 2, sy + 10, { color: '#7dff8a', align: 'center' });
              [[1, 0, 0, V.TW, 4], [2, V.TW - 4, 0, 4, V.TH], [4, 0, V.TH - 4, V.TW, 4], [8, 0, 0, 4, V.TH]].forEach(e => { if (all & e[0]) { x.fillStyle = own & e[0] ? '#ff4d4d' : '#ff9d4d'; x.fillRect(sx + e[1], sy + e[2], e[3], e[4]); } });
            }
            const objs = !design || tool.show.obj ? map.objects : [];
            if (design) x.globalAlpha = 0.45; // 디자인 탭에서는 놓인 것이 흐리게만 보인다 (고치는 곳은 맵 이벤트 탭)
            objs.forEach((o, i) => { // 통로가 바꿀 칸들
              if (o.type !== 'gate' || tx < o.x || ty < o.y || tx >= o.x + (Number(o.w) || 1) || ty >= o.y + (Number(o.h) || 1)) return;
              x.fillStyle = i === tool.picked ? 'rgba(125,255,138,.42)' : 'rgba(125,255,138,.22)'; x.fillRect(sx, sy, V.TW, V.TH);
              x.strokeStyle = '#7dff8a'; x.setLineDash([3, 3]); x.strokeRect(sx + 1.5, sy + 1.5, V.TW - 3, V.TH - 3); x.setLineDash([]);
            });
            objs.forEach((o, i) => {
              if (o.x !== tx || o.y !== ty) return;
              if (o.type === 'event') { const es = CE.byId(P.sprites, ((o.pages || [])[0] || {}).sprite); if (es) { const b = CE.unitBox(P, (o.pages || [])[0] || {}, es); CE.drawSprite(x, es, sx + b.dx, sy + b.dy, b.sc); } x.strokeStyle = '#58c7ff'; x.strokeRect(sx + 2.5, sy + 2.5, V.TW - 5, V.TH - 5); if (!es) CE.Text.draw(x, 'EV', sx + V.TW / 2, sy + V.TH / 2 - 7, { color: '#8fd3ff', align: 'center' }); }
              else if (o.type === 'start') mark(sx, sy, '시작', '#7dff8a');
              else if (o.type === 'portal') mark(sx, sy, o.toMap === '@next' ? '다음' : o.hide ? '숨은 문' : '문', o.toMap === '@next' ? '#ffb347' : '#be8cff');
              else if (o.type === 'gate') CE.Text.draw(x, '통로', sx + V.TW / 2, sy + 10, { color: '#ffffff', align: 'center' });
              else if (o.type === 'spawner') {
                const sp = CE.byId(P.sprites, o.sprite);
                if (sp) { const b = CE.unitBox(P, o, sp); CE.drawSprite(x, sp, sx + b.dx, sy + b.dy, b.sc); } else CE.drawSpawner(x, o.style, o.color, sx, sy, now || 0);
                x.fillStyle = o.breakable === false ? '#aab0c8' : '#e0524c'; x.fillRect(sx + 3, sy + V.TH - 4, V.TW - 6, 3);
                CE.Text.draw(x, '스폰', sx + V.TW / 2, sy - 2, { color: '#d7a8ff', align: 'center' });
              }
              else {
                const ch = o.type === 'unit' ? CE.byId(P.chars, o.char) : null, tr = o.type === 'trap' ? CE.byId(P.traps, o.trap) : null;
                const sp = CE.byId(P.sprites, ch ? ch.sprite : tr ? tr.sprite : o.sprite);
                if (sp && tr) CE.drawSprite(x, sp, sx + ((V.TW - sp.w * V.ZOOM) >> 1), sy + V.TH - sp.h * V.ZOOM, V.ZOOM); else if (sp) { const b = CE.unitBox(P, ch || o, sp); CE.drawSprite(x, sp, sx + b.dx, sy + b.dy, b.sc); } else mark(sx, sy, o.type === 'npc' ? '말' : o.type === 'shop' ? '상점' : o.type === 'trap' ? '덫' : o.type === 'trigger' ? '자동' : '?', o.type === 'trigger' ? '#8fd3ff' : '#ffd75e');
                if (ch) { x.fillStyle = ch.side === 'enemy' ? '#e0524c' : '#59d36a'; x.fillRect(sx + 3, sy + V.TH - 4, V.TW - 6, 3); }
                if (o.type === 'shop') CE.Text.draw(x, '상점', sx + V.TW / 2, sy - 2, { color: '#ffd75e', align: 'center' });
              }
              if (i === tool.picked) { x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.strokeRect(sx + 1, sy + 1, V.TW - 2, V.TH - 2); x.lineWidth = 1; }
            });
            x.globalAlpha = 1;
            if (sr && tx >= sr.x && ty >= sr.y && tx < sr.x + sr.w && ty < sr.y + sr.h) { x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(sx, sy, V.TW, V.TH); }
            if (tool.pasting && tool.clip && hover && tx >= hover.x && ty >= hover.y && tx < hover.x + tool.clip.w && ty < hover.y + tool.clip.h) { x.fillStyle = 'rgba(125,255,138,.3)'; x.fillRect(sx, sy, V.TW, V.TH); }
            if (hover && hover.x === tx && hover.y === ty) { x.strokeStyle = '#ffd75e'; x.strokeRect(sx + 0.5, sy + 0.5, V.TW - 1, V.TH - 1); }
          }
        });
      }
      const loop = (t) => { draw(t); raf = requestAnimationFrame(loop); };
      const at = (e) => { const r = cv.getBoundingClientRect(); return CE.tileAt(P, map, (e.clientX - r.left) / tool.zoom, (e.clientY - r.top) / tool.zoom - TOP); };
      const rectOf = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 });
      function use(e, first, tt) {
        const t = tt || at(e); if (!t) return;
        const k = t.x + ',' + t.y, i = t.y * map.w + t.x, erase = e.buttons === 2;
        if (tool.pasting && first) {
          const c = tool.clip;
          for (let yy = 0; yy < c.h; yy++) for (let xx = 0; xx < c.w; xx++) { const X2 = t.x + xx, Y2 = t.y + yy; if (X2 < map.w && Y2 < map.h) gridsOf(map).forEach(g => { if (c[g]) map[g][Y2 * map.w + X2] = c[g][yy * c.w + xx]; }); }
          return ed.touch();
        }
        if (tool.mode === 'select') { if (first) { selDrag = null; tool.selR = null; selDrag = { a: t, x: t.x, y: t.y, w: 1, h: 1 }; } else if (selDrag) Object.assign(selDrag, rectOf(selDrag.a, t)); return; }
        if (!first && k === lastKey) return;
        lastKey = k;
        if (tool.mode === 'pass') {
          let v = map.pass[i] | 0;
          if (tool.pass === 'clear') v = 0;
          else { // 이미 막아 둔 것을 다시 누르면 풀린다 (우클릭도 풀기). 끌면 처음 누른 칸에서 정해진 대로(막기 또는 풀기) 이어서 칠해진다
            let bit = tool.pass === 'x' ? 16 : 32;
            if (tool.pass === 'edge') {
              if (first) { const r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / tool.zoom / V.TW - t.x, fy = ((e.clientY - r.top) / tool.zoom - TOP + CE.mapUtil.visH(P, map, t.x, t.y) * HS) / V.TH - t.y, d = [fy, 1 - fx, 1 - fy, fx]; passDir = d.indexOf(Math.min(...d)); }
              bit = 1 << passDir;
            }
            if (first) passOn = !erase && !(v & bit);
            if (passOn) { if (bit === 16) v &= ~32; if (bit === 32) v &= ~16; v |= bit; } else v &= ~bit;
          }
          map.pass[i] = v;
        }
        else if (tool.mode === 'region') { const rn = Math.max(1, Math.min(99, Number(tool.region) || 1)); if (first) passOn = !erase && map.region[i] !== rn; map.region[i] = passOn ? rn : 0; } // 같은 번호를 다시 누르면 지워진다
        else if (tool.mode === 'tile') {
          if (e.altKey || tool.draw === 'pick') { // 스포이드: 맨 위 겹부터 찾아 그 타일을 고른다
            const lay = topDown.find(l2 => map[l2][i] && (l2 === 'cells' || tool.show[l2] !== false));
            if (lay) { tool.tile = map[lay][i]; tool.layer = lay; tool.brush = null; if (tool.draw === 'pick') tool.draw = 'pen'; down = false; ed.render(); }
            return;
          }
          if (erase) { const lay = tool.autoLayer ? (topDown.find(l2 => map[l2][i] && (l2 === 'cells' || tool.show[l2] !== false)) || 'cells') : tool.layer; map[lay][i] = ''; } // 겹 자동이면 맨 위에 놓인 것부터 지운다. 바닥을 지우면 빈 칸(배경이 비쳐 보임)
          else if (tool.draw === 'rect' || tool.draw === 'ellipse') { if (first) shape = { kind: tool.draw, a: t, b: t }; else if (shape) shape.b = t; return; }
          else if (tool.draw === 'fill') {
            if (!first) return;
            const lay = layerFor(tool.tile), gr = map[lay], from = gr[i], seen = new Set([i]), q = [i];
            while (q.length) { const c = q.pop(), cx = c % map.w, cy = (c / map.w) | 0; gr[c] = brushAt(cx - t.x, cy - t.y) || gr[c]; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const nx = cx + d[0], ny = cy + d[1], nk = ny * map.w + nx; if (nx >= 0 && ny >= 0 && nx < map.w && ny < map.h && !seen.has(nk) && gr[nk] === from) { seen.add(nk); q.push(nk); } }); }
          }
          else if (first) { anchor = t; const b = tool.brush; if (b) { for (let by = 0; by < b.h; by++) for (let bx = 0; bx < b.w; bx++) putTile(t.x + bx, t.y + by, b.ids[by * b.w + bx]); } else putTile(t.x, t.y, tool.tile); }
          else putTile(t.x, t.y, brushAt(t.x - (anchor || t).x, t.y - (anchor || t).y));
        }
        else if (tool.mode === 'up') map.heights[i] = Math.max(0, Math.min(3, (map.heights[i] || 0) + (erase ? -1 : 1)));
        else if (tool.mode === 'down') map.heights[i] = Math.max(0, (map.heights[i] || 0) - 1);
        else if (tool.mode === 'obj' && first) {
          const here = map.objects.findIndex(o => o.x === t.x && o.y === t.y);
          if (erase) { if (here >= 0) map.objects.splice(here, 1); tool.picked = -1; }
          else if (here >= 0) { // 같은 것을 잇달아 두 번 누르면 편집 창 (화면을 다시 그리므로 dblclick 대신 직접 잰다)
            const hit = tool.lastHit, now2 = Date.now(), o2 = map.objects[here];
            tool.lastHit = { i: here, t: now2 }; if (o2.type !== tool.obj || tool.quick) U.status('이 칸에는 이미 놓인 것이 있습니다 (한 칸에 하나). 두 번 누르면 고치고, 우클릭하면 지웁니다'); tool.picked = here;
            if (hit && hit.i === here && now2 - hit.t < 450) { tool.lastHit = null; ed.render(); if (o2.type === 'event') return CE.eventEditor(P, map, o2); if (o2.type === 'npc' || o2.type === 'trigger') return eventEditor(P, o2); return; }
          }
          else if (tool.obj === 'event' || tool.quick) { const o = CE.quickEvent(P, tool.quick || 'blank', map, t.x, t.y); tool.quick = ''; map.objects.push(o); tool.picked = map.objects.length - 1; ed.touch(); ed.render(); return CE.eventEditor(P, map, o); }
          else {
            if (tool.obj === 'start') map.objects = map.objects.filter(o => o.type !== 'start');
            const o = { type: tool.obj, x: t.x, y: t.y };
            if (tool.obj === 'unit') { const c = CE.byId(P.chars, tool.char) || P.chars.find(c => c.side === 'enemy' || c.side === 'ally'); if (!c) return U.status('적이나 아군 캐릭터를 먼저 만드세요', 'bad'); o.char = c.id; }
            if (tool.obj === 'npc') Object.assign(o, { name: '이름', sprite: '', text: '안녕하세요.', pages: [] });
            if (tool.obj === 'shop') Object.assign(o, { name: '상점', sprite: '', text: '어서 오세요.', goods: [] });
            if (tool.obj === 'trigger') Object.assign(o, { name: '', auto: 'step', once: true, pages: [{ cond: { t: 'none', k: '' }, text: '', choices: [], acts: [] }] });
            if (tool.obj === 'portal') Object.assign(o, P.stages.some(q => q.start === map.id || CE.inFolder(map, q.folder)) ? { toMap: '@next', tx: 1, ty: 1, cond: { t: 'room', k: '' }, lockText: '' } : { toMap: (P.maps.find(m => m !== map) || map).id, tx: 1, ty: 1 }); // 스테이지의 방이면 기본이 '다음 방' 문
            if (tool.obj === 'spawner') {
              const foe = P.chars.find(c => c.side === 'enemy'); if (!foe) return U.status('적 캐릭터를 먼저 만드세요', 'bad');
              Object.assign(o, { name: '스포너', sprite: '', style: 'portal', color: '#b455ff', chars: [foe.id], every: 3, steps: 6, range: 6, max: 2, total: 0, radius: 2, breakable: true, hp: 12, gold: 10, exp: 5, aggro: 2, sw: '', killKids: false, vanish: false, loot: true });
            }
            if (tool.obj === 'gate') Object.assign(o, { w: 1, h: 1, tile: (P.tiles.find(t => t.walk !== false) || P.tiles[0]).id, height: '', keepDeco: false, cam: true, cond: { t: 'clear', k: '' }, text: '새로운 길이 열렸다!' });
            if (tool.obj === 'trap') { const tr = CE.byId(P.traps, tool.trap) || P.traps[0]; if (!tr) return U.status('"이펙트" 탭에서 덫을 먼저 만드세요', 'bad'); o.trap = tr.id; }
            map.objects.push(o); tool.picked = map.objects.length - 1;
          }
          ed.touch(); return ed.render();
        } else return;
        ed.touch();
      }
      let lastT = null;
      cv.addEventListener('mousedown', (e) => { e.preventDefault(); if (!(tool.mode === 'select' && !tool.pasting)) snap(); down = true; lastT = at(e); use(e, true); });
      cv.addEventListener('mousemove', (e) => {
        hover = at(e);
        if (!down || tool.mode === 'obj' || tool.pasting) return;
        const t = hover, joins = (tool.mode === 'tile' && tool.draw === 'pen' && !e.altKey) || tool.mode === 'pass' || tool.mode === 'region';
        if (t && lastT && joins && Math.max(Math.abs(t.x - lastT.x), Math.abs(t.y - lastT.y)) > 1) { // 마우스를 빨리 끌면 칸을 건너뛴다 → 사이 칸을 차례로 칠한다
          const n = Math.max(Math.abs(t.x - lastT.x), Math.abs(t.y - lastT.y));
          for (let i = 1; i <= n; i++) use(e, false, { x: Math.round(lastT.x + (t.x - lastT.x) * i / n), y: Math.round(lastT.y + (t.y - lastT.y) * i / n) });
        } else use(e, false);
        if (t) lastT = t;
      });
      cv.addEventListener('mouseleave', () => { hover = null; });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      const up = () => {
        if (shape) { const r = rectOf(shape.a, shape.b); for (let yy = r.y; yy < r.y + r.h; yy++) for (let xx = r.x; xx < r.x + r.w; xx++) if (inShape(xx, yy)) putTile(xx, yy, brushAt(xx - r.x, yy - r.y)); shape = null; ed.touch(); }
        down = false; if (selDrag) { tool.selR = { x: selDrag.x, y: selDrag.y, w: selDrag.w, h: selDrag.h }; selDrag = null; ed.render(); } };
      const onKey = (e) => { if (e.key === 'Escape' && (tool.selR || tool.pasting || tool.brush) && !document.querySelector('.modalbg')) { tool.selR = null; tool.pasting = false; tool.brush = null; ed.render(); return; } if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('.modalbg')) { e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) redo(); else undo(); } };
      window.addEventListener('mouseup', up); window.addEventListener('keydown', onKey);
      ed.cleanup = () => { window.removeEventListener('mouseup', up); window.removeEventListener('keydown', onKey); cancelAnimationFrame(raf); };

      const modeBtn = (m, label, title) => U.btn(label, () => { tool.mode = m; tool.pasting = false; ed.render(); }, tool.mode === m && !tool.pasting ? 'on' : '', title);
      const bar = design
        ? h('div', { className: 'bar' }, modeBtn('tile', '타일 칠하기'), modeBtn('pass', '이동 (통행)', '벽 이동 금지, 칸마다 지나갈 수 없는 방향 정하기'), modeBtn('region', '영역', '칸에 영역 번호를 칠합니다. 이벤트 조건·코드(api.region)에서 "주인공이 몇 번 영역에 있나"로 씁니다'), modeBtn('select', '영역 선택'),
          U.btn('되돌리기', undo, '', 'Ctrl+Z'), U.btn('다시 하기', redo, '', 'Ctrl+Y'), h('span', { className: 'grow' }),
          U.chk(tool.show, 'pass', '이동'), U.chk(tool.show, 'obj', '놓인 것'), ' 확대', U.sel(tool, 'zoom', [[1, '100%'], [1.5, '150%'], [2, '200%'], [3, '300%']], { num: true }))
        : h('div', { className: 'bar' }, h('b', null, '오브젝트 놓기'), U.btn('되돌리기', undo, '', 'Ctrl+Z'), U.btn('다시 하기', redo, '', 'Ctrl+Y'), h('span', { className: 'grow' }),
          U.chk(tool.show, 'top', '위 레이어'), ' 확대', U.sel(tool, 'zoom', [[1, '100%'], [1.5, '150%'], [2, '200%'], [3, '300%']], { num: true }));
      const sub = h('div', { className: 'bar' });
      if (tool.pasting) sub.appendChild(h('span', { className: 'hint', style: 'color:var(--ok)' }, '붙일 곳의 왼쪽 위 칸을 누르세요. 여러 번 찍을 수 있습니다. 끝내려면 다른 도구를 고르세요.'));
      else if (tool.mode === 'tile') {
        DRAWS.forEach(d => sub.appendChild(U.btn(d[1], () => { tool.draw = d[0]; ed.render(); }, 'mini' + (tool.draw === d[0] ? ' on' : ''), d[2])));
        sub.appendChild(h('span', { className: 'hint' }, '│'));
        sub.appendChild(h('span', { className: 'hint' }, '칠하는 곳: '), h('b', null, (layers.find(l => l[0] === tool.layer) || ['', ''])[1] + ' 레이어'));
        sub.appendChild(h('span', { className: 'hint' }, '│'));
        { const ct = CE.byId(P.tiles, tool.tile); sub.appendChild(h('span', { className: 'pickbtn on', style: 'display:inline-flex;align-items:center;gap:4px;padding:1px 6px' }, U.thumb(CE.byId(P.sprites, ct.sprite), 22), ct.name)); }
        sub.appendChild(h('span', { className: 'hint' }, '타일은 오른쪽 격자에서 고릅니다 · 우클릭: 지우기'));
        // 색을 넣으면 그 색의 타일이 골라진다
        const pickByColor = (v) => { const c = normHex(v), hit = c && tileByColor(P, c); if (!hit) return U.status('색 코드를 알 수 없습니다: ' + v, 'bad'); tool.tile = hit.tile.id; tool.hex = c; U.status(c + ' → ' + hit.tile.name + (hit.d ? ' (가장 가까운 색)' : ''), 'ok'); ed.render(); };
        sub.appendChild(h('span', { className: 'hint' }, ' 색으로 고르기'));
        sub.appendChild(h('input', { type: 'color', value: tool.hex || normHex((CE.byId(P.tiles, tool.tile) || {}).color) || '#000000', title: '색을 고르면 그 색의 타일이 골라집니다', onchange: (e) => pickByColor(e.target.value) }));
        sub.appendChild(h('input', { type: 'text', value: '', placeholder: '#색코드', style: 'width:76px', spellcheck: false, title: '색 코드를 쓰고 Enter', onkeydown: (e) => { if (e.key === 'Enter') pickByColor(e.target.value); } }));
      } else if (tool.mode === 'obj') {
        sub.appendChild(U.sel(tool, 'obj', OBJ, { after: () => ed.render() }));
        if (tool.obj === 'unit') {
          const cs = P.chars.filter(c => c.side === 'enemy' || c.side === 'ally');
          if (!CE.byId(cs, tool.char)) tool.char = cs[0] ? cs[0].id : null;
          sub.appendChild(U.sel(tool, 'char', cs.map(c => [c.id, (c.side === 'enemy' ? '적: ' : '아군: ') + c.name])));
        }
        if (tool.obj === 'trap') { if (!CE.byId(P.traps, tool.trap)) tool.trap = P.traps[0] ? P.traps[0].id : null; sub.appendChild(U.sel(tool, 'trap', P.traps.map(t => [t.id, t.name]))); }
        sub.appendChild(h('span', { className: 'hint' }, '빈 칸 클릭: 놓기 · 놓인 것 클릭: 고르기 · 두 번 클릭: 편집 창 · 우클릭: 지우기'));
        sub.appendChild(h('span', { className: 'hint' }, ' │ 빠른 이벤트'));
        CE.QUICK_EVENTS.forEach(q => sub.appendChild(U.btn(q[1], () => { tool.quick = tool.quick === q[0] ? '' : q[0]; ed.render(); }, 'mini' + (tool.quick === q[0] ? ' on' : ''), q[2])));
      } else if (tool.mode === 'select') {
        const r = tool.selR;
        sub.appendChild(h('span', { className: 'hint' }, r ? '선택: ' + r.w + '×' + r.h + ' 칸' : '맵 위를 끌어서 네모 영역을 잡으세요.'));
        if (r) sub.appendChild(U.btn('선택 해제', () => { tool.selR = null; ed.render(); }, 'mini', 'Esc'));
        sub.appendChild(U.btn('복사', () => { if (!r) return; const c = { w: r.w, h: r.h }; gridsOf(map).forEach(g => { c[g] = []; for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) c[g].push(map[g][(r.y + yy) * map.w + r.x + xx]); }); tool.clip = c; U.status('복사했습니다. "붙여넣기"를 누른 뒤 맵을 누르세요. 다른 맵에도 붙일 수 있습니다.', 'ok'); ed.render(); }, 'mini'));
        sub.appendChild(U.btn('붙여넣기', () => { if (!tool.clip) return U.status('먼저 영역을 복사하세요', 'bad'); tool.pasting = true; tool.selR = null; ed.render(); }, 'mini'));
        sub.appendChild(U.btn('선택한 곳 비우기', () => { if (!r) return; snap(); for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) { const i = (r.y + yy) * map.w + r.x + xx; gridsOf(map).forEach(g => { map[g][i] = g === 'cells' ? P.tiles[0].id : g === 'heights' || g === 'pass' || g === 'region' ? 0 : ''; }); } ed.touch(); }, 'mini'));
      } else if (tool.mode === 'region') {
        sub.append('영역 번호 ', U.num(tool, 'region', { min: 1, max: 99 }), U.btn('이 번호 모두 지우기', () => { snap(); const rn = Number(tool.region) || 1; map.region = map.region.map(v2 => (v2 === rn ? 0 : v2)); ed.touch(); }, 'mini'), U.btn('영역 모두 지우기', () => { snap(); map.region = map.region.map(() => 0); ed.touch(); }, 'mini bad'), h('span', { className: 'hint' }, '칠하기: 클릭·끌기 · 지우기: 칠한 칸을 다시 누르거나 우클릭 · 쓰는 곳: 이벤트 쪽 조건 "그 밖의 조건 → 주인공이 영역에", 코드 api.region()'));
      } else if (tool.mode === 'pass') {
        PASS.forEach(b => sub.appendChild(U.btn(b[1], () => { tool.pass = b[0]; ed.render(); }, 'mini' + (tool.pass === b[0] ? ' on' : ''))));
        sub.appendChild(h('span', { className: 'hint' }, tool.pass === 'edge' ? '칸의 위·아래·왼쪽·오른쪽 가장자리 가까이를 누르면 그 변이 빨갛게 막힙니다 (계단 난간, 울타리). 막힌 변을 다시 누르면 풀립니다 · 주황 변은 타일 종류가 기본으로 막은 방향' : '빨갛게 덮인 칸은 지금 갈 수 없는 칸입니다 (벽 타일 포함). 칠한 칸을 다시 누르면 풀립니다'));
      } else sub.appendChild(h('span', { className: 'hint' }, '높이가 1층 차이 나는 칸끼리만 오르내릴 수 있습니다. 2층 이상 차이는 절벽이 됩니다. 우클릭: 반대로'));
      main.appendChild(h('div', { className: 'col form', style: 'display:flex;flex-direction:column' }, bar, sub,
        h('div', { className: 'scroll', style: 'flex:1;min-height:0;border:1px solid var(--line);background:#101218' }, cv)));

      // 오른쪽: 디자인 탭 = 타일 격자(폴더별) · 이벤트 탭 = 고른 오브젝트
      const side = h('div', { className: 'col side' });
      const o = design ? null : map.objects[tool.picked];
      if (design) {
        const folders = [...new Set(P.tiles.map(tl => tl.folder || ''))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
        if (tool.tfolder !== '*' && !folders.includes(tool.tfolder)) tool.tfolder = '*';
        side.appendChild(h('div', { className: 'bar' }, h('b', null, '타일 ' + P.tiles.length), h('span', { className: 'grow' }), U.btn('타일 종류 관리', tileManager, 'mini')));
        side.appendChild(h('h3', null, '레이어'));
        const LL = map.layers, rer2 = () => { ed.touch(); ed.render(); };
        topDown.forEach(k => { // 위에 그려지는 레이어가 목록에서도 위
          const li = LL.findIndex(l => l.k === k), L = LL[li];
          side.appendChild(h('div', { className: 'layer' + (tool.layer === k ? ' on' : ''), onclick: () => { tool.layer = k; tool.mode = 'tile'; tool.pasting = false; ed.render(); } },
            h('input', { type: 'checkbox', checked: tool.show[k] !== false, title: '보이기 · 숨기기', onclick: (e) => e.stopPropagation(), onchange: (e) => { tool.show[k] = e.target.checked; } }),
            h('b', { title: '칸 ' + map[k].filter(Boolean).length + '개' }, L ? L.name : '바닥'), h('span', { className: 'sub' }, L ? (L.roof ? '들어가면 투명' : '') : '맨 아래 (고정)'),
            L ? h('span', { className: 'ops', onclick: (e) => e.stopPropagation() },
              U.btn(L.over ? '캐릭터 위' : '캐릭터 아래', () => { L.over = !L.over; if (!L.over) delete L.roof; rer2(); }, 'mini' + (L.over ? ' on' : ''), '캐릭터보다 위에 그릴지(가림) 아래에 그릴지(발밑·뒤). 누르면 바뀝니다'),
              U.btn('▲', () => { if (li < LL.length - 1) { LL.splice(li + 1, 0, LL.splice(li, 1)[0]); rer2(); } }, 'mini', '위로'),
              U.btn('▼', () => { if (li > 0) { LL.splice(li - 1, 0, LL.splice(li, 1)[0]); rer2(); } }, 'mini', '아래로'),
              U.btn('✎', async () => { const n = await U.ask('레이어 이름', L.name); if (n) { L.name = n; rer2(); } }, 'mini', '이름 바꾸기'),
              U.btn('✕', async () => { if (map[k].some(Boolean) && !await U.sure('"' + L.name + '" 레이어와 거기 칠한 것을 모두 지울까요?')) return; snap(); LL.splice(li, 1); if (['deco', 'top', 'roof'].includes(k)) map[k] = map[k].map(() => ''); else delete map[k]; if (tool.layer === k) tool.layer = 'cells'; rer2(); }, 'mini bad', '레이어 지우기')) : ''));
        });
        side.appendChild(h('div', { className: 'bar' }, U.btn('+ 레이어', async () => {
          const n = await U.ask('새 레이어 이름', '레이어 ' + (LL.length + 1), '지금 고른 레이어 바로 위에 생깁니다. 캐릭터 위/아래와 순서는 만든 뒤에 바꿀 수 있습니다.'); if (!n) return;
          snap(); const k = 'L' + CE.uid('').replace(/[^a-z0-9]/gi, ''), at = LL.findIndex(l => l.k === tool.layer), base = LL[at];
          map[k] = new Array(map.w * map.h).fill(''); LL.splice(at + 1, 0, { k, name: n, over: !!(base && base.over) }); tool.layer = k; tool.mode = 'tile'; rer2();
        }, 'pri'), U.btn('복제', () => { const at = LL.findIndex(l => l.k === tool.layer); snap(); const k = 'L' + CE.uid('').replace(/[^a-z0-9]/gi, ''); map[k] = map[tool.layer].slice(); LL.splice(at + 1, 0, { k, name: (at >= 0 ? LL[at].name : '바닥') + ' 복사', over: at >= 0 && !!LL[at].over }); tool.layer = k; rer2(); }, 'mini', '고른 레이어를 그대로 하나 더'),
          U.btn('비우기', async () => { if (!await U.sure('"' + (layers.find(l => l[0] === tool.layer) || ['', ''])[1] + '" 레이어에 칠한 것을 모두 지울까요?')) return; snap(); map[tool.layer] = map[tool.layer].map(() => ''); rer2(); }, 'mini'),
          U.chk(tool, 'autoLayer', '자동', { after: () => ed.render(), })));
        if (map.heights.some(Boolean)) side.appendChild(h('div', { className: 'bar' }, U.btn('예전 "층(높이)" 모두 없애기', () => { snap(); map.heights = map.heights.map(() => 0); ed.touch(); ed.render(); }, 'mini', '이 맵에는 예전 방식의 층 높이가 남아 있습니다. 누르면 모두 평평해집니다')));
        if (folders.length > 1) side.appendChild(h('div', { className: 'bar' }, [['*', '전체']].concat(folders.map(f => [f, f ? '📁 ' + f : '(폴더 없음)'])).map(f => U.btn(f[1] + ' ' + (f[0] === '*' ? P.tiles.length : P.tiles.filter(tl => (tl.folder || '') === f[0]).length), () => { tool.tfolder = f[0]; ed.render(); }, 'mini' + (tool.tfolder === f[0] ? ' on' : '')))));
        const tq = h('input', { type: 'text', className: 'grow', placeholder: '타일 찾기', value: tool.tq || '', oninput: (e) => { tool.tq = e.target.value; fill(); } });
        side.appendChild(h('div', { className: 'bar' }, tq));
        const gridEl = h('div', { className: 'tilegrid' });
        const fill = () => {
          gridEl.textContent = '';
          P.tiles.filter(tl => (tool.tfolder === '*' || (tl.folder || '') === tool.tfolder) && (!tool.tq || tl.name.includes(tool.tq))).forEach(tl => gridEl.appendChild(h('div', { className: 'cell' + (tool.tile === tl.id ? ' on' : '') + (tl.walk === false ? ' no' : ''), title: tl.name + (tl.walk === false ? ' (걸을 수 없음)' : '') + (tl.pass ? ' · 막힌 방향 있음' : ''),
            onclick: () => { tool.tile = tl.id; tool.mode = 'tile'; tool.pasting = false; ed.render(); } }, U.thumb(CE.byId(P.sprites, tl.sprite), 32), tl.name)));
          if (!gridEl.children.length) gridEl.appendChild(h('div', { className: 'hint' }, '이 폴더에 타일이 없습니다.'));
        };
        // 타일셋(가져온 그림 한 장을 칸으로 자른 것)의 폴더를 고르면 원래 그림의 배치 그대로 보여 준다: 끌어서 여러 칸을 한꺼번에 골라 찍는다
        const setTiles = tool.tfolder !== '*' && !tool.tq ? P.tiles.filter(tl => (tl.folder || '') === tool.tfolder && tl.set) : [], ts = setTiles.length ? CE.byId(P.tilesets, setTiles[0].set) : null;
        if (ts) {
          const cell = Math.max(16, Math.min(34, Math.floor(272 / ts.cols))), pc = h('canvas', { width: ts.cols * cell, height: ts.rows * cell, className: 'thumb', style: 'cursor:crosshair;image-rendering:pixelated' });
          const byPos = {}; setTiles.forEach(tl => { byPos[tl.gx + ',' + tl.gy] = tl; });
          let pd = null;
          const sel = () => { if (pd) return { x: Math.min(pd.x0, pd.x1), y: Math.min(pd.y0, pd.y1), w: Math.abs(pd.x1 - pd.x0) + 1, h: Math.abs(pd.y1 - pd.y0) + 1 }; if (tool.brush && tool.brush.set === ts.id) return tool.brush.r; const ct = CE.byId(setTiles, tool.tile); return ct ? { x: ct.gx, y: ct.gy, w: 1, h: 1 } : null; };
          const pdraw = () => {
            const px = pc.getContext('2d'); px.imageSmoothingEnabled = false; px.fillStyle = '#101218'; px.fillRect(0, 0, pc.width, pc.height);
            for (let gy = 0; gy < ts.rows; gy++) for (let gx = 0; gx < ts.cols; gx++) if ((gx + gy) % 2) { px.fillStyle = '#171a24'; px.fillRect(gx * cell, gy * cell, cell, cell); }
            setTiles.forEach(tl => { const sp = CE.byId(P.sprites, tl.sprite); if (sp) px.drawImage(CE.spriteCanvas(sp, 0), tl.gx * cell, tl.gy * cell, cell, cell);
              if (tool.pal !== 'pick' || tl.walk === false) CE.Text.draw(px, tl.walk === false ? '✕' : tl.layer === 'top' || tl.layer === 'roof' ? '☆' : '○', tl.gx * cell + cell / 2, tl.gy * cell + cell / 2 - 7, { color: tl.walk === false ? '#ff6b6b' : tl.layer === 'top' || tl.layer === 'roof' ? '#ffe27a' : 'rgba(255,255,255,.75)', align: 'center', shadow: true }); });
            const r = sel(); if (r) { px.strokeStyle = '#000000'; px.lineWidth = 3; px.strokeRect(r.x * cell + 1.5, r.y * cell + 1.5, r.w * cell - 3, r.h * cell - 3); px.strokeStyle = '#ffffff'; px.lineWidth = 1; px.strokeRect(r.x * cell + 1.5, r.y * cell + 1.5, r.w * cell - 3, r.h * cell - 3); }
          };
          const cellAt = (e) => { const r = pc.getBoundingClientRect(); return [Math.max(0, Math.min(ts.cols - 1, Math.floor((e.clientX - r.left) / cell))), Math.max(0, Math.min(ts.rows - 1, Math.floor((e.clientY - r.top) / cell)))]; };
          pc.addEventListener('mousedown', (e) => {
            e.preventDefault(); const [gx, gy] = cellAt(e), tl = byPos[gx + ',' + gy];
            if (tool.pal === 'pass') { if (tl) { tl.walk = tl.walk === false; ed.touch(); pdraw(); } return; }
            if (tool.pal === 'star') { if (tl) { if (tl.layer === 'top') tl.layer = tl.layer0 || 'deco'; else { tl.layer0 = tl.layer || 'deco'; tl.layer = 'top'; } ed.touch(); pdraw(); } return; }
            pd = { x0: gx, y0: gy, x1: gx, y1: gy }; pdraw();
          });
          pc.addEventListener('mousemove', (e) => { if (!pd) return; const [gx, gy] = cellAt(e); pd.x1 = gx; pd.y1 = gy; pdraw(); });
          const pdone = () => {
            if (!pd) return; const r = sel(); pd = null;
            const ids = []; for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) ids.push((byPos[(r.x + xx) + ',' + (r.y + yy)] || {}).id || '');
            const first = ids.find(Boolean); if (!first) return pdraw();
            tool.tile = first; tool.brush = ids.length > 1 ? { w: r.w, h: r.h, ids, set: ts.id, r } : null; tool.mode = 'tile'; tool.pasting = false; if (tool.draw === 'pick') tool.draw = 'pen'; ed.render();
          };
          pc.addEventListener('mouseup', pdone); pc.addEventListener('mouseleave', pdone);
          pdraw();
          side.appendChild(h('div', { className: 'bar' }, [['pick', '타일 고르기', '눌러서 한 칸, 끌어서 여러 칸을 한꺼번에 고릅니다'], ['pass', '통행 ○ ✕', '누를 때마다 걸을 수 있음(○) / 없음(✕)이 바뀝니다'], ['star', '☆ 캐릭터 위', '☆ 타일은 "앞 장식" 겹에 칠해져 캐릭터를 가립니다 (나무 윗부분, 지붕, 간판)']].map(m => U.btn(m[1], () => { tool.pal = m[0]; ed.render(); }, 'mini' + (tool.pal === m[0] ? ' on' : ''), m[2]))));
          side.appendChild(h('div', { className: 'scroll', style: 'max-height:52vh;overflow:auto;border:1px solid var(--line)' }, pc));
          side.appendChild(h('div', { className: 'hint' }, tool.brush && tool.brush.set === ts.id ? '고른 붓: ' + tool.brush.w + '×' + tool.brush.h + '칸. 맵을 누르면 그 모양대로 찍히고, 사각형·채우기는 이 무늬로 채웁니다.' : '끌어서 여러 칸을 고르면 건물·나무처럼 큰 그림을 한 번에 찍을 수 있습니다.'));
        } else {
        if (tool.brush) tool.brush = null;
        fill();
        side.appendChild(gridEl);
        }
        side.appendChild(h('div', { className: 'hint' }, '빨간 이름 = 걸을 수 없는 타일. 폴더는 "타일 종류 관리"에서 타일마다 적습니다.'));
        side.appendChild(h('h3', null, '레이어와 가림'));
        side.appendChild(h('div', { className: 'hint' }, '레이어는 얼마든지 만들 수 있습니다. 목록의 위에 있는 레이어가 화면에서도 위에 그려집니다. "캐릭터 아래" 레이어는 캐릭터의 발밑·뒤에, "캐릭터 위" 레이어는 캐릭터 앞에 그려져 가립니다(나무 윗부분, 지붕, 난간). 줄을 눌러 칠할 레이어를 고르고, 체크로 보이기를 끕니다. "자동"을 켜면 타일셋에서 ☆ 로 정해 둔 타일은 알아서 캐릭터 위 레이어로 갑니다. 어느 레이어든 걸을 수 없는 타일이 있으면 그 칸은 막힙니다.'));
      } else {
      side.appendChild(h('h3', null, '고른 오브젝트'));
      if (!o) side.appendChild(h('div', { className: 'hint' }, '맵 위의 빈 칸을 누르면 위에서 고른 것이 놓이고, 놓인 것을 누르면 여기서 고칩니다.'));
      else {
        const rer = () => ed.render();
        side.appendChild(h('div', { className: 'hint' }, (OBJ.find(p => p[0] === o.type) || [])[1] + ' · 위치 ' + o.x + ', ' + o.y));
        if (o.type === 'event') {
          side.appendChild(U.row('이름', U.txt(o, 'name')));
          side.appendChild(h('div', { className: 'bar' }, U.btn('이벤트 편집… (' + (o.pages || []).length + '쪽)', () => CE.eventEditor(P, map, o), 'pri')));
          (o.pages || []).forEach((pg, k) => side.appendChild(h('div', { className: 'hint' }, (k + 1) + '쪽 · ' + ((CE.EV_TRIGGERS.find(q => q[0] === pg.trigger) || ['', ''])[1].split(' (')[0]) + ' · 명령 ' + (pg.list || []).length + '줄')));
          side.appendChild(h('div', { className: 'hint' }, '맵에서 두 번 누르면 바로 편집 창이 열립니다. 조건이 맞는 쪽 가운데 가장 뒤쪽이 쓰입니다.'));
        }
        if ((o.type === 'npc' || o.type === 'trigger') && CE.npcToEvent) side.appendChild(h('div', { className: 'bar' }, U.btn('새 방식 이벤트로 바꾸기', () => { snap(); CE.npcToEvent(o); ed.touch(); ed.render(); U.status('이벤트로 바꿨습니다. 쪽·조건·명령 목록으로 고칠 수 있습니다 (되돌리기: Ctrl+Z)', 'ok'); }, 'mini', '예전 NPC·자동 이벤트를 쪽·조건·명령 목록 방식의 이벤트로 바꿉니다')));
        if (o.type === 'unit') side.appendChild(U.row('캐릭터', U.sel(o, 'char', P.chars.filter(c => c.side === 'enemy' || c.side === 'ally').map(c => [c.id, c.name]))));
        if (o.type === 'trap') side.appendChild(U.row('덫', U.sel(o, 'trap', P.traps.map(t => [t.id, t.name]))));
        if (o.type === 'npc' || o.type === 'shop') {
          side.appendChild(U.row('이름', U.txt(o, 'name')));
          side.appendChild(U.row('그림', U.spritePick(o, 'sprite', { cat: 'char' })));
          side.appendChild(U.row('크기', '한 칸 =', U.num(o, 'unit', { min: 4, max: 128, blank: true, ph: String(P.settings.unitPx || 16), attrs: { style: 'width:48px' } }), '픽셀 ×', U.num(o, 'scale', { min: 0.25, max: 6, step: 0.25, blank: true, ph: '1', attrs: { style: 'width:48px' } })));
          side.appendChild(h('div', { className: 'hint' }, o.type === 'shop' ? '인사말' : '기본 대사 (줄바꿈 가능, :하트: 같은 픽셀 글자 사용 가능)'));
          side.appendChild(U.txt(o, 'text', { area: true, rows: 3 }));
          side.appendChild(h('div', { className: 'hint' }, '나타나는 조건'));
          side.appendChild(h('div', { className: 'bar' }, condEdit(P, o, rer)));
        }
        if (o.type === 'trigger') {
          side.appendChild(U.row('언제', U.sel(o, 'auto', [['step', '주인공이 이 칸을 밟을 때'], ['enter', '이 맵에 들어올 때']])));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'once', '한 번만 실행', { def: true })));
          side.appendChild(h('div', { className: 'hint' }, '실행 조건'));
          side.appendChild(h('div', { className: 'bar' }, condEdit(P, o, rer)));
          side.appendChild(h('div', { className: 'bar' }, U.btn('이벤트 편집… (' + (o.pages || []).length + '쪽)', () => eventEditor(P, o), 'pri')));
          side.appendChild(h('div', { className: 'hint' }, '컷신에 씁니다: 화면 어둡게 → 카메라 옮기기 → 대사 → 밝게 같은 연출 명령을 차례로 넣으세요.'));
        }
        if (o.type === 'npc' || o.type === 'shop' || o.type === 'trigger') {
          side.appendChild(h('h3', null, '대화 연출'));
          if (o.type !== 'trigger') side.appendChild(U.row('인물 그림', U.spritePick(o, 'portrait', { cat: 'portrait' })));
          if (o.type !== 'trigger') side.appendChild(h('div', { className: 'hint' }, '대화 화면에 크게 나오는 그림. 비우면 위의 그림을 키워서 씁니다.'));
          CE.dlgStyleEdit(side, o.dlg || (o.dlg = {}), { after: rer });
        }
        if (o.type === 'npc') {
          const n = (o.pages || []).length;
          side.appendChild(h('div', { className: 'bar' }, U.btn('이벤트 편집… (' + n + '쪽)', () => eventEditor(P, o), 'pri')));
          side.appendChild(h('div', { className: 'hint' }, '이벤트로 선택지, 퀘스트 주기, 스위치 켜기, 아이템·금 주기, 상자(한 번 열면 사라짐) 등을 만듭니다.'));
        }
        if (o.type === 'shop') {
          o.goods = o.goods || [];
          side.appendChild(h('h3', null, '파는 물건'));
          o.goods.forEach((gd, i) => side.appendChild(h('div', { className: 'bar', style: 'margin-bottom:3px' },
            U.sel(gd, 'kind', [['item', '아이템'], ['card', '카드']], { after: () => { gd.id = ''; rer(); } }), U.pick(gd, 'id', gd.kind === 'card' ? P.cards : P.items, { after: () => { const d = CE.byId(P.items, gd.id); if (d && gd.kind === 'item' && d.price) { gd.price = d.price; rer(); } } }), '금', U.num(gd, 'price', { min: 0, attrs: { style: 'width:52px' } }),
            '수', U.num(gd, 'stock', { min: 0, max: 99, attrs: { style: 'width:44px', title: '살 수 있는 개수. 0이면 얼마든지' } }),
            '세일', U.num(gd, 'off', { min: 0, max: 95, attrs: { style: 'width:44px', title: '깎아 주는 %. 0이면 제값' } }),
            U.btn('✕', () => { o.goods.splice(i, 1); ed.touch(); rer(); }, 'mini bad'))));
          side.appendChild(U.btn('+ 물건', () => { o.goods.push({ kind: 'item', id: P.items[0] ? P.items[0].id : '', price: P.items[0] ? P.items[0].price || 10 : 10, stock: 0 }); ed.touch(); rer(); }, 'mini'));
          side.appendChild(h('div', { className: 'hint' }, '"수"는 살 수 있는 개수(0 = 얼마든지), "세일"은 깎아 주는 % 입니다.'));
          side.appendChild(h('h3', null, '상점 설정'));
          side.appendChild(U.row('무작위 진열', U.num(o, 'pick', { min: 0, max: 30, after: rer }), h('span', { className: 'hint' }, '개만 (0 = 전부). 맵에 들어올 때마다 바뀜')));
          if (Number(o.pick) > 0) side.appendChild(U.row('물건 바꾸기', '금 ', U.num(o, 'reroll', { min: 0 }), h('span', { className: 'hint' }, '손님이 금을 내고 진열을 다시 뽑음 (0 = 없음)')));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'buys', '손님의 아이템을 사 준다 (팔기 탭)', { after: rer })));
          if (o.buys) side.appendChild(h('div', { className: 'row' }, U.chk(o, 'buyCards', '보관함의 카드도 사 준다', { def: true })));
          if (o.buys) side.appendChild(U.row('사 주는 값', U.num(o, 'rate', { min: 1, max: 200, ph: String(P.settings.sellRate || 50) }), h('span', { className: 'hint' }, '% (아이템 기본 가격의)')));
          side.appendChild(U.row('체력 회복', '금 ', U.num(o, 'healPrice', { min: 0 }), h('span', { className: 'hint' }, '0 = 없음')));
          side.appendChild(U.row('카드 없애기', '금 ', U.num(o, 'removePrice', { min: 0 }), h('span', { className: 'hint' }, '0 = 없음')));
        }
        if (o.type === 'spawner') {
          o.chars = o.chars || [];
          side.appendChild(U.row('이름', U.txt(o, 'name')));
          side.appendChild(h('h3', null, '모양'));
          side.appendChild(U.row('그림', U.spritePick(o, 'sprite', { cat: 'char' })));
          if (!o.sprite) side.appendChild(U.row('기본 모양', U.sel(o, 'style', Object.entries(CE.SPAWNER_STYLES)), U.col(o, 'color')));
          side.appendChild(h('div', { className: 'hint' }, '직접 그린 그림을 고르면 그것이 쓰이고, 비워 두면 기본 모양 다섯 가지 중에서 고릅니다.'));
          side.appendChild(h('h3', null, '나오는 적'));
          side.appendChild(h('div', { className: 'chips' }, P.chars.filter(c => c.side === 'enemy').map(c => h('label', { className: 'chk' }, h('input', { type: 'checkbox', checked: o.chars.includes(c.id), onchange: (e) => { const k = o.chars.indexOf(c.id); if (e.target.checked && k < 0) o.chars.push(c.id); else if (!e.target.checked && k >= 0) o.chars.splice(k, 1); ed.touch(); } }), c.name))));
          side.appendChild(U.row('전투 중', U.num(o, 'every', { min: 0, max: 20 }), '턴마다'));
          side.appendChild(U.row('탐험 중', U.num(o, 'steps', { min: 0, max: 99 }), '걸음마다'));
          side.appendChild(h('div', { className: 'hint' }, '0을 넣으면 그때는 나오지 않습니다.'));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'first', '처음 한 마리는 기다리지 않고 바로 나온다')));
          side.appendChild(U.row('나올 때', U.pick(o, 'effect', P.effects, { none: '(이펙트 없음)' })));
          side.appendChild(U.row('', U.pick(o, 'sound', P.sounds, { none: '(기본 소리)' })));
          side.appendChild(U.row('작동 거리', U.num(o, 'range', { min: 0, max: 60 }), '칸'));
          side.appendChild(h('div', { className: 'hint' }, '탐험 중 주인공이 이 거리 안에 있을 때만 나옵니다 (0 = 맵 어디서나).'));
          side.appendChild(U.row('동시에', U.num(o, 'max', { min: 1, max: 12 }), '마리까지'));
          side.appendChild(U.row('모두 합쳐', U.num(o, 'total', { min: 0, max: 999 }), '마리 (0 = 끝없이)'));
          side.appendChild(U.row('나오는 거리', U.num(o, 'radius', { min: 1, max: 6 }), '칸 안'));
          side.appendChild(U.row('갈수록 강하게', '체력 +', U.num(o, 'grow', { min: 0, max: 200, attrs: { style: 'width:48px' } }), '%'));
          side.appendChild(U.row('', '피해 +', U.num(o, 'growAtk', { min: 0, max: 20, step: 0.5, attrs: { style: 'width:48px' } })));
          side.appendChild(h('div', { className: 'hint' }, '적이 한 마리 나올 때마다 다음 적이 이만큼씩 더 강해집니다 (0 = 그대로).'));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'loot', '나온 적도 금·경험치를 준다', { def: true })));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'vanish', '정해진 수를 다 내보내면 사라진다')));
          side.appendChild(h('h3', null, '파괴'));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'breakable', '부술 수 있다 (카드로 때려서)', { def: true, after: rer })));
          if (o.breakable !== false) {
            side.appendChild(U.row('내구도', U.num(o, 'hp', { min: 1, max: 999 })));
            side.appendChild(U.row('부수면 금', U.num(o, 'gold', { min: 0 })));
            side.appendChild(U.row('경험치', U.num(o, 'exp', { min: 0 })));
            side.appendChild(U.row('전투 거리', U.num(o, 'aggro', { min: 0, max: 20 }), '칸'));
            side.appendChild(h('div', { className: 'hint' }, '주인공이 이 거리 안에 들어서면 전투가 시작됩니다.'));
            side.appendChild(U.row('스위치 켜기', swInput(P, o, 'sw')));
            side.appendChild(h('div', { className: 'hint' }, '부서질 때 이 스위치가 켜집니다 (문·통로·NPC 조건에 쓰세요).'));
            side.appendChild(h('div', { className: 'row' }, U.chk(o, 'killKids', '부서지면 여기서 나온 적도 함께 사라진다')));
          } else side.appendChild(h('div', { className: 'hint' }, '부술 수 없는 스포너는 공격받지 않고, 전투는 나와 있는 적만 다 잡으면 끝납니다. "모두 N마리"나 아래 조건으로 멈추게 할 수 있습니다.'));
          side.appendChild(h('div', { className: 'hint' }, '작동 조건'));
          side.appendChild(h('div', { className: 'bar' }, condEdit(P, o, rer)));
        }
        if (o.type === 'gate') {
          side.appendChild(U.row('크기', '가로 ', U.num(o, 'w', { min: 1, max: 60 }), ' 세로 ', U.num(o, 'h', { min: 1, max: 60 })));
          side.appendChild(h('div', { className: 'hint' }, '놓은 칸이 왼쪽 위 모서리입니다. 맵에 초록 점선으로 보이는 칸들이 바뀝니다.'));
          side.appendChild(h('div', { className: 'hint' }, '언제 열리나'));
          side.appendChild(h('div', { className: 'bar' }, condEdit(P, o, rer)));
          side.appendChild(U.row('바뀔 타일', U.pick(o, 'tile', P.tiles, { none: '(그대로)' })));
          side.appendChild(U.row('높이', U.sel(o, 'height', [['', '(그대로)'], [0, '1층'], [1, '2층'], [2, '3층'], [3, '4층']])));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'keepDeco', '장식 겹은 그대로 둔다 (끄면 장식을 지움)')));
          side.appendChild(U.row('알림 글', U.txt(o, 'text', { ph: '새로운 길이 열렸다!' })));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'revert', '조건이 풀리면 다시 닫힌다 (스위치를 끄면 막히는 문 등)', { after: rer })));
          if (o.revert) side.appendChild(U.row('닫힐 때 글', U.txt(o, 'closeText', { ph: '길이 다시 막혔다' })));
          side.appendChild(U.row('이펙트', U.pick(o, 'effect', P.effects)));
          side.appendChild(U.row('효과음', U.pick(o, 'sound', P.sounds, { none: '(문 소리)' })));
          side.appendChild(h('div', { className: 'row' }, U.chk(o, 'cam', '열릴 때 카메라로 비춰 준다', { def: true })));
          side.appendChild(h('div', { className: 'hint' }, '벽을 걸을 수 있는 타일로 바꾸면 새 통로가 생기고, 반대로 길을 벽으로 바꾸면 길이 막힙니다. 한 번 바뀌면 저장에도 남습니다. 조건 예: 적을 모두 쓰러뜨렸으면 / 스포너를 모두 부쉈으면 / 스위치(NPC 이벤트·스포너가 켬) / 퀘스트 완료 / 아이템 보유.'));
        }
        if (o.type === 'portal') {
          side.appendChild(U.row('도착 맵', U.sel(o, 'toMap', [['@next', '★ 다음 방 (스테이지가 고름)']].concat(P.maps.map(m => [m.id, (m.folder ? m.folder + '/' : '') + m.name])), { after: () => { if (o.toMap === '@next' && (!o.cond || o.cond.t === 'none')) o.cond = { t: 'room', k: '' }; rer(); } })));
          if (o.toMap === '@next') side.appendChild(h('div', { className: 'hint' }, '이 맵이 든 스테이지의 방들 가운데 하나로 이어집니다. 게임에서는 문 위에 다음 방의 종류(전투·기믹·상점…)가 보이고, 도착하면 그 방의 시작 지점에 섭니다. 정해 둔 방 수를 지나면 보스 방, 그다음은 스테이지 출구로 이어집니다.'));
          else side.appendChild(U.row('도착 칸', U.num(o, 'tx', { min: 0 }), ',', U.num(o, 'ty', { min: 0 })));
          side.appendChild(h('div', { className: 'hint' }, '열리는 조건 (잠긴 문 만들기)'));
          side.appendChild(h('div', { className: 'bar' }, condEdit(P, o, rer)));
          if (o.cond && o.cond.t !== 'none') side.appendChild(h('div', { className: 'row' }, U.chk(o, 'hide', '조건이 될 때까지 문이 아예 보이지 않는다 (숨은 문)', { after: rer })));
          if (o.cond && o.cond.t !== 'none' && !o.hide) side.appendChild(U.row('잠겼을 때', U.txt(o, 'lockText', { ph: '잠겨 있다' })));
        }
        side.appendChild(h('div', { className: 'bar' }, U.btn('이 오브젝트 삭제', () => { snap(); map.objects.splice(tool.picked, 1); tool.picked = -1; ed.touch(); ed.render(); }, 'mini bad')));
      }
      }
      if (!design) {
      const count = (f) => map.objects.filter(f).length, sideOf = (q) => (CE.byId(P.chars, q.char) || {}).side;
      side.appendChild(h('h3', null, '이 맵에 놓인 것'));
      side.appendChild(h('div', { className: 'hint' }, '적 ' + count(q => q.type === 'unit' && sideOf(q) === 'enemy') + ' · 아군 ' + count(q => q.type === 'unit' && sideOf(q) === 'ally') +
        ' · 이벤트 ' + count(q => q.type === 'event') + ' · NPC ' + count(q => q.type === 'npc') + ' · 상점 ' + count(q => q.type === 'shop') + ' · 문 ' + count(q => q.type === 'portal') + ' · 덫 ' + count(q => q.type === 'trap') + ' · 자동 이벤트 ' + count(q => q.type === 'trigger') + ' · 스포너 ' + count(q => q.type === 'spawner') + ' · 통로 ' + count(q => q.type === 'gate') + (count(q => q.type === 'start') ? '' : ' · ⚠ 시작 지점 없음')));
      const sws = switches(P);
      if (sws.length) { side.appendChild(h('h3', null, '쓰고 있는 스위치')); side.appendChild(h('div', { className: 'hint' }, sws.join(', '))); }
      }
      main.appendChild(side);
      raf = requestAnimationFrame(loop);
  }
  ed.tabs.maps = { label: '맵 디자인', render: (main, P) => renderMaps(main, P, 'design') };
  ed.tabs.events = { label: '맵 이벤트', render: (main, P) => renderMaps(main, P, 'event') };
  CE.mapEdit = { switches, swInput, condEdit, actFields };
})();
