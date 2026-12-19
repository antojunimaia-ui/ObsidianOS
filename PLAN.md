# PLAN — Trazer o `System32` real para o ObsidianOS

> Diretriz: [MISSION.md](MISSION.md). O objetivo nao e encher o `System32` de nomes,
> e sim fazer o OS **morar** la: DLLs com exports reais, servicos que sao processos
> de verdade, drivers que executam `DriverEntry` e hives de registro reais.

---

## Estado atual (auditoria)

### Com codigo real (`dllModules`, `src/core/fs/system.ts`)
| Arquivo | Estado |
|---|---|
| `hal.dll` | OK — CPU, memoria, disco, rede, IRQ, energia, tempo, ACPI |
| `kernel32.dll` | OK — 19 APIs (processo, memoria, arquivo, env, erros) |
| `user32.dll` | OK — render DOM, elementos, MessageLoop |
| `gdi32.dll` | OK — fila de comandos de desenho + Flush |

### Somente fachada (sem codigo executavel)
- DLLs vazias (9): `ntdll`, `advapi32`, `shell32`, `ole32`, `msvcrt`, `combase`,
  `rpcrt4`, `sechost`, `bcryptprimitives` — em `systemExes`, sem `content`.
- `.obx` de sistema (10): `ntoskrnl`, `lsass`, `conhost`, `SearchHost`,
  `RuntimeBroker`, `spoolsv`, `fontdrvhost`, `sihost`, `taskhostw`, `ctfmon`.
- Drivers `.sys` (16): 13 em `drivers.ts` + `volmgr`, `ntfs`, `vss` em `binaries.ts`.
  Todos com `makeSysExe` (so descricao), nenhum executado por `loadDriverAsync`.
- Hives (`config\\SYSTEM|SOFTWARE|SAM|SECURITY`): texto placeholder, desconectados
  do registro vivo em `defaultRegistry.ts`.

### Achados tecnicos
- `kernel.ts:1288` (`loadLibrary`) e `kernel.ts:1088` (`loadDriverAsync`) **ja
  executam** conteudo de DLL/driver via `new Function('OS','kernel', ...)`. O motor
  existe; faltam os arquivos.
- `kernel.ts:1382-1388`: o SDK so pre-carrega `user32.dll` e `gdi32.dll`.
- Duplicacao: `lsass.obx` e stub em `system.ts` e tem codigo real em `binaries.ts`
  (o segundo sobrescreve o primeiro na montagem do FS).
- `ring0Binaries` (`kernel.ts:1362`) cita nomes que podem nao existir no
  `System32` (`smss`, `csrss`, `services`, `svchost`, `explorer`, `wininit`,
  `obslogon`) — conferir na Fase 6.

---

## Fase 1 — `ntdll.dll` (camada base)

Arquivo: `src/core/fs/system.ts` (mover `ntdll.dll` de `systemExes` para `dllModules`).

- [x] Implementar `OS.NTDLL` com:
  - [x] `NtAllocateVirtualMemory` / `NtFreeVirtualMemory` → `OS.allocateMemory`
  - [x] `NtReadVirtualMemory` / `NtWriteVirtualMemory` → `OS.memRead` / `OS.memWrite`
  - [x] `NtQueryInformationProcess` (pid, estado, cwd)
  - [x] `NtQuerySystemInformation` (recursos via `OS.getResources`)
  - [x] `NtQueryPerformanceCounter` / `NtDelayExecution` → `OS.wait`
  - [x] `NtTerminateProcess` → `OS.terminate`
  - [x] `RtlGetVersion`, `RtlInitUnicodeString`, `RtlZeroMemory`, `RtlMoveMemory`
- [x] Suporte a dependencias em `loadLibrary` (`kernel.ts`): carregar `ntdll.dll`
  antes de `kernel32.dll` / `user32.dll` / `gdi32.dll` (ordem de carga + guarda
  contra dupla carga).
