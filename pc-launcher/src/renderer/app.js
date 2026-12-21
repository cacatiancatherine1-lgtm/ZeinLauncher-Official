const DEFAULT_PROFILES = [
  { id: 'zein_1211', name: 'Zein PvP', mcVersion: '1.21.1', loader: 'Fabric', preset: 'Competitive', icon: '⚔' },
  { id: 'zein_12111', name: 'Zein Optimized', mcVersion: '1.21.11', loader: 'Fabric', preset: 'Balanced', icon: '⚡' },
  { id: 'zein_263', name: 'Zein 26.3', mcVersion: '26.3', loader: 'Fabric', preset: 'Low-End', icon: '❄' },
  { id: 'zein_van', name: 'Clean Vanilla', mcVersion: '1.21.1', loader: 'Vanilla', preset: 'Balanced', icon: '🛡' }
];

const state = {
  profiles: JSON.parse(localStorage.getItem('z_profs') || JSON.stringify(DEFAULT_PROFILES)),
  activeProfId: localStorage.getItem('z_prof_id') || 'zein_1211',
  editingProfId: localStorage.getItem('z_prof_id') || 'zein_1211',
  accounts: JSON.parse(localStorage.getItem('z_accs') || '[{"id":"acc_1","name":"ZeinPlayer","provider":"offline","uuid":"00000000-0000-0000-0000-000000000000","token":"0","skin":"Classic"}]'),
  activeAccId: localStorage.getItem('z_acc_id') || 'acc_1',
  ramMb: Number(localStorage.getItem('z_ram') || '2048'),
  javaPath: localStorage.getItem('z_java') || 'java',
  accent: localStorage.getItem('z_accent') || 'Cyan',
  msClientId: localStorage.getItem('z_ms_cid') || '',
  modsSubMode: 'browse',
  modType: 'mod',
  versions: []
};

const HUD_DEFS = [
  { key: 'fps', title: 'FPS Counter', desc: 'Real-time framerate', def: true },
  { key: 'cps', title: 'CPS Counter', desc: 'LMB & RMB click speed', def: true },
  { key: 'xyz', title: 'Coordinates', desc: 'X Y Z position HUD', def: true },
  { key: 'ping', title: 'Server & Ping', desc: 'Active server display', def: true },
  { key: 'armor', title: 'Armor Status', desc: 'Equipped gear icons', def: true },
  { key: 'sprint', title: 'ToggleSprint', desc: 'Auto-sprint movement', def: true },
  { key: 'keystrokes', title: 'Keystrokes', desc: 'WASD live overlay', def: true },
  { key: 'fullbright', title: 'Fullbright', desc: 'Max cave brightness', def: false }
];

document.getElementById('minBtn').onclick = () => window.zeinAPI.windowControl('minimize');
document.getElementById('maxBtn').onclick = () => window.zeinAPI.windowControl('maximize');
document.getElementById('closeBtn').onclick = () => window.zeinAPI.windowControl('close');

function activeProfile() { return state.profiles.find((p) => p.id === state.activeProfId) || state.profiles[0]; }
function activeAccount() { return state.accounts.find((a) => a.id === state.activeAccId) || state.accounts[0]; }
function saveProfiles() { localStorage.setItem('z_profs', JSON.stringify(state.profiles)); localStorage.setItem('z_prof_id', state.activeProfId); }
function saveAccounts() { localStorage.setItem('z_accs', JSON.stringify(state.accounts)); localStorage.setItem('z_acc_id', state.activeAccId); }

function drawBg() {
  const c = document.getElementById('bgCanvas');
  c.width = window.innerWidth; c.height = window.innerHeight;
  const ctx = c.getContext('2d'), w = c.width, h = c.height;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#0a1628'); sky.addColorStop(0.5, '#163450'); sky.addColorStop(1, '#3b7a7a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const hills = [0.56, 0.50, 0.44, 0.48, 0.54, 0.42, 0.38, 0.45, 0.52, 0.40, 0.48];
  const sw = w / hills.length; ctx.fillStyle = '#1a3548';
  hills.forEach((r, i) => ctx.fillRect(i * sw, h * r, sw + 1, h));
  ctx.fillStyle = '#15332a'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.fillStyle = '#1d6f7a'; ctx.fillRect(w * 0.44, h * 0.62, w * 0.12, h * 0.38);
  const vig = ctx.createLinearGradient(0, h * 0.48, 0, h);
  vig.addColorStop(0, 'rgba(5,8,15,0)'); vig.addColorStop(1, 'rgba(5,8,15,0.85)');
  ctx.fillStyle = vig; ctx.fillRect(0, h * 0.48, w, h * 0.52);
}
window.onresize = drawBg; drawBg();

