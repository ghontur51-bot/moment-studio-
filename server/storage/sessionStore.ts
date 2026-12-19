import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AnyFilterId,
  AppSettings,
  BoothMode,
  CapturedPhotoMeta,
  LayoutId,
  PhotoAspectRatio,
  SessionRecord,
  TimerOption,
} from '../../shared/types';
import { PHOTO_LAYOUTS } from '../../shared/layouts';
import { CAMERA_FILTERS, DEFAULT_FILTER_ID } from '../../shared/filters';

const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const SESSIONS_DIR = path.resolve(STORAGE_ROOT, 'sessions');
const SETTINGS_FILE = path.resolve(STORAGE_ROOT, 'settings.json');

export const DEFAULT_SETTINGS: AppSettings = {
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
  },
  layout: {
    enabledLayouts: PHOTO_LAYOUTS.map((l) => l.id),
    defaultLayoutId: 'korean-photo-booth',
    enabledFilters: CAMERA_FILTERS.map((f) => f.id),
    defaultFilterId: DEFAULT_FILTER_ID,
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

function ensureStorageDirs(): void {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

export function isValidSafeSegment(segment: string): boolean {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(segment);
}

export function resolveInsideSessions(...segments: string[]): string {
  ensureStorageDirs();
  const target = path.resolve(SESSIONS_DIR, ...segments);
  if (target !== SESSIONS_DIR && !target.startsWith(SESSIONS_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return target;
}

export function loadSettings(): AppSettings {
  ensureStorageDirs();
  if (!fs.existsSync(SETTINGS_FILE)) {
    saveSettings(DEFAULT_SETTINGS);
    return structuredClone(DEFAULT_SETTINGS);
  }
  try {
    const raw = fs.readFileSync(SETTINGS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const validFilterIds = new Set(CAMERA_FILTERS.map((f) => f.id));
    const parsedEnabled = (parsed.layout?.enabledFilters ?? []).filter((id) =>
      validFilterIds.has(id)
    );
    // Migrate legacy settings files cleanly when expanding filter library to 15
    const migrated = parsedEnabled.length <= 1 && (parsed.layout?.enabledFilters?.length ?? 0) > 1;
    const enabledFilters =
      parsedEnabled.length === 0 || migrated
        ? CAMERA_FILTERS.map((f) => f.id)
        : parsedEnabled;
    const defaultFilterId =
      parsed.layout?.defaultFilterId &&
      validFilterIds.has(parsed.layout.defaultFilterId) &&
      enabledFilters.includes(parsed.layout.defaultFilterId)
        ? parsed.layout.defaultFilterId
        : enabledFilters.includes(DEFAULT_FILTER_ID)
          ? DEFAULT_FILTER_ID
          : enabledFilters[0];

    const merged: AppSettings = {
      camera: { ...DEFAULT_SETTINGS.camera, ...(parsed.camera ?? {}) },
      capture: { ...DEFAULT_SETTINGS.capture, ...(parsed.capture ?? {}) },
      layout: {
        ...DEFAULT_SETTINGS.layout,
        ...(parsed.layout ?? {}),
        enabledFilters,
        defaultFilterId,
      },
      monitor: { ...DEFAULT_SETTINGS.monitor, ...(parsed.monitor ?? {}) },
      printer: { ...DEFAULT_SETTINGS.printer, ...(parsed.printer ?? {}) },
      phone: { ...DEFAULT_SETTINGS.phone, ...(parsed.phone ?? {}) },
      general: { ...DEFAULT_SETTINGS.general, ...(parsed.general ?? {}) },
    };
    if (migrated) {
      saveSettings(merged);
    }
    return merged;
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: AppSettings): AppSettings {
  ensureStorageDirs();
  const tmpFile = `${SETTINGS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(settings, null, 2), 'utf-8');
  fs.renameSync(tmpFile, SETTINGS_FILE);
  return settings;
}

function decodeImageDataUrl(dataUrl: string): { ext: 'png' | 'jpg'; buffer: Buffer } {
  const match = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid image payload format');
  }
  const ext = match[1] === 'png' ? 'png' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
    throw new Error('Image size out of permitted bounds');
  }
  return { ext, buffer };
}

function decodePdfDataUrl(dataUrl: string): Buffer {
  const match = /^data:application\/pdf(?:;filename=[^;]+)?;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid PDF payload format');
  }
  const buffer = Buffer.from(match[1], 'base64');
  if (buffer.length === 0 || buffer.length > 40 * 1024 * 1024) {
    throw new Error('PDF size out of permitted bounds');
  }
  return buffer;
}

export function createSessionFolder(params: {
  filterId: AnyFilterId;
  filterName: string;
  filterIntensity: number;
  layoutId: LayoutId;
  layoutName: string;
  eventTitle: string;
  weddingDate: string;
  prepTimerSeconds: TimerOption;
  configuredCount: number;
  boothMode?: BoothMode;
  aspectRatio?: PhotoAspectRatio;
}): SessionRecord {
  ensureStorageDirs();
  const now = Date.now();
  const rand = crypto.randomBytes(3).toString('hex');
  const id = `session_${now}_${rand}`;
  const sessionDir = resolveInsideSessions(id);
  fs.mkdirSync(path.join(sessionDir, 'originals'), { recursive: true });
  fs.mkdirSync(path.join(sessionDir, 'processed'), { recursive: true });
  fs.mkdirSync(path.join(sessionDir, 'final'), { recursive: true });

  const record: SessionRecord = {
    id,
    createdAt: now,
    boothMode: params.boothMode,
    aspectRatio: params.aspectRatio,
    filterId: params.filterId,
    filterName: params.filterName,
    filterIntensity: params.filterIntensity,
    layoutId: params.layoutId,
    layoutName: params.layoutName,
    eventTitle: params.eventTitle,
    weddingDate: params.weddingDate,
    prepTimerSeconds: params.prepTimerSeconds,
    configuredCount: params.configuredCount,
    photos: [],
    printStatus: 'not-printed',
  };

  writeSessionMetadata(record);
  return record;
}

export function writeSessionMetadata(record: SessionRecord): void {
  if (!isValidSafeSegment(record.id)) {
    throw new Error('Invalid session ID');
  }
  const metaPath = resolveInsideSessions(record.id, 'metadata.json');
  const tmpPath = `${metaPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), 'utf-8');
  fs.renameSync(tmpPath, metaPath);
}

export function getSessionRecord(sessionId: string): SessionRecord | null {
  if (!isValidSafeSegment(sessionId)) return null;
  const metaPath = resolveInsideSessions(sessionId, 'metadata.json');
  if (!fs.existsSync(metaPath)) return null;
  try {
    const raw = fs.readFileSync(metaPath, 'utf-8');
    return JSON.parse(raw) as SessionRecord;
  } catch {
    return null;
  }
}

export function listAllSessions(): SessionRecord[] {
  ensureStorageDirs();
  const entries = fs.readdirSync(SESSIONS_DIR, { withFileTypes: true });
  const records: SessionRecord[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !isValidSafeSegment(entry.name)) continue;
    const record = getSessionRecord(entry.name);
    if (record) {
      records.push(record);
    }
  }
  return records.sort((a, b) => b.createdAt - a.createdAt);
}

export function saveOriginalPhoto(params: {
  sessionId: string;
  index: number;
  dataUrl: string;
  width: number;
  height: number;
}): CapturedPhotoMeta {
  if (!isValidSafeSegment(params.sessionId)) {
    throw new Error('Invalid session ID');
  }
  const record = getSessionRecord(params.sessionId);
  if (!record) {
    throw new Error('Session not found');
  }

  const { ext, buffer } = decodeImageDataUrl(params.dataUrl);
  const photoId = `photo_${params.index}_${crypto.randomBytes(3).toString('hex')}`;
  const filename = `${photoId}.${ext}`;
  const filePath = resolveInsideSessions(params.sessionId, 'originals', filename);

  // Never overwrite existing photographs
  if (fs.existsSync(filePath)) {
    throw new Error('Photo already exists');
  }

  fs.writeFileSync(filePath, buffer);

  const meta: CapturedPhotoMeta = {
    index: params.index,
    id: photoId,
    originalUrl: `/api/storage/sessions/${params.sessionId}/originals/${filename}`,
    capturedAt: Date.now(),
    width: params.width,
    height: params.height,
  };

  record.photos.push(meta);
  writeSessionMetadata(record);
  return meta;
}

export function saveFinalComposition(params: {
  sessionId: string;
  finalDataUrl: string;
  thermalPrintDataUrl?: string;
  printPdfDataUrl?: string;
  processedFrames?: Array<{ photoId: string; dataUrl: string }>;
  printStatus: SessionRecord['printStatus'];
}): SessionRecord {
  if (!isValidSafeSegment(params.sessionId)) {
    throw new Error('Invalid session ID');
  }
  const record = getSessionRecord(params.sessionId);
  if (!record) {
    throw new Error('Session not found');
  }

  if (params.processedFrames) {
    for (const item of params.processedFrames) {
      if (!isValidSafeSegment(item.photoId)) continue;
      const { ext, buffer } = decodeImageDataUrl(item.dataUrl);
      const filename = `${item.photoId}.${ext}`;
      const processedPath = resolveInsideSessions(params.sessionId, 'processed', filename);
      fs.writeFileSync(processedPath, buffer);
      const photo = record.photos.find((p) => p.id === item.photoId);
      if (photo) {
        photo.processedUrl = `/api/storage/sessions/${params.sessionId}/processed/${filename}`;
      }
    }
  }

  const ts = Date.now();
  const { ext, buffer } = decodeImageDataUrl(params.finalDataUrl);
  const finalFilename = `composition_${ts}.${ext}`;
  const finalPath = resolveInsideSessions(params.sessionId, 'final', finalFilename);
  fs.writeFileSync(finalPath, buffer);
  record.finalCompositionUrl = `/api/storage/sessions/${params.sessionId}/final/${finalFilename}`;

  if (params.thermalPrintDataUrl) {
    const thermalDecoded = decodeImageDataUrl(params.thermalPrintDataUrl);
    const thermalFilename = `thermal_${ts}.${thermalDecoded.ext}`;
    const thermalPath = resolveInsideSessions(params.sessionId, 'final', thermalFilename);
    fs.writeFileSync(thermalPath, thermalDecoded.buffer);
    record.thermalPrintUrl = `/api/storage/sessions/${params.sessionId}/final/${thermalFilename}`;
  }

  if (params.printPdfDataUrl) {
    const pdfBuffer = decodePdfDataUrl(params.printPdfDataUrl);
    const pdfFilename = `a4_print_${ts}.pdf`;
    const pdfPath = resolveInsideSessions(params.sessionId, 'final', pdfFilename);
    fs.writeFileSync(pdfPath, pdfBuffer);
    record.printPdfUrl = `/api/storage/sessions/${params.sessionId}/final/${pdfFilename}`;
  }

  record.completedAt = ts;
  record.printStatus = params.printStatus;
  writeSessionMetadata(record);
  return record;
}

export function deleteSessionRecord(sessionId: string): boolean {
  if (!isValidSafeSegment(sessionId)) return false;
  const sessionDir = resolveInsideSessions(sessionId);
  if (!fs.existsSync(sessionDir)) return false;
  fs.rmSync(sessionDir, { recursive: true, force: true });
  return true;
}

export function deleteSinglePhoto(sessionId: string, photoId: string): SessionRecord | null {
  if (!isValidSafeSegment(sessionId) || !isValidSafeSegment(photoId)) return null;
  const record = getSessionRecord(sessionId);
  if (!record) return null;

  const target = record.photos.find((p) => p.id === photoId);
  if (!target) return null;

  const origName = path.basename(target.originalUrl);
  if (/^[a-zA-Z0-9_.-]+$/.test(origName)) {
    const origPath = resolveInsideSessions(sessionId, 'originals', origName);
    if (fs.existsSync(origPath)) fs.unlinkSync(origPath);
  }
  if (target.processedUrl) {
    const procName = path.basename(target.processedUrl);
    if (/^[a-zA-Z0-9_.-]+$/.test(procName)) {
      const procPath = resolveInsideSessions(sessionId, 'processed', procName);
      if (fs.existsSync(procPath)) fs.unlinkSync(procPath);
    }
  }

  record.photos = record.photos.filter((p) => p.id !== photoId);
  writeSessionMetadata(record);
  return record;
}

export function getFinalCompositionDiskPath(sessionId: string): string | null {
  const record = getSessionRecord(sessionId);
  if (!record || !record.finalCompositionUrl) return null;
  const filename = path.basename(record.finalCompositionUrl);
  if (!/^[a-zA-Z0-9_.-]+$/.test(filename)) return null;
  const fullPath = resolveInsideSessions(sessionId, 'final', filename);
  return fs.existsSync(fullPath) ? fullPath : null;
}
