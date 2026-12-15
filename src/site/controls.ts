import GUI from 'lil-gui';
import type { ChromaticBackground } from './background';
import { defaultBookArtParams, type BookArtParams } from './bookArt';
import { applyEditorialFont, DEFAULT_EDITORIAL_FONT, EDITORIAL_FONTS } from './editorialFonts';
import { defaultParams } from './params';

interface BookControls {
  params: BookArtParams;
  update: () => void;
}

export function createControls(background: ChromaticBackground, book: BookControls): () => void {
  const params = background.params;
  const gui = new GUI({ title: 'chromatic grain' });
  gui.hide();

  gui.add(params, 'chromaticSplit', 0, 8, 0.01).name('chromatic split');
  gui.add(params, 'waveScale', 0.3, 4, 0.01).name('wave scale');
  gui.add(params, 'warpStrength', 0, 2.5, 0.01).name('warp strength');
  gui.add(params, 'grainAmount', 0, 0.2, 0.001).name('grain amount');
  gui.add(params, 'speed', 0, 4, 0.01);
  gui.add(params, 'paletteMix', 0, 1, 0.001).name('palette mix');

  const look = gui.addFolder('look').close();
  look.add(params, 'fringeIntensity', 0, 2, 0.01).name('fringe intensity');
  look.add(params, 'pointerInfluence', 0, 1.5, 0.01).name('pointer swirl');
  look.add(params, 'pointerRadius', 0.04, 0.5, 0.005).name('pointer radius');
  look.add(params, 'animatedGrain').name('animated grain');
  look.addColor(params, 'shadowA').name('shadow a');
  look.addColor(params, 'shadowB').name('shadow b');
  look.addColor(params, 'lightA').name('light a').listen();
  look.addColor(params, 'lightB').name('light b').listen();

  const hues = gui.addFolder('hue shift');
  const notify = () => dispatchEvent(new Event('chromatic:hues'));
  hues.add(params, 'hueShift').name('shift with scroll').onChange(notify);
  hues.add(params, 'baseHue', 0, 360, 1).name('starting hue').onChange(notify);

  const ascii = gui.addFolder('glass ascii');
  const asciiChanged = () => dispatchEvent(new Event('chromatic:ascii'));
  ascii.add(params, 'asciiAmount', 0, 1, 0.01).name('amount');
  ascii.add(params, 'asciiCell', 6, 32, 1).name('cell size (px)');
  ascii.add(params, 'asciiThresholdDark', 0, 1, 0.01).name('shine threshold · dark').onChange(asciiChanged);
  ascii.add(params, 'asciiThresholdLight', 0, 1, 0.01).name('shine threshold · light').onChange(asciiChanged);

  const art = gui.addFolder('book');
  art.add(book.params, 'visible').onChange(book.update);
  art.add(book.params, 'split', 0, 6, 0.05).name('rgb split').onChange(book.update);

  const footerArtState = {
    style: document.documentElement.dataset.footerArt || 'halftone',
  };
  const applyFooterArt = (style: string) => {
    document.documentElement.dataset.footerArt = style;
    dispatchEvent(new Event('footer:art'));
  };
  const footerFolder = gui.addFolder('footer art');
  footerFolder
    .add(footerArtState, 'style', {
      'Stipple Halftone': 'halftone',
      'Copperplate Engraving': 'engraving',
      'Monochrome Lithograph': 'lithograph',
      '1px Line Art': 'lineart',
    })
    .name('style')
    .onChange(applyFooterArt);

  const fontLabels = EDITORIAL_FONTS.map((f) => f.label);
  const typography = { font: DEFAULT_EDITORIAL_FONT };
  const typoFolder = gui.addFolder('editorial font');
  const fontCtrl = typoFolder
    .add(typography, 'font', fontLabels)
    .name('font')
    .onChange((label: string) => applyEditorialFont(label));
  const stepFont = (delta: number) => {
    const idx = fontLabels.indexOf(typography.font);
    const next = fontLabels[(idx + delta + fontLabels.length) % fontLabels.length];
    typography.font = next;
    applyEditorialFont(next);
    fontCtrl.updateDisplay();
  };
  typoFolder.add({ prev: () => stepFont(-1) }, 'prev').name('← previous font');
  typoFolder.add({ next: () => stepFont(1) }, 'next').name('next font →');

  const perf = gui.addFolder('performance').close();
  perf.add(params, 'maxPixelRatio', 0.5, 3, 0.25).name('max pixel ratio').onChange(() => background.resetAdaptiveScale());
  perf.add(params, 'fieldResolution', 0.25, 1, 0.05).name('field resolution');
  perf.add(params, 'adaptiveResolution').name('adaptive res').onChange(() => background.resetAdaptiveScale());
  const readout = { fps: '', buffer: '', mode: '' };
  perf.add(readout, 'fps').disable().listen();
  perf.add(readout, 'buffer').disable().listen();
  perf.add(readout, 'mode').disable().listen();
  const timer = window.setInterval(() => {
    const s = background.stats;
    readout.fps = s.fps.toFixed(0);
    readout.buffer = `${s.width}×${s.height} @ ${s.renderScale.toFixed(2)}x`;
    readout.mode = s.mode === 'split' ? 'half-res field + composite' : s.mode;
  }, 500);

  const reset = () => {
    // keep the current theme's palette; reset only the field controls
    const palette = { shadowA: params.shadowA, shadowB: params.shadowB, lightA: params.lightA, lightB: params.lightB };
    Object.assign(params, defaultParams, palette);
    Object.assign(book.params, defaultBookArtParams);
    book.update();
    typography.font = DEFAULT_EDITORIAL_FONT;
    applyEditorialFont(DEFAULT_EDITORIAL_FONT);
    footerArtState.style = 'halftone';
    applyFooterArt('halftone');
    dispatchEvent(new Event('chromatic:hues'));
    dispatchEvent(new Event('chromatic:ascii'));
    gui.controllersRecursive().forEach((c) => c.updateDisplay());
  };
  gui.add({ reset }, 'reset');

  const onKey = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== 'h' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement) return;
    gui.show(gui._hidden);
  };
  window.addEventListener('keydown', onKey);

  return () => {
    window.clearInterval(timer);
    window.removeEventListener('keydown', onKey);
    gui.destroy();
  };
}
