import { Server as SocketIOServer, Socket } from 'socket.io';
import {
  ActiveSessionState,
  AppSettings,
  BoothSnapshot,
  CameraCapabilitiesInfo,
  DeviceRole,
  DeviceStatusSummary,
  FilterId,
  LayoutId,
  SOCKET_EVENTS,
  SessionPhase,
  TimerOption,
} from '../../shared/types';
import { getLayoutById } from '../../shared/layouts';
import { DEFAULT_FILTER_ID, getFilterById } from '../../shared/filters';
import { cameraRegistry } from '../devices/camera/cameraRegistry';
import { monitorAdapter } from '../devices/monitor/monitorAdapter';
import { printerService } from '../devices/printer/printerAdapter';
import { pairingManager } from '../devices/phone/pairingManager';
import {
  createSessionFolder,
  getFinalCompositionDiskPath,
  loadSettings,
  saveFinalComposition,
  saveOriginalPhoto,
  saveSettings,
} from '../storage/sessionStore';

const VALID_TIMERS: TimerOption[] = [3, 5, 10, 15, 20, 30];

export class BoothSessionEngine {
  private io: SocketIOServer;
  private settings: AppSettings;
  private state: ActiveSessionState;
  private countdownTimer: NodeJS.Timeout | null = null;
  private completionResetTimer: NodeJS.Timeout | null = null;
  private activeShotLock = false;
  private roles = new Map<string, DeviceRole>();
  private lastOrigin: string | undefined;

  constructor(io: SocketIOServer) {
    this.io = io;
    this.settings = loadSettings();
    this.state = this.createInitialState();
    this.configurePrinterFromSettings();

    // Periodically sweep stale external monitor heartbeats
    setInterval(() => {
      if (monitorAdapter.pruneStale()) {
        void this.broadcastState();
      }
    }, 3000);
  }

  private createInitialState(): ActiveSessionState {
    return {
      sessionId: null,
      phase: 'IDLE',
      selectedFilterId: this.settings.layout.defaultFilterId ?? DEFAULT_FILTER_ID,
      filterIntensity: this.settings.layout.filterIntensity ?? 85,
      selectedLayoutId: this.settings.layout.defaultLayoutId,
      prepTimerSeconds: this.settings.capture.defaultPrepTimer,
      targetPhotoCount: this.settings.capture.photoCount,
      currentPhotoIndex: 0,
      countdownValue: 0,
      countdownLabel: '',
      capturedThumbnails: [],
      finalCompositionUrl: null,
      thermalPrintUrl: null,
      errorMessage: null,
      lastSavedSessionId: null,
      shutterActive: false,
      updatedAt: Date.now(),
    };
  }

  private configurePrinterFromSettings(): void {
    printerService.configure({
      method: this.settings.printer.connectionMethod,
      paperWidthMm: this.settings.printer.paperWidthMm,
      printDensity: this.settings.printer.printDensity,
      copies: this.settings.printer.copies,
      printMode: this.settings.printer.printMode,
    });
  }

  public getSettings(): AppSettings {
    return this.settings;
  }

  public async updateSettings(next: AppSettings): Promise<BoothSnapshot> {
    this.settings = saveSettings(next);
    this.configurePrinterFromSettings();
    if (this.state.phase === 'IDLE') {
      this.state.selectedFilterId = this.settings.layout.defaultFilterId ?? DEFAULT_FILTER_ID;
      this.state.filterIntensity = this.settings.layout.filterIntensity ?? 85;
      this.state.selectedLayoutId = this.settings.layout.defaultLayoutId;
      this.state.prepTimerSeconds = this.settings.capture.defaultPrepTimer;
      this.state.targetPhotoCount = this.settings.capture.photoCount;
    }
    this.io.emit(SOCKET_EVENTS.SETTINGS_UPDATED, this.settings);
    return this.broadcastState();
  }

  public async getSnapshot(requestOrigin?: string): Promise<BoothSnapshot> {
    if (requestOrigin) this.lastOrigin = requestOrigin;
    const pairing = await pairingManager.getPairingInfo(this.lastOrigin);
    return {
      session: { ...this.state },
      devices: {
        camera: cameraRegistry.getStatus(),
        monitor: monitorAdapter.getStatus(),
        printer: printerService.getDeviceSummary(),
        phone: pairingManager.getStatusSummary(),
      },
      printer: printerService.getStatus(),
      settings: this.settings,
      pairing: {
        code: pairing.code,
        localUrls: pairing.localUrls,
        preferredUrl: pairing.preferredUrl,
        qrDataUrl: pairing.qrDataUrl,
        pairedPhoneId: pairing.pairedPhoneId,
        pairedAt: pairing.pairedAt,
        tokenPreview: `${pairing.token.slice(0, 6)}...`,
      },
    };
  }

