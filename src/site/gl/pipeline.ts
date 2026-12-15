import { createProgram, getUniforms, resolveIncludes, setUniforms, withDefines, type UniformMap } from './program';
import vertexSource from '../shaders/fullscreen_vert';
import fieldTemplate from '../shaders/field_frag';
import compositeTemplate from '../shaders/composite_frag';
import fieldChunk from '../shaders/field_glsl';
import noiseChunk from '../shaders/noise_glsl';

const chunks = { 'field.glsl': fieldChunk, 'noise.glsl': noiseChunk };

export type UniformValues = Record<string, number | readonly number[]>;

interface Pass {
  program: WebGLProgram;
  uniforms: UniformMap;
}

interface FieldTarget {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
}

export class ChromaticPipeline {
  readonly mode: 'split' | 'inline';

  private vao: WebGLVertexArrayObject;
  private fieldPass: Pass | null = null;
  private compositePass: Pass;
  private target: FieldTarget | null = null;
  private glyphs: WebGLTexture | null = null;
  private stickers: WebGLTexture | null = null;
  stickerCount = 0;
  // on-screen sticker placements, written each frame: rects (x, y, w, h) and strip indices
  readonly stickerRects = new Float32Array(32);
  readonly stickerIds = new Float32Array(8);
  glyphCount = 0;
  rampCount = 0;

  constructor(private gl: WebGL2RenderingContext) {
    // an empty vao keeps attribute state explicit for the bufferless triangle
    this.vao = gl.createVertexArray()!;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    // half-res field needs float render targets, otherwise evaluate it inline per pixel
    const splitSupported = gl.getExtension('EXT_color_buffer_float') !== null;
    this.mode = splitSupported ? 'split' : 'inline';

    if (this.mode === 'split') this.fieldPass = this.buildPass(fieldTemplate, []);
    this.compositePass = this.buildPass(compositeTemplate, this.mode === 'inline' ? ['INLINE_FIELD'] : []);
  }

  render(width: number, height: number, fieldScale: number, values: UniformValues): void {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);

    if (this.fieldPass) {
      const target = this.ensureTarget(Math.max(1, Math.ceil(width * fieldScale)), Math.max(1, Math.ceil(height * fieldScale)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.viewport(0, 0, target.width, target.height);
      gl.useProgram(this.fieldPass.program);
      setUniforms(gl, this.fieldPass.uniforms, { ...values, u_fieldScale: [width / target.width, height / target.height] });
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
    }

    gl.viewport(0, 0, width, height);
    gl.useProgram(this.compositePass.program);
    const sampler = this.compositePass.uniforms.u_field;
    if (sampler) gl.uniform1i(sampler, 0);
    const glyphSampler = this.compositePass.uniforms.u_glyphs;
    if (glyphSampler && this.glyphs) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.glyphs);
      gl.uniform1i(glyphSampler, 1);
      gl.activeTexture(gl.TEXTURE0);
    }
    // array uniforms are reported under their first element's name
    const rects = this.compositePass.uniforms['u_stickerRect[0]'];
    const ids = this.compositePass.uniforms['u_stickerId[0]'];
    if (rects) gl.uniform4fv(rects, this.stickerRects);
    if (ids) gl.uniform1fv(ids, this.stickerIds);
    const stickerSampler = this.compositePass.uniforms.u_stickers;
    if (stickerSampler && this.stickers) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.stickers);
      gl.uniform1i(stickerSampler, 2);
      gl.activeTexture(gl.TEXTURE0);
    }
    setUniforms(gl, this.compositePass.uniforms, values);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // one row of glyphs, darkest to lightest, drawn white on black; only the red channel is read
  setGlyphs(atlas: HTMLCanvasElement, count: number, ramp: number): void {
    const gl = this.gl;
    if (!this.glyphs) this.glyphs = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.glyphs);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    // mipmaps keep small characters (phones, sticker grids) from aliasing into stray shapes
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.glyphCount = count;
    this.rampCount = ramp;
  }

  // a horizontal strip of square RGBA portraits
  setStickers(atlas: HTMLCanvasElement, count: number): void {
    const gl = this.gl;
    if (!this.stickers) this.stickers = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.stickers);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.stickerCount = count;
  }

  dispose(): void {
    const gl = this.gl;
    if (this.glyphs) gl.deleteTexture(this.glyphs);
    if (this.stickers) gl.deleteTexture(this.stickers);
    this.releaseTarget();
    if (this.fieldPass) gl.deleteProgram(this.fieldPass.program);
    gl.deleteProgram(this.compositePass.program);
    gl.deleteVertexArray(this.vao);
  }

  private buildPass(template: string, defines: string[]): Pass {
    const program = createProgram(this.gl, vertexSource, withDefines(resolveIncludes(template, chunks), defines));
    return { program, uniforms: getUniforms(this.gl, program) };
  }

  private ensureTarget(width: number, height: number): FieldTarget {
    if (this.target && this.target.width === width && this.target.height === height) return this.target;
    this.releaseTarget();

    const gl = this.gl;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
    // half-float filtering is core in webgl2, so the field upsamples smoothly for free
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const framebuffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`field framebuffer incomplete (0x${status.toString(16)})`);

    this.target = { texture, framebuffer, width, height };
    return this.target;
  }

  private releaseTarget(): void {
    if (!this.target) return;
    this.gl.deleteFramebuffer(this.target.framebuffer);
    this.gl.deleteTexture(this.target.texture);
    this.target = null;
  }
}
