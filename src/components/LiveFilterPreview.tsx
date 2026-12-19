import React, { useEffect, useRef } from 'react';
import { FilterDefinition } from '../../shared/types';
import { buildCssFilterString, scaleOverlayRgba } from '../../shared/filters';
import { getBotanicalSvgDataUrl } from '../../shared/botanicals';

export const SAMPLE_PORTRAIT_URL =
  '/src/assets/images/wedding_booth_sample_1796589147997.jpg';

const THUMB_W = 144;
const THUMB_H = 108;
const THUMB_INTERVAL_MS = 135; // ~7.4 fps shared viewport-aware sampler for jitter-free filter browsing

let cachedGrainDataUrl: string | null = null;

function getGrainTextureUrl(): string {
  if (cachedGrainDataUrl) return cachedGrainDataUrl;
  if (typeof document === 'undefined') return 'none';
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return 'none';
  const img = ctx.createImageData(96, 96);
  const d = img.data;
  let seed = 4242;
  for (let i = 0; i < d.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  cachedGrainDataUrl = `url("${c.toDataURL('image/png')}")`;
  return cachedGrainDataUrl;
}

interface ThumbnailTarget {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  mirror: boolean;
  visible: boolean;
}

interface SharedStreamSampler {
  video: HTMLVideoElement;
  scratchNormal: HTMLCanvasElement;
  scratchNormalCtx: CanvasRenderingContext2D | null;
  scratchMirrored: HTMLCanvasElement;
  scratchMirroredCtx: CanvasRenderingContext2D | null;
  targets: Set<ThumbnailTarget>;
  timer: number | null;
  pump: () => void;
}

const streamSamplers = new WeakMap<MediaStream, SharedStreamSampler>();

function drawCoverToScratch(
  video: HTMLVideoElement,
  scratchCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mirror: boolean
) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const srcRatio = vw / Math.max(1, vh);
  const dstRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }
  if (mirror) {
    scratchCtx.save();
    scratchCtx.translate(w, 0);
    scratchCtx.scale(-1, 1);
    scratchCtx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
    scratchCtx.restore();
  } else {
    scratchCtx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  }
}

function subscribeThumbCanvas(
  stream: MediaStream,
  canvas: HTMLCanvasElement,
  mirror: boolean
): () => void {
  let sampler = streamSamplers.get(stream);
  if (!sampler) {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0.001;pointer-events:none;';
    if (typeof document !== 'undefined' && document.body) {
      document.body.appendChild(video);
    }
    video.srcObject = stream;
    void video.play().catch(() => {});

    const scratchNormal = document.createElement('canvas');
    scratchNormal.width = THUMB_W;
    scratchNormal.height = THUMB_H;
    const scratchNormalCtx = scratchNormal.getContext('2d', { alpha: false });

    const scratchMirrored = document.createElement('canvas');
    scratchMirrored.width = THUMB_W;
    scratchMirrored.height = THUMB_H;
    const scratchMirroredCtx = scratchMirrored.getContext('2d', { alpha: false });

    const targets = new Set<ThumbnailTarget>();

    const pump = () => {
      const current = streamSamplers.get(stream);
      if (!current || current.targets.size === 0) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (current.video.readyState < 2) return;

      let needsNormal = false;
      let needsMirrored = false;
      current.targets.forEach((t) => {
        if (!t.visible) return;
        if (t.mirror) needsMirrored = true;
        else needsNormal = true;
      });

      if (!needsNormal && !needsMirrored) return;

      if (needsNormal && current.scratchNormalCtx) {
        drawCoverToScratch(current.video, current.scratchNormalCtx, THUMB_W, THUMB_H, false);
      }
      if (needsMirrored && current.scratchMirroredCtx) {
        drawCoverToScratch(current.video, current.scratchMirroredCtx, THUMB_W, THUMB_H, true);
      }

      current.targets.forEach((t) => {
        if (!t.visible || !t.ctx) return;
        const src = t.mirror ? current.scratchMirrored : current.scratchNormal;
        t.ctx.drawImage(src, 0, 0, THUMB_W, THUMB_H);
      });
    };

    sampler = {
      video,
      scratchNormal,
      scratchNormalCtx,
      scratchMirrored,
      scratchMirroredCtx,
      targets,
      timer: null,
      pump,
    };
    streamSamplers.set(stream, sampler);
  }

  const target: ThumbnailTarget = {
    canvas,
    ctx: canvas.getContext('2d', { alpha: false }),
    mirror,
    visible: true,
  };

  sampler.targets.add(target);

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || entry.boundingClientRect.width === 0) return;
        const wasHidden = !target.visible;
        target.visible = entry.isIntersecting;
        if (wasHidden && entry.isIntersecting) {
          requestAnimationFrame(() => sampler?.pump());
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);
  }

  if (sampler.timer === null && typeof window !== 'undefined') {
    sampler.timer = window.setInterval(sampler.pump, THUMB_INTERVAL_MS);
    requestAnimationFrame(sampler.pump);
  } else {
    requestAnimationFrame(sampler.pump);
  }

  return () => {
    observer?.disconnect();
    const current = streamSamplers.get(stream);
    if (!current) return;
    current.targets.delete(target);
    if (current.targets.size === 0) {
      if (current.timer !== null) {
        clearInterval(current.timer);
        current.timer = null;
      }
      current.video.srcObject = null;
      current.video.remove();
      streamSamplers.delete(stream);
    }
  };
}

