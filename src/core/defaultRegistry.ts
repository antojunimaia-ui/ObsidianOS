// ============================================
// Registry Seed - valores iniciais do Registro
// ============================================
// Este arquivo e apenas a SEMENTE: no boot o kernel carrega as hives
// reais de C:\ObsidianOS\System32\config\{SYSTEM,SOFTWARE,SAM,SECURITY,DEFAULT}
// (ver src/core/registryHives.ts). So chaves ausentes/corrompidas
// sao semeadas a partir daqui.
export type RegistryValue = string | number | boolean | string[];

export interface RegistryEntry {
  type: 'REG_SZ' | 'REG_DWORD' | 'REG_BINARY' | 'REG_MULTI_SZ' | 'REG_EXPAND_SZ' | 'REG_QWORD';
  value: RegistryValue;
}
export const defaultRegistry: Record<string, Record<string, RegistryEntry>> = {
  'HKEY_CURRENT_USER\\Software\\ObsidianOS\\Desktop': {
    Wallpaper: { type: 'REG_SZ', value: 'default' },
    WallpaperStyle: { type: 'REG_DWORD', value: 2 },
    IconSize: { type: 'REG_DWORD', value: 48 },
    ShowDesktopIcons: { type: 'REG_DWORD', value: 1 },
  },
  'HKEY_CURRENT_USER\\Software\\ObsidianOS\\Themes': {
    CurrentTheme: { type: 'REG_SZ', value: 'dark' },
    AccentColor: { type: 'REG_SZ', value: '#6366f1' },
    TransparencyEnabled: { type: 'REG_DWORD', value: 1 },
    AnimationSpeed: { type: 'REG_SZ', value: 'normal' },
  },
  'HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar': {
    Position: { type: 'REG_SZ', value: 'bottom' },
    Alignment: { type: 'REG_SZ', value: 'center' },
    AutoHide: { type: 'REG_DWORD', value: 0 },
    ShowSearch: { type: 'REG_DWORD', value: 1 },
    ShowWidgets: { type: 'REG_DWORD', value: 1 },
    ShowTaskView: { type: 'REG_DWORD', value: 1 },
    Size: { type: 'REG_SZ', value: 'medium' },
  },
  'HKEY_CURRENT_USER\\Software\\ObsidianOS\\Explorer': {
    ShowHiddenFiles: { type: 'REG_DWORD', value: 0 },
    ShowFileExtensions: { type: 'REG_DWORD', value: 1 },
    DefaultView: { type: 'REG_SZ', value: 'details' },
  },
  'HKEY_LOCAL_MACHINE\\SOFTWARE\\ObsidianOS\\CurrentVersion': {
    ProductName: { type: 'REG_SZ', value: 'ObsidianOS' },
    DisplayVersion: { type: 'REG_SZ', value: '24H2' },
    CurrentBuild: { type: 'REG_SZ', value: '26100' },
    BuildLabEx: { type: 'REG_SZ', value: '26100.1.amd64fre.ge_release.240331-1435' },
    EditionID: { type: 'REG_SZ', value: 'Professional' },
    InstallationType: { type: 'REG_SZ', value: 'Client' },
    RegisteredOwner: { type: 'REG_SZ', value: 'User' },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment': {
    OS: { type: 'REG_SZ', value: 'ObsidianOS_NT' },
    COMPUTERNAME: { type: 'REG_SZ', value: 'OBSIDIAN-PC' },
    SYSTEMROOT: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS' },
    PROCESSOR_ARCHITECTURE: { type: 'REG_SZ', value: 'AMD64' },
    NUMBER_OF_PROCESSORS: { type: 'REG_SZ', value: '8' },
    PATH: { type: 'REG_EXPAND_SZ', value: '%SystemRoot%\\System32;%SystemRoot%;%SystemRoot%\\System32\\Wbem' },
    TEMP: { type: 'REG_EXPAND_SZ', value: 'C:\\Users\\User\\AppData\\Local\\Temp' },
    TMP: { type: 'REG_EXPAND_SZ', value: 'C:\\Users\\User\\AppData\\Local\\Temp' },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management': {
    PhysicalMemoryMB: { type: 'REG_DWORD', value: 8192 },
    PagingFileLimit: { type: 'REG_DWORD', value: 16384 },
    VirtualMemoryEnabled: { type: 'REG_DWORD', value: 1 },
  },
  'HKEY_CLASSES_ROOT\\.txt': {
    ContentType: { type: 'REG_SZ', value: 'text/plain' },
    DefaultApp: { type: 'REG_SZ', value: 'notepad' },
  },
  'HKEY_CLASSES_ROOT\\.html': {
    ContentType: { type: 'REG_SZ', value: 'text/html' },
    DefaultApp: { type: 'REG_SZ', value: 'browser' },
  },
  'HKEY_CLASSES_ROOT\\.htm': {
    ContentType: { type: 'REG_SZ', value: 'text/html' },
    DefaultApp: { type: 'REG_SZ', value: 'browser' },
  },
  'HKEY_CLASSES_ROOT\\.js': {
    ContentType: { type: 'REG_SZ', value: 'application/javascript' },
    DefaultApp: { type: 'REG_SZ', value: 'notepad' },
  },
  'HKEY_CLASSES_ROOT\\.json': {
    ContentType: { type: 'REG_SZ', value: 'application/json' },
    DefaultApp: { type: 'REG_SZ', value: 'notepad' },
  },
  'HKEY_CLASSES_ROOT\\.ini': {
    ContentType: { type: 'REG_SZ', value: 'text/plain' },
    DefaultApp: { type: 'REG_SZ', value: 'notepad' },
  },
  'HKEY_CLASSES_ROOT\\.webm': {
    ContentType: { type: 'REG_SZ', value: 'video/webm' },
    DefaultApp: { type: 'REG_SZ', value: 'media-player' },
  },
  'HKEY_CLASSES_ROOT\\.mp4': {
    ContentType: { type: 'REG_SZ', value: 'video/mp4' },
    DefaultApp: { type: 'REG_SZ', value: 'media-player' },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\LiveMode': {
    ApiUrl: { type: 'REG_SZ', value: '' },
    CloudSyncEnabled: { type: 'REG_DWORD', value: 1 },
    LastSync: { type: 'REG_SZ', value: '' },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\Setup': {
    SetupInProgress: { type: 'REG_DWORD', value: typeof window !== 'undefined' && localStorage.getItem('obsidianos-setup-completed') === 'true' ? 0 : 1 },
    OOBEInProgress:  { type: 'REG_DWORD', value: typeof window !== 'undefined' && localStorage.getItem('obsidianos-setup-completed') === 'true' ? 0 : 1 },
  },
  // ── Servicos (Fase 3 — SCM real: services.obx / svchost.obx) ─────────────
  // Cada chave define um servico. O SCM (services.obx) le esta hive, registra
  // ServiceEntry e inicia os com Start 0/1/2. Type 0x10 = processo proprio,
  // 0x20 = hospedado no svchost.obx (HostModule = payload).
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services': {},
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\lsass': {
    DisplayName: { type: 'REG_SZ', value: 'Local Security Authority Process' },
    Description: { type: 'REG_SZ', value: 'Valida credenciais e gerencia politicas de seguranca.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS\\System32\\lsass.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x10 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\SearchHost': {
    DisplayName: { type: 'REG_SZ', value: 'Search Host' },
    Description: { type: 'REG_SZ', value: 'Indexa arquivos e aplicativos para busca.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS\\System32\\SearchHost.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x10 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\RuntimeBroker': {
    DisplayName: { type: 'REG_SZ', value: 'Runtime Broker' },
    Description: { type: 'REG_SZ', value: 'Gerencia permissoes e isolamento de aplicativos.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS\\System32\\RuntimeBroker.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x10 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\spoolsv': {
    DisplayName: { type: 'REG_SZ', value: 'Print Spooler' },
    Description: { type: 'REG_SZ', value: 'Gerencia filas de impressao e sessoes de driver.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS\\System32\\spoolsv.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x10 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\ctfmon': {
    DisplayName: { type: 'REG_SZ', value: 'CTF Loader' },
    Description: { type: 'REG_SZ', value: 'Monitor de servicos de texto e entrada.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS\\System32\\ctfmon.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x10 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\conhost': {
    DisplayName: { type: 'REG_SZ', value: 'Console Host' },
    Description: { type: 'REG_SZ', value: 'Host de console para janelas de terminal.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: 'C:\\ObsidianOS\\System32\\conhost.obx' },
    Start: { type: 'REG_DWORD', value: 3 },
    Type: { type: 'REG_DWORD', value: 0x10 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\sihost': {
    DisplayName: { type: 'REG_SZ', value: 'Shell Infrastructure Host' },
    Description: { type: 'REG_SZ', value: 'Hospeda componentes da infraestrutura do shell.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: '%SystemRoot%\\System32\\svchost.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x20 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
    SvchostGroup: { type: 'REG_SZ', value: 'apphost' },
    HostModule: { type: 'REG_SZ', value: 'C:\\ObsidianOS\\System32\\sihost.obx' },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\taskhostw': {
    DisplayName: { type: 'REG_SZ', value: 'Task Host Window' },
    Description: { type: 'REG_SZ', value: 'Hospeda tarefas em segundo plano do sistema.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: '%SystemRoot%\\System32\\svchost.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x20 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
    SvchostGroup: { type: 'REG_SZ', value: 'apphost' },
    HostModule: { type: 'REG_SZ', value: 'C:\\ObsidianOS\\System32\\taskhostw.obx' },
  },
  'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\fontdrvhost': {
    DisplayName: { type: 'REG_SZ', value: 'User-mode Font Driver Host' },
    Description: { type: 'REG_SZ', value: 'Hospeda o driver de fontes em modo de usuario.' },
    ImagePath: { type: 'REG_EXPAND_SZ', value: '%SystemRoot%\\System32\\svchost.obx' },
    Start: { type: 'REG_DWORD', value: 2 },
    Type: { type: 'REG_DWORD', value: 0x20 },
    ObjectName: { type: 'REG_SZ', value: 'LocalSystem' },
    DependOnService: { type: 'REG_MULTI_SZ', value: [] },
    SvchostGroup: { type: 'REG_SZ', value: 'apphost' },
    HostModule: { type: 'REG_SZ', value: 'C:\\ObsidianOS\\System32\\fontdrvhost.obx' },
  },
  // SAM / SECURITY: esqueleto de contas e politicas de seguranca
  'HKEY_LOCAL_MACHINE\\SAM\\Domains\\Account': {},
  'HKEY_LOCAL_MACHINE\\SECURITY\\Policy': {},
};

