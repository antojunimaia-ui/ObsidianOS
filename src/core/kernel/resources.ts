// ============================================
// ResourceManager — RAM/CPU/disk, drivers, services
// ============================================
// Owns machine resources plus the driver/service registries.
// The memory-overload → BSOD escalation is injected as a
// callback so this module never imports the Kernel.

import type { DriverEntry, ServiceEntry, SystemResource } from './types';
import type { EventBus } from './event-bus';

export class ResourceManager {
  private resources: SystemResource;
  private drivers = new Map<string, DriverEntry>();
  private services = new Map<string, ServiceEntry>();
  /**
   * Orçamento sem lastro PM (imagens de kernel, drivers, reservas de
   * binários via OS.allocateMemory). Tudo com space soma do lado do
   * Kernel via recompute — aqui só vive o overhead avulso.
   */
  private adhocMB = 0;
  private uptimeInterval: ReturnType<typeof setInterval> | null = null;
  private resourceInterval: ReturnType<typeof setInterval> | null = null;
  private initTime = 0;
  /** Limite seguro da semente caso PagingFileLimit seja invalido/0. */
  private static readonly DEFAULT_PAGING_LIMIT_MB = 16384;
  private virtualMemory = { enabled: true, pagingLimitMB: ResourceManager.DEFAULT_PAGING_LIMIT_MB };
  private bus: EventBus;
  private onMemoryExhausted: (used: number, total: number) => void;
  private log: (level: 'INFO' | 'ERROR' | 'WARN', source: string, message: string, code?: string) => void;

  constructor(
    bus: EventBus,
    hooks: {
      onMemoryExhausted: (used: number, total: number) => void;
      log: (level: 'INFO' | 'ERROR' | 'WARN', source: string, message: string, code?: string) => void;
    },
  ) {
    this.bus = bus;
    this.onMemoryExhausted = hooks.onMemoryExhausted;
    this.log = hooks.log;
    this.resources = {
      totalMemory: 8192,
      usedMemory: 0,
      totalDisk: 256000,
      usedDisk: 42000,
      cpuCores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8,
      cpuUsage: 0,
      uptime: 0,
      networkUp: false,
    };
  }

  get snapshot(): SystemResource {
    return { ...this.resources };
  }

  /** Public setter replacing the (kernel as any)._resources.totalMemory hack. */
  setTotalMemory(mb: number): void {
    this.resources.totalMemory = mb;
  }

  /**
   * Configura a memoria virtual a partir da hive SYSTEM
   * (Memory Management: PhysicalMemoryMB / PagingFileLimit / VirtualMemoryEnabled).
   * PagingFileLimit invalido ou 0 cai no valor seguro da semente.
   */
  configureVirtualMemory(cfg: { physicalMB?: number; enabled?: boolean; pagingLimitMB?: number }): void {
    if (typeof cfg.physicalMB === 'number' && Number.isFinite(cfg.physicalMB) && cfg.physicalMB > 0) {
      this.resources.totalMemory = cfg.physicalMB;
    }
    if (typeof cfg.enabled === 'boolean') {
      this.virtualMemory.enabled = cfg.enabled;
    }
    if (cfg.pagingLimitMB !== undefined) {
      const n = Number(cfg.pagingLimitMB);
      this.virtualMemory.pagingLimitMB =
        Number.isFinite(n) && n > 0 ? n : ResourceManager.DEFAULT_PAGING_LIMIT_MB;
    }
    this.bus.emit('memoryChange', { ...this.resources });
  }

  /** Limite de compromisso: RAM fisica + pagina virtual (se habilitada). */
  commitLimitMB(): number {
    return this.resources.totalMemory + (this.virtualMemory.enabled ? this.virtualMemory.pagingLimitMB : 0);
  }

  virtualMemorySnapshot(): { enabled: boolean; pagingLimitMB: number; commitLimitMB: number } {
    return {
      enabled: this.virtualMemory.enabled,
      pagingLimitMB: this.virtualMemory.pagingLimitMB,
      commitLimitMB: this.commitLimitMB(),
    };
  }

  /** Silent write for the scheduler tick (it emits once per tick itself). */
  setCpuUsageRaw(usage: number): void {
    this.resources.cpuUsage = usage;
  }

  emitCpuChange(): void {
    this.bus.emit('cpuChange', { ...this.resources });
  }

