import { FilterCategory, FilterDefinition, FilterId } from './types';

export const FILTER_CATEGORIES: Array<{
  id: FilterCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'signature',
    label: 'Signature Looks',
    shortLabel: 'Signature',
    description: 'Fine-art monochrome treatments crafted for dramatic light, ivory airiness, and dreamy glow.',
  },
  {
    id: 'monochrome',
    label: 'Monochrome Photography',
    shortLabel: 'Monochrome',
    description: 'Six distinct silver, noir, matte, flash, high-key, and low-key black-and-white emulsions.',
  },
  {
    id: 'botanical',
    label: 'Pinterest Botanical',
    shortLabel: 'Botanical',
    description: 'Delicate monochrome floral illustrations and dappled botanical light framing the corners.',
  },
];

export const CAMERA_FILTERS: FilterDefinition[] = [
  // =========================================================================
  // CATEGORY 1 — SIGNATURE LOOKS (01–03)
  // =========================================================================
  {
    id: 'silver-romance',
    numberLabel: '01',
    name: 'Silver Romance',
    category: 'signature',
    categoryLabel: 'Signature Looks',
    subtitle: 'Backlit Highlight Bloom',
    description:
      'Dramatic backlighting with a luminous upper glow, soft highlight bloom, gentle grain, and deep detailed shadows.',
    cssParams: {
      brightness: 1.05,
      contrast: 1.18,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.05,
      contrast: 1.18,
      blackLift: 0.02,
      highlightLift: 0.11,
      gamma: 0.96,
      highlightBloom: 0.54,
      softFocusPx: 0.7,
      filmGrain: 0.12,
      backlightGlowOpacity: 0.44,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0.12,
      hazeOpacity: 0.06,
      vignetteOpacity: 0.24,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(246, 246, 248, 0.06)',
    vignetteOpacity: 0.24,
  },
  {
    id: 'ivory-veil',
    numberLabel: '02',
    name: 'Ivory Veil',
    category: 'signature',
    categoryLabel: 'Signature Looks',
    subtitle: 'Airy High-Key Monochrome',
    description:
      'Soft luminous whites, gentle atmospheric veil haze, delicate highlight glow, and low-to-medium fine-art contrast.',
    cssParams: {
      brightness: 1.14,
      contrast: 0.88,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.14,
      contrast: 0.88,
      blackLift: 0.11,
      highlightLift: 0.15,
      gamma: 1.18,
      highlightBloom: 0.36,
      softFocusPx: 1.1,
      filmGrain: 0.05,
      backlightGlowOpacity: 0.22,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0.08,
      hazeOpacity: 0.22,
      vignetteOpacity: 0.04,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(250, 250, 252, 0.16)',
    vignetteOpacity: 0.04,
  },
  {
    id: 'dreamy-love',
    numberLabel: '03',
    name: 'Dreamy Love',
    category: 'signature',
    categoryLabel: 'Signature Looks',
    subtitle: 'Ethereal Soft Diffusion',
    description:
      'Dreamy soft focus, diffused pearl highlights, delicate bokeh softness, and silky pastel-inspired tonal transitions in pure monochrome.',
    cssParams: {
      brightness: 1.09,
      contrast: 0.85,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.09,
      contrast: 0.85,
      blackLift: 0.09,
      highlightLift: 0.13,
      gamma: 1.13,
      highlightBloom: 0.58,
      softFocusPx: 2.2,
      filmGrain: 0.06,
      backlightGlowOpacity: 0.26,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0.38,
      hazeOpacity: 0.18,
      vignetteOpacity: 0.08,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(244, 244, 246, 0.13)',
    vignetteOpacity: 0.08,
  },

  // =========================================================================
  // CATEGORY 2 — MONOCHROME PHOTOGRAPHY (04–09)
  // =========================================================================
  {
    id: 'silver-gelatin',
    numberLabel: '04',
    name: 'Silver Gelatin',
    category: 'monochrome',
    categoryLabel: 'Monochrome',
    subtitle: 'Classic Silver Darkroom',
    description:
      'Traditional silver-halide black-and-white emulsion with balanced grayscale transitions and natural facial clarity.',
    cssParams: {
      brightness: 1.02,
      contrast: 1.24,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.02,
      contrast: 1.24,
      blackLift: 0,
      highlightLift: 0.04,
      gamma: 1.0,
      highlightBloom: 0.10,
      softFocusPx: 0,
      filmGrain: 0.10,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0,
      hazeOpacity: 0,
      vignetteOpacity: 0.16,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(255, 255, 255, 0.02)',
    vignetteOpacity: 0.16,
  },
  {
    id: 'hollywood-noir',
    numberLabel: '05',
    name: 'Hollywood Noir',
    category: 'monochrome',
    categoryLabel: 'Monochrome',
    subtitle: 'Dramatic Rich Contrast',
    description:
      'Sculpted cinema shadows, deep obsidian blacks, and luminous facial midtones.',
    cssParams: {
      brightness: 0.94,
      contrast: 1.44,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 0.94,
      contrast: 1.44,
      blackLift: 0,
      highlightLift: 0.09,
      gamma: 0.88,
      highlightBloom: 0.14,
      softFocusPx: 0,
      filmGrain: 0.09,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0.12,
      bokehLightOpacity: 0,
      hazeOpacity: 0,
      vignetteOpacity: 0.42,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(12, 12, 14, 0.06)',
    vignetteOpacity: 0.42,
  },
  {
    id: 'matte-memories',
    numberLabel: '06',
    name: 'Matte Memories',
    category: 'monochrome',
    categoryLabel: 'Monochrome',
    subtitle: 'Lifted Vintage Matte',
    description:
      'Lifted charcoal blacks, faded heirloom contrast, velvety midtones, and subtle analog grain.',
    cssParams: {
      brightness: 1.04,
      contrast: 0.82,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.04,
      contrast: 0.82,
      blackLift: 0.20,
      highlightLift: -0.04,
      gamma: 1.04,
      highlightBloom: 0.08,
      softFocusPx: 0.4,
      filmGrain: 0.16,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0,
      hazeOpacity: 0.14,
      vignetteOpacity: 0.15,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(224, 224, 226, 0.12)',
    vignetteOpacity: 0.15,
  },
  {
    id: 'flashback-90s',
    numberLabel: '07',
    name: 'Flashback 90s',
    category: 'monochrome',
    categoryLabel: 'Monochrome',
    subtitle: 'Direct-Flash Snapshot',
    description:
      'On-camera flash punch with pronounced subject separation, crisp skin detail, and nostalgic 35mm texture.',
    cssParams: {
      brightness: 1.06,
      contrast: 1.32,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.06,
      contrast: 1.32,
      blackLift: 0.02,
      highlightLift: 0.12,
      gamma: 0.95,
      highlightBloom: 0.12,
      softFocusPx: 0,
      filmGrain: 0.19,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0.34,
      bokehLightOpacity: 0,
      hazeOpacity: 0,
      vignetteOpacity: 0.36,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(255, 255, 255, 0.04)',
    vignetteOpacity: 0.36,
  },
  {
    id: 'bridal-glow',
    numberLabel: '08',
    name: 'Bridal Glow',
    category: 'monochrome',
    categoryLabel: 'Monochrome',
    subtitle: 'Bright High-Key Luminous',
    description:
      'Radiant high-key exposure with gentle contrast, glowing highlights, and flattering soft skin luminosity.',
    cssParams: {
      brightness: 1.16,
      contrast: 0.94,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.16,
      contrast: 0.94,
      blackLift: 0.07,
      highlightLift: 0.14,
      gamma: 1.22,
      highlightBloom: 0.34,
      softFocusPx: 0.9,
      filmGrain: 0.04,
      backlightGlowOpacity: 0.14,
      flashSpotOpacity: 0.12,
      bokehLightOpacity: 0,
      hazeOpacity: 0.10,
      vignetteOpacity: 0.05,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(255, 255, 255, 0.10)',
    vignetteOpacity: 0.05,
  },
  {
    id: 'midnight-romance',
    numberLabel: '09',
    name: 'Midnight Romance',
    category: 'monochrome',
    categoryLabel: 'Monochrome',
    subtitle: 'Moody Low-Key Cinema',
    description:
      'Deep evening shadow tones, controlled highlights, and intimate candlelit low-key atmosphere.',
    cssParams: {
      brightness: 0.86,
      contrast: 1.28,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 0.86,
      contrast: 1.28,
      blackLift: 0,
      highlightLift: -0.06,
      gamma: 0.80,
      highlightBloom: 0.18,
      softFocusPx: 0.4,
      filmGrain: 0.11,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0,
      hazeOpacity: 0,
      vignetteOpacity: 0.48,
      botanicalOpacity: 0,
    },
    overlayRgba: 'rgba(14, 14, 16, 0.12)',
    vignetteOpacity: 0.48,
  },

  // =========================================================================
  // CATEGORY 3 — PINTEREST BOTANICAL (10–15)
  // =========================================================================
  {
    id: 'cherry-blossom',
    numberLabel: '10',
    name: 'Cherry Blossom',
    category: 'botanical',
    categoryLabel: 'Botanical',
    subtitle: 'Blossom Branch Frame',
    description:
      'Fine monochrome cherry blossom branches and delicate drifting corner petals over luminous wedding tones.',
    cssParams: {
      brightness: 1.06,
      contrast: 1.06,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.06,
      contrast: 1.06,
      blackLift: 0.04,
      highlightLift: 0.08,
      gamma: 1.08,
      highlightBloom: 0.22,
      softFocusPx: 0.5,
      filmGrain: 0.07,
      backlightGlowOpacity: 0.10,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0,
      hazeOpacity: 0.06,
      vignetteOpacity: 0.12,
      botanicalOpacity: 0.88,
    },
    overlayRgba: 'rgba(248, 248, 250, 0.05)',
    vignetteOpacity: 0.12,
    botanicalVariant: 'cherry-blossom',
  },
  {
    id: 'eucalyptus-dream',
    numberLabel: '11',
    name: 'Eucalyptus Dream',
    category: 'botanical',
    categoryLabel: 'Botanical',
    subtitle: 'Minimalist Leaf Sprigs',
    description:
      'Curved eucalyptus botanical branches framing opposite corners over crisp modern black-and-white tones.',
    cssParams: {
      brightness: 1.05,
      contrast: 1.12,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.05,
      contrast: 1.12,
      blackLift: 0.04,
      highlightLift: 0.05,
      gamma: 1.05,
      highlightBloom: 0.12,
      softFocusPx: 0.2,
      filmGrain: 0.07,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0,
      hazeOpacity: 0.04,
      vignetteOpacity: 0.10,
      botanicalOpacity: 0.88,
    },
    overlayRgba: 'rgba(246, 246, 248, 0.04)',
    vignetteOpacity: 0.10,
    botanicalVariant: 'eucalyptus-dream',
  },
  {
    id: 'wildflower',
    numberLabel: '12',
    name: 'Wildflower',
    category: 'botanical',
    categoryLabel: 'Botanical',
    subtitle: 'Pressed Meadow Sketch',
    description:
      'Pressed-flower wildflower line-art along outer edges paired with soft organic matte monochrome film.',
    cssParams: {
      brightness: 1.04,
      contrast: 0.96,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.04,
      contrast: 0.96,
      blackLift: 0.10,
      highlightLift: 0.02,
      gamma: 1.04,
      highlightBloom: 0.12,
      softFocusPx: 0.4,
      filmGrain: 0.13,
      backlightGlowOpacity: 0,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0,
      hazeOpacity: 0.08,
      vignetteOpacity: 0.16,
      botanicalOpacity: 0.88,
    },
    overlayRgba: 'rgba(234, 234, 236, 0.08)',
    vignetteOpacity: 0.16,
    botanicalVariant: 'wildflower',
  },
  {
    id: 'rose-petal',
    numberLabel: '13',
    name: 'Rose Petal',
    category: 'botanical',
    categoryLabel: 'Botanical',
    subtitle: 'Romantic Floral Corners',
    description:
      'Fine monochrome garden rose illustrations and scattered outer petals with velvety romantic contrast.',
    cssParams: {
      brightness: 1.05,
      contrast: 1.08,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.05,
      contrast: 1.08,
      blackLift: 0.03,
      highlightLift: 0.07,
      gamma: 1.04,
      highlightBloom: 0.30,
      softFocusPx: 0.8,
      filmGrain: 0.08,
      backlightGlowOpacity: 0.12,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0.08,
      hazeOpacity: 0.06,
      vignetteOpacity: 0.18,
      botanicalOpacity: 0.90,
    },
    overlayRgba: 'rgba(245, 245, 247, 0.05)',
    vignetteOpacity: 0.18,
    botanicalVariant: 'rose-petal',
  },
  {
    id: 'babys-breath',
    numberLabel: '14',
    name: "Baby's Breath",
    category: 'botanical',
    categoryLabel: 'Botanical',
    subtitle: 'Airy Gypsophila Spray',
    description:
      'Tiny white blossoms on gossamer stems tucked into the corners over luminous, airy monochrome tones.',
    cssParams: {
      brightness: 1.11,
      contrast: 0.92,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.11,
      contrast: 0.92,
      blackLift: 0.08,
      highlightLift: 0.12,
      gamma: 1.14,
      highlightBloom: 0.32,
      softFocusPx: 0.9,
      filmGrain: 0.05,
      backlightGlowOpacity: 0.18,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0.14,
      hazeOpacity: 0.12,
      vignetteOpacity: 0.06,
      botanicalOpacity: 0.92,
    },
    overlayRgba: 'rgba(252, 252, 254, 0.10)',
    vignetteOpacity: 0.06,
    botanicalVariant: 'babys-breath',
  },
  {
    id: 'botanical-light',
    numberLabel: '15',
    name: 'Botanical Light',
    category: 'botanical',
    categoryLabel: 'Botanical',
    subtitle: 'Leaf Shadow & Sunbeams',
    description:
      'Natural leaf silhouettes casting soft dappled botanical shadows and diffused editorial sunlight across the edges.',
    cssParams: {
      brightness: 1.08,
      contrast: 1.14,
      saturate: 1,
      sepia: 0,
      grayscale: 1,
      hueRotateDeg: 0,
    },
    optical: {
      brightness: 1.08,
      contrast: 1.14,
      blackLift: 0.02,
      highlightLift: 0.10,
      gamma: 1.06,
      highlightBloom: 0.38,
      softFocusPx: 0.6,
      filmGrain: 0.08,
      backlightGlowOpacity: 0.28,
      flashSpotOpacity: 0,
      bokehLightOpacity: 0.10,
      hazeOpacity: 0.06,
      vignetteOpacity: 0.14,
      botanicalOpacity: 0.85,
    },
    overlayRgba: 'rgba(248, 248, 250, 0.06)',
    vignetteOpacity: 0.14,
    botanicalVariant: 'botanical-light',
  },
];

export const DEFAULT_FILTER_ID: FilterId = 'silver-romance';

export const FILTER_MAP: Record<FilterId, FilterDefinition> = CAMERA_FILTERS.reduce(
  (acc, filter) => {
    acc[filter.id] = filter;
    return acc;
  },
  {} as Record<FilterId, FilterDefinition>
);

export function getFilterById(id: FilterId | string | undefined): FilterDefinition {
  if (id && id in FILTER_MAP) {
    return FILTER_MAP[id as FilterId];
  }
  return CAMERA_FILTERS[0];
}

function lerp(base: number, target: number, t: number): number {
  return base + (target - base) * t;
}

/**
 * Strictly monochrome CSS filter string.
 * Grayscale is locked to 1.0 and sepia/hue-rotate are locked to 0 so NO pink/green/purple tint can ever appear.
 * Intensity scales contrast, brightness, and artistic character while preserving pure B&W output.
 */
export function buildCssFilterString(filter: FilterDefinition, intensityPct: number): string {
  const t = Math.max(0, Math.min(1, intensityPct / 100));
  const p = filter.cssParams;
  const brightness = lerp(1, p.brightness, t).toFixed(3);
  const contrast = lerp(1, p.contrast, t).toFixed(3);
  return `grayscale(1) brightness(${brightness}) contrast(${contrast})`;
}

export function scaleOverlayRgba(rgba: string, intensityPct: number): string {
  const t = Math.max(0, Math.min(1, intensityPct / 100));
  const match = /rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/.exec(rgba);
  if (!match) return 'transparent';
  // Enforce strictly neutral monochrome luminance even if an external tint is passed
  const lum = Math.round(
    0.299 * parseInt(match[1], 10) +
      0.587 * parseInt(match[2], 10) +
      0.114 * parseInt(match[3], 10)
  );
  const alpha = (parseFloat(match[4]) * t).toFixed(3);
  return `rgba(${lum}, ${lum}, ${lum}, ${alpha})`;
}
