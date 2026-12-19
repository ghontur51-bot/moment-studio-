import fs from 'fs';
import path from 'path';
import {
  AnyFilterId,
  ColorAppSettings,
  PhotoAspectRatio,
} from '../../shared/types';
import {
  ALL_COLOR_BOOTH_FILTERS,
  DEFAULT_COLOR_FILTER_ID,
} from '../../shared/filters';
import { PHOTO_LAYOUTS } from '../../shared/layouts';

const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const COLOR_SETTINGS_FILE = path.resolve(STORAGE_ROOT, 'color-settings.json');

const VALID_ASPECT_RATIOS: PhotoAspectRatio[] = [
  'original',
  '4:3',
  '3:2',
  '16:9',
  '1:1',
  '4:5',
  '3:4',
];

export const DEFAULT_COLOR_SETTINGS: ColorAppSettings = {
  camera: {
    deviceId: 'default',
    resolution: 'auto',
    frameRate: 30,
    exposureCompensation: null,
    brightness: null,
    focusMode: null,
    whiteBalanceMode: null,
    mirrorPreview: true,
  },
  capture: {
    photoCount: 4,
    shotCountdownSeconds: 3,
    intervalMs: 1200,
    shutterDurationMs: 260,
    defaultPrepTimer: 5,
    aspectRatio: '4:3',
  },
  layout: {
    enabledLayouts: PHOTO_LAYOUTS.map((l) => l.id),
    defaultLayoutId: 'korean-photo-booth',
    enabledFilters: ALL_COLOR_BOOTH_FILTERS.map((f) => f.id),
    defaultFilterId: DEFAULT_COLOR_FILTER_ID,
    filterIntensity: 85,
    eventTitle: 'Clara & Julian',
    weddingDate: 'December 6, 2026',
    customLogoDataUrl: null,
  },
  monitor: {
    previewScaling: 'cover',
    showLayoutPreview: true,
    showInstructions: true,
    fullscreenPreferred: true,
  },
  printer: {
    connectionMethod: 'simulated',
    paperWidthMm: 80,
    printDensity: 3,
    copies: 1,
    printMode: 'GALLERY_ONLY',
    ditheringMode: 'floyd-steinberg',
    thermalContrast: 1.12,
    rotatePrintDeg: 90,
    paperSize: 'A4',
  },
  phone: {
    autoReconnect: true,
  },
  general: {
    appName: 'Moment Studio',
    theme: 'blush-editorial',
    soundEffects: true,
    saveLocationLabel: './storage/sessions',
  },
};

function ensureStorageRoot(): void {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
}

export function loadColorSettings(): ColorAppSettings {
  ensureStorageRoot();
  if (!fs.existsSync(COLOR_SETTINGS_FILE)) {
    saveColorSettings(DEFAULT_COLOR_SETTINGS);
    return structuredClone(DEFAULT_COLOR_SETTINGS);
  }
  try {
    const raw = fs.readFileSync(COLOR_SETTINGS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ColorAppSettings>;
    const validFilterIds = new Set<AnyFilterId>(ALL_COLOR_BOOTH_FILTERS.map((f) => f.id));
    const parsedEnabled = (parsed.layout?.enabledFilters ?? []).filter((id) =>
      validFilterIds.has(id)
    );
    const enabledFilters =
      parsedEnabled.length === 0 ? ALL_COLOR_BOOTH_FILTERS.map((f) => f.id) : parsedEnabled;
    const defaultFilterId =
      parsed.layout?.defaultFilterId &&
      validFilterIds.has(parsed.layout.defaultFilterId) &&
      enabledFilters.includes(parsed.layout.defaultFilterId)
        ? parsed.layout.defaultFilterId
        : enabledFilters.includes(DEFAULT_COLOR_FILTER_ID)
          ? DEFAULT_COLOR_FILTER_ID
          : enabledFilters[0];

    const aspectRatio =
      parsed.capture?.aspectRatio && VALID_ASPECT_RATIOS.includes(parsed.capture.aspectRatio)
        ? parsed.capture.aspectRatio
        : DEFAULT_COLOR_SETTINGS.capture.aspectRatio;

    const merged: ColorAppSettings = {
      camera: { ...DEFAULT_COLOR_SETTINGS.camera, ...(parsed.camera ?? {}) },
      capture: {
        ...DEFAULT_COLOR_SETTINGS.capture,
        ...(parsed.capture ?? {}),
        aspectRatio,
      },
      layout: {
        ...DEFAULT_COLOR_SETTINGS.layout,
        ...(parsed.layout ?? {}),
        enabledFilters,
        defaultFilterId,
      },
      monitor: { ...DEFAULT_COLOR_SETTINGS.monitor, ...(parsed.monitor ?? {}) },
      printer: {
        ...DEFAULT_COLOR_SETTINGS.printer,
        ...(parsed.printer ?? {}),
        rotatePrintDeg: 90,
        paperSize: 'A4',
      },
      phone: { ...DEFAULT_COLOR_SETTINGS.phone, ...(parsed.phone ?? {}) },
      general: { ...DEFAULT_COLOR_SETTINGS.general, ...(parsed.general ?? {}) },
    };
    return merged;
  } catch {
    return structuredClone(DEFAULT_COLOR_SETTINGS);
  }
}

export function saveColorSettings(settings: ColorAppSettings): ColorAppSettings {
  ensureStorageRoot();
  const normalized: ColorAppSettings = {
    ...settings,
    capture: {
      ...settings.capture,
      aspectRatio: VALID_ASPECT_RATIOS.includes(settings.capture?.aspectRatio)
        ? settings.capture.aspectRatio
        : '4:3',
    },
    printer: {
      ...settings.printer,
      rotatePrintDeg: 90,
      paperSize: 'A4',
    },
  };
  const tmpFile = `${COLOR_SETTINGS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(normalized, null, 2), 'utf-8');
  fs.renameSync(tmpFile, COLOR_SETTINGS_FILE);
  return normalized;
}
