export interface ChromaticParams {
  chromaticSplit: number;
  waveScale: number;
  warpStrength: number;
  grainAmount: number;
  speed: number;
  paletteMix: number;
  fringeIntensity: number;
  animatedGrain: boolean;
  pointerInfluence: number;
  // radius of the pointer's lens, as a fraction of the shorter screen side
  pointerRadius: number;
  maxPixelRatio: number;
  fieldResolution: number;
  adaptiveResolution: boolean;
  shadowA: string;
  shadowB: string;
  lightA: string;
  lightB: string;
  // rotate the two light inks with scroll, always 180° apart on the hue wheel
  hueShift: boolean;
  baseHue: number;
  // glass ASCII layer over the field
  asciiAmount: number;
  asciiCell: number;
  asciiThresholdDark: number;
  asciiThresholdLight: number;
  // the active threshold, set from the theme
  asciiThreshold: number;
}

export const defaultParams: ChromaticParams = {
  chromaticSplit: 4.85,
  waveScale: 1.35,
  warpStrength: 0.85,
  grainAmount: 0.055,
  speed: 1,
  paletteMix: 0.45,
  fringeIntensity: 0,
  animatedGrain: true,
  pointerInfluence: 0.6,
  pointerRadius: 0.14,
  maxPixelRatio: 2,
  fieldResolution: 0.5,
  adaptiveResolution: true,
  shadowA: '#0c0c0a',
  shadowB: '#141010',
  lightA: '#39e33c',
  lightB: '#e33939',
  hueShift: true,
  baseHue: 195,
  asciiAmount: 0.72,
  asciiCell: 12,
  asciiThresholdDark: 0.35,
  asciiThresholdLight: 0.54,
  asciiThreshold: 0.35,
};

// the inks' saturation and lightness match the original green and red; only the hue moves
export function hslHex(hue: number, sat = 0.75, light = 0.56): string {
  const h = (((hue % 360) + 360) % 360) / 60;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const m = light - c / 2;
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

// Shader palettes per site theme. Dark is the original night print; light keeps the same inks on paper.
export const palettes = {
  dark: { shadowA: '#0c0c0a', shadowB: '#141010', lightA: hslHex(195), lightB: hslHex(15) },
  light: { shadowA: '#ece7dc', shadowB: '#e3ddcf', lightA: hslHex(195), lightB: hslHex(15) },
} satisfies Record<'dark' | 'light', Pick<ChromaticParams, 'shadowA' | 'shadowB' | 'lightA' | 'lightB'>>;

export function hexToLinear(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', ''), 16);
  const channel = (shift: number) => {
    // srgb transfer curve inverted so palette mixing happens in linear light
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [channel(16), channel(8), channel(0)];
}
