import { ChromaticPipeline } from './gl/pipeline';
import { hexToLinear, type ChromaticParams } from './params';

const TIME_RATE = 0.075;
const GRAIN_FPS = 24;
const MAX_DT = 0.1;
const MIN_ADAPTIVE_SCALE = 0.5;
const PALETTE_KEYS = ['shadowA', 'shadowB', 'lightA', 'lightB'] as const;
type PaletteKey = (typeof PALETTE_KEYS)[number];

export interface FrameStats {
  fps: number;
  renderScale: number;
  width: number;
  height: number;
  mode: 'split' | 'inline' | 'none';
}

export class ChromaticBackground {
  readonly stats: FrameStats = { fps: 0, renderScale: 1, width: 0, height: 0, mode: 'none' };

  private gl: WebGL2RenderingContext;
  private pipeline: ChromaticPipeline | null = null;

  private frameId = 0;
  private lastFrame = 0;
  private time = 0;
  private realTime = 0;

  private cssSize = { width: 1, height: 1 };
  private devicePixelSize: { width: number; height: number } | null = null;
  private adaptiveScale = 1;
  private slowFrames = 0;
  private fastFrames = 0;
  private lastStepUp = -Infinity;
  private scaleLocked = false;
  private warmupFrames = 0;
  private dtAverage = 1 / 60;

  private pointerTarget = { x: 0, y: 0, active: false };
  // palette colors in linear light, eased toward params so theme switches blend instead of cutting
  private colors: Record<PaletteKey, [number, number, number]> | null = null;
  private pointer = { x: 0, y: 0, strength: 0, agitation: 0 };
  private lastPointer = { x: 0, y: 0 };

  private resizeObserver: ResizeObserver;
  private disposers: Array<() => void> = [];

  constructor(
    private canvas: HTMLCanvasElement,
    public params: ChromaticParams,
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('webgl2 is not available in this browser');
    this.gl = gl;

    this.initGl();
    this.resizeObserver = new ResizeObserver(this.onResize);
    try {
      this.resizeObserver.observe(canvas, { box: 'device-pixel-content-box' });
    } catch {
      // older safari lacks device-pixel-content-box, fall back to css size * dpr
      this.resizeObserver.observe(canvas);
    }
    this.listen(canvas, 'webglcontextlost', this.onContextLost);
    this.listen(canvas, 'webglcontextrestored', this.onContextRestored);
    this.listen(window, 'pointermove', this.onPointerMove);
    this.listen(window, 'pointerdown', this.onPointerMove);
    this.listen(document.documentElement, 'pointerleave', this.onPointerLeave);
    this.listen(window, 'blur', this.onPointerLeave);
  }

  start(): void {
    if (this.frameId) return;
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
  }

