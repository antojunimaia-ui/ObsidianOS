// ============================================
// Registry Hives — persistencia real em VFS
// ============================================
// As hives do registro vivem como arquivos JSON em
// C:\ObsidianOS\System32\config\<HIVE>. O kernel carrega
// essas hives no boot e grava de volta a cada mutacao
// (write-through via opfsDriver / localStorage FS).
//
// defaultRegistry.ts e apenas a SEMENTE usada quando
// uma hive ainda nao existe ou esta corrompida.
// ============================================

import { defaultRegistry, type RegistryEntry } from './defaultRegistry';

export type RegistryHiveName = 'SYSTEM' | 'SOFTWARE' | 'SAM' | 'SECURITY' | 'DEFAULT';

export interface RegistryHiveDef {
  name: RegistryHiveName;
  /** Caminho no VFS (ex.: C:\ObsidianOS\System32\config\SYSTEM) */
  path: string;
  /** Raiz logica montada nesta hive (informativo / cabecalho) */
  mount: string;
}

export const CONFIG_DIR = 'C:\\ObsidianOS\\System32\\config';
export const HIVE_FORMAT = 'OBSIDIAN-HIVE';
export const HIVE_VERSION = 1;

export const REGISTRY_HIVES: RegistryHiveDef[] = [
  { name: 'SYSTEM',   path: CONFIG_DIR + '\\SYSTEM',   mount: 'HKEY_LOCAL_MACHINE\\SYSTEM' },
  { name: 'SOFTWARE', path: CONFIG_DIR + '\\SOFTWARE', mount: 'HKEY_LOCAL_MACHINE\\SOFTWARE' },
  { name: 'SAM',      path: CONFIG_DIR + '\\SAM',      mount: 'HKEY_LOCAL_MACHINE\\SAM' },
  { name: 'SECURITY', path: CONFIG_DIR + '\\SECURITY', mount: 'HKEY_LOCAL_MACHINE\\SECURITY' },
  // Sessao unica: HKCU e carregado da hive DEFAULT (equivalente didatico ao NTUSER.DAT)
  { name: 'DEFAULT',  path: CONFIG_DIR + '\\DEFAULT',  mount: 'HKEY_CURRENT_USER' },
];

// Roteamento de chaves logicas -> arquivo de hive.
const HIVE_ROUTES: Array<{ prefix: string; hive: RegistryHiveName }> = [
  { prefix: 'HKEY_LOCAL_MACHINE\\SYSTEM',   hive: 'SYSTEM' },
  { prefix: 'HKEY_LOCAL_MACHINE\\SOFTWARE', hive: 'SOFTWARE' },
  { prefix: 'HKEY_LOCAL_MACHINE\\SAM',      hive: 'SAM' },
  { prefix: 'HKEY_LOCAL_MACHINE\\SECURITY', hive: 'SECURITY' },
  // HKCR e a visao mesclada de HKLM\SOFTWARE\Classes; persiste na hive SOFTWARE
  { prefix: 'HKEY_CLASSES_ROOT',            hive: 'SOFTWARE' },
  { prefix: 'HKEY_CURRENT_USER',            hive: 'DEFAULT' },
];

export function hiveNameForKeyPath(keyPath: string): RegistryHiveName | null {
  for (const route of HIVE_ROUTES) {
    if (keyPath === route.prefix || keyPath.startsWith(route.prefix + '\\')) {
      return route.hive;
    }
  }
  return null;
}

export function getHiveByName(name: RegistryHiveName): RegistryHiveDef {
  return REGISTRY_HIVES.find(h => h.name === name) as RegistryHiveDef;
}

export function getHiveByPath(path: string): RegistryHiveDef | undefined {
  return REGISTRY_HIVES.find(h => h.path.toLowerCase() === path.toLowerCase());
}

export function isRegistryHivePath(path: string): boolean {
  return getHiveByPath(path) !== undefined;
}

/** Copia somente as chaves que pertencem a uma hive. */
export function filterRegistryByHive(
  registry: Record<string, Record<string, RegistryEntry>>,
  hive: RegistryHiveName
): Record<string, Record<string, RegistryEntry>> {
  const out: Record<string, Record<string, RegistryEntry>> = {};
  for (const [keyPath, values] of Object.entries(registry)) {
    if (hiveNameForKeyPath(keyPath) === hive) {
      out[keyPath] = values;
    }
  }
  return out;
}