  emitMemoryChange(): void {
    this.bus.emit('memoryChange', { ...this.resources });
  }

  allocateMemory(amount: number, processName: string): boolean {
    const limit = this.commitLimitMB();
    if (this.resources.usedMemory + amount > limit) {
      this.log('ERROR', 'MemoryManager',
        `Out of memory: ${processName} requested ${amount}MB, available: ${Math.max(0, limit - this.resources.usedMemory)}MB (RAM ${this.resources.totalMemory}MB + paging ${this.virtualMemory.enabled ? this.virtualMemory.pagingLimitMB : 0}MB)`,
        'OUT_OF_MEMORY');
      return false;
    }
    this.adhocMB += amount;
    this.resources.usedMemory += amount;
    this.emitMemoryChange();
    return true;
  }

  freeMemory(amount: number): void {
    this.adhocMB = Math.max(0, this.adhocMB - amount);
    this.resources.usedMemory = Math.max(0, this.resources.usedMemory - amount);
    this.emitMemoryChange();
  }

  /** Escrita autoritativa (o Kernel deriva o total e impõe aqui). */
  setUsedMemory(mb: number): void {
    this.resources.usedMemory = Math.max(0, mb);
    this.emitMemoryChange();
  }

  adhocOverheadMB(): number {
    return this.adhocMB;
  }

  updateCpuUsage(usage: number): void {
    this.resources.cpuUsage = Math.min(100, Math.max(0, usage));
    this.emitCpuChange();
  }

  // ── Drivers ────────────────────────────────────────────────────────

  registerDriver(driver: DriverEntry): void {
    this.drivers.set(driver.name, driver);
    this.bus.emit('driverChange', driver);
  }

  getDriver(name: string): DriverEntry | undefined {
    return this.drivers.get(name);
  }

  getAllDrivers(): DriverEntry[] {
    return Array.from(this.drivers.values());
  }

  // ── Services ───────────────────────────────────────────────────────

  registerService(service: ServiceEntry): void {
    this.services.set(service.name, service);
    this.bus.emit('serviceChange', service);
  }

  getService(name: string): ServiceEntry | undefined {
    return this.services.get(name);
  }

  getAllServices(): ServiceEntry[] {
    return Array.from(this.services.values());
  }

  updateServiceStatus(name: string, status: ServiceEntry['status'], error?: string): void {
    const service = this.services.get(name);
    if (service) {
      service.status = status;
      if (error) service.errorMessage = error;
      if (status === 'failed') service.restartCount++;
      this.bus.emit('serviceChange', service);
    }
  }

  /** Define o pid do processo que hospeda/executa o servico. */
  setServicePid(name: string, pid: number): void {
    const service = this.services.get(name);
    if (service) {
      service.pid = pid;
      this.bus.emit('serviceChange', service);
    }
  }

  // ── Uptime & resource loop ─────────────────────────────────────────

  startUptimeCounter(): void {
    this.initTime = Date.now();
    this.uptimeInterval = setInterval(() => {
      this.resources.uptime = Math.floor((Date.now() - this.initTime) / 1000);
    }, 1000);
    this.startResourceLoop();
  }

  startResourceLoop(): void {
    if (this.resourceInterval) clearInterval(this.resourceInterval);

    this.resourceInterval = setInterval(() => {
      this.bus.emit('resourceTick');

      // Check for Memory Overload (limite de compromisso, nao so RAM fisica)
      const limit = this.commitLimitMB();
      if (this.resources.usedMemory > limit) {
        this.onMemoryExhausted(this.resources.usedMemory, limit);
      }
    }, 2000);
  }

  stopLoops(): void {
    if (this.uptimeInterval) clearInterval(this.uptimeInterval);
    this.uptimeInterval = null;
    if (this.resourceInterval) clearInterval(this.resourceInterval);
    this.resourceInterval = null;
  }

  reset(): void {
    this.stopLoops();
    this.drivers.clear();
    this.services.clear();
    this.adhocMB = 0;
    this.virtualMemory = { enabled: true, pagingLimitMB: ResourceManager.DEFAULT_PAGING_LIMIT_MB };
    this.resources.usedMemory = 0;
    this.resources.cpuUsage = 0;
    this.resources.uptime = 0;
  }
}
