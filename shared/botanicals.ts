import { BotanicalVariant } from './types';

function blossomHead(cx: number, cy: number, scale = 1, rotDeg = 0): string {
  const petals = [0, 72, 144, 216, 288]
    .map(
      (deg) => `
      <g transform="rotate(${deg})">
        <path d="M 0,-3 C -9,-10 -12,-24 0,-29 C 12,-24 9,-10 0,-3 Z"
              fill="rgba(255,255,255,0.88)" stroke="#141414" stroke-width="1.35" stroke-linejoin="round"/>
        <path d="M 0,-7 L 0,-18" stroke="#141414" stroke-width="0.7" opacity="0.55"/>
      </g>`
    )
    .join('');
  const stamens = [18, 54, 90, 126, 162, 198, 234, 270, 306, 342]
    .map(
      (deg) =>
        `<line x1="0" y1="0" x2="${(Math.cos((deg * Math.PI) / 180) * 8).toFixed(1)}" y2="${(
          Math.sin((deg * Math.PI) / 180) * 8
        ).toFixed(1)}" stroke="#141414" stroke-width="0.75"/>
         <circle cx="${(Math.cos((deg * Math.PI) / 180) * 8.5).toFixed(1)}" cy="${(
          Math.sin((deg * Math.PI) / 180) * 8.5
        ).toFixed(1)}" r="1.15" fill="#141414"/>`
    )
    .join('');

  return `
    <g transform="translate(${cx},${cy}) rotate(${rotDeg}) scale(${scale})">
      ${petals}
      <circle cx="0" cy="0" r="3.4" fill="#141414" opacity="0.22"/>
      ${stamens}
      <circle cx="0" cy="0" r="2.2" fill="#FFFFFF" stroke="#141414" stroke-width="1"/>
    </g>`;
}

function eucalyptusLeaf(cx: number, cy: number, angleDeg: number, scale = 1): string {
  return `
    <g transform="translate(${cx},${cy}) rotate(${angleDeg}) scale(${scale})">
      <path d="M 0,0 C -11,-12 -13,-31 0,-42 C 13,-31 11,-12 0,0 Z"
            fill="rgba(255,255,255,0.74)" stroke="#141414" stroke-width="1.45" stroke-linejoin="round"/>
      <path d="M 0,-2 L 0,-36" stroke="#141414" stroke-width="0.9" opacity="0.7"/>
      <path d="M 0,-12 L -5,-19 M 0,-22 L 5,-28 M 0,-28 L -4,-33" stroke="#141414" stroke-width="0.6" opacity="0.45"/>
    </g>`;
}

function gardenRose(cx: number, cy: number, scale = 1, rotDeg = 0): string {
  return `
    <g transform="translate(${cx},${cy}) rotate(${rotDeg}) scale(${scale})">
      <path d="M -20,-6 C -26,-22 -8,-30 6,-24 C 24,-22 28,2 18,16 C 8,28 -14,28 -22,14 C -28,4 -24,-2 -20,-6 Z"
            fill="rgba(255,255,255,0.88)" stroke="#141414" stroke-width="1.5"/>
      <path d="M -14,-2 C -16,-14 -2,-20 8,-14 C 18,-10 18,6 8,14 C -2,20 -14,14 -14,-2 Z"
            fill="rgba(246,246,246,0.92)" stroke="#141414" stroke-width="1.35"/>
      <path d="M -8,-1 C -8,-9 2,-12 8,-7 C 13,-2 11,7 3,9 C -4,11 -9,5 -8,-1 Z"
            fill="rgba(255,255,255,0.96)" stroke="#141414" stroke-width="1.2"/>
      <path d="M -3,0 C -3,-4 3,-5 5,-2 C 6,2 1,5 -2,3" fill="none" stroke="#141414" stroke-width="1.15" stroke-linecap="round"/>
    </g>`;
}

