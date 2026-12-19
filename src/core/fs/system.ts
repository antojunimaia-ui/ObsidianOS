import { now } from './helpers';
import { SYSTEM_PMEM_B64 } from '../pm/system-image';
import { getHiveSeedContent } from '../registryHives';

export const systemExes: [string, string, string, string, string?][] = [
  ['C:\\ObsidianOS\\System32\\ntoskrnl.obx', 'ntoskrnl.obx', 'C:\\ObsidianOS\\System32', 'ObsidianOS NT Kernel'],
  ['C:\\ObsidianOS\\System32\\user32.dll', 'user32.dll', 'C:\\ObsidianOS\\System32', 'Multi-User ObsidianOS USER API Client DLL'],
  ['C:\\ObsidianOS\\System32\\gdi32.dll', 'gdi32.dll', 'C:\\ObsidianOS\\System32', 'GDI Client DLL'],
  ['C:\\ObsidianOS\\System32\\advapi32.dll', 'advapi32.dll', 'C:\\ObsidianOS\\System32', 'Advanced API DLL'],
  ['C:\\ObsidianOS\\System32\\shell32.dll', 'shell32.dll', 'C:\\ObsidianOS\\System32', 'ObsidianOS Shell Common DLL'],
  ['C:\\ObsidianOS\\System32\\ole32.dll', 'ole32.dll', 'C:\\ObsidianOS\\System32', 'OLE32 Component Object Model'],
  ['C:\\ObsidianOS\\System32\\msvcrt.dll', 'msvcrt.dll', 'C:\\ObsidianOS\\System32', 'C Runtime Library'],
  ['C:\\ObsidianOS\\System32\\combase.dll', 'combase.dll', 'C:\\ObsidianOS\\System32', 'COM Base Library'],
  ['C:\\ObsidianOS\\System32\\rpcrt4.dll', 'rpcrt4.dll', 'C:\\ObsidianOS\\System32', 'Remote Procedure Call Runtime'],
  ['C:\\ObsidianOS\\System32\\sechost.dll', 'sechost.dll', 'C:\\ObsidianOS\\System32', 'Security Host Library'],
  ['C:\\ObsidianOS\\System32\\bcryptprimitives.dll', 'bcryptprimitives.dll', 'C:\\ObsidianOS\\System32', 'Cryptographic Primitives Library'],
];