  resetAdaptiveScale(): void {
    this.stepScale(1);
    this.warmupFrames = 0;
    this.scaleLocked = false;
  }

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    this.disposers.forEach((off) => off());
    this.disposers = [];
    this.pipeline?.dispose();
    this.pipeline = null;
  }

  private listen<K extends string>(target: EventTarget, type: K, handler: (event: never) => void): void {
    const listener = handler as EventListener;
    target.addEventListener(type, listener, { passive: type !== 'webglcontextlost' });
    this.disposers.push(() => target.removeEventListener(type, listener));
  }

  private atlas: { canvas: HTMLCanvasElement; count: number; ramp: number } | null = null;

  private stickerAtlas: { canvas: HTMLCanvasElement; count: number } | null = null;
  // returns the stickers' boxes in CSS pixels relative to the viewport, called once per frame
  private stickerSource: (() => { x: number; y: number; w: number; h: number; id: number }[]) | null = null;

  setStickers(canvas: HTMLCanvasElement, count: number, source: () => { x: number; y: number; w: number; h: number; id: number }[]): void {
    this.stickerAtlas = { canvas, count };
    this.stickerSource = source;
    this.pipeline?.setStickers(canvas, count);
  }

  setGlyphAtlas(canvas: HTMLCanvasElement, count: number, ramp: number): void {
    this.atlas = { canvas, count, ramp };
    this.pipeline?.setGlyphs(canvas, count, ramp);
  }

  private initGl(): void {
    this.pipeline = new ChromaticPipeline(this.gl);
    // a restored context needs the atlas uploaded again
    if (this.atlas) this.pipeline.setGlyphs(this.atlas.canvas, this.atlas.count, this.atlas.ramp);
    if (this.stickerAtlas) this.pipeline.setStickers(this.stickerAtlas.canvas, this.stickerAtlas.count);
    this.stats.mode = this.pipeline.mode;
  }

  private frame = (now: number): void => {
    this.frameId = requestAnimationFrame(this.frame);

    // clamp dt so a backgrounded tab resumes smoothly instead of jumping ahead
    const rawDt = Math.max(0, (now - this.lastFrame) / 1000);
    const dt = Math.min(rawDt, MAX_DT);
    this.lastFrame = now;

    this.time += dt * this.params.speed * TIME_RATE;
    this.realTime += dt;
    this.trackPerformance(rawDt);
    this.easePointer(dt);
    this.easePalette(dt);
    this.applySize();
    this.render();
  };

  private trackPerformance(rawDt: number): void {
    if (rawDt <= 0 || rawDt > 0.25) return;
    this.dtAverage += (rawDt - this.dtAverage) * 0.05;
    this.stats.fps = 1 / this.dtAverage;

    if (!this.params.adaptiveResolution || ++this.warmupFrames < 90) return;
    const slow = this.dtAverage > 1 / 50;
    const fast = this.dtAverage < 1 / 58;
    this.slowFrames = slow ? this.slowFrames + 1 : 0;
    this.fastFrames = fast ? this.fastFrames + 1 : 0;

    // sustained slow frames step the backing resolution down
    if (this.slowFrames > 120 && this.adaptiveScale > MIN_ADAPTIVE_SCALE) {
      // slowing right after a step up means that step was too far, so stay below it
      if (this.realTime - this.lastStepUp < 10) this.scaleLocked = true;
      this.stepScale(Math.max(MIN_ADAPTIVE_SCALE, this.adaptiveScale * 0.85));
    } else if (this.fastFrames > 300 && this.adaptiveScale < 1 && !this.scaleLocked) {
      // transient stalls recover once frames are comfortably fast again
      this.stepScale(Math.min(1, this.adaptiveScale / 0.85));
      this.lastStepUp = this.realTime;
    }
  }

  private stepScale(scale: number): void {
    this.adaptiveScale = scale;
    this.slowFrames = 0;
    this.fastFrames = 0;
    this.warmupFrames = 30;
    this.dtAverage = 1 / 60;
  }

  private easePointer(dt: number): void {
    const target = this.pointerTarget;
    // movement stirs the lens up; it settles back over about a second at rest
    const moved = Math.hypot(target.x - this.lastPointer.x, target.y - this.lastPointer.y);
    this.lastPointer = { x: target.x, y: target.y };
    this.pointer.agitation = Math.min(1.5, this.pointer.agitation * Math.exp(-dt * 2.2) + moved * 6);
    // the lens follows closely so the disturbance stays under the cursor
    const follow = 1 - Math.exp(-dt * 9);
    this.pointer.x += (target.x - this.pointer.x) * follow;
    this.pointer.y += (target.y - this.pointer.y) * follow;
    const strength = target.active ? this.params.pointerInfluence : 0;
    this.pointer.strength += (strength - this.pointer.strength) * (1 - Math.exp(-dt * 1.5));
  }

  private easePalette(dt: number): void {
    const follow = this.colors ? 1 - Math.exp(-dt * 3.5) : 1;
    const colors = (this.colors ??= { shadowA: [0, 0, 0], shadowB: [0, 0, 0], lightA: [0, 0, 0], lightB: [0, 0, 0] });
    for (const key of PALETTE_KEYS) {
      const target = hexToLinear(this.params[key]);
      const current = colors[key];
      for (let i = 0; i < 3; i++) current[i] += (target[i] - current[i]) * follow;
    }
  }

  private applySize(): void {
    const dpr = window.devicePixelRatio || 1;
    const ratio = Math.min(dpr, this.params.maxPixelRatio) * this.adaptiveScale;
    const exact = this.devicePixelSize && ratio === dpr;

    const width = exact ? this.devicePixelSize!.width : Math.max(1, Math.round(this.cssSize.width * ratio));
    const height = exact ? this.devicePixelSize!.height : Math.max(1, Math.round(this.cssSize.height * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.stats.renderScale = width / this.cssSize.width;
    this.stats.width = width;
    this.stats.height = height;
  }

  private render(): void {
    if (!this.pipeline || this.gl.isContextLost()) return;
    const p = this.params;
    const colors = this.colors;
    if (!colors) return;
    const { width, height, renderScale } = this.stats;

    // stickers on screen this frame, converted to device pixels with a bottom-left origin
    let active = 0;
    if (this.stickerSource && this.pipeline.stickerCount) {
      const scale = renderScale;
      const viewH = height / scale;
      for (const box of this.stickerSource()) {
        if (active >= 8) break;
        if (box.y + box.h < 0 || box.y > viewH || box.w <= 0) continue;
        this.pipeline.stickerRects.set([box.x * scale, (viewH - box.y - box.h) * scale, box.w * scale, box.h * scale], active * 4);
        this.pipeline.stickerIds[active] = box.id;
        active++;
      }
    }

    this.pipeline.render(width, height, p.fieldResolution, {
      u_stickerCount: this.pipeline.stickerCount || 1,
      u_stickerActive: active,
      u_resolution: [width, height],
      u_dpr: renderScale,
      u_time: this.time,
      u_grainSeed: p.animatedGrain ? Math.floor(this.realTime * GRAIN_FPS) % 65536 : 7,
      u_pointer: [this.pointer.x, this.pointer.y],
      u_pointerStrength: this.pointer.strength,
      u_pointerAgitation: this.pointer.agitation,
      u_pointerRadius: this.params.pointerRadius,
      u_chromaticSplit: p.chromaticSplit,
      u_waveScale: p.waveScale,
      u_warpStrength: p.warpStrength,
      u_grainAmount: p.grainAmount,
      u_paletteMix: p.paletteMix,
      u_fringeIntensity: p.fringeIntensity,
      u_shadowA: colors.shadowA,
      u_shadowB: colors.shadowB,
      u_lightA: colors.lightA,
      u_lightB: colors.lightB,
      u_glyphCount: this.pipeline.glyphCount || 1,
      u_rampCount: this.pipeline.rampCount || 1,
      u_asciiTime: this.realTime * (p.animatedGrain ? 1 : 0),
      u_asciiAmount: this.pipeline.glyphCount ? p.asciiAmount : 0,
      u_asciiCell: p.asciiCell,
      u_asciiThreshold: p.asciiThreshold,
    });
  }

  private onResize = (entries: ResizeObserverEntry[]): void => {
    const entry = entries[entries.length - 1];
    this.cssSize = { width: entry.contentRect.width || 1, height: entry.contentRect.height || 1 };
    const box = entry.devicePixelContentBoxSize?.[0];
    this.devicePixelSize = box ? { width: box.inlineSize, height: box.blockSize } : null;
  };

  private onPointerMove = (event: PointerEvent): void => {
    // map into the same aspect-corrected space the shader uses
    const rect = this.canvas.getBoundingClientRect();
    const unit = Math.min(rect.width, rect.height) || 1;
    this.pointerTarget.x = (event.clientX - rect.left - rect.width / 2) / unit;
    this.pointerTarget.y = (rect.height / 2 - (event.clientY - rect.top)) / unit;
    this.pointerTarget.active = true;
  };

  private onPointerLeave = (): void => {
    this.pointerTarget.active = false;
  };

  private onContextLost = (event: Event): void => {
    // preventing default signals that we will rebuild on restore
    event.preventDefault();
    this.stop();
    // gl objects die with the context, so just drop the references
    this.pipeline = null;
  };

  private onContextRestored = (): void => {
    this.initGl();
    this.resetAdaptiveScale();
    this.start();
  };
}
