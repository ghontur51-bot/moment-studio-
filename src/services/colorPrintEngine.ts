import { jsPDF } from 'jspdf';
import {
  AnyFilterId,
  CapturedPhotoMeta,
  ColorAppSettings,
  FilterDefinition,
  PhotoAspectRatio,
} from '../../shared/types';
import {
  buildCssFilterString,
  getAnyFilterById,
  scaleOverlayRgba,
} from '../../shared/filters';
import { getBotanicalSvgDataUrl } from '../../shared/botanicals';
import { generateThermalPrintDataUrl } from './thermalPrintEngine';

const A4_WIDTH_PX = 1754;
const A4_HEIGHT_PX = 2480;
const MAX_PHOTOS_PER_A4_PAGE = 8;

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

export function getTargetAspectRatioValue(
  ratio: PhotoAspectRatio | undefined,
  imgWidth: number,
  imgHeight: number
): number {
  switch (ratio) {
    case '4:3':
      return 4 / 3;
    case '3:2':
      return 3 / 2;
    case '16:9':
      return 16 / 9;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '3:4':
      return 3 / 4;
    case 'original':
    default:
      return Math.max(0.25, imgWidth / Math.max(1, imgHeight));
  }
}

export function computeCropRect(
  srcW: number,
  srcH: number,
  targetRatio: number
): { sx: number; sy: number; sw: number; sh: number } {
  const srcRatio = srcW / Math.max(1, srcH);
  if (Math.abs(srcRatio - targetRatio) < 0.002) {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH };
  }
  if (srcRatio > targetRatio) {
    const sw = srcH * targetRatio;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / targetRatio;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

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

async function applyColorCurveAndGrain(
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
  const cg = filter.colorGrading;
  const blackLift = opt.blackLift * t * 255;
  const highlightLift = opt.highlightLift * t * 55;
  const gamma = 1 + (opt.gamma - 1) * t;
  const grainAmp = opt.filmGrain * t * 38;
  const warmth = (cg?.tempWarmth ?? 0) * t * 28;
  const tint = (cg?.tintMagenta ?? 0) * t * 20;
  const shadowRgb = cg?.shadowRgb ?? [blackLift, blackLift, blackLift];
  const shadowFloorR = (shadowRgb[0] / 32) * blackLift;
  const shadowFloorG = (shadowRgb[1] / 32) * blackLift;
  const shadowFloorB = (shadowRgb[2] / 32) * blackLift;

  const imgData = ctx.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  const data = imgData.data;

  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    const norm = v / 255;
    let mapped = Math.pow(norm, 1 / Math.max(0.4, gamma));
    if (highlightLift !== 0) {
      mapped += (highlightLift / 255) * Math.pow(norm, 1.8);
    }
    lut[v] = clamp255(mapped * 255);
  }

  let seed = 2026;
  const hasBlackLift = blackLift > 0.5;
  const hasGrain = grainAmp > 0.5;
  const warmthShiftR = warmth + tint * 0.45;
  const tintShiftG = tint * 0.55;
  const warmthShiftB = warmth * 0.85 - tint * 0.35;
  const scaleR = (255 - shadowFloorR * 0.92) / 255;
  const scaleG = (255 - shadowFloorG * 0.92) / 255;
  const scaleB = (255 - shadowFloorB * 0.92) / 255;

  const CHUNK_BYTES = 280000;
  for (let start = 0; start < data.length; start += CHUNK_BYTES) {
    const end = Math.min(data.length, start + CHUNK_BYTES);
    for (let i = start; i < end; i += 4) {
      let r = lut[data[i]] + warmthShiftR;
      let g = lut[data[i + 1]] - tintShiftG;
      let b = lut[data[i + 2]] - warmthShiftB;

      if (hasBlackLift) {
        r = shadowFloorR + r * scaleR;
        g = shadowFloorG + g * scaleG;
        b = shadowFloorB + b * scaleB;
      }

      if (hasGrain) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const rnd = ((seed & 0xffff) / 0xffff - 0.5) * 2 * grainAmp;
        r += rnd;
        g += rnd;
        b += rnd;
      }

      data[i] = clamp255(r);
      data[i + 1] = clamp255(g);
      data[i + 2] = clamp255(b);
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

export async function renderColorBoothFrameOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  filterId: AnyFilterId,
  filterIntensity: number,
  aspectRatio: PhotoAspectRatio,
  preloadedBotanical?: HTMLImageElement | null
): Promise<void> {
  const filter = getAnyFilterById(filterId);
  const isColor = filter.category === 'color';
  const filterStr = buildCssFilterString(filter, filterIntensity);
  const t = Math.max(0, Math.min(1, filterIntensity / 100));
  const opt = filter.optical;

  const targetRatio = getTargetAspectRatioValue(aspectRatio, img.width, img.height);
  const { sx, sy, sw, sh } = computeCropRect(img.width, img.height, targetRatio);

  ctx.save();
  ctx.filter = filterStr;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();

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

  if (isColor) {
    await applyColorCurveAndGrain(ctx, dx, dy, dw, dh, filter, filterIntensity);
  } else {
    await applyMonochromeCurveAndGrain(ctx, dx, dy, dw, dh, filter, filterIntensity);
  }

  const backlight = opt.backlightGlowOpacity * t;
  if (backlight > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bx = dx + dw * 0.5;
    const by = dy + dh * 0.04;
    const brad = Math.hypot(dw, dh) * 0.62;
    const bgrad = ctx.createRadialGradient(bx, by, brad * 0.02, bx, by, brad);
    bgrad.addColorStop(
      0,
      isColor ? `rgba(255, 245, 224, ${backlight.toFixed(3)})` : `rgba(255, 255, 255, ${backlight.toFixed(3)})`
    );
    bgrad.addColorStop(
      0.45,
      isColor
        ? `rgba(255, 236, 206, ${(backlight * 0.45).toFixed(3)})`
        : `rgba(248, 248, 250, ${(backlight * 0.45).toFixed(3)})`
    );
    bgrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = bgrad;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.restore();
  }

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

  drawRadialBokehOrbs(ctx, dx, dy, dw, dh, opt.bokehLightOpacity * t);

  const overlayColor = scaleOverlayRgba(filter.overlayRgba, filterIntensity, isColor);
  if (overlayColor !== 'transparent') {
    ctx.save();
    ctx.fillStyle = overlayColor;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.restore();
  }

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

function drawFittedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxW: number,
  baseFontSize: number,
  fontTemplate: (size: number) => string,
  color: string
): void {
  let size = baseFontSize;
  ctx.font = fontTemplate(size);
  while (size > 11 && ctx.measureText(text).width > maxW) {
    size -= 1;
    ctx.font = fontTemplate(size);
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, cx, y);
}

/**
 * Renders one A4 portrait sheet (1754x2480 px = 210x297mm proportion):
 * - Grid rule: 1..3 total session photos -> 1 column x needed rows;
 *              4+ total session photos (3+) -> 2 columns x needed rows.
 * - Every individual photo is rotated 90 degrees clockwise inside its aspect-matched slot.
 * - Directly beneath EVERY single photo:
 *   Line 1: Event / Couple Title ("Cormorant Garamond", 600, #2B2324)
 *   Line 2: WEDDING DATE  ·  FILTER NAME ("JetBrains Mono", 500, uppercase, #6B5D5E)
 */
async function renderA4SheetPage(params: {
  pageFrames: HTMLCanvasElement[];
  totalSessionCount: number;
  eventTitle: string;
  weddingDate: string;
  filterName: string;
  customLogoImg: HTMLImageElement | null;
}): Promise<HTMLCanvasElement> {
  const { pageFrames, totalSessionCount, eventTitle, weddingDate, filterName, customLogoImg } =
    params;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = A4_WIDTH_PX;
  sheetCanvas.height = A4_HEIGHT_PX;
  const ctx = sheetCanvas.getContext('2d');
  if (!ctx) throw new Error('A4 Canvas context unavailable');

  // Matching reference background paper (#FAF5F5)
  ctx.fillStyle = '#FAF5F5';
  ctx.fillRect(0, 0, A4_WIDTH_PX, A4_HEIGHT_PX);

  const cols = totalSessionCount <= 3 ? 1 : 2;
  const rows = Math.max(1, Math.ceil(pageFrames.length / cols));

  // Divide the entire A4 sheet into exact equal boxes so every photo gets identical space
  const boxW = A4_WIDTH_PX / cols;
  const boxH = A4_HEIGHT_PX / rows;

  // Symmetric minimum whitespace padding inside every box (left >= caption clearance)
  const padX = cols === 1 ? 150 : rows <= 2 ? 112 : rows === 3 ? 104 : 96;
  const padY = rows === 1 ? 130 : rows === 2 ? 90 : rows === 3 ? 64 : 50;

  const captionBandW = rows === 1 ? 96 : rows === 2 ? 84 : rows === 3 ? 74 : 66;
  const titleFontSize = rows === 1 ? 42 : rows === 2 ? 34 : rows === 3 ? 28 : 24;
  const metaFontSize = rows === 1 ? 18 : rows === 2 ? 15 : rows === 3 ? 13 : 11;

  const maxPhotoW = Math.max(80, boxW - padX * 2);
  const maxPhotoH = Math.max(80, boxH - padY * 2);

  for (let idx = 0; idx < pageFrames.length; idx++) {
    const frame = pageFrames[idx];
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    const boxLeft = col * boxW;
    const boxTop = row * boxH;

    // Since each photo is rotated 90 degrees, its printed aspect ratio on the A4 sheet is height / width
    const rotatedAspect = frame.height / Math.max(1, frame.width);

    let slotW = maxPhotoW;
    let slotH = slotW / rotatedAspect;
    if (slotH > maxPhotoH) {
      slotH = maxPhotoH;
      slotW = slotH * rotatedAspect;
    }

    // Center each photograph strictly at the geometric center of its equal box
    const slotX = boxLeft + (boxW - slotW) / 2;
    const slotY = boxTop + (boxH - slotH) / 2;

    // Draw the photo rotated cleanly 90 degrees clockwise inside (slotX, slotY, slotW, slotH)
    ctx.save();
    ctx.beginPath();
    ctx.rect(slotX, slotY, slotW, slotH);
    ctx.clip();

    const cx = slotX + slotW / 2;
    const cy = slotY + slotH / 2;
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 2);
    // After 90 deg rotation, frame width maps along vertical axis (slotH) and height along horizontal axis (slotW)
    ctx.drawImage(frame, -slotH / 2, -slotW / 2, slotH, slotW);
    ctx.restore();

    // Subtle hairline border matching composition reference
    ctx.strokeStyle = 'rgba(43, 35, 36, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(slotX, slotY, slotW, slotH);

    // Per-photo caption rotated 90° directly along the photo's bottom edge (left side inside the symmetric box padding)
    const textMaxW = Math.max(60, slotH * 0.94);

    ctx.save();
    ctx.translate(slotX, cy);
    ctx.rotate(Math.PI / 2);

    const titleLocalY = Math.round(captionBandW * 0.52);
    const metaLocalY = Math.round(captionBandW * 0.87);

    drawFittedCenteredText(
      ctx,
      eventTitle || 'Moment Studio',
      0,
      titleLocalY,
      textMaxW,
      titleFontSize,
      (s) => `600 ${s}px "Cormorant Garamond", Georgia, serif`,
      '#2B2324'
    );

    const metaLine = `${(weddingDate || '').toUpperCase()}  ·  ${filterName.toUpperCase()}`;
    drawFittedCenteredText(
      ctx,
      metaLine,
      0,
      metaLocalY,
      textMaxW,
      metaFontSize,
      (s) => `500 ${s}px "JetBrains Mono", monospace`,
      '#6B5D5E'
    );

    ctx.restore();
  }

  // Draw minimum clean straight divider lines strictly along the equal box boundaries:
  // 4 photos (2x2) -> 2 lines (1 vertical + 1 horizontal bisecting the sheet);
  // 8 photos (2x4) -> 4 lines (1 vertical + 3 horizontal).
  if (cols > 1 || rows > 1) {
    const lineInset = 44;

    ctx.save();
    ctx.strokeStyle = 'rgba(74, 52, 54, 0.30)';
    ctx.lineWidth = 2;

    for (let c = 1; c < cols; c++) {
      const xCut = Math.round(c * boxW) + 0.5;
      ctx.beginPath();
      ctx.moveTo(xCut, lineInset);
      ctx.lineTo(xCut, A4_HEIGHT_PX - lineInset);
      ctx.stroke();
    }

    for (let r = 1; r < rows; r++) {
      const yCut = Math.round(r * boxH) + 0.5;
      ctx.beginPath();
      ctx.moveTo(lineInset, yCut);
      ctx.lineTo(A4_WIDTH_PX - lineInset, yCut);
      ctx.stroke();
    }

    ctx.restore();
  }

  if (customLogoImg) {
    const maxH = 38;
    const ratio = customLogoImg.width / Math.max(1, customLogoImg.height);
    const drawW = maxH * ratio;
    ctx.drawImage(
      customLogoImg,
      A4_WIDTH_PX - 56 - drawW,
      A4_HEIGHT_PX - 52,
      drawW,
      maxH
    );
  }

  return sheetCanvas;
}