- [x] `kernel32.dll` delega a `ntdll` onde fizer sentido (processo, memoria, tempo).
- [x] Teste manual: `.obx` em `SDK\examples` chamando `OS.NTDLL.*` e o mesmo pelo
  OSL/worker. *(smoke test em Node validou `OS.NTDLL.*` e as delegacoes do
  `kernel32`; falta a confirmacao visual no browser/worker)*

**Pronto quando:** `ntdll.dll` tem codigo executavel, e carregado antes das outras
DLLs e `kernel32` usa pelo menos 3 primitivas dele.

---

## Fase 2 — Hives do registro reais

Arquivos: `src/core/fs/system.ts` (`sysConfigFiles`), `src/core/defaultRegistry.ts`,
`src/core/kernel.ts` (regGetValue/regSetValue), `src/stores/registry.ts`.

- [x] Definir formato serializavel das hives (`SYSTEM`, `SOFTWARE`, `SAM`,
  `SECURITY`), por exemplo JSON com chaves/valores/tipos.
- [x] Conteudo inicial de `config\SYSTEM` = `HKLM\SYSTEM\*` (incluindo
  `CurrentControlSet\Services`); `config\SOFTWARE` = `HKLM\SOFTWARE\*`;
  `SAM`/`SECURITY` = contas/seguranca; `DEFAULT` = `HKEY_CURRENT_USER` (sessao
  unica) e `HKEY_CLASSES_ROOT` persiste na hive `SOFTWARE`.
- [x] `regGetValue`/`regSetValue` (kernel) leem e gravam na hive correspondente
  (persistindo via `opfsDriver`); `defaultRegistry.ts` deixa de ser a fonte
  hardcoded e passa a ser apenas seed.
- [x] `stores/registry.ts` continua espelhando reativamente o kernel, sem acessar
  o arquivo diretamente.
- [x] Boot: `ntoskrnl`/`smss` carregam as hives antes de iniciar servicos.

**Pronto quando:** alterar um valor em `HKLM\SOFTWARE` ou `HKLM\SYSTEM` pelo
Regedit (duplo clique no valor, Enter) aparece no arquivo da hive e sobrevive a reload.

> **Status:** implementado em `src/core/registryHives.ts` (formato OBSIDIAN-HIVE v1),
> hives em `sysConfigFiles` (`src/core/fs/system.ts`), carga/semeadura e write-through
> no kernel (`_loadRegistryFromHives`, `_reloadRegistryFromDisk`, `_writeHiveFile`,
> `_persistRegistry`). `fsRepairSystemFiles` nao sobrescreve mais hives. Regedit ganhou
> edicao inline. Smoke test em Node validou roteamento, roundtrip e rejeicao de
> placeholder legado; build OK.

---

## Fase 2.5 — Tornar reais as chaves de registro ja existentes

As hives ja sao fonte de verdade (Fase 2), mas varias chaves da semente ainda sao
dados inertes. Esta fase conecta cada uma a um consumidor real e a um caminho de
escrita (Settings, UI ou Regedit), sem criar atalhos JS/TS paralelos.

### 2.5.1 Ambiente (`HKLM\SYSTEM\...\Session Manager\Environment`)
- [x] `kernel32.GetEnvironmentVariable` / `SetEnvironmentVariable` deixam de usar
  o objeto hardcoded em `src/core/fs/system.ts` e leem/gravam a chave
  `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment`
  (write-through na hive `SYSTEM`).
- [x] Expandir `REG_EXPAND_SZ` (`%SystemRoot%`, `%TEMP%`, etc.) na leitura.
- [x] `OS.getEnv` (`src/core/kernel.ts`) resolve o ambiente a partir do registro;
  apenas `USER` continua vindo da sessao atual.
- [x] `SetEnvironmentVariable` persiste e passa a valer para processos filhos;
  alterar `PATH`/`TEMP` pelo Regedit muda o resultado de `GetEnvironmentVariable`.
- [x] `GetEnvironmentStrings` (opcional) lista todas as variaveis da hive.