function tinyFloret(cx: number, cy: number, r = 4.2): string {
  return `
    <g transform="translate(${cx},${cy})">
      <circle cx="0" cy="${-r * 0.72}" r="${r * 0.55}" fill="#FFFFFF" stroke="#181818" stroke-width="0.85"/>
      <circle cx="${r * 0.7}" cy="${-r * 0.2}" r="${r * 0.55}" fill="#FFFFFF" stroke="#181818" stroke-width="0.85"/>
      <circle cx="${r * 0.44}" cy="${r * 0.62}" r="${r * 0.55}" fill="#FFFFFF" stroke="#181818" stroke-width="0.85"/>
      <circle cx="${-r * 0.44}" cy="${r * 0.62}" r="${r * 0.55}" fill="#FFFFFF" stroke="#181818" stroke-width="0.85"/>
      <circle cx="${-r * 0.7}" cy="${-r * 0.2}" r="${r * 0.55}" fill="#FFFFFF" stroke="#181818" stroke-width="0.85"/>
      <circle cx="0" cy="0" r="${r * 0.36}" fill="#181818" opacity="0.65"/>
    </g>`;
}

function daisyWildflower(cx: number, cy: number, scale = 1, rotDeg = 0): string {
  const petals = Array.from({ length: 10 }, (_, idx) => idx * 36)
    .map(
      (deg) =>
        `<ellipse cx="0" cy="-14" rx="3.1" ry="8.8" transform="rotate(${deg})" fill="rgba(255,255,255,0.88)" stroke="#141414" stroke-width="1.1"/>`
    )
    .join('');
  return `
    <g transform="translate(${cx},${cy}) rotate(${rotDeg}) scale(${scale})">
      ${petals}
      <circle cx="0" cy="0" r="5" fill="#EBEBEB" stroke="#141414" stroke-width="1.25"/>
      <circle cx="-1.5" cy="-1.2" r="0.9" fill="#141414"/>
      <circle cx="1.6" cy="1.1" r="0.9" fill="#141414"/>
      <circle cx="0.2" cy="1.9" r="0.8" fill="#141414"/>
    </g>`;
}

function renderCherryBlossom(): string {
  return `
    <!-- Top-left delicate cherry blossom branch (strictly corner-tucked) -->
    <g>
      <path d="M -12,92 C 48,74 108,58 188,24 M 72,68 C 98,94 128,116 168,128 M 114,54 C 134,34 166,18 206,-8"
            fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M -12,92 C 48,74 108,58 188,24 M 72,68 C 98,94 128,116 168,128 M 114,54 C 134,34 166,18 206,-8"
            fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round"/>
      ${blossomHead(54, 72, 1.05, 14)}
      ${blossomHead(128, 48, 0.9, -18)}
      ${blossomHead(166, 118, 0.78, 32)}
      ${blossomHead(184, 24, 0.72, 8)}
      <!-- Buds & drifting corner petals -->
      <ellipse cx="102" cy="108" rx="5" ry="9" transform="rotate(-35 102 108)" fill="#FFFFFF" stroke="#141414" stroke-width="1.2"/>
      <path d="M 224,62 C 218,54 224,44 232,48 C 236,54 230,62 224,62 Z" fill="rgba(255,255,255,0.85)" stroke="#141414" stroke-width="1.1"/>
      <path d="M 62,146 C 54,142 54,132 62,130 C 68,134 68,144 62,146 Z" fill="rgba(255,255,255,0.85)" stroke="#141414" stroke-width="1.1"/>
    </g>

    <!-- Bottom-right mirrored cherry blossom branch -->
    <g transform="translate(1000,750) rotate(180)">
      <path d="M -12,96 C 52,78 112,56 196,20 M 82,66 C 112,98 142,118 182,130"
            fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M -12,96 C 52,78 112,56 196,20 M 82,66 C 112,98 142,118 182,130"
            fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round"/>
      ${blossomHead(58, 74, 1.08, -12)}
      ${blossomHead(136, 48, 0.92, 22)}
      ${blossomHead(174, 120, 0.76, -24)}
      <path d="M 218,74 C 212,66 218,56 226,60 C 230,66 224,74 218,74 Z" fill="rgba(255,255,255,0.85)" stroke="#141414" stroke-width="1.1"/>
    </g>
  `;
}

