import React, { useEffect, useRef } from 'react';
import { FilterDefinition } from '../../shared/types';
import { buildCssFilterString, scaleOverlayRgba } from '../../shared/filters';
import { getBotanicalSvgDataUrl } from '../../shared/botanicals';

export const SAMPLE_PORTRAIT_URL =
  '/src/assets/images/wedding_booth_sample_1796589147997.jpg';

const GRAIN_SVG_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(%23g)"/></svg>`
)}")`;

interface FilterOpticalOverlayLayersProps {
  filter: FilterDefinition;
  intensity: number;
  highRes?: boolean;
}

/**
 * Shared live DOM optical layers (blackLift matte veil, highlight bloom / backlight,
 * direct-flash separation, pearl bokeh, monochrome film grain, vignette, and
 * botanical corner SVG overlay) so PC, External Monitor, and Phone match Canvas capture.
 */
export const FilterOpticalOverlayLayers: React.FC<FilterOpticalOverlayLayersProps> = ({
  filter,
  intensity,
  highRes = false,
}) => {
  const t = Math.max(0, Math.min(1, intensity / 100));
  const opt = filter.optical;
  const overlayColor = scaleOverlayRgba(filter.overlayRgba, intensity);
  const vignetteAlpha = (opt.vignetteOpacity * t).toFixed(3);
  const blackLiftValue = Math.round(opt.blackLift * t * 255);
  const backlight = opt.backlightGlowOpacity * t;
  const flashSpot = opt.flashSpotOpacity * t;
  const bokeh = opt.bokehLightOpacity * t;
  const bloom = opt.highlightBloom * t;
  const grainOpacity = Math.min(0.24, opt.filmGrain * t * 0.95);
  const botOpacity = opt.botanicalOpacity * (0.25 + 0.75 * t);
  const botanicalSrc = filter.botanicalVariant
    ? getBotanicalSvgDataUrl(filter.botanicalVariant, botOpacity)
    : null;

  return (
    <>
      {/* Matte shadow floor lift (reproduces blackLift tonal curve live) */}
      {blackLiftValue > 2 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: `rgb(${blackLiftValue}, ${blackLiftValue}, ${blackLiftValue})`,
            mixBlendMode: 'lighten',
          }}
        />
      )}

      {/* Subtle highlight bloom / ethereal soft diffusion sheen */}
      {bloom > 0.03 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 38%, rgba(255,255,255,${(
              bloom * 0.28
            ).toFixed(3)}) 0%, rgba(255,255,255,${(bloom * 0.1).toFixed(
              3
            )}) 48%, rgba(255,255,255,0) 78%)`,
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* Dramatic Backlight Bloom (Silver Romance / Ivory Veil / Botanical Light) */}
      {backlight > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(ellipse 90% 60% at 50% 4%, rgba(255,255,255,${backlight.toFixed(
              3
            )}) 0%, rgba(248,248,250,${(backlight * 0.42).toFixed(
              3
            )}) 45%, rgba(255,255,255,0) 80%)`,
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* Direct-Flash Subject Separation (Flashback 90s / Noir midtone pop) */}
      {flashSpot > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 42%, rgba(255,255,255,${flashSpot.toFixed(
              3
            )}) 0%, rgba(255,255,255,${(flashSpot * 0.25).toFixed(
              3
            )}) 52%, rgba(255,255,255,0) 78%)`,
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* Delicate Pearl Bokeh Highlights (Dreamy Love) */}
      {bokeh > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: [
              `radial-gradient(circle at 14% 18%, rgba(255,255,255,${(bokeh * 0.48).toFixed(3)}) 0%, rgba(255,255,255,0) 14%)`,
              `radial-gradient(circle at 84% 15%, rgba(255,255,255,${(bokeh * 0.55).toFixed(3)}) 0%, rgba(255,255,255,0) 16%)`,
              `radial-gradient(circle at 22% 78%, rgba(255,255,255,${(bokeh * 0.36).toFixed(3)}) 0%, rgba(255,255,255,0) 12%)`,
              `radial-gradient(circle at 88% 72%, rgba(255,255,255,${(bokeh * 0.42).toFixed(3)}) 0%, rgba(255,255,255,0) 15%)`,
            ].join(', '),
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* Neutral Monochrome Atmospheric Haze */}
      {overlayColor !== 'transparent' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundColor: overlayColor }}
        />
      )}

      {/* Monochrome Film Grain */}
      {grainOpacity > 0.01 && highRes && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: GRAIN_SVG_URL,
            backgroundRepeat: 'repeat',
            opacity: grainOpacity,
            mixBlendMode: 'overlay',
          }}
        />
      )}

      {/* Edge Vignette Falloff */}
      {Number(vignetteAlpha) > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle, transparent 40%, rgba(14, 14, 16, ${vignetteAlpha}) 100%)`,
          }}
        />
      )}

      {/* Monochrome Botanical Corner Illustration */}
      {botanicalSrc && (
        <img
          src={botanicalSrc}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
        />
      )}
    </>
  );
};

interface LiveFilterPreviewProps {
  filter: FilterDefinition;
  intensity: number;
  stream?: MediaStream | null;
  fallbackFrameUrl?: string | null;
  useSampleImage?: boolean;
  mirror?: boolean;
  highRes?: boolean;
  className?: string;
}

export const LiveFilterPreview: React.FC<LiveFilterPreviewProps> = ({
  filter,
  intensity,
  stream,
  fallbackFrameUrl,
  useSampleImage = false,
  mirror = true,
  highRes = false,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!useSampleImage && videoRef.current && stream) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      void videoRef.current.play().catch(() => {});
    }
  }, [stream, useSampleImage]);

  const cssFilter = buildCssFilterString(filter, intensity);
  const t = Math.max(0, Math.min(1, intensity / 100));
  const softBlur = (filter.optical.softFocusPx * t * (highRes ? 1 : 0.45)).toFixed(2);
  const fullFilter = Number(softBlur) > 0.05 ? `${cssFilter} blur(${softBlur}px)` : cssFilter;

  const showLiveStream = !useSampleImage && Boolean(stream);
  const showRelayFrame = !useSampleImage && !stream && Boolean(fallbackFrameUrl);

  return (
    <div className={`relative overflow-hidden bg-[#1D1B1C] ${className}`}>
      {showLiveStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{ filter: fullFilter }}
          className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
        />
      ) : showRelayFrame ? (
        <img
          src={fallbackFrameUrl!}
          alt={`${filter.name} live preview`}
          style={{ filter: fullFilter }}
          className="w-full h-full object-cover"
        />
      ) : (
        <img
          src={SAMPLE_PORTRAIT_URL}
          alt={`${filter.name} sample preview`}
          referrerPolicy="no-referrer"
          style={{ filter: fullFilter }}
          className="w-full h-full object-cover"
        />
      )}

      <FilterOpticalOverlayLayers filter={filter} intensity={intensity} highRes={highRes} />
    </div>
  );
};
