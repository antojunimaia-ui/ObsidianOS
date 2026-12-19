export const binaryExes: [string, string, string, string][] = [
  [
    'C:\\ObsidianOS\\System32\\bootmgr.obx',
    'bootmgr.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.addBootLog('BootMgr: Initializing boot flow...');
var pt = kernel.getPartitionTable();
var bc = kernel.getBootConfig();
if (pt) {
  OS.addBootLog('BootMgr: Disk scheme: ' + pt.scheme + ' (' + pt.diskLabel + ')');
  pt.partitions.forEach(function(p) {
    if (p.driveLetter) OS.addBootLog('BootMgr: Partition ' + p.index + ': ' + p.driveLetter + ': [' + p.type + '] ' + p.sizeMB + 'MB "' + p.label + '"');
  });
}
if (bc) {
  OS.addBootLog('BootMgr: Boot scheme: ' + bc.scheme + ' | Default: ' + bc.defaultEntry + ' | Timeout: ' + bc.timeout + 's');
  var defaultEntry = bc.entries.find(function(e) { return e.id === bc.defaultEntry; });
  if (defaultEntry) OS.addBootLog('BootMgr: Loading -> ' + defaultEntry.label);
}
var bootConfig = OS.readFile('C:\\\\ObsidianOS\\\\System32\\\\boot.ini');
if (!bootConfig) { OS.triggerBSOD({ stopCode: 'BOOT_LOADER_FAILURE', technicalInfo: 'boot.ini missing' }); return; }
var defaultArcMatch = bootConfig.match(/default=(.*)/i);
var arcPath = defaultArcMatch ? defaultArcMatch[1].trim() : '';
OS.addBootLog('BootMgr: ARC Path -> ' + arcPath);
if (!arcPath.includes('partition(1)')) { OS.triggerBSOD({ stopCode: 'INACCESSIBLE_BOOT_DEVICE', technicalInfo: 'Arc Path Partition Fail' }); return; }
var sysRootMatch = arcPath.match(/partition[(]1[)]\\\\(.*)/i);
var sysRoot = (sysRootMatch && sysRootMatch[1]) ? sysRootMatch[1].trim() : 'ObsidianOS';
var files = OS.listFiles('C:');
var actualRoot = files.find(function(f) { return f.toLowerCase() === sysRoot.toLowerCase(); });
if (!actualRoot) { OS.triggerBSOD({ stopCode: 'BOOT_LOADER_FAILURE', technicalInfo: 'System folder not found: ' + sysRoot }); return; }
OS.addBootLog('BootMgr: System Root -> C:\\\\' + actualRoot + ' [OK]');
OS.setBootPhase('KERNEL_INIT');
OS.addBootLog('BootMgr: Loading ntoskrnl.obx...');
var kernelCode = OS.readFile('C:\\\\' + actualRoot + '\\\\System32\\\\ntoskrnl.obx');
if (!kernelCode) { OS.triggerBSOD({ stopCode: 'KERNEL_DATA_INPAGE_ERROR', technicalInfo: 'ntoskrnl.obx missing' }); return; }
OS.allocateMemory(64, 'ntoskrnl.obx');
OS.createProcess('System', 'System Process', '⚙️');
OS.addBootLog('BootMgr: Loading kernel32.dll...');
var k32ok = OS.loadLibrary('C:\\\\ObsidianOS\\\\System32\\\\kernel32.dll');
if (!k32ok) { OS.triggerBSOD({ stopCode: 'KERNEL32_INIT_FAILED', technicalInfo: 'kernel32.dll failed to load', failedComponent: 'kernel32.dll', bugCheckCode: '0x0000007B', parameters: ['kernel32.dll'] }); return; }
OS.allocateMemory(12, 'kernel32.dll');
OS.addBootLog('  ✓ kernel32.dll');
OS.addBootLog('BootMgr: Loading gdi32.dll...');
var gdi32ok = OS.loadLibrary('C:\\\\ObsidianOS\\\\System32\\\\gdi32.dll');
if (!gdi32ok) { OS.triggerBSOD({ stopCode: 'GDI32_INIT_FAILED', technicalInfo: 'gdi32.dll failed to load', failedComponent: 'gdi32.dll', bugCheckCode: '0x0000007C', parameters: ['gdi32.dll'] }); return; }
OS.allocateMemory(8, 'gdi32.dll');
OS.addBootLog('  ✓ gdi32.dll');
OS.addBootLog('BootMgr: Loading user32.dll...');
var user32ok = OS.loadLibrary('C:\\\\ObsidianOS\\\\System32\\\\user32.dll');
if (!user32ok) { OS.triggerBSOD({ stopCode: 'USER32_INIT_FAILED', technicalInfo: 'user32.dll failed to load', failedComponent: 'user32.dll', bugCheckCode: '0x0000007D', parameters: ['user32.dll'] }); return; }
OS.allocateMemory(10, 'user32.dll');
OS.addBootLog('  ✓ user32.dll');
OS.setBootPhase('HAL_INIT');
OS.addBootLog('BootMgr: Loading hal.dll...');
var halOk = OS.loadLibrary('C:\\\\ObsidianOS\\\\System32\\\\hal.dll');
if (!halOk) { OS.triggerBSOD({ stopCode: 'HAL_INITIALIZATION_FAILED', technicalInfo: 'hal.dll failed to initialize', failedComponent: 'hal.dll', bugCheckCode: '0x0000005C', parameters: ['hal.dll'] }); return; }
OS.allocateMemory(8, 'hal.dll');
OS.addBootLog('  ✓ hal.dll');
OS.setBootPhase('DRIVER_LOAD');
OS.addBootLog('BootMgr: Loading drivers...');
OS.addBootLog('  Loading volmgr.sys...');
var volmgrOk = await OS.loadDriverAsync('C:\\\\ObsidianOS\\\\System32\\\\drivers\\\\volmgr.sys');
if (!volmgrOk) { OS.triggerBSOD({ stopCode: 'VOLMGR_FAILED', technicalInfo: 'Volume Manager failed to initialize. Disk cannot be mounted.', failedComponent: 'volmgr.sys', bugCheckCode: '0x0000006B', parameters: ['volmgr.sys'] }); return; }
OS.addBootLog('  ✓ volmgr.sys');
OS.addBootLog('  Loading ntfs.sys...');
var ntfsOk = await OS.loadDriverAsync('C:\\\\ObsidianOS\\\\System32\\\\drivers\\\\ntfs.sys');
if (!ntfsOk) { OS.triggerBSOD({ stopCode: 'NTFS_FILE_SYSTEM', technicalInfo: 'NTFS driver failed to initialize.', failedComponent: 'ntfs.sys', bugCheckCode: '0x00000024', parameters: ['ntfs.sys'] }); return; }
OS.addBootLog('  ✓ ntfs.sys');
OS.addBootLog('  Loading vss.sys...');
var vssOk = await OS.loadDriverAsync('C:\\\\ObsidianOS\\\\System32\\\\drivers\\\\vss.sys');
if (vssOk) { OS.addBootLog('  ✓ vss.sys'); } else { OS.addBootLog('  ! vss.sys failed (non-critical)'); }
var passiveDrivers = ['disk.sys', 'display.sys', 'hid.sys', 'netio.sys'];
for (var d = 0; d < passiveDrivers.length; d++) {
  OS.registerDriver({ name: passiveDrivers[d], status: 'loaded', type: 'kernel' });
  OS.addBootLog('  ✓ ' + passiveDrivers[d]);
}
OS.setBootPhase('SERVICE_INIT');
OS.addBootLog('BootMgr: Spawning smss.osl (Session Manager)...');
OS.spawn('smss.osl', 'Session Manager Subsystem', '⚙️', 'C:\\\\ObsidianOS\\\\System32\\\\smss.osl');
OS.addBootLog('BootMgr: Enabling user session...');
OS.finalizeBoot();
OS.terminate(0);
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\drivers\\volmgr.sys',
    'volmgr.sys',
    'C:\\ObsidianOS\\System32\\drivers',
    `
OS.addBootLog('volmgr: Initializing Volume Manager...');
const available = await kernel.opfsDriver.isAvailable();
if (!available) { OS.error('volmgr: OPFS not available in this browser.'); OS.terminate(1); return; }
const diskExists = await kernel.opfsDriver.diskExists();
if (!diskExists) {
  OS.addBootLog('volmgr: No disk found. Formatting virtual disk...');
  const defaultNodes = await kernel.getDefaultNodes();
  await kernel.opfsDriver.formatDisk(defaultNodes);
  OS.addBootLog('volmgr: Format complete. Volume C: created.');
} else { OS.addBootLog('volmgr: Existing disk found. Mounting C:...'); }
OS.registerDriver({ name: 'volmgr', path: 'C:\\\\ObsidianOS\\\\System32\\\\drivers\\\\volmgr.sys', status: 'loaded', type: 'storage', loadOrder: 1, dependencies: [] });
OS.addBootLog('volmgr: Volume C: mounted [OPFS]');
OS.terminate(0);
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\drivers\\ntfs.sys',
    'ntfs.sys',
    'C:\\ObsidianOS\\System32\\drivers',
    `
OS.addBootLog('ntfs: Initializing NTFS driver...');
await kernel.registerFsDriver(kernel.opfsDriver);
const alreadyHydrated = kernel.getFsNodeCount() > 0 && kernel.isDiskDriverActive();
if (!alreadyHydrated) {
  OS.addBootLog('ntfs: Hydrating filesystem cache...');
  const count = await kernel.hydrateFromDisk();
  OS.addBootLog('ntfs: Loaded ' + count + ' nodes into cache.');
} else { OS.addBootLog('ntfs: Cache already loaded (' + kernel.getFsNodeCount() + ' nodes).'); }
OS.registerDriver({ name: 'ntfs', path: 'C:\\\\ObsidianOS\\\\System32\\\\drivers\\\\ntfs.sys', status: 'loaded', type: 'filesystem', loadOrder: 2, dependencies: ['volmgr'] });
OS.addBootLog('ntfs: NTFS driver ready.');
OS.terminate(0);
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\drivers\\vss.sys',
    'vss.sys',
    'C:\\ObsidianOS\\System32\\drivers',
    `
OS.addBootLog('vss: Volume Shadow Copy Service starting...');
const SNAPSHOT_FILE = 'C:\\\\System Volume Information\\\\VSS\\\\snapshot.json';
const snapshot = {};
let count = 0;
kernel._filesystem.forEach(function(node, path) {
  if (node.attributes && node.attributes.isSystem && node.type === 'file' && node.content) {
    snapshot[path] = node.content;
    count++;
  }
});
OS.writeFile(SNAPSHOT_FILE, JSON.stringify({ timestamp: Date.now(), files: snapshot }));
OS.addBootLog('vss: Snapshot created (' + count + ' system files)');
OS.registerDriver({ name: 'vss', path: 'C:\\\\ObsidianOS\\\\System32\\\\drivers\\\\vss.sys', status: 'loaded', type: 'storage', loadOrder: 3, dependencies: ['ntfs'] });
OS.terminate(0);
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\lsass.obx',
    'lsass.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[lsass] Local Security Authority Process starting...');
OS.registerCritical('SECURITY_PROCESS_FAILED', 'Local Security Authority Process failed. Authentication subsystem is down.', 'lsass.obx', '0x000000C0');
OS.declareDependency('smss.obx');
OS.addBootLog('lsass: Registered as critical, depends on smss.');

// Authentication service — registered FIRST so a later failure
// can never leave the system without a login path.
OS.ipcListen('auth:request', async (msg) => {
  const { requestId, username, password } = msg.data;
  const requester = msg.from;
  OS.print('[lsass] Auth request from PID ' + requester + ' for user: ' + username);

  const profiles = OS.getUserProfiles();
  const match = profiles.find(
    p => p.username.toLowerCase() === username.toLowerCase() && (p.password || '') === password
  );

  const success = !!match;
  OS.print('[lsass] Auth result for ' + username + ': ' + (success ? 'GRANTED' : 'DENIED'));

  OS.ipcSend(requester, 'auth:response:' + requestId, { success });
});

const myPid = OS.getPid();
OS.print('[lsass] Authentication service active on PID ' + myPid);
OS.addBootLog('lsass: Authentication subsystem ready on PID ' + myPid);

// Auto-register in the SCM ServiceEntry table (services.obx also registers
// from the hive; this confirms the real pid + running state).
OS.registerService({
  name: 'lsass',
  displayName: 'Local Security Authority Process',
  description: 'Valida credenciais e gerencia politicas de seguranca.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\lsass.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\lsass',
  status: 'running',
  startType: 'auto',
  pid: myPid,
  dependencies: [],
  restartCount: 0
});

// Keep alive
while (true) { await OS.wait(3000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\SearchHost.obx',
    'SearchHost.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[SearchHost] Search Host Process starting...');
OS.registerService({
  name: 'SearchHost',
  displayName: 'Search Host',
  description: 'Indexa arquivos e aplicativos para busca.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\SearchHost.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\SearchHost',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
try {
  var files = kernel.fsGetChildren('C:\\\\ObsidianOS\\\\System32');
  var exts = {};
  files.forEach(function(n) {
    if (n.extension) exts[n.extension] = (exts[n.extension] || 0) + 1;
  });
  OS.addBootLog('SearchHost: indice pronto (' + Object.keys(exts).length + ' extensoes, ' + files.length + ' arquivos).');
} catch (e) {
  OS.addBootLog('SearchHost: indice indisponivel: ' + e.message);
}
while (true) { await OS.wait(3000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\RuntimeBroker.obx',
    'RuntimeBroker.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[RuntimeBroker] Runtime Broker starting...');
OS.registerService({
  name: 'RuntimeBroker',
  displayName: 'Runtime Broker',
  description: 'Gerencia permissoes e isolamento de aplicativos.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\RuntimeBroker.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\RuntimeBroker',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.addBootLog('RuntimeBroker: broker pronto (PID ' + OS.pid + ').');
while (true) { await OS.wait(3000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\spoolsv.obx',
    'spoolsv.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[spoolsv] Print Spooler Service starting...');
try {
  if (!kernel.fsExists('C:\\\\ObsidianOS\\\\System32\\\\spool\\\\PRINTERS')) {
    kernel.fsCreateDirectory('C:\\\\ObsidianOS\\\\System32\\\\spool', 'PRINTERS');
  }
} catch (e) {}
OS.registerService({
  name: 'spoolsv',
  displayName: 'Print Spooler',
  description: 'Gerencia filas de impressao e sessoes de driver.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\spoolsv.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\spoolsv',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.addBootLog('spoolsv: spooler pronto (PRINTERS pronto).');
while (true) { await OS.wait(3000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\ctfmon.obx',
    'ctfmon.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[ctfmon] CTF Loader starting...');
OS.registerService({
  name: 'ctfmon',
  displayName: 'CTF Loader',
  description: 'Monitor de servicos de texto e entrada.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\ctfmon.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\ctfmon',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.addBootLog('ctfmon: servicos de texto ativos (PID ' + OS.pid + ').');
while (true) { await OS.wait(3000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\conhost.obx',
    'conhost.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[conhost] Console Host ready (manual service).');
OS.registerService({
  name: 'conhost',
  displayName: 'Console Host',
  description: 'Host de console para janelas de terminal.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\conhost.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\conhost',
  status: 'running',
  startType: 'manual',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.ipcListen('console:echo', function(msg) {
  OS.ipcSend(msg.from, 'console:echo:response', { echo: msg.data.text });
});
OS.addBootLog('conhost: host de console pronto (PID ' + OS.pid + ').');
while (true) { await OS.wait(3000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\sihost.obx',
    'sihost.obx',
    'C:\\ObsidianOS\\System32',
    `
// Hospedado pelo svchost.obx (grupo 'apphost'). Inicializa e devolve o
// controle ao host — a vida do servico e a vida do processo host.
OS.registerService({
  name: 'sihost',
  displayName: 'Shell Infrastructure Host',
  description: 'Hospeda componentes da infraestrutura do shell.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\svchost.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\sihost',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.addBootLog('sihost: hospedado no svchost (PID ' + OS.pid + ').');
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\taskhostw.obx',
    'taskhostw.obx',
    'C:\\ObsidianOS\\System32',
    `
// Hospedado pelo svchost.obx (grupo 'apphost').
OS.registerService({
  name: 'taskhostw',
  displayName: 'Task Host Window',
  description: 'Hospeda tarefas em segundo plano do sistema.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\svchost.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\taskhostw',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.addBootLog('taskhostw: hospedado no svchost (PID ' + OS.pid + ').');
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\fontdrvhost.obx',
    'fontdrvhost.obx',
    'C:\\ObsidianOS\\System32',
    `
// Hospedado pelo svchost.obx (grupo 'apphost').
OS.registerService({
  name: 'fontdrvhost',
  displayName: 'User-mode Font Driver Host',
  description: 'Hospeda o driver de fontes em modo de usuario.',
  executablePath: 'C:\\\\ObsidianOS\\\\System32\\\\svchost.obx',
  registryPath: 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services\\\\fontdrvhost',
  status: 'running',
  startType: 'auto',
  pid: OS.pid,
  dependencies: [],
  restartCount: 0
});
OS.addBootLog('fontdrvhost: hospedado no svchost (PID ' + OS.pid + ').');
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\services.obx',
    'services.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[services] Service Control Manager starting...');
OS.registerCritical('SERVICE_CONTROLLER_FAILED', 'Services and Controller App terminated. No services can run.', 'services.obx', '0x000000BE');
OS.declareDependency('wininit.osl');
OS.addBootLog('services: Registered as critical, depends on wininit.');

var SERVICES_KEY = 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services';
var SVCHOST_PATH = 'C:\\\\ObsidianOS\\\\System32\\\\svchost.obx';

function getVal(key, val) { return OS.Registry.GetValue(key, val); }
function expandPath(p) {
  return String(p || '').replace(/%SystemRoot%/g, 'C:\\\\ObsidianOS');
}
function lastSegment(key) {
  var parts = key.split('\\\\');
  return parts[parts.length - 1];
}

// 1) Registra todos os servicos definidos na hive (ServiceEntry).
var keys = OS.Registry.GetSubKeys(SERVICES_KEY);
keys.forEach(function(key) {
  var start = getVal(key, 'Start');
  var startType = start === 0 ? 'boot' : start === 1 ? 'system' : start === 2 ? 'auto' : start === 4 ? 'disabled' : 'manual';
  var deps = getVal(key, 'DependOnService');
  OS.registerService({
    name: lastSegment(key),
    displayName: getVal(key, 'DisplayName') || lastSegment(key),
    description: getVal(key, 'Description') || '',
    executablePath: expandPath(getVal(key, 'ImagePath')),
    registryPath: key,
    status: 'stopped',
    startType: startType,
    dependencies: Array.isArray(deps) ? deps : [],
    restartCount: 0
  });
});

// 2) Inicia servicos com Start 0/1/2 (boot/system/auto). Dependencias sao
//    registradas na ServiceEntry; ordem simples (fila) e suficiente no escopo.
function findExisting(name, img) {
  var procs = kernel.getProcesses();
  for (var i = 0; i < procs.length; i++) {
    var pn = String(procs[i].name || '');
    var pnLow = pn.toLowerCase();
    if (pnLow === String(name).toLowerCase() || (img && pnLow === String(img).toLowerCase())) {
      return procs[i];
    }
  }
  return null;
}
function startService(name) {
  var svc = kernel.getService(name);
  if (!svc) return;
  var img = String(svc.executablePath || '').split('\\\\').pop();
  var procName = img || name;
  var existing = findExisting(name, img);
  if (existing) {
    kernel.updateServiceStatus(name, 'running');
    kernel.setServicePid(name, existing.pid);
    OS.addBootLog('services: ' + name + ' ja em execucao (PID ' + existing.pid + ').');
    return;
  }
  var type = getVal(svc.registryPath, 'Type');
  var pid;
  if (type === 32) {
    // Servico compartilhado: hospedado no svchost.obx (grupo SvchostGroup).
    var grp = getVal(svc.registryPath, 'SvchostGroup') || 'apphost';
    var host = kernel.getProcessByName('svchost.obx');
    if (host) {
      pid = host.pid;
      kernel.updateServiceStatus(name, 'running');
      kernel.setServicePid(name, pid);
      OS.addBootLog('services: ' + name + ' na grupo "' + grp + '" (svchost PID ' + pid + ').');
      return;
    }
    kernel.updateServiceStatus(name, 'starting');
    pid = kernel.createProcess('svchost.obx', 'Service Host: Local System', '⚙️', undefined, SVCHOST_PATH, ['-k', grp]);
    OS.addBootLog('services: criando host svchost para grupo "' + grp + '" (PID ' + pid + ').');
  } else {
    kernel.updateServiceStatus(name, 'starting');
    pid = kernel.createProcess(procName, svc.displayName || name, '⚙️', undefined, svc.executablePath);
    OS.addBootLog('services: iniciando ' + name + ' (' + procName + ', PID ' + pid + ') -> ' + svc.executablePath);
  }
  kernel.setServicePid(name, pid);
}

[0, 1, 2].forEach(function(st) {
  keys.forEach(function(key) {
    if (getVal(key, 'Start') === st) startService(lastSegment(key));
  });
});

OS.addBootLog('services: Service Control Manager ready (' + keys.length + ' servicos na hive).');

// 3) Canal de controle: kernel.scmCommand / advapi32.StartService / OSL svc_*
OS.ipcListen('scm:command', function(msg) {
  var method = msg.data.method;
  var name = msg.data.name;
  var svc = kernel.getService(name);
  if (!svc) {
    OS.error('[services] scm:command: servico nao encontrado: ' + name);
    return;
  }
  if (method === 'start') {
    if (svc.status === 'running') {
      OS.addBootLog('services: ' + name + ' ja esta em execucao.');
      return;
    }
    startService(name);
    OS.notify('Servico iniciado', (svc.displayName || name) + ' esta em execucao.', 'success');
  } else if (method === 'stop') {
    kernel.updateServiceStatus(name, 'stopping');
    var img = String(svc.executablePath || '').split('\\\\').pop();
    var existing = findExisting(name, img);
    if (existing) {
      kernel.terminateProcess(existing.pid);
      OS.addBootLog('services: parando ' + name + ' (PID ' + existing.pid + ').');
    } else {
      OS.addBootLog('services: ' + name + ' e hospedado; marcando parado no host.');
    }
    kernel.updateServiceStatus(name, 'stopped');
    OS.notify('Servico parado', (svc.displayName || name) + ' foi parado.', 'warning');
  }
});

while (true) { await OS.wait(4000); }
    `.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\svchost.obx',
    'svchost.obx',
    'C:\\ObsidianOS\\System32',
    `
OS.print('[svchost] Service Host: Local System starting...');
OS.registerCritical('SERVICE_HOST_DIED', 'Service Host process terminated unexpectedly.', 'svchost.obx', '0x000000D1');
OS.declareDependency('services.obx');

var SERVICES_KEY = 'HKEY_LOCAL_MACHINE\\\\SYSTEM\\\\CurrentControlSet\\\\Services';
var group = 'apphost';
var ai = OS.args.indexOf('-k');
if (ai !== -1 && OS.args[ai + 1]) group = OS.args[ai + 1];

// Carrega os modulos hospedados (HostModule) do mesmo grupo.
var keys = OS.Registry.GetSubKeys(SERVICES_KEY);
var hosted = 0;
keys.forEach(function(key) {
  var name = key.split('\\\\').pop();
  if (OS.Registry.GetValue(key, 'Type') === 32) {
    var grp = OS.Registry.GetValue(key, 'SvchostGroup') || 'apphost';
    if (grp === group) {
      var mod = OS.Registry.GetValue(key, 'HostModule');
      if (mod) {
        var node = kernel.fsGetNode(mod);
        if (node && node.content) {
          try {
            new Function('OS', 'kernel', '"use strict";\\n' + node.content)(OS, kernel);
            hosted++;
          } catch (e) {
            OS.error('[svchost] falha ao hospedar ' + name + ': ' + e.message);
            kernel.updateServiceStatus(name, 'failed', String(e.message));
          }
        }
      }
    }
  }
});

OS.addBootLog('svchost: grupo "' + group + '" hospeda ' + hosted + ' servico(s) (PID ' + OS.pid + ').');
while (true) { await OS.wait(4000); }
    `.trim()
  ],
];


