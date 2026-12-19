import React, { useState } from 'react';
import {
  Camera,
  Sliders,
  Sparkles,
  Monitor,
  Printer,
  Smartphone,
  Settings as SettingsIcon,
  RotateCcw,
  ExternalLink,
  RefreshCw,
  Bluetooth,
  Upload,
} from 'lucide-react';
import {
  AnyFilterId,
  BoothSnapshot,
  CameraCapabilitiesInfo,
  ColorAppSettings,
  PhotoAspectRatio,
  PrinterConnectionMethod,
  ThermalDitheringMode,
  TimerOption,
} from '../../../shared/types';
import {
  ALL_COLOR_BOOTH_FILTERS,
  COLOR_BOOTH_CATEGORIES,
  DEFAULT_COLOR_FILTER_ID,
} from '../../../shared/filters';
import { PHOTO_LAYOUTS } from '../../../shared/layouts';
import { CameraDeviceOption } from '../../services/cameraAdapter';
import { connectBleThermalPrinter, isWebBluetoothSupported } from '../../services/printerClient';
import { LiveFilterPreview } from '../../components/LiveFilterPreview';

type SettingsTab = 'camera' | 'capture' | 'filters' | 'monitor' | 'printer' | 'phone' | 'general';

interface ColorSettingsViewProps {
  snapshot: BoothSnapshot;
  colorSettings: ColorAppSettings;
  cameraDevices: CameraDeviceOption[];
  cameraCapabilities: CameraCapabilitiesInfo | null;
  onSaveSettings: (next: ColorAppSettings) => Promise<void>;
  onReconnectCamera: () => Promise<void>;
  onOpenDisplay: () => void;
  onOpenPairing: () => void;
  onPrinterAction: (action: 'connect' | 'disconnect' | 'test', payload?: unknown) => Promise<void>;
  onUnpairPhone: () => void;
  onRegeneratePairing: () => Promise<void>;
}

const TIMER_OPTIONS: TimerOption[] = [3, 5, 10, 15, 20, 30];

const ASPECT_RATIO_OPTIONS: Array<{ value: PhotoAspectRatio; label: string }> = [
  { value: '4:3', label: '4:3 — Classic Booth Frame' },
  { value: '3:2', label: '3:2 — 35mm Film Frame' },
  { value: '16:9', label: '16:9 — Wide Cinema Frame' },
  { value: '1:1', label: '1:1 — Square Frame' },
  { value: '4:5', label: '4:5 — Editorial Portrait' },
  { value: '3:4', label: '3:4 — Vertical Portrait' },
  { value: 'original', label: 'Original Camera Sensor Ratio' },
];

