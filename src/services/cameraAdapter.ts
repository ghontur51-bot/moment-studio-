import { AppSettings, CameraCapabilitiesInfo, DeviceConnectionState } from '../../shared/types';

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

export interface CameraAdapterEvents {
  onStatusChange: (
    state: DeviceConnectionState,
    label: string,
    detail?: string,
    capabilities?: CameraCapabilitiesInfo | null
  ) => void;
  onStreamReady: (stream: MediaStream) => void;
}

export interface CameraAdapter {
  start(settings: AppSettings['camera']): Promise<void>;
  stop(): void;
  listDevices(): Promise<CameraDeviceOption[]>;
  applySettings(settings: AppSettings['camera']): Promise<CameraCapabilitiesInfo | null>;
  captureFrame(videoElement: HTMLVideoElement, mirror?: boolean): {
    dataUrl: string;
    width: number;
    height: number;
  };
  getCapabilities(): CameraCapabilitiesInfo | null;
}

export class WebcamCameraAdapter implements CameraAdapter {
  private stream: MediaStream | null = null;
  private activeTrack: MediaStreamTrack | null = null;
  private capabilities: CameraCapabilitiesInfo | null = null;
  private listeners: CameraAdapterEvents;
  private captureCanvas: HTMLCanvasElement | null = null;

  constructor(listeners: CameraAdapterEvents) {
    this.listeners = listeners;
  }

