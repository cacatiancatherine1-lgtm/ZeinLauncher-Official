const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const os = require('os');
const crypto = require('crypto');
const { getReleaseVersions, prepareVersionFiles, ensureZeinClientOnly, folderForType } = require('./mojang');
const { launchMinecraft } = require('./runner');

let mainWindow;
const getBaseDir = () => path.join(app.getPath('appData'), '.zein-launcher');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 640,
    frame: false,
    backgroundColor: '#070b12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

const sendLog = (msg) => mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.send('launcher-log', msg);
const sendProgress = (percent, status) => mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.send('launcher-progress', { percent, status });

app.whenReady().then(createWindow);
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());

ipcMain.on('window-control', (_, action) => {
  if (!mainWindow) return;
  if (action === 'minimize') mainWindow.minimize();
  if (action === 'maximize') mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
  if (action === 'close') mainWindow.close();
});

ipcMain.handle('get-default-paths', () => ({ gameDir: getBaseDir(), totalRamMB: Math.floor(os.totalmem() / 1048576) }));
ipcMain.handle('get-versions', async () => getReleaseVersions());

ipcMain.handle('search-modrinth', async (_, { q, type }) => {
  const facets = [[`project_type:${type}`]];
  if (type === 'mod') facets.push(['categories:fabric']);
  const url = `https://api.modrinth.com/v2/search?limit=16&query=${encodeURIComponent(q || '')}&facets=${encodeURIComponent(JSON.stringify(facets))}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'ZeinLauncher/1.0' } });
  const data = await res.json();
  return (data.hits || []).map((h) => ({ id: h.project_id, title: h.title, desc: h.description || '', author: h.author || 'Unknown' }));
});

ipcMain.handle('install-modrinth', async (_, { profileId, projectId, type, mcVer }) => {
  const baseDir = getBaseDir();
  const gameDir = path.join(baseDir, 'instances', profileId);
  const url = type === 'mod'
    ? `https://api.modrinth.com/v2/project/${projectId}/version?loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(`["${mcVer}"]`)}`
    : `https://api.modrinth.com/v2/project/${projectId}/version?game_versions=${encodeURIComponent(`["${mcVer}"]`)}`;
  let arr = await (await fetch(url, { headers: { 'User-Agent': 'ZeinLauncher/1.0' } })).json();
  if (!arr.length) arr = await (await fetch(`https://api.modrinth.com/v2/project/${projectId}/version`, { headers: { 'User-Agent': 'ZeinLauncher/1.0' } })).json();
  if (!arr.length || !arr[0].files?.length) throw new Error('No downloadable file found.');
  const f = arr[0].files[0];
  const destDir = folderForType(gameDir, type);
  await fs.mkdir(destDir, { recursive: true });
  const bin = Buffer.from(await (await fetch(f.url)).arrayBuffer());
  await fs.writeFile(path.join(destDir, f.filename), bin);
  return f.filename;
});

ipcMain.handle('list-installed', async (_, { profileId, type, mcVer, loader }) => {
  const gameDir = path.join(getBaseDir(), 'instances', profileId);
  if (type === 'mod' && mcVer && loader) await ensureZeinClientOnly(gameDir, mcVer, loader);
  const dir = folderForType(gameDir, type);
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const out = [];
  for (const e of entries) {
    if (e.isFile()) {
      const st = await fs.stat(path.join(dir, e.name));
      out.push({ name: e.name, sizeKB: Math.round(st.size / 1024) });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
});

ipcMain.handle('delete-installed', async (_, { profileId, type, fileName }) => {
  const p = path.join(folderForType(path.join(getBaseDir(), 'instances', profileId), type), fileName);
  if (/^zeinclient.*\.jar(\.disabled)?$/i.test(fileName)) return false;
  await fs.unlink(p);
  return true;
});

ipcMain.handle('import-file', async (_, { profileId, type }) => {
  const res = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'] });
  if (res.canceled || !res.filePaths.length) return null;
  const src = res.filePaths[0];
  const destDir = folderForType(path.join(getBaseDir(), 'instances', profileId), type);
  await fs.mkdir(destDir, { recursive: true });
  const name = path.basename(src);
  await fs.copyFile(src, path.join(destDir, name));
  return name;
});

ipcMain.handle('pick-skin-png', async (_, accountId) => {
  const res = await dialog.showOpenDialog(mainWindow, { filters: [{ name: 'PNG Skin', extensions: ['png'] }], properties: ['openFile'] });
  if (res.canceled || !res.filePaths.length) return null;
  const buf = await fs.readFile(res.filePaths[0]);
  const dir = path.join(getBaseDir(), 'skins');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${accountId}.png`), buf);
  return `data:image/png;base64,${buf.toString('base64')}`;
});

ipcMain.handle('get-skin-data-url', async (_, accountId) => {
  try {
    const buf = await fs.readFile(path.join(getBaseDir(), 'skins', `${accountId}.png`));
    return `data:image/png;base64,${buf.toString('base64')}`;
  } catch { return null; }
});

ipcMain.handle('auth-elyby', async (_, { username, password, twoFactor }) => {
  const pw = twoFactor ? `${password}:${twoFactor}` : password;
  const res = await fetch('https://authserver.ely.by/auth/authenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: pw, clientToken: crypto.randomUUID(), requestUser: true })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.errorMessage || `Ely.by failed (${res.status})`);
  const accId = `ely_${data.selectedProfile.id.slice(0, 10)}_${Date.now()}`;
  try {
    const skRes = await fetch(`https://skinsystem.ely.by/skins/${data.selectedProfile.name}.png`);
    if (skRes.ok) {
      const dir = path.join(getBaseDir(), 'skins');
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, `${accId}.png`), Buffer.from(await skRes.arrayBuffer()));
    }
  } catch {}
  return { id: accId, name: data.selectedProfile.name, provider: 'elyby', uuid: data.selectedProfile.id, token: data.accessToken, skin: 'Emerald' };
});