function renderEucalyptusDream(): string {
  return `
    <!-- Top-right arched eucalyptus sprig -->
    <g>
      <path d="M 1012,118 C 942,108 874,78 812,18" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M 1012,118 C 942,108 874,78 812,18" fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M 946,104 C 958,136 968,166 962,202" fill="none" stroke="#141414" stroke-width="1.4" stroke-linecap="round"/>
      ${eucalyptusLeaf(974, 108, -32, 0.95)}
      ${eucalyptusLeaf(936, 98, -142, 0.9)}
      ${eucalyptusLeaf(902, 82, -28, 0.88)}
      ${eucalyptusLeaf(868, 62, -134, 0.85)}
      ${eucalyptusLeaf(838, 38, -22, 0.78)}
      ${eucalyptusLeaf(812, 18, -58, 0.68)}
      ${eucalyptusLeaf(958, 146, 132, 0.84)}
      ${eucalyptusLeaf(962, 188, -155, 0.74)}
    </g>

    <!-- Bottom-left arched eucalyptus sprig -->
    <g transform="translate(1000,750) rotate(180)">
      <path d="M 1012,122 C 940,112 872,82 808,20" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M 1012,122 C 940,112 872,82 808,20" fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M 948,108 C 958,142 968,172 960,208" fill="none" stroke="#141414" stroke-width="1.4" stroke-linecap="round"/>
      ${eucalyptusLeaf(976, 112, -30, 0.96)}
      ${eucalyptusLeaf(938, 102, -140, 0.9)}
      ${eucalyptusLeaf(904, 84, -25, 0.88)}
      ${eucalyptusLeaf(868, 64, -136, 0.84)}
      ${eucalyptusLeaf(836, 38, -24, 0.78)}
      ${eucalyptusLeaf(808, 20, -56, 0.68)}
      ${eucalyptusLeaf(958, 152, 134, 0.82)}
      ${eucalyptusLeaf(960, 194, -156, 0.72)}
    </g>
  `;
}

function renderWildflower(): string {
  return `
    <!-- Bottom-left pressed meadow wildflowers -->
    <g>
      <path d="M 38,760 C 42,690 54,638 82,582 M 64,760 C 82,704 108,656 144,618 M 24,760 C 20,710 26,652 38,610"
            fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M 38,760 C 42,690 54,638 82,582 M 64,760 C 82,704 108,656 144,618 M 24,760 C 20,710 26,652 38,610"
            fill="none" stroke="#141414" stroke-width="1.5" stroke-linecap="round"/>
      ${daisyWildflower(84, 580, 0.92, -10)}
      ${daisyWildflower(144, 620, 0.76, 18)}
      <!-- Meadow grass & seed stalks -->
      <path d="M 46,668 C 30,654 22,642 18,628 M 52,646 C 70,636 82,626 92,614 M 96,684 C 118,678 134,672 150,664"
            fill="none" stroke="#141414" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="38" cy="604" rx="4.5" ry="9" fill="#FFFFFF" stroke="#141414" stroke-width="1.15"/>
      <circle cx="152" cy="662" r="3.2" fill="#FFFFFF" stroke="#141414" stroke-width="1.1"/>
      <circle cx="164" cy="672" r="2.6" fill="#FFFFFF" stroke="#141414" stroke-width="1.1"/>
      <circle cx="18" cy="626" r="2.8" fill="#FFFFFF" stroke="#141414" stroke-width="1.1"/>
    </g>

    <!-- Top-right pressed meadow wildflowers -->
    <g transform="translate(1000,750) rotate(180)">
      <path d="M 42,760 C 48,690 62,640 90,584 M 72,760 C 92,706 116,662 152,628"
            fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M 42,760 C 48,690 62,640 90,584 M 72,760 C 92,706 116,662 152,628"
            fill="none" stroke="#141414" stroke-width="1.5" stroke-linecap="round"/>
      ${daisyWildflower(90, 582, 0.88, 12)}
      ${daisyWildflower(152, 628, 0.72, -16)}
      <path d="M 52,664 C 34,650 24,638 20,624 M 102,684 C 122,678 138,672 154,664"
            fill="none" stroke="#141414" stroke-width="1.2" stroke-linecap="round"/>
      <circle cx="156" cy="662" r="3" fill="#FFFFFF" stroke="#141414" stroke-width="1.1"/>
    </g>
  `;
}

