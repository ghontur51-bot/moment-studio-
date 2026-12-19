import React from 'react';
import { X, RefreshCw, Unplug, Smartphone, CheckCircle2, Copy, Check } from 'lucide-react';
import { BoothSnapshot } from '../../../shared/types';

interface PairingModalProps {
  snapshot: BoothSnapshot;
  onClose: () => void;
  onRegenerate: () => Promise<void>;
  onUnpair: () => void;
}

export const PairingModal: React.FC<PairingModalProps> = ({
  snapshot,
  onClose,
  onRegenerate,
  onUnpair,
}) => {
  const [copied, setCopied] = React.useState(false);
  const [regenerating, setRegenerating] = React.useState(false);
  const isPaired = snapshot.devices.phone.state === 'connected';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.pairing.preferredUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some non-secure contexts
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await onRegenerate();
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2324]/60 p-4 ms-fade-in">
      <div className="w-full max-w-lg rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/12 shadow-2xl overflow-hidden ms-scale-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#4A3436]/10">
          <div>
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#2B2324]">
              Pair Smartphone Remote
            </h2>
            <p className="text-xs text-[#6B5D5E] mt-0.5">
              Connect a phone on the same Wi-Fi network as a wireless shutter button
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6B5D5E] hover:text-[#2B2324] hover:bg-[#F3EAE9] transition-colors cursor-pointer"
            aria-label="Close pairing dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="p-3 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10 shrink-0">
              <img
                src={snapshot.pairing.qrDataUrl}
                alt="Smartphone Pairing QR Code"
                className="w-44 h-44 object-contain"
              />
            </div>

            <div className="flex-1 space-y-4 w-full">
              <div>
                <div className="text-xs text-[#6B5D5E] mb-1">Pairing Code</div>
                <div className="font-mono-tabular text-3xl font-semibold tracking-[0.22em] text-[#2B2324]">
                  {snapshot.pairing.code}
                </div>
              </div>

              <div className="pt-2 border-t border-[#4A3436]/10">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {isPaired ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#3B6E52]" />
                      <span className="text-[#3B6E52]">
                        {snapshot.devices.phone.label} connected
                      </span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4 text-[#6B5D5E]" />
                      <span className="text-[#6B5D5E]">Waiting for smartphone scan</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-[#6B5D5E] mt-1 leading-relaxed">
                  Scan this QR code with your phone camera, or open{' '}
                  <span className="font-mono-tabular text-[#2B2324]">/phone</span> on your phone browser and enter the code.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF5F5] border border-[#4A3436]/10 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-[#6B5D5E]">Local Network URL</div>
              <div className="font-mono-tabular text-xs text-[#2B2324] truncate mt-0.5">
                {snapshot.pairing.preferredUrl}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFDFD] border border-[#4A3436]/12 text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40 transition-colors shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#3B6E52]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {snapshot.pairing.localUrls.length > 0 && (
            <div className="text-xs text-[#6B5D5E]">
              <span>Detected LAN addresses: </span>
              <span className="font-mono-tabular text-[#2B2324]">
                {snapshot.pairing.localUrls.join(' · ')}
              </span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#FAF5F5] border-t border-[#4A3436]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={regenerating}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#4A3436]/15 bg-[#FFFDFD] text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
              <span>Regenerate QR</span>
            </button>
            {isPaired && (
              <button
                type="button"
                onClick={onUnpair}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#8E2E3B]/25 bg-[#FFFDFD] text-xs font-medium text-[#8E2E3B] hover:bg-[#8E2E3B]/5 transition-colors cursor-pointer"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Disconnect Phone</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#8E2E3B] text-white text-xs font-medium hover:bg-[#74232F] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
