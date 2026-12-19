export type SessionPhase =
  | 'IDLE'
  | 'PAIRING'
  | 'FILTER_SELECTION'
  | 'LAYOUT_SELECTION'
  | 'TIMER_SELECTION'
  | 'READY'
  | 'COUNTDOWN'
  | 'CAPTURING'
  | 'PROCESSING'
  | 'SAVED'
  | 'PRINTING'
  | 'ERROR';

export type DeviceConnectionState = 'connected' | 'disconnected' | 'initialising' | 'error';

export type DeviceRole = 'pc' | 'phone' | 'display';

export type BoothMode = 'standard' | 'color';

export type PhotoAspectRatio =
  | 'original'
  | '4:3'
  | '3:2'
  | '16:9'
  | '1:1'
  | '4:5'
  | '3:4';

export type FilterCategory = 'signature' | 'monochrome' | 'botanical' | 'color';

export type BotanicalVariant =
  | 'cherry-blossom'
  | 'eucalyptus-dream'
  | 'wildflower'
  | 'rose-petal'
  | 'babys-breath'
  | 'botanical-light';

export type ThermalDitheringMode =
  | 'floyd-steinberg'
  | 'atkinson'
  | 'ordered-bayer'
  | 'threshold';

export type FilterId =
  // Category 1: Signature Looks
  | 'silver-romance'
  | 'ivory-veil'
  | 'dreamy-love'
  // Category 2: Monochrome Photography
  | 'silver-gelatin'
  | 'hollywood-noir'
  | 'matte-memories'
  | 'flashback-90s'
  | 'bridal-glow'
  | 'midnight-romance'
  // Category 3: Pinterest Botanical
  | 'cherry-blossom'
  | 'eucalyptus-dream'
  | 'wildflower'
  | 'rose-petal'
  | 'babys-breath'
  | 'botanical-light';

export type ColorFilterId =
  | 'soft-portra'
  | 'golden-hour'
  | 'rose-cream'
  | 'korean-pastel'
  | 'mocha-film'
  | 'olive-vintage'
  | 'classic-kodak'
  | 'editorial-cool'
  | 'champagne-silk'
  | 'sunset-peach'
  | 'botanical-color'
  | 'faded-summer';

export type AnyFilterId = FilterId | ColorFilterId;

export interface ColorGradingParams {
  tempWarmth: number; // -0.25..+0.35 warm vs cool shift
  tintMagenta: number; // -0.20..+0.25 green vs magenta shift
  saturation: number; // 0.65..1.45 colour saturation multiplier
  shadowRgb?: [number, number, number]; // lifted shadow tint RGB
  highlightRgb?: [number, number, number]; // subtle highlight split tone RGB
}

export interface FilterOpticalParams {
  brightness: number;
  contrast: number;
  blackLift: number; // 0..0.30 lifts deepest shadows into soft matte gray
  highlightLift: number; // -0.15..0.20 boosts or tames upper whites
  gamma: number; // 0.75..1.30 midtone luminance curve
  highlightBloom: number; // 0..0.65 soft optical halation/bloom
  softFocusPx: number; // 0..2.8 dreamy optical diffusion radius
  filmGrain: number; // 0..0.25 silver halide grain intensity
  backlightGlowOpacity: number; // 0..0.50 directional bright backlight source
  flashSpotOpacity: number; // 0..0.35 direct camera flash center separation
  bokehLightOpacity: number; // 0..0.40 soft pearl bokeh highlights
  hazeOpacity: number; // 0..0.35 neutral atmospheric haze
  vignetteOpacity: number; // 0..0.52 edge light falloff
  botanicalOpacity: number; // 0..1.0 corner botanical layer opacity
}

export interface FilterDefinition<TId extends string = AnyFilterId> {
  id: TId;
  numberLabel: string;
  name: string;
  category: FilterCategory;
  categoryLabel: string;
  subtitle: string;
  description: string;
  cssParams: {
    brightness: number;
    contrast: number;
    saturate: number;
    sepia: number;
    grayscale: number;
    hueRotateDeg: number;
  };
  optical: FilterOpticalParams;
  colorGrading?: ColorGradingParams;
  overlayRgba: string;
  vignetteOpacity: number;
  botanicalVariant?: BotanicalVariant;
}

export type LayoutId =
  | 'classic-vintage-film'
  | 'retro-polaroid'
  | 'pinterest-scrapbook'
  | 'black-white-film'
  | 'korean-photo-booth'
  | 'vintage-newspaper'
  | 'editorial-minimal'
  | 'romantic-film'
  | 'four-moments'
  | 'date-stamp'
  | 'vintage-contact-sheet'
  | 'wedding-memories';

