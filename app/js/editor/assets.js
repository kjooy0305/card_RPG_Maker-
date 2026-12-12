/* 에셋 탭: 그림 파일(PNG)·폴더·ZIP 을 가져와 타일셋 / 캐릭터·이펙트 시트 / 한 장 그림으로 잘라 쓴다 (runtime/assets.js 가 그린다) */
(function () {
  'use strict';
  const CE = window.CE, ed = CE.ed, U = CE.ui, h = U.h;
  const ui = {}; // 이미지마다의 자르기 설정 (엔진을 켜 둔 동안만 기억)
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
  const extOf = (n) => (String(n).split('.').pop() || '').toLowerCase();

  // 프로젝트의 이미지를 화면에 그릴 수 있게 준비한다: 화면을 다시 그릴 때마다 살핀다 (바뀐 것만 새로 읽는다)
  let realRender = null, timer = 0;
  Object.defineProperty(ed, 'render', { configurable: true, get: () => function () { if (ed.P) CE.useImages(ed.P); return realRender.apply(this, arguments); }, set: (fn) => { realRender = fn; } });
  CE.onImages = () => { clearTimeout(timer); timer = setTimeout(() => { const a = document.activeElement; if (ed.P && realRender && !document.querySelector('.modalbg') && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) ed.render(); }, 150); };

  /* ---------- 읽기 ---------- */
  const toDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('파일을 읽지 못했습니다')); r.readAsDataURL(blob); });
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('그림이 아닙니다')); im.src = src; });
  async function addImage(P, name, folder, data) {
    const el = await loadImg(data);
    const base = String(name).replace(/\.[^.]+$/, '');
    let nm = base, n = 2;
    while (P.images.some(q => q.name === nm && (q.folder || '') === (folder || ''))) nm = base + ' ' + (n++);
    const im = { id: CE.uid('im'), name: nm, folder: U.fnorm(folder), w: el.width, h: el.height, data };
    P.images.push(im);
    return im;
  }
  // ZIP 안의 그림 파일들 → [{ name, folder, blob }]. 브라우저의 압축 풀기(DecompressionStream)를 쓴다
  async function readZip(file) {
    const buf = await file.arrayBuffer(), dv = new DataView(buf), u8 = new Uint8Array(buf), out = [];
    let eo = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
    if (eo < 0) throw new Error('ZIP 파일이 아닙니다');
    let p = dv.getUint32(eo + 16, true);
    const total = dv.getUint16(eo + 10, true);
    for (let k = 0; k < total && dv.getUint32(p, true) === 0x02014b50; k++) {
      const flag = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const raw = u8.subarray(p + 46, p + 46 + nlen);
      let name; try { name = new TextDecoder(flag & 0x800 ? 'utf-8' : 'euc-kr', { fatal: true }).decode(raw); } catch (e) { name = new TextDecoder('utf-8').decode(raw); }
      p += 46 + nlen + xlen + clen;
      const ext = extOf(name);
      if (!MIME[ext] || /(^|\/)(__MACOSX|\.)/.test(name) || name.endsWith('/')) continue;
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(ds, ds + csize);
      let blob;
      if (method === 0) blob = new Blob([data], { type: MIME[ext] });
      else if (method === 8) blob = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob().then(b => new Blob([b], { type: MIME[ext] }));
      else continue;
      const parts = name.split('/');
      out.push({ name: parts.pop(), folder: parts.join('/'), blob });
    }
    return out;
  }
  // 이미지의 점들 (투명한 곳 찾기·평균색·테두리 재기에 쓴다)
  async function pixelsOf(im) {
    const el = CE.imageEl(im.id) || await loadImg(im.data), c = document.createElement('canvas');
    c.width = el.width; c.height = el.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(el, 0, 0);
    return x.getImageData(0, 0, c.width, c.height);
  }
  function scan(d, sx, sy, w, hh) { // 그 구역의 { 빈 곳인가, 투명한 점이 있나, 평균색, 내용이 든 테두리 }
    let n = 0, holes = 0, r = 0, g = 0, b = 0, x0 = w, y0 = hh, x1 = -1, y1 = -1;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const i = ((sy + y) * d.width + sx + x) * 4, a = d.data[i + 3];
      if (a < 24) { holes++; continue; }
      n++; r += d.data[i]; g += d.data[i + 1]; b += d.data[i + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const hex = (v) => ('0' + Math.round(v / Math.max(1, n)).toString(16)).slice(-2);
    return { empty: n === 0, holes: holes > 0, color: '#' + hex(r) + hex(g) + hex(b), x0, y0, x1, y1 };
  }

  /* ---------- 만들기 ---------- */
  // 타일셋: 그림을 칸으로 잘라 타일을 한꺼번에 만든다. kind: grid(보통 격자) | rm(RPG Maker A2 식 이음 타일: 가로 2칸 × 세로 3칸 묶음)
  async function makeTileset(P, im, o) {
    const d = await pixelsOf(im), tw = Math.max(4, o.tw | 0), th = Math.max(4, o.th | 0), rm = o.kind === 'rm', bw = rm ? tw * 2 : tw, bh = rm ? th * 3 : th;
    const cols = Math.floor(im.w / bw), rows = Math.floor(im.h / bh);
    if (!cols || !rows) throw new Error('그림이 한 칸(' + bw + '×' + bh + ')보다 작습니다');
    if (cols * rows > 4096) throw new Error('칸이 너무 많습니다 (' + cols * rows + '칸). 칸 크기를 확인하세요');
    const name = o.name || im.name, folder = o.folder || name, ts = { id: CE.uid('ts'), name, img: im.id, tw, th, cols, rows, kind: rm ? 'rm' : 'grid' };
    let made = 0;
    for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
      const sx = gx * bw, sy = gy * bh, sc = scan(d, sx, sy, rm ? tw : bw, rm ? th : bh);
      if (sc.empty && !rm) continue;
      if (rm && scan(d, sx, sy, bw, bh).empty) continue;
      const sp = { id: CE.uid('sp'), name: name + ' ' + (gx + 1) + '-' + (gy + 1), cat: 'tile', folder: '타일셋/' + name, img: im.id, sx, sy, w: tw, h: th, n: 1 };
      const layer = rm ? 'cells' : o.layer && o.layer !== 'auto' ? o.layer : sc.holes ? 'deco' : 'cells';
      const tl = { id: CE.uid('tl'), name: sp.name, folder, sprite: sp.id, color: sc.color, walk: o.walk !== false, tall: 0, set: ts.id, gx, gy, layer };
      if (rm) tl.rm = { img: im.id, bx: sx, by: sy, q: tw / 2 };
      P.sprites.push(sp); P.tiles.push(tl); made++;
    }
    P.tilesets.push(ts);
    return { ts, made };
  }
  // 장면 시트: 같은 크기의 장면이 줄지어 있는 그림 → 여러 장면짜리 그림. per: row(줄마다 그림 하나) | all(전체가 한 애니메이션)
  async function makeSheet(P, im, o) {
    const d = await pixelsOf(im), fw = Math.max(1, o.fw | 0), fh = Math.max(1, o.fh | 0), cols = Math.floor(im.w / fw), rows = Math.floor(im.h / fh), made = [];
    if (!cols || !rows) throw new Error('그림이 한 장면(' + fw + '×' + fh + ')보다 작습니다');
    const filled = (r, c) => !scan(d, c * fw, r * fh, fw, fh).empty;
    const add = (name, sy, n, cl) => {
      const sp = { id: CE.uid('sp'), name, cat: o.cat || 'char', folder: o.folder || '', img: im.id, sx: 0, sy, w: fw, h: fh, n, cols: cl, ms: Number(o.ms) || 120 };
      if (sp.cat === 'char' && o.trim !== false) { // 장면들에 걸친 내용의 테두리로 발밑 여백과 알맞은 크기를 잰다
        let y0 = fh, y1 = -1;
        for (let f = 0; f < n; f++) { const s = scan(d, (f % cl) * fw, sy + Math.floor(f / cl) * fh, fw, fh); if (!s.empty) { y0 = Math.min(y0, s.y0); y1 = Math.max(y1, s.y1); } }
        if (y1 >= 0) { sp.foot = fh - 1 - y1; sp.unit = Math.max(8, Math.round((y1 - y0 + 1) / (Number(o.tall) || 1.25))); }
      }
      P.sprites.push(sp); made.push(sp);
    };
    if (o.per === 'all') { let n = cols * rows; while (n > 1 && !filled(Math.floor((n - 1) / cols), (n - 1) % cols)) n--; add(o.name || im.name, 0, n, cols); }
    else for (let r = 0; r < rows; r++) { let n = cols; while (n > 0 && !filled(r, n - 1)) n--; if (n) add((o.name || im.name) + (rows > 1 ? ' ' + (r + 1) : ''), r * fh, n, n); }
    return made;
  }
  // 한 장 그대로: 아이콘·배경·인물 그림·큰 장식. tile 을 주면 맵에 놓을 수 있는 큰 장식 타일도 만든다
  function makeSingle(P, im, o) {
    const sp = { id: CE.uid('sp'), name: o.name || im.name, cat: o.cat || 'etc', folder: o.folder || '', img: im.id, sx: 0, sy: 0, w: im.w, h: im.h, n: 1 };
    P.sprites.push(sp);
    if (o.tile) P.tiles.push({ id: CE.uid('tl'), name: sp.name, folder: o.tileFolder || '큰 장식', sprite: sp.id, color: '#777777', walk: o.walk === true, tall: 0, cw: Math.max(1, Math.round(im.w / (Number(o.px) || CE.VIEW.PW || 16))), layer: o.layer || 'deco' });
    return sp;
  }
  function removeImage(P, im) {
    const sps = new Set(P.sprites.filter(s => s.img === im.id).map(s => s.id));
    const tls = new Set(P.tiles.filter(t => sps.has(t.sprite) || (t.rm && t.rm.img === im.id)).map(t => t.id));
    if (tls.size >= P.tiles.length) return '타일이 하나도 남지 않게 됩니다';
    P.sprites = P.sprites.filter(s => !sps.has(s.id)); P.tiles = P.tiles.filter(t => !tls.has(t.id)); P.tilesets = P.tilesets.filter(t => t.img !== im.id);
    P.maps.forEach(m => ['cells'].concat((m.layers || []).map(l => l.k)).forEach(k => { m[k] = m[k].map(id => (tls.has(id) ? '' : id)); }));
    P.images.splice(P.images.indexOf(im), 1);
    return '';
  }
  CE.assetOps = { addImage, makeTileset, makeSheet, makeSingle, removeImage, readZip };
  const usersOf = (P, im) => ({ sprites: P.sprites.filter(s => s.img === im.id), tileset: P.tilesets.find(t => t.img === im.id) });
  function guess(im) { // 그림 크기와 이름으로 처음 보여 줄 자르기 방법을 짐작한다
    const strip = im.h >= 8 && im.w % im.h === 0 && im.w / im.h >= 2, tile = /tile|floor|wall|ground|terrain|타일|바닥|벽/i.test(im.name), t = im.w % 32 === 0 && im.h % 32 === 0 && !/16/.test(im.name) ? 32 : 16;
    const m = /(\d{2,3})\s*[x×]\s*(\d{2,3})/.exec(im.folder + ' ' + im.name); // 폴더·파일 이름에 "100x100" 처럼 장면 크기가 적혀 있으면 그것을 쓴다
    const fit = m && im.w % +m[1] === 0 && im.h % +m[2] === 0 ? [+m[1], +m[2]] : null, sq = [128, 100, 96, 64, 48, 32, 24, 16].find(n => im.w % n === 0 && im.h % n === 0 && im.w / n >= 2) || 32;
    const fw = fit ? fit[0] : strip ? im.h : Math.min(im.w, sq), fh = fit ? fit[1] : strip ? im.h : Math.min(im.h, sq), big = !tile && !strip && !fit && (im.w > 480 || im.h > 320) && im.w / sq > 12;
    return { mode: tile ? 'tiles' : big || (im.w <= 64 && im.h <= 64) ? 'single' : 'sheet', tw: t, th: t, kind: 'grid', layer: 'auto', walk: true, fw, fh, per: 'row', cat: /icon|item|아이콘/i.test(im.name) ? 'icon' : /fx|effect|smoke|이펙트/i.test(im.name) ? 'effect' : 'char', ms: 120, tall: 1.25, scat: im.w >= 200 ? 'bg' : 'icon', tile: false };
  }

  /* ---------- 탭 ---------- */
  ed.tabs.assets = {
    label: '에셋',
    render(main, P) {
      const cur = CE.byId(P.images, ed.sel.image) || P.images[0];
      if (cur) ed.sel.image = cur.id;
      const list = h('div', { className: 'col list' });
      const done = (n, first) => { if (first) ed.sel.image = first.id; ed.touch(); ed.render(); U.status('그림 ' + n + '장을 가져왔습니다. 가운데에서 타일셋·장면 시트·한 장 그림 중 하나로 만들어 쓰세요.', 'ok'); };
      const take = async (files, folderOf) => {
        let n = 0, first = null;
        for (const f of files) { if (!MIME[extOf(f.name)]) continue; try { const im = await addImage(P, f.name, folderOf(f), await toDataUrl(f.blob || f)); first = first || im; n++; } catch (e) { /* 그림이 아닌 파일은 건너뛴다 */ } }
        done(n, first);
      };
      const pickF = h('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none', onchange: () => { take([...pickF.files], () => (cur ? cur.folder : '')); pickF.value = ''; } });
      const pickD = h('input', { type: 'file', webkitdirectory: true, multiple: true, style: 'display:none', onchange: () => { take([...pickD.files], f => String(f.webkitRelativePath || '').split('/').slice(0, -1).join('/')); pickD.value = ''; } });
      const pickZ = h('input', { type: 'file', accept: '.zip', style: 'display:none', onchange: async () => { const f = pickZ.files[0]; pickZ.value = ''; if (!f) return; U.status('ZIP 을 푸는 중…'); try { const items = await readZip(f), base = f.name.replace(/\.zip$/i, ''); if (items.length > 400 && !await U.sure('그림이 ' + items.length + '장 들어 있습니다. 모두 가져올까요? (아이콘 묶음처럼 낱장이 많으면 프로젝트가 무거워집니다)')) return; await take(items, it => (it.folder && it.folder.split('/')[0] !== base ? base + '/' + it.folder : it.folder || base)); } catch (e) { U.status('ZIP 을 읽지 못했습니다: ' + e.message, 'bad'); } } });
      list.appendChild(h('div', { className: 'bar' }, U.btn('+ 그림 파일', () => pickF.click(), 'pri', 'PNG·JPG·GIF 여러 장'), U.btn('폴더', () => pickD.click(), '', '폴더째 가져오기 (하위 폴더가 그대로 폴더가 됩니다)'), U.btn('ZIP', () => pickZ.click(), '', '에셋 묶음 ZIP 을 풀지 않고 그대로 가져오기'), pickF, pickD, pickZ));
      list.appendChild(U.folderList({ key: 'images', items: P.images, folderOf: im => im.folder, setFolder: (im, f) => { im.folder = f; }, isOn: im => im === cur, onPick: im => { ed.sel.image = im.id; ed.render(); },
        row: im => { const u = usersOf(P, im); return [im.name, h('span', { className: 'sub' }, (u.tileset ? '타일셋 ' : u.sprites.length ? '그림 ' + u.sprites.length + ' ' : '') + im.w + '×' + im.h)]; }, empty: '가져온 그림이 없습니다.' }));
      list.appendChild(h('div', { className: 'hint', style: 'margin-top:10px' }, '받아 둔 에셋(타일셋, 캐릭터 시트, 아이콘, 배경)을 그대로 씁니다. 그림은 프로젝트 폴더의 "이미지/"에 PNG 파일로 저장됩니다.\n\n① 그림을 가져온다 → ② 가운데에서 어떻게 자를지 정한다 → ③ 타일은 맵 디자인 탭, 캐릭터 그림은 캐릭터 탭·이벤트의 "그림"에서 고른다.'));
      main.appendChild(list);
      if (!cur) return main.appendChild(h('div', { className: 'col form' }, h('div', { className: 'empty' }, '왼쪽 위의 "+ 그림 파일", "폴더", "ZIP"으로 에셋을 가져오세요.\n타일셋 한 장을 칸으로 잘라 타일 수백 개를 한 번에 만들거나, 캐릭터 시트를 장면으로 잘라 걷기·공격 애니메이션으로 씁니다.')));
      const st = ui[cur.id] || (ui[cur.id] = guess(cur)), u = usersOf(P, cur);
      const f = h('div', { className: 'col form' });
      const z = Math.max(1, Math.min(6, Math.floor(620 / cur.w) || 1)), cv = h('canvas', { width: cur.w * z, height: cur.h * z, className: 'assetcv', style: 'width:' + cur.w * z + 'px;height:' + cur.h * z + 'px' });
      const drawPv = () => {
        const x = cv.getContext('2d'), el = CE.imageEl(cur.id);
        x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
        if (el) x.drawImage(el, 0, 0, cur.w * z, cur.h * z);
        const gw = st.mode === 'tiles' ? st.tw * (st.kind === 'rm' ? 2 : 1) : st.mode === 'sheet' ? st.fw : 0, gh = st.mode === 'tiles' ? st.th * (st.kind === 'rm' ? 3 : 1) : st.mode === 'sheet' ? st.fh : 0;
        if (gw >= 2 && gh >= 2) { x.strokeStyle = 'rgba(255,226,122,.75)'; x.lineWidth = 1; for (let gx = 0; gx <= cur.w; gx += gw) { x.beginPath(); x.moveTo(gx * z + 0.5, 0); x.lineTo(gx * z + 0.5, cv.height); x.stroke(); } for (let gy = 0; gy <= cur.h; gy += gh) { x.beginPath(); x.moveTo(0, gy * z + 0.5); x.lineTo(cv.width, gy * z + 0.5); x.stroke(); } }
      };
      const o = { after: drawPv }, rer = { after: () => ed.render() };
      const run = async (fn, msg) => { try { const r = await fn(); ed.touch(); ed.render(); U.status(msg(r), 'ok'); } catch (e) { U.status(e.message, 'bad'); } };
      f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '에셋'), h('span', { className: 'hint' }, cur.w + '×' + cur.h + ' 픽셀'), h('span', { className: 'grow' }),
        U.btn('삭제', async () => { if (!await U.sure('"' + cur.name + '" 그림을 지울까요?' + (u.sprites.length ? ' 이 그림에서 만든 그림 ' + u.sprites.length + '개와 타일도 함께 지워지고, 맵에 칠한 곳은 빈 칸이 됩니다.' : ''))) return; const err = removeImage(P, cur); if (err) return U.status(err, 'bad'); ed.sel.image = null; ed.touch(); ed.render(); }, 'bad')));
      f.appendChild(U.row('이름', U.txt(cur, 'name', { attrs: { onchange: () => ed.render() } })));
      f.appendChild(U.row('폴더', U.folderInput(cur, 'folder', P.images)));
      f.appendChild(U.row('그리는 방식', U.sel(cur, 'smooth', [['', '게임 기본값 (' + (P.settings.smooth ? '부드럽게' : '픽셀 그대로') + ')'], ['0', '픽셀 그대로 (도트 그림)'], ['1', '부드럽게 (고해상도 일러스트)']], { after: () => ed.render() }), h('span', { className: 'hint' }, '큰 그림을 줄여 쓸 때 계단이 지면 "부드럽게"로 바꾸세요')));
      f.appendChild(h('h3', null, '이 그림을 어떻게 쓸까'));
      f.appendChild(h('div', { className: 'bar' }, [['tiles', '타일셋 (맵에 까는 칸들)'], ['sheet', '장면 시트 (캐릭터·이펙트 애니메이션)'], ['single', '한 장 그대로 (아이콘·배경·큰 장식)']].map(m => U.btn(m[1], () => { st.mode = m[0]; ed.render(); }, st.mode === m[0] ? 'on' : ''))));
      if (st.mode === 'tiles') {
        f.appendChild(U.row('한 칸', U.num(st, 'tw', { min: 4, max: 256, after: drawPv }), '×', U.num(st, 'th', { min: 4, max: 256, after: drawPv }), '픽셀', [8, 16, 24, 32, 48].map(n => U.btn(String(n), () => { st.tw = st.th = n; ed.render(); }, 'mini'))));
        f.appendChild(U.row('형식', U.sel(st, 'kind', [['grid', '보통 격자 (칸마다 타일 하나) — RPG Maker 의 B~E·A5 도 이것'], ['rm', 'RPG Maker A2 식 이음 타일 (가로 2칸 × 세로 3칸이 한 묶음)']], { after: () => ed.render() })));
        if (st.kind !== 'rm') f.appendChild(U.row('겹', U.sel(st, 'layer', [['auto', '자동: 꽉 찬 칸은 바닥, 투명한 곳이 있는 칸은 장식'], ['cells', '모두 바닥'], ['deco', '모두 장식 (발밑)'], ['top', '모두 앞 장식 (캐릭터를 가림)']]), U.chk(st, 'walk', '걸을 수 있음', { def: true })));
        f.appendChild(h('div', { className: 'hint' }, st.kind === 'rm' ? '묶음 하나가 "스스로 이어지는 바닥" 한 종류가 됩니다(풀밭·길·물가). 맵에 칠하면 이웃을 보고 가장자리와 모서리가 저절로 맞춰집니다. 물처럼 움직이는 A1, 벽용 A3·A4 는 배치가 달라 이 방식으로는 맞지 않습니다.' : '노란 줄대로 잘립니다. 빈 칸은 건너뜁니다. 만든 뒤 맵 디자인 탭의 타일 폴더에서 원래 그림 배치 그대로 보이고, 끌어서 여러 칸을 한꺼번에 골라 찍을 수 있습니다. 통행(○✕)과 ☆(캐릭터 위)도 거기서 칸을 눌러 바꿉니다.'));
        f.appendChild(h('div', { className: 'bar' }, U.btn(u.tileset ? '타일셋 다시 만들기 (칸 크기를 바꿨을 때)' : '타일셋 만들기', async () => {
          if (u.tileset) { if (!await U.sure('이 그림으로 만든 타일을 지우고 다시 만듭니다. 맵에 칠해 둔 이 타일셋의 타일은 빈 칸이 됩니다. 계속할까요?')) return; const ids = new Set(P.tiles.filter(t => t.set === u.tileset.id).map(t => t.id)), sps = new Set(P.tiles.filter(t => t.set === u.tileset.id).map(t => t.sprite)); P.tiles = P.tiles.filter(t => !ids.has(t.id)); P.sprites = P.sprites.filter(s => !sps.has(s.id)); P.tilesets = P.tilesets.filter(t => t !== u.tileset); P.maps.forEach(m => ['cells'].concat((m.layers || []).map(l => l.k)).forEach(k => { m[k] = m[k].map(id => (ids.has(id) ? '' : id)); })); }
          run(() => makeTileset(P, cur, st), r => '타일 ' + r.made + '개를 만들었습니다. 맵 디자인 탭 → 오른쪽 타일 폴더 "' + r.ts.name + '"');
        }, 'pri'), u.tileset && U.btn('맵 디자인 탭에서 쓰기', () => { ed.tab = 'maps'; ed.render(); })));
      } else if (st.mode === 'sheet') {
        f.appendChild(U.row('한 장면', U.num(st, 'fw', { min: 1, max: 1024, after: drawPv }), '×', U.num(st, 'fh', { min: 1, max: 1024, after: drawPv }), '픽셀', U.btn('세로 길이로 (정사각형)', () => { st.fw = st.fh = cur.h; ed.render(); }, 'mini'), [16, 32, 48, 64, 100].map(n => U.btn(String(n), () => { st.fw = st.fh = n; ed.render(); }, 'mini'))));
        f.appendChild(U.row('묶기', U.sel(st, 'per', [['row', '가로 한 줄이 그림 하나 (줄마다 다른 동작)'], ['all', '그림 전체가 애니메이션 하나 (왼쪽 위부터 차례로)']]), h('span', { className: 'lbl' }, '장면 간격'), U.num(st, 'ms', { min: 30, max: 2000, step: 10 }), 'ms'));
        f.appendChild(U.row('종류', U.sel(st, 'cat', Object.entries(CE.CATS), rer), st.cat === 'char' ? [h('span', { className: 'lbl', title: '캐릭터의 키가 맵의 몇 칸쯤 되게 할지. 장면 안의 빈 여백을 빼고 실제 그려진 부분의 높이로 맞춥니다' }, '키'), U.num(st, 'tall', { min: 0.5, max: 6, step: 0.25 }), '칸'] : ''));
        f.appendChild(h('div', { className: 'hint' }, '뒤쪽의 빈 장면은 빼고 셉니다. 캐릭터는 장면 속 여백을 재서 발이 바닥에 닿고 키가 정한 칸 수가 되도록 크기를 맞춥니다(캐릭터 탭에서 다시 고칠 수 있음). 오른쪽을 보는 그림이면 왼쪽으로 갈 때 자동으로 뒤집힙니다.'));
        f.appendChild(h('div', { className: 'bar' }, U.btn('그림 만들기', () => run(() => makeSheet(P, cur, Object.assign({ folder: cur.folder }, st)), r => '그림 ' + r.length + '개를 만들었습니다: ' + r.slice(0, 4).map(s => s.name + '(' + s.n + '장면)').join(', ') + (r.length > 4 ? ' …' : '')), 'pri')));
      } else {
        f.appendChild(U.row('종류', U.sel(st, 'scat', Object.entries(CE.CATS)), U.chk(st, 'tile', '맵에 놓는 큰 장식 타일로도 만든다 (나무·집·동상)', rer)));
        if (st.tile) f.appendChild(U.row('큰 장식', U.sel(st, 'tlayer', [['deco', '장식 (캐릭터가 앞에 섬)'], ['top', '앞 장식 (캐릭터를 가림)']]), U.chk(st, 'twalk', '걸을 수 있음'), h('span', { className: 'hint' }, '놓은 칸이 그림의 왼쪽 아래가 됩니다')));
        f.appendChild(h('div', { className: 'bar' }, U.btn('그림 만들기', () => run(() => makeSingle(P, cur, { cat: st.scat, folder: cur.folder, tile: st.tile, layer: st.tlayer || 'deco', walk: !!st.twalk }), s => '"' + s.name + '" 그림을 만들었습니다.' + (st.tile ? ' 맵 디자인 탭 → 타일 폴더 "큰 장식"' : '')), 'pri'),
          U.btn('이 폴더의 그림 ' + P.images.filter(q => (q.folder || '') === (cur.folder || '')).length + '장 모두', async () => { const all = P.images.filter(q => (q.folder || '') === (cur.folder || '') && !P.sprites.some(s => s.img === q.id)); if (!all.length) return U.status('이 폴더의 그림은 이미 모두 만들어져 있습니다'); run(() => all.map(q => makeSingle(P, q, { cat: st.scat, folder: cur.folder })), r => '그림 ' + r.length + '개를 만들었습니다 (' + (CE.CATS[st.scat] || '') + ')'); }, '', '아이콘 묶음처럼 낱장으로 된 그림들을 한꺼번에')));
      }
      f.appendChild(h('h3', null, '미리보기' + (z > 1 ? ' (' + z + '배)' : '')));
      f.appendChild(h('div', { className: 'scroll', style: 'max-height:56vh;overflow:auto' }, cv));
      drawPv();
      main.appendChild(f);
      const side = h('div', { className: 'col side' }, h('h3', null, '이 그림에서 만든 것'));
      if (u.tileset) side.appendChild(h('div', { className: 'hint' }, '타일셋 "' + u.tileset.name + '": ' + u.tileset.cols + '×' + u.tileset.rows + '칸, 타일 ' + P.tiles.filter(t => t.set === u.tileset.id).length + '개'));
      const others = u.sprites.filter(s => s.cat !== 'tile' || !u.tileset);
      others.slice(0, 40).forEach(s => side.appendChild(U.item(false, () => { ed.sel.sprite = s.id; ed.tab = 'art'; ed.render(); }, U.thumb(s, 28), s.name, h('span', { className: 'sub' }, (CE.CATS[s.cat] || '').split(' ')[0] + (s.n > 1 ? ' ▶' + s.n : '')))));
      if (!u.tileset && !others.length) side.appendChild(h('div', { className: 'hint' }, '아직 없습니다. 가운데에서 만들면 여기에 나옵니다.'));
      side.appendChild(h('h3', null, '어디서 쓰나'));
      side.appendChild(h('div', { className: 'hint' }, '· 타일: 맵 디자인 탭의 오른쪽 타일 폴더\n· 캐릭터 그림: 캐릭터 탭 → 그림(서 있을 때·걸을 때·공격할 때), 맵 이벤트 탭 → 이벤트의 "그림"\n· 이펙트: 이펙트·기믹 탭 → 이펙트의 장면\n· 아이콘: 카드 그림, 아이템 아이콘\n· 배경: 맵 디자인 탭 → 배경 그림, 대화 배경, 화면 배경'));
      main.appendChild(side);
    }
  };

  // 픽셀아트 탭에서 가져온 그림(시트 스프라이트)을 골랐을 때: 자르는 자리와 장면 수를 고친다
  CE.sheetSpriteForm = function (main, P, s) {
    const im = CE.byId(P.images, s.img), f = h('div', { className: 'col form' }), pv = h('canvas', { width: 256, height: 256, className: 'assetcv' });
    let alive = true;
    const loop = (now) => { if (!alive) return; const x = pv.getContext('2d'), k = Math.max(1, Math.floor(Math.min(256 / s.w, 256 / s.h))); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 256, 256); x.drawImage(CE.spriteCanvas(s, CE.animFrame(s, now)), (256 - s.w * k) >> 1, (256 - s.h * k) >> 1, s.w * k, s.h * k); requestAnimationFrame(loop); };
    ed.cleanup = () => { alive = false; };
    f.appendChild(h('div', { className: 'bar' }, h('b', { style: 'font-size:15px' }, '가져온 그림'), h('span', { className: 'hint' }, '원본: ' + (im ? im.name : '(없어진 이미지)')), h('span', { className: 'grow' }), im && U.btn('에셋 탭에서 원본 보기', () => { ed.sel.image = im.id; ed.tab = 'assets'; ed.render(); }),
      U.btn('삭제', async () => { if (!await U.sure('"' + s.name + '" 그림을 지울까요? (원본 이미지는 남습니다)')) return; P.sprites.splice(P.sprites.indexOf(s), 1); ed.sel.sprite = null; ed.touch(); ed.render(); }, 'bad')));
    f.appendChild(U.row('이름', U.txt(s, 'name', { attrs: { onchange: () => ed.render() } })));
    f.appendChild(U.row('종류', U.sel(s, 'cat', Object.entries(CE.CATS), { after: () => ed.render() })));
    f.appendChild(U.row('자르는 곳', '왼쪽', U.num(s, 'sx', { min: 0 }), '위', U.num(s, 'sy', { min: 0 }), '크기', U.num(s, 'w', { min: 1 }), '×', U.num(s, 'h', { min: 1 })));
    f.appendChild(U.row('장면', U.num(s, 'n', { min: 1, max: 999 }), '장', h('span', { className: 'lbl' }, '한 줄에'), U.num(s, 'cols', { min: 1, max: 999, blank: true, ph: '전부' }), h('span', { className: 'lbl' }, '간격'), U.num(s, 'ms', { min: 30, max: 2000, step: 10, blank: true, ph: '160' }), 'ms'));
    f.appendChild(U.row('캐릭터 크기', '한 칸 =', U.num(s, 'unit', { min: 4, max: 512, blank: true, ph: '설정값' }), '픽셀', h('span', { className: 'lbl' }, '발밑 여백'), U.num(s, 'foot', { min: 0, max: 512, blank: true, ph: '0' })));
    f.appendChild(h('div', { className: 'hint' }, '이 그림은 가져온 이미지의 한 구역을 그대로 씁니다(점을 찍어 고치려면 원본 PNG 를 그림판에서 고친 뒤 다시 가져오세요). "한 칸 = 몇 픽셀"을 줄이면 캐릭터가 커지고, 발밑 여백은 그림 아래쪽의 빈 줄 수입니다 — 캐릭터 탭에서 따로 정하지 않으면 이 값이 쓰입니다.'));
    f.appendChild(h('h3', null, '움직이는 모습')); f.appendChild(pv);
    main.appendChild(f);
    requestAnimationFrame(loop);
  };
})();
