// GLSL source for fullscreen.vert
const fullscreenVert = `#version 300 es

void main() {
  // single oversized triangle covers the viewport without a vertex buffer
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

export default fullscreenVert;
