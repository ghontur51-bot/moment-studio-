import crypto from 'crypto';
import {
  DeviceConnectionState,
  DeviceStatusSummary,
  PrintJob,
  PrintMode,
  PrinterConnectionMethod,
  PrinterStatusInfo,
} from '../../../shared/types';

export interface PrintRequest {
  sessionId: string;
  title: string;
  imagePath: string | null;
  copies: number;
  paperWidthMm: 58 | 80;
  printDensity: number;
}

export interface PrinterAdapter {
  connect(options?: { bleDeviceName?: string; bleServiceUuid?: string }): Promise<PrinterStatusInfo>;
  disconnect(): Promise<PrinterStatusInfo>;
  getStatus(): PrinterStatusInfo;
  print(request: PrintRequest): Promise<PrintJob>;
  testPrint(): Promise<PrintJob>;
  configure(config: {
    method?: PrinterConnectionMethod;
    paperWidthMm?: 58 | 80;
    printDensity?: number;
    copies?: number;
    printMode?: PrintMode;
  }): PrinterStatusInfo;
}

/**
 * Hardware Integration Notes for Future Physical Thermal Printer Support:
 * 1. Bluetooth Low Energy (BLE) Mini Thermal Printers:
 *    - Browser Web Bluetooth API (navigator.bluetooth) only works with BLE GATT printers
 *      (e.g., printers exposing ESC/POS write characteristic UUIDs such as 0xFF02 or 0xBEF8D6C9...).
 * 2. Bluetooth Classic SPP Printers (Common on mini 58mm/80mm pocket printers):
 *    - Web Bluetooth does NOT support Bluetooth Classic Serial Port Profile (SPP).
 *    - On Windows, pair the printer in Windows Bluetooth Settings to map a virtual COM port
 *      or install the vendor ESC/POS Windows spooler driver, then connect via a local Node.js
 *      serial/spooler bridge implementing this same PrinterAdapter interface.
 * 3. USB Thermal Printers:
 *    - Install vendor Windows driver or libusb ESC/POS bridge and invoke OS print spooler.
 */
export class ModularPrinterService implements PrinterAdapter {
  private state: DeviceConnectionState = 'disconnected';
  private method: PrinterConnectionMethod = 'simulated';
  private deviceName = 'Thermal Printer (Not Connected)';
  private paperWidthMm: 58 | 80 = 80;
  private printDensity = 3;
  private copies = 1;
  private printMode: PrintMode = 'GALLERY_ONLY';
  private queue: PrintJob[] = [];
  private history: PrintJob[] = [];
  private message = 'Gallery-Only mode active. Connect a simulated or compatible printer to test.';
  private bleConnected = false;

  public configure(config: {
    method?: PrinterConnectionMethod;
    paperWidthMm?: 58 | 80;
    printDensity?: number;
    copies?: number;
    printMode?: PrintMode;
  }): PrinterStatusInfo {
    if (config.method && config.method !== this.method) {
      this.method = config.method;
      this.state = 'disconnected';
      this.bleConnected = false;
      this.deviceName =
        this.method === 'simulated'
          ? 'Simulated Thermal Printer (Standby)'
          : this.method === 'bluetooth-ble'
            ? 'BLE Thermal Printer (Unpaired)'
            : 'USB / OS Spooler Printer (Unconfigured)';
      this.message =
        this.method === 'simulated'
          ? 'Switched to Simulated Printer adapter. Click Connect Printer to enable test queue.'
          : this.method === 'bluetooth-ble'
            ? 'Use the BLE Pair button in PC Settings to connect a compatible BLE GATT thermal printer.'
            : 'Requires local OS print spooler / ESC-POS bridge driver to establish hardware link.';
    }
    if (config.paperWidthMm) this.paperWidthMm = config.paperWidthMm;
    if (typeof config.printDensity === 'number') {
      this.printDensity = Math.min(5, Math.max(1, config.printDensity));
    }
    if (typeof config.copies === 'number') {
      this.copies = Math.min(5, Math.max(1, config.copies));
    }
    if (config.printMode) {
      this.printMode = config.printMode;
      this.message =
        this.printMode === 'GALLERY_ONLY'
          ? 'GALLERY_ONLY mode active — photographs are saved locally without physical printing.'
          : 'LIVE print mode active — completed compositions will route to the active printer adapter.';
    }
    return this.getStatus();
  }

  public async connect(options?: {
    bleDeviceName?: string;
    bleServiceUuid?: string;
  }): Promise<PrinterStatusInfo> {
    if (this.method === 'simulated') {
      this.state = 'connected';
      this.deviceName = 'Simulated Mini Thermal Printer (58/80mm)';
      this.message =
        this.printMode === 'GALLERY_ONLY'
          ? 'Simulated printer ready. Switch Print Mode to LIVE to route session prints.'
          : 'Simulated printer connected and ready for LIVE test jobs.';
      return this.getStatus();
    }

    if (this.method === 'bluetooth-ble') {
      if (options?.bleDeviceName) {
        this.bleConnected = true;
        this.state = 'connected';
        this.deviceName = options.bleDeviceName;
        this.message = `BLE GATT printer linked (${options.bleServiceUuid ?? 'Custom GATT'}).`;
      } else {
        this.bleConnected = false;
        this.state = 'error';
        this.deviceName = 'BLE Printer Not Linked';
        this.message =
          'No BLE thermal printer handshake completed. Mini printers using Bluetooth Classic SPP require an OS virtual COM / spooler bridge.';
      }
      return this.getStatus();
    }

    // usb-driver: never falsely claim connected without a verified local spooler bridge
    this.state = 'error';
    this.deviceName = 'USB / OS Bridge Unavailable';
    this.message =
      'No local USB ESC/POS spooler bridge detected. Keep Simulated adapter or Gallery-Only mode enabled for testing.';
    return this.getStatus();
  }