export interface FileAssociation {
  appId: string;
  contentType: string;
}

function findValueName(
  values: Record<string, RegistryEntry>,
  name: string
): string | undefined {
  if (name in values) return name;
  const lower = name.toLowerCase();
  return Object.keys(values).find(k => k.toLowerCase() === lower);
}

/**
 * Resolve a associacao de um arquivo pela extensao usando HKEY_CLASSES_ROOT
 * (persistido na hive SOFTWARE): HKEY_CLASSES_ROOT\<ext>\DefaultApp e ContentType.
 * Aceita "txt", ".txt" ou "arquivo.txt". Retorna null se nao houver chave.
 */
export function resolveFileAssociationInRegistry(
  registry: Record<string, Record<string, RegistryEntry>>,
  extOrName: string
): FileAssociation | null {
  let ext = String(extOrName || '').trim().toLowerCase();
  if (!ext) return null;
  const dot = ext.lastIndexOf('.');
  if (dot >= 0) ext = ext.slice(dot);
  if (!ext.startsWith('.')) ext = '.' + ext;
  if (ext === '.') return null;

  const wantLower = (`HKEY_CLASSES_ROOT\\${ext}`).toLowerCase();
  const keyPath = Object.keys(registry).find(k => k.toLowerCase() === wantLower);
  if (!keyPath) return null;

  const values = registry[keyPath];
  const appKey = findValueName(values, 'DefaultApp');
  const ctKey = findValueName(values, 'ContentType');
  const appRaw = appKey ? values[appKey].value : undefined;
  const ctRaw = ctKey ? values[ctKey].value : undefined;
  return {
    appId: appRaw === undefined || appRaw === null ? '' : String(appRaw).trim(),
    contentType: ctRaw === undefined || ctRaw === null ? '' : String(ctRaw),
  };
}

export interface SerializedHive {
  format: typeof HIVE_FORMAT;
  version: typeof HIVE_VERSION;
  hive: RegistryHiveName;
  mount: string;
  lastWritten: number;
  keys: Record<string, Record<string, RegistryEntry>>;
}

/** Serializa as chaves de uma hive para o arquivo .dat (JSON textual). */
export function serializeHive(
  hive: RegistryHiveName,
  registry: Record<string, Record<string, RegistryEntry>>,
  lastWritten: number = Date.now()
): string {
  const payload: SerializedHive = {
    format: HIVE_FORMAT,
    version: HIVE_VERSION,
    hive,
    mount: getHiveByName(hive).mount,
    lastWritten,
    keys: filterRegistryByHive(registry, hive),
  };
  return JSON.stringify(payload, null, 2);
}

/** Conteudo semente de uma hive, derivado de defaultRegistry. */
export function getHiveSeedContent(
  hive: RegistryHiveName,
  lastWritten: number = Date.now()
): string {
  return serializeHive(hive, defaultRegistry, lastWritten);
}

function isValidEntry(entry: unknown): entry is RegistryEntry {
  if (!entry || typeof entry !== 'object') return false;
  const e = entry as Record<string, unknown>;
  return typeof e.type === 'string' && 'value' in e;
}

/**
 * Faz parse do conteudo de uma hive. Retorna null para conteudo ausente,
 * legado (placeholder texto) ou corrompido — o chamador deve semear.
 */
export function parseHive(
  content: string | undefined | null
): Record<string, Record<string, RegistryEntry>> | null {
  if (!content) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.format !== HIVE_FORMAT || obj.version !== HIVE_VERSION) return null;
  if (typeof obj.hive !== 'string') return null;
  const keys = obj.keys;
  if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return null;

  const out: Record<string, Record<string, RegistryEntry>> = {};
  for (const [keyPath, values] of Object.entries(keys as Record<string, unknown>)) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) continue;
    const clean: Record<string, RegistryEntry> = {};
    for (const [valueName, entry] of Object.entries(values as Record<string, unknown>)) {
      if (isValidEntry(entry)) {
        clean[valueName] = { type: entry.type, value: entry.value };
      }
    }
    out[keyPath] = clean;
  }
  return out;
}
