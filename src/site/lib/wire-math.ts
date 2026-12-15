// Vector and matrix helpers shared by the wire renderers: the WebGL book on the Publications poster and
// the SVG line-art figures in the project features. Matrices are column-major, as WebGL expects.

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scaleV = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vec3): Vec3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerpV = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = sum;
    }
  return out;
}

export function perspective(fovDeg: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

export function orthographic(halfHeight: number, aspect: number, near: number, far: number): Mat4 {
  const halfWidth = halfHeight * aspect;
  const nf = 1 / (near - far);
  return new Float32Array([1 / halfWidth, 0, 0, 0, 0, 1 / halfHeight, 0, 0, 0, 0, 2 * nf, 0, 0, 0, (far + near) * nf, 1]);
}

// view matrix for a camera at `eye` looking at `target`
export function lookAt(eye: Vec3, target: Vec3 = [0, 0, 0], up: Vec3 = [0, 1, 0]): Mat4 {
  const z = normalize(sub(eye, target));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

export const rotateX = (a: number): Mat4 => new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1]);
export const rotateZ = (a: number): Mat4 => new Float32Array([Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const translateScale = (y: number, s: number): Mat4 => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, y, 0, 1]);
export const scale = (s: number): Mat4 => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);

// homogeneous transform followed by the perspective divide
export function project(m: Mat4, p: Vec3): [number, number, number, number] {
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  const z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [x / w, y / w, z / w, w];
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export interface WireModel {
  positions: Int16Array;
  indices: Uint32Array;
  edges: Int16Array;
  extent: number;
}

// The offline generator owns the geometry work; decoding only creates views onto one buffer.
export function decodeWireModel(buffer: ArrayBuffer): WireModel {
  if (buffer.byteLength < 32) throw new Error('Incomplete model');
  const header = new DataView(buffer);
  if (header.getUint32(0, true) !== 0x3152574d) throw new Error('Unsupported model format');
  const vertices = header.getUint32(4, true);
  const indices = header.getUint32(8, true);
  const edgeVertices = header.getUint32(12, true);
  const extent = header.getFloat32(16, true);
  const indexOffset = Math.ceil((32 + vertices * 6) / 4) * 4;
  const edgeOffset = indexOffset + indices * 4;
  if (buffer.byteLength !== edgeOffset + edgeVertices * 6 || !Number.isFinite(extent) || extent <= 0) throw new Error('Invalid model data');
  return {
    positions: new Int16Array(buffer, 32, vertices * 3),
    indices: new Uint32Array(buffer, indexOffset, indices),
    edges: new Int16Array(buffer, edgeOffset, edgeVertices * 3),
    extent,
  };
}