  public async broadcastState(): Promise<BoothSnapshot> {
    this.state.updatedAt = Date.now();
    const snapshot = await this.getSnapshot();
    this.io.emit(SOCKET_EVENTS.STATE_SYNC, snapshot);
    return snapshot;
  }

  private clearTimers(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.completionResetTimer) {
      clearTimeout(this.completionResetTimer);
      this.completionResetTimer = null;
    }
    this.activeShotLock = false;
  }

  private canControl(socket: Socket): boolean {
    const role = this.roles.get(socket.id);
    if (role === 'pc' || role === 'display') return true;
    if (role === 'phone') return pairingManager.isAuthorizedPhoneSocket(socket.id);
    return false;
  }

  public attachSocket(socket: Socket): void {
    const originHeader = socket.handshake.headers.origin;
    if (typeof originHeader === 'string') {
      this.lastOrigin = originHeader;
    }

    socket.on(
      SOCKET_EVENTS.CLIENT_REGISTER,
      async (payload: { role: DeviceRole; isFullscreen?: boolean }) => {
        if (!payload || !['pc', 'phone', 'display'].includes(payload.role)) return;
        this.roles.set(socket.id, payload.role);

        if (payload.role === 'display') {
          monitorAdapter.registerHeartbeat(socket.id, Boolean(payload.isFullscreen));
        }

        const snapshot = await this.getSnapshot();
        socket.emit(SOCKET_EVENTS.STATE_SYNC, snapshot);
        if (payload.role === 'display') {
          await this.broadcastState();
        }
      }
    );

    socket.on(
      SOCKET_EVENTS.PHONE_PAIRED,
      async (
        payload: { code?: string; token?: string; deviceLabel?: string },
        ack?: (res: { ok: boolean; token?: string; reason?: string }) => void
      ) => {
        const result = pairingManager.verifyAndClaim({
          socketId: socket.id,
          code: payload?.code,
          token: payload?.token,
          deviceLabel: payload?.deviceLabel,
          remoteAddress: socket.handshake.address,
          hostHeader: socket.handshake.headers.host,
        });

        if (result.ok) {
          this.roles.set(socket.id, 'phone');
          if (this.state.phase === 'PAIRING') {
            this.state.phase = 'IDLE';
          }
          await this.broadcastState();
          this.io.emit(SOCKET_EVENTS.PHONE_PAIRED, {
            pairedAt: Date.now(),
            deviceLabel: payload?.deviceLabel || 'Smartphone Remote',
          });
        }
        ack?.(result);
      }
    );

    socket.on(SOCKET_EVENTS.PHONE_UNPAIR, async () => {
      if (this.roles.get(socket.id) !== 'pc') return;
      pairingManager.unpair();
      this.io.emit(SOCKET_EVENTS.PHONE_DISCONNECTED, { reason: 'Unpaired by PC host' });
      await this.broadcastState();
    });

    socket.on(
      SOCKET_EVENTS.CAMERA_STATUS,
      async (payload: {
        status: Omit<DeviceStatusSummary, 'updatedAt'>;
        capabilities?: CameraCapabilitiesInfo | null;
      }) => {
        if (this.roles.get(socket.id) !== 'pc') return;
        if (!payload?.status) return;
        cameraRegistry.updateStatus(socket.id, payload.status, payload.capabilities);
        await this.broadcastState();
      }
    );

    socket.on(SOCKET_EVENTS.MONITOR_HEARTBEAT, async (payload: { isFullscreen?: boolean }) => {
      if (this.roles.get(socket.id) !== 'display') return;
      monitorAdapter.registerHeartbeat(socket.id, Boolean(payload?.isFullscreen));
      await this.broadcastState();
    });

    // Lightweight preview frame relay so /display always renders live camera feed even on single-handle Windows drivers
    socket.on(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, (dataUrl: string) => {
      if (this.roles.get(socket.id) !== 'pc') return;
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return;
      socket.broadcast.emit(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, dataUrl);
    });

    socket.on(SOCKET_EVENTS.SESSION_STARTED, async () => {
      if (!this.canControl(socket)) return;
      if (this.isCaptureBusy()) return;
      this.clearTimers();
      this.state = {
        ...this.createInitialState(),
        phase: 'FILTER_SELECTION',
      };
      this.io.emit(SOCKET_EVENTS.SESSION_STARTED, { phase: 'FILTER_SELECTION' });
      await this.broadcastState();
    });

    socket.on(
      SOCKET_EVENTS.FILTER_SELECTED,
      async (payload: { filterId: FilterId; advance?: boolean }) => {
        if (!this.canControl(socket)) return;
        if (this.isCaptureBusy()) return;
        const filter = getFilterById(payload?.filterId);
        this.state.selectedFilterId = filter.id;
        this.state.targetPhotoCount = Math.max(1, this.settings.capture.photoCount);
        if (payload?.advance) {
          this.state.phase = 'TIMER_SELECTION';
        }
        this.io.emit(SOCKET_EVENTS.FILTER_SELECTED, { filterId: filter.id });
        await this.broadcastState();
      }
    );

    socket.on(
      SOCKET_EVENTS.FILTER_INTENSITY_CHANGED,
      async (payload: { intensity: number }) => {
        if (!this.canControl(socket)) return;
        if (this.isCaptureBusy()) return;
        const clamped = Math.max(0, Math.min(100, Math.round(Number(payload?.intensity ?? 85))));
        this.state.filterIntensity = clamped;
        this.io.emit(SOCKET_EVENTS.FILTER_INTENSITY_CHANGED, { intensity: clamped });
        await this.broadcastState();
      }
    );

    socket.on(SOCKET_EVENTS.LAYOUT_SELECTED, async (payload: { layoutId: LayoutId; advance?: boolean }) => {
      if (!this.canControl(socket)) return;
      if (this.isCaptureBusy()) return;
      const layout = getLayoutById(payload.layoutId);
      this.state.selectedLayoutId = layout.id;
      this.state.targetPhotoCount = Math.max(1, this.settings.capture.photoCount || layout.photoCount);
      if (payload.advance !== false) {
        this.state.phase = 'TIMER_SELECTION';
      }
      this.io.emit(SOCKET_EVENTS.LAYOUT_SELECTED, { layoutId: layout.id });
      await this.broadcastState();
    });

    socket.on(SOCKET_EVENTS.TIMER_SELECTED, async (payload: { seconds: TimerOption; advance?: boolean }) => {
      if (!this.canControl(socket)) return;
      if (this.isCaptureBusy()) return;
      if (!VALID_TIMERS.includes(payload.seconds)) return;
      this.state.prepTimerSeconds = payload.seconds;
      if (payload.advance !== false) {
        this.state.phase = 'READY';
      }
      this.io.emit(SOCKET_EVENTS.TIMER_SELECTED, { seconds: payload.seconds });
      this.io.emit(SOCKET_EVENTS.CAPTURE_READY, { layoutId: this.state.selectedLayoutId, seconds: payload.seconds });
      await this.broadcastState();
    });

    socket.on(SOCKET_EVENTS.CAPTURE_STARTED, async () => {
      if (!this.canControl(socket)) return;
      await this.startAutomatedCaptureSequence();
    });

    socket.on(
      SOCKET_EVENTS.CAPTURE_FRAME_SUBMITTED,
      async (payload: {
        sessionId: string;
        photoIndex: number;
        dataUrl: string;
        width: number;
        height: number;
      }) => {
        if (this.roles.get(socket.id) !== 'pc') return;
        await this.handleFrameSubmitted(payload);
      }
    );

    socket.on(SOCKET_EVENTS.SESSION_ERROR, async (payload: { message: string }) => {
      if (this.roles.get(socket.id) !== 'pc') return;
      this.clearTimers();
      this.state.phase = 'ERROR';
      this.state.errorMessage = payload?.message || 'Camera capture interrupted.';
      await this.broadcastState();
    });

    socket.on(SOCKET_EVENTS.SESSION_RESET, async () => {
      if (!this.canControl(socket)) return;
      await this.resetToIdle();
    });

    socket.on('disconnect', async () => {
      const role = this.roles.get(socket.id);
      this.roles.delete(socket.id);
      let changed = false;

      if (role === 'phone' && pairingManager.handleDisconnect(socket.id)) {
        this.io.emit(SOCKET_EVENTS.PHONE_DISCONNECTED, { reason: 'Connection lost' });
        changed = true;
      }
      if (role === 'display') {
        monitorAdapter.removeDisplay(socket.id);
        changed = true;
      }
      if (role === 'pc' && cameraRegistry.handleSocketDisconnected(socket.id)) {
        changed = true;
      }

      if (changed) {
        await this.broadcastState();
      }
    });
  }

  private isCaptureBusy(): boolean {
    const busyPhases: SessionPhase[] = ['COUNTDOWN', 'CAPTURING', 'PROCESSING', 'PRINTING'];
    return busyPhases.includes(this.state.phase);
  }

  public async startAutomatedCaptureSequence(): Promise<void> {
    // Prevent duplicate capture sessions or double clicks
    if (this.isCaptureBusy() || this.activeShotLock) {
      return;
    }

    const camStatus = cameraRegistry.getStatus();
    if (camStatus.state !== 'connected') {
      this.state.phase = 'ERROR';
      this.state.errorMessage =
        'Camera is not connected. Please enable webcam permission on the PC and try again.';
      await this.broadcastState();
      return;
    }

    this.clearTimers();

    const layout = getLayoutById(this.state.selectedLayoutId);
    const filter = getFilterById(this.state.selectedFilterId);
    const totalShots = Math.max(1, this.settings.capture.photoCount);
    const record = createSessionFolder({
      filterId: filter.id,
      filterName: filter.name,
      filterIntensity: this.state.filterIntensity,
      layoutId: layout.id,
      layoutName: filter.name,
      eventTitle: this.settings.layout.eventTitle,
      weddingDate: this.settings.layout.weddingDate,
      prepTimerSeconds: this.state.prepTimerSeconds,
      configuredCount: totalShots,
    });

    this.state.sessionId = record.id;
    this.state.targetPhotoCount = totalShots;
    this.state.currentPhotoIndex = 1;
    this.state.capturedThumbnails = [];
    this.state.finalCompositionUrl = null;
    this.state.thermalPrintUrl = null;
    this.state.errorMessage = null;
    this.state.shutterActive = false;

    this.io.emit(SOCKET_EVENTS.CAPTURE_STARTED, {
      sessionId: record.id,
      totalShots,
    });

    await this.runCountdownForShot(1, this.state.prepTimerSeconds);
  }

  private async runCountdownForShot(shotIndex: number, durationSeconds: number): Promise<void> {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }

    this.state.phase = 'COUNTDOWN';
    this.state.currentPhotoIndex = shotIndex;
    this.state.countdownValue = durationSeconds;
    this.state.countdownLabel = shotIndex === 1 ? 'GET READY' : 'NEXT POSE';
    await this.broadcastState();

    this.io.emit(SOCKET_EVENTS.CAPTURE_COUNTDOWN, {
      shotIndex,
      secondsRemaining: durationSeconds,
    });

    this.countdownTimer = setInterval(async () => {
      if (this.state.phase !== 'COUNTDOWN') {
        if (this.countdownTimer) clearInterval(this.countdownTimer);
        return;
      }

      const nextVal = this.state.countdownValue - 1;
      if (nextVal > 0) {
        this.state.countdownValue = nextVal;
        this.state.countdownLabel = nextVal <= 3 ? 'SMILE' : 'GET READY';
        this.io.emit(SOCKET_EVENTS.CAPTURE_COUNTDOWN, {
          shotIndex,
          secondsRemaining: nextVal,
        });
        await this.broadcastState();
      } else {
        if (this.countdownTimer) {
          clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
        await this.triggerShutterForShot(shotIndex);
      }
    }, 1000);
  }

  private async triggerShutterForShot(shotIndex: number): Promise<void> {
    if (this.activeShotLock || !this.state.sessionId) return;
    this.activeShotLock = true;
    this.state.phase = 'CAPTURING';
    this.state.countdownValue = 0;
    this.state.shutterActive = true;
    await this.broadcastState();

    this.io.emit(SOCKET_EVENTS.CAPTURE_REQUEST_FRAME, {
      sessionId: this.state.sessionId,
      photoIndex: shotIndex,
    });

    // Clear visual shutter flash after configured duration
    setTimeout(async () => {
      if (this.state.shutterActive) {
        this.state.shutterActive = false;
        await this.broadcastState();
      }
    }, this.settings.capture.shutterDurationMs);
  }

  private async handleFrameSubmitted(payload: {
    sessionId: string;
    photoIndex: number;
    dataUrl: string;
    width: number;
    height: number;
  }): Promise<void> {
    if (!this.state.sessionId || payload.sessionId !== this.state.sessionId) {
      return;
    }
    // Guard against duplicate shutter frames for the same shot index
    if (this.state.capturedThumbnails.length >= payload.photoIndex) {
      return;
    }

    try {
      const savedMeta = saveOriginalPhoto({
        sessionId: payload.sessionId,
        index: payload.photoIndex,
        dataUrl: payload.dataUrl,
        width: payload.width,
        height: payload.height,
      });

      this.state.capturedThumbnails = [...this.state.capturedThumbnails, savedMeta.originalUrl];
      this.activeShotLock = false;

      this.io.emit(SOCKET_EVENTS.CAPTURE_PHOTO_COMPLETED, {
        sessionId: payload.sessionId,
        photoIndex: payload.photoIndex,
        photoMeta: savedMeta,
      });

      if (payload.photoIndex < this.state.targetPhotoCount) {
        await this.broadcastState();
        const interval = Math.max(500, this.settings.capture.intervalMs);
        setTimeout(() => {
          if (this.state.sessionId === payload.sessionId && this.state.phase === 'CAPTURING') {
            void this.runCountdownForShot(
              payload.photoIndex + 1,
              this.settings.capture.shotCountdownSeconds
            );
          }
        }, interval);
      } else {
        this.state.phase = 'PROCESSING';
        this.io.emit(SOCKET_EVENTS.CAPTURE_COMPLETED, {
          sessionId: payload.sessionId,
        });
        await this.broadcastState();
      }
    } catch (err) {
      this.activeShotLock = false;
      this.state.phase = 'ERROR';
      this.state.errorMessage =
        err instanceof Error ? err.message : 'Failed to save captured frame.';
      await this.broadcastState();
    }
  }

  public async finalizeSessionComposition(params: {
    sessionId: string;
    finalDataUrl: string;
    thermalPrintDataUrl?: string;
    processedFrames?: Array<{ photoId: string; dataUrl: string }>;
  }): Promise<BoothSnapshot> {
    const printMode = this.settings.printer.printMode;
    const record = saveFinalComposition({
      sessionId: params.sessionId,
      finalDataUrl: params.finalDataUrl,
      thermalPrintDataUrl: params.thermalPrintDataUrl,
      processedFrames: params.processedFrames,
      printStatus: printMode === 'GALLERY_ONLY' ? 'gallery-only' : 'not-printed',
    });

    this.io.emit(SOCKET_EVENTS.PHOTO_PROCESSED, {
      sessionId: record.id,
      finalCompositionUrl: record.finalCompositionUrl,
    });

    if (this.state.sessionId === record.id) {
      this.state.finalCompositionUrl = record.finalCompositionUrl ?? null;
      this.state.thermalPrintUrl = record.thermalPrintUrl ?? null;
      this.state.lastSavedSessionId = record.id;
    }

    if (printMode === 'LIVE' && printerService.getStatus().state === 'connected') {
      if (this.state.sessionId === record.id) {
        this.state.phase = 'PRINTING';
        await this.broadcastState();
      }
      this.io.emit(SOCKET_EVENTS.PRINTER_PRINT_STARTED, { sessionId: record.id });
      const job = await printerService.print({
        sessionId: record.id,
        title: `${record.layoutName} — ${record.eventTitle}`,
        imagePath: getFinalCompositionDiskPath(record.id),
        copies: this.settings.printer.copies,
        paperWidthMm: this.settings.printer.paperWidthMm,
        printDensity: this.settings.printer.printDensity,
      });
      this.io.emit(SOCKET_EVENTS.PRINTER_PRINT_COMPLETED, job);
      this.io.emit(SOCKET_EVENTS.PRINTER_STATUS, printerService.getStatus());
    } else {
      // Log skipped-gallery-only in printer history without falsely claiming physical print
      await printerService.print({
        sessionId: record.id,
        title: `${record.layoutName} — ${record.eventTitle}`,
        imagePath: null,
        copies: this.settings.printer.copies,
        paperWidthMm: this.settings.printer.paperWidthMm,
        printDensity: this.settings.printer.printDensity,
      });
    }

    if (this.state.sessionId === record.id) {
      this.state.phase = 'SAVED';
    }

    this.io.emit(SOCKET_EVENTS.PHOTO_SAVED, {
      sessionId: record.id,
      finalCompositionUrl: record.finalCompositionUrl,
    });

    const snapshot = await this.broadcastState();

    // Auto-return to IDLE after completion pause so booth resets cleanly for next guest
    if (this.completionResetTimer) clearTimeout(this.completionResetTimer);
    this.completionResetTimer = setTimeout(() => {
      if (this.state.phase === 'SAVED') {
        void this.resetToIdle();
      }
    }, 5500);

    return snapshot;
  }

  public async resetToIdle(): Promise<BoothSnapshot> {
    this.clearTimers();
    this.state = this.createInitialState();
    this.io.emit(SOCKET_EVENTS.SESSION_RESET, {});
    return this.broadcastState();
  }
}
