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

function pickZeinClientJar(v, l) {
  if (l !== "Fabric") return null;
  v = String(v || "");
  if (v === "1.21" || v === "1.21.1") return "ZeinClient-1.21.1.jar";
  if (v === "1.21.2" || v === "1.21.3") return "ZeinClient-1.21.3.jar";
  if (v === "1.21.4") return "ZeinClient-1.21.4.jar";
  if (v === "1.21.5") return "ZeinClient-1.21.5.jar";
  if (v === "1.21.6" || v === "1.21.7" || v === "1.21.8") return "ZeinClient-1.21.8.jar";
  if (v === "1.21.9" || v === "1.21.10") return "ZeinClient-1.21.10.jar";
  if (v === "1.21.11") return "ZeinClient-1.21.11.jar";
  if (v === "26.1" || v === "26.1.1" || v === "26.1.2") return "ZeinClient-26.1.2.jar";
  if (v === "26.2" || v.startsWith("26.2.")) return "ZeinClient-26.2.jar";
  if (v === "26.3" || v.startsWith("26.3.")) return "ZeinClient-26.3.jar";
  if (v === "26.4" || v.startsWith("26.4.")) return "ZeinClient-26.4.1.jar";
  return null;
}
async function ensureZeinClientOnly(gameDir, versionId = "1.21.1", loaderType = "Fabric") {
  const modsDir = path.join(gameDir, "mods"), jarName = pickZeinClientJar(versionId, loaderType);
  if (!jarName) {
    try { for (const f of await fs.readdir(modsDir)) if (/^zeinclient/i.test(f)) await fs.unlink(path.join(modsDir, f)); } catch {}
    return null;
  }
  await fs.mkdir(modsDir, { recursive: true });
  try { for (const f of await fs.readdir(modsDir)) if (/^zeinclient/i.test(f) && f !== jarName) await fs.unlink(path.join(modsDir, f)); } catch {}
  const dest = path.join(modsDir, jarName);
  for (const src of [path.join(process.resourcesPath || "", "assets", "zeinclient", jarName), path.join(__dirname, "../../assets/zeinclient", jarName)]) {
    try { const ss = await fs.stat(src); let same = false; try { same = (await fs.stat(dest)).size === ss.size; } catch {}; if (!same) await fs.copyFile(src, dest); return jarName; } catch {}
  }
  return null;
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

  const syncedJar = await ensureZeinClientOnly(gameDir, versionId, loaderType);
  if (syncedJar) onLog(`[ZEIN] Auto-installed ${syncedJar}`);
  else if (loaderType === 'Fabric') onLog(`[ZEIN] ZeinClient skipped (unsupported version ${versionId})`);
  let fabricProfile = null;
  if (loaderType === 'Fabric') {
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
