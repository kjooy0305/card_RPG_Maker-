// 카드픽셀 엔진 — 데스크톱 앱 본체 (창 띄우기, 프로젝트 폴더 읽고 쓰기, 게임 내보내기)
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

const MANAGED = ['카드', '캐릭터', '맵', '대화', '이미지', '이펙트', '픽셀아트', '글자', '글꼴', '코드'];
const BIN = /\.(png|jpe?g|gif|webp)$/i; // 이미지는 2진 파일: 화면 쪽과는 { b64 } 로 주고받는다 // 엔진이 관리하는 하위 폴더
let win = null, dirty = false;

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 640, backgroundColor: '#1b1d27', title: '카드픽셀 엔진',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '보기', submenu: [{ role: 'togglefullscreen', label: '전체 화면' }, { role: 'zoomIn', label: '확대' }, { role: 'zoomOut', label: '축소' }, { role: 'resetZoom', label: '원래 크기' }, { type: 'separator' }, { role: 'toggleDevTools', label: '개발자 도구' }] },
    { label: '편집', submenu: [{ role: 'undo', label: '실행 취소' }, { role: 'redo', label: '다시 실행' }, { type: 'separator' }, { role: 'cut', label: '잘라내기' }, { role: 'copy', label: '복사' }, { role: 'paste', label: '붙여넣기' }, { role: 'selectAll', label: '모두 선택' }] }
  ]));
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.on('close', (e) => {
    if (!dirty) return;
    const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['돌아가기', '저장하지 않고 닫기'], defaultId: 0, cancelId: 0, message: '아직 폴더에 저장하지 않은 프로젝트가 있습니다.', detail: '닫으면 지금까지 만든 내용이 사라집니다.' });
    if (r === 0) e.preventDefault();
  });
}

/* ---------- 프로젝트 폴더 ---------- */
function walk(dir, rel, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name), r = rel ? rel + '/' + ent.name : ent.name;
    if (ent.isDirectory()) walk(full, r, out);
    else if (/\.(json|js|png|jpe?g|gif|webp)$/i.test(ent.name)) out.push([r, full]);
  }
}
function readProject(dir) {
  const files = {};
  const main = path.join(dir, 'project.json');
  if (!fs.existsSync(main)) throw new Error('이 폴더에는 project.json 이 없습니다.');
  files['project.json'] = fs.readFileSync(main, 'utf8');
  for (const sub of MANAGED) {
    const d = path.join(dir, sub);
    if (!fs.existsSync(d)) continue;
    const list = []; walk(d, sub, list);
    for (const [rel, full] of list) files[rel.normalize('NFC')] = BIN.test(full) ? { b64: fs.readFileSync(full).toString('base64') } : fs.readFileSync(full, 'utf8');
  }
  return files;
}
function writeProject(dir, files) {
  if (!dir || !path.isAbsolute(dir)) throw new Error('저장할 폴더가 올바르지 않습니다.');
  fs.mkdirSync(dir, { recursive: true });
  const keep = new Set();
  for (const rel of Object.keys(files)) {
    const parts = rel.split('/');
    if (parts.some(p => !p || p === '.' || p === '..') || path.isAbsolute(rel)) throw new Error('잘못된 파일 경로: ' + rel);
    const full = path.join(dir, ...parts);
    keep.add(full);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    const v = files[rel];
    if (v && typeof v === 'object') { // 2진 파일
      const buf = Buffer.from(String(v.b64 || ''), 'base64');
      let sameB = false;
      try { sameB = fs.statSync(full).size === buf.length && fs.readFileSync(full).equals(buf); } catch (e) { /* 새 파일 */ }
      if (!sameB) fs.writeFileSync(full, buf);
      continue;
    }
    let same = false;
    try { same = fs.readFileSync(full, 'utf8') === v; } catch (e) { /* 새 파일 */ }
    if (!same) fs.writeFileSync(full, v, 'utf8');
  }
  // 엔진이 관리하는 폴더 안에서, 더는 없는 카드·그림 파일만 치운다 (다른 파일은 건드리지 않는다)
  for (const sub of MANAGED) {
    const d = path.join(dir, sub);
    if (!fs.existsSync(d)) continue;
    const list = []; walk(d, sub, list);
    for (const [, full] of list) if (!keep.has(full) && !keep.has(full.normalize('NFC'))) fs.unlinkSync(full);
    prune(d);
  }
  return dir;
}
function prune(d) {
  for (const ent of fs.readdirSync(d, { withFileTypes: true })) if (ent.isDirectory()) prune(path.join(d, ent.name));
  if (!fs.readdirSync(d).length) fs.rmdirSync(d);
}