  public async disconnect(): Promise<PrinterStatusInfo> {
    this.state = 'disconnected';
    this.bleConnected = false;
    this.deviceName =
      this.method === 'simulated'
        ? 'Simulated Thermal Printer (Disconnected)'
        : 'Thermal Printer (Disconnected)';
    this.message = 'Printer disconnected. Gallery saving continues uninterrupted.';
    return this.getStatus();
  }

  public getStatus(): PrinterStatusInfo {
    return {
      state: this.state,
      method: this.method,
      deviceName: this.deviceName,
      paperWidthMm: this.paperWidthMm,
      printDensity: this.printDensity,
      copies: this.copies,
      printMode: this.printMode,
      queue: [...this.queue],
      history: [...this.history].slice(0, 20),
      message: this.message,
    };
  }

  public getDeviceSummary(): DeviceStatusSummary {
    return {
      state: this.state,
      label:
        this.state === 'connected'
          ? this.method === 'simulated'
            ? 'Simulated Printer Ready'
            : this.deviceName
          : this.state === 'error'
            ? 'Printer Unavailable'
            : 'Printer Disconnected',
      detail: `${this.printMode} · ${this.paperWidthMm}mm`,
      updatedAt: Date.now(),
    };
  }

  public async print(request: PrintRequest): Promise<PrintJob> {
    const jobId = `job_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

    // Strict safety guard: NEVER send an A4 PDF document directly to a 57/58/80mm thermal printer
    if (request.imagePath && request.imagePath.toLowerCase().endsWith('.pdf')) {
      const blockedJob: PrintJob = {
        id: jobId,
        sessionId: request.sessionId,
        title: request.title,
        copies: request.copies,
        paperWidthMm: request.paperWidthMm,
        status: 'failed',
        createdAt: Date.now(),
        completedAt: Date.now(),
        note: 'Blocked: A4 PDF sheets cannot be routed directly to a thermal printer.',
      };
      this.history.unshift(blockedJob);
      return blockedJob;
    }

    if (this.printMode === 'GALLERY_ONLY') {
      const skippedJob: PrintJob = {
        id: jobId,
        sessionId: request.sessionId,
        title: request.title,
        copies: request.copies,
        paperWidthMm: request.paperWidthMm,
        status: 'skipped-gallery-only',
        createdAt: Date.now(),
        completedAt: Date.now(),
        note: 'Saved to gallery (PRINT_MODE = GALLERY_ONLY; no physical print sent).',
      };
      this.history.unshift(skippedJob);
      return skippedJob;
    }

    if (this.state !== 'connected') {
      const failedJob: PrintJob = {
        id: jobId,
        sessionId: request.sessionId,
        title: request.title,
        copies: request.copies,
        paperWidthMm: request.paperWidthMm,
        status: 'failed',
        createdAt: Date.now(),
        completedAt: Date.now(),
        note: 'Printer is not connected. Saved to gallery instead.',
      };
      this.history.unshift(failedJob);
      return failedJob;
    }

    const activeJob: PrintJob = {
      id: jobId,
      sessionId: request.sessionId,
      title: request.title,
      copies: request.copies,
      paperWidthMm: request.paperWidthMm,
      status: 'printing',
      createdAt: Date.now(),
      note:
        this.method === 'simulated'
          ? `Simulated ESC/POS rasterization (${request.paperWidthMm}mm, density ${request.printDensity}/5, ${request.copies} cop${request.copies > 1 ? 'ies' : 'y'})`
          : `Dispatched to ${this.deviceName}`,
    };

    this.queue.push(activeJob);

    await new Promise((resolve) => setTimeout(resolve, 1400));

    this.queue = this.queue.filter((q) => q.id !== jobId);
    const completedJob: PrintJob = {
      ...activeJob,
      status: this.method === 'simulated' || this.bleConnected ? 'completed' : 'failed',
      completedAt: Date.now(),
    };
    this.history.unshift(completedJob);
    return completedJob;
  }

  public async testPrint(): Promise<PrintJob> {
    const jobId = `test_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    if (this.state !== 'connected') {
      const failed: PrintJob = {
        id: jobId,
        sessionId: 'test',
        title: 'Moment Studio Alignment Test',
        copies: 1,
        paperWidthMm: this.paperWidthMm,
        status: 'failed',
        createdAt: Date.now(),
        completedAt: Date.now(),
        note: 'Connect printer before running a test print.',
      };
      this.history.unshift(failed);
      return failed;
    }

    const job: PrintJob = {
      id: jobId,
      sessionId: 'test',
      title: 'Moment Studio Alignment Test',
      copies: 1,
      paperWidthMm: this.paperWidthMm,
      status: 'printing',
      createdAt: Date.now(),
      note:
        this.method === 'simulated'
          ? `Simulated ${this.paperWidthMm}mm thermal test receipt (density ${this.printDensity}/5)`
          : `Sent test receipt to ${this.deviceName}`,
    };
    this.queue.push(job);
    await new Promise((resolve) => setTimeout(resolve, 900));
    this.queue = this.queue.filter((q) => q.id !== jobId);

    const done: PrintJob = {
      ...job,
      status: 'completed',
      completedAt: Date.now(),
    };
    this.history.unshift(done);
    return done;
  }
}

export const printerService = new ModularPrinterService();