function renderRosePetal(): string {
  return `
    <!-- Top-left corner roses & leaves -->
    <g>
      <path d="M 10,82 C 32,74 58,64 88,48 M 42,70 C 56,94 68,112 88,128"
            fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="4" stroke-linecap="round"/>
      <path d="M 10,82 C 32,74 58,64 88,48 M 42,70 C 56,94 68,112 88,128"
            fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round"/>
      ${eucalyptusLeaf(98, 52, 42, 0.82)}
      ${eucalyptusLeaf(32, 114, 155, 0.8)}
      ${gardenRose(52, 56, 1.08, -12)}
      ${gardenRose(104, 34, 0.72, 22)}
      ${gardenRose(38, 104, 0.68, -28)}
    </g>

    <!-- Bottom-right corner roses & scattered petals -->
    <g>
      <path d="M 990,668 C 966,676 942,688 912,704 M 956,680 C 942,656 928,638 908,622"
            fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="4" stroke-linecap="round"/>
      <path d="M 990,668 C 966,676 942,688 912,704 M 956,680 C 942,656 928,638 908,622"
            fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round"/>
      ${eucalyptusLeaf(904, 698, -138, 0.85)}
      ${eucalyptusLeaf(968, 636, -24, 0.82)}
      ${gardenRose(946, 694, 1.12, 18)}
      ${gardenRose(894, 714, 0.74, -20)}
      ${gardenRose(960, 644, 0.70, 30)}
      <!-- Scattered loose monochrome petals along outer bottom/top edge -->
      <path d="M 818,722 C 810,710 822,700 832,708 C 836,716 826,724 818,722 Z" fill="rgba(255,255,255,0.88)" stroke="#141414" stroke-width="1.2"/>
      <path d="M 756,730 C 750,720 762,714 768,722 C 772,728 762,734 756,730 Z" fill="rgba(255,255,255,0.86)" stroke="#141414" stroke-width="1.15"/>
      <path d="M 164,28 C 158,18 170,12 176,20 C 180,26 170,32 164,28 Z" fill="rgba(255,255,255,0.86)" stroke="#141414" stroke-width="1.15"/>
    </g>
  `;
}

function renderBabysBreath(): string {
  return `
    <!-- Top-left airy gypsophila cluster -->
    <g>
      <path d="M -8,72 C 42,68 88,52 138,14 M 48,66 C 68,94 94,116 128,128 M 78,50 C 96,30 120,16 150,4 M 28,68 C 36,102 44,128 62,150"
            fill="none" stroke="#181818" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>
      ${tinyFloret(34, 48, 5.2)}
      ${tinyFloret(64, 34, 4.6)}
      ${tinyFloret(94, 24, 5.0)}
      ${tinyFloret(128, 16, 4.4)}
      ${tinyFloret(148, 8, 3.8)}
      ${tinyFloret(78, 86, 4.8)}
      ${tinyFloret(106, 108, 5.2)}
      ${tinyFloret(128, 126, 4.2)}
      ${tinyFloret(44, 114, 4.8)}
      ${tinyFloret(60, 146, 4.2)}
      ${tinyFloret(20, 92, 4.0)}
      ${tinyFloret(116, 56, 4.4)}
    </g>

    <!-- Bottom-right airy gypsophila cluster -->
    <g transform="translate(1000,750) rotate(180)">
      <path d="M -8,72 C 46,66 94,50 144,12 M 52,64 C 74,96 102,118 136,132 M 30,68 C 40,104 48,130 66,154"
            fill="none" stroke="#181818" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>
      ${tinyFloret(36, 46, 5.2)}
      ${tinyFloret(68, 32, 4.8)}
      ${tinyFloret(98, 22, 5.0)}
      ${tinyFloret(134, 14, 4.4)}
      ${tinyFloret(82, 88, 4.8)}
      ${tinyFloret(112, 112, 5.2)}
      ${tinyFloret(136, 130, 4.2)}
      ${tinyFloret(48, 118, 4.8)}
      ${tinyFloret(64, 148, 4.2)}
      ${tinyFloret(22, 92, 4.0)}
    </g>
  `;
}