async function drawRealSkin(acc) {
  const dataUrl = await window.zeinAPI.getSkinDataUrl(acc.id);
  const sc = document.getElementById('skinCanvas').getContext('2d');
  const av = document.getElementById('miniAvatar').getContext('2d');
  sc.imageSmoothingEnabled = false; av.imageSmoothingEnabled = false;
  sc.clearRect(0, 0, 128, 170); av.clearRect(0, 0, 24, 24);
  if (dataUrl) {
    const img = new Image();
    img.onload = () => {
      const cx = 64, px = 4, top = 12;
      sc.drawImage(img, 8, 8, 8, 8, cx - px * 4, top, px * 8, px * 8);
      sc.drawImage(img, 40, 8, 8, 8, cx - px * 4.2, top - 1, px * 8.4, px * 8.4);
      sc.drawImage(img, 20, 20, 8, 12, cx - px * 4, top + px * 8, px * 8, px * 12);
      sc.drawImage(img, 44, 20, 4, 12, cx - px * 8, top + px * 8, px * 4, px * 12);
      sc.drawImage(img, 36, 52, 4, 12, cx + px * 4, top + px * 8, px * 4, px * 12);
      sc.drawImage(img, 4, 20, 4, 12, cx - px * 4, top + px * 20, px * 4, px * 12);
      sc.drawImage(img, 20, 52, 4, 12, cx, top + px * 20, px * 4, px * 12);
      av.drawImage(img, 8, 8, 8, 8, 0, 0, 24, 24);
      av.drawImage(img, 40, 8, 8, 8, 0, 0, 24, 24);
    };
    img.src = dataUrl;
    return;
  }
  const cx = 64, u = 9, sy = 14;
  sc.fillStyle = '#333c9c'; sc.fillRect(cx - u * 2, sy + u * 9.3, u * 1.9, u * 5); sc.fillRect(cx + u * 0.1, sy + u * 9.3, u * 1.9, u * 5);
  sc.fillStyle = '#00afaf'; sc.fillRect(cx - u * 2.1, sy + u * 4.2, u * 4.2, u * 5.1);
  sc.fillRect(cx - u * 3.5, sy + u * 4.2, u * 1.3, u * 2); sc.fillRect(cx + u * 2.2, sy + u * 4.2, u * 1.3, u * 2);
  sc.fillStyle = '#c89572'; sc.fillRect(cx - u * 3.5, sy + u * 6.2, u * 1.3, u * 3.2); sc.fillRect(cx + u * 2.2, sy + u * 6.2, u * 1.3, u * 3.2);
  sc.fillRect(cx - u * 2.1, sy, u * 4.2, u * 4.1);
  sc.fillStyle = '#3b2618'; sc.fillRect(cx - u * 2.1, sy, u * 4.2, u * 1.1);
  sc.fillStyle = '#fff'; sc.fillRect(cx - u * 1.5, sy + u * 2, u * 0.5, u * 0.5); sc.fillRect(cx + u, sy + u * 2, u * 0.5, u * 0.5);
  sc.fillStyle = '#4a43a6'; sc.fillRect(cx - u, sy + u * 2, u * 0.5, u * 0.5); sc.fillRect(cx + u * 0.5, sy + u * 2, u * 0.5, u * 0.5);
  av.fillStyle = '#c89572'; av.fillRect(0, 0, 24, 24); av.fillStyle = '#3b2618'; av.fillRect(0, 0, 24, 7);
  av.fillStyle = '#4a43a6'; av.fillRect(5, 11, 4, 4); av.fillRect(15, 11, 4, 4);
}

