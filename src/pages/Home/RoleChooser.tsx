import React, { useEffect, useMemo, useState } from 'react';
import { Laptop, Smartphone, Monitor, ArrowRight, Contrast, Palette, X } from 'lucide-react';

interface RoleChooserProps {
  onSelectRole: (role: 'pc' | 'color' | 'phone' | 'display') => void;
}

export const RoleChooser: React.FC<RoleChooserProps> = ({ onSelectRole }) => {
  const [showPcModeChooser, setShowPcModeChooser] = useState(false);

  const detectedMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.innerWidth < 768;
  }, []);

  useEffect(() => {
    if (!showPcModeChooser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPcModeChooser(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPcModeChooser]);

  return (
    <div className="min-h-screen bg-[#FAF5F5] text-[#2B2324] flex flex-col justify-between px-6 py-8 md:px-12 md:py-12">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between border-b border-[#4A3436]/10 pb-5">
        <span className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#2B2324]">
          Moment Studio
        </span>
        <button
          type="button"
          onClick={() => onSelectRole('display')}
          className="inline-flex items-center gap-2 text-sm text-[#6B5D5E] hover:text-[#8E2E3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Monitor className="w-4 h-4" />
          <span>External Monitor</span>
        </button>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-12 ms-fade-in">
        <div className="max-w-2xl mb-12 ms-slide-up">
          <p className="text-sm text-[#8E2E3B] font-medium mb-3">
            Wireless Wedding Photo Booth System
          </p>
          <h1
            className="font-serif-editorial text-4xl sm:text-5xl md:text-6xl font-medium tracking-tight text-[#2B2324] leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Every beautiful moment deserves a frame.
          </h1>
          <p className="mt-4 text-base text-[#6B5D5E] leading-relaxed max-w-xl">
            Select how this device will participate in your local booth session.{' '}
            {detectedMobile
              ? 'This device appears to be a smartphone — Phone Remote is recommended.'
              : 'This device appears to be a computer — PC Console is recommended.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <button
            type="button"
            onClick={() => setShowPcModeChooser(true)}
            className={`group text-left p-8 rounded-2xl bg-[#FFFDFD] border ms-btn-press cursor-pointer flex flex-col justify-between min-h-[240px] ${
              !detectedMobile
                ? 'border-[#8E2E3B]/45 shadow-sm'
                : 'border-[#4A3436]/12 hover:border-[#8E2E3B]/40'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#F3EAE9] flex items-center justify-center text-[#8E2E3B]">
                <Laptop className="w-6 h-6" />
              </div>
              {!detectedMobile && (
                <span className="text-xs font-medium text-[#8E2E3B]">
                  Suggested for this device
                </span>
              )}
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-3xl font-semibold text-[#2B2324]">
                  PC
                </h2>
                <ArrowRight className="w-5 h-5 text-[#6B5D5E] group-hover:text-[#8E2E3B] group-hover:translate-x-1 transition-all" />
              </div>
              <p className="mt-2 text-sm text-[#6B5D5E] leading-relaxed">
                Open the main laptop control center, live webcam preview, photo gallery, pairing QR, and hardware settings.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectRole('phone')}
            className={`group text-left p-8 rounded-2xl bg-[#FFFDFD] border ms-btn-press cursor-pointer flex flex-col justify-between min-h-[240px] ${
              detectedMobile
                ? 'border-[#8E2E3B]/45 shadow-sm'
                : 'border-[#4A3436]/12 hover:border-[#8E2E3B]/40'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#F3EAE9] flex items-center justify-center text-[#8E2E3B]">
                <Smartphone className="w-6 h-6" />
              </div>
              {detectedMobile && (
                <span className="text-xs font-medium text-[#8E2E3B]">
                  Suggested for this device
                </span>
              )}
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-3xl font-semibold text-[#2B2324]">
                  PHONE
                </h2>
                <ArrowRight className="w-5 h-5 text-[#6B5D5E] group-hover:text-[#8E2E3B] group-hover:translate-x-1 transition-all" />
              </div>
              <p className="mt-2 text-sm text-[#6B5D5E] leading-relaxed">
                Connect over local Wi-Fi as the wireless guest remote to choose layouts, set the timer, and trigger the shutter.
              </p>
            </div>
          </button>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto pt-6 border-t border-[#4A3436]/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B5D5E]">
        <span>Local Wi-Fi Photo Booth · No internet required after startup</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onSelectRole('color')}
            className="hover:text-[#8E2E3B] transition-colors cursor-pointer"
          >
            Colour Booth: /color
          </button>
          <span aria-hidden="true">·</span>
          <span>Guest Display: /display</span>
        </div>
      </footer>

      {showPcModeChooser && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2324]/45 flex items-center justify-center p-4 ms-fade-in"
          onClick={() => setShowPcModeChooser(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pc-mode-chooser-title"
        >
          <div
            className="w-full max-w-xl bg-[#FFFDFD] border border-[#4A3436]/15 rounded-2xl p-6 sm:p-8 shadow-xl ms-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-medium text-[#8E2E3B] mb-1">
                  PC Console
                </p>
                <h2
                  id="pc-mode-chooser-title"
                  className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#2B2324] leading-tight"
                >
                  Choose booth mode
                </h2>
                <p className="mt-1 text-sm text-[#6B5D5E]">
                  Select whether to open the Black &amp; White booth or the Color booth.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPcModeChooser(false)}
                aria-label="Close mode selector"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6B5D5E] hover:text-[#2B2324] hover:bg-[#F3EAE9] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setShowPcModeChooser(false);
                  onSelectRole('pc');
                }}
                className="group text-left p-5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 hover:border-[#8E2E3B]/55 ms-btn-press cursor-pointer flex flex-col justify-between min-h-[156px]"
              >
                <div className="w-10 h-10 rounded-lg bg-[#2B2324] text-[#FAF5F5] flex items-center justify-center">
                  <Contrast className="w-5 h-5" />
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif-editorial text-2xl font-semibold text-[#2B2324]">
                      Black &amp; White
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#6B5D5E] group-hover:text-[#8E2E3B] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                  <p className="mt-1 text-xs font-mono text-[#6B5D5E]">/pc</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPcModeChooser(false);
                  onSelectRole('color');
                }}
                className="group text-left p-5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 hover:border-[#8E2E3B]/55 ms-btn-press cursor-pointer flex flex-col justify-between min-h-[156px]"
              >
                <div className="w-10 h-10 rounded-lg bg-[#8E2E3B] text-white flex items-center justify-center">
                  <Palette className="w-5 h-5" />
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif-editorial text-2xl font-semibold text-[#2B2324]">
                      Color
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#6B5D5E] group-hover:text-[#8E2E3B] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                  <p className="mt-1 text-xs font-mono text-[#6B5D5E]">/color</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
