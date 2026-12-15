import { h } from './lib/dom';
import { seeded } from './components/poster';

// Character stickers for the background's glass-ASCII layer. Invisible anchors sit in the page between
// sections, so they scroll with the content while the character grid stays fixed to the screen: as a
// head passes behind the grid it rewrites the characters it covers and lights them in its colours.
// Desktop keeps them in the left and right margins; phones line one or two up across each gap.

export const STICKERS_ENABLED = false;

interface Atlas {
  canvas: HTMLCanvasElement;
  names: string[];
}

export async function loadStickerAtlas(size = 128): Promise<Atlas | null> {
  try {
    const names: string[] = await (await fetch('/stickers/index.json')).json();
    const images = await Promise.all(
      names.map(
        (name) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = `/stickers/${name}.png`;
          }),
      ),
    );
    const canvas = document.createElement('canvas');
    canvas.width = size * names.length;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    images.forEach((img, i) => ctx.drawImage(img, i * size, 0, size, size));
    return { canvas, names };
  } catch {
    return null;
  }
}

// sizes as a share of the page width, varied so some read as faces and some as texture
const DESKTOP_SIZES = [0.16, 0.24, 0.12, 0.2, 0.28, 0.14];
const PHONE_SIZES = [0.42, 0.34, 0.48, 0.38];

export function placeStickers(before: Element[], names: string[], seed: string): HTMLElement[] {
  const random = seeded(seed);
  const order = [...names].sort(() => random() - 0.5);
  let next = 0;
  const slots: HTMLElement[] = [];
  before.forEach((node, row) => {
    // alternate one-left, one-right, and both sides
    const sides = row % 3 === 2 ? ['left', 'right'] : [row % 2 === 0 ? 'left' : 'right'];
    const rowEl = h('div', { class: 'sticker-row', 'aria-hidden': 'true', 'data-count': sides.length });
    sides.forEach((side, k) => {
      const name = order[next++ % order.length];
      const slot = h('span', {
        class: `sticker-slot sticker-slot--${side}`,
        'data-sticker': name,
        style: `--sd:${DESKTOP_SIZES[(row + k) % DESKTOP_SIZES.length]};--sp:${PHONE_SIZES[(row + k) % PHONE_SIZES.length] * (sides.length === 2 ? 0.85 : 1)};--dy:${(random() - 0.5).toFixed(2)}`,
      });
      rowEl.append(slot);
      slots.push(slot);
    });
    node.before(rowEl);
  });
  return slots;
}

export function stickerSource(slots: HTMLElement[], names: string[]) {
  const index = new Map(names.map((n, i) => [n, i]));
  return () =>
    slots.map((slot) => {
      const r = slot.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, id: index.get(slot.dataset.sticker ?? '') ?? 0 };
    });
}