ipcMain.handle('auth-ms-device', async (_, clientId) => {
  const body = new URLSearchParams({ client_id: clientId, scope: 'XboxLive.signin offline_access' });
  const res = await fetch('https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode', { method: 'POST', body });
  const d = await res.json();
  if (!res.ok) throw new Error(d.error_description || 'Device code error');
  return d;
});

ipcMain.handle('auth-ms-poll', async (_, { clientId, deviceCode, interval }) => {
  let msa = null;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, (interval || 5) * 1000));
    const res = await fetch('https://login.microsoftonline.com/consumers/oauth2/v2.0/token', {
      method: 'POST',
      body: new URLSearchParams({ client_id: clientId, grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: deviceCode })
    });
    const d = await res.json();
    if (res.ok && d.access_token) { msa = d.access_token; break; }
    if (d.error !== 'authorization_pending' && d.error !== 'slow_down') throw new Error(d.error_description || d.error);
  }
  if (!msa) throw new Error('Microsoft login timed out.');
  const xbl = await (await fetch('https://user.auth.xboxlive.com/user/authenticate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${msa}` }, RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT' })
  })).json();
  const uhs = xbl.DisplayClaims.xui[0].uhs;
  const xsts = await (await fetch('https://xsts.auth.xboxlive.com/xsts/authorize', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.Token] }, RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT' })
  })).json();
  const mcRes = await fetch('https://api.minecraftservices.com/authentication/login_with_xbox', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identityToken: `XBL3.0 x=${uhs};${xsts.Token}` })
  });
  if (!mcRes.ok) throw new Error('Minecraft API rejected App ID (needs Mojang approval).');
  const mc = await mcRes.json();
  const prof = await (await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: { Authorization: `Bearer ${mc.access_token}` } })).json();
  if (!prof.id) throw new Error('No Minecraft Java license on account.');
  return { id: `ms_${prof.id.slice(0, 10)}`, name: prof.name, provider: 'microsoft', uuid: prof.id, token: mc.access_token, skin: 'Cyan' };
});

ipcMain.handle('launch-game', async (_, cfg) => {
  const baseDir = getBaseDir();
  const gameDir = path.join(baseDir, 'instances', cfg.profileId || 'default');
  try {
    await fs.mkdir(gameDir, { recursive: true });
    if (cfg.hudConfig) {
      const hudPath = path.join(gameDir, 'zein-hud-config.json');
      let existing = {};
      try { existing = JSON.parse(await fs.readFile(hudPath, 'utf-8')); } catch {}
      delete existing.server_ip;
      await fs.writeFile(hudPath, JSON.stringify({ ...existing, ...cfg.hudConfig }, null, 2));
    }
    const versionData = await prepareVersionFiles(cfg.versionId, baseDir, gameDir, cfg.loader || 'Fabric', sendLog, sendProgress);
    sendProgress(100, 'Launching Zein Client...');
    await launchMinecraft({
      versionData, baseDir, gameDir,
      ramMB: cfg.ramMB || 2048, javaPath: cfg.javaPath || 'java',
      playerName: cfg.playerName || 'ZeinPlayer', uuid: cfg.uuid || '00000000-0000-0000-0000-000000000000',
      accessToken: cfg.accessToken || '0', onLog: sendLog
    });
    return { ok: true };
  } catch (e) {
    sendLog(`[ERROR] ${e.message}`);
    sendProgress(0, 'Failed');
    return { ok: false, error: e.message };
  }
});