export interface LayoutSlot {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number; // normalized 0..1
  h: number; // normalized 0..1
  rotationDeg?: number;
}

export interface LayoutDefinition {
  id: LayoutId;
  name: string;
  subtitle: string;
  photoCount: number;
  aspectRatio: '2:3' | '3:4' | '4:5' | '1:3' | '4:3';
  canvasWidth: number;
  canvasHeight: number;
  paperColor: string;
  inkColor: string;
  accentColor: string;
  filterStyle:
    | 'warm-portra'
    | 'polaroid-fade'
    | 'soft-pastel'
    | 'silver-gelatin'
    | 'crisp-clean'
    | 'newsprint-bw'
    | 'editorial-neutral'
    | 'rose-halation'
    | 'warm-ivory'
    | 'nineties-amber'
    | 'darkroom-proof'
    | 'golden-romance';
  slots: LayoutSlot[];
  description: string;
}

export type TimerOption = 3 | 5 | 10 | 15 | 20 | 30;

export interface CameraCapabilitiesInfo {
  deviceId: string;
  label: string;
  supportedConstraints: {
    exposureCompensation?: { min: number; max: number; step: number };
    brightness?: { min: number; max: number; step: number };
    focusMode?: string[];
    whiteBalanceMode?: string[];
    frameRate?: { min: number; max: number };
    width?: { min: number; max: number };
    height?: { min: number; max: number };
  };
  currentSettings: {
    width?: number;
    height?: number;
    frameRate?: number;
    exposureCompensation?: number;
    brightness?: number;
    focusMode?: string;
    whiteBalanceMode?: string;
  };
}

export interface DeviceStatusSummary {
  state: DeviceConnectionState;
  label: string;
  detail?: string;
  updatedAt: number;
}

export interface BoothDeviceStatuses {
  camera: DeviceStatusSummary;
  monitor: DeviceStatusSummary;
  printer: DeviceStatusSummary;
  phone: DeviceStatusSummary;
}

export type PrintMode = 'GALLERY_ONLY' | 'LIVE';
export type PrinterConnectionMethod = 'simulated' | 'bluetooth-ble' | 'usb-driver';

export interface PrintJob {
  id: string;
  sessionId: string;
  title: string;
  copies: number;
  paperWidthMm: 58 | 80;
  status: 'queued' | 'printing' | 'completed' | 'failed' | 'skipped-gallery-only';
  createdAt: number;
  completedAt?: number;
  note?: string;
}

export interface PrinterStatusInfo {
  state: DeviceConnectionState;
  method: PrinterConnectionMethod;
  deviceName: string;
  paperWidthMm: 58 | 80;
  printDensity: number;
  copies: number;
  printMode: PrintMode;
  queue: PrintJob[];
  history: PrintJob[];
  message: string;
}

export interface AppSettings {
  camera: {
    deviceId: string;
    resolution: 'auto' | '3840x2160' | '1920x1080' | '1280x720';
    frameRate: 24 | 30 | 60;
    exposureCompensation: number | null;
    brightness: number | null;
    focusMode: string | null;
    whiteBalanceMode: string | null;
    mirrorPreview: boolean;
  };
  capture: {
    photoCount: number;
    shotCountdownSeconds: number;
    intervalMs: number;
    shutterDurationMs: number;
    defaultPrepTimer: TimerOption;
  };
  layout: {
    enabledLayouts: LayoutId[];
    defaultLayoutId: LayoutId;
    enabledFilters: FilterId[];
    defaultFilterId: FilterId;
    filterIntensity: number;
    eventTitle: string;
    weddingDate: string;
    customLogoDataUrl: string | null;
  };
  monitor: {
    previewScaling: 'cover' | 'contain';
    showLayoutPreview: boolean;
    showInstructions: boolean;
    fullscreenPreferred: boolean;
  };
  printer: {
    connectionMethod: PrinterConnectionMethod;
    paperWidthMm: 58 | 80;
    printDensity: number;
    copies: number;
    printMode: PrintMode;
    ditheringMode?: ThermalDitheringMode;
    thermalContrast?: number;
  };
  phone: {
    autoReconnect: boolean;
  };
  general: {
    appName: string;
    theme: 'blush-editorial' | 'warm-ivory';
    soundEffects: boolean;
    saveLocationLabel: string;
  };
}