async function refreshHomeUI() {
  const acc = activeAccount(), prof = activeProfile();
  const pTag = acc.provider === 'elyby' ? 'Ely.by' : acc.provider === 'microsoft' ? 'MS' : 'Offline';
  document.getElementById('topPlayerName').textContent = `${acc.name} (${pTag}) ▾`;
  await drawRealSkin(acc);
  document.getElementById('instanceTitle').textContent = prof.name;
  let modCnt = 0;
  try { modCnt = (await window.zeinAPI.listInstalled(prof.id, 'mod')).length; } catch {}
  document.getElementById('instanceMeta').textContent = `${prof.mcVersion} | ${prof.loader} | Java 21 | ${modCnt} mods`;
  document.getElementById('instanceRam').textContent = `● ${(state.ramMb / 1024).toFixed(1)} GB RAM • ${prof.preset}`;
  const grads = {
    Cyan: 'linear-gradient(90deg,#06b6d4,#10b981)', Coral: 'linear-gradient(90deg,#f43f5e,#e11d48)',
    Emerald: 'linear-gradient(90deg,#10b981,#059669)', Gold: 'linear-gradient(90deg,#f59e0b,#d97706)'
  };
  document.getElementById('playBtn').style.background = grads[state.accent] || grads.Cyan;
}

