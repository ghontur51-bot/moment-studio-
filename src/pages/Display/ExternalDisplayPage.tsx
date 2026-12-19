import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Sparkles, Check } from 'lucide-react';
import { BoothSnapshot, SOCKET_EVENTS } from '../../../shared/types';
import {
  buildCssFilterString,
  getAnyFilterById,
  getFilterById,
} from '../../../shared/filters';
import { FilterOpticalOverlayLayers } from '../../components/LiveFilterPreview';
import { registerClientRole } from '../../services/socketClient';

export const ExternalDisplayPage: React.FC = () => {
  const [snapshot, setSnapshot] = useState<BoothSnapshot | null>(null);
  const [relayFrameUrl, setRelayFrameUrl] = useState<string | null>(null);
  const [localStreamActive, setLocalStreamActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const socket = registerClientRole('display', Boolean(document.fullscreenElement));

    const handleStateSync = (next: BoothSnapshot) => {
      setSnapshot(next);
    };

    const handlePreviewFrame = (dataUrl: string) => {
      setRelayFrameUrl(dataUrl);
    };

    socket.on(SOCKET_EVENTS.STATE_SYNC, handleStateSync);
    socket.on(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, handlePreviewFrame);

    // Try opening local webcam directly; seamlessly fall back to PC preview relay if unavailable
    let activeStream: MediaStream | null = null;
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
        .then((stream) => {
          activeStream = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
          setLocalStreamActive(true);
        })
        .catch(() => {
          setLocalStreamActive(false);
        });
    }

    const heartbeat = setInterval(() => {
      socket.emit(SOCKET_EVENTS.MONITOR_HEARTBEAT, {
        isFullscreen: Boolean(document.fullscreenElement),
      });
    }, 3500);

    const onFullscreenChange = () => {
      const full = Boolean(document.fullscreenElement);
      setIsFullscreen(full);
      socket.emit(SOCKET_EVENTS.MONITOR_HEARTBEAT, { isFullscreen: full });
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);

    void fetch('/api/state')
      .then((r) => r.json())
      .then((initial: BoothSnapshot) => setSnapshot(initial))
      .catch(() => {});

    return () => {
      clearInterval(heartbeat);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      socket.off(SOCKET_EVENTS.STATE_SYNC, handleStateSync);
      socket.off(SOCKET_EVENTS.DISPLAY_PREVIEW_FRAME, handlePreviewFrame);
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#FAF5F5] flex items-center justify-center text-sm text-[#6B5D5E]">
        Connecting External Display...
      </div>
    );
  }

  const { session } = snapshot;
  const isColorMode = session.boothMode === 'color';
  const settings = isColorMode && snapshot.colorSettings ? snapshot.colorSettings : snapshot.settings;
  const activeFilter = isColorMode
    ? getAnyFilterById(session.selectedFilterId)
    : getFilterById(session.selectedFilterId);
  const applyLiveFilter = session.phase !== 'IDLE';
  const cssFilter = applyLiveFilter
    ? buildCssFilterString(activeFilter, session.filterIntensity)
    : 'none';
  const scalingClass =
    settings.monitor.previewScaling === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1D1617] text-[#FFFDFD] select-none">
      {/* Live Camera Feed (Local Stream or PC Relay) with live optical filter */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ filter: cssFilter }}
        className={`absolute inset-0 w-full h-full ${scalingClass} ${
          settings.camera.mirrorPreview ? '-scale-x-100' : ''
        } ${localStreamActive ? 'opacity-100' : 'opacity-0'}`}
      />

      {!localStreamActive && relayFrameUrl && (
        <img
          src={relayFrameUrl}
          alt="Live guest camera preview"
          style={{ filter: cssFilter }}
          className={`absolute inset-0 w-full h-full ${scalingClass}`}
        />
      )}

      {(localStreamActive || relayFrameUrl) && applyLiveFilter && (
        <FilterOpticalOverlayLayers
          filter={activeFilter}
          intensity={session.filterIntensity}
          highRes
        />
      )}

      {!localStreamActive && !relayFrameUrl && (
        <div className="absolute inset-0 bg-[#FAF5F5] text-[#2B2324] flex flex-col items-center justify-center p-8 text-center">
          <h1 className="font-serif-editorial text-5xl font-semibold">
            {settings.layout.eventTitle}
          </h1>
          <p className="mt-2 text-sm text-[#6B5D5E]">
            Waiting for live camera preview from the PC booth controller...
          </p>
        </div>
      )}

      {/* Subtle Hover Fullscreen Button */}
      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        className="absolute top-5 right-5 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2B2324]/75 hover:bg-[#2B2324]/90 text-xs text-white opacity-40 hover:opacity-100 transition-opacity cursor-pointer"
      >
        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
      </button>

      {/* Shutter Flash */}
      {session.shutterActive && (
        <div className="absolute inset-0 z-50 bg-white ms-shutter-flash pointer-events-none" />
      )}

      {/* IDLE Guest Welcome Overlay */}
      {session.phase === 'IDLE' && (
        <>
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#1A1314]/85 via-[#1A1314]/35 to-transparent pointer-events-none" />
          <div className="absolute bottom-10 left-10 right-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <p className="text-sm tracking-widest uppercase text-[#F3EAE9]/85 mb-2">
                {settings.layout.weddingDate}
              </p>
              <h1 className="font-serif-editorial text-5xl md:text-6xl font-medium">
                {settings.layout.eventTitle}
              </h1>
            </div>
            {settings.monitor.showInstructions && (
              <div className="px-5 py-3 rounded-2xl bg-[#FAF5F5]/92 text-[#2B2324] text-sm font-medium">
                Tap START on the wireless remote to begin
              </div>
            )}
          </div>
        </>
      )}

      {/* FILTER SELECTION Guest Live Preview */}
      {(session.phase === 'FILTER_SELECTION' || session.phase === 'LAYOUT_SELECTION') && (
        <div className="absolute inset-x-0 bottom-8 px-8 flex items-end justify-between gap-6">
          <div className="px-6 py-4 rounded-2xl bg-[#FAF5F5]/95 text-[#2B2324] shadow-xl">
            <p className="text-xs font-medium text-[#8E2E3B]">Step 1 · Camera Filter</p>
            <h2 className="font-serif-editorial text-3xl font-semibold">
              Choose Your Look on the Remote
            </h2>
            <p className="text-xs text-[#6B5D5E] mt-1">
              {isColorMode
                ? 'Previewing live color & monochrome looks across 27 curated treatments'
                : 'Previewing live monochrome treatment across 15 curated looks'}
            </p>
          </div>

          <div className="px-6 py-4 rounded-2xl bg-[#FAF5F5]/95 text-[#2B2324] shadow-xl text-right">
            <div className="text-xs text-[#6B5D5E]">{activeFilter.categoryLabel}</div>
            <div className="font-serif-editorial text-3xl font-semibold text-[#8E2E3B]">
              {activeFilter.numberLabel}. {activeFilter.name}
            </div>
            <div className="text-xs text-[#6B5D5E] font-mono-tabular">
              {activeFilter.subtitle} · {session.filterIntensity}%
            </div>
          </div>
        </div>
      )}

      {/* TIMER SELECTION Guest View */}
      {session.phase === 'TIMER_SELECTION' && (
        <div className="absolute inset-x-0 bottom-8 px-8 flex items-end justify-between gap-6">
          <div className="px-6 py-4 rounded-2xl bg-[#FAF5F5]/95 text-[#2B2324] shadow-xl">
            <p className="text-xs font-medium text-[#8E2E3B]">Step 2</p>
            <h2 className="font-serif-editorial text-3xl font-semibold">
              How much time do you need?
            </h2>
            <p className="text-xs text-[#6B5D5E] mt-1">
              Current preparation timer: {session.prepTimerSeconds} seconds
            </p>
          </div>
          <div className="px-5 py-3.5 rounded-2xl bg-[#FAF5F5]/95 text-[#2B2324] shadow-xl">
            <div className="text-xs text-[#6B5D5E]">Filter</div>
            <div className="font-serif-editorial text-2xl font-semibold">{activeFilter.name}</div>
          </div>
        </div>
      )}

      {/* READY Guest View */}
      {session.phase === 'READY' && (
        <div className="absolute inset-x-0 bottom-10 px-10 flex items-end justify-between gap-6">
          <div className="px-7 py-5 rounded-2xl bg-[#FAF5F5]/95 text-[#2B2324] shadow-xl">
            <div className="text-xs font-medium text-[#8E2E3B]">All Set</div>
            <h2 className="font-serif-editorial text-4xl font-semibold mt-0.5">
              Strike Your Pose
            </h2>
            <p className="text-sm text-[#6B5D5E] mt-1">
              {activeFilter.name} ({session.filterIntensity}%) · {session.targetPhotoCount} photos · {session.prepTimerSeconds}s timer
            </p>
          </div>
        </div>
      )}

      {/* COUNTDOWN & CAPTURING */}
      {(session.phase === 'COUNTDOWN' || session.phase === 'CAPTURING') && (
        <>
          <div className="absolute top-6 left-8 px-5 py-2.5 rounded-xl bg-[#FAF5F5]/92 text-[#2B2324] text-sm font-semibold font-mono-tabular shadow">
            PHOTO {session.currentPhotoIndex} OF {session.targetPhotoCount}
          </div>

          {session.phase === 'COUNTDOWN' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-sm tracking-[0.35em] uppercase text-[#FFFDFD]/90 mb-2 drop-shadow">
                {session.countdownLabel}
              </span>
              <div
                key={session.countdownValue}
                className="font-serif-editorial text-[190px] md:text-[240px] leading-none font-semibold text-[#FFFDFD] drop-shadow-2xl ms-countdown-pop"
              >
                {session.countdownValue}
              </div>
            </div>
          )}

          {session.capturedThumbnails.length > 0 && (
            <div className="absolute bottom-8 left-8 flex items-center gap-3 p-3 rounded-2xl bg-[#FAF5F5]/95 shadow-xl ms-slide-up">
              {session.capturedThumbnails.map((url, idx) => (
                <img
                  key={url}
                  src={url}
                  alt={`Captured frame ${idx + 1}`}
                  style={{ filter: cssFilter }}
                  className="w-24 h-18 object-cover rounded-xl border border-[#4A3436]/15 ms-scale-in"
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* PROCESSING */}
      {session.phase === 'PROCESSING' && (
        <div className="absolute inset-0 bg-[#2B2324]/75 flex flex-col items-center justify-center text-center p-8 ms-fade-in">
          <Sparkles className="w-10 h-10 mb-3 animate-pulse text-[#F3EAE9]" />
          <h2 className="font-serif-editorial text-5xl font-semibold">
            Developing Your Photographs
          </h2>
          <p className="text-base text-[#F3EAE9]/85 mt-2">
            Applying {activeFilter.name}...
          </p>
        </div>
      )}

      {/* SAVED / PRINTING Final Reveal */}
      {(session.phase === 'SAVED' || session.phase === 'PRINTING') && (
        <div className="absolute inset-0 bg-[#FAF5F5] text-[#2B2324] p-8 md:p-12 flex flex-col md:flex-row items-center justify-center gap-10 ms-fade-in">
          {session.finalCompositionUrl && (
            <img
              src={session.finalCompositionUrl}
              alt="Final wedding keepsake"
              className="max-h-[82vh] max-w-full md:max-w-[58%] object-contain shadow-2xl rounded border border-[#4A3436]/10"
            />
          )}
          <div className="max-w-md space-y-4 text-center md:text-left">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#3B6E52]">
              <Check className="w-5 h-5" />
              <span>
                {session.phase === 'PRINTING'
                  ? 'Printing Your Keepsake...'
                  : 'Saved to Moment Studio Gallery'}
              </span>
            </div>
            <h2 className="font-serif-editorial text-5xl font-semibold">
              Thank You for Celebrating With Us
            </h2>
            <p className="text-base text-[#6B5D5E]">
              {settings.layout.eventTitle} · {settings.layout.weddingDate}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
