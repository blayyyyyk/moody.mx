export type UniformMap = Record<string, WebGLUniformLocation>;

export function resolveIncludes(source: string, chunks: Record<string, string>, depth = 0): string {
  if (depth > 8) throw new Error('shader includes nest too deeply');
  return source.replace(/^#include\s+"([^"]+)"\s*$/gm, (_, name: string) => {
    const chunk = chunks[name];
    if (chunk === undefined) throw new Error(`missing shader include "${name}"`);
    return resolveIncludes(chunk, chunks, depth + 1);
  });
}

export function withDefines(source: string, defines: string[]): string {
  if (defines.length === 0) return source;
  // defines must follow the version directive, which has to stay on the first line
  return source.replace(/^(#version[^\n]*\n)/, `$1${defines.map((d) => `#define ${d}`).join('\n')}\n`);
}

export function setUniforms(gl: WebGL2RenderingContext, uniforms: UniformMap, values: Record<string, number | readonly number[]>): void {
  for (const name in values) {
    const location = uniforms[name];
    if (!location) continue;
    const value = values[name];
    if (typeof value === 'number') gl.uniform1f(location, value);
    else if (value.length === 2) gl.uniform2fv(location, value);
    else if (value.length === 3) gl.uniform3fv(location, value);
    else gl.uniform4fv(location, value);
  }
}

function numbered(source: string): string {
  return source
    .split('\n')
    .map((line, i) => `${String(i + 1).padStart(4)}  ${line}`)
    .join('\n');
}

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('could not allocate shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  const log = gl.getShaderInfoLog(shader)?.trim();
  const label = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    gl.deleteShader(shader);
    throw new Error(`${label} shader failed to compile:\n${log}\n\n${numbered(source)}`);
  }
  // surface driver warnings too, a clean build should print nothing
  if (log) console.warn(`${label} shader log:\n${log}`);
  return shader;
}

export function createProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) throw new Error('could not allocate program');

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  // shaders can be released once linked
  gl.detachShader(program, vs);
  gl.detachShader(program, fs);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const log = gl.getProgramInfoLog(program)?.trim();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    gl.deleteProgram(program);
    throw new Error(`program failed to link:\n${log}`);
  }
  if (log) console.warn(`program link log:\n${log}`);
  return program;
}

export function getUniforms(gl: WebGL2RenderingContext, program: WebGLProgram): UniformMap {
  const uniforms: UniformMap = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (!info) continue;
    const location = gl.getUniformLocation(program, info.name);
    if (location) uniforms[info.name] = location;
  }
  return uniforms;
}