const overlayHost = document.getElementById('overlayHost');
function openPanel(key, title) {
  document.getElementById('overlayTitle').textContent = title;
  document.querySelectorAll('.panel-pane').forEach((p) => p.classList.toggle('hidden', p.id !== `panel-${key}`));
  overlayHost.classList.remove('hidden');
  document.querySelectorAll('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.panel === key));
  if (key === 'mods') refreshMods();
  if (key === 'profiles') renderProfiles();
  if (key === 'accounts') renderAccounts();
  if (key === 'hud') renderHud();
}
function closePanel() {
  overlayHost.classList.add('hidden');
  document.querySelectorAll('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.panel === 'home'));
  refreshHomeUI();
}

document.querySelectorAll('.dock-btn').forEach((b) => (b.onclick = () => (b.dataset.panel === 'home' ? closePanel() : openPanel(b.dataset.panel, b.querySelector('small').textContent))));
document.getElementById('closePanelBtn').onclick = closePanel;
document.getElementById('accPillBtn').onclick = () => openPanel('accounts', 'Accounts & Skins');
document.getElementById('skinCanvas').onclick = () => openPanel('accounts', 'Accounts & Skins');
document.getElementById('hudBtn').onclick = () => openPanel('hud', 'Zein PvP HUD Studio');
document.getElementById('importBtn').onclick = () => openPanel('import', 'Import Hub & Console');
document.getElementById('pickVerBtn').onclick = () => openPanel('profiles', 'Play & Profiles');
document.getElementById('editInstBtn').onclick = () => openPanel('profiles', 'Play & Profiles');

async function refreshMods() {
  const prof = activeProfile();
  const el = document.getElementById('modsList');
  if (state.modsSubMode === 'installed') {
    const files = await window.zeinAPI.listInstalled(prof.id, state.modType);
    el.innerHTML = files.length ? '' : `<p class="muted">No installed ${state.modType} files yet.</p>`;
    files.forEach((f) => {
      const r = document.createElement('div'); r.className = 'item-row';
      const locked = /^zeinclient.*\.jar(\.disabled)?$/i.test(f.name);
      r.innerHTML = `<div><strong>${f.name}</strong><p>${f.sizeKB} KB</p></div>${locked ? '<button class="ghost-btn" disabled style="opacity:0.65;cursor:not-allowed">Locked</button>' : '<button class="danger-btn">Delete</button>'}`;
      if (!locked) r.querySelector('button').onclick = async () => { await window.zeinAPI.deleteInstalled(prof.id, state.modType, f.name); refreshMods(); };
      el.appendChild(r);
    });
    return;
  }
  el.innerHTML = '<p class="muted">Searching Modrinth...</p>';
  const hits = await window.zeinAPI.searchModrinth(document.getElementById('modSearchInput').value.trim(), state.modType, prof.mcVersion);
  el.innerHTML = '';
  hits.forEach((h) => {
    const r = document.createElement('div'); r.className = 'item-row';
    r.innerHTML = `<div><strong>${h.title}</strong> <small class="muted">by ${h.author}</small><p>${h.desc}</p></div><button class="accent-btn">Install</button>`;
    const btn = r.querySelector('button');
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = '...';
      try { await window.zeinAPI.installModrinth(prof.id, h.id, state.modType, prof.mcVersion); btn.textContent = 'Installed'; }
      catch { btn.textContent = 'Retry'; btn.disabled = false; }
    };
    el.appendChild(r);
  });
}
document.getElementById('tabBrowse').onclick = () => { state.modsSubMode = 'browse'; refreshMods(); };
document.getElementById('tabInstalled').onclick = () => { state.modsSubMode = 'installed'; refreshMods(); };
document.querySelectorAll('.mod-type').forEach((b) => (b.onclick = () => { state.modType = b.dataset.type; refreshMods(); }));
document.getElementById('modSearchBtn').onclick = () => { state.modsSubMode = 'browse'; refreshMods(); };

let draftLoader = 'Fabric', draftPreset = 'Balanced', draftIcon = '⚡';
function renderProfiles() {
  const row = document.getElementById('profileCardsRow'); row.innerHTML = '';
  state.profiles.forEach((p) => {
    const c = document.createElement('div');
    c.className = `prof-card ${p.id === state.editingProfId ? 'editing' : ''}`;
    const isAct = p.id === state.activeProfId;
    c.innerHTML = `<strong>${p.icon} ${p.name}</strong><small class="muted">${p.mcVersion} • ${p.loader} • ${p.preset}</small>
      <div class="row-actions"><button class="${isAct ? 'accent-btn' : 'ghost-btn'}">${isAct ? '▶ Play' : 'Select'}</button>${state.profiles.length > 1 ? '<button class="danger-btn">✕</button>' : ''}</div>`;
    c.onclick = () => { state.editingProfId = p.id; renderProfiles(); };
    c.querySelectorAll('button')[0].onclick = (ev) => {
      ev.stopPropagation(); state.activeProfId = p.id; state.editingProfId = p.id; saveProfiles();
      if (isAct) startLaunch(); else { renderProfiles(); refreshHomeUI(); }
    };
    const del = c.querySelector('.danger-btn');
    if (del) del.onclick = (ev) => {
      ev.stopPropagation(); state.profiles = state.profiles.filter((x) => x.id !== p.id);
      if (state.activeProfId === p.id) state.activeProfId = state.profiles[0].id;
      state.editingProfId = state.activeProfId; saveProfiles(); renderProfiles(); refreshHomeUI();
    };
    row.appendChild(c);
  });
  const cur = state.profiles.find((p) => p.id === state.editingProfId) || state.profiles[0];
  document.getElementById('cfgHeader').textContent = `Configure: ${cur.name}`;
  document.getElementById('cfgName').value = cur.name;
  document.getElementById('cfgVersion').value = cur.mcVersion;
  draftLoader = cur.loader; draftPreset = cur.preset; draftIcon = cur.icon;
  syncCfgButtons();
}
function syncCfgButtons() {
  document.getElementById('cfgFabric').className = draftLoader === 'Fabric' ? 'accent-btn' : 'ghost-btn';
  document.getElementById('cfgVanilla').className = draftLoader === 'Vanilla' ? 'accent-btn' : 'ghost-btn';
  document.querySelectorAll('.preset-btn').forEach((b) => (b.className = b.dataset.preset === draftPreset ? 'accent-btn preset-btn' : 'ghost-btn preset-btn'));
  document.querySelectorAll('.icon-btn').forEach((b) => (b.className = b.dataset.icon === draftIcon ? 'accent-btn icon-btn' : 'ghost-btn icon-btn'));
}
document.getElementById('cfgFabric').onclick = () => { draftLoader = 'Fabric'; syncCfgButtons(); };
document.getElementById('cfgVanilla').onclick = () => { draftLoader = 'Vanilla'; syncCfgButtons(); };
document.querySelectorAll('.preset-btn').forEach((b) => (b.onclick = () => { draftPreset = b.dataset.preset; syncCfgButtons(); }));
document.querySelectorAll('.icon-btn').forEach((b) => (b.onclick = () => { draftIcon = b.dataset.icon; syncCfgButtons(); }));
function saveCfgDraft() {
  const cur = state.profiles.find((p) => p.id === state.editingProfId);
  if (cur) {
    cur.name = document.getElementById('cfgName').value.trim() || cur.name;
    cur.mcVersion = document.getElementById('cfgVersion').value || cur.mcVersion;
    cur.loader = draftLoader; cur.preset = draftPreset; cur.icon = draftIcon;
    saveProfiles(); refreshHomeUI(); renderProfiles();
  }
}
document.getElementById('saveProfileBtn').onclick = saveCfgDraft;
document.getElementById('launchProfileBtn').onclick = () => { saveCfgDraft(); state.activeProfId = state.editingProfId; saveProfiles(); startLaunch(); };
document.getElementById('newProfileBtn').onclick = () => {
  const p = { id: `prof_${Date.now()}`, name: 'Zein Custom', mcVersion: '1.21.1', loader: 'Fabric', preset: 'Balanced', icon: '★' };
  state.profiles.push(p); state.activeProfId = p.id; state.editingProfId = p.id; saveProfiles(); renderProfiles(); refreshHomeUI();
};

function renderAccounts() {
  const el = document.getElementById('accountsList'); el.innerHTML = '';
  state.accounts.forEach((a) => {
    const act = a.id === state.activeAccId;
    const r = document.createElement('div'); r.className = 'item-row';
    r.innerHTML = `<div><strong>${a.name}</strong><p>${a.provider}</p></div><div class="row-actions"><button class="${act ? 'accent-btn' : 'ghost-btn'}">${act ? '✓ Active' : 'Use'}</button>${state.accounts.length > 1 ? '<button class="danger-btn">✕</button>' : ''}</div>`;
    r.querySelectorAll('button')[0].onclick = () => { state.activeAccId = a.id; saveAccounts(); renderAccounts(); refreshHomeUI(); };
    const del = r.querySelector('.danger-btn');
    if (del) del.onclick = () => {
      state.accounts = state.accounts.filter((x) => x.id !== a.id);
      if (state.activeAccId === a.id) state.activeAccId = state.accounts[0].id;
      saveAccounts(); renderAccounts(); refreshHomeUI();
    };
    el.appendChild(r);
  });
}
document.querySelectorAll('.auth-tab').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.auth-pane').forEach((p) => p.classList.toggle('hidden', p.id !== `auth-${b.dataset.auth}`));
    document.querySelectorAll('.auth-tab').forEach((x) => (x.className = x === b ? 'accent-btn auth-tab' : 'ghost-btn auth-tab'));
  };
});
document.getElementById('addOffBtn').onclick = () => {
  const n = document.getElementById('offUser').value.trim();
  if (n.length < 3 || n.length > 16) return alert('Username must be 3-16 chars');
  const acc = { id: `off_${Date.now()}`, name: n, provider: 'offline', uuid: '00000000-0000-0000-0000-000000000000', token: '0', skin: 'Classic' };
  state.accounts.push(acc); state.activeAccId = acc.id; saveAccounts(); renderAccounts(); refreshHomeUI();
};
document.getElementById('addElyBtn').onclick = async () => {
  try {
    const acc = await window.zeinAPI.authElyBy(document.getElementById('elyUser').value, document.getElementById('elyPass').value, document.getElementById('ely2fa').value);
    state.accounts.push(acc); state.activeAccId = acc.id; saveAccounts(); renderAccounts(); refreshHomeUI();
  } catch (e) { alert(e.message); }
};
document.getElementById('msClientId').value = state.msClientId;
document.getElementById('addMsBtn').onclick = async () => {
  const cid = document.getElementById('msClientId').value.trim();
  localStorage.setItem('z_ms_cid', cid);
  try {
    const dc = await window.zeinAPI.authMsDeviceCode(cid);
    document.getElementById('msStatus').textContent = `Enter code ${dc.user_code} at ${dc.verification_uri}`;
    window.open(dc.verification_uri);
    const acc = await window.zeinAPI.authMsPoll(cid, dc.device_code, dc.interval, `ms_${Date.now()}`);
    state.accounts.push(acc); state.activeAccId = acc.id; saveAccounts(); renderAccounts(); refreshHomeUI();
    document.getElementById('msStatus').textContent = `Signed in as ${acc.name}!`;
  } catch (e) { document.getElementById('msStatus').textContent = e.message; }
};
document.getElementById('uploadSkinBtn').onclick = async () => {
  if (await window.zeinAPI.pickSkinPng(activeAccount().id)) refreshHomeUI();
};