export const dllModules: [string, string, string, string][] = [
  [
    'C:\\ObsidianOS\\System32\\ntdll.dll',
    'ntdll.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.NTDLL = (function() {
  // NTSTATUS / NTSTATUS-style returns: NT* functions return 0 on success.
  var STATUS_SUCCESS = 0;
  var STATUS_UNSUCCESSFUL = 0xC0000001;
  var STATUS_NOT_IMPLEMENTED = 0xC0000002;
  var STATUS_INVALID_INFO_CLASS = 0xC0000003;
  var STATUS_INVALID_PARAMETER = 0xC000000D;
  var STATUS_NO_MEMORY = 0xC0000017;
  var STATUS_NOT_SUPPORTED = 0xC00000BB;
  var STATUS_BUFFER_TOO_SMALL = 0xC0000023;

  function getResources() {
    return typeof OS.getResources === 'function' ? OS.getResources() : null;
  }
  function getProcessList() {
    if (kernel && kernel._processes && typeof kernel._processes.values === 'function') {
      return Array.from(kernel._processes.values());
    }
    return null;
  }
  function getProcess(pid) {
    var list = getProcessList();
    if (!list) return null;
    if (pid === undefined || pid === null) pid = OS.pid;
    return list.find(function(p) { return p.pid === pid; }) || null;
  }
  function writeMemory(block, offset, data) {
    if (typeof OS.memWrite !== 'function') return STATUS_UNSUCCESSFUL;
    OS.memWrite(block, offset, data);
    return STATUS_SUCCESS;
  }

  return {
    STATUS_SUCCESS: STATUS_SUCCESS,
    STATUS_UNSUCCESSFUL: STATUS_UNSUCCESSFUL,
    STATUS_NOT_IMPLEMENTED: STATUS_NOT_IMPLEMENTED,
    STATUS_INVALID_PARAMETER: STATUS_INVALID_PARAMETER,
    STATUS_NO_MEMORY: STATUS_NO_MEMORY,
    STATUS_INVALID_INFO_CLASS: STATUS_INVALID_INFO_CLASS,

    // ── Virtual memory ──────────────────────────────────────────────────
    NtAllocateVirtualMemory: function(size, name) {
      if (typeof OS.allocateMemory !== 'function') return STATUS_UNSUCCESSFUL;
      if (!(size > 0)) return STATUS_INVALID_PARAMETER;
      return OS.allocateMemory(size, name || 'NtAllocateVirtualMemory') ? STATUS_SUCCESS : STATUS_NO_MEMORY;
    },
    NtFreeVirtualMemory: function(size) {
      if (typeof OS.freeMemory !== 'function') return STATUS_UNSUCCESSFUL;
      if (!(size > 0)) return STATUS_INVALID_PARAMETER;
      OS.freeMemory(size);
      return STATUS_SUCCESS;
    },
    NtReadVirtualMemory: function(block, offset, length) {
      if (typeof OS.memRead !== 'function') return null;
      return OS.memRead(block, offset, length);
    },
    NtWriteVirtualMemory: function(block, offset, data) {
      return writeMemory(block, offset, data);
    },

    // ── Process / system information ────────────────────────────────────
    NtQueryInformationProcess: function(pid) {
      var p = getProcess(pid);
      if (!p) return null;
      return {
        pid: p.pid,
        name: p.name,
        ppid: p.ppid,
        state: p.state,
        priority: p.priority,
        currentDirectory: p.currentDirectory
      };
    },
    NtQuerySystemInformation: function(infoClass) {
      var c = String(infoClass || '').toLowerCase();
      if (c === 'processes') {
        var list = getProcessList();
        if (!list) return null;
        return list.map(function(p) { return { pid: p.pid, name: p.name, state: p.state }; });
      }
      if (c === 'memory') {
        var res = getResources();
        if (!res) return null;
        return {
          totalPhysical: res.totalMemory,
          usedPhysical: res.usedMemory,
          freePhysical: res.totalMemory - res.usedMemory,
          totalDisk: res.totalDisk,
          usedDisk: res.usedDisk,
          uptime: res.uptime
        };
      }
      if (c === 'time') {
        var ts = typeof OS.getTimestamp === 'function' ? OS.getTimestamp() : Date.now();
        var r = getResources();
        return { timestamp: ts, uptime: r ? r.uptime : 0 };
      }
      if (c === 'resources') return getResources();
      return null;
    },

    // ── Time / scheduling ───────────────────────────────────────────────
    NtQueryPerformanceCounter: function() {
      return typeof OS.getTimestamp === 'function' ? OS.getTimestamp() : Date.now();
    },
    NtDelayExecution: function(ms) {
      return typeof OS.wait === 'function' ? OS.wait(ms) : Promise.resolve();
    },
    NtYieldExecution: function() {
      return STATUS_SUCCESS;
    },
    NtTerminateProcess: function(exitCode) {
      if (typeof OS.terminate !== 'function') return STATUS_UNSUCCESSFUL;
      OS.terminate(exitCode || 0);
      return STATUS_SUCCESS;
    },

    // ── Runtime library (Rtl) ───────────────────────────────────────────
    RtlGetVersion: function() {
      return {
        majorVersion: 10,
        minorVersion: 0,
        buildNumber: 26100,
        platformId: 2,
        csdVersion: 'ObsidianOS 24H2'
      };
    },
    RtlInitUnicodeString: function(sourceString) {
      var s = String(sourceString === undefined || sourceString === null ? '' : sourceString);
      return { length: s.length * 2, maximumLength: s.length * 2 + 2, buffer: s };
    },
    RtlZeroMemory: function(block, offset, length) {
      if (typeof OS.memWrite !== 'function') return STATUS_UNSUCCESSFUL;
      return writeMemory(block, offset, new Uint8Array(length));
    },
    RtlMoveMemory: function(block, offset, data) {
      return writeMemory(block, offset, data);
    },
    RtlCopyMemory: function(block, offset, data) {
      return writeMemory(block, offset, data);
    },
    RtlNtStatusToDosError: function(status) {
      var map = {
        0: 0,
        0xC0000001: 31,
        0xC0000002: 50,
        0xC0000003: 87,
        0xC000000D: 87,
        0xC0000017: 8,
        0xC0000023: 122,
        0xC00000BB: 50
      };
      return Object.prototype.hasOwnProperty.call(map, status) ? map[status] : 31;
    }
  };
})();
`.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\hal.dll',
    'hal.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.HAL = {
  getCpuInfo: function() {
    var res = OS.getResources();
    return {
      cores: res.cpuCores,
      usage: res.cpuUsage,
      architecture: 'x86_64',
      vendor: 'ObsidianCorp',
      model: 'Virtual CPU @ 3.20GHz',
      features: ['SSE4.2', 'AVX2', 'AES-NI', 'RDRAND']
    };
  },
  getMemoryMap: function() {
    var res = OS.getResources();
    return {
      totalPhysical: res.totalMemory,
      usedPhysical: res.usedMemory,
      freePhysical: res.totalMemory - res.usedMemory,
      pageSize: 4096,
      addressWidth: 48
    };
  },
  getDiskInfo: function() {
    var res = OS.getResources();
    return {
      totalDisk: res.totalDisk,
      usedDisk: res.usedDisk,
      freeDisk: res.totalDisk - res.usedDisk,
      filesystem: 'NTFS',
      label: 'ObsidianOS',
      driveLetter: 'C'
    };
  },
  getNetworkInfo: function() {
    var res = OS.getResources();
    return {
      connected: res.networkUp,
      adapter: 'ObsidianNet Virtual Adapter',
      mac: 'OB:5I:D1:AN:0S:NT',
      speed: '1 Gbps',
      type: 'Ethernet'
    };
  },
  raiseInterrupt: function(irq, description) {
    OS.addBootLog('HAL: IRQ ' + irq + ' -> ' + description);
    return { irq: irq, handled: true, timestamp: OS.getTimestamp() };
  },
  getPowerState: function() {
    return {
      state: 'S0',
      batteryLevel: 85,
      acConnected: true,
      sleepStates: ['S1', 'S3', 'S4', 'S5']
    };
  },
  getSystemTime: function() {
    var ts = OS.getTimestamp();
    return {
      timestamp: ts,
      iso: new Date(ts).toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      uptime: OS.getResources().uptime
    };
  },
  queryAcpi: function(table) {
    var tables = { DSDT: 'Differentiated System Description Table', FADT: 'Fixed ACPI Description Table', MADT: 'Multiple APIC Description Table', SSDT: 'Secondary System Description Table' };
    return { table: table, description: tables[table] || 'Unknown ACPI Table', status: 'present' };
  }
};
`.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\kernel32.dll',
    'kernel32.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.Kernel32 = {
  GetCurrentProcessId: function() {
    return OS.pid;
  },
  CreateProcess: function(name, title, icon) {
    return OS.createProcess(name, title, icon || '⚙️');
  },
  TerminateProcess: function(pid, exitCode) {
    if (OS.NTDLL && typeof OS.NTDLL.NtTerminateProcess === 'function') {
      return OS.NTDLL.NtTerminateProcess(exitCode || 0) === 0;
    }
    OS.terminate(exitCode || 0);
    return true;
  },
  GetCommandLine: function() {
    return OS.args.join(' ');
  },
  VirtualAlloc: function(size, name) {
    if (OS.NTDLL && typeof OS.NTDLL.NtAllocateVirtualMemory === 'function') {
      return OS.NTDLL.NtAllocateVirtualMemory(size, name || 'VirtualAlloc') === 0;
    }
    return OS.allocateMemory(size, name || 'VirtualAlloc');
  },
  VirtualFree: function(size) {
    if (OS.NTDLL && typeof OS.NTDLL.NtFreeVirtualMemory === 'function') {
      return OS.NTDLL.NtFreeVirtualMemory(size) === 0;
    }
    return typeof OS.freeMemory === 'function' ? OS.freeMemory(size) : false;
  },
  GlobalMemoryStatus: function() {
    var mem = OS.NTDLL && typeof OS.NTDLL.NtQuerySystemInformation === 'function'
      ? OS.NTDLL.NtQuerySystemInformation('Memory')
      : null;
    if (!mem) mem = OS.getResources();
    return {
      totalPhys: mem.totalPhysical !== undefined ? mem.totalPhysical : mem.totalMemory,
      availPhys: mem.freePhysical !== undefined ? mem.freePhysical : mem.totalMemory - mem.usedMemory,
      usedPhys: mem.usedPhysical !== undefined ? mem.usedPhysical : mem.usedMemory,
      loadPercent: Math.round(((mem.usedPhysical !== undefined ? mem.usedPhysical : mem.usedMemory) / (mem.totalPhysical !== undefined ? mem.totalPhysical : mem.totalMemory)) * 100)
    };
  },
  ReadFile: function(path) {
    return OS.readFile(path);
  },
  WriteFile: function(path, content) {
    return OS.writeFile(path, content);
  },
  FindFirstFile: function(path) {
    var files = OS.listFiles(path);
    return files.length > 0 ? { found: true, name: files[0], index: 0, all: files } : { found: false };
  },
  FindNextFile: function(handle) {
    if (!handle || !handle.all) return { found: false };
    handle.index++;
    return handle.index < handle.all.length
      ? { found: true, name: handle.all[handle.index], index: handle.index, all: handle.all }
      : { found: false };
  },
  GetFileAttributes: function(path) {
    var content = OS.readFile(path);
    return content !== undefined
      ? { exists: true, size: content.length, readonly: false, system: path.includes('System32') }
      : { exists: false };
  },
  GetEnvironmentVariable: function(name) {
    if (typeof OS.getEnv !== 'function') return '';
    var value = OS.getEnv(String(name));
    return value === undefined || value === null ? '' : String(value);
  },
  SetEnvironmentVariable: function(name, value) {
    if (!name) return false;
    if (typeof OS.setEnv !== 'function') {
      OS.print('[Kernel32] SetEnvironmentVariable: ' + name + '=' + value);
      return true;
    }
    var ok = (value === null || value === undefined)
      ? OS.setEnv(String(name), null)
      : OS.setEnv(String(name), String(value));
    OS.print('[Kernel32] SetEnvironmentVariable: ' + name + '=' + value);
    return ok !== false;
  },
  GetEnvironmentStrings: function() {
    return typeof OS.getEnvStrings === 'function' ? OS.getEnvStrings() : {};
  },
  GetSystemInfo: function() {
    var res = OS.getResources();
    return {
      processorType: 'PROCESSOR_AMD64',
      numberOfProcessors: res.cpuCores,
      pageSize: 4096,
      processorLevel: 6,
      processorRevision: 0x0A00,
      allocationGranularity: 65536
    };
  },
  Sleep: function(ms) {
    if (OS.NTDLL && typeof OS.NTDLL.NtDelayExecution === 'function') {
      return OS.NTDLL.NtDelayExecution(ms);
    }
    return OS.wait(ms);
  },
  GetTickCount: function() {
    if (OS.NTDLL && typeof OS.NTDLL.NtQuerySystemInformation === 'function') {
      var t = OS.NTDLL.NtQuerySystemInformation('Time');
      if (t) return t.uptime * 1000;
    }
    return OS.getResources().uptime * 1000;
  },
  QueryPerformanceCounter: function() {
    if (OS.NTDLL && typeof OS.NTDLL.NtQueryPerformanceCounter === 'function') {
      return OS.NTDLL.NtQueryPerformanceCounter();
    }
    return OS.getTimestamp();
  },
  GetLastError: function() { return 0; },
  SetLastError: function(code) { OS.error('[Kernel32] SetLastError: ' + code); },
  FormatMessage: function(code) {
    var messages = { 0: 'The operation completed successfully.', 2: 'The system cannot find the file specified.', 5: 'Access is denied.', 8: 'Not enough memory resources.', 32: 'The process cannot access the file.', 87: 'The parameter is incorrect.' };
    return messages[code] || 'Unknown error code: ' + code;
  }
};
`.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\gdi32.dll',
    'gdi32.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.GDI32 = {
  internalQueue: [],
  __queue: function(op, args) {
     this.internalQueue.push(Object.assign({ op: op }, args));
  },
  Flush: function() {
     if (this.internalQueue.length > 0) {
        kernel.emit('gdi:draw', { pid: OS.pid, commands: this.internalQueue });
        this.internalQueue = [];
     }
  },
  SetFillStyle: function(color) { this.__queue('fillStyle', { color: color }); },
  FillRect: function(x, y, w, h) { this.__queue('fillRect', { x: x, y: y, w: w, h: h }); },
  ClearRect: function(x, y, w, h) { this.__queue('clearRect', { x: x, y: y, w: w, h: h }); },
  SetFont: function(font) { this.__queue('font', { font: font }); },
  DrawText: function(text, x, y) { this.__queue('fillText', { text: String(text), x: x, y: y }); }
};
`.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\user32.dll',
    'user32.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.User32 = {
  elements: [],
  listeners: {},
  SetRenderMode: function(mode) {
    kernel.emit('user32:set_mode', { pid: OS.pid, mode: mode });
  },
  __renderDOM: function() {
    var html = this.elements.map(function(el) {
       var style = "position:absolute;left:" + el.x + "px;top:" + el.y + "px;";
       if (el.width) style += "width:" + el.width + "px;";
       if (el.height) style += "height:" + el.height + "px;";
       if (el.type === 'button') {
          return "<button id='" + el.id + "' style='" + style + "'>" + el.text + "</button>";
       } else if (el.type === 'input') {
          return "<input id='" + el.id + "' style='" + style + "' value='" + (el.text || '') + "' />";
       } else if (el.type === 'label') {
          return "<div id='" + el.id + "' style='" + style + "'>" + el.text + "</div>";
       }
       return "";
    }).join("");
    kernel.emit('user32:dom_update', { pid: OS.pid, html: html });
  },
  CreateElement: function(type, id, x, y, width, height, text) {
    var existing = this.elements.findIndex(function(e) { return e.id === id; });
    var obj = { type: type, id: id, x: x, y: y, width: width, height: height, text: text };
    if (existing >= 0) this.elements[existing] = obj;
    else this.elements.push(obj);
    this.__renderDOM();
  },
  UpdateElementText: function(id, text) {
    var existing = this.elements.find(function(e) { return e.id === id; });
    if (existing) {
       existing.text = text;
       this.__renderDOM();
    }
  },
  CreateButton: function(id, text, x, y, width, height) { this.CreateElement('button', id, x, y, width, height, text); },
  CreateLabel: function(id, text, x, y, width, height) { this.CreateElement('label', id, x, y, width, height, text); },
  CreateInput: function(id, text, x, y, width, height) { this.CreateElement('input', id, x, y, width, height, text); },
  OnMessage: function(id, eventType, callback) {
    if (!this.listeners[id]) this.listeners[id] = {};
    this.listeners[id][eventType.toLowerCase()] = callback;
  },
  MessageLoop: async function() {
    this.SetRenderMode('dom');
    this.__renderDOM();
    kernel.on('user32:dom_event', function(data) {
       if (data.pid === OS.pid) {
          if (OS.User32.listeners[data.elementId] && OS.User32.listeners[data.elementId][data.event]) {
             OS.User32.listeners[data.elementId][data.event](data);
          }
       }
    });
    while (true) { await OS.wait(100); }
  }
};
`.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\advapi32.dll',
    'advapi32.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.Advapi32 = (function() {
  var ERROR_SUCCESS = 0;
  var ERROR_FILE_NOT_FOUND = 2;
  var ERROR_INVALID_PARAMETER = 87;
  var ERROR_SERVICE_DOES_NOT_EXIST = 1060;
  var REG_SZ = 1, REG_EXPAND_SZ = 2, REG_DWORD = 4, REG_MULTI_SZ = 7;

  function regEntry(keyPath, valueName) {
    if (typeof OS.Registry !== 'undefined' && typeof kernel !== 'undefined'
        && kernel._registry && kernel._registry[keyPath]) {
      return kernel._registry[keyPath][valueName];
    }
    return undefined;
  }
  function regGet(keyPath, valueName) {
    return typeof OS.Registry !== 'undefined'
      ? OS.Registry.GetValue(keyPath, valueName) : undefined;
  }
  function regSet(keyPath, valueName, type, value) {
    if (typeof OS.Registry !== 'undefined') OS.Registry.SetValue(keyPath, valueName, type, value);
  }
  function toRegType(entry) {
    if (!entry) return REG_SZ;
    switch (entry.type) {
      case 'REG_DWORD': return REG_DWORD;
      case 'REG_MULTI_SZ': return REG_MULTI_SZ;
      case 'REG_EXPAND_SZ': return REG_EXPAND_SZ;
      default: return REG_SZ;
    }
  }
  function fromRegType(t) {
    if (t === REG_DWORD) return 'REG_DWORD';
    if (t === REG_MULTI_SZ) return 'REG_MULTI_SZ';
    if (t === REG_EXPAND_SZ) return 'REG_EXPAND_SZ';
    return 'REG_SZ';
  }
  function rootOf(hive) {
    var h = String(hive === undefined || hive === null ? 'HKEY_LOCAL_MACHINE' : hive);
    if (h.indexOf('HKEY_') === 0) return h;
    return h;
  }
  function keyOf(hive, subKey) {
    var root = rootOf(hive);
    return subKey ? root + '\\\\' + subKey : root;
  }
  function resolveKey(h) {
    return h && h.kind === 'key' ? h.keyPath : null;
  }
  function stateMap(s) {
    return { stopped: 1, starting: 2, stopping: 3, running: 4, failed: 1 }[s] || 1;
  }

  return {
    // ── Registry ──────────────────────────────────────────────────────────
    RegOpenKeyEx: function(hive, subKey, options, access, out) {
      var handle = { kind: 'key', keyPath: keyOf(hive, subKey) };
      if (out) out.value = handle;
      return ERROR_SUCCESS;
    },
    RegQueryValueEx: function(hKey, valueName, reserved, typeOut, dataOut, sizeOut) {
      var kp = resolveKey(hKey);
      if (!kp) return ERROR_INVALID_PARAMETER;
      var entry = regEntry(kp, valueName);
      var v = regGet(kp, valueName);
      if (v === undefined) return ERROR_FILE_NOT_FOUND;
      if (typeOut) typeOut.value = toRegType(entry);
      if (dataOut) dataOut.value = v;
      if (sizeOut) sizeOut.value = (Array.isArray(v) ? JSON.stringify(v) : String(v)).length * 2 + 2;
      return ERROR_SUCCESS;
    },
    RegSetValueEx: function(hKey, valueName, reserved, type, data) {
      var kp = resolveKey(hKey);
      if (!kp) return ERROR_INVALID_PARAMETER;
      regSet(kp, valueName, fromRegType(type), data);
      return ERROR_SUCCESS;
    },
    RegCloseKey: function(hKey) { return ERROR_SUCCESS; },
    RegGetValue: function(hive, subKey, valueName) {
      return regGet(keyOf(hive, subKey), valueName);
    },
    RegSetValue: function(hive, subKey, valueName, type, value) {
      regSet(keyOf(hive, subKey), valueName, fromRegType(type), value);
      return ERROR_SUCCESS;
    },

    // ── Security tokens ───────────────────────────────────────────────────
    OpenProcessToken: function(pid, access, out) {
      var user = 'SYSTEM';
      try {
        var profiles = OS.getUserProfiles();
        var p = kernel.getProcess(pid);
        if (p && p.name && p.name.toLowerCase().indexOf('lsass') === -1 && p.name.toLowerCase().indexOf('system') === -1) {
          user = p.name;
        } else if (profiles && profiles.length > 0) {
          user = profiles[0].username;
        }
      } catch (e) {}
      var tok = { kind: 'token', pid: pid, user: user, integrity: 'High', elevated: true };
      if (out) out.value = tok;
      return ERROR_SUCCESS;
    },
    GetTokenInformation: function(token, infoClass, buffer, length, needed) {
      if (!token || token.kind !== 'token') return ERROR_INVALID_PARAMETER;
      var cls = String(infoClass || '');
      if (cls === 'TokenUser') return { sid: 'S-1-5-21-0-0-1001', user: token.user };
      if (cls === 'TokenGroups') return [
        { sid: 'S-1-5-32-544', name: 'Administrators' },
        { sid: 'S-1-5-18', name: 'SYSTEM' }
      ];
      if (cls === 'TokenIntegrityLevel') return { sid: 'S-1-16-12288', integrity: token.integrity };
      if (cls === 'TokenElevation') return { elevated: token.elevated };
      return { class: cls, user: token.user };
    },
    LookupAccountSid: function(sid) {
      var s = String(sid || '');
      var m = s.match(/-(\d+)$/);
      var rid = m ? parseInt(m[1], 10) : 1001;
      var profiles = [];
      try { profiles = OS.getUserProfiles(); } catch (e) {}
      if (rid === 18) return { account: 'SYSTEM', domain: 'NT AUTHORITY', type: 'WellKnownGroup' };
      if (rid === 544) return { account: 'Administrators', domain: 'BUILTIN', type: 'Alias' };
      if (profiles.length > 0 && rid >= 1001) {
        var idx = Math.min(rid - 1001, profiles.length - 1);
        return { account: profiles[idx].username, domain: 'OBSIDIAN-PC', type: 'User' };
      }
      return { account: 'User', domain: 'OBSIDIAN-PC', type: 'User' };
    },

    // ── SCM (controla o services.obx via kernel.scmCommand) ───────────────
    OpenSCManager: function(machine, db, access) { return { kind: 'scm' }; },
    OpenService: function(scm, name, access) { return { kind: 'service', name: name }; },
    CloseServiceHandle: function(h) { return ERROR_SUCCESS; },
    QueryServiceStatus: function(service) {
      var name = service && service.kind === 'service' ? service.name : service;
      var e;
      try { e = kernel.getService(name); } catch (err) {}
      if (!e) return { error: ERROR_SERVICE_DOES_NOT_EXIST, name: name };
      return {
        dwServiceType: (e.executablePath && e.executablePath.toLowerCase().indexOf('svchost') !== -1) ? 32 : 16,
        dwCurrentState: stateMap(e.status),
        dwControlsAccepted: 7,
        dwWin32ExitCode: e.status === 'failed' ? 1 : 0,
        dwCheckPoint: 0,
        dwWaitHint: 0,
        pid: e.pid,
        name: name,
        displayName: e.displayName,
        status: e.status,
        startType: e.startType
      };
    },
    StartService: function(service, argc, argv) {
      var name = service && service.kind === 'service' ? service.name : service;
      if (typeof kernel.scmCommand === 'function') return kernel.scmCommand('start', name);
      return false;
    },
    ControlService: function(service, control, out) {
      var name = service && service.kind === 'service' ? service.name : service;
      var cmd = control === 1 ? 'stop' : 'stop';
      if (typeof kernel.scmCommand === 'function') kernel.scmCommand(cmd, name);
      if (out) out.value = this.QueryServiceStatus(name);
      return ERROR_SUCCESS;
    }
  };
})();
`.trim()
  ],
  [
    'C:\\ObsidianOS\\System32\\sechost.dll',
    'sechost.dll',
    'C:\\ObsidianOS\\System32',
    `
OS.Sechost = (function() {
  function adv() { return OS.Advapi32 || {}; }
  return {
    // ── SCM (delega ao advapi32) ──────────────────────────────────────────
    OpenSCManager: function(machine, db, access) { return adv().OpenSCManager(machine, db, access); },
    OpenService: function(scm, name, access) { return adv().OpenService(scm, name, access); },
    CloseServiceHandle: function(h) {
      return adv().CloseServiceHandle ? adv().CloseServiceHandle(h) : 0;
    },
    QueryServiceStatusEx: function(h, level) {
      return adv().QueryServiceStatus ? adv().QueryServiceStatus(h) : null;
    },
    StartServiceW: function(h, argc, argv) {
      return adv().StartService ? adv().StartService(h, argc, argv) : false;
    },
    ControlService: function(h, control, out) {
      return adv().ControlService ? adv().ControlService(h, control, out) : 0;
    },

    // ── LSA (helpers de seguranca) ────────────────────────────────────────
    LsaOpenPolicy: function(system, attr, access) { return { kind: 'lsa' }; },
    LsaClose: function(policy) { return 0; },
    LsaAddAccountRights: function(policy, sid, rights) {
      var acc = adv().LookupAccountSid ? adv().LookupAccountSid(sid) : null;
      return {
        ok: true,
        account: acc ? acc.account : sid,
        rights: Array.isArray(rights) ? rights : [rights]
      };
    },
    LsaEnumerateAccountsWithUserRight: function(policy, right) {
      var profiles = [];
      try { profiles = OS.getUserProfiles(); } catch (e) {}
      return profiles.map(function(p, i) {
        return { sid: 'S-1-5-21-0-0-' + (1001 + i), user: p.username, right: right };
      });
    }
  };
})();
`.trim()
  ]
];

