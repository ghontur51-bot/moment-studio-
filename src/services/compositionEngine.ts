import {
  AppSettings,
  CapturedPhotoMeta,
  FilterDefinition,
  FilterId,
  LayoutDefinition,
} from '../../shared/types';
import { getLayoutById } from '../../shared/layouts';
import { buildCssFilterString, getFilterById, scaleOverlayRgba } from '../../shared/filters';
import { getBotanicalSvgDataUrl } from '../../shared/botanicals';
import { generateThermalPrintDataUrl } from './thermalPrintEngine';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Applies pixel-level monochrome tonal curve (blackLift, gamma, highlightLift) and
 * organic silver-halide film grain while guaranteeing strictly grayscale RGB values.
 */
async function applyMonochromeCurveAndGrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  filter: FilterDefinition,
  intensityPct: number
): Promise<void> {
  const t = Math.max(0, Math.min(1, intensityPct / 100));
  const opt = filter.optical;
  const blackLift = opt.blackLift * t * 255;
  const highlightLift = opt.highlightLift * t * 65;
  const gamma = 1 + (opt.gamma - 1) * t;
  const grainAmp = opt.filmGrain * t * 52;

  const imgData = ctx.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  const data = imgData.data;

  // Precompute 256-entry luminance lookup table for speed
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    const norm = v / 255;
    let mapped = Math.pow(norm, 1 / Math.max(0.4, gamma));
    if (highlightLift !== 0) {
      mapped += (highlightLift / 255) * Math.pow(norm, 1.8);
    }
    const lifted = blackLift + mapped * (255 - blackLift * 0.92);
    lut[v] = clamp255(lifted);
  }

  let seed = 1337;
  const hasGrain = grainAmp > 0.5;
  const CHUNK_BYTES = 280000;
  for (let start = 0; start < data.length; start += CHUNK_BYTES) {
    const end = Math.min(data.length, start + CHUNK_BYTES);
    for (let i = start; i < end; i += 4) {
      const lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      let val = lut[lum];
      if (hasGrain) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const rnd = ((seed & 0xffff) / 0xffff - 0.5) * 2;
        val = clamp255(val + rnd * grainAmp);
      }
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
    if (end < data.length) {
      await yieldToUi();
    }
  }

  ctx.putImageData(imgData, Math.round(x), Math.round(y));
}

