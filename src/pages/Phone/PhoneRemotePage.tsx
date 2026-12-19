import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RefreshCw, ArrowLeft } from 'lucide-react';
import {
  AnyFilterId,
  BoothSnapshot,
  FilterCategory,
  FilterId,
  SOCKET_EVENTS,
  TimerOption,
} from '../../../shared/types';
import {
  ALL_COLOR_BOOTH_FILTERS,
  CAMERA_FILTERS,
  COLOR_BOOTH_CATEGORIES,
  FILTER_CATEGORIES,
  getAnyFilterById,
  getFilterById,
} from '../../../shared/filters';
import { getSocket, registerClientRole } from '../../services/socketClient';
import { LiveFilterPreview } from '../../components/LiveFilterPreview';

const TIMER_OPTIONS: TimerOption[] = [3, 5, 10, 15, 20, 30];
const TOKEN_STORAGE_KEY = 'moment_studio_phone_token';

export const PhoneRemotePage: React.FC = () => {
  const [paired, setPaired] = useState(false);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [snapshot, setSnapshot] = useState<BoothSnapshot | null>(null);
  const [socketConnected, setSocketConnected] = useState(true);
  const [liveFrameUrl, setLiveFrameUrl] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | FilterCategory>('all');
  const [localIntensity, setLocalIntensity] = useState(85);
  const [localFilterId, setLocalFilterId] = useState<AnyFilterId | null>(null);
  const intensityTimerRef = useRef<number | null>(null);
  const isDraggingIntensityRef = useRef(false);
  const pendingFilterTimerRef = useRef<number | null>(null);
  const isPickingFilterRef = useRef(false);

  const attemptPair = (params: { code?: string; token?: string }) => {
    const socket = getSocket();
    setPairingBusy(true);
    setPairError(null);

    socket.emit(
      SOCKET_EVENTS.PHONE_PAIRED,
      {
        code: params.code,
        token: params.token,
        deviceLabel: /iPhone/i.test(navigator.userAgent)
          ? 'iPhone Remote'
          : /Android/i.test(navigator.userAgent)
            ? 'Android Remote'
            : 'Smartphone Remote',
      },
      (res: { ok: boolean; token?: string; reason?: string }) => {
        setPairingBusy(false);
        if (res?.ok && res.token) {
          sessionStorage.setItem(TOKEN_STORAGE_KEY, res.token);
          setPaired(true);
          registerClientRole('phone');
        } else {
          setPaired(false);
          setPairError(res?.reason || 'Unable to pair with the laptop booth.');
        }
      }
    );
  };

  useEffect(() => {
    const socket = getSocket();

    const urlParams = new URLSearchParams(window.location.search);
    const urlCode = urlParams.get('code') ?? undefined;
    const urlToken = urlParams.get('token') ?? undefined;
    const savedToken = sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? undefined;

    const handleConnect = () => {
      setSocketConnected(true);
      if (urlToken || urlCode) {
        attemptPair({ code: urlCode, token: urlToken });
      } else if (savedToken) {
        attemptPair({ token: savedToken });
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handlePhoneDisconnected = (payload?: { reason?: string }) => {
      setPaired(false);
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      if (payload?.reason) {
        setPairError(payload.reason);
      }
    };

    const handleStateSync = (next: BoothSnapshot) => {
      setSnapshot(next);
    };

    const handlePreviewFrame = (dataUrl: string) => {
      setLiveFrameUrl(dataUrl);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on(SOCKET_EVENTS.PHONE_DISCONNECTED, handlePhoneDisconnected);
    socket.on(SOCKET_EVENTS.STATE_SYNC, handleStateSync);
    socket.on(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, handlePreviewFrame);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off(SOCKET_EVENTS.PHONE_DISCONNECTED, handlePhoneDisconnected);
      socket.off(SOCKET_EVENTS.STATE_SYNC, handleStateSync);
      socket.off(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, handlePreviewFrame);
    };
  }, []);

  const isColorMode = snapshot?.session.boothMode === 'color';

  const enabledFilters = useMemo(() => {
    if (isColorMode) {
      const ids =
        snapshot?.colorSettings?.layout.enabledFilters ??
        ALL_COLOR_BOOTH_FILTERS.map((f) => f.id);
      const matched = ALL_COLOR_BOOTH_FILTERS.filter((f) => ids.includes(f.id));
      return matched.length > 0 ? matched : ALL_COLOR_BOOTH_FILTERS;
    }
    const ids = snapshot?.settings.layout.enabledFilters ?? CAMERA_FILTERS.map((f) => f.id);
    const matched = CAMERA_FILTERS.filter((f) => ids.includes(f.id));
    return matched.length > 0 ? matched : CAMERA_FILTERS;
  }, [isColorMode, snapshot?.colorSettings?.layout.enabledFilters, snapshot?.settings.layout.enabledFilters]);

  const activeCategories = isColorMode ? COLOR_BOOTH_CATEGORIES : FILTER_CATEGORIES;

  const visibleFilters = useMemo(() => {
    if (selectedCategory === 'all') return enabledFilters;
    return enabledFilters.filter((f) => f.category === selectedCategory);
  }, [enabledFilters, selectedCategory]);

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
      setLocalFilterId(snapshot.session.selectedFilterId);
    }
  }, [snapshot?.session.selectedFilterId]);

  const emitAction = (event: string, payload?: unknown) => {
    const socket = getSocket();
    socket.emit(event, payload);
  };

  const handleSelectFilter = (filterId: AnyFilterId) => {
    setLocalFilterId(filterId);
    isPickingFilterRef.current = true;
    if (pendingFilterTimerRef.current !== null) {
      clearTimeout(pendingFilterTimerRef.current);
    }
    pendingFilterTimerRef.current = window.setTimeout(() => {
      isPickingFilterRef.current = false;
      pendingFilterTimerRef.current = null;
    }, 240);
    emitAction(SOCKET_EVENTS.FILTER_SELECTED, {
      filterId,
      advance: false,
    });
  };

  const handleIntensityChange = (val: number) => {
    setLocalIntensity(val);
    isDraggingIntensityRef.current = true;
    if (intensityTimerRef.current !== null) {
      clearTimeout(intensityTimerRef.current);
    }
    intensityTimerRef.current = window.setTimeout(() => {
      isDraggingIntensityRef.current = false;
      intensityTimerRef.current = null;
      emitAction(SOCKET_EVENTS.FILTER_INTENSITY_CHANGED, { intensity: val });
    }, 70);
  };

  // Pairing / Reconnect Screen
  if (!paired) {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col justify-center px-6 py-10">
        <div className="max-w-sm w-full mx-auto space-y-6">
          <div className="text-center">
            <h1 className="font-serif-editorial text-4xl font-semibold">Moment Studio</h1>
            <p className="mt-2 text-sm text-[#6B5D5E]">
              Enter the 6-character pairing code shown on the laptop screen.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualCode.trim().length > 0) {
                attemptPair({ code: manualCode.trim() });
              }
            }}
            className="space-y-4"
          >
            <input
              type="text"
              maxLength={8}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
              placeholder="PAIRING CODE"
              className="w-full py-4 px-4 rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/15 text-center font-mono-tabular text-2xl tracking-[0.25em] uppercase focus:outline-none focus:border-[#8E2E3B]"
            />

            {pairError && (
              <p className="text-xs text-center text-[#8E2E3B]">{pairError}</p>
            )}

            <button
              type="submit"
              disabled={pairingBusy || manualCode.trim().length === 0}
              className="w-full min-h-[52px] rounded-2xl bg-[#8E2E3B] text-white text-sm font-semibold tracking-wide hover:bg-[#74232F] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {pairingBusy ? 'Connecting...' : 'Pair Wireless Remote'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Reconnection banner if Wi-Fi momentarily dropped
  if (!socketConnected || !snapshot) {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center px-6 text-center space-y-5">
        <RefreshCw className="w-8 h-8 text-[#8E2E3B] animate-spin" />
        <div>
          <h2 className="font-serif-editorial text-3xl font-semibold">Reconnecting</h2>
          <p className="text-sm text-[#6B5D5E] mt-1">
            Restoring local Wi-Fi link with the photo booth...
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const token = sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? undefined;
            attemptPair({ token });
          }}
          className="px-6 py-3 rounded-xl bg-[#8E2E3B] text-white text-sm font-medium cursor-pointer"
        >
          Reconnect Now
        </button>
      </div>
    );
  }

  const { session } = snapshot;
  const effectiveFilterId = localFilterId ?? session.selectedFilterId;
  const activeFilter = isColorMode
    ? getAnyFilterById(effectiveFilterId)
    : getFilterById(effectiveFilterId as FilterId);

  // PHONE SCREEN 1: HOME (Single large red/burgundy circular START button)
  if (session.phase === 'IDLE' || session.phase === 'PAIRING') {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center p-6">
        <button
          type="button"
          onClick={() => emitAction(SOCKET_EVENTS.SESSION_STARTED)}
          className="w-52 h-52 rounded-full bg-[#8E2E3B] hover:bg-[#74232F] active:scale-95 text-white shadow-2xl flex items-center justify-center transition-transform cursor-pointer"
        >
          <span className="font-serif-editorial text-4xl tracking-widest font-semibold">
            START
          </span>
        </button>
      </div>
    );
  }

  // PHONE SCREEN 2: LIVE CAMERA FILTER SELECTION (15 monochrome filters across 3 categories)
  if (session.phase === 'FILTER_SELECTION' || session.phase === 'LAYOUT_SELECTION') {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col justify-between px-4 py-4">
        <div className="max-w-lg w-full mx-auto space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => emitAction(SOCKET_EVENTS.SESSION_RESET)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#6B5D5E] cursor-pointer"
              aria-label="Cancel"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="text-center min-w-0">
              <h1 className="font-serif-editorial text-2xl font-semibold leading-tight truncate">
                {activeFilter.numberLabel}. {activeFilter.name}
              </h1>
              <p className="text-[11px] text-[#6B5D5E] truncate">
                {activeFilter.categoryLabel} · {activeFilter.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                emitAction(SOCKET_EVENTS.FILTER_SELECTED, {
                  filterId: activeFilter.id as AnyFilterId,
                  advance: true,
                })
              }
              className="min-h-[44px] px-4 rounded-xl bg-[#8E2E3B] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Next
            </button>
          </div>

          {/* Large Live Preview with Selected Treatment */}
          <LiveFilterPreview
            filter={activeFilter}
            intensity={localIntensity}
            fallbackFrameUrl={liveFrameUrl}
            highRes
            className="w-full aspect-[4/3] rounded-2xl border border-[#4A3436]/12 shadow-sm"
          />

          {/* Filter Intensity Slider */}
          <div className="px-4 py-3 rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/10 flex items-center gap-3">
            <span className="text-xs font-medium text-[#2B2324] shrink-0">Intensity</span>
            <input
              type="range"
              min={0}
              max={100}
              value={localIntensity}
              onChange={(e) => handleIntensityChange(Number(e.target.value))}
              className="w-full accent-[#8E2E3B]"
            />
            <span className="font-mono-tabular text-xs text-[#6B5D5E] w-9 text-right shrink-0">
              {localIntensity}%
            </span>
          </div>

          {/* Category Segmented Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#F3EAE9] rounded-xl overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[40px] px-2.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#FFFDFD] text-[#8E2E3B] shadow-sm'
                  : 'text-[#6B5D5E]'
              }`}
            >
              All {enabledFilters.length}
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[40px] px-2.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#FFFDFD] text-[#8E2E3B] shadow-sm'
                    : 'text-[#6B5D5E]'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>

          {/* Filter Cards using the SAME live webcam feed or sample portrait */}
          <div className="grid grid-cols-3 gap-2.5 pb-6">
            {visibleFilters.map((filter) => {
              const selected = filter.id === activeFilter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => handleSelectFilter(filter.id as AnyFilterId)}
                  className={`p-1.5 rounded-xl border text-left ms-btn-press ms-card-contain cursor-pointer ${
                    selected
                      ? 'bg-[#FFFDFD] border-[#8E2E3B] ring-2 ring-[#8E2E3B]/20 shadow-sm'
                      : 'bg-[#FFFDFD]/85 border-[#4A3436]/12'
                  }`}
                >
                  <LiveFilterPreview
                    filter={filter}
                    intensity={localIntensity}
                    fallbackFrameUrl={liveFrameUrl}
                    className="w-full aspect-[4/3] rounded-lg"
                  />
                  <div
                    className={`mt-1.5 px-0.5 text-[10px] font-medium truncate ${
                      selected ? 'text-[#8E2E3B] font-semibold' : 'text-[#2B2324]'
                    }`}
                  >
                    {filter.numberLabel}. {filter.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // PHONE SCREEN 3: TIMER SELECTION
  if (session.phase === 'TIMER_SELECTION') {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] px-6 py-8 flex flex-col justify-between">
        <div className="max-w-md w-full mx-auto">
          <button
            type="button"
            onClick={() => emitAction(SOCKET_EVENTS.SESSION_STARTED)}
            className="min-w-[44px] min-h-[44px] inline-flex items-center gap-1.5 text-sm text-[#6B5D5E] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </div>

        <div className="max-w-md w-full mx-auto text-center my-auto py-8">
          <p className="text-xs font-medium text-[#8E2E3B] mb-2">
            {activeFilter.name} · {session.filterIntensity}%
          </p>
          <h1
            className="font-serif-editorial text-4xl font-semibold text-[#2B2324]"
            style={{ textWrap: 'balance' }}
          >
            How much time do you need?
          </h1>

          <div className="mt-8 grid grid-cols-2 gap-3.5">
            {TIMER_OPTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() =>
                  emitAction(SOCKET_EVENTS.TIMER_SELECTED, { seconds: sec, advance: true })
                }
                className="min-h-[72px] rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/14 hover:border-[#8E2E3B] active:bg-[#8E2E3B] active:text-white font-serif-editorial text-3xl font-semibold transition-colors cursor-pointer"
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="h-8" />
      </div>
    );
  }

  // PHONE SCREEN 4: READY SCREEN (Enormous centered START button, zero clutter)
  if (session.phase === 'READY') {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center p-6">
        <button
          type="button"
          onClick={() => emitAction(SOCKET_EVENTS.CAPTURE_STARTED)}
          className="w-60 h-60 rounded-full bg-[#8E2E3B] hover:bg-[#74232F] active:scale-95 text-white shadow-2xl flex items-center justify-center transition-transform cursor-pointer"
        >
          <span className="font-serif-editorial text-5xl tracking-widest font-semibold">
            START
          </span>
        </button>
      </div>
    );
  }

  // PHONE SCREEN 5: COUNTDOWN (3 -> 2 -> 1)
  if (session.phase === 'COUNTDOWN') {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center p-6 text-center ms-fade-in">
        <div className="text-xs tracking-[0.25em] uppercase text-[#6B5D5E] mb-3 font-mono-tabular">
          PHOTO {session.currentPhotoIndex} OF {session.targetPhotoCount}
        </div>
        <div
          key={session.countdownValue}
          className="font-serif-editorial text-[160px] leading-none font-semibold text-[#8E2E3B] ms-countdown-pop"
        >
          {session.countdownValue}
        </div>
      </div>
    );
  }

  // PHONE SCREEN 6: CAPTURING
  if (session.phase === 'CAPTURING') {
    const pct = Math.round((session.currentPhotoIndex / Math.max(1, session.targetPhotoCount)) * 100);
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center px-8 text-center">
        <div className="font-mono-tabular text-xl tracking-[0.2em] font-semibold text-[#2B2324]">
          PHOTO {session.currentPhotoIndex} OF {session.targetPhotoCount}
        </div>
        <div className="mt-6 w-full max-w-xs h-2 rounded-full bg-[#F3EAE9] overflow-hidden">
          <div
            className="h-full bg-[#8E2E3B] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  // PHONE SCREEN 7: COMPLETION (Auto-returns to Home when saved)
  if (session.phase === 'ERROR') {
    return (
      <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center px-6 text-center space-y-5">
        <h2 className="font-serif-editorial text-3xl font-semibold">Booth Paused</h2>
        <p className="text-sm text-[#6B5D5E] max-w-xs">
          {session.errorMessage || 'Check the laptop booth screen.'}
        </p>
        <button
          type="button"
          onClick={() => emitAction(SOCKET_EVENTS.SESSION_RESET)}
          className="px-6 py-3.5 rounded-2xl bg-[#8E2E3B] text-white text-sm font-medium cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center px-6 text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-[#F3EAE9] text-[#8E2E3B] flex items-center justify-center">
        <Check className="w-8 h-8" />
      </div>
      <h1 className="font-serif-editorial text-4xl font-semibold">
        {session.phase === 'PROCESSING'
          ? 'Saving Your Photos'
          : session.phase === 'PRINTING'
            ? 'Printing Your Keepsake'
            : 'Moments Saved'}
      </h1>
      <p className="text-sm text-[#6B5D5E] max-w-xs">
        {session.phase === 'SAVED'
          ? 'Your photographs are ready in the gallery. Returning home...'
          : 'Composing your wedding keepsake...'}
      </p>
    </div>
  );
};
