/* 캐릭터 탭(주인공·아군·적·소환수), 맵 탭(바닥·장식·지붕 3겹, 높이, 오브젝트, 이벤트, 되돌리기, 영역 복사) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const nameDone = { onchange: () => ed.render() };
  const SIDES = [['player', '주인공'], ['ally', '아군'], ['enemy', '적'], ['summon', '소환수']];
  const TS = CE.VIEW.TS, HS = CE.VIEW.HS;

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
      f.appendChild(U.row('체력', U.num(cur, 'hp', { min: 1, attrs: nameDone }), h('span', { className: 'lbl' }, '턴당 이동'), U.num(cur, 'move', { min: 0, max: 12 }),
        h('span', { className: 'lbl' }, '턴당 에너지'), U.num(cur, 'energy', { min: 0, max: 10 })));
      if (cur.side === 'enemy') f.appendChild(U.row('인식 거리', U.num(cur, 'aggro', { min: 1, max: 20 }), h('span', { className: 'lbl' }, '쓰러뜨리면 금'), U.num(cur, 'gold', { min: 0 }), h('span', { className: 'lbl' }, '경험치'), U.num(cur, 'exp', { min: 0 })));
      if (P.elements.length) f.appendChild(U.row('속성', U.pick(cur, 'element', P.elements), h('span', { className: 'hint' }, '이 캐릭터가 쓰는 카드의 기본 속성이자, 맞을 때의 상성')));
      if (cur.side !== 'player') f.appendChild(U.row('행동 방식', U.sel(cur, 'ai', Object.entries(CE.AI_NAMES))));
      if (cur.side === 'ally') f.appendChild(U.row('동료', U.chk(cur, 'follow', '주인공이 옆에 오면 동료가 되어 따라다닌다 (맵을 옮겨도 함께)')));
      if (cur.side === 'summon') f.appendChild(U.row('머무는 턴', U.num(cur, 'life', { min: 0, max: 99 }), h('span', { className: 'hint' }, '0이면 전투가 끝날 때까지. 카드의 소환 수치가 있으면 그 값이 우선')));
      f.appendChild(h('h3', null, '그림'));
      f.appendChild(U.row('서 있을 때', U.spritePick(cur, 'sprite', { cat: 'char' })));
      f.appendChild(U.row('걸을 때', U.spritePick(cur, 'walkSprite', { cat: 'char' }), h('span', { className: 'hint' }, '여러 장면짜리 그림. 비우면 통통 튀며 이동')));
      f.appendChild(U.row('공격할 때', U.spritePick(cur, 'attackSprite', { cat: 'char' }), h('span', { className: 'hint' }, '공격 카드를 쓸 때 한 번 재생 (예: 검 휘두르기 3장면)')));
      f.appendChild(U.row('뒷모습', U.spritePick(cur, 'spriteBack', { cat: 'char' }), h('span', { className: 'lbl' }, '뒷모습 걷기'), U.spritePick(cur, 'walkBack', { cat: 'char' }), h('span', { className: 'hint' }, '위쪽을 볼 때. 비우면 앞모습을 씀 (왼쪽은 자동으로 뒤집음)')));
      f.appendChild(U.row('대화할 때', U.spritePick(cur, 'portrait', { cat: 'portrait' }), h('span', { className: 'hint' }, '대화 화면에 크게 나오는 인물 그림. 비우면 서 있을 때 그림을 키워서 씁니다')));
      // 패시브: 전투가 시작될 때 처음부터 걸려 있는 기믹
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
      f.appendChild(h('h3', null, cur.side === 'player' ? '시작 덱' : '쓰는 카드'));
      f.appendChild(h('div', { className: 'hint' }, cur.side === 'player' ? '전투에서 이 덱을 섞어 손패로 뽑습니다.' : '에너지가 되는 만큼, 가장 효과가 큰 카드를 골라 씁니다. 다음에 쓸 카드는 전투 중 머리 위에 미리 보입니다.'));
      const t = h('table', { className: 't', style: 'width:auto' });
      cur.deck.forEach((d, i) => {
        const cd = CE.byId(P.cards, d.card), r = cd && CE.byId(P.rarities, cd.rarity);
        t.appendChild(h('tr', null,
          h('td', null, h('span', { style: 'color:' + (r ? r.color : '#888') }, '■ ')),
          h('td', null, U.sel(d, 'card', P.cards.map(c => [c.id, c.name]), { after: () => ed.render() })),
          h('td', null, cur.side === 'player' ? [U.num(d, 'n', { min: 1, max: 20 }), ' 장'] : ''),
          h('td', { className: 'hint' }, cd ? CE.cardText(cd).map(s => s.t).join('') : '(없는 카드)'),
          h('td', null, U.btn('✕', () => { cur.deck.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'))));
      });
      f.appendChild(t);
      f.appendChild(U.btn('+ 카드 추가', () => { if (!P.cards.length) return U.status('먼저 카드 탭에서 카드를 만드세요', 'bad'); cur.deck.push({ card: P.cards[0].id, n: 1 }); ed.touch(); ed.render(); }, 'mini'));
      main.appendChild(f);
      // 오른쪽: 움직이는 모습
      const pv = h('canvas', { width: 192, height: 96, className: 'thumb' });
      let alive = true;
      (function loop(now) {
        if (!alive) return;
        const x = pv.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#3e8948'; x.fillRect(0, 0, 192, 96);
        [['sprite', '대기'], ['walkSprite', '걷기'], ['attackSprite', '공격']].forEach((k, i) => {
          const sp = CE.byId(P.sprites, cur[k[0]]) || (i ? null : null);
          if (sp) CE.drawSprite(x, sp, i * 64 + ((64 - sp.w * 2) >> 1), 70 - sp.h * 2, 2, false, CE.animFrame(sp, now));
          CE.Text.draw(x, k[1], i * 64 + 32, 78, { align: 'center', color: sp ? '#ffffff' : 'rgba(255,255,255,.35)' });
        });
        requestAnimationFrame(loop);
      })(0);
      ed.cleanup = () => { alive = false; };
      const total = cur.deck.reduce((s, d) => s + (d.n || 1), 0);
      const summoners = P.cards.filter(c => c.effects.some(e => e.type === 'summon' && e.char === cur.id)).map(c => c.name);
      main.appendChild(h('div', { className: 'col side' }, h('h3', null, '모습'), pv,
        h('h3', null, '요약'), h('div', { className: 'hint' }, cur.side === 'player' ? '덱 ' + total + '장' : '카드 ' + cur.deck.length + '종'),
        cur.side === 'summon' ? h('div', { className: 'hint' }, summoners.length ? '이 소환수를 부르는 카드: ' + summoners.join(', ') : '아직 이 소환수를 부르는 카드가 없습니다. 카드의 효과에서 "소환"을 고르세요.')
          : h('div', { className: 'hint' }, '맵에 놓기: "맵" 탭 → 오브젝트 → ' + (cur.side === 'player' ? '시작 지점' : '캐릭터'))));
    }
  };

  /* ---------- 조건 · 명령 편집 부품 ---------- */
  const CONDS = [['none', '항상'], ['sw', '스위치가 켜져 있으면'], ['nosw', '스위치가 꺼져 있으면'], ['noquest', '퀘스트를 아직 안 받았으면'], ['quest', '퀘스트 진행 중이면'],
    ['questReady', '퀘스트 목표를 달성했으면'], ['questDone', '퀘스트를 끝냈으면'], ['item', '아이템·유물·장비를 가졌으면'], ['level', '레벨이 이 이상이면']];
  const ACTS = [['say', '대사'], ['dialog', '대화 장면 재생'], ['sw', '스위치 바꾸기'], ['quest', '퀘스트 시작'], ['questDone', '퀘스트 완료·보상'], ['gold', '금 주기'], ['item', '아이템 주기'], ['take', '아이템 가져가기'],
    ['card', '카드 주기'], ['exp', '경험치 주기'], ['heal', '체력 모두 회복'], ['remove', '이 오브젝트 없애기'], ['join', '동료로 합류'], ['forge', '대장간 열기 (강화·합성·인챈트)'], ['removeCard', '카드 없애기 서비스'],
    ['goto', '다른 맵으로'], ['win', '게임 승리'], ['code', '코드 실행'],
    ['wait', '연출: 기다리기'], ['fade', '연출: 화면 어둡게/밝게'], ['shake', '연출: 화면 흔들기'], ['cam', '연출: 카메라 옮기기'], ['moveNpc', '연출: 이 NPC 걷기'], ['movePlayer', '연출: 주인공 걷기'], ['sfx', '연출: 효과음']];
  function switches(P) {
    const s = new Set();
    const c = (o) => { if (o && (o.t === 'sw' || o.t === 'nosw') && o.k) s.add(o.k); };
    const a = (l) => (l || []).forEach(x => { if (x.a === 'sw' && x.k) s.add(x.k); });
    P.maps.forEach(m => m.objects.forEach(o => { c(o.cond); (o.pages || []).forEach(pg => { c(pg.cond); a(pg.acts); (pg.choices || []).forEach(ch => a(ch.acts)); }); }));
    P.quests.forEach(q => { if (q.goal && q.goal.t === 'sw' && q.goal.k) s.add(q.goal.k); });
    return [...s];
  }
  const swInput = (P, obj, key) => { const id = 'sw' + Math.random().toString(36).slice(2, 7); return [U.txt(obj, key, { ph: '스위치 이름', cls: ' ', attrs: { list: id, style: 'width:130px' } }), h('datalist', { id }, switches(P).map(v => h('option', { value: v })))]; };
  function condEdit(P, holder, redraw) {
    const c = holder.cond || (holder.cond = { t: 'none', k: '' });
    const out = [U.sel(c, 't', CONDS, { after: () => { c.k = ''; redraw(); } })];
    if (c.t === 'sw' || c.t === 'nosw') out.push(swInput(P, c, 'k'));
    else if (c.t === 'item') out.push(U.pick(c, 'k', P.items), ' × ', U.num(c, 'n', { min: 1 }));
    else if (c.t === 'level') out.push(U.num(c, 'n', { min: 1 }));
    else if (c.t !== 'none') out.push(U.pick(c, 'k', P.quests));
    return out;
  }
  function actsEdit(P, list, redraw) {
    const box = h('div', { className: 'acts' });
    list.forEach((a, i) => {
      const r = h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.sel(a, 'a', ACTS, { after: redraw }));
      if (a.a === 'say') r.append(U.sel(a, 'who', [['', '이 NPC'], ['hero', '주인공'], ['none', '해설']]), U.txt(a, 'text', { ph: '대사' }));
      else if (a.a === 'dialog') r.appendChild(U.pick(a, 'k', P.dialogs));
      else if (a.a === 'sw') { if (a.on == null) a.on = true; r.append(...swInput(P, a, 'k'), U.sel(a, 'on', [[true, '켜기'], [false, '끄기']], { after: () => { a.on = String(a.on) !== 'false'; } })); }
      else if (a.a === 'quest' || a.a === 'questDone') r.appendChild(U.pick(a, 'k', P.quests));
      else if (a.a === 'gold' || a.a === 'exp') r.appendChild(U.num(a, 'n', { min: 0 }));
      else if (a.a === 'removeCard') r.append('금 ', U.num(a, 'n', { min: 0 }));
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
  const tool = { mode: 'tile', layer: 'cells', tile: null, obj: 'unit', char: null, trap: null, zoom: 1.5, picked: -1, selR: null, clip: null, pasting: false, show: { deco: true, roof: true } };
  const LAYERS = [['cells', '바닥'], ['deco', '장식'], ['roof', '지붕']];
  const OBJ = [['start', '주인공 시작 지점'], ['unit', '캐릭터 (적·아군)'], ['npc', 'NPC·이벤트 (대화, 상자 등)'], ['shop', '상점'], ['portal', '다른 맵으로 가는 문'], ['trap', '바닥 덫'], ['trigger', '자동 이벤트 (보이지 않음)']];
  const undos = {};
  const GRIDS = ['cells', 'deco', 'roof', 'heights'];
  function resizeMap(m, w, hh) {
    GRIDS.forEach(k => {
      const n = new Array(w * hh).fill(k === 'cells' ? (m.cells[0] || ed.P.tiles[0].id) : k === 'heights' ? 0 : '');
      for (let y = 0; y < Math.min(hh, m.h); y++) for (let x = 0; x < Math.min(w, m.w); x++) n[y * w + x] = m[k][y * m.w + x];
      m[k] = n;
    });
    m.w = w; m.h = hh; m.objects = m.objects.filter(o => o.x < w && o.y < hh);
  }
  function tileManager() {
    const P = ed.P, box = h('div', { style: 'width:660px' });
    const draw = () => {
      box.textContent = '';
      const t = h('table', { className: 't' });
      t.appendChild(h('tr', { style: 'color:var(--dim)' }, ['이름', '그림', '색', '', '솟은 높이', '', ''].map(s => h('td', null, s))));
      P.tiles.forEach((tl, i) => t.appendChild(h('tr', null,
        h('td', null, U.txt(tl, 'name', { cls: ' ' })), h('td', null, U.spritePick(tl, 'sprite', { cat: 'tile', after: draw })), h('td', null, U.col(tl, 'color')),
        h('td', null, U.chk(tl, 'walk', '걸을 수 있음', { def: true })), h('td', null, U.num(tl, 'tall', { min: 0, max: 4 })), h('td', null, U.chk(tl, 'edge', '가장자리')),
        h('td', null, U.btn('삭제', () => {
          if (P.tiles.length < 2) return;
          if (P.maps.some(m => m.cells.includes(tl.id) || m.deco.includes(tl.id) || m.roof.includes(tl.id))) return U.status('맵에서 쓰고 있는 타일은 지울 수 없습니다: ' + tl.name, 'bad');
          P.tiles.splice(i, 1); ed.touch(); draw();
        }, 'mini bad')))));
      box.appendChild(t);
      box.appendChild(h('div', { className: 'hint' }, '타일은 바닥·장식·지붕 어느 겹에나 칠할 수 있습니다. 장식·지붕용 그림은 투명한 부분이 있게 그리면 아래가 비쳐 보입니다. "솟은 높이"는 바닥 겹에서 벽·나무처럼 칸이 위로 올라와 보이게 합니다. "가장자리"를 켜면 다른 타일과 맞닿는 쪽에 테두리가 자동으로 생깁니다 (물가, 길 가장자리). 여러 장면짜리 그림을 쓰면 물처럼 움직입니다.'));
      box.appendChild(U.btn('+ 타일 종류 추가', () => { P.tiles.push({ id: CE.uid('tl'), name: '새 타일', sprite: '', color: '#777777', walk: true, tall: 0 }); ed.touch(); draw(); }));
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
    U.modal('무작위 던전 — ' + map.name, box, [['지금 만들어 보기', () => { snap(); CE.genDungeon(P, map); tool.picked = -1; ed.touch(); ed.render(); U.status('던전을 만들었습니다. 되돌리기(Ctrl+Z)로 취소할 수 있습니다.', 'ok'); return false; }, 'pri'], ['닫기']], { onClose: () => ed.render() });
  }

  ed.tabs.maps = {
    label: '맵',
    render(main, P) {
      const map = CE.byId(P.maps, ed.sel.map) || P.maps[0];
      if (map) ed.sel.map = map.id;
      if (!CE.byId(P.tiles, tool.tile)) tool.tile = P.tiles[0].id;
      const list = h('div', { className: 'col list' });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 맵', () => {
        const m = CE.normalize({ maps: [{ id: CE.uid('m'), name: '새 맵', w: 16, h: 10, bg: '#0b0c12', bgm: '', cells: new Array(160).fill(P.tiles[0].id), objects: [{ type: 'start', x: 1, y: 1 }], clearGoal: false }] }).maps[0];
        P.maps.push(m); ed.sel.map = m.id; ed.touch(); ed.render();
      }, 'pri')));
      P.maps.forEach(m => list.appendChild(U.item(map === m, () => { ed.sel.map = m.id; tool.picked = -1; tool.selR = null; ed.render(); }, m.name,
        h('span', { className: 'sub' }, (P.settings.startMap === m.id ? '★ ' : '') + m.w + '×' + m.h))));
      main.appendChild(list);
      if (!map) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '맵이 없습니다.')));
      const stack = undos[map.id] || (undos[map.id] = []);
      const snap = () => { stack.push(JSON.stringify({ c: map.cells, d: map.deco, r: map.roof, h: map.heights, o: map.objects })); if (stack.length > 60) stack.shift(); };
      const undo = () => { const s = stack.pop(); if (!s) return U.status('되돌릴 것이 없습니다'); const o = JSON.parse(s); map.cells = o.c; map.deco = o.d; map.roof = o.r; map.heights = o.h; map.objects = o.o; tool.picked = -1; ed.touch(); ed.render(); };

      // 맵 정보
      const tmp = { w: map.w, h: map.h };
      list.appendChild(h('h3', null, '맵 정보'));
      list.appendChild(U.row('이름', U.txt(map, 'name', { attrs: nameDone })));
      list.appendChild(U.row('크기', U.num(tmp, 'w', { min: 4, max: 60 }), '×', U.num(tmp, 'h', { min: 4, max: 60 })));
      list.appendChild(h('div', { className: 'bar' }, U.btn('크기 적용', () => { snap(); resizeMap(map, tmp.w, tmp.h); ed.touch(); ed.render(); }, 'mini'),
        U.btn('시작 맵으로', () => { P.settings.startMap = map.id; ed.touch(); ed.render(); }, 'mini')));
      list.appendChild(U.row('배경색', U.col(map, 'bg', { after: () => draw() })));
      list.appendChild(U.row('배경음', U.pick(map, 'bgm', P.music, { none: '(기본)' })));
      list.appendChild(U.row('입장대화', U.pick(map, 'intro', P.dialogs, { after: () => ed.render() })));
      if (map.intro) list.appendChild(h('div', { className: 'row' }, U.chk(map, 'introOnce', '처음 들어올 때 한 번만', { def: true })));
      list.appendChild(h('div', { className: 'row' }, U.chk(map, 'clearGoal', '이 맵의 적을 다 잡으면 승리')));
      list.appendChild(h('div', { className: 'row' }, U.chk(map, 'waypoint', '이동 지점 (가 본 뒤 메뉴에서 빠른 이동)')));
      list.appendChild(h('div', { className: 'bar' }, U.btn('무작위 던전 설정…', () => genEditor(P, map, snap), 'mini' + (map.gen && map.gen.live ? ' on' : ''))));
      list.appendChild(h('div', { className: 'bar' }, U.btn('맵 삭제', async () => {
        if (P.maps.length < 2) return U.status('맵은 하나 이상 있어야 합니다', 'bad');
        if (!await U.sure('"' + map.name + '" 맵을 지울까요?')) return;
        P.maps.splice(P.maps.indexOf(map), 1); if (P.settings.startMap === map.id) P.settings.startMap = P.maps[0].id;
        ed.sel.map = null; ed.touch(); ed.render();
      }, 'mini bad')));

      // 그리는 곳
      const TOP = 3 * HS + 4;
      const cv = h('canvas', { width: map.w * TS, height: map.h * TS + TOP + 4 });
      const x = cv.getContext('2d');
      let hover = null, down = false, lastKey = '', selDrag = null, raf = 0;
      function draw(now) {
        cv.style.width = cv.width * tool.zoom + 'px';
        x.imageSmoothingEnabled = false;
        x.fillStyle = map.bg || '#0b0c12'; x.fillRect(0, 0, cv.width, cv.height);
        const mark = (sx, sy, text, colr) => { x.fillStyle = colr; x.fillRect(sx + 4, sy + 4, TS - 8, TS - 8); CE.Text.draw(x, text, sx + TS / 2, sy + 10, { color: '#000000', align: 'center' }); };
        const sr = selDrag || tool.selR;
        CE.drawMap(x, P, map, 0, -TOP, cv.width, cv.height, {
          grid: true, now: now || 0, roofAlpha: tool.layer === 'roof' ? 0.9 : 0.5, hide: { deco: !tool.show.deco, roof: !tool.show.roof },
          onTile(tx, ty, sx, sy) {
            const lv = CE.mapUtil.cellH(map, tx, ty);
            if (lv) CE.Text.draw(x, (lv + 1) + '층', sx + 2, sy + 1, { color: 'rgba(255,255,255,.75)' });
            map.objects.forEach((o, i) => {
              if (o.x !== tx || o.y !== ty) return;
              if (o.type === 'start') mark(sx, sy, '시작', '#7dff8a');
              else if (o.type === 'portal') mark(sx, sy, '문', '#be8cff');
              else {
                const ch = o.type === 'unit' ? CE.byId(P.chars, o.char) : null, tr = o.type === 'trap' ? CE.byId(P.traps, o.trap) : null;
                const sp = CE.byId(P.sprites, ch ? ch.sprite : tr ? tr.sprite : o.sprite);
                if (sp) CE.drawSprite(x, sp, sx + ((TS - sp.w * 2) >> 1), sy + TS - sp.h * 2 - (tr ? 0 : 2), 2); else mark(sx, sy, o.type === 'npc' ? '말' : o.type === 'shop' ? '상점' : o.type === 'trap' ? '덫' : o.type === 'trigger' ? '자동' : '?', o.type === 'trigger' ? '#8fd3ff' : '#ffd75e');
                if (ch) { x.fillStyle = ch.side === 'enemy' ? '#e0524c' : '#59d36a'; x.fillRect(sx + 3, sy + TS - 4, TS - 6, 3); }
                if (o.type === 'shop') CE.Text.draw(x, '상점', sx + TS / 2, sy - 2, { color: '#ffd75e', align: 'center' });
              }
              if (i === tool.picked) { x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.strokeRect(sx + 1, sy + 1, TS - 2, TS - 2); x.lineWidth = 1; }
            });
            if (sr && tx >= sr.x && ty >= sr.y && tx < sr.x + sr.w && ty < sr.y + sr.h) { x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(sx, sy, TS, TS); }
            if (tool.pasting && tool.clip && hover && tx >= hover.x && ty >= hover.y && tx < hover.x + tool.clip.w && ty < hover.y + tool.clip.h) { x.fillStyle = 'rgba(125,255,138,.3)'; x.fillRect(sx, sy, TS, TS); }
            if (hover && hover.x === tx && hover.y === ty) { x.strokeStyle = '#ffd75e'; x.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1); }
          }
        });
      }
      const loop = (t) => { draw(t); raf = requestAnimationFrame(loop); };
      const at = (e) => { const r = cv.getBoundingClientRect(); return CE.tileAt(P, map, (e.clientX - r.left) / tool.zoom, (e.clientY - r.top) / tool.zoom - TOP); };
      const rectOf = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 });
      function use(e, first) {
        const t = at(e); if (!t) return;
        const k = t.x + ',' + t.y, i = t.y * map.w + t.x, erase = e.buttons === 2;
        if (tool.pasting && first) {
          const c = tool.clip;
          for (let yy = 0; yy < c.h; yy++) for (let xx = 0; xx < c.w; xx++) { const X2 = t.x + xx, Y2 = t.y + yy; if (X2 < map.w && Y2 < map.h) GRIDS.forEach(g => { map[g][Y2 * map.w + X2] = c[g][yy * c.w + xx]; }); }
          return ed.touch();
        }
        if (tool.mode === 'select') { if (first) { selDrag = null; tool.selR = null; selDrag = { a: t, x: t.x, y: t.y, w: 1, h: 1 }; } else if (selDrag) Object.assign(selDrag, rectOf(selDrag.a, t)); return; }
        if (!first && k === lastKey) return;
        lastKey = k;
        if (tool.mode === 'tile') map[tool.layer][i] = erase ? (tool.layer === 'cells' ? P.tiles[0].id : '') : tool.tile;
        else if (tool.mode === 'up') map.heights[i] = Math.max(0, Math.min(3, (map.heights[i] || 0) + (erase ? -1 : 1)));
        else if (tool.mode === 'down') map.heights[i] = Math.max(0, (map.heights[i] || 0) - 1);
        else if (tool.mode === 'obj' && first) {
          const here = map.objects.findIndex(o => o.x === t.x && o.y === t.y);
          if (erase) { if (here >= 0) map.objects.splice(here, 1); tool.picked = -1; }
          else if (here >= 0) tool.picked = here;
          else {
            if (tool.obj === 'start') map.objects = map.objects.filter(o => o.type !== 'start');
            const o = { type: tool.obj, x: t.x, y: t.y };
            if (tool.obj === 'unit') { const c = CE.byId(P.chars, tool.char) || P.chars.find(c => c.side === 'enemy' || c.side === 'ally'); if (!c) return U.status('적이나 아군 캐릭터를 먼저 만드세요', 'bad'); o.char = c.id; }
            if (tool.obj === 'npc') Object.assign(o, { name: '이름', sprite: '', text: '안녕하세요.', pages: [] });
            if (tool.obj === 'shop') Object.assign(o, { name: '상점', sprite: '', text: '어서 오세요.', goods: [] });
            if (tool.obj === 'trigger') Object.assign(o, { name: '', auto: 'step', once: true, pages: [{ cond: { t: 'none', k: '' }, text: '', choices: [], acts: [] }] });
            if (tool.obj === 'portal') Object.assign(o, { toMap: (P.maps.find(m => m !== map) || map).id, tx: 1, ty: 1 });
            if (tool.obj === 'trap') { const tr = CE.byId(P.traps, tool.trap) || P.traps[0]; if (!tr) return U.status('"이펙트" 탭에서 덫을 먼저 만드세요', 'bad'); o.trap = tr.id; }
            map.objects.push(o); tool.picked = map.objects.length - 1;
          }
          ed.touch(); return ed.render();
        } else return;
        ed.touch();
      }
      cv.addEventListener('mousedown', (e) => { e.preventDefault(); if (!(tool.mode === 'select' && !tool.pasting)) snap(); down = true; use(e, true); });
      cv.addEventListener('mousemove', (e) => { hover = at(e); if (down && tool.mode !== 'obj' && !tool.pasting) use(e, false); });
      cv.addEventListener('mouseleave', () => { hover = null; });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      const up = () => { down = false; if (selDrag) { tool.selR = { x: selDrag.x, y: selDrag.y, w: selDrag.w, h: selDrag.h }; selDrag = null; ed.render(); } };
      const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('.modalbg')) { e.preventDefault(); undo(); } };
      window.addEventListener('mouseup', up); window.addEventListener('keydown', onKey);
      ed.cleanup = () => { window.removeEventListener('mouseup', up); window.removeEventListener('keydown', onKey); cancelAnimationFrame(raf); };

      const modeBtn = (m, label, title) => U.btn(label, () => { tool.mode = m; tool.pasting = false; ed.render(); }, tool.mode === m && !tool.pasting ? 'on' : '', title);
      const bar = h('div', { className: 'bar' }, modeBtn('tile', '타일 칠하기'), modeBtn('up', '층 올리기 ▲', '누를 때마다 한 층씩 높아집니다 (최대 4층)'), modeBtn('down', '층 내리기 ▼'), modeBtn('obj', '오브젝트'), modeBtn('select', '영역 선택'),
        U.btn('되돌리기', undo, '', 'Ctrl+Z'), h('span', { className: 'grow' }),
        U.chk(tool.show, 'deco', '장식 보기'), U.chk(tool.show, 'roof', '지붕 보기'), ' 확대', U.sel(tool, 'zoom', [[1, '100%'], [1.5, '150%'], [2, '200%']], { num: true }));
      const sub = h('div', { className: 'bar' });
      if (tool.pasting) sub.appendChild(h('span', { className: 'hint', style: 'color:var(--ok)' }, '붙일 곳의 왼쪽 위 칸을 누르세요. 여러 번 찍을 수 있습니다. 끝내려면 다른 도구를 고르세요.'));
      else if (tool.mode === 'tile') {
        LAYERS.forEach(l => sub.appendChild(U.btn(l[1], () => { tool.layer = l[0]; ed.render(); }, 'mini' + (tool.layer === l[0] ? ' on' : ''))));
        sub.appendChild(h('span', { className: 'hint' }, '│'));
        P.tiles.forEach(tl => sub.appendChild(h('button', { className: 'pickbtn' + (tool.tile === tl.id ? ' on' : ''), onclick: () => { tool.tile = tl.id; ed.render(); } }, U.thumb(CE.byId(P.sprites, tl.sprite), 22), tl.name + (tl.walk === false ? ' ✕' : ''))));
        sub.appendChild(U.btn('타일 종류 관리', tileManager, 'mini'));
      } else if (tool.mode === 'obj') {
        sub.appendChild(U.sel(tool, 'obj', OBJ, { after: () => ed.render() }));
        if (tool.obj === 'unit') {
          const cs = P.chars.filter(c => c.side === 'enemy' || c.side === 'ally');
          if (!CE.byId(cs, tool.char)) tool.char = cs[0] ? cs[0].id : null;
          sub.appendChild(U.sel(tool, 'char', cs.map(c => [c.id, (c.side === 'enemy' ? '적: ' : '아군: ') + c.name])));
        }
        if (tool.obj === 'trap') { if (!CE.byId(P.traps, tool.trap)) tool.trap = P.traps[0] ? P.traps[0].id : null; sub.appendChild(U.sel(tool, 'trap', P.traps.map(t => [t.id, t.name]))); }
        sub.appendChild(h('span', { className: 'hint' }, '빈 칸 클릭: 놓기 · 놓인 것 클릭: 고르기 · 우클릭: 지우기'));
      } else if (tool.mode === 'select') {
        const r = tool.selR;
        sub.appendChild(h('span', { className: 'hint' }, r ? '선택: ' + r.w + '×' + r.h + ' 칸' : '맵 위를 끌어서 네모 영역을 잡으세요.'));
        sub.appendChild(U.btn('복사', () => { if (!r) return; const c = { w: r.w, h: r.h }; GRIDS.forEach(g => { c[g] = []; for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) c[g].push(map[g][(r.y + yy) * map.w + r.x + xx]); }); tool.clip = c; U.status('복사했습니다. "붙여넣기"를 누른 뒤 맵을 누르세요. 다른 맵에도 붙일 수 있습니다.', 'ok'); ed.render(); }, 'mini'));
        sub.appendChild(U.btn('붙여넣기', () => { if (!tool.clip) return U.status('먼저 영역을 복사하세요', 'bad'); tool.pasting = true; tool.selR = null; ed.render(); }, 'mini'));
        sub.appendChild(U.btn('선택한 곳 비우기', () => { if (!r) return; snap(); for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) { const i = (r.y + yy) * map.w + r.x + xx; map.cells[i] = P.tiles[0].id; map.deco[i] = ''; map.roof[i] = ''; map.heights[i] = 0; } ed.touch(); }, 'mini'));
      } else sub.appendChild(h('span', { className: 'hint' }, '높이가 1층 차이 나는 칸끼리만 오르내릴 수 있습니다. 2층 이상 차이는 절벽이 됩니다. 우클릭: 반대로'));
      main.appendChild(h('div', { className: 'col form', style: 'display:flex;flex-direction:column' }, bar, sub,
        h('div', { className: 'scroll', style: 'flex:1;min-height:0;border:1px solid var(--line);background:#101218' }, cv)));

      // 오른쪽: 고른 오브젝트
      const side = h('div', { className: 'col side' });
      const o = map.objects[tool.picked];
      side.appendChild(h('h3', null, '고른 오브젝트'));
      if (!o) side.appendChild(h('div', { className: 'hint' }, '"오브젝트" 도구로 맵 위의 것을 누르면 여기서 고칩니다.'));
      else {
        const rer = () => ed.render();
        side.appendChild(h('div', { className: 'hint' }, (OBJ.find(p => p[0] === o.type) || [])[1] + ' · 위치 ' + o.x + ', ' + o.y));
        if (o.type === 'unit') side.appendChild(U.row('캐릭터', U.sel(o, 'char', P.chars.filter(c => c.side === 'enemy' || c.side === 'ally').map(c => [c.id, c.name]))));
        if (o.type === 'trap') side.appendChild(U.row('덫', U.sel(o, 'trap', P.traps.map(t => [t.id, t.name]))));
        if (o.type === 'npc' || o.type === 'shop') {
          side.appendChild(U.row('이름', U.txt(o, 'name')));
          side.appendChild(U.row('그림', U.spritePick(o, 'sprite', { cat: 'char' })));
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
            U.sel(gd, 'kind', [['item', '아이템'], ['card', '카드']], { after: () => { gd.id = ''; rer(); } }), U.pick(gd, 'id', gd.kind === 'card' ? P.cards : P.items), '금', U.num(gd, 'price', { min: 0 }),
            U.btn('✕', () => { o.goods.splice(i, 1); ed.touch(); rer(); }, 'mini bad'))));
          side.appendChild(U.btn('+ 물건', () => { o.goods.push({ kind: 'item', id: P.items[0] ? P.items[0].id : '', price: P.items[0] ? P.items[0].price || 10 : 10 }); ed.touch(); rer(); }, 'mini'));
        }
        if (o.type === 'portal') {
          side.appendChild(U.row('도착 맵', U.sel(o, 'toMap', P.maps.map(m => [m.id, m.name]))));
          side.appendChild(U.row('도착 칸', U.num(o, 'tx', { min: 0 }), ',', U.num(o, 'ty', { min: 0 })));
          side.appendChild(h('div', { className: 'hint' }, '열리는 조건 (잠긴 문 만들기)'));
          side.appendChild(h('div', { className: 'bar' }, condEdit(P, o, rer)));
          if (o.cond && o.cond.t !== 'none') side.appendChild(U.row('잠겼을 때', U.txt(o, 'lockText', { ph: '잠겨 있다' })));
        }
        side.appendChild(h('div', { className: 'bar' }, U.btn('이 오브젝트 삭제', () => { snap(); map.objects.splice(tool.picked, 1); tool.picked = -1; ed.touch(); ed.render(); }, 'mini bad')));
      }
      const count = (f) => map.objects.filter(f).length, sideOf = (q) => (CE.byId(P.chars, q.char) || {}).side;
      side.appendChild(h('h3', null, '이 맵에 놓인 것'));
      side.appendChild(h('div', { className: 'hint' }, '적 ' + count(q => q.type === 'unit' && sideOf(q) === 'enemy') + ' · 아군 ' + count(q => q.type === 'unit' && sideOf(q) === 'ally') +
        ' · NPC ' + count(q => q.type === 'npc') + ' · 상점 ' + count(q => q.type === 'shop') + ' · 문 ' + count(q => q.type === 'portal') + ' · 덫 ' + count(q => q.type === 'trap') + ' · 자동 이벤트 ' + count(q => q.type === 'trigger') + (count(q => q.type === 'start') ? '' : ' · ⚠ 시작 지점 없음')));
      const sws = switches(P);
      if (sws.length) { side.appendChild(h('h3', null, '쓰고 있는 스위치')); side.appendChild(h('div', { className: 'hint' }, sws.join(', '))); }
      main.appendChild(side);
      raf = requestAnimationFrame(loop);
    }
  };
})();
