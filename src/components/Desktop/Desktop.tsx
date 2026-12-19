// ============================================
// Desktop Component — with draggable icons + drop from FileExplorer
// ============================================
import { useState, useCallback, useRef, useEffect } from 'react';
import { useSystem } from '../../stores/systemStore';
import { useRegistry } from '../../stores/registry';
import { useWindowManager } from '../../stores/windowManager';
import { useProcessManager } from '../../stores/processManager';
import { useContextMenuStore } from '../../stores/contextMenuStore';
import { useAppRegistry } from '../../core/appRegistry';
import { useRubberBand } from '../../hooks/useRubberBand';
import defaultWallpaper from '../../assets/wallpapers/default.png';
import './Desktop.css';

const DESKTOP_REG_KEY = 'HKEY_CURRENT_USER\\Software\\ObsidianOS\\Desktop';

// ── Types ─────────────────────────────────────────────────────────────────────

interface DesktopIconData {
  id: string;
  name: string;
  icon: string;
  appId: string;
  /** position in px relative to desktop container */
  x: number;
  y: number;
}

// ── Grid snap helper ─────────────────────────────────────────────────────────
// Cell size derives from Desktop\IconSize in the registry (default 48 -> 88px).
function iconCellSize(iconSize: number): number {
  return Math.max(64, Math.round(iconSize + 40));
}
function snapToGrid(v: number, cell: number) { return Math.round(v / cell) * cell; }

/** Returns the nearest free grid cell, spiraling outward from (x, y) */
function findFreeCell(
  x: number, y: number,
  occupied: { x: number; y: number }[],
  desktopW: number,
  desktopH: number,
  cell: number
): { x: number; y: number } {
  const snappedX = snapToGrid(x, cell);
  const snappedY = snapToGrid(y, cell);

  const isOccupied = (cx: number, cy: number) =>
    occupied.some(o => o.x === cx && o.y === cy);

  if (!isOccupied(snappedX, snappedY)) return { x: snappedX, y: snappedY };

  // Spiral search: try increasing radius
  for (let r = 1; r < 20; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue; // only shell
        const cx = snappedX + dx * cell;
        const cy = snappedY + dy * cell;
        if (cx < 0 || cy < 0 || cx + cell > desktopW || cy + cell > desktopH) continue;
        if (!isOccupied(cx, cy)) return { x: cx, y: cy };
      }
    }
  }
  return { x: snappedX, y: snappedY }; // fallback
}

// ── Default icon layout (column-first, cell-sized grid) ──────────────────────
function buildDefaultIcons(cell: number = 88): DesktopIconData[] {
  const raw = [
    { id: 'recycle',       name: 'Lixeira',                  icon: '🗑️',  appId: '' },
    { id: 'explorer',      name: 'Explorador de Arquivos',   icon: '📁',  appId: 'file-explorer' },
    { id: 'terminal',      name: 'Terminal',                 icon: '💻',  appId: 'terminal' },
    { id: 'notepad',       name: 'Bloco de Notas',           icon: '📝',  appId: 'notepad' },
    { id: 'browser',       name: 'Navegador',                icon: '🌐',  appId: 'browser' },
    { id: 'settings',      name: 'Configurações',            icon: '⚙️',  appId: 'settings' },
    { id: 'obsidian-code', name: 'Obsidian Code',            icon: '⚡',  appId: 'obsidian-code' },
    { id: 'obs-record',    name: 'ObS Record',               icon: '🎥',  appId: 'obs-record' },
    { id: 'calc-gdi',      name: 'Calculadora GDI',          icon: '🧮',  appId: 'sdk:calc_gdi.obx' },
    { id: 'doom',          name: 'DOOM',                     icon: '👹',  appId: 'doom' },
  ];
  return raw.map((icon, i) => ({
    ...icon,
    x: 12,
    y: 12 + i * cell,
  }));
}

const STORAGE_KEY = 'obsidianos-desktop-icons-v1';

function loadIcons(): DesktopIconData[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch { /* ignore */ }
  return buildDefaultIcons();
}