/* ---------- 엔진 없이 도는 실행 파일 내보내기 ----------
   지금 돌고 있는 엔진의 실행 파일들을 복사하고, 안에 든 앱만 "게임 하나"로 바꿔 넣는다. */
const PLAYER_MAIN = `const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  let cfg = {}; try { cfg = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'window.json'), 'utf8')); } catch (e) { /* 기본값 */ }
  const w = new BrowserWindow({ width: cfg.width || 1280, height: cfg.height || 720, fullscreen: !!cfg.fullscreen, backgroundColor: '#000000', useContentSize: true, webPreferences: { contextIsolation: true } });
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') w.setFullScreen(!w.isFullScreen()); });
  w.loadFile(path.join(__dirname, 'game.html'));
});
app.on('window-all-closed', () => app.quit());
`;
function exportExe(outParent, name, html, win) {
  const srcRoot = path.dirname(process.execPath);
  const out = path.join(outParent, name);
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('이미 내용이 있는 폴더입니다: ' + out);
  if (out === srcRoot || out.startsWith(srcRoot + path.sep)) throw new Error('엔진이 들어 있는 폴더 안으로는 내보낼 수 없습니다.');
  const skip = [path.join(srcRoot, 'resources', 'app'), path.join(srcRoot, 'resources', 'app.asar'), path.join(srcRoot, 'resources', 'default_app.asar')];
  const prev = process.noAsar; process.noAsar = true;
  try {
    fs.cpSync(srcRoot, out, { recursive: true, filter: (src) => !skip.includes(src) });
  } finally { process.noAsar = prev; }
  const appDir = path.join(out, 'resources', 'app');
  fs.mkdirSync(appDir, { recursive: true });
  fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({ name: 'card-pixel-game', productName: name, version: '1.0.0', main: 'main.js' }, null, 1));
  fs.writeFileSync(path.join(appDir, 'main.js'), PLAYER_MAIN);
  fs.writeFileSync(path.join(appDir, 'game.html'), html, 'utf8');
  fs.writeFileSync(path.join(appDir, 'window.json'), JSON.stringify(win || {}));
  const exe = path.basename(process.execPath), ext = path.extname(exe);
  const target = path.join(out, name + ext);
  if (path.join(out, exe) !== target) fs.renameSync(path.join(out, exe), target);
  fs.writeFileSync(path.join(out, name + '.html'), html, 'utf8'); // 브라우저로도 열 수 있게 같이 넣어 둔다
  return target;
}

