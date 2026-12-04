/* 에디터 뼈대: 위쪽 막대, 탭, 저장/열기, ▶플레이, 내보내기 */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h, PF = CE.Store.platform;
  const ORDER = ['cards', 'chars', 'maps', 'dialogs', 'art', 'font', 'effects', 'items', 'sound', 'screens', 'code', 'balance', 'ai', 'i18n'];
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
    try { ed.tabs[ed.tab].render(main, ed.P); }
    catch (e) { console.error(e); main.appendChild(h('div', { className: 'empty' }, '화면을 그리다 오류가 났습니다: ' + e.message)); }
    [...main.children].forEach((c, i) => { if (scroll[i]) c.scrollTop = scroll[i]; });
    tabsEl.textContent = '';
    ORDER.forEach(k => tabsEl.appendChild(U.btn(ed.tabs[k].label, () => { ed.tab = k; ed.render(); }, ed.tab === k ? 'on' : '')));
  };
  // 글꼴이 준비되면 글자가 들어간 미리보기를 다시 그린다
  CE.Text.onFont = () => { if (ed.onFont) { try { ed.onFont(); } catch (e) { /* 무시 */ } } };
  function mark() {
    const dot = document.getElementById('dirty');
    if (dot) dot.textContent = ed.dirty ? '● 저장 안 됨' : '저장됨';
    if (dot) dot.style.color = ed.dirty ? 'var(--acc2)' : 'var(--dim)';
    if (PF.isDesktop && window.ceDesktop.setDirty) window.ceDesktop.setDirty(ed.dirty && !ed.dir);
    document.title = (ed.P ? ed.P.name + ' — ' : '') + '카드픽셀 엔진';
  }
  function drawTop() {
    top.textContent = '';
    const P = ed.P;
    top.appendChild(h('span', { className: 'logo', title: '버전 ' + CE.VERSION }, '카드픽셀 엔진'));
    top.appendChild(h('input', { type: 'text', className: 'name', value: P.name, title: '게임 이름', oninput: (e) => { P.name = e.target.value; ed.touch(); } }));
    top.appendChild(U.btn('새로 만들기', (e) => U.menu(e.target, [['샘플 게임으로 시작', () => fresh(true)], ['빈 프로젝트', () => fresh(false)]])));
    top.appendChild(U.btn('열기', open));
    top.appendChild(U.btn('저장', () => save(false), '', 'Ctrl+S'));
    top.appendChild(U.btn('↶', () => CE.history.step(-1), 'mini', '되돌리기 (Ctrl+Z) — 어느 탭에서 고친 것이든'));
    top.appendChild(U.btn('↷', () => CE.history.step(1), 'mini', '다시 하기 (Ctrl+Y)'));
    top.appendChild(U.btn('찾기', () => CE.showFind(), '', 'Ctrl+K — 이름·문구·대사·코드에서 찾아 그 화면으로'));
    top.appendChild(U.btn('검사', () => CE.showInspect(), '', '끊어진 연결, 안 쓰는 것, 얻을 수 없는 카드 찾기'));
    top.appendChild(U.btn('도움말', () => CE.showHelp(), '', 'F1'));
    top.appendChild(h('span', { id: 'dirty', style: 'font-size:12px' }));
    top.appendChild(h('span', { className: 'path', title: ed.dir || '' }, PF.isDesktop ? (ed.dir || '아직 폴더에 저장하지 않았습니다') : '브라우저에 자동 저장됩니다'));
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
  async function fresh(sample) {
    if (ed.dirty && !ed.dir && PF.isDesktop && !await U.sure('저장하지 않은 지금 프로젝트는 사라집니다. 계속할까요?')) return;
    if (!PF.isDesktop && !await U.sure('브라우저에 저장된 지금 프로젝트를 새 프로젝트로 바꿉니다. 계속할까요?')) return;
    const name = await U.ask('새 게임 이름', sample ? '샘플 모험' : '내 게임'); if (!name) return;
    const P = sample ? CE.sampleProject() : CE.blankProject(name);
    P.name = name;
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
  async function save(auto) {
    clearTimeout(saveTimer);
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
    if (!CE.byId(P.maps, P.settings.startMap)) out.push('시작 맵이 정해지지 않았습니다 (화면·설정 탭)');
    const hero = CE.byId(P.chars, P.settings.playerChar) || P.chars.find(c => c.side === 'player');
    if (!hero) out.push('주인공 캐릭터가 없습니다 (캐릭터 탭)');
    else if (!hero.deck.length) out.push('주인공의 시작 덱이 비어 있습니다');
    else if (hero.deck.reduce((a, d) => a + (d.n || 1), 0) < (Number(hero.deckMin) || P.settings.deckMin || 1)) out.push('주인공의 시작 덱이 덱 최소 장수보다 적습니다');
    P.cards.forEach(c => {
      (c.text.match(/\{([^}]+)\}/g) || []).forEach(m => { if (!c.values.some(v => '{' + v.k + '}' === m)) out.push('카드 "' + c.name + '": 문구의 ' + m + ' 에 해당하는 수치가 없습니다'); });
      c.effects.forEach(e => {
        if (e.type !== 'move' && !c.values.some(v => v.k === e.value)) out.push('카드 "' + c.name + '": 효과가 쓰는 수치가 없습니다');
        if (e.type === 'status' && !CE.byId(P.statuses, e.status)) out.push('카드 "' + c.name + '": 걸 기믹을 고르지 않았습니다');
        if (e.type === 'trap' && !CE.byId(P.traps, e.trap)) out.push('카드 "' + c.name + '": 설치할 덫을 고르지 않았습니다');
        if (e.type === 'summon' && !CE.byId(P.chars, e.char)) out.push('카드 "' + c.name + '": 소환할 캐릭터를 고르지 않았습니다');
      });
      if (!has(P.cards, c.evolve)) out.push('카드 "' + c.name + '": 진화할 카드가 없습니다');
    });
    P.recipes.forEach(r => { if (!r.rule && ![r.a, r.b, r.result].concat(r.c ? [r.c] : []).every(id => CE.byId(P.cards, id))) out.push('조합법에 없는 카드가 들어 있습니다'); });
    P.maps.forEach(m => { if (!m.objects.some(o => o.type === 'start')) out.push('맵 "' + m.name + '": 시작 지점이 없습니다'); });
    if (CE.dialogProblems) out.push(...CE.dialogProblems(P));
    return out;
  }

  /* ---------- 엔진 안에서 바로 플레이 ---------- */
  let playing = null;
  const mem = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } }; // 시험 플레이의 저장은 엔진을 끄면 사라진다
  ed.play = function () {
    if (playing) return;
    const P = JSON.parse(JSON.stringify(ed.P)); // 플레이 중에 고쳐도 서로 영향이 없도록 복사본으로 돌린다
    const cv = h('canvas'), logEl = h('div', { className: 'playlog' });
    const say = (m, bad) => { logEl.appendChild(h('div', { className: bad ? 'e' : '' }, m)); logEl.scrollTop = 1e9; };
    const opt = { skip: false, mute: false };
    let game = null;
    const start = () => {
      if (game) game.stop();
      logEl.textContent = '';
      problems(P).forEach(m => say('⚠ ' + m, true));
      game = CE.Game(cv, P, { skipTitle: opt.skip, mute: opt.mute, storage: mem, onLog: (m) => say(m), onError: (w, e) => say('오류 [' + w + '] ' + (e && e.message || e), true) });
      playing = game; window.cePlaying = game; cv.focus();
    };
    U.modal('플레이 — ' + P.name, h('div', null, h('div', { className: 'playwrap' }, cv, h('div', null, h('div', { className: 'hint' }, '기록 (log · 오류)'), logEl)),
      h('div', { className: 'hint' }, '이동: 방향키·WASD·클릭 · 메뉴(덱·가방·저장): Esc · 카드: 클릭 또는 숫자키 · 턴 종료: E · 위험 칸: Q · 취소: Esc·우클릭')),
      [['소리 끄기/켜기', () => { opt.mute = !opt.mute; CE.Audio.stopMusic(); start(); return false; }], ['처음부터 다시', () => { mem.d = {}; start(); return false; }], ['제목 건너뛰고 다시', () => { mem.d = {}; opt.skip = true; start(); opt.skip = false; return false; }], ['닫기', null, 'pri']],
      { sticky: true, onClose: () => { if (game) game.stop(); playing = null; window.cePlaying = null; CE.Text.useProject(ed.P); } });
    start();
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
      if (typing || ['art', 'font', 'maps'].includes(ed.tab) || document.querySelector('.modalbg')) return;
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
