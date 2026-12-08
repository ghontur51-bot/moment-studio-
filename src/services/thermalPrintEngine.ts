import { ThermalDitheringMode } from '../../shared/types';

export interface ThermalOptimizationOptions {
  paperWidthMm: 58 | 80;
  printDensity: number; // 1..5
  ditheringMode: ThermalDitheringMode;
  thermalContrast: number; // 0.8..1.5
  eventTitle: string;
  weddingDate: string;
  filterName: string;
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Step 1-4 Thermal Pipeline on an ImageData buffer:
 * 1. Grayscale conversion
 * 2. Thermal tonal range adjustment (midtone lift + contrast + density bias)
 * 3. Configurable dithering (Floyd-Steinberg, Atkinson, Ordered Bayer, Threshold)
 */
export function applyThermalDithering(
  imageData: ImageData,
  options: {
    ditheringMode: ThermalDitheringMode;
    printDensity: number;
    thermalContrast: number;
  }
): ImageData {
  const { width, height, data } = imageData;
  const lum = new Float32Array(width * height);

  // Thermal head prints solid black dots best when midtones are slightly lifted
  // and deep shadows don't clump. Density 1..5 adjusts exposure bias.
  const densityBias = (3 - options.printDensity) * 9;
  const contrast = Math.max(0.75, Math.min(1.6, options.thermalContrast));

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const rawGray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Compress darkest floor slightly (12..255) & apply S-curve thermal tonal stretch
    const normalized = rawGray / 255;
    const gammaCorrected = Math.pow(normalized, 0.92);
    const contrasted = (gammaCorrected - 0.5) * contrast + 0.5;
    lum[p] = clamp255(contrasted * 255 + densityBias);
  }

  if (options.ditheringMode === 'threshold') {
    for (let p = 0, i = 0; p < lum.length; p++, i += 4) {
      const bit = lum[p] >= 128 ? 255 : 18;
      data[i] = bit;
      data[i + 1] = bit;
      data[i + 2] = bit;
      data[i + 3] = 255;
    }
    return imageData;
  }

  if (options.ditheringMode === 'ordered-bayer') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const threshold = ((BAYER_4X4[y & 3][x & 3] + 0.5) / 16) * 255;
        const bit = lum[p] >= threshold ? 255 : 18;
        const i = p * 4;
        data[i] = bit;
        data[i + 1] = bit;
        data[i + 2] = bit;
        data[i + 3] = 255;
      }
    }
    return imageData;
  }

  if (options.ditheringMode === 'atkinson') {
    // Atkinson dithering preserves highlight crispness and reduces muddy thermal blacks
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const oldVal = lum[p];
        const newVal = oldVal >= 128 ? 255 : 0;
        const err = (oldVal - newVal) / 8;

        const outBit = newVal === 255 ? 255 : 18;
        const i = p * 4;
        data[i] = outBit;
        data[i + 1] = outBit;
        data[i + 2] = outBit;
        data[i + 3] = 255;

        if (x + 1 < width) lum[p + 1] += err;
        if (x + 2 < width) lum[p + 2] += err;
        if (y + 1 < height) {
          if (x > 0) lum[p + width - 1] += err;
          lum[p + width] += err;
          if (x + 1 < width) lum[p + width + 1] += err;
        }
        if (y + 2 < height) {
          lum[p + width * 2] += err;
        }
      }
    }
    return imageData;
  }

  // Default: Floyd-Steinberg error diffusion
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const oldVal = lum[p];
      const newVal = oldVal >= 128 ? 255 : 0;
      const err = oldVal - newVal;

      const outBit = newVal === 255 ? 255 : 18;
      const i = p * 4;
      data[i] = outBit;
      data[i + 1] = outBit;
      data[i + 2] = outBit;
      data[i + 3] = 255;

      if (x + 1 < width) lum[p + 1] += (err * 7) / 16;
      if (y + 1 < height) {
        if (x > 0) lum[p + width - 1] += (err * 3) / 16;
        lum[p + width] += (err * 5) / 16;
        if (x + 1 < width) lum[p + width + 1] += (err * 1) / 16;
      }
    }
  }
  return imageData;
}