/* ---------- 화면(렌더러)에서 부르는 기능 ---------- */
const pick = async (title, props) => {
  const r = await dialog.showOpenDialog(win, { title, properties: props || ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
};
ipcMain.handle('pickFolder', (e, title) => pick(title));
ipcMain.handle('readProject', (e, dir) => readProject(dir));
ipcMain.handle('writeProject', (e, dir, files) => writeProject(dir, files));
ipcMain.handle('readRuntime', (e, names) => (names || []).map(n => {
  if (!/^[a-z]+\.js$/.test(n)) throw new Error('잘못된 런타임 파일 이름: ' + n);
  return fs.readFileSync(path.join(__dirname, 'app', 'js', 'runtime', n), 'utf8');
}));

/* ---------- AI: API 키가 있으면 Claude API, 없으면 이 컴퓨터의 Claude Code ---------- */
const AI_MODEL = 'claude-opus-5-5';
const cfgFile = () => path.join(app.getPath('userData'), 'ai.json');
const readCfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch (e) { return {}; } };
let cliOk = null;
function hasCli() {
  if (cliOk != null) return Promise.resolve(cliOk);
  return new Promise(res => {
    const { execFile } = require('child_process');
    execFile('claude', ['--version'], { timeout: 15000, shell: process.platform === 'win32', windowsHide: true }, (err) => { cliOk = !err; res(cliOk); });
  });
}
async function askApi(key, req) {
  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: key });
  try {
    // 길어질 수 있어 스트리밍으로 받고, 거절되면 다른 모델로 이어 가도록 서버 쪽 대체(fallback)를 켠다
    const msg = await client.beta.messages.stream({
      model: AI_MODEL, max_tokens: 64000,
      thinking: { type: 'adaptive' }, output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system: req.system, messages: req.messages
    }).finalMessage();
    if (msg.stop_reason === 'refusal') throw new Error('AI 가 이 요청에는 답하지 않았습니다. 요청을 바꿔 보세요.');
    const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
    if (msg.stop_reason === 'max_tokens') throw new Error('답이 너무 길어 중간에 끊겼습니다. 요청을 나눠 보세요.');
    return { text, via: 'api' };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('API 키가 올바르지 않습니다.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('요청이 너무 많습니다. 잠시 뒤에 다시 해 보세요.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('인터넷 연결을 확인해 주세요.');
    if (e instanceof Anthropic.APIError) throw new Error('AI 서버 오류 (' + e.status + '): ' + e.message);
    throw e;
  }
}
function askCli(req) {
  return new Promise((resolve, reject) => {
    const { spawn } = require('child_process');
    const prompt = req.system + '\n\n## 대화\n' + req.messages.map(m => (m.role === 'user' ? '[사용자] ' : '[도우미] ') + m.content).join('\n\n') + '\n\n위 대화의 마지막 [사용자] 요청에 대해, 도구를 쓰지 말고 정해진 JSON 객체 하나만 출력하라.';
    const ch = spawn('claude', ['-p', '--output-format', 'json', '--no-session-persistence'], { cwd: app.getPath('temp'), shell: process.platform === 'win32', windowsHide: true });
    let out = '', err = '';
    const timer = setTimeout(() => { ch.kill(); reject(new Error('응답이 너무 오래 걸려 멈췄습니다.')); }, 300000);
    ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { err += d; });
    ch.on('error', e => { clearTimeout(timer); reject(new Error('Claude Code 를 실행하지 못했습니다: ' + e.message)); });
    ch.on('close', code => {
      clearTimeout(timer);
      try { const o = JSON.parse(out); if (o.is_error) return reject(new Error(String(o.result || 'Claude Code 오류'))); resolve({ text: String(o.result || ''), via: 'cli' }); }
      catch (e) { reject(new Error('Claude Code 응답을 읽지 못했습니다' + (code ? ' (코드 ' + code + ')' : '') + ': ' + (err || out).slice(0, 300))); }
    });
    ch.stdin.end(prompt);
  });
}
ipcMain.handle('aiStatus', async () => ({ key: !!readCfg().key, cli: await hasCli(), model: AI_MODEL }));
ipcMain.handle('aiSetKey', (e, key) => { const c = readCfg(); if (key) c.key = String(key); else delete c.key; fs.writeFileSync(cfgFile(), JSON.stringify(c), { mode: 0o600 }); return true; });
ipcMain.handle('aiAsk', async (e, req) => {
  const key = readCfg().key;
  if (key) return askApi(key, req);
  if (await hasCli()) return askCli(req);
  throw new Error('AI 에 연결할 방법이 없습니다. Claude Code 를 설치·로그인하거나 API 키를 넣어 주세요.');
});
ipcMain.handle('saveText', async (e, name, text) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: name });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, text, 'utf8');
  return r.filePath;
});
ipcMain.handle('exportExe', async (e, name, html, win) => {
  const parent = await pick('게임 폴더를 만들 곳 고르기 — 이 안에 "' + name + '" 폴더가 생깁니다');
  return parent ? exportExe(parent, name, html, win) : null;
});
ipcMain.on('setDirty', (e, v) => { dirty = !!v; });
ipcMain.on('reveal', (e, p) => { try { shell.showItemInFolder(p); } catch (err) { /* 무시 */ } });

if (require.main === module || process.versions.electron) {
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
module.exports = { readProject, writeProject, exportExe };
