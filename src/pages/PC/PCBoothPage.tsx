import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sparkles,
  Check,
  AlertTriangle,
} from 'lucide-react';
import {
  AppSettings,
  BoothDeviceStatuses,
  BoothSnapshot,
  CameraCapabilitiesInfo,
  FilterCategory,
  FilterId,
  SOCKET_EVENTS,
  SessionRecord,
  TimerOption,
} from '../../../shared/types';
import {
  CAMERA_FILTERS,
  FILTER_CATEGORIES,
  buildCssFilterString,
  getFilterById,
} from '../../../shared/filters';
import { CameraDeviceOption, WebcamCameraAdapter } from '../../services/cameraAdapter';
import { processFilteredSession } from '../../services/compositionEngine';
import { registerClientRole } from '../../services/socketClient';
import { soundService } from '../../services/soundService';
import { DeviceStatusStrip } from '../../components/DeviceStatusStrip';
import {
  FilterOpticalOverlayLayers,
  LiveFilterPreview,
} from '../../components/LiveFilterPreview';
import { GalleryView } from '../Gallery/GalleryView';
import { SettingsView } from '../Settings/SettingsView';
import { PairingModal } from './PairingModal';

type PcTab = 'booth' | 'gallery' | 'settings';
const TIMER_OPTIONS: TimerOption[] = [3, 5, 10, 15, 20, 30];