**Pronto quando:** definir `TEMP` ou `PATH` no Regedit (hive `SYSTEM`) muda o valor
retornado por `OS.Kernel32.GetEnvironmentVariable` e por scripts OSL/SDK, sem
constantes hardcoded no `kernel32`.

> **Status:** implementado. `OS.getEnv`/`OS.setEnv`/`OS.getEnvStrings` no kernel
> leem/gravam a chave `Environment` da hive `SYSTEM` (case-insensitive,
> `REG_EXPAND_SZ` expandido com `%VAR%`, `USER`/`USERNAME` da sessao).
> `kernel32.GetEnvironmentVariable`/`SetEnvironmentVariable`/`GetEnvironmentStrings`
> delegam para essas syscalls, sem objeto hardcoded. A semente ganhou `COMPUTERNAME`,
> `SYSTEMROOT` e `PATH` com `%SystemRoot%`. Smoke test em Node validou leitura,
> expansao, escrita, remocao e ausencia do objeto hardcoded; build OK.

### 2.5.2 Associacoes de arquivo (`HKEY_CLASSES_ROOT\*`)
- [x] Criar resolucao de associacao no kernel/core lendo
  `HKEY_CLASSES_ROOT\<ext>\DefaultApp` e `ContentType` da hive `SOFTWARE`
  (ex.: `resolveFileAssociation(ext) -> { appId, contentType }`).
- [x] `src/apps/FileExplorer/FileExplorer.tsx:127-129` substitui o `switch`
  hardcoded de extensoes (`txt/ini/js/json -> notepad`, `html -> browser`,
  `webm/mp4 -> media-player`) pela resolucao via registro, com fallback seguro
  para tipos desconhecidos.
- [x] Completo com as extensoes que o Explorer ja abre (`ini`, `json`, `htm`,
  etc.) na semente de `HKEY_CLASSES_ROOT`.
- [x] Alterar `DefaultApp` de `.txt` (ex.: para `obsidian-code`) no Regedit muda
  qual app abre o arquivo no Explorer.
- [x] Validar que abrir arquivo pelo Explorer/Browser respeita a associacao.

**Pronto quando:** nenhum mapa de extensao->app fica hardcoded no FileExplorer;
mudar `HKCR\.txt\DefaultApp` no Regedit muda o app que abre um `.txt`.

> **Status:** implementado. `resolveFileAssociationInRegistry`/`filterRegistryByHive`
> em `src/core/registryHives.ts` e `kernel.resolveFileAssociation` em
> `src/core/kernel.ts` resolvem `HKEY_CLASSES_ROOT\<ext>` (case-insensitive,
> aceita `txt`, `.txt` ou nome completo) contra o registro em memoria (que e
> espelho da hive `SOFTWARE`). O FileExplorer nao tem mais o mapa hardcoded:
> usa `kernel.resolveFileAssociation(ext)` e, sem associacao, registra log e
> nao abre. Semente ganhou `.htm` e `.ini`. Smoke test em Node validou todas as
> extensoes, alteracao de `DefaultApp`, case-insensitivity e ausencia do mapa
> hardcoded; build OK. Browser nao abre arquivos locais por extensao (nao tem
> consumidor de associacao).

### 2.5.3 Desktop, Explorer, Taskbar e Memoria Virtual
- [x] Desktop (`HKCU\Software\ObsidianOS\Desktop`): `IconSize` controla o grid e
  o tamanho dos icones em `Desktop.tsx`; `ShowDesktopIcons` oculta/exibe icones.
  Adicionar controles em Settings (ou usar o Regedit) com efeito imediato.
- [x] Explorer (`HKCU\Software\ObsidianOS\Explorer`): `ShowHiddenFiles` filtra
  arquivos com `attributes.isHidden`; `ShowFileExtensions` controla exibir a
  extensao no nome; `DefaultView` define o `viewMode` inicial (`list`/`grid`/
  `details`) em `FileExplorer.tsx` (hoje e estado local fixo em `'details'`).
