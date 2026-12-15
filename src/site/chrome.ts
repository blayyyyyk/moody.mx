import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/instrument-serif/400';
import '@fontsource/instrument-serif/400-italic';
import '@fontsource/dela-gothic-one/400';
import '@fontsource/jetbrains-mono/300.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './style.css';
import { ChromaticBackground } from './background';
import { createBookArt, defaultBookArtParams, type BookArt } from './bookArt';
import { defaultParams, hslHex, palettes } from './params';
import { buildGlyphAtlas } from './glyphAtlas';
import { loadStickerAtlas, placeStickers, STICKERS_ENABLED, stickerSource } from './stickers';
import { onTheme, resolvedTheme } from './theme';
import { content } from './content';
import { footer, navigation } from './sections/shell';

// Everything a page shares: the chromatic field and its glass glyphs, the receding veil, the scroll hue
// shift, theme hooks, the navigation, the footer and the dev-only controls. The home page adds the
// folded cover; story pages keep the field receded so their print reads from the first line.
export function startChrome(options: { cover: boolean; main: HTMLElement; stickerAnchors?: Element[]; stickerSeed?: string }): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#bg');
  const hero = document.querySelector<HTMLElement>('#top');
  if (!canvas || !hero) throw new Error('missing page skeleton');

  const params = { ...defaultParams, ...palettes[resolvedTheme()] };
  // honour reduced motion with a slower drift and static grain
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    params.speed = 0.25;
    params.animatedGrain = false;
  }
  // phones get a lower resolution ceiling up front
  if (matchMedia('(pointer: coarse)').matches) params.maxPixelRatio = 1.5;

  let background: ChromaticBackground | null = null;
  try {
    background = new ChromaticBackground(canvas, params);
    background.start();
    const field = background;
    void buildGlyphAtlas().then(({ canvas: atlas, count, ramp }) => field.setGlyphAtlas(atlas, count, ramp));
    // character heads that drift through the glyphs as the page scrolls
    // stickers are switched off for now; set STICKERS_ENABLED in src/stickers.ts to bring them back
    if (STICKERS_ENABLED && options.stickerAnchors?.length) {
      const anchors = options.stickerAnchors;
      void loadStickerAtlas().then((atlas) => {
        if (!atlas) return;
        const slots = placeStickers(anchors, atlas.names, options.stickerSeed ?? location.pathname);
        field.setStickers(atlas.canvas, atlas.names.length, stickerSource(slots, atlas.names));
      });
    }
  } catch {
    // without WebGL2 the page keeps its flat paper colour behind the content
    canvas.remove();
    document.documentElement.classList.add('no-webgl');
  }

  // past the cover the field recedes, less light mass and a veil of the page colour, so the posters'
  // print reads over it; it comes back as you return to the cover
  const veil = document.createElement('div');
  veil.className = 'veil';
  veil.setAttribute('aria-hidden', 'true');
  canvas.after(veil);
  const baseMix = params.paletteMix;
  const recede = () => {
    const height = hero.offsetHeight || innerHeight;
    const t = options.cover ? Math.min(1, Math.max(0, (scrollY - height * 0.45) / (height * 0.55))) : 1;
    const eased = t * t * (3 - 2 * t);
    params.paletteMix = baseMix - 0.22 * eased;
    document.documentElement.style.setProperty('--recede', (0.42 * eased).toFixed(3));
  };
  addEventListener('scroll', recede, { passive: true });
  recede();

  // the two light inks travel around the hue wheel as you read, always opposite each other;
  // the cover starts on blue and red. Toggle and starting hue live in the H panel.
  const applyHues = () => {
    if (!params.hueShift) {
      params.lightA = palettes[resolvedTheme()].lightA;
      params.lightB = palettes[resolvedTheme()].lightB;
      return;
    }
    const progress = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const hue = params.baseHue + progress * 360;
    params.lightA = hslHex(hue);
    params.lightB = hslHex(hue + 180);
  };
  addEventListener('scroll', applyHues, { passive: true });
  addEventListener('chromatic:hues', applyHues);
  applyHues();

  const bookParams = { ...defaultBookArtParams };
  const stage = document.querySelector<HTMLElement>('#stage');
  const book: BookArt | null = options.cover && stage ? createBookArt(stage, bookParams) : null;
  // the glyphs shine above a whiteness threshold, set higher on paper than on the night print
  const applyAscii = () => (params.asciiThreshold = resolvedTheme() === 'dark' ? params.asciiThresholdDark : params.asciiThresholdLight);
  addEventListener('chromatic:ascii', applyAscii);
  applyAscii();
  onTheme((theme) => {
    Object.assign(params, palettes[theme]);
    applyHues();
    applyAscii();
    book?.update();
  });

  hero.after(navigation());
  options.main.after(footer(content.syncedAt));

  // dev builds keep the shader controls (press H) and expose the instance for console tweaking
  if (process.env.NODE_ENV !== 'production' && background) {
    const instance = background;
    void import('./controls').then(({ createControls }) =>
      createControls(instance, { params: bookParams, update: book?.update ?? (() => undefined) }),
    );
    Object.assign(window, { __chromatic: background });
  }
}