function renderBotanicalLight(): string {
  return `
    <defs>
      <linearGradient id="sunbeam-grad" x1="0%" y1="0%" x2="80%" y2="85%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.34" />
        <stop offset="52%" stop-color="#FFFFFF" stop-opacity="0.12" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
      </linearGradient>
      <radialGradient id="leaf-shadow-grad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#101012" stop-opacity="0.36" />
        <stop offset="58%" stop-color="#101012" stop-opacity="0.18" />
        <stop offset="100%" stop-color="#101012" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Soft diffused editorial sunlight shafts from top-left (gradient-rendered for zero blur lag) -->
    <g>
      <polygon points="-40,-20 260,-20 520,420 120,460" fill="url(#sunbeam-grad)" />
      <polygon points="180,-20 390,-20 680,360 440,390" fill="url(#sunbeam-grad)" opacity="0.68" />
    </g>

    <!-- Natural botanical leaf shadow silhouettes draping from top-right & bottom-left -->
    <g opacity="0.88" fill="url(#leaf-shadow-grad)">
      <path d="M 1020,-10 C 940,36 868,84 804,142" stroke="#101012" stroke-opacity="0.22" stroke-width="5" fill="none"/>
      <ellipse cx="944" cy="48" rx="30" ry="70" transform="rotate(-38 944 48)" />
      <ellipse cx="888" cy="36" rx="25" ry="62" transform="rotate(-14 888 36)" />
      <ellipse cx="892" cy="108" rx="28" ry="66" transform="rotate(-68 892 108)" />
      <ellipse cx="832" cy="96" rx="25" ry="60" transform="rotate(-44 832 96)" />
      <ellipse cx="964" cy="128" rx="28" ry="68" transform="rotate(-82 964 128)" />
      <ellipse cx="786" cy="152" rx="22" ry="54" transform="rotate(-52 786 152)" />

      <!-- Subtle complementary leaf shadow at bottom-left corner -->
      <ellipse cx="48" cy="708" rx="32" ry="74" transform="rotate(42 48 708)" />
      <ellipse cx="116" cy="726" rx="26" ry="64" transform="rotate(66 116 726)" />
      <ellipse cx="32" cy="642" rx="25" ry="62" transform="rotate(24 32 642)" />
    </g>
  `;
}

export function buildBotanicalSvgMarkup(variant: BotanicalVariant, opacity = 0.9): string {
  const clamped = Math.max(0, Math.min(1, opacity));
  let inner = '';
  switch (variant) {
    case 'cherry-blossom':
      inner = renderCherryBlossom();
      break;
    case 'eucalyptus-dream':
      inner = renderEucalyptusDream();
      break;
    case 'wildflower':
      inner = renderWildflower();
      break;
    case 'rose-petal':
      inner = renderRosePetal();
      break;
    case 'babys-breath':
      inner = renderBabysBreath();
      break;
    case 'botanical-light':
      inner = renderBotanicalLight();
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 750" preserveAspectRatio="xMidYMid slice" width="1000" height="750"><g opacity="${clamped.toFixed(
    3
  )}">${inner}</g></svg>`;
}

const dataUrlCache = new Map<string, string>();

export function getBotanicalSvgDataUrl(variant: BotanicalVariant, opacity = 0.9): string {
  const key = `${variant}:${opacity.toFixed(2)}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const svg = buildBotanicalSvgMarkup(variant, opacity);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  dataUrlCache.set(key, url);
  return url;
}
