/* 프로젝트 ↔ 파일 묶음 변환, 저장소(데스크톱 폴더 / 브라우저), 게임 내보내기, AI 연결 */
(function (g) {
  'use strict';
  const CE = g.CE;
  const SIDE_DIR = { player: '주인공', ally: '아군', enemy: '적', summon: '소환수' };
  const CAT_DIR = { char: '캐릭터', card: '카드그림', tile: '타일', effect: '이펙트', icon: '아이콘', ui: '화면', portrait: '대화인물', bg: '배경', etc: '기타' };
  const RUNTIME = ['pixel.js', 'font.js', 'audio.js', 'core.js', 'world.js', 'battle.js', 'screens.js', 'dialog.js', 'systems.js']; // 게임에 들어가는 파일 (이 순서대로)
  // project.json 에 통째로 들어가는 작은 목록들
  const INLINE = ['settings', 'screens', 'palette', 'rarities', 'statuses', 'tiles', 'traps', 'enchants', 'recipes', 'items', 'quests', 'sounds', 'music', 'elements', 'i18n'];
  const clean = (s) => String(s || '이름없음').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(0, 60) || '이름없음';
  const J = (o) => JSON.stringify(o, null, 1);

  /* 프로젝트 하나 → { '상대경로': '내용' }
     카드는 카드/<등급 이름>/<카드 이름>.json 처럼 등급별 폴더에 한 장씩 저장된다. */
  function toFiles(P) {
    const files = {}, lower = {};
    const put = (path, text) => { let p = path, n = 2; const dot = path.lastIndexOf('.'); while (p.toLowerCase() in lower) p = path.slice(0, dot) + '_' + (n++) + path.slice(dot); lower[p.toLowerCase()] = 1; files[p] = text; };
    const head = { format: 2, name: P.name };
    INLINE.forEach(k => { head[k] = P[k]; });
    head.scripts = (P.scripts || []).map(s => ({ name: s.name, enabled: s.enabled !== false }));
    put('project.json', J(head));
    const rarName = (id) => clean((CE.byId(P.rarities, id) || { name: '등급없음' }).name);
    (P.cards || []).forEach(c => put('카드/' + rarName(c.rarity) + '/' + clean(c.name) + '.json', J(c)));
    (P.chars || []).forEach(c => put('캐릭터/' + (SIDE_DIR[c.side] || '적') + '/' + clean(c.name) + '.json', J(c)));
    (P.maps || []).forEach(m => put('맵/' + clean(m.name) + '.json', JSON.stringify(m)));
    (P.dialogs || []).forEach(d => put('대화/' + clean(d.name) + '.json', J(d)));
    (P.effects || []).forEach(e => put('이펙트/' + clean(e.name) + '.json', J(e)));
    (P.sprites || []).forEach(s => put('픽셀아트/' + (CAT_DIR[s.cat] || '기타') + '/' + clean(s.name) + '.json', JSON.stringify(s)));
    (P.glyphs || []).forEach(s => put('글자/' + clean(s.name || s.key) + '.json', JSON.stringify(s)));
    (P.scripts || []).forEach(s => put('코드/' + clean(s.name) + '.js', s.code || ''));
    if (P.font && P.font.data) put('글꼴/글꼴.json', JSON.stringify(P.font));
    put('읽어보세요.txt', README);
    return files;
  }
  function fromFiles(files) {
    if (!files['project.json']) throw new Error('project.json 이 없습니다. 엔진 프로젝트 폴더가 아닙니다.');
    const base = JSON.parse(files['project.json']);
    const P = Object.assign({ cards: [], chars: [], maps: [], effects: [], sprites: [], glyphs: [] }, base, { scripts: [], dialogs: [] });
    const bad = [];
    for (const p of Object.keys(files).sort()) {
      const seg = p.split('/');
      if (seg.length < 2) continue;
      try {
        if (seg[0] === '코드' && p.endsWith('.js')) {
          const name = seg[seg.length - 1].slice(0, -3);
          const meta = (base.scripts || []).find(s => clean(s.name) === name);
          P.scripts.push({ name: meta ? meta.name : name, enabled: meta ? meta.enabled !== false : true, code: files[p] });
          continue;
        }
        if (!p.endsWith('.json')) continue;
        const o = JSON.parse(files[p]);
        if (seg[0] === '카드') {
          // 탐색기에서 카드 파일을 다른 등급 폴더로 옮겼다면 그 폴더의 등급을 따른다
          const r = (P.rarities || []).find(r => clean(r.name) === seg[1]);
          if (r && seg.length > 2) o.rarity = r.id;
          P.cards.push(o);
        } else if (seg[0] === '캐릭터') {
          const side = Object.keys(SIDE_DIR).find(k => SIDE_DIR[k] === seg[1]);
          if (side && seg.length > 2) o.side = side;
          P.chars.push(o);
        } else if (seg[0] === '맵') P.maps.push(o);
        else if (seg[0] === '대화') P.dialogs.push(o);
        else if (seg[0] === '이펙트') P.effects.push(o);
        else if (seg[0] === '픽셀아트') P.sprites.push(o);
        else if (seg[0] === '글자') P.glyphs.push(o);
        else if (seg[0] === '글꼴') P.font = o;
      } catch (e) { bad.push(p + ': ' + e.message); }
    }
    // 코드 순서는 project.json 에 적힌 순서를 따른다
    const order = (base.scripts || []).map(s => s.name);
    P.scripts.sort((a, b) => (order.indexOf(a.name) + 1 || 999) - (order.indexOf(b.name) + 1 || 999));
    P._loadErrors = bad;
    return P;
  }
  const README = [
    '이 폴더는 카드픽셀 엔진의 프로젝트입니다.',
    '',
    'project.json   게임 이름과 설정, 등급, 기믹(상태), 덫, 인챈트, 조합법, 아이템, 퀘스트, 소리, 타일 종류',
    '카드/<등급>/   카드 한 장이 파일 하나. 파일을 다른 등급 폴더로 옮기면 등급이 바뀝니다',
    '캐릭터/주인공·아군·적·소환수/  캐릭터',
    '맵/            맵 (바닥·장식·지붕 3겹, 높이, 놓인 것)',
    '대화/          대화 장면 (배경, 시간, 인물과 대사)',
    '이펙트/        공격·버프 이펙트',
    '픽셀아트/      픽셀 그림 (px 는 색 배열, 0 은 투명. frames 는 추가 장면)',
    '글자/          직접 그린 픽셀 글자',
    '글꼴/          가져온 글꼴 (없으면 엔진 기본 픽셀 글꼴)',
    '코드/          게임 규칙 스크립트 (.js)',
    '',
    '모두 글자로 된 파일(JSON·JS)이라 메모장이나 AI 코딩 도구로 직접 고쳐도 됩니다.',
    '엔진에서 "열기"로 이 폴더를 고르면 다시 불러옵니다.', ''].join('\r\n');

  /* 엔진 없이 혼자 도는 게임 HTML 한 파일 만들기. rt = 런타임 소스 문자열 배열 */
  function buildPlayerHtml(P, rt) {
    const data = JSON.stringify(Object.assign({}, P, { _loadErrors: undefined })).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ');
    const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>' + esc(P.name) + '</title>\n' +
      '<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}' +
      'canvas{position:absolute;inset:0;margin:auto;width:min(100vw,177.78vh);height:min(56.25vw,100vh);image-rendering:pixelated;outline:none}' +
      '#err{position:fixed;left:0;right:0;bottom:0;color:#ff9a9a;font:13px monospace;padding:6px;white-space:pre-wrap;background:rgba(0,0,0,.8)}</style></head>\n' +
      '<body><canvas id="game"></canvas><div id="err" hidden></div>\n' +
      rt.map(src => '<script>\n' + src.replace(/<\/script/gi, '<\\/script') + '\n</script>\n').join('') +
      '<script>\nvar PROJECT = ' + data + ';\n' +
      'CE.Game(document.getElementById("game"), PROJECT, { onError: function (w, e) { var d = document.getElementById("err"); d.hidden = false; d.textContent += w + ": " + (e && e.message || e) + "\\n"; } });\n' +
      'document.getElementById("game").focus();\n' +
      // 정수 배율: 픽셀이 뭉개지지 않게 화면에 들어가는 가장 큰 정수 배로만 키운다
      (P.settings && P.settings.pixelPerfect ? 'function fit(){var c=document.getElementById("game"),k=Math.max(1,Math.floor(Math.min(innerWidth/640,innerHeight/360)));c.style.width=640*k+"px";c.style.height=360*k+"px";}addEventListener("resize",fit);fit();\n' : '') +
      '</script>\n</body></html>\n';
  }

  /* 저장소: 데스크톱 앱이면 진짜 폴더, 브라우저면 브라우저 저장소 */
  const desk = g.ceDesktop || null;
  const LS = 'cardengine.project';
  const platform = {
    isDesktop: !!desk,
    pickFolder: (title) => desk.pickFolder(title),
    async load(dir) {
      if (desk) return fromFiles(await desk.readProject(dir));
      const raw = localStorage.getItem(LS);
      return raw ? JSON.parse(raw) : null;
    },
    async save(P, dir) {
      if (desk) return desk.writeProject(dir, toFiles(P));
      localStorage.setItem(LS, JSON.stringify(P));
    },
    async runtime() {
      if (desk) return desk.readRuntime(RUNTIME);
      return Promise.all(RUNTIME.map(f => fetch('js/runtime/' + f).then(r => r.text())));
    },
    async saveText(name, text) {
      if (desk) return desk.saveText(name, text);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      return name;
    },
    exportExe: (name, html, win) => desk.exportExe(name, html, win),
    reveal: (p) => desk && desk.reveal(p),
    // AI: 데스크톱이면 본체가 대신 호출한다 (Claude Code 또는 API 키)
    aiStatus: () => desk ? desk.aiStatus() : Promise.resolve({ cli: false, key: false }),
    aiSetKey: (key) => desk.aiSetKey(key),
    aiAsk: (req) => desk.aiAsk(req)
  };
  CE.Store = { toFiles, fromFiles, buildPlayerHtml, platform, clean, RUNTIME };
})(typeof window !== 'undefined' ? window : globalThis);