export interface ColorAppSettings {
  camera: AppSettings['camera'];
  capture: AppSettings['capture'] & {
    aspectRatio: PhotoAspectRatio;
  };
  layout: {
    enabledLayouts: LayoutId[];
    defaultLayoutId: LayoutId;
    enabledFilters: AnyFilterId[];
    defaultFilterId: AnyFilterId;
    filterIntensity: number;
    eventTitle: string;
    weddingDate: string;
    customLogoDataUrl: string | null;
  };
  monitor: AppSettings['monitor'];
  printer: AppSettings['printer'] & {
    rotatePrintDeg: 90;
    paperSize: 'A4';
  };
  phone: AppSettings['phone'];
  general: AppSettings['general'];
}

export interface CapturedPhotoMeta {
  index: number;
  id: string;
  originalUrl: string;
  processedUrl?: string;
  capturedAt: number;
  width: number;
  height: number;
}

export interface SessionRecord {
  id: string;
  createdAt: number;
  completedAt?: number;
  boothMode?: BoothMode;
  aspectRatio?: PhotoAspectRatio;
  filterId?: AnyFilterId;
  filterName?: string;
  filterIntensity?: number;
  layoutId: LayoutId;
  layoutName: string;
  eventTitle: string;
  weddingDate: string;
  prepTimerSeconds: TimerOption;
  configuredCount: number;
  photos: CapturedPhotoMeta[];
  finalCompositionUrl?: string;
  thermalPrintUrl?: string;
  printPdfUrl?: string;
  printStatus: 'not-printed' | 'gallery-only' | 'printed' | 'failed';
}

export interface ActiveSessionState {
  sessionId: string | null;
  boothMode?: BoothMode;
  aspectRatio?: PhotoAspectRatio;
  phase: SessionPhase;
  selectedFilterId: AnyFilterId;
  filterIntensity: number;
  selectedLayoutId: LayoutId;
  prepTimerSeconds: TimerOption;
  targetPhotoCount: number;
  currentPhotoIndex: number; // 1-based during capture
  countdownValue: number;
  countdownLabel: string; // e.g., "GET READY" or "SMILE"
  capturedThumbnails: string[];
  finalCompositionUrl: string | null;
  thermalPrintUrl?: string | null;
  printPdfUrl?: string | null;
  errorMessage: string | null;
  lastSavedSessionId: string | null;
  shutterActive: boolean;
  updatedAt: number;
}

export interface PairingInfo {
  code: string;
  token: string;
  localUrls: string[];
  preferredUrl: string;
  qrDataUrl: string;
  pairedPhoneId: string | null;
  pairedAt: number | null;
}

export interface BoothSnapshot {
  session: ActiveSessionState;
  devices: BoothDeviceStatuses;
  printer: PrinterStatusInfo;
  settings: AppSettings;
  colorSettings?: ColorAppSettings;
  pairing: Omit<PairingInfo, 'token'> & { tokenPreview: string };
}

export const SOCKET_EVENTS = {
  STATE_SYNC: 'state:sync',
  CLIENT_REGISTER: 'client:register',
  PHONE_PAIRED: 'phone:paired',
  PHONE_DISCONNECTED: 'phone:disconnected',
  PHONE_UNPAIR: 'phone:unpair',
  SESSION_STARTED: 'session:started',
  FILTER_SELECTED: 'filter:selected',
  FILTER_INTENSITY_CHANGED: 'filter:intensity-changed',
  LAYOUT_SELECTED: 'layout:selected',
  TIMER_SELECTED: 'timer:selected',
  CAPTURE_READY: 'capture:ready',
  CAPTURE_COUNTDOWN: 'capture:countdown',
  CAPTURE_STARTED: 'capture:started',
  CAPTURE_REQUEST_FRAME: 'capture:request-frame',
  CAPTURE_FRAME_SUBMITTED: 'capture:frame-submitted',
  CAPTURE_PHOTO_COMPLETED: 'capture:photo-completed',
  CAPTURE_COMPLETED: 'capture:completed',
  PHOTO_PROCESSED: 'photo:processed',
  PHOTO_SAVED: 'photo:saved',
  PRINTER_STATUS: 'printer:status',
  PRINTER_PRINT_STARTED: 'printer:print-started',
  PRINTER_PRINT_COMPLETED: 'printer:print-completed',
  SESSION_RESET: 'session:reset',
  SESSION_ERROR: 'session:error',
  CAMERA_STATUS: 'camera:status',
  MONITOR_HEARTBEAT: 'monitor:heartbeat',
  DISPLAY_PREVIEW_FRAME: 'display:preview-frame',
  SETTINGS_UPDATED: 'settings:updated',
  COLOR_SETTINGS_UPDATED: 'color:settings:updated',
} as const;
