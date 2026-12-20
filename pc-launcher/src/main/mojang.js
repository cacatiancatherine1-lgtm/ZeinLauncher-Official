const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const RESOURCES_URL = 'https://resources.download.minecraft.net';

function getOsName() {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin') return 'osx';
  return 'linux';
}

function isRuleAllowed(rules) {
  if (!rules || rules.length === 0) return true;
  const osName = getOsName();
  let allowed = false;
  for (const r of rules) if (!r.os || r.os.name === osName) allowed = r.action === 'allow';
  return allowed;
}

function folderForType(gameDir, type) {
  if (type === 'resourcepack') return path.join(gameDir, 'resourcepacks');
  if (type === 'shader') return path.join(gameDir, 'shaderpacks');
  return path.join(gameDir, 'mods');
}

function mavenToPath(name) {
  const [group, artifact, version] = name.split(':');
  return `${group.replace(/\./g, '/')}/${artifact}/${version}/${artifact}-${version}.jar`;
}

async function sha1Matches(filePath, expected) {
  try { return crypto.createHash('sha1').update(await fs.readFile(filePath)).digest('hex') === expected; } catch { return false; }
}

async function downloadFile(url, destPath, expectedSha1 = null) {
  if (expectedSha1 && (await sha1Matches(destPath, expectedSha1))) return;
  if (!expectedSha1) { try { await fs.access(destPath); return; } catch {} }
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': 'ZeinLauncher/1.0' } });
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  await fs.writeFile(destPath, Buffer.from(await res.arrayBuffer()));
}

async function runPool(items, concurrency, worker) {
  let i = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => { while (i < items.length) await worker(items[i++]); }));
}

async function getReleaseVersions() {
  const data = await (await fetch(MANIFEST_URL)).json();
  return data.versions.filter((v) => v.type === 'release').slice(0, 30).map((v) => ({ id: v.id, url: v.url }));
}

async function ensureZeinClientOnly(gameDir, versionId = '1.21.1', loaderType = 'Fabric') {
  if (versionId !== '1.21.1' || loaderType !== 'Fabric') return false;
  const modsDir = path.join(gameDir, 'mods');
  await fs.mkdir(modsDir, { recursive: true });
  for (const src of [path.join(process.resourcesPath || '', 'assets', 'ZeinClient.jar'), path.join(__dirname, '../../assets/ZeinClient.jar')]) {
    try { await fs.access(src); await fs.copyFile(src, path.join(modsDir, 'ZeinClient.jar')); return true; } catch {}
  }
  return false;
}

async function prepareVersionFiles(versionId, baseDir, gameDir, loaderType, onLog, onProgress) {
  const shared = path.join(baseDir, 'shared');
  onProgress(5, 'Fetching Mojang manifest...');
  const manifest = await (await fetch(MANIFEST_URL)).json();
  const entry = manifest.versions.find((v) => v.id === versionId);
  if (!entry) throw new Error(`Version ${versionId} not found.`);

  const vJsonPath = path.join(shared, 'versions', versionId, `${versionId}.json`);
  await downloadFile(entry.url, vJsonPath, entry.sha1);
  const versionData = JSON.parse(await fs.readFile(vJsonPath, 'utf-8'));

  onProgress(15, `Downloading ${versionId}.jar...`);
  await downloadFile(versionData.downloads.client.url, path.join(shared, 'versions', versionId, `${versionId}.jar`), versionData.downloads.client.sha1);

  const libTasks = versionData.libraries
    .filter((l) => isRuleAllowed(l.rules) && l.downloads?.artifact)
    .map((l) => ({ url: l.downloads.artifact.url, sha1: l.downloads.artifact.sha1, dest: path.join(shared, 'libraries', l.downloads.artifact.path) }));

  let doneLibs = 0;
  const totalLibs = Math.max(libTasks.length, 1);
  await runPool(libTasks, 8, async (t) => {
    await downloadFile(t.url, t.dest, t.sha1);
    doneLibs++;
    onProgress(20 + Math.floor((doneLibs / totalLibs) * 30), `Libraries (${doneLibs}/${libTasks.length})`);
  });

  let fabricProfile = null;
  if (loaderType === 'Fabric') {
    if (await ensureZeinClientOnly(gameDir, versionId, loaderType)) {
      onLog('[ZEIN] Auto-installed ZeinClient.jar');
    } else if (versionId !== '1.21.1') {
      onLog(`[ZEIN] ZeinClient.jar skipped (built for Fabric 1.21.1, selected ${versionId})`);
    }
    try {
      onProgress(52, 'Installing Fabric Loader...');
      const loaders = await (await fetch(`https://meta.fabricmc.net/v2/versions/loader/${versionId}`)).json();
      if (loaders.length > 0) {
        const lVer = loaders[0].loader.version;
        fabricProfile = await (await fetch(`https://meta.fabricmc.net/v2/versions/loader/${versionId}/${lVer}/profile/json`)).json();
        const fabLibs = (fabricProfile.libraries || []).map((l) => {
          const rel = mavenToPath(l.name);
          const base = (l.url || 'https://libraries.minecraft.net/').replace(/\/?$/, '/');
          return { url: base + rel, dest: path.join(shared, 'libraries', rel), name: l.name };
        });
        await runPool(fabLibs, 6, (t) => downloadFile(t.url, t.dest));
        fabricProfile._resolvedLibs = fabLibs;
        onLog(`[FABRIC] Loader ${lVer} ready.`);
      }
      const modsDir = path.join(gameDir, 'mods');
      await fs.mkdir(modsDir, { recursive: true });
      const existing = await fs.readdir(modsDir);
      if (!existing.some((f) => f.toLowerCase().startsWith('fabric-api'))) {
        const apiUrl = `https://api.modrinth.com/v2/project/P7dR8mSH/version?loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(`["${versionId}"]`)}`;
        const arr = await (await fetch(apiUrl, { headers: { 'User-Agent': 'ZeinLauncher/1.0' } })).json();
        if (arr.length > 0 && arr[0].files?.length > 0) {
          await downloadFile(arr[0].files[0].url, path.join(modsDir, arr[0].files[0].filename));
          onLog(`[FABRIC] Auto-installed ${arr[0].files[0].filename}`);
        }
      }
    } catch (e) { onLog(`[WARN] Fabric skip: ${e.message}`); }
  }

  const idx = versionData.assetIndex;
  const idxPath = path.join(shared, 'assets', 'indexes', `${idx.id}.json`);
  await downloadFile(idx.url, idxPath, idx.sha1);
  const objects = Object.values(JSON.parse(await fs.readFile(idxPath, 'utf-8')).objects);
  let doneAssets = 0;
  const totalAssets = Math.max(objects.length, 1);
  await runPool(objects, 12, async (obj) => {
    const p = obj.hash.substring(0, 2);
    await downloadFile(`${RESOURCES_URL}/${p}/${obj.hash}`, path.join(shared, 'assets', 'objects', p, obj.hash), obj.hash);
    doneAssets++;
    if (doneAssets % 50 === 0 || doneAssets === objects.length) onProgress(60 + Math.floor((doneAssets / totalAssets) * 35), `Assets (${doneAssets}/${objects.length})`);
  });

  versionData._fabricProfile = fabricProfile;
  return versionData;
}

module.exports = { getReleaseVersions, prepareVersionFiles, ensureZeinClientOnly, folderForType };