export const sysConfigFiles: [string, string, string, string, string][] = [
  ['C:\\ObsidianOS\\System32\\win.ini', 'win.ini', 'C:\\ObsidianOS\\System32', 'ini', '; ObsidianOS System Configuration\n[ObsidianOS]\nload=\nrun=\n[Desktop]\nWallpaper=default\nTileWallpaper=0'],
  ['C:\\ObsidianOS\\System32\\boot.ini', 'boot.ini', 'C:\\ObsidianOS\\System32', 'ini', '[boot loader]\ntimeout=30\ndefault=multi(0)disk(0)rdisk(0)partition(1)\\OBSIDIANOS\n[operating systems]\nmulti(0)disk(0)rdisk(0)partition(1)\\OBSIDIANOS="ObsidianOS Professional" /fastdetect'],
  ['C:\\ObsidianOS\\System32\\config\\SYSTEM', 'SYSTEM', 'C:\\ObsidianOS\\System32\\config', 'dat', getHiveSeedContent('SYSTEM', now)],
  ['C:\\ObsidianOS\\System32\\config\\SOFTWARE', 'SOFTWARE', 'C:\\ObsidianOS\\System32\\config', 'dat', getHiveSeedContent('SOFTWARE', now)],
  ['C:\\ObsidianOS\\System32\\config\\SAM', 'SAM', 'C:\\ObsidianOS\\System32\\config', 'dat', getHiveSeedContent('SAM', now)],
  ['C:\\ObsidianOS\\System32\\config\\SECURITY', 'SECURITY', 'C:\\ObsidianOS\\System32\\config', 'dat', getHiveSeedContent('SECURITY', now)],
  ['C:\\ObsidianOS\\System32\\config\\DEFAULT', 'DEFAULT', 'C:\\ObsidianOS\\System32\\config', 'dat', getHiveSeedContent('DEFAULT', now)],
  // PM system memory image: the kernel reads OS memory geometry FROM THIS FILE at boot.
  ['C:\\ObsidianOS\\System32\\config\\system.pmem', 'system.pmem', 'C:\\ObsidianOS\\System32\\config', 'pmem', SYSTEM_PMEM_B64],
];