  public async listDevices(): Promise<CameraDeviceOption[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${idx + 1}`,
      }));
  }

  public async start(cameraSettings: AppSettings['camera']): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.listeners.onStatusChange(
        'error',
        'Camera API Unavailable',
        'Use HTTPS or localhost in a modern browser to access the webcam.',
        null
      );
      return;
    }

    this.stopStreamOnly();
    this.listeners.onStatusChange('initialising', 'Initialising Camera', 'Requesting webcam access...', null);

    try {
      const videoConstraints: MediaTrackConstraints = {
        frameRate: { ideal: cameraSettings.frameRate },
      };

      if (cameraSettings.deviceId && cameraSettings.deviceId !== 'default') {
        videoConstraints.deviceId = { exact: cameraSettings.deviceId };
      }

      if (cameraSettings.resolution === '3840x2160') {
        videoConstraints.width = { ideal: 3840 };
        videoConstraints.height = { ideal: 2160 };
      } else if (cameraSettings.resolution === '1920x1080') {
        videoConstraints.width = { ideal: 1920 };
        videoConstraints.height = { ideal: 1080 };
      } else if (cameraSettings.resolution === '1280x720') {
        videoConstraints.width = { ideal: 1280 };
        videoConstraints.height = { ideal: 720 };
      } else {
        // Prefer highest suitable resolution supported by the webcam
        videoConstraints.width = { ideal: 1920 };
        videoConstraints.height = { ideal: 1080 };
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      this.stream = stream;
      const track = stream.getVideoTracks()[0];
      this.activeTrack = track ?? null;

      if (track) {
        track.onended = () => {
          this.capabilities = null;
          this.listeners.onStatusChange(
            'disconnected',
            'Camera Disconnected',
            'The webcam stream ended or was unplugged. Click Reconnect Camera.',
            null
          );
        };
      }

      const caps = await this.applySettings(cameraSettings);
      this.listeners.onStreamReady(stream);
      this.listeners.onStatusChange(
        'connected',
        track?.label || 'Webcam Connected',
        caps?.currentSettings.width
          ? `${caps.currentSettings.width}×${caps.currentSettings.height} · ${Math.round(caps.currentSettings.frameRate ?? 30)} fps`
          : 'Live preview active',
        caps
      );
    } catch (err) {
      this.capabilities = null;
      const name = err instanceof DOMException ? err.name : 'CameraError';
      let label = 'Camera Error';
      let detail = 'Unable to start webcam.';

      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        label = 'Camera Permission Denied';
        detail = 'Allow camera permission in your browser address bar, then click Reconnect Camera.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        label = 'No Camera Detected';
        detail = 'Connect a USB webcam or enable your laptop camera, then click Reconnect Camera.';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        label = 'Camera In Use';
        detail = 'Close other apps using the webcam and click Reconnect Camera.';
      } else if (err instanceof Error) {
        detail = err.message;
      }

      this.listeners.onStatusChange('error', label, detail, null);
    }
  }

  public async applySettings(
    cameraSettings: AppSettings['camera']
  ): Promise<CameraCapabilitiesInfo | null> {
    if (!this.activeTrack) return null;

    const rawCaps =
      typeof this.activeTrack.getCapabilities === 'function'
        ? (this.activeTrack.getCapabilities() as MediaTrackCapabilities & Record<string, unknown>)
        : ({} as MediaTrackCapabilities & Record<string, unknown>);

    const advancedConstraint: Record<string, unknown> = {};
    if (
      typeof cameraSettings.exposureCompensation === 'number' &&
      'exposureCompensation' in rawCaps
    ) {
      advancedConstraint.exposureCompensation = cameraSettings.exposureCompensation;
    }
    if (typeof cameraSettings.brightness === 'number' && 'brightness' in rawCaps) {
      advancedConstraint.brightness = cameraSettings.brightness;
    }
    if (cameraSettings.focusMode && 'focusMode' in rawCaps) {
      advancedConstraint.focusMode = cameraSettings.focusMode;
    }
    if (cameraSettings.whiteBalanceMode && 'whiteBalanceMode' in rawCaps) {
      advancedConstraint.whiteBalanceMode = cameraSettings.whiteBalanceMode;
    }

    if (Object.keys(advancedConstraint).length > 0) {
      try {
        await this.activeTrack.applyConstraints({
          advanced: [advancedConstraint as MediaTrackConstraintSet],
        });
      } catch {
        // Ignore individual unsupported constraint failures without crashing stream
      }
    }

    const rawSettings =
      typeof this.activeTrack.getSettings === 'function'
        ? (this.activeTrack.getSettings() as MediaTrackSettings & Record<string, unknown>)
        : ({} as MediaTrackSettings & Record<string, unknown>);

    const supported: CameraCapabilitiesInfo['supportedConstraints'] = {};

    const exp = rawCaps.exposureCompensation as { min?: number; max?: number; step?: number } | undefined;
    if (exp && typeof exp.min === 'number' && typeof exp.max === 'number') {
      supported.exposureCompensation = {
        min: exp.min,
        max: exp.max,
        step: exp.step ?? 0.1,
      };
    }

    const bright = rawCaps.brightness as { min?: number; max?: number; step?: number } | undefined;
    if (bright && typeof bright.min === 'number' && typeof bright.max === 'number') {
      supported.brightness = {
        min: bright.min,
        max: bright.max,
        step: bright.step ?? 1,
      };
    }

    if (Array.isArray(rawCaps.focusMode)) {
      supported.focusMode = rawCaps.focusMode.map(String);
    }
    if (Array.isArray(rawCaps.whiteBalanceMode)) {
      supported.whiteBalanceMode = rawCaps.whiteBalanceMode.map(String);
    }
    if (rawCaps.frameRate && typeof rawCaps.frameRate.min === 'number' && typeof rawCaps.frameRate.max === 'number') {
      supported.frameRate = { min: rawCaps.frameRate.min, max: rawCaps.frameRate.max };
    }
    if (rawCaps.width && typeof rawCaps.width.min === 'number' && typeof rawCaps.width.max === 'number') {
      supported.width = { min: rawCaps.width.min, max: rawCaps.width.max };
    }
    if (rawCaps.height && typeof rawCaps.height.min === 'number' && typeof rawCaps.height.max === 'number') {
      supported.height = { min: rawCaps.height.min, max: rawCaps.height.max };
    }

    const info: CameraCapabilitiesInfo = {
      deviceId: String(rawSettings.deviceId ?? cameraSettings.deviceId),
      label: this.activeTrack.label || 'Webcam',
      supportedConstraints: supported,
      currentSettings: {
        width: rawSettings.width,
        height: rawSettings.height,
        frameRate: rawSettings.frameRate,
        exposureCompensation:
          typeof rawSettings.exposureCompensation === 'number'
            ? rawSettings.exposureCompensation
            : undefined,
        brightness:
          typeof rawSettings.brightness === 'number' ? rawSettings.brightness : undefined,
        focusMode:
          typeof rawSettings.focusMode === 'string' ? rawSettings.focusMode : undefined,
        whiteBalanceMode:
          typeof rawSettings.whiteBalanceMode === 'string'
            ? rawSettings.whiteBalanceMode
            : undefined,
      },
    };

    this.capabilities = info;
    return info;
  }

  public captureFrame(
    videoElement: HTMLVideoElement,
    mirror = false
  ): { dataUrl: string; width: number; height: number } {
    const width = videoElement.videoWidth || 1280;
    const height = videoElement.videoHeight || 720;
    const canvas = this.captureCanvas ?? (this.captureCanvas = document.createElement('canvas'));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable for frame capture');
    }

    ctx.save();
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoElement, 0, 0, width, height);
    ctx.restore();

    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.96),
      width,
      height,
    };
  }

  public getCapabilities(): CameraCapabilitiesInfo | null {
    return this.capabilities;
  }

  private stopStreamOnly(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
      this.stream = null;
      this.activeTrack = null;
    }
  }

  public stop(): void {
    this.stopStreamOnly();
    this.capabilities = null;
    this.listeners.onStatusChange('disconnected', 'Camera Stopped', 'Camera paused', null);
  }
}