function renderHud() {
  const el = document.getElementById('hudList'); el.innerHTML = '';
  HUD_DEFS.forEach((m) => {
    const on = (localStorage.getItem('hud_' + m.key) ?? String(m.def)) === 'true';
    const r = document.createElement('div'); r.className = 'item-row';
    r.innerHTML = `<div><strong>${m.title}</strong><p>${m.desc}</p></div><input type="checkbox" ${on ? 'checked' : ''}/>`;
    r.querySelector('input').onchange = (e) => localStorage.setItem('hud_' + m.key, e.target.checked);
    el.appendChild(r);
  });
}

document.querySelectorAll('.imp-btn').forEach((b) => {
  b.onclick = async () => {
    const fn = await window.zeinAPI.importFile(activeProfile().id, b.dataset.type);
    if (fn) document.getElementById('consoleBox').textContent += `[IMPORT] Saved ${fn}\n`;
  };
});

document.getElementById('ramSlider').value = state.ramMb;
document.getElementById('ramLabel').textContent = `Allocated RAM: ${(state.ramMb / 1024).toFixed(1)} GB (${state.ramMb} MB)`;
document.getElementById('ramSlider').oninput = (e) => {
  state.ramMb = Number(e.target.value); localStorage.setItem('z_ram', state.ramMb);
  document.getElementById('ramLabel').textContent = `Allocated RAM: ${(state.ramMb / 1024).toFixed(1)} GB (${state.ramMb} MB)`;
  refreshHomeUI();
};
document.getElementById('javaPathInput').value = state.javaPath;
document.getElementById('javaPathInput').onchange = (e) => { state.javaPath = e.target.value; localStorage.setItem('z_java', state.javaPath); };
document.querySelectorAll('.theme-btn').forEach((b) => (b.onclick = () => {
  state.accent = b.dataset.theme; localStorage.setItem('z_accent', state.accent); refreshHomeUI();
}));