function drawRadialBokehOrbs(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  opacity: number
): void {
  if (opacity <= 0.01) return;
  const orbs = [
    { x: 0.14, y: 0.18, r: 0.12, a: 0.48 },
    { x: 0.84, y: 0.15, r: 0.15, a: 0.55 },
    { x: 0.22, y: 0.78, r: 0.11, a: 0.38 },
    { x: 0.88, y: 0.72, r: 0.14, a: 0.45 },
    { x: 0.74, y: 0.28, r: 0.08, a: 0.42 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const orb of orbs) {
    const cx = dx + dw * orb.x;
    const cy = dy + dh * orb.y;
    const rad = Math.max(dw, dh) * orb.r;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    grad.addColorStop(0, `rgba(255, 255, 255, ${(opacity * orb.a).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(245, 245, 247, ${(opacity * orb.a * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export async function renderFilteredImageOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  filterId: FilterId | string,
  filterIntensity: number,
  preloadedBotanical?: HTMLImageElement | null
): Promise<void> {
  const filter = getFilterById(filterId);
  const filterStr = buildCssFilterString(filter, filterIntensity);
  const t = Math.max(0, Math.min(1, filterIntensity / 100));
  const opt = filter.optical;

  const srcRatio = img.width / img.height;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }

  // 1. Base strictly monochrome draw
  ctx.save();
  ctx.filter = filterStr;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();

  // 2. Soft-focus diffusion & Highlight bloom (via blurred offscreen buffer)
  const bloomStrength = opt.highlightBloom * t;
  const softFocusPx = opt.softFocusPx * t;
  if (bloomStrength > 0.02 || softFocusPx > 0.15) {
    const blurScale = Math.min(0.5, 440 / Math.max(1, dw, dh));
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = Math.max(64, Math.round(dw * blurScale));
    blurCanvas.height = Math.max(64, Math.round(dh * blurScale));
    const bctx = blurCanvas.getContext('2d');
    if (bctx) {
      const blurRadius = Math.max(
        3,
        Math.round((softFocusPx * 4 + bloomStrength * 14) * (blurCanvas.width / 500))
      );
      bctx.filter = `${filterStr} blur(${blurRadius}px)`;
      bctx.drawImage(img, sx, sy, sw, sh, 0, 0, blurCanvas.width, blurCanvas.height);

      if (softFocusPx > 0.15) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.42, softFocusPx * 0.16);
        ctx.drawImage(blurCanvas, dx, dy, dw, dh);
        ctx.restore();
      }
      if (bloomStrength > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.min(0.55, bloomStrength * 0.65);
        ctx.drawImage(blurCanvas, dx, dy, dw, dh);
        ctx.restore();
      }
    }
  }

  // 3. Pixel-level grayscale tonal curve & silver-halide film grain
  await applyMonochromeCurveAndGrain(ctx, dx, dy, dw, dh, filter, filterIntensity);

  // 4. Dramatic Backlight Bloom (Silver Romance / Ivory Veil / Botanical Light)
  const backlight = opt.backlightGlowOpacity * t;
  if (backlight > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bx = dx + dw * 0.5;
    const by = dy + dh * 0.04;
    const brad = Math.hypot(dw, dh) * 0.62;
    const bgrad = ctx.createRadialGradient(bx, by, brad * 0.02, bx, by, brad);
    bgrad.addColorStop(0, `rgba(255, 255, 255, ${backlight.toFixed(3)})`);
    bgrad.addColorStop(0.45, `rgba(248, 248, 250, ${(backlight * 0.45).toFixed(3)})`);
    bgrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bgrad;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.restore();
  }

  // 5. Direct-Flash Subject Separation (Flashback 90s / Hollywood Noir highlight snap)
  const flashSpot = opt.flashSpotOpacity * t;
  if (flashSpot > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const fx = dx + dw * 0.5;
    const fy = dy + dh * 0.42;
    const frad = Math.hypot(dw, dh) * 0.44;
    const fgrad = ctx.createRadialGradient(fx, fy, frad * 0.05, fx, fy, frad);
    fgrad.addColorStop(0, `rgba(255, 255, 255, ${flashSpot.toFixed(3)})`);
    fgrad.addColorStop(0.6, `rgba(255, 255, 255, ${(flashSpot * 0.25).toFixed(3)})`);
    fgrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fgrad;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.restore();
  }

  // 6. Delicate Pearl Bokeh Highlights (Dreamy Love)
  drawRadialBokehOrbs(ctx, dx, dy, dw, dh, opt.bokehLightOpacity * t);

  // 7. Neutral Monochrome Atmospheric Haze / Overlay
  const overlayColor = scaleOverlayRgba(filter.overlayRgba, filterIntensity);
  if (overlayColor !== 'transparent') {
    ctx.save();
    ctx.fillStyle = overlayColor;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.restore();
  }

  // 8. Radial Vignette Falloff
  const vig = opt.vignetteOpacity * t;
  if (vig > 0.01) {
    ctx.save();
    const cx = dx + dw / 2;
    const cy = dy + dh / 2;
    const radius = Math.hypot(dw, dh) * 0.56;
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.34, cx, cy, radius);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(14, 14, 16, ${vig.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.restore();
  }

  // 9. Monochrome Botanical Corner Asset Overlay (if applicable)
  if (filter.botanicalVariant) {
    const botOpacity = opt.botanicalOpacity * (0.25 + 0.75 * t);
    const botImg =
      preloadedBotanical ??
      (await loadImage(getBotanicalSvgDataUrl(filter.botanicalVariant, botOpacity)));
    ctx.save();
    ctx.drawImage(botImg, dx, dy, dw, dh);
    ctx.restore();
  }
}

export async function processFilteredSession(params: {
  photos: CapturedPhotoMeta[];
  filterId: FilterId | string;
  filterIntensity: number;
  settings: AppSettings['layout'];
  printerSettings?: AppSettings['printer'];
}): Promise<{
  finalDataUrl: string;
  thermalPrintDataUrl: string;
  processedFrames: Array<{ photoId: string; dataUrl: string }>;
}> {
  const filter = getFilterById(params.filterId);
  const loadedImages = await Promise.all(params.photos.map((p) => loadImage(p.originalUrl)));

  let preloadedBotanical: HTMLImageElement | null = null;
  if (filter.botanicalVariant) {
    const t = Math.max(0, Math.min(1, params.filterIntensity / 100));
    const botOpacity = filter.optical.botanicalOpacity * (0.25 + 0.75 * t);
    preloadedBotanical = await loadImage(
      getBotanicalSvgDataUrl(filter.botanicalVariant, botOpacity)
    );
  }

  // 1. Render every captured original photograph individually with the exact monochrome preset
  const frameCanvases: HTMLCanvasElement[] = [];
  const processedFrames: Array<{ photoId: string; dataUrl: string }> = [];

  for (let idx = 0; idx < params.photos.length; idx++) {
    const photo = params.photos[idx];
    const img = loadedImages[idx];
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    await renderFilteredImageOnCanvas(
      ctx,
      img,
      0,
      0,
      canvas.width,
      canvas.height,
      filter.id,
      params.filterIntensity,
      preloadedBotanical
    );

    frameCanvases.push(canvas);
    processedFrames.push({
      photoId: photo.id,
      dataUrl: canvas.toDataURL('image/jpeg', 0.94),
    });
    await yieldToUi();
  }

  // 2. Render clean monochrome gallery keepsake sheet
  const count = frameCanvases.length;
  const cols = count <= 1 ? 1 : count === 2 ? 1 : 2;
  const rows = Math.ceil(count / cols);
  const pad = 68;
  const gap = 36;
  const footerH = 148;
  const cellW = cols === 1 ? 1064 : 680;
  const cellH = cols === 1 ? (count === 1 ? 800 : 620) : 510;

  const W = pad * 2 + cols * cellW + (cols - 1) * gap;
  const H = pad + rows * cellH + (rows - 1) * gap + footerH;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = W;
  sheetCanvas.height = H;
  const ctx = sheetCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Calm blush off-white archival border
  ctx.fillStyle = '#FAF5F5';
  ctx.fillRect(0, 0, W, H);

  for (let idx = 0; idx < loadedImages.length; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (cellW + gap);
    const y = pad + row * (cellH + gap);

    await renderFilteredImageOnCanvas(
      ctx,
      loadedImages[idx],
      x,
      y,
      cellW,
      cellH,
      filter.id,
      params.filterIntensity,
      preloadedBotanical
    );

    ctx.strokeStyle = 'rgba(43, 35, 36, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);
    await yieldToUi();
  }

  ctx.fillStyle = '#2B2324';
  ctx.textAlign = 'center';
  ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(params.settings.eventTitle, W / 2, H - 74);

  ctx.fillStyle = '#6B5D5E';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `${params.settings.weddingDate.toUpperCase()}  ·  ${filter.name.toUpperCase()}`,
    W / 2,
    H - 36
  );

  if (params.settings.customLogoDataUrl) {
    try {
      const logoImg = await loadImage(params.settings.customLogoDataUrl);
      const maxH = 54;
      const ratio = logoImg.width / logoImg.height;
      const drawH = maxH;
      const drawW = drawH * ratio;
      ctx.drawImage(logoImg, W - pad - drawW, H - 84, drawW, drawH);
    } catch {
      // Ignore invalid logo
    }
  }

  await yieldToUi();

  // 3. Generate ESC/POS Thermal Print Optimized 1-bit Dithered Monochrome Image
  const thermalPrintDataUrl = generateThermalPrintDataUrl(frameCanvases, {
    paperWidthMm: params.printerSettings?.paperWidthMm ?? 80,
    printDensity: params.printerSettings?.printDensity ?? 3,
    ditheringMode: params.printerSettings?.ditheringMode ?? 'floyd-steinberg',
    thermalContrast: params.printerSettings?.thermalContrast ?? 1.12,
    eventTitle: params.settings.eventTitle,
    weddingDate: params.settings.weddingDate,
    filterName: filter.name,
  });

  return {
    finalDataUrl: sheetCanvas.toDataURL('image/jpeg', 0.95),
    thermalPrintDataUrl,
    processedFrames,
  };
}

function getCanvasFilterString(
  style: LayoutDefinition['filterStyle'],
  intensityPct: number
): string {
  const t = Math.max(0, Math.min(1, intensityPct / 100));
  switch (style) {
    case 'silver-gelatin':
      return `grayscale(1) contrast(${1 + 0.24 * t}) brightness(${1 + 0.02 * t})`;
    default:
      return `grayscale(1) contrast(${1 + 0.1 * t})`;
  }
}

export async function renderProcessedFrameDataUrl(
  photoUrl: string,
  layoutId: LayoutDefinition['id'],
  filterIntensity: number
): Promise<string> {
  const layout = getLayoutById(layoutId);
  const img = await loadImage(photoUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.save();
  ctx.filter = getCanvasFilterString(layout.filterStyle, filterIntensity);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  return canvas.toDataURL('image/jpeg', 0.92);
}
