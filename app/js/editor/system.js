/* 아이템·퀘스트 탭, 소리 탭, 밸런스 표 탭, AI 탭 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h, PF = CE.Store.platform;
  const nameDone = { onchange: () => ed.render() };
  const rer = { after: () => ed.render() };

  /* ---------- 아이템 · 퀘스트 ---------- */
  const ITEM_KINDS = [['heal', '회복약 (체력 회복)'], ['enchant', '인챈트 주문서 (카드에 붙임)'], ['card', '카드 꾸러미 (카드 1장 얻음)'], ['key', '열쇠·재료 (조건 확인용)'], ['code', '코드 실행'],
    ['relic', '아티팩트·유물 (얻으면 계속 효과)'], ['equip', '장비 (칸에 껴야 효과)'], ['pack', '카드 팩 (열면 무작위 카드 여러 장)']];
  const BONUS = [['maxHp', '최대 체력'], ['energy', '턴당 행동력'], ['move', '턴당 이동'], ['hand', '손패 장수'], ['dmg', '주는 피해'], ['block', '턴 시작 방어'], ['shop', '상점 할인 %']];
  const GOALS = [['kill', '적 처치'], ['item', '아이템 모으기'], ['sw', '스위치가 켜지면'], ['spawner', '스포너 부수기'], ['none', '직접 완료 (이벤트 명령으로)']];
  ed.tabs.items = {
    label: '아이템·퀘스트',
    render(main, P) {
      const s = ed.sel;
      if (!s.iq) s.iq = P.items[0] ? 'i:' + P.items[0].id : P.quests[0] ? 'q:' + P.quests[0].id : '';
      const list = h('div', { className: 'col list' });
      list.appendChild(U.group('아이템', P.items.length, () => { const e = { id: CE.uid('it'), name: '새 아이템', icon: '', kind: 'heal', value: 10, price: 10, desc: '' }; P.items.push(e); s.iq = 'i:' + e.id; ed.touch(); ed.render(); },
        P.items.map(e => U.item(s.iq === 'i:' + e.id, () => { s.iq = 'i:' + e.id; ed.render(); }, U.thumb(CE.byId(P.sprites, e.icon), 24), e.name, h('span', { className: 'sub' }, '금 ' + (e.price || 0))))));
      list.appendChild(U.group('퀘스트', P.quests.length, () => { const e = { id: CE.uid('q'), name: '새 퀘스트', desc: '', goal: { t: 'kill', k: '', n: 1 }, reward: { gold: 10, item: '', card: '' }, auto: true }; P.quests.push(e); s.iq = 'q:' + e.id; ed.touch(); ed.render(); },
        P.quests.map(e => U.item(s.iq === 'q:' + e.id, () => { s.iq = 'q:' + e.id; ed.render(); }, '◆ ', e.name))));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '아이템은 상점(맵 탭 → 오브젝트 → 상점)에서 팔거나 이벤트·퀘스트 보상으로 줍니다. 퀘스트는 NPC 이벤트의 "퀘스트 시작" 명령으로 줍니다.'));
      main.appendChild(list);
      const f = h('div', { className: 'col form' }), side = h('div', { className: 'col side' });
      const id = s.iq.slice(2), it = s.iq[0] === 'i' && CE.byId(P.items, id), q = s.iq[0] === 'q' && CE.byId(P.quests, id);
      if (it) {
        f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '아이템 편집'), h('span', { className: 'grow' }), U.btn('삭제', async () => {
          if (!await U.sure('"' + it.name + '" 아이템을 지울까요?')) return;
          P.items.splice(P.items.indexOf(it), 1); P.maps.forEach(m => m.objects.forEach(o => { if (o.goods) o.goods = o.goods.filter(gd => !(gd.kind === 'item' && gd.id === it.id)); })); s.iq = ''; ed.touch(); ed.render();
        }, 'bad')));
        f.appendChild(U.row('이름', U.txt(it, 'name', { attrs: nameDone })));
        f.appendChild(U.row('그림', U.spritePick(it, 'icon', { cat: 'icon' })));
        f.appendChild(U.row('종류', U.sel(it, 'kind', ITEM_KINDS, rer)));
        if (it.kind === 'heal') f.appendChild(U.row('회복량', U.num(it, 'value', { min: 1 })));
        if (it.kind === 'enchant') f.appendChild(U.row('인챈트', U.pick(it, 'enchant', P.enchants), h('span', { className: 'hint' }, '게임의 덱 화면 → 카드 → "인챈트…"에서 붙입니다')));
        if (it.kind === 'card') f.appendChild(U.row('카드', U.pick(it, 'card', P.cards)));
        if (it.kind === 'pack') f.appendChild(U.row('팩', '카드 ', U.num(it, 'count', { min: 1, max: 6, ph: '3' }), '장, 등급 ', U.pick(it, 'rarity', P.rarities, { none: '(모든 등급 — 보상 확률대로)' }), h('span', { className: 'hint' }, '가방에서 엽니다. 보상에 나오는 카드만 나옵니다')));
        if (it.kind === 'code') { f.appendChild(h('div', { className: 'hint' }, '쓸 때 실행할 코드 (api 사용 가능)')); f.appendChild(U.txt(it, 'code', { area: true, rows: 4, cls: 'codebox', attrs: { style: 'height:90px;min-height:60px', spellcheck: false } })); }
        if (it.kind === 'relic' || it.kind === 'equip') {
          it.bonus = it.bonus || {};
          if (it.kind === 'equip') f.appendChild(U.row('끼는 칸', U.sel(it, 'slot', CE.SLOTS)));
          f.appendChild(h('h3', null, '보너스'));
          f.appendChild(h('div', { className: 'bar' }, BONUS.map(b => [h('span', { className: 'lbl' }, b[1] + ' +'), U.num(it.bonus, b[0], { min: -99, max: 99, attrs: { style: 'width:52px' } })])));
          f.appendChild(U.row('패시브 기믹', U.pick(it, 'status', P.statuses), ' 수치 ', U.num(it, 'n', { min: 1 }), h('span', { className: 'hint' }, '전투가 시작될 때 주인공에게 걸림')));
          // 발동 효과: "언제 → 무엇". 가진 아티팩트와 끼고 있는 장비의 것이 모두 발동한다
          it.trigs = it.trigs || [];
          f.appendChild(h('h3', null, '발동 효과 (언제 → 무엇)'));
          it.trigs.forEach((t, i) => {
            const r = h('div', { className: 'bar', style: 'margin-bottom:3px' }, U.sel(t, 'when', CE.TRIG_WHENS, rer), ' ', U.num(t, 'every', { min: 1, max: 99, attrs: { style: 'width:46px', title: '몇 번째마다 발동하나. 1이면 매번' } }), '번째마다 → ', U.sel(t, 'do', CE.TRIG_DOS, rer));
            if (t.do === 'status' || t.do === 'statusFoes') r.append(U.pick(t, 'status', P.statuses));
            r.append(' ', U.num(t, 'n', { min: 1, max: 999, attrs: { style: 'width:52px' } }), U.btn('✕', () => { it.trigs.splice(i, 1); ed.touch(); ed.render(); }, 'mini bad'));
            f.appendChild(r);
          });
          f.appendChild(U.btn('+ 발동 효과', () => { it.trigs.push({ when: 'battleStart', every: 1, do: 'block', n: 3, status: '' }); ed.touch(); ed.render(); }, 'mini'));
          f.appendChild(h('div', { className: 'hint' }, '예: 적이 쓰러질 때 → 체력 회복 2 · 카드를 쓸 때 3번째마다 → 행동력 1 · 내 턴이 끝날 때 → 방어 2 · 전투에서 이겼을 때 → 금 5. 지금 설명: ' + (CE.bonusText(P, it) || '(효과 없음)')));
          f.appendChild(h('div', { className: 'row' }, U.chk(it, 'auto', '자동 전투를 연다 (가지고 있으면 전투 메뉴에 "자동 전투"가 생긴다)')));
          if (it.kind === 'relic') f.appendChild(h('div', { className: 'row' }, U.chk(it, 'pool', '"아티팩트 고르기"(이벤트 명령·정예 적 보상)에 나온다', { def: true }), ' 나올 비중 ', U.num(it, 'weight', { min: 0, max: 100, blank: true, ph: '10', attrs: { style: 'width:52px', title: '클수록 자주 나옵니다. 귀한 아티팩트는 1~3 정도로' } })));
          f.appendChild(h('div', { className: 'hint' }, it.kind === 'relic' ? '아티팩트(유물)는 얻는 순간부터 계속 적용되고 가방에 들어가지 않습니다. 상점·이벤트·퀘스트 보상·"아티팩트 고르기"로 줍니다.' : '장비는 게임 메뉴의 "장비·유물"에서 칸에 낍니다. 칸은 무기·방어구·장신구 세 가지입니다.'));
        }
        f.appendChild(U.row('기본 가격', U.num(it, 'price', { min: 0, attrs: nameDone }), h('span', { className: 'hint' }, '상점에 넣을 때 처음 들어가는 값')));
        f.appendChild(U.row('설명', U.txt(it, 'desc')));
        const shops = []; P.maps.forEach(m => m.objects.forEach(o => { if ((o.goods || []).some(gd => gd.kind === 'item' && gd.id === it.id)) shops.push(m.name + ' / ' + o.name); }));
        side.appendChild(h('h3', null, '모습')); side.appendChild(U.thumb(CE.byId(P.sprites, it.icon), 96));
        side.appendChild(h('h3', null, '파는 상점')); side.appendChild(h('div', { className: 'hint' }, shops.join(', ') || '아직 파는 상점이 없습니다.'));
        side.appendChild(h('h3', null, '코드에서')); side.appendChild(h('div', { className: 'hint' }, "api.addItem('" + it.id + "', 1) · api.hasItem('" + it.id + "')"));
      } else if (q) {
        q.goal = q.goal || { t: 'none' }; q.reward = q.reward || {};
        f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '퀘스트 편집'), h('span', { className: 'grow' }), U.btn('삭제', async () => {
          if (!await U.sure('"' + q.name + '" 퀘스트를 지울까요?')) return; P.quests.splice(P.quests.indexOf(q), 1); s.iq = ''; ed.touch(); ed.render();
        }, 'bad')));
        f.appendChild(U.row('이름', U.txt(q, 'name', { attrs: nameDone })));
        f.appendChild(h('div', { className: 'hint' }, '설명')); f.appendChild(U.txt(q, 'desc', { area: true, rows: 2 }));
        f.appendChild(h('h3', null, '목표'));
        const g = [U.sel(q.goal, 't', GOALS, { after: () => { q.goal.k = ''; ed.render(); } })];
        if (q.goal.t === 'kill') g.push(U.pick(q.goal, 'k', P.chars.filter(c => c.side === 'enemy')), ' × ', U.num(q.goal, 'n', { min: 1 }));
        if (q.goal.t === 'spawner') g.push(' × ', U.num(q.goal, 'n', { min: 1 }), h('span', { className: 'hint' }, '퀘스트를 받은 뒤 부순 스포너 수 (어느 맵이든)'));
        if (q.goal.t === 'item') g.push(U.pick(q.goal, 'k', P.items), ' × ', U.num(q.goal, 'n', { min: 1 }));
        if (q.goal.t === 'sw') g.push(U.txt(q.goal, 'k', { ph: '스위치 이름', cls: ' ' }));
        f.appendChild(h('div', { className: 'bar' }, g));
        if (q.goal.t !== 'none') f.appendChild(U.row('완료 방식', U.sel(q, 'auto', [[true, '목표를 이루면 바로 완료·보상'], [false, '목표를 이룬 뒤 NPC에게 돌아가야 완료']], { after: () => { q.auto = String(q.auto) !== 'false'; } })));
        f.appendChild(h('h3', null, '보상'));
        f.appendChild(U.row('금', U.num(q.reward, 'gold', { min: 0 }), h('span', { className: 'lbl' }, '경험치'), U.num(q.reward, 'exp', { min: 0 })));
        f.appendChild(U.row('아이템', U.pick(q.reward, 'item', P.items)));
        f.appendChild(U.row('카드', U.pick(q.reward, 'card', P.cards)));
        side.appendChild(h('h3', null, '쓰는 방법'));
        side.appendChild(h('div', { className: 'hint' }, '1) 맵 탭에서 NPC를 놓고 "이벤트 편집" → 명령 "퀘스트 시작"으로 이 퀘스트를 줍니다.\n2) 쪽의 조건을 "퀘스트 진행 중 / 목표를 달성했으면 / 끝냈으면"으로 나눠 대사를 바꿉니다.\n3) "돌아가야 완료"라면 달성 쪽에 명령 "퀘스트 완료·보상"을 넣습니다.'));
        side.appendChild(h('h3', null, '코드에서')); side.appendChild(h('div', { className: 'hint' }, "api.startQuest('" + q.id + "') · api.completeQuest('" + q.id + "')"));
      } else f.appendChild(h('div', { className: 'empty' }, '왼쪽에서 고르거나 +로 새로 만드세요.'));
      main.appendChild(f); main.appendChild(side);
    }
  };

  /* ---------- 소리 ---------- */
  const WAVES = [['square', '네모파 (삐-, 8비트 느낌)'], ['triangle', '세모파 (부드러움)'], ['sawtooth', '톱니파 (거침)'], ['sine', '사인파 (맑음)'], ['noise', '잡음 (타격·발걸음)']];
  const SFX_EVENTS = [['click', '버튼'], ['step', '발걸음'], ['card', '카드 쓰기'], ['hover', '카드에 올림'], ['hit', '피해'], ['block', '막기'], ['heal', '회복'], ['die', '쓰러짐'], ['trap', '덫·설치'], ['warn', '공격 예고'], ['summon', '소환'],
    ['coin', '금·구매'], ['quest', '알림·퀘스트'], ['battle', '전투 시작'], ['door', '맵 이동'], ['win', '승리'], ['lose', '패배']];
  // 소리 파일(mp3·wav·ogg)을 가져와 합성 소리 대신 쓴다. 프로젝트 안에 함께 저장된다. maxMb 가 없으면 용량 제한 없음(배경음)
  function importRow(def, maxMb) {
    const file = h('input', { type: 'file', accept: 'audio/*,.mp3,.wav,.ogg', style: 'display:none', onchange: () => {
      const fl = file.files[0]; if (!fl) return;
      if (maxMb && fl.size > maxMb * 1024 * 1024) return U.status('파일이 너무 큽니다 (' + maxMb + 'MB 이하)', 'bad');
      const rd = new FileReader();
      rd.onload = () => { def.data = String(rd.result); def.fileName = fl.name; ed.touch(); ed.render(); U.status('소리 파일을 가져왔습니다: ' + fl.name, 'ok'); };
      rd.onerror = () => U.status('소리 파일을 읽지 못했습니다: ' + fl.name, 'bad');
      rd.readAsDataURL(fl);
    } });
    return h('div', { className: 'bar', style: 'margin-top:8px' }, U.btn('소리 파일 가져오기', () => file.click(), 'mini'), def.data ? [h('span', { className: 'hint' }, '파일 사용 중: ' + (def.fileName || '') + ' (위 숫자·음표 대신 이 파일이 납니다. 크기 값만 적용)'), U.btn('파일 빼기', () => { delete def.data; delete def.fileName; ed.touch(); ed.render(); }, 'mini')] : h('span', { className: 'hint' }, 'mp3 · wav · ogg, ' + (maxMb ? maxMb + 'MB 이하' : '용량 제한 없음 (큰 파일은 저장·내보내기가 그만큼 커집니다)')), file);
  }
  ed.tabs.sound = {
    label: '소리',
    render(main, P) {
      const s = ed.sel;
      if (!s.snd) s.snd = P.sounds[0] ? 's:' + P.sounds[0].id : '';
      const list = h('div', { className: 'col list' });
      list.appendChild(U.group('효과음', P.sounds.length, () => { const e = { id: CE.uid('s'), name: '새 효과음', wave: 'square', f0: 440, f1: 880, dur: 0.15, vol: 0.3 }; P.sounds.push(e); s.snd = 's:' + e.id; ed.touch(); ed.render(); },
        P.sounds.map(e => U.item(s.snd === 's:' + e.id, () => { s.snd = 's:' + e.id; CE.Audio.play(e); ed.render(); }, '♪ ', e.name))));
      list.appendChild(U.group('배경음', P.music.length, () => { const e = { id: CE.uid('bgm'), name: '새 배경음', bpm: 120, wave: 'square', vol: 0.18, tracks: ['C4 E4 G4 E4 C4 E4 G4 -', 'C2 - - - G2 - - -'] }; P.music.push(e); s.snd = 'm:' + e.id; ed.touch(); ed.render(); },
        P.music.map(e => U.item(s.snd === 'm:' + e.id, () => { s.snd = 'm:' + e.id; ed.render(); }, '♫ ', e.name))));
      // 배경음을 어디에 틀지도 여기서 정한다 (예전에는 "화면·설정" 탭에 있었다)
      list.appendChild(h('h3', { style: 'margin:14px 0 4px' }, '어디서 어떤 배경음을'));
      [['titleBgm', '제목'], ['fieldBgm', '탐험'], ['battleBgm', '전투']].forEach(q => list.appendChild(h('div', { className: 'row' }, h('label', null, q[1]), U.pick(P.settings, q[0], P.music))));
      list.appendChild(h('div', { className: 'hint' }, '맵마다 다른 배경음은 맵 이벤트 탭의 맵 정보에서, 대전·진행마다 다른 음악은 대전·진행 탭에서 고릅니다.'));
      main.appendChild(list);
      const f = h('div', { className: 'col form' });
      const id = s.snd.slice(2), sf = s.snd[0] === 's' && CE.byId(P.sounds, id), mu = s.snd[0] === 'm' && CE.byId(P.music, id);
      ed.cleanup = () => CE.Audio.stopMusic();
      if (sf) {
        const play = () => CE.Audio.play(sf), o = { after: play, attrs: {} };
        f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '효과음 편집'), U.btn('▶ 들어보기', play, 'go'), h('span', { className: 'grow' }), U.btn('삭제', async () => {
          if (!await U.sure('"' + sf.name + '" 효과음을 지울까요?')) return; P.sounds.splice(P.sounds.indexOf(sf), 1); s.snd = ''; ed.touch(); ed.render();
        }, 'bad')));
        f.appendChild(U.row('이름', U.txt(sf, 'name', { attrs: nameDone })));
        f.appendChild(U.row('소리 모양', U.sel(sf, 'wave', WAVES, o)));
        f.appendChild(U.row('시작 높이', U.num(sf, 'f0', { min: 20, max: 8000, step: 10, after: play }), h('span', { className: 'hint' }, 'Hz. 클수록 높은 소리')));
        f.appendChild(U.row('끝 높이', U.num(sf, 'f1', { min: 0, max: 8000, step: 10, after: play }), h('span', { className: 'hint' }, '시작과 다르면 올라가거나 내려가는 소리. 0이면 그대로')));
        f.appendChild(U.row('길이', U.num(sf, 'dur', { min: 0.02, max: 3, step: 0.01, after: play }), h('span', { className: 'hint' }, '초')));
        f.appendChild(U.row('크기', U.num(sf, 'vol', { min: 0, max: 1, step: 0.05, after: play }), h('span', { className: 'hint' }, '0 ~ 1')));
        f.appendChild(h('div', { className: 'hint' }, '소리 파일 없이 숫자 몇 개로 8비트풍 효과음을 만듭니다. 값을 바꾸면 바로 들립니다.'));
        f.appendChild(importRow(sf, 1.5));
      } else if (mu) {
        // 칸을 찍어 만드는 시퀀서 (js/editor/seq.js). 옛 방식(글자) 배경음은 열 때 칸으로 바뀐다
        const stop = CE.seqEditor(f, mu, P, { nameAttrs: nameDone, fileRow: importRow(mu, 0), onDelete: async () => {
          if (!await U.sure('"' + mu.name + '" 배경음을 지울까요?')) return; CE.Audio.stopMusic(); P.music.splice(P.music.indexOf(mu), 1); s.snd = ''; ed.touch(); ed.render();
        } });
        ed.cleanup = () => { stop(); CE.Audio.stopMusic(); };
      } else f.appendChild(h('div', { className: 'empty' }, '왼쪽에서 고르거나 +로 새로 만드세요.'));
      main.appendChild(f);
      const side = h('div', { className: 'col side' });
      side.appendChild(h('h3', null, '언제 어떤 효과음을 낼까'));
      SFX_EVENTS.forEach(ev => side.appendChild(h('div', { className: 'row' }, h('label', null, ev[1]), U.pick(P.settings.sfx, ev[0], P.sounds), U.btn('▶', () => CE.Audio.sfx(P, P.settings.sfx[ev[0]]), 'mini'))));
      side.appendChild(h('div', { className: 'hint' }, '카드마다 다른 소리는 이펙트에 소리를 정해 두면 됩니다.'));

      if (!mu) main.appendChild(side); // 배경음을 고쳤을 때는 시퀀서가 넓게 쓰도록 오른쪽 칸을 접는다
    }
  };

  /* ---------- 카드 표(CSV) ---------- */
  const CSV_COLS = ['id', 'name', 'rarity', 'type', 'cost', 'element', 'folder', 'reward', 'k1', 'v1', 'k2', 'v2', 'k3', 'v3', 'text'];
  const q = (v) => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function cardsCsv(P) {
    const rows = [CSV_COLS.join(',')];
    P.cards.forEach(c => { const v = c.values; rows.push([c.id, c.name, (CE.byId(P.rarities, c.rarity) || {}).name || c.rarity, c.type, c.cost, (CE.byId(P.elements, c.element) || {}).name || '', c.folder || '', c.reward === false ? 0 : 1,
      v[0] ? v[0].k : '', v[0] ? v[0].v : '', v[1] ? v[1].k : '', v[1] ? v[1].v : '', v[2] ? v[2].k : '', v[2] ? v[2].v : '', c.text].map(q).join(',')); });
    return rows.join('\r\n');
  }
  function parseCsv(text) {
    const rows = []; let row = [], cur = '', inq = false;
    text = text.replace(/^\ufeff/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inq) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += ch; }
      else if (ch === '"') inq = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  // 수치 이름이 바뀌면 문구·효과의 이름도 따라 바꾼다. 효과·범위는 CSV에 없으므로 새 카드는 "인접 한 칸 피해"로 만들어진다
  function cardsFromCsv(P, text) {
    const rows = parseCsv(text), head = rows.shift() || [], ix = {}; head.forEach((k, i) => { ix[k.trim()] = i; });
    if (ix.name == null) throw new Error('첫 줄에 name 칸이 없습니다');
    let n = 0;
    rows.forEach(r => {
      const g = (k) => (ix[k] == null ? '' : (r[ix[k]] || '').trim()); if (!g('name')) return;
      let c = CE.byId(P.cards, g('id'));
      if (!c) { c = { id: g('id') || CE.uid('c'), name: '', rarity: P.rarities[0].id, type: 'attack', cost: 1, art: '', values: [], text: '', effects: [], reach: [[0, -1], [1, 0], [0, 1], [-1, 0]], area: [[0, 0]], rotate: true, effect: '', script: '', reward: true }; P.cards.push(c); c._new = true; }
      c.name = g('name'); c.type = CE.TYPE_NAMES[g('type')] ? g('type') : (Object.keys(CE.TYPE_NAMES).find(k => CE.TYPE_NAMES[k] === g('type')) || c.type);
      const rar = P.rarities.find(x => x.name === g('rarity') || x.id === g('rarity')); if (rar) c.rarity = rar.id;
      const el = P.elements.find(x => x.name === g('element') || x.id === g('element')); c.element = el ? el.id : '';
      if (g('cost') !== '') c.cost = Number(g('cost')) || 0;
      if (g('folder')) c.folder = g('folder');
      if (g('reward') !== '') c.reward = !/^(0|false|아니오|x)$/i.test(g('reward'));
      const vals = [1, 2, 3].map(i => g('k' + i) ? { k: g('k' + i), v: Number(g('v' + i)) || 0 } : null).filter(Boolean);
      if (vals.length) { (c.values || []).forEach((old, i) => { if (vals[i] && vals[i].k !== old.k) (c.effects || []).forEach(e => { if (e.value === old.k) e.value = vals[i].k; }); }); c.values = vals; }
      if (ix.text != null) c.text = g('text');
      if (c._new) { delete c._new; if (c.values[0] && !c.effects.length) c.effects = [{ type: 'damage', value: c.values[0].k, target: 'foes' }]; }
      n++;
    });
    return n;
  }

  /* ---------- 밸런스 표 ---------- */
  const bal = { sort: 'rarity', dir: 1, rar: '', type: '', key: '' };
  ed.tabs.balance = {
    label: '밸런스',
    render(main, P) {
      const f = h('div', { className: 'col form' });
      const users = (c) => P.chars.filter(ch => ch.deck.some(d => d.card === c.id)).length;
      const prim = (c) => (c.values[0] ? Number(c.values[0].v) || 0 : 0);
      const SORT = { name: c => c.name, rarity: c => P.rarities.findIndex(r => r.id === c.rarity), type: c => c.type, cost: c => c.cost || 0, v1: prim, per: c => prim(c) / Math.max(1, c.cost || 0), users };
      const rows = P.cards.filter(c => (!bal.rar || c.rarity === bal.rar) && (!bal.type || c.type === bal.type))
        .sort((a, b) => { const x = SORT[bal.sort](a), y = SORT[bal.sort](b); return (x > y ? 1 : x < y ? -1 : 0) * bal.dir; });
      const keys = [...new Set(P.cards.flatMap(c => c.values.map(v => v.k)))];
      if (!keys.includes(bal.key)) bal.key = keys[0] || '';
      const csvIn = h('input', { type: 'file', accept: '.csv,text/csv', style: 'display:none', onchange: async () => { const fl = csvIn.files[0]; if (!fl) return; try { const n = cardsFromCsv(P, await fl.text()); CE.normalize(P); ed.touch(); ed.render(); U.status('CSV에서 카드 ' + n + '장을 반영했습니다', 'ok'); } catch (e) { U.status('CSV를 읽지 못했습니다: ' + e.message, 'bad'); } } });
      const bump = (d) => { let n = 0; rows.forEach(c => c.values.forEach(v => { if (v.k === bal.key) { v.v = (Number(v.v) || 0) + d; n++; } })); ed.touch(); ed.render(); U.status('"' + bal.key + '" 수치 ' + n + '개를 ' + (d > 0 ? '+' : '') + d + ' 했습니다 (지금 보이는 카드만)', 'ok'); };
      f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '카드 밸런스 표'), ' 등급 ', U.pick(bal, 'rar', P.rarities, { none: '전체', after: () => ed.render() }), ' 종류 ', U.sel(bal, 'type', [['', '전체']].concat(Object.entries(CE.TYPE_NAMES)), rer),
        U.btn('카드 그림 저장', () => CE.exportCardSheet(P, rows), 'mini', '지금 보이는 카드들을 한 장의 PNG로 저장합니다 (기획서·공유용)'), U.btn('CSV 내보내기', () => PF.saveText(CE.Store.clean(P.name) + '_카드.csv', '\ufeff' + cardsCsv(P)), 'mini', '엑셀·구글 시트에서 열어 한꺼번에 고칠 수 있습니다'), U.btn('CSV 가져오기', () => csvIn.click(), 'mini', 'id 가 같은 카드는 고치고, 없는 id 는 새로 만듭니다'), csvIn,
        h('span', { className: 'grow' }), '한꺼번에: 수치 ', U.sel(bal, 'key', keys.map(k => [k, k])), U.btn('−1', () => bump(-1), 'mini'), U.btn('+1', () => bump(1), 'mini')));
      const th = (k, label) => h('th', { onclick: () => { if (bal.sort === k) bal.dir = -bal.dir; else { bal.sort = k; bal.dir = 1; } ed.render(); }, style: 'cursor:pointer' }, label + (bal.sort === k ? (bal.dir > 0 ? ' ▲' : ' ▼') : ''));
      const t = h('table', { className: 't grid' });
      t.appendChild(h('tr', null, th('name', '이름'), th('rarity', '등급'), th('type', '종류'), th('cost', '코스트'), th('v1', '주 수치'), h('th', null, '수치 2'), h('th', null, '수치 3'), th('per', '코스트당'), h('th', null, '강화 +'), h('th', null, '보상'), th('users', '덱 사용'), h('th', null, '문구')));
      rows.forEach(c => {
        const r = CE.byId(P.rarities, c.rarity);
        const val = (i) => c.values[i] ? h('td', null, h('span', { className: 'hint' }, c.values[i].k + ' '), U.num(c.values[i], 'v', { attrs: { style: 'width:52px', onchange: () => ed.render() } })) : h('td');
        t.appendChild(h('tr', null,
          h('td', null, h('a', { href: '#', style: 'color:' + (r ? r.color : '#fff'), onclick: (e) => { e.preventDefault(); ed.sel.card = c.id; CE.cardsView.sub = 'card'; ed.tab = 'cards'; ed.render(); } }, c.name)),
          h('td', null, U.sel(c, 'rarity', P.rarities.map(x => [x.id, x.name]), rer)), h('td', null, U.sel(c, 'type', Object.entries(CE.TYPE_NAMES))),
          h('td', null, U.num(c, 'cost', { min: 0, max: 9, attrs: { style: 'width:46px', onchange: () => ed.render() } })), val(0), val(1), val(2),
          h('td', null, (prim(c) / Math.max(1, c.cost || 0)).toFixed(1)), h('td', null, c.values[0] ? '+' + CE.upInc(c, c.values[0].k) + ' ×' + c.maxLv : ''),
          h('td', null, U.chk(c, 'reward', '', { def: true })), h('td', null, String(users(c))), h('td', { className: 'hint', style: 'max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, CE.cardText(c).map(x => x.t).join(''))));
      });
      f.appendChild(t);
      f.appendChild(CE.simPanel(P));
      f.appendChild(h('h3', null, '캐릭터'));
      const t2 = h('table', { className: 't grid', style: 'width:auto' });
      t2.appendChild(h('tr', null, ['이름', '진영', '체력', '이동', '행동력', '금', '행동 방식', '카드'].map(x => h('th', null, x))));
      P.chars.forEach(c => t2.appendChild(h('tr', null, h('td', null, c.name), h('td', { className: 'hint' }, { player: '주인공', ally: '아군', enemy: '적', summon: '소환수' }[c.side] || ''),
        h('td', null, U.num(c, 'hp', { min: 1 })), h('td', null, U.num(c, 'move', { min: 0, max: 12 })), h('td', null, U.num(c, 'energy', { min: 0, max: 10 })),
        h('td', null, c.side === 'enemy' ? U.num(c, 'gold', { min: 0 }) : ''), h('td', null, c.side === 'player' ? '' : U.sel(c, 'ai', Object.entries(CE.AI_NAMES).map(a => [a[0], a[1].split(' (')[0]]))),
        h('td', { className: 'hint' }, c.deck.map(d => (CE.byId(P.cards, d.card) || {}).name + (d.n > 1 ? '×' + d.n : '')).join(', ')))));
      f.appendChild(t2);
      main.appendChild(f);
      // 요약
      const side = h('div', { className: 'col side' });
      side.appendChild(h('h3', null, '등급별 요약'));
      P.rarities.forEach(r => {
        const cs = P.cards.filter(c => c.rarity === r.id && c.reward !== false), avg = (fn) => cs.length ? (cs.reduce((a, c) => a + fn(c), 0) / cs.length).toFixed(1) : '-';
        side.appendChild(h('div', { className: 'hint' }, h('b', { style: 'color:' + r.color }, r.name), ' 보상 카드 ' + cs.length + '장 · 평균 코스트 ' + avg(c => c.cost || 0) + ' · 평균 주 수치 ' + avg(prim) + ' · 보상 확률 ' + r.weight));
      });
      const hero = CE.byId(P.chars, P.settings.playerChar);
      if (hero) {
        const dk = hero.deck.flatMap(d => { const c = CE.byId(P.cards, d.card); return c ? new Array(d.n || 1).fill(c) : []; });
        side.appendChild(h('h3', null, '주인공 시작 덱'));
        side.appendChild(h('div', { className: 'hint' }, dk.length + '장 · 평균 코스트 ' + (dk.length ? (dk.reduce((a, c) => a + (c.cost || 0), 0) / dk.length).toFixed(2) : '-') + ' · 턴당 행동력 ' + hero.energy + ' · 손패 ' + P.settings.handSize + '장'));
        side.appendChild(h('div', { className: 'hint' }, Object.entries(CE.TYPE_NAMES).map(([k, v]) => v + ' ' + dk.filter(c => c.type === k).length).join(' · ')));
      }
      side.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '제목 칸을 누르면 그 기준으로 줄을 세웁니다. 이름을 누르면 카드 편집으로 갑니다. 여기서 고친 숫자는 바로 반영됩니다.'));
      main.appendChild(side);
    }
  };

  /* ---------- AI (말로 만들기) ---------- */
  const ai = { log: [], busy: false, status: null, input: '', backup: null };
  const KINDS = { card: 'cards', char: 'chars', status: 'statuses', trap: 'traps', enchant: 'enchants', item: 'items', quest: 'quests', sound: 'sounds', sprite: 'sprites', script: 'scripts', recipe: 'recipes', element: 'elements', map: 'maps', dialog: 'dialogs' };
  const KNAME = { card: '카드', char: '캐릭터', status: '기믹', trap: '덫', enchant: '인챈트', item: '아이템', quest: '퀘스트', sound: '효과음', sprite: '픽셀 그림', script: '코드', recipe: '조합법', element: '속성', map: '맵', dialog: '대화 장면' };
  function systemPrompt(P) {
    const brief = (l, f) => l.map(f).join('; ');
    return [
      '너는 "카드픽셀 엔진"(턴제 전략 카드 전투 + 픽셀 RPG 전용 게임 엔진) 안에서 일하는 도우미다. 사용자가 말로 요청하면 게임 데이터를 고치는 작업 목록을 만든다.',
      '반드시 JSON 객체 하나만 출력한다. 다른 글이나 코드 울타리를 붙이지 않는다. 형식:',
      '{"message": "무엇을 어떻게 만들었는지 한국어로 짧게", "ops": [{"op": "upsert", "kind": "<종류>", "data": {...}}, {"op": "delete", "kind": "<종류>", "id": "<id>"}]}',
      '질문에 답만 하면 될 때는 ops 를 빈 배열로 둔다. 요청이 모호하면 가장 그럴듯하게 만들고 message 에 가정한 점을 적는다.',
      '',
      '## 종류와 data 모양 (id 가 이미 있는 것과 같으면 그 항목을 고치고, 새 id 면 추가한다. 새 id 는 영어 소문자·숫자·밑줄)',
      'card: {id, name, rarity(등급 id), folder, type(attack|guard|move|skill|summon|trap), cost, art(그림 id), element(속성 id 또는 ""), values:[{k:"피해", v:5}], text:"앞 칸에 {피해} 피해", effects:[...], reach:[[dx,dy]...], area:[[dx,dy]...], rotate:true, effect(이펙트 id 또는 ""), keywords:[exhaust|retain|innate], combo:0, maxLv:3, upgrade:{}, evolve:"", reward:true, script:""}',
      '  - values 의 첫 번째가 주 수치다. text 안의 {이름} 자리에 수치가 들어가므로 text 에 쓴 {이름} 은 모두 values 에 있어야 한다.',
      '  - effects 한 줄: {type, value:"<values 의 이름>", target?, status?, trap?, char?, per?}. type: damage(target foes|all) | block(self|allies|summons) | heal(self|allies|summons) | status(status=기믹 id, target foes|self|allies|summons) | move | push | pull | draw | energy | trap(trap=덫 id, value=위력) | summon(char=소환수 id, value=머무는 턴) | sacrifice(범위 안 내 소환수를 바침) | cleanse | light(불빛 +수치 — 전투 방식 "어둠"이 걸린 전투에서만 쓰인다) | charm(target foes, 유혹 +수치 — 전투 방식 "유혹"이 걸린 전투에서만 쓰인다). light·charm 은 그 방식이 없는 전투에서는 아무 일도 하지 않으므로 다른 효과(뽑기·방어·피해)와 함께 단다. per(수치에 곱함): ""|summons|sac|hand|traps|lost',
      '  - reach = 쓸 수 있는 칸(자신 기준, [0,0]=자신, y 음수가 위), area = 고른 칸 기준으로 맞는 범위(위쪽이 앞). 예: 인접 4칸 [[0,-1],[1,0],[0,1],[-1,0]], 자신 [[0,0]]',
      'status(기믹): {id, name, icon, kind(trigger|dot|stun|power|vuln|root|mark), when(turnStart|turnEnd|move|attack|hurt|play|kill|death|expire|summon), do(hurtSelf|hurtFoe|heal|block|draw|energy|burst|spread|give|giveFoe), give(다른 기믹 id), fixed(0이면 걸린 수치만큼), decay(turn|use|none), cond(none|hpLow|hpHigh|noBlock|high|tile), hide, desc}',
      'trap: {id, name, sprite, when(enter|turnStart), who(foe|any), effects:[{type: damage|status|heal, n, status?}], uses(0=계속), hp(내구도, 0=파괴 불가), turns(0=계속), hidden, radius(0=밟은 대상만)}',
      'enchant: {id, name, color:"#rrggbb", desc, key:""(빈칸=주 수치), add, cost(코스트 변화), max(겹치기 한도, 0=무제한), effects:[{type, n, status?, target?}], keywords:[]}',
      'char: {id, name, side(player|ally|enemy|summon), sprite, hp, move, energy, aggro, ai(rush|ranged|flee|guard), gold, exp, element, follow, life, hpMax·goldMax·expMax·atk·atkMax·guard·guardMax(적 스탯 범위: hp~hpMax 사이에서 마리마다 정해짐. atk=추가 피해, guard=턴 시작 방어), roam(""|wander|paceH|paceV|chase 탐험 중 움직임), relicDrop(쓰러뜨리면 아티팩트 고르기), will(적의 의지 — 유혹이 이만큼 쌓이면 넘어온다. 0이면 최대 체력의 60%), noCharm(true 면 유혹·매수가 통하지 않는다), rules:[{if(always|hpLE|hpGE|distLE|distGE|every|roundEQ|roundGE|alliesLE|foeHpLE|status|foeStatus|chance), n, k(기믹 id), do(card|ai|flee|approach|wait), card, ai, text(대사)}](행동 규칙: 위에서부터 처음 맞는 것), deck:[{card, n}], (주인공만) handSize, handMax, deckMin, deckMax, drawRule(""=섞기|order=덱 순서대로|cost=싼 카드부터), opening:[첫 손패 카드 id], pool:[이 캐릭터에게 나올 카드 id — 비우면 전체], passives:[{status, n}], phases:[{at(체력 %), text, status, n, heal, ai, summon, deck:[{card}]}]}',
      'item: {id, name, icon, kind(heal|enchant|card|key|code|relic|equip), value, enchant, card, code, price, desc, slot(weapon|armor|acc, 장비만), bonus:{maxHp, energy, move, hand, dmg, block}(유물·장비), status, n, trigs:[{when(battleStart|turnStart|turnEnd|play|kill|hurt|win|step), every(N번째마다), do(heal|block|energy|draw|dmgAll|dmgRand|status|statusFoes|gold|exp), n, status}](아티팩트·장비의 발동 효과)}',
      'element(속성): {id, name, color, strong:[이 속성이 강한 속성 id]}',
      'map: {id, name, w, h, rows:["####", "#..#", ...], legend:{"#": 타일 id, ".": 타일 id}, objects:[{type:"start",x,y} | {type:"unit",x,y,char} | {type:"npc",x,y,name,sprite,text} | {type:"portal",x,y,toMap,tx,ty,cond?,hide?} | {type:"trap",x,y,trap} | {type:"shop",x,y,name,sprite,text,goods:[{kind:"item"|"card",id,price,stock}],buys,rate,healPrice,removePrice,pick} | {type:"spawner",x,y,name,style(portal|nest|grave|crystal|pit),color,chars:[적 id],every(전투 N턴마다),steps(탐험 N걸음마다),range,max,total(0=끝없이),radius,breakable,hp,sw} | {type:"gate",x,y,w,h,tile(바뀔 타일 id),cond:{t: clear|spawners|sw|questDone|item|gold, k, n},text}], bgm, clearGoal, modes:[{type:"dark", light, burn, min, miss, hide} | {type:"tempt", will, fate(join|leave), bribe, price, offers}](이 맵에서 벌어지는 전투의 전투 방식 — 쓰지 않으면 생략)} — rows 의 글자 하나가 한 칸. 가장자리는 걸을 수 없는 타일로 두른다. 보통 16×10 ~ 24×14',
      'quest: {id, name, desc, goal:{t: kill|item|sw|none, k, n}, reward:{gold, item, card}, auto}',
      'recipe: {a: 카드 id, b: 카드 id, result: 카드 id}',
      'sound: {id, name, wave(square|triangle|sawtooth|sine|noise), f0, f1, dur, vol}',
      'dialog(대화 장면): {id, name, bg(""=기본|keep=대화 직전 화면 그대로|color|sprite), color, sprite(배경 그림 id), fit(cover|tile), time(""=기본|stop=대화 중 게임 시간 멈춤|flow=흐름), cast(""|on|off), lines:[{who(캐릭터 id | ""=해설 | "*"=직접: name, sprite), side(left|right), text}]} — NPC 이벤트 명령 {a:"dialog", k:id}, 맵의 intro, 코드 api.playDialog(id) 로 재생',
      'sprite: {id, name, cat(char|card|tile|effect|icon|portrait|bg), rows:["..kk..", ...], palette:{"k":"#1a1c2c", ...}}  — 글자 하나가 한 픽셀, "." 은 투명. 보통 16×16. 정성껏 그린다.',
      'script: {name, enabled:true, code:"자바스크립트"} — on(이벤트, fn) 과 api.* 를 쓴다. 이벤트: ' + CE.DOC.EVENTS.map(e => e[0]).join(', ') + '. api: ' + CE.DOC.APIS.map(a => a[0].replace(/\(.*/, '')).join(', '),
      '',
      '## 지금 프로젝트 "' + P.name + '"',
      '등급: ' + brief(P.rarities, r => r.id + '=' + r.name),
      '카드: ' + brief(P.cards, c => c.id + '=' + c.name + '(' + c.rarity + ',' + c.type + ',코스트' + c.cost + ',' + c.values.map(v => v.k + v.v).join('/') + ')'),
      '기믹: ' + brief(P.statuses, s => s.id + '=' + s.name + '(' + s.kind + (s.kind === 'trigger' ? ':' + s.when + '→' + s.do : '') + ')'),
      '덫: ' + brief(P.traps, s => s.id + '=' + s.name), '인챈트: ' + brief(P.enchants, s => s.id + '=' + s.name),
      '캐릭터: ' + brief(P.chars, c => c.id + '=' + c.name + '(' + c.side + ',hp' + c.hp + ')'),
      '대화 장면: ' + brief(P.dialogs, s => s.id + '=' + s.name),
      '아이템: ' + brief(P.items, s => s.id + '=' + s.name + '(' + s.kind + ')'), '퀘스트: ' + brief(P.quests, s => s.id + '=' + s.name),
      '이펙트: ' + brief(P.effects, s => s.id + '=' + s.name), '효과음: ' + brief(P.sounds, s => s.id + '=' + s.name),
      '그림: ' + brief(P.sprites.filter(s => s.cat !== 'tile'), s => s.id + '=' + s.name + '(' + s.cat + ')'),
      '타일: ' + brief(P.tiles, t => t.id + '=' + t.name + (t.walk === false ? '(못 걸음)' : '')), '맵: ' + brief(P.maps, m => m.id + '=' + m.name + '(' + m.w + '×' + m.h + ')'), '속성: ' + brief(P.elements, e => e.id + '=' + e.name),
      '코드: ' + brief(P.scripts, s => s.name),
      '없는 id 를 가리키지 않는다. 필요한 기믹·덫·소환수·그림이 없으면 같은 ops 안에서 먼저 만든다.'
    ].join('\n');
  }
  function parseReply(text) {
    let s = String(text || '').trim();
    const m = /```(?:json)?\s*([\s\S]*?)```/.exec(s);
    if (m) s = m[1].trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return { message: s, ops: [] };
    try { const o = JSON.parse(s.slice(a, b + 1)); return { message: String(o.message || ''), ops: Array.isArray(o.ops) ? o.ops : [] }; }
    catch (e) { return { message: s, ops: [], bad: true }; }
  }
  function applyOps(P, ops) {
    let n = 0;
    for (const op of ops) {
      const key = KINDS[op.kind]; if (!key) continue;
      const list = P[key];
      if (op.op === 'delete') { const i = list.findIndex(x => (op.kind === 'script' ? x.name : x.id) === op.id); if (i >= 0) { list.splice(i, 1); n++; if (op.kind === 'card') { P.recipes = P.recipes.filter(r => r.rule || ![r.a, r.b, r.c, r.result].includes(op.id)); P.chars.forEach(c => { c.deck = (c.deck || []).filter(d => d.card !== op.id); }); } } continue; }
      const d = op.data; if (!d || typeof d !== 'object') continue;
      if (op.kind === 'sprite' && Array.isArray(d.rows)) {
        const w = Math.max(...d.rows.map(r => r.length)); d.w = w; d.h = d.rows.length; d.px = [];
        d.rows.forEach(r => { for (const ch of r.padEnd(w, '.')) d.px.push((d.palette && /^#[0-9a-f]{6}$/i.test(d.palette[ch] || '')) ? d.palette[ch] : 0); });
        delete d.rows; delete d.palette;
      }
      if (op.kind === 'map' && Array.isArray(d.rows)) {
        const w = Math.max(...d.rows.map(r => r.length)), base = P.tiles[0].id; d.w = w; d.h = d.rows.length; d.cells = [];
        d.rows.forEach(r => { for (const ch of r.padEnd(w, r[r.length - 1] || ' ')) d.cells.push(CE.byId(P.tiles, (d.legend || {})[ch]) ? d.legend[ch] : base); });
        delete d.rows; delete d.legend; delete d.heights; delete d.deco; delete d.roof; d.objects = d.objects || [];
      }
      let cur;
      if (op.kind === 'recipe') cur = list.find(r => (r.a === d.a && r.b === d.b) || (r.a === d.b && r.b === d.a));
      else if (op.kind === 'script') cur = list.find(x => x.name === d.name);
      else { if (!d.id) d.id = CE.uid(op.kind); cur = list.find(x => x.id === d.id); }
      if (cur) { Object.assign(cur, d); if (op.kind === 'sprite') CE.invalidateSprite(cur); } else list.push(d);
      n++;
    }
    CE.normalize(P); CE.Text.setGlyphs(P.glyphs, P.sprites);
    return n;
  }
  const opLabel = (P, op) => (op.op === 'delete' ? '삭제 ' : (P[KINDS[op.kind]] || []).some(x => (op.kind === 'script' ? x.name === (op.data || {}).name : x.id === (op.data || {}).id)) ? '수정 ' : '추가 ') +
    (KNAME[op.kind] || op.kind) + ': ' + ((op.data && (op.data.name || op.data.id || (op.data.a + '+' + op.data.b))) || op.id || '');
  ed.tabs.ai = {
    label: 'AI',
    render(main, P) {
      const list = h('div', { className: 'col list' });
      list.appendChild(h('h3', null, '연결'));
      const st = ai.status;
      if (!PF.isDesktop) list.appendChild(h('div', { className: 'hint' }, 'AI 기능은 데스크톱 앱(CardPixelEngine)에서만 쓸 수 있습니다.'));
      else if (!st) { list.appendChild(h('div', { className: 'hint' }, '연결 방법을 확인하는 중…')); PF.aiStatus().then(r => { ai.status = r; if (ed.tab === 'ai') ed.render(); }); }
      else {
        list.appendChild(h('div', { className: 'hint' }, st.key ? '✔ API 키가 저장되어 있습니다 (모델: ' + st.model + ')' : st.cli ? '✔ 이 컴퓨터의 Claude Code 로 연결합니다 (API 키 불필요)' : '✖ 아직 연결되지 않았습니다. 아래 둘 중 하나가 필요합니다.'));
        list.appendChild(h('div', { className: 'hint' }, '① Claude Code 가 이 컴퓨터에 설치·로그인되어 있으면 자동으로 씁니다' + (st.cli ? ' (찾음)' : ' (못 찾음)') + '.\n② 또는 Anthropic API 키를 넣습니다. 키는 이 컴퓨터의 앱 설정 폴더에만 저장되고 프로젝트에는 들어가지 않습니다.'));
        const key = h('input', { type: 'password', placeholder: 'sk-ant-…', className: 'grow', style: 'width:100%' });
        list.appendChild(key);
        list.appendChild(h('div', { className: 'bar', style: 'margin-top:4px' }, U.btn('키 저장', async () => { await PF.aiSetKey(key.value.trim()); ai.status = null; ed.render(); }, 'mini'), st.key && U.btn('키 지우기', async () => { await PF.aiSetKey(''); ai.status = null; ed.render(); }, 'mini')));
      }
      list.appendChild(h('h3', null, '이렇게 말해 보세요'));
      ['독을 거는 희귀 공격 카드 3장 만들어 줘', '밟으면 화상을 거는 화염 덫과 그걸 설치하는 카드', '해골 소환수와 소환 카드, 해골 그림도 그려 줘', '적을 쓰러뜨릴 때마다 금 2를 더 얻는 규칙', '베기를 좀 약하게, 찌르기는 코스트 2로'].forEach(t =>
        list.appendChild(h('div', { className: 'item', onclick: () => { ai.input = t; ed.render(); } }, '· ' + t)));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, 'AI 가 만든 내용은 "적용"을 눌러야 프로젝트에 들어갑니다. 적용 뒤 마음에 안 들면 "방금 적용 되돌리기"를 누르세요. 요청할 때마다 프로젝트의 목록(이름·수치)이 AI 에게 전송됩니다.'));
      main.appendChild(list);

      const f = h('div', { className: 'col form', style: 'display:flex;flex-direction:column' });
      const log = h('div', { className: 'ailog scroll' });
      if (!ai.log.length) log.appendChild(h('div', { className: 'empty' }, '만들고 싶은 것을 말로 적어 보세요. 카드·기믹·덫·인챈트·소환수·아이템·퀘스트·효과음·픽셀 그림·규칙 코드를 만들거나 고칩니다.'));
      ai.log.forEach(m => {
        const box = h('div', { className: 'aimsg ' + m.role }, h('div', { className: 'who' }, m.role === 'user' ? '나' : 'AI'), h('div', { style: 'white-space:pre-wrap' }, m.text));
        if (m.ops && m.ops.length) {
          box.appendChild(h('div', { className: 'ops' }, m.ops.map(op => h('div', null, '• ' + opLabel(P, op)))));
          const pics = m.ops.filter(op => op.kind === 'sprite' && op.data && (op.data.rows || op.data.px)).map(op => { // AI가 그린 그림 미리보기
            const d = op.data, rows = d.rows; let sp = d;
            if (rows) { const w = Math.max(...rows.map(r => r.length)); sp = { w, h: rows.length, px: [] }; rows.forEach(r => { for (const ch of r.padEnd(w, '.')) sp.px.push((d.palette && /^#[0-9a-f]{6}$/i.test(d.palette[ch] || '')) ? d.palette[ch] : 0); }); }
            return h('div', { style: 'text-align:center;font-size:11px;color:var(--dim)' }, U.thumb(sp, 64), h('div', null, d.name || ''));
          });
          if (pics.length) box.appendChild(h('div', { className: 'bar' }, pics));
          box.appendChild(h('div', { className: 'bar' }, m.applied ? h('span', { className: 'hint', style: 'color:var(--ok)' }, '적용했습니다 (' + m.applied + '건)') : U.btn('적용 (' + m.ops.length + '건)', () => {
            ai.backup = JSON.stringify(P); m.applied = applyOps(P, m.ops); ed.touch(); ed.render(); U.status('AI 가 만든 ' + m.applied + '건을 적용했습니다.', 'ok');
          }, 'pri')));
        }
        log.appendChild(box);
      });
      if (ai.busy) log.appendChild(h('div', { className: 'aimsg ai' }, h('div', { className: 'who' }, 'AI'), '생각하는 중… (길면 1~2분 걸립니다)'));
      f.appendChild(log);
      const ta = U.txt(ai, 'input', { area: true, rows: 3, ph: '예: 화상을 거는 영웅 등급 공격 카드를 만들어 줘' });
      const send = async () => {
        const text = ai.input.trim(); if (!text || ai.busy) return;
        if (!PF.isDesktop) return U.status('AI 기능은 데스크톱 앱에서만 쓸 수 있습니다', 'bad');
        ai.log.push({ role: 'user', text }); ai.input = ''; ai.busy = true; ed.render();
        try {
          const messages = ai.log.slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.role === 'user' ? m.text : JSON.stringify({ message: m.text, ops: m.ops || [] }) }));
          const r = await PF.aiAsk({ system: systemPrompt(P), messages });
          const p = parseReply(r.text);
          ai.log.push({ role: 'ai', text: (p.message || '(설명 없음)') + (p.bad ? '\n\n(답을 작업 목록으로 읽지 못했습니다. 다시 요청해 보세요.)' : ''), ops: p.ops });
        } catch (e) { ai.log.push({ role: 'ai', text: '오류: ' + (e.message || e) }); }
        ai.busy = false; if (ed.tab === 'ai') ed.render();
      };
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
      f.appendChild(ta);
      f.appendChild(h('div', { className: 'bar', style: 'margin-top:6px' }, U.btn('보내기 (Ctrl+Enter)', send, 'pri'),
        ai.backup && U.btn('방금 적용 되돌리기', () => { const o = JSON.parse(ai.backup); ai.backup = null; Object.keys(P).forEach(k => delete P[k]); Object.assign(P, o); CE.normalize(P); CE.Text.useProject(P); ai.log.forEach(m => { delete m.applied; }); ed.touch(); ed.render(); U.status('되돌렸습니다', 'ok'); }),
        U.btn('대화 지우기', () => { ai.log = []; ed.render(); }), h('span', { className: 'grow' }), U.btn('▶ 플레이', () => ed.play(), 'go')));
      main.appendChild(f);
      setTimeout(() => { log.scrollTop = 1e9; }, 0);
    }
  };
  CE.aiTools = { systemPrompt, parseReply, applyOps };
})();