export const ColorSettingsView: React.FC<ColorSettingsViewProps> = ({
  snapshot,
  colorSettings,
  cameraDevices,
  cameraCapabilities,
  onSaveSettings,
  onReconnectCamera,
  onOpenDisplay,
  onPrinterAction,
  onUnpairPhone,
  onRegeneratePairing,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('capture');
  const [draft, setDraft] = useState<ColorAppSettings>(colorSettings);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const saveTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setDraft(colorSettings);
  }, [colorSettings]);

  const commit = async (next: ColorAppSettings, feedback?: string) => {
    setDraft(next);
    setSaving(true);
    try {
      await onSaveSettings(next);
      if (feedback) {
        setNotice(feedback);
        setTimeout(() => setNotice(null), 3500);
      }
    } finally {
      setSaving(false);
    }
  };

  const commitDebounced = (next: ColorAppSettings) => {
    setDraft(next);
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void commit(next);
    }, 180);
  };

  const toggleFilterEnabled = (id: AnyFilterId) => {
    const current = draft.layout.enabledFilters;
    const exists = current.includes(id);
    if (exists && current.length <= 1) {
      setNotice('At least one camera filter must remain enabled.');
      setTimeout(() => setNotice(null), 3000);
      return;
    }
    const nextEnabled = exists ? current.filter((x) => x !== id) : [...current, id];
    const nextDefault = nextEnabled.includes(draft.layout.defaultFilterId)
      ? draft.layout.defaultFilterId
      : nextEnabled[0];
    void commit({
      ...draft,
      layout: {
        ...draft.layout,
        enabledFilters: nextEnabled,
        defaultFilterId: nextDefault,
      },
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void commit(
          {
            ...draft,
            layout: { ...draft.layout, customLogoDataUrl: reader.result },
          },
          'Custom logo applied to A4 keepsake sheets.'
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetDefaults = async () => {
    const resetSettings: ColorAppSettings = {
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
    await commit(resetSettings, 'Color studio settings restored to default values.');
  };

  const handleBleConnect = async () => {
    const result = await connectBleThermalPrinter();
    if (result.ok) {
      await onPrinterAction('connect', {
        bleDeviceName: result.deviceName,
        bleServiceUuid: result.serviceUuid,
      });
      setNotice(result.message);
    } else {
      setNotice(result.message);
    }
    setTimeout(() => setNotice(null), 5000);
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'camera', label: 'A. Camera', icon: <Camera className="w-4 h-4" /> },
    { id: 'capture', label: 'B. Capture & Ratio', icon: <Sliders className="w-4 h-4" /> },
    { id: 'filters', label: 'C. Filters & Event', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'monitor', label: 'D. External Monitor', icon: <Monitor className="w-4 h-4" /> },
    { id: 'printer', label: 'E. A4 & Printer', icon: <Printer className="w-4 h-4" /> },
    { id: 'phone', label: 'F. Phone', icon: <Smartphone className="w-4 h-4" /> },
    { id: 'general', label: 'G. General', icon: <SettingsIcon className="w-4 h-4" /> },
  ];

  const caps = cameraCapabilities?.supportedConstraints;
  const colsPreview = draft.capture.photoCount <= 3 ? 1 : 2;
  const rowsPreview = Math.ceil(Math.min(8, draft.capture.photoCount) / colsPreview);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 ms-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#4A3436]/10">
        <div>
          <p className="text-xs font-medium text-[#8E2E3B] mb-1">
            Color + Monochrome Studio Configuration (Isolated from Main Booth)
          </p>
          <h1 className="font-serif-editorial text-4xl font-semibold text-[#2B2324]">
            Color Booth Settings
          </h1>
          <p className="text-sm text-[#6B5D5E] mt-1">
            Independent settings for /color — aspect ratio, colour &amp; B&amp;W filters, and rotated A4 printing.
          </p>
        </div>
        {saving && <span className="text-xs text-[#6B5D5E]">Saving changes...</span>}
      </div>

      {notice && (
        <div className="mt-4 px-4 py-3 rounded-xl bg-[#F3EAE9] border border-[#8E2E3B]/25 text-xs text-[#2B2324] ms-fade-in">
          {notice}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ms-btn-press cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#FFFDFD] text-[#8E2E3B] border border-[#8E2E3B]/25'
                  : 'text-[#6B5D5E] hover:text-[#2B2324] hover:bg-[#F3EAE9]/60 border border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </aside>

        <section className="lg:col-span-9 rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/10 p-6 md:p-8 space-y-6">
          {activeTab === 'camera' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#4A3436]/10">
                <div>
                  <h2 className="font-serif-editorial text-2xl font-semibold">Camera Settings</h2>
                  <p className="text-xs text-[#6B5D5E] mt-0.5">
                    Status: {snapshot.devices.camera.label} ({snapshot.devices.camera.detail})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onReconnectCamera()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#8E2E3B] text-white text-xs font-medium hover:bg-[#74232F] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reconnect Camera</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#2B2324]">Camera Device</span>
                  <select
                    value={draft.camera.deviceId}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        camera: { ...draft.camera, deviceId: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value="default">Default System Webcam</option>
                    {cameraDevices.map((dev) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#2B2324]">Capture Resolution</span>
                  <select
                    value={draft.camera.resolution}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        camera: {
                          ...draft.camera,
                          resolution: e.target.value as ColorAppSettings['camera']['resolution'],
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value="auto">Auto (Highest Supported)</option>
                    <option value="3840x2160">4K UHD (3840 × 2160)</option>
                    <option value="1920x1080">Full HD (1920 × 1080)</option>
                    <option value="1280x720">HD (1280 × 720)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#2B2324]">Preview Frame Rate</span>
                  <select
                    value={draft.camera.frameRate}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        camera: {
                          ...draft.camera,
                          frameRate: Number(e.target.value) as 24 | 30 | 60,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value={24}>24 fps (Cinematic)</option>
                    <option value={30}>30 fps (Standard)</option>
                    <option value={60}>60 fps (High Motion)</option>
                  </select>
                </label>

                <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/12 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-[#2B2324]">Mirror Live Preview</div>
                    <div className="text-[11px] text-[#6B5D5E]">
                      Horizontal mirror for natural guest posing
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.camera.mirrorPreview}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        camera: { ...draft.camera, mirrorPreview: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#8E2E3B]"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-[#4A3436]/10 space-y-4">
                <h3 className="text-xs font-semibold text-[#6B5D5E] uppercase tracking-wider">
                  Hardware Track Capabilities (MediaStreamTrack)
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10">
                    <div className="flex items-center justify-between text-xs font-medium mb-2">
                      <span>Exposure Compensation</span>
                      <span className="font-mono-tabular text-[#6B5D5E]">
                        {caps?.exposureCompensation
                          ? draft.camera.exposureCompensation ?? 'Auto'
                          : 'Unsupported'}
                      </span>
                    </div>
                    {caps?.exposureCompensation ? (
                      <input
                        type="range"
                        min={caps.exposureCompensation.min}
                        max={caps.exposureCompensation.max}
                        step={caps.exposureCompensation.step}
                        value={
                          draft.camera.exposureCompensation ??
                          cameraCapabilities?.currentSettings.exposureCompensation ??
                          0
                        }
                        onChange={(e) =>
                          void commit({
                            ...draft,
                            camera: {
                              ...draft.camera,
                              exposureCompensation: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#8E2E3B]"
                      />
                    ) : (
                      <p className="text-[11px] text-[#6B5D5E]">
                        Not exposed by connected webcam driver.
                      </p>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10">
                    <div className="flex items-center justify-between text-xs font-medium mb-2">
                      <span>Brightness</span>
                      <span className="font-mono-tabular text-[#6B5D5E]">
                        {caps?.brightness ? draft.camera.brightness ?? 'Auto' : 'Unsupported'}
                      </span>
                    </div>
                    {caps?.brightness ? (
                      <input
                        type="range"
                        min={caps.brightness.min}
                        max={caps.brightness.max}
                        step={caps.brightness.step}
                        value={
                          draft.camera.brightness ??
                          cameraCapabilities?.currentSettings.brightness ??
                          caps.brightness.min
                        }
                        onChange={(e) =>
                          void commit({
                            ...draft,
                            camera: {
                              ...draft.camera,
                              brightness: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#8E2E3B]"
                      />
                    ) : (
                      <p className="text-[11px] text-[#6B5D5E]">
                        Not exposed by connected webcam driver.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'capture' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#4A3436]/10">
                <h2 className="font-serif-editorial text-2xl font-semibold">
                  Capture, Aspect Ratio &amp; A4 Layout
                </h2>
                <p className="text-xs text-[#6B5D5E] mt-0.5">
                  Select crop ratio, shot count, and sequence timing. Every printed photo rotates 90° onto A4.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Photo Aspect Ratio</span>
                  <select
                    value={draft.capture.aspectRatio}
                    onChange={(e) =>
                      void commit(
                        {
                          ...draft,
                          capture: {
                            ...draft.capture,
                            aspectRatio: e.target.value as PhotoAspectRatio,
                          },
                        },
                        'Aspect ratio updated.'
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    {ASPECT_RATIO_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Number of Photographs</span>
                  <select
                    value={draft.capture.photoCount}
                    onChange={(e) =>
                      void commit(
                        {
                          ...draft,
                          capture: { ...draft.capture, photoCount: Number(e.target.value) },
                        },
                        'Photo count updated.'
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} photograph{n > 1 ? 's' : ''} ({n <= 3 ? `1 col × ${n} row${n > 1 ? 's' : ''}` : `2 cols × ${Math.ceil(Math.min(8, n) / 2)} rows`})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Default Preparation Timer</span>
                  <select
                    value={draft.capture.defaultPrepTimer}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        capture: {
                          ...draft.capture,
                          defaultPrepTimer: Number(e.target.value) as TimerOption,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    {TIMER_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} seconds
                      </option>
                    ))}
                  </select>
                </label>

                <div className="p-4 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10 flex flex-col justify-center">
                  <div className="text-xs font-semibold text-[#8E2E3B]">
                    A4 Print Grid Summary
                  </div>
                  <div className="text-xs text-[#2B2324] mt-1 font-mono-tabular">
                    {colsPreview} column{colsPreview > 1 ? 's' : ''} × {rowsPreview} row
                    {rowsPreview > 1 ? 's' : ''} · {draft.capture.aspectRatio.toUpperCase()} · 90° Rotated
                  </div>
                  <div className="text-[11px] text-[#6B5D5E] mt-0.5">
                    1–3 photos use 1 column; 4+ photos automatically use 2 columns on A4.
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">
                    Countdown Between Photos ({draft.capture.shotCountdownSeconds}s)
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={5}
                    step={1}
                    value={draft.capture.shotCountdownSeconds}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        capture: {
                          ...draft.capture,
                          shotCountdownSeconds: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#8E2E3B]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">
                    Pause Interval Between Shots ({draft.capture.intervalMs}ms)
                  </span>
                  <input
                    type="range"
                    min={500}
                    max={3000}
                    step={100}
                    value={draft.capture.intervalMs}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        capture: { ...draft.capture, intervalMs: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-[#8E2E3B]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">
                    Shutter Flash Duration ({draft.capture.shutterDurationMs}ms)
                  </span>
                  <input
                    type="range"
                    min={150}
                    max={500}
                    step={10}
                    value={draft.capture.shutterDurationMs}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        capture: {
                          ...draft.capture,
                          shutterDurationMs: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#8E2E3B]"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'filters' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#4A3436]/10">
                <h2 className="font-serif-editorial text-2xl font-semibold">
                  Color &amp; Monochrome Filters &amp; Per-Photo Caption
                </h2>
                <p className="text-xs text-[#6B5D5E] mt-0.5">
                  Couple title, wedding date, and filter label appear beneath every printed photograph.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Custom Event / Couple Title</span>
                  <input
                    type="text"
                    value={draft.layout.eventTitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        layout: { ...draft.layout, eventTitle: e.target.value },
                      })
                    }
                    onBlur={() => void commit(draft, 'Event title updated.')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Wedding Date</span>
                  <input
                    type="text"
                    value={draft.layout.weddingDate}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        layout: { ...draft.layout, weddingDate: e.target.value },
                      })
                    }
                    onBlur={() => void commit(draft, 'Wedding date updated.')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Default Camera Filter</span>
                  <select
                    value={draft.layout.defaultFilterId}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        layout: {
                          ...draft.layout,
                          defaultFilterId: e.target.value as AnyFilterId,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    {ALL_COLOR_BOOTH_FILTERS.filter((f) =>
                      draft.layout.enabledFilters.includes(f.id)
                    ).map((f) => (
                      <option key={f.id} value={f.id}>
                        [{f.category === 'color' ? 'Color' : 'B&W'}] {f.name} — {f.subtitle}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">
                    Default Filter Intensity ({draft.layout.filterIntensity}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={draft.layout.filterIntensity}
                    onChange={(e) =>
                      commitDebounced({
                        ...draft,
                        layout: {
                          ...draft.layout,
                          filterIntensity: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#8E2E3B]"
                  />
                </label>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#2B2324]">
                    Custom Monogram / Event Logo
                  </div>
                  <div className="text-[11px] text-[#6B5D5E]">
                    Optional PNG or SVG stamped into the corner of every A4 keepsake page.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {draft.layout.customLogoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        void commit({
                          ...draft,
                          layout: { ...draft.layout, customLogoDataUrl: null },
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#4A3436]/15 text-xs text-[#6B5D5E] hover:text-[#8E2E3B] cursor-pointer"
                    >
                      Remove Logo
                    </button>
                  )}
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FFFDFD] border border-[#4A3436]/15 text-xs font-medium cursor-pointer hover:border-[#8E2E3B]/40">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/png,image/svg+xml,image/jpeg"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-6">
                <div className="text-xs font-medium text-[#2B2324]">
                  Enable or Disable Color + Monochrome Filters ({draft.layout.enabledFilters.length} of {ALL_COLOR_BOOTH_FILTERS.length} active)
                </div>

                {COLOR_BOOTH_CATEGORIES.map((category) => {
                  const categoryFilters = ALL_COLOR_BOOTH_FILTERS.filter(
                    (f) => f.category === category.id
                  );
                  return (
                    <div key={category.id} className="space-y-3">
                      <div>
                        <div className="text-xs font-semibold text-[#8E2E3B]">
                          {category.label}
                        </div>
                        <div className="text-[11px] text-[#6B5D5E]">{category.description}</div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {categoryFilters.map((filter) => {
                          const enabled = draft.layout.enabledFilters.includes(filter.id);
                          return (
                            <button
                              key={filter.id}
                              type="button"
                              onClick={() => toggleFilterEnabled(filter.id)}
                              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                                enabled
                                  ? 'bg-[#FAF5F5] border-[#8E2E3B]/45'
                                  : 'bg-[#FFFDFD] border-[#4A3436]/10 opacity-50'
                              }`}
                            >
                              <LiveFilterPreview
                                filter={filter}
                                intensity={draft.layout.filterIntensity}
                                useSampleImage
                                className="w-full aspect-[4/3] rounded-lg mb-2"
                              />
                              <div className="text-xs font-medium text-[#2B2324] truncate">
                                {filter.numberLabel}. {filter.name}
                              </div>
                              <div className="text-[10px] text-[#6B5D5E] truncate">
                                {filter.subtitle} · {enabled ? 'Enabled' : 'Disabled'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'monitor' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#4A3436]/10">
                <div>
                  <h2 className="font-serif-editorial text-2xl font-semibold">
                    External Monitor Settings
                  </h2>
                  <p className="text-xs text-[#6B5D5E] mt-0.5">
                    Status: {snapshot.devices.monitor.label} ({snapshot.devices.monitor.detail})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenDisplay}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8E2E3B] text-white text-xs font-medium hover:bg-[#74232F] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open /display Window</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Live Preview Scaling</span>
                  <select
                    value={draft.monitor.previewScaling}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        monitor: {
                          ...draft.monitor,
                          previewScaling: e.target.value as 'cover' | 'contain',
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value="cover">Fill Screen (Cover)</option>
                    <option value="contain">Fit Full Sensor (Contain)</option>
                  </select>
                </label>

                <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/12 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium">Show Filter &amp; Guest Info</div>
                    <div className="text-[11px] text-[#6B5D5E]">
                      Display active camera filter details on guest screen
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.monitor.showLayoutPreview}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        monitor: {
                          ...draft.monitor,
                          showLayoutPreview: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#8E2E3B]"
                  />
                </label>

                <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/12 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium">Show Guest Instructions</div>
                    <div className="text-[11px] text-[#6B5D5E]">
                      Show timer and remote prompts on HDMI display
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.monitor.showInstructions}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        monitor: {
                          ...draft.monitor,
                          showInstructions: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#8E2E3B]"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'printer' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#4A3436]/10">
                <div>
                  <h2 className="font-serif-editorial text-2xl font-semibold">
                    A4 Sheet Print &amp; Thermal Integration
                  </h2>
                  <p className="text-xs text-[#6B5D5E] mt-0.5">
                    A4 Portrait (210 × 297 mm) · Photos Rotated 90° · 1 Col (1–3) / 2 Cols (4+)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {snapshot.printer.state === 'connected' ? (
                    <button
                      type="button"
                      onClick={() => void onPrinterAction('disconnect')}
                      className="px-3.5 py-2 rounded-lg border border-[#8E2E3B]/30 text-xs font-medium text-[#8E2E3B] cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : draft.printer.connectionMethod === 'bluetooth-ble' ? (
                    <button
                      type="button"
                      onClick={() => void handleBleConnect()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8E2E3B] text-white text-xs font-medium cursor-pointer"
                    >
                      <Bluetooth className="w-3.5 h-3.5" />
                      <span>Pair BLE Printer</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onPrinterAction('connect')}
                      className="px-3.5 py-2 rounded-lg bg-[#8E2E3B] text-white text-xs font-medium cursor-pointer"
                    >
                      Connect Printer
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onPrinterAction('test')}
                    className="px-3.5 py-2 rounded-lg bg-[#FAF5F5] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] cursor-pointer"
                  >
                    Test Print
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF5F5] border border-[#8E2E3B]/20 text-xs text-[#2B2324] space-y-1">
                <div className="font-semibold text-[#8E2E3B]">A4 Print Specification Active</div>
                <div className="text-[#6B5D5E]">
                  Every session composes an A4 (210 × 297 mm) print sheet and downloadable A4 PDF with each photo rotated 90°, event title + date + filter beneath every frame, using 1 column for 1–3 photos and 2 columns for 4+ photos.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Connection Adapter</span>
                  <select
                    value={draft.printer.connectionMethod}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        printer: {
                          ...draft.printer,
                          connectionMethod: e.target.value as PrinterConnectionMethod,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value="simulated">Simulated Printer / A4 Print Dialog</option>
                    <option value="bluetooth-ble">
                      Bluetooth Low Energy (Web Bluetooth{' '}
                      {isWebBluetoothSupported() ? 'Supported' : 'Unavailable'})
                    </option>
                    <option value="usb-driver">USB / Bluetooth Classic SPP OS Bridge</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Print Mode</span>
                  <select
                    value={draft.printer.printMode}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        printer: {
                          ...draft.printer,
                          printMode: e.target.value as ColorAppSettings['printer']['printMode'],
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value="GALLERY_ONLY">GALLERY_ONLY (Default — Save Only)</option>
                    <option value="LIVE">LIVE (Auto-Dispatch on Completion)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Thermal Backup Paper Width</span>
                  <select
                    value={draft.printer.paperWidthMm}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        printer: {
                          ...draft.printer,
                          paperWidthMm: Number(e.target.value) as 58 | 80,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value={58}>58 mm (Mini Portable Roll)</option>
                    <option value={80}>80 mm (Wide Thermal Roll)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Thermal Dithering Algorithm</span>
                  <select
                    value={draft.printer.ditheringMode ?? 'floyd-steinberg'}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        printer: {
                          ...draft.printer,
                          ditheringMode: e.target.value as ThermalDitheringMode,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  >
                    <option value="floyd-steinberg">Floyd-Steinberg (Smooth Grayscale)</option>
                    <option value="atkinson">Atkinson (Crisp Highlight Detail)</option>
                    <option value="ordered-bayer">Ordered Bayer (Halftone Matrix)</option>
                    <option value="threshold">Threshold (High-Contrast Line)</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'phone' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#4A3436]/10">
                <h2 className="font-serif-editorial text-2xl font-semibold">
                  Smartphone Pairing &amp; Remote
                </h2>
                <p className="text-xs text-[#6B5D5E] mt-0.5">
                  Status: {snapshot.devices.phone.label}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10">
                <img
                  src={snapshot.pairing.qrDataUrl}
                  alt="Phone pairing QR"
                  className="w-36 h-36 rounded-lg bg-white p-2 border border-[#4A3436]/10"
                />
                <div className="space-y-3 flex-1">
                  <div>
                    <div className="text-xs text-[#6B5D5E]">Pairing Code</div>
                    <div className="font-mono-tabular text-2xl font-semibold tracking-[0.2em]">
                      {snapshot.pairing.code}
                    </div>
                  </div>
                  <div className="text-xs text-[#6B5D5E] font-mono-tabular break-all">
                    {snapshot.pairing.preferredUrl}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void onRegeneratePairing()}
                      className="px-3.5 py-2 rounded-lg bg-[#FFFDFD] border border-[#4A3436]/15 text-xs font-medium cursor-pointer"
                    >
                      Regenerate Pairing QR
                    </button>
                    {snapshot.devices.phone.state === 'connected' && (
                      <button
                        type="button"
                        onClick={onUnpairPhone}
                        className="px-3.5 py-2 rounded-lg border border-[#8E2E3B]/30 text-xs font-medium text-[#8E2E3B] cursor-pointer"
                      >
                        Disconnect Phone
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#4A3436]/10">
                <h2 className="font-serif-editorial text-2xl font-semibold">General Settings</h2>
                <p className="text-xs text-[#6B5D5E] mt-0.5">
                  Branding, audio feedback, local storage path, and defaults for /color.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Application Name</span>
                  <input
                    type="text"
                    value={draft.general.appName}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        general: { ...draft.general, appName: e.target.value },
                      })
                    }
                    onBlur={() => void commit(draft, 'Application name saved.')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">Local Save Location</span>
                  <input
                    type="text"
                    readOnly
                    value={draft.general.saveLocationLabel}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3EAE9] border border-[#4A3436]/10 text-sm font-mono-tabular text-[#6B5D5E]"
                  />
                </label>

                <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/12 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium">Shutter &amp; Countdown Audio</div>
                    <div className="text-[11px] text-[#6B5D5E]">
                      Synthesized chime and mechanical shutter sound
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.general.soundEffects}
                    onChange={(e) =>
                      void commit({
                        ...draft,
                        general: { ...draft.general, soundEffects: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#8E2E3B]"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-[#4A3436]/10">
                <button
                  type="button"
                  onClick={() => void handleResetDefaults()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#8E2E3B]/30 text-xs font-medium text-[#8E2E3B] hover:bg-[#8E2E3B]/5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Color Booth Settings</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
