const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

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

function resolveJavaBinary(configured) {
  if (configured && configured !== 'java') return configured;
  if (process.platform === 'win32') {
    const roots = [
      'C:\\Program Files\\Eclipse Adoptium',
      'C:\\Program Files\\Microsoft',
      'C:\\Program Files\\Java',
      'C:\\Program Files\\Zulu'
    ];
    for (const root of roots) {
      try {
        if (!fs.existsSync(root)) continue;
        const dirs = fs.readdirSync(root).sort().reverse();
        for (const d of dirs) {
          const cand = path.join(root, d, 'bin', 'java.exe');
          if (fs.existsSync(cand)) return cand;
        }
      } catch {}
    }
  }
  return 'java';
}

async function launchMinecraft({ versionData, baseDir, gameDir, ramMB, javaPath, playerName, uuid, accessToken, onLog }) {
  const sep = process.platform === 'win32' ? ';' : ':';
  const shared = path.join(baseDir, 'shared');
  const versionId = versionData.id;
  const fabric = versionData._fabricProfile;
  const resolvedJava = resolveJavaBinary(javaPath);

  const cpMap = new Map();
  if (fabric?._resolvedLibs) {
    for (const fl of fabric._resolvedLibs) cpMap.set(fl.name.split(':').slice(0, 2).join(':'), fl.dest);
  }
  for (const lib of versionData.libraries) {
    if (!isRuleAllowed(lib.rules) || !lib.downloads?.artifact) continue;
    const ga = lib.name ? lib.name.split(':').slice(0, 2).join(':') : lib.downloads.artifact.path;
    if (!cpMap.has(ga)) cpMap.set(ga, path.join(shared, 'libraries', lib.downloads.artifact.path));
  }

  const cp = Array.from(cpMap.values());
  cp.push(path.join(shared, 'versions', versionId, `${versionId}.jar`));

  const xms = Math.min(512, Math.max(256, Math.floor(ramMB / 2)));
  const heapRegion = ramMB >= 4096 ? '32M' : '16M';

  const args = [
    `-Xms${xms}M`, `-Xmx${ramMB}M`,
    '-XX:+UnlockExperimentalVMOptions',
    '-XX:+UseG1GC',
    '-XX:G1NewSizePercent=20',
    '-XX:G1ReservePercent=20',
    '-XX:MaxGCPauseMillis=35',
    `-XX:G1HeapRegionSize=${heapRegion}`,
    `-Djava.library.path=${path.join(shared, 'versions', versionId, 'natives')}`,
    '-cp', cp.join(sep), fabric?.mainClass || versionData.mainClass,
    '--username', playerName, '--version', `ZeinClient-${versionId}`,
    '--gameDir', gameDir, '--assetsDir', path.join(shared, 'assets'),
    '--assetIndex', versionData.assetIndex.id,
    '--uuid', uuid, '--accessToken', accessToken,
    '--userType', 'msa', '--versionType', 'ZeinClient'
  ];

  onLog(`[ZEIN] Starting with Java: ${resolvedJava} (RAM: ${ramMB}MB, G1GC)`);
  const proc = spawn(resolvedJava, args, { cwd: gameDir });
  proc.on('error', (err) => onLog(`[ERROR] Java launch failed (${resolvedJava}): ${err.message}. Install Java 21 or set Java Path in Settings.`));
  proc.stdout.on('data', (d) => onLog(d.toString().trim()));
  proc.stderr.on('data', (d) => onLog(`[MC] ${d.toString().trim()}`));
  proc.on('close', (code) => onLog(`[ZEIN] Game exited (${code})`));
}

module.exports = { launchMinecraft };
