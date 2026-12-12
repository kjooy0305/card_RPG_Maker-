/* 에디터 뼈대: 위쪽 막대, 탭, 저장/열기, ▶플레이, 내보내기 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h, PF = CE.Store.platform;
  // 개발 모드(settings.mode)에 따라 보이는 탭이 다르다: full = 전부 · card(카드 게임만) = 맵 탭을 숨긴다
  const HIDE = { card: ['maps', 'events'] };
  const tabsNow = () => ORDER.filter(k => ed.tabs[k] && !((ed.P && HIDE[ed.P.settings.mode]) || []).includes(k));
  const MODES = [['full', '모드: 전체 (맵 + 카드)'], ['card', '모드: 카드 게임만']];
  const ORDER = ['story', 'cards', 'chars', 'duels', 'maps', 'events', 'dialogs', 'assets', 'art', 'effects', 'items', 'sound', 'screens', 'code', 'balance', 'ai', 'i18n'];
  const main = document.getElementById('main'), top = document.getElementById('top'), tabsEl = document.getElementById('tabs');
  let saveTimer = 0;

  ed.touch = function () {
    ed.dirty = true; mark(); CE.history.mark();
    clearTimeout(saveTimer);
    if (!PF.isDesktop || ed.dir) saveTimer = setTimeout(() => save(true), PF.isDesktop ? 1500 : 500);
  };
  ed.render = function () {
    const scroll = [...main.children].map(c => c.scrollTop);
    if (ed.cleanup) { try { ed.cleanup(); } catch (e) { /* 무시 */ } ed.cleanup = null; }
    ed.onFont = null; ed.cm = null;
    main.textContent = '';
    if (!tabsNow().includes(ed.tab)) ed.tab = 'cards'; // 지금 모드에서 숨겨진 탭이면 카드 탭으로
    try { ed.tabs[ed.tab].render(main, ed.P); }
    catch (e) { console.error(e); main.appendChild(h('div', { className: 'empty' }, '화면을 그리다 오류가 났습니다: ' + e.message)); }
    [...main.children].forEach((c, i) => { if (scroll[i]) c.scrollTop = scroll[i]; });
    tabsEl.textContent = '';
    tabsNow().forEach(k => tabsEl.appendChild(U.btn(ed.tabs[k].label, () => { ed.tab = k; ed.render(); }, ed.tab === k ? 'on' : '')));
  };
  // 글꼴이 준비되면 글자가 들어간 미리보기를 다시 그린다
  CE.Text.onFont = () => { if (ed.onFont) { try { ed.onFont(); } catch (e) { /* 무시 */ } } };
  function mark() {
    const dot = document.getElementById('dirty');
    if (dot) dot.textContent = !PF.keeps() ? '' : ed.dirty ? '● 저장 안 됨' : '저장됨';
    if (dot) dot.style.color = ed.dirty ? 'var(--acc2)' : 'var(--dim)';
    if (PF.isDesktop && window.ceDesktop.setDirty) window.ceDesktop.setDirty(ed.dirty && !ed.dir);
    document.title = (ed.P ? ed.P.name + ' — ' : '') + '카드픽셀 엔진';
  }
  function drawTop() {
    top.textContent = '';
    const P = ed.P;
    top.appendChild(h('span', { className: 'logo', title: '버전 ' + CE.VERSION }, '카드픽셀 엔진'));
    top.appendChild(h('input', { type: 'text', className: 'name', value: P.name, title: '게임 이름', oninput: (e) => { P.name = e.target.value; ed.touch(); } }));
    top.appendChild(h('select', { className: 'modesel', title: '개발 모드 — 전체: 맵을 돌아다니는 게임(카드 대전도 섞어 쓸 수 있음) · 카드 게임만: 맵 없이 카드 대전과 진행만으로 만드는 게임. 언제든 바꿀 수 있고, 숨겨진 탭의 내용은 지워지지 않습니다.',
      onchange: (e) => { P.settings.mode = e.target.value; ed.touch(); drawTop(); ed.render(); U.status(P.settings.mode === 'card' ? '카드 게임 모드: 맵 탭을 숨겼습니다. 시작 단추는 "대전·진행" 탭의 진행으로 들어갑니다.' : '전체 모드: 모든 탭이 보입니다. 시작 단추는 시작 맵으로 들어갑니다.', 'ok'); } },
      MODES.map(m => h('option', { value: m[0], selected: P.settings.mode === m[0] }, m[1]))));
    top.appendChild(U.btn('새로 만들기', (e) => U.menu(e.target, [['샘플 게임으로 시작', () => fresh(true)], ['빈 프로젝트', () => fresh(false)], ['샘플 게임 — 카드 게임 모드로 (맵 탭 없이)', () => fresh(true, 'card')], ['빈 프로젝트 — 카드 게임 모드로', () => fresh(false, 'card')]])));
    top.appendChild(U.btn('열기', open));
    top.appendChild(U.btn('저장', () => save(false), '', 'Ctrl+S'));
    top.appendChild(U.btn('↶', () => CE.history.step(-1), 'mini', '되돌리기 (Ctrl+Z) — 어느 탭에서 고친 것이든'));
    top.appendChild(U.btn('↷', () => CE.history.step(1), 'mini', '다시 하기 (Ctrl+Y)'));
    top.appendChild(U.btn('찾기', () => CE.showFind(), '', 'Ctrl+K — 이름·문구·대사·코드에서 찾아 그 화면으로'));
    top.appendChild(U.btn('검사', () => CE.showInspect(), '', '끊어진 연결, 안 쓰는 것, 얻을 수 없는 카드 찾기'));
    top.appendChild(U.btn('도움말', () => CE.showHelp(), '', 'F1'));
    top.appendChild(h('span', { id: 'dirty', style: 'font-size:12px' }));
    if (PF.isDesktop) top.appendChild(h('span', { className: 'path', title: ed.dir || '' }, ed.dir || '아직 폴더에 저장하지 않았습니다'));
    else top.appendChild(U.btn(PF.keeps() ? '브라우저 저장: 켬' : '브라우저 저장: 끔', keepMenu, '', PF.keeps() ? '고친 것이 이 브라우저에 자동 저장됩니다. 누르면 끕니다.' : '고친 것은 저장되지 않고, 새로 열면 최신 샘플 게임으로 시작합니다. 남기려면 "게임 내보내기 → 프로젝트를 파일 하나로 내려받기"를 쓰거나 이 단추로 저장을 켜세요.'));
    top.appendChild(U.btn('▶ 플레이', () => ed.play(), 'go', 'F5'));
    top.appendChild(U.btn('게임 내보내기', (e) => U.menu(e.target, [
      ['HTML 한 파일 (더블클릭하면 브라우저에서 실행)', exportHtml],
      ['기획 문서 (카드·캐릭터·기믹을 한눈에 보는 HTML)', async () => { try { const p = await PF.saveText(CE.Store.clean(P.name) + '_기획문서.html', CE.designDoc(P)); if (p) U.status('기획 문서를 저장했습니다: ' + p, 'ok'); } catch (e) { U.status('저장 실패: ' + e.message, 'bad'); } }],
      PF.isDesktop ? ['실행 파일 폴더 (엔진 없이 실행되는 exe)', exportExe] : ['프로젝트를 파일 하나로 내려받기 (.json)', () => PF.saveText(CE.Store.clean(P.name) + '.cardproject.json', JSON.stringify(P))]
    ])));
    mark();
  }
  function setProject(P, dir) {
    CE.normalize(P);
    ed.P = P; ed.dir = dir || null; ed.sel = {}; ed.dirty = false;
    CE.Text.useProject(P); CE.history.reset();
    if (PF.isDesktop) { try { dir ? localStorage.setItem('cardengine.lastDir', dir) : localStorage.removeItem('cardengine.lastDir'); } catch (e) { /* 무시 */ } }
    drawTop(); ed.render();
    if (P._loadErrors && P._loadErrors.length) U.status('읽지 못한 파일 ' + P._loadErrors.length + '개: ' + P._loadErrors[0], 'bad');
    delete P._loadErrors;
  }
  async function fresh(sample, mode) {
    if (ed.dirty && !ed.dir && PF.isDesktop && !await U.sure('저장하지 않은 지금 프로젝트는 사라집니다. 계속할까요?')) return;
    if (!PF.isDesktop && !await U.sure(PF.keeps() ? '브라우저에 저장된 지금 프로젝트를 새 프로젝트로 바꿉니다. 계속할까요?' : '지금 고치던 것은 사라집니다 (브라우저 저장이 꺼져 있습니다). 계속할까요?')) return;
    const name = await U.ask('새 게임 이름', sample ? '샘플 모험' : '내 게임'); if (!name) return;
    const P = sample ? CE.sampleProject() : CE.blankProject(name);
    P.name = name;
    if (mode) { P.settings = P.settings || {}; P.settings.mode = mode; }
    setProject(P, null); ed.touch();
    U.status(PF.isDesktop ? '새 프로젝트를 만들었습니다. "저장"을 누르면 폴더를 고릅니다.' : '새 프로젝트를 만들었습니다.', 'ok');
  }
  async function open() {
    try {
      if (PF.isDesktop) {
        const dir = await PF.pickFolder('프로젝트 폴더 고르기 (project.json 이 든 폴더)'); if (!dir) return;
        setProject(await PF.load(dir), dir); U.status('불러왔습니다: ' + dir, 'ok');
      } else {
        const inp = h('input', { type: 'file', accept: '.json', onchange: async () => { const f = inp.files[0]; if (!f) return; try { setProject(JSON.parse(await f.text()), null); ed.touch(); U.status('불러왔습니다', 'ok'); } catch (e) { U.status('불러오기 실패: ' + e.message, 'bad'); } } });
        inp.click();
      }
    } catch (e) { U.status('불러오기 실패: ' + e.message, 'bad'); }
  }
  // 웹판: 브라우저 저장 켜고 끄기
  function keepMenu(e) {
    if (PF.keeps()) { PF.setKeep(false); drawTop(); mark(); U.status('브라우저 저장을 껐습니다. 지금부터 고친 것은 남지 않고, 새로 열면 최신 샘플로 시작합니다. (저장해 둔 것은 지우지 않았습니다)', 'ok'); return; }
    U.menu(e.target, [
      ['켜기 — 지난번에 저장해 둔 프로젝트를 불러온다', async () => {
        let old = null; try { old = await PF.load(true); } catch (er) { /* 무시 */ }
        PF.setKeep(true);
        if (old) { setProject(old, null); U.status('브라우저 저장을 켜고, 저장해 둔 프로젝트를 불러왔습니다', 'ok'); }
        else { await save(true); drawTop(); U.status('저장해 둔 프로젝트가 없어 지금 열려 있는 것을 저장했습니다', 'ok'); }
      }],
      ['켜기 — 지금 열려 있는 것을 저장한다 (지난번 것은 덮어씀)', async () => { PF.setKeep(true); await save(true); drawTop(); U.status('브라우저 저장을 켰습니다. 지금부터 고친 것이 자동 저장됩니다', 'ok'); }]
    ]);
  }
  async function save(auto) {
    clearTimeout(saveTimer);
    if (!PF.keeps()) { if (!auto) U.status('브라우저 저장이 꺼져 있어 저장하지 않았습니다. 남기려면 위의 "브라우저 저장: 끔" 단추를 누르거나 "게임 내보내기"에서 파일로 내려받으세요.', 'bad'); return; }
    try {
      if (PF.isDesktop && !ed.dir) {
        if (auto) return;
        const parent = await PF.pickFolder('프로젝트를 넣어 둘 곳 고르기 — 이 안에 "' + CE.Store.clean(ed.P.name) + '" 폴더가 만들어집니다'); if (!parent) return;
        ed.dir = parent.replace(/[\\/]+$/, '') + (parent.includes('\\') ? '\\' : '/') + CE.Store.clean(ed.P.name);
        try { localStorage.setItem('cardengine.lastDir', ed.dir); } catch (e) { /* 무시 */ }
      }
      await PF.save(ed.P, ed.dir);
      ed.dirty = false;
      if (auto) mark(); else { drawTop(); U.status('저장했습니다' + (ed.dir ? ': ' + ed.dir : ''), 'ok'); }
    } catch (e) { U.status('저장 실패: ' + e.message, 'bad'); }
  }

  /* ---------- 문제 미리 찾기 ---------- */
  function problems(P) {
    const out = [], has = (l, id) => !id || !!CE.byId(l, id);
    const cardOnly = P.settings.mode === 'card';
    if (!cardOnly && !CE.byId(P.maps, P.settings.startMap)) out.push('시작 맵이 정해지지 않았습니다 (화면·설정 탭)');
    const hero = CE.byId(P.chars, P.settings.playerChar) || P.chars.find(c => c.side === 'player');
    if (!hero) out.push('주인공 캐릭터가 없습니다 (캐릭터 탭)');
    else if (!hero.deck.length) out.push('주인공의 시작 덱이 비어 있습니다');
    else if (hero.deck.reduce((a, d) => a + (d.n || 1), 0) < (Number(hero.deckMin) || P.settings.deckMin || 1)) out.push('주인공의 시작 덱이 덱 최소 장수보다 적습니다');
    P.cards.forEach(c => {
      (c.text.match(/\{([^}]+)\}/g) || []).forEach(m => { if (!c.values.some(v => '{' + v.k + '}' === m)) out.push('카드 "' + c.name + '": 문구의 ' + m + ' 에 해당하는 수치가 없습니다'); });
      c.effects.forEach(e => {
        if (!['move', 'sacrifice', 'cleanse'].includes(e.type) && !(e.type === 'trap' && (e.value == null || e.value === '' || e.value === 0)) && !c.values.some(v => v.k === e.value)) out.push('카드 "' + c.name + '": 효과가 쓰는 수치가 없습니다');
        if (e.type === 'status' && !CE.byId(P.statuses, e.status)) out.push('카드 "' + c.name + '": 걸 기믹을 고르지 않았습니다');
        if (e.type === 'trap' && !CE.byId(P.traps, e.trap)) out.push('카드 "' + c.name + '": 설치할 덫을 고르지 않았습니다');
        if (e.type === 'summon' && !CE.byId(P.chars, e.char)) out.push('카드 "' + c.name + '": 소환할 캐릭터를 고르지 않았습니다');
      });
      if (!has(P.cards, c.evolve)) out.push('카드 "' + c.name + '": 진화할 카드가 없습니다');
    });
    P.recipes.forEach(r => { if (!r.rule && ![r.a, r.b, r.result].concat(r.c ? [r.c] : []).every(id => CE.byId(P.cards, id))) out.push('조합법에 없는 카드가 들어 있습니다'); });
    if (CE.runProblems) out.push(...CE.runProblems(P));
    if (!cardOnly) P.maps.forEach(m => { if (!m.objects.some(o => o.type === 'start')) out.push('맵 "' + m.name + '": 시작 지점이 없습니다'); });
    if (CE.stageProblems) out.push(...CE.stageProblems(P));
    if (CE.dialogProblems) out.push(...CE.dialogProblems(P));
    return out;
  }

  /* ---------- 플레이: 실제 게임과 같은 환경 ---------- */
  // 창 전체를 게임 화면으로 쓴다(내보낸 게임과 같은 16:9 맞춤). 저장은 엔진을 껐다 켜도 남아서 제목 화면의 "이어하기"까지 실제처럼 시험할 수 있다.
  // 위쪽 막대: 에디터로 · 처음부터 · 시작 방법(제목부터 / 제목 건너뛰기 / 지금 고치던 맵에서) · 저장 지우기 · 소리 · 전체 화면 · 기록 · 진짜 게임 파일로 실행
  let playing = null;
  const testStore = (function () { // 시험 플레이 저장: 내보낸 게임의 저장과 섞이지 않게 앞에 이름을 붙인다
    const mem = {}; let ls = null; try { ls = window.localStorage; } catch (e) { ls = null; }
    return {
      getItem(k) { try { return ls ? ls.getItem('cetest.' + k) : (mem[k] || null); } catch (e) { return mem[k] || null; } },
      setItem(k, v) { mem[k] = v; try { if (ls) ls.setItem('cetest.' + k, v); } catch (e) { /* 꽉 차면 이번 실행 동안만 기억 */ } },
      clear() { Object.keys(mem).forEach(k => delete mem[k]); try { if (ls) Object.keys(ls).filter(k => k.indexOf('cetest.') === 0).forEach(k => ls.removeItem(k)); } catch (e) { /* 무시 */ } }
    };
  })();
  const popt = { from: 'title', mute: false, log: false, view: '', arg: null };
  // view = 곧바로 띄울 화면(CE.PREVIEWS: 손패·보상·덱·도감·카드 팩·캐릭터 선택…), arg = 그 화면에 넘길 것(대전·진행 id)
  ed.play = function (from, view, arg) {
    if (playing) return;
    if (from) popt.from = from;
    popt.view = view || ''; popt.arg = arg || null;
    const cv = h('canvas', { className: 'pgame' }), logEl = h('div', { className: 'playlog' }), badge = h('span', { className: 'pbadge' });
    let game = null, errN = 0, P = null;
    const say = (m, bad) => { logEl.appendChild(h('div', { className: bad ? 'e' : '' }, m)); logEl.scrollTop = 1e9; if (bad) { errN++; badge.textContent = errN ? ' ⚠' + errN : ''; } };
    const stage = h('div', { className: 'pstage' }, cv), side = h('div', { className: 'pside' }, h('div', { className: 'hint' }, '기록 (log · 오류)'), logEl,
      h('div', { className: 'hint' }, '이동: 방향키·WASD·클릭 · 메뉴: Esc · 카드: 끌어서 내기/클릭/숫자키 · 턴 종료: E · 예상 위험: Q'));
    const fit = () => { // 내보낸 게임처럼 창에 들어가는 가장 큰 16:9 (설정이 "정수 배율"이면 정수 배로만)
      const r = stage.getBoundingClientRect(); let w = Math.min(r.width, r.height * 16 / 9);
      if (ed.P.settings.pixelPerfect) w = Math.max(1, Math.floor(w / 640)) * 640;
      cv.style.width = Math.floor(w) + 'px'; cv.style.height = Math.floor(w * 9 / 16) + 'px';
    };
    const start = (fresh) => {
      if (game) game.stop();
      if (fresh) testStore.clear();
      P = JSON.parse(JSON.stringify(ed.P)); // 시작할 때마다 지금 에디터의 내용을 복사해 온다 (플레이가 프로젝트를 바꾸지 않게)
      if (popt.from === 'map' && CE.byId(P.maps, ed.sel.map)) P.settings.startMap = ed.sel.map;
      logEl.textContent = ''; errN = 0; badge.textContent = '';
      problems(P).forEach(m => say('⚠ ' + m, true));
      game = CE.Game(cv, P, { skipTitle: popt.from !== 'title' && !['title', 'pick', 'hub'].includes(popt.view), preview: popt.view || null, previewArg: popt.arg, mute: popt.mute, storage: testStore, onLog: (m) => say(m), onError: (w, e) => { say('오류 [' + w + '] ' + (e && e.message || e), true); if (!popt.log) toggleLog(true); } });
      playing = game; window.cePlaying = game; fit(); cv.focus();
    };
    const toggleLog = (on) => { popt.log = on == null ? !popt.log : on; side.hidden = !popt.log; fit(); };
    const close = () => {
      if (game) game.stop(); playing = null; window.cePlaying = null;
      window.removeEventListener('resize', fit); window.removeEventListener('keydown', onKey, true);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      scr.remove(); CE.Text.useProject(ed.P); CE.setTile(ed.P); CE.setCard(ed.P); ed.render();
    };
    const onKey = (e) => { if (e.key === 'F5') { e.preventDefault(); e.stopPropagation(); start(false); } else if (e.key === 'F4') { e.preventDefault(); close(); } else if (e.key === 'F11') { e.preventDefault(); full(); } };
    const full = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (scr.requestFullscreen) scr.requestFullscreen().catch(() => {}); };
    // 진짜 게임 파일(내보내기와 똑같은 HTML)을 만들어 새 창에서 실행한다
    const real = async () => {
      try {
        const html = CE.Store.buildPlayerHtml(ed.P, await PF.runtime());
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        const w = window.open(url, '_blank', 'width=' + (Number(ed.P.settings.winW) || 1280) + ',height=' + (Number(ed.P.settings.winH) || 720));
        if (!w) U.status('새 창을 열지 못했습니다. "게임 내보내기"로 파일을 만들어 실행해 보세요', 'bad');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (e) { U.status('실행 실패: ' + e.message, 'bad'); }
    };
    const fromSel = U.sel(popt, 'from', [['title', '제목 화면부터 (실제 순서)'], ['skip', '제목 건너뛰고 바로'], ['map', '지금 고치던 맵에서']], { after: () => start(false) });
    const viewSel = U.sel(popt, 'view', [['', '화면 바로 열기…']].concat(CE.PREVIEWS || []), { after: () => { popt.arg = null; start(false); }, attrs: { title: '게임을 처음부터 하지 않고 원하는 화면을 곧바로 띄웁니다 (카드 크기·디자인을 그 화면에서 바로 확인)' } });
    const bar = h('div', { className: 'pbar' },
      U.btn('◀ 에디터로', close, '', 'F4'), h('b', null, ed.P.name), fromSel, viewSel,
      U.btn('↻ 다시 시작', () => start(false), '', 'F5 — 에디터에서 고친 내용을 반영해 다시 시작 (저장은 그대로)'),
      U.btn('처음부터 (저장 지움)', () => start(true), '', '시험 저장을 지우고 새 게임'),
      h('span', { className: 'grow' }),
      U.btn('소리', () => { popt.mute = !popt.mute; CE.Audio.stopMusic(); start(false); }, popt.mute ? '' : 'on'),
      U.btn('전체 화면', full, '', 'F11'),
      U.btn('진짜 게임 창으로', real, '', '내보내기와 똑같은 게임 파일을 만들어 새 창에서 실행합니다'),
      h('button', { onclick: () => toggleLog(), title: '기록과 오류 보기' }, '기록', badge));
    const scr = h('div', { id: 'playscreen' }, bar, h('div', { className: 'pbody' }, stage, side));
    document.body.appendChild(scr);
    side.hidden = !popt.log;
    window.addEventListener('resize', fit); window.addEventListener('keydown', onKey, true);
    start(false);
  };

  /* ---------- 내보내기 ---------- */
  async function exportHtml() {
    try {
      const html = CE.Store.buildPlayerHtml(ed.P, await PF.runtime());
      const p = await PF.saveText(CE.Store.clean(ed.P.name) + '.html', html);
      if (p) U.status('내보냈습니다: ' + p + ' — 이 파일 하나만 있으면 엔진 없이 실행됩니다', 'ok');
    } catch (e) { U.status('내보내기 실패: ' + e.message, 'bad'); }
  }
  async function exportExe() {
    try {
      U.status('실행 파일을 만드는 중… (조금 걸립니다)');
      const html = CE.Store.buildPlayerHtml(ed.P, await PF.runtime());
      const S = ed.P.settings, p = await PF.exportExe(CE.Store.clean(ed.P.name), html, { width: Number(S.winW) || 1280, height: Number(S.winH) || 720, fullscreen: !!S.fullscreen });
      if (p) { U.status('내보냈습니다: ' + p, 'ok'); PF.reveal(p); } else U.status('취소했습니다');
    } catch (e) { U.status('내보내기 실패: ' + e.message, 'bad'); }
  }

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(false); }
    else if (e.key === 'F5') { e.preventDefault(); ed.play(); }
    else if (e.key === 'F1') { e.preventDefault(); CE.showHelp(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('.modalbg')) CE.showFind(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
      // 글 입력칸·코드 편집기·그리기판·맵은 저마다의 되돌리기가 있으므로 그 밖에서만 전체 되돌리기를 쓴다
      const a = document.activeElement, typing = a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || (a.closest && a.closest('.CodeMirror')));
      if (typing || ['art', 'font', 'maps', 'events'].includes(ed.tab) || document.querySelector('.modalbg')) return;
      e.preventDefault(); CE.history.step(e.key.toLowerCase() === 'y' || e.shiftKey ? 1 : -1);
    }
  });

  /* ---------- 시작 ---------- */
  (async function boot() {
    let P = null, dir = null;
    try {
      if (PF.isDesktop) { dir = localStorage.getItem('cardengine.lastDir'); if (dir) P = await PF.load(dir); }
      else P = await PF.load();
    } catch (e) { dir = null; P = null; }
    if (!P) { P = CE.sampleProject(); dir = null; }
    setProject(P, dir);
    try { if (!localStorage.getItem('cardengine.seenHelp')) { localStorage.setItem('cardengine.seenHelp', '1'); if (!/HeadlessChrome/.test(navigator.userAgent)) setTimeout(() => CE.showHelp(), 300); } } catch (e) { /* 무시 */ }
    U.status(dir ? '불러왔습니다: ' + dir : '샘플 게임이 열려 있습니다. ▶ 플레이를 눌러 보세요. 왼쪽 탭에서 카드·맵·그림을 고칠 수 있습니다.');
  })();
  CE.edTools = { problems, setProject };
})();