- [x] Taskbar (`HKCU\Software\ObsidianOS\Taskbar`): `AutoHide` recolhe a barra,
  `ShowSearch` / `ShowTaskView` / `ShowWidgets` ligam/desligam esses elementos em
  `Taskbar.tsx`/`App.tsx`, `Size` ajusta a altura; `Position`/`Alignment` ja sao
  reais. Expor toggles em Settings.
- [x] Memoria (`HKLM\SYSTEM\...\Memory Management`):
  `VirtualMemoryEnabled` e `PagingFileLimit` passam a ser lidos pelo
  `ResourceManager` (`src/core/kernel/resources.ts`) no boot:
  - com `VirtualMemoryEnabled = 0`, `allocateMemory` que exceda a RAM fisica falha
    (sem pagina virtual);
  - com `VirtualMemoryEnabled = 1`, o excedente vai ate `PagingFileLimit` MB
    (limite real de compromisso) antes de retornar falha/BSOD;
  - `PagingFileLimit` invalido/0 cai para o valor seguro da semente.
- [x] Corrigir a divergencia `Theme` (singular) vs `Themes` (plural):
  `SetupWizard.tsx` e `cloudSync.ts` gravam em
  `HKCU\Software\ObsidianOS\Theme`, mas a semente/consumidores usam
  `HKCU\Software\ObsidianOS\Themes` (`CurrentTheme`, `AccentColor`). Unificar no
  plural e ligar `CurrentTheme`/`AccentColor` ao tema real da UI.
- [x] Atualizar a semente (`defaultRegistry.ts`) para que nenhuma chave existente
  fique sem consumidor ou com caminho errado.

**Pronto quando:** editar cada uma dessas chaves no Regedit (ou nos controles de
Settings) muda o comportamento real do desktop, do Explorer, da taskbar, da
alocacao de memoria e do tema, e sobrevive a reload; nao sobra chave de semente
sem consumidor.

> **Status:** implementado. Desktop le `IconSize`/`ShowDesktopIcons`/`Wallpaper`/
> `WallpaperStyle` da hive `DEFAULT` (grade derivada do tamanho, reorganizacao ao
> vivo, desktop some quando oculto, wallpaper/style aplicados); FileExplorer le
> `ShowHiddenFiles`/`ShowFileExtensions`/`DefaultView` (filtro, nome sem extensao,
> views details/list/grid persistidas no registro); Taskbar le `AutoHide`/`Size`/
> `ShowSearch`/`ShowTaskView`/`ShowWidgets` (auto-hide por CSS, botoes reais de
> busca/task view/widgets, altura da janela em `App.tsx` calculada pelo `Size`);
> Settings ganhou controles para Desktop, Explorer, Taskbar e Memoria Virtual.
> `ResourceManager` ganhou `configureVirtualMemory`/`commitLimitMB` (limite RAM +
> paging, fallback 16384 MB para `PagingFileLimit` invalido/0; overload usa o
> limite de compromisso) e o kernel aplica a chave `Memory Management` no boot e
> a cada edicao. Tema unificado em `Themes`: SetupWizard/cloudSync corrigidos,
> `sysSetTheme` espelha `CurrentTheme`/`AccentColor`/`TransparencyEnabled`/
> `AnimationSpeed`/`Wallpaper` no registro e o kernel reaplica o tema da hive no
> boot/edicao. Smoke test em Node validou os cenarios de RAM/paging/fallback e os
> caminhos de tema; build OK.

---

## Fase 3 — Servicos `.obx` reais + `advapi32.dll` / `sechost.dll`

Arquivos: `src/core/fs/system.ts`, `src/core/defaultRegistry.ts`,
`src/core/fs/binaries.ts`, `src/core/fs/osl.ts`, `src/core/kernel.ts`.

