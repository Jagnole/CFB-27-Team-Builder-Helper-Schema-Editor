const { app, BrowserWindow, ipcMain, dialog, session, shell, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { mergeExtraFonts } = require('./core/model.js');
const Tdf = require('./core/tdf.js');
const TbSave = require('./core/tbsave.js');
const TbPackage = require('./tbpackage.js');
const Inject = require('./inject.js');

const PREVIEW_DIR = path.join(__dirname, 'assets', 'number-previews');
const STUDIO_DIR = path.join(__dirname, 'studio');
const DECAL_PREVIEW_DIR = path.join(__dirname, 'assets', 'decal-previews');
const TEAM_BUILDER_URL = 'https://www.ea.com/games/ea-sports-college-football/team-builder';
const EA_PARTITION = 'persist:ea-teambuilder';
const TEAM_JSON_RE = Inject.TEAM_JSON_RE;

let mainWindow = null;
let signInWindow = null;
let dirty = false;
const captures = [];
const inFlight = new Set();
// The edited team currently being sent to the website (see src/inject.js):
// { assetKey, url, pageUrl, text, teamName, sentAt, hits }.
let injection = null;
const debuggerTargets = new Set(); // sign-in window webContents with the debugger attached

const capturesDir = () => path.join(app.getPath('userData'), 'captures');
const backupsDir = () => path.join(app.getPath('userData'), 'backups');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Open TEAMBUILDER save files: the untouched original bytes and where every
// value came from, so a save only rewrites what was edited.
const saveSessions = new Map();

function openSaveFile(file, buf) {
  const pkg = TbPackage.readPackage(buf);
  const root = Tdf.decode(pkg.plain);
  const view = TbSave.toView(root);
  if (!view.payload.teamData) throw new Error('No team data found in this save file.');
  // Keep a verified copy of the original before anything else happens.
  fs.mkdirSync(backupsDir(), { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(backupsDir(), `${safeName(path.basename(file))}-${stamp}.bak`);
  fs.writeFileSync(backup, buf);
  if (sha256(fs.readFileSync(backup)) !== sha256(buf)) throw new Error('Could not verify the backup copy, so the save file was not opened.');
  const id = crypto.randomUUID();
  saveSessions.set(id, { file, original: buf, pkg, leaves: view.leaves });
  return {
    path: file, name: path.basename(file), text: JSON.stringify(view.payload),
    save: { id, backup, knownLayout: pkg.knownLayout },
  };
}
const safeName = (s) => String(s || 'team').replace(/[^a-z0-9 _-]+/gi, '').trim().replace(/\s+/g, '-') || 'team';

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0a0b10', // Crimson theme background, shown before the page paints
    title: 'CFB TeamBuilder Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());
  mainWindow.on('close', (e) => {
    if (!dirty) return;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['Discard changes', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: 'You have unsaved changes.',
      detail: 'Save your team as a .json file first if you want to keep them.',
    });
    if (choice === 1) e.preventDefault();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

// The website downloads the team as a plain CDN JSON file once you open it for
// editing. Primary path: read that response body straight off the page through
// the DevTools protocol (what extension v0.76 does with chrome.debugger), so we
// get exactly what the site loaded. Fallback: if the debugger couldn't attach or
// missed it, re-fetch the same URL in the signed-in session.
const urlKey = (url) => url.split(/[?#]/)[0];
const recentlyCaptured = new Map();
const wasJustCaptured = (url) => Date.now() - (recentlyCaptured.get(urlKey(url)) || 0) < 5000;

function attachDebuggerCapture(wc) {
  try {
    wc.debugger.attach('1.3');
  } catch {
    return Promise.resolve(); // e.g. DevTools already open -- the webRequest fallback still covers it
  }
  debuggerTargets.add(wc);
  wc.once('destroyed', () => debuggerTargets.delete(wc));
  const pending = new Map();
  const swapped = new Set(); // network ids of responses replaced with a sent team
  wc.debugger.on('message', async (_e, method, params) => {
    if (method === 'Fetch.requestPaused') {
      handlePaused(wc, params, swapped);
      return;
    }
    if (method === 'Network.responseReceived') {
      // A swapped response is our own edit coming back, not a new capture.
      if (swapped.has(params.requestId)) { swapped.delete(params.requestId); return; }
      if (params.response.status === 200 && TEAM_JSON_RE.test(params.response.url)) {
        pending.set(params.requestId, params.response.url);
        recentlyCaptured.set(urlKey(params.response.url), Date.now());
      }
      return;
    }
    if (method !== 'Network.loadingFinished' || !pending.has(params.requestId)) return;
    const url = pending.get(params.requestId);
    pending.delete(params.requestId);
    try {
      const { body, base64Encoded } = await wc.debugger.sendCommand('Network.getResponseBody', { requestId: params.requestId });
      captureFromText(url, base64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body, pageUrlOf(wc));
    } catch {
      fetchAndCapture(session.fromPartition(EA_PARTITION), url, pageUrlOf(wc));
    }
  });
  return wc.debugger.sendCommand('Network.enable', { maxResourceBufferSize: 32 * 1024 * 1024, maxTotalBufferSize: 96 * 1024 * 1024 })
    .then(() => (injection ? interceptOn(wc) : null))
    .catch(() => {});
}

const pageUrlOf = (wc) => { try { return wc.getURL(); } catch { return ''; } };

// While a team is being sent: pause team-file downloads once their response
// arrives, and don't let the browser cache answer for the network.
async function interceptOn(wc) {
  await wc.debugger.sendCommand('Network.setCacheDisabled', { cacheDisabled: true });
  await wc.debugger.sendCommand('Fetch.enable', { patterns: [{ urlPattern: Inject.FETCH_PATTERN, requestStage: 'Response' }] });
}

async function interceptOff(wc) {
  try { await wc.debugger.sendCommand('Fetch.disable'); } catch { /* window closing */ }
  try { await wc.debugger.sendCommand('Network.setCacheDisabled', { cacheDisabled: false }); } catch { /* window closing */ }
}

async function handlePaused(wc, params, swapped) {
  const url = params.request && params.request.url;
  const pass = () => wc.debugger.sendCommand('Fetch.continueRequest', { requestId: params.requestId }).catch(() => {});
  if (!Inject.matches(injection, url) || params.responseStatusCode !== 200) { pass(); return; }
  const sent = injection;
  try {
    if (params.networkId) swapped.add(params.networkId);
    recentlyCaptured.set(urlKey(url), Date.now()); // keeps the webRequest fallback from re-grabbing it
    await wc.debugger.sendCommand('Fetch.fulfillRequest', {
      requestId: params.requestId,
      responseCode: 200,
      responseHeaders: Inject.fulfillHeaders(params.responseHeaders),
      body: Buffer.from(sent.text, 'utf8').toString('base64'),
    });
    sent.hits += 1;
    sent.lastHitAt = Date.now();
    sendToRenderer('tb:inject-status', publicInjection());
    if (signInWindow && !signInWindow.isDestroyed()) signInWindow.setTitle(`Team Builder — showing your edited ${sent.teamName}. Click Save on the site to keep it.`);
  } catch (err) {
    if (params.networkId) swapped.delete(params.networkId);
    pass();
    sendToRenderer('tb:inject-status', { ...publicInjection(), error: `Couldn't hand the team to Team Builder: ${err.message}` });
  }
}

const publicInjection = () => (injection
  ? { active: true, teamName: injection.teamName, url: injection.url, sentAt: injection.sentAt, hits: injection.hits, lastHitAt: injection.lastHitAt || 0, signInOpen: !!(signInWindow && !signInWindow.isDestroyed()) }
  : { active: false });

async function startInjection({ captureId, url, text }) {
  const check = Inject.checkTeamText(text);
  if (!check.ok) return { error: check.error };
  const target = captures.find((c) => c.id === captureId)
    || (url && captures.find((c) => Inject.assetKey(c.url) === Inject.assetKey(url)));
  if (!target) return { error: 'Open that team in the Team Builder window first, so the app knows which team to replace.' };
  const key = Inject.assetKey(target.url);
  if (!key) return { error: 'That team\'s web address is not one the app recognizes.' };
  injection = { assetKey: key, url: target.url, pageUrl: target.pageUrl, text, teamName: target.teamName, sentAt: Date.now(), hits: 0 };
  if (!signInWindow || signInWindow.isDestroyed()) {
    openSignIn(target.pageUrl);
  } else {
    await Promise.all([...debuggerTargets].map((wc) => interceptOn(wc).catch(() => {})));
    const wc = signInWindow.webContents;
    // Reload the team's page (or go to it) so the site downloads the team again.
    if (target.pageUrl && wc.getURL() !== target.pageUrl && /\/team-builder\//.test(target.pageUrl)) wc.loadURL(target.pageUrl);
    else wc.reloadIgnoringCache();
    if (signInWindow.isMinimized()) signInWindow.restore();
    signInWindow.focus();
  }
  signInWindow.setTitle(`Team Builder — loading your edited ${target.teamName}…`);
  sendToRenderer('tb:inject-status', publicInjection());
  return publicInjection();
}

async function stopInjection() {
  injection = null;
  await Promise.all([...debuggerTargets].map(interceptOff));
  // Don't let a cached copy of the edited team outlive sending.
  await session.fromPartition(EA_PARTITION).clearCache().catch(() => {});
  if (signInWindow && !signInWindow.isDestroyed()) signInWindow.setTitle('Team Builder — sign in and open your team');
  sendToRenderer('tb:inject-status', publicInjection());
  return publicInjection();
}

function installCapture() {
  const ses = session.fromPartition(EA_PARTITION);
  ses.webRequest.onCompleted({ urls: ['https://cdn.mcr.ea.com/*'] }, (details) => {
    if (details.statusCode !== 200 || !TEAM_JSON_RE.test(details.url)) return;
    // Give the debugger path a moment; only re-fetch if it didn't catch this one.
    const page = signInWindow && !signInWindow.isDestroyed() ? pageUrlOf(signInWindow.webContents) : '';
    setTimeout(() => { if (!wasJustCaptured(details.url)) fetchAndCapture(ses, details.url, page); }, 1500);
  });
}

function fetchAndCapture(ses, url, pageUrl) {
  const key = urlKey(url);
  if (inFlight.has(key)) return; // our own re-fetch also lands in onCompleted
  inFlight.add(key);
  recentlyCaptured.set(key, Date.now());
  ses.fetch(url, { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Team Builder returned HTTP ${res.status} for the team file.`);
      captureFromText(url, await res.text(), pageUrl);
    })
    .catch((err) => sendToRenderer('tb:capture-error', { message: err.message }))
    .finally(() => setTimeout(() => inFlight.delete(key), 4000));
}

function captureFromText(url, text, pageUrl) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    sendToRenderer('tb:capture-error', { message: 'The team file Team Builder sent was not valid JSON.' });
    return;
  }
  if (!payload || !payload.teamData) {
    sendToRenderer('tb:capture-error', { message: 'Captured file is not a team JSON.' });
    return;
  }
  const infos = payload.teamData.teamInfos || {};
  const teamName = [infos.TEAM_NAME, infos.TEAM_NICKNAME].filter(Boolean).join(' ') || 'Unnamed team';

  // Keep an untouched copy of every capture, the same "original is protected"
  // promise the offline editor made with its verified backups.
  fs.mkdirSync(capturesDir(), { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const savedTo = path.join(capturesDir(), `${safeName(teamName)}-${stamp}-original.json`);
  fs.writeFileSync(savedTo, text, 'utf8');

  const existing = captures.findIndex((c) => urlKey(c.url) === urlKey(url));
  const entry = { id: `${Date.now()}`, url, pageUrl: /\/team-builder\//.test(pageUrl || '') ? pageUrl : '', teamName, savedTo, time: Date.now(), text };
  if (existing >= 0) captures.splice(existing, 1);
  captures.unshift(entry);
  sendToRenderer('tb:captured', publicCapture(entry));
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
}

const publicCapture = ({ id, url, teamName, savedTo, time }) => ({ id, url, teamName, savedTo, time });

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function openSignIn(startUrl) {
  if (signInWindow && !signInWindow.isDestroyed()) {
    signInWindow.focus();
    return;
  }
  signInWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    title: 'Team Builder — sign in and open your team',
    backgroundColor: '#ffffff',
    webPreferences: { partition: EA_PARTITION, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  signInWindow.setMenuBarVisibility(false);
  // Keep the window title for the app's own status (sign in / showing your edits).
  signInWindow.on('page-title-updated', (e) => e.preventDefault());
  // EA's login can open its own popup; keep it in the same signed-in session.
  signInWindow.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: { webPreferences: { partition: EA_PARTITION, contextIsolation: true, sandbox: true } },
  }));
  const win = signInWindow;
  win.webContents.on('did-create-window', (child) => attachDebuggerCapture(child.webContents));
  // The debugger only answers once the window has a page, so start on a blank
  // one and load the site after it's listening (a team being sent can't slip past).
  const ready = attachDebuggerCapture(win.webContents);
  win.loadURL('about:blank')
    .then(() => ready)
    .catch(() => {})
    .then(() => { if (!win.isDestroyed()) win.loadURL(startUrl || TEAM_BUILDER_URL); });
  signInWindow.on('closed', () => {
    signInWindow = null;
    // Sending ends with the window: the next time it opens, the site shows
    // whatever is saved on EA's side.
    if (injection) stopInjection();
  });
}

function samePath(a, b) {
  if (!a || !b) return false;
  const norm = (p) => path.resolve(p);
  return process.platform === 'win32' ? norm(a).toLowerCase() === norm(b).toLowerCase() : norm(a) === norm(b);
}

function registerIpc() {
  // Catalog data from extension v0.76 plus fonts added since (extra-fonts.json).
  ipcMain.handle('tb:data', () => {
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'tb-data.json'), 'utf8'));
    const extra = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'extra-fonts.json'), 'utf8'));
    const merged = mergeExtraFonts(data, extra);
    // Number fonts the Team Builder website saves (console path), see tools/import-console-fonts.py.
    merged.consoleFonts = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'console-fonts.json'), 'utf8')).fonts;
    return JSON.stringify(merged);
  });

  ipcMain.handle('tb:number-preview-index', () =>
    fs.readFileSync(path.join(PREVIEW_DIR, 'index.json'), 'utf8'));

  // One font's digits 0-9 as raw RGBA (see src/core/preview.js).
  ipcMain.handle('tb:number-preview', (_e, file) => {
    if (typeof file !== 'string' || !/^[A-Za-z0-9_-]+\.gz$/.test(file)) throw new Error('Unknown number preview.');
    return zlib.gunzipSync(fs.readFileSync(path.join(PREVIEW_DIR, file)));
  });

  ipcMain.handle('tb:decal-preview-index', () =>
    fs.readFileSync(path.join(DECAL_PREVIEW_DIR, 'index.json'), 'utf8'));

  ipcMain.handle('tb:open-signin', () => { openSignIn(); });

  ipcMain.handle('tb:inject-team', (_e, args) => startInjection(args || {}));
  ipcMain.handle('tb:stop-inject', () => stopInjection());
  ipcMain.handle('tb:inject-status', () => publicInjection());

  ipcMain.handle('tb:list-captures', () => captures.map(publicCapture));

  ipcMain.handle('tb:load-capture', (_e, id) => {
    const c = captures.find((x) => x.id === id);
    if (!c) throw new Error('That capture is no longer available.');
    return { id: c.id, text: c.text, name: c.teamName, path: c.savedTo };
  });

  // Opens a team .json or, detected by its header, a TEAMBUILDER save file.
  ipcMain.handle('tb:open-file', async (_e, { saveFile } = {}) => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: saveFile ? 'Open a TEAMBUILDER save file' : 'Open a team .json or TEAMBUILDER save',
      filters: saveFile
        ? [{ name: 'All files', extensions: ['*'] }]
        : [{ name: 'Team JSON', extensions: ['json'] }, { name: 'All files', extensions: ['*'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths.length) return null;
    const file = r.filePaths[0];
    const stat = fs.statSync(file);
    if (stat.size > 64 * 1024 * 1024) throw new Error('That file is too large to be a team file.');
    const buf = fs.readFileSync(file);
    if (TbPackage.isPackage(buf)) return openSaveFile(file, buf);
    if (saveFile) throw new Error('That is not a TEAMBUILDER save file (it has no FBCHUNKS header).');
    return { path: file, name: path.basename(file), text: buf.toString('utf8') };
  });

  // Writes edits into a copy of the opened save file. Only changed values are
  // rewritten; the result is unpacked and compared before anything is written.
  ipcMain.handle('tb:save-tb-file', async (_e, { id, text, suggestedName }) => {
    const sess = saveSessions.get(id);
    if (!sess) return { error: 'That save file is no longer open. Open it again.' };
    const result = TbSave.applyView(sess.pkg.plain, sess.leaves, JSON.parse(text));
    if (result.problems.length) return { error: 'Some edits can\'t be stored in a TEAMBUILDER save file.', problems: result.problems };
    const out = TbPackage.writePackage(sess.original, sess.pkg, result.bytes);
    const r = await dialog.showSaveDialog(mainWindow, {
      title: 'Save edited TEAMBUILDER file',
      defaultPath: path.join(path.dirname(sess.file), `${safeName(suggestedName || path.basename(sess.file))}`),
      filters: [{ name: 'All files', extensions: ['*'] }],
    });
    if (r.canceled || !r.filePath) return null;
    if (samePath(r.filePath, sess.file)) {
      return { error: 'That is your original save file. Choose a different name so the original stays untouched (a backup is also kept).' };
    }
    fs.writeFileSync(r.filePath, out);
    if (sha256(fs.readFileSync(r.filePath)) !== sha256(out)) {
      return { error: 'The file was written but could not be verified. Try saving again.' };
    }
    return { path: r.filePath, changed: result.changed };
  });

  ipcMain.handle('tb:open-backups-folder', () => {
    fs.mkdirSync(backupsDir(), { recursive: true });
    return shell.openPath(backupsDir());
  });

  ipcMain.handle('tb:save-file', async (_e, { text, suggestedName, protectedPaths }) => {
    JSON.parse(text); // never write something that isn't valid JSON
    const r = await dialog.showSaveDialog(mainWindow, {
      title: 'Save team JSON for MMC',
      defaultPath: path.join(app.getPath('documents'), `${safeName(suggestedName)}.json`),
      filters: [{ name: 'Team JSON', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePath) return null;
    if ((protectedPaths || []).some((p) => samePath(p, r.filePath))) {
      return { error: 'That is your original file. Choose a different name so the original stays untouched.' };
    }
    fs.writeFileSync(r.filePath, text, 'utf8');
    if (fs.readFileSync(r.filePath, 'utf8') !== text) {
      return { error: 'The file was written but could not be verified. Try saving again.' };
    }
    return { path: r.filePath };
  });

  ipcMain.handle('tb:save-report', async (_e, { text, suggestedName }) => {
    const r = await dialog.showSaveDialog(mainWindow, {
      title: 'Save change report',
      defaultPath: path.join(app.getPath('documents'), `${safeName(suggestedName)}-changes.txt`),
      filters: [{ name: 'Text', extensions: ['txt'] }],
    });
    if (r.canceled || !r.filePath) return null;
    fs.writeFileSync(r.filePath, text, 'utf8');
    return { path: r.filePath };
  });

  ipcMain.handle('tb:open-captures-folder', () => {
    fs.mkdirSync(capturesDir(), { recursive: true });
    return shell.openPath(capturesDir());
  });

  ipcMain.on('tb:set-dirty', (_e, value) => { dirty = !!value; });
}

// RBNBNKS' Design Studio runs in a frame on its own origin (tbstudio://app/),
// so it keeps its own saved work and fonts and can't reach the app's bridge.
protocol.registerSchemesAsPrivileged([{ scheme: 'tbstudio', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const STUDIO_TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.otf': 'font/otf', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png',
};
const STUDIO_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' data: blob:; frame-ancestors 'self' file:";

function serveStudio() {
  protocol.handle('tbstudio', async (req) => {
    const url = new URL(req.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'studio.html';
    const file = path.resolve(STUDIO_DIR, rel);
    if (url.host !== 'app' || !file.startsWith(STUDIO_DIR + path.sep) || !STUDIO_TYPES[path.extname(file)]) {
      return new Response('Not found', { status: 404 });
    }
    const res = await net.fetch(pathToFileURL(file).toString());
    if (!res.ok) return new Response('Not found', { status: 404 });
    return new Response(res.body, { headers: { 'content-type': STUDIO_TYPES[path.extname(file)], 'content-security-policy': STUDIO_CSP } });
  });
  // PNGs from the studio: the usual Save dialog, starting in a Design Studio folder.
  session.defaultSession.on('will-download', (_e, item, wc) => {
    if (!wc || !wc.getURL().startsWith('file:')) return;
    const dir = path.join(app.getPath('documents'), 'CFB TeamBuilder Studio', 'Design Studio');
    try { fs.mkdirSync(dir, { recursive: true }); } catch { /* the dialog still opens */ }
    const name = item.getFilename();
    const png = /\.png$/i.test(name);
    item.setSaveDialogOptions(png
      ? { title: 'Save PNG', defaultPath: path.join(dir, safeName(name.replace(/\.png$/i, '')) + '.png'), filters: [{ name: 'PNG image', extensions: ['png'] }] }
      : { title: 'Save', defaultPath: path.join(dir, name) });
  });
}

app.whenReady().then(() => {
  serveStudio();
  registerIpc();
  installCapture();
  createMainWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