/**
 * Generates an ESC/POS-ready vertical monochrome thermal strip sized accurately to
 * 384px (58mm roll) or 576px (80mm roll), applies thermal tonal curve + dithering
 * strictly to the photo frames while keeping typography razor sharp.
 */
export function generateThermalPrintDataUrl(
  filteredCanvases: HTMLCanvasElement[],
  options: ThermalOptimizationOptions
): string {
  const width = options.paperWidthMm === 58 ? 384 : 576;
  const marginX = options.paperWidthMm === 58 ? 16 : 24;
  const frameW = width - marginX * 2;
  const headerH = options.paperWidthMm === 58 ? 84 : 104;
  const footerH = options.paperWidthMm === 58 ? 78 : 96;
  const frameGap = options.paperWidthMm === 58 ? 14 : 20;

  const frameHeights = filteredCanvases.map((src) =>
    Math.round(frameW * (src.height / Math.max(1, src.width)))
  );
  const framesTotalH =
    frameHeights.reduce((sum, h) => sum + h, 0) +
    Math.max(0, filteredCanvases.length - 1) * frameGap;

  const totalH = headerH + framesTotalH + footerH;

  const strip = document.createElement('canvas');
  strip.width = width;
  strip.height = totalH;
  const ctx = strip.getContext('2d');
  if (!ctx) throw new Error('Thermal canvas context unavailable');

  // Crisp pure white thermal paper base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalH);

  // Header typography (kept razor sharp, un-dithered for thermal text legibility)
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.font = `600 ${options.paperWidthMm === 58 ? 22 : 30}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(options.eventTitle, width / 2, options.paperWidthMm === 58 ? 36 : 46);

  ctx.font = `500 ${options.paperWidthMm === 58 ? 10 : 12}px "JetBrains Mono", monospace`;
  ctx.fillText(options.weddingDate.toUpperCase(), width / 2, options.paperWidthMm === 58 ? 56 : 68);

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX, headerH - 14);
  ctx.lineTo(width - marginX, headerH - 14);
  ctx.stroke();

  // Resize + grayscale + thermal tonal curve + dither each frame individually
  let cursorY = headerH;
  filteredCanvases.forEach((src, idx) => {
    const fh = frameHeights[idx];
    const work = document.createElement('canvas');
    work.width = frameW;
    work.height = fh;
    const wctx = work.getContext('2d');
    if (wctx) {
      wctx.drawImage(src, 0, 0, frameW, fh);
      const imgData = wctx.getImageData(0, 0, frameW, fh);
      applyThermalDithering(imgData, {
        ditheringMode: options.ditheringMode,
        printDensity: options.printDensity,
        thermalContrast: options.thermalContrast,
      });
      wctx.putImageData(imgData, 0, 0);
      ctx.drawImage(work, marginX, cursorY);
    }

    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(marginX, cursorY, frameW, fh);
    cursorY += fh + frameGap;
  });

  // Footer strip signature
  const footerStart = headerH + framesTotalH + (options.paperWidthMm === 58 ? 16 : 20);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, footerStart);
  ctx.lineTo(width - marginX, footerStart);
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.font = `500 ${options.paperWidthMm === 58 ? 10 : 12}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${options.filterName.toUpperCase()}  ·  MOMENT STUDIO`,
    width / 2,
    footerStart + (options.paperWidthMm === 58 ? 26 : 32)
  );
  ctx.font = `400 ${options.paperWidthMm === 58 ? 9 : 11}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${options.paperWidthMm}MM THERMAL (${options.ditheringMode.toUpperCase()})`,
    width / 2,
    footerStart + (options.paperWidthMm === 58 ? 44 : 52)
  );

  return strip.toDataURL('image/png');
}