interface FilterOpticalOverlayLayersProps {
  filter: FilterDefinition;
  intensity: number;
  highRes?: boolean;
}

/**
 * Shared live DOM optical layers (blackLift matte veil, highlight bloom / backlight,
 * direct-flash separation, pearl bokeh, monochrome film grain, vignette, and
 * botanical corner SVG overlay). High-res stages render full optical stacks; thumbnail cards
 * use a streamlined lightweight representation to eliminate compositor jitter.
 */
export const FilterOpticalOverlayLayers: React.FC<FilterOpticalOverlayLayersProps> = React.memo(
  ({ filter, intensity, highRes = false }) => {
    const t = Math.max(0, Math.min(1, intensity / 100));
    const opt = filter.optical;
    const isColor = filter.category === 'color';
    const overlayColor = scaleOverlayRgba(filter.overlayRgba, intensity, isColor);
    const vignetteAlpha = (opt.vignetteOpacity * t).toFixed(3);
    const blackLiftValue = Math.round(opt.blackLift * t * 255);
    const shadowRgb =
      isColor && filter.colorGrading?.shadowRgb
        ? filter.colorGrading.shadowRgb.map((c) => Math.round((c / 32) * blackLiftValue))
        : [blackLiftValue, blackLiftValue, blackLiftValue];
    const backlight = opt.backlightGlowOpacity * t;
    const flashSpot = opt.flashSpotOpacity * t;
    const bokeh = opt.bokehLightOpacity * t;
    const bloom = opt.highlightBloom * t;
    const grainOpacity = Math.min(0.24, opt.filmGrain * t * 0.95);
    const rawBotOpacity = opt.botanicalOpacity * (0.25 + 0.75 * t);
    const quantizedBotOpacity = highRes
      ? rawBotOpacity
      : Math.round(rawBotOpacity * 20) / 20;
    const botanicalSrc = filter.botanicalVariant
      ? getBotanicalSvgDataUrl(filter.botanicalVariant, quantizedBotOpacity)
      : null;

    if (!highRes) {
      return (
        <>
          {blackLiftValue > 4 && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundColor: `rgba(${shadowRgb[0]}, ${shadowRgb[1]}, ${shadowRgb[2]}, ${(
                  opt.blackLift *
                  t *
                  0.45
                ).toFixed(2)})`,
              }}
            />
          )}

          {overlayColor !== 'transparent' && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ backgroundColor: overlayColor }}
            />
          )}

          {(backlight > 0.08 || Number(vignetteAlpha) > 0.08) && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  backlight > 0.08
                    ? `radial-gradient(ellipse 85% 55% at 50% 6%, rgba(255,255,255,${(
                        backlight * 0.55
                      ).toFixed(2)}) 0%, rgba(14,14,16,${(
                        Number(vignetteAlpha) * 0.85
                      ).toFixed(2)}) 100%)`
                    : `radial-gradient(circle, transparent 42%, rgba(14,14,16,${vignetteAlpha}) 100%)`,
              }}
            />
          )}

          {botanicalSrc && (
            <img
              src={botanicalSrc}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
          )}
        </>
      );
    }

    const screenGradients: string[] = [];
    if (bloom > 0.03) {
      screenGradients.push(
        `radial-gradient(circle at 50% 38%, rgba(255,255,255,${(bloom * 0.28).toFixed(3)}) 0%, rgba(255,255,255,${(bloom * 0.08).toFixed(3)}) 48%, rgba(255,255,255,0) 78%)`
      );
    }
    if (backlight > 0.01) {
      screenGradients.push(
        `radial-gradient(ellipse 90% 60% at 50% 4%, rgba(255,255,255,${backlight.toFixed(3)}) 0%, rgba(248,248,250,${(backlight * 0.34).toFixed(3)}) 45%, rgba(255,255,255,0) 80%)`
      );
    }
    if (flashSpot > 0.01) {
      screenGradients.push(
        `radial-gradient(circle at 50% 42%, rgba(255,255,255,${flashSpot.toFixed(3)}) 0%, rgba(255,255,255,${(flashSpot * 0.22).toFixed(3)}) 52%, rgba(255,255,255,0) 78%)`
      );
    }
    if (bokeh > 0.01) {
      screenGradients.push(
        `radial-gradient(circle at 14% 18%, rgba(255,255,255,${(bokeh * 0.46).toFixed(3)}) 0%, rgba(255,255,255,0) 14%)`,
        `radial-gradient(circle at 84% 15%, rgba(255,255,255,${(bokeh * 0.52).toFixed(3)}) 0%, rgba(255,255,255,0) 16%)`,
        `radial-gradient(circle at 22% 78%, rgba(255,255,255,${(bokeh * 0.34).toFixed(3)}) 0%, rgba(255,255,255,0) 12%)`,
        `radial-gradient(circle at 88% 72%, rgba(255,255,255,${(bokeh * 0.4).toFixed(3)}) 0%, rgba(255,255,255,0) 15%)`
      );
    }

    return (
      <>
        {/* Matte shadow floor lift */}
        {blackLiftValue > 2 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: `rgb(${shadowRgb[0]}, ${shadowRgb[1]}, ${shadowRgb[2]})`,
              mixBlendMode: 'lighten',
            }}
          />
        )}

        {/* Combined Highlight Bloom, Backlight, Direct-Flash & Bokeh Screen Layer (single GPU pass) */}
        {screenGradients.length > 0 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: screenGradients.join(', '),
              mixBlendMode: 'screen',
            }}
          />
        )}

        {/* Neutral Monochrome / Color Atmospheric Haze */}
        {overlayColor !== 'transparent' && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: overlayColor }}
          />
        )}

        {/* Pre-rendered Static Film Grain */}
        {grainOpacity > 0.01 && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: getGrainTextureUrl(),
              backgroundRepeat: 'repeat',
              opacity: grainOpacity * 0.72,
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
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />
        )}
      </>
    );
  }
);