export const PCBoothPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PcTab>('booth');
  const [selectedCategory, setSelectedCategory] = useState<'all' | FilterCategory>('all');
  const [previewSource, setPreviewSource] = useState<'live' | 'sample'>('live');
  const [revealMode, setRevealMode] = useState<'keepsake' | 'thermal'>('keepsake');
  const [snapshot, setSnapshot] = useState<BoothSnapshot | null>(null);
  const [showPairingModal, setShowPairingModal] = useState(false);
  const [cameraDevices, setCameraDevices] = useState<CameraDeviceOption[]>([]);
  const [cameraCapabilities, setCameraCapabilities] = useState<CameraCapabilitiesInfo | null>(null);
  const [hasStream, setHasStream] = useState(false);
  const [localIntensity, setLocalIntensity] = useState<number>(85);
  const [localFilterId, setLocalFilterId] = useState<FilterId>('silver-romance');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const adapterRef = useRef<WebcamCameraAdapter | null>(null);
  const snapshotRef = useRef<BoothSnapshot | null>(null);
  const finalizedRef = useRef<Set<string>>(new Set());
  const lastCountdownTickRef = useRef<number>(-1);
  const intensityTimerRef = useRef<number | null>(null);
  const isDraggingIntensityRef = useRef(false);
  const pendingFilterTimerRef = useRef<number | null>(null);
  const isPickingFilterRef = useRef(false);
  const lastHwCamKeyRef = useRef<string>('');

  snapshotRef.current = snapshot;

  // Bind stream cleanly whenever video element mounts or stream changes
  const attachVideoStream = useCallback(() => {
    if (videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      void videoRef.current.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    attachVideoStream();
  }, [activeTab, hasStream, attachVideoStream]);

  const startCamera = useCallback(async (cameraSettings: AppSettings['camera']) => {
    const adapter = adapterRef.current;
    if (!adapter) return;
    await adapter.start(cameraSettings);
    const list = await adapter.listDevices();
    setCameraDevices(list);
  }, []);

  useEffect(() => {
    const socket = registerClientRole('pc');

    const adapter = new WebcamCameraAdapter({
      onStatusChange: (state, label, detail, capabilities) => {
        setCameraCapabilities(capabilities ?? null);
        socket.emit(SOCKET_EVENTS.CAMERA_STATUS, {
          status: { state, label, detail },
          capabilities: capabilities ?? null,
        });
        if (state !== 'connected') {
          setHasStream(false);
        }
      },
      onStreamReady: (stream) => {
        streamRef.current = stream;
        setHasStream(true);
        attachVideoStream();
      },
    });
    adapterRef.current = adapter;

    const handleStateSync = (next: BoothSnapshot) => {
      const prevSettings = snapshotRef.current?.settings.camera;
      const nextCam = next.settings.camera;
      snapshotRef.current = next;
      setSnapshot(next);

      // Initialize camera only when device/resolution/fps changed
      const shouldStartCam =
        !prevSettings ||
        prevSettings.deviceId !== nextCam.deviceId ||
        prevSettings.resolution !== nextCam.resolution ||
        prevSettings.frameRate !== nextCam.frameRate;

      const hwKey = `${nextCam.deviceId}|${nextCam.exposureCompensation ?? ''}|${nextCam.brightness ?? ''}|${nextCam.focusMode ?? ''}|${nextCam.whiteBalanceMode ?? ''}`;

      if (shouldStartCam) {
        lastHwCamKeyRef.current = hwKey;
        void startCamera(nextCam);
      } else if (lastHwCamKeyRef.current !== hwKey) {
        lastHwCamKeyRef.current = hwKey;
        void adapter.applySettings(nextCam).then((caps) => {
          if (caps) setCameraCapabilities(caps);
        });
      }
    };

    const handleCaptureRequest = (payload: { sessionId: string; photoIndex: number }) => {
      const snap = snapshotRef.current;
      const video = videoRef.current;
      if (!snap || !video || !hasStreamRef.current) {
        socket.emit(SOCKET_EVENTS.SESSION_ERROR, {
          message: 'Camera stream lost during capture.',
        });
        return;
      }
      soundService.playShutterClick(snap.settings.general.soundEffects);
      requestAnimationFrame(() => {
        try {
          const frame = adapter.captureFrame(video, snap.settings.camera.mirrorPreview);
          socket.emit(SOCKET_EVENTS.CAPTURE_FRAME_SUBMITTED, {
            sessionId: payload.sessionId,
            photoIndex: payload.photoIndex,
            dataUrl: frame.dataUrl,
            width: frame.width,
            height: frame.height,
          });
        } catch (err) {
          socket.emit(SOCKET_EVENTS.SESSION_ERROR, {
            message: err instanceof Error ? err.message : 'Unable to capture webcam frame.',
          });
        }
      });
    };

    socket.on(SOCKET_EVENTS.STATE_SYNC, handleStateSync);
    socket.on(SOCKET_EVENTS.CAPTURE_REQUEST_FRAME, handleCaptureRequest);

    // Fetch initial snapshot immediately in case socket connect races
    void fetch('/api/state')
      .then((r) => r.json())
      .then((initial: BoothSnapshot) => {
        if (!snapshotRef.current) {
          handleStateSync(initial);
        }
      })
      .catch(() => {});

    return () => {
      socket.off(SOCKET_EVENTS.STATE_SYNC, handleStateSync);
      socket.off(SOCKET_EVENTS.CAPTURE_REQUEST_FRAME, handleCaptureRequest);
      adapter.stop();
    };
  }, [attachVideoStream, startCamera]);

  const hasStreamRef = useRef(false);
  hasStreamRef.current = hasStream;

  // Sync local optimistic intensity & filter when server snapshot updates externally
  useEffect(() => {
    if (
      typeof snapshot?.session.filterIntensity === 'number' &&
      !isDraggingIntensityRef.current
    ) {
      setLocalIntensity(snapshot.session.filterIntensity);
    }
  }, [snapshot?.session.filterIntensity]);

  useEffect(() => {
    if (snapshot?.session.selectedFilterId && !isPickingFilterRef.current) {
      setLocalFilterId(snapshot.session.selectedFilterId as FilterId);
    }
  }, [snapshot?.session.selectedFilterId]);

  // Relay lightweight raw live preview frames to /display and /phone when connected
  useEffect(() => {
    const needsRelay =
      snapshot?.devices.monitor.state === 'connected' ||
      snapshot?.devices.phone.state === 'connected';
    if (!hasStream || !needsRelay) return;
    const socket = registerClientRole('pc');
    const relayCanvas = document.createElement('canvas');
    const ctx = relayCanvas.getContext('2d', { alpha: false });
    let lastW = 0;
    let lastH = 0;

    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !ctx) return;
      const targetW = 480;
      const ratio = (video.videoHeight || 720) / (video.videoWidth || 1280);
      const targetH = Math.max(1, Math.round(targetW * ratio));
      if (lastW !== targetW || lastH !== targetH) {
        relayCanvas.width = targetW;
        relayCanvas.height = targetH;
        lastW = targetW;
        lastH = targetH;
      }

      ctx.save();
      if (snapshotRef.current?.settings.camera.mirrorPreview) {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, targetW, targetH);
      ctx.restore();

      socket.emit(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, relayCanvas.toDataURL('image/jpeg', 0.58));
    }, 135);

    return () => clearInterval(interval);
  }, [hasStream, snapshot?.devices.monitor.state, snapshot?.devices.phone.state]);

  // Countdown tick sound
  useEffect(() => {
    if (!snapshot) return;
    if (snapshot.session.phase === 'COUNTDOWN' && snapshot.session.countdownValue > 0) {
      if (lastCountdownTickRef.current !== snapshot.session.countdownValue) {
        lastCountdownTickRef.current = snapshot.session.countdownValue;
        soundService.playCountdownTick(snapshot.settings.general.soundEffects);
      }
    } else {
      lastCountdownTickRef.current = -1;
    }
  }, [snapshot?.session.phase, snapshot?.session.countdownValue, snapshot?.settings.general.soundEffects]);

  // Apply selected filter to captured unfiltered originals when server enters PROCESSING
  useEffect(() => {
    const sess = snapshot?.session;
    if (!sess || sess.phase !== 'PROCESSING' || !sess.sessionId) return;
    if (finalizedRef.current.has(sess.sessionId)) return;
    finalizedRef.current.add(sess.sessionId);

    const runFilterProcessing = async () => {
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(sess.sessionId!)}`);
        if (!res.ok) throw new Error('Session record unavailable');
        const record = (await res.json()) as SessionRecord;
        const processed = await processFilteredSession({
          photos: record.photos,
          filterId: record.filterId ?? sess.selectedFilterId,
          filterIntensity: record.filterIntensity ?? sess.filterIntensity,
          settings: snapshot.settings.layout,
          printerSettings: snapshot.settings.printer,
        });
        await fetch(`/api/sessions/${encodeURIComponent(sess.sessionId!)}/finalize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(processed),
        });
      } catch (err) {
        registerClientRole('pc').emit(SOCKET_EVENTS.SESSION_ERROR, {
          message: err instanceof Error ? err.message : 'Failed to apply selected filter.',
        });
      }
    };

    void runFilterProcessing();
  }, [
    snapshot?.session.phase,
    snapshot?.session.sessionId,
    snapshot?.session.selectedFilterId,
    snapshot?.session.filterIntensity,
    snapshot?.settings.layout,
    snapshot?.settings.printer,
  ]);

  // Essential PC Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'g' || e.key === 'G') {
        setActiveTab('gallery');
      } else if (e.key === 's' || e.key === 'S') {
        setActiveTab('settings');
      } else if (e.key === 'Escape') {
        if (showPairingModal) {
          setShowPairingModal(false);
        } else if (snapshotRef.current && snapshotRef.current.session.phase !== 'IDLE') {
          registerClientRole('pc').emit(SOCKET_EVENTS.SESSION_RESET);
        }
      } else if (e.key === ' ' && activeTab === 'booth') {
        const phase = snapshotRef.current?.session.phase;
        if (phase === 'IDLE') {
          e.preventDefault();
          registerClientRole('pc').emit(SOCKET_EVENTS.SESSION_STARTED);
        } else if (phase === 'READY') {
          e.preventDefault();
          registerClientRole('pc').emit(SOCKET_EVENTS.CAPTURE_STARTED);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, showPairingModal]);

  const handleStartMoment = () => {
    registerClientRole('pc').emit(SOCKET_EVENTS.SESSION_STARTED);
  };

  const handleSelectFilter = (filterId: FilterId, advance = false) => {
    setLocalFilterId(filterId);
    isPickingFilterRef.current = true;
    if (pendingFilterTimerRef.current !== null) {
      clearTimeout(pendingFilterTimerRef.current);
    }
    pendingFilterTimerRef.current = window.setTimeout(() => {
      isPickingFilterRef.current = false;
      pendingFilterTimerRef.current = null;
    }, 240);
    registerClientRole('pc').emit(SOCKET_EVENTS.FILTER_SELECTED, { filterId, advance });
  };

  const handleChangeFilterIntensity = (intensity: number) => {
    setLocalIntensity(intensity);
    isDraggingIntensityRef.current = true;
    if (intensityTimerRef.current !== null) {
      clearTimeout(intensityTimerRef.current);
    }
    intensityTimerRef.current = window.setTimeout(() => {
      isDraggingIntensityRef.current = false;
      intensityTimerRef.current = null;
      registerClientRole('pc').emit(SOCKET_EVENTS.FILTER_INTENSITY_CHANGED, { intensity });
    }, 70);
  };

  const handleSelectTimer = (seconds: TimerOption) => {
    registerClientRole('pc').emit(SOCKET_EVENTS.TIMER_SELECTED, { seconds, advance: true });
  };

  const handleStartCapture = () => {
    registerClientRole('pc').emit(SOCKET_EVENTS.CAPTURE_STARTED);
  };

  const handleResetBooth = () => {
    registerClientRole('pc').emit(SOCKET_EVENTS.SESSION_RESET);
  };

  const handleOpenDisplay = () => {
    window.open('/display', 'moment-studio-display', 'noopener');
  };

  const handleSaveSettings = async (next: AppSettings) => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (res.ok && next.camera.deviceId !== snapshot?.settings.camera.deviceId) {
      await startCamera(next.camera);
    }
  };

  const handleRegeneratePairing = async () => {
    await fetch('/api/pairing/regenerate', { method: 'POST' });
  };

  const handleUnpairPhone = () => {
    registerClientRole('pc').emit(SOCKET_EVENTS.PHONE_UNPAIR);
  };

  const handlePrinterAction = async (
    action: 'connect' | 'disconnect' | 'test',
    payload?: unknown
  ) => {
    const endpoint =
      action === 'connect'
        ? '/api/printer/connect'
        : action === 'disconnect'
          ? '/api/printer/disconnect'
          : '/api/printer/test-print';
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined,
    });
  };

  const handleReprintSession = async (sessionId: string) => {
    await fetch(`/api/printer/reprint/${encodeURIComponent(sessionId)}`, {
      method: 'POST',
    });
  };

  const handleDeviceChipClick = (key: keyof BoothDeviceStatuses) => {
    if (key === 'phone') {
      setShowPairingModal(true);
    } else if (key === 'monitor') {
      handleOpenDisplay();
    } else if (key === 'printer' || key === 'camera') {
      setActiveTab('settings');
    }
  };

  const enabledFilters = useMemo(() => {
    const ids = snapshot?.settings.layout.enabledFilters ?? CAMERA_FILTERS.map((f) => f.id);
    const matched = CAMERA_FILTERS.filter((f) => ids.includes(f.id));
    return matched.length > 0 ? matched : CAMERA_FILTERS;
  }, [snapshot?.settings.layout.enabledFilters]);

  const visibleFilters = useMemo(() => {
    if (selectedCategory === 'all') return enabledFilters;
    return enabledFilters.filter((f) => f.category === selectedCategory);
  }, [enabledFilters, selectedCategory]);

  // Reset completion preview back to keepsake when starting a fresh session
  useEffect(() => {
    if (snapshot?.session.phase !== 'SAVED' && snapshot?.session.phase !== 'PRINTING') {
      setRevealMode('keepsake');
    }
  }, [snapshot?.session.phase]);

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#FAF5F5] flex items-center justify-center text-sm text-[#6B5D5E]">
        Connecting to Moment Studio local server...
      </div>
    );
  }

  const { session, devices, settings } = snapshot;
  const activeFilter = getFilterById(localFilterId);
  const showLiveFilter = session.phase !== 'IDLE';
  const effectiveIntensity = localIntensity;
  const stageCssFilter = showLiveFilter
    ? buildCssFilterString(activeFilter, effectiveIntensity)
    : 'none';
  const bgClass =
    settings.general.theme === 'warm-ivory' ? 'bg-[#FCF9F6]' : 'bg-[#FAF5F5]';

  return (
    <div className={`min-h-screen ${bgClass} text-[#2B2324] flex flex-col`}>
      {/* 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF5F5]/96 border-b border-[#4A3436]/10 px-6 py-3.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('booth')}
            className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#2B2324] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.general.appName}
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#6B5D5E]">
            <button
              type="button"
              onClick={() => setActiveTab('booth')}
              className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'booth'
                  ? 'text-[#2B2324] border-[#8E2E3B]'
                  : 'border-transparent hover:text-[#2B2324]'
              }`}
            >
              Booth
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gallery')}
              className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'gallery'
                  ? 'text-[#2B2324] border-[#8E2E3B]'
                  : 'border-transparent hover:text-[#2B2324]'
              }`}
            >
              Gallery
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'text-[#2B2324] border-[#8E2E3B]'
                  : 'border-transparent hover:text-[#2B2324]'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setShowPairingModal(true)}
              className="whitespace-nowrap shrink-0 pb-0.5 border-b-2 border-transparent hover:text-[#2B2324] transition-colors cursor-pointer"
            >
              Pair Phone
            </button>
            <button
              type="button"
              onClick={handleOpenDisplay}
              className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 pb-0.5 border-b-2 border-transparent hover:text-[#2B2324] transition-colors cursor-pointer"
            >
              <span>External Monitor</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </nav>

          <div className="shrink-0">
            {session.phase === 'IDLE' ? (
              <button
                type="button"
                onClick={handleStartMoment}
                className="px-4 py-2 rounded-lg bg-[#8E2E3B] text-white text-xs font-medium hover:bg-[#74232F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Moment
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetBooth}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFFDFD] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Booth</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      {activeTab === 'gallery' ? (
        <main className="flex-1">
          <GalleryView
            printMode={settings.printer.printMode}
            printerConnected={devices.printer.state === 'connected'}
            onReprintSession={handleReprintSession}
          />
        </main>
      ) : activeTab === 'settings' ? (
        <main className="flex-1">
          <SettingsView
            snapshot={snapshot}
            cameraDevices={cameraDevices}
            cameraCapabilities={cameraCapabilities}
            onSaveSettings={handleSaveSettings}
            onReconnectCamera={() => startCamera(settings.camera)}
            onOpenDisplay={handleOpenDisplay}
            onOpenPairing={() => setShowPairingModal(true)}
            onPrinterAction={handlePrinterAction}
            onUnpairPhone={handleUnpairPhone}
            onRegeneratePairing={handleRegeneratePairing}
          />
        </main>
      ) : (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4">
          {/* Device Status Indicators Row (non-blocking) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DeviceStatusStrip devices={devices} onDeviceClick={handleDeviceChipClick} />
            <div className="text-xs text-[#6B5D5E] hidden md:flex items-center gap-2">
              <span>{settings.layout.eventTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{settings.layout.weddingDate}</span>
            </div>
          </div>

          {/* Primary Live Camera Stage */}
          <div className="relative flex-1 min-h-[680px] rounded-2xl overflow-hidden bg-[#1D1B1C] border border-[#4A3436]/12 shadow-sm">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ filter: stageCssFilter }}
              className={`w-full h-full object-cover absolute inset-0 ${
                settings.camera.mirrorPreview ? '-scale-x-100' : ''
              } ${hasStream ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
            />

            {hasStream && showLiveFilter && (
              <FilterOpticalOverlayLayers
                filter={activeFilter}
                intensity={effectiveIntensity}
                highRes
              />
            )}

            {/* Camera Disconnected / Error Fallback */}
            {!hasStream && (
              <div className="absolute inset-0 bg-[#F3EAE9] flex flex-col items-center justify-center text-center p-8 ms-fade-in">
                <div className="w-14 h-14 rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/12 flex items-center justify-center text-[#8E2E3B] mb-4">
                  <Camera className="w-7 h-7" />
                </div>
                <h2 className="font-serif-editorial text-3xl font-semibold text-[#2B2324]">
                  {devices.camera.label}
                </h2>
                <p className="mt-2 text-sm text-[#6B5D5E] max-w-md leading-relaxed">
                  {devices.camera.detail ||
                    'Grant webcam permission in your browser or connect a camera to begin live preview.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void startCamera(settings.camera)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8E2E3B] text-white text-sm font-medium hover:bg-[#74232F] ms-btn-press cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Reconnect Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="px-4 py-2.5 rounded-xl bg-[#FFFDFD] border border-[#4A3436]/15 text-sm font-medium text-[#2B2324] ms-btn-press cursor-pointer"
                  >
                    Camera Settings
                  </button>
                </div>
              </div>
            )}

            {/* Shutter Flash Overlay */}
            {session.shutterActive && (
              <div className="absolute inset-0 z-40 bg-white ms-shutter-flash pointer-events-none" />
            )}

            {/* IDLE Welcome Floating Editorial Controls */}
            {session.phase === 'IDLE' && (
              <>
                <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#1A1314]/85 via-[#1A1314]/40 to-transparent pointer-events-none" />
                <div className="absolute bottom-8 left-8 right-8 z-20 flex flex-col lg:flex-row lg:items-end justify-between gap-6 ms-slide-up">
                  <div className="max-w-xl text-[#FFFDFD]">
                    <p className="text-xs tracking-wide uppercase text-[#F3EAE9]/85 mb-2">
                      {settings.layout.eventTitle} · {settings.layout.weddingDate}
                    </p>
                    <h1
                      className="font-serif-editorial text-4xl sm:text-5xl md:text-6xl font-medium leading-[1.05]"
                      style={{ textWrap: 'balance' }}
                    >
                      Every beautiful moment deserves a frame.
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowPairingModal(true)}
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#FFFDFD]/95 text-[#2B2324] text-sm font-medium hover:bg-white ms-btn-press cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-[#8E2E3B]" />
                      <span>
                        {devices.phone.state === 'connected'
                          ? 'Phone Paired'
                          : `Pair Phone · ${snapshot.pairing.code}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleStartMoment}
                      className="px-7 py-3.5 rounded-xl bg-[#8E2E3B] text-white text-sm font-semibold tracking-wide hover:bg-[#74232F] ms-btn-press shadow-lg cursor-pointer"
                    >
                      CREATE YOUR MOMENT
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* FILTER SELECTION Live Monochrome 15-Filter Picker */}
            {(session.phase === 'FILTER_SELECTION' || session.phase === 'LAYOUT_SELECTION') && (
              <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none">
                <div className="p-5 flex flex-wrap items-start justify-between gap-4 ms-fade-in">
                  <div className="pointer-events-auto px-5 py-3.5 rounded-2xl bg-[#FAF5F5]/96 border border-[#4A3436]/12 shadow-lg max-w-md">
                    <div className="text-xs font-medium text-[#8E2E3B]">
                      {activeFilter.categoryLabel} · {activeFilter.numberLabel} of {CAMERA_FILTERS.length}
                    </div>
                    <h2 className="font-serif-editorial text-3xl font-semibold text-[#2B2324] leading-tight">
                      {activeFilter.name}
                    </h2>
                    <p className="text-xs text-[#6B5D5E] mt-0.5 leading-relaxed">
                      {activeFilter.subtitle} · {activeFilter.description}
                    </p>
                  </div>

                  <div className="pointer-events-auto flex flex-wrap items-center gap-4 px-5 py-3.5 rounded-2xl bg-[#FAF5F5]/96 border border-[#4A3436]/12 shadow-lg">
                    <label className="flex items-center gap-3 text-xs font-medium text-[#2B2324]">
                      <span>Intensity</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={effectiveIntensity}
                        onChange={(e) => handleChangeFilterIntensity(Number(e.target.value))}
                        className="w-28 accent-[#8E2E3B] cursor-pointer"
                      />
                      <span className="font-mono-tabular w-9 text-right text-[#6B5D5E]">
                        {effectiveIntensity}%
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleSelectFilter(activeFilter.id, true)}
                      className="px-5 py-2.5 rounded-xl bg-[#8E2E3B] text-white text-xs font-semibold hover:bg-[#74232F] ms-btn-press cursor-pointer whitespace-nowrap"
                    >
                      Continue to Timer
                    </button>
                  </div>
                </div>

                {/* 3-Category 15-Filter Live Preview Drawer */}
                <div
                  style={{ transform: 'translateZ(0)' }}
                  className="pointer-events-auto bg-[#FAF5F5]/97 border-t border-[#4A3436]/12 px-5 pt-3.5 pb-4 max-h-[50%] flex flex-col gap-3 ms-drawer-up"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1 p-1 bg-[#F3EAE9] rounded-xl overflow-x-auto">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('all')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedCategory === 'all'
                            ? 'bg-[#FFFDFD] text-[#8E2E3B] shadow-sm'
                            : 'text-[#6B5D5E] hover:text-[#2B2324]'
                        }`}
                      >
                        All {enabledFilters.length}
                      </button>
                      {FILTER_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            selectedCategory === cat.id
                              ? 'bg-[#FFFDFD] text-[#8E2E3B] shadow-sm'
                              : 'text-[#6B5D5E] hover:text-[#2B2324]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-[#F3EAE9] rounded-xl">
                      <button
                        type="button"
                        onClick={() => setPreviewSource('live')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          previewSource === 'live'
                            ? 'bg-[#FFFDFD] text-[#2B2324] shadow-sm'
                            : 'text-[#6B5D5E]'
                        }`}
                      >
                        Live Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewSource('sample')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          previewSource === 'sample'
                            ? 'bg-[#FFFDFD] text-[#2B2324] shadow-sm'
                            : 'text-[#6B5D5E]'
                        }`}
                      >
                        Sample Portrait
                      </button>
                    </div>
                  </div>

                  <div className="overflow-y-auto pr-1">
                    <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 gap-2.5">
                      {visibleFilters.map((filter) => {
                        const isSelected = filter.id === activeFilter.id;
                        return (
                          <button
                            key={filter.id}
                            type="button"
                            onClick={() => handleSelectFilter(filter.id, false)}
                            className={`group rounded-xl p-1.5 text-left ms-btn-press ms-card-contain cursor-pointer border ${
                              isSelected
                                ? 'bg-[#FFFDFD] border-[#8E2E3B] ring-2 ring-[#8E2E3B]/20 shadow-md'
                                : 'bg-[#FFFDFD]/85 border-[#4A3436]/12 hover:border-[#8E2E3B]/45'
                            }`}
                          >
                            <LiveFilterPreview
                              filter={filter}
                              intensity={effectiveIntensity}
                              stream={streamRef.current}
                              useSampleImage={previewSource === 'sample'}
                              mirror={settings.camera.mirrorPreview}
                              className="w-full aspect-[4/3] rounded-lg"
                            />
                            <div className="mt-1.5 px-0.5 flex items-baseline justify-between gap-1">
                              <span
                                className={`text-[11px] truncate ${
                                  isSelected
                                    ? 'text-[#8E2E3B] font-semibold'
                                    : 'text-[#2B2324] font-medium'
                                }`}
                              >
                                {filter.numberLabel}. {filter.name}
                              </span>
                            </div>
                            <div className="px-0.5 text-[10px] text-[#6B5D5E] truncate">
                              {filter.subtitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TIMER SELECTION Overlay */}
            {session.phase === 'TIMER_SELECTION' && (
              <div className="absolute inset-0 z-20 bg-[#2B2324]/60 p-6 flex items-center justify-center ms-fade-in">
                <div className="max-w-xl w-full bg-[#FAF5F5]/98 rounded-2xl border border-[#4A3436]/12 p-7 shadow-2xl text-center ms-scale-in">
                  <p className="text-xs font-medium text-[#8E2E3B]">
                    {activeFilter.name} ({effectiveIntensity}%) Selected
                  </p>
                  <h2 className="font-serif-editorial text-4xl font-semibold text-[#2B2324] mt-1">
                    How much time do you need?
                  </h2>
                  <p className="text-xs text-[#6B5D5E] mt-1.5">
                    Select preparation countdown before the first photograph.
                  </p>

                  <div className="mt-6 grid grid-cols-3 gap-3">
                    {TIMER_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => handleSelectTimer(sec)}
                        className={`py-4 rounded-xl border font-serif-editorial text-2xl font-semibold ms-btn-press cursor-pointer ${
                          session.prepTimerSeconds === sec
                            ? 'bg-[#8E2E3B] text-white border-[#8E2E3B]'
                            : 'bg-[#FFFDFD] text-[#2B2324] border-[#4A3436]/15 hover:border-[#8E2E3B]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* READY Overlay */}
            {session.phase === 'READY' && (
              <div className="absolute inset-x-0 bottom-8 z-20 px-8 flex flex-col sm:flex-row items-center justify-between gap-6 ms-slide-up">
                <div className="px-5 py-4 rounded-2xl bg-[#FAF5F5]/96 border border-[#4A3436]/12 flex items-center gap-4">
                  <LiveFilterPreview
                    filter={activeFilter}
                    intensity={effectiveIntensity}
                    stream={streamRef.current}
                    mirror={settings.camera.mirrorPreview}
                    className="w-20 h-14 rounded-lg shrink-0"
                  />
                  <div>
                    <div className="text-xs text-[#8E2E3B] font-medium">Ready to Capture</div>
                    <div className="font-serif-editorial text-2xl font-semibold text-[#2B2324]">
                      {activeFilter.name}
                    </div>
                    <div className="text-xs text-[#6B5D5E] font-mono-tabular">
                      {session.targetPhotoCount} photos · {session.prepTimerSeconds}s timer · {effectiveIntensity}% intensity
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStartCapture}
                  className="px-8 py-4 rounded-full bg-[#8E2E3B] text-white text-sm font-semibold tracking-wider hover:bg-[#74232F] shadow-xl ms-btn-press cursor-pointer"
                >
                  START CAPTURE
                </button>
              </div>
            )}

            {/* COUNTDOWN & CAPTURING Overlays */}
            {(session.phase === 'COUNTDOWN' || session.phase === 'CAPTURING') && (
              <>
                <div className="absolute top-6 left-6 z-20 px-4 py-2 rounded-xl bg-[#FAF5F5]/95 border border-[#4A3436]/12 text-xs font-medium text-[#2B2324] font-mono-tabular ms-fade-in">
                  PHOTO {session.currentPhotoIndex} OF {session.targetPhotoCount}
                </div>

                {session.phase === 'COUNTDOWN' && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-xs tracking-[0.28em] uppercase text-[#FFFDFD]/90 mb-2 drop-shadow">
                      {session.countdownLabel}
                    </span>
                    <div
                      key={session.countdownValue}
                      className="font-serif-editorial text-[140px] sm:text-[180px] leading-none font-semibold text-[#FFFDFD] drop-shadow-2xl ms-countdown-pop"
                    >
                      {session.countdownValue}
                    </div>
                  </div>
                )}

                {session.capturedThumbnails.length > 0 && (
                  <div className="absolute bottom-6 left-6 z-20 flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF5F5]/95 border border-[#4A3436]/12 ms-slide-up">
                    {session.capturedThumbnails.map((url, idx) => (
                      <img
                        key={url}
                        src={url}
                        alt={`Captured shot ${idx + 1}`}
                        className="w-16 h-12 object-cover rounded-lg border border-[#4A3436]/12 ms-scale-in"
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {/* PROCESSING Overlay */}
            {session.phase === 'PROCESSING' && (
              <div className="absolute inset-0 z-30 bg-[#2B2324]/75 flex flex-col items-center justify-center text-white p-6 ms-fade-in">
                <Sparkles className="w-8 h-8 mb-3 animate-pulse text-[#F3EAE9]" />
                <h2 className="font-serif-editorial text-4xl font-semibold">
                  Applying {activeFilter.name}
                </h2>
                <p className="text-sm text-[#F3EAE9]/85 mt-1">
                  Developing filtered photographs while preserving originals...
                </p>
              </div>
            )}

            {/* SAVED / PRINTING Completion Reveal with Thermal Print Preview */}
            {(session.phase === 'SAVED' || session.phase === 'PRINTING') && (
              <div className="absolute inset-0 z-30 bg-[#FAF5F5]/98 p-6 md:p-10 flex flex-col md:flex-row items-center justify-center gap-8 overflow-y-auto ms-fade-in">
                <div className="flex flex-col items-center gap-3 max-w-full md:max-w-[54%]">
                  {session.thermalPrintUrl && (
                    <div className="flex items-center gap-1 p-1 bg-[#F3EAE9] rounded-xl">
                      <button
                        type="button"
                        onClick={() => setRevealMode('keepsake')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                          revealMode === 'keepsake'
                            ? 'bg-[#FFFDFD] text-[#8E2E3B] shadow-sm'
                            : 'text-[#6B5D5E]'
                        }`}
                      >
                        Keepsake Sheet
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevealMode('thermal')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                          revealMode === 'thermal'
                            ? 'bg-[#FFFDFD] text-[#8E2E3B] shadow-sm'
                            : 'text-[#6B5D5E]'
                        }`}
                      >
                        Thermal Print ({settings.printer.paperWidthMm}mm)
                      </button>
                    </div>
                  )}

                  {(revealMode === 'thermal' && session.thermalPrintUrl
                    ? session.thermalPrintUrl
                    : session.finalCompositionUrl) && (
                    <img
                      src={
                        revealMode === 'thermal' && session.thermalPrintUrl
                          ? session.thermalPrintUrl
                          : session.finalCompositionUrl!
                      }
                      alt={
                        revealMode === 'thermal'
                          ? 'Dithered thermal printer preview'
                          : 'Composed monochrome wedding keepsake'
                      }
                      className="max-h-[60vh] max-w-full object-contain shadow-xl rounded border border-[#4A3436]/12 bg-white"
                    />
                  )}
                </div>

                <div className="max-w-sm space-y-4 text-center md:text-left">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[#3B6E52]">
                    <Check className="w-4 h-4" />
                    <span>
                      {session.phase === 'PRINTING'
                        ? 'Printing Keepsake...'
                        : settings.printer.printMode === 'GALLERY_ONLY'
                          ? 'Saved to Local Gallery'
                          : 'Saved & Print Dispatched'}
                    </span>
                  </div>
                  <h2 className="font-serif-editorial text-4xl font-semibold text-[#2B2324]">
                    Moment Captured
                  </h2>
                  <p className="text-sm text-[#6B5D5E] leading-relaxed">
                    {activeFilter.name} frames, {settings.printer.paperWidthMm}mm thermal strip, and unfiltered originals have all been saved locally. Returning to standby shortly.
                  </p>
                  <div className="flex flex-wrap justify-center md:justify-start gap-2.5 pt-2">
                    {session.finalCompositionUrl && (
                      <a
                        href={`${session.finalCompositionUrl}?download=1`}
                        download
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8E2E3B] text-white text-xs font-medium hover:bg-[#74232F]"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Keepsake</span>
                      </a>
                    )}
                    {session.thermalPrintUrl && (
                      <a
                        href={`${session.thermalPrintUrl}?download=1`}
                        download
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFFDFD] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40"
                      >
                        <Download className="w-4 h-4" />
                        <span>Thermal Strip</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleResetBooth}
                      className="px-4 py-2.5 rounded-xl bg-[#FFFDFD] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] cursor-pointer"
                    >
                      Next Guest Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ERROR Overlay */}
            {session.phase === 'ERROR' && (
              <div className="absolute inset-0 z-30 bg-[#FAF5F5]/98 flex flex-col items-center justify-center text-center p-8 ms-fade-in">
                <AlertTriangle className="w-10 h-10 text-[#8E2E3B] mb-3" />
                <h2 className="font-serif-editorial text-3xl font-semibold text-[#2B2324]">
                  Session Interrupted
                </h2>
                <p className="mt-2 text-sm text-[#6B5D5E] max-w-md">
                  {session.errorMessage || 'An unexpected hardware interruption occurred.'}
                </p>
                <div className="mt-6 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void startCamera(settings.camera)}
                    className="px-4 py-2.5 rounded-xl bg-[#8E2E3B] text-white text-xs font-medium cursor-pointer"
                  >
                    Reconnect Camera
                  </button>
                  <button
                    type="button"
                    onClick={handleResetBooth}
                    className="px-4 py-2.5 rounded-xl bg-[#FFFDFD] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] cursor-pointer"
                  >
                    Return to Standby
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {showPairingModal && (
        <PairingModal
          snapshot={snapshot}
          onClose={() => setShowPairingModal(false)}
          onRegenerate={handleRegeneratePairing}
          onUnpair={handleUnpairPhone}
        />
      )}
    </div>
  );
};
