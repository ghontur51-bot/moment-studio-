import React, { useMemo } from 'react';
import { Laptop, Smartphone, Monitor, ArrowRight } from 'lucide-react';

interface RoleChooserProps {
  onSelectRole: (role: 'pc' | 'color' | 'phone' | 'display') => void;
}

export const RoleChooser: React.FC<RoleChooserProps> = ({ onSelectRole }) => {
  const detectedMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.innerWidth < 768;
  }, []);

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
            onClick={() => onSelectRole('pc')}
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
    </div>
  );
};