FilterOpticalOverlayLayers.displayName = 'FilterOpticalOverlayLayers';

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

export const LiveFilterPreview: React.FC<LiveFilterPreviewProps> = React.memo(
  ({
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
    const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const showLiveStream = !useSampleImage && Boolean(stream);
    const showRelayFrame = !useSampleImage && !stream && Boolean(fallbackFrameUrl);

    useEffect(() => {
      if (!showLiveStream || !stream) return;

      if (highRes) {
        if (videoRef.current) {
          if (videoRef.current.srcObject !== stream) {
            videoRef.current.srcObject = stream;
          }
          void videoRef.current.play().catch(() => {});
        }
        return;
      }

      const canvas = thumbCanvasRef.current;
      if (!canvas) return;
      return subscribeThumbCanvas(stream, canvas, mirror);
    }, [showLiveStream, stream, highRes, mirror]);

    // Pure color-matrix filter (no live GPU blur pass on preview video/thumbnails)
    const cssFilter = buildCssFilterString(filter, intensity);

    return (
      <div className={`relative overflow-hidden bg-[#1D1B1C] ${className}`}>
        {showLiveStream ? (
          highRes ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ filter: cssFilter }}
              className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
            />
          ) : (
            <canvas
              ref={thumbCanvasRef}
              width={THUMB_W}
              height={THUMB_H}
              style={{ filter: cssFilter }}
              className="w-full h-full object-cover block"
            />
          )
        ) : showRelayFrame ? (
          <img
            src={fallbackFrameUrl!}
            alt={`${filter.name} live preview`}
            decoding="async"
            style={{ filter: cssFilter }}
            className="w-full h-full object-cover"
          />
        ) : (
          <img
            src={SAMPLE_PORTRAIT_URL}
            alt={`${filter.name} sample preview`}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            style={{ filter: cssFilter }}
            className="w-full h-full object-cover"
          />
        )}

        <FilterOpticalOverlayLayers filter={filter} intensity={intensity} highRes={highRes} />
      </div>
    );
  }
);

LiveFilterPreview.displayName = 'LiveFilterPreview';