window.zeinAPI.onLog((m) => {
  document.getElementById('consoleBox').textContent += `${m}\n`;
  document.getElementById('modalLog').textContent += `${m}\n`;
});
window.zeinAPI.onProgress(({ percent, status }) => {
  document.getElementById('modalFill').style.width = `${percent}%`;
  document.getElementById('modalPct').textContent = `${percent}%`;
  document.getElementById('modalStatus').textContent = status;
});

document.getElementById('toggleLogBtn').onclick = () => document.getElementById('modalLog').classList.toggle('hidden');
document.getElementById('closeModalBtn').onclick = () => document.getElementById('launchModal').classList.add('hidden');

async function startLaunch() {
  closePanel();
  const prof = activeProfile(), acc = activeAccount();
  const hudConfig = {};
  HUD_DEFS.forEach((m) => (hudConfig[m.key] = (localStorage.getItem('hud_' + m.key) ?? String(m.def)) === 'true'));
  document.getElementById('modalLog').textContent = '';
  document.getElementById('modalSub').textContent = `${prof.name} • ${prof.mcVersion} (${prof.loader}) • ${acc.name}`;
  document.getElementById('launchModal').classList.remove('hidden');
  await window.zeinAPI.launchGame({
    profileId: prof.id, versionId: prof.mcVersion, loader: prof.loader,
    ramMB: state.ramMb, javaPath: state.javaPath,
    playerName: acc.name, uuid: acc.uuid, accessToken: acc.token, hudConfig
  });
}
document.getElementById('playBtn').onclick = startLaunch;

(async () => {
  try {
    state.versions = await window.zeinAPI.getVersions();
    const sel = document.getElementById('cfgVersion');
    state.versions.forEach((v) => {
      const o = document.createElement('option'); o.value = v.id; o.textContent = v.id; sel.appendChild(o);
    });
  } catch {}
  refreshHomeUI();
})();