- [x] `advapi32.dll` em `dllModules`:
  - [x] `RegOpenKeyEx`, `RegQueryValueEx`, `RegSetValueEx`, `RegCloseKey`
    (→ `OS.Registry.*`, que usa as hives da Fase 2)
  - [x] `OpenProcessToken`, `GetTokenInformation`, `LookupAccountSid`
  - [x] `StartService`, `ControlService`, `QueryServiceStatus`
- [x] `sechost.dll` em `dllModules`: helpers de LSA/SCM sobre `advapi32`.
- [x] Registrar servicos em `HKLM\SYSTEM\CurrentControlSet\Services\<nome>` com
  `ImagePath`, `Start` (0-4), `Type`, `ObjectName`, `Dependencias`.
- [x] `services.obx` + `svchost.obx`: SCM generico que le a chave `Services`,
  cria processo host, expoe start/stop/status e atualiza `ServiceEntry`.
- [x] Migrar stubs para `.obx` reais:
  - [x] `lsass.obx` (unificar com `binaries.ts`, remover stub de `system.ts`)
  - [x] `SearchHost.obx`, `RuntimeBroker.obx`, `spoolsv.obx`, `sihost.obx`,
    `taskhostw.obx`, `fontdrvhost.obx`, `ctfmon.obx`, `conhost.obx`
- [x] Remover logica de servico que estiver em TS dentro de `kernel.ts`/stores
  para os `.obx` (ou deixar ponte fina justificada).
- [x] Task Manager/Notifications passam a refletir estado real dos servicos.

**Pronto quando:** todos os servicos do `System32` aparecem como processos com
codigo executavel, sao dirigidos pela chave `Services` e sobrevivem a
stop/start manual via Terminal/Regedit.

> **Status:** implementado. `services.obx` (SCM, ring-0) le
> `HKLM\SYSTEM\CurrentControlSet\Services\*`, registra `ServiceEntry` (via
> `OS.registerService`), inicia auto-start (`Start` 0/1/2) e hospeda
> compartilhados (`Type=0x20`) sob `svchost.obx` (grupo `SvchostGroup`,
> carregando `HostModule` como payload no host). `advapi32.dll`/`sechost.dll`
> ganharam exports reais (registro via `OS.Registry.*`, tokens/LSA e SCM via
> `kernel.scmCommand`). `system.ts` nao lista mais os servicos migrados como
> stub; `loadShell` nao cria mais `SearchHost` (SCM e a fonte). Ponte fina
> justificada: `kernel.scmCommand`/`kernel.setServicePid` roteiam IPC para o
> SCM — a logica de servico vive nos artefatos. OSL ganhou `spawn_async` e
> `svc_*`; `cmd.osl` ganhou o comando `sc`. Task Manager ganhou a aba
> "Servicos" (start/stop reais) e o SCM emite notificacoes via `OS.notify`
> (consumidas pelo `systemStore`). Smoke test em Node validou a semente, os
> binarios, `advapi32`/`sechost` e o parse de todos os OSL; browser validou
> boot, servicos running/stopped, stop/start via SCM e via UI, e auth LSA via
> `lsass.obx` (IPC). `npm run build` OK; sem erros novos de ESLint.

---

## Fase 4 — Drivers `.sys` reais

Arquivos: `src/core/fs/drivers.ts`, `src/core/fs/binaries.ts`, `src/core/kernel.ts`
(`loadDriverAsync`), `src/core/kernel/resources.ts`.

- [ ] Definir contrato de driver em JS: `DriverEntry(OS, kernel)` -> retorna
  `{ name, type, start, unload }`; registrar como `DriverEntry` real.
- [ ] Armazenamento: `ntfs.sys`, `disk.sys`, `volmgr.sys`, `vss.sys` (FS/volume).
- [ ] Barramento/plataforma: `pci.sys`, `acpi.sys`, `display.sys`, `hid.sys`,
  `kbdclass.sys`, `mouclass.sys`.