export async function processColorBoothSession(params: {
  photos: CapturedPhotoMeta[];
  filterId: AnyFilterId;
  filterIntensity: number;
  aspectRatio: PhotoAspectRatio;
  settings: ColorAppSettings['layout'];
  printerSettings?: ColorAppSettings['printer'];
}): Promise<{
  finalDataUrl: string;
  thermalPrintDataUrl: string;
  printPdfDataUrl: string;
  processedFrames: Array<{ photoId: string; dataUrl: string }>;
}> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => setTimeout(resolve, 400)),
      ]);
    } catch {
      // Proceed cleanly if font API unavailable
    }
  }

  const filter = getAnyFilterById(params.filterId);
  const loadedImages = await Promise.all(params.photos.map((p) => loadImage(p.originalUrl)));

  let preloadedBotanical: HTMLImageElement | null = null;
  if (filter.botanicalVariant) {
    const t = Math.max(0, Math.min(1, params.filterIntensity / 100));
    const botOpacity = filter.optical.botanicalOpacity * (0.25 + 0.75 * t);
    preloadedBotanical = await loadImage(
      getBotanicalSvgDataUrl(filter.botanicalVariant, botOpacity)
    );
  }

  let customLogoImg: HTMLImageElement | null = null;
  if (params.settings.customLogoDataUrl) {
    try {
      customLogoImg = await loadImage(params.settings.customLogoDataUrl);
    } catch {
      customLogoImg = null;
    }
  }

  // 1. Render every captured photo individually (cropped to selected ratio + selected color/B&W filter)
  const frameCanvases: HTMLCanvasElement[] = [];
  const processedFrames: Array<{ photoId: string; dataUrl: string }> = [];

  for (let idx = 0; idx < params.photos.length; idx++) {
    const photo = params.photos[idx];
    const img = loadedImages[idx];
    const targetRatio = getTargetAspectRatioValue(params.aspectRatio, img.width, img.height);
    const { sw, sh } = computeCropRect(img.width, img.height, targetRatio);

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(240, Math.round(sw));
    canvas.height = Math.max(240, Math.round(sh));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    await renderColorBoothFrameOnCanvas(
      ctx,
      img,
      0,
      0,
      canvas.width,
      canvas.height,
      filter.id,
      params.filterIntensity,
      params.aspectRatio,
      preloadedBotanical
    );

    frameCanvases.push(canvas);
    processedFrames.push({
      photoId: photo.id,
      dataUrl: canvas.toDataURL('image/jpeg', 0.94),
    });
    await yieldToUi();
  }

  // 2. Render A4 Sheet pages (each photo rotated 90 deg, 1 col for 1-3 photos, 2 cols for 4+ photos, per-photo footer)
  const pageCanvases: HTMLCanvasElement[] = [];
  for (let start = 0; start < frameCanvases.length; start += MAX_PHOTOS_PER_A4_PAGE) {
    const slice = frameCanvases.slice(start, start + MAX_PHOTOS_PER_A4_PAGE);
    const pageCanvas = await renderA4SheetPage({
      pageFrames: slice,
      totalSessionCount: frameCanvases.length,
      eventTitle: params.settings.eventTitle,
      weddingDate: params.settings.weddingDate,
      filterName: filter.name,
      customLogoImg,
    });
    pageCanvases.push(pageCanvas);
    await yieldToUi();
  }

  if (pageCanvases.length === 0) {
    const emptyPage = await renderA4SheetPage({
      pageFrames: [],
      totalSessionCount: 1,
      eventTitle: params.settings.eventTitle,
      weddingDate: params.settings.weddingDate,
      filterName: filter.name,
      customLogoImg,
    });
    pageCanvases.push(emptyPage);
  }

  const finalDataUrl = pageCanvases[0].toDataURL('image/jpeg', 0.95);
  await yieldToUi();

  // 3. Build multi-page A4 PDF (210mm x 297mm)
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  for (let idx = 0; idx < pageCanvases.length; idx++) {
    const canvas = pageCanvases[idx];
    if (idx > 0) {
      pdf.addPage('a4', 'portrait');
    }
    const pageJpeg = canvas.toDataURL('image/jpeg', 0.95);
    pdf.addImage(pageJpeg, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    await yieldToUi();
  }

  const pdfBase64 = pdf.output('datauristring');
  const cleanPdfDataUrl = pdfBase64.startsWith('data:application/pdf')
    ? `data:application/pdf;base64,${pdfBase64.split(',')[1]}`
    : pdfBase64;

  await yieldToUi();

  // 4. Optional thermal backup strip (kept for compatibility with existing printer pipeline)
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
    finalDataUrl,
    thermalPrintDataUrl,
    printPdfDataUrl: cleanPdfDataUrl,
    processedFrames,
  };
}

/**
 * Triggers native browser A4 printing via a hidden iframe (no window.open / popup blockers).
 */
export function printA4SheetInIframe(assetUrl: string, title = 'Moment Studio A4 Print'): void {
  if (typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
    }, 1500);
  };

  if (assetUrl.toLowerCase().includes('.pdf') || assetUrl.startsWith('data:application/pdf')) {
    iframe.src = assetUrl;
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        cleanup();
      }
    };
    return;
  }

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
  <head>
    <title>${title.replace(/</g, '&lt;')}</title>
    <style>
      @page { size: A4 portrait; margin: 0; }
      html, body { margin: 0; padding: 0; width: 210mm; height: 297mm; background: #FAF5F5; display: flex; align-items: center; justify-content: center; }
      img { width: 210mm; height: 297mm; object-fit: contain; display: block; }
    </style>
  </head>
  <body>
    <img src="${assetUrl}" alt="A4 Print Sheet" />
  </body>
</html>`);
  doc.close();

  const img = doc.querySelector('img');
  const trigger = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };
  if (img && !img.complete) {
    img.onload = trigger;
    img.onerror = trigger;
  } else {
    setTimeout(trigger, 120);
  }
}
