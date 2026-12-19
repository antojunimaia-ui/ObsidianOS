// ============================================
// Settings App
// ============================================
import { useState } from 'react';
import { useSystem } from '../../stores/systemStore';
import { useRegistry } from '../../stores/registry';
import kernel from '../../core/kernel';
import './Settings.css';

const sections = [
  { id: 'system', label: 'Sistema', icon: '💻' },
  { id: 'display', label: 'Tela', icon: '🖥️' },
  { id: 'personalization', label: 'Personalização', icon: '🎨' },
  { id: 'network', label: 'Rede e Internet', icon: '🌐' },
  { id: 'apps', label: 'Aplicativos', icon: '📦' },
  { id: 'accounts', label: 'Contas', icon: '👤' },
  { id: 'privacy', label: 'Privacidade', icon: '🔒' },
  { id: 'update', label: 'Atualização', icon: '🔄' },
  { id: 'about', label: 'Sobre', icon: 'ℹ️' },
];

export default function SettingsApp({ }: { windowId: string }) {
  const [activeSection, setActiveSection] = useState('personalization');
  const { theme, setTheme, currentUser, volume, setVolume, brightness, setBrightness } = useSystem();
  const { getValue } = useRegistry();

  const accentColors = [
    '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316',
    '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#64748b',
  ];

  const taskbarPosition = String(useRegistry(s => s.hives['HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar']?.Position?.value || 'bottom'));
  const taskbarAlignment = String(useRegistry(s => s.hives['HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar']?.Alignment?.value || 'center'));

  const registry = useRegistry(s => s.hives);
  const desktopReg = registry['HKEY_CURRENT_USER\\Software\\ObsidianOS\\Desktop'];
  const explorerReg = registry['HKEY_CURRENT_USER\\Software\\ObsidianOS\\Explorer'];
  const taskbarReg = registry['HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar'];
  const memoryReg = registry['HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management'];
  const setRegValue = (path: string, type: 'REG_DWORD' | 'REG_SZ', value: number | string) =>
    useRegistry.getState().setValue(path, type, value);
  const regBool = (key: Record<string, { value: unknown }> | undefined, name: string, fallback: boolean) => {
    const v = key?.[name]?.value;
    if (v === undefined || v === null) return fallback;
    return !(v === 0 || v === '0' || v === false);
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'personalization':
        return (
          <div className="settings-content-inner">
            <h2>Personalização</h2>

            <div className="settings-card">
              <h3>Tema</h3>
              <div className="settings-theme-selector">
                <button
                  className={`theme-option ${theme.mode === 'dark' ? 'active' : ''}`}
                  onClick={() => setTheme({ mode: 'dark' })}
                >
                  <div className="theme-preview dark-preview" />
                  <span>Escuro</span>
                </button>
                <button
                  className={`theme-option ${theme.mode === 'light' ? 'active' : ''}`}
                  onClick={() => setTheme({ mode: 'light' })}
                >
                  <div className="theme-preview light-preview" />
                  <span>Claro</span>
                </button>
              </div>
            </div>

            <div className="settings-card">
              <h3>Cor de destaque</h3>
              <div className="settings-accent-grid">
                {accentColors.map(color => (
                  <button
                    key={color}
                    className={`accent-option ${theme.accentColor === color ? 'active' : ''}`}
                    style={{ background: color }}
                    onClick={() => {
                      setTheme({ accentColor: color });
                      document.documentElement.style.setProperty('--accent', color);
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="settings-card">
              <h3>Plano de Fundo</h3>
              <div className="settings-wallpaper-grid">
                <button
                  className={`wallpaper-option ${(!theme.wallpaper || theme.wallpaper === 'default') ? 'active' : ''}`}
                  onClick={() => setTheme({ wallpaper: 'default' })}
                >
                  <div className="wallpaper-thumb" style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)' }} />
                  <span className="wallpaper-label">Padrão</span>
                </button>
                <button
                  className={`wallpaper-option ${theme.wallpaper === 'abstract.png' ? 'active' : ''}`}
                  onClick={() => setTheme({ wallpaper: 'abstract.png' })}
                >
                  <div className="wallpaper-thumb" style={{ backgroundImage: 'url(/Wallpapers/abstract.png)' }} />
                  <span className="wallpaper-label">Abstrato</span>
                </button>
                <button
                  className={`wallpaper-option ${theme.wallpaper === 'nature.png' ? 'active' : ''}`}
                  onClick={() => setTheme({ wallpaper: 'nature.png' })}
                >
                  <div className="wallpaper-thumb" style={{ backgroundImage: 'url(/Wallpapers/nature.png)' }} />
                  <span className="wallpaper-label">Natureza</span>
                </button>
                <button
                  className={`wallpaper-option ${theme.wallpaper === 'city.png' ? 'active' : ''}`}
                  onClick={() => setTheme({ wallpaper: 'city.png' })}
                >
                  <div className="wallpaper-thumb" style={{ backgroundImage: 'url(/Wallpapers/city.png)' }} />
                  <span className="wallpaper-label">Cidade</span>
                </button>
              </div>
            </div>

            <div className="settings-card">
              <h3>Efeitos de transparência</h3>
              <div className="settings-toggle-row">
                <div>
                  <span className="settings-label">Transparência</span>
                  <span className="settings-desc">Efeitos de transparência e acrílico</span>
                </div>
                <button
                  className={`settings-toggle ${theme.transparency ? 'on' : ''}`}
                  onClick={() => setTheme({ transparency: !theme.transparency })}
                >
                  <div className="toggle-thumb" />
                </button>
              </div>
            </div>

            <div className="settings-card">
              <h3>Barra de Tarefas</h3>
              
              <div className="settings-toggle-row">
                <div>
                  <span className="settings-label">Posição da Barra</span>
                  <span className="settings-desc">Onde a barra de tarefas aparece na tela</span>
                </div>
                <select 
                  className="settings-select"
                  value={taskbarPosition}
                  onChange={(e) => {
                    const { setValue } = useRegistry.getState();
                    setValue('HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar\\Position', 'REG_SZ', e.target.value);
                  }}
                >
                  <option value="bottom">Abaixo</option>
                  <option value="top">Acima</option>
                  <option value="left">Esquerda</option>
                  <option value="right">Direita</option>
                </select>
              </div>

              <div className="settings-toggle-row" style={{ marginTop: '16px' }}>
                <div>
                  <span className="settings-label">Alinhamento dos Ícones</span>
                  <span className="settings-desc">Posição dos ícones dos aplicativos</span>
                </div>
                <select 
                  className="settings-select"
                  value={taskbarAlignment}
                  onChange={(e) => {
                    const { setValue } = useRegistry.getState();
                    setValue('HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar\\Alignment', 'REG_SZ', e.target.value);
                  }}
                >
                  <option value="center">Centralizado</option>
                  <option value="left">À esquerda</option>
                </select>
              </div>

              <div className="settings-toggle-row" style={{ marginTop: '16px' }}>
                <div>
                  <span className="settings-label">Tamanho da Barra</span>
                  <span className="settings-desc">Altura da barra de tarefas</span>
                </div>
                <select
                  className="settings-select"
                  value={String(taskbarReg?.Size?.value || 'medium')}
                  onChange={(e) => setRegValue('HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar\\Size', 'REG_SZ', e.target.value)}
                >
                  <option value="small">Pequena</option>
                  <option value="medium">Média</option>
                  <option value="large">Grande</option>
                </select>
              </div>

              {([
                ['AutoHide', 'Ocultar automaticamente', 'Recolhe a barra até uma faixa fina; revela ao passar o mouse'],
                ['ShowSearch', 'Mostrar botão de pesquisa', 'Botão que abre a pesquisa do menu Iniciar'],
                ['ShowTaskView', 'Mostrar Exibição de Tarefas', 'Botão de visão geral das janelas abertas'],
                ['ShowWidgets', 'Mostrar Widgets', 'Painel com relógio, uptime e uso de RAM/CPU'],
              ] as const).map(([name, label, desc]) => (
                <div className="settings-toggle-row" style={{ marginTop: '16px' }} key={name}>
                  <div>
                    <span className="settings-label">{label}</span>
                    <span className="settings-desc">{desc}</span>
                  </div>
                  <button
                    className={`settings-toggle ${regBool(taskbarReg, name, true) ? 'on' : ''}`}
                    onClick={() => setRegValue(
                      `HKEY_CURRENT_USER\\Software\\ObsidianOS\\Taskbar\\${name}`,
                      'REG_DWORD',
                      regBool(taskbarReg, name, true) ? 0 : 1
                    )}
                  >
                    <div className="toggle-thumb" />
                  </button>
                </div>
              ))}
            </div>

            <div className="settings-card">
              <h3>Área de Trabalho</h3>
              <div className="settings-toggle-row">
                <div>
                  <span className="settings-label">Mostrar ícones da área de trabalho</span>
                  <span className="settings-desc">Exibe ou oculta os ícones no desktop</span>
                </div>
                <button
                  className={`settings-toggle ${regBool(desktopReg, 'ShowDesktopIcons', true) ? 'on' : ''}`}
                  onClick={() => setRegValue(
                    'HKEY_CURRENT_USER\\Software\\ObsidianOS\\Desktop\\ShowDesktopIcons',
                    'REG_DWORD',
                    regBool(desktopReg, 'ShowDesktopIcons', true) ? 0 : 1
                  )}
                >
                  <div className="toggle-thumb" />
                </button>
              </div>
              <div className="settings-toggle-row" style={{ marginTop: '16px' }}>
                <div>
                  <span className="settings-label">Tamanho dos ícones</span>
                  <span className="settings-desc">Tamanho e espaçamento da grade do desktop</span>
                </div>
                <select
                  className="settings-select"
                  value={String(desktopReg?.IconSize?.value ?? 48)}
                  onChange={(e) => setRegValue('HKEY_CURRENT_USER\\Software\\ObsidianOS\\Desktop\\IconSize', 'REG_DWORD', Number(e.target.value))}
                >
                  <option value="32">Pequeno</option>
                  <option value="48">Médio</option>
                  <option value="80">Grande</option>
                </select>
              </div>
            </div>

            <div className="settings-card">
              <h3>Explorador de Arquivos</h3>
              {([
                ['ShowHiddenFiles', 'Mostrar arquivos ocultos', 'Exibe itens com atributo oculto'],
                ['ShowFileExtensions', 'Mostrar extensões de arquivo', 'Exibe a extensão no nome dos arquivos'],
              ] as const).map(([name, label, desc]) => (
                <div className="settings-toggle-row" style={{ marginTop: '12px' }} key={name}>
                  <div>
                    <span className="settings-label">{label}</span>
                    <span className="settings-desc">{desc}</span>
                  </div>
                  <button
                    className={`settings-toggle ${regBool(explorerReg, name, name === 'ShowFileExtensions') ? 'on' : ''}`}
                    onClick={() => {
                      const fallback = name === 'ShowFileExtensions';
                      setRegValue(
                        `HKEY_CURRENT_USER\\Software\\ObsidianOS\\Explorer\\${name}`,
                        'REG_DWORD',
                        regBool(explorerReg, name, fallback) ? 0 : 1
                      );
                    }}
                  >
                    <div className="toggle-thumb" />
                  </button>
                </div>
              ))}
              <div className="settings-toggle-row" style={{ marginTop: '16px' }}>
                <div>
                  <span className="settings-label">Exibição padrão</span>
                  <span className="settings-desc">Modo inicial das pastas do Explorer</span>
                </div>
                <select
                  className="settings-select"
                  value={String(explorerReg?.DefaultView?.value ?? 'details')}
                  onChange={(e) => setRegValue('HKEY_CURRENT_USER\\Software\\ObsidianOS\\Explorer\\DefaultView', 'REG_SZ', e.target.value)}
                >
                  <option value="details">Detalhes</option>
                  <option value="list">Lista</option>
                  <option value="grid">Grade</option>
                </select>
              </div>
            </div>
          </div>
        );

      case 'system':
        return (
          <div className="settings-content-inner">
            <h2>Sistema</h2>
            <div className="settings-card">
              <h3>Som</h3>
              <div className="settings-slider-row">
                <span>Volume</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="settings-slider"
                />
                <span>{volume}%</span>
              </div>
            </div>
            <div className="settings-card">
              <h3>Tela</h3>
              <div className="settings-slider-row">
                <span>Brilho</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="settings-slider"
                />
                <span>{brightness}%</span>
              </div>
            </div>
            <div className="settings-card">
              <h3>Memória Virtual</h3>
              <div className="settings-toggle-row">
                <div>
                  <span className="settings-label">Habilitar memória virtual</span>
                  <span className="settings-desc">Permite exceder a RAM física até o limite de paginação</span>
                </div>
                <button
                  className={`settings-toggle ${regBool(memoryReg, 'VirtualMemoryEnabled', true) ? 'on' : ''}`}
                  onClick={() => setRegValue(
                    'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management\\VirtualMemoryEnabled',
                    'REG_DWORD',
                    regBool(memoryReg, 'VirtualMemoryEnabled', true) ? 0 : 1
                  )}
                >
                  <div className="toggle-thumb" />
                </button>
              </div>
              <div className="settings-toggle-row" style={{ marginTop: '16px' }}>
                <div>
                  <span className="settings-label">Limite do arquivo de paginação (MB)</span>
                  <span className="settings-desc">Valor inválido ou 0 usa o padrão seguro (16384 MB)</span>
                </div>
                <input
                  type="number"
                  className="settings-select"
                  style={{ width: '110px' }}
                  min={0}
                  value={String(memoryReg?.PagingFileLimit?.value ?? 16384)}
                  onChange={(e) => setRegValue(
                    'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management\\PagingFileLimit',
                    'REG_DWORD',
                    Number(e.target.value) || 0
                  )}
                />
              </div>
            </div>
            <div className="settings-card">
              <h3>Recuperação do Sistema</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontWeight: 'bold' }}>Restaurar o PC</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Atenção: A formatação apaga todo seu Disco Local virtual (OPFS) de forma irrecuperável.</span>
                </div>
                <button
                  style={{ background: '#b91c1c', color: 'white', padding: '8px 16px', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                  onClick={() => {
                    kernel.resetSystem(true);
                  }}
                >
                  Formatar Sistema
                </button>
              </div>
            </div>
          </div>
        );

      case 'about':
        return (
          <div className="settings-content-inner">
            <h2>Sobre</h2>
            <div className="settings-card about-card">
              <div className="about-logo">
                <svg width="64" height="64" viewBox="0 0 88 88" fill="none">
                  <rect x="2" y="2" width="38" height="38" rx="4" fill="var(--accent)" opacity="0.9" />
                  <rect x="48" y="2" width="38" height="38" rx="4" fill="var(--accent)" opacity="0.7" />
                  <rect x="2" y="48" width="38" height="38" rx="4" fill="var(--accent)" opacity="0.7" />
                  <rect x="48" y="48" width="38" height="38" rx="4" fill="var(--accent)" opacity="0.5" />
                </svg>
              </div>
              <div className="about-info">
                <div className="about-row"><span>Nome do Dispositivo</span><span>DESKTOP-OBSIDIAN</span></div>
                <div className="about-row"><span>Processador</span><span>ObsidianOS Virtual CPU @ {navigator.hardwareConcurrency || 8} cores</span></div>
                <div className="about-row"><span>RAM</span><span>{(navigator as any).deviceMemory || 8} GB</span></div>
                <div className="about-row"><span>Sistema</span><span>ObsidianOS Professional</span></div>
                <div className="about-row"><span>Edição</span><span>{String(getValue('HKEY_LOCAL_MACHINE\\SOFTWARE\\ObsidianOS\\CurrentVersion\\EditionID') || 'Professional')}</span></div>
                <div className="about-row"><span>Versão</span><span>{String(getValue('HKEY_LOCAL_MACHINE\\SOFTWARE\\ObsidianOS\\CurrentVersion\\DisplayVersion') || '24H2')}</span></div>
                <div className="about-row"><span>Build do SO</span><span>{String(getValue('HKEY_LOCAL_MACHINE\\SOFTWARE\\ObsidianOS\\CurrentVersion\\CurrentBuild') || '26100')}</span></div>
                <div className="about-row"><span>Proprietário</span><span>{currentUser.displayName}</span></div>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="settings-content-inner">
            <h2>{sections.find(s => s.id === activeSection)?.label}</h2>
            <div className="settings-card">
              <p style={{ color: 'var(--text-tertiary)' }}>Esta seção está em desenvolvimento.</p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="settings-app">
      <div className="settings-sidebar">
        <div className="settings-sidebar-header">
          <div className="settings-user-info">
            <div className="settings-avatar">
              <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
            </div>
            <span>{currentUser.displayName}</span>
          </div>
        </div>

        <nav className="settings-nav">
          {sections.map(section => (
            <button
              key={section.id}
              className={`settings-nav-item ${activeSection === section.id ? 'active' : ''}`}
              onClick={() => setActiveSection(section.id)}
            >
              <span className="settings-nav-icon">{section.icon}</span>
              <span>{section.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="settings-content">
        {renderContent()}
      </div>
    </div>
  );
}