- [ ] Rede: `netio.sys`, `tcpip.sys`, `ndis.sys`.
- [ ] Audio/filtro/framework: `hdaudio.sys`, `fltMgr.sys`, `Wdf01000.sys`.
- [ ] Boot: `loadDriverAsync` le a chave `Services` (Fase 2/3), respeita `Start`
  e dependencias, reporta falha como erro de boot.

**Pronto quando:** todos os 16 `.sys` tem codigo, executam `DriverEntry` no boot
em ordem de dependencia e aparecem em `getAllDrivers()`.

---

## Fase 5 — DLLs de shell, COM e runtime

Arquivo: `src/core/fs/system.ts` (`dllModules`).

- [ ] `shell32.dll`: operacoes de shell, atalhos, icones, lixeira — mover logica de
  `Desktop.tsx`, `StartMenu.tsx`, `FileExplorer.tsx`.
- [ ] `ole32.dll` + `combase.dll`: `CoInitialize`, `CoCreateInstance`,
  `CoTaskMemAlloc`; descoberta via `HKLM\SOFTWARE\Classes` (hive da Fase 2).
- [ ] `rpcrt4.dll`: RPC local (endpoint mapper, chamadas entre processos).
- [ ] `bcryptprimitives.dll`: hash/ALE (`BCryptHashData`), usado por `lsass` e
  LockScreen.
- [ ] `msvcrt.dll`: `malloc`/`free`, string, `printf` para `.obx`.
- [ ] Pre-carga no SDK/worker (`kernel.ts:1382-1388` e `:1537`): incluir as DLLs
  necessarias em cada contexto sem carregar tudo em todos.

**Pronto quando:** as 9 DLLs em `systemExes` viraram `dllModules` executaveis, com
pelo menos uma API consumida por um app/servico real e sem logica de shell/COM
presa em componentes React.

---

## Fase 6 — Consolidacao, PMEM e docs

- [ ] Remover duplicata de `lsass.obx` e alinhar `ring0Binaries` (`kernel.ts:1362`)
  com os arquivos existentes.
- [ ] Remover stubs orfaos ou justificar cada um (ex.: `ntoskrnl.obx` como
  metadata vs codigo real).
- [ ] Regerar `src/core/pm/system.pm` / `system-image.ts` caso a imagem PMEM
  referencie o conteudo do `System32`.
- [ ] Atualizar `README.md` (secao de estrutura e Estado do System32).
- [ ] Atualizar `MISSION.md`/este plano se alguma fase mudar de escopo.

**Pronto quando:** `npm run build && npm run lint` limpos, nenhum arquivo do
`System32` com codigo de verdade listado como stub, e o README reflete o estado
real.

---

## Ordem resumida

| # | Entrega | Depende de | Destrava |
|---|---|---|---|
| 1 | `ntdll.dll` + ordem de carga | — | camada baixa para todo `.obx`/DLL |
| 2 | Hives do registro reais | — | servicos, drivers, associacoes |
| 2.5 | Consumidores reais das chaves ja existentes (env, HKCR, desktop/explorer/taskbar, memoria virtual, tema) | 2 | tira dados inertes da semente, prepara servicos/associacoes |
| 3 | `advapi32`/`sechost` + servicos `.obx` | 1, 2, 2.5 | SCM real, processos de servico |
| 4 | Drivers `.sys` reais | 2, 3 | boot real por `Start`/dependencias |
| 5 | `shell32`/COM/`msvcrt`/etc. | 2, 3 | tirar logica de shell de React |
| 6 | Consolidacao, PMEM, docs | 1-5 | fechamento |

## Criterio de aceite geral

- Todo `.dll`/`.sys`/`.obx` de sistema tem codigo executavel ou e explicitamente
  metadata justificada no README.
- Nenhuma chave da semente do registro fica sem consumidor real ou com caminho
  divergente da UI (Fase 2.5).
- Pelo menos um servico e um driver sao configurados pela hive `SYSTEM` e nao por
  arrays TS.
- Nenhuma migracao cria atalho JS/TS novo para algo que um artefato do OS resolve.
- `npm run build` e `npm run lint` passam a cada fase.