function saveIcons(icons: DesktopIconData[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(icons));
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function Desktop() {
  const { closeStartMenu, theme } = useSystem();
  const desktopReg = useRegistry(s => s.hives[DESKTOP_REG_KEY]);
  const openWindow = useWindowManager(s => s.openWindow);
  const createProcess = useProcessManager(s => s.createProcess);
  const { openContextMenu } = useContextMenuStore();

  // Personalization driven by the registry (HKCU\Software\ObsidianOS\Desktop).
  const parsedIconSize = Number(desktopReg?.IconSize?.value ?? 48);
  const iconSize = Number.isFinite(parsedIconSize) ? Math.min(128, Math.max(24, parsedIconSize)) : 48;
  const cellSize = iconCellSize(iconSize);
  const showDesktopIconsRaw = desktopReg?.ShowDesktopIcons?.value;
  const showDesktopIcons = !(showDesktopIconsRaw === 0 || showDesktopIconsRaw === '0' || showDesktopIconsRaw === false);
  const wallpaperStyle = Number(desktopReg?.WallpaperStyle?.value ?? 2);

  const [icons, setIcons] = useState<DesktopIconData[]>(() => loadIcons());
  const [selectedIcons, setSelectedIcons] = useState<Set<string>>(new Set());
  const [dragOver, setDragOver] = useState(false);

  const iconRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const desktopRef = useRef<HTMLDivElement>(null);

  // Re-resolve positions whenever the registry icon size changes the grid cell.
  useEffect(() => {
    const desktop = desktopRef.current;
    const dw = desktop?.clientWidth || 1400;
    const dh = desktop?.clientHeight || 900;
    setIcons(prev => {
      const occupied: { x: number; y: number }[] = [];
      let changed = false;
      const next = prev.map(ic => {
        const { x, y } = findFreeCell(ic.x, ic.y, occupied, dw, dh, cellSize);
        occupied.push({ x, y });
        if (x !== ic.x || y !== ic.y) changed = true;
        return { ...ic, x, y };
      });
      return changed ? next : prev;
    });
  }, [cellSize]);

  // Persist whenever icons change
  useEffect(() => { saveIcons(icons); }, [icons]);

  // ── Rubber band selection ──────────────────────────────────────────────────
  const getItemRects = useCallback(() => {
    const map = new Map<string, DOMRect>();
    iconRefs.current.forEach((el, key) => {
      if (el) map.set(key, el.getBoundingClientRect());
    });
    return map;
  }, []);

  const { selectionRect, onMouseDown: rubberBandMouseDown, containerRef } = useRubberBand({
    onSelectionChange: (keys) => setSelectedIcons(new Set(keys)),
    getItemRects,
  });

  // ── Open app ──────────────────────────────────────────────────────────────
  const handleOpenApp = useCallback((appId: string) => {
    if (!appId) return;
    // Read directly from store at call time — avoids stale closure
    const app = useAppRegistry.getState().apps[appId];
    if (!app) return;
    const pid = createProcess(app.id, app.name, app.icon);
    openWindow({
      title: app.name, icon: app.icon, appId: app.id,
      width: app.defaultWidth, height: app.defaultHeight,
      minWidth: app.minWidth, minHeight: app.minHeight,
      isResizable: app.isResizable, processId: pid,
      params: app.binaryPath ? { binaryPath: app.binaryPath } : undefined,
    });
  }, [openWindow, createProcess]);

  // ── Icon drag (reposition) — HTML5 DnD, só ativa com movimento real ─────────
  const dragIconId   = useRef<string | null>(null);
  const dragOffset   = useRef({ x: 0, y: 0 });

  const handleIconDragStart = useCallback((e: React.DragEvent, icon: DesktopIconData) => {
    dragIconId.current = icon.id;
    // Offset from icon top-left to mouse position
    const el = iconRefs.current.get(icon.id);
    if (el) {
      const rect = el.getBoundingClientRect();
      dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    // Transparent ghost so we can draw our own
    const ghost = document.createElement('div');
    ghost.style.cssText = 'position:fixed;top:-200px;opacity:0;';
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    setTimeout(() => document.body.removeChild(ghost), 0);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/obsidianos-icon', icon.id);
  }, []);

  const handleIconDrag = useCallback((e: React.DragEvent, id: string) => {
    if (e.clientX === 0 && e.clientY === 0) return; // browser fires (0,0) on dragend
    const desktop = desktopRef.current;
    if (!desktop) return;
    const rect = desktop.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width  - cellSize, e.clientX - rect.left - dragOffset.current.x));
    const y = Math.max(0, Math.min(rect.height - cellSize, e.clientY - rect.top  - dragOffset.current.y));
    setIcons(prev => prev.map(ic => ic.id === id ? { ...ic, x, y } : ic));
  }, [cellSize]);

  const handleIconDragEnd = useCallback((_e: React.DragEvent, id: string) => {
    const desktop = desktopRef.current;
    const dw = desktop?.getBoundingClientRect().width  ?? 1200;
    const dh = desktop?.getBoundingClientRect().height ?? 800;

    setIcons(prev => {
      const others = prev.filter(ic => ic.id !== id).map(ic => ({ x: ic.x, y: ic.y }));
      return prev.map(ic => {
        if (ic.id !== id) return ic;
        const { x, y } = findFreeCell(ic.x, ic.y, others, dw, dh, cellSize);
        return { ...ic, x, y };
      });
    });
    dragIconId.current = null;
  }, [cellSize]);

  // ── Double click — no drag state needed, DnD doesn't interfere ───────────
  const handleIconDoubleClick = useCallback((_e: React.MouseEvent, appId: string) => {
    handleOpenApp(appId);
  }, [handleOpenApp]);

  // ── Desktop background mousedown (rubber band, but not on icons) ──────────
  const handleDesktopMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-desktop-icon]')) return;
    rubberBandMouseDown(e);
  }, [rubberBandMouseDown]);

  // ── Drop from FileExplorer ─────────────────────────────────────────────────
  const handleDragOver = useCallback((e: React.DragEvent) => {
    const types = e.dataTransfer.types;
    if (types.includes('application/obsidianos-file') || types.includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback(() => setDragOver(false), []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const desktop = desktopRef.current;
    if (!desktop) return;
    const rect = desktop.getBoundingClientRect();
    const dropX = snapToGrid(e.clientX - rect.left, cellSize);
    const dropY = snapToGrid(e.clientY - rect.top, cellSize);

    // Internal icon reposition — handled by onDrag/onDragEnd, nothing to do here
    if (e.dataTransfer.getData('application/obsidianos-icon')) return;

    // File drop from FileExplorer
    let raw = e.dataTransfer.getData('application/obsidianos-file');
    if (!raw) raw = e.dataTransfer.getData('text/plain');
    if (!raw) return;

    try {
      const data: { path: string; name: string; icon: string; appId?: string } = JSON.parse(raw);
      const id = `dropped-${data.path.replace(/[\\:]/g, '-')}`;
      if (icons.some(ic => ic.id === id)) return;

      const desktop = desktopRef.current;
      const dw = desktop?.getBoundingClientRect().width  ?? 1200;
      const dh = desktop?.getBoundingClientRect().height ?? 800;
      const occupied = icons.map(ic => ({ x: ic.x, y: ic.y }));
      const { x, y } = findFreeCell(dropX, dropY, occupied, dw, dh, cellSize);

      setIcons(prev => [...prev, { id, name: data.name, icon: data.icon || '📄', appId: data.appId || '', x, y }]);
    } catch { /* not our format */ }
  }, [icons, cellSize]);

  // ── Context menu ──────────────────────────────────────────────────────────
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    closeStartMenu();
    openContextMenu(e.clientX, e.clientY, [
      { id: 'view', label: 'Exibir', children: [
        { id: 'large', label: 'Ícones grandes', onClick: () => {
          useRegistry.getState().setValue(`${DESKTOP_REG_KEY}\\IconSize`, 'REG_DWORD', 80);
        }},
        { id: 'medium', label: 'Ícones médios', onClick: () => {
          useRegistry.getState().setValue(`${DESKTOP_REG_KEY}\\IconSize`, 'REG_DWORD', 48);
        }},
      ]},
      { id: 'sep1', label: '', separator: true },
      { id: 'refresh', label: 'Atualizar', shortcut: 'F5', onClick: () => window.location.reload() },
      { id: 'reset-icons', label: 'Reorganizar ícones', onClick: () => {
        const fresh = buildDefaultIcons(cellSize);
        setIcons(fresh);
        saveIcons(fresh);
      }},
      { id: 'sep2', label: '', separator: true },
      { id: 'display', label: 'Configurações de Exibição', onClick: () => handleOpenApp('settings') },
      { id: 'personalize', label: 'Personalizar', onClick: () => handleOpenApp('settings') },
    ]);
  }, [closeStartMenu, openContextMenu, handleOpenApp, cellSize]);

  const handleIconContextMenu = useCallback((e: React.MouseEvent, icon: DesktopIconData) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIcons(new Set([icon.id]));
    openContextMenu(e.clientX, e.clientY, [
      { id: 'open', label: 'Abrir', onClick: () => handleOpenApp(icon.appId) },
      { id: 'sep1', label: '', separator: true },
      { id: 'remove', label: 'Remover da Área de Trabalho', onClick: () => {
        setIcons(prev => prev.filter(ic => ic.id !== icon.id));
      }},
    ]);
  }, [openContextMenu, handleOpenApp]);

  // ── Wallpaper (registry first; theme falls back to same value) ───────────
  const regWallpaperRaw = desktopReg?.Wallpaper?.value;
  const wallpaperName = (typeof regWallpaperRaw === 'string' && regWallpaperRaw) ? regWallpaperRaw : theme.wallpaper;
  const currentWallpaper = (wallpaperName && wallpaperName !== 'default')
    ? (wallpaperName.startsWith('/') || wallpaperName.startsWith('http')
        ? wallpaperName
        : `/Wallpapers/${wallpaperName}`)
    : defaultWallpaper;
  const wallpaperCss: React.CSSProperties =
    wallpaperStyle === 0 ? { backgroundSize: 'auto', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }
    : wallpaperStyle === 1 ? { backgroundSize: 'auto', backgroundRepeat: 'repeat', backgroundPosition: 'top left' }
    : wallpaperStyle === 6 ? { backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }
    : { backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };

  return (
    <div
      className={`desktop ${dragOver ? 'desktop-drag-over' : ''}`}
      style={{ backgroundImage: `url(${currentWallpaper})`, ...wallpaperCss }}
      ref={el => { containerRef.current = el; desktopRef.current = el; }}
      onClick={() => { setSelectedIcons(new Set()); closeStartMenu(); }}
      onMouseDown={handleDesktopMouseDown}
      onContextMenu={handleContextMenu}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {showDesktopIcons && icons.map(icon => (
        <div
          key={icon.id}
          ref={el => { if (el) iconRefs.current.set(icon.id, el); else iconRefs.current.delete(icon.id); }}
          data-desktop-icon="true"
          className={`desktop-icon ${selectedIcons.has(icon.id) ? 'selected' : ''} ${dragIconId.current === icon.id ? 'dragging' : ''}`}
          style={{ position: 'absolute', left: icon.x, top: icon.y, width: cellSize - 12 }}
          draggable
          onDragStart={(e) => handleIconDragStart(e, icon)}
          onDrag={(e) => handleIconDrag(e, icon.id)}
          onDragEnd={(e) => handleIconDragEnd(e, icon.id)}
          onMouseDown={(e) => {
            e.stopPropagation();
            setSelectedIcons(new Set([icon.id]));
            closeStartMenu();
          }}
          onDoubleClick={(e) => handleIconDoubleClick(e, icon.appId)}
          onContextMenu={(e) => handleIconContextMenu(e, icon)}
        >
          <div className="desktop-icon-image" style={{ fontSize: iconSize }}>{icon.icon}</div>
          <span className="desktop-icon-label" style={{ maxWidth: cellSize - 16 }}>{icon.name}</span>
        </div>
      ))}

      {/* Rubber band selection box */}
      {selectionRect && (
        <div
          className="desktop-selection-box"
          style={{
            left: selectionRect.x,
            top: selectionRect.y,
            width: selectionRect.width,
            height: selectionRect.height,
          }}
        />
      )}

      {/* Drop hint overlay */}
      {dragOver && (
        <div className="desktop-drop-hint">
          <span>Soltar para adicionar à Área de Trabalho</span>
        </div>
      )}
    </div>
  );
}
