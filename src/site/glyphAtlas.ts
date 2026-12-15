// Renders the ASCII ramp for the background's glass-character layer: one square cell per character,
// darkest first, white on black so the shader can read coverage from the red channel.
export const GLYPHS = ' .:-=+*o#%@';
// stroke glyphs for contour cells, in order of the contour's angle: 0°, 45°, 90°, 135°
export const STROKES = '-/|\\';

export async function buildGlyphAtlas(size = 64): Promise<{ canvas: HTMLCanvasElement; count: number; ramp: number }> {
  try {
    await document.fonts.load(`500 ${size}px "JetBrains Mono"`);
  } catch {
    // fall back to the system monospace
  }
  const canvas = document.createElement('canvas');
  const all = GLYPHS + STROKES;
  canvas.width = size * all.length;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 ${Math.round(size * 0.74)}px "JetBrains Mono", ui-monospace, monospace`;
  [...all].forEach((char, i) => ctx.fillText(char, size * i + size / 2, size * 0.54));
  return { canvas, count: all.length, ramp: GLYPHS.length };
}
